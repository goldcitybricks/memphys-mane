// Headless check for FIRST HYDRATION TOWER (firsthorizon.ts, the First Horizon tower at 165 Madison): it's built, the
// tower and the pavilion are solid, the Madison plaza and the B.B. King sidewalk stay open, no page errors. Shots from
// Madison, B.B. King, above, the crown, beside One Commerce Square / 100 North Main / King Cotton / Lincoln American,
// the riverside, the bridge, and at night.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-horizon.mjs [shot dir] [w] [h]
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

// the frame (firsthorizon.ts): a east along Madison from the tower's northwest corner, b north toward Madison
const O = [-4639.6, -1604.6], U = [0.9487, 0.317], N = [0.317, -0.9487];
const at = (a, b) => [O[0] + U[0] * a + N[0] * b, O[1] + U[1] * a + N[1] * b];
const TOWER = at(21, -18);

const built = await ex(() => { const g = window.__mound.scene.getObjectByName('first-horizon'); if (!g) return null; let n = 0, t = 0; g.traverse((o) => { if (o.isMesh) { n++; t += o.geometry.attributes.position.count / 3; } }); return [n, t]; });
ok(built && built[0] > 0, `FIRST HYDRATION TOWER built (${built?.[0]} meshes, ${built?.[1]} triangles)`);
const pushed = (a, b, r = 0.4) => ex(([x, z, r]) => { const q = { x, z }; window.__mound.C.resolve(q, r); return Math.hypot(q.x - x, q.z - z); }, [...at(a, b), r]);
for (const [nm, a, b] of [['tower', 21, -18], ['pavilion', 22, -70], ['name slab', 46.5, 6]]) ok(await pushed(a, b) > 0.05, `${nm} is solid`);
for (const [nm, a, b] of [['Madison plaza', 14, 3], ['B.B. King sidewalk', 49, -30], ['Madison sidewalk', 26, 14]]) ok(await pushed(a, b, 0.3) < 0.01, `${nm} is open`);

if (DIR) {
  await ex(() => { window.__mound.mane.root.visible = false; window.__dev.weather('clear'); });
  const view = async (name, x, z, up, tilt, hour = 15, wait = 3500, tgt = TOWER) => {
    await ex(([x, z, up, tilt, hour, tx, tz]) => {
      const d = window.__dev, dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz), px = x + (dx / l) * 2, pz = z + (dz / l) * 2;
      d.tp(px, pz); d.P.yaw = Math.atan2(-dx, -dz); d.clock(hour); d.cam([0, 2, up, up + tilt * 2]); d.stream(x, z);
    }, [x, z, up, tilt, hour, ...tgt]);
    await page.waitForTimeout(wait); await page.screenshot({ path: `${DIR}/${name}.png`, timeout: 120000 });
  };
  await view('horizon-madison', ...at(-45, 21), 1.7, 0.95);
  await view('horizon-corner', ...at(62, 30), 1.7, 0.95);
  await view('horizon-pavilion', ...at(75, -110), 1.7, 0.6, 15, 3500, at(22, -60));
  await view('horizon-aerial', ...at(130, -150), 80, 0.0, 15, 5000);
  await view('horizon-crown', ...at(60, 90), 85, 0.0, 15, 5000);
  await view('horizon-neighbors', ...at(-220, -260), 60, 0.1, 15, 5000, at(-100, 150));
  await view('horizon-riverside', -5025, -1700, 1.7, 0.25, 15, 5000);
  await view('horizon-tom-lee', -5236, -1311, 1.7, 0.12, 15, 5000);
  const br = await ex(() => { const b = window.__dev.bridge, [x, z] = b.PW(560, 0); return [x, z, b.deckY(560)]; });
  await view('horizon-bridge', br[0], br[1], br[2] + 2.5 - (await ex(([x, z]) => window.__mound.surfaceY(x, z), br)), 0.04, 15, 6000);
  await view('horizon-dusk', ...at(-260, -60), 90, 0.05, 19.6, 5000);
  await view('horizon-night', ...at(-45, 21), 1.7, 0.95, 22, 4000);
  await view('horizon-crown-night', ...at(60, 90), 85, 0.0, 22, 5000);
  await view('horizon-front-st', -4800, -1700, 1.7, 0.35, 15, 5000);
}
ok(errors.length === 0, `no page errors${errors.length ? `: ${errors[0]}` : ''}`);
await browser.close();
console.log(fail.length ? `\n${fail.length} FAILED` : '\nall ok');
process.exit(fail.length ? 1 : 0);
