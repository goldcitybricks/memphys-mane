// The Cooper-Young Trestle (cooperyoung.ts): trains still run over it on the rails' own heights, the street under it
// stays clear, and you can drive under it both ways.
//  - waits (fast-forwarded) for freight trains past the trestle and checks every car over Cooper rides on the deck
//    (within 0.35 m of the trestle's track height there) and well above the street
//  - drives Mane's car up Cooper under the trestle, north then south, and fails if it stops dead, sinks or floats
//  - the steel bent's columns stand on the curb line, not in a lane
// npm run build && npx vite preview --port 4173 &  then   node tools/mound/check-trestle.mjs [shots-dir] [secs=300]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2] && !/^\d+$/.test(process.argv[2]) ? process.argv[2] : null;
const secs = +(process.argv.find((a) => /^\d+$/.test(a)) ?? 300);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${process.env.PORT || 4173}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 300000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const fails = [];
const X = 845.5, Z = 365;

// ---- trains over the trestle
const tr = await page.evaluate(async ([X, Z, secs]) => {
  const d = window.__dev, m = window.__mound, k = d.decks();
  d.tp(845, 395); d.P.yaw = 0; d.clock(15); d.weather('clear');
  const seen = [], bad = [];
  let passes = 0, was = false, shotAt = null;
  // the trestle's tracks near the street: the deck height under a point (nearest bridge rail within 2.5 m)
  const deckAt = (x, z) => {
    let best = null, bd = 2.5;
    for (const [i, ys] of k.railDeck) {
      const p = k.data.rails[i].p; if (Math.hypot(p[0] - X, p[1] - Z) > 80) continue;
      for (let j = 0; j + 3 < p.length; j += 2) {
        const ax = p[j], az = p[j + 1], dx = p[j + 2] - ax, dz = p[j + 3] - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        const dd = Math.hypot(x - ax - dx * t, z - az - dz * t); if (dd < bd) { bd = dd; best = ys[j / 2] + (ys[j / 2 + 1] - ys[j / 2]) * t; }
      }
    }
    return best;
  };
  for (let t = 0; t < secs; t += 2) {
    d.ff(2);
    const cars = m.trains?.cars ?? [];
    let over = false;
    for (const c of cars) {
      if (Math.hypot(c.x - X, c.z - Z) > 9) continue;
      over = true;
      const dk = deckAt(c.x, c.z), g = k.groundY(c.x, c.z);
      seen.push({ x: +c.x.toFixed(1), z: +c.z.toFixed(1), y: +c.y.toFixed(2), deck: dk === null ? null : +dk.toFixed(2), ground: +g.toFixed(2) });
      if (dk === null ? c.y - g < 3 : Math.abs(c.y - dk - 0.07) > 0.35) bad.push(seen[seen.length - 1]);
    }
    if (over && !was) { passes++; if (!shotAt) shotAt = t; }
    was = over;
    if (over && passes >= 1 && seen.length > 40) break;
  }
  return { passes, n: seen.length, bad: bad.slice(0, 8), sample: seen.slice(0, 3), shotAt };
}, [X, Z, secs]);
console.log('trains over the trestle:', JSON.stringify(tr));
if (!tr.passes) fails.push(`no train crossed the trestle in ${secs} s`);
if (tr.bad.length) fails.push(`${tr.bad.length}+ train cars off the deck over Cooper`);
if (shots && tr.passes) {
  await page.evaluate(() => { const d = window.__dev; d.freeze(true); d.tp(845.3, 384); d.P.yaw = 0; d.clock(15); d.cam([0, 22, 2.5, 5.5]); });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${shots}/trestle-train.png` });
  await page.evaluate(() => { const d = window.__dev; d.freeze(false); d.cam(null); });
}

// ---- drive under it, both ways: Big Blue up Cooper on a pure-pursuit line down the street's middle lanes
for (const [name, z0, z1, side] of [['northbound', 440, 300, 1], ['southbound', 300, 440, -1]]) {
  const r = await page.evaluate(([z0, z1, side]) => {
    const d = window.__dev, m = window.__mound, T = m.terrain, D = d.decks().data;
    const coop = D.roads.filter((q) => q.n === 'South Cooper Street');
    const mid = (z) => { let best = null, bd = 1e9; for (const q of coop) for (let j = 0; j + 3 < q.p.length; j += 2) { const [ax, az, bx, bz] = q.p.slice(j, j + 4); if ((az - z) * (bz - z) > 0) continue; const t = (z - az) / (bz - az || 1), x = ax + (bx - ax) * t; const dd = Math.abs(x - 845); if (dd < bd) { bd = dd; best = x; } } return best ?? 845; };
    // the lane: 2 m to the right of the middle line (driving on the right)
    const lane = (z) => mid(z) + (z1 < z0 ? 2.2 : -2.2);
    if (m.mode === 'car') m.exitCar();
    d.heatU?.clear?.();
    d.tp(lane(z0), z0); d.stream(lane(z0), z0); d.ff(0.5); d.settle?.();
    const c = m.blue; c.x = lane(z0); c.z = z0; c.yaw = z1 < z0 ? Math.PI : 0; c.v = 0; c.y = 0; c.vy = 0; c.air = false; c.dead = false; c.dmg = 0;
    delete c.model.root.userData.standY; m.enterVeh(c);
    const out = { hard: 0, under: 0, float: 0, stuck: 0, passed: false, minY: 99, at: null };
    let py = null, still = 0;
    for (let t = 0; t < 40; t += 1 / 60) {
      const tz = c.z + (z1 < z0 ? -10 : 10), tx = lane(tz);
      let err = c.yaw - Math.atan2(tx - c.x, tz - c.z); while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
      const v0 = c.v;
      d.input.setPad(Math.max(-1, Math.min(1, 2.5 * err)), c.v > 12 ? 0 : 0.8); m.hyd = 100; if (d.stars() > 0) d.heatU.clear(); d.ff(1 / 60); d.stream(c.x, c.z); d.settle(); d.input.setPad(0, 0);
      const sy = c.model.root.userData.standY ?? 0, y = sy + c.y, g = T.groundY(c.x, c.z);
      if (Math.abs(c.z - 366) < 12) out.minY = Math.min(out.minY, +(y - g).toFixed(2));
      const nearT = Math.abs(c.z - 366) < 28; // (judged near the trestle only: traffic further down Cooper is the sweep's)
      if (nearT && y < g - 0.6) { out.under++; out.at ??= [Math.round(c.x), Math.round(c.z), 'under']; }
      if (nearT && !c.air && y > g + 1.5 && T.decksAt(c.x, c.z).length === 0) { out.float++; out.at ??= [Math.round(c.x), Math.round(c.z), 'float']; }
      if (nearT && c.v - v0 < -2.5) { out.hard++; out.at ??= [Math.round(c.x), Math.round(c.z), 'hard']; }
      if (Math.abs(c.v) < 0.5) { still += 1 / 60; if (still > 3) { out.stuck++; break; } } else still = 0;
      py = y;
      if ((z1 < z0 && c.z < z1 + 20) || (z1 > z0 && c.z > z1 - 20)) { out.passed = true; break; }
    }
    void py;
    out.end = [Math.round(c.x), Math.round(c.z)];
    m.exitCar(); d.ff(0.2);
    return out;
  }, [z0, z1, side]);
  console.log('drive', name, JSON.stringify(r));
  if (!r.passed) fails.push(`${name}: didn't make it under the trestle (ended ${r.end}, ${JSON.stringify(r.at)})`);
  if (r.hard || r.under || r.float || r.stuck) fails.push(`${name}: hard ${r.hard} under ${r.under} float ${r.float} stuck ${r.stuck} at ${JSON.stringify(r.at)}`);
}

// ---- the bent stands at the curb, out of the lanes
const bent = await page.evaluate(([X, Z]) => {
  const m = window.__mound, d = window.__dev, D = d.decks().data;
  // probe the colliders on a grid around the crossing: any solid spot inside a street lane is a column in the road
  const solid = [];
  for (let x = X - 14; x <= X + 14; x += 0.25) for (let z = Z - 14; z <= Z + 14; z += 0.25) if (m.C.inWall(x, z, 0.05)) solid.push([x, z]);
  const lanes = solid.filter(([x, z]) => d.inLanes(x, z, 0.3, 4));
  const cols = solid.length; void D;
  return { solidSpots: cols, inLanes: lanes.length, at: lanes.slice(0, 4) };
}, [X, Z]);
console.log('bent columns:', JSON.stringify(bent));
if (bent.inLanes) fails.push(`${bent.inLanes} bent columns in a lane`);
if (errors.length) fails.push(`page errors: ${errors.slice(0, 3).join(' | ')}`);
console.log(fails.length ? 'FAIL\n - ' + fails.join('\n - ') : 'OK');
await browser.close();
process.exit(fails.length ? 1 : 0);
