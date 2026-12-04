// Headless check that the Main Line Trolley is solid: the world run through ?dev ff while Mane rides it (and again
// with him on foot), counting every step where a person stands inside its body or a traffic car / cruiser overlaps it,
// plus planted tests: a car parked across the track ahead, a person standing on it, and Mane's own car left on it
// (the trolley has to stop short of each and never roll into it).
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-trolley.mjs [seconds] [shot.png]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${process.env.PORT || 4173}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev && window.__mound.trolley, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2000);
const secs = Number(process.argv[2] || 90), shot = process.argv.find((a) => a.endsWith('.png'));
const res = await page.evaluate((secs) => {
  const d = window.__dev, m = window.__mound, T = m.trolley;
  // how deep b's box is into the trolley's (separating axis on the two boxes; <= 0 is clear)
  const box = (x, z, yaw, hl, hw) => ({ x, z, yaw, hl, hw });
  const depth = (a, b) => {
    let least = 1e9;
    for (const yaw of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) {
      const ux = Math.sin(yaw), uz = Math.cos(yaw), r = (o) => Math.abs(Math.sin(o.yaw) * ux + Math.cos(o.yaw) * uz) * o.hl + Math.abs(Math.cos(o.yaw) * ux - Math.sin(o.yaw) * uz) * o.hw;
      least = Math.min(least, r(a) + r(b) - Math.abs((b.x - a.x) * ux + (b.z - a.z) * uz));
    }
    return least;
  };
  const tbox = () => box(T.x, T.z, T.yaw, T.model.length / 2, T.model.width / 2);
  const fp = (o) => [o.model.length / 2, o.model.width / 2];
  const out = {};
  const run = (label, sec, plant) => {
    const r = { steps: 0, moving: 0, pedIn: 0, carIn: 0, unitIn: 0, worst: 0, planted: null };
    d.ff(sec, (t) => {
      r.steps++; if (Math.abs(m.tro.v) > 0.5) r.moving++;
      const tb = tbox();
      for (const p of m.traffic.peds) if (p.rig.root.visible && p.hop <= 0 && depth(tb, box(p.x, p.z, 0, 0.12, 0.12)) > 0.15) { r.pedIn++; r.worst = Math.max(r.worst, depth(tb, box(p.x, p.z, 0, 0.12, 0.12))); }
      for (const c of m.traffic.cars) { const [hl, hw] = fp(c), k = depth(tb, box(c.x, c.z, c.yaw, hl, hw)); if (k > 0.3) { r.carIn++; r.worst = Math.max(r.worst, k); } }
      for (const u of d.heatU.units) { const [hl, hw] = fp(u); if (depth(tb, box(u.x, u.z, u.yaw, hl, hw)) > 0.3) r.unitIn++; }
      plant?.(t, r);
    });
    out[label] = r;
  };
  d.freeze(true);
  // 1. riding it (the screenshots: Mane aboard, a person and a car went through it)
  m.enterVeh(T);
  run('riding', secs);
  // 2. a person down on the rails ahead of its nose, then Mane's own car left square across the track
  const plantAhead = (dist, what) => (t, r) => {
    if (r.planted) { const o = r.planted.o; r.planted.gap = Math.min(r.planted.gap, Math.hypot(o.x - T.x, o.z - T.z) - T.model.length / 2 - (what === 'car' ? o.model.width / 2 : 0.3)); r.planted.trolleyV = Math.max(r.planted.trolleyV ?? 0, Math.abs(m.tro.v)); return; }
    if (m.tro.wait > 0 || m.tro.v < 3) return;
    const fx = Math.sin(T.yaw), fz = Math.cos(T.yaw), x = T.x + fx * dist, z = T.z + fz * dist;
    let o;
    if (what === 'car') { o = m.traffic.cars.find((c) => !c.model.style.kind.includes('bike')); if (!o) return; o.x = x; o.z = z; o.yaw = T.yaw + Math.PI / 2; o.speed = 0; o.hold = 999; }
    else if (what === 'ped') { o = m.traffic.peds.find((p) => p.rig.root.visible && p.down <= 0); if (!o) return; o.x = x; o.z = z; o.down = 30; }
    else { o = m.blue; o.x = x; o.z = z; o.yaw = T.yaw + Math.PI / 2; }
    o.model?.root.position.set(o.x, o.model.root.position.y, o.z); o.rig?.root.position.set(o.x, 0, o.z);
    r.planted = { what, gap: 1e9, o };
  };
  for (const what of ['ped', 'mycar']) { run('ahead-' + what, 25, plantAhead(14, what)); const p = out['ahead-' + what].planted; if (p) { p.gap = +p.gap.toFixed(2); delete p.o; } }
  // 2b. while it rolls, people (and a crew member, if one is out) put 0.3 m into its side, middle and back corner:
  // the next step they have to be outside it (Jack's screenshot: somebody standing in the trolley's side)
  m.blue.x = T.x + 40; m.blue.z = T.z + 40; m.blue.model.root.position.set(m.blue.x, 0, m.blue.z);
  const side = { tries: 0, stillIn: 0, crewTries: 0 };
  let last = null;
  run('side', 30, (t) => {
    if (last) { for (const o of last) { side.tries++; if (depth(tbox(), box(o.x, o.z, 0, 0.12, 0.12)) > 0.15) side.stillIn++; } last = null; }
    if (Math.floor(t * 2) === Math.floor((t - 1 / 60) * 2) || Math.abs(m.tro.v) < 1) return;
    const fx = Math.sin(T.yaw), fz = Math.cos(T.yaw), ss = Math.random() < 0.5 ? 1 : -1, a = Math.random() < 0.5 ? 0 : -T.model.length / 2 + 0.6, lat = (T.model.width / 2 - 0.3) * ss;
    const put = (o) => { o.x = T.x + fx * a + fz * lat; o.z = T.z + fz * a - fx * lat; o.rig.root.position.set(o.x, 0, o.z); };
    last = [];
    const p = m.traffic.peds.find((p) => p.rig.root.visible && p.down <= 0 && p.hop <= 0); if (p) { put(p); last.push(p); }
    const w = m.crews.who[0]; if (w) { put(w); last.push(w); side.crewTries++; }
  });
  out.side.check = side;
  // 3. Mane on foot beside the line: people and cars around it, nobody riding
  m.exitCar();
  run('foot', secs / 2);
  d.freeze(false);
  for (const r of Object.values(out)) r.worst = +r.worst.toFixed(2);
  return out;
}, secs);
console.log(JSON.stringify(res, null, 1));
if (shot) {
  await page.evaluate(() => { window.__dev.cam([0.9, 13, 8, 1]); });
  await page.waitForTimeout(1500); await page.screenshot({ path: shot });
}
if (errors.length) console.log('page errors:', errors.slice(0, 5));
await browser.close();
