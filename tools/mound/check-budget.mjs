// The phone budget: per district, what the open world costs on the phone path (?low, an iPhone-sized touch window,
// the CPU slowed 4x) against a budget. iPhones close the tab when a page holds too much, so memory is the hard limit:
//   - textures: GPU memory of every live texture, counted at WebGL upload (+1/3 for mipmaps) less deletes
//   - geometry: GPU memory of every live vertex/index buffer, counted the same way
//   - JS heap, draw calls, triangles, and frame time (software GL: compare districts with each other and with the
//     last run, not with a real phone's frame rate)
// It walks the districts in order without reloading (memory that piles up as you travel is part of what's measured)
// and fails when any district goes over budget. --json writes the numbers to docs/phone-budget.json.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-budget.mjs [--zones=A,B] [--at=NAME:x:z;..] [--slow=4] [--json]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).split('=')[1];
const only = arg('zones', '').split(',').filter(Boolean), slow = +arg('slow', 4), flags = arg('flags', '');
// the budget for one district on the phone path (MB, thousands, ms). Set from the December 2026 baseline with some
// headroom; tighten as the phone pass brings them down
export const BUDGET = { texMB: 360, geoMB: 220, heapMB: 300, calls: 900, ktris: 1400 };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
// count GPU memory where it is spent: every texture and buffer upload through WebGL, less what is deleted
await page.addInitScript(() => {
  const mem = (window.__gpu = { tex: 0, buf: 0, texN: 0, bufN: 0 }), T = new Map(), B = new Map();
  const BPP = { 6408: 4, 6407: 3, 6409: 1, 6410: 2, 6406: 1, 33321: 1, 33323: 2, 34842: 8, 34836: 16, 32856: 4, 35907: 4, 33326: 4, 33327: 8, 33328: 16, 36012: 4, 33189: 2, 35056: 4, 33190: 4 };
  for (const P of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
    const bind = P.bindTexture, img = P.texImage2D, st = P.texStorage2D, del = P.deleteTexture, bb = P.bindBuffer, bd = P.bufferData, db = P.deleteBuffer;
    const cur = new WeakMap(), curB = new WeakMap();
    const set = (map, key, bytes, k) => { const old = map.get(key) ?? 0; map.set(key, bytes); mem[k] += bytes - old; };
    P.bindTexture = function (t, x) { (cur.get(this) ?? cur.set(this, {}).get(this))[t] = x; return bind.call(this, t, x); };
    P.texImage2D = function (...a) {
      const t = cur.get(this)?.[a[0] === 3553 ? 3553 : 34067], lvl = a[1];
      let w, h, f = a[2];
      if (a.length >= 8) { w = a[3]; h = a[4]; } else { const src = a[5]; w = src?.videoWidth || src?.naturalWidth || src?.width || 0; h = src?.videoHeight || src?.naturalHeight || src?.height || 0; }
      if (t && lvl === 0) { set(T, t, Math.round(w * h * (BPP[f] ?? 4) * 1.33) * (a[0] === 3553 ? 1 : 6) / (a[0] === 3553 ? 1 : 6), 'tex'); mem.texN = T.size; }
      return img.apply(this, a);
    };
    if (st) P.texStorage2D = function (tg, lv, f, w, h) { const t = cur.get(this)?.[tg]; if (t) { set(T, t, Math.round(w * h * (BPP[f] ?? 4) * (lv > 1 ? 1.33 : 1)) * (tg === 34067 ? 6 : 1), 'tex'); mem.texN = T.size; } return st.call(this, tg, lv, f, w, h); };
    P.deleteTexture = function (t) { if (T.has(t)) { mem.tex -= T.get(t); T.delete(t); mem.texN = T.size; } return del.call(this, t); };
    P.bindBuffer = function (tg, x) { (curB.get(this) ?? curB.set(this, {}).get(this))[tg] = x; return bb.call(this, tg, x); };
    P.bufferData = function (tg, d, u) { const b = curB.get(this)?.[tg]; if (b) { set(B, b, typeof d === 'number' ? d : d?.byteLength ?? 0, 'buf'); mem.bufN = B.size; } return bd.call(this, tg, d, u); };
    P.deleteBuffer = function (b) { if (B.has(b)) { mem.buf -= B.get(b); B.delete(b); mem.bufN = B.size; } return db.call(this, b); };
  }
});
await page.goto(`http://localhost:${process.env.PORT || 4173}/mound.html?dev&low${flags}`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 300000 });
await page.evaluate(() => document.getElementById('go')?.click());
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
const zones = (await page.evaluate(() => window.__dev.zones)).filter((z) => !only.length || only.includes(z[0]));
// --at=NAME:x:z;NAME:x:z adds spots of your own (a park's middle, say) after the districts
for (const s of arg('at', '').split(';').filter(Boolean)) { const [n, x, z] = s.split(':'); zones.push([n, +x, +z]); }
if (process.argv.includes('--back')) zones.push(zones[0]); // back to the first: what travel left behind
const rows = [], fails = [];
for (const [name, zx, zz] of zones) {
  await page.evaluate(([x, z]) => { const d = window.__dev, s = window.__mound.traffic.navSpawn?.(x, z, 0, 160) ?? { x, z }; d.tp(s.x, s.z); d.clock(15.5); d.weather('clear'); }, [zx, zz]);
  await page.waitForTimeout(12000); // streams in, people and cars arrive, shaders compile
  const r = await page.evaluate(() => new Promise((done) => {
    const ts = [], t0 = performance.now();
    const f = (t) => { ts.push(t); if (t - t0 < 6000) requestAnimationFrame(f); else {
      const d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b), i = window.__mound.renderer.info;
      globalThis.gc?.();
      done({ avg: Math.round(d.reduce((a, b) => a + b, 0) / d.length), p95: Math.round(d[Math.floor(d.length * 0.95)]), calls: i.render.calls, ktris: Math.round(i.render.triangles / 1000), gpuGeo: i.memory.geometries, gpuTex: i.memory.textures, heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576), texN: window.__gpu.texN, texMB: Math.round(window.__gpu.tex / 1048576), geoN: window.__gpu.bufN, geoMB: Math.round(window.__gpu.buf / 1048576) });
    } };
    requestAnimationFrame(f);
  }));
  const over = Object.entries(BUDGET).filter(([k, v]) => r[k] > v).map(([k, v]) => `${k} ${r[k]} > ${v}`);
  rows.push({ name, ...r, over });
  if (over.length) fails.push([name, over]);
  console.log(`${name.padEnd(17)} frame ${String(r.avg).padStart(3)}ms p95 ${String(r.p95).padStart(3)} | calls ${String(r.calls).padStart(4)} tris ${String(r.ktris).padStart(4)}k | tex ${String(r.texN).padStart(4)} ${String(r.texMB).padStart(6)}MB | geo ${String(r.geoN).padStart(5)} ${String(r.geoMB).padStart(6)}MB | heap ${r.heapMB}MB${over.length ? `  OVER: ${over.join(', ')}` : ''}`);
}
if (process.argv.includes('--json')) writeFileSync('docs/phone-budget.json', JSON.stringify({ budget: BUDGET, slow, rows }, null, 1) + '\n');
if (errors.length) console.log('page errors:', errors.slice(0, 3));
console.log(fails.length ? `\nBUDGET: ${fails.length} district(s) over` : '\nBUDGET: every district within budget');
await browser.close();
process.exit(fails.length ? 1 : 0);
