// The pause menu's SOUND submenu: open it, move both sliders (drag, tap, and the -/+ steps), SOUND ON/OFF, BACK, and
// the levels still there after a reload. Desktop and a phone held sideways (touch). Optional screenshots dir.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-soundmenu.mjs [shots-dir]
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const bad = [];
for (const kind of (process.env.ONLY ? [process.env.ONLY] : ['desktop', 'phone'])) {
  const opts = kind === 'phone' ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 1280, height: 720 } };
  const ctxB = await browser.newContext(opts);
  const page = await ctxB.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://localhost:${port}/mound.html?dev&lean&low`);
  await page.evaluate(() => localStorage.removeItem('memphys-mane:v1:volume'));
  await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
  // real pointer input at the element's middle (touch on the phone); the render loop is too busy for locator actions
  const cdp = await ctxB.newCDPSession(page);
  const tap = async (sel) => {
    const b = await page.locator(sel).boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
    if (kind === 'phone') { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else await page.mouse.click(x, y);
    await page.waitForTimeout(120);
  };
  await page.evaluate(() => document.getElementById('go')?.click()); await page.waitForTimeout(1500);
  await page.evaluate(() => window.__mound.enterCar()); await page.waitForTimeout(800);
  console.log(kind, 'in the car');
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })));
  await page.waitForTimeout(400);
  if (!(await page.isVisible('#mSound'))) bad.push(`${kind}: no SOUND button in the pause menu`);
  if (dir) await page.screenshot({ path: `${dir}/${kind}-pause.png` });
  await tap('#mSound'); await page.waitForTimeout(300);
  const vis = await page.evaluate(() => ['sndRadio', 'sndFx', 'sndAll', 'sndBack', 'mResume'].map((id) => document.getElementById(id).offsetParent !== null));
  if (!vis[0] || !vis[1] || !vis[2] || !vis[3]) bad.push(`${kind}: submenu controls not all showing ${vis}`);
  if (vis[4]) bad.push(`${kind}: pause buttons still showing under SOUND`);
  // drag the radio slider to about a quarter, tap - on effects twice
  const box = await page.locator('#sndRadio').boundingBox();
  const y = box.y + box.height / 2;
  if (kind === 'phone') {
    // a touch drag via CDP
    const s = cdp;
    const pt = (x) => [{ x, y }];
    await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(box.x + box.width * 0.9) });
    for (let i = 8; i >= 2; i--) await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(box.x + box.width * i / 10 + 2) });
    await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(box.x + box.width * 0.9, y); await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.25, y, { steps: 6 }); await page.mouse.up();
  }
  await tap('#sndFxDn'); await tap('#sndFxDn'); await page.waitForTimeout(200);
  const lv = await page.evaluate(() => ({ r: document.getElementById('sndRadioV').textContent, f: document.getElementById('sndFxV').textContent }));
  console.log(kind, 'levels after drag / taps:', lv);
  if (!(parseInt(lv.r) > 5 && parseInt(lv.r) < 50)) bad.push(`${kind}: radio slider drag didn't land near a quarter (${lv.r})`);
  if (lv.f !== '80%') bad.push(`${kind}: effects - steps gave ${lv.f}`);
  if (dir) await page.screenshot({ path: `${dir}/${kind}-sound.png` });
  await tap('#sndAll'); await page.waitForTimeout(150);
  const off = await page.evaluate(() => [document.getElementById('sndAll').textContent, window.__mound.radio.bare.muted]);
  if (off[0] !== 'SOUND: OFF') bad.push(`${kind}: on/off toggle shows ${off[0]}`);
  if (dir) await page.screenshot({ path: `${dir}/${kind}-sound-off.png` });
  await tap('#sndAll');
  await tap('#sndBack'); await page.waitForTimeout(200);
  if (!(await page.isVisible('#mResume')) || await page.isVisible('#sndPanel')) bad.push(`${kind}: BACK didn't return to the pause buttons`);
  // Escape from inside the submenu = back, not close
  await tap('#mSound');
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })));
  await page.waitForTimeout(200);
  if (!(await page.isVisible('#mResume'))) bad.push(`${kind}: Escape in SOUND closed the whole menu`);
  // saved between sessions
  await page.reload(); await page.waitForFunction(() => window.__mound, null, { timeout: 180000 });
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('memphys-mane:v1:volume') || '{}'));
  console.log(kind, 'saved:', kept);
  if (!(kept.radio > 0.05 && kept.radio < 0.5) || Math.abs(kept.fx - 0.8) > 0.001) bad.push(`${kind}: levels not saved ${JSON.stringify(kept)}`);
  if (errors.length) bad.push(`${kind}: page errors ${errors.join(' | ')}`);
  await ctxB.close();
}
await browser.close();
console.log(bad.length ? 'FAIL\n- ' + bad.join('\n- ') : 'OK');
process.exit(bad.length ? 1 : 0);
