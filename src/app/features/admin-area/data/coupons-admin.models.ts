/** Admin coupon dashboard (GET /admin/coupons/dashboard). */
export interface CouponDashboard {
  generatedAt: string;
  generatedAtIst: string;
  campaign: { id: string; name: string; rewardMode: string; isActive: boolean; startsOn: string; endsOn: string } | null;
  load: { activeStores: number; imeis: number };
  entries: { total: number; won: number; lost: number; uniquePhones: number };
  coupons: {
    issued: number; redeemed: number; active: number; expired: number;
    issuedValue: number; redeemedValue: number; activeValue: number; expiredValue: number;
  };
  slots: {
    planned: number; won: number; unclaimed: number; availableNow: number; upcoming: number;
    tiers: { model: string; tierNo: number; tier: string; amount: number; planned: number; won: number; unclaimed: number; availableNow: number; upcoming: number }[];
  };
  models: {
    model: string; slotsPlanned: number; slotsWon: number; slotsUnclaimed: number; planValue: number;
    entries: number; won: number; lost: number; redeemed: number; active: number; expired: number;
  }[];
  days: { date: string; entries: number; won: number; lost: number; wonValue: number; redeemed: number }[];
  stores: CouponStoreRow[];
  rejected: { outcome: string; reason: string; count: number }[];
}

export interface CouponStoreRow {
  storeCode: string;
  storeName: string;
  zone: string | null;
  storeActive: boolean;
  imeis: number;
  entries: number;
  won: number;
  lost: number;
  redeemed: number;
  activeCoupons: number;
  expired: number;
  issuedValue: number;
  redeemedValue: number;
}

export interface CouponEntryQuery {
  campaignId: string;
  result: '' | 'won' | 'lost';
  couponStatus: '' | 'active' | 'redeemed' | 'expired';
  storeCode: string;
  model: '' | 'Y11' | 'Y21';
  date: string;
  q: string;
  page: number;
  limit: number;
}

export interface CouponEntryRow {
  referenceId: string;
  enteredAt: string;
  enteredAtIst: string;
  result: 'won' | 'lost';
  name: string;
  phone: string;
  email: string;
  maskedImei: string;
  model: string;
  storeCode: string;
  storeName: string;
  amount: number | null;
  couponCode: string | null;
  couponStatus: 'active' | 'redeemed' | 'expired' | null;
  expiresAtIst: string | null;
  redeemedAtIst: string | null;
}

export interface CouponEntryPage {
  page: number;
  limit: number;
  total: number;
  items: CouponEntryRow[];
}

/** Human labels for rejected-attempt reasons recorded by the backend. */
export const REJECT_REASON_LABELS: Record<string, string> = {
  imei_not_in_campaign: 'IMEI not in the eligible list',
  store_missing: 'IMEI’s store not in the stores list',
  store_inactive: 'IMEI’s store is inactive',
  model_not_y11_y21: 'Model is not Y11 / Y21',
  imei_already_used: 'IMEI already entered (duplicate)',
  all_coupons_claimed: 'Tried after all coupons were taken',
  invalid_invoice: 'Invalid / missing invoice number',
  invalid_imei: 'Invalid IMEI number',
  no_active_stores: 'Contest not open yet (no stores loaded)',
  no_campaign_devices: 'Contest not open yet (no IMEIs loaded)',
  outside_campaign_window: 'Contest closed / outside dates',
  terms_version_mismatch: 'Old terms accepted',
  campaign_not_configured_for_production: 'Campaign not enabled on server',
};
