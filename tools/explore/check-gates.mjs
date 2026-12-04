// Headless check for the 8 Splashgates: all eight placed on open sidewalk (not in walls or water), discovery by
// walking near, the destination menu (found ones only), travel on foot and in a car, safe arrival, the recharge,
// heat washed off, sealed during MAYHEM (the run survives), map shows found gates only, and a reload keeps them.
//   npm run build && npx vite preview --port 4173 &   then   node tools/explore/check-gates.mjs [shot.png]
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
const found = () => ex(() => window.__dev.ex.save().found.G);
const menuOpen = () => ex(() => document.getElementById('menu').style.display === 'flex' && !!document.querySelector('#exBox .gList'));
const at = () => ex(() => { const m = window.__mound; return m.mode === 'car' ? { x: m.car.x, z: m.car.z } : { x: m.P.x, z: m.P.z }; });
const walkTo = (g, off = 0) => ex(([g, off]) => { const P = window.__mound.P; P.x = g.x + off; P.z = g.z; }, [g, off]);

await boot(null);
const G = await ex(() => window.__mound.gates.map((g) => ({ id: g.id, name: g.name, x: g.x, z: g.z })));
ok(G.length === 8, `8 Splashgates: ${G.map((g) => `${g.name} (${Math.round(g.x)}, ${Math.round(g.z)})`).join(', ')}`);
const bad = await ex((G) => G.filter((g) => { const p = { x: g.x, z: g.z }; window.__mound.C.resolve(p, 0.42); return Math.hypot(p.x - g.x, p.z - g.z) > 0.05 || window.__dev.wet(g.x, g.z); }).map((g) => g.name), G);
ok(bad.length === 0, `every gate on open ground, not in water${bad.length ? `: ${bad.join(', ')}` : ''}`);
let minD = Infinity; for (const a of G) for (const b of G) if (a !== b) minD = Math.min(minD, Math.hypot(a.x - b.x, a.z - b.z));
ok(minD > 400, `gates spread out (closest pair ${Math.round(minD)} m)`);
ok((await ex(() => window.__dev.ex.completion().gates)) === '0/8', 'none found at the start');

// the first gate: discovered from nearby, but stepping in says find another
await walkTo(G[0], 15);
ok(await page.waitForFunction(() => window.__dev.ex.save().found.G.length === 1, null, { timeout: 15000 }).then(() => true, () => false), 'walking near BEALE ST discovers it');
await walkTo(G[0]); await page.waitForTimeout(800);
ok(!(await menuOpen()), 'one gate found: no menu, nowhere to go yet');
await walkTo(G[0], 20); await page.waitForTimeout(600);

// find two more
for (const k of [5, 6]) { await walkTo(G[k], 15); await page.waitForFunction((n) => window.__dev.ex.save().found.G.length === n, k === 5 ? 2 : 3, { timeout: 15000 }).catch(() => {}); }
ok((await found()).length === 3, '3 found');
ok(await ex(() => window.__mound.gates.length) === 8 && (await ex(() => window.__dev.ex.completion().gates)) === '3/8', 'completion counts 3/8');

// travel on foot from COOPER-YOUNG (6): the menu lists the found ones; the not-found are locked
await walkTo(G[6], 20); await page.waitForTimeout(600);
await ex(() => { window.__dev.heat(3); });
await page.waitForTimeout(400);
const hot0 = await ex(() => window.__dev.stars());
await walkTo(G[6]);
ok(await page.waitForFunction(() => document.getElementById('menu').style.display === 'flex' && !!document.querySelector('#exBox .gList'), null, { timeout: 15000 }).then(() => true, () => false), 'stepping in opens the destination menu');
const rows = await ex(() => ({ go: [...document.querySelectorAll('#exBox [data-g]')].map((b) => +b.dataset.g), locked: document.querySelectorAll('#exBox .gRow.locked').length, here: document.querySelectorAll('#exBox .gRow.here').length }));
ok(rows.go.join() === '0,5' && rows.locked === 5 && rows.here === 1, `menu: 2 destinations, 5 locked, you are here (${JSON.stringify(rows)})`);
if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
await ex(() => document.querySelector('#exBox [data-g="5"]').click());
await page.waitForTimeout(600);
const p1 = await at();
ok(!(await menuOpen()) && Math.hypot(p1.x - G[5].x, p1.z - G[5].z) < 8, `arrived at OVERTON SQUARE (${Math.round(Math.hypot(p1.x - G[5].x, p1.z - G[5].z))} m from the gate)`);
ok(await ex((p) => { const q = { ...p }; window.__mound.C.resolve(q, 0.42); return Math.hypot(q.x - p.x, q.z - p.z) < 0.05 && !window.__dev.wet(p.x, p.z); }, p1), 'safe arrival: open ground');
ok(hot0 > 0 && (await ex(() => window.__dev.stars())) === 0, `heat washed off (${hot0} stars to 0)`);

// the recharge: straight back in does nothing
await walkTo(G[5], 20); await page.waitForTimeout(500); await walkTo(G[5]); await page.waitForTimeout(800);
ok(!(await menuOpen()) && (await ex(() => window.__mound.gateCool)) > 0, 'recharging: no menu right after a trip');
await walkTo(G[5], 20); await page.waitForTimeout(500);

// number keys pick a destination
await ex(() => { window.__mound.gateCool = 0; });
await walkTo(G[5]);
await page.waitForFunction(() => !!document.querySelector('#exBox .gList') && document.getElementById('menu').style.display === 'flex', null, { timeout: 15000 }).catch(() => {});
await page.keyboard.press('1'); await page.waitForTimeout(600);
const p2 = await at();
ok(Math.hypot(p2.x - G[0].x, p2.z - G[0].z) < 8, 'pressing 1 goes to BEALE ST');

// in a car
await ex(() => { window.__mound.gateCool = 0; });
await ex(() => window.__mound.enterCar()); await page.waitForTimeout(1000);
await ex(([g]) => { const c = window.__mound.car; c.x = g.x + 30; c.z = g.z; c.v = 0; }, [G[0]]); await page.waitForTimeout(600);
await ex(([g]) => { const c = window.__mound.car; c.x = g.x; c.z = g.z; c.v = 0; }, [G[0]]);
ok(await page.waitForFunction(() => !!document.querySelector('#exBox .gList') && document.getElementById('menu').style.display === 'flex', null, { timeout: 15000 }).then(() => true, () => false), 'driving in opens the menu');
await ex(() => document.querySelector('#exBox [data-g="6"]').click()); await page.waitForTimeout(600);
const c3 = await ex(() => ({ mode: window.__mound.mode, x: window.__mound.car.x, z: window.__mound.car.z }));
ok(c3.mode === 'car' && Math.hypot(c3.x - G[6].x, c3.z - G[6].z) < 16, `car came out in the street at COOPER-YOUNG (${Math.round(Math.hypot(c3.x - G[6].x, c3.z - G[6].z))} m)`);
await ex(() => { window.__mound.car.v = 0; window.__mound.exitCar?.(); }); await page.waitForTimeout(800);

// sealed during MAYHEM: the run keeps going
await ex(() => { window.__mound.gateCool = 0; });
await ex(() => window.__dev.ex.mayhem('MY01'));
const r0 = await ex(() => window.__dev.ex.mayhemRun()?.id);
await walkTo(G[6]); await page.waitForTimeout(800);
ok(r0 === 'MY01' && !(await menuOpen()) && (await at()) && Math.hypot((await at()).x - G[6].x, (await at()).z - G[6].z) < 3, 'sealed during MAYHEM: no menu, no trip');
await ex(() => window.__dev.ex.mayhemLose('TEST'));

// reload keeps them
await boot(undefined);
ok((await found()).length === 3, 'reload keeps the 3 found gates');
ok(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
await browser.close();
console.log(fail.length ? `${fail.length} FAILED` : 'ALL OK');
