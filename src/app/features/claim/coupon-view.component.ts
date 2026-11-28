import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, ElementRef, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { CouponResponse, CouponStatus, isCouponResponse } from '../../core/models/contest.models';
import { ContestApiService } from '../../core/services/contest-api.service';
import { InrPipe } from '../../shared/inr.pipe';

const CONFETTI_COLORS = ['#f4b41a', '#ffe08a', '#087f8c', '#1e7d45', '#e85d75', '#257de0', '#ffffff'];
/** A coupon issued within this window counts as "just won" and gets the celebration. */
const CELEBRATE_WITHIN_MS = 3 * 60_000;

/**
 * Offline accessory coupon (V-Fest store pilot). The customer redeems it themselves at the store counter:
 * "Redeem at store" -> confirmation -> server marks it REDEEMED (idempotent) -> full-screen REDEEMED for staff.
 */
@Component({
  selector: 'app-coupon-view',
  imports: [InrPipe],
  template: `
    @let c = data().coupon;
    @if (status() === 'redeemed') {
      <section class="redeemed" role="status" aria-live="polite" aria-labelledby="redeemed-title">
        <p class="live" aria-hidden="true"><span class="dot"></span> LIVE</p>
        <p class="big-check" aria-hidden="true">✓</p>
        <h1 id="redeemed-title">REDEEMED</h1>
        <p class="amount">{{ c.amount | inr }}</p>
        <p class="code mono">{{ c.code }}</p>
        <p class="store">{{ c.storeName }}</p>
        <p class="time">{{ c.redeemedAtIst }}@if (redeemedAgo(); as ago) { · {{ ago }} }</p>
        <p class="clock" aria-label="Current time">Now {{ clock() }} IST</p>
        <p class="fine">Accessories only · {{ c.model }} · IMEI {{ c.maskedImei }}</p>
        <p class="staff">Store staff: the clock above must be ticking. A screenshot or a stopped screen is not valid.</p>
      </section>
    } @else {
      @if (celebrating()) {
        <div class="confetti" aria-hidden="true">
          @for (p of pieces; track $index) {
            <i [style.left.%]="p.left" [style.background]="p.color" [style.width.px]="p.size" [style.height.px]="p.size * p.ratio"
               [style.animation-delay.ms]="p.delay" [style.animation-duration.ms]="p.duration" [style.--drift]="p.drift + 'px'"
               [style.--spin]="p.spin + 'deg'" [class.round]="p.round"></i>
          }
        </div>
      }
      <section class="coupon card" [class.just-won]="celebrating()" aria-labelledby="coupon-title">
        @if (celebrating()) { <p class="congrats" role="status">🎉 Congratulations, {{ c.amount | inr }} coupon won! 🎉</p> }
        <p class="badge" [class.active]="status() === 'active'" [class.expired]="status() === 'expired'">
          {{ status() === 'active' ? 'ACTIVE' : 'EXPIRED' }}
        </p>
        <h1 id="coupon-title">You won an accessory coupon! 🎉</h1>
        <p class="amount">{{ c.amount | inr }}</p>
        <p class="code mono" aria-label="Coupon code">{{ c.code }}</p>

        <dl>
          <div><dt>Model</dt><dd>{{ c.model }}</dd></div>
          <div><dt>IMEI</dt><dd class="mono">{{ c.maskedImei }}</dd></div>
          <div><dt>Store</dt><dd>{{ c.storeName }}</dd></div>
          <div><dt>Store code</dt><dd class="mono">{{ c.storeCode }}</dd></div>
          <div><dt>Valid until</dt><dd>{{ c.expiresAtIst }}</dd></div>
        </dl>
        <p class="rules">Valid for {{ c.validHours }} hours. Redeem for accessories only, at the same store.</p>

        @if (status() === 'active') {
          @if (!confirming()) {
            <button type="button" class="btn btn-primary" (click)="startRedeem()">Redeem at store</button>
          } @else {
            <div class="confirm" role="alertdialog" aria-labelledby="confirm-title" aria-describedby="confirm-desc">
              <h2 id="confirm-title">Redeem now?</h2>
              <p id="confirm-desc"><strong>Only tap this at the store counter. This cannot be undone.</strong></p>
              <div class="actions">
                <button type="button" class="btn btn-ghost" [disabled]="busy()" (click)="confirming.set(false)">Cancel</button>
                <button #confirmBtn type="button" class="btn btn-primary" [disabled]="busy()" (click)="redeem()">
                  @if (busy()) { <span class="spinner" aria-hidden="true"></span> } Yes, redeem
                </button>
              </div>
            </div>
          }
        } @else {
          <p class="expired-note" role="status">This coupon has expired and can no longer be redeemed.</p>
        }
        @if (error()) {
          <div class="alert alert-error" role="alert"><p>{{ error() }}</p></div>
        }
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    .coupon { max-width: 480px; margin: 0 auto; text-align: center; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; font-weight: 700; letter-spacing: .08em; font-size: 13px; }
    .badge.active { background: #e6f7ee; color: #0b6b3a; }
    .badge.expired { background: #f3f4f6; color: #6b7280; }
    .amount { font-size: 40px; font-weight: 800; margin: 4px 0; }
    .code { font-size: 28px; font-weight: 800; letter-spacing: .12em; border: 2px dashed currentColor; border-radius: 12px; padding: 10px; margin: 12px 0; }
    dl { text-align: left; margin: 16px 0; display: grid; gap: 6px; }
    dl div { display: flex; justify-content: space-between; gap: 12px; border-bottom: 1px solid rgba(0,0,0,.08); padding: 4px 0; }
    dt { color: #6b7280; } dd { margin: 0; font-weight: 600; text-align: right; overflow-wrap: anywhere; }
    .rules { font-size: 14px; color: #4b5563; }
    .btn { width: 100%; margin-top: 12px; }
    .confirm { margin-top: 12px; padding: 12px; border: 2px solid #f59e0b; border-radius: 12px; background: #fffbeb; }
    .confirm h2 { font-size: 18px; margin: 0 0 6px; }
    .actions { display: flex; gap: 8px; } .actions .btn { flex: 1; }
    .expired-note { color: #6b7280; font-weight: 600; }
    /* Win celebration: confetti burst (CSS only), a pop on the amount, a glowing card. */
    .confetti { position: fixed; inset: 0; z-index: 900; pointer-events: none; overflow: hidden; }
    .confetti i { position: absolute; top: -16px; display: block; border-radius: 2px; opacity: 0;
      animation-name: confetti-fall; animation-timing-function: cubic-bezier(.25,.6,.45,1); animation-fill-mode: forwards; }
    .confetti i.round { border-radius: 50%; }
    @keyframes confetti-fall {
      0% { opacity: 1; transform: translate3d(0, 0, 0) rotate(0deg); }
      85% { opacity: 1; }
      100% { opacity: 0; transform: translate3d(var(--drift), 105vh, 0) rotate(var(--spin)); }
    }
    .congrats { margin: 0 0 6px; font-weight: 800; color: #0b6b3a; font-size: 17px; animation: congrats-in .5s ease-out both; }
    @keyframes congrats-in { from { opacity: 0; transform: translateY(-8px) scale(.95); } to { opacity: 1; transform: none; } }
    .just-won { animation: card-glow 2.4s ease-out 1; }
    @keyframes card-glow { 0% { box-shadow: 0 0 0 0 rgb(244 180 26 / 70%); } 40% { box-shadow: 0 0 0 14px rgb(244 180 26 / 0%); } 100% { box-shadow: var(--shadow); } }
    .just-won .amount { animation: amount-pop .9s cubic-bezier(.2,1.6,.4,1) .15s both; color: #0b6b3a; }
    @keyframes amount-pop { 0% { transform: scale(.4); opacity: 0; } 60% { transform: scale(1.18); opacity: 1; } 100% { transform: scale(1); } }
    @media (prefers-reduced-motion: reduce) {
      .confetti { display: none; }
      .just-won, .just-won .amount, .congrats { animation: none; }
    }
    .redeemed { position: fixed; inset: 0; z-index: 1000; display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 6px; padding: 24px 16px; text-align: center; background: #0b6b3a; color: #fff; overflow-y: auto; }
    .redeemed h1 { font-size: 48px; letter-spacing: .1em; margin: 0; color: #fff; }
    .redeemed .big-check { font-size: 72px; line-height: 1; margin: 0; }
    .redeemed .amount { font-size: 44px; }
    .redeemed .code { border-color: #fff; }
    .redeemed .store { font-size: 22px; font-weight: 700; margin: 0; }
    .redeemed .time { font-size: 20px; margin: 0; }
    .redeemed .fine { opacity: .85; font-size: 14px; }
    .redeemed .clock { font-size: 26px; font-weight: 800; font-variant-numeric: tabular-nums; margin: 6px 0 0;
      padding: 6px 14px; border-radius: 10px; background: rgb(255 255 255 / 15%); }
    .redeemed .staff { font-size: 13px; opacity: .9; max-width: 320px; margin-top: 8px; }
    .live { display: inline-flex; align-items: center; gap: 6px; margin: 0; padding: 4px 12px; border-radius: 999px;
      background: rgb(255 255 255 / 18%); font-weight: 800; letter-spacing: .12em; font-size: 13px; }
    .live .dot { width: 10px; height: 10px; border-radius: 50%; background: #7CFC9A; animation: live-pulse 1.2s ease-in-out infinite; }
    @keyframes live-pulse { 50% { opacity: .2; transform: scale(.6); } }
    @media (prefers-reduced-motion: reduce) { .live .dot { animation: none; } }
  `,
})
export class CouponViewComponent implements OnInit {
  readonly token = input.required<string>();
  readonly initial = input.required<CouponResponse>();

  private readonly api = inject(ContestApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirmBtn = viewChild<ElementRef<HTMLButtonElement>>('confirmBtn');

  protected readonly data = signal<CouponResponse>(null as unknown as CouponResponse);
  protected readonly confirming = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private readonly now = signal(Date.now());
  /** True for a few seconds right after a fresh win (see ngOnInit). */
  protected readonly celebrating = signal(false);
  protected readonly pieces = Array.from({ length: 80 }, () => ({
    left: Math.random() * 100,
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    size: 6 + Math.random() * 6,
    ratio: 0.5 + Math.random() * 1.2,
    round: Math.random() < 0.25,
    delay: Math.random() * 700,
    duration: 2200 + Math.random() * 1600,
    drift: (Math.random() - 0.5) * 260,
    spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 720),
  }));

  /** Live IST clock with seconds on the REDEEMED screen: a screenshot freezes it, a live screen keeps ticking. */
  protected readonly clock = computed(() => new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
  }).format(this.now()));

  protected readonly redeemedAgo = computed(() => {
    const at = this.data()?.coupon.redeemedAt;
    if (!at) return '';
    const min = Math.max(0, Math.floor((this.now() - Date.parse(at)) / 60_000));
    return min < 1 ? 'just now' : min === 1 ? '1 minute ago' : min < 120 ? `${min} minutes ago` : `${Math.floor(min / 60)} hours ago`;
  });

  /** Shown as EXPIRED the moment the clock passes the expiry, even before the server is asked again. */
  protected readonly status = computed<CouponStatus>(() => {
    const d = this.data();
    if (d.status === 'active' && Date.parse(d.coupon.expiresAt) <= this.now()) return 'expired';
    return d.status;
  });

  ngOnInit(): void {
    this.data.set(this.initial());
    this.maybeCelebrate();
    const timer = setInterval(() => this.now.set(Date.now()), 1_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  /**
   * Celebrate only a FRESH win: the coupon is active, was issued in the last few minutes and has not been celebrated on
   * this device yet (so reopening the link later, or reloading, does not replay it).
   */
  private maybeCelebrate(): void {
    const d = this.data();
    if (!d || d.status !== 'active') return;
    const issued = Date.parse(d.coupon.issuedAt);
    if (!Number.isFinite(issued) || Date.now() - issued > CELEBRATE_WITHIN_MS) return;
    const key = `vfest.celebrated.${d.coupon.code}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      /* storage blocked: still celebrate once for this page view */
    }
    this.celebrating.set(true);
    try { navigator.vibrate?.([120, 60, 120]); } catch { /* not supported */ }
    const t = setTimeout(() => this.celebrating.set(false), 4_500);
    this.destroyRef.onDestroy(() => clearTimeout(t));
  }

  protected startRedeem(): void {
    this.error.set('');
    this.confirming.set(true);
    setTimeout(() => this.confirmBtn()?.nativeElement.focus(), 0);
  }

  protected redeem(): void {
    if (this.busy()) return; // double-tap guard; the server is idempotent as well
    this.busy.set(true);
    this.error.set('');
    this.api.redeemCoupon(this.token()).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.confirming.set(false);
        if (isCouponResponse(res)) this.data.set(res);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.confirming.set(false);
        const body = err instanceof HttpErrorResponse ? err.error : null;
        if (isCouponResponse(body)) {
          this.data.set(body); // 410: expired
          return;
        }
        const status = err instanceof HttpErrorResponse ? err.status : 0;
        this.error.set(
          status === 429
            ? 'Too many attempts. Please wait a minute and try again.'
            : status === 0
              ? 'No connection. Check your internet and try again — your coupon is not used until this succeeds.'
              : 'Could not redeem right now. Please try again.',
        );
      },
    });
  }
}
