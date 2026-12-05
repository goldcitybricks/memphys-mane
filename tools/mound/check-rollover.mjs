// Rollovers (Jack, 5 Dec 2026): a car that lands tipped over no longer rocks back onto its tires. It settles on its
// wheels, a side or its roof, dented where it hit; stuck, steering rocks it back over, or Mane gets out and it stays put.
//   drop   dropped tipped over by different amounts: wheels / side / roof, damage, dents, how high the body sits
//   rock   stuck on the roof and on the side, holding steer rocks it back onto its wheels
//   exit   stuck on its side, Mane gets out: the car stays on its side; back in, rock it over
//   slide  landing sideways at speed trips it into a roll
//   ramp   real ramp runs (no input, handbrake + steer let go mid-roll, gas flip): no NaN, outcome reported
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-rollover.mjs [shots-dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, shots = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2000);
let fails = 0;
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) fails++; };
const shot = async (name) => { if (!shots) return; await page.evaluate(() => { window.__dev.settle(); window.__dev.draw(); }); await page.screenshot({ path: `${shots}/${name}.png` }); };

await page.evaluate(() => {
  window.__k = (code, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code }));
  window.__dev.freeze(true);
  const m = window.__mound;
  if (m.mode !== 'car') m.enterCar();
  // put the car up in the air at an open spot near the first ramp, tipped, and let it fall
  window.__drop = (o) => {
    const d = window.__dev, c = m.car, R = m.RAMPS[0];
    if (m.mode !== 'car') m.enterVeh(c);
    m.repair(c);
    const x = R.x - R.dx * 45, z = R.z - R.dz * 45, yaw = Math.atan2(R.dx, R.dz);
    d.tp(x, z); d.stream?.(x, z);
    c.x = x; c.z = z; c.yaw = yaw; c.v = o.v ?? 0; c.lat = o.lat ?? 0; c.y = m.groundAt(x, z) + (o.h ?? 3); c.vy = 0; c.air = true; c.airT = 0; c.launch = null;
    c.roll = o.roll ?? 0; c.ap = o.ap ?? 0; c.arv = o.arv ?? 0; c.apv = 0; c.airRoll = 0; c.airFlip = 0; c.airYaw = 0; c.yr = 0; c.tumble = undefined; c.model.root.userData.tipY = 0;
    let landed = false, hits = 0, maxDmgStep = 0, nan = false, roofT = 0;
    const d0 = c.dmg;
    d.ff(o.secs ?? 4, () => {
      if (!c.air) landed = true;
      if (!Number.isFinite(c.x + c.z + c.roll + (c.ap ?? 0) + c.yaw + c.v)) nan = true;
    });
    const f = c.tumble ? (Math.cos(c.roll) * Math.cos(c.ap ?? 0) < -0.7 ? 'roof' : 'side') : 'wheels';
    return { landed, nan, face: f, stuck: !!c.tumble?.stuck, roll: +c.roll.toFixed(2), ap: +(c.ap ?? 0).toFixed(2), dmg: Math.round(c.dmg - d0), tipY: +(c.model.root.userData.tipY ?? 0).toFixed(2), ends: c.ends ? c.ends.map(Math.round) : null, side: Math.round(c.sideHits ?? 0), toast: (document.getElementById('toast')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 90) };
  };
  window.__hold = (keys, secs) => {
    const c = m.car; for (const k of keys) window.__k(k, true);
    let t = 0; for (; t < secs && c.tumble; t += 1 / 60) window.__dev.ff(1 / 60);
    for (const k of keys) window.__k(k, false);
    window.__dev.ff(1.2);
    return { t: +t.toFixed(2), upright: !c.tumble, roll: +c.roll.toFixed(2), ap: +(c.ap ?? 0).toFixed(2), tipY: +(c.model.root.userData.tipY ?? 0).toFixed(2), toast: (document.getElementById('toast')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 60) };
  };
});

// ---- drop: how far over it lands decides where it ends up
for (const [o, want, label] of [
  [{ roll: 0.3 }, 'wheels', 'a little tipped'],
  [{ roll: 0.75 }, 'wheels', 'on two wheels, falls back'],
  [{ roll: 1.25 }, 'side', 'past the tipping point'],
  [{ roll: -1.3 }, 'side', 'the other side'],
  [{ roll: 2.7 }, 'roof', 'upside down'],
  [{ ap: 2.9 }, 'roof', 'flipped end over end'],
  [{ ap: 1.0 }, 'wheels', 'nose first'],
]) {
  const r = await page.evaluate((o) => window.__drop(o), o);
  const dmgOk = want === 'wheels' && Math.abs(o.roll ?? 0) < 0.5 ? true : r.dmg > 0;
  ok(r.landed && !r.nan && r.face === want && dmgOk && (want === 'wheels' ? r.tipY === 0 : r.stuck && r.tipY > 0.5), `drop ${label} (${JSON.stringify(o)}): ${r.face} (want ${want}), stuck ${r.stuck}, roll ${r.roll} pitch ${r.ap}, lifted ${r.tipY} m, dmg +${r.dmg}, ends ${r.ends} side ${r.side} · "${r.toast}"`);
  if (label === 'upside down') { await page.evaluate(() => window.__dev.cam([2.4, 9, 3.2, 0])); await shot('rollover-roof'); await page.evaluate(() => window.__dev.cam(null)); }
  if (label === 'past the tipping point') { await page.evaluate(() => window.__dev.cam([1.2, 8, 2.6, 0])); await shot('rollover-side'); await page.evaluate(() => window.__dev.cam(null)); }
}

// ---- rock: stuck on the roof, then on the side; hold steer
{
  const a = await page.evaluate(() => window.__drop({ roll: 2.9 }));
  const r = await page.evaluate(() => window.__hold(['KeyD'], 6));
  ok(a.face === 'roof' && /ROOF/.test(a.toast) && r.upright && r.roll === 0 && r.tipY === 0, `rock: on the roof ("${a.toast}") -> holding D, upright ${r.upright} after ${r.t} s (roll ${r.roll}) · "${r.toast}"`);
  const b = await page.evaluate(() => window.__drop({ roll: -1.4 }));
  const s = await page.evaluate(() => window.__hold(['KeyA'], 6));
  ok(b.face === 'side' && s.upright && s.roll === 0, `rock: on its side -> holding A, upright ${s.upright} after ${s.t} s`);
  const drive = await page.evaluate(() => { const c = window.__mound.car, x0 = c.x, z0 = c.z; window.__k('KeyW', true); window.__dev.ff(2); window.__k('KeyW', false); return +Math.hypot(c.x - x0, c.z - z0).toFixed(1); });
  ok(drive > 5, `rock: drives off again after, ${drive} m in 2 s`);
}

// ---- exit: get out of a car stuck on its side; it stays on its side
{
  const a = await page.evaluate(() => window.__drop({ roll: 1.4 }));
  const e = await page.evaluate(() => {
    const m = window.__mound, c = m.car;
    window.__k('KeyE', true); window.__dev.ff(1 / 30); window.__k('KeyE', false); window.__dev.ff(2);
    const out = { mode: m.mode, roll: +c.roll.toFixed(2), tipY: +(c.model.root.userData.tipY ?? 0).toFixed(2), rotZ: +c.model.root.rotation.z.toFixed(2) };
    return out;
  });
  ok(a.face === 'side' && e.mode === 'foot' && Math.abs(Math.abs(e.roll) - Math.PI / 2) < 0.05 && Math.abs(Math.abs(e.rotZ) - Math.PI / 2) < 0.05 && e.tipY > 0.5, `exit: stuck on its side, E -> ${e.mode}, the car still on its side (roll ${e.roll}, drawn ${e.rotZ}, lifted ${e.tipY})`);
  await page.evaluate(() => window.__dev.cam([0.6, 7, 2.2, 0])); await shot('rollover-walked-away'); await page.evaluate(() => window.__dev.cam(null));
  const back = await page.evaluate(() => { const m = window.__mound; m.enterVeh(m.car); return window.__hold(['KeyD'], 6); });
  ok(back.upright, `exit: back in, rocked over: upright ${back.upright} after ${back.t} s`);
}

// ---- slide: landing sideways at speed trips it into a roll
{
  const r = await page.evaluate(() => window.__drop({ lat: 22, h: 1.2, secs: 5 }));
  ok(r.landed && !r.nan && r.face !== 'wheels' && r.dmg > 0, `slide: sideways at 22 m/s -> ${r.face}, roll ${r.roll}, dmg +${r.dmg}`);
  const r2 = await page.evaluate(() => window.__drop({ v: 20, h: 1.2, secs: 0.8 }));
  ok(r2.face === 'wheels' && r2.dmg === 0, `slide: straight ahead at 20 m/s off a hop -> ${r2.face}, dmg +${r2.dmg}`);
}

// ---- ramp: real ramp runs
const runRamp = (keys, release) => page.evaluate(({ keys, release }) => {
  const d = window.__dev, m = window.__mound, R = m.RAMPS[0], c = m.car;
  if (m.mode !== 'car') m.enterVeh(c);
  m.repair(c);
  const yaw = Math.atan2(R.dx, R.dz);
  c.x = R.x - R.dx * 25; c.z = R.z - R.dz * 25; c.yaw = yaw; c.v = 0; c.lat = 0; c.y = 0; c.air = false; c.vy = 0; c.yr = 0; c.roll = 0; c.ap = 0; c.arv = 0; c.apv = 0; c.tumble = undefined; c.model.root.userData.tipY = 0;
  window.__k('KeyW', true);
  let wasAir = false, held = false, nan = false, airT = 0;
  d.ff(8, () => {
    if (c.air && !wasAir) { wasAir = true; window.__k('KeyW', false); for (const k of keys) window.__k(k, true); held = true; }
    if (c.air) airT += 1 / 60;
    if (held && airT > release) { for (const k of keys) window.__k(k, false); held = false; }
    if (!Number.isFinite(c.x + c.z + c.roll + (c.ap ?? 0) + c.yaw)) nan = true;
  });
  window.__k('KeyW', false); for (const k of keys) window.__k(k, false);
  const f = c.tumble ? (Math.cos(c.roll) * Math.cos(c.ap ?? 0) < -0.7 ? 'roof' : 'side') : 'wheels';
  return { wasAir, nan, face: f, airT: +airT.toFixed(2), dmg: Math.round(c.dmg) };
}, { keys, release });
for (const [keys, release, label, want] of [
  [[], 9, 'no input', 'wheels'],
  [['Space', 'KeyD'], 0.35, 'handbrake + steer, let go early', null],
  [['Space', 'KeyD'], 9, 'handbrake + steer held', null],
  [['KeyW'], 9, 'gas held (flip)', null],
]) {
  const r = await runRamp(keys, release);
  ok(r.wasAir && !r.nan && (!want || r.face === want), `ramp ${label}: air ${r.airT} s -> ${r.face}${want ? ` (want ${want})` : ''}, dmg ${r.dmg}`);
}
console.log(fails ? `${fails} FAILED` : 'all ok');
await browser.close();
process.exit(fails ? 1 : 0);
