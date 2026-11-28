/**
 * Versioned Terms & Conditions (§5). Bump TERMS_VERSION whenever the wording in
 * shared/terms-dialog/terms-content.html changes so old acceptances stay
 * traceable to the text the customer saw.
 */
export const TERMS_VERSION = '2026-10-v1';

/**
 * V-Fest – Skill & Win Contest terms (shared/terms-dialog/vfest-terms.component.ts), used by offline-coupon campaigns.
 * The backend accepts an entry only when this equals the campaign's terms_version, so the server must be switched to
 * this value (npm run campaign:vfest:prod -- create --start-date <same date> --terms-version vfest-2026-11-v1) before
 * the new wording is live; until then such entries are refused with "please accept the latest terms".
 */
export const VFEST_TERMS_VERSION = 'vfest-2026-11-v1';

/** The terms version for a reward mode (offline_coupon = V-Fest terms). */
export const termsVersionFor = (rewardMode: 'payout' | 'offline_coupon'): string =>
  rewardMode === 'offline_coupon' ? VFEST_TERMS_VERSION : TERMS_VERSION;
