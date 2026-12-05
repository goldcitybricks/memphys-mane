// Headless check for the Memphis Zoo entrance (memphiszoo.ts): it's built, the map's boxes are gone, the pylons,
// gate piers, obelisk and plinths are solid, Mane walks in through the middle gate to the obelisk, no page errors.
// Shots of the plaza, the gate, the courtyard, the colonnade, the animals, and the plaza at night.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-zoo.mjs [shot dir] [w] [h]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = process.argv[2], WID = +(process.argv[3] ?? 960), HEI = +(process.argv[4] ?? 540);
const fail = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fail.push(m); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: WID, height: HEI } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:4173/manifest.webmanifest').catch(() => {});
await page.evaluate(() => localStorage.clear());
await page.goto('http://localhost:4173/mound.html?dev');
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const ex = (fn, arg) => page.evaluate(fn, arg);
const shot = async (name, wait = 2500) => { if (DIR) { await page.waitForTimeout(wait); await page.screenshot({ path: `${DIR}/${name}.png` }); } };

// the gate's frame (memphiszoo.ts): a along the front, b in toward the obelisk
const O = [515.19, -2209.3], N = [-0.29303, -0.95610], U = [-N[1], N[0]];
const at = (a, b) => [O[0] + U[0] * a + N[0] * b, O[1] + U[1] * a + N[1] * b];
const yawOf = (da, db) => Math.atan2(U[0] * da + N[0] * db, U[1] * da + N[1] * db);
const place = (a, b, da, db, cam, hour = 12) => ex(([x, z, yaw, cam, hour]) => { window.__dev.tp(x, z); window.__mound.P.yaw = yaw; window.__mound.setTime(hour); window.__dev.cam(cam); }, [...at(a, b), yawOf(da, db), cam, hour]);

const built = await ex(() => { let g = null; window.__mound.scene.traverse((o) => { if (o.name === 'memphiszoo') g = o; }); if (!g) return null; let n = 0; g.traverse((o) => { if (o.isMesh) n++; }); return n; });
ok(built > 0, `zoo entrance built (${built} meshes after merging)`);
const draws = await ex(() => { let d = null; window.__mound.scene.traverse((o) => { if (o.userData?.mergedDraws) d = o.userData.mergedDraws.zoo; }); return d; });
console.log(`     draws before/after merging: ${draws}`);

// solid where it's built, open where the gate is
const pushed = (a, b, r = 0.4) => ex(([x, z, r]) => { const q = { x, z }; window.__mound.C.resolve(q, r); return Math.hypot(q.x - x, q.z - z); }, [...at(a, b), r]);
for (const [nm, a, b] of [['west pylon', -18, 4], ['east pylon', 18, 4], ['pier between the openings', -3.8, 0.6], ['obelisk', 0, 39.6], ['plinth (west)', -24.5, -17], ['plinth (east)', 25, -28], ['west block', -18, 25], ['east block', 20, 25], ['pool curb', 0, 30]])
  ok(await pushed(a, b) > 0.05, `${nm} is solid`);
for (const [nm, a, b] of [['middle gate', 0, 0.6], ['west gate', -6.9, 0.6], ['east gate', 6.9, 0.6], ['under the west colonnade', -8.2, 20], ['under the east colonnade', 8.2, 20], ['courtyard', 4.5, 20], ['plaza', 0, -20]])
  ok(await pushed(a, b, 0.3) < 0.01, `${nm} is open`);

// no swimming on dry ground: behind the obelisk the map's stream runs down the slope under the ground; Mane only swims
// where the water is drawn (above the ground)
const grid = []; for (let a = -12; a <= 36; a += 2) for (let b = 20; b <= 92; b += 2) grid.push(at(a, b));
const dryWet = await ex((pts) => pts.filter(([x, z]) => { const m = window.__mound; if (!m.world.waterAt(x, z)) return false;
  const s = m.surfaceY(x, z), g = m.terrain.groundY(x, z); return s < g + 0.15; }).length, grid);
ok(dryWet === 0, `no swimming on dry ground behind the obelisk (${dryWet} of ${grid.length} spots there count as water with none above the ground)`);

// ground across the site: how much it falls from the plaza to the obelisk
const ground = await ex((pts) => pts.map(([x, z]) => window.__mound.surfaceY(x, z)), [at(-28, -42), at(28, -42), at(0, 0), at(-20, 38), at(20, 38), at(0, 40)]);
console.log(`     ground heights: ${ground.map((v) => v?.toFixed?.(2)).join(' ')}`);

// walk in: a body Mane's size pushed along the axis from the plaza, through the middle gate, up the courtyard beside
// the pool, step by step against the colliders (the way main.ts moves him): it gets to the obelisk's foot
for (const [nm, a] of [['middle gate', 0], ['west gate', -6.9], ['east gate', 6.9]]) {
  const got = await ex(([o, n, u, a]) => {
    const C = window.__mound.C, q = { x: o[0] + u[0] * a + n[0] * -10, z: o[1] + u[1] * a + n[1] * -10 };
    for (let i = 0; i < 400; i++) {
      const b = (q.x - o[0]) * n[0] + (q.z - o[1]) * n[1], aa = (q.x - o[0]) * u[0] + (q.z - o[1]) * u[1];
      const ta = b > 12 ? (aa < 0 ? -5 : 5) : a; // inside, keep off the pool: up the courtyard beside it
      q.x += n[0] * 0.15 + u[0] * Math.max(-0.1, Math.min(0.1, ta - aa)); q.z += n[1] * 0.15 + u[1] * Math.max(-0.1, Math.min(0.1, ta - aa)); C.resolve(q, 0.4);
    }
    return (q.x - o[0]) * n[0] + (q.z - o[1]) * n[1];
  }, [O, N, U, a]);
  ok(got > 36, `walking in through the ${nm} reaches b = ${got.toFixed(1)} m (the obelisk stands at 39.6)`);
}

if (DIR) {
  await ex(() => { window.__mound.mane.root.visible = false; });
  await place(0, -12, 0, 1, [Math.PI, 34, 7, 8]); await shot('zoo-plaza', 6000);
  await place(0, -4, 0, 1, [Math.PI, 16, 3, 7]); await shot('zoo-gate');
  await place(0, 12, 0, 1, [Math.PI, 3, 2.2, 3]); await shot('zoo-courtyard');
  await place(1.5, 20, -1, 0.15, [Math.PI, 2, 1.8, 2.4]); await shot('zoo-colonnade');
  await place(-6, -22, -1, 0, [Math.PI, 6, 2.5, 2]); await shot('zoo-animals-west');
  await place(6, -22, 1, 0, [Math.PI, 6, 2.5, 2]); await shot('zoo-animals-east');
  await place(0, 10, 0, 1, [Math.PI, 85, 70, 0]); await shot('zoo-aerial', 4000);
  await place(0, 60, 0, -1, [Math.PI, 30, 8, 3]); await shot('zoo-back', 4000);
  await place(-30, 50, 0, -1, [Math.PI, 20, 6, 3]); await shot('zoo-back-west');
  await place(0, -12, 0, 1, [Math.PI, 34, 7, 8], 21.5); await shot('zoo-plaza-night', 4000);
  await ex(() => { window.__mound.mane.root.visible = true; window.__dev.cam(null); window.__mound.setTime(12); });
}
ok(errors.length === 0, `no page errors${errors.length ? `: ${errors[0]}` : ''}`);
await browser.close();
console.log(fail.length ? `\n${fail.length} FAILED` : '\nall ok');
process.exit(fail.length ? 1 : 0);
