// Water gear: the GTA-style weapon wheel (8 slots, cycle inside a slot), the four big weapons (HYDRANT HOG, FLOOD
// STAGE, BIG MUDDY, BRAIN FREEZE), the hidden gear stashes and the MEMPHYS WATERWORKS shop (gear.ts).
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-gear.mjs [shots-dir]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2] || '/tmp/gear';
mkdirSync(dir, { recursive: true });
const ok = (name, pass, info = '') => { console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${info}`); if (!pass) process.exitCode = 1; };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function run(tag, ctxOpts) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://localhost:${port}/mound.html?dev`);
  await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
  await page.evaluate(() => document.getElementById('go')?.click());
  await page.waitForTimeout(2500);
  const shot = async (name) => { await page.waitForTimeout(300); await page.screenshot({ path: `${dir}/${tag}-${name}.png`, timeout: 120000 }); };
  await page.evaluate(() => { window.__dev.clock(13); window.__dev.freeze(true); window.__mound.save.cash = 5000; });

  // the wheel: everything carried, the HEAVY slot cycled to the FLOOD STAGE
  await page.evaluate(() => { const m = window.__mound; for (let b = 0; b < 16; b++) m.give(b); m.give(0); m.gear.openWheel(); m.gear.sel(6); m.gear.cycle(1); });
  await shot('1-wheel-heavy');
  const w = await page.evaluate(() => window.__mound.gear.wheel);
  ok(`${tag}: wheel open, HEAVY slot cycles`, w.open && w.sel === 6 && w.pick[6] === 13, JSON.stringify(w));
  await page.evaluate(() => window.__mound.gear.closeWheel(true));
  ok(`${tag}: closing the wheel equips the pick`, await page.evaluate(() => window.__mound.wpn) === 13);
  if (ctxOpts.hasTouch) {
    // phone: a touch on a slot holding more than one selects it, ▶ cycles, a second touch takes it
    await page.evaluate(() => window.__mound.gear.openWheel());
    const box = async (sel) => (await page.locator(sel).boundingBox());
    let b = await box('#wheel .slot:nth-of-type(10)'); // slot index 7 = THROWN (the ring and the middle text are the first two divs)
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    const t1 = await page.evaluate(() => ({ ...window.__mound.gear.wheel }));
    await page.waitForTimeout(150);
    const nx = await box('#wheel .slot:nth-of-type(10) .wNext'); await page.touchscreen.tap(nx.x + nx.width / 2, nx.y + nx.height / 2);
    await shot('1b-wheel-thrown-touch');
    b = await box('#wheel .slot:nth-of-type(10)'); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    const t2 = await page.evaluate(() => ({ open: window.__mound.wheelOpen, wpn: window.__mound.wpn }));
    ok(`${tag}: touch picks THROWN, cycles to the GLASS BOTTLE, second touch takes it`, t1.open && t1.sel === 7 && !t2.open && t2.wpn === 10, JSON.stringify({ t1, t2 }));
  }

  // the stashes and shops stand on dry, open ground
  const spots = await page.evaluate(() => {
    const m = window.__mound, C = m.C ?? window.__dev.C, bad = [];
    const open = (x, z) => !C.resolve({ x, z }, 0.35, 0, true).hit;
    for (const s of [...m.gear.stashes.map((q) => ({ ...q, solid: true })), ...m.gear.shops.map((q) => ({ id: q.id, x: q.fx, z: q.fz }))]) {
      // a stash is solid itself: at least three sides of it can be walked up to; a shop's counter front is open
      const wet = m.world?.waterAt?.(s.x, s.z), free = s.solid ? [...Array(8)].filter((_, k) => open(s.x + Math.cos(k * 0.785) * 1.1, s.z + Math.sin(k * 0.785) * 1.1)).length >= 3 : open(s.x, s.z);
      if (wet || !free || !Number.isFinite(s.x)) bad.push(`${s.id}${wet ? ' wet' : ''}${free ? '' : ' blocked'}`);
    }
    return { n: m.gear.stashes.length, bad };
  });
  ok(`${tag}: ${spots.n} stashes + shops on dry open ground`, !spots.bad.length, spots.bad.join(', '));

  // a stash with a big weapon in it: walk up and take it
  const st = await page.evaluate(() => {
    const m = window.__mound, d = window.__dev, s = m.gear.stashes.find((q) => q.gun === 14);
    m.carried.splice(m.carried.indexOf(14), 1);
    m.P.x = s.x + 3; m.P.z = s.z; m.P.yaw = -Math.PI / 2; d.ff(0.3);
    d.cam([Math.PI / 2 + 0.5, 4, 2, 0.4]); return s;
  });
  await shot('2-stash-before');
  const got = await page.evaluate((s) => { const m = window.__mound, d = window.__dev, c0 = m.save.cash; m.P.x = s.x + 1.1; m.P.z = s.z; d.ff(0.6); return { has: m.carried.includes(14), found: m.save.stash.includes(s.id), cash: m.save.cash - c0 }; }, st);
  ok(`${tag}: stash gives BIG MUDDY, $ and counts as found`, got.has && got.found && got.cash > 0, JSON.stringify(got));
  await page.evaluate(() => window.__dev.ff(0.6));
  await shot('3-stash-open');

  // fire each big weapon out over the street
  for (const [b, name, hold] of [[12, 'hog', 1.6], [13, 'flood', 0.1], [14, 'hose', 1.0], [15, 'slush', 0.1]]) {
    const r = await page.evaluate(([b, hold]) => {
      const m = window.__mound, d = window.__dev, I = d.input; m.give(b); d.ff(0.4);
      const a0 = m.ammo[b], b0 = m.gear.booms;
      I.press('fire'); d.ff(hold); const mid = m.gear.drops;
      return { a0, b0, mid };
    }, [b, hold]);
    await shot(`4-fire-${name}`);
    if (b === 13) { await page.evaluate(() => { const d = window.__dev; d.input.release('fire'); d.ff(1.42); d.cam([window.__mound.P.yaw + 0.25 - Math.PI / 2, 6, 3.5, 0.5]); d.ff(0.05); }); await shot('5-flood-burst'); }
    const r2 = await page.evaluate(([b]) => { const m = window.__mound, d = window.__dev; d.input.release('fire'); d.ff(b === 13 ? 1 : 2.4); return { a1: m.ammo[b], booms: m.gear.booms }; }, [b]);
    ok(`${tag}: ${name} fires`, r2.a1 < r.a0 && r.mid > 0, JSON.stringify({ ...r, ...r2 }));
    if (b === 13) ok(`${tag}: FLOOD STAGE torpedo bursts`, r2.booms > r.b0);
  }

  // the shop: walk to the front, open it, buy, refill
  await page.evaluate(() => { const m = window.__mound, d = window.__dev, s = m.gear.shops[0]; m.P.x = s.fx + Math.sin(s.yaw) * 4; m.P.z = s.fz + Math.cos(s.yaw) * 4; m.P.yaw = s.yaw + Math.PI; d.ff(0.4); d.cam([s.yaw, 7, 2.6, 1.2]); d.ff(0.2); });
  await shot('6-shop-outside');
  await page.evaluate(() => { const m = window.__mound; m.carried.splice(m.carried.indexOf(12), 1); m.gear.open(0); });
  await shot('7-shop-big-water');
  const bought = await page.evaluate(() => { const c0 = window.__mound.save.cash; document.querySelector('#exBox [data-gun="12"]')?.click(); return { has: window.__mound.carried.includes(12), paid: c0 - window.__mound.save.cash }; });
  ok(`${tag}: buy the HYDRANT HOG`, bought.has && bought.paid === 650, JSON.stringify(bought));
  await shot('8-shop-bought');
  await page.evaluate(() => document.querySelector('#exBox [data-tab="water"]')?.click());
  await shot('9-shop-refills');
  await page.evaluate(() => document.querySelector('#exBox [data-tab="all"]')?.click());
  await shot('10-shop-all');
  await page.evaluate(() => document.querySelector('#exBox [data-close]')?.click());
  ok(`${tag}: no page errors`, !errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
}

await run('desk', { viewport: { width: 1280, height: 720 } });
await run('phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
await browser.close();
