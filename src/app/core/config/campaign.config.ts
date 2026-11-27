import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Campaigns whose wins are in-store accessory coupons (no payout). The backend's campaigns.reward_mode is authoritative. */
export const OFFLINE_COUPON_CAMPAIGNS: readonly string[] = ['VFEST-SOUTH-CHENNAI-2026'];

/**
 * An environment file may set rewardMode itself (environment.vfest-test.ts does), so a test campaign id never has to be
 * listed here, in code that ships in the real production build.
 */
const envRewardMode = (environment as { rewardMode?: 'payout' | 'offline_coupon' }).rewardMode;
export const REWARD_MODE: 'payout' | 'offline_coupon' =
  envRewardMode ?? (OFFLINE_COUPON_CAMPAIGNS.includes(environment.campaignId) ? 'offline_coupon' : 'payout');
/** Campaign shown on the admin coupon dashboard: the build's own campaign when it is a coupon campaign. */
export const ADMIN_COUPON_CAMPAIGN: string =
  REWARD_MODE === 'offline_coupon' ? environment.campaignId : (OFFLINE_COUPON_CAMPAIGNS[0] ?? 'VFEST-SOUTH-CHENNAI-2026');

export interface CampaignConfig {
  campaignId: string;
  /** 'offline_coupon' shows the invoice field and coupon wording. Derived from campaignId. */
  rewardMode: 'payout' | 'offline_coupon';
  title: string;
  retailerName: string;
  qualifyingModels: string[];
  contestDays: string;
  rewardTiers: number[];
  rewardsApiBaseUrl: string;
  appKey: string;
  useMockApi: boolean;
  requestTimeoutMs: number;
}

export const CAMPAIGN_CONFIG = new InjectionToken<CampaignConfig>('CAMPAIGN_CONFIG', {
  providedIn: 'root',
  factory: () => ({
    campaignId: environment.campaignId,
    rewardMode: REWARD_MODE,
    title: 'V FEST',
    retailerName: 'Contest',
    qualifyingModels: ['Y11', 'Y21'],
    contestDays: 'Monday to Sunday',
    rewardTiers: [500, 1000, 2000, 8000],
    rewardsApiBaseUrl: environment.apiUrl,
    appKey: environment.appKey,
    useMockApi: environment.useMockApi,
    requestTimeoutMs: environment.requestTimeoutMs,
  }),
});
