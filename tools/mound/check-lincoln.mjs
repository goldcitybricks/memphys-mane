// Headless check for the Lincoln American Tower (lincolnamerican.ts): it's built, the tower and CA2 are solid, the
// Main Street Mall and Court Avenue sidewalks in front stay open, no page errors. Shots from Court Square, the Main
// Street Mall, Court Avenue, above, beside 100 North Main and King Cotton Tower, the riverside, and at night.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-lincoln.mjs [shot dir] [w] [h]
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

// the frame (lincolnamerican.ts): a east along North Court Avenue from Main, b north along Main
const O = [-4742.0, -1844.5], U = [0.9506, 0.3128], N = [0.3128, -0.9506];
const at = (a, b) => [O[0] + U[0] * a + N[0] * b, O[1] + U[1] * a + N[1] * b];
const TOWER = at(10, 6);

const built = await ex(() => { const g = window.__mound.scene.getObjectByName('lincoln-american'); if (!g) return null; let n = 0, t = 0; g.traverse((o) => { if (o.isMesh) { n++; t += o.geometry.attributes.position.count / 3; } }); return [n, t]; });
ok(built && built[0] > 0, `Lincoln American Tower built (${built?.[0]} meshes, ${built?.[1]} triangles)`);
const pushed = (a, b, r = 0.4) => ex(([x, z, r]) => { const q = { x, z }; window.__mound.C.resolve(q, r); return Math.hypot(q.x - x, q.z - z); }, [...at(a, b), r]);
for (const [nm, a, b] of [['tower', 6, 6], ['back wing', 18, 21], ['CA2', 35, 10]]) ok(await pushed(a, b) > 0.05, `${nm} is solid`);
for (const [nm, a, b] of [['Main Street Mall', -3, 18], ['Court Avenue sidewalk', 12, -2.5], ['CA2 sidewalk', 35, -2.5]]) ok(await pushed(a, b, 0.3) < 0.01, `${nm} is open`);

if (DIR) {
  await ex(() => { window.__mound.mane.root.visible = false; window.__dev.weather('clear'); });
  const view = async (name, x, z, up, tilt, hour = 15, wait = 3500, tgt = TOWER) => {
    await ex(([x, z, up, tilt, hour, tx, tz]) => {
      const d = window.__dev, dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz), px = x + (dx / l) * 2, pz = z + (dz / l) * 2;
      d.tp(px, pz); d.P.yaw = Math.atan2(-dx, -dz); d.clock(hour); d.cam([0, 2, up, up + tilt * 2]); d.stream(x, z);
    }, [x, z, up, tilt, hour, ...tgt]);
    await page.waitForTimeout(wait); await page.screenshot({ path: `${DIR}/${name}.png`, timeout: 120000 });
  };
  await view('lincoln-court-square', ...at(40, -75), 1.7, 0.75);
  await view('lincoln-main-mall', ...at(-5, -60), 1.7, 0.9);
  await view('lincoln-corner', ...at(-9, -16), 1.7, 0.35, 15, 3500, at(2, 6));
  await view('lincoln-court-ave', ...at(62, -8), 1.7, 0.7, 15, 3500, at(30, 6));
  await view('lincoln-aerial', ...at(90, -110), 70, 0.0, 15, 5000);
  await view('lincoln-crown', ...at(30, -60), 55, 0.25, 15, 5000);
  await view('lincoln-riverside', -5025, -1828, 1.7, 0.2, 15, 5000);
  await view('lincoln-night', ...at(40, -75), 1.7, 0.75, 22, 4000);
}
ok(errors.length === 0, `no page errors${errors.length ? `: ${errors[0]}` : ''}`);
await browser.close();
console.log(fail.length ? `\n${fail.length} FAILED` : '\nall ok');
process.exit(fail.length ? 1 : 0);
