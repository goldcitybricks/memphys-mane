// Headless check for Fourth Bluff Park (fourthbluff.ts, Front St between Court and Jefferson): it's built,
// the sign and cannon are solid, the walks and plaza are open, the fence holds you on the bluff; no page
// errors. Shots from the air, from Front, the sign, the cannon by the fence, the footbridge, at night.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-fourthbluff.mjs [shot dir] [w] [h]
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

// the frame (fourthbluff.ts): from the corner at Front and Court, a north up Front, b west out to the bluff
const O = [-4907.3, -1806.1], N = [-0.9509, -0.3094], U = [-N[1], N[0]];
const at = (a, b) => [O[0] + U[0] * a + N[0] * b, O[1] + U[1] * a + N[1] * b];
const E = (a) => 66 - 0.14 * a;

const built = await ex(() => { const g = window.__mound.scene.getObjectByName('fourth-bluff'); if (!g) return null; let n = 0, t = 0; g.traverse((o) => { if (o.isMesh) { n++; t += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } }); return [n, t]; });
ok(built && built[0] > 0, `the park built (${built?.[0]} meshes, ${built?.[1]} triangles)`);
const pushed = (x, z, r = 0.4) => ex(([x, z, r]) => { const q = { x, z }; window.__mound.C.resolve(q, r); return Math.hypot(q.x - x, q.z - z); }, [x, z, r]);
ok(await pushed(...at(22.4, 9)) > 0.05, 'the sign is solid');
ok(await pushed(...at(36.4, E(36) - 5.7)) > 0.05, 'the cannon is solid');
ok(await pushed(...at(60, E(60) + 0.3)) > 0.05, 'the fence on the bluff edge is solid');
for (const [nm, a, b] of [['the entrance walk', 70, 6], ['the plaza court', 70, 50], ['the edge walk', 90, E(90) - 1.5], ['the Court walk', 4, 30]]) ok(await pushed(...at(a, b), 0.3) < 0.01, `${nm} is open`);

if (DIR) {
  await ex(() => { window.__mound.mane.root.visible = false; window.__dev.weather('clear'); });
  const view = async (name, x, z, up, tilt, hour = 15, wait = 3500, tgt = at(70, 35)) => {
    await ex(([x, z, up, tilt, hour, tx, tz]) => {
      const d = window.__dev, dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz), px = x + (dx / l) * 2, pz = z + (dz / l) * 2;
      d.tp(px, pz); d.P.y = 0; d.P.yaw = Math.atan2(-dx, -dz); d.clock(hour); d.cam([0, 2, up, up + tilt * 2]); d.stream(x, z);
    }, [x, z, up, tilt, hour, ...tgt]);
    await page.waitForTimeout(wait); await page.screenshot({ path: `${DIR}/${name}.png`, timeout: 120000 });
  };
  await view('bluff-aerial', ...at(70, -70), 70, -0.7, 15, 5000);
  await view('bluff-aerial-2', ...at(-40, 30), 55, -0.6, 15, 5000, at(60, 45));
  await view('bluff-front', ...at(70, -4), 1.7, 0.05, 15, 3500, at(70, 40));
  await view('bluff-sign', ...at(14, -2), 1.7, 0.05, 15, 3500, at(22, 9));
  await view('bluff-cannon', ...at(36, E(36) - 16), 1.7, 0.05, 15, 3500, at(36, E(36)));
  await view('bluff-bridge', ...at(-15, 25), 1.7, 0.2, 15, 3500, at(-12, 66));
  await view('bluff-night', ...at(70, -4), 1.7, 0.05, 22, 4000, at(70, 40));
}
ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
console.log(fail.length ? `\n${fail.length} FAILED` : '\nall ok');
process.exit(fail.length ? 1 : 0);
