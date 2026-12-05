// Side jobs (jobs.ts): paramedic in Medic One, firefighter in Engine 9 (the real roof cannon), vigilante in a patrol
// car (ram the paper-tag suspect till they pull over), the MEMPHYS Water run in Big Blue, and a street race.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-jobs.mjs [shots-dir]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2] || '/tmp/jobs';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
const ok = (name, pass, info = '') => { console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${info}`); if (!pass) process.exitCode = 1; };
const shot = async (name) => { await page.waitForTimeout(400); try { await page.screenshot({ path: `${dir}/${name}.png`, timeout: 120000 }); } catch { console.log('(no shot ' + name + ')'); } };
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2500);
await page.evaluate(() => { window.__dev.clock(14); window.__mound.save.cash = 0; });
const ev = (f, a) => page.evaluate(f, a);
const obj = () => ev(() => document.getElementById('obj').textContent + ' | ' + document.getElementById('toast').textContent);
// get in a ride parked at (x, z) and press the job button
const board = (expr) => ev((expr) => {
  const m = window.__mound, d = window.__dev, v = eval(expr);
  d.tp(v.x + 3, v.z); m.enterVeh(v); v.doorT = 0; d.ff(0.4);
  d.input.press('job'); d.ff(0.1); d.input.release('job');
  return m.jobs.kind;
}, expr);
// park the car `back` meters short of (x, z), facing it
const park = (p, back = 0) => ev(([p, back]) => {
  const c = window.__mound.car, yaw = p.yaw ?? Math.atan2(p.x - c.x, p.z - c.z);
  c.x = p.x - Math.sin(yaw) * back; c.z = p.z - Math.cos(yaw) * back; c.yaw = yaw; c.v = 0; window.__dev.ff(0.1);
}, [p, back]);

// ---- PARAMEDIC
ok('Medic One is parked by Regional One', await ev(() => !!window.__mound.medicVeh));
ok('job button in Medic One starts paramedic', (await board('m.medicVeh')) === 'medic');
let pts = await ev(() => window.__mound.jobs.patients.map((p) => ({ x: p.at.x, z: p.at.z, yaw: p.at.yaw })));
ok('level 1: one patient on the curb', pts.length === 1, await obj());
await park(pts[0], 22); await shot('1-paramedic-patient');
await park(pts[0], 0); await ev(() => window.__dev.ff(5));
ok('patient walks to the back doors and boards', await ev(() => window.__mound.jobs.aboard === 1), await obj());
const er = await ev(() => { const e = window.__mound.jobs.er; return e && { x: e.x, z: e.z, yaw: e.yaw, name: e.name }; });
ok('nearest ER marked by its real name', !!er && /REGIONAL ONE|LE BONHEUR|METHODIST/.test(er.name), er?.name);
await park(er, 25); await shot('2-paramedic-er');
await park(er, 0); await ev(() => window.__dev.ff(0.3));
let cash = await ev(() => window.__mound.save.cash);
ok('dropped at the ER: paid', cash > 0, `$${cash}`);
await ev(() => window.__dev.ff(3));
ok('level 2 comes in with two patients', await ev(() => window.__mound.jobs.level === 2 && window.__mound.jobs.patients.length === 2), await obj());
await ev(() => { window.__dev.input.press('job'); window.__dev.ff(0.1); window.__dev.input.release('job'); });
ok('job button again quits', await ev(() => !window.__mound.jobs.on));

// ---- FIREFIGHTER (the real cannon: hold FIRE)
await ev(() => window.__mound.exitCar()); await ev(() => window.__dev.ff(1));
ok('Engine 9: sirens on starts firefighter', await ev(() => {
  const m = window.__mound, d = window.__dev, v = m.engine;
  d.tp(v.x + 3, v.z); m.enterVeh(v); v.doorT = 0; d.ff(0.4);
  d.input.press('horn'); d.ff(0.1); d.input.release('horn');
  return m.jobs.kind === 'fire' && v.sirenOn;
}));
const fires = await ev(() => window.__mound.jobs.fires.map((f) => ({ x: f.at.x, z: f.at.z, yaw: f.at.yaw })));
ok('a fire is burning', fires.length >= 1, await obj());
await park(fires[0], 14); await shot('3-fire-burning');
const t0 = await ev(() => window.__mound.jobs.fires[0].hp);
await ev(() => { window.__dev.input.press('fire'); window.__dev.ff(1.2); });
await shot('4-fire-cannon');
const out = await ev(() => { const d = window.__dev, f = window.__mound.jobs.fires[0]; let t = 1.2; for (let i = 0; i < 40 && f.hp > 0; i++) { d.ff(0.25); t += 0.25; } d.input.release('fire'); return { hp: f.hp, t }; });
ok('the roof cannon puts it out', out.hp <= 0, `hp ${t0} -> ${out.hp.toFixed(2)} in ${out.t} s`);
await ev(() => window.__dev.ff(1)); await shot('5-fire-out');
await ev(() => { const m = window.__mound; m.jobs.end('', ''); m.exitCar(); m.heat.drop(9); window.__dev.ff(1); });

// ---- VIGILANTE: a patrol car (a stand-in for one you took: the light bar is what makes it a patrol car)
ok('patrol car: job button starts vigilante', (await board("(() => { const c = window.__mound.car ?? {}; const v = m.rosterVeh('metro-patrol', m.blue.x + 30, m.blue.z, 0); v.lights = []; return v; })()")) === 'vigil', await obj());
const s0 = await ev(() => { const s = window.__mound.jobs.suspect; return s && { x: s.r.x, z: s.r.z, s: s.r.s }; });
ok('a suspect is out there', !!s0);
await ev(() => window.__dev.ff(4));
const s1 = await ev(() => { const s = window.__mound.jobs.suspect.r; return { x: s.x, z: s.z, yaw: s.yaw, v: s.v, s: s.s }; });
ok('the suspect drives off along the streets', s1.s > 20, `${Math.round(s1.s)} m at ${Math.round(s1.v)} m/s`);
await park({ x: s1.x, z: s1.z, yaw: s1.yaw }, 14); await shot('6-vigilante-chase');
const caught = await ev(() => {
  const m = window.__mound, d = window.__dev, j = m.jobs;
  for (let k = 0; k < 40 && !j.suspect?.caught; k++) {
    const r = j.suspect.r, c = m.car; c.yaw = r.yaw; c.x = r.x - Math.sin(r.yaw) * 4.6; c.z = r.z - Math.cos(r.yaw) * 4.6; c.v = r.v + 12; d.ff(0.55);
  }
  return { caught: !!j.suspect?.caught, hp: j.suspect?.hp };
});
ok('rammed till they pull over', caught.caught, JSON.stringify(caught));
await ev(() => window.__dev.ff(1.6)); await shot('7-vigilante-busted');
await ev(() => { const m = window.__mound; m.jobs.end('', ''); m.exitCar(); m.heat.drop(9); window.__dev.ff(1); });

// ---- MEMPHYS WATER RUN in Big Blue
ok('Big Blue: job button starts a water run', (await board('m.blue')) === 'deliver', await obj());
const stops = await ev(() => window.__mound.jobs.stops.map((s) => ({ x: s.at.x, z: s.at.z, yaw: s.at.yaw })));
ok('three or more orders', stops.length >= 3);
await park(stops[0], 20); await shot('8-water-run');
const c0 = await ev(() => window.__mound.save.cash);
for (const s of stops) { await park(s, 0); await ev(() => window.__dev.ff(0.3)); }
ok('every order delivered and paid', await ev(() => !window.__mound.jobs.on && window.__mound.save.jobs.runs === 1), `+$${(await ev(() => window.__mound.save.cash)) - c0}`);
await ev(() => { window.__mound.exitCar(); window.__dev.ff(1); });

// ---- STREET RACE
const spots = await ev(() => window.__mound.jobs.raceSpots);
ok('four race starts on the map', spots.length === 4, spots.map((s) => s.id).join(','));
await ev((p) => { const m = window.__mound, d = window.__dev; const v = m.rosterVeh('velari', p.x, p.z, p.yaw); d.tp(v.x + 3, v.z); m.enterVeh(v); v.doorT = 0; d.ff(0.6); }, spots[1]);
ok('stop in the beam: the race starts', await ev(() => window.__mound.jobs.kind === 'race'), await obj());
await ev(() => window.__dev.ff(1)); await shot('9-race-grid');
await ev(() => window.__dev.ff(9));
const riv = await ev(() => window.__mound.jobs.race.rivals.map((r) => Math.round(r.s)));
ok('rivals race off down the route', riv.every((s) => s > 60), riv.join(','));
await ev(() => { const m = window.__mound, r = m.jobs.race.rivals[0], c = m.car; c.x = r.x - Math.sin(r.yaw) * 12; c.z = r.z - Math.cos(r.yaw) * 12; c.yaw = r.yaw; c.v = r.v; window.__dev.ff(0.2); });
await shot('10-race-rivals');
const res = await ev(() => {
  const m = window.__mound, j = m.jobs, d = window.__dev, c0 = m.save.cash;
  while (j.race) { const p = j.race.checks[j.race.i]; m.car.x = p.x; m.car.z = p.z; m.car.v = 0; d.ff(0.05); }
  return { cash: m.save.cash - c0, wins: m.save.jobs.wins };
});
ok('checkpoints in order: you win and get paid', res.wins.includes('union') && res.cash >= 400, JSON.stringify(res));
ok('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
