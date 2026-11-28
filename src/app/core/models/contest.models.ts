/** Reward tiers decided by the Rewards API. The frontend never computes these. */
export type RewardAmount = 500 | 1000 | 2000 | 8000;
export type RewardTier = 'FIRST' | 'SECOND' | 'THIRD' | 'PREMIUM';

/** Status values returned by the Rewards API (§7 — to be confirmed with provider). */
export type RewardsApiStatus =
  | 'won'
  | 'not_won'
  | 'duplicate'
  | 'rejected'
  | 'campaign_closed'
  | 'model_not_eligible'
  // offline-coupon campaigns:
  | 'not_eligible'
  | 'not_open'
  | 'coupons_exhausted'
  // skill step (offline-coupon campaigns):
  | 'quiz'
  | 'quiz_failed'
  | 'quiz_expired';

/** Product questions for the participant's phone model. The correct answers never reach the browser. */
export interface QuizChallenge {
  token: string;
  model: 'Y11' | 'Y21';
  expiresAt: string;
  questions: { id: string; text: string; options: { key: string; label: string }[] }[];
}

/** POST /contest/entries request body. */
export interface ContestEntryRequest {
  name: string;
  email: string;
  phone: string;
  imei: string;
  termsAccepted: true;
  termsVersion: string;
  termsAcceptedAt?: string;
  campaignId: string;
  storeId?: string; // optional outlet identifier from ?store= (Open Question 7)
  invoiceNumber?: string; // required by offline-coupon campaigns
}

/** POST /contest/entries response body. */
export interface ContestEntryResponse {
  status: RewardsApiStatus;
  amount?: number;
  tier?: RewardTier;
  referenceId?: string;
  claimUrl?: string;
  message?: string;
  rewardMode?: 'offline_coupon';
  storeName?: string;
  couponExpiresAt?: string;
  quiz?: QuizChallenge;
}

export type ClaimStatus = 'pending' | 'link_ready' | 'processing' | 'paid' | 'failed' | 'expired';

export interface ClaimStatusResponse {
  status: ClaimStatus;
  amount: number;
  payoutUrl?: string;
  expiresAt?: string;
  canRequestNewLink: boolean;
  message?: string;
  rewardMode?: undefined;
}

export type CouponStatus = 'active' | 'redeemed' | 'expired';

/** GET /contest/claims/:token for an offline-coupon win (and POST .../redeem). */
export interface CouponResponse {
  rewardMode: 'offline_coupon';
  status: CouponStatus;
  alreadyRedeemed?: boolean;
  coupon: {
    code: string;
    amount: number;
    model: 'Y11' | 'Y21';
    maskedImei: string;
    storeId: string;
    storeCode: string;
    storeName: string;
    issuedAt: string;
    expiresAt: string;
    expiresAtIst: string;
    redeemedAt: string | null;
    redeemedAtIst: string | null;
    validHours: number;
    terms: string;
  };
}

export type ClaimLookupResponse = ClaimStatusResponse | CouponResponse;

export function isCouponResponse(r: unknown): r is CouponResponse {
  return !!r && typeof r === 'object' && (r as CouponResponse).rewardMode === 'offline_coupon' && !!(r as CouponResponse).coupon;
}

/** Form values as the user enters them. */
export interface EntryFormValue {
  name: string;
  email: string;
  phone: string;
  imei: string;
  termsAccepted: boolean;
  termsVersion?: string;
  termsAcceptedAt?: string;
  invoiceNumber?: string;
}

/**
 * Normalised outcome of a submission — every API response or failure is mapped
 * into exactly one of these so the UI can handle each case distinctly (§7).
 */
export type EntryOutcome =
  | { kind: 'won'; amount: number; tier?: RewardTier; referenceId?: string; claimUrl?: string; message?: string }
  | { kind: 'not_won'; referenceId?: string; message?: string }
  | { kind: 'duplicate'; message?: string }
  | { kind: 'rejected'; message?: string }
  | { kind: 'campaign_closed'; message?: string }
  | { kind: 'model_not_eligible'; message?: string }
  | { kind: 'not_eligible'; message?: string }
  | { kind: 'not_open'; message?: string }
  | { kind: 'coupons_exhausted'; message?: string }
  | { kind: 'quiz'; quiz: QuizChallenge; storeName?: string; message?: string }
  | { kind: 'quiz_failed'; referenceId?: string; message?: string }
  | { kind: 'quiz_expired'; message?: string }
  | { kind: 'rate_limited'; message?: string }
  | { kind: 'network_error'; message?: string }
  | { kind: 'server_error'; message?: string };

/** Outcomes that lead to the scratch card. */
export type RevealableOutcome = Extract<EntryOutcome, { kind: 'won' }>;

export function isRevealable(o: EntryOutcome | null | undefined): o is RevealableOutcome {
  return !!o && o.kind === 'won';
}

/**
 * The only data kept after submission — enough to render the scratch card and
 * receipt. No email/phone and only a masked IMEI (§9 Security).
 */
export interface CompletedEntry {
  outcome: RevealableOutcome;
  maskedImei: string;
  firstName: string;
  revealed: boolean;
  submittedAt: string;
  claimUrl?: string;
}
