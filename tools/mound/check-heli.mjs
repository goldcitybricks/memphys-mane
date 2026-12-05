// The Skymane (Jack, 5 Dec 2026): the MEMPHYS Water helicopter on its Mud Island pad. Flies it for real (the game's
// own step at 60 a second, the same input the keys and pads feed): spool up, climb, cruise over the city, into a
// building, into the bridge's arch, a gentle touchdown, a hard one, ditching in the river, a wreck coming down, and
// each time a fresh one back on the pad. Also counts draw calls and triangles on the pad and up high (phone budget).
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-heli.mjs [shots-dir] [--low]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, args = process.argv.slice(2), low = args.includes('--low'), shots = args.find((a) => !a.startsWith('--'));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(`http://localhost:${port}/mound.html?dev${low ? '&low' : ''}`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
let fails = 0;
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) fails++; };
const shot = async (name) => { if (!shots) return; await page.evaluate(() => { const d = window.__dev, m = window.__mound; d.stream(m.camera.position.x, m.camera.position.z); d.draw(); }); await page.screenshot({ path: `${shots}/${name}.png` }); };

await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, I = d.input;
  d.freeze(true);
  // fly: hold buttons / the stick for a while, the world stepping at 60 a second (chunks streamed under the camera)
  window.__fly = (sec, { up = false, down = false, x = 0, y = 0 } = {}) => {
    if (up) I.press('up'); if (down) I.press('down');
    const H = m.heli, out = { maxAlt: 0, hits: 0 };
    let k = 0;
    I.setPad(x, y);
    d.ff(sec, () => { if (++k % 30 === 0) d.stream(m.camera.position.x, m.camera.position.z); out.maxAlt = Math.max(out.maxAlt, H.v.y); });
    I.release('up'); I.release('down'); I.setPad(0, 0);
    return out;
  };
  window.__st = () => { const H = m.heli, v = H.v; return { mode: m.mode, inHeli: m.cur === v, x: +v.x.toFixed(1), z: +v.z.toFixed(1), y: +v.y.toFixed(2), abs: +(H.base + v.y).toFixed(2), v: +v.v.toFixed(1), vy: +v.vy.toFixed(1), air: v.air, dmg: Math.round(v.dmg), dead: v.dead, sunk: H.sunk, rpm: +H.rpm.toFixed(2), vis: v.model.root.visible, pad: H.pad }; };
  window.__board = () => { const H = m.heli; if (m.mode === 'car') m.exitCar(); d.tp(H.pad.x + 12, H.pad.z); d.stream(H.pad.x, H.pad.z); d.ff(0.2); m.enterVeh(H.v); m.setCam(H.v.yaw + Math.PI, 0.3); };
  // back in a fresh one wherever it is, rotor up to speed
  window.__fresh = () => { const H = m.heli, v = H.v; m.repair(v); H.sunk = false; v.model.root.visible = true; if (m.cur !== v || m.mode !== 'car') { if (m.mode === 'car') m.exitCar(); d.tp(v.x + 8, v.z); m.enterVeh(v); } H.rpm = 1; };
  window.__info = () => { const r = m.renderer.info.render; return { calls: r.calls, tris: r.triangles, geo: m.renderer.info.memory.geometries, tex: m.renderer.info.memory.textures }; };
});

// ---- on the pad
const s0 = await page.evaluate(() => window.__st());
ok(!!s0.pad, `pad on Mud Island at ${s0.pad && `${Math.round(s0.pad.x)}, ${Math.round(s0.pad.z)}`}`);
ok(s0.pad && s0.pad.x < -5000 && s0.pad.z > -3300 && s0.pad.z < -1800, 'the pad is on the island');
await page.evaluate(() => { const H = window.__mound.heli; window.__dev.tp(H.pad.x + 14, H.pad.z + 10); window.__dev.stream(H.pad.x, H.pad.z); window.__dev.ff(0.5); window.__mound.setCam(Math.atan2(14, 10), 0.25); window.__dev.ff(0.6); });
await shot('1-pad');
await page.evaluate(() => window.__board());
const s1 = await page.evaluate(() => window.__st());
ok(s1.mode === 'car' && s1.inHeli, `got in: mode ${s1.mode}`);
const padInfo = await page.evaluate(() => { window.__dev.draw(); return window.__info(); });

// ---- spool, then climb
let r = await page.evaluate(() => { const a = window.__fly(1, { up: true }); return { a, st: window.__st() }; });
ok(r.st.y < 0.3, `no lift while the rotor spools up (y ${r.st.y}, rpm ${r.st.rpm})`);
r = await page.evaluate(() => { window.__fly(1.5); const a = window.__fly(6, { up: true }); return { a, st: window.__st() }; });
ok(r.st.y > 25 && r.st.air, `climbs: ${r.st.y} m after 6 s`);
const hold = await page.evaluate(() => { const y0 = window.__st().y; window.__fly(3); return [y0, window.__st().y]; });
ok(Math.abs(hold[1] - hold[0]) < 3, `holds its height with nothing pressed: ${hold[0]} -> ${hold[1]}`);
await shot('2-lifted-off');

// ---- cruise toward downtown, turning
r = await page.evaluate(() => { window.__fly(2, { up: true }); window.__fly(6, { y: 1 }); const st = window.__st(); window.__fly(2, { y: 1, x: 0.6 }); return { st, st2: window.__st() }; });
ok(r.st.v > 25, `forward speed ${r.st.v} m/s (${Math.round(r.st.v * 2.237)} mph)`);
ok(Math.hypot(r.st2.x - s0.pad.x, r.st2.z - s0.pad.z) > 100, `covered ground: ${Math.round(Math.hypot(r.st2.x - s0.pad.x, r.st2.z - s0.pad.z))} m from the pad`);
await shot('3-cruise');
const airInfo = await page.evaluate(() => { window.__dev.draw(); return window.__info(); });
const gndInfo = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, H = m.heli, v = H.v;
  // a dry spot right around here (the cruise can end over the harbor)
  for (let r = 0; r < 400 && d.wet(v.x, v.z); r += 10) { v.x += 10; }
  const st = { y: v.y, air: v.air, base: H.base };
  v.y = 0; v.air = false; v.vy = 0; v.v = 0; H.base = m.surfaceY(v.x, v.z);
  for (let i = 0; i < 400; i++) { d.ff(1 / 60); d.stream(m.camera.position.x, m.camera.position.z); }
  d.draw(); const r = window.__info();
  v.y = st.y; v.air = st.air; H.base = st.base; v.vy = 0;
  for (let i = 0; i < 400; i++) { d.ff(1 / 60); d.stream(m.camera.position.x, m.camera.position.z); }
  d.draw(); r.back = window.__info(); return r;
});
console.log(`     same spot on the ground: ${gndInfo.calls} / ${gndInfo.tris} (geometries ${gndInfo.geo}, textures ${gndInfo.tex}); back up: ${gndInfo.back.calls} / ${gndInfo.back.tris} (geometries ${gndInfo.back.geo}, textures ${gndInfo.back.tex})`);
console.log(`     draw calls / triangles: pad ${padInfo.calls} / ${padInfo.tris}, aloft ${airInfo.calls} / ${airInfo.tris} (geometries ${padInfo.geo} -> ${airInfo.geo}, textures ${padInfo.tex} -> ${airInfo.tex})`);

// ---- into a building: a tall one downtown, from 30 m off at 8 m up
const b = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, H = m.heli, v = H.v, C = m.C;
  if (m.cur !== v) return { lost: window.__st() };
  const tall = C.polys.filter((q) => q.h > 30 && q.x0 > -5000 && q.x1 < -4300 && q.z0 > -2000 && q.z1 < -800 && q.x1 - q.x0 > 15 && q.z1 - q.z0 > 15).sort((a, b) => b.h - a.h)[0];
  if (!tall) return null;
  const cx = (tall.x0 + tall.x1) / 2, cz = tall.z0 - 30;
  v.x = cx; v.z = cz; v.yaw = 0; v.v = 0; v.vy = 0; v.y = 12; H.base = window.__mound.surfaceY(cx, cz); v.air = true; v.dmg = 0;
  d.stream(cx, cz);
  const inside = () => { const P = tall.p; let ins = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if ((P[i + 1] > v.z) !== (P[j + 1] > v.z) && v.x < P[j] + ((v.z - P[j + 1]) * (P[i] - P[j])) / (P[i + 1] - P[j + 1])) ins = !ins; return ins; };
  let wasIn = false;
  d.input.setPad(0, 1); d.ff(5, () => { if (inside()) wasIn = true; });
  d.input.setPad(0, 0);
  return { h: tall.h, wasIn, st: window.__st(), z0: tall.z0, cur: m.cur === v, mode: m.mode };
});
if (!b || b.lost) ok(false, b ? `not in the Skymane any more before the building: ${JSON.stringify(b.lost)}` : 'found no tall building to fly into');
else {
  ok(!b.wasIn, `building (${Math.round(b.h)} m): never inside it`);
  ok(b.st.dmg > 0, `building: the rotor strike hurt it (damage ${b.st.dmg}) ${JSON.stringify(b.st)}`);
  await page.evaluate(() => window.__mound.setCam(window.__mound.heli.v.yaw + Math.PI + 0.5, 0.2));
  await page.evaluate(() => window.__fly(0.4));
  await shot('4-building');
}

// ---- into the bridge's arch: level with the truss, flying across it
const br = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, H = m.heli, v = H.v, B = d.bridge;
  window.__fresh();
  const s = 955 - 70, [x, z] = B.PW(s, -45), yAbs = B.deckY(s) + 30;
  v.x = x; v.z = z; v.yaw = Math.atan2(-B.DZ, B.DX) ; v.v = 0; v.vy = 0; H.base = window.__mound.surfaceY(x, z); v.y = yAbs - H.base; v.air = true;
  // face across the bridge (toward +u)
  v.yaw = Math.atan2(-B.DZ, B.DX); const qx = -B.DZ, qz = B.DX; v.yaw = Math.atan2(qx, qz);
  d.stream(x, z);
  let maxU = -1e9;
  d.input.setPad(0, 0.35); d.ff(6, () => { const dx = v.x - x, dz = v.z - z; maxU = Math.max(maxU, -45 + dx * qx + dz * qz); });
  d.input.setPad(0, 0);
  return { maxU, st: window.__st() };
});
ok(br.maxU < -10, `bridge: stopped at the truss (got to u = ${br.maxU.toFixed(1)}, the truss is at -14.6)`);
ok(br.st.dmg > 0 && br.st.inHeli, `bridge: the arch hurt it (damage ${br.st.dmg})`);
await page.evaluate(() => { window.__mound.setCam(window.__mound.heli.v.yaw + Math.PI + 0.6, 0.15); window.__fly(0.4); });
await shot('5-bridge-arch');

// ---- a gentle touchdown back on the pad
const soft = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, H = m.heli, v = H.v; window.__fresh();
  v.x = H.pad.x; v.z = H.pad.z - 3; v.y = 20; v.v = 0; v.vy = 0; v.air = true; H.base = m.surfaceY(v.x, v.z); v.airT = 10;
  d.stream(v.x, v.z);
  window.__fly(5, { down: true });
  return window.__st();
});
ok(!soft.air && soft.y < 0.1 && soft.dmg === 0, `gentle touchdown: on the ground (y ${soft.y}, air ${soft.air}), damage ${soft.dmg}`);
const out = await page.evaluate(() => { const I = window.__dev.input; I.press('action'); window.__dev.ff(0.1); I.release('action'); return window.__mound.mode; });
ok(out === 'foot', `gets out once it's down: mode ${out}`);
await page.evaluate(() => { window.__mound.setCam(window.__mound.P.yaw + 2.6, 0.25); window.__fly(0.6); });
await shot('6-landed');

// ---- a hard landing: fast and low, straight into the ground
const hard = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, H = m.heli; window.__board(); const v = H.v; m.repair(v); H.rpm = 1;
  // out over the Fairgrounds' big flat lots (the island slopes down into the water every way)
  v.x = 1900; v.z = 850; H.base = m.surfaceY(v.x, v.z); d.stream(v.x, v.z);
  v.yaw = 0; v.y = 4; v.air = true; v.v = 28; v.vy = -6; window.__fly(3, { down: true, y: 1 });
  return window.__st();
});
ok(hard.dmg >= 25, `hard landing at speed: damage ${hard.dmg} ${JSON.stringify(hard)}`);

// ---- ditching in the river
const dit = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, H = m.heli, v = H.v; m.repair(v); H.rpm = 1;
  let x = H.pad.x; const z = H.pad.z; while (!d.wet(x, z) || !d.wet(x - 30, z)) x -= 5; x -= 40;
  v.x = x; v.z = z; v.y = 15; v.air = true; v.v = 0; v.vy = 0; H.base = m.surfaceY(x, z); d.stream(x, z);
  window.__fly(4, { down: true });
  const st = window.__st(); d.ff(1.2); return { st, swim: d.swim(), x };
});
ok(dit.st.mode === 'foot' && dit.st.sunk, `river: Mane's out (${dit.st.mode}), the Skymane sank`);
ok(dit.swim, 'river: Mane is swimming');
await page.evaluate(() => { window.__mound.setCam(window.__mound.P.yaw + 2.6, 0.3); });
await shot('7-ditched');
const back = await page.evaluate(() => { const d = window.__dev, m = window.__mound, H = m.heli; d.tp(H.pad.x + 300, H.pad.z + 300); d.ff(10); return window.__st(); });
ok(back.vis && !back.sunk && Math.hypot(back.x - back.pad.x, back.z - back.pad.z) < 1 && back.dmg === 0, `a fresh Skymane back on the pad (${back.x}, ${back.z}), damage ${back.dmg}`);

// ---- a wreck: finished in the air, it falls, blows on the ground, Mane gets thrown clear
const wr = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, H = m.heli; window.__board(); const v = H.v; H.rpm = 1;
  window.__fly(1); window.__fly(4, { up: true }); const y0 = v.y;
  m.damage(v, 100);
  window.__fly(6);
  return { y0, st: window.__st(), burnt: v.dead };
});
ok(wr.y0 > 15 && wr.st.mode === 'foot' && wr.st.y < 0.1, `wreck: from ${wr.y0.toFixed(0)} m it came down (y ${wr.st.y}), Mane out (${wr.st.mode})`);
await page.evaluate(() => { const m = window.__mound; m.setCam(Math.atan2(m.heli.v.x - m.P.x, m.heli.v.z - m.P.z) + Math.PI, 0.25); });
await shot('8-wreck');
const back2 = await page.evaluate(() => { const d = window.__dev, m = window.__mound, H = m.heli; d.tp(H.pad.x - 200, H.pad.z + 400); d.ff(10); return window.__st(); });
ok(back2.vis && !back2.dead && Math.hypot(back2.x - back2.pad.x, back2.z - back2.pad.z) < 1, 'after the wreck a fresh one is back on the pad');

// ---- the real keys: Space climbs, W tilts ahead, A turns, Shift comes down (key events through Input, the game stepping)
await page.evaluate(() => { window.__fresh(); const m = window.__mound, H = m.heli, v = H.v; v.x = H.pad.x; v.z = H.pad.z; v.y = 0; v.air = false; v.yaw = H.pad.yaw; H.base = m.surfaceY(v.x, v.z); });
const hk = async (keys, sec) => { for (const k of keys) await page.keyboard.down(k); const r = await page.evaluate((sec) => { window.__dev.ff(sec); return window.__st(); }, sec); for (const k of keys) await page.keyboard.up(k); return r; };
const k1 = await hk(['Space'], 4);
ok(k1.y > 15, `keys: Space climbs (${k1.y} m)`);
const yaw0 = await page.evaluate(() => window.__mound.heli.v.yaw);
const k2 = await hk(['KeyW', 'KeyA'], 3);
const yaw1 = await page.evaluate(() => window.__mound.heli.v.yaw);
ok(k2.v > 15 && yaw1 > yaw0 + 0.5, `keys: W tilts ahead (${k2.v} m/s), A turns left (${(yaw1 - yaw0).toFixed(2)} rad)`);
const k3 = await hk(['ShiftLeft'], 3);
ok(k3.y < k2.y - 10, `keys: Shift comes down (${k2.y} -> ${k3.y} m)`);
const pm0 = await page.evaluate(() => document.getElementById('bJump').textContent + ' / ' + document.getElementById('bSprint').textContent);
ok(pm0 === 'CLIMB / DESCEND', `phone buttons read ${pm0}`);

// ---- dogfight: Channel Seven comes to film the Skymane; soak it from the nose until its engine floods and it goes down
const dog = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, H = m.heli, v = H.v, news = m.skyH[0], I = d.input;
  window.__fresh(); d.give(0); m.ammo[0] = 9999;
  v.x = H.pad.x; v.z = H.pad.z + 60; v.y = 40; v.air = true; v.vy = 0; v.v = 0; v.yaw = 0; H.base = m.surfaceY(v.x, v.z);
  d.ff(4); // it comes over to film
  const near = Math.hypot(news.g.position.x - v.x, news.g.position.z - v.z), nearY = news.g.position.y;
  // hold it in front of the nose and open up
  const put = () => { news.g.position.set(v.x + Math.sin(v.yaw) * 30, v.y + 2, v.z + Math.cos(v.yaw) * 30); };
  put(); I.press('fire'); let t = 0, hp0 = news.hp;
  while (!news.down && t < 12) { d.ff(1 / 60); put(); t += 1 / 60; }
  t = Math.round(t * 10) / 10;
  I.release('fire');
  const downAt = t; let fell = 0;
  d.ff(8, () => { fell = Math.max(fell, news.wreckT); });
  return { near: Math.round(near), nearY: Math.round(nearY), hp0, myDmg: Math.round(v.dmg), down: news.down || news.dead, downAt, landedY: +news.g.position.y.toFixed(2), wreck: fell > 0, heat: d.stars(), st: window.__st() };
});
ok(dog.near < 120, `Channel Seven comes to film the Skymane (${dog.near} m off, ${dog.nearY} m up)`);
ok(dog.down && dog.downAt < 8 && dog.myDmg === 0, `soaked out of the sky after ${dog.downAt} s of spray (no ramming: Skymane damage ${dog.myDmg})`);
ok(dog.wreck && dog.landedY < 2, `it fell and lies wrecked (y ${dog.landedY})`);
ok(dog.heat >= 1, `soaking the news chopper brings heat (${dog.heat})`);
await page.evaluate(() => { const m = window.__mound, q = m.skyH[0].g.position; m.setCam(Math.atan2(m.heli.v.x - q.x, m.heli.v.z - q.z) + Math.PI, 0.35); });
await shot('9-news-down');

// ---- ramming: fly the Skymane into a fresh Channel Seven at speed; both take damage, it goes down
const ram = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, H = m.heli, v = H.v, news = m.skyH[0];
  window.__fresh(); d.heat(-99);
  Object.assign(news, { down: false, dead: false, hp: 100, wreckT: 0, back: 0 }); news.g.visible = true; news.g.rotation.set(0, 0, 0);
  v.x = H.pad.x; v.z = H.pad.z + 60; v.y = 45; v.air = true; v.vy = 0; v.v = 30; v.yaw = 0; H.base = m.surfaceY(v.x, v.z);
  const put = () => news.g.position.set(H.pad.x, 46, H.pad.z + 95);
  put(); let hit = false, t = 0;
  d.input.setPad(0, 1);
  while (!hit && t < 4) { d.ff(1 / 60); put(); t += 1 / 60; hit = news.hp < 100; }
  d.input.setPad(0, 0); d.ff(0.2);
  return { hit, newsHp: Math.round(news.hp), down: news.down, dmg: Math.round(v.dmg), dist: Math.round(Math.hypot(v.x - news.g.position.x, v.z - news.g.position.z)) };
});
ok(ram.hit && ram.dmg > 0, `mid-air hit: the Skymane took ${ram.dmg}, Channel Seven down to ${ram.newsHp}${ram.down ? ' and going down' : ''}`);
ok(ram.dist > 3, `pushed apart after the hit (${ram.dist} m)`);

// ---- a freight train passing under the Skymane (Jack, 5 Dec 2026): no damage up there; right down on it, it hits
const overTrain = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, H = m.heli, v = H.v, T = m.trains;
  if (!T) return null;
  const run = (over) => {
    window.__fresh(); d.heat(-99);
    T.trains.length = 0; for (let i = 0; i < 60 && !T.trains.length; i++) { const q = T.pts[Math.floor(Math.random() * T.pts.length)]; T.spawn(q.x, q.z, false); }
    const tr = T.trains[0]; if (!tr) return null;
    tr.v = Math.max(tr.v, 12); tr.top = Math.max(tr.top ?? 0, 12);
    { const p = T.at(tr, tr.s - tr.len / 2); v.x = p.x; v.z = p.z; v.y = 40; v.air = true; d.ff(1 / 60); } // (its cars are placed on its first step)
    const d0 = v.dmg; let t = 0;
    const near = (c) => Math.abs(m.surfaceY(c.x, c.z) - c.y); // (a car on plain track, not under a bridge)
    const hold = () => { const c = tr.cars.reduce((a, b) => (near(b) < near(a) ? b : a)); v.x = c.x; v.z = c.z; v.vy = 0; v.v = 0; v.air = true; v.y = c.y + over - H.base; };
    for (; t < 3; t += 1 / 60) { hold(); d.ff(1 / 60); }
    return Math.round(v.dmg - d0);
  };
  return { high: run(12), low: run(3) };
});
if (overTrain) {
  ok(overTrain.high === 0, `a train passing 12 m under the Skymane does no damage (${overTrain.high})`);
  ok(overTrain.low > 0, `down on the train's roof it still hits (${overTrain.low})`);
} else ok(false, 'no train to fly over');

// ---- a phone controller / gamepad reads it as the helicopter
const pm = await page.evaluate(() => { window.__board(); return window.__mound.mode; });
ok(pm === 'car', 'back in for the controller check');

await browser.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
