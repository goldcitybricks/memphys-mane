// The sky in every direction at sunrise, day, golden hour, sunset, twilight and night (desktop path, with bloom):
// fails when a big part of a daytime frame is black (a NaN in a sky shader, smeared by bloom; see check-shaders.mjs).
// Needs: npm run build && npx vite preview --port 4173. Run: node tools/mound/check-sky.mjs [query]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const q = process.argv[2] ?? '';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://localhost:4173/mound.html?dev' + q);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 300000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
let fails = 0;
for (const h of [6.2, 10, 17.5, 18.6, 19.6, 20.2]) {
  for (let k = 0; k < 8; k++) {
    const yaw = (k / 8) * Math.PI * 2;
    await page.evaluate(([h, yaw]) => { const d = window.__dev; d.tp(-4860, -1528); d.P.yaw = yaw; d.clock(h); d.weather('clear'); d.cam([0, 8, 4, 6]); }, [h, yaw]);
    await page.waitForTimeout(500);
    const dark = await page.evaluate(([h]) => {
      const d = window.__dev; d.clock(h); d.draw();
      const c = window.__mound.renderer.domElement, g = document.createElement('canvas'); g.width = 160; g.height = 90;
      const x = g.getContext('2d'); x.drawImage(c, 0, 0, 160, 90); const px = x.getImageData(0, 0, 160, 90).data;
      let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] < 12) n++;
      return n / (160 * 90);
    }, [h]);
    const bad = h < 20 && dark > 0.15;
    if (bad) fails++;
    if (bad || process.env.V) console.log(`${bad ? 'BLACK' : 'ok'} h=${h} yaw=${yaw.toFixed(2)} black=${(dark * 100).toFixed(1)}%`);
  }
}
await browser.close();
console.log(fails ? `${fails} black frames` : 'sky ok in every direction');
process.exit(fails ? 1 : 0);
