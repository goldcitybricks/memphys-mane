// Headless check of the I-40 bridge drive: Mane's car is driven by a lane-keeping autopilot from Bass Pro Drive, up
// the ramp, over the harbor and Mud Island, out to the Arkansas work zone, turned round and driven back, one drawn
// frame per step (the stand height is set as a draw would set it, without drawing). It reports every frame where the car's height jumps
// (a bump), where it isn't riding the deck, or where it slows hard (hit something), then stops on the deck at a few
// places and gets out, checking Mane lands on the deck and not down in the river or on Mud Island.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-bridge.mjs [shots-dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${process.env.PORT || 4173}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const shots = process.argv[2];
await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, B = d.bridge;
  d.freeze(true);
  const road = Math.atan2(B.DX, B.DZ);
  window.__br = {
    // put the car on the bridge line at s, u heading west (back = east), and get in
    place(s, u, back = false) {
      if (m.mode === 'car') m.exitCar();
      const c = m.blue, [x, z] = B.PW(s, u); c.x = x; c.z = z; c.yaw = road + (back ? Math.PI : 0); c.v = 0; c.y = 0; c.air = false; c.vy = 0;
      delete c.model.root.userData.standY; c.model.root.position.set(x, 0, z);
      m.P.x = x; m.P.z = z; m.enterVeh(c); this.tick(0, 0); this.tick(0, 0);
    },
    tick(thr, steer, h = 1 / 60) {
      m.hyd = 100; d.input.setPad(steer, thr); d.ff(h); d.input.setPad(0, 0);
      const c = m.mode === 'car' ? m.car : m.P; d.stream(c.x, c.z); d.settle();
    },
    // drive with the gas at thr toward s1 in lane u0; returns the trace
    drive(s1, u0, thr = 1, maxT = 120) {
      const c = m.car, back = s1 < B.toSU(c.x, c.z)[0], out = [];
      let py = null;
      for (let t = 0; t < maxT; t += 1 / 60) {
        const [s, u] = B.toSU(c.x, c.z);
        if (back ? s <= s1 : s >= s1) break;
        let a = c.yaw - road - (back ? Math.PI : 0); while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
        const want = Math.max(-0.25, Math.min(0.25, 0.06 * (u - u0) * (back ? -1 : 1)));
        const steer = Math.max(-1, Math.min(1, 3 * (a - want)));
        const v0 = c.v;
        // one of the bridge's own trucks or cars right ahead in the lane (a slowdown there is traffic, not the road)
        const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), cy = (c.model.root.userData.standY ?? 0) + c.y;
        const ahead = [3, 6, 9].some((k) => m.world.bridgeTraffic?.near(c.x + fx * k, c.z + fz * k, cy, 2.5));
        this.tick(thr, steer);
        const sy = c.model.root.userData.standY, y = sy + c.y, [s2, u2] = B.toSU(c.x, c.z);
        const deck = Math.abs(u2) < 13.5 && s2 > 0 && s2 < 1565 ? B.deckY(s2) : null;
        // what was close when it slowed hard (to tell traffic from the road)
        let near;
        if (c.v - v0 < -0.8) {
          const R = (o, x, z, k) => { const dd = Math.hypot(x - c.x, z - c.z); return dd < 9 ? [k, +dd.toFixed(1), +((o.userData.standY ?? 0) - (c.model.root.userData.standY ?? 0)).toFixed(1)] : null; };
          near = [...m.traffic.cars.map((o) => R(o.model.root, o.x, o.z, 'car')), ...m.traffic.peds.map((o) => R(o.rig.root, o.x, o.z, 'ped')), ...m.vehicles.filter((o) => o !== c).map((o) => R(o.model.root, o.x, o.z, 'veh')), ...m.heat.units.map((o) => R(o.model.root, o.x, o.z, 'unit'))].filter(Boolean);
        }
        out.push({ near, t: +t.toFixed(2), s: +s2.toFixed(1), u: +u2.toFixed(2), y: +y.toFixed(2), deck: deck === null ? null : +deck.toFixed(2), v: +c.v.toFixed(1), dv: +(c.v - v0).toFixed(2), dy: py === null ? 0 : +(y - py).toFixed(3), air: c.air, traffic: ahead });
        py = y;
      }
      return out;
    },
  };
});
const summary = (name, tr) => {
  const off = tr.filter((f) => f.deck !== null && f.s > 5 && Math.abs(f.y - f.deck) > 0.35);
  const bumps = tr.filter((f, i) => i > 2 && Math.abs(f.dy - tr[i - 1].dy) > 0.08);
  const hits = tr.filter((f) => f.dv < -0.8 && !f.traffic && f.s > 5 && f.s < 1360), traffic = tr.filter((f) => f.dv < -0.8 && (f.traffic || f.s >= 1360 || f.s <= 5));
  const air = tr.filter((f) => f.air);
  const last = tr[tr.length - 1];
  console.log(`${name}: ${tr.length} frames, s ${tr[0]?.s} -> ${last?.s}, top ${Math.max(...tr.map((f) => Math.abs(f.v)))} m/s, off-deck ${off.length}, bumps ${bumps.length}, hits ${hits.length} (traffic or the work zone ${traffic.length}), airborne ${air.length}`);
  for (const f of [...off.slice(0, 6), ...bumps.slice(0, 10), ...hits.slice(0, 10)]) console.log('   ', JSON.stringify(f));
  return { off: off.length, bumps: bumps.length, hits: hits.length, air: air.length, end: last?.s };
};
const res = {};
// out: from the street east of the ramp's foot, up and over to the work zone
await page.evaluate(() => window.__br.place(-25, 6.6));
let tr = await page.evaluate(() => window.__br.drive(1440, 6.6));
res.out = summary('westbound to Arkansas', tr);
if (shots) { await page.evaluate(() => window.__dev.draw()); await page.screenshot({ path: `${shots}/bridge-work-zone.png` }); }
// back: turned round in the eastbound lanes, down to the street
await page.evaluate(() => window.__br.place(1360, -6.6, true));
tr = await page.evaluate(() => window.__br.drive(-20, -6.6));
res.back = summary('eastbound to Memphis', tr);
// exits: stop on the deck and get out, first exit of the session at each spot (the car is set down fresh each time)
const exits = [];
for (const [s, u] of [[60, 6.6], [140, 10.2], [260, -10.2], [400, 6.6], [460, -3], [700, 10.2], [955, -6.6], [1300, 3]]) {
  const e = await page.evaluate(async ([s, u]) => {
    const br = window.__br, m = window.__mound, B = window.__dev.bridge;
    br.place(s, u);
    for (let i = 0; i < 30; i++) br.tick(0, 0);
    m.exitCar();
    const ys = [];
    for (let i = 0; i < 90; i++) { br.tick(0, 0); ys.push(m.mane.root.userData.standY + m.P.y); }
    const [s2, u2] = B.toSU(m.P.x, m.P.z);
    return { s, u, at: [+s2.toFixed(1), +u2.toFixed(1)], deck: +B.deckY(s2).toFixed(2), first: +ys[0].toFixed(2), last: +ys[ys.length - 1].toFixed(2), min: +Math.min(...ys).toFixed(2), swimming: m.swimming };
  }, [s, u]);
  e.ok = Math.abs(e.u) < 13.5 && Math.abs(e.at[1]) < 12.6 && Math.abs(e.min - e.deck) < 0.6 && !e.swimming;
  exits.push(e); console.log('exit', JSON.stringify(e));
  if (shots && (s === 400 || s === 60)) await page.evaluate(() => window.__dev.draw()), await page.screenshot({ path: `${shots}/bridge-exit-${s}.png` });
}
// the way it's played: drive up from the street, brake to a stop on the deck, press the action key, then stand there
// five seconds with the bridge's traffic going by (getting out into a lane gets you run over: you stay up top)
for (const [s, u] of [[330, 6.6], [420, 10.2], [470, 3], [800, -10.2], [1100, -3]]) {
  const e = await page.evaluate(([s1, u0]) => {
    const br = window.__br, m = window.__mound, d = window.__dev, B = d.bridge;
    const back = u0 < 0;
    br.place(back ? 1360 : -25, u0, back);
    br.drive(back ? s1 + 40 : s1 - 40, u0);
    for (let i = 0; i < 400 && Math.abs(m.car.v) > 0.5; i++) br.tick(-1, 0);
    d.input.press('action'); br.tick(0, 0); d.input.release('action');
    const ys = [], deck = [], trace = [];
    for (let i = 0; i < 300; i++) { br.tick(0, 0); const [s2, u2] = B.toSU(m.P.x, m.P.z); ys.push(m.mane.root.userData.standY + m.P.y); deck.push(B.deckY(s2)); if (i < 8 || i % 30 === 0) trace.push([i, +s2.toFixed(1), +u2.toFixed(2), +m.P.y.toFixed(2), +m.mane.root.userData.standY.toFixed(2), m.downT > 0 ? 'down' : '']); }
    const [s2, u2] = B.toSU(m.P.x, m.P.z);
    let worst = 0; for (let i = 0; i < ys.length; i++) worst = Math.min(worst, ys[i] - deck[i]);
    return { trace, s: s1, u: u0, mode: m.mode, at: [+s2.toFixed(1), +u2.toFixed(1)], deck: +B.deckY(s2).toFixed(2), last: +ys[ys.length - 1].toFixed(2), worst: +worst.toFixed(2), swimming: m.swimming, down: m.downT > 0 };
  }, [s, u]);
  e.ok = e.mode === 'foot' && Math.abs(e.at[1]) < 12.6 && e.worst > -0.6 && !e.swimming;
  const trace = e.trace; delete e.trace;
  exits.push(e); console.log('drive+exit', JSON.stringify(e));
  if (!e.ok) for (const t of trace) console.log('     ', JSON.stringify(t));
}
const bad = exits.filter((e) => !e.ok).length + res.out.off + res.out.bumps + res.out.hits + res.back.off + res.back.bumps + res.back.hits;
console.log(errors.length ? 'page errors: ' + errors.join(' | ') : 'no page errors');
console.log(JSON.stringify({ ...res, exitsBad: bad }));
await browser.close();
process.exit(bad || errors.length ? 1 : 0);
