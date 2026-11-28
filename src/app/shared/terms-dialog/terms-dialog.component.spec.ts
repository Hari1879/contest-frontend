import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CAMPAIGN_CONFIG, CampaignConfig } from '../../core/config/campaign.config';
import { TERMS_VERSION, VFEST_TERMS_VERSION } from '../../core/config/terms';
import { TermsDialogComponent } from './terms-dialog.component';

function render(rewardMode: 'payout' | 'offline_coupon') {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [TermsDialogComponent],
    providers: [{ provide: CAMPAIGN_CONFIG, useValue: { rewardMode } as CampaignConfig }],
  });
  const f = TestBed.createComponent(TermsDialogComponent);
  f.componentRef.setInput('open', true);
  f.detectChanges();
  return f;
}

/** Scrolls to the end, ticks the box and accepts; returns the emitted terms version. */
function accept(f: ReturnType<typeof render>): string | undefined {
  let version: string | undefined;
  f.componentInstance.accepted.subscribe((v) => (version = v));
  const c = f.componentInstance as unknown as { reachedEnd: boolean; agreed: boolean; accept(): void };
  c.reachedEnd = true;
  c.agreed = true;
  c.accept();
  return version;
}

describe('TermsDialogComponent', () => {
  it('V-Fest (offline coupon) campaigns show the Skill & Win terms with numbered clauses and record the V-Fest version', () => {
    const f = render('offline_coupon');
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.tnc-eyebrow')?.textContent).toContain('V-Fest – Skill & Win Contest');
    const text = el.textContent ?? '';
    expect(text).toContain('Fangs Technology Pvt Ltd');
    expect(text).toContain('No random draw, lot, or game of chance is used at any stage.');
    expect(text).not.toContain('Vivo Week');
    // Clause numbers, not bullets.
    const numbers = [...el.querySelectorAll('app-vfest-terms .n')].map((n) => n.textContent?.trim());
    expect(numbers).toEqual(expect.arrayContaining(['1.1', '1.2', '1.3', '2.1', '4.2', '(a)', '(d)', '5.3', '6.3', '8.2', '10.4']));
    expect(el.querySelectorAll('app-vfest-terms ul, app-vfest-terms li')).toHaveLength(0);
    expect(el.querySelectorAll('app-vfest-terms tbody tr')).toHaveLength(7); // 6 tiers + total
    expect(accept(f)).toBe(VFEST_TERMS_VERSION);
  });

  it('payout campaigns keep the original Vivo Week terms and version', () => {
    const f = render('payout');
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.tnc-eyebrow')?.textContent).toContain('Vivo Week Contest');
    expect(el.querySelector('app-vfest-terms')).toBeNull();
    expect(accept(f)).toBe(TERMS_VERSION);
  });
});
