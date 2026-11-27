import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiService } from '../data/admin-api.service';
import { CouponDashboard, CouponEntryPage } from '../data/coupons-admin.models';
import { ToastService } from '../data/toast.service';
import { CouponsAdminComponent } from './coupons.component';

const dashboard: CouponDashboard = {
  generatedAt: '2026-11-28T06:30:00.000Z',
  generatedAtIst: '28 Nov 2026, 12:00 PM IST',
  campaign: { id: 'VFEST-SOUTH-CHENNAI-2026', name: 'V-Fest South Chennai Pilot', rewardMode: 'offline_coupon', isActive: true, startsOn: '2026-11-27', endsOn: '2027-05-26' },
  load: { activeStores: 50, imeis: 4321 },
  entries: { total: 180, won: 24, lost: 156, uniquePhones: 175 },
  coupons: { issued: 24, redeemed: 15, active: 5, expired: 4, issuedValue: 13_150, redeemedValue: 8_400, activeValue: 2_750, expiredValue: 2_000 },
  slots: {
    planned: 100, won: 24, unclaimed: 76, availableNow: 3, upcoming: 73,
    tiers: [{ model: 'Y11', tierNo: 1, tier: 'FIRST', amount: 1500, planned: 3, won: 1, unclaimed: 2, availableNow: 0, upcoming: 2 }],
  },
  models: [
    { model: 'Y11', slotsPlanned: 60, slotsWon: 14, slotsUnclaimed: 46, planValue: 31_500, entries: 110, won: 14, lost: 96, redeemed: 9, active: 3, expired: 2 },
    { model: 'Y21', slotsPlanned: 40, slotsWon: 10, slotsUnclaimed: 30, planValue: 24_000, entries: 70, won: 10, lost: 60, redeemed: 6, active: 2, expired: 2 },
  ],
  days: [{ date: '2026-11-27', entries: 90, won: 12, lost: 78, wonValue: 6_500, redeemed: 8 }],
  stores: [{
    storeCode: 'TND093064', storeName: 'Example Mobiles Adyar', zone: 'South Chennai', storeActive: true, imeis: 120,
    entries: 40, won: 6, lost: 34, redeemed: 4, activeCoupons: 1, expired: 1, issuedValue: 3_300, redeemedValue: 2_200,
  }],
  rejected: [{ outcome: 'model_not_eligible', reason: 'imei_not_in_campaign', count: 12 }],
};

const page: CouponEntryPage = {
  page: 1, limit: 50, total: 1,
  items: [{
    referenceId: 'e1', enteredAt: '2026-11-27T05:00:00Z', enteredAtIst: '27 Nov 2026, 10:30 AM IST', result: 'won',
    name: 'Priya S', phone: '9876543210', email: 'p@example.com', maskedImei: '***********7518', model: 'Y11',
    storeCode: 'TND093064', storeName: 'Example Mobiles Adyar', amount: 750, couponCode: 'ABCD-EF23', couponStatus: 'redeemed',
    expiresAtIst: '28 Nov 2026, 10:30 AM IST', redeemedAtIst: '27 Nov 2026, 11:00 AM IST',
  }],
};

describe('CouponsAdminComponent', () => {
  let fixture: ComponentFixture<CouponsAdminComponent>;
  let couponEntries: ReturnType<typeof vi.fn>;
  const text = () => { fixture.detectChanges(); return (fixture.nativeElement as HTMLElement).textContent ?? ''; };
  const btn = (label: string) => [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!;

  beforeEach(async () => {
    vi.useFakeTimers();
    couponEntries = vi.fn(() => of(page));
    await TestBed.configureTestingModule({
      imports: [CouponsAdminComponent],
      providers: [
        { provide: AdminApiService, useValue: { couponDashboard: vi.fn(() => of(dashboard)), couponEntries, couponEntriesCsv: vi.fn(), couponWeeklyStatementCsv: vi.fn() } },
        { provide: ToastService, useValue: { error: vi.fn() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CouponsAdminComponent);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
  });
  afterEach(() => { fixture.destroy(); vi.useRealTimers(); });

  it('shows the totals: entries, winners, non-winners, redeemed / not redeemed / expired, still to win', () => {
    const t = text();
    for (const s of ['Total entries', '180', 'Winners', '24', 'Did not win', '156', 'Coupons redeemed (claimed at store)', '15',
      'Won, not redeemed yet', 'Expired, never redeemed', 'Coupons still to be won', '76 / 100', 'OPEN', '50 active stores']) {
      expect(t).toContain(s);
    }
    expect(t).toContain('Example Mobiles Adyar');
    expect(t).toContain('IMEI not in the eligible list');
  });

  it('lists participants with coupon code and status', () => {
    const t = text();
    for (const s of ['Priya S', '9876543210', '***********7518', 'ABCD-EF23', 'Redeemed', '27 Nov 2026, 11:00 AM IST']) expect(t).toContain(s);
  });

  it('filters winners / non-winners and by store', () => {
    btn('Winners').click();
    expect(couponEntries).toHaveBeenLastCalledWith(expect.objectContaining({ result: 'won', page: 1 }));
    btn('Did not win').click();
    expect(couponEntries).toHaveBeenLastCalledWith(expect.objectContaining({ result: 'lost', couponStatus: '' }));
    btn('View entries').click();
    expect(couponEntries).toHaveBeenLastCalledWith(expect.objectContaining({ storeCode: 'TND093064' }));
    btn('Clear').click();
    expect(couponEntries).toHaveBeenLastCalledWith(expect.objectContaining({ result: '', storeCode: '' }));
  });
});
