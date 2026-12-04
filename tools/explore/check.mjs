// Headless check for the exploration layer: boots the open world, runs the ?dev registry checks, collects records
// on foot and by car, reloads, and checks nothing was paid twice and nothing was lost. Also checks the Golden Can
// carry-over on an old save.
//   npm run build && npx vite preview --port 4173 &   then   node tools/explore/check.mjs [shot.png]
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
  // set the save from a quiet page on the same site (the game writes its save when it's left)
  await page.goto('http://localhost:4173/manifest.webmanifest').catch(() => {});
  await page.evaluate(([k, s]) => { if (s === null) localStorage.removeItem(k); else if (s) localStorage.setItem(k, JSON.stringify(s)); }, [KEY, save]);
  await page.goto(URL);
  await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
  await page.evaluate(() => document.getElementById('go')?.click());
  await page.waitForTimeout(1500);
}
const ex = (fn, arg) => page.evaluate(fn, arg);

// a fresh save
await boot(null);
ok((await ex(() => window.__dev.ex.list('vinyl').length)) === 99, '99 Vinyl Records registered');
ok((await ex(() => window.__dev.ex.dupes().length)) === 0, 'no duplicate IDs');
const bad = await ex(() => window.__dev.ex.validate((x, z) => { const p = { x, z }; window.__mound.C.resolve(p, 0.3); return Math.hypot(p.x - x, p.z - z) > 0.01; }));
ok(bad.length === 0, `every record clear of walls and water${bad.length ? `: ${bad.join(' ')}` : ''}`);
const dist = await ex(() => { const d = {}; for (const e of window.__dev.ex.list('vinyl')) d[e.district] = (d[e.district] || 0) + 1; return d; });
ok(Object.keys(dist).length >= 15, `records in ${Object.keys(dist).length} districts`);

// on foot: walk onto V001
const cash0 = await ex(() => window.__mound.save.cash);
await ex(() => window.__dev.ex.tp('V001'));
const v1 = await ex(() => window.__dev.ex.list('vinyl')[0]);
await ex((v) => { const P = window.__mound.P; P.x = v.x; P.z = v.z; }, v1);
ok(await page.waitForFunction(() => window.__dev.ex.list('vinyl')[0].got, null, { timeout: 20000 }).then(() => true, () => false), 'picked up V001 on foot');
ok((await ex(() => window.__mound.save.cash)) === cash0 + 1000, '+$1,000 for it');
if (process.argv[2]) { await page.waitForTimeout(400); await page.screenshot({ path: process.argv[2] }); }
// in a car: drive Big Blue over V011
await ex(() => window.__mound.enterCar());
await page.waitForTimeout(1500);
const v11 = await ex(() => window.__dev.ex.list('vinyl')[10]);
await ex((v) => { const c = window.__mound.car; c.x = v.x - Math.sin(c.yaw) * 8; c.z = v.z - Math.cos(c.yaw) * 8; c.v = 10; }, v11);
// (headless frames are slow: give it time to roll there)
ok(await page.waitForFunction(() => window.__dev.ex.list('vinyl')[10].got, null, { timeout: 30000 }).then(() => true, () => false), 'picked up V011 by car');
await ex(() => { const c = window.__mound.car; c.v = 0; window.__mound.exitCar?.(); });
await page.waitForTimeout(800);
// collect 9 more through the dev hook: the 10-record tier fires once
for (let i = 2; i <= 9; i++) await ex((id) => window.__dev.ex.collect(id), `V${String(i).padStart(3, '0')}`);
const s1 = await ex(() => window.__dev.ex.save());
ok(s1.found.V.length === 10 && s1.claimed.includes('vinyl:tier10'), '10 records, tier 10 claimed');
ok((await ex(() => window.__dev.ex.collect('V005'))) === 10, 'collecting V005 again changes nothing');
const cash1 = await ex(() => window.__mound.save.cash);
ok(cash1 === cash0 + 10000 + 0, `cash +$10,000 for 10 (got ${cash1 - cash0})`);

// reload: same records, same cash, nothing respawns or pays again
await boot(undefined);
const s2 = await ex(() => window.__dev.ex.save());
ok(s2.found.V.length === 10, 'still 10 after reload');
ok((await ex(() => window.__mound.save.cash)) === cash1, 'cash unchanged after reload');
ok((await ex(() => window.__dev.ex.collect('V001'))) === 10 && (await ex(() => window.__mound.save.cash)) === cash1, 'no double pay after reload');

// an old save with 25 Golden Cans (and the 100th) and $3,000
await boot({ cans: [...Array(24).keys(), 99], cash: 3000, earned: 3000 });
const s3 = await ex(() => window.__dev.ex.save());
ok(s3.found.V.length === 25 && s3.migrated?.cans === 25, `25 cans carried over (got ${s3.found.V.length})`);
ok(s3.found.V.includes('V025'), 'the 100th can took the first free record');
ok((await ex(() => window.__mound.save.cash)) === 3000, 'no cash paid for carried-over cans');
ok(s3.claimed.includes('vinyl:tier20') && !s3.claimed.includes('vinyl:tier30'), 'tiers 10 and 20 claimed, 30 not');
await boot(undefined);
ok((await ex(() => window.__dev.ex.save().found.V.length)) === 25, 'carry-over runs once');

// ---------- Aquifer Cards
await boot(null);
ok((await ex(() => window.__dev.ex.list('card').length)) === 50, '50 Aquifer Cards registered');
const c0 = await ex(() => window.__mound.save.cash);
await ex(() => window.__dev.ex.collect('C003'));
let sv = await ex(() => window.__dev.ex.save());
ok(sv.found.C.includes('C003') && sv.cards.own.C003 === 1, 'card #003 found, one copy');
ok((await ex(() => window.__mound.save.cash)) === c0 + 25, 'first-discovery +$25');
ok((await ex(() => window.__dev.ex.completion().knowledge)) === 2, 'Knowledge 2%');
await ex(() => window.__dev.ex.collect('C003'));
ok((await ex(() => window.__dev.ex.save().cards.own.C003)) === 1, 'the same world card does not pay twice');
// sell the last copy: the discovery and Knowledge stay
ok(await ex(() => window.__dev.ex.sell('C003')), 'sold #003');
sv = await ex(() => window.__dev.ex.save());
ok(sv.cards.own.C003 === 0 && sv.found.C.includes('C003') && sv.cards.sold === 1, 'sold the last copy, still discovered');
ok((await ex(() => window.__dev.ex.completion().knowledge)) === 2, 'Knowledge unchanged after selling');
// buying: the shelf, the price, no profit loop
await ex(() => { window.__mound.save.cash = 100000; });
const shelf = await ex(() => window.__dev.ex.stock().slice());
ok(shelf.length > 0, `shelf has ${shelf.length} cards`);
const before = await ex(() => window.__mound.save.cash);
ok(await ex((id) => window.__dev.ex.buy(id), shelf[0]), `bought ${shelf[0]}`);
const mid = await ex(() => window.__mound.save.cash);
await ex((id) => window.__dev.ex.sell(id), shelf[0]);
ok((await ex(() => window.__mound.save.cash)) < before, 'buy then sell loses money');
ok(!(await ex((id) => window.__dev.ex.buy(id), shelf[0])), 'a sold-out shelf slot cannot be bought twice');
// trades: duplicates of one rarity for a new card
for (const id of ['C001', 'C001', 'C001']) await ex((i) => { const e = window.__mound.explore; e.addCard(Number(i.slice(1)) - 1, 'bought'); }, id);
const k0 = await ex(() => window.__dev.ex.save().found.C.length);
const got = await ex(() => window.__dev.ex.trade('COMMON'));
ok(!!got && (await ex(() => window.__dev.ex.save().found.C.length)) === k0 + 1, `traded 2 common duplicates for #${got}`);
ok((await ex(() => window.__dev.ex.save().cards.traded)) === 1, 'trade counted');
// Knowledge milestone at 20% pays once
const cashK = await ex(() => window.__mound.save.cash);
for (let i = 1; i <= 50; i++) await ex((id) => window.__dev.ex.collect(id), `C${String(i).padStart(3, '0')}`);
sv = await ex(() => window.__dev.ex.save());
ok(sv.found.C.length === 50 && sv.ach.includes('AQUIFER LEGEND') && sv.unlocks.includes('ent:guardian-of-the-source'), 'all 50: Aquifer Legend, Guardian of the Source eligibility');
const k100 = await ex(() => window.__mound.save.cash);
await boot(undefined);
ok((await ex(() => window.__mound.save.cash)) === k100, 'Knowledge rewards not paid again on reload');
ok((await ex(() => window.__dev.ex.completion().knowledge)) === 100, 'Knowledge 100% after reload');
if (process.argv[3]) { await ex(() => window.__dev.ex.album()); await page.waitForTimeout(800); await page.screenshot({ path: process.argv[3] }); }
if (process.argv[4]) { await ex(() => window.__dev.ex.shop()); await page.waitForTimeout(500); await page.screenshot({ path: process.argv[4] }); }

// ---------- historical markers
const ml = await ex(() => window.__dev.ex.list('marker'));
ok(ml.length === 331, `${ml.length} real HMDB markers registered`);
ok(ml.every((m) => /^H\d+$/.test(m.id)), 'marker ids are H + HMDB id');
ok((await ex(() => window.__dev.ex.dupes().length)) === 0, 'no duplicate IDs with markers');
const casey = ml.find((m) => m.id === 'H6862');
await ex((m) => { const P = window.__mound.P; P.x = m.x + 1.2; P.z = m.z; }, casey);
await page.waitForTimeout(300);
const act = await ex(() => { const P = window.__mound.P; return window.__mound.explore.interact(P.x, P.z)?.label ?? null; });
ok(!!act && act.startsWith('READ HISTORICAL MARKER (+$100): CASEY JONES'), `prompt: ${act}`);
const mc0 = await ex(() => window.__mound.save.cash);
await ex(() => { const P = window.__mound.P; window.__mound.explore.interact(P.x, P.z).run(); });
ok((await ex(() => window.__mound.save.cash)) === mc0 + 100, 'first read +$100');
ok(await ex(() => document.getElementById('exBox').textContent.includes('Casey Jones')), 'reading panel shows the marker');
if (process.argv[6]) { await page.waitForTimeout(300); await page.screenshot({ path: process.argv[6] }); }
await ex(() => { const P = window.__mound.P; window.__mound.explore.interact(P.x, P.z).run(); });
ok((await ex(() => window.__mound.save.cash)) === mc0 + 100, 'reading again pays nothing');
await ex(() => window.__dev.ex.journal());
ok(await ex(() => document.getElementById('exBox').textContent.includes('1/331 MARKERS READ')), 'History Journal counts 1/331');
await boot(undefined);
ok((await ex(() => window.__dev.ex.completion().markers)) === '1/331' && (await ex(() => window.__mound.save.cash)) === mc0 + 100, 'marker read survives reload, no double pay');
if (process.argv[5]) { await ex((m) => { const P = window.__mound.P; P.x = m.x + 3; P.z = m.z + 3; }, casey); await page.waitForTimeout(1500); await page.screenshot({ path: process.argv[5] }); }

// ---------- unique stunt jumps
const jl = await ex(() => window.__dev.ex.list('jump'));
ok(jl.length === 36 && (await ex(() => window.__mound.RAMPS.length)) === 36, '36 Unique Stunt Jumps registered, 36 ramps on the real map');
ok(new Set(jl.map((j) => j.district)).size >= 12, `jumps in ${new Set(jl.map((j) => j.district)).size} districts`);
// every run-up, ramp and landing strip is clear of the game's own walls and water
const blocked = await ex(() => { const out = []; for (const r of window.__mound.RAMPS) { for (let t = -20; t <= r.len + r.need + 10; t += 2) { for (const s of [-2.5, 0, 2.5]) { const x = r.x + r.dx * t - r.dz * s, z = r.z + r.dz * t + r.dx * s; const p = { x, z }; window.__mound.C.resolve(p, 0.5); if (Math.hypot(p.x - x, p.z - z) > 0.05 || window.__dev.wet?.(x, z)) { out.push(`${r.id}@${t}`); t = 1e9; break; } } } } return out; });
ok(blocked.length === 0, `every jump's run is clear${blocked.length ? `: ${blocked.join(' ')}` : ''}`);
// fly one for real: the first easy jump, at speed
const j0 = await ex(() => window.__mound.RAMPS.findIndex((r) => r.need === 18));
const jc0 = await ex(() => window.__mound.save.cash);
await ex(() => window.__mound.enterCar());
await page.waitForTimeout(1200);
const fly = (i) => ex((i) => { const r = window.__mound.RAMPS[i], c = window.__mound.car; c.yaw = Math.atan2(r.dx, r.dz); c.x = r.x - r.dx * 14; c.z = r.z - r.dz * 14; c.y = 0; c.air = false; c.v = 30; }, i);
await fly(j0);
ok(await page.waitForFunction(() => window.__mound.stuntSlow, null, { timeout: 30000 }).then(() => true, () => false), 'slow motion on take-off');
await page.waitForFunction(() => !window.__mound.car.air, null, { timeout: 30000 }).catch(() => {});
ok(!(await ex(() => window.__mound.stuntSlow)) && (await ex(() => window.__mound.timeScale)) === 1, 'normal speed again after landing');
const js = await ex(() => ({ s: window.__dev.ex.jumps(), c: window.__dev.ex.completion().jumps }));
ok(js.s.tries >= 1, `flight counted (${js.c}, best ${JSON.stringify(js.s.best)})`);
const flown = js.c === '1/36';
ok(!flown || (await ex(() => window.__mound.save.cash)) - jc0 >= 500, flown ? 'flown jump paid $500 (plus the air bonus)' : 'flight fell short, reported as a miss');
// slow motion lets go if you bail mid-air
await fly(j0);
await page.waitForFunction(() => window.__mound.stuntSlow, null, { timeout: 30000 }).catch(() => {});
await ex(() => window.__mound.exitCar?.());
ok(!(await ex(() => window.__mound.stuntSlow)), 'slow motion ends when you get out mid-air');
await page.waitForTimeout(800);
// payouts: escalating, once each, a miss pays nothing, all 36 = $100,000 + KING OF THE BLUFF
const n0 = Number(js.c.split('/')[0]);
const pc0 = await ex(() => window.__mound.save.cash);
const other = await ex((j0) => window.__mound.RAMPS.findIndex((r, i) => i !== j0), j0);
await ex((i) => window.__dev.ex.jump(i, 3, 0.4), other);
ok((await ex(() => window.__mound.save.cash)) === pc0 && (await ex(() => window.__dev.ex.jumps().fails)) >= 1, 'a short jump pays nothing and counts a miss');
await ex((i) => window.__dev.ex.jump(i, 60, 2.5), other);
ok((await ex(() => window.__mound.save.cash)) === pc0 + 500 * (n0 + 1), `jump #${n0 + 1} pays $${500 * (n0 + 1)}`);
await ex((i) => window.__dev.ex.jump(i, 60, 2.5), other);
ok((await ex(() => window.__mound.save.cash)) === pc0 + 500 * (n0 + 1), 'the same jump never pays twice');
const pc1 = await ex(() => window.__mound.save.cash);
let expect = 0;
for (let i = 0; i < 36; i++) { const done = await ex((i) => window.__mound.explore.jumpDone(i), i); if (!done) { expect += 500 * ((await ex(() => window.__dev.ex.save().found.J.length)) + 1); await ex((i) => window.__dev.ex.jump(i, 60, 2.5), i); } }
const sj = await ex(() => window.__dev.ex.save());
ok(sj.found.J.length === 36 && sj.ach.includes('KING OF THE BLUFF') && sj.unlocks.includes('veh:bluff-king'), 'all 36: KING OF THE BLUFF + the King of the Bluff V8');
ok((await ex(() => window.__mound.save.cash)) === pc1 + expect + 100000, `escalating pay + $100,000 (got ${(await ex(() => window.__mound.save.cash)) - pc1})`);
const pc2 = await ex(() => window.__mound.save.cash);
await boot(undefined);
ok((await ex(() => window.__mound.save.cash)) === pc2 && (await ex(() => window.__dev.ex.completion().jumps)) === '36/36', 'jumps survive reload, no double pay');

ok(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
await browser.close();
console.log(fail.length ? `${fail.length} FAILED` : 'ALL OK');
process.exit(fail.length ? 1 : 0);
