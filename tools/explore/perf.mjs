// Performance of the exploration layer: how long Explore.step() takes per frame, the big map's draw with every
// icon on, plus the whole scene's draw calls and triangles for context. Sampled at busy spots and during a MAYHEM
// run. Headless software GL: compare the numbers with each other, not with a real GPU's frame rate.
//   npm run build && npx vite preview --port 4173 &   then   node tools/explore/perf.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
await page.goto('http://localhost:4173/manifest.webmanifest').catch(() => {});
await page.evaluate(() => localStorage.removeItem('memphys-mane:v1:mound'));
await page.goto('http://localhost:4173/mound.html?dev&low');
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const ex = (fn, arg) => page.evaluate(fn, arg);

// wrap step() to time it
await ex(() => {
  const e = window.__mound.explore, f = e.step.bind(e);
  window.__perf = { n: 0, ms: 0, max: 0 };
  e.step = (dt) => { const t = performance.now(); f(dt); const d = performance.now() - t; const p = window.__perf; p.n++; p.ms += d; p.max = Math.max(p.max, d); };
});
const sample = async (label, ms = 4000) => {
  await ex(() => { window.__perf = { n: 0, ms: 0, max: 0 }; window.__mound.renderer.info.autoReset = true; });
  await page.waitForTimeout(ms);
  const r = await ex(() => { const p = window.__perf, i = window.__mound.renderer.info; return { frames: p.n, stepAvg: p.n ? p.ms / p.n : 0, stepMax: p.max, calls: i.render.calls, tris: i.render.triangles, heap: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0 }; });
  console.log(`${label.padEnd(34)} step avg ${r.stepAvg.toFixed(3)} ms · max ${r.stepMax.toFixed(2)} ms · ${r.frames} frames · ${r.calls} draws · ${(r.tris / 1000).toFixed(0)}k tris · heap ${r.heap.toFixed(0)} MB`);
  return r;
};
const tp = (x, z) => ex(([x, z]) => window.__dev.tp(x, z), [x, z]);

const rows = [];
for (const [name, x, z] of [['BEALE STREET', -4700, -1070], ['DOWNTOWN (markers dense)', -4790, -1600], ['MIDTOWN / GAMESOVER', -530, -700], ['ORANGE MOUND', 2400, 2350]]) {
  await tp(x, z); await page.waitForTimeout(1500);
  rows.push([name, await sample(name)]);
}
// during a MAYHEM run (targets moving, HUD)
await ex(() => window.__dev.ex.mayhem('MY02'));
rows.push(['MAYHEM RUN (robots chasing)', await sample('MAYHEM RUN (robots chasing)')]);
await ex(() => window.__dev.ex.mayhemLose('PERF'));

// the big map with every icon on
await ex(() => document.getElementById('mapwrap').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
await page.waitForTimeout(800);
const map = await ex(() => { const n = window.__mound.bigmapIcons().length; const t = performance.now(); for (let i = 0; i < 20; i++) window.__mound.bigmapIcons(); const icons = (performance.now() - t) / 20; return { n, icons }; });
console.log(`big map: ${map.n} icons, building the list ${map.icons.toFixed(2)} ms`);
const worst = Math.max(...rows.map(([, r]) => r.stepMax)), avg = rows.reduce((a, [, r]) => a + r.stepAvg, 0) / rows.length;
console.log(`\nExplore.step(): average ${avg.toFixed(3)} ms a frame, worst single frame ${worst.toFixed(2)} ms`);
await browser.close();
