// A live chase at each heat level (1 to 6) on the real map: Mane in a car down a long avenue, the gas held down, the
// stars kept at the level. Counts what the patrol sends at each level (units by kind, roadblocks, spike strips, Metro
// Air's light on you, flats, busts) and takes a picture of the chase at each level; then checks the car wash refuses
// you while Metro Air has its light on you, and clears the heat once you're out of it.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-heat.mjs [shots-dir] [secs]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || '', secs = Number(process.argv[3] || 30);
if (out) mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${process.env.PORT || 4173}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2000);
await page.evaluate(() => window.__mound.enterCar()); await page.waitForTimeout(1200);

// the long avenues (k 1-2) with a lot of straight street: start at one end, drive to the other
const roads = await page.evaluate(() => {
  const D = window.__dev.traffic.D, out = [];
  D.roads.forEach((r, i) => {
    if (r.k > 2 || r.b2) return;
    // inside the map's edge (the car is held inside it)
    const B = D.box, inB = (x, z) => x > B[0] + 60 && x < B[2] - 60 && z > B[1] + 60 && z < B[3] - 60;
    if (!inB(r.p[0], r.p[1]) || !inB(r.p[r.p.length - 2], r.p[r.p.length - 1])) return;
    const p = r.p, n = p.length / 2; let L = 0;
    for (let k = 1; k < n; k++) L += Math.hypot(p[k * 2] - p[k * 2 - 2], p[k * 2 + 1] - p[k * 2 - 1]);
    const crow = Math.hypot(p[p.length - 2] - p[0], p[p.length - 1] - p[1]);
    if (L > 400 && crow > L * 0.93) { const ux = (p[p.length - 2] - p[0]) / crow, uz = (p[p.length - 1] - p[1]) / crow; out.push({ i, L, x0: p[0] + ux * 30, z0: p[1] + uz * 30, x1: p[p.length - 2], z1: p[p.length - 1], n: r.n }); }
  });
  return out.sort((a, b) => b.L - a.L).slice(0, 8);
});
console.log('avenues:', roads.map((r) => `${r.n ?? '?'} ${r.L.toFixed(0)}m`).join(', '));

const NEED = [0, 2, 7, 16, 32, 56, 90];
const rows = [];
for (let lv = 1; lv <= (process.env.SKIP_CHASE ? 0 : 6); lv++) {
  const rd = roads[(lv + 1) % roads.length];
  await page.evaluate(() => { const m = window.__mound; if (m.bust.on) m.bust.on = false; if (m.mode !== 'car') m.enterCar(); });
  await page.waitForTimeout(600);
  const r = await page.evaluate(([lv, rd, secs, NEED]) => {
    const d = window.__dev, m = window.__mound, h = d.heatU;
    d.freeze(true); h.clear(); m.skyH[1].g.visible = false;
    const keep = () => { if (h.level < lv) d.heat(NEED[lv] - h.pts + 0.01); };
    keep();
    const c = m.car; c.x = rd.x0; c.z = rd.z0; c.yaw = Math.atan2(rd.x1 - rd.x0, rd.z1 - rd.z0); c.v = 0; c.flat = -1;
    d.fix?.();
    const R = { kinds: {}, blocks: 0, strips: 0, spotted: 0, flats: 0, bustAt: 0, maxUnits: 0, minGap: Infinity, top: 0 };
    const seen = new Set(), seenS = new Set();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' }));
    let laps = 0;
    d.ff(secs, (t) => {
      keep();
      // cheat the steering: hold the car to the avenue's line, turn around at the end
      // at the far end, back to the start (going the same way: the police come along, a little behind)
      if (Math.hypot(rd.x1 - c.x, rd.z1 - c.z) < 60) { c.x = rd.x0; c.z = rd.z0; laps++; }
      c.yaw = Math.atan2(rd.x1 - c.x, rd.z1 - c.z); c.lat = 0;
      R.top = Math.max(R.top, Math.abs(c.v));
      if (c.flat >= 0) { R.flats++; c.flat = -1; d.fix?.(); }
      if (h.spotted) R.spotted++;
      let n = 0;
      for (const u of h.units) {
        if (!seen.has(u)) { seen.add(u); R.kinds[(u.parked ? 'block-' : '') + u.kind] = (R.kinds[(u.parked ? 'block-' : '') + u.kind] ?? 0) + 1; }
        if (!u.parked && !u.leave) n++;
        if (!u.parked) R.minGap = Math.min(R.minGap, Math.hypot(u.x - c.x, u.z - c.z));
      }
      for (const s of h.strips) if (!seenS.has(s)) { seenS.add(s); R.strips++; }
      R.maxUnits = Math.max(R.maxUnits, n);
      if (h.caught > 0.3 && !R.bustAt) R.bustAt = t; h.caught = 0;
    });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' }));
    R.blocks = Object.entries(R.kinds).filter(([k]) => k.startsWith('block-')).reduce((a, [, v]) => a + v, 0);
    R.level = h.level; R.air = !!m.skyH[1].g.visible;
    // for the picture: a camera up ahead of the car looking back at it and the police behind (the dev camera sits
    // around Mane's spot, so that goes where the car is)
    const P = m.P; P.x = c.x; P.z = c.z; P.y = m.groundAt(c.x, c.z); P.yaw = c.yaw;
    d.cam([0.35, 16, 7, 1]);
    d.draw();
    return R;
  }, [lv, rd, secs, NEED]);
  rows.push(r);
  console.log(`HEAT ${lv}: level held ${r.level}, units chasing at once ${r.maxUnits}, closest ${r.minGap.toFixed(1)} m, kinds ${JSON.stringify(r.kinds)}, spike strips ${r.strips}, flats ${r.flats}, boxed in ${r.bustAt ? `first at ${r.bustAt.toFixed(1)} s` : 'no'}, Metro Air light on you ${(r.spotted / 60).toFixed(1)} s, top speed ${r.top.toFixed(1)} m/s`);
  if (out) { await page.waitForTimeout(400); await page.evaluate(() => window.__dev.draw()); await page.screenshot({ path: `${out}/heat-${lv}.png` }); }
  await page.evaluate(() => window.__dev.cam(null));
}

// a roadblock up close at heat 5 and 6: put one up ahead of the car, look at it, then drive at it and see the spike
// strip let a tire down (a picture of each), and Metro Air's light on the car at night
for (const lv of [5, 6]) {
  await page.evaluate(() => { const m = window.__mound; if (m.bust.on) m.bust.on = false; if (m.mode !== 'car') m.enterCar(); });
  await page.waitForTimeout(600);
  const r = await page.evaluate(([lv, rd, NEED, TD]) => {
    const d = window.__dev, m = window.__mound, h = d.heatU, c = m.car;
    d.freeze(true); h.clear(); m.skyH[1].g.visible = false; d.clock(lv === 5 ? 13 : 17); d.fix?.();
    d.heat(NEED[lv] + 0.5);
    c.x = rd.x0; c.z = rd.z0; c.yaw = Math.atan2(rd.x1 - rd.x0, rd.z1 - rd.z0); c.v = 0; c.y = m.groundAt(c.x, c.z); c.vy = 0; c.air = false;
    for (const u of h.units) { d.heatU.dispose(u); } h.units.length = 0;
    h.roadblock({ x: c.x, z: c.z, yaw: c.yaw, inCar: true, v: 20, obstacles: [] });
    const st = h.strips[h.strips.length - 1];
    if (!st) return null;
    const pk = h.units.filter((u) => u.parked), ax = pk.reduce((a, u) => a + u.x, 0) / pk.length, az = pk.reduce((a, u) => a + u.z, 0) / pk.length;
    // the picture from Mane's spot on foot (the dev camera sits around him), stood back from the strip
    m.exitCar();
    const ux = (ax - st.x) / 10, uz = (az - st.z) / 10, P = m.P; P.x = ax - ux * 5; P.z = az - uz * 5; P.y = m.groundAt(P.x, P.z); P.yaw = Math.atan2(ux, uz);
    d.cam(TD ? [Math.PI, 4, 30, 0] : [Math.PI - 0.4, 15, 6.5, 0.4]); d.ff(0.2, () => { P.x = ax - ux * 5; P.z = az - uz * 5; h.caught = 0; }); m.mane.root.visible = false; d.draw();
    const where = pk.map((u) => [Math.round(u.x - P.x), Math.round(u.z - P.z), u.model.root.visible, !!u.model.root.parent]);
    return { kinds: pk.map((u) => u.kind), st: [st.x, st.z], gap: Math.hypot(st.x - c.x, st.z - c.z), from: [c.x, c.z, c.yaw], where };
  }, [lv, roads[2], NEED, !!process.env.TOPDOWN]);
  console.log(`roadblock at heat ${lv}:`, r ? `${r.kinds.join(' + ')} across the street, spike strip ${r.gap.toFixed(0)} m ahead ${JSON.stringify(r.where)}` : 'NONE');
  if (!r) continue;
  if (out) { await page.waitForTimeout(400); await page.evaluate(() => window.__dev.draw()); await page.screenshot({ path: `${out}/roadblock-${lv}.png` }); }
  // now drive at it
  await page.evaluate(() => { const m = window.__mound; m.mane.root.visible = true; window.__dev.cam(null); m.enterCar(); });
  await page.waitForTimeout(600);
  const hit = await page.evaluate(([st, from]) => {
    const d = window.__dev, m = window.__mound, h = d.heatU, c = m.car;
    c.x = from[0]; c.z = from[1]; c.yaw = from[2]; c.v = 0; c.y = m.groundAt(c.x, c.z); c.vy = 0; c.air = false; const P = m.P; P.x = c.x; P.z = c.z; d.cam(null);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' }));
    let flat = -1, best = 1e9; const tr = [];
    d.ff(10, (t) => { best = Math.min(best, Math.hypot(c.x - st[0], c.z - st[1])); if (Math.round(t * 60) % 60 === 0) tr.push([Math.round(t), Math.hypot(c.x - st[0], c.z - st[1]).toFixed(0), c.v.toFixed(1), c.x | 0, c.z | 0, m.mode, from[0] | 0]); if (flat < 0) c.yaw = Math.atan2(st[0] - c.x, st[1] - c.z); if (c.flat >= 0 && flat < 0) flat = t; h.caught = 0; });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' }));
    return flat >= 0 ? flat : JSON.stringify({ best, tr });
  }, [r.st, r.from]);
  console.log(`  drove at the strip: ${typeof hit === 'number' ? `tire let down at ${hit.toFixed(1)} s` : 'NO FLAT ' + hit}`);
  if (lv === 6 && out) {
    // Metro Air over Mane with its light on him (night)
    await page.evaluate(() => {
      const d = window.__dev, m = window.__mound, air = m.skyH[1].g;
      d.clock(21.5); m.exitCar();
      const P = m.P; air.visible = true; air.position.set(P.x + 14, 48, P.z + 14);
      d.ff(2, () => { m.bust.on = false; d.heatU.caught = 0; for (const o of d.heatU.officers) o.back = true; });
      d.cam([2.4, 34, 20, 14]); d.draw();
    });
    await page.waitForTimeout(400); await page.evaluate(() => window.__dev.draw()); await page.screenshot({ path: `${out}/metro-air-light.png` });
    await page.evaluate(() => { window.__dev.cam(null); window.__mound.enterCar(); });
  }
}
await page.evaluate(() => { window.__dev.cam(null); window.__dev.clock(13); });

await page.evaluate(() => { const m = window.__mound; if (m.bust.on) m.bust.on = false; if (m.mode !== 'car') m.enterCar(); });
await page.waitForTimeout(600);
// the car wash: with Metro Air's light on you it won't take you; out of the light (and no unit near) it clears the heat
const wash = await page.evaluate((NEED) => {
  const d = window.__dev, m = window.__mound, h = d.heatU, c = m.car;
  h.clear(); d.heat(NEED[5] + 1); m.save.cash = 500;
  const w = m.washes[0]; if (!w) return 'no car wash';
  const air = m.skyH[1].g.position;
  const res = [];
  for (const spotted of [true, false]) {
    for (const u of h.units) u.leave = true;
    h.units.forEach((u) => { u.x += 500; });
    // well back from the wash, then roll in through it
    c.x = w.x - w.fx * 12; c.z = w.z - w.fz * 12; c.yaw = Math.atan2(w.fx, w.fz); c.v = 6;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' }));
    d.ff(4, () => { c.yaw = Math.atan2(w.fx, w.fz); if (spotted) air.set(c.x + 5, 48, c.z + 5); else air.set(c.x + 300, 48, c.z + 300); for (const u of h.units) { u.x = c.x + 500; } if (m.bust.on) m.bust.on = false; });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' }));
    res.push(`${spotted ? 'in the light' : 'out of it'}: heat ${h.level}`);
    if (h.level < 5) d.heat(NEED[5] + 1 - h.pts);
  }
  return res.join(' · ');
}, NEED);
console.log('car wash:', wash);
console.log(errors.length ? `PAGE ERRORS:\n${errors.slice(0, 5).join('\n')}` : 'no page errors');
await browser.close();
