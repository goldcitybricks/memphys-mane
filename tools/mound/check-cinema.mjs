// CINEMA (cinema.ts): the cinematic driving camera cuts through its shots, the instant replay is offered after a big
// moment, plays from its three angles and puts every car back where it was, CLIP IT keeps the replay, slow-mo comes on
// for a near miss / a helicopter takedown and goes away again, the menu switch turns the moments off. Desktop + phone.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-cinema.mjs [shots-dir]
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const bad = [];
const ok = (c, msg) => { console.log(c ? '  ok  ' : '  FAIL', msg); if (!c) bad.push(msg); };
for (const kind of (process.env.ONLY ? [process.env.ONLY] : ['desktop', 'phone'])) {
  console.log(kind);
  const opts = kind === 'phone' ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 1280, height: 720 } };
  const ctxB = await browser.newContext(opts);
  const page = await ctxB.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://localhost:${port}/mound.html?dev&lean&low`);
  await page.evaluate(() => localStorage.removeItem('memphys-mane:v1:cinema'));
  await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
  const cdp = await ctxB.newCDPSession(page);
  const tap = async (sel) => {
    const b = await page.locator(sel).boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
    if (kind === 'phone') { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await page.waitForTimeout(60); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else await page.mouse.click(x, y);
    await page.waitForTimeout(150);
  };
  const shot = async (n) => { if (dir) await page.screenshot({ path: `${dir}/${kind}-${n}.png` }); };
  await page.evaluate(() => document.getElementById('go')?.click()); await page.waitForTimeout(1500);
  await page.evaluate(() => window.__mound.enterCar()); await page.waitForTimeout(500);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(3000);

  // ---- the cinematic camera: on with K / the CINE button, through every shot, off again
  if (kind === 'phone') { ok(await page.isVisible('#bCine'), 'CINE button shows while driving'); await tap('#bCine'); }
  else await page.keyboard.press('KeyK');
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => window.__mound.cine.cam.on), 'cinematic camera on');
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    const r = await page.evaluate(() => { const m = window.__mound, c = m.camera.position, car = m.car; return { shot: m.cine.cam.shot, cam: [c.x, c.y, c.z], d: Math.hypot(c.x - car.x, c.z - car.z), fov: m.camera.fov }; });
    seen.add(r.shot);
    ok(r.cam.every(Number.isFinite) && Number.isFinite(r.fov) && r.d < 140, `shot ${r.shot}: camera ${r.d.toFixed(1)} m from the car, fov ${r.fov.toFixed(0)}`);
    await shot(`cine-${i}-${r.shot}`);
    await page.evaluate(() => { const m = window.__mound, v = m.car; m.cine.cam.next({ x: v.x, y: v.y, z: v.z, yaw: v.yaw, v: v.v, lat: v.lat, len: v.model.length, air: v.air }); });
    await page.waitForTimeout(700);
  }
  ok(seen.size >= 3, `cuts between shots (${[...seen].join(', ')})`);
  if (kind === 'phone') await tap('#bCine'); else await page.keyboard.press('KeyK');
  await page.waitForTimeout(300);
  ok(!(await page.evaluate(() => window.__mound.cine.cam.on)), 'cinematic camera off again');

  // ---- an instant replay: a big moment while driving, the offer, the replay, everything back where it was
  await page.evaluate(() => { const m = window.__mound; m.cine.replay.mark('BIG CRASH', m.car.model.root, 3, 1.3); });
  const offered = await page.waitForFunction(() => window.__mound.cine.replay.offered, null, { timeout: 60000 }).then(() => true).catch(() => false);
  await page.keyboard.up('KeyW');
  // (the offer is up for 6.5 s; a software-rendered browser can take that long over one screenshot: hold it up)
  await page.evaluate(() => { window.__mound.cine.replay.offerUntil = performance.now() + 120000; });
  ok(offered && await page.isVisible('#replayNote'), 'INSTANT REPLAY offered after the moment');
  await shot('replay-offer');
  if (kind === 'phone') await tap('#replayNote'); else await page.keyboard.press('KeyY');
  // (a software-rendered browser runs a frame or two a second: wait for it, then step the replay along by hand)
  ok(await page.waitForFunction(() => window.__mound.cine.replay.playing, null, { timeout: 30000 }).then(() => true).catch(() => false), 'the replay plays');
  ok(await page.isVisible('#replayBox'), 'letterbox + REPLAY tag up');
  // where the car stood when the replay started (the replay keeps it to put it back)
  const before = await page.evaluate(() => { const m = window.__mound, s = m.cine.replay.saved.get(m.car.model.root); return [s.p.x, s.p.z, s.q.y]; });
  // and where it is the moment the replay ends (the game carries on straight after; a rolling car keeps rolling)
  await page.evaluate(() => { const m = window.__mound, rp = m.cine.replay, o = rp.stop.bind(rp); rp.stop = (c) => { o(c); const r = m.car.model.root; window.__afterStop = [r.position.x, r.position.z, r.quaternion.y]; }; });
  // CLIP IT during the replay: kept when it ends
  if (kind === 'phone') await tap('#replayClip'); else await page.keyboard.press('KeyV');
  ok(await page.evaluate(() => window.__mound.cine.replay.wantClip), 'CLIP IT during the replay is held for the end');
  const kinds = new Set(); let moved = 0;
  for (let i = 0; i < 80; i++) {
    const r = await page.evaluate(() => { const m = window.__mound, rp = m.cine.replay, root = m.car.model.root; return { on: rp.playing, tag: document.getElementById('replayTag').textContent, x: root.position.x, z: root.position.z, c: [m.camera.position.x, m.camera.position.y, m.camera.position.z] }; });
    if (!r.on) break;
    await page.evaluate(() => { const m = window.__mound; if (m.cine.replay.playing) m.cine.replay.frame(0.2, m.camera, 60); });
    kinds.add(r.tag);
    moved = Math.max(moved, Math.hypot(r.x - before[0], r.z - before[1]));
    if (!r.c.every(Number.isFinite)) bad.push(`${kind}: replay camera NaN`);
    if (i === 3) await shot('replay-1');
    if (i === 14) await shot('replay-2');
    await page.waitForTimeout(50);
  }
  ok(kinds.has('REPLAY · SLOW'), `slow angle in the replay (${[...kinds].join(' / ')})`);
  ok(moved > 2, `the car is rewound in the replay (up to ${moved.toFixed(1)} m from where it is now)`);
  // skip, if it's still going
  if (await page.evaluate(() => window.__mound.cine.replay.playing)) { if (kind === 'phone') await tap('#replayTag'); else await page.keyboard.press('KeyE'); }
  ok(await page.waitForFunction(() => !window.__mound.cine.replay.playing, null, { timeout: 30000 }).then(() => true).catch(() => false), 'the replay ends');
  const after = await page.evaluate(() => window.__afterStop);
  ok(Math.hypot(after[0] - before[0], after[1] - before[1]) < 0.05 && Math.abs(after[2] - before[2]) < 1e-3, `the car is back where it was (${after.map((v) => v.toFixed(2))} vs ${before.map((v) => v.toFixed(2))})`);
  const clipped = await page.waitForFunction(() => document.getElementById('clipNote').style.display === 'flex', null, { timeout: 30000 }).then(() => true).catch(() => false);
  const rec = await page.evaluate(() => !!window.__dev.clipUI().h.type);
  ok(clipped || !rec, `CLIP IT kept the replay${rec ? '' : ' (no MediaRecorder here: skipped)'}`);
  await shot('after-replay');

  // ---- slow-mo: a near miss with oncoming traffic, then the cool-down keeps the next one away
  const nm = await page.evaluate(() => {
    const m = window.__mound, s = m.cine.slow;
    const me = { x: 0, y: 0, z: 0, yaw: 0, v: 30, lat: 0, len: 4.6, air: false };
    const car = (gap, ov) => ({ x: 1.0 + 1.0 + gap, z: 0.5, yaw: Math.PI, speed: ov, model: { length: 4.6, width: 2 } });
    s.nearMiss(me, [[car(0.05, 14)]], () => {}); const hit = s.active;
    s.nearMiss(me, [[{ ...car(0.5, 14), yaw: 0, speed: 26 }]], () => {}); const sameWay = s.active;
    s.nearMiss(me, [[car(0.5, 14)]], () => {}); const miss = s.active, why = s.why;
    const t = performance.now();
    return { hit, sameWay, miss, why, mid: s.scale(t + 400), end: s.scale(t + 1100) };
  });
  ok(!nm.hit && !nm.sameWay && nm.miss && nm.why === 'NEAR MISS', `near miss: a touch ${nm.hit ? 'slowed (bad)' : 'no'}, same way ${nm.sameWay ? 'slowed (bad)' : 'no'}, oncoming 0.5 m ${nm.miss ? 'slowed' : 'NOT slowed'}`);
  ok(nm.mid < 0.4 && nm.end > 0.99, `slow-mo curve: ${nm.mid.toFixed(2)} in the middle, ${nm.end.toFixed(2)} after`);
  // and the game loop really runs at it (a long one, so a slow software-rendered frame lands inside it)
  await page.evaluate(() => window.__mound.cine.slow.fire('TEST', 8000, 0.3, 30000, true));
  const ts = await page.waitForFunction(() => window.__mound.timeScale < 0.6 && window.__mound.timeScale, null, { timeout: 8000 }).then((h) => h.jsonValue()).catch(() => 1);
  ok(ts < 0.6, `the game runs slow during it (time scale ${(+ts).toFixed(2)})`);
  ok(!(await page.evaluate(() => window.__mound.cine.slow.fire('AGAIN', 500, 0.3))), 'a second slow-mo right after is held back by the cool-down');

  // ---- a helicopter takedown: slow motion and the fall offered as a replay
  await page.evaluate(() => { const m = window.__mound; m.exitCar(); });
  await page.waitForTimeout(400);
  const hd = await page.evaluate(() => {
    const m = window.__mound, s = m.skyH[0], g = s.g;
    g.visible = true; s.down = false; s.dead = false; s.hp = 0.5; g.position.set(m.P.x + 20, 30, m.P.z + 20);
    m.wetHit({ x: g.position.x, y: g.position.y, z: g.position.z, r: 1, power: 5 });
    return { down: s.down, why: m.cine.slow.why, slow: m.cine.slow.active };
  });
  ok(hd.down && hd.slow && hd.why === 'CHOPPER DOWN', `helicopter takedown: down ${hd.down}, slow-mo ${hd.slow} (${hd.why})`);
  const heliOffer = await page.waitForFunction(() => window.__mound.cine.replay.offered, null, { timeout: 60000 }).then(() => true).catch(() => false);
  await page.evaluate(() => { window.__mound.cine.replay.offerUntil = performance.now() + 120000; });
  ok(heliOffer, 'the takedown is offered as a replay');
  await shot('heli-offer');
  if (heliOffer) {
    await page.keyboard.press('KeyY');
    await page.waitForFunction(() => window.__mound.cine.replay.playing, null, { timeout: 30000 }).catch(() => bad.push(`${kind}: the takedown replay didn't play`));
    await page.evaluate(() => { const m = window.__mound; for (let i = 0; i < 8 && m.cine.replay.playing; i++) m.cine.replay.frame(0.25, m.camera, 60); });
    await page.waitForTimeout(2500);
    await shot('heli-replay');
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => !window.__mound.cine.replay.playing, null, { timeout: 30000 }).catch(() => bad.push(`${kind}: the takedown replay didn't end`));
  }

  // ---- the menu switch: off means no slow-mo and no replay offers (and it's remembered)
  await page.evaluate(() => { window.__mound.openMenu(); });
  await page.waitForTimeout(300);
  await tap('#mCine');
  const off = await page.evaluate(() => ({ t: document.getElementById('mCine').textContent, slow: window.__mound.cine.slow.fire('X', 300, 0.3, 0, true), mark: window.__mound.cine.replay.mark('X', window.__mound.mane.root), saved: localStorage.getItem('memphys-mane:v1:cinema') }));
  ok(off.t.endsWith('OFF') && !off.slow && !off.mark && off.saved?.includes('false'), `menu switch: ${off.t}, slow-mo ${off.slow}, replay ${off.mark}, saved ${off.saved}`);
  await shot('menu');
  await tap('#mCine');
  await page.evaluate(() => window.__mound.closeMenu());

  ok(errors.length === 0, `no page errors ${errors.slice(0, 3).join(' | ')}`);
  await ctxB.close();
}
await browser.close();
console.log(bad.length ? `\n${bad.length} FAILED` : '\nall good');
process.exit(bad.length ? 1 : 0);
