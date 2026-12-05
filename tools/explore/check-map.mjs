// Headless check for Phase H: big-map category toggles (icons come and go, saved across a reload), the grouped
// stats page (EXPLORATION, CHALLENGES, EDUCATION, ECONOMY, GENERAL), and FREE ROAM COMPLETION (0% fresh, equal
// weight per category, planned MAYHEM left out, 100% gives the achievement once).
//   npm run build && npx vite preview --port 4173 &   then   node tools/explore/check-map.mjs [shot.png]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const URL = 'http://localhost:4173/mound.html?dev&low';
const KEY = 'memphys-mane:v1:mound';
const fail = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fail.push(m); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
async function boot(save) {
  await page.goto('http://localhost:4173/manifest.webmanifest').catch(() => {});
  await page.evaluate(([k, s]) => { if (s === null) localStorage.removeItem(k); else if (s) localStorage.setItem(k, JSON.stringify(s)); }, [KEY, save]);
  await page.goto(URL);
  await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
  await page.evaluate(() => document.getElementById('go')?.click());
  await page.waitForTimeout(1500);
}
const ex = (fn, arg) => page.evaluate(fn, arg);
const icons = () => ex(() => window.__mound.bigmapIcons().length);
const openMap = async () => { await ex(() => document.getElementById('mapwrap').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await page.waitForTimeout(500); };
const chip = (c) => ex((c) => document.querySelector(`#mapCats [data-c="${c}"]`).click(), c);

await boot(null);
await openMap();
const cats = await ex(() => [...document.querySelectorAll('#mapCats button')].map((b) => `${b.dataset.c}:${b.classList.contains('on')}`));
ok(cats.length === 8 && cats.every((c) => c.endsWith(':true')), `8 category toggles, all on (${cats.join(' ')})`);
const n0 = await icons();
await chip('MARKERS');
const n1 = await icons();
ok(n0 - n1 >= 300, `MARKERS off hides the markers (${n0} to ${n1} icons)`);
await chip('MAYHEM'); const n2 = await icons();
ok(n1 - n2 === 18, `MAYHEM off hides 18 bolts (${n1 - n2})`);
await chip('JUMPS'); const n3 = await icons();
ok(n2 - n3 === 36, `STUNT JUMPS off hides 36 ramps (${n2 - n3})`);
await chip('PLACES'); const n4 = await icons();
ok(n4 < n3 && (await ex(() => [...document.querySelectorAll('#mapCats button.on')].map((b) => b.dataset.c).join())) === 'GATES,MURALS,CARDS,VINYL', 'PLACES off too; the others stay on');
if (process.argv[2]) await page.screenshot({ path: process.argv[2].replace('.png', '-map.png') });
await chip('MAYHEM');
ok((await icons()) === n4 + 18, 'MAYHEM back on');

// grouped stats
await ex(() => document.getElementById('mStats').click()); await page.waitForTimeout(300);
const heads = await ex(() => [...document.querySelectorAll('#statsBox h4')].map((h) => h.textContent).join());
ok(heads === 'EXPLORATION,CHALLENGES,EDUCATION,ECONOMY,GENERAL', `stats grouped: ${heads}`);
ok(await ex(() => /FREE ROAM COMPLETION\s*0%/.test(document.querySelector('#statsBox .sRoam').textContent)), 'FREE ROAM COMPLETION 0% on a fresh save');
const roam = await ex(() => window.__dev.ex.roam());
ok(roam.parts.length === 7 && roam.parts.find((p) => p[0] === 'MAYHEM')[2] === 18, `7 categories, MAYHEM out of 18 playable (${roam.parts.map((p) => `${p[0]} ${p[2]}`).join(', ')})`);
if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
await ex(() => document.getElementById('mResume').click());

// one whole category = 1/7
await ex(() => { const f = window.__mound.explore.ex.found; f.G = ['G01', 'G02', 'G03', 'G04', 'G05', 'G06', 'G07', 'G08']; });
ok(Math.abs((await ex(() => window.__mound.explore.freeRoam)) - 14.2) < 0.11, `all 8 gates = 14.2% (${await ex(() => window.__mound.explore.freeRoam)})`);

// everything: 100% and the achievement, once
await ex(() => {
  const d = window.__dev.ex, f = window.__mound.explore.ex.found;
  const ids = (cat) => d.list(cat).map((e) => e.id);
  f.V = ids('vinyl'); f.C = ids('card'); f.H = ids('marker'); f.MU = ids('mural'); f.J = ids('jump'); f.MY = ids('mayhem');
});
ok(await page.waitForFunction(() => window.__dev.ex.save().ach.includes('FREE ROAM 100%'), null, { timeout: 20000 }).then(() => true, () => false), 'FREE ROAM 100% earned');
ok((await ex(() => window.__mound.explore.freeRoam)) === 100, '100% exactly');
ok((await ex(() => window.__dev.ex.save().claimed.filter((k) => k === 'freeroam:all').length)) === 1, 'claimed once');

// toggles survive a reload
await boot(undefined);
await openMap();
const on = await ex(() => [...document.querySelectorAll('#mapCats button.on')].map((b) => b.dataset.c).join());
ok(on === 'MAYHEM,GATES,MURALS,CARDS,VINYL', `toggles saved (${on})`);
ok(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
await browser.close();
console.log(fail.length ? `${fail.length} FAILED` : 'ALL OK');
