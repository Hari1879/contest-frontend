import { Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { catchError, EMPTY, merge, Subject, switchMap, timer } from 'rxjs';
import { AdminApiService } from '../data/admin-api.service';
import { CouponDayReport, REJECT_REASON_LABELS } from '../data/coupons-admin.models';

/** Day-one alarm: this many "IMEI not in the eligible list" attempts in a day usually means a store's IMEIs are missing. */
const NOT_LISTED_ALERT = 5;
import { formatInr } from '../data/reward-plan.calc';

const REFRESH_MS = 30_000;
const PRIZE_LABEL: Record<string, string> = { FIRST: '1st prize', SECOND: '2nd prize', THIRD: '3rd prize' };

/** Who took part and who won on one day (IST; today by default), with the store code of every winner. */
@Component({
  selector: 'app-coupon-day',
  imports: [FormsModule],
  template: `
    <section class="card stack" aria-labelledby="day-h">
      <div class="d-head">
        <h2 id="day-h">{{ isToday() ? 'Today' : 'Day' }} · {{ r()?.date ?? '…' }}</h2>
        <div class="a-row">
          <button type="button" class="a-btn" (click)="shift(-1)" aria-label="Previous day">‹ Previous day</button>
          <input class="a-input d-date" type="date" aria-label="Pick a date" [ngModel]="r()?.date ?? ''" (ngModelChange)="pick($event)" />
          <button type="button" class="a-btn" (click)="shift(1)" [disabled]="isToday()" aria-label="Next day">Next day ›</button>
          <button type="button" class="a-btn" (click)="pick('')" [disabled]="isToday()">Today</button>
        </div>
      </div>

      @if (r(); as x) {
        @if (notListed() >= alertAt) {
          <p class="alert alert-error d-alert" role="alert">
            <strong>{{ notListed() }} attempts {{ isToday() ? 'today' : 'on this day' }} used an IMEI that is not in the eligible list.</strong>
            This usually means a store's IMEIs are missing from the list. Ask the stores which phones were sold and check that their
            IMEIs were imported (imeis:import), then run campaign:validate.
          </p>
        }
        <div class="c-tiles" aria-label="Day totals">
          <div class="c-tile"><span>Participants</span><strong>{{ x.totals.participants }}</strong><small>{{ x.totals.entries }} entries (1 per IMEI)</small></div>
          <div class="c-tile c-good"><span>Winners</span><strong>{{ x.totals.won }}</strong><small>Rs {{ fmt(x.totals.wonValue) }} won</small></div>
          <div class="c-tile"><span>Did not win</span><strong>{{ x.totals.lost }}</strong><small>{{ pct(x.totals.won, x.totals.entries) }}% win rate</small></div>
          <div class="c-tile c-good"><span>Redeemed at store</span><strong>{{ x.totals.redeemed }}</strong><small>Rs {{ fmt(x.totals.redeemedValue) }} (any win date)</small></div>
          <div class="c-tile c-muted"><span>Not entered</span><strong>{{ x.totals.notEntered }}</strong><small>ineligible / duplicate / sold out</small></div>
        </div>

        <div class="d-models">
          @for (m of x.models; track m.model) {
            <div class="d-model">
              <strong>{{ m.model }}</strong>
              <span>{{ m.entries }} entries · {{ m.won }} won · Rs {{ fmt(m.wonValue) }}</span>
              <span class="small muted">
                @for (p of prizesOf(m.model); track p.amount) { Rs {{ fmt(p.amount) }} × {{ p.won }}@if (!$last) {, } }
                @if (!prizesOf(m.model).length) { no prizes won }
              </span>
            </div>
          }
        </div>

        <h3>Winners ({{ x.winners.length }})</h3>
        @if (!x.winners.length) {
          <p class="a-empty">No winners on this day yet.</p>
        } @else {
          <div class="a-scroll">
            <table class="a-table">
              <thead><tr>
                <th scope="col" class="l">Time (IST)</th><th scope="col" class="l">Name</th><th scope="col" class="l">Phone</th>
                <th scope="col" class="l">Model</th><th scope="col" class="l">Prize</th><th scope="col">Amount</th>
                <th scope="col" class="l">Store code</th><th scope="col" class="l">Store</th><th scope="col" class="l">IMEI</th>
                <th scope="col" class="l">Coupon</th><th scope="col" class="l">Status</th><th scope="col" class="l">Tagline</th>
              </tr></thead>
              <tbody>
                @for (w of x.winners; track w.referenceId) {
                  <tr>
                    <td class="l">{{ time(w.enteredAtIst) }}</td>
                    <td class="l">{{ w.name }}</td><td class="l">{{ w.phone }}</td>
                    <td class="l">{{ w.model }}</td><td class="l">{{ prize(w.tier) }}</td>
                    <td>Rs {{ fmt(w.amount ?? 0) }}</td>
                    <td class="l mono"><strong>{{ w.storeCode }}</strong></td><td class="l">{{ w.storeName }}</td>
                    <td class="l mono">{{ w.maskedImei }}</td>
                    <td class="l mono">{{ w.couponCode }}</td>
                    <td class="l">
                      @switch (w.couponStatus) {
                        @case ('redeemed') { <span class="a-badge c-won">Redeemed</span> }
                        @case ('active') { <span class="a-badge a-badge-draft">Not redeemed</span> }
                        @case ('expired') { <span class="a-badge c-lost">Expired</span> }
                      }
                    </td>
                    <td class="l d-tag">{{ w.tagline ? '“' + w.tagline + '”' : '—' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        @if (x.notEntered?.length) {
          <h3>Attempts not entered ({{ x.totals.notEntered }})</h3>
          <ul class="d-reasons">
            @for (n of x.notEntered; track n.reason) { <li><span>{{ reason(n.reason) }}</span><strong>{{ n.count }}</strong></li> }
          </ul>
        }

        @if (x.stores.length) {
          <h3>Stores on this day</h3>
          <div class="a-scroll">
            <table class="a-table">
              <thead><tr>
                <th scope="col" class="l">Store code</th><th scope="col" class="l">Store</th><th scope="col">Participants</th>
                <th scope="col">Entries</th><th scope="col">Won</th><th scope="col">Value won</th><th scope="col">Redeemed</th>
              </tr></thead>
              <tbody>
                @for (s of x.stores; track s.storeCode) {
                  <tr>
                    <th scope="row" class="l mono">{{ s.storeCode }}</th><td class="l">{{ s.storeName }}</td>
                    <td>{{ s.participants }}</td><td>{{ s.entries }}</td><td>{{ s.won }}</td>
                    <td>Rs {{ fmt(s.wonValue) }}</td><td>{{ s.redeemed }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        <div class="a-actions">
          <button type="button" class="a-btn a-btn-primary" (click)="showParticipants.emit(x.date)">
            See everyone who took part on {{ x.date }}
          </button>
        </div>
      } @else if (failed()) {
        <p class="a-empty">Could not load this day.</p>
      } @else {
        <div class="a-skel"></div>
      }
    </section>
  `,
  styles: `
    .d-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
    .d-head h2 { margin: 0; }
    .d-head .a-row { align-items: center; gap: 8px; }
    .d-date { width: 170px; }
    .c-tiles { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
    @media (max-width: 1000px) { .c-tiles { grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); } }
    .c-tile { background: var(--c-surface); border: 1px solid var(--c-border); border-radius: 12px; padding: 14px; display: grid; gap: 4px; }
    .c-tile span { font-size: 13px; color: var(--c-muted); font-weight: 600; }
    .c-tile strong { font-size: 28px; line-height: 1.1; }
    .c-tile small { font-size: 12px; color: var(--c-muted); }
    .c-good { border-left: 4px solid var(--c-success); }
    .c-muted { border-left: 4px solid #9aa5b1; }
    .c-won { background: var(--c-success-bg); color: var(--c-success); }
    .c-lost { background: #eef1f4; color: #52606d; }
    .d-models { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
    .d-model { display: grid; gap: 2px; padding: 12px 14px; border-radius: 12px; background: #eef4f4; }
    .d-model strong { font-size: 18px; }
    h3 { margin: 8px 0 0; font-size: 17px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .d-alert { margin: 0; }
    .d-tag { max-width: 240px; white-space: normal !important; font-style: italic; }
    .d-reasons { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; max-width: 520px; }
    .d-reasons li { display: flex; justify-content: space-between; gap: 12px; padding: 4px 0; border-bottom: 1px solid var(--c-border); }
  `,
})
export class CouponDayComponent {
  private readonly api = inject(AdminApiService);
  readonly campaignId = input.required<string>();
  /** Emits the date whose full participant list should be shown. */
  readonly showParticipants = output<string>();

  protected readonly fmt = formatInr;
  protected readonly alertAt = NOT_LISTED_ALERT;
  /** "IMEI not in the eligible list" attempts on the shown day. */
  protected readonly notListed = computed(() => this.r()?.notEntered?.find((n) => n.reason === 'imei_not_in_campaign')?.count ?? 0);
  protected readonly r = signal<CouponDayReport | null>(null);
  protected readonly failed = signal(false);
  /** '' = today (server's IST date). */
  private readonly selected = signal('');
  private readonly today = signal('');
  protected readonly isToday = computed(() => !this.selected() || this.selected() === this.today());
  private readonly reload = new Subject<void>();

  constructor() {
    merge(timer(0, REFRESH_MS), this.reload)
      .pipe(
        switchMap(() => this.api.couponDay(this.campaignId(), this.selected() || undefined).pipe(
          catchError(() => {
            this.failed.set(true);
            return EMPTY;
          }),
        )),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((x) => {
        this.failed.set(false);
        if (!this.selected()) this.today.set(x.date);
        this.r.set(x);
      });
  }

  protected pick(date: string): void {
    this.selected.set(date && date !== this.today() ? date : '');
    this.r.set(null);
    this.reload.next();
  }

  protected shift(days: number): void {
    const base = this.r()?.date;
    if (!base) return;
    const next = new Date(Date.parse(`${base}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
    if (this.today() && next > this.today()) return;
    this.pick(next);
  }

  protected reason(code: string): string {
    return REJECT_REASON_LABELS[code] ?? code.replace(/_/g, ' ');
  }

  protected prizesOf(model: string) {
    return (this.r()?.prizes ?? []).filter((p) => p.model === model);
  }

  protected prize(tier: string | null | undefined): string {
    return (tier && PRIZE_LABEL[tier]) || '—';
  }

  /** "28 Nov 2026, 10:30 AM IST" -> "10:30 AM". */
  protected time(ist: string): string {
    return ist.split(', ')[1]?.replace(' IST', '') ?? ist;
  }

  protected pct(part: number, whole: number): number {
    return whole > 0 ? Math.round((part / whole) * 100) : 0;
  }
}
