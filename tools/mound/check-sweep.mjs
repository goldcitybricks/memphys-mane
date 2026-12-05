// The drive-and-walk-around sweep: one headless pass through every district of the real map that catches the
// glitches that keep coming back. In each district it
//   - audits the street: furniture, hydrants, trees and historical markers standing in a roadway
//   - drives Mane's car along a real route (a pure-pursuit autopilot on RealTraffic.path), one settled step at a time,
//     and flags the car inside a wall, under or floating over the ground, height jumps (bumps), hard stops (hit
//     something), getting stuck, and NaN positions
//   - gets out at the end and walks Mane a block, with the same checks on foot
//   - watches the district's traffic, police and fire/EMS while it runs: NaN, under the ground, inside walls,
//     jitter (travel flipping back and forth), cars stuck in place
//   - draws one frame and fails on a black or NaN frame (and saves a small shot when a folder is given)
// (jitter counts travel that turns back on itself by more than 3 cm between samples a tenth of a second apart)
// Exit code 1 when anything is over its limit. Limits are per district and deliberately loose: this is a tripwire for
// regressions, not a perfection score.
//   npm run build && npx vite preview --port 4173 &   then
//   node tools/mound/check-sweep.mjs [shots-dir] [--zones=DOWNTOWN,MIDTOWN] [--secs=40] [--low]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).split('=')[1];
const shots = process.argv.slice(2).find((a) => !a.startsWith('--'));
const secs = Number(arg('secs', 40)), only = arg('zones', '').split(',').filter(Boolean), low = process.argv.includes('--low');
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${process.env.PORT || 4173}/mound.html?dev${low ? '&low' : ''}`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);

// the helpers live in the page so every check reads the game's own state
await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, T = m.terrain, tr = m.traffic;
  d.freeze(true); d.clock(12); d.weather('clear');
  const ang = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const bad = (...v) => v.some((x) => !Number.isFinite(x));
  // the height something stands at after a draw would lift it, against the terrain under it (and any deck there)
  const ground = (x, z) => T.groundY(x, z);
  const onDeck = (x, z) => T.decksAt(x, z).length > 0;
  const W = (o) => o.model?.root ?? o.rig?.root ?? o.root;
  // anything that moves Mane more than 50 m in one go leaves a note of what did it (a respawn, a gate, a bust)
  { const P = m.P; let x = P.x; window.__warps = [];
    Object.defineProperty(P, 'x', { get: () => x, set: (v) => { if (Math.abs(v - x) > 50 && !window.__tp) window.__warps.push(new Error().stack.split('\n').slice(2, 5).map((l) => l.trim().replace(/\(.*\//, '(')).join(' < ')); x = v; } }); }
  const tp0 = d.tp; d.tp = (x, z) => { window.__tp = true; tp0(x, z); window.__tp = false; };
  window.__sw = {
    // (no stars: a test driver who clips a few people would be chased and busted, and that moves Mane across town)
    tick(h = 1 / 60) { m.hyd = 100; if (d.stars() > 0 || d.heatU.units.length) d.heatU.clear(); d.ff(h); const a = m.mode === 'car' ? m.car : m.P; d.stream(a.x, a.z); d.settle(); },
    // one actor's state this step: problems found, as tags
    look(o, x, z, y, r, tag, out) {
      if (bad(x, z, y)) { out.push(`${tag}:nan`); return; }
      const root = W(o), sy = root?.userData?.standY;
      if (sy !== undefined && !onDeck(x, z)) {
        const g = ground(x, z);
        if (sy < g - 0.6) out.push(`${tag}:under`);
        else if (sy > g + 1.5) out.push(`${tag}:float`);
      }
      if (y < -0.8) out.push(`${tag}:sunk`);
      if (r && m.C.inWall(x, z, r)) out.push(`${tag}:wall`);
    },
    // an autopilot run along a real route: returns per-step trace problems
    drive(sec) {
      const c = m.car, out = { steps: 0, wall: 0, under: 0, float: 0, nan: 0, bumps: 0, hard: 0, stuck: 0, dist: 0, route: 0, tags: {} };
      const far = tr.navSpawn(c.x, c.z, 350, 700);
      let path = far ? tr.path(c.x, c.z, far.x, far.z, c.yaw) : [];
      out.route = path.length;
      let pi = 0, py = null, lastX = c.x, lastZ = c.z, stillT = 0, backT = 0;
      for (let t = 0; t < sec; t += 1 / 60) {
        while (pi < path.length - 1 && Math.hypot(path[pi].x - c.x, path[pi].z - c.z) < 10) pi++;
        if (pi >= path.length - 1 && path.length && Math.hypot(path[path.length - 1].x - c.x, path[path.length - 1].z - c.z) < 12) {
          const nf = tr.navSpawn(c.x, c.z, 300, 600); path = nf ? tr.path(c.x, c.z, nf.x, nf.z, c.yaw) : []; pi = 0;
        }
        const p = path[pi] ?? { x: c.x + Math.sin(c.yaw), z: c.z + Math.cos(c.yaw) };
        const err = ang(c.yaw - Math.atan2(p.x - c.x, p.z - c.z));
        let steer = Math.max(-1, Math.min(1, 2.5 * err)), thr = Math.abs(err) > 0.6 && c.v > 7 ? -0.4 : c.v > 13 ? 0 : 0.8;
        if (backT > 0) { backT -= 1 / 60; thr = -0.7; steer = -steer; }
        const v0 = c.v;
        d.input.setPad(steer, thr); this.tick(); d.input.setPad(0, 0);
        out.steps++;
        const tags = []; const root = c.model.root, sy = root.userData.standY ?? 0, y = sy + c.y;
        this.look(c, c.x, c.z, c.y, 0.6, 'car', tags);
        if (py !== null && !c.air && Math.abs(y - py) > 0.45) tags.push('car:bump');
        if (c.v - v0 < -2.5) tags.push('car:hard');
        py = y;
        for (const k of tags) { out.tags[k] = (out.tags[k] ?? 0) + 1; const s = k.split(':')[1]; if (s in out) out[s]++; else if (s === 'bump') out.bumps++; }
        out.dist += Math.hypot(c.x - lastX, c.z - lastZ); lastX = c.x; lastZ = c.z;
        if (Math.abs(c.v) < 0.5 && backT <= 0) { stillT += 1 / 60; if (stillT > 4) { out.stuck++; stillT = 0; backT = 1.2; (out.stuckAt ??= []).push(this.why(c.x, c.z, c.yaw)); } } else stillT = 0;
        if (tags.length && !out.first) out.first = { t: +t.toFixed(2), x: Math.round(c.x), z: Math.round(c.z), tags };
      }
      out.dist = Math.round(out.dist);
      return out;
    },
    walk(sec) {
      const P = m.P, out = { steps: 0, wall: 0, under: 0, float: 0, nan: 0, sunk: 0, dist: 0, first: null };
      const to = tr.navSpawn(P.x, P.z, 80, 160); if (!to) return out;
      const path = tr.path(P.x, P.z, to.x, to.z).map((q) => tr.sidewalkAt(q.x, q.z)); out.from = [Math.round(P.x), Math.round(P.z)]; out.path = path.length;
      let pi = 0, lx = P.x, lz = P.z;
      for (let t = 0; t < sec && pi < path.length; t += 1 / 60) {
        const q = path[pi]; if (Math.hypot(q.x - P.x, q.z - P.z) < 2) { pi++; continue; }
        // the stick in camera space: point the camera along the way to go and push forward
        d.cam(null); m.setCam(Math.atan2(q.x - P.x, q.z - P.z) + Math.PI, 0.3);
        d.input.setPad(0, 1); this.tick(); d.input.setPad(0, 0);
        out.steps++;
        const tags = []; if (!m.swimming) this.look(m.mane, P.x, P.z, P.y, 0, 'mane', tags); // (swimming sits low in the water)
        for (const k of tags) out[k.split(':')[1]]++;
        if (tags.length && !out.first) out.first = { t: +t.toFixed(2), x: Math.round(P.x), z: Math.round(P.z), tags };
        const jump = Math.hypot(P.x - lx, P.z - lz);
        if (jump > 2) { out.jumps = (out.jumps ?? 0) + 1; out.jumpAt ??= { t: +t.toFixed(2), from: [Math.round(lx), Math.round(lz)], to: [Math.round(P.x), Math.round(P.z)], mode: m.mode, bust: !!m.bust?.on, swim: m.swimming }; }
        out.dist += Math.min(jump, 2); lx = P.x; lz = P.z;
      }
      out.dist = Math.round(out.dist);
      return out;
    },
    // what's around a spot where the car got stuck: hard colliders ahead, cars, buildings
    why(x, z, yaw) {
      const fx = Math.sin(yaw), fz = Math.cos(yaw), ax = x + fx * 2.5, az = z + fz * 2.5;
      const circ = m.C.circles.filter((q) => Math.hypot(q.x - ax, q.z - az) < q.r + 1.5).map((q) => `${q.soft ? 'soft:' + (q.soft.kind ?? '') : q.tree !== undefined ? 'tree' : 'pole'} r${q.r.toFixed(2)}`);
      const cars = tr.cars.filter((q) => Math.hypot(q.x - ax, q.z - az) < 4).length;
      return { x: Math.round(x), z: Math.round(z), wallAhead: m.C.inWall(ax, az, 1), circ, cars, onRoad: tr.offRoad(x, z, 0) !== null };
    },
    // what's standing in a roadway within r of (x, z)
    street(x, z, r) {
      // well inside the paved width (0.6 m in from the edge plus the thing's own size): a post right on the curb line or a
      // tree whose trunk just touches the gutter reads fine on screen; one out in the lanes is what stops cars dead
      const inRoad = (px, pz) => d.inLanes(px, pz, 0.6, 4); // streets, not service drives and alleys
      const furn = d.furniture(r).filter((f) => !f.hit && inRoad(f.x, f.z, 0.2)).map((f) => `${f.kind}@${Math.round(f.x)},${Math.round(f.z)}`);
      const hyd = d.hydrants(x, z, r).filter((h) => inRoad(h.x, h.z, 0.15)).map((h) => `hydrant@${Math.round(h.x)},${Math.round(h.z)}`);
      const trees = d.trees(x, z, r).filter((q) => inRoad(q.x, q.z, -0.4)).map((q) => `tree@${Math.round(q.x)},${Math.round(q.z)}`);
      // hard things a car can't drive through (poles, bollards, posts) standing in a roadway
      // (KNOWN: the stadium's light towers stand inside its walls, over a service drive the map runs under the stands)
      const KNOWN = [[1933, 945]];
      const hard = m.C.circles.filter((q) => !q.soft && q.tree === undefined && Math.hypot(q.x - x, q.z - z) < r && inRoad(q.x, q.z, Math.min(q.r, 0.3)) && !KNOWN.some(([a, b]) => Math.hypot(q.x - a, q.z - b) < 3)).map((q) => `pole r${q.r.toFixed(2)}@${Math.round(q.x)},${Math.round(q.z)}`);
      return { furn, hyd, trees, hard };
    },
    // everyone else in the district: traffic, people, police and responders, sampled while the world runs
    others(x, z, r, sec, send) {
      const near = (o) => Math.hypot(o.x - x, o.z - z) < r;
      const out = { cars: { nan: 0, under: 0, float: 0, wall: 0, flips: 0, stuck: 0, n: 0 }, peds: { nan: 0, under: 0, float: 0, wall: 0, n: 0 }, siren: { nan: 0, under: 0, float: 0, wall: 0, flips: 0, n: 0 }, where: [] };
      const prev = new Map(), still = new Map(); let n = 0;
      // fire and EMS called to the spot (police are left to check-responders.mjs: a chase ends in a bust that moves Mane)
      if (send) { d.services.start('fire', x, z); d.services.start('med', x, z); }
      d.ff(sec, (t) => {
        const sample = (o, k, bucket, rr) => {
          if (!near(o)) return;
          const tags = []; this.look(o, o.x, o.z, o.y ?? 0, rr, k, tags);
          for (const tg of tags) { const s = tg.split(':')[1]; if (s in bucket) { bucket[s]++; if (out.where.length < 12) out.where.push(`${tg}@${Math.round(o.x)},${Math.round(o.z)}`); } }
          const p = prev.get(o);
          if (p && bucket.flips !== undefined) {
            const ax = p[2], az = p[3], bx = o.x - p[0], bz = o.z - p[1], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
            if (la > 0.03 && lb > 0.03 && (ax * bx + az * bz) / (la * lb) < -0.5) { bucket.flips++; const w = (out.jit ??= new Map()); const e = w.get(o) ?? { k, n: 0, at: [] }; e.n++; if (e.at.length < 8) e.at.push([Math.round(o.x * 10) / 10, Math.round(o.z * 10) / 10, +(o.speed ?? o.v ?? 0).toFixed(2), +(lb * 10).toFixed(2), o.wreck ? 'W' : '', o.hold ? 'H' : '', o.parked ? 'P' : '']); w.set(o, e); }
            prev.set(o, [o.x, o.z, bx, bz]);
          } else prev.set(o, [o.x, o.z, 0, 0]);
        };
        // only every 6th step for the crowd (cheap), every step for siren vehicles
        const all = n++ % 6 === 0;
        if (all) d.settle(); // heights as the next draw would set them
        if (all) { for (const c of tr.cars) sample(c, 'car', out.cars, 0.5); for (const p of tr.peds) if (p.rig.root.visible && !p.down) sample(p, 'ped', out.peds, 0); }
        for (const u of [...d.heatU.units, ...d.services.trucks]) if (!u.parked) sample(u, 'siren', out.siren, 0.6);
        if (all) for (const c of tr.cars) { if (!near(c)) continue; const s = still.get(c) ?? { x: c.x, z: c.z, t }; if (Math.hypot(c.x - s.x, c.z - s.z) > 1) still.set(c, { x: c.x, z: c.z, t }); else { still.set(c, s); if (t - s.t > 45) { out.cars.stuck++; s.t = t; } } }
      });
      if (out.jit) { out.jit = [...out.jit.values()].sort((a, b) => b.n - a.n).slice(0, 3); } 
      out.cars.n = tr.cars.filter(near).length; out.peds.n = tr.peds.filter(near).length; out.siren.n = d.heatU.units.length + d.services.trucks.length;
      return out;
    },
    // draw a frame and read it back: the share of black pixels and the mean brightness
    frame() {
      d.draw();
      const src = m.renderer.domElement, w = 160, h = 90, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'); g.drawImage(src, 0, 0, w, h);
      const px = g.getImageData(0, 0, w, h).data; let black = 0, sum = 0;
      for (let i = 0; i < px.length; i += 4) { const l = (px[i] + px[i + 1] + px[i + 2]) / 3; sum += l; if (l < 6) black++; }
      return { black: +(black / (w * h)).toFixed(3), mean: Math.round(sum / (w * h)) };
    },
  };
});

const zones = (await page.evaluate(() => window.__dev.zones)).filter((z) => !only.length || only.includes(z[0]));
const markersInRoad = await page.evaluate(() => window.__dev.ex?.inRoad?.() ?? []);
// streets the game counts as river (the car stalls there and Mane swims on dry land), and exploration spots left in
// the water or inside a wall
const wetRoads = await page.evaluate(() => { const m = window.__mound, D = m.traffic.D, W = m.world.waterAt, out = []; for (const r of D.roads) { if (r.k > 5 || r.b2) continue; for (let i = 0; i < r.p.length; i += 2) if (W(r.p[i], r.p[i + 1])) { out.push(`${r.n ?? 'street'}@${Math.round(r.p[i])},${Math.round(r.p[i + 1])}`); break; } } return out; });
const badSpots = await page.evaluate(() => window.__dev.ex?.validate?.((x, z) => window.__mound.C.inWall(x, z, 0.3)) ?? []);
const report = [], fails = [];
const LIM = { carWall: 30, carUnder: 0, carFloat: 0, bumps: 6, stuck: 2, nan: 0, maneWall: 20, maneUnder: 0, othersNan: 0, othersUnder: 3, sirenFlips: 40, carFlips: 200, black: 0.35, street: 0 };
for (const [name, zx, zz] of zones) {
  const t0 = Date.now();
  const r = await page.evaluate(([zx, zz, secs, name]) => {
    const d = window.__dev, m = window.__mound, sw = window.__sw, tr = m.traffic;
    if (m.mode === 'car') m.exitCar();
    const s = tr.navSpawn(zx, zz, 0, 160) ?? { x: zx, z: zz, yaw: 0 };
    d.tp(s.x, s.z); d.stream(s.x, s.z); d.ff(1); d.settle();
    const street = sw.street(s.x, s.z, 220);
    // the car: Big Blue brought to the street and pointed down it
    const c = m.blue; c.x = s.x; c.z = s.z; c.yaw = s.yaw; c.v = 0; c.y = 0; c.vy = 0; c.air = false; c.dead = false; c.dmg = 0;
    delete c.model.root.userData.standY; m.enterVeh(c); sw.tick(); sw.tick();
    const drive = sw.drive(secs);
    const shotAt = { x: c.x, z: c.z };
    m.exitCar(); sw.tick(); sw.tick();
    const walk = sw.walk(Math.min(25, secs));
    const others = sw.others(m.P.x, m.P.z, 180, Math.min(30, secs), name === 'DOWNTOWN' || name === 'MIDTOWN');
    d.cam(null); d.clock(12); m.setCam(0.6, 0.35); sw.tick();
    const frame = sw.frame();
    others.nearest = Math.round(Math.min(...tr.cars.map((q) => Math.hypot(q.x - m.P.x, q.z - m.P.z)))); others.P = [Math.round(m.P.x), Math.round(m.P.z), m.mode];
    const warps = window.__warps.splice(0);
    return { name, warps, at: [Math.round(s.x), Math.round(s.z)], shotAt, street, drive, walk, others, frame };
  }, [zx, zz, secs, name]);
  r.sec = Math.round((Date.now() - t0) / 1000);
  if (shots) await page.screenshot({ path: `${shots}/${name.toLowerCase().replace(/[^a-z]+/g, '-')}.png` });
  const f = [];
  const over = (v, lim, what) => { if (v > lim) f.push(`${what} ${v} (limit ${lim})`); };
  over(r.drive.wall, LIM.carWall, 'car steps inside a wall'); over(r.drive.under, LIM.carUnder, 'car steps under the ground'); over(r.drive.float, LIM.carFloat, 'car steps floating');
  over(r.drive.bumps, LIM.bumps, 'car height jumps'); over(r.drive.stuck, LIM.stuck, 'car stuck'); over(r.drive.nan, LIM.nan, 'car NaN');
  over(r.walk.wall, LIM.maneWall, 'Mane inside a wall'); over(r.walk.under + r.walk.sunk, LIM.maneUnder, 'Mane under the ground'); over(r.walk.nan, LIM.nan, 'Mane NaN');
  over(r.others.cars.nan + r.others.peds.nan + r.others.siren.nan, LIM.othersNan, 'traffic NaN');
  over(r.others.cars.under + r.others.peds.under + r.others.siren.under, LIM.othersUnder, 'traffic under the ground');
  over(r.others.siren.flips, LIM.sirenFlips, 'police/EMS jitter'); over(r.others.cars.flips, LIM.carFlips, 'traffic jitter');
  over(r.frame.black, LIM.black, 'black share of the frame');
  over(r.street.furn.length + r.street.hyd.length + r.street.trees.length + r.street.hard.length, LIM.street, 'props in the road');
  if (r.drive.route < 2) f.push('no route found from the spawn');
  r.fails = f; report.push(r); if (f.length) fails.push([name, f]);
  console.log(`${name.padEnd(17)} ${r.sec}s  drive ${r.drive.dist}m wall ${r.drive.wall} under ${r.drive.under} float ${r.drive.float} bumps ${r.drive.bumps} hard ${r.drive.hard} stuck ${r.drive.stuck} | walk ${r.walk.dist}m wall ${r.walk.wall} under ${r.walk.under + r.walk.sunk} | cars ${r.others.cars.n} under ${r.others.cars.under} wall ${r.others.cars.wall} flips ${r.others.cars.flips} stuck ${r.others.cars.stuck} | peds ${r.others.peds.n} under ${r.others.peds.under} | siren ${r.others.siren.n} flips ${r.others.siren.flips} | frame black ${r.frame.black} mean ${r.frame.mean} | street ${r.street.furn.length + r.street.hyd.length + r.street.trees.length + r.street.hard.length}${f.length ? '  FAIL' : ''}`);
  if (r.warps.length) console.log(`   Mane warped: ${r.warps.slice(0, 2).join(' | ')}`);
  if (f.length && r.others.jit) console.log(`   jitter: ${JSON.stringify(r.others.jit)}`);
  if (f.length) console.log(`   ${f.join('; ')}\n   first: ${JSON.stringify(r.drive.first)} ${JSON.stringify(r.walk.first)} where: ${r.others.where.slice(0, 6).join(' ')} street: ${[...r.street.furn, ...r.street.hyd, ...r.street.trees, ...r.street.hard].slice(0, 8).join(' ')}${r.drive.stuckAt ? `\n   stuck: ${JSON.stringify(r.drive.stuckAt)}` : ''}`);
}
if (wetRoads.length) { console.log(`streets counted as river: ${wetRoads.length} (${wetRoads.slice(0, 8).join(', ')})`); fails.push(['water', wetRoads]); }
if (badSpots.length) { console.log(`exploration spots in the water or a wall: ${badSpots.join(', ')}`); fails.push(['spots', badSpots]); }
if (markersInRoad.length) { console.log(`historical markers standing in a road: ${markersInRoad.join(', ')}`); fails.push(['markers', markersInRoad]); }
if (errors.length) { console.log('page errors:', errors.slice(0, 5)); fails.push(['page', errors.slice(0, 5)]); }
if (shots) (await import('node:fs')).writeFileSync(`${shots}/sweep.json`, JSON.stringify(report, null, 1));
console.log(fails.length ? `\nSWEEP: ${fails.length} problem area(s)` : '\nSWEEP: clean');
await browser.close();
process.exit(fails.length ? 1 : 0);
