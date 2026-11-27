/**
 * LOCAL V-Fest test only:  npm run start:vfest-test  (dev server on http://localhost:4200)
 * Coupon mode with the test campaign id; API calls go through proxy.conf.json to the LOCAL backend (localhost:3000),
 * never to production. Not used by any production build.
 */
export const environment = {
  production: false,
  useMockApi: false,
  apiUrl: '/api',
  appKey: '9164ff218bafed3468a27498ebb82bcd0cf46b0f2f5855cf3ffd7aa76ce80858',
  campaignId: 'VFEST-SOUTH-CHENNAI-2026-TEST',
  rewardMode: 'offline_coupon' as const,
  requestTimeoutMs: 15000,
};
