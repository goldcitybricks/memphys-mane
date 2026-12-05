// Headless check for the Overton Park Shell and the park's gates at Poplar & Tucker: the Shell, its stage, wings and
// back stairs are where Mane can stand on them or bump into them, the arches glow at night, the gate piers are solid
// and clear of the drive, and shots of each from where you'd look.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-shell.mjs [shots-dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = process.argv[2];
const fail = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fail.push(m); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:4173/mound.html?dev');
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const ex = (fn, arg) => page.evaluate(fn, arg);
const shot = async (name) => { if (DIR) { await page.waitForTimeout(2500); await page.screenshot({ path: `${DIR}/${name}.png` }); } };

// the Shell's frame (overtonshell.ts): a along the back wall, b out over the stage and up the lawn
const L = (a, b) => [472.9 + a * 0.9297 + b * 0.3667, -1741.1 - a * 0.3667 + b * 0.9297];
const S = Math.atan2(0.3667, 0.9297); // looking from up the lawn toward the Shell
const view = async (name, [x, z], yo, d, h, ly, hour = 13) => {
  await ex(([x, z, yo, d, h, ly, hour]) => { window.__dev.tp(x, z); window.__mound.P.yaw = 0; window.__mound.setTime(hour); window.__mound.mane.root.visible = false; window.__dev.cam([yo, d, h, ly]); }, [x, z, yo, d, h, ly, hour]);
  await shot(name);
};

// ---------- standing on it, bumping into it
const solidAt = (x, z) => ex(([x, z]) => { const q = { x, z }; window.__mound.C.resolve(q, 0.4); return Math.hypot(q.x - x, q.z - z) > 0.05; }, [x, z]);
const ground = (x, z) => ex(([x, z]) => { window.__dev.tp(x, z); return window.__mound.P.y; }, [x, z]);
ok(Math.abs((await ground(...L(0, 12))) - 1.2) < 0.01, 'the stage deck stands 1.2 m up');
ok(Math.abs((await ground(...L(0, -1))) - 2.2) < 0.01, 'the back door landing is up the stairs');
ok((await ground(...L(0, 24))) < 0.05, 'the dance floor is at ground level');
ok(await solidAt(...L(0, 2)), 'the back building is solid');
ok(await solidAt(...L(13.5, 8.4)), 'the wings are solid');
ok(!(await solidAt(...L(0, 9))), 'the middle of the stage under the arches is open');
ok(!(await solidAt(...L(0, 50))), 'the center walkway is open');
ok(await solidAt(337.3 + 1.0, -1383.2) && await solidAt(366.6 - 1.0, -1381.5), 'both gate piers are solid');
ok(!(await solidAt(347.5, -1384)) && !(await solidAt(358, -1384)), 'the drive between the piers is clear');
// night: the arches' glow comes up
const glow = await ex(() => { window.__mound.setTime(22); return new Promise((res) => setTimeout(() => { let k = 0; window.__mound.scene.traverse((o) => { if (o.userData.keep && o.material?.emissiveMap) k = Math.max(k, o.material.emissiveIntensity); }); res(k); }, 1500)); }).catch(() => -1);
console.log(`     arch glow at night: ${glow}`);

// ---------- the shots
const front = L(0, 12);
await view('shell-front', front, S, 46, 7, 5);
await view('shell-front-night', front, S, 46, 7, 5, 22);
await view('shell-close', L(0, 18), S + 0.5, 20, 3, 4);
await view('shell-back', L(0, 0), S + Math.PI, 24, 4, 4);
await view('shell-aerial', L(0, 42), S + 0.35, 75, 55, 0);
await view('sculpture', L(42, 84), Math.atan2(42 * 0.9297 + 72 * 0.3667, -42 * 0.3667 + 72 * 0.9297), 9, 2.5, 3.5);
await view('food-trucks', L(31, 0), S + 0.5, 22, 6, 2);
await view('bar-west', L(-30, 22), S + 1.0, 22, 6, 2);
await view('gates', [352.4, -1382], Math.atan2(0.11, 0.994), 32, 4.5, 3);
await view('gates-close', [366.6, -1381.5], Math.atan2(0.11, 0.994) + 0.6, 9, 2.5, 3.5);
await view('gates-night', [352.4, -1382], Math.atan2(0.11, 0.994), 32, 4.5, 3, 21);

ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
if (fail.length) { console.log(`\n${fail.length} failed`); process.exit(1); }
console.log('\nall ok');
