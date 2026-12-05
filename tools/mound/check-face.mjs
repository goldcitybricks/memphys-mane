// Mane's face (maneface.ts): every expression close up, the same with a hat and glasses on, and the game cues that
// pick them (cash in -> grin, a crash -> shock, low water -> worried, knocked down -> dizzy, aiming -> grit).
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-face.mjs [shots-dir] [w] [h]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2] || '/tmp/face';
const W = +(process.argv[3] || 640), H = +(process.argv[4] || 520);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
const ok = (name, pass, info = '') => { console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${info}`); if (!pass) process.exitCode = 1; };
const shot = async (name) => { await page.waitForTimeout(500); await page.screenshot({ path: `${dir}/${name}.png` }); };
await page.goto(`http://localhost:${port}/mound.html?dev&low`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2500);
await page.evaluate(() => { window.__dev.clock(13); window.__mound.putOn({ hat: '', shirt: '', shoes: 'f-tans', glasses: '' }); window.__dev.cam([-0.3, 2.4, 1.0, 0.85]); });
const face = () => page.evaluate(() => window.__mound.mane.face.mood);
// the cue tests wait (real frames, slow under SwiftShader) until the face shows m, up to 30 s
const until = async (m) => { try { await page.waitForFunction((m) => window.__mound.mane.face.mood === m, m, { timeout: 30000, polling: 50 }); return true; } catch { return false; } };
const MOODS = ['smirk', 'shock', 'grit', 'grin', 'dizzy', 'worried', 'wince', 'sip'];
for (const [i, m] of MOODS.entries()) {
  await page.evaluate((m) => { window.__mound.mane.face.pinned = m; }, m);
  await shot(`${i}-${m}`);
  ok(`pinned ${m}`, (await face()) === m);
}
// dressed: a hat and glasses over the face
await page.evaluate(() => window.__mound.putOn({ hat: 'h-fedora', shirt: '', shoes: 'f-tans', glasses: 'g-aviator' }));
for (const m of ['shock', 'grin', 'worried']) { await page.evaluate((m) => { window.__mound.mane.face.pinned = m; }, m); await shot(`dressed-${m}`); }
await page.evaluate(() => { window.__mound.putOn({ hat: '', shirt: '', shoes: 'f-tans', glasses: '' }); window.__mound.mane.face.pinned = null; });
// the game picks them
ok('resting: smirk', await until('smirk'), await face());
await page.evaluate(() => { window.__mound.save.cash += 50; });
ok('cash in: grin', await until('grin'), await face());
ok('then back to the smirk', await until('smirk'), await face());
await page.evaluate(() => { window.__mound.hyd = 15; });
ok('a sudden loss of water: wince', await until('wince'), await face());
ok('low water: worried', await until('worried'), await face());
await page.evaluate(() => { window.__mound.hyd = 100; });
ok('topped up: smirk', await until('smirk'), await face());
await page.evaluate(() => { window.__mound.mane.face.react('shock', 0.8, 2); });
ok('a crash: shock', await until('shock'), await face());
await until('smirk');
await page.evaluate(() => { window.__dev.aim(); });
ok('aiming: grit', await until('grit'), await face());
await until('smirk');
await page.evaluate(() => { const P = window.__mound.P; window.__mound.runOver(Math.sin(P.yaw + Math.PI) * 9, Math.cos(P.yaw + Math.PI) * 9, 9, performance.now(), true); });
ok('run over: dizzy while down', await until('dizzy'), await face());
await page.waitForTimeout(1400);
await shot('9-down-dizzy');
ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close();
