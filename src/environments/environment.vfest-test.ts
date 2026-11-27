/**
 * V-Fest offline-coupon TEST build ONLY:  npm run build:vfest-test  ->  dist/contest-pwa-vfest-test/
 * Used through the "vfest-test" configuration in angular.json; the normal production build never includes this file,
 * and `npm run build` fails (scripts/check-prod-build.mjs) if the test campaign id ever ends up in dist/contest-pwa.
 * Never put secrets in this file — it ships to the browser.
 */
export const environment = {
  production: true,
  useMockApi: false,
  apiUrl: 'https://api.fangscontest.com/api',
  appKey: '9164ff218bafed3468a27498ebb82bcd0cf46b0f2f5855cf3ffd7aa76ce80858',
  campaignId: 'VFEST-SOUTH-CHENNAI-2026-TEST',
  rewardMode: 'offline_coupon' as const,
  requestTimeoutMs: 15000,
};
