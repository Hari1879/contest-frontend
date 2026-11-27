import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, EMPTY, merge, Subject, switchMap, tap, timer } from 'rxjs';
import { ADMIN_COUPON_CAMPAIGN } from '../../../core/config/campaign.config';
import { AdminApiService } from '../data/admin-api.service';
import { CouponTrends, TrendBucket, TrendPeriod } from '../data/coupons-admin.models';
import { formatInr } from '../data/reward-plan.calc';
import { ChartSeries, TrendChartComponent } from './trend-chart.component';

const REFRESH_MS = 60_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Validated with the dataviz palette script (light surface): Y11 blue / Y21 orange, won green / redeemed violet both pass
 * CVD + normal-vision separation. Orange is < 3:1 on white, so every chart has a legend and the table below lists every value.
 * Colours follow the entity on every chart: winners are always green, Y11 always blue, Y21 always orange.
 */
const C = {
  y11: '#257de0',
  y21: '#f47230',
  won: '#008a17',
  lost: '#b8c2cc', // de-emphasis grey for "did not win"
  redeemed: '#6a4ce2',
  single: '#087f8c', // app primary, single-series charts
};

@Component({
  selector: 'app-charts',
  imports: [RouterLink, TrendChartComponent],
  template: `
    <div class="g-head">
      <div>
        <h1>Charts</h1>
        <p class="small muted">{{ campaignId }} · {{ rangeText() }}</p>
      </div>
      <div class="g-periods" role="group" aria-label="Group by">
        @for (p of periods; track p.value) {
          <button type="button" class="a-btn" [class.a-btn-primary]="period() === p.value" [attr.aria-pressed]="period() === p.value"
                  (click)="setPeriod(p.value)">{{ p.label }}</button>
        }
      </div>
    </div>

    @if (forbidden()) {
      <div class="card a-empty">Your role can't view V-Fest charts. Go to the <a routerLink="/admin/reward-plan">Reward plan</a>.</div>
    } @else if (data(); as d) {
      @if (!d.buckets.length) {
        <div class="card a-empty">No data yet: the campaign has not started or does not exist.</div>
      } @else {
        <section class="g-tiles" aria-label="Totals for the period shown">
          <div class="g-tile"><span>Entries</span><strong>{{ num(sum('entries')) }}</strong></div>
          <div class="g-tile"><span>Winners</span><strong>{{ num(sum('won')) }}</strong><small>{{ pct(sum('won'), sum('entries')) }}% of entries</small></div>
          <div class="g-tile"><span>Value won</span><strong>Rs {{ fmt(sum('wonValue')) }}</strong></div>
          <div class="g-tile"><span>Redeemed at store</span><strong>{{ num(sum('redeemed')) }}</strong><small>Rs {{ fmt(sum('redeemedValue')) }}</small></div>
          <div class="g-tile"><span>Not entered</span><strong>{{ num(sum('notEntered')) }}</strong><small>ineligible / duplicate / sold out</small></div>
        </section>

        <div class="g-grid">
          <section class="card" aria-labelledby="c1">
            <h2 id="c1">Entries: winners and non-winners</h2>
            <app-trend-chart kind="stacked" [labels]="labels()" [titles]="titles()" [busy]="loading()" label="Entries per period, split into winners and non-winners"
              [series]="entrySeries()" />
          </section>
          <section class="card" aria-labelledby="c2">
            <h2 id="c2">Participants</h2>
            <p class="small muted">Different phone numbers that entered in each period</p>
            <app-trend-chart kind="line" [labels]="labels()" [titles]="titles()" [busy]="loading()" label="Participants per period"
              [series]="participantSeries()" />
          </section>
          <section class="card" aria-labelledby="c3">
            <h2 id="c3">Coupon value: won vs redeemed</h2>
            <app-trend-chart kind="grouped" format="inr" [labels]="labels()" [titles]="titles()" [busy]="loading()" label="Coupon value won and redeemed per period"
              [series]="valueSeries()" />
          </section>
          <section class="card" aria-labelledby="c4">
            <h2 id="c4">Winners by model</h2>
            <app-trend-chart kind="stacked" [labels]="labels()" [titles]="titles()" [busy]="loading()" label="Winners per period by model"
              [series]="modelWonSeries()" />
          </section>
          <section class="card g-wide" aria-labelledby="c5">
            <h2 id="c5">Entries by model</h2>
            <app-trend-chart kind="line" [labels]="labels()" [titles]="titles()" [busy]="loading()" label="Entries per period by model"
              [series]="modelEntrySeries()" />
          </section>
        </div>

        <section class="card a-scroll" aria-labelledby="list-h">
          <h2 id="list-h">{{ listTitle() }}</h2>
          <table class="a-table">
            <thead><tr>
              <th scope="col" class="l">{{ periodName() }}</th><th scope="col">Participants</th><th scope="col">Entries</th>
              <th scope="col">Won</th><th scope="col">Did not win</th><th scope="col">Value won</th><th scope="col">Redeemed</th>
              <th scope="col">Value redeemed</th><th scope="col">Y11 entries</th><th scope="col">Y11 won</th>
              <th scope="col">Y21 entries</th><th scope="col">Y21 won</th><th scope="col">Not entered</th>
            </tr></thead>
            <tbody>
              @for (b of rowsNewestFirst(); track b.start) {
                <tr>
                  <th scope="row" class="l">{{ title(b) }}</th><td>{{ b.participants }}</td><td>{{ b.entries }}</td>
                  <td>{{ b.won }}</td><td>{{ b.lost }}</td><td>Rs {{ fmt(b.wonValue) }}</td><td>{{ b.redeemed }}</td>
                  <td>Rs {{ fmt(b.redeemedValue) }}</td><td>{{ b.y11Entries }}</td><td>{{ b.y11Won }}</td>
                  <td>{{ b.y21Entries }}</td><td>{{ b.y21Won }}</td><td>{{ b.notEntered }}</td>
                </tr>
              }
              <tr class="g-total">
                <th scope="row" class="l">Total</th><td>—</td><td>{{ sum('entries') }}</td><td>{{ sum('won') }}</td><td>{{ sum('lost') }}</td>
                <td>Rs {{ fmt(sum('wonValue')) }}</td><td>{{ sum('redeemed') }}</td><td>Rs {{ fmt(sum('redeemedValue')) }}</td>
                <td>{{ sum('y11Entries') }}</td><td>{{ sum('y11Won') }}</td><td>{{ sum('y21Entries') }}</td><td>{{ sum('y21Won') }}</td>
                <td>{{ sum('notEntered') }}</td>
              </tr>
            </tbody>
          </table>
          <p class="small muted">Participants are counted per period; someone who entered in two periods appears in both, so they are not totalled.</p>
        </section>
      }
    } @else if (failed()) {
      <div class="card a-empty">Chart data is unavailable.</div>
    } @else {
      <div class="card stack" aria-busy="true">@for (i of [1, 2, 3]; track i) { <div class="a-skel"></div> }</div>
    }
  `,
  styles: `
    .g-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 12px; }
    .g-periods { display: flex; flex-wrap: wrap; gap: 8px; }
    .g-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
    .g-tile { background: var(--c-surface); border: 1px solid var(--c-border); border-radius: 12px; padding: 14px; display: grid; gap: 4px; }
    .g-tile span { font-size: 13px; color: var(--c-muted); font-weight: 600; }
    .g-tile strong { font-size: 28px; line-height: 1.1; font-weight: 600; }
    .g-tile small { font-size: 12px; color: var(--c-muted); }
    .g-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr)); gap: 16px; }
    .g-grid h2 { font-size: 17px; margin: 0 0 8px; }
    .g-grid p { margin: -4px 0 8px; }
    .g-wide { grid-column: 1 / -1; }
    .g-total th, .g-total td { font-weight: 700; background: #f6f9f9; }
    .a-table td { font-variant-numeric: tabular-nums; }
  `,
})
export class ChartsComponent {
  private readonly api = inject(AdminApiService);
  protected readonly campaignId = ADMIN_COUPON_CAMPAIGN;
  protected readonly fmt = formatInr;
  protected readonly periods: { value: TrendPeriod; label: string }[] = [
    { value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' },
  ];
  protected readonly period = signal<TrendPeriod>('day');
  protected readonly data = signal<CouponTrends | null>(null);
  protected readonly loading = signal(false);
  protected readonly failed = signal(false);
  protected readonly forbidden = signal(false);
  private readonly reload = new Subject<void>();

  private readonly buckets = computed(() => this.data()?.buckets ?? []);
  protected readonly labels = computed(() => this.buckets().map((b) => this.short(b)));
  protected readonly titles = computed(() => this.buckets().map((b) => this.title(b)));
  protected readonly rowsNewestFirst = computed(() => [...this.buckets()].reverse());

  protected readonly entrySeries = computed<ChartSeries[]>(() => [
    { name: 'Won', color: C.won, values: this.col('won') },
    { name: 'Did not win', color: C.lost, values: this.col('lost') },
  ]);
  protected readonly participantSeries = computed<ChartSeries[]>(() => [
    { name: 'Participants', color: C.single, values: this.col('participants') },
  ]);
  protected readonly valueSeries = computed<ChartSeries[]>(() => [
    { name: 'Value won', color: C.won, values: this.col('wonValue') },
    { name: 'Value redeemed', color: C.redeemed, values: this.col('redeemedValue') },
  ]);
  protected readonly modelWonSeries = computed<ChartSeries[]>(() => [
    { name: 'Y11', color: C.y11, values: this.col('y11Won') },
    { name: 'Y21', color: C.y21, values: this.col('y21Won') },
  ]);
  protected readonly modelEntrySeries = computed<ChartSeries[]>(() => [
    { name: 'Y11', color: C.y11, values: this.col('y11Entries') },
    { name: 'Y21', color: C.y21, values: this.col('y21Entries') },
  ]);

  protected readonly periodName = computed(() => ({ day: 'Day', week: 'Week (Mon-Sun)', month: 'Month', year: 'Year' })[this.period()]);
  protected readonly listTitle = computed(() => ({ day: 'Day list', week: 'Week list', month: 'Month list', year: 'Year list' })[this.period()]);
  protected readonly rangeText = computed(() => {
    const d = this.data();
    if (!d?.from || !d.to) return '';
    const what = this.period() === 'day' ? 'last 31 days, ' : '';
    return `${what}${this.long(d.from)} to ${this.long(d.to)} (IST)`;
  });

  constructor() {
    merge(timer(0, REFRESH_MS), this.reload)
      .pipe(
        tap(() => this.loading.set(true)),
        switchMap(() => this.api.couponTrends(this.campaignId, this.period()).pipe(
          catchError((e: unknown) => {
            if (e instanceof HttpErrorResponse && e.status === 403) this.forbidden.set(true);
            else this.failed.set(true);
            this.loading.set(false);
            return EMPTY;
          }),
        )),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((d) => {
        this.failed.set(false);
        this.loading.set(false);
        this.data.set(d);
      });
  }

  protected setPeriod(p: TrendPeriod): void {
    if (p === this.period()) return;
    this.period.set(p);
    this.reload.next(); // the previous charts stay on screen, dimmed, until the new data arrives
  }

  protected sum(k: keyof TrendBucket): number {
    return this.buckets().reduce((a, b) => a + Number(b[k] ?? 0), 0);
  }

  protected num(v: number): string {
    return v.toLocaleString('en-IN');
  }

  protected pct(part: number, whole: number): number {
    return whole > 0 ? Math.round((part / whole) * 100) : 0;
  }

  private col(k: keyof TrendBucket): number[] {
    return this.buckets().map((b) => Number(b[k] ?? 0));
  }

  /** Axis label. */
  private short(b: TrendBucket): string {
    const [y, m, d] = b.start.split('-').map(Number);
    switch (this.data()?.period ?? this.period()) {
      case 'day': case 'week': return `${d} ${MONTHS[m - 1]}`;
      case 'month': return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
      default: return String(y);
    }
  }

  /** Tooltip / list label. */
  protected title(b: TrendBucket): string {
    switch (this.data()?.period ?? this.period()) {
      case 'day': return this.long(b.start);
      case 'week': return `${this.long(b.start)} – ${this.long(b.end)}`;
      case 'month': { const [y, m] = b.start.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; }
      default: return b.start.slice(0, 4);
    }
  }

  private long(date: string): string {
    const [y, m, d] = date.split('-').map(Number);
    return `${d} ${MONTHS[m - 1]} ${y}`;
  }
}
