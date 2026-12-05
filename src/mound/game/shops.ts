// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { STOP } from '../bridge';
import { Input } from '../input';
import { Sound } from '../sound';
import { FACE, NO_WEAR, SHOP_LINE, SHOP_NAME, ShopUI } from '../wardrobe';
import { applyMods, CUSTOM_SPOTS, CustomsUI, modCount, paintOf, SHOP as MOD_SHOP, SHOP_LINE as MOD_LINE, type ModTab, type Mods } from '../customs';
import { signTex as signTexture } from '../textures';
import { animateWalk, makeBeam, makeTag } from '../models';
import { roadSpot, sideToward } from '../places';
import { type World, $, writeSave, type Veh } from './ctx';

export function installShops(wld: World) {
  wld.openShop = openShop; wld.closeShop = closeShop; wld.shopCam = shopCam; wld.modCar = modCar; wld.openMods = openMods; wld.modStep = modStep; wld.modCam = modCam;
  // ---------- the clothier on Beale (wardrobe.ts): the historic Lansky Brothers Building at Beale and 2nd. Walk up to
  // the gold ring at the door: the world stops, a panel slides in on the left (aisles, a grid with prices) and the
  // camera swings round in front of Mane so he's the big preview on the right, wearing whatever you're trying on.
  const shop = (() => {
    const spots = (wld.realWorld?.root.getObjectByName('downtown')?.userData.spots ?? []) as { n: string; door: { x: number; z: number; yaw: number } }[];
    const s = spots.find((k) => k.n.startsWith('LANSKY'));
    if (!s) return null;
    const ring = makeBeam('#f5c542'); ring.scale.set(0.45, 0.08, 0.45); ring.position.set(s.door.x, 0, s.door.z); wld.scene.add(ring);
    const tag = makeTag(`${SHOP_NAME} · CLOTHES`, '#ffe08a'); tag.position.set(s.door.x, 2.6, s.door.z); wld.scene.add(tag);
    return { x: s.door.x, z: s.door.z, yaw: s.door.yaw, marks: [ring, tag] };
  })(); wld.shop = shop;
  wld.shopOpen = false; let shopTurn = 0, shopDrag = -1;
  const shopUI = new ShopUI({
    cash: () => wld.save.cash, spend: (n) => { wld.save.cash -= n; writeSave(wld.save); },
    owned: () => wld.save.closet ?? [], own: (id) => { wld.save.closet = [...new Set([...(wld.save.closet ?? []), id])]; writeSave(wld.save); },
    wear: wld.wearing, setWear: (w) => { wld.save.wear = { ...w }; writeSave(wld.save); wld.putOn(w); },
    preview: (w) => wld.putOn(w),
    sfx: (n, v) => Sound.sfx(n, v ?? 0.5),
    close: () => closeShop(),
  });
  $('shopTitle').textContent = SHOP_NAME; $('shopLine').textContent = SHOP_LINE;
  function openShop() {
    if (!shop || wld.shopOpen) return;
    if (wld.heat.level) { wld.toast('NOT WITH THE PATROL OUTSIDE', 'LOSE THE HEAT FIRST, THEN COME SHOP', 1800); Sound.sfx('whiff', 0.4); return; }
    if (wld.wheelOpen) wld.closeWheel(false);
    wld.shopOpen = true; wld.paused = true; Input.resetStick(); Sound.engine(false); Sound.siren(0);
    // he steps up to the door and turns round to face the street (and the camera)
    wld.P.x = shop.x; wld.P.z = shop.z; wld.P.y = wld.groundAt(wld.P.x, wld.P.z); wld.P.yaw = shop.yaw; wld.P.vx = wld.P.vz = 0; shopTurn = 0;
    wld.mane.root.position.set(wld.P.x, wld.P.y, wld.P.z); wld.mane.root.rotation.set(0, wld.P.yaw, 0); wld.mane.body.rotation.set(0, 0, 0);
    animateWalk(wld.mane, 0, 0);
    for (const l of [wld.mane.legL, wld.mane.legR, wld.mane.armL, wld.mane.armR]) { l.rotation.set(0, 0, l.userData.rz ?? 0); }
    wld.guns.forEach((g) => (g.visible = false)); wld.pack.visible = false;
    $('hud').style.visibility = 'hidden'; shop.marks.forEach((o) => (o.visible = false));
    shopUI.show();
  }
  function closeShop() {
    if (!wld.shopOpen) return;
    wld.shopOpen = false; wld.paused = false; wld.camera.clearViewOffset();
    $('hud').style.visibility = ''; shop?.marks.forEach((o) => (o.visible = true));
    wld.camYaw = wld.P.yaw; wld.camPitch = 0.28; Input.clearPressed(); Input.resetStick();
    const w = wld.wearing(), n = [w.hat, w.shirt, w.glasses].filter(Boolean).length + (w.shoes !== NO_WEAR.shoes ? 1 : 0);
    wld.toast(n ? 'LOOKING SHARP, MANE' : `${SHOP_NAME}`, n ? 'COME BACK ANY TIME FOR A NEW LOOK' : 'COME BACK WHEN YOU WANT A NEW LOOK', 1800);
  }
  // in the shop: the camera stands out front of him, with the view shifted so he's on the right of the screen
  function shopCam() {
    // a little sway; in the shirt aisle he turns all the way round, since a jacket is mostly back and sides
    if (shopDrag < 0) shopTurn += shopUI.aisle === 'shirt' ? 0.012 : Math.sin(performance.now() / 1400) * 0.004;
    wld.mane.root.rotation.set(0, wld.P.yaw + shopTurn, 0);
    const d = 3.1, w = innerWidth, h = innerHeight, portrait = w < 700 && h > w;
    const cy = wld.P.yaw + FACE; // square to the face printed on the can
    wld.camera.position.set(wld.P.x + Math.sin(cy) * d, wld.P.y + (portrait ? 0.65 : 1.0), wld.P.z + Math.cos(cy) * d);
    wld.camera.lookAt(wld.P.x, wld.P.y + (portrait ? 0.35 : 0.8), wld.P.z);
    if (portrait) wld.camera.setViewOffset(w, h, 0, h * 0.2, w, h); else wld.camera.setViewOffset(w, h, -Math.min(0.29 * w, 360), 0, w, h);
  }
  wld.renderer.domElement.addEventListener('pointerdown', (e) => { if (wld.shopOpen) shopDrag = e.clientX; });
  window.addEventListener('pointermove', (e) => { if (wld.shopOpen && shopDrag >= 0) { shopTurn += (e.clientX - shopDrag) * 0.012; shopDrag = e.clientX; } });
  window.addEventListener('pointerup', () => { shopDrag = -1; });

  // ---------- KANDY & CHROME (customs.ts): the custom car shop. A purple bay in the curb lane with the shop's sign on
  // the sidewalk behind it; stop the car you're in inside the bay and the menu opens: paint, finish, rims, stance,
  // tint, neon, hydraulics, with the camera walking round the car. The work stays on the car (and in your garages).
  const MOD_KINDS = new Set(['sedan', 'coupe', 'aether', 'boxy', 'suv', 'van', 'pickup']);
  const moddable = (v: Veh) => MOD_KINDS.has(v.model.style.kind) && !v.home && !v.cannon && v.model.length < 6.4 && v !== wld.bus && v !== wld.trolley;
  const modSign = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#140820'; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#b040ff'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 116);
    g.font = 'italic 900 58px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#d070ff'; g.shadowBlur = 18; g.fillStyle = '#f0d0ff'; g.fillText(MOD_SHOP, 256, 54);
    g.shadowBlur = 0; g.font = '800 18px ui-monospace, Menlo, monospace'; g.fillStyle = '#ffc030'; g.fillText('CUSTOMS · PAINT · RIMS · NEON · HYDRAULICS', 256, 104);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const modBays = (wld.REAL && wld.realData ? CUSTOM_SPOTS : []).flatMap((d) => {
    const s = roadSpot(wld.realData!, d.road, d.at[0], d.at[1]); if (!s) return [];
    const n = sideToward(s, d.toward[0], d.toward[1]), yaw = Math.atan2(s.dx, s.dz), curb = s.w / 2 - 1.6;
    const x = s.x + n.nx * curb, z = s.z + n.nz * curb;
    // nobody parks in the bay
    for (let i = wld.vehicles.length - 1; i >= 0; i--) { const v = wld.vehicles[i]; if (v.name === 'PARKED' && Math.hypot(v.x - x, v.z - z) < 10) { wld.scene.remove(v.model.root); wld.vehicles.splice(i, 1); } }
    const bay = new THREE.Group();
    const lineM = new THREE.MeshBasicMaterial({ color: '#c060ff' });
    const [bw, bl] = [3.0, 6.8];
    for (const [w, l, lx, lz] of [[bw, 0.16, 0, -bl / 2], [bw, 0.16, 0, bl / 2], [0.16, bl, -bw / 2, 0], [0.16, bl, bw / 2, 0]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), lineM); m.rotation.x = -Math.PI / 2; m.position.set(lx, 0.07, lz); bay.add(m); }
    const word = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.8), new THREE.MeshBasicMaterial({ map: signTexture('CUSTOMS', '#00000000', '#e0a8ff'), transparent: true, depthWrite: false }));
    word.rotation.x = -Math.PI / 2; word.rotation.z = Math.PI / 2; word.position.y = 0.075; bay.add(word);
    bay.position.set(x, 0, z); bay.rotation.y = yaw; wld.scene.add(bay);
    const ring = makeBeam('#b040ff'); ring.scale.set(0.55, 0.06, 0.55); ring.position.set(x, 0, z); wld.scene.add(ring);
    // the sign on two posts at the back of the sidewalk, facing the street
    const sx = s.x + n.nx * (s.w / 2 + 1.3), sz = s.z + n.nz * (s.w / 2 + 1.3);
    const sign = new THREE.Group();
    const postM = new THREE.MeshStandardMaterial({ color: '#2a1840', roughness: 0.5, metalness: 0.5 });
    for (const a of [-2.6, 2.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 0.22), postM); p.position.set(a, 2.2, 0); p.castShadow = true; sign.add(p); wld.C.addCircle(sx + Math.sin(yaw) * a, sz + Math.cos(yaw) * a, 0.2); }
    const face = new THREE.MeshStandardMaterial({ map: modSign, emissive: '#ffffff', emissiveMap: modSign, emissiveIntensity: 0.55 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.55, 0.14), [postM, postM, postM, postM, face, face]); board.position.y = 4.9; board.castShadow = true; sign.add(board);
    const tube = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: '#d070ff', toneMapped: false })); tube.position.set(0, 4.05, 0.1); sign.add(tube);
    sign.position.set(sx, 0, sz); wld.scene.add(sign);
    sign.rotation.y = Math.atan2(-n.nx, -n.nz);
    const tag = makeTag(`${MOD_SHOP} · STOP IN THE BAY`, '#e0a8ff'); tag.position.set(x, 2.6, z); wld.scene.add(tag);
    return [{ x, z, yaw, street: Math.atan2(-n.nx, -n.nz), marks: [ring, tag] as THREE.Object3D[], block: false, told: false, name: d.road }];
  }); wld.modBays = modBays;
  wld.modOpen = false; let modTurn = 0, modDrag = -1, modBay: (typeof modBays)[number] | null = null;
  // a set of mods on a car: the color through repaint (so damage still dulls it), the rest in customs.ts
  function modCar(v: Veh, m: Mods) {
    const c = paintOf(m);
    if (c && c !== v.model.style.body) wld.repaint(v, c);
    if (v.paint) v.paint.color.copy(v.paintBase).lerp(new THREE.Color('#5a5650'), v.dmg / 260);
    applyMods(v.model, v.paint, m, v.flat);
    if (v.model.root.userData.hydraulics) wld.hyOf(v); else v.hy = undefined;
  }
  const withFactory = (m: Mods): Mods => ({ ...m, factory: wld.cur.mods?.factory ?? wld.cur.model.style.body });
  const modUI = new CustomsUI({
    cash: () => wld.save.cash, spend: (n) => { wld.save.cash -= n; writeSave(wld.save); },
    mods: () => wld.cur.mods ?? {},
    setMods: (m) => { wld.cur.mods = withFactory(m); modCar(wld.cur, wld.cur.mods); writeSave(wld.save); },
    preview: (m) => modCar(wld.cur, withFactory(m)),
    car: () => `ON THE LIFT: ${(wld.cur.model.style.name ?? (wld.cur.name === 'PARKED' || wld.cur.name === 'YOURS' ? '' : wld.cur.name) ?? '') || 'YOUR RIDE'}`,
    tab: (t: ModTab) => { if (t === 'hyd' && wld.cur.hy) { wld.cur.hy.fv = wld.cur.hy.rv = 0; } },
    sfx: (n, v) => Sound.sfx(n as Parameters<typeof Sound.sfx>[0], v ?? 0.5),
    close: () => closeMods(),
  }); wld.modUI = modUI;
  $('modTitle').textContent = MOD_SHOP; $('modLine').textContent = MOD_LINE;
  function openMods(b: (typeof modBays)[number] | undefined) {
    if (!b || wld.modOpen || wld.mode !== 'car') return;
    if (wld.heat.level) { b.block = true; wld.toast('NOT WITH THE PATROL ON YOU', `${MOD_SHOP} WON'T OPEN THE DOOR. LOSE THE HEAT FIRST`, 1800); Sound.sfx('whiff', 0.4); return; }
    if (wld.wheelOpen) wld.closeWheel(false);
    wld.cur.mods ??= {}; wld.cur.mods.factory ??= wld.cur.model.style.body; // its own color, for FACTORY
    wld.modOpen = true; modBay = b; wld.paused = true; Input.resetStick(); Sound.engine(false); Sound.siren(0);
    // up on the lift: square in the bay, facing whichever way it came in
    const back = Math.cos(wld.cur.yaw - b.yaw) < 0;
    wld.cur.x = b.x; wld.cur.z = b.z; wld.cur.yaw = b.yaw + (back ? Math.PI : 0); wld.cur.v = 0; wld.cur.lat = 0; wld.cur.roll = wld.cur.pitch = 0;
    modTurn = Math.asin(Math.max(-1, Math.min(1, Math.atan2(Math.sin(wld.cur.yaw + 0.8 - b.street), Math.cos(wld.cur.yaw + 0.8 - b.street)) / 1.25)));
    $('hud').style.visibility = 'hidden'; b.marks.forEach((o) => (o.visible = false));
    modUI.show();
  }
  function closeMods() {
    if (!wld.modOpen) return;
    wld.modOpen = false; wld.paused = false; wld.camera.clearViewOffset();
    $('hud').style.visibility = ''; modBay?.marks.forEach((o) => (o.visible = true)); if (modBay) modBay.block = true;
    wld.camYaw = wld.cur.yaw + Math.PI; wld.camPitch = 0.28; Input.clearPressed(); Input.resetStick();
    const n = modCount(wld.cur.mods);
    wld.toast(n ? 'FRESH OFF THE LIFT' : MOD_SHOP, n ? 'PARK IT IN A GARAGE BAY AT HOME TO KEEP IT' : 'COME BACK WHEN YOU WANT A NEW LOOK', 2000);
  }
  function modStep() {
    if (wld.modOpen || wld.paused) return;
    for (const b of modBays) {
      const d = wld.mode === 'car' ? Math.hypot(wld.cur.x - b.x, wld.cur.z - b.z) : 99;
      if (d > 6) { b.block = false; b.told = false; continue; }
      if (d > 3.2 || b.block) continue;
      if (!moddable(wld.cur)) { if (!b.told) { b.told = true; wld.toast(MOD_SHOP, 'CARS AND TRUCKS ONLY. BRING ONE BY.', 1800); } continue; }
      if (Math.abs(wld.cur.v) > 1.2) { if (!b.told) { b.told = true; wld.toast(MOD_SHOP, 'STOP IN THE BAY TO PULL IN', 1400); } continue; }
      openMods(b);
    }
  }
  // the camera walks slowly round the car, which sits on the right of the screen (under the menu on a phone)
  function modCam() {
    const v = wld.cur, root = v.model.root, low = root.userData.low ?? 0;
    if (modDrag < 0) modTurn += 0.006;
    root.position.set(v.x, v.y - low, v.z); root.rotation.set(0, v.yaw, 0, 'YXZ');
    if (v.hy) {
      // the hydraulics tab: it works the pumps for you, nose then tail
      const t = performance.now() / 1000, on = modUI.tab === 'hyd';
      v.hy.f = on ? Math.max(0, Math.sin(t * 2.6)) * 0.5 : 0; v.hy.r = on ? Math.max(0, Math.sin(t * 2.6 - 1.4)) * 0.5 : 0; v.hy.fv = v.hy.rv = 0;
      wld.liftBody(v, 0);
    }
    const w = innerWidth, h = innerHeight, portrait = w < 700 && h > w;
    // from the street side only (the shop's sign stands on the sidewalk): it swings from one corner to the other
    const a = (modBay?.street ?? v.yaw) + Math.sin(modTurn) * 1.25, d = Math.max(5.4, v.model.length * 1.2) * (portrait ? 1.45 : 1);
    const lowShot = modUI.tab === 'rim' || modUI.tab === 'low' || modUI.tab === 'neon';
    wld.camera.position.set(v.x + Math.sin(a) * d, v.y + (lowShot ? 0.75 : 1.8), v.z + Math.cos(a) * d);
    wld.camera.lookAt(v.x, v.y + (lowShot ? 0.45 : 0.7), v.z);
    if (portrait) wld.camera.setViewOffset(w, h, 0, h * 0.2, w, h); else wld.camera.setViewOffset(w, h, -Math.min(0.25 * w, 330), 0, w, h);
  }
  wld.renderer.domElement.addEventListener('pointerdown', (e) => { if (wld.modOpen) modDrag = e.clientX; });
  window.addEventListener('pointermove', (e) => { if (wld.modOpen && modDrag >= 0) { modTurn += (e.clientX - modDrag) * 0.006; modDrag = e.clientX; } });
  window.addEventListener('pointerup', () => { modDrag = -1; });
}
