// Skate tricks and park sessions (Jack, 5 Dec 2026), driven through the real keys (Space ollie, F flip, Q grab, WASD):
//   flips   every stick direction names its flip, F again mid-flip = DOUBLE, a flip still turning at touchdown bails
//   air     a held grab scores, a 360 counts, the combo banks with base x multiplier
//   grind   landing on a tagged rail locks a grind picked by the stick, Q switches it, a handrail slope works, the
//           grind carries into the combo; a street bench is grindable; a vert air past a bowl's coping doesn't lock on
//   manual  Q on the ground manuals, W/S balance it, the combo links manual -> ollie -> flip
//   meter   banked points fill the MANE METER; full, hold Q + F = a special; a bail empties it
//   park    a test park with a gap: the session starts in its beam, the gap pays, goals complete and pay once,
//           the caps collect, leaving the park ends it, the save keeps bests and goals; the HUD (meter, X multiplier)
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-skate.mjs [shots-dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, shots = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGE ERROR', e.message); });
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => { localStorage.removeItem('memphys-mane:v1:skate'); document.getElementById('go')?.click(); });
await page.waitForTimeout(2000);
let fails = 0;
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) fails++; };
const shot = async (name) => { if (!shots) return; await page.evaluate(() => { window.__dev.settle(); window.__dev.draw(); }); await page.screenshot({ path: `${shots}/${name}.png` }); };

// helpers: keys, frames, a clear run of flat ground
await page.evaluate(() => {
  const d = window.__dev, m = window.__mound;
  const k = (code, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code }));
  window.__S = {
    k, run: (s) => d.ff(s),
    tap: (code) => { k(code, true); d.ff(1 / 60); k(code, false); },
    hold: (codes, on) => codes.forEach((c) => k(c, on)),
    up: () => ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyF', 'Space'].forEach((c) => k(c, false)),
    log: () => d.skate.log(),
    // a straight 40 m with nothing in the way: roll the board down it and see that it keeps its speed
    findLane() {
      const s0 = d.P;
      for (let r = 0; r < 600; r += 30) for (let a = 0; a < 16; a++) {
        const x = s0.x + Math.cos(a * 1.3) * r, z = s0.z + Math.sin(a * 1.3) * r;
        for (let h = 0; h < 4; h++) {
          const yaw = h * Math.PI / 2 + 0.3;
          d.tp(x, z); d.stream?.(x, z); if (m.mode !== 'board') m.boardOn();
          m.sk.start(x, z, yaw, 8); d.skate.log();
          let flat = true; const y0 = m.sk.y;
          d.ff(3, () => { if (Math.abs(m.sk.y - y0) > 0.05 || m.sk.air) flat = false; });
          const went = Math.hypot(m.sk.x - x, m.sk.z - z);
          if (flat && went > 20 && m.sk.v > 6 && !d.wet(x, z)) return { x, z, yaw };
        }
      }
      return null;
    },
  };
  d.freeze(false);
});
const lane = await page.evaluate(() => window.__S.findLane());
ok(!!lane, `found a clear flat run for the tests ${JSON.stringify(lane)}`);
if (!lane) { await browser.close(); process.exit(1); }
// put the board back at the lane's start at a speed (and clear the combo and the log)
const reset = (v = 8, extra = '') => page.evaluate(([L, v, extra]) => { const m = window.__mound, d = window.__dev; window.__S.up(); d.tp(L.x, L.z); if (m.mode !== 'board') m.boardOn(); m.sk.start(L.x, L.z, L.yaw, v); m.sk.meter = 0; d.ff(0.05); window.__S.log(); if (extra) (0, eval)(extra); }, [lane, v, extra]);

// ---- flips: every direction, a double, landing them
const flips = await page.evaluate(async (L) => {
  const S = window.__S, m = window.__mound, d = window.__dev, out = {};
  const dirs = { none: [], left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], ul: ['KeyW', 'KeyA'], ur: ['KeyW', 'KeyD'], dl: ['KeyS', 'KeyA'], dr: ['KeyS', 'KeyD'] };
  for (const [name, keys] of Object.entries(dirs)) {
    S.up(); d.tp(L.x, L.z); m.sk.start(L.x, L.z, L.yaw, 7); d.ff(0.05); S.log();
    S.tap('Space'); d.ff(0.05);
    // stick only for the flip itself (A/D held longer would spin the board)
    S.hold(keys, true); S.tap('KeyF'); S.hold(keys, false);
    d.ff(1.4);
    const ev = S.log();
    out[name] = { tricks: ev.filter((e) => e.kind === 'trick').map((e) => e.text), land: ev.find((e) => e.kind === 'land'), bail: ev.some((e) => e.kind === 'bail') };
  }
  return out;
}, lane);
const names = Object.values(flips).map((f) => f.tricks[0]);
ok(new Set(names).size === 9 && names.every(Boolean), `nine directions, nine flips: ${names.join(', ')}`);
ok(Object.values(flips).every((f) => f.land && !f.bail), `every flip landed and banked (${Object.values(flips).map((f) => f.land?.pts).join(', ')})`);

const dbl = await page.evaluate((L) => {
  const S = window.__S, m = window.__mound, d = window.__dev;
  d.tp(L.x, L.z); m.sk.start(L.x, L.z, L.yaw, 7); d.ff(0.05); S.log();
  // a big launch so a double has room: the takeoff speed of a kicker
  S.tap('Space'); m.sk.vy = 8; S.tap('KeyF'); d.ff(0.12); S.tap('KeyF'); d.ff(2);
  return S.log();
}, lane);
ok(dbl.some((e) => e.text === 'DOUBLE KICKFLIP') && dbl.some((e) => e.kind === 'land') && !dbl.some((e) => e.kind === 'bail'), `F again mid-flip: DOUBLE KICKFLIP, landed (${dbl.filter((e) => e.kind !== 'grind').map((e) => e.text).join(', ')})`);

const late = await page.evaluate((L) => {
  const S = window.__S, m = window.__mound, d = window.__dev;
  d.tp(L.x, L.z); m.sk.start(L.x, L.z, L.yaw, 7); d.ff(0.05); S.log();
  S.tap('Space'); d.ff(0.5); S.tap('KeyF'); d.ff(1.5); // flipped on the way down: still turning at touchdown
  return S.log();
}, lane);
ok(late.some((e) => e.kind === 'bail'), `a flip still turning at touchdown bails (${late.map((e) => e.text).join(', ')})`);

// ---- air: grab held, a 360, the combo's multiplier
const air = await page.evaluate((L) => {
  const S = window.__S, m = window.__mound, d = window.__dev;
  d.tp(L.x, L.z); m.sk.start(L.x, L.z, L.yaw, 7); d.ff(0.05); S.log();
  S.tap('Space'); m.sk.vy = 12; d.ff(0.03);
  S.hold(['KeyQ'], true); d.ff(0.3); S.hold(['KeyQ'], false);
  // spin: hold D until a full turn, then let go
  S.hold(['KeyD'], true); let n = 0; while (Math.abs(m.sk.spin) < Math.PI * 2 - 0.2 && n++ < 120) d.ff(1 / 60); S.hold(['KeyD'], false);
  const mult = m.sk.mult, txt = document.getElementById('trick').innerHTML;
  d.ff(2);
  return { ev: S.log(), mult, txt };
}, lane);
const airLand = air.ev.find((e) => e.kind === 'land');
ok(air.ev.some((e) => e.text === 'INDY') && air.ev.some((e) => e.text === '360') && airLand && airLand.n === 2, `held grab INDY + 360 landed as a 2X combo, ${airLand?.pts} pts`);
ok(/ X \d/.test(air.txt), `HUD shows the multiplier: ${air.txt.replace(/<[^>]+>/g, ' | ')}`);

// ---- grind: a test rail along the lane, 0.6 m high, 2 m ahead; and a handrail sloping down
const grind = await page.evaluate((L) => {
  const S = window.__S, m = window.__mound, d = window.__dev;
  const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw);
  const rail = { ax: L.x + fx * 2.5, az: L.z + fz * 2.5, bx: L.x + fx * 16, bz: L.z + fz * 16, h: 0.6, kind: 'rail', name: 'TEST RAIL' };
  d.skate.addEdges([rail]);
  const out = {};
  for (const [k, keys] of [['plain', []], ['left', ['KeyA']], ['up', ['KeyW']]]) {
    S.up(); d.tp(L.x, L.z); m.sk.start(L.x, L.z, L.yaw, 7); d.ff(0.05); S.log();
    S.tap('Space'); S.hold(keys, true);
    let n = 0; while (!m.sk.grind && n++ < 90) d.ff(1 / 60);
    S.hold(keys, false);
    const locked = m.sk.grind?.name;
    // balance it: lean against the meter
    let t = 0; while (m.sk.grind && t++ < 200) { const b = m.sk.balance; S.k('KeyD', b > 0.15); S.k('KeyA', b < -0.15); d.ff(1 / 60); }
    S.up(); d.ff(1.5);
    out[k] = { locked, ev: S.log() };
  }
  // switch mid-grind: Q with the stick left
  S.up(); d.tp(L.x, L.z); m.sk.start(L.x, L.z, L.yaw, 7); d.ff(0.05); S.log();
  S.tap('Space'); let n = 0; while (!m.sk.grind && n++ < 90) d.ff(1 / 60);
  d.ff(0.2); S.hold(['KeyA'], true); S.tap('KeyQ'); S.hold(['KeyA'], false);
  out.switched = m.sk.grind?.name;
  S.up(); d.ff(3); out.switchEv = S.log();
  d.skate.removeEdges([rail]);
  // a handrail: 1.4 m down to 0.4 m over 12 m, the board speeds up down it
  const hr = { ax: L.x + fx * 2.5, az: L.z + fz * 2.5, bx: L.x + fx * 14.5, bz: L.z + fz * 14.5, h: 1.0, hb: 0.3, kind: 'rail' };
  d.tp(L.x, L.z); m.sk.start(L.x, L.z, L.yaw, 6); d.ff(0.05);
  // drop it in from above the rail's high end
  m.sk.air = true; m.sk.y = 1.4; m.sk.vy = 0; m.sk.x = L.x + fx * 3.5; m.sk.z = L.z + fz * 3.5; S.log();
  d.skate.addEdges([hr]);
  let v0 = 0, ys = []; n = 0; while (!m.sk.grind && n++ < 60) d.ff(1 / 60); v0 = m.sk.v;
  let t = 0; while (m.sk.grind && t++ < 200) { const b = m.sk.balance; S.k('KeyD', b > 0.15); S.k('KeyA', b < -0.15); ys.push(m.sk.y); d.ff(1 / 60); }
  out.hand = { locked: n < 60, v0, v1: m.sk.v, y0: ys[0], y1: ys[ys.length - 1] };
  S.up(); d.ff(1.5); S.log(); d.skate.removeEdges([hr]);
  return out;
}, lane);
ok(grind.plain.locked === '50-50 ON TEST RAIL', `ollie onto the rail: ${grind.plain.locked}`);
ok(grind.left.locked?.startsWith('BOARDSLIDE') && grind.up.locked?.startsWith('NOSEGRIND'), `the stick picks the grind: ${grind.left.locked}, ${grind.up.locked}`);
const gl = grind.plain.ev.find((e) => e.kind === 'land');
ok(!!gl && gl.stats.grindM > 8, `the grind banks with its length: ${gl?.pts} pts, ${gl?.stats.grindM.toFixed(1)} m`);
ok(grind.switched?.startsWith('BOARDSLIDE') && grind.switchEv.some((e) => e.kind === 'land' && e.n >= 2), `Q on the rail switches to ${grind.switched}, joins the combo`);
ok(grind.hand.locked && grind.hand.y0 > grind.hand.y1 + 0.3 && grind.hand.v1 > grind.hand.v0, `down a handrail: ${grind.hand.y0?.toFixed(2)} -> ${grind.hand.y1?.toFixed(2)} m high, ${grind.hand.v0.toFixed(1)} -> ${grind.hand.v1.toFixed(1)} m/s`);

// a run of short pieces (a bowl's coping round its curve): the grind carries from piece to piece as one trick
const chain = await page.evaluate((L) => {
  const S = window.__S, m = window.__mound, d = window.__dev;
  const pieces = []; let x = L.x, z = L.z, yaw = L.yaw;
  for (let i = 0; i < 8; i++) { const nx = x + Math.sin(yaw) * 2, nz = z + Math.cos(yaw) * 2; pieces.push({ ax: x, az: z, bx: nx, bz: nz, h: 0.5, kind: 'coping' }); x = nx; z = nz; yaw += 0.2; }
  d.skate.addEdges(pieces);
  m.sk.start(L.x, L.z, L.yaw, 6); m.sk.air = true; m.sk.y = 0.7; m.sk.vy = 0; m.sk.x = L.x + Math.sin(L.yaw) * 0.4; m.sk.z = L.z + Math.cos(L.yaw) * 0.4; S.log();
  let n = 0; while (!m.sk.grind && n++ < 30) d.ff(1 / 60);
  const seen = new Set(); let t = 0;
  while (m.sk.grind && t++ < 300) { seen.add(pieces.indexOf(m.sk.grind.e)); const b = m.sk.balance; S.k('KeyD', b > 0.15); S.k('KeyA', b < -0.15); d.ff(1 / 60); }
  S.up(); d.ff(1.5);
  const ev = S.log(); d.skate.removeEdges(pieces);
  return { pieces: seen.size, tricks: ev.filter((e) => e.kind === 'trick').map((e) => e.text), land: ev.find((e) => e.kind === 'land') };
}, lane);
ok(chain.pieces >= 7 && chain.tricks.length === 1 && chain.land?.stats.grindM > 12, `coping in 8 short pieces: one ${chain.tricks.join(', ')} across ${chain.pieces} pieces, ${chain.land?.stats.grindM.toFixed(1)} m`);

// a street bench: tagged by streetprops.ts, grind its seat
const bench = await page.evaluate(() => {
  const S = window.__S, m = window.__mound, d = window.__dev;
  // the nearest bench anywhere in the loaded city
  for (let tries = 0; tries < 30; tries++) {
    const f = d.furniture(400).filter((q) => q.kind === 'bench' && !q.hit);
    for (const b of f) {
      const e = d.skate.edgesNear(b.x, b.z).find((q) => q.kind === 'bench' && Math.hypot((q.ax + q.bx) / 2 - b.x, (q.az + q.bz) / 2 - b.z) < 0.2);
      if (!e) continue;
      const yaw = Math.atan2(e.bx - e.ax, e.bz - e.az), fx = Math.sin(yaw), fz = Math.cos(yaw);
      // drop on from just above the seat's start, rolling along it
      d.tp(e.ax - fx * 0.2, e.az - fz * 0.2); m.sk.start(e.ax, e.az, yaw, 5);
      m.sk.air = true; m.sk.y = 0.75; m.sk.vy = 0; m.sk.x = e.ax + fx * 0.25; m.sk.z = e.az + fz * 0.25; S.log();
      let n = 0; while (!m.sk.grind && n++ < 40) d.ff(1 / 60);
      const got = m.sk.grind?.e.kind;
      d.ff(1.2); S.log();
      return { got, at: [b.x, b.z] };
    }
    d.tp(d.P.x + 300, d.P.z); d.stream?.(d.P.x, d.P.z); d.ff(0.2);
  }
  return null;
});
ok(bench?.got === 'bench', `a street bench is grindable ${JSON.stringify(bench)}`);

// a vert air: straight up and down past a coping edge doesn't lock on (no auto grind on every bowl air)
const vert = await page.evaluate((L) => {
  const S = window.__S, m = window.__mound, d = window.__dev;
  const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw);
  d.skate.addEdges([{ ax: L.x - fz * 5, az: L.z + fx * 5, bx: L.x + fz * 5, bz: L.z - fx * 5, h: 1.2, kind: 'coping' }]);
  d.tp(L.x, L.z); m.sk.start(L.x, L.z, L.yaw, 0.3); m.sk.air = true; m.sk.y = 1.3; m.sk.vy = 5; S.log();
  let locked = false; d.ff(1.5, () => { if (m.sk.grind) locked = true; });
  S.log(); d.skate.removeEdges(d.skate.edgesNear(L.x, L.z).filter((e) => e.kind === 'coping'));
  return locked;
}, lane);
ok(!vert, 'a vert air past the coping comes back down without locking a grind');

// ---- manual -> ollie -> flip, one combo
const man = await page.evaluate((L) => {
  const S = window.__S, m = window.__mound, d = window.__dev;
  // turn around: the test rails are ahead on the lane
  const yaw = L.yaw + Math.PI;
  d.tp(L.x, L.z); m.sk.start(L.x, L.z, yaw, 7); d.ff(0.05); S.log();
  S.tap('KeyQ');
  let t = 0; while (t++ < 90) { const b = m.sk.balance ?? 0; S.k('KeyW', b > 0.1); S.k('KeyS', b < -0.1); d.ff(1 / 60); }
  S.up();
  const inManual = !!m.sk.manual;
  S.tap('Space'); S.tap('KeyF'); d.ff(1.6);
  return { inManual, ev: S.log() };
}, lane);
const ml = man.ev.find((e) => e.kind === 'land');
ok(man.inManual && ml && ml.n === 2 && ml.stats.manualS > 1.2, `MANUAL held ${ml?.stats.manualS.toFixed(1)} s, then a KICKFLIP: ${ml?.n}X combo ${ml?.pts} pts`);

// ---- the MANE METER: fills from banked points, full = special (hold Q + F), a bail empties it
const meter = await page.evaluate((L) => {
  const S = window.__S, m = window.__mound, d = window.__dev;
  const yaw = L.yaw + Math.PI;
  d.tp(L.x, L.z); m.sk.start(L.x, L.z, yaw, 7); d.ff(0.05); S.log();
  const m0 = m.sk.meter; S.tap('Space'); S.tap('KeyF'); d.ff(1.5); const m1 = m.sk.meter;
  // full: a special
  m.sk.meter = 1; d.ff(0.05);
  const bar = getComputedStyle(document.getElementById('maneMeter')).display, label = document.getElementById('maneMeter').textContent;
  S.tap('Space'); m.sk.vy = 8; S.hold(['KeyQ'], true); S.tap('KeyF'); S.hold(['KeyQ'], false); d.ff(2.2);
  const ev = S.log();
  // a bail empties it: flip on the way down
  m.sk.meter = 0.8; S.tap('Space'); d.ff(0.5); S.tap('KeyF'); d.ff(1.6);
  return { m0, m1, bar, label, ev, after: m.sk.meter, log: S.log() };
}, lane);
ok(meter.m1 > meter.m0, `a landed trick fills the MANE METER (${meter.m0.toFixed(3)} -> ${meter.m1.toFixed(3)})`);
ok(meter.bar === 'block' && /FULL/.test(meter.label), `meter on screen, full: "${meter.label}"`);
ok(meter.ev.some((e) => e.kind === 'special') && meter.ev.some((e) => e.kind === 'land' && e.pts >= 700), `hold Q + F with a full meter: ${meter.ev.filter((e) => e.kind === 'special').map((e) => e.text)}`);
ok(meter.after === 0 && meter.log.some((e) => e.kind === 'bail'), 'a bail empties the meter');

// ---- a park session on a test park around the lane: a gap, goals, caps, leaving ends it, the save
const park = await page.evaluate((L) => {
  const S = window.__S, m = window.__mound, d = window.__dev;
  const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw);
  const at = (f, s = 0) => ({ x: L.x + fx * f - fz * s, z: L.z + fz * f + fx * s });
  const box = (f0, f1) => { const a = at(f0, -3), b = at(f1, 3); return [a.x, a.z, b.x, b.z]; };
  const st = at(-6);
  d.skate.addPark({ id: 'test', name: 'TEST PARK', x: L.x, z: L.z, r: 30, start: { x: st.x, z: st.z, yaw: L.yaw }, time: 60,
    gaps: [{ name: 'TEST GAP', pts: 300, from: box(-1, 1.5), to: box(3, 9) }], caps: [at(4), at(6), at(8), at(10), at(12)].map((p) => ({ ...p, y: 1.6 })) });
  m.boardOff(); d.tp(st.x, st.z); d.ff(0.3);
  const started = !!m.parks.on, timer = getComputedStyle(document.getElementById('timer')).display;
  // the gap: ollie at the lane's start, land 3+ m on; and a cap on the way (it's at jump height)
  m.sk.start(L.x, L.z, L.yaw, 8); d.ff(0.05); S.log();
  S.tap('Space'); m.sk.vy = 7; S.tap('KeyF'); d.ff(2);
  const ev = S.log(), s = m.parks.on;
  const got = { score: s?.score, done: s ? [...s.done] : [], caps: s?.got, hud: document.getElementById('timerS').textContent };
  // finish it: leave the park
  m.boardOff(); d.tp(L.x + 200, L.z); d.ff(0.2);
  const ended = !m.parks.on, saved = JSON.parse(localStorage.getItem('memphys-mane:v1:skate') || 'null');
  // back again: the done goals stay done (no second pay)
  d.tp(L.x + 100, L.z); d.ff(0.1); d.tp(st.x, st.z); d.ff(0.2);
  const again = m.parks.on ? m.parks.on.done.size : -1;
  m.parks.end(); d.ff(0.1);
  return { started, timer, ev, got, ended, saved, again };
}, lane);
ok(park.started && park.timer === 'block', 'rolling into the park\'s beam starts the session (timer up)');
ok(park.ev.some((e) => e.kind === 'gap' && e.text === 'TEST GAP'), `the gap pays: ${park.ev.filter((e) => e.kind !== 'grind').map((e) => e.text).join(', ')}`);
ok(park.got.done.some((g) => g.startsWith('gap:TEST GAP')) && park.got.caps >= 1, `goals tick off: ${park.got.done.join(', ')} · caps ${park.got.caps} · "${park.got.hud}"`);
ok(park.ended && park.saved?.best?.test > 0 && park.saved?.goals?.test?.length >= 1, `leaving ends it; saved best ${park.saved?.best?.test}, ${park.saved?.goals?.test?.length} goals`);
ok(park.again >= park.got.done.length, 'done goals stay done next session');
await shot('skate-park-hud');

// ---- phone: the buttons read OLLIE / FLIP / GRAB on the board, the meter and combo line don't sit on them
const phone = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
phone.on('pageerror', (e) => { errs.push(e.message); console.log('PHONE PAGE ERROR', e.message); });
await phone.goto(`http://localhost:${port}/mound.html?dev&low`);
await phone.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await phone.evaluate(() => document.getElementById('go')?.click());
await phone.waitForTimeout(1500);
const ph = await phone.evaluate(() => {
  const m = window.__mound, d = window.__dev;
  m.boardOn(); m.sk.meter = 0.6; d.ff(0.2);
  m.sk.combo.names.push('KICKFLIP', '360'); m.sk.combo.pts = 250; d.ff(1 / 60);
  const r = (id) => document.getElementById(id).getBoundingClientRect();
  const over = (a, b) => !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
  const btns = ['bJump', 'bFire', 'bSwap', 'bBoard', 'bAction', 'stick'].map((id) => [id, r(id)]);
  const mm = r('maneMeter'), tr = r('trick');
  return { labels: ['bJump', 'bFire', 'bSwap'].map((id) => document.getElementById(id).textContent), meterOn: getComputedStyle(document.getElementById('maneMeter')).display, hits: btns.filter(([, b]) => over(b, mm)).map(([id]) => id) };
});
ok(ph.labels.join(',') === 'OLLIE,FLIP,GRAB', `phone buttons on the board: ${ph.labels.join(', ')}`);
ok(ph.meterOn === 'block' && ph.hits.length === 0, `phone: MANE METER shows and covers no button (${ph.hits.join(',')})`);
if (shots) { await phone.evaluate(() => { window.__dev.settle(); window.__dev.draw(); }); await phone.screenshot({ path: `${shots}/skate-phone.png` }); }

ok(errs.length === 0, `no page errors (${errs.length})`);
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
