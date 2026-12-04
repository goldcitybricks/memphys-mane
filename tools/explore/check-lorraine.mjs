// Headless check for the Dr. King slab at the Lorraine and markers off the street: the slab is solid and readable
// with its real inscription, the Lorraine sign reads MOTEL from both sides, and no historical marker stands in a
// roadway.   npm run build && npx vite preview --port 4173 &   then   node tools/explore/check-lorraine.mjs [shot dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = process.argv[2];
const fail = []; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fail.push(m); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:4173/manifest.webmanifest').catch(() => {});
await page.evaluate(() => localStorage.clear());
await page.goto('http://localhost:4173/mound.html?dev');
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const ex = (fn, arg) => page.evaluate(fn, arg);
const shot = async (name) => { if (DIR) { await page.waitForTimeout(1200); await page.screenshot({ path: `${DIR}/${name}.png` }); } };

// ---------- markers off the street
const curbed = await ex(() => window.__dev.ex.curbed());
const inRoad = await ex(() => window.__dev.ex.inRoad());
console.log(`     ${curbed.length} markers moved off the street to the sidewalk: ${curbed.join(' ')}`);
ok(inRoad.length === 0, `no marker stands in a roadway${inRoad.length ? `: ${inRoad.join(' ')}` : ''}`);
const bad = await ex(() => window.__dev.ex.validate((x, z) => { const p = { x, z }; window.__mound.C.resolve(p, 0.3); return Math.hypot(p.x - x, p.z - z) > 0.01; }).filter((id) => id.startsWith('H')));
ok(bad.length === 0, `markers clear of walls, water and each other's posts${bad.length ? `: ${bad.join(' ')}` : ''}`);
if (DIR && curbed.length) { // one that was in the street, on its walk now
  await ex((id) => { const m = window.__mound.explore.markers.find((q) => q.id === id); window.__dev.tp(m.x + Math.sin(m.yaw) * 3, m.z + Math.cos(m.yaw) * 3); window.__mound.P.yaw = m.yaw + Math.PI; window.__mound.setTime(12); window.__dev.cam([2.4, 5, 3, 0.8]); }, 'H148901');
  await shot('curbed-marker'); await ex(() => window.__dev.cam(null));
}

// ---------- the Dr. King slab
const ml = await ex(() => window.__dev.ex.list('marker'));
ok(ml.length === 331, `${ml.length} markers registered`);
const mlk = ml.find((m) => m.id === 'H296992');
ok(!!mlk && Math.hypot(mlk.x - -5261.7, mlk.z - -487.5) < 1, `MLK marker at the slab in front of 306 (${mlk?.x}, ${mlk?.z})`);
// try to walk through it: a point on the slab gets pushed out
const pushed = await ex(() => { const P = window.__mound.P, C = window.__mound.C, s = window.__mound.explore.markers.find((m) => m.id === 'H296992'); const dx = Math.sin(s.yaw), dz = Math.cos(s.yaw); const p = { x: s.x - dx * 0.6, z: s.z - dz * 0.6 }; const q = { ...p }; C.resolve(q, 0.4); return Math.hypot(q.x - p.x, q.z - p.z); });
ok(pushed > 0.1, `the slab is solid (a step onto it is pushed back ${pushed.toFixed(2)} m)`);
// walk Mane at it from the courtyard for two seconds: he stops at it
await ex(() => { const P = window.__mound.P, s = window.__mound.explore.markers.find((m) => m.id === 'H296992'); window.__dev.tp(s.x + Math.sin(s.yaw) * 2.5, s.z + Math.cos(s.yaw) * 2.5); P.yaw = s.yaw + Math.PI; });
await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW');
const stop = await ex(() => { const P = window.__mound.P, s = window.__mound.explore.markers.find((m) => m.id === 'H296992'); return (P.x - s.x) * Math.sin(s.yaw) + (P.z - s.z) * Math.cos(s.yaw); });
ok(stop > -0.05, `Mane walking at it stops on the courtyard side (${stop.toFixed(2)} m out from the reading spot)`);
const act = await ex(() => { const P = window.__mound.P; return window.__mound.explore.interact(P.x, P.z)?.label ?? null; });
ok(!!act && act.includes('MARTIN LUTHER KING'), `prompt: ${act}`);
await ex(() => { const P = window.__mound.P, s = window.__mound.explore.markers.find((m) => m.id === 'H296992'); window.__dev.tp(s.x + Math.sin(s.yaw) * 1.6, s.z + Math.cos(s.yaw) * 1.6); P.yaw = s.yaw + Math.PI; window.__mound.setTime(12); });
await ex(() => window.__dev.cam([2.6, 2.6, 1.3, 1.2]));
await shot('mlk-slab');
await ex(() => { window.__mound.mane.root.visible = false; window.__dev.cam([Math.PI - 0.3, 1.9, 1.75, 1.0]); });
await shot('mlk-slab-close');
await ex(() => { window.__mound.mane.root.visible = true; window.__dev.cam([2.6, 3.2, 1.6, 1.2]); window.__mound.setTime(22); });
await shot('mlk-slab-night');
await ex(() => window.__mound.setTime(12));
await ex(() => window.__dev.cam(null));
await ex(() => { const P = window.__mound.P; window.__mound.explore.interact(P.x, P.z).run(); });
const txt = await ex(() => document.getElementById('exBox').textContent);
ok(txt.includes('BEHOLD, HERE COMETH THE DREAMER') && txt.includes('RALPH DAVID ABERNATHY, PRESIDENT') && txt.includes('GENESIS 37: 19'), 'reading panel shows the real inscription');
await shot('mlk-read');
ok(await ex(() => window.__dev.ex.save().found.H.includes('H296992')), 'read goes in the History Journal');
await ex(() => window.__mound.closeMenu?.());

// ---------- the sign from both sides
const sign = await ex(() => { let g = null; window.__mound.scene.traverse((o) => { if (o.name === 'civilrights') g = o; }); return !!g; });
ok(sign, 'Lorraine built');
if (DIR) {
  // the sign's two faces: stand in front, then behind
  for (const [nm, k] of [['sign-front', 1], ['sign-back', -1]]) {
    await ex((k) => { const sg = window.__mound.scene.getObjectByName('lorraineSign');
      const P = window.__mound.P, y = sg.rotation.y; window.__dev.tp(sg.position.x + Math.sin(y) * 14 * k, sg.position.z + Math.cos(y) * 14 * k); P.yaw = y + (k > 0 ? Math.PI : 0); }, k);
    await ex(() => window.__dev.cam([Math.PI, 2, 2.5, 7]));
    await shot(nm);
  }
}
ok(errors.length === 0, `no page errors${errors.length ? `: ${errors[0]}` : ''}`);
await browser.close();
console.log(fail.length ? `\n${fail.length} FAILED` : '\nall ok');
process.exit(fail.length ? 1 : 0);
