// KANDY & CHROME (customs.ts): stop a car in the purple bay and the shop opens; buy paint, finish, rims, stance, tint,
// neon and hydraulics; the menu's try-ons come off when you leave; the work stays on the car, goes into a garage bay
// at home with it, and comes back after a reload. Also: no shop with heat, no shop for a bike, phone layout.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-customs.mjs [shots-dir] [w] [h]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2] || '/tmp/customs';
const W = +(process.argv[3] || 1280), H = +(process.argv[4] || 720), phone = W < H;
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, ...(phone ? { hasTouch: true, isMobile: true } : {}) });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
const ok = (name, pass, info = '') => { console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${info}`); if (!pass) process.exitCode = 1; };
const shot = async (name) => { await page.waitForTimeout(500); try { await page.screenshot({ path: `${dir}/${name}.png`, timeout: 120000 }); } catch (e) { console.log('(no shot ' + name + ')'); } };
const boot = async () => {
  await page.goto(`http://localhost:${port}/mound.html?dev`);
  await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
  await page.evaluate(() => document.getElementById('go')?.click());
  await page.waitForTimeout(2500);
  await page.evaluate(() => { window.__dev.clock(14); });
};
await boot();
const bays = await page.evaluate(() => window.__mound.modBays.map(({ x, z, yaw, name }) => ({ x, z, yaw, name })));
ok('two shops on the map', bays.length === 2, JSON.stringify(bays));
// an ULTIMA (paper-tag sedan), driven up to the Lamar bay
const drive = async (id, b) => page.evaluate(([id, b]) => {
  const m = window.__mound, d = window.__dev;
  const v = m.rosterVeh(id, b.x - Math.sin(b.yaw) * 14, b.z - Math.cos(b.yaw) * 14, b.yaw);
  d.tp(v.x + 2, v.z); m.enterVeh(v); v.doorT = 0;
  d.ff(0.3);
  v.x = b.x; v.z = b.z; v.v = 0; v.yaw = b.yaw;
  d.ff(0.3);
  return m.modOpen;
}, [id, b]);
await page.evaluate(() => { window.__mound.save.cash = 6000; window.__mound.heat.drop(9); });
// heat first: no shop
await page.evaluate(() => window.__mound.addHeat(2));
ok('heat: the shop stays shut', !(await drive('ultima', bays[0])));
await page.evaluate(() => { const m = window.__mound; m.heat.drop(9); m.car.x += 20; window.__dev.ff(0.2); m.car.x -= 20; window.__dev.ff(0.3); });
ok('no heat: stop in the bay and it opens', await page.evaluate(() => window.__mound.modOpen));
await shot('1-paint');
const tabs = ['paint', 'finish', 'rim', 'low', 'tint', 'neon', 'hyd'];
const buy = async (tab, idx) => {
  await page.evaluate((a) => [...document.querySelectorAll('.modTab')][a].click(), tabs.indexOf(tab));
  await page.evaluate((i) => document.querySelectorAll('#modGrid .modItem')[i].click(), idx);
  await page.waitForTimeout(150);
  await page.evaluate(() => document.getElementById('modAct').click());
  await page.waitForTimeout(150);
};
await buy('paint', 2); // GRAPE KANDY
await buy('finish', 1); // KANDY
await shot('2-grape-kandy');
await buy('rim', 5); // GOLD FIVES
await buy('low', 2); // SLAMMED
await shot('3-gold-slammed');
await buy('tint', 2); // LIMO
await buy('neon', 2); // KANDY PURPLE
await shot('4-neon');
await buy('hyd', 1);
await page.waitForTimeout(700);
await shot('5-hydraulics');
const m1 = await page.evaluate(() => ({ mods: window.__mound.car.mods, cash: window.__mound.save.cash }));
ok('bought seven upgrades', m1.cash === 6000 - 200 - 250 - 500 - 450 - 175 - 300 - 1500 && m1.mods.hyd === 'on' && m1.mods.neon === 'purple', JSON.stringify(m1));
// try on something and leave without buying: it comes off
await page.evaluate(() => [...document.querySelectorAll('.modTab')][0].click());
await page.evaluate(() => document.querySelectorAll('#modGrid .modItem')[5].click());
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
const after = await page.evaluate(() => { const c = window.__mound.car; return { open: window.__mound.modOpen, body: c.model.style.body, hy: !!c.hy, low: c.model.root.userData.low, neon: c.model.root.getObjectByName('neon')?.visible }; });
ok('Esc drives out; the try-on came off, the work stayed', !after.open && after.body === '#5a1890' && after.hy && after.low === 0.12 && after.neon, JSON.stringify(after));
ok('it does not reopen while you sit in the bay', await page.evaluate(() => { window.__dev.ff(0.5); return !window.__mound.modOpen; }));
// out on the street at night
await page.evaluate(() => { const m = window.__mound, c = m.car; c.x += Math.sin(c.yaw) * 30; c.z += Math.cos(c.yaw) * 30; window.__dev.ff(0.4); window.__dev.clock(21.5); window.__dev.ff(0.2); });
await page.evaluate(() => window.__mound.setCam(window.__mound.car.yaw + Math.PI + 0.9, 0.22));
await shot('6-night-street');
// pump it: front up, then both and let go = a hop
const pump = await page.evaluate(() => { const m = window.__mound, d = window.__dev; d.press?.('fire'); return !!m.car.hy; });
ok('hydraulics are live on this car', pump);
// park it in the garage at home and check the save
const g = await page.evaluate(() => {
  const m = window.__mound, h = m.homes.find((q) => m.save.owned.includes(q.id)), c = m.car, by = h.bay.yaw ?? (h.bay.alongX ? Math.PI / 2 : 0);
  c.x = h.bay.x; c.z = h.bay.z; c.yaw = by; c.v = 0; m.exitCar(); window.__dev.ff(1.5);
  return { home: h.id, g: m.save.garage[h.id] };
});
ok('parked in the garage bay: saved with its mods', g.g?.mods?.neon === 'purple' && g.g?.mods?.rim === 'goldfives', JSON.stringify(g));
await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
await boot();
const back = await page.evaluate((id) => {
  const m = window.__mound, h = m.homes.find((q) => q.id === id), v = h.stored;
  if (!v) return null;
  return { body: v.model.style.body, low: v.model.root.userData.low, neon: v.model.root.getObjectByName('neon')?.visible, hyd: v.model.root.userData.hydraulics, mods: v.mods };
}, g.home);
ok('after a reload the car is back in the garage, still custom', back?.neon && back.low === 0.12 && back.hyd && back.body === '#5a1890', JSON.stringify(back));
await page.evaluate((id) => {
  const m = window.__mound, h = m.homes.find((q) => q.id === id), by = h.bay.yaw ?? (h.bay.alongX ? Math.PI / 2 : 0);
  // stand out in the street, a few steps up from the bay, looking back at the car
  const sx = Math.cos(by), sz = -Math.sin(by), side = Math.sign((h.door.x - h.bay.x) * sx + (h.door.z - h.bay.z) * sz) || 1;
  const x = h.bay.x - sx * side * 4 + Math.sin(by) * 6, z = h.bay.z - sz * side * 4 + Math.cos(by) * 6;
  window.__dev.tp(x, z); m.P.yaw = Math.atan2(h.bay.x - x, h.bay.z - z); window.__dev.clock(20.5); window.__dev.ff(0.3); m.setCam(m.P.yaw + Math.PI, 0.18); window.__dev.ff(0.1);
}, g.home);
await shot('7-garage-after-reload');
// the downtown shop with a bike: no
await page.evaluate(() => { window.__mound.heat.drop(9); });
const bike = await page.evaluate((b) => {
  const m = window.__mound, d = window.__dev, v = m.vehicles.find((q) => ['moto', 'scooter', 'dirt'].includes(q.model.style.kind));
  if (!v) return 'no bike';
  v.x = b.x - Math.sin(b.yaw) * 10; v.z = b.z - Math.cos(b.yaw) * 10; d.tp(v.x + 1, v.z); m.enterVeh(v); d.ff(0.2); v.x = b.x; v.z = b.z; v.v = 0; d.ff(0.3);
  return m.modOpen;
}, bays[1]);
ok('a bike in the bay: no shop', bike === false || bike === 'no bike', String(bike));
ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close();
