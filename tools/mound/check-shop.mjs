// The clothier on Beale (wardrobe.ts): walk to the door, the shop opens with Mane as the big preview; try on, buy,
// wear something from every aisle; it stays on after the shop closes and after a reload (saved).
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-shop.mjs [shots-dir] [w] [h]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2] || '/tmp/shop';
const W = +(process.argv[3] || 1280), H = +(process.argv[4] || 720);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
const ok = (name, pass, info = '') => { console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${info}`); if (!pass) process.exitCode = 1; };
const shot = async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: `${dir}/${name}.png` }); };
const boot = async () => {
  await page.goto(`http://localhost:${port}/mound.html?dev`);
  await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
  await page.evaluate(() => document.getElementById('go')?.click());
  await page.waitForTimeout(2500);
  await page.evaluate(() => { window.__dev.clock(14); });
};
await boot();
const where = await page.evaluate(() => (({ x, z, yaw }) => ({ x, z, yaw }))(window.__mound.shop ?? {}));
ok('the shop is on the map at the Lansky Brothers Building', !!where, JSON.stringify(where));
await page.evaluate(() => { const m = window.__mound; m.save.cash = 2000; m.save.closet = []; m.save.wear = undefined; m.putOn({ hat: '', shirt: '', shoes: 'f-tans', glasses: '' }); });
// walk up to the ring and press E
await page.evaluate(() => { const m = window.__mound; window.__dev.tp(m.shop.x + 0.5, m.shop.z + 0.3); window.__dev.ff(0.2); });
await shot('0-door');
await page.keyboard.press('KeyE'); await page.waitForTimeout(300);
ok('E at the door opens the shop', await page.evaluate(() => window.__mound.shopOpen));
await page.waitForTimeout(800);
await shot('1-hats');
const tiles = await page.$$eval('#shopGrid .shopItem img', (a) => a.filter((i) => i.src.startsWith('data:image')).length);
ok('every tile has a picture', tiles > 5, String(tiles));
// buy something in each aisle: hat (pick the fedora), shirt, shoes, glasses
const buy = async (aisle, idx, name) => {
  await page.evaluate((a) => [...document.querySelectorAll('.shopTab')][a].click(), aisle);
  await page.evaluate((i) => document.querySelectorAll('#shopGrid .shopItem')[i].click(), idx);
  await shot(name + '-try');
  await page.evaluate(() => document.getElementById('shopAct').click());
  await page.waitForTimeout(200);
};
await buy(0, 1, '2-hat');
await buy(1, 6, '3-shirt');
await buy(2, 3, '4-shoes');
await buy(3, 4, '5-glasses');
await shot('6-full-look');
const s1 = await page.evaluate(() => ({ cash: window.__mound.save.cash, wear: window.__mound.save.wear, closet: window.__mound.save.closet }));
ok('bought four pieces', s1.closet.length === 4 && s1.cash === 2000 - 120 - 600 - 200 - 120, JSON.stringify(s1));
// can't afford: the crown is $900
await page.evaluate(() => { window.__mound.save.cash = 100; });
await page.evaluate(() => [...document.querySelectorAll('.shopTab')][0].click());
await page.evaluate(() => document.querySelectorAll('#shopGrid .shopItem')[10].click());
await page.evaluate(() => document.getElementById('shopAct').click());
ok('no sale without the cash', await page.evaluate(() => !window.__mound.save.closet.includes('h-crown')));
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
ok('Esc leaves the shop', await page.evaluate(() => !window.__mound.shopOpen));
const back = await page.evaluate(() => window.__mound.save.wear.hat);
ok('the crown he only tried on came off; the fedora he bought stayed', back === 'h-fedora', back);
await page.evaluate(() => window.__dev.ff(0.3));
await shot('7-back-in-the-street');
await page.evaluate(() => window.__dev.cam([0.5, 3.2, 1.4, 0.8]));
await shot('8-street-close');
await page.evaluate(() => window.__dev.cam([Math.PI - 0.5, 3.2, 1.4, 0.8]));
await shot('9-street-back');
// saved: reload and he's still dressed
await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
await boot();
const w2 = await page.evaluate(() => ({ wear: window.__mound.save.wear, worn: window.__mound.mane.root.userData.worn?.add.length }));
ok('still dressed after a reload', w2.wear?.shirt === 's-gold' && w2.worn > 3, JSON.stringify(w2));
ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close();
