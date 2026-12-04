// Headless check for MAYHEM: registry, arenas, a real run on foot (start by walking in, targets, HUD, completion,
// pay, cleanup), a failed run (relocation, cooldown, cleanup), a lent blaster going back, a driving run through
// gates, a soak run, a survival run, robots hurting Mane, no overlap, escalating pay once each, and a reload.
//   npm run build && npx vite preview --port 4173 &   then   node tools/explore/check-mayhem.mjs [shot.png]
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
const cash = () => ex(() => window.__mound.save.cash);
const runOf = () => ex(() => window.__dev.ex.mayhemRun());
const hitAll = () => ex(() => { for (const t of window.__dev.ex.mayhemTargets()) for (let k = 0; k < 6; k++) { window.__mound.explore.mayhemWet({ x: t.x, z: t.z, y: 0.8, r: 0.5, power: 1 }); window.__mound.explore.run && (window.__mound.explore.run.tg.forEach((q) => (q.wetT = 0))); } });

await boot(null);
const spots = await ex(() => window.__dev.ex.mayhemSpots());
ok(spots.length === 20 && spots.filter((s) => s.status === 'live').length === 18, '20 MAYHEM challenges registered, 18 playable, 2 planned');
ok(spots.filter((s) => s.status === 'planned').map((s) => s.id).join() === 'MY14,MY15', 'Rooftop Rumble and RC Rampage are the planned ones');
const bad = await ex(() => window.__dev.ex.validate((x, z) => { const p = { x, z }; window.__mound.C.resolve(p, 0.3); return Math.hypot(p.x - x, p.z - z) > 0.01; }).filter((id) => id.startsWith('MY')));
ok(bad.length === 0, `every bolt on open ground (River Ruckus on the water)${bad.length ? `: ${bad.join(' ')}` : ''}`);
ok(new Set(spots.map((s) => `${Math.round(s.a.x)},${Math.round(s.a.z)}`)).size === 20, 'twenty different arenas');

// MY01 on foot: walk into the bolt
const c0 = await cash();
const s1 = spots.find((s) => s.id === 'MY01');
await ex((p) => { const P = window.__mound.P; P.x = p.x + 0.5; P.z = p.z; }, s1.at);
ok(await page.waitForFunction(() => window.__dev.ex.mayhemRun()?.id === 'MY01', null, { timeout: 20000 }).then(() => true, () => false), 'walking into the bolt starts BOTTLE BASH');
let r = await runOf();
ok(r.live === 25 && r.need === 25, `25 bottles out (${r.live})`);
ok(await ex(() => document.getElementById('mayhemHud').style.display === 'block' && document.getElementById('mayhemHud').textContent.includes('TIME REMAINING')), 'HUD shows the timer and targets');
ok(!(await ex(() => window.__dev.ex.mayhem('MY02'))), 'no second challenge while one runs');
await page.waitForTimeout(2500);
ok((await runOf()).t < 120, 'the clock runs');
if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
await ex(() => { window.__lastRoot = window.__mound.explore.run.root; });
await hitAll();
await page.waitForTimeout(400);
ok((await runOf()) === null, 'all 25 down: run over');
ok((await cash()) === c0 + 500, 'first MAYHEM pays $500');
ok(await ex(() => document.getElementById('mayhemHud').style.display === 'none'), 'HUD gone');
ok(await ex(() => !window.__lastRoot.parent), 'targets cleaned up');
let st = await ex(() => window.__dev.ex.save());
ok(st.found.MY.includes('MY01') && st.mayhem.best.MY01 > 0, `MY01 complete, best ${st.mayhem.best.MY01}`);

// replay: no pay again, best kept
await ex((p) => { const P = window.__mound.P; P.x = p.x + 0.5; P.z = p.z; }, s1.at); await page.waitForTimeout(600);
ok(!(await runOf()) && (await ex(() => window.__mound.explore.mayCool)) > 0, 'cooldown: walking straight back in starts nothing');
await ex(() => { window.__mound.explore.mayCool = 0; }); await page.waitForTimeout(600);
ok(!(await runOf()), 'standing on a finished bolt does not restart it');
await page.waitForFunction(() => !window.__dev.ex.mayhemRun(), null, { timeout: 20000 }).catch(() => {}); await ex(() => { window.__mound.explore.mayCool = 0; });
await ex(() => window.__dev.ex.mayhem('MY01')); await hitAll(); await page.waitForTimeout(300);
ok((await cash()) === c0 + 500, 'replaying MY01 pays nothing');

// a failed run: MY02 robots chase and hurt Mane, then it fails and moves to its other arena
await ex(() => { window.__mound.hyd = 100; });
const s2 = spots.find((s) => s.id === 'MY02');
await ex((p) => { const P = window.__mound.P; P.x = p.x; P.z = p.z; }, s2.at);
await page.waitForFunction(() => !window.__dev.ex.mayhemRun(), null, { timeout: 20000 }).catch(() => {}); await ex(() => { window.__mound.explore.mayCool = 0; });
await ex(() => window.__dev.ex.mayhem('MY02'));
ok((await runOf())?.id === 'MY02', 'ROBOT RUMBLE started');
const hurt = await page.waitForFunction(() => window.__mound.hyd < 100, null, { timeout: 40000 }).then(() => true, () => false);
ok(hurt, 'the robots catch Mane and hurt him');
const kids = await ex(() => window.__mound.explore.run.root.parent === window.__mound.explore.run.root.parent && !!window.__mound.explore.run.root.parent);
await ex(() => window.__dev.ex.mayhemLose('TEST'));
st = await ex(() => window.__dev.ex.save());
ok(kids && (await runOf()) === null && st.mayhem.fails === 1, 'MAYHEM FAILED: counted, run gone');
ok(st.mayhem.at.MY02 === 1 && (await ex(() => window.__dev.ex.mayhemSpots().find((s) => s.id === 'MY02').at.x)) === s2.b.x, 'it moved to its secondary arena');
ok(!st.found.MY.includes('MY02') && (await cash()) === c0 + 500, 'no pay for a failed run');

// a lent blaster goes back: MY05 lends the Bluff Cannon
await page.waitForFunction(() => !window.__dev.ex.mayhemRun(), null, { timeout: 20000 }).catch(() => {}); await ex(() => { window.__mound.explore.mayCool = 0; });
const before = await ex(() => ({ c: [...window.__mound.carried], s: [...window.__mound.save.carried], a: window.__mound.ammo[5] }));
await ex(() => window.__dev.ex.mayhem('MY05'));
ok(await ex(() => window.__mound.carried.includes(5) && window.__mound.wpn === 5), 'Bluff Cannon lent for CAN CANNON');
await ex(() => window.__dev.ex.mayhemLose('TEST'));
const after = await ex(() => ({ c: [...window.__mound.carried], s: [...window.__mound.save.carried], a: window.__mound.ammo[5] }));
ok(JSON.stringify(after) === JSON.stringify(before), `carried blasters, the save and ammo are back as they were (${JSON.stringify(after.c)})`);

// a soak run
await page.waitForFunction(() => !window.__dev.ex.mayhemRun(), null, { timeout: 20000 }).catch(() => {}); await ex(() => { window.__mound.explore.mayCool = 0; });
await ex(() => window.__dev.ex.mayhem('MY07'));
await ex(() => { for (let i = 0; i < 12; i++) window.__mound.explore.mayhemSoak({ i }); });
await page.waitForTimeout(300);
ok((await ex(() => window.__dev.ex.save().found.MY.length)) === 2 && (await cash()) === c0 + 500 + 1000, 'HYDRATION NATION: 12 cooled off, #2 pays $1,000');

// a survival run: the clock running out is the win
await page.waitForFunction(() => !window.__dev.ex.mayhemRun(), null, { timeout: 20000 }).catch(() => {}); await ex(() => { window.__mound.explore.mayCool = 0; });
await ex(() => { window.__mound.hyd = 100; });
const st17 = await ex(() => window.__dev.ex.mayhem('MY17'));
await ex(() => { const r = window.__mound.explore.run; r.surviveT = 0.2; r.t = 0.2; });
const won17 = await page.waitForFunction(() => window.__dev.ex.save().found.MY.includes('MY17'), null, { timeout: 20000 }).then(() => true, () => false);
if (!won17) console.log(st17, await ex(() => ({ run: window.__dev.ex.mayhemRun(), hyd: window.__mound.hyd, note: document.getElementById('exNote')?.textContent })));
ok(won17, 'MANE VS. MACHINES: survived');

// a driving run through gates, in a car
await page.waitForFunction(() => !window.__dev.ex.mayhemRun(), null, { timeout: 20000 }).catch(() => {}); await ex(() => { window.__mound.explore.mayCool = 0; });
await ex(() => window.__mound.enterCar()); await page.waitForTimeout(1200);
const s12 = spots.find((s) => s.id === 'MY12');
await ex((p) => { const c = window.__mound.car; c.x = p.x + 1; c.z = p.z; c.v = 0; }, s12.at);
const in12 = await page.waitForFunction(() => window.__dev.ex.mayhemRun()?.id === 'MY12', null, { timeout: 20000 }).then(() => true, () => false);
if (!in12) console.log(await ex(() => ({ mode: window.__mound.mode, car: window.__mound.car && [window.__mound.car.x, window.__mound.car.z], P: [window.__mound.P.x, window.__mound.P.z], run: window.__dev.ex.mayhemRun(), cool: window.__mound.explore.mayCool, note: document.getElementById('exNote')?.textContent })));
ok(in12, 'driving into the bolt starts POTHOLE POWER');
for (let k = 0; k < 10; k++) {
  const t = await ex(() => window.__dev.ex.mayhemTargets()[0]);
  if (!t) break;
  await ex((t) => { const c = window.__mound.car; c.x = t.x; c.z = t.z; }, t);
  await page.waitForFunction((n) => (window.__dev.ex.mayhemRun()?.got ?? 99) > n, k, { timeout: 10000 }).catch(() => {});
}
ok(await page.waitForFunction(() => window.__dev.ex.save().found.MY.includes('MY12'), null, { timeout: 10000 }).then(() => true, () => false), 'all 10 gates: done');
await ex(() => { window.__mound.car.v = 0; window.__mound.exitCar?.(); }); await page.waitForTimeout(800);

// the rest, then the totals: escalating once each; all 18 playable doesn't give MAXIMUM MAYHEM (20 needed)
const cA = await cash();
let want = 0;
for (const s of spots.filter((s) => s.status === 'live')) {
  if ((await ex(() => window.__dev.ex.save().found.MY)).includes(s.id)) continue;
  await page.waitForTimeout(8200);
  await ex((id) => window.__dev.ex.mayhem(id), s.id);
  want += 500 * ((await ex(() => window.__dev.ex.save().found.MY.length)) + 1);
  await ex(() => window.__dev.ex.mayhemWin());
}
st = await ex(() => window.__dev.ex.save());
ok(st.found.MY.length === 18 && (await cash()) === cA + want, `18 of 20 done, escalating pay (+$${(await cash()) - cA})`);
ok(!st.ach.includes('MAXIMUM MAYHEM'), 'MAXIMUM MAYHEM waits for all 20');
const cB = await cash();
await boot(undefined);
ok((await cash()) === cB && (await ex(() => window.__dev.ex.completion().mayhem)) === '18/20', 'reload keeps it, pays nothing again');
ok(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
await browser.close();
console.log(fail.length ? `${fail.length} FAILED` : 'ALL OK');
process.exit(fail.length ? 1 : 0);
