import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApiService } from '../data/admin-api.service';
import { CouponTrends, TrendBucket, TrendPeriod } from '../data/coupons-admin.models';
import { ChartsComponent } from './charts.component';

const bucket = (start: string, end: string, over: Partial<TrendBucket> = {}): TrendBucket => ({
  start, end, entries: 10, participants: 9, won: 2, lost: 8, wonValue: 1150, y11Won: 1, y21Won: 1,
  y11Entries: 6, y21Entries: 4, redeemed: 1, redeemedValue: 750, notEntered: 3, ...over,
});
const trends: Record<TrendPeriod, CouponTrends> = {
  day: { period: 'day', from: '2026-11-27', to: '2026-11-28', buckets: [bucket('2026-11-27', '2026-11-27'), bucket('2026-11-28', '2026-11-28', { won: 0, lost: 10, wonValue: 0, y11Won: 0, y21Won: 0 })] },
  week: { period: 'week', from: '2026-11-27', to: '2026-11-28', buckets: [bucket('2026-11-23', '2026-11-28', { entries: 20, lost: 18 })] },
  month: { period: 'month', from: '2026-11-27', to: '2026-11-28', buckets: [bucket('2026-11-01', '2026-11-28', { entries: 20, lost: 18 })] },
  year: { period: 'year', from: '2026-11-27', to: '2026-11-28', buckets: [bucket('2026-01-01', '2026-11-28', { entries: 20, lost: 18 })] },
};

describe('ChartsComponent', () => {
  let fixture: ComponentFixture<ChartsComponent>;
  let couponTrends: ReturnType<typeof vi.fn>;
  const el = () => { fixture.detectChanges(); return fixture.nativeElement as HTMLElement; };
  const btn = (label: string) => [...el().querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!;

  beforeEach(async () => {
    vi.useFakeTimers();
    couponTrends = vi.fn((_id: string, p: TrendPeriod) => of(trends[p]));
    await TestBed.configureTestingModule({
      imports: [ChartsComponent],
      providers: [provideRouter([]), { provide: AdminApiService, useValue: { couponTrends } }],
    }).compileComponents();
    fixture = TestBed.createComponent(ChartsComponent);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
  });
  afterEach(() => { fixture.destroy(); vi.useRealTimers(); });

  it('shows totals, five charts and the day list (newest first)', () => {
    const t = el().textContent ?? '';
    for (const s of ['Entries', '20', 'Winners', '10% of entries', 'Rs 1,150', 'Redeemed at store', 'Entries: winners and non-winners',
      'Participants', 'Coupon value: won vs redeemed', 'Winners by model', 'Entries by model', 'Day list']) {
      expect(t).toContain(s);
    }
    expect(el().querySelectorAll('app-trend-chart svg')).toHaveLength(5);
    const rows = [...el().querySelectorAll('tbody tr th')].map((r) => r.textContent?.trim());
    expect(rows.slice(0, 2)).toEqual(['28 Nov 2026', '27 Nov 2026']);
    // Legends name both series wherever there are two.
    expect(t).toContain('Did not win');
    expect(t).toContain('Value redeemed');
  });

  it('switches to week, month and year', () => {
    btn('Week').click();
    expect(couponTrends).toHaveBeenLastCalledWith('VFEST-SOUTH-CHENNAI-2026', 'week');
    expect(el().textContent).toContain('23 Nov 2026 – 28 Nov 2026');
    btn('Month').click();
    expect(el().textContent).toContain('Nov 2026');
    btn('Year').click();
    expect(couponTrends).toHaveBeenLastCalledWith('VFEST-SOUTH-CHENNAI-2026', 'year');
    expect(el().textContent).toContain('Year list');
  });

  it('hovering a period shows one tooltip with every series', () => {
    const hit = el().querySelector('app-trend-chart .t-hit') as SVGRectElement;
    hit.dispatchEvent(new Event('pointerenter'));
    const tip = el().querySelector('.t-tip')?.textContent ?? '';
    expect(tip).toContain('27 Nov 2026');
    expect(tip).toContain('Won');
    expect(tip).toContain('Did not win');
    expect(tip).toContain('Total');
  });
});
