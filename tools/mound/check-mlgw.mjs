// Headless check for the utility headquarters block (mlgw.ts: the MLGW building at 220 S Main, its lawns, the MLK
// Reflection Park with the Mountaintop sculpture at Linden (Dr. MLK Jr Ave) and Second, the Elvis statue on Beale at
// Main) and for walking on roofs (game/pit.ts groundAt with a height: a roof counts once you're up at it).
// It's built, the building / the statue / the sculpture are solid, the lawn paths and Beale's sidewalk are open,
// Mane stands on the roof when put there, walks on it, falls off the edge, the Skymane lands on the roof and Mane
// steps out onto it; no page errors. Shots from Main, Beale, the park, above, the roof, at night.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-mlgw.mjs [shot dir] [w] [h]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = process.argv[2], WID = +(process.argv[3] ?? 960), HEI = +(process.argv[4] ?? 540);
const ONLY = process.env.ONLY; // shots only (skip the checks): before/after looks
const fail = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fail.push(m); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: WID, height: HEI } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:4173/manifest.webmanifest').catch(() => {});
await page.evaluate(() => localStorage.clear());
await page.goto(`http://localhost:4173/mound.html?dev${process.env.FLAGS ?? ''}`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const ex = (fn, arg) => page.evaluate(fn, arg);

// the frame (mlgw.ts): from the building's northwest corner (toward Main and Beale), a runs south along Main, b east
// into the block, away from Main
const O = [-4988.1, -1081.5], U = [-0.5126, 0.8587], N = [0.8587, 0.5126];
const at = (a, b) => [O[0] + U[0] * a + N[0] * b, O[1] + U[1] * a + N[1] * b];
const BLD = at(16, 25);

if (!ONLY) {
  const built = await ex(() => { const g = window.__mound.scene.getObjectByName('mlgw'); if (!g) return null; let n = 0, t = 0; g.traverse((o) => { if (o.isMesh) { n++; t += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } }); return [n, t]; });
  ok(built && built[0] > 0, `the utility block built (${built?.[0]} meshes, ${built?.[1]} triangles)`);
  const pushed = (x, z, r = 0.4) => ex(([x, z, r]) => { const q = { x, z }; window.__mound.C.resolve(q, r); return Math.hypot(q.x - x, q.z - z); }, [x, z, r]);
  ok(await pushed(...BLD) > 0.05, 'the building is solid');
  ok(await pushed(...at(-41.5, 28.8)) > 0.05, 'the Elvis statue is fenced off');
  ok(await pushed(...at(110.5, 95.4)) > 0.05, 'the Mountaintop sculpture is solid');
  for (const [nm, a, b] of [['the Main St lawn', 50, -14], ['the walk round the back', 30, 53], ['the front walk', 34, -10], ['Beale sidewalk', -50, 40], ['the park plaza', 103, 99]]) ok(await pushed(...at(a, b), 0.3) < 0.01, `${nm} is open`);

  // roofs: a teleport stays on the street; put up there he stands on it, walks it, and drops off the edge
  const roofY = await ex(([x, z]) => window.__mound.C.roofAt(x, z, 999), BLD);
  ok(roofY > 25 && roofY < 31, `the roof is up there (${roofY.toFixed(2)} m over the ground)`);
  const street = await ex(([x, z]) => { const d = window.__dev; d.tp(x, z); return d.P.y; }, at(34, -10));
  ok(Math.abs(street) < 0.3, `on the lawn he's on the ground (${street.toFixed(2)})`);
  const up = (a, b) => ex(([x, z]) => { const d = window.__dev; d.tp(x, z, 999); d.P.grounded = true; window.__mound.mode = 'foot'; return d.P.y; }, at(a, b));
  const y0 = await up(34, 12);
  ok(Math.abs(y0 - roofY) < 0.3, `put on the roof he stands on it (${y0.toFixed(2)})`);
  const walked = await ex(() => { const m = window.__mound; m.setCam(0, 0.3); const r = m.simFoot(90, 0, 1); return { y: r.at(-1)[1], min: Math.min(...r.map((q) => q[1])), sp: Math.max(...r.map((q) => q[0])) }; });
  ok(walked.sp > 2 && Math.abs(walked.min - roofY) < 0.3, `he walks on the roof (speed ${walked.sp}, lowest ${walked.min})`);
  const jumped = await ex(() => { const m = window.__mound; const r = m.simFoot(50, 0, 0.6, ['jump']); return { top: Math.max(...r.map((q) => q[1])), end: r.at(-1)[1] }; });
  ok(jumped.top > roofY + 0.5 && Math.abs(jumped.end - roofY) < 0.3, `he jumps on the roof and lands on it (top ${jumped.top}, end ${jumped.end})`);
  // off the edge: run toward Main until he drops to the lawn
  await up(34, 3);
  const off = await ex(([ux, uz]) => { const m = window.__mound, d = window.__dev; d.P.yaw = Math.atan2(-ux, -uz); m.setCam(Math.atan2(ux, uz), 0.3); const r = m.simFoot(240, 0, 1); return { end: r.at(-1)[1], hyd: m.hyd }; }, N);
  ok(off.end < 0.6, `run off the edge he drops to the lawn (y ${off.end})`);

  // the Skymane: brought over the roof, it comes down onto it, and Mane steps out onto the roof
  const heli = await ex(([x, z]) => {
    const d = window.__dev, m = window.__mound, H = m.heli, v = H.v; if (!v) return { err: 'no heli' };
    if (m.mode === 'car') m.exitCar();
    d.tp(H.pad.x + 12, H.pad.z); d.stream(H.pad.x, H.pad.z); d.ff(0.2); m.enterVeh(v); m.repair(v); H.rpm = 1;
    v.x = x; v.z = z; H.base = m.surfaceY(x, z); v.y = 45; v.vy = 0; v.v = 0; v.air = true; d.stream(x, z);
    d.input.press('down'); let t = 0; while (t < 30 && (v.air || v.y > 0.05)) { d.ff(0.25); t += 0.25; } d.input.release('down'); d.ff(0.5);
    const abs = H.base + v.y - m.surfaceY(v.x, v.z), dmg = v.dmg;
    m.exitCar(); d.ff(0.3);
    return { landed: !v.air, t, abs, dmg, mode: m.mode, maneY: d.P.y, standY: m.mane.root.userData.standY - m.surfaceY(d.P.x, d.P.z) };
  }, at(16, 40));
  ok(heli && !heli.err && heli.landed && Math.abs(heli.abs - roofY) < 0.5, `the Skymane sets down on the roof (${JSON.stringify(heli)})`);
  ok(heli && heli.mode === 'foot' && Math.abs(heli.maneY - roofY) < 0.4 && Math.abs(heli.standY) < 0.5, `Mane steps out onto the roof (y ${heli?.maneY})`);
  const after = await ex(() => { const m = window.__mound; m.setCam(0, 0.3); const r = m.simFoot(60, 0, 1); return Math.min(...r.map((q) => q[1])); });
  ok(Math.abs(after - roofY) < 0.4, `and walks about up there (lowest ${after})`);
}

if (DIR) {
  await ex(() => { window.__mound.mane.root.visible = false; window.__dev.weather('clear'); });
  const view = async (name, x, z, up, tilt, hour = 15, wait = 3500, tgt = BLD) => {
    await ex(([x, z, up, tilt, hour, tx, tz]) => {
      const d = window.__dev, dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz), px = x + (dx / l) * 2, pz = z + (dz / l) * 2;
      d.tp(px, pz); d.P.y = 0; d.P.yaw = Math.atan2(-dx, -dz); d.clock(hour); d.cam([0, 2, up, up + tilt * 2]); d.stream(x, z);
    }, [x, z, up, tilt, hour, ...tgt]);
    await page.waitForTimeout(wait); await page.screenshot({ path: `${DIR}/${name}.png`, timeout: 120000 });
  };
  const elvis = at(-42.5, 28.8), peak = at(110.5, 95.4);
  await view('mlgw-main', ...at(-30, -45), 1.7, 0.22);
  await view('mlgw-main-lawn', ...at(85, -34), 1.7, 0.2, 15, 3500, at(30, 10));
  await view('mlgw-beale', ...at(-70, 70), 1.7, 0.22);
  await view('mlgw-elvis', ...at(-52, 18), 1.7, 0.18, 15, 3500, elvis);
  await view('mlgw-elvis-2', ...at(-34, 40), 1.7, 0.12, 15, 3500, elvis);
  await view('mlgw-park', ...at(128, 84), 1.7, 0.05, 15, 3500, peak);
  await view('mlgw-park-2', ...at(96, 112), 1.7, 0.08, 15, 3500, peak);
  await view('mlgw-aerial', ...at(150, 140), 75, -0.75, 15, 5000, at(30, 40));
  await view('mlgw-aerial-2', ...at(-90, -50), 60, -0.65, 15, 5000, at(40, 40));
  await view('mlgw-night', ...at(-30, -45), 1.7, 0.22, 22, 4000);
  // on the roof
  await ex(([x, z]) => { const d = window.__dev; d.tp(x, z, 999); d.P.yaw = 2.6; window.__mound.mane.root.visible = true; d.cam([0, 7, 3.5, 0.6]); d.clock(15); }, at(20, 15));
  await page.waitForTimeout(2500); await page.screenshot({ path: `${DIR}/mlgw-roof.png`, timeout: 120000 });
}
ok(errors.length === 0, `no page errors${errors.length ? `: ${errors[0]}` : ''}`);
await browser.close();
console.log(fail.length ? `\n${fail.length} FAILED` : '\nall ok');
process.exit(fail.length ? 1 : 0);
