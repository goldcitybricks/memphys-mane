// KANDY & CHROME: the custom car shop (an original in-game name; Jack can rename it in SHOP). Pull the car you're in
// into the purple bay at the curb and stop: the world holds still, the menu slides in on the left and the camera
// walks round the car on the right. Paint (Memphis candy colors), the finish, rims, stance (lowered, slammed), window
// tint, underglow neon and working hydraulics. What you buy stays on that car, and on any car you park in one of
// your garage bays (main.ts saves `mods` with the garage).
//
// Here: the catalog, `applyMods` (puts a set of mods on a car model, any of them back to stock), the shop spots on the
// real map, and the menu (`CustomsUI`, #modBox in mound.html). main.ts places the bays and owns the camera.
import * as THREE from 'three';
import type { CarModel } from './models';
import { carGlass, customWheel, wheelRadius, type RimStyle } from './cars';

export const SHOP = 'KANDY & CHROME';
export const SHOP_LINE = 'CUSTOMS · PAINT · RIMS · NEON · HYDRAULICS';

export type ModTab = 'paint' | 'finish' | 'rim' | 'low' | 'tint' | 'neon' | 'hyd';
// '' (or missing) is stock. `factory` is the car's own color from before its first paint job
export type Mods = Partial<Record<ModTab, string>> & { factory?: string };
export interface ModItem { id: string; name: string; price: number; swatch: string; blurb: string }

export const TABS: { id: ModTab; name: string }[] = [
  { id: 'paint', name: 'PAINT' }, { id: 'finish', name: 'FINISH' }, { id: 'rim', name: 'RIMS' }, { id: 'low', name: 'STANCE' },
  { id: 'tint', name: 'TINT' }, { id: 'neon', name: 'NEON' }, { id: 'hyd', name: 'HYDRAULICS' },
];

const PAINT: [string, string, string][] = [
  ['kandy-apple', 'KANDY APPLE', '#b80c1c'], ['grape', 'GRAPE KANDY', '#5a1890'], ['bluff-blue', 'BLUFF CITY BLUE', '#1a46d0'],
  ['memphys', 'MEMPHYS BLUE', '#2a8ad4'], ['lime', 'LIME FREEZE', '#5ac81e'], ['root-beer', 'ROOT BEER', '#5a2810'],
  ['gold', 'GOLD FLAKE', '#c8961e'], ['pearl', 'PEARL WHITE', '#eeeae0'], ['midnight', 'MIDNIGHT', '#111218'],
  ['tangerine', 'TANGERINE', '#f0640f'], ['pink', 'PINK CHAMPAGNE', '#e486b4'], ['teal', 'RIVER TEAL', '#12868a'],
  ['rib-tip', 'RIB TIP RED', '#7a1610'], ['silver', 'SILVER BULLET', '#b6bac2'], ['butter', 'BUTTERSCOTCH', '#e8b440'],
];
type Finish = { metal: number; rough: number; coat: number; coatRough: number };
const FINISH: Record<string, Finish> = {
  kandy: { metal: 0.82, rough: 0.1, coat: 1, coatRough: 0.02 },
  pearl: { metal: 0.55, rough: 0.2, coat: 1, coatRough: 0.04 },
  matte: { metal: 0.05, rough: 0.82, coat: 0, coatRough: 1 },
};
type Rim = { style: RimStyle; tone: 'chrome' | 'gold' | 'black' | 'white' };
const RIMS: Record<string, Rim> = {
  fives: { style: 'alloy5', tone: 'chrome' }, tens: { style: 'alloy10', tone: 'chrome' }, wires: { style: 'wire', tone: 'chrome' },
  goldwires: { style: 'wire', tone: 'gold' }, goldfives: { style: 'alloy5', tone: 'gold' }, blackout: { style: 'alloy5', tone: 'black' },
  sixes: { style: 'truck', tone: 'chrome' }, steelies: { style: 'steel', tone: 'white' },
};
const LOW: Record<string, number> = { lowered: 0.06, slammed: 0.12 };
const NEON: Record<string, string> = { blue: '#2ab8ff', purple: '#b040ff', pink: '#ff3ab0', lime: '#6aff3a', red: '#ff2a2a', gold: '#ffc030', ice: '#e8f6ff' };

export const ITEMS: Record<ModTab, ModItem[]> = {
  paint: [
    { id: '', name: 'FACTORY', price: 0, swatch: '', blurb: 'THE COLOR IT CAME IN.' },
    ...PAINT.map(([id, name, c]) => ({ id, name, price: 200, swatch: c, blurb: 'A FULL RESPRAY. PICK THE FINISH NEXT DOOR.' })),
  ],
  finish: [
    { id: '', name: 'GLOSS', price: 0, swatch: 'linear-gradient(135deg,#888,#ddd,#888)', blurb: 'THE FACTORY CLEAR COAT.' },
    { id: 'kandy', name: 'KANDY', price: 250, swatch: 'linear-gradient(135deg,#600,#f33 45%,#fff 50%,#c00 55%,#400)', blurb: 'COAT AFTER COAT OF TINTED CLEAR OVER METAL FLAKE. DEEP ENOUGH TO SWIM IN.' },
    { id: 'pearl', name: 'PEARL', price: 200, swatch: 'linear-gradient(135deg,#ccd,#fff 45%,#fde 55%,#bcd)', blurb: 'A SOFT SHIMMER THAT SHIFTS IN THE STREETLIGHTS.' },
    { id: 'matte', name: 'MATTE', price: 150, swatch: '#55565a', blurb: 'FLAT, NO SHINE. LOOKS LIKE TROUBLE.' },
  ],
  rim: [
    { id: '', name: 'STOCK', price: 0, swatch: '#9aa0a8', blurb: 'WHAT IT ROLLED OFF THE LOT WITH.' },
    { id: 'fives', name: 'CHROME FIVES', price: 300, swatch: '#e6e8ee', blurb: 'FIVE FAT SPOKES, MIRROR CHROME.' },
    { id: 'tens', name: 'CHROME TENS', price: 350, swatch: '#dfe2ea', blurb: 'TEN THIN SPOKES THAT BLUR WHEN YOU ROLL.' },
    { id: 'wires', name: 'WIRE SPOKES', price: 450, swatch: '#f2f2f6', blurb: 'TWENTY-FOUR CHROME WIRES. A LOWRIDER CLASSIC.' },
    { id: 'goldwires', name: 'GOLD WIRES', price: 600, swatch: '#e0b040', blurb: 'WIRE WHEELS DIPPED IN GOLD. YOU WILL BE NOTICED.' },
    { id: 'goldfives', name: 'GOLD FIVES', price: 500, swatch: '#d0a030', blurb: 'FIVE SPOKES IN GOLD.' },
    { id: 'blackout', name: 'BLACKOUT', price: 350, swatch: '#1a1a1e', blurb: 'GLOSS BLACK. QUIET MONEY.' },
    { id: 'sixes', name: 'TRUCK SIXES', price: 300, swatch: '#c8ccd2', blurb: 'SIX CHUNKY SPOKES FOR THE BIG RIDES.' },
    { id: 'steelies', name: 'WHITE STEELIES', price: 200, swatch: '#f4f4f0', blurb: 'PAINTED STEEL WITH A CHROME CAP. OLD SCHOOL.' },
  ],
  low: [
    { id: '', name: 'STOCK', price: 0, swatch: '#9aa0a8', blurb: 'FACTORY RIDE HEIGHT.' },
    { id: 'lowered', name: 'LOWERED', price: 250, swatch: '#7a6aa8', blurb: 'DROPPED A COUPLE INCHES ON SHORT SPRINGS.' },
    { id: 'slammed', name: 'SLAMMED', price: 450, swatch: '#5a3a9a', blurb: 'SITTING ON THE GROUND. MIND THE SPEED BUMPS.' },
  ],
  tint: [
    { id: '', name: 'NONE', price: 0, swatch: '#3a4450', blurb: 'CLEAR GLASS.' },
    { id: 'light', name: 'LIGHT', price: 100, swatch: '#1a1e24', blurb: 'A LITTLE SHADE ON A HOT DAY.' },
    { id: 'limo', name: 'LIMO', price: 175, swatch: '#050506', blurb: 'NOBODY CAN SEE WHO IS DRIVING.' },
  ],
  neon: [
    { id: '', name: 'NONE', price: 0, swatch: '#22242a', blurb: 'NO GLOW.' },
    ...Object.entries(NEON).map(([id, c]) => ({ id, name: `${id === 'ice' ? 'ICE WHITE' : id === 'blue' ? 'MEMPHYS BLUE' : id.toUpperCase()} NEON`, price: 300, swatch: c, blurb: 'UNDERGLOW. IT REALLY SHOWS AFTER DARK.' })),
  ],
  hyd: [
    { id: '', name: 'NONE', price: 0, swatch: '#22242a', blurb: 'PLAIN SUSPENSION.' },
    { id: 'on', name: 'HYDRAULICS', price: 1500, swatch: 'linear-gradient(180deg,#f5c542,#a07010)', blurb: 'PUMPS FRONT AND BACK. HOLD FIRE TO LIFT THE NOSE, SWAP FOR THE BACK, BOTH THEN LET GO TO HOP.' },
  ],
};
export const itemOf = (t: ModTab, id: string | undefined) => ITEMS[t].find((i) => i.id === (id ?? '')) ?? ITEMS[t][0];
export const paintOf = (m: Mods) => PAINT.find(([id]) => id === m.paint)?.[2] ?? m.factory;
export const modCount = (m: Mods | undefined) => (m ? TABS.filter((t) => m[t.id]).length : 0);

// ---------- putting mods on a car model
const rimMats = new Map<string, THREE.Material>();
function rimMat(tone: Rim['tone']) {
  let m = rimMats.get(tone);
  if (!m) {
    m = tone === 'gold' ? new THREE.MeshStandardMaterial({ color: '#e0a830', roughness: 0.18, metalness: 1 })
      : tone === 'black' ? new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.2, metalness: 0.6 })
        : tone === 'white' ? new THREE.MeshStandardMaterial({ color: '#f0f0ec', roughness: 0.35, metalness: 0.1 })
          : new THREE.MeshStandardMaterial({ color: '#eceef4', roughness: 0.08, metalness: 1 });
    rimMats.set(tone, m);
  }
  return m;
}
const tintMats: THREE.Material[] = [];
function tintMat(level: number) {
  if (!tintMats.length) for (const [c, o] of [['#0a0c10', 0.9], ['#020203', 0.97]] as const) {
    const m = (carGlass() as THREE.MeshStandardMaterial).clone(); m.color.set(c); m.opacity = o; m.userData.tint = true; tintMats.push(m);
  }
  return tintMats[level - 1];
}
let glowTex: THREE.Texture | null = null;
function glow() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d')!;
  // a soft rounded box of light: bright under the car, fading out past the sills and bumpers
  for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) {
    const dx = Math.max(0, Math.abs(x - 31.5) - 14) / 18, dy = Math.max(0, Math.abs(y - 63.5) - 40) / 24;
    const a = Math.max(0, 1 - Math.hypot(dx, dy)); g.fillStyle = `rgba(255,255,255,${(a * a).toFixed(3)})`; g.fillRect(x, y, 1, 1);
  }
  glowTex = new THREE.CanvasTexture(c); return glowTex;
}
const glowG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

// the paint material's own finish, kept so GLOSS puts it back
function setFinish(paint: THREE.MeshStandardMaterial, id: string | undefined) {
  const p = paint as THREE.MeshPhysicalMaterial;
  p.userData.stock ??= { metal: p.metalness, rough: p.roughness, coat: p.clearcoat ?? 0, coatRough: p.clearcoatRoughness ?? 0 };
  const f: Finish = (id && FINISH[id]) || p.userData.stock;
  p.metalness = f.metal; p.roughness = f.rough;
  if ('clearcoat' in p) { p.clearcoat = f.coat; p.clearcoatRoughness = f.coatRough; }
}

// everything but the paint color (main.ts sets that, so damage keeps dulling it). `flat` = the wheel that's flat
export function applyMods(m: CarModel, paint: THREE.MeshStandardMaterial | null, mods: Mods, flat = -1) {
  const root = m.root, ud = root.userData;
  if (paint) setFinish(paint, mods.finish);
  // stance: the body sinks, the wheels stay on the ground (main.ts drops the root by `low`)
  const low = LOW[mods.low ?? ''] ?? 0;
  ud.low = low;
  ud.hydStock ??= !!ud.hydraulics;
  ud.hydraulics = ud.hydStock || mods.hyd === 'on';
  const r = wheelRadius(m.style);
  m.wheels.forEach((w, i) => {
    const wd = w.userData;
    wd.y00 ??= (wd.by as number | undefined) ?? (wd.y0 as number | undefined) ?? w.position.y / (i === flat ? 0.72 : 1);
    const y = wd.y00 + low;
    w.position.y = y * (i === flat ? 0.72 : 1); wd.by = y; wd.y0 = y;
    // rims: swap the wheel's own mesh to another style, hide the extras some rides add (the Porchlight's whitewalls)
    const t = w.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined;
    if (!t) return;
    wd.stock ??= { geo: t.geometry, mat: t.material, extra: w.children.filter((c) => c !== t) };
    const rim = RIMS[mods.rim ?? ''];
    if (!rim) { t.geometry = wd.stock.geo; t.material = wd.stock.mat; for (const e of wd.stock.extra as THREE.Object3D[]) e.visible = true; }
    else { const W = customWheel(Math.round((wd.y00 || r) * 100) / 100, rim.style, rimMat(rim.tone)); t.geometry = W.geo; t.material = W.mats; for (const e of wd.stock.extra as THREE.Object3D[]) e.visible = false; }
  });
  // tint: every pane that uses the shared glass, or an earlier tint
  const tint = mods.tint === 'limo' ? 2 : mods.tint === 'light' ? 1 : 0, G = carGlass();
  const swap = (x: THREE.Material) => (x === G || x.userData.tint ? (tint ? tintMat(tint) : G) : x);
  root.traverse((o) => { const me = o as THREE.Mesh; if (!me.isMesh || o.userData.neon) return; me.material = Array.isArray(me.material) ? me.material.map(swap) : swap(me.material); });
  // neon: a pool of light on the street under the car, and tubes under the sills
  let n = root.getObjectByName('neon');
  const col = NEON[mods.neon ?? ''];
  if (!col) { if (n) n.visible = false; }
  else {
    if (!n) {
      n = new THREE.Group(); n.name = 'neon'; n.userData.neon = true;
      const pool = new THREE.Mesh(glowG, new THREE.MeshBasicMaterial({ map: glow(), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      pool.scale.set(m.width + 2.2, 1, m.length + 2); pool.name = 'pool'; pool.renderOrder = 2; pool.userData.neon = true;
      const tubeM = new THREE.MeshBasicMaterial({ toneMapped: false });
      n.add(pool);
      for (const sx of [-1, 1]) { const tb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, m.length * 0.62), tubeM); tb.position.set(sx * (m.width / 2 - 0.22), 0.2, 0); tb.userData.neon = true; n.add(tb); }
      root.add(n);
    }
    n.visible = true;
    const pool = n.getObjectByName('pool') as THREE.Mesh;
    pool.position.y = low + 0.12; (pool.material as THREE.MeshBasicMaterial).color.set(col);
    for (const c of n.children) if (c !== pool) (((c as THREE.Mesh).material) as THREE.MeshBasicMaterial).color.set(col).multiplyScalar(1.2);
  }
}

// ---------- where the shops are (the real map): the bay goes in the curb lane on the `toward` side of the street
export interface CustomDef { name: string; road: string; at: [number, number]; toward: [number, number]; note: string }
export const CUSTOM_SPOTS: CustomDef[] = [
  { name: SHOP, road: 'Lamar Avenue', at: [1249, 2676], toward: [1280, 2640], note: 'Lamar: tire shops, rims and body shops all along it' },
  { name: SHOP, road: 'South B. B. King Boulevard', at: [-4977, -170], toward: [-4950, -170], note: 'south of downtown, a short drive from Beale' },
];

// ---------- the menu
export interface ModHost {
  cash(): number; spend(n: number): void;
  mods(): Mods; setMods(m: Mods): void; preview(m: Mods): void;
  car(): string; tab(t: ModTab): void;
  sfx(n: string, v?: number): void; close(): void;
}
const $ = (id: string) => document.getElementById(id)!;
export class CustomsUI {
  open = false;
  tab: ModTab = 'paint';
  private sel = 0;
  private trying: Mods = {};
  private keyFn = (e: KeyboardEvent) => this.key(e);
  constructor(private host: ModHost) {
    $('modLeave').addEventListener('click', () => this.close());
    $('modAct').addEventListener('click', () => this.act());
    window.addEventListener('keydown', this.keyFn, true);
  }
  show() {
    this.open = true; this.trying = { ...this.host.mods() };
    $('modBox').style.display = 'flex'; $('modCar').textContent = this.host.car();
    this.setTab(this.tab);
  }
  close() {
    if (!this.open) return;
    this.open = false; $('modBox').style.display = 'none';
    this.host.preview(this.host.mods()); // whatever was on try and not bought comes off
    this.host.close();
  }
  private list() { return ITEMS[this.tab]; }
  private setTab(t: ModTab) {
    this.tab = t; this.host.tab(t);
    this.trying = { ...this.host.mods() }; this.host.preview(this.trying);
    this.sel = Math.max(0, this.list().findIndex((i) => i.id === (this.host.mods()[t] ?? '')));
    this.render();
  }
  private pick(i: number) {
    const L = this.list(); this.sel = (i + L.length) % L.length;
    this.trying = { ...this.host.mods(), [this.tab]: L[this.sel].id };
    this.host.preview(this.trying); this.host.sfx('blip', 0.3);
    this.render();
  }
  private act() {
    const it = this.list()[this.sel]; if (!it) return;
    const m = this.host.mods();
    if ((m[this.tab] ?? '') === it.id) { this.flash('ALREADY ON IT'); return; }
    if (this.host.cash() < it.price) { this.host.sfx('whiff', 0.4); this.flash(`NEED $${it.price - this.host.cash()} MORE. RUN RIBS, WIN JAMS, HIT THE STUNT JUMPS.`); return; }
    if (it.price) this.host.spend(it.price);
    this.host.setMods({ ...m, [this.tab]: it.id });
    this.host.sfx(it.price ? 'ding' : 'select', 0.6);
    this.flash(it.price ? `DONE! ${it.name} · -$${it.price}` : `BACK TO ${it.name}`);
    this.trying = { ...this.host.mods() }; this.host.preview(this.trying);
    this.render();
  }
  private flashT = 0;
  private flash(s: string) { const el = $('modMsg'); el.textContent = s; el.style.opacity = '1'; clearTimeout(this.flashT); this.flashT = window.setTimeout(() => (el.style.opacity = '0'), 2200); }
  private key(e: KeyboardEvent) {
    if (!this.open) return;
    const grid = $('modGrid'), cols = Math.max(1, Math.round(grid.clientWidth / Math.max(1, (grid.firstElementChild as HTMLElement | null)?.offsetWidth ?? 1)));
    const k = e.code;
    let used = true;
    if (k === 'Escape' || k === 'Backspace' || k === 'KeyP') this.close();
    else if (k === 'ArrowRight' || k === 'KeyD') this.pick(this.sel + 1);
    else if (k === 'ArrowLeft' || k === 'KeyA') this.pick(this.sel - 1);
    else if (k === 'ArrowDown' || k === 'KeyS') this.pick(Math.min(this.list().length - 1, this.sel + cols));
    else if (k === 'ArrowUp' || k === 'KeyW') this.pick(Math.max(0, this.sel - cols));
    else if (k === 'Enter' || k === 'KeyE' || k === 'Space') this.act();
    else if (k === 'Tab' || k === 'KeyC' || k === 'KeyQ' || k === 'KeyZ') {
      const i = TABS.findIndex((s) => s.id === this.tab), d = k === 'KeyQ' || k === 'KeyZ' || (k === 'Tab' && e.shiftKey) ? -1 : 1;
      this.setTab(TABS[(i + d + TABS.length) % TABS.length].id); this.host.sfx('blip', 0.3);
    } else used = false;
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  private render() {
    const m = this.host.mods();
    $('modCash').textContent = `$${this.host.cash().toLocaleString()}`;
    const tabs = $('modTabs'); tabs.innerHTML = '';
    for (const s of TABS) {
      const b = document.createElement('button'); b.className = 'modTab' + (s.id === this.tab ? ' on' : '') + (m[s.id] ? ' has' : ''); b.textContent = s.name;
      b.addEventListener('click', () => { this.setTab(s.id); this.host.sfx('blip', 0.3); });
      tabs.appendChild(b);
    }
    const grid = $('modGrid'); grid.innerHTML = '';
    this.list().forEach((it, i) => {
      const b = document.createElement('button'), on = (m[this.tab] ?? '') === it.id;
      b.className = 'modItem' + (i === this.sel ? ' sel' : '') + (on ? ' on' : '');
      const sw = it.swatch || m.factory || '#888';
      b.innerHTML = `<i style="background:${sw}"></i><b>${it.name}</b><span class="${on ? '' : !it.price ? 'own' : this.host.cash() < it.price ? 'poor' : ''}">${on ? 'ON IT' : it.price ? '$' + it.price : 'FREE'}</span>`;
      b.addEventListener('click', () => { if (i === this.sel && (this.trying[this.tab] ?? '') === it.id) this.act(); else this.pick(i); });
      grid.appendChild(b);
    });
    const it = this.list()[this.sel], on = !!it && (m[this.tab] ?? '') === it.id;
    $('modName').textContent = it?.name ?? ''; $('modBlurb').textContent = it?.blurb ?? '';
    const act = $('modAct') as HTMLButtonElement;
    act.textContent = !it ? '' : on ? 'ON IT' : it.price ? `BUY $${it.price}` : 'PUT IT BACK';
    act.classList.toggle('poor', !!it && !on && this.host.cash() < it.price);
    (grid.children[this.sel] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' });
  }
}
