// Removes admin-only lazy chunks from the service worker precache (ngsw.json) after `ng build`.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Optional argument: another build's browser folder (e.g. the V-Fest test build).
const dir = process.argv[2] ?? join('dist', 'contest-pwa', 'browser');
// Route titles that only exist in admin.routes. Several, so renaming one page cannot silently disable this script
// (it did once: "Admin dashboard" became "V-Fest dashboard" and admin chunks were precached again).
const ADMIN_MARKERS = ['Admin sign in', 'Set up admin account', 'V-Fest dashboard', 'Admin dashboard', 'Audit log'];
const ngswPath = join(dir, 'ngsw.json');
if (!existsSync(ngswPath)) process.exit(0);

const js = readdirSync(dir).filter((f) => f.endsWith('.js') && /^(main|chunk)-/.test(f));
const src = new Map(js.map((f) => [f, readFileSync(join(dir, f), 'utf8')]));
const deps = (f) => [...new Set([...src.get(f).matchAll(/["'`]\.\/((?:chunk|main)-[\w-]+\.js)["'`]/g)].map((m) => m[1]))];

const reach = (start, skip = new Set()) => {
  const seen = new Set();
  const stack = [start];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f) || skip.has(f) || !src.has(f)) continue;
    seen.add(f);
    stack.push(...deps(f));
  }
  return seen;
};

const main = js.find((f) => f.startsWith('main-'));
const hasMarker = (f) => ADMIN_MARKERS.some((m) => src.get(f).includes(m));
// The lazy entry imported by main whose graph contains the admin routes.
const adminRoot = deps(main).find((f) => f !== main && [...reach(f, new Set([main]))].some(hasMarker));
if (!adminRoot) {
  console.error('ngsw-exclude-admin: admin chunk not found, so admin pages would be cached by the service worker. ' +
    'Update ADMIN_MARKERS to a route title that exists in admin.routes.ts.');
  process.exit(1);
}

// Everything the contest needs: reachable from main without entering the admin entry.
const contest = reach(main, new Set([adminRoot]));
const adminOnly = [...reach(adminRoot, new Set([main]))].filter((f) => !contest.has(f));

const ngsw = JSON.parse(readFileSync(ngswPath, 'utf8'));
for (const g of ngsw.assetGroups) g.urls = g.urls.filter((u) => !adminOnly.includes(u.slice(1)));
for (const f of adminOnly) delete ngsw.hashTable[`/${f}`];
writeFileSync(ngswPath, JSON.stringify(ngsw));
console.log(`ngsw-exclude-admin: removed from precache: ${adminOnly.join(', ')}`);
