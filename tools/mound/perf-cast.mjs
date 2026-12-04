// Phone-style cost of the street cast (cars + people): before (`&oldcars&blockpeople`) vs now, on the ?low setting
// at a phone-sized window with the CPU slowed 4x. Reports frame time, draw calls, triangles, GPU memory objects, JS
// heap and the bytes the page downloaded. Software GL: compare the rows with each other, not with a real phone.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/perf-cast.mjs [cpuSlowdown]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const slow = +(process.argv[2] || 4), port = process.env.PORT || 4173;
const spots = process.env.SPOTS ? JSON.parse(process.env.SPOTS) : [['BEALE STREET', -4720, -1054], ['MAIN ST / COURT SQ', -4930, -1560], ['MIDTOWN', -530, -700]];
const runs = process.env.RUNS ? JSON.parse(process.env.RUNS) : [['before', '&low&oldcars&blockpeople'], ['now', '&low']];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
for (const [name, flags] of runs) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  let bytes = 0; page.on('response', async (r) => { try { const b = await r.body(); bytes += b.length; } catch { /* */ } });
  await page.goto(`http://localhost:${port}/mound.html?dev${flags}`);
  await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 300000 });
  await page.evaluate(() => document.getElementById('go')?.click());
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
  for (const [label, x, z] of spots) {
    await page.evaluate(([x, z]) => { window.__dev.tp(x, z); window.__dev.clock(15.5); window.__dev.weather('clear'); }, [x, z]);
    await page.waitForTimeout(14000); // settle: new people and cars stream in, shaders compile
    const r = await page.evaluate(() => new Promise((done) => {
      const ts = []; const t0 = performance.now();
      const f = (t) => { ts.push(t); if (t - t0 < 8000) requestAnimationFrame(f); else {
        const d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b), i = window.__mound.renderer.info;
        globalThis.gc?.();
        done({ avg: d.reduce((a, b) => a + b, 0) / d.length, p95: d[Math.floor(d.length * 0.95)], calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, texs: i.memory.textures, heap: performance.memory?.usedJSHeapSize ?? 0, peds: window.__mound.traffic.peds?.length ?? 0, cars: window.__mound.traffic.cars?.length ?? 0 });
      } };
      requestAnimationFrame(f);
    }));
    console.log(`${name.padEnd(6)} ${label.padEnd(20)} frame ${r.avg.toFixed(1)} ms (p95 ${r.p95.toFixed(1)}) · ${r.calls} draws · ${(r.tris / 1000).toFixed(0)}k tris · ${r.geos} geometries · ${r.texs} textures · heap ${(r.heap / 1048576).toFixed(0)} MB · ${r.peds} people ${r.cars} cars`);
  }
  console.log(`${name.padEnd(6)} downloaded ${(bytes / 1048576).toFixed(1)} MB`);
  await page.close();
}
await browser.close();
