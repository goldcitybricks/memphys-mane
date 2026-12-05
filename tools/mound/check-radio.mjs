// Memphis Radio: get in a car, step through the whole dial (R / T), check each station's card and what it plays,
// the "feels right" suggestion on Beale at night in the rain, pause/resume, and getting out. Optional screenshot.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-radio.mjs [shot.png]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, shot = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
const fetched = new Set(); page.on('request', (r) => { const u = r.url(); if (/\/radio\/|music_/.test(u)) fetched.add(u.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, '')); });
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const bad = [];
const card = () => page.evaluate(() => { const r = document.getElementById('radio'); return { on: r.classList.contains('on'), f: r.querySelector('.rf').textContent, n: r.querySelector('.rn').textContent, h: r.querySelector('.rh').textContent, t: r.querySelector('.rt').textContent, src: window.__mound.radio.el.src.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, ''), kind: window.__mound.radio.cur?.kind ?? '' }; });
await page.evaluate(() => window.__mound.enterCar()); await page.waitForTimeout(1500);
const first = await card();
console.log('in the car:', first);
if (!first.on || !first.n) bad.push('no radio card on getting in');
const key = (code) => page.evaluate((code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code })); window.dispatchEvent(new KeyboardEvent('keyup', { code })); }, code);
const seen = [];
for (let i = 0; i < 11; i++) {
  await key('KeyR'); await page.waitForTimeout(900);
  const c = await card(); seen.push(c.n);
  console.log(`R -> ${c.f} ${c.n} | ${c.h} | ${c.t} | ${c.kind} ${c.src}`);
  if (/^(DJ SPANISH|MATT ISBELL|GILL YUM|TUNDREA)/i.test(c.h.replace(/^WITH /, ''))) bad.push(`unconfirmed host shown: ${c.h}`);
}
if (seen.includes('WEVL')) bad.push('WEVL on the dial with the flag off');
if (seen.includes('AUX')) bad.push('AUX is back on the dial');
for (const n of ['MANE STREET RADIO', 'BLUFF CITY', 'THE BLUE NOTE', 'RADIO OFF', 'CHATHAVEN']) if (!seen.includes(n)) bad.push(`missing ${n}`);
await key('KeyT'); await page.waitForTimeout(600); const back = await card(); console.log('T ->', back.n);
// the suggestion: Beale Street, 1 AM, raining, sitting on Crossroads
const nudge = await page.evaluate(async () => {
  const R = window.__mound.radio;
  let i = 0; while (R.station.id !== 'crossroads' && i++ < 20) R.next();
  R.nudgeT = 0; R.step(0.1, { zone: 'BEALE STREET', hour: 1, rain: true, heat: 0, afterHeat: false });
  // main.ts steps it each frame with the real world, so check right away
  const x = document.querySelector('#radio .rx'); return { shown: getComputedStyle(x).display !== 'none', text: x.textContent };
});
console.log('nudge:', nudge);
if (!nudge.shown || !/RIVER AFTER DARK/.test(nudge.text)) bad.push('no River After Dark suggestion on Beale at 1 AM');
if (shot) { await page.waitForTimeout(100); await page.screenshot({ path: shot }); }
await page.evaluate(() => document.getElementById('mapwrap').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
await page.waitForTimeout(300);
const paused = await page.evaluate(() => window.__mound.radio.el.paused);
if (!paused) bad.push('radio kept playing in the pause menu');
await page.evaluate(() => document.getElementById('mResume').click());
await page.evaluate(() => window.__mound.exitCar()); await page.waitForTimeout(400);
const out = await page.evaluate(() => ({ paused: window.__mound.radio.el.paused, on: document.getElementById('radio').classList.contains('on') }));
if (!out.paused || out.on) bad.push('radio still up after getting out');
console.log('fetched:', [...fetched].join(', '));
if (errors.length) bad.push(...errors);
console.log(bad.length ? `FAIL\n- ${bad.join('\n- ')}` : 'OK');
await browser.close();
process.exit(bad.length ? 1 : 0);
