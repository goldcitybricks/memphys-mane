// Uptown / The Pinch and South Memphis (French Fort, Soulsville, Glenview): the two districts that filled the black
// gaps in the map rectangle (30 Nov 2026). The streets and buildings come from OpenStreetMap like the rest of the city;
// this file adds what a local reads from the street: the landmark signs along the two first routes,
//   The Pinch -> North Parkway -> Crosstown, and Stax -> Memphis Slim -> The Four Way,
// plus the names for the big map. Each sign is found by its OSM building (or point) and stands at the curb in front
// of it, facing the street. Signs are drawn in our own style.
//
// Real businesses get game names (Sun Studio became Moon Studio). Schools, churches, the hospital and civic places
// keep their real names, per the district plan. The names below are the ones proposed to Jack; change them here.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { RealData } from './real';

export const GAME_NAMES = {
  stax: 'TRAX', // Stax Museum of American Soul Music
  staxSub: 'MUSEUM OF AMERICAN SOUL MUSIC',
  fourWay: 'THE FIVE WAY', // The Four Way (soul food, Mississippi Blvd at Walker)
  slim: 'MEMPHYS SLIM HOUSE', // Memphis Slim House (Memphis Slim Collaboratory), College St
  convention: 'BLUFF CITY CONVENTION CENTER', // Renasant Convention Center
  pyramid: 'THE PYRAMID',
};

// where each landmark is, by its OSM name (first match wins), with a fallback spot if the map data lacks it.
// OSM has no Memphis Slim House or Four Way yet: those spots are from the addresses (1130 College St, across from
// Stax; 998 Mississippi Blvd at Walker). LeMoyne-Owen's spot is its Walker Avenue frontage.
interface Mark { key: string; names: RegExp; at: [number, number]; sign: string; sub: string; style: 'marquee' | 'monument' | 'yard' | 'shop' }
const MARKS: Mark[] = [
  { key: 'stax', names: /^Stax Museum/, at: [-2860, 1660], sign: GAME_NAMES.stax, sub: GAME_NAMES.staxSub, style: 'marquee' },
  { key: 'slim', names: /^Memphis Slim/, at: [-2760, 1545], sign: GAME_NAMES.slim, sub: 'SOULSVILLE', style: 'yard' },
  { key: 'fourWay', names: /^The Four Way$/, at: [-3512, 1150], sign: GAME_NAMES.fourWay, sub: 'SOUL FOOD', style: 'shop' },
  { key: 'lemoyne', names: /^LeMoyne-Owen College$/, at: [-3130, 1200], sign: 'LEMOYNE-OWEN COLLEGE', sub: 'HOME OF THE MAGICIANS', style: 'monument' },
  { key: 'convention', names: /Convention Center$/, at: [-4640, -2470], sign: GAME_NAMES.convention, sub: 'THE PINCH · UPTOWN', style: 'monument' },
];

// the big map's landmark names (shown zoomed in)
export const SOUTH_UPTOWN_PLACES = (D: RealData): [string, number, number][] => {
  const out: [string, number, number][] = [];
  for (const m of MARKS) { const p = find(D, m); out.push([m.sign, p.x, p.z]); }
  const pyr = D.buildings.find((b) => b.n === 'Memphis Pyramid');
  if (pyr) { const c = centroid(pyr.p); out.push([GAME_NAMES.pyramid, c[0], c[1]]); }
  const jude = D.buildings.find((b) => b.n === "St. Jude Children's Research Hospital");
  if (jude) { const c = centroid(jude.p); out.push(['ST. JUDE', c[0], c[1]]); }
  return out;
};

function centroid(p: number[]): [number, number] { let x = 0, z = 0; const n = p.length / 2; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; } return [x / n, z / n]; }

// the landmark's middle, and its curb: the nearest point on a named street, with the way the street runs
function find(D: RealData, m: Mark) {
  const b = D.buildings.find((q) => q.n && m.names.test(q.n));
  const poi = b ? null : D.pois.find((q) => m.names.test(q.n));
  const [x, z] = b ? centroid(b.p) : poi ? [poi.x, poi.z] : m.at;
  return { x, z };
}
function curb(D: RealData, x: number, z: number) {
  let best = { d: Infinity, x, z, ang: 0, w: 9 };
  for (const r of D.roads) {
    if (!r.n || r.k > 4) continue;
    const p = r.p;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], az = p[i - 1], bx = p[i], bz = p[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), cx = ax + dx * t, cz = az + dz * t, d = Math.hypot(x - cx, z - cz);
      if (d < best.d) best = { d, x: cx, z: cz, ang: Math.atan2(dz, dx), w: r.w };
    }
  }
  return best;
}

function face(text: string, sub: string, bg: string, fg: string, accent: string, w = 512, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = accent; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = Math.floor(h * 0.42);
  const big = () => `900 ${size}px Impact, "Arial Black", sans-serif`;
  g.font = big(); while (g.measureText(text).width > w * 0.86 && size > 12) { size -= 2; g.font = big(); }
  g.fillText(text, w / 2, h * 0.42);
  g.fillStyle = accent; g.font = `800 ${Math.floor(h * 0.13)}px Arial, Helvetica, sans-serif`; g.fillText(sub, w / 2, h * 0.78, w * 0.86);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// one sign, facing the street (both sides), on posts or a base; returns its group, placed at the curb's back edge
function sign(m: Mark, D: RealData, C: Colliders, lights: THREE.MeshStandardMaterial[]) {
  const p = find(D, m), k = curb(D, p.x, p.z);
  // stand it on the building's side of the street, past the sidewalk
  const nx = p.x - k.x, nz = p.z - k.z, nl = Math.hypot(nx, nz) || 1, back = Math.min(k.d * 0.6, k.w / 2 + 4.5);
  const x = k.x + (nx / nl) * back, z = k.z + (nz / nl) * back;
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -k.ang; // the sign's face runs along the street
  const dark = new THREE.MeshStandardMaterial({ color: '#2a2a30', roughness: 0.6, metalness: 0.3 });
  const style = {
    marquee: { w: 7.5, h: 3.2, y: 4.2, bg: '#c8102e', fg: '#fff6d8', ac: '#ffd23a', post: 0.18 },
    monument: { w: 6.0, h: 2.2, y: 0.4, bg: '#1d2f52', fg: '#f2efe6', ac: '#d9a640', post: 0 },
    yard: { w: 2.6, h: 1.3, y: 1.0, bg: '#f2efe6', fg: '#2a1a40', ac: '#7a3ab8', post: 0.07 },
    shop: { w: 4.2, h: 1.8, y: 3.2, bg: '#1a6a3a', fg: '#fff6d8', ac: '#f0b64a', post: 0.12 },
  }[m.style];
  const lit = new THREE.MeshStandardMaterial({ map: face(m.sign, m.sub, style.bg, style.fg, style.ac), roughness: 0.5, emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0 });
  lit.emissiveMap = lit.map; lights.push(lit);
  const board = new THREE.Mesh(new THREE.BoxGeometry(style.w, style.h, 0.3), [dark, dark, dark, dark, lit, lit]);
  board.position.y = style.y + style.h / 2; board.castShadow = true; g.add(board);
  if (style.post > 0) for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(style.post, style.post, style.y, 8), dark);
    post.position.set((s * style.w) / 2.6, style.y / 2, 0); g.add(post);
  } else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(style.w + 0.4, 0.5, 0.8), new THREE.MeshStandardMaterial({ color: '#8a8278', roughness: 0.9 }));
    base.position.y = 0.25; g.add(base);
  }
  // the marquee's lights: a row of bulbs under the board
  if (m.style === 'marquee') {
    const bulbs = new THREE.Mesh(new THREE.BoxGeometry(style.w, 0.22, 0.34), lit); bulbs.position.y = style.y - 0.11; g.add(bulbs);
  }
  C.addCircle(x, z, Math.max(0.4, style.w / 2.4));
  return g;
}

export interface SouthUptown { root: THREE.Group; setNight(n: number): void }
export function buildSouthUptown(D: RealData, C: Colliders): SouthUptown {
  const root = new THREE.Group(); root.name = 'south-uptown';
  const lights: THREE.MeshStandardMaterial[] = [];
  for (const m of MARKS) root.add(sign(m, D, C, lights));
  return { root, setNight(n) { for (const l of lights) l.emissiveIntensity = 0.55 * n; } };
}
