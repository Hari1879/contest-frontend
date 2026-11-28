import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, EMPTY, Subject, switchMap, tap, timer } from 'rxjs';
import { ADMIN_COUPON_CAMPAIGN } from '../../../core/config/campaign.config';
import { AdminApiService } from '../data/admin-api.service';
import { CouponDayComponent } from './coupon-day.component';
import {
  CouponDashboard, CouponEntryPage, CouponEntryQuery, CouponStoreRow, REJECT_REASON_LABELS,
} from '../data/coupons-admin.models';
import { formatInr } from '../data/reward-plan.calc';
import { ToastService } from '../data/toast.service';

const REFRESH_MS = 30_000;
const DEFAULT_CAMPAIGN = ADMIN_COUPON_CAMPAIGN;

/**
 * V-Fest offline-coupon admin: live dashboard (entries, winners, non-winners, coupons redeemed / not redeemed /
 * expired, coupons still to be won) + the full participant list with filters and CSV export.
 */
@Component({
  selector: 'app-coupons-admin',
  imports: [FormsModule, RouterLink, CouponDayComponent],
  template: `
    <div class="c-head">
      <div>
        <h1>V-Fest dashboard</h1>
        @if (d(); as x) {
          @if (x.campaign; as c) {
            <p class="small muted">
              {{ c.name }} · {{ c.id }} · {{ c.startsOn }} to {{ c.endsOn }} ·
              <span class="a-badge" [class.a-badge-published]="c.isActive" [class.a-badge-draft]="!c.isActive">{{ c.isActive ? 'OPEN' : 'CLOSED' }}</span>
              · {{ x.load.activeStores }} active stores · {{ x.load.imeis }} eligible IMEIs
            </p>
          }
        }
      </div>
      <div class="a-actions c-actions">
        <button type="button" class="a-btn" (click)="refresh()" [disabled]="refreshing()">Refresh</button>
        <button type="button" class="a-btn" (click)="downloadWeekly()" [disabled]="downloading()">Weekly store statement (CSV)</button>
      </div>
    </div>

    @if (forbidden()) {
      <div class="card a-empty">Your role can't view the V-Fest dashboard. Go to the <a routerLink="/admin/reward-plan">Reward plan</a>.</div>
    } @else {
    <app-coupon-day [campaignId]="campaignId" (showParticipants)="showDay($event)" />
    }

    @if (forbidden()) {
    } @else if (firstLoad()) {
      <div class="card stack" aria-busy="true">@for (i of [1, 2, 3, 4]; track i) { <div class="a-skel"></div> }</div>
    } @else if (d(); as x) {
      @if (!x.campaign) {
        <div class="card a-empty">Campaign {{ campaignId }} does not exist yet. Create it with <code>npm run campaign:vfest -- create</code>.</div>
      } @else {
        <h2 class="c-sec">Whole campaign ({{ x.campaign.startsOn }} to {{ x.campaign.endsOn }})</h2>
        <!-- KPI tiles -->
        <section class="c-tiles" aria-label="Totals">
          <div class="c-tile"><span>Participants</span><strong>{{ x.entries.uniquePhones }}</strong><small>different phone numbers</small></div>
          <div class="c-tile"><span>Total entries</span><strong>{{ x.entries.total }}</strong><small>1 per IMEI</small></div>
          <div class="c-tile c-good"><span>Total value won</span><strong>Rs {{ fmt(x.coupons.issuedValue) }}</strong><small>{{ x.coupons.issued }} coupons</small></div>
          <div class="c-tile c-good"><span>Winners</span><strong>{{ x.entries.won }}</strong><small>Rs {{ fmt(x.coupons.issuedValue) }} in coupons</small></div>
          <div class="c-tile"><span>Did not win</span><strong>{{ x.entries.lost }}</strong><small>{{ pct(x.entries.won, x.entries.total) }}% win rate</small></div>
          <div class="c-tile c-good"><span>Coupons redeemed (claimed at store)</span><strong>{{ x.coupons.redeemed }}</strong><small>Rs {{ fmt(x.coupons.redeemedValue) }}</small></div>
          <div class="c-tile c-warn"><span>Won, not redeemed yet</span><strong>{{ x.coupons.active }}</strong><small>Rs {{ fmt(x.coupons.activeValue) }} · valid &lt; 24h</small></div>
          <div class="c-tile c-muted"><span>Expired, never redeemed</span><strong>{{ x.coupons.expired }}</strong><small>Rs {{ fmt(x.coupons.expiredValue) }}</small></div>
          <div class="c-tile"><span>Coupons still to be won</span><strong>{{ x.slots.unclaimed }} / {{ x.slots.planned }}</strong><small>{{ x.slots.availableNow }} available now · {{ x.slots.upcoming }} later · {{ x.slots.lapsed ?? 0 }} lapsed</small></div>
          <div class="c-tile"><span>Not entered (rejected attempts)</span><strong>{{ rejectedTotal() }}</strong><small>see breakdown below</small></div>
        </section>

        <section class="card c-prog" aria-labelledby="prog-h">
          <h2 id="prog-h">Progress</h2>
          <p class="small muted">Coupons won ({{ x.slots.won }} of {{ x.slots.planned }})</p>
          <div class="a-bar" role="progressbar" aria-label="Coupons won" [attr.aria-valuenow]="pct(x.slots.won, x.slots.planned)" aria-valuemin="0" aria-valuemax="100"><i [style.width.%]="pct(x.slots.won, x.slots.planned)"></i></div>
          <p class="small muted">Redeemed of won ({{ x.coupons.redeemed }} of {{ x.coupons.issued }})</p>
          <div class="a-bar" role="progressbar" aria-label="Coupons redeemed" [attr.aria-valuenow]="pct(x.coupons.redeemed, x.coupons.issued)" aria-valuemin="0" aria-valuemax="100"><i class="c-green" [style.width.%]="pct(x.coupons.redeemed, x.coupons.issued)"></i></div>
        </section>

        <!-- By model -->
        <section class="card a-scroll" aria-labelledby="model-h">
          <h2 id="model-h">By model</h2>
          <table class="a-table">
            <thead><tr>
              <th scope="col" class="l">Model</th><th scope="col">Entries</th><th scope="col">Won</th><th scope="col">Did not win</th>
              <th scope="col">Coupons planned</th><th scope="col">Still to win</th><th scope="col">Redeemed</th>
              <th scope="col">Not redeemed</th><th scope="col">Expired</th><th scope="col">Plan value</th>
            </tr></thead>
            <tbody>
              @for (m of x.models; track m.model) {
                <tr>
                  <th scope="row" class="l">{{ m.model }}</th><td>{{ m.entries }}</td><td>{{ m.won }}</td><td>{{ m.lost }}</td>
                  <td>{{ m.slotsPlanned }}</td><td>{{ m.slotsUnclaimed }}</td><td>{{ m.redeemed }}</td>
                  <td>{{ m.active }}</td><td>{{ m.expired }}</td><td>Rs {{ fmt(m.planValue) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </section>

        <!-- Prize list: Y11 and Y21 only -->
        @if (x.prizePlan?.length) {
          <section class="card stack" aria-labelledby="tier-h">
            <h2 id="tier-h">Prize list (Y11 and Y21)</h2>
            <p class="small muted">Each cell = won / planned for that campaign day. A coupon not won on its day lapses (no carry-forward).</p>
            @for (m of x.prizePlan; track m.model) {
              <div class="a-scroll">
                <table class="a-table">
                  <caption class="c-cap"><strong>{{ m.model }}</strong> · {{ m.won }} of {{ m.planned }} coupons won · plan value Rs {{ fmt(m.value) }}</caption>
                  <thead><tr>
                    <th scope="col" class="l">Prize</th><th scope="col">Amount</th>
                    @for (d of m.dayTotals; track d.dayNo) { <th scope="col">Day {{ d.dayNo }}</th> }
                    <th scope="col">Total</th><th scope="col">Won</th><th scope="col">Still to win</th><th scope="col">Lapsed</th><th scope="col" class="l">Won</th>
                  </tr></thead>
                  <tbody>
                    @for (t of m.tiers; track t.tierNo) {
                      <tr>
                        <th scope="row" class="l">{{ tierLabel(t.tierNo) }}</th><td>Rs {{ fmt(t.amount) }}</td>
                        @for (d of t.days; track d.dayNo) { <td [class.c-dim]="!d.planned">{{ d.planned ? d.won + ' / ' + d.planned : '—' }}</td> }
                        <td>{{ t.planned }}</td><td>{{ t.won }}</td><td>{{ t.unclaimed }}</td><td [class.c-dim]="!t.lapsed">{{ t.lapsed ?? 0 }}</td>
                        <td class="l"><div class="a-bar" role="progressbar" [attr.aria-label]="m.model + ' ' + tierLabel(t.tierNo) + ' won'" [attr.aria-valuenow]="pct(t.won, t.planned)" aria-valuemin="0" aria-valuemax="100"><i [style.width.%]="pct(t.won, t.planned)"></i></div></td>
                      </tr>
                    }
                    <tr class="c-total">
                      <th scope="row" class="l">All prizes</th><td></td>
                      @for (d of m.dayTotals; track d.dayNo) { <td>{{ d.won }} / {{ d.planned }}</td> }
                      <td>{{ m.planned }}</td><td>{{ m.won }}</td><td>{{ m.planned - m.won - (m.lapsed ?? 0) }}</td><td>{{ m.lapsed ?? 0 }}</td><td></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            }
          </section>
        } @else {
          <section class="card a-empty">Prize slots are not seeded yet.</section>
        }

        <!-- Daily -->
        <section class="card a-scroll" aria-labelledby="day-h">
          <h2 id="day-h">Day by day</h2>
          @if (!x.days.length) {
            <p class="a-empty">No entries yet.</p>
          } @else {
            <table class="a-table">
              <thead><tr><th scope="col" class="l">Date</th><th scope="col">Entries</th><th scope="col">Won</th><th scope="col">Did not win</th><th scope="col">Value won</th><th scope="col">Redeemed that day</th></tr></thead>
              <tbody>
                @for (r of x.days; track r.date) {
                  <tr><th scope="row" class="l">{{ r.date }}</th><td>{{ r.entries }}</td><td>{{ r.won }}</td><td>{{ r.lost }}</td><td>Rs {{ fmt(r.wonValue) }}</td><td>{{ r.redeemed }}</td></tr>
                }
              </tbody>
            </table>
          }
        </section>

        <!-- Stores -->
        <section class="card a-scroll" aria-labelledby="store-h">
          <h2 id="store-h">Stores</h2>
          @if (!x.stores.length) {
            <p class="a-empty">No stores with IMEIs loaded yet.</p>
          } @else {
            <table class="a-table">
              <thead><tr>
                <th scope="col" class="l">Store</th><th scope="col">IMEIs</th><th scope="col">Entries</th><th scope="col">Won</th>
                <th scope="col">Did not win</th><th scope="col">Redeemed</th><th scope="col">Not redeemed</th><th scope="col">Expired</th>
                <th scope="col">Value won</th><th scope="col">Value redeemed</th><th scope="col"></th>
              </tr></thead>
              <tbody>
                @for (s of x.stores; track s.storeCode) {
                  <tr>
                    <th scope="row" class="l">{{ s.storeName }} <small class="muted">({{ s.storeCode }}){{ s.storeActive ? '' : ' · inactive' }}</small></th>
                    <td>{{ s.imeis }}</td><td>{{ s.entries }}</td><td>{{ s.won }}</td><td>{{ s.lost }}</td>
                    <td>{{ s.redeemed }}</td><td>{{ s.activeCoupons }}</td><td>{{ s.expired }}</td>
                    <td>Rs {{ fmt(s.issuedValue) }}</td><td>Rs {{ fmt(s.redeemedValue) }}</td>
                    <td><button type="button" class="link-btn" (click)="filterStore(s)">View entries</button></td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </section>

        <!-- Rejected attempts -->
        @if (x.rejected.length) {
          <section class="card a-scroll" aria-labelledby="rej-h">
            <h2 id="rej-h">Attempts that were not entered</h2>
            <table class="a-table">
              <thead><tr><th scope="col" class="l">Reason</th><th scope="col">Attempts</th></tr></thead>
              <tbody>
                @for (r of x.rejected; track r.outcome + r.reason) {
                  <tr><th scope="row" class="l">{{ reasonLabel(r.reason, r.outcome) }}</th><td>{{ r.count }}</td></tr>
                }
              </tbody>
            </table>
          </section>
        }
      }
    } @else {
      <div class="card a-empty">Coupon data is unavailable.</div>
    }

    @if (!forbidden()) {
    <!-- Participants -->
    <section class="card" aria-labelledby="ppl-h" id="participants">
      <h2 id="ppl-h">Participants</h2>
      <div class="c-tabs" role="tablist" aria-label="Result">
        @for (t of resultTabs; track t.value) {
          <button type="button" role="tab" class="a-btn" [class.a-btn-primary]="q().result === t.value" [attr.aria-selected]="q().result === t.value" (click)="setFilter({ result: t.value, couponStatus: t.value === 'lost' ? '' : q().couponStatus })">{{ t.label }}</button>
        }
      </div>
      <div class="a-row c-filters">
        <label class="a-field">Coupon status
          <select class="a-input" [ngModel]="q().couponStatus" (ngModelChange)="setFilter({ couponStatus: $event, result: $event ? 'won' : q().result })" [disabled]="q().result === 'lost'">
            <option value="">Any</option>
            <option value="redeemed">Redeemed (claimed)</option>
            <option value="active">Not redeemed yet</option>
            <option value="expired">Expired (never claimed)</option>
          </select>
        </label>
        <label class="a-field">Model
          <select class="a-input" [ngModel]="q().model" (ngModelChange)="setFilter({ model: $event })">
            <option value="">Any</option><option value="Y11">Y11</option><option value="Y21">Y21</option>
          </select>
        </label>
        <label class="a-field">Store
          <select class="a-input" [ngModel]="q().storeCode" (ngModelChange)="setFilter({ storeCode: $event })">
            <option value="">All stores</option>
            @for (s of d()?.stores ?? []; track s.storeCode) { <option [value]="s.storeCode">{{ s.storeName }} ({{ s.storeCode }})</option> }
          </select>
        </label>
        <label class="a-field">Entry date
          <input class="a-input" type="date" [ngModel]="q().date" (ngModelChange)="setFilter({ date: $event || '' })" />
        </label>
        <label class="a-field c-search">Search
          <input class="a-input" type="search" placeholder="Phone, coupon code, IMEI last 4, store" [(ngModel)]="search" (keyup.enter)="setFilter({ q: search })" maxlength="60" />
        </label>
        <button type="button" class="a-btn" (click)="setFilter({ q: search })">Search</button>
        <button type="button" class="a-btn" (click)="clearFilters()">Clear</button>
        <button type="button" class="a-btn a-btn-primary" (click)="downloadEntries()" [disabled]="downloading()">Download CSV</button>
      </div>

      @if (page(); as p) {
        <p class="small muted" aria-live="polite">{{ p.total }} {{ p.total === 1 ? 'entry' : 'entries' }}</p>
        @if (!p.items.length) {
          <p class="a-empty">No entries match these filters.</p>
        } @else {
          <div class="a-scroll">
            <table class="a-table">
              <thead><tr>
                <th scope="col" class="l">Entered (IST)</th><th scope="col" class="l">Result</th><th scope="col" class="l">Name</th>
                <th scope="col" class="l">Phone</th><th scope="col" class="l">Email</th><th scope="col" class="l">IMEI</th>
                <th scope="col" class="l">Model</th><th scope="col" class="l">Quiz</th><th scope="col" class="l">Tagline</th><th scope="col" class="l">Store</th><th scope="col">Amount</th>
                <th scope="col" class="l">Coupon</th><th scope="col" class="l">Coupon status</th><th scope="col" class="l">Valid until / redeemed at</th>
              </tr></thead>
              <tbody>
                @for (r of p.items; track r.referenceId) {
                  <tr>
                    <td class="l">{{ r.enteredAtIst }}</td>
                    <td class="l"><span class="a-badge" [class.c-won]="r.result === 'won'" [class.c-lost]="r.result === 'lost'">{{ r.result === 'won' ? 'WON' : 'Did not win' }}</span></td>
                    <td class="l">{{ r.name }}</td><td class="l">{{ r.phone }}</td><td class="l">{{ r.email }}</td>
                    <td class="l mono">{{ r.maskedImei }}</td><td class="l">{{ r.model }}</td>
                    <td class="l">
                      @if (r.quiz; as q) {
                        <span class="a-badge" [class.c-won]="q.passed" [class.c-lost]="!q.passed">{{ q.correct }}/{{ q.total }} {{ q.passed ? '✓' : '✗' }}</span>
                      } @else { — }
                    </td>
                    <td class="l c-tag" [attr.title]="r.tagline ?? ''">{{ r.tagline ? '“' + r.tagline + '”' : '—' }}</td>
                    <td class="l">{{ r.storeName }} <small class="muted">({{ r.storeCode }})</small></td>
                    <td>{{ r.amount ? 'Rs ' + fmt(r.amount) : '—' }}</td>
                    <td class="l mono">{{ r.couponCode ?? '—' }}</td>
                    <td class="l">
                      @switch (r.couponStatus) {
                        @case ('redeemed') { <span class="a-badge c-won">Redeemed</span> }
                        @case ('active') { <span class="a-badge a-badge-draft">Not redeemed</span> }
                        @case ('expired') { <span class="a-badge c-lost">Expired</span> }
                        @default { — }
                      }
                    </td>
                    <td class="l">{{ r.couponStatus === 'redeemed' ? r.redeemedAtIst : (r.expiresAtIst ?? '—') }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="a-actions">
            <button type="button" class="a-btn" [disabled]="p.page <= 1" (click)="goPage(p.page - 1)">Previous</button>
            <span class="small">Page {{ p.page }} of {{ pages() }}</span>
            <button type="button" class="a-btn" [disabled]="p.page >= pages()" (click)="goPage(p.page + 1)">Next</button>
          </div>
        }
      } @else {
        <div class="a-skel"></div>
      }
    </section>
    }
    <p class="small muted">Dashboard refreshes every 30 seconds. Last updated {{ d()?.generatedAtIst ?? '—' }}.</p>
  `,
  styles: `
    .c-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: flex-start; }
    .c-actions { margin-top: 0; }
    .c-tiles { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
    @media (max-width: 1100px) { .c-tiles { grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); } }
    .c-prog p { margin: 14px 0 6px; }
    .c-prog p:first-of-type { margin-top: 4px; }
    .c-tile { background: var(--c-surface); border: 1px solid var(--c-border); border-radius: 12px; padding: 14px; display: grid; gap: 4px; }
    .c-tile span { font-size: 13px; color: var(--c-muted); font-weight: 600; }
    .c-tile strong { font-size: 28px; line-height: 1.1; }
    .c-tile small { font-size: 12px; color: var(--c-muted); }
    .c-good { border-left: 4px solid var(--c-success); }
    .c-warn { border-left: 4px solid #e0a100; }
    .c-muted { border-left: 4px solid #9aa5b1; }
    .c-green { background: var(--c-success) !important; }
    .c-won { background: var(--c-success-bg); color: var(--c-success); }
    .c-lost { background: #eef1f4; color: #52606d; }
    .c-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .c-filters { margin-bottom: 8px; }
    .c-search { min-width: 240px; flex: 1; }
    .c-sec { margin: 8px 0 -4px; font-size: 20px; }
    .c-tag { max-width: 260px; white-space: normal !important; font-style: italic; }
    .c-cap { caption-side: top; text-align: left; padding: 4px 0 8px; font-size: 15px; }
    .c-dim { color: #b0bac3; }
    .c-total th, .c-total td { font-weight: 700; background: #f6f9f9; }
    .link-btn { background: none; border: 0; color: var(--c-primary); text-decoration: underline; cursor: pointer; font: inherit; }
  `,
})
export class CouponsAdminComponent {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly campaignId = DEFAULT_CAMPAIGN;
  protected readonly fmt = formatInr;
  protected readonly d = signal<CouponDashboard | null>(null);
  protected readonly firstLoad = signal(true);
  /** 403: the signed-in role (approver) may not see coupon data. */
  protected readonly forbidden = signal(false);
  protected readonly refreshing = signal(false);
  protected readonly downloading = signal(false);
  protected readonly page = signal<CouponEntryPage | null>(null);
  protected readonly q = signal<CouponEntryQuery>(this.emptyQuery());
  protected search = '';
  protected readonly resultTabs = [
    { value: '' as const, label: 'Everyone' },
    { value: 'won' as const, label: 'Winners' },
    { value: 'lost' as const, label: 'Did not win' },
  ];

  protected readonly rejectedTotal = computed(() => (this.d()?.rejected ?? []).reduce((a, r) => a + r.count, 0));
  protected readonly pages = computed(() => {
    const p = this.page();
    return p ? Math.max(1, Math.ceil(p.total / p.limit)) : 1;
  });

  private readonly manualRefresh = new Subject<void>();
  private readonly entriesLoad = new Subject<CouponEntryQuery>();

  constructor() {
    timer(0, REFRESH_MS)
      .pipe(
        switchMap(() => this.loadDashboard()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
    this.manualRefresh.pipe(switchMap(() => this.loadDashboard()), takeUntilDestroyed(this.destroyRef)).subscribe();
    this.entriesLoad
      .pipe(
        switchMap((query) => this.api.couponEntries(query).pipe(
          catchError((e: unknown) => {
            if (!(e instanceof HttpErrorResponse && e.status === 403)) this.toast.error('Could not load participants.');
            return EMPTY;
          }),
        )),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((p) => this.page.set(p));
    this.entriesLoad.next(this.q());
  }

  protected refresh(): void {
    this.manualRefresh.next();
    this.entriesLoad.next(this.q());
  }

  protected setFilter(patch: Partial<CouponEntryQuery>): void {
    this.q.update((q) => ({ ...q, ...patch, page: 1 }));
    this.entriesLoad.next(this.q());
  }

  protected goPage(page: number): void {
    this.q.update((q) => ({ ...q, page }));
    this.entriesLoad.next(this.q());
  }

  protected clearFilters(): void {
    this.search = '';
    this.q.set(this.emptyQuery());
    this.entriesLoad.next(this.q());
  }

  protected filterStore(s: CouponStoreRow): void {
    this.setFilter({ storeCode: s.storeCode });
    document.getElementById('participants')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  /** From the day view: list everyone who entered on that date. */
  protected showDay(date: string): void {
    this.search = '';
    this.setFilter({ date, result: '', couponStatus: '', q: '' });
    document.getElementById('participants')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  protected downloadEntries(): void {
    this.download(this.api.couponEntriesCsv(this.q()), `vfest-entries-${this.stamp()}.csv`);
  }

  protected downloadWeekly(): void {
    this.download(this.api.couponWeeklyStatementCsv(this.campaignId), `vfest-weekly-statement-${this.stamp()}.csv`);
  }

  protected pct(part: number, whole: number): number {
    return whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0;
  }

  protected tierLabel(tierNo: number): string {
    return tierNo === 1 ? '1st prize' : tierNo === 2 ? '2nd prize' : tierNo === 3 ? '3rd prize' : `Tier ${tierNo}`;
  }

  protected reasonLabel(reason: string, outcome: string): string {
    return REJECT_REASON_LABELS[reason] ?? (reason || outcome).replace(/_/g, ' ');
  }

  private loadDashboard() {
    this.refreshing.set(true);
    return this.api.couponDashboard(this.campaignId).pipe(
      tap((d) => {
        this.d.set(d);
        this.firstLoad.set(false);
        this.refreshing.set(false);
      }),
      catchError((e: unknown) => {
        if (e instanceof HttpErrorResponse && e.status === 403) {
          this.forbidden.set(true);
          this.firstLoad.set(false);
          this.refreshing.set(false);
          return EMPTY;
        }
        this.toast.error('Could not refresh the coupon dashboard.');
        this.firstLoad.set(false);
        this.refreshing.set(false);
        return EMPTY;
      }),
    );
  }

  private download(source: ReturnType<AdminApiService['couponEntriesCsv']>, filename: string): void {
    this.downloading.set(true);
    source.subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.downloading.set(false);
      },
      error: () => {
        this.downloading.set(false);
        this.toast.error('Download failed.');
      },
    });
  }

  private stamp(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private emptyQuery(): CouponEntryQuery {
    return { campaignId: DEFAULT_CAMPAIGN, result: '', couponStatus: '', storeCode: '', model: '', date: '', q: '', page: 1, limit: 50 };
  }
}
