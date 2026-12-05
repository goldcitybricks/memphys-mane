// Overton Park look check: the Old Forest, the Greensward and Overton Park 9 from the ground and from above.
// npm run build && npx vite preview --port 4173 &  then
//   node tools/mound/shots-overton.mjs <out-dir> [extra url flags, e.g. "&low"] [hour]
// CANVAS=1 reads the picture off the canvas (no HUD): use it for the desktop path, which the software renderer draws slowly.
// SPOTS='[["name",x,z,yaw,[camYaw,dist,height,lookY]],...]' picks other views.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || '/tmp/shots', flags = process.argv[3] || '', hour = +(process.argv[4] || 15.5), port = process.env.PORT || 4173;
const W = +(process.env.W || 960), H = +(process.env.H || 540);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// (a desktop screen, so the game takes the desktop path; &low gives the phone one)
const page = await browser.newPage({ viewport: { width: W, height: H }, screen: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 200)); });
await page.goto(`http://localhost:${port}/mound.html?dev${flags}`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 900000, polling: 1000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const spots = JSON.parse(process.env.SPOTS || JSON.stringify([
  ['air-forest', 1150, -1850, 3.4, [0, 260, 220, 0]],
  ['air-golf', 640, -1480, 0, [0, 200, 160, 0]],
  ['forest-trail', 1180, -1660, 0.4, [0, 5, 2.2, 1.6]],
  ['greensward', 640, -1980, 3.1, [0, 6, 2.4, 1.6]],
  ['golf-green', 560, -1450, 1.2, [0, 7, 3, 1.4]],
  ['poplar-golf', 900, -1350, 3.3, [0, 6, 2.6, 1.6]],
  ['dog-park', 770, -1770, 3.3, [0, 16, 9, 0]],
  ['pavilion', 1530, -1883, 1.6, [0, 22, 8, 2]],
]));
for (const [name, x, z, yaw, cam] of spots) {
  await page.evaluate(([x, z, yaw, cam, hour]) => { const d = window.__dev; d.tp(x, z); d.P.yaw = yaw; d.clock(hour); d.weather('clear'); d.cam(cam); d.stream(x, z); }, [x, z, yaw, cam, hour]);
  await page.waitForTimeout(+(process.env.WAIT || 9000));
  if (process.env.CANVAS) {
    // the desktop path draws a frame every few seconds in the software renderer: draw one and read the canvas back
    const url = await page.evaluate(() => { const c = window.__mound.camera.position; window.__dev.stream(c.x, c.z); window.__dev.draw(); return window.__mound.renderer.domElement.toDataURL('image/png'); });
    (await import('node:fs')).writeFileSync(`${out}/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
  } else await page.screenshot({ path: `${out}/${name}.png`, timeout: 180000 });
  const info = await page.evaluate(() => { const r = window.__mound.renderer?.info?.render; const o = window.__mound.scene.getObjectByName('overton-grounds'); return { calls: r?.calls, tris: r?.triangles, overton: o?.userData.stats }; }).catch(() => null);
  console.log(name, JSON.stringify(info));
}
await browser.close();
