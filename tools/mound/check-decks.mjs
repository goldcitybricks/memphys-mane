// Headless check of every road and rail bridge on the real map (OSM bridge=yes) and the underpasses dug under them:
//  - ends: a deck's end on the ground meets the street there (no step up onto the deck, no deck floating over it)
//  - over: the ground never pokes up through a deck (sampled every 2 m along it)
//  - room: a street or track that runs under a deck has room under the slab (the dip dug for it)
//  - grade: no street near a bridge drops off a cliff along its line (the dip eases in, at most ~13%)
//  - tilt: no street near a bridge leans hard across its width (a dug trench crossing it sideways)
//  - walls: no solid retaining wall (one not under a deck) stands in a street's lanes
// Prints a summary per test and the worst places (x, z, what). Exits 1 when a test is over its limit in LIM (a
// tripwire set at today's count: ends and room must stay clean; --strict fails on any place at all). With a shots dir
// it also takes a picture of the worst places (and of the spots passed with --at=x,z;x,z). check-sweep.mjs --decks
// runs it after the sweep.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-decks.mjs [shots-dir] [--at=x,z;...] [--strict]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), shots = args.find((a) => !a.startsWith('--'));
const at = (args.find((a) => a.startsWith('--at=')) ?? '').slice(5).split(';').filter(Boolean).map((s) => s.split(',').map(Number));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${process.env.PORT || 4173}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
const res = await page.evaluate(() => {
  const { roadDeck, railDeck, nodeDeck, groundY, survey: g0, walls, data: D } = window.__dev.decks();
  // room under a slab: a street 5.6 m (a truck under a 1.1 m slab), a track 6.2 m (terrain.ts)
  const SW = 2.6, fails = { ends: [], over: [], room: [], grade: [], tilt: [], walls: [] };
  const decks = [];
  for (const [i, ys] of roadDeck) decks.push({ road: true, i, p: D.roads[i].p, ys, hw: D.roads[i].w / 2, name: D.roads[i].n ?? 'bridge', a: D.roads[i].a, b: D.roads[i].b });
  for (const [i, ys] of railDeck) if (D.rails[i]?.b) decks.push({ road: false, i, p: D.rails[i].p, ys, hw: 1.9, name: 'rail bridge' });
  const near = [];
  // ends on the ground
  for (const d of decks) {
    if (!d.road) continue;
    for (const [n, e] of [[d.a, 0], [d.b, d.ys.length - 1]]) {
      // (an end nothing else meets, like a pier's, has no street to meet)
      if (nodeDeck.has(n) || !D.roads.some((o, oi) => oi !== d.i && (o.a === n || o.b === n))) continue;
      const x = D.nodes[n * 2], z = D.nodes[n * 2 + 1], gap = d.ys[e] - groundY(x, z);
      if (Math.abs(gap) > 0.12) fails.ends.push({ x: Math.round(x), z: Math.round(z), what: `${d.name}: deck end ${gap > 0 ? 'above' : 'below'} the street by ${Math.abs(gap).toFixed(2)} m` });
    }
  }
  // the ground under each deck, every 2 m (not the last 2 m at an end on the ground, where the two meet)
  for (const d of decks) {
    let s = 0; const L = []; for (let k = 2; k < d.p.length; k += 2) L.push(Math.hypot(d.p[k] - d.p[k - 2], d.p[k + 1] - d.p[k - 1]));
    const T = L.reduce((a, b) => a + b, 0);
    for (let k = 0; k < L.length; k++) {
      const n = Math.max(1, Math.ceil(L[k] / 2));
      for (let q = 0; q <= n; q++) {
        const t = q / n, x = d.p[k * 2] + (d.p[k * 2 + 2] - d.p[k * 2]) * t, z = d.p[k * 2 + 1] + (d.p[k * 2 + 3] - d.p[k * 2 + 1]) * t, y = d.ys[k] + (d.ys[k + 1] - d.ys[k]) * t, sa = s + L[k] * t;
        near.push([x, z]);
        if (sa < 2 || sa > T - 2) continue;
        const poke = groundY(x, z) - y;
        if (poke > 0.08) { fails.over.push({ x: Math.round(x), z: Math.round(z), what: `${d.name}: ground ${poke.toFixed(2)} m up through the deck`, v: poke }); }
      }
      s += L[k];
    }
  }
  // what runs under a deck: room under the slab
  const lines = [...D.roads.map((r, i) => (r.b2 ? null : { p: r.p, name: r.n ?? 'street', road: true, k: r.k })), ...D.rails.map((r) => (r.b || r.t ? null : { p: r.p, name: 'railroad', road: false }))].filter(Boolean);
  for (const Ln of lines) for (let a = 0; a + 3 < Ln.p.length; a += 2) {
    const ax = Ln.p[a], az = Ln.p[a + 1], ex = Ln.p[a + 2], ez = Ln.p[a + 3], sl = Math.hypot(ex - ax, ez - az); if (sl < 0.1) continue;
    const ux = (ex - ax) / sl, uz = (ez - az) / sl;
    for (const d of decks) for (let k = 0; k + 3 < d.p.length; k += 2) {
      const bx = d.p[k], bz = d.p[k + 1], dx = d.p[k + 2] - bx, dz = d.p[k + 3] - bz, den = ux * dz - uz * dx; if (Math.abs(den) < 1e-6) continue;
      const t = ((bx - ax) * dz - (bz - az) * dx) / den, s2 = ((bx - ax) * uz - (bz - az) * ux) / den;
      if (t < 0.3 || t > sl - 0.3 || s2 < 0 || s2 > 1) continue;
      const X = ax + ux * t, Z = az + uz * t, y = d.ys[k / 2] + (d.ys[k / 2 + 1] - d.ys[k / 2]) * s2, room = y - groundY(X, Z);
      if (room < (Ln.road ? 5.6 : 6.2) - 0.4 && room > -3) fails.room.push({ x: Math.round(X), z: Math.round(Z), what: `${Ln.name} under ${d.name}: ${room.toFixed(1)} m to the deck`, v: -room });
    }
  }
  // streets near the bridges and the dips: along each, every 2 m, the grade (against the surveyed ground's own) and
  // the lean across it
  const cell = (x, z) => `${Math.floor(x / 40)},${Math.floor(z / 40)}`, nearSet = new Set();
  for (const [x, z] of near) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) nearSet.add(cell(x + a * 40, z + b * 40));
  for (const r of D.roads) {
    if (r.b2 || r.k > 5) continue;
    const hw = r.w / 2 + (r.k <= 4 ? SW : 0);
    for (let k = 0; k + 3 < r.p.length; k += 2) {
      const ax = r.p[k], az = r.p[k + 1], ex = r.p[k + 2], ez = r.p[k + 3], sl = Math.hypot(ex - ax, ez - az); if (sl < 0.5) continue;
      if (!nearSet.has(cell(ax, az)) && !nearSet.has(cell(ex, ez))) continue;
      const ux = (ex - ax) / sl, uz = (ez - az) / sl, n = Math.max(1, Math.ceil(sl / 2));
      let px = ax, pz = az, py = groundY(ax, az), p0 = g0(ax, az);
      for (let q = 1; q <= n; q++) {
        const x = ax + ux * sl * (q / n), z = az + uz * sl * (q / n), y = groundY(x, z), y0 = g0(x, z), ds = Math.hypot(x - px, z - pz);
        const gr = Math.abs(y - py) / ds, gr0 = Math.abs(y0 - p0) / ds;
        if (ds > 0.5 && gr > Math.max(0.13, gr0 + 0.03)) fails.grade.push({ x: Math.round(x), z: Math.round(z), what: `${r.n ?? 'street'}: ${(gr * 100).toFixed(0)}% grade along it`, v: gr });
        const yl = groundY(x - uz * hw, z + ux * hw), yr = groundY(x + uz * hw, z - ux * hw), yl0 = g0(x - uz * hw, z + ux * hw), yr0 = g0(x + uz * hw, z - ux * hw);
        const lean = Math.abs(yl - yr) / (2 * hw), lean0 = Math.abs(yl0 - yr0) / (2 * hw);
        if (lean > Math.max(0.1, lean0 + 0.03)) fails.tilt.push({ x: Math.round(x), z: Math.round(z), what: `${r.n ?? 'street'}: leans ${(lean * 100).toFixed(0)}% across`, v: lean });
        px = x; pz = z; py = y; p0 = y0;
      }
    }
  }
  // one per place (10 m apart), worst first
  // solid walls (terrain.ts dipWalls not under a deck, made solid in real.ts) in a street's lanes
  const wg = new Map(), wk = (x, z) => `${Math.floor(x / 40)},${Math.floor(z / 40)}`;
  for (const w of walls) if (!w[10]) for (let t = 0; t <= 1; t += 0.25) { const x = w[0] + (w[2] - w[0]) * t, z = w[1] + (w[3] - w[1]) * t, k = wk(x, z); (wg.get(k) ?? wg.set(k, []).get(k)).push([x, z]); }
  D.roads.forEach((r) => {
    const p = r.p, hw = r.w / 2 - 0.3;
    for (let a = 0; a + 3 < p.length; a += 2) {
      const ax = p[a], az = p[a + 1], dx = p[a + 2] - ax, dz = p[a + 3] - az, l2 = dx * dx + dz * dz || 1;
      const seen = new Set();
      for (let x = Math.min(ax, ax + dx) - 40; x <= Math.max(ax, ax + dx) + 40; x += 40) for (let z = Math.min(az, az + dz) - 40; z <= Math.max(az, az + dz) + 40; z += 40) {
        const k = wk(x, z); if (seen.has(k)) continue; seen.add(k);
        for (const [wx, wz] of wg.get(k) ?? []) {
          const t = Math.max(0, Math.min(1, ((wx - ax) * dx + (wz - az) * dz) / l2));
          if (Math.hypot(wx - ax - dx * t, wz - az - dz * t) < hw) fails.walls.push({ x: Math.round(wx), z: Math.round(wz), what: `${r.n ?? 'street'}: retaining wall in the lanes` });
        }
      }
    }
  });
  for (const k of Object.keys(fails)) {
    const L = fails[k].sort((a, b) => (b.v ?? 0) - (a.v ?? 0)), kept = [];
    for (const f of L) if (!kept.some((o) => Math.hypot(o.x - f.x, o.z - f.z) < 25)) kept.push(f);
    fails[k] = kept;
  }
  return { decks: decks.length, roadBridges: roadDeck.size, fails };
});
// what's left at the limits: short service drives squeezed between a dug street and a building (OSM puts them
// right on the dig's bank), Airways under the 8Ball overpass (OSM's two levels cross at the wrong heights)
const strict = args.includes('--strict'), LIM = strict ? {} : { ends: 0, over: 2, room: 0, grade: 18, tilt: 60, walls: 0 };
let bad = 0;
console.log(`${res.roadBridges} road bridge pieces, ${res.decks - res.roadBridges} rail bridge pieces`);
for (const [k, L] of Object.entries(res.fails)) {
  const over = L.length > (LIM[k] ?? 0);
  console.log(`${k.padEnd(6)} ${L.length ? `${over ? 'FAIL' : 'within limit'} ${L.length} places (limit ${LIM[k] ?? 0})` : 'ok'}`);
  for (const f of L.slice(0, 12)) console.log(`   ${f.x},${f.z}  ${f.what}`);
  if (over) bad++;
}
if (shots) {
  const spots = at.length ? at : Object.values(res.fails).flatMap((L) => L.slice(0, 3)).map((f) => [f.x, f.z]);
  for (const [x, z] of spots.slice(0, 12)) {
    await page.evaluate(([x, z]) => { const d = window.__dev; document.getElementById('go')?.click(); d.tp(x, z); d.P.yaw = 0.6; d.clock(15.5); d.weather('clear'); d.cam([Math.PI + 0.5, 26, 14, 0]); window.__mound.mane.root.visible = false; }, [x, z]);
    await page.waitForTimeout(7000);
    await page.screenshot({ path: `${shots}/deck_${x}_${z}.png` });
  }
}
if (errors.length) { console.log('page errors:', errors.slice(0, 5)); bad++; }
await browser.close();
process.exit(bad ? 1 : 0);
