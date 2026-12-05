// Water gear (Jack, 5 Dec 2026): MEMPHYS WATERWORKS, the gear shop (bigger, crazier water weapons, refills, the
// STASH SCANNER), and the hidden GEAR STASHES around the city (MEMPHYS coolers off the beaten path: cash and water on
// the first find, water again after a while, and the four big weapons each sit in one of them). main.ts "WATER GEAR"
// places both, runs the pickups and opens the shop page in #exBox (the pause menu's panel).
import * as THREE from 'three';
import { AMMO, BLASTERS, type AmmoType } from './blasters';
import { signTex } from './textures';

// ---------- the shop
export const SHOP_TITLE = 'MEMPHYS WATERWORKS';
// where the shops stand (map metres; snapped to the sidewalk in main.ts). Classic map spots are for ?classic
export const WATERWORKS: { id: string; where: string; real: [number, number]; classic: [number, number] }[] = [
  { id: 'ww-south-main', where: 'SOUTH MAIN', real: [-4930, -720], classic: [330, 170] },
  { id: 'ww-cooper-young', where: 'COOPER-YOUNG', real: [700, 1100], classic: [-360, 40] },
];
// what a weapon costs if you'd rather buy it than find it (the big four are shop-or-stash only)
export const GUN_PRICE: number[] = [40, 160, 90, 140, 180, 220, 30, 110, 200, 25, 35, 120, 650, 900, 500, 400];
// the big four, by BLASTERS index
export const BIG_GEAR = [12, 13, 14, 15];
// a refill: every tank that takes that water, full
export const REFILL: Record<AmmoType, number> = { still: 8, case: 15, iced: 10 };
export const FULL_REFILL = 25;
export const SCANNER_PRICE = 250;
export const SCANNER_R = 160; // how near the scanner shows a stash (metres)

export interface GearHost {
  cash(): number;
  spend(n: number): boolean;
  has(b: number): boolean;
  ammo(b: number): number;
  carried(): number[];
  give(b: number): void;
  refill(t: AmmoType | 'all'): number; // how many tanks it topped off
  scanner(): boolean;
  buyScanner(): void;
  stashes(): { found: number; of: number };
  icon(b: number): string;
  close(): void;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export class GearUI {
  tab: 'big' | 'all' | 'water' = 'big';
  constructor(private box: HTMLElement, private h: GearHost) {}
  show(where: string, msg = '') {
    const h = this.h, cash = h.cash();
    const tabs = (['big', 'all', 'water'] as const).map((t) => `<button class="exChip${this.tab === t ? ' on' : ''}" data-tab="${t}">${t === 'big' ? 'BIG WATER' : t === 'all' ? 'EVERY BLASTER' : 'REFILLS + GEAR'}</button>`).join('');
    const gun = (b: number) => {
      const B = BLASTERS[b], own = h.has(b), p = GUN_PRICE[b];
      const full = !B.max || h.ammo(b) >= B.max;
      const act = own ? (full ? `<button class="exBtn" disabled>${B.max ? 'FULL' : 'OWNED'}</button>` : `<button class="exBtn" data-fill="${B.ammo}">REFILL $${REFILL[B.ammo]}</button>`)
        : `<button class="exBtn" data-gun="${b}"${cash < p ? ' disabled' : ''}>BUY $${p}</button>`;
      return `<div class="wwRow${own ? ' own' : ''}"><img src="${h.icon(b)}" alt=""><div><b>${esc(B.name)}</b><small>${esc(B.role)} · ${B.max ? `${own ? h.ammo(b) : B.max} / ${B.max} ${esc(AMMO[B.ammo].label)}` : 'NEVER RUNS DRY'}<br>${esc(B.tip)}</small></div>${act}</div>`;
    };
    let body = '';
    if (this.tab === 'big') body = `<p class="wwNote">FRESH OFF THE TRUCK. NOBODY ELSE IN TOWN CARRIES THESE. EACH ONE IS ALSO HIDDEN IN ONE GEAR STASH SOMEWHERE OUT THERE.</p><div class="wwList">${BIG_GEAR.map(gun).join('')}</div>`;
    else if (this.tab === 'all') body = `<p class="wwNote">CAN'T FIND ONE OUT IN THE CITY? WE STOCK THEM ALL.</p><div class="wwList">${BLASTERS.map((_, b) => b).filter((b) => !BIG_GEAR.includes(b)).map(gun).join('')}</div>`;
    else {
      const st = h.stashes();
      const water = (t: AmmoType) => { const fed = h.carried().filter((b) => BLASTERS[b].ammo === t && BLASTERS[b].max); return `<div class="wwRow"><i class="wwCan" style="background:${AMMO[t].color}"></i><div><b>${esc(AMMO[t].name)}</b><small>FILLS ${fed.length ? esc(fed.map((b) => BLASTERS[b].name).join(', ')) : 'NOTHING YOU CARRY YET'}</small></div><button class="exBtn" data-fill="${t}"${!fed.length || cash < REFILL[t] ? ' disabled' : ''}>$${REFILL[t]}</button></div>`; };
      body = `<div class="wwList">${water('still')}${water('case')}${water('iced')}
        <div class="wwRow"><i class="wwCan" style="background:linear-gradient(90deg,${AMMO.still.color},${AMMO.case.color},${AMMO.iced.color})"></i><div><b>THE WORKS</b><small>EVERY TANK YOU CARRY, FULL</small></div><button class="exBtn" data-fill="all"${cash < FULL_REFILL ? ' disabled' : ''}>$${FULL_REFILL}</button></div>
        <div class="wwRow${h.scanner() ? ' own' : ''}"><i class="wwCan" style="background:#3ae0a0"></i><div><b>STASH SCANNER</b><small>SHOWS HIDDEN GEAR STASHES NEAR YOU ON THE MAP. ${st.found} OF ${st.of} STASHES FOUND</small></div>${h.scanner() ? '<button class="exBtn" disabled>OWNED</button>' : `<button class="exBtn" data-scan${cash < SCANNER_PRICE ? ' disabled' : ''}>$${SCANNER_PRICE}</button>`}</div></div>`;
    }
    this.box.innerHTML = `<div class="exHead"><b>${SHOP_TITLE} · ${esc(where)}</b><span>BIG WATER FOR A HOT TOWN · CASH $${cash}</span></div>
      <div class="exChips">${tabs}<button class="exChip" data-close>LEAVE THE SHOP</button></div>${msg ? `<p class="wwMsg">${esc(msg)}</p>` : ''}${body}`;
    const q = <T extends HTMLElement>(s: string) => this.box.querySelectorAll<T>(s);
    q('[data-tab]').forEach((b) => b.addEventListener('click', () => { this.tab = b.dataset.tab as GearUI['tab']; this.show(where); }));
    q('[data-close]').forEach((b) => b.addEventListener('click', () => h.close()));
    q('[data-gun]').forEach((b) => b.addEventListener('click', () => {
      const i = +b.dataset.gun!;
      if (h.spend(GUN_PRICE[i])) { h.give(i); this.show(where, `THE ${BLASTERS[i].name} IS YOURS. FULL TANK. IT'S ON YOUR WHEEL.`); } else this.show(where, 'NOT ENOUGH CASH');
    }));
    q('[data-fill]').forEach((b) => b.addEventListener('click', () => {
      const t = b.dataset.fill as AmmoType | 'all', p = t === 'all' ? FULL_REFILL : REFILL[t];
      if (!h.spend(p)) { this.show(where, 'NOT ENOUGH CASH'); return; }
      const n = h.refill(t); this.show(where, n ? `TOPPED OFF ${n} TANK${n > 1 ? 'S' : ''}` : 'EVERYTHING WAS FULL ALREADY');
    }));
    q('[data-scan]').forEach((b) => b.addEventListener('click', () => { if (h.spend(SCANNER_PRICE)) { h.buyScanner(); this.show(where, 'STASH SCANNER ON. STASHES NEAR YOU SHOW ON THE MAP AS ?'); } else this.show(where, 'NOT ENOUGH CASH'); }));
  }
}

// the shop out on the sidewalk: a teal kiosk with a striped awning, a rack of blasters and a big sign
export function makeWaterworks(icons: { kind: string; make: () => THREE.Object3D }[]) {
  const g = new THREE.Group();
  const teal = new THREE.MeshStandardMaterial({ color: '#1c8fa8', roughness: 0.5 });
  const gold = new THREE.MeshStandardMaterial({ color: '#f5c542', roughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: '#141822', roughness: 0.6 });
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  box(3.2, 1.05, 1.3, teal, 0, 0.525, -0.2); // counter
  box(3.3, 0.08, 1.4, gold, 0, 1.09, -0.2); // counter top
  box(3.2, 2.6, 0.12, dark, 0, 1.3, -0.95); // back wall
  for (const x of [-1.55, 1.55]) box(0.12, 2.9, 0.12, gold, x, 1.45, 0.4);
  // awning: blue and white stripes
  const stripes = document.createElement('canvas'); stripes.width = 128; stripes.height = 8;
  const c = stripes.getContext('2d')!; for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#2a8ad4'; c.fillRect(i * 16, 0, 16, 8); }
  const st = new THREE.CanvasTexture(stripes); st.colorSpace = THREE.SRGBColorSpace;
  const awn = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.6), new THREE.MeshStandardMaterial({ map: st, side: THREE.DoubleSide, roughness: 0.8 }));
  awn.position.set(0, 2.85, -0.15); awn.rotation.x = -Math.PI / 2 + 0.35; awn.castShadow = true; g.add(awn);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.62), new THREE.MeshBasicMaterial({ map: signTex(SHOP_TITLE, '#0a2a50', '#f5c542', { w: 512, h: 92 }) }));
  sign.position.set(0, 3.4, 0.55); g.add(sign);
  const sub = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.3), new THREE.MeshBasicMaterial({ map: signTex('GEAR · REFILLS · BIG WATER', '#f5c542', '#0a2a50', { w: 384, h: 48 }) }));
  sub.position.set(0, 0.62, 0.46); g.add(sub);
  // the rack on the back wall
  icons.forEach((k, i) => { const m = k.make(); m.scale.setScalar(1.5); m.rotation.y = Math.PI / 2; m.position.set(-1.05 + (i % 4) * 0.7, 2.25 - Math.floor(i / 4) * 0.55, -0.82); g.add(m); });
  return g;
}

// ---------- the hidden gear stashes
export interface StashSpot { id: string; zone: string; x: number; z: number; gun?: number }
// spots around each district (offsets from the zone's middle, in metres): tucked off the main drags, no map icon
const OFFS: [number, number][] = [[85, -60], [-70, 95], [130, 120]];
export function stashSpots(zones: [string, number, number, number?][], classic: boolean): StashSpot[] {
  const out: StashSpot[] = [];
  if (classic) {
    const C: [number, number][] = [[300, 100], [-350, 100], [-250, -280], [50, 180], [380, 0], [-150, -200], [200, -100], [-400, -100]];
    C.forEach(([x, z], i) => out.push({ id: `gs${String(i + 1).padStart(2, '0')}`, zone: 'THE CITY', x, z }));
  } else {
    // two per district (the first ten get a third): 24 in all
    zones.forEach(([name, x, z], i) => { for (let k = 0; k < (i < 10 ? 2 : 1); k++) { const [ox, oz] = OFFS[(i + k) % OFFS.length]; out.push({ id: `gs${String(out.length + 1).padStart(2, '0')}`, zone: name, x: x + ox * (k ? -1 : 1), z: z + oz }); } });
  }
  // the big four: the stashes spread furthest apart
  const pick = [3, 8, 14, 20].map((i) => Math.min(i, out.length - 1));
  pick.forEach((i, k) => { out[i].gun = BIG_GEAR[k]; });
  return out.slice(0, classic ? 8 : 24);
}
// what's inside on the first find (besides a big weapon where there is one)
export const STASH_CASH = 40;
export const STASH_BACK = 10 * 60 * 1000; // water again after ten minutes

// a MEMPHYS cooler: blue body, white lid, gold band; the lid pops open once it's been raided (userData.lid)
let coolerParts: { body: THREE.BufferGeometry; lid: THREE.BufferGeometry; band: THREE.BufferGeometry; mats: THREE.Material[] } | null = null;
export function makeStash() {
  coolerParts ??= {
    body: new THREE.BoxGeometry(0.9, 0.5, 0.55), lid: new THREE.BoxGeometry(0.94, 0.12, 0.6), band: new THREE.BoxGeometry(0.92, 0.08, 0.57),
    mats: [new THREE.MeshStandardMaterial({ color: '#2a6ad4', roughness: 0.45 }), new THREE.MeshStandardMaterial({ color: '#f2f4f8', roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: '#f5c542', emissive: '#6a4a00', roughness: 0.4 })],
  };
  const g = new THREE.Group();
  const body = new THREE.Mesh(coolerParts.body, coolerParts.mats[0]); body.position.y = 0.25; body.castShadow = true; g.add(body);
  const band = new THREE.Mesh(coolerParts.band, coolerParts.mats[2]); band.position.y = 0.36; g.add(band);
  const hinge = new THREE.Group(); hinge.position.set(0, 0.5, -0.29); g.add(hinge);
  const lid = new THREE.Mesh(coolerParts.lid, coolerParts.mats[1]); lid.position.set(0, 0.06, 0.29); lid.castShadow = true; hinge.add(lid);
  g.userData.lid = hinge;
  return g;
}
