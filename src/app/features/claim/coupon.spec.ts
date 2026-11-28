import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAMPAIGN_CONFIG, CampaignConfig } from '../../core/config/campaign.config';
import { CouponResponse } from '../../core/models/contest.models';
import { AnalyticsService } from '../../core/services/analytics.service';
import { ContestApiService } from '../../core/services/contest-api.service';
import { EntryState, EntryStateService } from '../../core/services/entry-state.service';
import { NetworkStatusService } from '../../core/services/network-status.service';
import { EntryFormComponent } from '../entry-form/entry-form.component';
import { ClaimComponent, EXTERNAL_NAVIGATE } from './claim.component';

const NOW = new Date('2026-11-27T10:00:00+05:30');
const coupon = (over: Partial<CouponResponse> = {}, c: Partial<CouponResponse['coupon']> = {}): CouponResponse => ({
  rewardMode: 'offline_coupon',
  status: 'active',
  ...over,
  coupon: {
    code: 'ABCD-EF23', amount: 750, model: 'Y11', maskedImei: '***********7518', storeId: 'TND093064', storeCode: 'TND093064',
    storeName: 'Example Mobiles Adyar', issuedAt: '2026-11-27T04:00:00.000Z', expiresAt: '2026-11-28T04:00:00.000Z',
    expiresAtIst: '28 Nov 2026, 09:30 AM IST', redeemedAt: null, redeemedAtIst: null, validHours: 24,
    terms: 'Redeem for accessories only, at the same store.', ...c,
  },
});

describe('Coupon page (offline-coupon campaigns)', () => {
  let getClaim: ReturnType<typeof vi.fn>;
  let redeemCoupon: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;
  let fixture: ComponentFixture<ClaimComponent>;
  const el = () => { fixture.detectChanges(); return fixture.nativeElement as HTMLElement; };
  const button = (label: string) => [...el().querySelectorAll('button')].find((b) => b.textContent?.includes(label)) as HTMLButtonElement | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    getClaim = vi.fn();
    redeemCoupon = vi.fn();
    navigate = vi.fn();
    TestBed.configureTestingModule({
      imports: [ClaimComponent],
      providers: [
        { provide: ContestApiService, useValue: { getClaim, redeemCoupon, requestNewClaimLink: vi.fn() } },
        { provide: EXTERNAL_NAVIGATE, useValue: navigate },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ token: 'tok' }) } } },
      ],
    });
  });
  afterEach(() => { fixture?.destroy(); vi.useRealTimers(); });

  const create = () => { fixture = TestBed.createComponent(ClaimComponent); fixture.detectChanges(); };

  it('shows code, amount, model, masked IMEI, store, IST expiry and ACTIVE; never redirects or polls', async () => {
    getClaim.mockReturnValue(of(coupon()));
    create();
    const t = el().textContent!;
    for (const s of ['ACTIVE', 'ABCD-EF23', '750', 'Y11', '***********7518', 'Example Mobiles Adyar', 'TND093064',
      '28 Nov 2026, 09:30 AM IST', 'Valid for 24 hours', 'accessories only, at the same store']) expect(t).toContain(s);
    expect(t).not.toMatch(/Razorpay|payout|new link/i);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(navigate).not.toHaveBeenCalled();
    expect(getClaim).toHaveBeenCalledTimes(1);
  });

  it('needs a confirmation before redeeming, then shows the full-screen REDEEMED state', () => {
    getClaim.mockReturnValue(of(coupon()));
    redeemCoupon.mockReturnValue(of(coupon({ status: 'redeemed' }, { redeemedAt: '2026-11-27T04:40:00.000Z', redeemedAtIst: '27 Nov 2026, 10:10 AM IST' })));
    create();
    button('Redeem at store')!.click();
    expect(redeemCoupon).not.toHaveBeenCalled();
    expect(el().textContent).toContain('Only tap this at the store counter. This cannot be undone.');
    button('Cancel')!.click();
    expect(button('Yes, redeem')).toBeUndefined();

    button('Redeem at store')!.click();
    button('Yes, redeem')!.click();
    expect(redeemCoupon).toHaveBeenCalledWith('tok');
    const screen = el().querySelector('.redeemed')!;
    expect(screen.textContent).toContain('REDEEMED');
    for (const s of ['ABCD-EF23', '750', 'Example Mobiles Adyar', '27 Nov 2026, 10:10 AM IST']) expect(screen.textContent).toContain(s);
    expect(button('Redeem at store')).toBeUndefined();
  });

  it('ignores a double tap while the redeem request is in flight', () => {
    getClaim.mockReturnValue(of(coupon()));
    redeemCoupon.mockReturnValue(new Subject<CouponResponse>()); // request still in flight
    create();
    button('Redeem at store')!.click();
    const confirm = button('Yes, redeem')!;
    confirm.click();
    confirm.click();
    expect(redeemCoupon).toHaveBeenCalledTimes(1);
  });

  it('an expired coupon has no redeem button', () => {
    getClaim.mockReturnValue(of(coupon({ status: 'expired' })));
    create();
    expect(el().textContent).toContain('EXPIRED');
    expect(el().textContent).toContain('can no longer be redeemed');
    expect(button('Redeem at store')).toBeUndefined();
  });

  it('turns EXPIRED on screen when the 24h passes, without a reload', async () => {
    getClaim.mockReturnValue(of(coupon({}, { expiresAt: new Date(NOW.getTime() + 10_000).toISOString() })));
    create();
    expect(button('Redeem at store')).toBeDefined();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(el().textContent).toContain('EXPIRED');
    expect(button('Redeem at store')).toBeUndefined();
  });

  it('a 410 from redeem shows EXPIRED', () => {
    getClaim.mockReturnValue(of(coupon()));
    redeemCoupon.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 410, error: coupon({ status: 'expired' }) })));
    create();
    button('Redeem at store')!.click();
    button('Yes, redeem')!.click();
    expect(el().textContent).toContain('EXPIRED');
    expect(button('Redeem at store')).toBeUndefined();
  });
});

describe('Entry form in an offline-coupon campaign', () => {
  let fixture: ComponentFixture<EntryFormComponent>;
  let submit: ReturnType<typeof vi.fn>;

  const setup = async (rewardMode: CampaignConfig['rewardMode']) => {
    submit = vi.fn(() => of({ kind: 'coupons_exhausted' }));
    const state = new BehaviorSubject<EntryState>({ submitting: false, lastOutcome: null, completed: null, storeId: null, quiz: null });
    await TestBed.configureTestingModule({
      imports: [EntryFormComponent],
      providers: [
        provideRouter([{ path: 'status', children: [] }]),
        { provide: CAMPAIGN_CONFIG, useValue: { campaignId: 'X', rewardMode } as CampaignConfig },
        { provide: EntryStateService, useValue: { state: state.asObservable(), clearOutcome: vi.fn(), clearSubmissionAttempt: vi.fn(), submit } },
        { provide: AnalyticsService, useValue: { trackOnce: vi.fn(), track: vi.fn() } },
        { provide: NetworkStatusService, useValue: { online: signal(true) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(EntryFormComponent);
    fixture.detectChanges();
  };

  it('asks for the invoice number, has no store field, and sends the invoice', async () => {
    await setup('offline_coupon');
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#f-invoiceNumber')).not.toBeNull();
    expect(root.querySelector('[id*="store" i]')).toBeNull();
    const c = fixture.componentInstance as unknown as { form: { patchValue(v: unknown): void }; invoice: { setValue(v: string): void }; submit(): void; confirmAndSubmit(): void };
    c.form.patchValue({ name: 'Test User', email: 't@example.com', phone: '9876543210', imei: '490154203237518', termsAccepted: true });
    c.submit();
    fixture.detectChanges();
    expect(submit).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Please enter the invoice number');
    c.invoice.setValue('inv/2026-42');
    c.submit();
    fixture.detectChanges();
    c.confirmAndSubmit();
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ invoiceNumber: 'inv/2026-42' }));
  });

  it('payout campaigns keep the original form (no invoice field)', async () => {
    await setup('payout');
    expect((fixture.nativeElement as HTMLElement).querySelector('#f-invoiceNumber')).toBeNull();
  });
});
