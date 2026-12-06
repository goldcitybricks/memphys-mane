// Walking on roofs (Jack, 6 Dec 2026): set the Skymane down on a building's roof, get out, walk around up there, walk
// off the edge (a fall that hurts), get back in on another roof and fly off. Roofs: a low downtown block, a mid-rise,
// the tallest tower downtown, a house out in the neighborhoods, and King Cotton Tower's stepped tiers (a setback).
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-roofs.mjs [shots-dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, args = process.argv.slice(2), shots = args.find((a) => !a.startsWith('--'));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
let fails = 0;
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) fails++; };
const shot = async (name) => { if (!shots) return; await page.evaluate(() => { const d = window.__dev, m = window.__mound; d.stream(m.camera.position.x, m.camera.position.z); d.draw(); }); await page.screenshot({ path: `${shots}/${name}.png` }); };

const roofs = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, I = d.input;
  d.freeze(true);
  const H = m.heli, v = H.v, P = m.P;
  const step = (sec, fn) => { let k = 0; d.ff(sec, () => { if (++k % 30 === 0) d.stream(m.camera.position.x, m.camera.position.z); fn?.(); }); };
  window.__step = step;
  // a point well inside a footprint (its middle if that's inside, else the middle of its longest diagonal's inner part)
  const inside = (q, x, z) => { const p = q.p; let ins = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) ins = !ins; return ins; };
  const mid = (q) => {
    const cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2;
    // the spot whose nearest edge is farthest away, on a coarse grid over the box
    let best = null, bd = -1;
    for (let a = 0.1; a < 1; a += 0.1) for (let b = 0.1; b < 1; b += 0.1) {
      const x = q.x0 + (q.x1 - q.x0) * a, z = q.z0 + (q.z1 - q.z0) * b; if (!inside(q, x, z)) continue;
      let e = Infinity; const p = q.p;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ax = p[j], az = p[j + 1], ex = p[i] - ax, ez = p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); e = Math.min(e, Math.hypot(ax + ex * t - x, az + ez * t - z)); }
      if (e > bd) { bd = e; best = { x, z }; }
    }
    return best ? { ...best, room: bd } : { x: cx, z: cz, room: 0 };
  };
  const area = (q) => (q.x1 - q.x0) * (q.z1 - q.z0);
  const near = (q, x, z, r) => Math.hypot((q.x0 + q.x1) / 2 - x, (q.z0 + q.z1) / 2 - z) < r;
  const polys = m.C.polys.filter((q) => !q.dead);
  const pick = (f, sort) => polys.filter(f).map((q) => ({ q, c: mid(q) })).filter((o) => o.c.room > 6).sort(sort)[0];
  const DT = [-4800, -1300];
  const out = [];
  const low = pick((q) => q.h > 8 && q.h < 16 && near(q, DT[0], DT[1], 500) && area(q) > 400, (a, b) => b.c.room - a.c.room);
  const midr = pick((q) => q.h > 25 && q.h < 60 && near(q, DT[0], DT[1], 700) && area(q) > 500, (a, b) => b.c.room - a.c.room);
  const tall = pick((q) => q.h > 60 && near(q, DT[0], DT[1], 1200), (a, b) => b.q.h - a.q.h);
  const house = pick((q) => q.h > 4 && q.h < 9 && area(q) > 90 && area(q) < 400 && near(q, -2500, -1800, 900), (a, b) => b.c.room - a.c.room);
  for (const [name, o] of [['low downtown block', low], ['mid-rise', midr], ['tallest tower', tall], ['house', house]]) if (o) out.push({ name, x: o.c.x, z: o.c.z, h: o.q.h, room: +o.c.room.toFixed(1), box: [o.q.x0, o.q.z0, o.q.x1, o.q.z1] });
  // King Cotton's tiers: the polys around 50 N Front with the most distinct heights
  const kc = polys.filter((q) => near(q, -4829, -1897, 70) && q.h > 20 && !q.noRoof).sort((a, b) => a.h - b.h);
  // the highest roof you can stand on near a spot (a tower's own top, not its spire or pyramid)
  window.__topNear = (x, z) => { const o = polys.filter((q) => !q.noRoof && q.h > 20 && q.x0 < x + 20 && q.x1 > x - 20 && q.z0 < z + 20 && q.z1 > z - 20).map((q) => ({ q, c: mid(q) })).filter((o) => o.c.room > 2.5).sort((a, b) => b.q.h - a.q.h)[0]; return o ? { x: o.c.x, z: o.c.z } : { x, z }; };
  window.__kc = kc.map((q) => ({ h: q.h, c: mid(q), box: [q.x0, q.z0, q.x1, q.z1] }));
  return out;
});
console.log('roofs:', JSON.stringify(roofs));
const kc = await page.evaluate(() => window.__kc);
console.log('King Cotton tiers:', JSON.stringify(kc.map((k) => [k.h, +k.c.room.toFixed(1)])));

await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, I = d.input, H = m.heli, v = H.v, P = m.P;
  window.__st = () => ({ mode: m.mode, inHeli: m.cur === v, x: +v.x.toFixed(1), z: +v.z.toFixed(1), abs: +(H.base + v.y).toFixed(2), air: v.air, dmg: Math.round(v.dmg), dead: v.dead });
  window.__me = () => ({ mode: m.mode, x: +P.x.toFixed(1), z: +P.z.toFixed(1), y: +P.y.toFixed(2), g: P.grounded, sY: +m.surfaceY(P.x, P.z).toFixed(2), hyd: Math.round(m.hyd), swim: m.swimming });
  // fly in over a spot, high above it, and come straight down onto it holding DESCEND
  window.__landOn = (x, z) => {
    if (m.mode === 'car' && m.cur !== v) m.exitCar();
    if (m.cur !== v || m.mode !== 'car') { m.repair(v); H.sunk = false; v.model.root.visible = true; d.tp(v.x + 8, v.z); m.enterVeh(v); }
    H.rpm = 1; v.dead = false;
    const sY = m.surfaceY(x, z), r = m.roofAt(x, z);
    v.x = x; v.z = z; v.v = 0; v.lat = 0; v.vy = 0; H.base = sY; v.y = Math.max(0, r) + 14; v.air = true; v.airT = 4;
    d.stream(x, z); window.__step(0.3);
    I.press('down'); window.__step(9); I.release('down'); window.__step(0.5);
    return { st: window.__st(), roofAbs: +(sY + r).toFixed(2), r: +r.toFixed(2) };
  };
  // walk with the stick (forward = along `yaw`), for `sec`
  window.__walk = (yaw, sec, run = false) => {
    m.setCam(yaw + Math.PI, 0.3); const tr = { minY: Infinity, maxY: -Infinity, fell: false, landY: null };
    let air = false;
    I.setPad(0, 1); if (run) I.press('sprint');
    window.__step(sec, () => { tr.minY = Math.min(tr.minY, P.y); tr.maxY = Math.max(tr.maxY, P.y); if (!P.grounded) air = true; else if (air) { tr.fell = true; air = false; tr.landY = P.y; } });
    I.setPad(0, 0); I.release('sprint'); window.__step(0.3);
    return tr;
  };
});

const results = [];
for (const [i, R] of roofs.entries()) {
  const L = await page.evaluate(({ x, z }) => window.__landOn(x, z), R);
  ok(!L.st.air && L.st.inHeli && Math.abs(L.st.abs - L.roofAbs) < 0.5, `${R.name} (h ${R.h.toFixed(1)}): Skymane set down at ${L.st.abs} on the roof at ${L.roofAbs} (dmg ${L.st.dmg})`);
  ok(L.r > 3, `${R.name}: there's a roof there (${L.r} m up)`);
  await page.evaluate(() => { const m = window.__mound; m.setCam(m.heli.v.yaw + Math.PI * 0.75, 0.35); window.__step(0.6); });
  await shot(`${i + 1}a-${R.name.replace(/\W+/g, '-')}-landed`);
  // out onto the roof
  const out = await page.evaluate(() => { window.__mound.exitCar(); window.__step(0.6); return window.__me(); });
  ok(out.mode === 'foot' && out.g && Math.abs(out.y - L.r) < 0.6, `${R.name}: out on the roof (Mane ${out.y} m up, roof ${L.r}, grounded ${out.g})`);
  // a short walk around on it, staying up there
  const w = await page.evaluate((room) => { const tr = window.__walk(0.7, Math.min(1.2, (room - 3) / 5)); return { tr, me: window.__me() }; }, R.room);
  ok(!w.tr.fell && w.me.g && Math.abs(w.me.y - L.r) < 0.8, `${R.name}: walks around up there (y ${w.tr.minY.toFixed(2)}..${w.tr.maxY.toFixed(2)})`);
  await page.evaluate(() => { const m = window.__mound; m.setCam(m.P.yaw + Math.PI, 0.3); window.__step(0.6); });
  await shot(`${i + 1}b-${R.name.replace(/\W+/g, '-')}-walking`);
  results.push({ R, L });
}

// ---- back into the Skymane from a roof, and away (the mid-rise if there is one)
{
  const R = roofs[1] ?? roofs[0];
  const L = await page.evaluate(({ x, z }) => window.__landOn(x, z), R);
  const r = await page.evaluate(() => {
    const m = window.__mound, d = window.__dev, I = d.input;
    m.exitCar(); window.__step(0.5);
    const back = window.__walk(m.heli.v.yaw + Math.PI / 2, 0.6); void back;
    // back to the door, and the action button
    const v = m.heli.v; m.P.x = v.x + Math.cos(v.yaw) * 2.6; m.P.z = v.z - Math.sin(v.yaw) * 2.6; // (walked back to the door, still up on the roof)
    window.__step(0.2);
    const before = window.__me();
    I.press('action'); window.__step(0.2); I.release('action'); window.__step(0.3);
    const inn = window.__st();
    I.press('up'); window.__step(4); I.release('up');
    I.setPad(0, 1); window.__step(3); I.setPad(0, 0);
    return { before, inn, away: window.__st() };
  }, null);
  ok(r.before.mode === 'foot' && Math.abs(r.before.y - L.r) < 0.8, `stood by the door on the roof (y ${r.before.y})`);
  ok(r.inn.mode === 'car' && r.inn.inHeli, `got back in on the roof: mode ${r.inn.mode}`);
  ok(r.away.air && r.away.abs > L.roofAbs + 10 && Math.hypot(r.away.x - L.st.x, r.away.z - L.st.z) > 30, `flew off the roof: ${r.away.abs} m, ${Math.round(Math.hypot(r.away.x - L.st.x, r.away.z - L.st.z))} m away`);
  await shot('5-flew-off');
}

// ---- walk off the edge of the low block: a fall to the ground that hurts
{
  const R = roofs[0];
  const L = await page.evaluate(({ x, z }) => window.__landOn(x, z), R);
  const r = await page.evaluate(() => {
    const m = window.__mound; m.exitCar(); window.__step(0.5); m.hyd = 100;
    const before = window.__me();
    // walk until off the edge (try a few headings in case one runs into a taller neighbor's wall)
    let tr = null;
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { tr = window.__walk(a, 10, true); if (tr.fell && window.__me().y < 1.5) break; }
    return { before, tr, after: window.__me(), dry: m.dry?.on };
  });
  ok(r.tr.fell && r.after.y < 1.5, `walked off the edge and fell: ${r.before.y} m -> ${r.after.y} m (landed at ${r.tr.landY})`);
  ok(r.after.hyd < r.before.hyd - 20 || r.dry, `the fall hurt: hydration ${r.before.hyd} -> ${r.after.hyd} (${L.r} m)`);
  ok(r.after.mode === 'foot' && !r.after.swim, `on his feet on the ground (mode ${r.after.mode})`);
  await shot('6-fell-off');
}

// ---- King Cotton's setback: down onto the lower tier beside the shaft, walk into the shaft's wall (stopped, not up it)
if (kc.length >= 2) {
  const lowTier = kc[0], top = kc[kc.length - 1];
  const L = await page.evaluate(({ x, z }) => window.__landOn(x, z), lowTier.c);
  ok(!L.st.air && Math.abs(L.st.abs - L.roofAbs) < 0.6, `King Cotton lower tier: set down at ${L.st.abs} (roof ${L.roofAbs}, ${L.r} m)`);
  const T = await page.evaluate(({ x, z }) => window.__landOn(x, z), top.c);
  ok(!T.st.air && Math.abs(T.st.abs - T.roofAbs) < 0.6 && T.r > L.r, `King Cotton top: set down at ${T.st.abs} (${T.r} m, over the tier's ${L.r})`);
  await shot('7-king-cotton-top');
}

// ---- the downtown towers (hero landmarks and map towers): set down on each one's top, a look from beside it
const TOWERS = [['100 North Main', -4644.6, -1960.8], ['King Cotton', -4828.9, -1897], ['One Commerce Square', -4815.2, -1532.4], ['First Hydration', -4628.2, -1570.9], ['Lincoln American', -4723.9, -1853.3], ['Exchange Building', -4704.1, -1682.6], ['Claridge House', -4746.9, -1996.3]];
for (const [i, [name, x, z]] of TOWERS.entries()) {
  const L = await page.evaluate(({ x, z }) => { window.__dev.stream(x, z); window.__step(0.2); const t = window.__topNear(x, z); return window.__landOn(t.x, t.z); }, { x, z });
  ok(!L.st.air && Math.abs(L.st.abs - L.roofAbs) < 0.6 && L.r > 20, `${name}: set down on its roof, ${L.r} m up (${JSON.stringify(L.st)}, roof ${L.roofAbs})`);
  if (shots) {
    await page.evaluate(() => { const m = window.__mound; m.exitCar(); window.__step(0.4); m.setCam(m.P.yaw + Math.PI + 0.6, 0.15); window.__step(0.6); });
    await shot(`8-${i}-${name.replace(/\W+/g, '-')}`);
  }
}

// ---- pointed tops are no floor: the Sterick's hip roof (its 80 m ledge is), the Pyramid (its plinth is)
{
  const r = await page.evaluate(() => {
    const m = window.__mound, at = (x, z) => +m.roofAt(x, z).toFixed(2);
    const S = [-4539.3, -1632.5], polys = m.C.polys.filter((q) => !q.dead && q.x0 < S[0] && q.x1 > S[0] && q.z0 < S[1] && q.z1 > S[1]);
    const ledge = polys.filter((q) => !q.noRoof).sort((a, b) => b.h - a.h)[0];
    // a point on the ledge: just inside the outline's first corner, toward the middle
    const lx = ledge.p[0] + (S[0] - ledge.p[0]) * 0.06, lz = ledge.p[1] + (S[1] - ledge.p[1]) * 0.06;
    return { sterickTop: at(S[0], S[1]), sterickLedge: at(lx, lz), pyramid: at(-4733.8, -2859.6) };
  });
  ok(r.sterickTop > 75 && r.sterickTop < 90, `Sterick: the middle stands you on the 80 m ledge's height at most, not the roof's point (${r.sterickTop} m)`);
  ok(r.sterickLedge > 75 && r.sterickLedge < 90, `Sterick: its ledge is a roof (${r.sterickLedge} m)`);
  ok(r.pyramid < 20, `the Pyramid's point is no floor (best under it: ${r.pyramid} m)`);
}

// ---- on the ground, nothing changed: a jump in the street doesn't climb onto anything, the cars down there are
// no ride from a roof
{
  const r = await page.evaluate(() => {
    const m = window.__mound, d = window.__dev, I = d.input;
    if (m.mode === 'car') m.exitCar();
    d.tp(-4790, -1060); window.__step(0.5); const a = window.__me();
    I.press('jump'); window.__step(0.1); I.release('jump'); window.__step(1);
    return { a, b: window.__me() };
  });
  ok(r.b.y < 0.5 && r.b.g, `street jump comes back down to the street (y ${r.a.y} -> ${r.b.y})`);
}

console.log(fails ? `\n${fails} FAILED` : '\nall ok');
await browser.close();
process.exit(fails ? 1 : 0);
