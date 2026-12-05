// The paper-tag cars (roster `reckless`: ALTERCATION, BOUNDLESS GT) in real traffic: are a few of them out, do they
// drive like maniacs (faster than everyone, lane dives, passes over the line, running red lights) and does the street
// survive them (no NaN, nobody stuck for good, wrecks happen but don't pile up forever).
//   npm run build && npx vite preview --port 4173 &   then
//   node tools/mound/check-papertag.mjs [shots-dir] [--secs=150] [--low]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).split('=')[1];
const shots = process.argv.slice(2).find((a) => !a.startsWith('--'));
const secs = Number(arg('secs', 150)), low = process.argv.includes('--low');
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${process.env.PORT || 4173}/mound.html?dev${low ? '&low' : ''}`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);

const out = await page.evaluate(([secs]) => {
  const d = window.__dev, m = window.__mound, tr = m.traffic;
  d.clock(17); d.weather('clear');
  // a few districts with lights and a mix of street sizes
  const stops = d.zones.filter((q) => ['DOWNTOWN', 'MIDTOWN', 'MEDICAL DISTRICT'].includes(q[0])).map((q) => [q[0], q[1], q[2]]);
  const res = { zones: [], wrecks: 0, rkWrecks: 0, wilds: 0, rkWilds: 0, bad: 0 };
  const w0 = tr.onWreck, wl0 = tr.onWild;
  tr.onWreck = (w) => { res.wrecks++; if (w.a.rk || w.b.rk) res.rkWrecks++; w0?.(w); };
  tr.onWild = (c) => { res.wilds++; if (c.rk) res.rkWilds++; wl0?.(c); };
  for (const [name, x, zz] of stops) {
    d.tp(x, zz);
    const z1 = { name, rk: 0, rkSpeed: 0, spd: 0, nS: 0, nR: 0, laneJumps: 0, passes: 0, reds: 0, redsNormal: 0, stuck: 0 };
    const last = new Map(), still = new Map();
    const light = (c) => {
      const r = tr.D.roads[c.ri], node = c.dr > 0 ? r.b : r.a, L = tr.len[c.ri], left = L[L.length - 1] - c.s;
      return { node, left, st: left < 4 && tr.ctl ? tr.ctl.light(node, Math.sin(c.yaw), Math.cos(c.yaw)) : null };
    };
    d.ff(secs / 2, () => {
      for (const c of tr.cars) {
        if (![c.x, c.z, c.yaw, c.speed].every(Number.isFinite)) res.bad++;
        const near = (c.x - tr.fx) ** 2 + (c.z - tr.fz) ** 2 < 150 * 150;
        if (!near) continue;
        if (c.speed > 2) { if (c.rk) { z1.rkSpeed += c.speed; z1.nR++; } else { z1.spd += c.speed; z1.nS++; } } // (moving: a wreck or a queue isn't how it drives)
        const p = last.get(c);
        const l = light(c);
        // crossing the stop line on red (it was on red with under 4 m to go, then it's on the next street)
        if (p && p.ri !== c.ri && p.st === 'r' && p.speed > 3) { if (c.rk) z1.reds++; else z1.redsNormal++; }
        if (c.rk && p) { if (Math.abs(c.lane - p.lane) > 0.06 && Math.abs(c.lane - p.lane0) > 1.5) { z1.laneJumps++; p.lane0 = c.lane; } if (c.rk.pass > 0 && !(p.pass > 0)) z1.passes++; }
        last.set(c, { ri: c.ri, st: l.st, speed: c.speed, lane: c.lane, lane0: p?.lane0 ?? c.lane, pass: c.rk?.pass ?? 0 });
        const s = still.get(c) ?? { x: c.x, z: c.z, t: 0 };
        if (Math.hypot(c.x - s.x, c.z - s.z) < 0.5) s.t += 1 / 60; else { s.x = c.x; s.z = c.z; s.t = 0; }
        still.set(c, s);
      }
    });
    z1.rk = tr.cars.filter((c) => c.rk).length;
    z1.stuck = [...still.entries()].filter(([c, s]) => s.t > 40 && c.hold <= 0).length;
    z1.rkSpeed = +(z1.rkSpeed / Math.max(1, z1.nR)).toFixed(1); z1.spd = +(z1.spd / Math.max(1, z1.nS)).toFixed(1);
    res.zones.push(z1);
  }
  return res;
}, [secs]);
console.log(JSON.stringify(out, null, 1));

// a shot: the nearest paper-tag car, from above and behind it
if (shots) {
  for (let k = 0; k < 3; k++) {
    const ok = await page.evaluate(() => {
      const d = window.__dev, m = window.__mound, tr = m.traffic;
      const rks = tr.cars.filter((c) => c.rk && c.speed > 6).sort((a, b) => ((a.x - tr.fx) ** 2 + (a.z - tr.fz) ** 2) - ((b.x - tr.fx) ** 2 + (b.z - tr.fz) ** 2));
      const c = rks[0]; if (!c) return false;
      m.mane.root.scale.setScalar(0.001);
      d.P.x = c.x - Math.sin(c.yaw) * 2; d.P.z = c.z - Math.cos(c.yaw) * 2; d.P.yaw = c.yaw;
      d.cam([Math.PI + 0.35, 11, 5.5, 0.5]);
      return true;
    });
    if (!ok) break;
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${shots}/papertag-${k}.png` });
    await page.evaluate(() => window.__dev.ff(4));
  }
}
await browser.close();
const fail = [];
if (errors.length) fail.push(`page errors: ${errors.slice(0, 3).join(' | ')}`);
if (out.bad) fail.push(`${out.bad} NaN car samples`);
for (const z of out.zones) {
  if (!z.rk) fail.push(`${z.name}: no paper-tag cars out`);
  if (z.rk > (low ? 2 : 4)) fail.push(`${z.name}: ${z.rk} paper-tag cars (over the cap)`);
  if (z.nR && z.rkSpeed <= z.spd) fail.push(`${z.name}: paper tags no faster than traffic (${z.rkSpeed} vs ${z.spd})`);
  if (z.stuck > 3) fail.push(`${z.name}: ${z.stuck} cars stuck 40 s+`);
}
console.log(fail.length ? `FAIL\n${fail.join('\n')}` : 'OK');
process.exit(fail.length ? 1 : 0);
