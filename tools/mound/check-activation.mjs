// NINO's ACTIVATION STATION golf cart (activation.ts): the lap is on the street (no building, nothing solid under
// its line), it drives itself round the downtown loop, Mane can hail it and ride to each stop (BEALE / SOUTH MAIN /
// COURT SQUARE), front seat or back seat, and hop off; plus look shots (day, night lights, NINO's three fits).
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-activation.mjs [shots-dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || null, port = process.env.PORT || 4173;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev && window.__mound.nino, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const fails = [];
// 1. the lap: every 2 m clear of building walls and solid props
const lap = await page.evaluate(() => {
  const n = window.__mound.nino, C = window.__mound.C, res = [];
  for (const [i, L] of n.laps.entries()) {
    let hits = 0, worst = null;
    for (let k = 0; k < L.pts.length - 1; k++) {
      const a = L.pts[k], b = L.pts[k + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
      for (let t = 0; t < len; t += 2) {
        const x = a.x + (b.x - a.x) * t / len, z = a.z + (b.z - a.z) * t / len;
        if (C.resolve({ x, z }, 0.6, 0, true).hit) { hits++; worst ??= [Math.round(x), Math.round(z)]; }
      }
    }
    res.push({ lap: i, len: Math.round(L.L), stops: Object.fromEntries(Object.entries(L.stops).map(([k, v]) => [k, Math.round(v)])), hits, first: worst });
  }
  return res;
});
console.log('lap', JSON.stringify(lap));
for (const l of lap) if (l.hits > 3) fails.push(`lap ${l.lap}: ${l.hits} spots run into something solid, first at ${l.first}`);
if (!lap[0].stops.BEALE || !lap[0].stops['COURT SQUARE'] || !lap[1].stops['SOUTH MAIN']) fails.push('a stop is missing from the laps');

// 2. it drives itself: a few minutes on its own, it gets round and never jams for good
const solo = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, n = m.nino;
  d.tp(n.veh.x + 6, n.veh.z + 6);
  let moved = 0, maxHeld = 0, s0 = n.s, dist = 0, last = { x: n.veh.x, z: n.veh.z }, why = [0, 0, 0], waits = 0, steps = 0;
  // Mane keeps up on the sidewalk off to its right (out of its way)
  const keep = () => { const fx = Math.sin(n.veh.yaw), fz = Math.cos(n.veh.yaw); d.tp(n.veh.x - fz * 12, n.veh.z + fx * 12); };
  keep();
  d.ff(240, () => { m.hyd = 100; steps++; dist += Math.hypot(n.veh.x - last.x, n.veh.z - last.z); last = { x: n.veh.x, z: n.veh.z }; if (n.v > 0.5) moved++; if (n.wait > 0) waits++; else why[n.why]++; maxHeld = Math.max(maxHeld, n.held); const P = d.P; if (Math.hypot(P.x - n.veh.x, P.z - n.veh.z) > 30) keep(); });
  return { dist: Math.round(dist), steps, moved, waits, why, maxHeld: +maxHeld.toFixed(1), s0: Math.round(s0), s: Math.round(n.s), lap: n.lapI };
});
console.log('solo', JSON.stringify(solo));
if (solo.dist < 400) fails.push(`it only went ${solo.dist} m in 4 minutes`);

// 3. hail it and ride to each stop (front, back, front), then hop off
const rides = [];
for (const [dest, seat] of [['BEALE', 'front'], ['SOUTH MAIN', 'back'], ['COURT SQUARE', 'front']]) {
  const r = await page.evaluate(([dest, seat]) => {
    const d = window.__dev, m = window.__mound, n = m.nino;
    if (m.mode === 'car') m.exitCar();
    n.wait = 2; n.v = 0;
    const fx = Math.sin(n.veh.yaw), fz = Math.cos(n.veh.yaw);
    d.tp(n.veh.x + fz * 2.2, n.veh.z - fx * 2.2);
    const it = n.interact(d.P.x, d.P.z);
    if (!it) return { err: 'no prompt beside it' };
    it.run();
    const riding = m.mode === 'car' && m.car === n.veh, menu = !!document.getElementById('ninoBox');
    n.choose(dest);
    if (seat === 'back') n.seat = 'back';
    let t = 0, arrived = -1, maneOff = 0, offAt = null, lastMode = m.mode, modes = [];
    try { d.ff(800, (tt) => {
      t = tt; m.hyd = 100; if (m.mode !== lastMode) { modes.push([+tt.toFixed(1), m.mode, Math.round(n.s), n.lapI, document.getElementById('toast').textContent, n.veh.dmg, m.hyd]); lastMode = m.mode; }
      const mr = m.mane.root;
      if (mr.visible && m.mode === 'car' && tt > 0.2) { const off = Math.hypot(mr.position.x - n.veh.x, mr.position.z - n.veh.z); if (off > maneOff) { maneOff = off; offAt = [+tt.toFixed(2), Math.round(n.s), +n.v.toFixed(1)]; } }
      if (arrived < 0 && n.v === 0 && n.wait > 5 && n.dest === null) { arrived = tt; throw 'there'; }
    }, () => 1 / 30); } catch (e) { if (e !== 'there') throw e; }
    // stop early: ff runs the whole time; arrival is when it set wait for the drop-off
    const stop = n.laps[n.lapI].stops[dest];
    const at = { x: n.veh.x, z: n.veh.z };
    return { riding, menu, arrived: Math.round(arrived), maneOff: +maneOff.toFixed(2), offAt, modes, mane: m.mane.root.visible, seat: n.seat, sAt: Math.round(n.s), stop: Math.round(stop ?? -1), at };
  }, [dest, seat]);
  rides.push({ dest, ...r });
}
console.log('rides', JSON.stringify(rides, null, 0));
for (const r of rides) { if (r.err) fails.push(r.dest + ': ' + r.err); else { if (!r.riding || !r.menu) fails.push(`${r.dest}: didn't board / no card`); if (r.arrived < 0) fails.push(`${r.dest}: never got there`); if (r.maneOff > 2.6) fails.push(`${r.dest}: Mane ${r.maneOff} m off the cart`); if (r.modes.length) fails.push(`${r.dest}: Mane left the cart mid-ride ${JSON.stringify(r.modes)}`); if (r.stop < 0 || Math.abs(r.sAt - r.stop) > 3) fails.push(`${r.dest}: stopped at s ${r.sAt}, not the stop`); } }
console.log('errors', errors.slice(0, 5));
if (errors.length) fails.push(errors.length + ' page errors');
console.log(fails.length ? 'FAIL\n  ' + fails.join('\n  ') : 'PASS');
await browser.close();
process.exit(fails.length ? 1 : 0);
