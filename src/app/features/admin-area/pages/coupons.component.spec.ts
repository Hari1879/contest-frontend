import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiService } from '../data/admin-api.service';
import { CouponDashboard, CouponDayReport, CouponEntryPage } from '../data/coupons-admin.models';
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
  prizePlan: [
    {
      model: 'Y11', planned: 60, won: 14, value: 31_500,
      tiers: [{ tierNo: 1, tier: 'FIRST', amount: 1500, planned: 3, won: 1, unclaimed: 2, value: 4500,
        days: [1, 0, 0, 1, 0, 1, 0].map((n, i) => ({ dayNo: i + 1, planned: n, won: i === 0 ? 1 : 0 })) }],
      dayTotals: [7, 7, 7, 7, 8, 12, 12].map((n, i) => ({ dayNo: i + 1, planned: n, won: i === 0 ? 7 : 0 })),
    },
    {
      model: 'Y21', planned: 40, won: 10, value: 24_000,
      tiers: [{ tierNo: 1, tier: 'FIRST', amount: 2000, planned: 1, won: 0, unclaimed: 1, value: 2000,
        days: [0, 0, 0, 1, 0, 0, 0].map((n, i) => ({ dayNo: i + 1, planned: n, won: 0 })) }],
      dayTotals: [5, 5, 5, 5, 4, 8, 8].map((n, i) => ({ dayNo: i + 1, planned: n, won: i === 0 ? 5 : 0 })),
    },
  ],
  days: [{ date: '2026-11-27', entries: 90, won: 12, lost: 78, wonValue: 6_500, redeemed: 8 }],
  stores: [{
    storeCode: 'TND093064', storeName: 'Example Mobiles Adyar', zone: 'South Chennai', storeActive: true, imeis: 120,
    entries: 40, won: 6, lost: 34, redeemed: 4, activeCoupons: 1, expired: 1, issuedValue: 3_300, redeemedValue: 2_200,
  }],
  rejected: [{ outcome: 'model_not_eligible', reason: 'imei_not_in_campaign', count: 12 }],
};

const dayReport: CouponDayReport = {
  date: '2026-11-28', generatedAtIst: '28 Nov 2026, 12:00 PM IST',
  totals: { entries: 42, participants: 40, won: 3, lost: 39, wonValue: 2_650, redeemed: 2, redeemedValue: 1_150, notEntered: 6 },
  models: [{ model: 'Y11', entries: 25, won: 2, lost: 23, wonValue: 1_150 }, { model: 'Y21', entries: 17, won: 1, lost: 16, wonValue: 1_500 }],
  prizes: [{ model: 'Y11', amount: 750, won: 1 }, { model: 'Y11', amount: 400, won: 1 }],
  stores: [{ storeCode: 'TND093324', storeName: 'Sri Mobiles Velachery', entries: 12, participants: 12, won: 1, wonValue: 750, redeemed: 1 }],
  winners: [{
    referenceId: 'w1', enteredAt: '2026-11-28T05:00:00Z', enteredAtIst: '28 Nov 2026, 10:30 AM IST', result: 'won',
    name: 'Arun K', phone: '9123456780', email: 'a@example.com', maskedImei: '***********1234', model: 'Y11',
    storeCode: 'TND093324', storeName: 'Sri Mobiles Velachery', amount: 750, tier: 'SECOND', couponCode: 'WXYZ-2345',
    couponStatus: 'active', expiresAtIst: '29 Nov 2026, 10:30 AM IST', redeemedAtIst: null,
  }],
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
  let couponDay: ReturnType<typeof vi.fn>;
  const text = () => { fixture.detectChanges(); return (fixture.nativeElement as HTMLElement).textContent ?? ''; };
  const btn = (label: string) => [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!;

  beforeEach(async () => {
    vi.useFakeTimers();
    couponEntries = vi.fn(() => of(page));
    couponDay = vi.fn((_id: string, date?: string) => of({ ...dayReport, date: date ?? dayReport.date }));
    await TestBed.configureTestingModule({
      imports: [CouponsAdminComponent],
      providers: [
        { provide: AdminApiService, useValue: { couponDashboard: vi.fn(() => of(dashboard)), couponDay, couponEntries, couponEntriesCsv: vi.fn(), couponWeeklyStatementCsv: vi.fn() } },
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
    for (const s of ['Participants', '175', 'Total value won', 'Total entries', '180', 'Winners', '24', 'Did not win', '156', 'Coupons redeemed (claimed at store)', '15',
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

  it('shows today: participants, winners with store code, prize and coupon', () => {
    const t = text();
    for (const s of ['Today · 2026-11-28', '40', '42 entries', 'Rs 2,650 won', 'Arun K', '9123456780', 'TND093324',
      'Sri Mobiles Velachery', '2nd prize', 'WXYZ-2345', 'Not redeemed', '10:30 AM', 'Stores on this day']) {
      expect(t).toContain(s);
    }
    expect(couponDay).toHaveBeenCalledWith('VFEST-SOUTH-CHENNAI-2026', undefined);
  });

  it('day view: previous day loads that date; "see everyone" filters participants to it', () => {
    btn('‹ Previous day').click();
    expect(couponDay).toHaveBeenLastCalledWith('VFEST-SOUTH-CHENNAI-2026', '2026-11-27');
    text();
    btn('See everyone who took part on 2026-11-27').click();
    expect(couponEntries).toHaveBeenLastCalledWith(expect.objectContaining({ date: '2026-11-27', result: '', page: 1 }));
  });

  it('prize list shows only Y11 and Y21 with won / planned per day', () => {
    const t = text();
    expect(t).toContain('Prize list (Y11 and Y21)');
    expect(t).toContain('Y11 · 14 of 60 coupons won');
    expect(t).toContain('Y21 · 10 of 40 coupons won');
    expect(t).toContain('1 / 1');
    expect(t).toContain('7 / 7');
    expect(t).not.toContain('PREMIUM');
  });
});
