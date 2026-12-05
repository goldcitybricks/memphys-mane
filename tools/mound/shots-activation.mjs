// Look shots of NINO's ACTIVATION STATION (activation.ts): the cart by day from the side and the front, at night from
// behind with the Christmas lights on and Mane on the back seat, and NINO close up in each of his three fits.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/shots-activation.mjs <out-dir> ["&low"]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || '/tmp/shots', flags = process.argv[3] || '', port = process.env.PORT || 4173;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`http://localhost:${port}/mound.html?dev${flags}${process.env.CART_S ? '&cartS=' + process.env.CART_S : ''}`);
await page.waitForFunction(() => window.__mound && window.__dev && window.__mound.nino, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
// aboard (P follows the cart's middle while Mane rides: the camera is placed around that)
await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, n = m.nino;
  const fx = Math.sin(n.veh.yaw), fz = Math.cos(n.veh.yaw);
  d.tp(n.veh.x + fz * 2.2, n.veh.z - fx * 2.2);
  n.interact(d.P.x, d.P.z).run(); n.choose(null);
  // parked on South Main for the pictures (the long lap, past the Arcade end of it)
  n.lapI = 1; n.s = +(new URLSearchParams(location.search).get('cartS') ?? 1450); n.wait = 1e9; n.v = 0;
  d.ff(2);
  document.querySelectorAll('.bubble').forEach((b) => b.remove());
});
const shot = async (name, { hour = 15.5, seat = 'front', fit = null, cam = [Math.PI / 2, 6, 1.6, 1.0], wait = 6000 }) => {
  await page.evaluate(([hour, seat, fit, cam]) => {
    const d = window.__dev, m = window.__mound, n = m.nino;
    if (fit && n.fit !== fit) n.setFit(fit);
    n.seat = seat; d.clock(hour); d.weather('clear');
    d.P.yaw = n.veh.yaw; d.P.y = m.liftOf(n.cart.model.root, n.veh.x, n.veh.z); // the camera's height is off P's
    d.cam(cam);
  }, [hour, seat, fit, cam]);
  await page.waitForTimeout(wait);
  await page.evaluate(() => { for (const id of ['toast']) { const e = document.getElementById(id); if (e) e.style.opacity = '0'; } document.querySelectorAll('.bubble').forEach((b) => b.remove()); });
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log('shot', name);
};
await shot('day-side', { cam: [Math.PI / 2 + 0.15, 6.2, 1.7, 1.0], wait: 9000 });
await shot('day-front', { cam: [0.55, 5.4, 1.6, 1.0] });
await shot('day-back', { seat: 'back', cam: [Math.PI - 0.55, 5.4, 1.9, 1.1] });
await shot('night-lights', { hour: 21.5, seat: 'back', cam: [Math.PI - 0.7, 4.6, 2.2, 1.4] });
await shot('night-side', { hour: 21.5, cam: [Math.PI / 2 + 0.3, 5.5, 1.5, 1.4] });
// NINO up close: Mane gets off and stands (out of the picture) by the driver's side, the camera just behind him
await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, n = m.nino;
  m.exitCar(); n.wait = 1e9;
  const fx = Math.sin(n.veh.yaw), fz = Math.cos(n.veh.yaw), sx = 0.3 + 1.7, sz = 0.66 + 0.9;
  d.tp(n.veh.x + fz * sx + fx * sz, n.veh.z - fx * sx + fz * sz);
  d.P.yaw = Math.atan2(n.veh.x + fz * 0.3 + fx * 0.66 - d.P.x, n.veh.z - fx * 0.3 + fz * 0.66 - d.P.z);
  m.mane.root.scale.setScalar(0.001);
  d.freeze(true);
});
for (const fit of ['hoodie', 'tee', 'floral']) {
  await page.evaluate((fit) => { const d = window.__dev, n = window.__mound.nino; if (n.fit !== fit) n.setFit(fit); d.clock(15.5); d.cam([Math.PI, 0.6, 1.75, 1.6]); document.querySelectorAll('.bubble').forEach((b) => b.remove()); }, fit);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/nino-${fit}.png` });
  console.log('shot nino-' + fit);
}
await browser.close();
