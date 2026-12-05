// Headless check for the MEMPHIS MURAL MAP: every mural registered, none standing in a roadway or inside a building,
// the VIEW prompt and the mural's page (artist + site credits), the album and the artists page, and the completion
// count. With a shot dir: a mural wall by day, its page, the album.
// The murals are shelved (murals.ts MURALS_ON), so this runs with ?murals.
//   npm run build && npx vite preview --port 4173 &   then   node tools/explore/check-murals.mjs [shot dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = process.argv[2];
const fail = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fail.push(m); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:4173/manifest.webmanifest').catch(() => {});
await page.evaluate(() => localStorage.clear());
await page.goto('http://localhost:4173/mound.html?dev&murals'); // shelved: ?murals switches them on
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const ex = (fn, arg) => page.evaluate(fn, arg);
const shot = async (name) => { if (DIR) { await page.waitForTimeout(1200); await page.screenshot({ path: `${DIR}/${name}.png` }); } };

const list = await ex(() => window.__dev.ex.list('mural'));
ok(list.length >= 60, `${list.length} murals registered`);
ok(list.every((m) => m.id.startsWith('M')), 'mural IDs');
const road = await ex(() => window.__dev.ex.muralsInRoad());
ok(road.length === 0, `no mural in a roadway${road.length ? `: ${road.join(' ')}` : ''}`);
// a wall's middle and both ends stay outside buildings (the wall's own posts are solid, so test before they count:
// a point 0.6 m in front of the face must be free)
const inside = await ex(() => window.__mound.explore.murals.filter((m) => { const C = window.__mound.C, nx = Math.sin(m.yaw), nz = Math.cos(m.yaw); const p = { x: m.x + nx * 0.9, z: m.z + nz * 0.9 }, q = { ...p }; C.resolve(q, 0.3); return Math.hypot(q.x - p.x, q.z - p.z) > 0.05; }).map((m) => m.id));
ok(inside.length === 0, `room to stand in front of every mural${inside.length ? `: ${inside.join(' ')}` : ''}`);
const close = await ex(() => { const ms = window.__mound.explore.murals, out = []; for (let a = 0; a < ms.length; a++) for (let b = 0; b < a; b++) if (Math.hypot(ms[a].x - ms[b].x, ms[a].z - ms[b].z) < 1.2) out.push(`${ms[a].id}/${ms[b].id}`); return out; });
ok(close.length === 0, `no two murals on one spot${close.length ? `: ${close.join(' ')}` : ''}`);

// walk up to I Am A Man (M022)
const id = 'M022';
await ex((id) => { const m = window.__mound.explore.murals.find((q) => q.id === id); const P = window.__mound.P; window.__dev.tp(m.x + Math.sin(m.yaw) * 2.2, m.z + Math.cos(m.yaw) * 2.2); P.yaw = m.yaw + Math.PI; window.__mound.setTime(12); }, id);
await page.waitForTimeout(600);
const act = await ex(() => { const P = window.__mound.P; return window.__mound.explore.interact(P.x, P.z)?.label ?? null; });
ok(!!act && act.startsWith('VIEW MURAL') && act.includes('I AM A MAN'), `prompt: ${act}`);
await ex((id) => { const m = window.__mound.explore.murals.find((q) => q.id === id); window.__mound.mane.root.visible = false; window.__dev.tp(m.x + Math.sin(m.yaw) * 1.5, m.z + Math.cos(m.yaw) * 1.5); window.__mound.P.yaw = m.yaw + Math.PI; window.__dev.cam([Math.PI, 7.5, 1.9, 1.5]); }, id);
await shot('mural-wall');
await ex(() => { window.__mound.mane.root.visible = true; window.__dev.cam(null); });
await ex((id) => { const m = window.__mound.explore.murals.find((q) => q.id === id); const P = window.__mound.P; window.__dev.tp(m.x + Math.sin(m.yaw) * 2.2, m.z + Math.cos(m.yaw) * 2.2); }, id);
const cash0 = await ex(() => window.__mound.save?.cash ?? null);
await ex(() => { const P = window.__mound.P; window.__mound.explore.interact(P.x, P.z).run(); });
const txt = await ex(() => document.getElementById('exBox').textContent);
ok(txt.includes('I Am A Man') && txt.includes('Marcellous Lovelace') && txt.includes('downtownmemphis.com') && txt.includes('memphisart.org'), 'page credits the artist and both sites');
ok(txt.includes('FIRST LOOK'), 'first look pays');
await shot('mural-page');
ok(await ex(() => window.__dev.ex.save().found.MU.includes('M022')), 'seen goes in the MURAL MAP');
const again = await ex(() => { const P = window.__mound.P; window.__mound.explore.interact(P.x, P.z).run(); return document.getElementById('exBox').textContent.includes('FIRST LOOK'); });
ok(!again, 'second look pays nothing');
await ex(() => window.__mound.explore.openMurals());
const alb = await ex(() => document.getElementById('exBox').textContent);
ok(alb.includes('MEMPHIS MURAL MAP') && /1\/\d+ MURALS SEEN/.test(alb), 'album counts it');
await shot('mural-album');
await ex(() => document.querySelector('#exBox [data-a]').click());
const art = await ex(() => document.getElementById('exBox').textContent);
ok(art.includes('THE ARTISTS') && art.includes('Brandon Marshall') && art.includes('Vitus Shell'), 'artists page lists every credit');
await shot('mural-artists');
const roam = await ex(() => window.__mound.explore.roamParts().find((p) => p[0] === 'MURALS'));
ok(!!roam && roam[1] === 1, `free roam counts murals (${roam})`);
ok(errors.length === 0, `no page errors${errors.length ? `: ${errors[0]}` : ''}`);
await browser.close();
console.log(fail.length ? `\n${fail.length} FAILED` : '\nall ok');
process.exit(fail.length ? 1 : 0);
