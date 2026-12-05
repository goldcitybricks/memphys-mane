// CLIP IT: drive a few seconds, clip (V on desktop, the CLIP IT button on a phone held sideways), the CLIP SAVED note,
// REVIEW, the clip is made with the mark on, trim it shorter and it's made again, SAVE downloads it, an auto clip,
// DISCARD. Optional screenshots dir.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-clips.mjs [shots-dir]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium, devices } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const bad = [];
for (const kind of (process.env.ONLY ? [process.env.ONLY] : ['desktop', 'phone'])) {
  const opts = kind === 'phone' ? { ...devices['iPhone 13 landscape'], acceptDownloads: true } : { viewport: { width: 1280, height: 720 }, acceptDownloads: true };
  const ctxB = await browser.newContext(opts);
  const page = await ctxB.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://localhost:${port}/mound.html?dev&lean&low`);
  await page.evaluate(() => localStorage.removeItem('memphys-mane:v1:clips'));
  await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
  const cdp = await ctxB.newCDPSession(page);
  const tap = async (sel) => {
    const b = await page.locator(sel).boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
    if (kind === 'phone') { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await page.waitForTimeout(60); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else await page.mouse.click(x, y);
    await page.waitForTimeout(150);
  };
  await page.evaluate(() => document.getElementById('go')?.click()); await page.waitForTimeout(1500);
  const type = await page.evaluate(() => window.__dev.clipUI().h.type);
  console.log(kind, 'records as', type || '(nothing: no MediaRecorder)');
  if (!(await page.isVisible('#bClip'))) bad.push(`${kind}: no CLIP IT button`);
  await page.evaluate(() => window.__mound.enterCar()); await page.waitForTimeout(500);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(6000); await page.keyboard.up('KeyW');
  if (dir) await page.screenshot({ path: `${dir}/${kind}-hud.png` });
  if (kind === 'phone') await tap('#bClip'); else { await page.keyboard.press('KeyV'); }
  await page.waitForFunction(() => document.getElementById('clipNote').style.display === 'flex', null, { timeout: 30000 }).catch(() => bad.push(`${kind}: no CLIP SAVED note`));
  // the note hides itself after a few seconds; a software-rendered browser is slow enough to miss it, so hold it up
  await page.evaluate(() => clearTimeout(window.__dev.clipUI().noteT));
  await tap('#clipReview');
  const c = await page.evaluate(() => { const k = window.__dev.clipUI().clip; return k && { ms: Math.round(k.ms), segs: k.segs.length, bytes: k.segs.reduce((a, s) => a + s.blob.size, 0) }; });
  console.log(kind, 'clip kept:', c);
  if (!c || c.ms < 3000 || c.bytes < 10000) bad.push(`${kind}: the clip is empty ${JSON.stringify(c)}`);
  if (!(await page.isVisible('#clipBox'))) bad.push(`${kind}: REVIEW didn't open the review screen`);
  await page.waitForTimeout(1200);
  if (dir) await page.screenshot({ path: `${dir}/${kind}-making.png` });
  const made = async (what) => {
    const ok = await page.waitForFunction(() => document.getElementById('clipStage').classList.contains('done'), null, { timeout: 90000 }).then(() => true).catch(() => false);
    const v = await page.evaluate(async () => { const el = document.getElementById('clipVid'); for (let i = 0; i < 50 && el.readyState < 1; i++) await new Promise((r) => setTimeout(r, 100)); const b = window.__dev.clipUI().baked; return { src: el.src.slice(0, 5), w: el.videoWidth, h: el.videoHeight, bytes: b?.blob.size ?? 0, type: b?.blob.type ?? '', busy: document.getElementById('clipBusy').textContent }; });
    console.log(kind, what, ok ? 'made' : 'NOT made', v);
    if (!ok || v.src !== 'blob:' || !v.bytes || !v.w) bad.push(`${kind}: ${what}: the clip wasn't made ${JSON.stringify(v)}`);
    return v;
  };
  await made('first');
  await page.waitForTimeout(800);
  if (dir) await page.screenshot({ path: `${dir}/${kind}-review.png` });
  // trim: drag the right end left by a third of the bar
  const tb = await page.locator('#clipWin b.r').boundingBox(), trk = await page.locator('#clipTrack').boundingBox();
  const sx = tb.x + tb.width / 2, sy = tb.y + tb.height / 2, ex = sx - trk.width * 0.3;
  const info0 = await page.textContent('#clipInfo');
  if (kind === 'phone') {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y: sy }] });
    for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sx + (ex - sx) * i / 6, y: sy }] }); await page.waitForTimeout(60); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else { await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.move(ex, sy, { steps: 6 }); await page.mouse.up(); }
  const info1 = await page.textContent('#clipInfo');
  console.log(kind, 'trim:', info0, '->', info1);
  if (info0 === info1) bad.push(`${kind}: dragging the trim did nothing`);
  await page.waitForTimeout(700);
  if (dir) await page.screenshot({ path: `${dir}/${kind}-trim.png` });
  await made('after trim');
  // SAVE: a download on desktop and Android
  const dl = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
  await tap('#clipSave');
  const d = await dl;
  if (!d) bad.push(`${kind}: SAVE gave no download`);
  else { const name = d.suggestedFilename(); console.log(kind, 'saved', name); if (dir) await d.saveAs(`${dir}/${kind}-${name}`); }
  // SHARE: no share sheet in a headless browser, so it downloads too
  const dl2 = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
  await tap('#clipShare');
  if (!(await dl2)) bad.push(`${kind}: SHARE without a share sheet didn't fall back to a download`);
  await tap('#clipBack');
  if (await page.isVisible('#clipBox')) bad.push(`${kind}: BACK TO THE GAME didn't close it`);
  // an auto clip (as a stunt jump would)
  await page.keyboard.down('KeyW'); await page.waitForTimeout(3000); await page.keyboard.up('KeyW');
  await page.evaluate(() => window.__dev.clip('STUNT JUMP'));
  await page.waitForFunction(() => document.getElementById('clipNote').style.display === 'flex', null, { timeout: 30000 }).catch(() => bad.push(`${kind}: no note for the auto clip`));
  const nt = await page.textContent('#clipNoteT'); console.log(kind, 'auto note:', nt);
  if (!nt.includes('STUNT JUMP')) bad.push(`${kind}: auto note says ${nt}`);
  await page.evaluate(() => clearTimeout(window.__dev.clipUI().noteT));
  if (dir) await page.screenshot({ path: `${dir}/${kind}-note.png` });
  await page.evaluate(() => document.getElementById('clipReview').click()); await page.waitForTimeout(500);
  await tap('#clipDiscard'); await page.waitForTimeout(300);
  const gone = await page.evaluate(() => !window.__dev.clipUI().clip && document.getElementById('clipBox').style.display === 'none');
  if (!gone) bad.push(`${kind}: DISCARD didn't drop the clip`);
  // the pause menu's CLIPS with no clip: the settings and a hint
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }))); await page.waitForTimeout(300);
  await tap('#mClips'); await page.waitForTimeout(300);
  await tap('#clipAuto');
  const pref = await page.evaluate(() => localStorage.getItem('memphys-mane:v1:clips'));
  if (!pref || !pref.includes('"auto":false')) bad.push(`${kind}: AUTO CLIPS toggle not saved (${pref})`);
  if (dir) await page.screenshot({ path: `${dir}/${kind}-empty.png` });
  await tap('#clipBack');
  if (errors.length) bad.push(`${kind}: page errors ${errors.slice(0, 3).join(' | ')}`);
  await ctxB.close();
}
await browser.close();
if (dir) writeFileSync(`${dir}/clips-result.txt`, bad.join('\n') || 'ok');
console.log(bad.length ? `FAIL\n${bad.join('\n')}` : 'ok');
process.exit(bad.length ? 1 : 0);
