// Headless check for 100 North Main (hundredmain.ts): it's built, the map's two boxes are gone, the garage and the tower
// are solid (and the garage's round corner is open past the curve), no page errors. Shots from the street, the lot,
// Court Square, above, the riverfront, Mud Island and the I-40 bridge (the skyline it anchors), and at night.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-hundredmain.mjs [shot dir] [w] [h]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = process.argv[2], WID = +(process.argv[3] ?? 960), HEI = +(process.argv[4] ?? 540);
const fail = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fail.push(m); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: WID, height: HEI } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:4173/manifest.webmanifest').catch(() => {});
await page.evaluate(() => localStorage.clear());
await page.goto(`http://localhost:4173/mound.html?dev${process.env.FLAGS ?? ''}`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const ex = (fn, arg) => page.evaluate(fn, arg);

// the block's frame (hundredmain.ts): a east along Adams from Main, b south toward Jefferson
const O = [-4691.6, -1997.1], U = [0.94993, 0.31246], N = [-0.31246, 0.94993];
const at = (a, b) => [O[0] + U[0] * a + N[0] * b, O[1] + U[1] * a + N[1] * b];
const TOWER = at(56, 20);

const built = await ex(() => { const g = window.__mound.scene.getObjectByName('hundredmain'); if (!g) return null; let n = 0, t = 0; g.traverse((o) => { if (o.isMesh) { n++; t += o.geometry.attributes.position.count / 3; } }); return [n, t]; });
ok(built && built[0] > 0, `100 North Main built (${built?.[0]} meshes, ${built?.[1]} triangles)`);
const pushed = (a, b, r = 0.4) => ex(([x, z, r]) => { const q = { x, z }; window.__mound.C.resolve(q, r); return Math.hypot(q.x - x, q.z - z); }, [...at(a, b), r]);
for (const [nm, a, b] of [['garage on Main', 1, 20], ['garage on Adams', 50, 1], ['garage on Second', 94.5, 10], ['garage by the lot', 20, 42], ['tower', 56, 20]]) ok(await pushed(a, b) > 0.05, `${nm} is solid`);
ok(await pushed(95.2, 42.5, 0.3) < 0.01, 'outside the round corner is open');
ok(await pushed(56, -6, 0.3) < 0.01, 'Adams sidewalk is open');

if (DIR) {
  await ex(() => { window.__mound.mane.root.visible = false; window.__dev.weather('clear'); });
  // a camera at (x, z), `up` meters over the ground there, looking at the tower `tilt` (rise per meter) up
  const view = async (name, x, z, up, tilt, hour = 15, wait = 3500, tgt = TOWER) => {
    await ex(([x, z, up, tilt, hour, tx, tz]) => {
      const d = window.__dev, dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz), px = x + (dx / l) * 2, pz = z + (dz / l) * 2;
      d.tp(px, pz); d.P.yaw = Math.atan2(-dx, -dz); d.clock(hour); d.cam([0, 2, up, up + tilt * 2]); d.stream(x, z);
    }, [x, z, up, tilt, hour, ...tgt]);
    await page.waitForTimeout(wait); await page.screenshot({ path: `${DIR}/${name}.png`, timeout: 120000 });
  };
  await view('100nmain-main-adams', ...at(-14, -14), 1.7, 1.0);
  await view('100nmain-lot', ...at(110, 75), 1.7, 0.55);
  await view('100nmain-court-square', -4688, -1790, 1.7, 0.45);
  await view('100nmain-front-st', -4800, -2120, 1.7, 0.45);
  await view('100nmain-aerial', ...at(160, 170), 110, -0.05, 15, 5000);
  await view('100nmain-riverside', -5025, -1828, 1.7, 0.2, 15, 5000);
  await view('100nmain-tom-lee', -5236, -1311, 1.7, 0.12, 15, 5000);
  await view('100nmain-harbor', -5000, -2250, 1.7, 0.2, 15, 5000);
  await view('100nmain-mud-island', -5150, -2300, 1.7, 0.15, 15, 5000);
  const br = await ex(() => { const b = window.__dev.bridge, [x, z] = b.PW(560, 0); return [x, z, b.deckY(560)]; });
  await view('100nmain-bridge', br[0], br[1], br[2] + 2.5 - (await ex(([x, z]) => window.__mound.surfaceY(x, z), br)), 0.04, 15, 6000);
  await view('100nmain-skyline-dusk', -5025, -1828, 1.7, 0.2, 19.6, 5000);
  await view('100nmain-night-street', ...at(110, 75), 1.7, 0.55, 22, 4000);
  await view('100nmain-night-riverside', -5025, -1828, 1.7, 0.2, 22, 5000);
}
ok(errors.length === 0, `no page errors${errors.length ? `: ${errors[0]}` : ''}`);
await browser.close();
console.log(fail.length ? `\n${fail.length} FAILED` : '\nall ok');
process.exit(fail.length ? 1 : 0);
