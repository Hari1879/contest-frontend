import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, ElementRef, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { CouponResponse, CouponStatus, isCouponResponse } from '../../core/models/contest.models';
import { ContestApiService } from '../../core/services/contest-api.service';
import { InrPipe } from '../../shared/inr.pipe';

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
        <p class="big-check" aria-hidden="true">✓</p>
        <h1 id="redeemed-title">REDEEMED</h1>
        <p class="amount">{{ c.amount | inr }}</p>
        <p class="code mono">{{ c.code }}</p>
        <p class="store">{{ c.storeName }}</p>
        <p class="time">{{ c.redeemedAtIst }}</p>
        <p class="fine">Accessories only · {{ c.model }} · IMEI {{ c.maskedImei }}</p>
      </section>
    } @else {
      <section class="coupon card" aria-labelledby="coupon-title">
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
    .redeemed { position: fixed; inset: 0; z-index: 1000; display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 6px; padding: 24px 16px; text-align: center; background: #0b6b3a; color: #fff; overflow-y: auto; }
    .redeemed h1 { font-size: 48px; letter-spacing: .1em; margin: 0; color: #fff; }
    .redeemed .big-check { font-size: 72px; line-height: 1; margin: 0; }
    .redeemed .amount { font-size: 44px; }
    .redeemed .code { border-color: #fff; }
    .redeemed .store { font-size: 22px; font-weight: 700; margin: 0; }
    .redeemed .time { font-size: 20px; margin: 0; }
    .redeemed .fine { opacity: .85; font-size: 14px; }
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

  /** Shown as EXPIRED the moment the clock passes the expiry, even before the server is asked again. */
  protected readonly status = computed<CouponStatus>(() => {
    const d = this.data();
    if (d.status === 'active' && Date.parse(d.coupon.expiresAt) <= this.now()) return 'expired';
    return d.status;
  });

  ngOnInit(): void {
    this.data.set(this.initial());
    const timer = setInterval(() => this.now.set(Date.now()), 15_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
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
