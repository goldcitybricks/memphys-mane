// Aquifer Fact Cards: where each card waits, the floating card model, each card's original art, the card economy
// (GamesOver: buy, sell, trade) and Knowledge. Facts and sources are in cardfacts.ts.
import * as THREE from 'three';
import type { Entry } from './registry';
import { CARD_FACTS, RARITY, SOURCES, type CardFact, type Rarity } from './cardfacts';
import { districtOf } from './districts';

export const cardId = (i: number) => `C${String(i + 1).padStart(3, '0')}`;
export const cardNo = (i: number) => String(i + 1).padStart(3, '0');

// each card's spot: a public place that fits its theme (history downtown, geology and science in parks, water quality
// near libraries and museums, the American Treasure editions around the Pyramid). The game moves each to the
// nearest sidewalk, so none needs a restricted or utility site
const AT: [string, number, number][] = [
  ['RIVER GARDEN PARK', -5018, -1937], ['COURT SQUARE', -4708, -1768], ['FOURTH BLUFF PARK', -4923, -1865], ['MADISON AVENUE PARK', -4656, -1598], ['COSSITT LIBRARY', -4999, -1663],
  ['FIRE MUSEUM OF MEMPHIS', -4644, -2028], ['BRINKLEY PARK', -4459, -2492], ['ROBERT CHURCH PARK', -4405, -890], ['FOOTE PARK', -4148, -320], ['PATTON PARK', -4950, 2531],
  ['OVERTON PARK GREENSWARD', 688, -1959], ['RAINBOW LAKE', 765, -1887], ['BROOKS MUSEUM', 494, -1613], ['PEABODY PARK', 718, 383], ['BELVEDERE PARK', -431, -872],
  ['WILLIAMSON PARK', -818, -1801], ['MORRIS PARK', -3284, -1743], ['MEDICAL DISTRICT PARK', -3151, -1070], ['NAVY PARK, ON THE RIVERFRONT', -5122, -339], ['MUD ISLAND PARK', -5330, -1872],
  ['BENJAMIN L. HOOKS CENTRAL LIBRARY', 3572, -370], ['CHICKASAW GARDEN PARK', 3484, 222], ['PINK PALACE MUSEUM', 3667, 488], ["CHILDREN'S MUSEUM", 2111, 550], ['LIBERTY PARK', 1727, 943],
  ['SPANISH WAR MEMORIAL PARK', 1311, 492], ['PEABODY SCHOOL PARK', 705, 1050], ['PLOUGH LIBRARY', 1628, 225], ['TOBEY PARK', 2368, 223], ['MEMPHIS SKATE PARK', 2462, -64],
  ['ORANGE MOUND PARK', 1670, 1806], ['LEWIS-DAVIS PARK', 2943, 2571], ['HANLEY PARK', 2251, 1841], ['BRENTWOOD PARK', 2842, 1890], ['GLENVIEW PARK', -114, 1653],
  ['ROZELLE PARK', -554, 810], ['CHANDLER PARK', -2712, 1273], ['HOLLIE PRICE LIBRARY', -3250, 1253], ['SOUTH SIDE PARK', -3810, 2441], ['SUNNYSIDE PARK', 3348, -2766],
  ['WINCHESTER PARK', -3281, -2455], ['KIRBY STATION PARK', -438, -2826], ['ROBERT HOWSE PARK', 3387, -1150], ['DECATUR STREET TREE GARDEN', -2400, -2274], ['GASTON PARK', -4974, 1212],
  // around the Pyramid, south and east sides (the north side is the map's edge)
  ['THE PYRAMID', -4734 + 120, -2860], ['THE PYRAMID', -4734 + 85, -2860 + 85], ['THE PYRAMID', -4734, -2860 + 120], ['THE PYRAMID', -4734 - 85, -2860 + 85], ['THE PYRAMID', -4734 - 120, -2860 + 10],
];

export interface Card extends CardFact { i: number; id: string; value: number; place: string }
export const CARDS: Card[] = CARD_FACTS.map((f, i) => ({ ...f, i, id: cardId(i), value: RARITY[f.rarity].value, place: AT[i][0] }));
export const CARD_ENTRIES: Entry[] = CARDS.map((c, i) => ({
  id: c.id, cat: 'card', name: `#${cardNo(i)} ${c.title}`, desc: c.fact, x: AT[i][1], z: AT[i][2], district: districtOf(AT[i][1], AT[i][2]),
  asset: `card:${c.rarity}`, radius: 1.5, collect: 'touch', reward: { cash: 25, knowledge: 2 }, respawn: 'never', status: 'live',
  sources: c.src.map((k) => ({ org: SOURCES[k].org, url: SOURCES[k].url, date: SOURCES[k].date, status: 'verified' as const })), meta: { rarity: c.rarity, category: c.cat, value: c.value, place: c.place },
}));

// ---------- Knowledge: unique cards / 50, ranks and milestones
export const knowledge = (unique: number) => Math.min(100, Math.round((unique / CARDS.length) * 100));
export function rankOf(unique: number) {
  return unique >= 50 ? 'AQUIFER LEGEND' : unique >= 40 ? 'WATER GUARDIAN' : unique >= 30 ? 'AQUIFER EXPERT' : unique >= 20 ? 'WATER SCHOLAR' : unique >= 10 ? 'WATER EXPLORER' : 'WATER ROOKIE';
}
export const KNOW_TIERS: { at: number; text: string; cash?: number; unlock?: string; ach?: string }[] = [
  { at: 20, text: '+$500', cash: 500 },
  { at: 40, text: '+$1,500', cash: 1500 },
  { at: 60, text: 'THE AQUIFER LIVERY FOR BIG BLUE', unlock: 'livery:aquifer' },
  { at: 80, text: 'A SPECIAL EXPLORATION ENTITLEMENT (COMING SOON)', unlock: 'ent:explore80' },
  { at: 100, text: 'AQUIFER LEGEND · ELIGIBLE FOR THE GUARDIAN OF THE SOURCE (COMING SOON)', unlock: 'ent:guardian-of-the-source', ach: 'AQUIFER LEGEND' },
];

// ---------- the economy (prices and stock are all here, so they can be tuned)
export const CARD_ECON = {
  buyMult: 1.6, // a shop sells at 1.6x the card's value
  sellMult: 0.5, // and buys at half: buying and reselling always loses money
  restockMin: 15, // real minutes between restocks
  stockSize: 6,
  newPerStock: 1, // at most this many cards you've never found in each restock (and only Common or Uncommon)
  tradeSame: 2, // duplicates of one rarity for a card of that rarity you don't have yet (or any, once you have them all)
  tradeUp: 3, // duplicates of one rarity for a card one rarity up
};
export const RARITIES: Rarity[] = ['COMMON', 'UNCOMMON', 'RARE', 'ULTRA RARE', 'LEGENDARY'];
export interface Merchant { id: string; name: string; tag: string; x: number; z: number; buys: boolean; sells: boolean; trades: boolean }
// GamesOver (the game name for a real game shop on Union Ave, Midtown): the main card shop. More merchants go here
export const MERCHANTS: Merchant[] = [
  { id: 'gamesover', name: 'GAMESOVER', tag: 'REAL LIFE CAN WAIT · TRADING CARDS', x: -521, z: -706, buys: true, sells: true, trades: true },
];
export interface CardBook { own: Record<string, number>; bought: number; sold: number; traded: number; cashIn: number; cashOut: number; stockAt: number; stock: Record<string, string[]> }
export const emptyBook = (): CardBook => ({ own: {}, bought: 0, sold: 0, traded: 0, cashIn: 0, cashOut: 0, stockAt: 0, stock: {} });

// a merchant's shelf, picked fresh every restock (seeded by the restock number, so it doesn't change on a reload)
export function restock(found: Set<string>, n: number) {
  let s = (n * 2654435761) >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const known = CARDS.filter((c) => found.has(c.id)), fresh = CARDS.filter((c) => !found.has(c.id) && (c.rarity === 'COMMON' || c.rarity === 'UNCOMMON'));
  const out: string[] = [];
  for (let k = 0; k < CARD_ECON.newPerStock && fresh.length; k++) out.push(fresh.splice(Math.floor(rnd() * fresh.length), 1)[0].id);
  const pool = known.filter((c) => c.rarity !== 'LEGENDARY');
  while (out.length < CARD_ECON.stockSize && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0].id);
  return out;
}

// ---------- the pickup: a floating card, its back in the rarity's color (instanced, one mesh per rarity)
function backTex(r: Rarity) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 180; const g = c.getContext('2d')!;
  const R = RARITY[r];
  g.fillStyle = R.color; g.fillRect(0, 0, 128, 180);
  g.fillStyle = '#0e2a5a'; g.fillRect(7, 7, 114, 166);
  const gr = g.createLinearGradient(0, 30, 0, 150); gr.addColorStop(0, '#1d5aa8'); gr.addColorStop(1, '#0a1c40');
  g.fillStyle = gr; g.fillRect(12, 12, 104, 156);
  // a drop in a crown
  g.fillStyle = '#7fd8ff'; g.beginPath(); g.moveTo(64, 52); g.bezierCurveTo(84, 82, 84, 104, 64, 106); g.bezierCurveTo(44, 104, 44, 82, 64, 52); g.fill();
  g.fillStyle = '#f5c542'; g.beginPath(); g.moveTo(44, 46); g.lineTo(44, 34); g.lineTo(54, 41); g.lineTo(64, 28); g.lineTo(74, 41); g.lineTo(84, 34); g.lineTo(84, 46); g.fill();
  g.fillStyle = '#f5c542'; g.textAlign = 'center'; g.font = 'bold 15px system-ui, sans-serif'; g.fillText('MEMPHYS', 64, 128);
  g.font = 'bold 9px system-ui, sans-serif'; g.fillStyle = '#e8f6ff'; g.fillText('AQUIFER CARD', 64, 142);
  g.fillStyle = R.color; g.font = 'bold 9px system-ui, sans-serif'; g.fillText(r, 64, 160);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class CardField {
  readonly root = new THREE.Group();
  private meshes = new Map<Rarity, THREE.InstancedMesh>();
  private slot: { r: Rarity; k: number }[] = [];
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  private shown = new Set<number>();
  constructor(readonly spots: { x: number; z: number; y: number }[]) {
    const geo = new THREE.BoxGeometry(0.7, 1.0, 0.03);
    const count = new Map<Rarity, number>();
    CARDS.forEach((c, i) => { const k = count.get(c.rarity) ?? 0; count.set(c.rarity, k + 1); this.slot[i] = { r: c.rarity, k }; });
    for (const [r, n] of count) {
      const mat = new THREE.MeshStandardMaterial({ map: backTex(r), emissive: '#ffffff', emissiveMap: backTex(r), emissiveIntensity: 0.35, roughness: 0.35, metalness: r === 'LEGENDARY' ? 0.5 : 0.1 });
      const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = true;
      this.meshes.set(r, im); this.root.add(im);
    }
    for (let i = 0; i < CARDS.length; i++) this.place(i, 0, false);
  }
  private place(i: number, t: number, show: boolean) {
    const sp = this.spots[i], sl = this.slot[i];
    this.p.set(sp.x, sp.y + 1.15 + Math.sin(t * 2.2 + i) * 0.1, sp.z);
    this.q.setFromEuler(this.e.set(0, t * 1.3 + i, 0.08)); this.s.setScalar(show ? 1 : 0);
    this.meshes.get(sl.r)!.setMatrixAt(sl.k, this.m.compose(this.p, this.q, this.s));
  }
  update(t: number, near: number[], got: (i: number) => boolean) {
    const now = new Set<number>();
    for (const i of near) if (!got(i)) { now.add(i); this.place(i, t, true); }
    for (const i of this.shown) if (!now.has(i)) this.place(i, t, false);
    if (now.size || this.shown.size) for (const im of this.meshes.values()) im.instanceMatrix.needsUpdate = true;
    this.shown = now;
  }
}

// ---------- a card's face for the album: original art by theme, number, title, rarity border, value, slogan
const MOTIF: Record<string, (g: CanvasRenderingContext2D, w: number, h: number, i: number) => void> = {
  'MEMPHIS WATER HISTORY': (g, w, h, i) => { // a sepia skyline on the bluff and an old well derrick
    g.fillStyle = '#e8d2a0'; g.fillRect(0, 0, w, h); g.fillStyle = '#8a6a40';
    for (let k = 0; k < 9; k++) { const bw = 10 + ((i * 7 + k * 13) % 14), bh = 20 + ((i * 11 + k * 17) % 40); g.fillRect(k * (w / 9), h - bh - 18, bw, bh); }
    g.fillRect(0, h - 18, w, 18); g.strokeStyle = '#5a3a1a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(w * 0.7, h - 18); g.lineTo(w * 0.78, h * 0.25); g.lineTo(w * 0.86, h - 18); g.moveTo(w * 0.72, h * 0.6); g.lineTo(w * 0.84, h * 0.6); g.stroke();
    g.fillStyle = '#4fa8e0'; g.beginPath(); g.arc(w * 0.78, h * 0.22, 6 + (i % 4), 0, Math.PI * 2); g.fill();
  },
  'AQUIFER GEOLOGY': (g, w, h, i) => { // the layers: soil, clay, sand full of water, clay
    const bands = ['#7a5a3a', '#9a9aa0', '#e8c878', '#9a9aa0', '#d8b868', '#8a8a90'];
    let y = 0; bands.forEach((c, k) => { const bh = k === 2 || k === 4 ? h * 0.24 : h * 0.1 + ((i + k) % 3) * 3; g.fillStyle = c; g.fillRect(0, y, w, bh + 1); if (c[1] === 'e' || c[1] === 'd') { g.fillStyle = 'rgba(80,170,255,0.5)'; for (let d = 0; d < 26; d++) g.fillRect(((d * 37 + i * 11) % w), y + ((d * 23) % Math.max(1, bh)), 3, 2); } y += bh; });
    g.strokeStyle = '#2a6aaa'; g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.3, 0); g.lineTo(w * 0.3, h); g.stroke();
  },
  'WATER PURITY AND QUALITY': (g, w, h, i) => { // a big drop and lab glassware
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#dff4ff'); gr.addColorStop(1, '#8ac8f0'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a8ad4'; g.beginPath(); g.moveTo(w * 0.4, h * 0.12); g.bezierCurveTo(w * 0.68, h * 0.5, w * 0.62, h * 0.86, w * 0.4, h * 0.86); g.bezierCurveTo(w * 0.18, h * 0.86, w * 0.12, h * 0.5, w * 0.4, h * 0.12); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(w * 0.32, h * 0.55, 6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1a4a6a'; g.lineWidth = 2; g.strokeRect(w * 0.72, h * 0.35 + (i % 3) * 4, 14, h * 0.45); g.fillStyle = '#7fd8ff'; g.fillRect(w * 0.72 + 2, h * 0.6, 10, h * 0.2);
  },
  'GROUNDWATER SCIENCE': (g, w, h, i) => { // a cross-section: rain, the water table, a well, flow arrows
    g.fillStyle = '#bfe4ff'; g.fillRect(0, 0, w, h * 0.3); g.fillStyle = '#c8a870'; g.fillRect(0, h * 0.3, w, h * 0.7);
    g.fillStyle = '#4a9ae0'; g.fillRect(0, h * 0.55, w, h * 0.45);
    g.strokeStyle = '#3a7ae0'; g.lineWidth = 2; for (let k = 0; k < 8; k++) { const x = (k * 29 + i * 7) % w; g.beginPath(); g.moveTo(x, 4); g.lineTo(x - 4, 16); g.stroke(); }
    g.fillStyle = '#5a5a60'; g.fillRect(w * 0.6, h * 0.2, 6, h * 0.7);
    g.strokeStyle = '#e8f6ff'; g.lineWidth = 2; for (let k = 0; k < 3; k++) { const y = h * 0.68 + k * 12; g.beginPath(); g.moveTo(10, y); g.lineTo(w * 0.55, y); g.lineTo(w * 0.55 - 6, y - 4); g.stroke(); }
  },
  'CONSERVATION AND PROTECTION': (g, w, h, i) => { // a shield over the layers
    g.fillStyle = '#2a5a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a7a4a'; for (let k = 0; k < 6; k++) g.fillRect(0, k * h / 6 + (i % 3), w, 3);
    g.fillStyle = '#e8f6ff'; g.beginPath(); g.moveTo(w / 2, h * 0.12); g.lineTo(w * 0.8, h * 0.25); g.lineTo(w * 0.76, h * 0.6); g.lineTo(w / 2, h * 0.88); g.lineTo(w * 0.24, h * 0.6); g.lineTo(w * 0.2, h * 0.25); g.closePath(); g.fill();
    g.fillStyle = '#2a8ad4'; g.beginPath(); g.moveTo(w / 2, h * 0.3); g.bezierCurveTo(w * 0.64, h * 0.5, w * 0.62, h * 0.66, w / 2, h * 0.66); g.bezierCurveTo(w * 0.38, h * 0.66, w * 0.36, h * 0.5, w / 2, h * 0.3); g.fill();
  },
  'AMERICAN TREASURE SPECIAL EDITION': (g, w, h, i) => { // a gold pyramid over the river at sunset, a crown
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a1a5a'); gr.addColorStop(0.6, '#e87a3a'); gr.addColorStop(1, '#1a3a6a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8b830'; g.beginPath(); g.moveTo(w * 0.2, h * 0.75); g.lineTo(w * 0.5, h * (0.2 + (i % 3) * 0.02)); g.lineTo(w * 0.8, h * 0.75); g.fill();
    g.fillStyle = '#2a6aaa'; g.fillRect(0, h * 0.75, w, h * 0.25); g.strokeStyle = '#7fd8ff'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(10 + k * 30, h * 0.82 + k % 2 * 6); g.lineTo(30 + k * 30, h * 0.82 + k % 2 * 6); g.stroke(); }
  },
};
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number) {
  const words = text.split(' '); let line = '', n = 0;
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; if (++n >= maxLines - 1) break; } else line = t; }
  if (line) g.fillText(line, x, y);
}
// a full card face (250 x 350): the album draws it big
export function drawCard(c: Card): HTMLCanvasElement {
  const W = 250, H = 350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!;
  const R = RARITY[c.rarity];
  g.fillStyle = R.color; g.beginPath(); g.roundRect(0, 0, W, H, 14); g.fill();
  if (c.rarity === 'LEGENDARY' || c.rarity === 'ULTRA RARE') { const sh = g.createLinearGradient(0, 0, W, H); sh.addColorStop(0.3, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.55)'); sh.addColorStop(0.7, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, H); }
  g.fillStyle = '#0e1e3e'; g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, 10); g.fill();
  g.fillStyle = '#f5c542'; g.font = 'bold 14px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('MEMPHYS', 16, 28);
  g.textAlign = 'right'; g.fillStyle = R.color; g.fillText(`#${cardNo(c.i)}`, W - 16, 28);
  g.save(); g.translate(16, 36); g.beginPath(); g.rect(0, 0, W - 32, 120); g.clip(); MOTIF[c.cat](g, W - 32, 120, c.i); g.restore();
  g.strokeStyle = R.color; g.lineWidth = 2; g.strokeRect(16, 36, W - 32, 120);
  g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = 'bold 16px system-ui, sans-serif'; wrap(g, c.title, W / 2, 176, W - 30, 18, 2);
  g.fillStyle = '#9fd8ff'; g.font = 'bold 9px system-ui, sans-serif'; g.fillText(c.cat, W / 2, 210);
  g.fillStyle = '#e8eefc'; g.font = '10.5px system-ui, sans-serif'; g.textAlign = 'left'; wrap(g, c.fact, 18, 228, W - 36, 13, 6);
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.font = '8px system-ui, sans-serif'; wrap(g, `SOURCE: ${c.src.map((k) => SOURCES[k].org).join('; ')}`, 18, 312, W - 36, 10, 2);
  g.textAlign = 'left'; g.fillStyle = R.color; g.font = 'bold 10px system-ui, sans-serif'; g.fillText(c.rarity, 18, H - 16);
  g.textAlign = 'center'; g.fillStyle = '#f5c542'; g.font = 'bold 8px system-ui, sans-serif'; g.fillText('ROYAL BY NATURE', W / 2, H - 16);
  g.textAlign = 'right'; g.fillStyle = '#ffffff'; g.font = 'bold 11px system-ui, sans-serif'; g.fillText(`$${c.value}`, W - 18, H - 16);
  return cv;
}
