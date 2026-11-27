// Fails (exit 1) if the production build contains the V-Fest TEST campaign id. Runs after every `npm run build`
// (postbuild) and on demand: npm run check:prod-build [dir]   (default dir: dist/contest-pwa)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const FORBIDDEN = ['VFEST-SOUTH-CHENNAI-2026-TEST'];
const root = process.argv[2] ?? join('dist', 'contest-pwa');

if (!existsSync(root)) {
  console.error(`check-prod-build: ${root} does not exist. Run the production build first.`);
  process.exit(1);
}

const hits = [];
let files = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    files++;
    const text = readFileSync(p, 'latin1');
    for (const id of FORBIDDEN) if (text.includes(id)) hits.push(`${p}: contains ${id}`);
  }
};
walk(root);

if (hits.length) {
  console.error('check-prod-build: FAIL - the production build contains the TEST campaign id:');
  for (const h of hits) console.error(`  ${h}`);
  console.error('Set campaignId in src/environments/environment.prod.ts back to the real campaign and rebuild.');
  process.exit(1);
}
console.log(`check-prod-build: OK - ${files} files in ${root}, no test campaign id.`);
