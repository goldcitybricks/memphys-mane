// Al Town DIY Skatepark on Roland St (altown.ts): pictures, and is it rideable.
//   quarter  the board up the big Roland St quarter pipe and back down it, no bail
//   hip      the board over the curving hip: up it, airborne off it, lands
//   grind    dropped onto the long flat bar and onto the bent rail: it locks into a grind
//   walls    Mane walks into a graffiti wall and stops at it; walks up onto the slab from the lot
//   ground   the slab is solid ground for Mane on foot (groundAt has it), the park is registered for Skate Jams
//   npm run build && npx vite preview --port 4173 &   then   [FLAGS=&low] node tools/mound/check-altown.mjs [shots-dir] [w] [h]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, shots = process.argv[2], W = +(process.argv[3] || 640), H = +(process.argv[4] || 360);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(`http://localhost:${port}/mound.html?dev${process.env.FLAGS || ""}`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2000);
let fails = 0;
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) fails++; };
const shot = async (name) => { if (!shots) return; await page.evaluate(() => { window.__dev.settle(); window.__dev.draw(); }); await page.screenshot({ path: `${shots}/${name}.png` }); };

const plan = await page.evaluate(() => {
  const m = window.__mound, r = m.scene.getObjectByName('al-town-diy');
  window.__k = (code, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code }));
  window.__dev.freeze(true);
  window.__dev.clock(15); window.__dev.weather('clear');
  if (!r) return null;
  const p = r.userData.plan;
  window.__P = (s, t) => [p.cx + p.ax * s + p.nx * t, p.cz + p.az * s + p.nz * t];
  window.__yawTo = (ds, dt) => Math.atan2(p.ax * ds + p.nx * dt, p.az * ds + p.nz * dt); // a heading along the park's s / t
  return p;
});
ok(!!plan, 'the park is built (al-town-diy in the scene)');
if (!plan) { await browser.close(); process.exit(1); }

// ---- the park on the map for Skate Jams
const reg = await page.evaluate(async () => {
  const m = window.__mound, [x, z] = window.__P(0, 2);
  window.__dev.tp(x, z); window.__dev.stream(x, z); window.__dev.ff(0.3);
  const gs = m.P.y; return { y: +gs.toFixed(2) };
});
ok(reg.y > 0.05, `Mane on foot stands on the slab: height above the lot ${reg.y} m`);

// ---- ride: the big quarter pipe on the Roland St side, from mid-park heading east
const ride = async (name, s, t, ds, dt, v, sec, opt = {}) => page.evaluate(({ s, t, ds, dt, v, sec, opt }) => {
  const d = window.__dev, m = window.__mound, [x, z] = window.__P(s, t), yaw = window.__yawTo(ds, dt);
  if (m.mode === 'board') m.boardOff();
  d.tp(x, z); d.stream(x, z); d.ff(0.3); m.boardOn(); m.sk.start(x, z, yaw, v);
  if (opt.y !== undefined) { m.sk.y += opt.y; m.sk.air = true; m.sk.vy = 0; }
  if (m.mode !== 'board') return { note: 'not on the board' };
  let maxY = 0, air = false, bail = false, grind = null, back = false, landed = false, minV = 1e9, path = [];
  const y0 = m.sk.y;
  d.ff(sec, (tt) => {
    const k = m.sk; maxY = Math.max(maxY, k.y - y0); if (k.air) air = true; else if (air) landed = true;
    if (k.bail > 0) bail = true; if (k.grind && !grind) grind = { t: +tt.toFixed(2), y: +k.y.toFixed(2) };
    minV = Math.min(minV, k.v); if (k.v < -0.5) back = true;
    if (Math.round(tt * 60) % 10 === 0) path.push([+k.x.toFixed(1), +k.z.toFixed(1), +k.y.toFixed(2)]);
  });
  return { maxY: +maxY.toFixed(2), air, bail, grind, back, landed, minV: +minV.toFixed(2), path: path.slice(0, 8) };
}, { s, t, ds, dt, v, sec, opt });

const qp = await ride('quarter', 9.5, 6.5, 1, 0, 9.5, 3.0);
ok(qp.maxY > 1.2 && !qp.bail, `quarter: up the Roland St quarter pipe ${qp.maxY} m, air ${qp.air}, bailed ${qp.bail}, came back down ${qp.back || qp.minV < 0 || qp.landed}`);
const hip = await ride('hip', -2.0, 3.2, -1, 0, 9.5, 2.0);
ok(hip.maxY > 0.5 && !hip.bail, `hip: over the curving hip, peak ${hip.maxY} m, air ${hip.air}, bailed ${hip.bail}`);
const bank = await ride('bank', 0.4, 2.0, 0, -1, 9.0, 2.2);
ok(bank.maxY > 1.0 && !bank.bail, `north bank: up it ${bank.maxY} m, bailed ${bank.bail}`);

// ---- grinds: drop onto the long flat bar, and onto the bent rail, rolling along it
const bar = await ride('bar', -15.4, -5.2, 1, 0, 6, 1.0, { y: 0.8 });
ok(!!bar.grind, `grind: the long flat bar ${JSON.stringify(bar.grind)}`);
const kink = await ride('kink', 9.4, -0.6, 1, 0, 6, 1.4, { y: 0.8 });
ok(!!kink.grind, `grind: the bent rail ${JSON.stringify(kink.grind)}`);
const box = await ride('box', 2.9, 2.1, 1, 0, 6, 1.0, { y: 0.8 });
ok(!!box.grind, `grind: the manual box's edge ${JSON.stringify(box.grind)}`);

// ---- walls: walk into the west wall from inside: Mane stops at it
const wall = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound;
  if (m.mode === 'board') m.boardOff();
  const [x, z] = window.__P(-16.5, -9.6); d.tp(x, z); m.P.yaw = window.__yawTo(-1, 0); d.input.press('center'); d.ff(1 / 60); d.input.release('center');
  window.__k('KeyW', true); d.ff(2.5); window.__k('KeyW', false);
  const p = window.__mound.scene.getObjectByName('al-town-diy').userData.plan;
  return { s: +((m.P.x - p.cx) * p.ax + (m.P.z - p.cz) * p.az).toFixed(2) };
});
ok(wall.s > -19.0, `walls: walked west into the mural wall, stopped at s ${wall.s} (the wall is at -19)`);
// walk in off the sidewalk through the gap in the street face at the north end, where the quarter pipe isn't
const walkIn = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound;
  const [x, z] = window.__P(21, -6.9); d.tp(x, z); m.P.yaw = window.__yawTo(-1, 0); d.input.press('center'); d.ff(1 / 60); d.input.release('center');
  window.__k('KeyW', true); d.ff(3.5); window.__k('KeyW', false);
  const p = m.scene.getObjectByName('al-town-diy').userData.plan;
  return { s: +((m.P.x - p.cx) * p.ax + (m.P.z - p.cz) * p.az).toFixed(2), y: +m.P.y.toFixed(2) };
});
ok(walkIn.s < 15, `walls: walked in from Roland St through a gap, now at s ${walkIn.s}, y ${walkIn.y}`);

// ---- a Skate Jam: walk onto the session marker by the street face, the AL TOWN DIY session starts
const jam = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound;
  if (m.mode === 'board') m.boardOff();
  const [x, z] = window.__P(14.2, 3.2); d.tp(x + 6, z); d.ff(0.3); d.tp(x, z); d.ff(0.5);
  return { on: m.parks?.on?.p.id ?? null, name: m.parks?.on?.p.name ?? null, goals: m.parks?.on?.goals.length ?? 0 };
});
ok(jam.on === 'altown', `skate jam: the marker starts ${jam.name} (${jam.goals} goals)`);
await shot('altown-jam');
await page.evaluate(() => { const m = window.__mound; if (m.parks?.on) m.parks.end(true); });

// ---- pictures
if (shots) {
  const pic = async (name, s, t, cam, yawS = -1, yawT = 0, hour = 15) => {
    await page.evaluate(({ s, t, cam, yawS, yawT, hour }) => {
      const d = window.__dev, m = window.__mound; if (m.mode === 'board') m.boardOff();
      const [x, z] = window.__P(s, t); d.tp(x, z); d.stream(x, z); m.P.yaw = window.__yawTo(yawS, yawT); d.clock(hour); d.ff(0.4); d.cam(cam);
    }, { s, t, cam, yawS, yawT, hour });
    await shot(name);
  };
  await pic('altown-aerial', 0, 2, [Math.PI, 30, 38, 0], 0, -1);
  await pic('altown-street-face', 25, 6.2, [Math.PI, 3.5, 1.9, 1.6], -1, 0);
  await pic('altown-inside-east', -14, 4, [Math.PI, 3.5, 2.2, 1.4], 1, 0);
  await pic('altown-quarter', 6, 10, [Math.PI, 2.5, 1.6, 1.2], 1, -0.4);
  await pic('altown-hip-west', -1, 4, [Math.PI, 3.2, 2.0, 0.8], -1, 0.1);
  await pic('altown-north-rail', 2, 8, [Math.PI, 4, 3.2, 1.0], -0.2, -1);
  // on the board in the air off the quarter
  await page.evaluate(() => {
    const d = window.__dev, m = window.__mound, [x, z] = window.__P(9.5, 6.5);
    d.cam(null); d.tp(x, z); m.boardOn(); m.sk.start(x, z, window.__yawTo(1, 0), 9.5); d.ff(1.0);
  });
  await shot('altown-board-quarter');
  await page.evaluate(() => { const m = window.__mound; if (m.mode === 'board') m.boardOff(); });
}
console.log(fails ? `${fails} FAILED` : 'all ok');
await browser.close();
process.exit(fails ? 1 : 0);
