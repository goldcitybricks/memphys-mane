// Look check for the Cooper-Young intersection and the Cooper-Young Trestle (cooperyoung.ts).
// npm run build && npx vite preview --port 4173 &  then
//   node tools/mound/shots-cooperyoung.mjs <out-dir> [extra url flags] [hour]
// SPOTS='[["name", x, z, yaw, [camYawOff, dist, height, lookY]], ...]' overrides the default framing.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || '/tmp/shots', flags = process.argv[3] || '', hour = +(process.argv[4] || 15.5), port = process.env.PORT || 4173;
const W = +(process.env.W || 960), H = +(process.env.H || 540);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
let errs = 0;
page.on('pageerror', (e) => { errs++; console.log('pageerror', e.message); });
await page.goto(`http://localhost:${port}/mound.html?dev${flags}`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 300000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
// Cooper St & Young Ave is at (811.5, 1144.2); the trestle over Cooper at about (844.5, 366)
const spots = JSON.parse(process.env.SPOTS || JSON.stringify([
  ['cy-plaza', 830, 1136, 0, [-0.9, 16, 3.2, 2.5]],
  ['cy-sw-bar', 800, 1152, 0, [2.4, 15, 3, 3]],
  ['cy-se-strip', 835, 1150, 0, [-2.4, 16, 3.5, 3.5]],
  ['cy-nw-bank', 792, 1126, 0, [0.8, 17, 4, 3]],
  ['cy-ne-walk', 838, 1128, 0, [-0.7, 13, 2.5, 2.5]],
  ['cy-crosswalk', 811, 1136, 0, [0, 13, 2.2, 0.5]],
  ['cy-overhead', 815, 1144, 0, [0.01, 3, 60, 0]],
  ['trestle-south', 845, 392, 0, [0, 10, 2.2, 5]],
  ['trestle-north', 843, 340, Math.PI, [0, 10, 2.2, 5]],
  ['trestle-ily', 853, 382, 0, [-1.4, 9, 1.8, 1.8]],
  ['trestle-under', 845, 362, 0, [0.4, 4, 1.2, 6]],
]));
for (const [name, x, z, yaw, cam] of spots) {
  await page.evaluate(([x, z, yaw, cam, hour]) => { const d = window.__dev; d.freeze(true); d.tp(x, z); d.P.yaw = yaw; d.clock(hour); d.weather('clear'); d.cam(cam); }, [x, z, yaw, cam, hour]);
  await page.waitForTimeout(+(process.env.WAIT || 9000));
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log('shot', name);
}
console.log('page errors', errs);
await browser.close();
