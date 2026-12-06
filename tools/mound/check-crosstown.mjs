// Headless check for Crosstown Concourse (crosstown.ts, 1350 Concourse Ave): it's built, the building, the tower, the
// garage and the pylon are solid, the roofs stand at their heights (walkable), Concourse Ave, Concourse Way and the
// plaza stay open, no page errors. Shots from Cleveland, the plaza, Concourse Ave, above (as from the Skymane), the
// roof and at night.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-crosstown.mjs [shot dir] [w] [h]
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

// the frame (crosstown.ts): from the southeast corner, a east along Concourse Ave, b north
const O = [-1190.7, -2400.2], U = [0.99211, 0.12533], N = [0.12533, -0.99211];
const at = (a, b) => [O[0] + U[0] * a + N[0] * b, O[1] + U[1] * a + N[1] * b];
const TOWER = at(-5, 53);

const built = await ex(() => { const g = window.__mound.scene.getObjectByName('crosstown'); if (!g) return null; let n = 0, t = 0; g.traverse((o) => { if (o.isMesh) { n++; t += o.geometry.attributes.position.count / 3; } }); return [n, t]; });
ok(built && built[0] > 0, `Crosstown Concourse built (${built?.[0]} meshes, ${built?.[1]} triangles)`);
const pushed = (a, b, r = 0.4) => ex(([x, z, r]) => { const q = { x, z }; window.__mound.C.resolve(q, r); return Math.hypot(q.x - x, q.z - z); }, [...at(a, b), r]);
for (const [nm, a, b] of [['main block', -100, 20], ['low wing', -280, 20], ['east block', -25, 95], ['tower', -5, 53], ['garage', -186, -57], ['red pylon', -113.6, -36], ['letter sign bench', -80, -30]]) ok(await pushed(a, b) > 0.05, `${nm} is solid`);
for (const [nm, a, b] of [['Concourse Ave', -150, -12], ['Concourse Way', -108, -50], ['plaza', -75, -60], ['tower front sidewalk', 9, 53]]) ok(await pushed(a, b, 0.3) < 0.01, `${nm} is open`);
const roof = (a, b) => ex(([x, z]) => window.__mound.C.roofAt(x, z, 200), at(a, b)); // (height over the ground there)
for (const [nm, a, b, h] of [['main roof', -100, 30, 40], ['low wing roof', -280, 20, 17], ['tower roof', -12, 46, 56], ['garage deck', -186, -60, 13.5]]) { const y = await roof(a, b); ok(Math.abs(y - h) < 1.2, `${nm} at ${y.toFixed(1)} m (want ~${h})`); }

if (DIR) {
  await ex(() => { window.__mound.mane.root.visible = false; window.__dev.weather('clear'); });
  const view = async (name, x, z, up, tilt, hour = 15, wait = 4000, tgt = TOWER) => {
    await ex(([x, z, up, tilt, hour, tx, tz]) => {
      const d = window.__dev, dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz), px = x + (dx / l) * 2, pz = z + (dz / l) * 2;
      d.tp(px, pz); d.P.yaw = Math.atan2(-dx, -dz); d.clock(hour); d.cam([0, 2, up, up + tilt * 2]); d.stream(x, z);
    }, [x, z, up, tilt, hour, ...tgt]);
    await page.waitForTimeout(wait); await page.screenshot({ path: `${DIR}/${name}.png`, timeout: 120000 });
  };
  await view('crosstown-cleveland', ...at(70, 20), 1.7, 0.28);
  await view('crosstown-plaza', ...at(-70, -75), 1.7, 0.2, 15, 4000, at(-80, 20));
  await view('crosstown-sign', ...at(-78, -40), 1.4, 0.05, 15, 3000, at(-80, -30));
  await view('crosstown-concourse-ave', ...at(-330, -40), 1.7, 0.12, 15, 4000, at(-150, 10));
  await view('crosstown-aerial-south', ...at(-60, -200), 45, -0.12, 15, 6000, at(-120, 30));
  await view('crosstown-heli', ...at(90, -60), 45, -0.12, 15, 6000);
  await view('crosstown-roof', ...at(-150, 25), 42, 0.02, 15, 4000, at(-5, 53));
  await view('crosstown-north', ...at(-80, 230), 30, -0.05, 15, 6000, at(-100, 40));
  await view('crosstown-night', ...at(-70, -75), 1.7, 0.2, 22, 4000, at(-80, 20));
}
ok(errors.length === 0, `no page errors${errors.length ? `: ${errors[0]}` : ''}`);
await browser.close();
console.log(fail.length ? `\n${fail.length} FAILED` : '\nall ok');
process.exit(fail.length ? 1 : 0);
