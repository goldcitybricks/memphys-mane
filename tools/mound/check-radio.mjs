// Memphis Radio: get in a car, step through the whole dial (R / T), check each station's card and what it plays,
// no "feels like" suggestion line (Jack removed it), the rendered voices (every scripted line has its MP3, the
// station IDs and ads play them instead of the browser's voice, a real recording in `file` wins and falls back to
// `tts`), pause/resume, and getting out. Optional screenshot.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-radio.mjs [shot.png]
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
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
// every rendered line is on disk, and every scripted line without a real recording has one
const RD = '/home/user/memphys-mane/public/radio';
let lines = 0;
for (const st of readdirSync(RD)) {
  for (const f of ['manifest.json', 'spots.json']) {
    const p = `${RD}/${st}/${f}`; if (!existsSync(p)) continue;
    const m = JSON.parse(readFileSync(p, 'utf8'));
    for (const k of ['ids', 'drops', 'ads', 'talk']) for (const x of m[k] ?? []) {
      if (!x.text || x.file) continue; lines++;
      if (!x.tts) bad.push(`${st}/${f} ${k}: no rendered voice for "${x.text.slice(0, 40)}"`);
      else if (!existsSync(`${RD}/${st}/${x.tts}`)) bad.push(`${st}: missing ${x.tts}`);
    }
  }
}
console.log('scripted lines with a rendered voice:', lines);
const card = () => page.evaluate(() => { const r = document.getElementById('radio'); return { on: r.classList.contains('on'), f: r.querySelector('.rf').textContent, n: r.querySelector('.rn').textContent, h: r.querySelector('.rh').textContent, t: r.querySelector('.rt').textContent, src: window.__mound.radio.el.src.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, ''), kind: window.__mound.radio.cur?.kind ?? '' }; });
await page.evaluate(() => window.__mound.enterCar()); await page.waitForTimeout(1500);
const first = await card();
console.log('in the car:', first);
if (!first.on || !first.n) bad.push('no radio card on getting in');
const key = (code) => page.evaluate((code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code })); window.dispatchEvent(new KeyboardEvent('keyup', { code })); }, code);
const seen = [];
for (let i = 0; i < 11; i++) {
  await key('KeyR'); await page.waitForTimeout(900);
  await page.waitForFunction(() => window.__mound.radio.station.kind === 'off' || window.__mound.radio.cur, null, { timeout: 6000 }).catch(() => {});
  const c = await card(); seen.push(c.n);
  console.log(`R -> ${c.f} ${c.n} | ${c.h} | ${c.t} | ${c.kind} ${c.src}`);
  // a station ID, drop, ad or talk segment plays its rendered MP3, not the browser's voice
  if (['id', 'drop', 'ad', 'talk'].includes(c.kind)) {
    const v = await page.evaluate(() => ({ speaking: window.__mound.radio.speaking, paused: window.__mound.radio.el.paused }));
    if (!/\/(voice|spots)\/[^/]+\.mp3$/.test(c.src) || v.speaking) bad.push(`${c.n}: ${c.kind} not on a rendered voice (${c.src}, speaking ${v.speaking})`);
    else if (v.paused) bad.push(`${c.n}: rendered ${c.kind} not playing`);
  }
  if (/^(DJ SPANISH|MATT ISBELL|GILL YUM|TUNDREA)/i.test(c.h.replace(/^WITH /, ''))) bad.push(`unconfirmed host shown: ${c.h}`);
}
if (seen.includes('WEVL')) bad.push('WEVL on the dial with the flag off');
if (seen.includes('AUX')) bad.push('AUX is back on the dial');
for (const n of ['MANE STREET RADIO', 'BLUFF CITY', 'THE BLUE NOTE', 'RADIO OFF', 'CHATHAVEN']) if (!seen.includes(n)) bad.push(`missing ${n}`);
await key('KeyT'); await page.waitForTimeout(600); const back = await card(); console.log('T ->', back.n);
// the brand bible's spots come rendered; a real recording that won't load falls back to the line's rendered voice
const sh = await page.evaluate(async () => { const s = await window.__mound.radio.sharedAds(); return { n: s.spots.length, tts: s.spots.filter((x) => x.tts).length }; });
console.log('brand spots:', sh);
if (sh.n < 50 || sh.tts !== sh.n) bad.push(`brand spots not rendered (${sh.tts}/${sh.n})`);
const over = await page.evaluate(async () => {
  const R = window.__mound.radio; let i = 0; while (R.station.id !== 'blue-note' && i++ < 20) R.next();
  const m = await R.manifest(R.chanOf(R.station)), tts = m.drops[0].tts;
  const file = new URL('radio/blue-note/drops/not-recorded-yet.mp3', location.href).href;
  await new Promise((r) => setTimeout(r, 800)); // let the tune-in settle, then take over (silence bumps the token)
  R.silence(); R.play({ kind: 'drop', item: { file, tts, text: 'x' }, url: file }, R.token, false);
  // the element's own load error (a 404 on the live site). Sent by hand: under the software 3D of a test browser the
  // media loads stall, so the real error can take minutes to come.
  await new Promise((r) => setTimeout(r, 200)); R.el.dispatchEvent(new Event('error'));
  await new Promise((r) => setTimeout(r, 300));
  return { url: R.cur?.url === tts, src: R.el.src === tts, speaking: R.speaking };
});
console.log('missing recording -> rendered voice:', over);
if (!over.url || !over.src || over.speaking) bad.push('a missing recording did not fall back to its rendered voice');
// no suggestion line anywhere on the card, even on Beale at 1 AM in the rain on another station
const extra = await page.evaluate(() => {
  const R = window.__mound.radio;
  let i = 0; while (R.station.id !== 'crossroads' && i++ < 20) R.next();
  R.step(0.1, { zone: 'BEALE STREET', hour: 1, rain: true, heat: 0, afterHeat: false });
  return { rx: !!document.querySelector('#radio .rx'), text: document.getElementById('radio').textContent };
});
console.log('card:', extra.text);
if (extra.rx || /FEELS LIKE/.test(extra.text)) bad.push('the FEELS LIKE suggestion is back on the radio card');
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
