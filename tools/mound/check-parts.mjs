// The 2027 cars' real hood, trunk lid and driver's door: crashes spring them open and tear them off (no extra plates
// laid over the body), and the car wash puts them back on their hinges.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-parts.mjs [shot.png]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const shot = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`http://localhost:${process.env.PORT || 4173}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const r = await page.evaluate(() => {
  const m = window.__mound, d = window.__dev;
  const v = m.vehicles.find((q) => q.realDoor && q.model.parts?.hood && q.model.parts?.trunk);
  if (!v) return { err: 'no 2027 car parked' };
  m.enterVeh(v);
  const plates = () => { let n = 0; v.model.root.traverse((o) => { if (o.isMesh && o.geometry?.type === 'BoxGeometry' && o.visible && o.material === v.paint) n++; }); return n; };
  const before = plates();
  const out = { name: v.name, before };
  out.front1 = d.crash('front', 1); out.front2 = d.crash('front', 1);
  out.hoodSwung = +v.model.parts.hood.rotation.x.toFixed(2);
  out.back = [d.crash('back', 1), d.crash('back', 1)].pop();
  out.side = [d.crash('side', 1), d.crash('side', 1)].pop();
  for (let i = 0; i < 3; i++) { out.front = d.crash('front', 1); out.back = d.crash('back', 1); out.side = d.crash('side', 1); }
  out.hoodOnCar = v.model.parts.hood.parent === v.model.root; out.doorOnCar = v.realDoor.parent === v.model.root;
  out.extraPlates = plates() - before;
  d.fix();
  out.fixed = { hood: v.model.parts.hood.parent === v.model.root, trunk: v.model.parts.trunk.parent === v.model.root, door: v.realDoor.parent === v.model.root, hoodRot: v.model.parts.hood.rotation.x, panels: (v.panels ?? []).filter(Boolean).length };
  return out;
});
console.log(JSON.stringify(r, null, 1));
if (shot) await page.screenshot({ path: shot, timeout: 180000 });
const ok = r.extraPlates === 0 && r.hoodOnCar === false && r.fixed?.hood && r.fixed?.trunk && r.fixed?.door && r.fixed.panels === 0;
console.log(ok ? 'PASS' : 'FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
