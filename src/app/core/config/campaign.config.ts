import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Campaigns whose wins are in-store accessory coupons (no payout). The backend's campaigns.reward_mode is authoritative. */
export const OFFLINE_COUPON_CAMPAIGNS: readonly string[] = ['VFEST-SOUTH-CHENNAI-2026'];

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
    rewardMode: OFFLINE_COUPON_CAMPAIGNS.includes(environment.campaignId) ? 'offline_coupon' : 'payout',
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
