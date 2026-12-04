// People of Memphis in the classic early-2000s open-world look: grown-up proportions, low-poly faceted bodies and
// hand-painted textures for faces and clothes (painted here on canvases, so there are no image files). Every type is an
// original design: church ladies in Sunday hats, Beale Street players, pitmasters, porch elders, jookin dancers,
// mechanics, utility crews, nurses, students, skaters, cruisers and more.
//
// A classic person is a plain Rig (rigid parts on pivots), so animateWalk and the old poses move it directly.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rig } from './models';

export type Arch =
  | 'churchLady' | 'deacon' | 'bluesFan' | 'tigersFan' | 'bealePlayer' | 'pitmaster' | 'porchElder' | 'jookin'
  | 'mechanic' | 'utility' | 'nurse' | 'student' | 'skater' | 'cruiser' | 'jogger' | 'office'
  | 'barber' | 'mailCarrier' | 'busDriver' | 'gardener' | 'fisher' | 'choir' | 'bandMember' | 'guard'
  | 'tourist' | 'artist' | 'courier' | 'hooper' | 'producer' | 'auntie' | 'uncle' | 'kid' | 'police';
export const ARCHES: Arch[] = ['churchLady', 'deacon', 'bluesFan', 'tigersFan', 'bealePlayer', 'pitmaster', 'porchElder', 'jookin', 'mechanic', 'utility', 'nurse', 'student', 'skater', 'cruiser', 'jogger', 'office',
  'barber', 'mailCarrier', 'busDriver', 'gardener', 'fisher', 'choir', 'bandMember', 'guard', 'tourist', 'artist', 'courier', 'hooper', 'producer', 'auntie', 'uncle', 'kid'];

// jacket (zip front), coat (long, with a skirt to mid-thigh) and gilet (a sleeveless outer layer over a shirt) came with
// the district cast (cast.ts)
export type Top = 'bandcoat' | 'tee' | 'hoodie' | 'jersey' | 'button' | 'coverall' | 'scrubs' | 'dress' | 'tank' | 'cardigan' | 'suit' | 'vest' | 'blouse' | 'jacket' | 'coat' | 'gilet';
export type Bottom = 'jeans' | 'slacks' | 'shorts' | 'sweats' | 'scrubs' | 'leggings' | 'skirt' | 'none';
export type Hair = 'fade' | 'afro' | 'braids' | 'bun' | 'bald' | 'locs' | 'waves' | 'puff' | 'short';
export type Hat = 'straw' | 'bucket' | 'shako' | 'bonnet' | 'sunday' | 'fedora' | 'cap' | 'flatcap' | 'hard' | 'beanie' | 'durag' | 'band' | 'helmet' | 'visor' | null;
export type Extra = 'satchel' | 'rod' | 'camera' | 'box' | 'ball' | 'stole' | 'paint' | 'smock' | 'badge' | 'apron' | 'backpack' | 'guitar' | 'cane' | 'glasses' | 'shades' | 'beard' | 'mustache' | 'goatee' | 'board' | 'chain' | 'hivis' | 'purse' | 'gray'
  // the district cast's props: a bag on the arm, a case in the hand, a long-handled tool, papers, a cup, something
  // pushed on wheels (cart, stroller, bin, wheelchair), a folding chair, a watering can, a whistle, a headset, a scarf
  | 'tote' | 'case' | 'tool' | 'clipboard' | 'cup' | 'roller' | 'chair' | 'can' | 'whistle' | 'headset' | 'scarf';
export interface Spec {
  sleeveC?: string; apronC?: string;
  fem: boolean; build: 'thin' | 'avg' | 'heavy'; age: 'kid' | 'young' | 'adult' | 'elder';
  top: Top; topC: string; print?: string; printC?: string; bottom: Bottom; botC: string; shoeC: string;
  hair: Hair; hairC?: string; hat: Hat; hatC?: string; extras: Extra[];
}

// mostly Black Memphis, deep to light brown, with some lighter folks in the mix
const SKINS = ['#2e1b10', '#3b2416', '#4e2f1b', '#4e2f1b', '#5e3a22', '#5e3a22', '#6b4226', '#6b4226', '#7a4a2a', '#8d5a35', '#8d5a35', '#a86a40', '#c89070', '#e0b48e'];
const pick = <T>(r: () => number, a: T[]) => a[Math.floor(r() * a.length)];

// each type, with a little variety drawn from the seed
function spec(a: Arch, r: () => number): Spec {
  const v = <T>(...xs: T[]) => pick(r, xs);
  switch (a) {
    case 'churchLady': { const c = v('#6a2a8a', '#c8326e', '#e8e2d0', '#2a6ab0', '#d8a020'); return { fem: true, build: v('avg', 'heavy'), age: v('adult', 'elder'), top: 'dress', topC: c, bottom: 'none', botC: c, shoeC: v('#1a1a1a', c), hair: 'short', hat: 'sunday', hatC: c, extras: r() < 0.5 ? ['glasses', 'purse'] : ['purse'] }; }
    case 'deacon': return { fem: false, build: v('avg', 'heavy'), age: v('adult', 'elder'), top: 'suit', topC: v('#22222a', '#3a2a22', '#2a3550'), bottom: 'slacks', botC: '#22222a', shoeC: '#141414', hair: v('short', 'bald'), hat: v('fedora', null), hatC: '#2a2a2a', extras: r() < 0.5 ? ['mustache', 'gray'] : ['glasses'] };
    case 'bluesFan': return { fem: r() < 0.3, build: v('avg', 'heavy', 'thin'), age: v('young', 'adult'), top: 'jersey', topC: v('#12173f', '#5d76a9'), print: String(v(9, 1, 0, 12, 22, 32)), printC: v('#f5b112', '#bed4e9', '#ffffff'), bottom: v('shorts', 'jeans'), botC: v('#2a3a5a', '#1a1a22'), shoeC: v('#f0f0f0', '#12173f'), hair: v('fade', 'locs', 'braids'), hat: v('cap', null), hatC: '#12173f', extras: v<Extra[]>(['chain'], []) };
    case 'tigersFan': return { fem: r() < 0.6, build: v('avg', 'thin'), age: 'young', top: 'hoodie', topC: v('#0d3182', '#1c4fa8'), print: 'MEMPHIS', printC: '#a8b0ba', bottom: 'jeans', botC: '#3a4c6e', shoeC: '#f0f0f0', hair: v('puff', 'braids', 'fade'), hat: null, extras: [] };
    case 'bealePlayer': return { fem: false, build: 'avg', age: v('adult', 'elder'), top: 'vest', topC: v('#3a1a1a', '#1a2a3a', '#4a3a1a'), bottom: 'slacks', botC: '#1a1a20', shoeC: v('#d8d0c0', '#141414'), hair: 'short', hat: 'fedora', hatC: v('#2a2a2a', '#8a6a3a'), extras: ['guitar', v<Extra>('goatee', 'gray', 'shades')] };
    case 'pitmaster': return { fem: r() < 0.25, build: 'heavy', age: 'adult', top: 'tee', topC: v('#1a1a1a', '#7a1a1a'), print: v('SMOKE', 'BBQ', ''), printC: '#e8a030', bottom: 'jeans', botC: '#2a3a5a', shoeC: '#2a2a2a', hair: v('bald', 'fade'), hat: v('cap', null), hatC: '#7a1a1a', extras: ['apron', v<Extra>('beard', 'mustache')] };
    case 'porchElder': return { fem: r() < 0.4, build: v('avg', 'thin'), age: 'elder', top: 'cardigan', topC: v('#7a6a4a', '#5a3a2a', '#4a5a4a'), bottom: 'slacks', botC: v('#4a4a4a', '#5a4a3a'), shoeC: '#2a1a12', hair: 'short', hat: v('flatcap', null), hatC: '#5a4a3a', extras: ['cane', 'glasses', 'gray'] };
    case 'jookin': return { fem: false, build: 'thin', age: 'young', top: 'tank', topC: v('#f0f0f0', '#e04040', '#1a1a1a'), bottom: 'sweats', botC: v('#1a1a1a', '#5a5a62', '#2a4a8a'), shoeC: v('#e03030', '#f5c542', '#30b0e0'), hair: v('fade', 'waves'), hat: v('durag', 'band', null), hatC: v('#1a1a1a', '#c02020'), extras: v<Extra[]>(['chain'], []) };
    case 'mechanic': return { fem: r() < 0.2, build: v('avg', 'heavy'), age: 'adult', top: 'coverall', topC: v('#2a3a5a', '#4a4a50', '#5a2a1a'), bottom: 'none', botC: '#2a3a5a', shoeC: '#2a1a12', hair: v('fade', 'short'), hat: v('cap', null), hatC: '#c03020', extras: v<Extra[]>(['goatee'], []) };
    case 'utility': return { fem: r() < 0.25, build: v('avg', 'heavy'), age: 'adult', top: 'tee', topC: '#5a5a62', bottom: 'jeans', botC: '#3a4c6e', shoeC: '#5a3a1a', hair: 'short', hat: 'hard', hatC: v('#f0f0f0', '#f5c542'), extras: ['hivis'] };
    case 'nurse': return { fem: r() < 0.75, build: v('avg', 'thin', 'heavy'), age: 'adult', top: 'scrubs', topC: v('#2a8a8a', '#3a5ab0', '#8a3a8a'), bottom: 'scrubs', botC: '', shoeC: '#f0f0f0', hair: v('bun', 'braids', 'short'), hat: null, extras: [] };
    case 'student': return { fem: r() < 0.5, build: v('thin', 'avg'), age: 'young', top: v('hoodie', 'tee'), topC: v('#6a6a72', '#2a2a2a', '#8a2a2a', '#e8e2d0'), print: v('901', 'BLUFF CITY', 'M-TOWN', ''), printC: '#f0f0f0', bottom: v('jeans', 'sweats'), botC: v('#3a4c6e', '#2a2a2a'), shoeC: '#f0f0f0', hair: v('puff', 'braids', 'fade', 'locs', 'afro'), hat: null, extras: ['backpack'] };
    case 'skater': return { fem: r() < 0.25, build: 'thin', age: 'young', top: 'tee', topC: v('#e8e2d0', '#2a5a3a', '#e07030'), print: v('901', ''), printC: '#1a1a1a', bottom: v('shorts', 'jeans'), botC: v('#6a5a3a', '#1a1a1a'), shoeC: '#2a2a2a', hair: v('locs', 'short', 'afro'), hat: v('beanie', null), hatC: '#c03030', extras: ['board'] };
    case 'cruiser': return { fem: false, build: v('avg', 'heavy'), age: v('adult', 'elder'), top: 'button', topC: v('#6a1a2a', '#e8e2d0', '#2a4a7a', '#c8a050'), bottom: 'slacks', botC: v('#e8e2d0', '#1a1a1a'), shoeC: v('#f0f0f0', '#5a2a1a'), hair: 'waves', hat: v('fedora', null), hatC: '#e8e2d0', extras: ['shades', 'chain', v<Extra>('mustache', 'goatee')] };
    case 'jogger': return { fem: r() < 0.6, build: 'thin', age: v('young', 'adult'), top: 'tank', topC: v('#f5c542', '#e04080', '#30b0e0'), bottom: v('leggings', 'shorts'), botC: '#1a1a1a', shoeC: v('#f0f0f0', '#e04040'), hair: v('bun', 'fade', 'braids'), hat: 'band', hatC: '#f0f0f0', extras: [] };
    case 'office': return { fem: r() < 0.6, build: v('avg', 'thin'), age: 'adult', top: v('blouse', 'button'), topC: v('#e8e2d0', '#a8c8e8', '#e8b8c8'), bottom: v('skirt', 'slacks'), botC: v('#2a2a32', '#5a4a3a'), shoeC: '#1a1a1a', hair: v('braids', 'bun', 'short', 'fade'), hat: null, extras: v<Extra[]>(['glasses'], []) };
    case 'barber': return { fem: r() < 0.3, build: v('avg', 'heavy'), age: 'adult', top: 'button', topC: '#ecece6', bottom: 'slacks', botC: '#1a1a1a', shoeC: '#141414', hair: v('fade', 'waves', 'bald'), hat: null, extras: ['smock', v<Extra>('goatee', 'beard', 'mustache')] };
    case 'mailCarrier': return { fem: r() < 0.5, build: v('avg', 'thin', 'heavy'), age: v('adult', 'elder'), top: 'button', topC: '#9ab4cc', bottom: v('shorts', 'slacks'), botC: '#2a3550', shoeC: '#141414', hair: v('short', 'braids', 'fade'), hat: v('straw', 'cap'), hatC: v('#d8c890', '#2a3550'), extras: ['satchel'] };
    case 'busDriver': return { fem: r() < 0.4, build: v('avg', 'heavy'), age: v('adult', 'elder'), top: 'button', topC: '#5a6a80', bottom: 'slacks', botC: '#2a2a32', shoeC: '#141414', hair: v('short', 'fade', 'bun'), hat: v('cap', null), hatC: '#2a2a32', extras: ['badge', v<Extra>('glasses', 'mustache')] };
    case 'gardener': return { fem: r() < 0.6, build: v('avg', 'heavy'), age: 'elder', top: v('tee', 'button'), topC: v('#c87878', '#e8d8a0', '#7a9a6a'), bottom: 'jeans', botC: '#4a5a7a', shoeC: '#3a2a1a', hair: 'short', hat: 'straw', hatC: '#d8c48a', extras: ['gray', 'apron'] };
    case 'fisher': return { fem: r() < 0.2, build: v('avg', 'heavy'), age: v('adult', 'elder'), top: 'vest', topC: v('#6a6a3a', '#5a4a2a'), bottom: 'jeans', botC: '#3a4c6e', shoeC: '#3a2a1a', hair: 'short', hat: 'bucket', hatC: v('#8a8a5a', '#d8c890'), extras: ['rod', v<Extra>('beard', 'gray', 'mustache')] };
    case 'choir': { const c = v('#6a1a2a', '#2a1a5a', '#1a4a3a'); return { fem: r() < 0.6, build: v('avg', 'heavy'), age: v('young', 'adult', 'elder'), top: 'dress', topC: c, bottom: 'none', botC: c, shoeC: '#141414', hair: v('short', 'bun', 'fade'), hat: null, extras: ['stole'] }; }
    case 'bandMember': { const c = v('#1a2a6a', '#6a1a2a', '#1a5a3a'); return { fem: r() < 0.4, build: v('thin', 'avg'), age: 'young', top: 'bandcoat', topC: c, bottom: 'slacks', botC: c, shoeC: '#f0f0f0', hair: v('fade', 'braids'), hat: 'shako', hatC: c, extras: [] }; }
    case 'guard': return { fem: r() < 0.3, build: v('avg', 'heavy'), age: 'adult', top: 'button', topC: '#1e1e24', print: 'SECURITY', printC: '#e8e8e8', bottom: 'slacks', botC: '#1a1a20', shoeC: '#0e0e0e', hair: v('fade', 'bald', 'short'), hat: v('cap', null), hatC: '#1a1a20', extras: ['badge'] };
    // the Bluff City Patrol: navy uniform shirt with POLICE across it, navy slacks, a duty cap and the badge. Only the
    // patrol wears it (heat.ts, the cruisers), so nobody else on the street ever looks like the law
    case 'police': return { fem: r() < 0.3, build: v('avg', 'heavy', 'thin'), age: 'adult', top: 'button', topC: '#1d2f66', print: 'POLICE', printC: '#f5c542', bottom: 'slacks', botC: '#141a2e', shoeC: '#0e0e0e', hair: v('fade', 'bald', 'short', 'bun'), hat: 'cap', hatC: '#141a2e', extras: ['badge', v<Extra>('shades', 'mustache', 'glasses')] };
    case 'tourist': return { fem: r() < 0.5, build: v('avg', 'heavy'), age: v('adult', 'elder'), top: 'tee', topC: v('#e85a8a', '#4ac0c0', '#f5c542', '#ffffff'), print: v('I ♥ 901', 'BLUES', 'RIVER CITY'), printC: '#1a1a1a', bottom: 'shorts', botC: v('#c8b890', '#5a7a9a'), shoeC: '#f0f0f0', hair: v('short', 'bun'), hat: v('straw', 'bucket', 'cap'), hatC: v('#d8c48a', '#f0f0f0'), extras: ['camera', 'shades'] };
    case 'artist': return { fem: r() < 0.5, build: 'thin', age: v('young', 'adult'), top: v('tee', 'coverall'), topC: v('#e8e2d0', '#3a4a5a', '#a87a4a'), bottom: v('jeans', 'none'), botC: '#3a4c6e', shoeC: v('#2a2a2a', '#e8e2d0'), hair: v('locs', 'afro', 'puff', 'bun'), hat: v('beanie', null), hatC: v('#c8a030', '#2a6a5a'), extras: ['paint', v<Extra>('glasses', 'goatee')] };
    case 'courier': return { fem: r() < 0.3, build: v('avg', 'thin'), age: v('young', 'adult'), top: 'tee', topC: v('#6a4a2a', '#3a3a3a'), print: v('HAUL-IT', 'BLUFF BOX', ''), printC: '#f5c542', bottom: 'shorts', botC: '#4a3a2a', shoeC: '#1a1a1a', hair: v('fade', 'locs'), hat: v('cap', null), hatC: '#6a4a2a', extras: ['box'] };
    case 'hooper': return { fem: r() < 0.25, build: v('thin', 'avg'), age: 'young', top: 'jersey', topC: v('#f0f0f0', '#c02020', '#1a1a1a'), print: String(v(0, 2, 3, 11, 23, 35)), printC: v('#1a1a1a', '#f5c542', '#f0f0f0'), bottom: 'shorts', botC: v('#1a1a1a', '#c02020', '#f0f0f0'), shoeC: v('#f0f0f0', '#e03030', '#1a1a1a'), hair: v('fade', 'braids', 'locs'), hat: v('band', null), hatC: '#f0f0f0', extras: ['ball'] };
    case 'producer': return { fem: r() < 0.3, build: v('avg', 'heavy'), age: v('young', 'adult'), top: 'hoodie', topC: v('#1a1a1a', '#5a2a6a', '#2a2a3a'), print: v('NORTH MEM', 'SOUTH MEM', '38114', ''), printC: v('#e8c040', '#f0f0f0'), bottom: 'jeans', botC: '#1a1a22', shoeC: v('#f0f0f0', '#1a1a1a'), hair: v('locs', 'fade', 'waves'), hat: v('cap', 'durag', null), hatC: '#1a1a1a', extras: ['chain', 'shades'] };
    case 'auntie': return { fem: true, build: v('avg', 'heavy'), age: 'adult', top: v('tee', 'tank'), topC: v('#e85a8a', '#8a5ac8', '#f0f0f0', '#e8a040'), bottom: v('leggings', 'sweats'), botC: v('#1a1a1a', '#5a5a62', '#8a2a4a'), shoeC: v('#e8b8c8', '#f0f0f0'), hair: v('braids', 'short'), hat: v('bonnet', null), hatC: v('#c83a8a', '#5a3ac8', '#e8c040'), extras: v<Extra[]>(['purse'], []) };
    case 'uncle': return { fem: false, build: 'heavy', age: v('adult', 'elder'), top: v('tank', 'button'), topC: v('#f0f0f0', '#c8a050', '#5a8a5a'), bottom: 'shorts', botC: v('#6a5a3a', '#3a4c6e', '#2a2a2a'), shoeC: v('#f0f0f0', '#2a1a12'), hair: v('bald', 'short'), hat: v('flatcap', 'bucket', null), hatC: v('#f0f0f0', '#5a4a3a'), extras: [v<Extra>('mustache', 'beard', 'goatee'), v<Extra>('gray', 'shades')] };
    case 'kid': return { fem: r() < 0.5, build: v('thin', 'avg'), age: 'kid', top: v('tee', 'hoodie', 'jersey'), topC: v('#e04040', '#30b0e0', '#f5c542', '#5ac85a', '#e85a8a'), print: v('901', '7', '1', ''), printC: '#f0f0f0', bottom: v('shorts', 'jeans', 'sweats'), botC: v('#2a3a5a', '#1a1a1a', '#5a5a62'), shoeC: v('#f0f0f0', '#e03030', '#30b0e0'), hair: v('puff', 'braids', 'fade', 'afro'), hat: null, extras: v<Extra[]>(['backpack'], [], ['ball']) };
  }
}

// ---- painting helpers
function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; }
function tex(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; return t; }
function shadeHex(hex: string, k: number) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }
function grain(g: CanvasRenderingContext2D, w: number, h: number, r: () => number, amt = 0.08) {
  // fabric/skin grain, the painted-photo feel
  const im = g.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 255 * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
}
// a cylinder wrap: u 0 = back, 0.25 = right side, 0.5 = front, 0.75 = left side. Sides fall into shadow, like a painted ped.
function sideShade(g: CanvasRenderingContext2D, w: number, h: number, k = 0.35) {
  const gr = g.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, `rgba(0,0,0,${k * 0.6})`); gr.addColorStop(0.25, `rgba(0,0,0,${k})`); gr.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  gr.addColorStop(0.75, `rgba(0,0,0,${k})`); gr.addColorStop(1, `rgba(0,0,0,${k * 0.6})`);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
function folds(g: CanvasRenderingContext2D, w: number, h: number, r: () => number, n: number, vertical = true) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, l = 10 + r() * 30;
    g.strokeStyle = r() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.10)'; g.lineWidth = 1 + r() * 2;
    g.beginPath(); g.moveTo(x, y);
    if (vertical) g.quadraticCurveTo(x + (r() - 0.5) * 10, y + l / 2, x + (r() - 0.5) * 6, y + l); else g.quadraticCurveTo(x + l / 2, y + (r() - 0.5) * 8, x + l, y + (r() - 0.5) * 4);
    g.stroke();
  }
}

function paintTop(s: Spec, skin: string, r: () => number) {
  const W = 256, H = 128; const [c, g] = canvas(W, H);
  g.fillStyle = s.topC; g.fillRect(0, 0, W, H);
  const cx = W / 2;
  if (s.top === 'tank' || s.top === 'dress' || s.top === 'blouse') {
    // bare shoulders and neckline
    g.fillStyle = skin;
    if (s.top === 'tank') { g.fillRect(0, 0, W, 10); g.beginPath(); g.ellipse(cx, 6, 26, 22, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(0, 6, 22, 16, 0, 0, Math.PI * 2); g.ellipse(W, 6, 22, 16, 0, 0, Math.PI * 2); g.fill(); }
    else { g.beginPath(); g.ellipse(cx, 0, 20, 16, 0, 0, Math.PI * 2); g.fill(); }
  } else if (s.top === 'button' || s.top === 'suit' || s.top === 'coverall' || s.top === 'cardigan' || s.top === 'vest') {
    // collar, placket, buttons
    if (s.top === 'suit' || s.top === 'vest') {
      g.fillStyle = s.top === 'vest' ? '#e8e2d0' : '#e8e8ea'; g.beginPath(); g.moveTo(cx - 18, 0); g.lineTo(cx, 46); g.lineTo(cx + 18, 0); g.fill();
      g.fillStyle = s.top === 'vest' ? '#1a1a1a' : '#8a1a1a'; g.fillRect(cx - 3, 4, 6, 40); // tie
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 22, 0); g.lineTo(cx - 4, 60); g.moveTo(cx + 22, 0); g.lineTo(cx + 4, 60); g.stroke();
    } else {
      g.fillStyle = shadeHex(s.topC, 0.75); g.beginPath(); g.moveTo(cx - 20, 0); g.lineTo(cx - 4, 16); g.lineTo(cx, 8); g.lineTo(cx + 4, 16); g.lineTo(cx + 20, 0); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, 8); g.lineTo(cx, H); g.stroke();
      g.fillStyle = s.top === 'coverall' ? '#c8c8c8' : '#f0ece0'; for (let y = 20; y < H - 8; y += 18) { g.beginPath(); g.arc(cx + 4, y, 2, 0, Math.PI * 2); g.fill(); }
      if (s.top === 'coverall') { g.fillStyle = '#f0f0f0'; g.fillRect(cx + 16, 24, 26, 12); g.fillStyle = '#c03020'; g.font = 'bold 9px sans-serif'; g.fillText(pick(r, ['RAY', 'DEE', 'JUNE', 'BOOK', 'T.J.']), cx + 18, 34); }
      if (s.top === 'cardigan') { g.fillStyle = '#e8e2d0'; g.beginPath(); g.moveTo(cx - 14, 0); g.lineTo(cx, 36); g.lineTo(cx + 14, 0); g.fill(); }
    }
  } else if (s.top === 'jacket' || s.top === 'coat' || s.top === 'gilet') {
    // a zip or button front, a turned collar, two pockets; a coat gets lapels and a belt line
    g.fillStyle = shadeHex(s.topC, 0.7); g.beginPath(); g.moveTo(cx - 24, 0); g.lineTo(cx - 6, 18); g.lineTo(cx, 6); g.lineTo(cx + 6, 18); g.lineTo(cx + 24, 0); g.fill();
    if (s.top === 'gilet') { g.fillStyle = s.sleeveC ?? '#e8e2d0'; g.beginPath(); g.ellipse(cx, 0, 12, 8, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = s.top === 'coat' ? 'rgba(0,0,0,0.4)' : '#c8c8cc'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, 8); g.lineTo(cx, H); g.stroke();
    if (s.top === 'coat') { g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 24, 0); g.lineTo(cx - 3, 54); g.moveTo(cx + 24, 0); g.lineTo(cx + 3, 54); g.stroke(); g.fillStyle = shadeHex(s.topC, 0.6); g.fillRect(0, 96, W, 6); }
    else { g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2; g.strokeRect(cx - 44, 74, 26, 22); g.strokeRect(cx + 18, 74, 26, 22); }
    if (s.top === 'gilet') { g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1.5; for (let y = 20; y < H; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }
  } else if (s.top === 'hoodie') {
    g.fillStyle = shadeHex(s.topC, 0.7); g.beginPath(); g.ellipse(cx, 0, 30, 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = shadeHex(s.topC, 0.82); g.fillRect(cx - 30, 78, 60, 26); // the pocket
    g.strokeStyle = '#e8e8e8'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 8, 6); g.lineTo(cx - 9, 30); g.moveTo(cx + 8, 6); g.lineTo(cx + 9, 30); g.stroke();
  } else if (s.top === 'jersey') {
    g.fillStyle = s.printC!; g.fillRect(0, 0, W, 5); g.beginPath(); g.moveTo(cx - 20, 0); g.lineTo(cx, 22); g.lineTo(cx + 20, 0); g.fill();
    g.fillStyle = skin; g.beginPath(); g.moveTo(cx - 15, 0); g.lineTo(cx, 16); g.lineTo(cx + 15, 0); g.fill();
    g.fillStyle = s.printC!; g.fillRect(W * 0.2, 0, 3, H); g.fillRect(W * 0.8, 0, 3, H); // side piping
  } else if (s.top === 'scrubs') {
    g.fillStyle = shadeHex(s.topC, 0.75); g.beginPath(); g.moveTo(cx - 16, 0); g.lineTo(cx, 26); g.lineTo(cx + 16, 0); g.fill();
    g.fillStyle = skin; g.beginPath(); g.moveTo(cx - 12, 0); g.lineTo(cx, 20); g.lineTo(cx + 12, 0); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.strokeRect(cx + 14, 40, 22, 18);
  } else {
    g.fillStyle = shadeHex(s.topC, 0.75); g.beginPath(); g.ellipse(cx, 0, 18, 10, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = skin; g.beginPath(); g.ellipse(cx, 0, 14, 7, 0, 0, Math.PI * 2); g.fill();
  }
  if (s.top === 'bandcoat') {
    // marching band coat: gold braid across the chest, white cross belts, a stand-up collar
    g.fillStyle = '#e8c040'; for (let y = 22; y < 90; y += 14) g.fillRect(cx - 26, y, 52, 3);
    g.fillRect(cx - 2, 0, 4, H); g.fillRect(0, H - 10, W, 4);
    g.fillStyle = '#f0f0f0'; g.save(); g.translate(cx, H / 2); g.rotate(0.6); g.fillRect(-4, -70, 8, 140); g.rotate(-1.2); g.fillRect(-4, -70, 8, 140); g.restore();
    g.fillStyle = shadeHex(s.topC, 0.6); g.fillRect(0, 0, W, 7);
  }
  if (s.extras.includes('stole')) { g.fillStyle = '#e8c040'; g.fillRect(cx - 22, 0, 12, H); g.fillRect(cx + 10, 0, 12, H); }
  if (s.extras.includes('smock')) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 0, W, 6); g.fillStyle = '#2a2a2a'; g.font = 'bold 9px sans-serif'; g.textAlign = 'left'; g.fillText(pick(r, ['FRESH CUTS', 'CLEAN LINES', 'SHARP']), cx + 10, 30); }
  if (s.extras.includes('badge')) { g.fillStyle = '#d8b040'; g.beginPath(); g.moveTo(cx - 30, 22); g.lineTo(cx - 20, 22); g.lineTo(cx - 20, 32); g.lineTo(cx - 25, 37); g.lineTo(cx - 30, 32); g.fill(); }
  if (s.extras.includes('paint')) { for (let i = 0; i < 26; i++) { g.fillStyle = pick(r, ['#e04040', '#30b0e0', '#f5c542', '#5ac85a', '#e85a8a', '#f0f0f0']); g.beginPath(); g.arc(r() * W, r() * H, 1.5 + r() * 4, 0, Math.PI * 2); g.fill(); } }
  if (s.print) {
    g.fillStyle = s.printC ?? '#f0f0f0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const big = s.top === 'jersey';
    g.font = `bold ${big ? 40 : s.print.length > 6 ? 13 : 18}px Impact, 'Arial Black', sans-serif`;
    if (big) { g.font = 'bold 11px Impact, sans-serif'; g.fillText('MEMPHIS', cx, 30); g.font = 'bold 40px Impact, sans-serif'; g.fillText(s.print, cx, 64); g.fillText(s.print, 0 + 6, 60); g.fillText(s.print, W - 6, 60); }
    else g.fillText(s.print, cx, s.top === 'hoodie' ? 52 : 48);
  }
  if (s.extras.includes('hivis')) {
    g.fillStyle = '#d8f020'; g.fillRect(cx - 50, 0, 32, H); g.fillRect(cx + 18, 0, 32, H); g.fillRect(cx - 50, 50, 100, 30); g.fillRect(0, 0, 40, H); g.fillRect(W - 40, 0, 40, H);
    g.fillStyle = '#c8c8c8'; g.fillRect(cx - 50, 58, 100, 6); g.fillRect(cx - 50, 70, 100, 6); g.fillRect(0, 58, 40, 6); g.fillRect(W - 40, 58, 40, 6); g.fillRect(0, 70, 40, 6); g.fillRect(W - 40, 70, 40, 6);
  }
  if (s.extras.includes('apron')) {
    g.fillStyle = s.apronC ?? '#e8e0d0'; g.fillRect(cx - 34, 30, 68, H - 30);
    g.fillStyle = 'rgba(120,50,20,0.35)'; for (let i = 0; i < 10; i++) { g.beginPath(); g.ellipse(cx - 30 + r() * 60, 50 + r() * 70, 2 + r() * 5, 1 + r() * 3, r(), 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = s.apronC ?? '#e8e0d0'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 30, 30); g.lineTo(cx - 20, 0); g.moveTo(cx + 30, 30); g.lineTo(cx + 20, 0); g.stroke();
  }
  if (s.extras.includes('scarf')) { g.fillStyle = pick(r, ['#e04080', '#f5c542', '#30b0e0', '#c83a3a', '#e8e2d0']); g.fillRect(0, 0, W, 12); g.fillRect(cx + 4, 0, 14, 58); }
  if (s.extras.includes('whistle')) { g.strokeStyle = '#d43a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 18, 0); g.lineTo(cx - 2, 40); g.lineTo(cx + 18, 0); g.stroke(); g.fillStyle = '#c8c8d0'; g.fillRect(cx - 5, 38, 9, 7); }
  if (s.extras.includes('chain')) { g.strokeStyle = '#e8c040'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, 2, 20, 0.2, Math.PI - 0.2); g.stroke(); }
  folds(g, W, H, r, 14);
  sideShade(g, W, H, 0.16);
  // hem shadow
  const hg = g.createLinearGradient(0, H - 14, 0, H); hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = hg; g.fillRect(0, H - 14, W, 14);
  grain(g, W, H, r, 0.07);
  return c;
}

function paintCloth(color: string, r: () => number, kind: 'denim' | 'plain' | 'sleeve' | 'stripe' = 'plain', stripe?: string) {
  const W = 64, H = 128; const [c, g] = canvas(W, H);
  g.fillStyle = color; g.fillRect(0, 0, W, H);
  if (kind === 'denim') { g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(W * 0.42, 0, W * 0.16, H); g.strokeStyle = '#c89040'; g.lineWidth = 1; g.beginPath(); g.moveTo(W * 0.24, 0); g.lineTo(W * 0.24, H); g.stroke(); }
  if (kind === 'stripe' && stripe) { g.fillStyle = stripe; g.fillRect(W * 0.2, 0, 4, H); g.fillRect(W * 0.8 - 4, 0, 4, H); }
  folds(g, W, H, r, 10, kind !== 'sleeve');
  sideShade(g, W, H, 0.12);
  grain(g, W, H, r, kind === 'denim' ? 0.12 : 0.06);
  return c;
}

// the face: painted on the head's wrap, front in the middle
// ---- the face, painted on the head's wrap (front in the middle, crown at the top, chin at the bottom)
function paintFace(g: CanvasRenderingContext2D, s: Spec, skin: string, r: () => number) {
  const W = 256, H = 128, cx = W / 2;
  g.fillStyle = skin; g.fillRect(0, 0, W, H);
  // soft modeling: lit cheeks and forehead, darker temples, jaw and under the chin
  const sh = g.createRadialGradient(cx, 56, 8, cx, 60, 64); sh.addColorStop(0, 'rgba(255,240,225,0.13)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.22)');
  g.fillStyle = sh; g.fillRect(0, 0, W, H);
  const jaw = g.createLinearGradient(0, 96, 0, H); jaw.addColorStop(0, 'rgba(0,0,0,0)'); jaw.addColorStop(1, 'rgba(0,0,0,0.28)'); g.fillStyle = jaw; g.fillRect(0, 96, W, 32);
  for (const d of [-1, 1]) { const ck = g.createRadialGradient(cx + d * 24, 74, 1, cx + d * 24, 74, 16); ck.addColorStop(0, s.fem ? 'rgba(190,70,60,0.16)' : 'rgba(255,230,210,0.08)'); ck.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = ck; g.fillRect(cx + d * 24 - 16, 58, 32, 32); }
  const eyeY = 58, sp = 16;
  // brows
  const gray = s.extras.includes('gray');
  g.strokeStyle = gray ? '#b8b4ac' : '#14100c'; g.lineCap = 'round';
  for (const d of [-1, 1]) {
    g.lineWidth = s.fem ? 3 : 4.2;
    g.beginPath(); g.moveTo(cx + d * (sp - 10), eyeY - 10); g.quadraticCurveTo(cx + d * (sp + 1), eyeY - 15, cx + d * (sp + 11), eyeY - 9.5); g.stroke();
  }
  // eyes: a shadowed socket, the white, an iris with a catchlight, an upper lid line and lashes
  for (const d of [-1, 1]) {
    const ex = cx + d * sp;
    const so = g.createRadialGradient(ex, eyeY, 2, ex, eyeY, 12); so.addColorStop(0, 'rgba(0,0,0,0.25)'); so.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = so; g.fillRect(ex - 12, eyeY - 12, 24, 24);
    g.fillStyle = '#efe9df'; g.beginPath(); g.moveTo(ex - 7.5, eyeY); g.quadraticCurveTo(ex, eyeY - 5.5, ex + 7.5, eyeY); g.quadraticCurveTo(ex, eyeY + 4, ex - 7.5, eyeY); g.fill();
    g.fillStyle = pick(r, ['#3a2210', '#2a1a10', '#4a2c14']); g.beginPath(); g.arc(ex + d * 0.4, eyeY - 0.4, 3.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0a0806'; g.beginPath(); g.arc(ex + d * 0.4, eyeY - 0.4, 1.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(ex + 0.6, eyeY - 2.4, 1.4, 1.4);
    g.strokeStyle = 'rgba(10,6,4,0.85)'; g.lineWidth = s.fem ? 2.2 : 1.6; g.beginPath(); g.moveTo(ex - 8, eyeY + 0.5); g.quadraticCurveTo(ex, eyeY - 6.5, ex + 8.5, eyeY); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(ex - 6, eyeY - 6); g.quadraticCurveTo(ex, eyeY - 9, ex + 7, eyeY - 5); g.stroke();
    if (s.age === 'elder') { g.beginPath(); g.moveTo(ex - 5, eyeY + 5); g.quadraticCurveTo(ex, eyeY + 7.5, ex + 5, eyeY + 5); g.stroke(); g.beginPath(); g.moveTo(ex + d * 9, eyeY - 1); g.lineTo(ex + d * 12, eyeY - 3); g.moveTo(ex + d * 9, eyeY + 1.5); g.lineTo(ex + d * 12, eyeY + 2.5); g.stroke(); }
  }
  if (s.age === 'elder') { g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1.6; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(cx + d * 9, eyeY + 18); g.quadraticCurveTo(cx + d * 16, eyeY + 28, cx + d * 14, eyeY + 36); g.stroke(); } g.beginPath(); g.moveTo(cx - 12, eyeY - 22); g.lineTo(cx + 12, eyeY - 22); g.moveTo(cx - 10, eyeY - 26); g.lineTo(cx + 10, eyeY - 26); g.stroke(); }
  // nose: a lit bridge, shaded sides and a broad tip with nostrils (the shape itself is a little wedge on the head)
  const nb = eyeY + 19;
  g.fillStyle = shadeHex(skin, 0.8);
  g.beginPath(); g.moveTo(cx - 3, eyeY + 2); g.quadraticCurveTo(cx - 10, nb - 2, cx - 10, nb + 1); g.lineTo(cx + 10, nb + 1); g.quadraticCurveTo(cx + 10, nb - 2, cx + 3, eyeY + 2); g.fill();
  g.fillStyle = 'rgba(255,235,215,0.16)'; g.fillRect(cx - 1.5, eyeY + 1, 3, 13);
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.ellipse(cx - 4.5, nb, 2.6, 1.5, -0.2, 0, Math.PI * 2); g.ellipse(cx + 4.5, nb, 2.6, 1.5, 0.2, 0, Math.PI * 2); g.fill();
  // mouth: upper and lower lips, a dark line between, a little highlight
  const mY = eyeY + 31, mw = s.fem ? 10 : 11;
  const lip = s.fem ? pick(r, ['#7a2a30', '#8a3a3a', '#5a2224', '#a04a4a']) : shadeHex(skin, 0.62);
  g.fillStyle = lip;
  g.beginPath(); g.moveTo(cx - mw, mY); g.quadraticCurveTo(cx - 4, mY - 4.5, cx, mY - 2.5); g.quadraticCurveTo(cx + 4, mY - 4.5, cx + mw, mY); g.closePath(); g.fill();
  g.fillStyle = shadeHex(lip, s.fem ? 1.15 : 1.1); g.beginPath(); g.moveTo(cx - mw + 1, mY); g.quadraticCurveTo(cx, mY + 6, cx + mw - 1, mY); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(20,6,4,0.75)'; g.lineWidth = 1.4; const smile = r() < 0.55 ? 2 : 0;
  g.beginPath(); g.moveTo(cx - mw, mY - smile * 0.5); g.quadraticCurveTo(cx, mY + smile, cx + mw, mY - smile * 0.5); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(cx - 3, mY + 2, 6, 1.5);
  // facial hair
  const fh = gray ? '#a8a49c' : '#14100c';
  g.fillStyle = fh;
  if (s.extras.includes('mustache') || s.extras.includes('goatee') || s.extras.includes('beard')) { g.beginPath(); g.moveTo(cx - mw - 2, mY + 1); g.quadraticCurveTo(cx - 6, mY - 9, cx, mY - 5); g.quadraticCurveTo(cx + 6, mY - 9, cx + mw + 2, mY + 1); g.quadraticCurveTo(cx, mY - 3, cx - mw - 2, mY + 1); g.fill(); }
  if (s.extras.includes('goatee')) { g.beginPath(); g.ellipse(cx, mY + 11, 7, 6, 0, 0, Math.PI * 2); g.fill(); }
  if (s.extras.includes('beard')) {
    g.globalAlpha = 0.9; g.beginPath(); g.moveTo(cx - 44, eyeY + 8); g.quadraticCurveTo(cx - 40, H - 4, cx, H); g.quadraticCurveTo(cx + 40, H - 4, cx + 44, eyeY + 8);
    g.lineTo(cx + 26, eyeY + 20); g.quadraticCurveTo(cx + 18, mY + 6, cx, mY + 6); g.quadraticCurveTo(cx - 18, mY + 6, cx - 26, eyeY + 20); g.fill(); g.globalAlpha = 1;
  } else if (!s.fem && s.age !== 'kid' && r() < 0.4) {
    // a little stubble shadow
    g.fillStyle = 'rgba(0,0,0,0.1)'; g.beginPath(); g.ellipse(cx, mY + 8, 28, 16, 0, 0, Math.PI * 2); g.fill();
  }
  // hair painted on the scalp: the hairline at the front, all round the back and sides, sideburns
  const hc = s.hairC ?? (gray ? '#a8a49c' : '#14100c');
  if (s.hair !== 'bald') {
    g.fillStyle = hc;
    const low = s.hair === 'fade' ? 40 : s.hair === 'braids' || s.hair === 'locs' || s.hair === 'bun' ? 66 : 54, line = s.hair === 'fade' ? 30 : 32;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, low);
    g.lineTo(cx + 64, low - 2); g.lineTo(cx + 46, eyeY - 4); g.lineTo(cx + 40, line + 4); g.quadraticCurveTo(cx + 26, line - 6, cx, line - 2); g.quadraticCurveTo(cx - 26, line - 6, cx - 40, line + 4);
    g.lineTo(cx - 46, eyeY - 4); g.lineTo(cx - 64, low - 2); g.lineTo(0, low); g.closePath(); g.fill();
    // strands and sheen
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;
    for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * (line - 2); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y + 3 + r() * 5); g.stroke(); }
    if (s.hair === 'waves') { g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = 1.5; for (let y = 4; y < line; y += 6) { g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + Math.sin(x * 0.4) * 2); g.stroke(); } }
    if (s.hair === 'fade') { const fg = g.createLinearGradient(0, low - 12, 0, low); fg.addColorStop(0, hc); fg.addColorStop(1, skin); g.fillStyle = fg; g.fillRect(0, low - 12, cx - 46, 12); g.fillRect(cx + 46, low - 12, W - cx - 46, 12); }
  }
  // ears' shadows on the sides
  g.fillStyle = 'rgba(0,0,0,0.18)'; for (const x of [cx - 64, cx + 64]) { g.beginPath(); g.ellipse(x, eyeY + 4, 6, 12, 0, 0, Math.PI * 2); g.fill(); }
  grain(g, W, H, r, 0.035);
}

// ---- building a person
// Every body part is a loft: rings of (height, half width, front depth, back depth) joined into a smooth tube, its wrap
// mapped onto a region of the person's own painted texture (u 0 = back, 0.5 = front). All the parts of one person draw
// as a single rigidly skinned mesh with one material: the hips, thighs, shins, upper arms and forearms are bones, so the
// knees and elbows bend, and the whole person is one draw call.
type Ring = [y: number, w: number, f: number, b: number, cx?: number, cz?: number];
type Rect = [number, number, number, number];
const AW = 512, AH = 256;
const R_TOP: Rect = [0, 0, 256, 128], R_FACE: Rect = [0, 128, 256, 128], R_SLEEVE: Rect = [256, 0, 64, 128], R_LEGS: Rect = [320, 0, 64, 128], R_SKIRT: Rect = [384, 0, 64, 128], R_SHOE: Rect = [448, 0, 64, 64];

function loft(rings: Ring[], seg: number, rect: Rect, v0 = 0, v1 = 1, pw = 2, capTop = false, capBot = false) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const e = 2 / pw, sp = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), e);
  const yT = rings[0][0], yB = rings[rings.length - 1][0];
  const U = (u: number) => (rect[0] + 0.5 + u * (rect[2] - 1)) / AW, V = (t: number) => 1 - (rect[1] + 0.5 + (v0 + t * (v1 - v0)) * (rect[3] - 1)) / AH;
  for (const [y, w, f, b, cx = 0, cz = 0] of rings) {
    const t = yT === yB ? 0 : (yT - y) / (yT - yB);
    for (let j = 0; j <= seg; j++) {
      const u = j / seg, th = Math.PI + u * Math.PI * 2, s = Math.sin(th), c = Math.cos(th);
      pos.push(cx + sp(s) * w, y, cz + sp(c) * (c > 0 ? f : b)); uv.push(U(u), V(t));
    }
  }
  const row = seg + 1;
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * row + j, b = a + row; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const cap = (ri: number, top: boolean) => {
    const [y, , , , cx = 0, cz = 0] = rings[ri]; const c = pos.length / 3; pos.push(cx, y, cz); uv.push(U(0.5), V(top ? 0 : 1));
    for (let j = 0; j < seg; j++) { const a = ri * row + j; if (top) idx.push(c, a, a + 1); else idx.push(c, a + 1, a); }
  };
  if (capTop) cap(0, true);
  if (capBot) cap(rings.length - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  // the seam: the first and last column are the same points, so give them the same normal
  const n = g.attributes.normal;
  for (let i = 0; i < rings.length; i++) { const a = i * row, b = a + seg; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return g;
}

const BONES = ['body', 'legL', 'kneeL', 'legR', 'kneeR', 'armL', 'elbowL', 'armR', 'elbowR', 'head'] as const;
type BoneName = typeof BONES[number];
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

// knees and elbows follow the hips and shoulders: a leg swung far forward is a seated leg, so the knee folds
function autoKnee(o: THREE.Object3D) {
  const up = o.updateMatrix.bind(o);
  o.updateMatrix = () => { const t = o.parent!.rotation.x; o.rotation.x = t < -0.7 ? Math.min(1.75, -t * 1.08) : (o.userData.k ?? 0.04); up(); };
}
function autoElbow(o: THREE.Object3D) {
  const up = o.updateMatrix.bind(o);
  o.updateMatrix = () => { const t = o.parent!.rotation.x; o.rotation.x = o.userData.f ?? (t < -0.45 ? -0.4 : (o.userData.e ?? -0.12)); up(); }; // f: a bend a reaction holds
}

// a district cast member's look (cast.ts): the clothes and props are set, the person wearing them varies with the seed
export type Look = Pick<Spec, 'top' | 'topC' | 'bottom' | 'botC' | 'shoeC' | 'extras'> & Partial<Pick<Spec, 'hat' | 'hatC' | 'sleeveC' | 'apronC' | 'age' | 'build' | 'fem' | 'print' | 'printC'>>;
function wearer(L: Look, r: () => number): Spec {
  const v = <T>(...xs: T[]) => pick(r, xs);
  const fem = L.fem ?? r() < 0.5, age = L.age ?? v<Spec['age']>('young', 'adult', 'adult', 'adult', 'elder');
  const extras = [...L.extras];
  if (!fem && age !== 'young' && r() < 0.4) extras.push(v<Extra>('mustache', 'goatee', 'beard'));
  if (age === 'elder' && r() < 0.7) extras.push('gray');
  return {
    ...L, fem, age, build: L.build ?? v<Spec['build']>('thin', 'avg', 'avg', 'heavy'), hat: L.hat ?? null, extras,
    hair: fem ? v<Hair>('braids', 'bun', 'puff', 'short', 'locs', 'afro') : v<Hair>('fade', 'short', 'waves', 'locs', 'bald', 'afro'),
  };
}

// set by main.ts once the rigged bodies are in (humans.ts makeHuman); null keeps these classic people
let humanMaker: ((l: { s: Spec; skin: string; seed: number; arch: string }) => Rig | null) | null = null;
export function setHumanMaker(f: typeof humanMaker) { humanMaker = f; }
export function makeClassic(arch: Arch | string, seed: number, skinOverride?: string, ov: { top?: string; pants?: string; cap?: string | null; apron?: boolean; ride?: boolean; outfit?: Look } = {}): Rig {
  let st = (seed * 2654435761) >>> 0 || 1;
  const r = () => { st ^= st << 13; st >>>= 0; st ^= st >> 17; st ^= st << 5; st >>>= 0; return st / 4294967296; };
  for (let i = 0; i < 6; i++) r(); // nearby seeds start out alike: stir first
  const s = ov.outfit ? wearer(ov.outfit, r) : spec(arch as Arch, r);
  // colors asked for by the game (a vendor's cap, a fan's shirt, an officer's uniform) win over the type's own
  if (ov.top) { s.topC = ov.top; if (s.top === 'dress') { s.top = 'tee'; s.bottom = 'jeans'; s.botC = '#2f4a7a'; } }
  if (ov.pants) { s.botC = ov.pants; if (s.bottom === 'none' && s.top !== 'coverall') s.bottom = 'slacks'; }
  if (ov.cap) { s.hat = 'cap'; s.hatC = ov.cap; } else if (ov.cap === null && s.hat === 'cap') s.hat = null;
  // riding it, not carrying it: the board in the hand goes under the feet instead (main.ts)
  if (ov.ride) s.extras = s.extras.filter((e) => e !== 'board');
  if (ov.apron && !s.extras.includes('apron')) s.extras = [...s.extras, 'apron'];
  const skin = skinOverride ?? pick(r, SKINS);
  // the 2027 street people (humans.ts) wear the same look on a real body, once they've loaded
  if (humanMaker) { const h = humanMaker({ s, skin, seed, arch: String(arch) }); if (h) return h; }
  const fat = s.build === 'heavy' ? 1.22 : s.build === 'thin' ? 0.9 : 1;
  const tall = (s.fem ? 0.95 : 1) * (s.age === 'elder' ? 0.97 : 1) * (0.96 + r() * 0.08);
  const fem = s.fem, heavy = s.build === 'heavy';

  // ---- the texture: every region painted into one canvas
  const [atlas, A] = canvas(AW, AH);
  const swatch = new Map<string, [number, number]>();
  let swN = 0;
  const sw = (hex: string): [number, number] => {
    let p = swatch.get(hex);
    if (!p) {
      const i = swN++, x = 256 + (i % 16) * 16, y = 128 + Math.floor(i / 16) * 16;
      A.fillStyle = hex; A.fillRect(x, y, 16, 16);
      p = [(x + 8) / AW, 1 - (y + 8) / AH]; swatch.set(hex, p);
    }
    return p;
  };
  A.drawImage(paintTop(s, skin, r), R_TOP[0], R_TOP[1]);
  const shortSleeve = ['tee', 'jersey', 'scrubs', 'blouse', 'dress', 'vest'].includes(s.top), bare = s.top === 'tank' || s.top === 'jersey';
  {
    // sleeves: the upper arm is the top half, the forearm the bottom half
    const c = paintCloth(s.top === 'vest' || s.top === 'gilet' ? s.sleeveC ?? '#e8e2d0' : s.topC, r, 'sleeve');
    A.drawImage(c, R_SLEEVE[0], R_SLEEVE[1]);
    if (bare || shortSleeve) { A.fillStyle = skin; A.fillRect(R_SLEEVE[0], R_SLEEVE[1] + (bare ? 0 : 34), 64, 128 - (bare ? 0 : 34)); }
    else { A.fillStyle = 'rgba(0,0,0,0.25)'; A.fillRect(R_SLEEVE[0], R_SLEEVE[1] + 120, 64, 8); }
  }
  const dress = s.top === 'dress', skirt = s.bottom === 'skirt', cover = s.top === 'coverall';
  const legC = cover ? s.topC : s.bottom === 'scrubs' ? s.topC : s.botC;
  {
    // legs: hips 0 to 0.18, thighs to 0.58, shins to 1
    A.drawImage(paintCloth(legC, r, s.bottom === 'jeans' ? 'denim' : s.bottom === 'sweats' ? 'stripe' : 'plain', '#e8e8e8'), R_LEGS[0], R_LEGS[1]);
    const L = R_LEGS;
    if (dress || skirt || (s.bottom === 'none' && !cover)) { A.fillStyle = skin; A.fillRect(L[0], L[1] + 23, 64, 105); }
    else if (s.bottom === 'shorts') { A.fillStyle = skin; A.fillRect(L[0], L[1] + 64, 64, 64); A.fillStyle = 'rgba(0,0,0,0.3)'; A.fillRect(L[0], L[1] + 60, 64, 4); }
    else { A.fillStyle = 'rgba(0,0,0,0.3)'; A.fillRect(L[0], L[1] + 122, 64, 6); }
    if (!dress && !skirt && s.bottom !== 'none') { A.fillStyle = 'rgba(0,0,0,0.35)'; A.fillRect(L[0], L[1] + 2, 64, 3); } // the belt line
  }
  const coat = s.top === 'coat';
  if (dress || skirt || coat) A.drawImage(paintCloth(dress || coat ? s.topC : s.botC, r), R_SKIRT[0], R_SKIRT[1]);
  {
    // shoes: the upper, laces on top, a stitched line, a pale sole along the bottom
    const [x, y] = R_SHOE; A.fillStyle = s.shoeC; A.fillRect(x, y, 64, 64);
    A.fillStyle = 'rgba(255,255,255,0.12)'; A.fillRect(x + 24, y, 16, 64);
    A.strokeStyle = 'rgba(0,0,0,0.35)'; A.lineWidth = 1; for (let i = 0; i < 4; i++) { A.beginPath(); A.moveTo(x + 26, y + 26 + i * 6); A.lineTo(x + 38, y + 29 + i * 6); A.stroke(); }
    A.fillStyle = s.shoeC === '#f0f0f0' ? '#d0d0d0' : '#ece8de'; A.fillRect(x, y, 6, 64); A.fillRect(x + 58, y, 6, 64);
  }
  {
    const fc = document.createElement('canvas'); fc.width = 256; fc.height = 128;
    paintFace(fc.getContext('2d')!, s, skin, r);
    A.drawImage(fc, R_FACE[0], R_FACE[1]);
  }

  // ---- the skeleton (rest pose: standing, facing +z)
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const bone: Record<BoneName, THREE.Object3D> = {} as Record<BoneName, THREE.Object3D>;
  bone.body = body;
  for (const n of BONES) if (n !== 'body') { const b = new THREE.Bone(); b.name = n; bone[n] = b; }
  const HIP = 0.93 * tall, SH = 1.44 * tall, NECK = SH + 0.07;
  const shW = (fem ? 0.185 : 0.215) * (heavy ? 1.1 : fat < 1 ? 0.94 : 1), hipW = (fem ? 0.172 : 0.158) * fat;
  const hx = (fem ? 0.088 : 0.092) * Math.sqrt(fat);
  const thighL = HIP - 0.04 - (0.1 + 0.03) /* knee */;
  const kneeY = 0.5 * tall, shinL = kneeY - 0.095;
  bone.legL.position.set(hx, HIP - 0.04, 0); bone.legR.position.set(-hx, HIP - 0.04, 0);
  for (const k of [bone.kneeL, bone.kneeR]) { k.position.set(0, kneeY - (HIP - 0.04), 0); autoKnee(k); }
  void thighL;
  const armLen = 0.6 * tall, upLen = armLen * 0.47;
  bone.armL.position.set(shW - 0.035, SH - 0.035, 0); bone.armR.position.set(-shW + 0.035, SH - 0.035, 0);
  bone.armL.rotation.z = 0.07; bone.armR.rotation.z = -0.07; bone.armL.userData.rz = 0.07; bone.armR.userData.rz = -0.07;
  for (const e of [bone.elbowL, bone.elbowR]) { e.position.set(0, -upLen, 0); autoElbow(e); }
  const hk = s.age === 'kid' ? 1.22 : 1.04, hy = NECK + 0.12 * hk;
  bone.head.position.set(0, hy, 0);
  body.add(bone.legL, bone.legR, bone.armL, bone.armR, bone.head);
  bone.legL.add(bone.kneeL); bone.legR.add(bone.kneeR); bone.armL.add(bone.elbowL); bone.armR.add(bone.elbowR);
  root.updateMatrixWorld(true);

  // ---- the parts, each in its bone's own space
  const parts: Record<BoneName, THREE.BufferGeometry[]> = Object.fromEntries(BONES.map((n) => [n, []])) as unknown as Record<BoneName, THREE.BufferGeometry[]>;
  const flat = (g: THREE.BufferGeometry, hex: string) => { const [u, v] = sw(hex); const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u, v); return g; };
  const put = (b: BoneName, g: THREE.BufferGeometry, hex: string | null, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    if (hex) flat(g, hex);
    g.applyMatrix4(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)));
    parts[b].push(g);
  };
  const seg = 12;
  // torso: neck base, the slope of the shoulders, chest, waist, down to the top of the hips
  const chestF = (fem ? 0.125 : 0.11) * (heavy ? 1.15 : 1), bellyF = (heavy ? 0.135 : fem ? 0.085 : 0.09) * fat;
  const waistW = (fem ? 0.13 : 0.15) * fat * (heavy ? 1.08 : 1);
  const torso: Ring[] = [
    [NECK, 0.062, 0.058, 0.06], [SH + 0.045, 0.135, 0.075, 0.075], [SH - 0.005, shW * 0.95, 0.095, 0.095], [SH - 0.09, shW * 0.97, chestF, 0.1],
    [SH - 0.2, shW * 0.86, chestF * (fem ? 0.82 : 0.95), 0.09], [SH - 0.33, waistW, bellyF, 0.085], [HIP + 0.03, hipW, 0.092 * fat, 0.1 * fat],
  ];
  put('body', loft(torso, seg, R_TOP, 0, 1, 2.3), null);
  const pelvisRect = dress ? R_SKIRT : R_LEGS;
  put('body', loft([[HIP + 0.03, hipW, 0.092 * fat, 0.1 * fat], [HIP - 0.04, hipW * 0.98, 0.09 * fat, 0.105 * fat], [HIP - 0.1, hipW * 0.62, 0.07 * fat, 0.075 * fat]], seg, pelvisRect, 0, 0.18, 2.2, false, true), null);
  // skirts and dresses flare down over the thighs
  if (dress || skirt) put('body', loft([[HIP + 0.04, hipW * 1.02, 0.095 * fat, 0.105 * fat], [HIP - 0.12, hipW * 1.22, 0.12 * fat, 0.13 * fat], [HIP - (dress ? 0.42 : 0.36), hipW * 1.45, 0.16 * fat, 0.17 * fat]], seg, R_SKIRT), null);
  // a long coat's skirt, open enough for the legs to swing under it
  else if (coat) put('body', loft([[HIP + 0.05, hipW * 1.06, 0.1 * fat, 0.11 * fat], [HIP - 0.12, hipW * 1.24, 0.13 * fat, 0.14 * fat], [HIP - 0.34, hipW * 1.4, 0.15 * fat, 0.17 * fat]], seg, R_SKIRT), null);
  // neck
  const nk = (heavy ? 1.2 : 1) * (fem ? 0.9 : 1);
  put('body', loft([[hy - 0.04, 0.05 * nk, 0.05 * nk, 0.052 * nk], [NECK - 0.01, 0.058 * nk, 0.056 * nk, 0.06 * nk]], 8, R_FACE, 0.98, 1), skin);
  // head: chin, jaw, mouth, cheekbones, eyes, brow, forehead, crown. Mapped onto the painted face.
  const jw = fem ? 0.9 : 1, H0 = 0.13, H1 = -0.115;
  const head: Ring[] = [
    [H0 + 0.003, 0.012, 0.01, 0.014, 0, -0.01], [0.122, 0.045, 0.04, 0.058, 0, -0.01], [0.098, 0.068, 0.068, 0.087, 0, -0.008], [0.06, 0.079, 0.088, 0.1], [0.025, 0.08, 0.094, 0.1],
    [-0.01, 0.078, 0.097, 0.095], [-0.045, 0.072 * jw, 0.096, 0.082], [-0.075, 0.062 * jw, 0.09, 0.062], [-0.097, 0.045 * jw, 0.078, 0.045, 0, 0.004], [H1, 0.022, 0.05, 0.02, 0, 0.012],
  ];
  const headG = loft(head, 16, R_FACE, 0, 1, 2.2, true, true);
  put('head', headG, null, 0, 0, 0, 0, 0, 0, hk, hk, hk);
  // the nose and ears, a touch of shape the paint can't give
  {
    const n = new THREE.BufferGeometry();
    const P = [0, 0.022, 0.094, -0.017, -0.022, 0.093, 0.017, -0.022, 0.093, 0, -0.016, 0.118];
    n.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); n.setIndex([0, 1, 3, 0, 3, 2, 1, 2, 3]);
    n.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(8).fill(0), 2));
    const nn = n.toNonIndexed(); nn.computeVertexNormals();
    put('head', nn, shadeHex(skin, 0.95), 0, 0, 0, 0, 0, 0, hk, hk, hk);
    for (const d of [-1, 1]) put('head', new THREE.SphereGeometry(0.026, 6, 5), shadeHex(skin, 0.9), d * 0.079 * hk, 0.005 * hk, -0.005, 0, d * 0.3, 0, 0.35 * hk, hk, 0.62 * hk);
  }
  const hairC = s.hairC ?? (s.extras.includes('gray') ? '#a8a49c' : '#14100c');
  const H = (b: BoneName, g: THREE.BufferGeometry, hex: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => put(b, g, hex, x * hk, y * hk, z * hk, rx, ry, rz, sx * hk, sy * hk, sz * hk);
  // hair with volume: a shell over the scalp for short cuts, shapes for the rest (the hairline itself is painted)
  if (s.hair === 'short' || s.hair === 'waves' || s.hair === 'braids' || s.hair === 'locs' || s.hair === 'bun' || s.hair === 'puff') {
    const shell = head.slice(0, 5).map(([y, w, f, b, cx, cz]) => [y + 0.006, w + 0.007, f * 0.9 + 0.004, b + 0.009, cx, cz] as Ring);
    H('head', loft(shell, 14, R_FACE, 0, 0.3, 2.2, true), hairC, 0, 0, 0);
  }
  if (s.hair === 'afro' || s.hair === 'puff') H('head', new THREE.IcosahedronGeometry(s.hair === 'afro' ? 0.14 : 0.075, 2), hairC, 0, s.hair === 'afro' ? 0.06 : 0.13, s.hair === 'afro' ? -0.02 : -0.04, 0, 0, 0, 1, 0.92, 1);
  if (s.hair === 'bun') H('head', new THREE.IcosahedronGeometry(0.048, 1), hairC, 0, 0.1, -0.09);
  if (s.hair === 'locs' || s.hair === 'braids') {
    const l = s.hair === 'locs' ? 0.2 : 0.26;
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * 0.5 + (i / 10) * Math.PI;
      H('head', new THREE.CylinderGeometry(0.014, 0.011, l, 5).translate(0, -l / 2, 0), hairC, Math.cos(a) * 0.085, 0.07, -Math.abs(Math.sin(a)) * 0.085 - 0.01, 0.12 + Math.abs(Math.cos(a)) * -0.05, 0, Math.cos(a) * 0.15);
    }
  }
  // hats
  const hatC = s.hatC ?? '#2a2a2a';
  const cyl = (rt: number, rb: number, h: number, n = 14, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open);
  if (s.hat === 'sunday') {
    H('head', cyl(0.27, 0.27, 0.012, 20), hatC, 0, 0.085, 0, -0.12);
    H('head', cyl(0.1, 0.118, 0.11, 16), hatC, 0, 0.135, 0);
    H('head', cyl(0.12, 0.12, 0.025, 16), shadeHex(hatC, 0.6), 0, 0.095, 0);
    H('head', new THREE.IcosahedronGeometry(0.045, 1), pick(r, ['#f0f0f0', '#f5c542', '#e04080']), 0.11, 0.12, 0.04);
  } else if (s.hat === 'fedora') {
    H('head', cyl(0.17, 0.17, 0.012, 18), hatC, 0, 0.088, 0, -0.05);
    H('head', cyl(0.09, 0.112, 0.11, 14), hatC, 0, 0.145, 0);
    H('head', cyl(0.114, 0.114, 0.022, 14), '#1a1a1a', 0, 0.104, 0);
  } else if (s.hat === 'cap' || s.hat === 'flatcap') {
    H('head', new THREE.SphereGeometry(0.106, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), hatC, 0, 0.05, -0.004, 0, 0, 0, 0.98, s.hat === 'flatcap' ? 0.5 : 0.78, 1.04);
    H('head', new THREE.CylinderGeometry(0.09, 0.09, 0.012, 14, 1, false, -Math.PI / 2, Math.PI), hatC, 0, 0.055, 0.075, 0.14, 0, 0, 0.95, 1, 0.75);
  } else if (s.hat === 'hard') {
    H('head', new THREE.SphereGeometry(0.118, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), hatC, 0, 0.055, 0, 0, 0, 0, 1, 0.9, 1.08);
    H('head', cyl(0.135, 0.14, 0.012, 16), hatC, 0, 0.058, 0.015, 0, 0, 0, 1, 1, 1.15);
  } else if (s.hat === 'beanie' || s.hat === 'durag') {
    H('head', new THREE.SphereGeometry(0.106, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), hatC, 0, s.hat === 'beanie' ? 0.04 : 0.045, -0.004, 0, 0, 0, 0.98, s.hat === 'beanie' ? 1.12 : 0.9, 1.04);
    if (s.hat === 'beanie') H('head', cyl(0.108, 0.108, 0.035, 14), shadeHex(hatC, 0.8), 0, 0.045, -0.004, 0, 0, 0, 1, 1, 1.06);
    else H('head', cyl(0.03, 0.015, 0.18, 5).translate(0, -0.09, 0), hatC, 0, 0.04, -0.1, 0.3);
  } else if (s.hat === 'band') {
    H('head', cyl(0.092, 0.092, 0.03, 14, true), s.hatC!, 0, 0.065, 0.005, 0, 0, 0, 1, 1, 1.12);
  } else if (s.hat === 'straw') {
    H('head', cyl(0.24, 0.25, 0.014, 20), hatC, 0, 0.085, 0);
    H('head', cyl(0.096, 0.11, 0.08, 16), hatC, 0, 0.125, 0);
    H('head', cyl(0.112, 0.112, 0.02, 16), pick(r, ['#8a2a2a', '#2a3a6a', '#1a1a1a']), 0, 0.1, 0);
  } else if (s.hat === 'bucket') {
    H('head', cyl(0.095, 0.118, 0.1, 14), hatC, 0, 0.115, 0);
    H('head', cyl(0.122, 0.18, 0.05, 16, true), hatC, 0, 0.055, 0);
  } else if (s.hat === 'shako') {
    H('head', cyl(0.12, 0.11, 0.22, 14), hatC, 0, 0.16, 0);
    H('head', cyl(0.122, 0.122, 0.025, 14), '#e8c040', 0, 0.26, 0);
    H('head', new THREE.CylinderGeometry(0.1, 0.1, 0.012, 12, 1, false, -Math.PI / 2, Math.PI), '#0a0a0a', 0, 0.06, 0.06, 0.1);
    H('head', new THREE.ConeGeometry(0.04, 0.2, 8), pick(r, ['#f0f0f0', '#e8c040', '#e04040']), 0, 0.36, 0.02, Math.PI);
  } else if (s.hat === 'helmet') {
    // a bike or skate helmet: a long, low shell with dark vents and a little peak
    H('head', new THREE.SphereGeometry(0.124, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), hatC, 0, 0.05, -0.01, 0, 0, 0, 1.02, 0.86, 1.16);
    for (const d of [-1, 0, 1]) H('head', new THREE.BoxGeometry(0.018, 0.012, 0.16), '#1a1a1a', d * 0.045, 0.155 - Math.abs(d) * 0.02, -0.01);
    H('head', new THREE.BoxGeometry(0.15, 0.01, 0.05), shadeHex(hatC, 0.6), 0, 0.07, 0.125, 0.25);
  } else if (s.hat === 'visor') {
    H('head', cyl(0.104, 0.104, 0.035, 14, true), hatC, 0, 0.07, 0.005, 0, 0, 0, 1, 1, 1.1);
    H('head', new THREE.CylinderGeometry(0.095, 0.095, 0.01, 14, 1, false, -Math.PI / 2, Math.PI), hatC, 0, 0.058, 0.08, 0.12, 0, 0, 0.95, 1, 0.85);
  } else if (s.hat === 'bonnet') {
    H('head', new THREE.IcosahedronGeometry(0.13, 2), s.hatC!, 0, 0.065, -0.03, 0, 0, 0, 1, 0.85, 1.08);
  }
  if (s.extras.includes('glasses') || s.extras.includes('shades')) {
    const gc = s.extras.includes('shades') ? '#0a0a0a' : '#3a2a1a', sh = s.extras.includes('shades');
    for (const d of [-1, 1]) H('head', new THREE.BoxGeometry(0.036, sh ? 0.024 : 0.02, 0.006), gc, d * 0.031, 0.028, 0.1, 0, d * 0.25);
    H('head', new THREE.BoxGeometry(0.024, 0.005, 0.005), gc, 0, 0.034, 0.104);
    for (const d of [-1, 1]) H('head', new THREE.BoxGeometry(0.004, 0.005, 0.09), gc, d * 0.072, 0.032, 0.05);
  }

  // legs: thigh (hip to knee) and shin with a calf, then a shoe
  const lw = fat * (s.bottom === 'leggings' ? 0.92 : s.bottom === 'sweats' || s.bottom === 'jeans' ? 1.05 : 1) * (fem ? 1.04 : 1);
  const kneeD = HIP - 0.04 - kneeY;
  const thigh: Ring[] = [[0.035, 0.07 * lw, 0.07 * lw, 0.075 * lw], [0, 0.086 * lw, 0.083 * lw, 0.088 * lw], [-kneeD * 0.4, 0.074 * lw, 0.074 * lw, 0.07 * lw], [-kneeD * 0.8, 0.058 * lw, 0.058 * lw, 0.054 * lw], [-kneeD - 0.02, 0.05 * lw, 0.052 * lw, 0.048 * lw]];
  const loose = s.bottom === 'slacks' || s.bottom === 'jeans' || s.bottom === 'sweats' || s.bottom === 'scrubs' || cover ? 1.08 : 1;
  const shin: Ring[] = [[0.02, 0.05 * lw, 0.052 * lw, 0.05 * lw], [-shinL * 0.25, 0.05 * lw, 0.05 * lw, 0.062 * lw], [-shinL * 0.55, 0.043 * lw * loose, 0.042 * lw * loose, 0.048 * lw * loose], [-shinL * 0.9, 0.034 * loose, 0.034 * loose, 0.034 * loose], [-shinL - 0.01, 0.032 * loose, 0.032 * loose, 0.032 * loose]];
  for (const side of ['L', 'R'] as const) {
    put(side === 'L' ? 'legL' : 'legR', loft(thigh, 10, R_LEGS, 0.18, 0.58), null);
    const kb = side === 'L' ? 'kneeL' : 'kneeR';
    put(kb, loft(shin, 10, R_LEGS, 0.58, 1, 2, false, true), null);
    // the shoe: a loft from heel to toe (u 0.5 on top), a sole under it
    const fw = Math.min(1.1, fat) * (fem ? 0.9 : 1);
    const shoe = loft(([[-0.075, 0.03 * fw, 0.035, 0.012], [-0.055, 0.045 * fw, 0.06, 0.02], [0.0, 0.048 * fw, 0.065, 0.02], [0.07, 0.052 * fw, 0.045, 0.02], [0.13, 0.045 * fw, 0.032, 0.02], [0.165, 0.028 * fw, 0.02, 0.018, 0, -0.004]] as Ring[]).reverse(), 10, R_SHOE, 0, 1, 2.6, true, true);
    // the loft runs along y; turn it so it runs heel to toe along +z with u 0.5 facing up
    shoe.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2)); shoe.applyMatrix4(new THREE.Matrix4().makeScale(1, -1, 1));
    // a flip turned it inside out: put the winding back
    { const ix = shoe.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); } shoe.computeVertexNormals(); }
    put(kb, shoe, null, 0, -shinL - 0.03 + 0.018, 0.0);
    const sole = loft(([[-0.078, 0.034 * fw, 0.012, 0.012], [-0.05, 0.05 * fw, 0.012, 0.012], [0.07, 0.056 * fw, 0.012, 0.012], [0.135, 0.048 * fw, 0.012, 0.012], [0.172, 0.026 * fw, 0.01, 0.01]] as Ring[]).reverse(), 10, R_SHOE, 0, 1, 3, true, true);
    sole.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2)); sole.applyMatrix4(new THREE.Matrix4().makeScale(1, -1, 1));
    { const ix = sole.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); } sole.computeVertexNormals(); }
    put(kb, sole, s.shoeC === '#f0f0f0' ? '#cfcfcf' : '#ece6d8', 0, -shinL - 0.03 + 0.005, 0.0);
  }

  // arms: shoulder (deltoid) to elbow, forearm to wrist, a hand with a thumb
  const aw = fat * (fem ? 0.88 : 1) * (s.top === 'hoodie' || cover || s.top === 'suit' || s.top === 'jacket' || s.top === 'coat' ? 1.12 : 1);
  const foreL = armLen - upLen - 0.02;
  const upper: Ring[] = [[0.06, 0.03, 0.04, 0.04], [0.035, 0.058 * aw, 0.058 * aw, 0.06 * aw], [-0.02, 0.058 * aw, 0.055 * aw, 0.057 * aw], [-upLen * 0.5, 0.047 * aw, 0.05 * aw, 0.048 * aw], [-upLen - 0.015, 0.04 * aw, 0.04 * aw, 0.04 * aw]];
  const fore: Ring[] = [[0.015, 0.04 * aw, 0.04 * aw, 0.04 * aw], [-foreL * 0.25, 0.04 * aw, 0.045 * aw, 0.042 * aw], [-foreL * 0.75, 0.03 * aw, 0.03 * aw, 0.028 * aw], [-foreL, 0.024, 0.022 * aw, 0.02 * aw]];
  const hand: Ring[] = [[0.005, 0.016, 0.026, 0.024], [-0.035, 0.019, 0.04, 0.034], [-0.075, 0.016, 0.038, 0.03], [-0.1, 0.013, 0.03, 0.022], [-0.115, 0.008, 0.016, 0.012]];
  for (const side of [1, -1]) {
    const ab = side === 1 ? 'armL' : 'armR', eb = side === 1 ? 'elbowL' : 'elbowR';
    put(ab, loft(upper, 10, R_SLEEVE, 0, 0.5, 2, true), null);
    put(eb, loft(fore, 10, R_SLEEVE, 0.5, 1), null);
    put(eb, loft(hand, 8, R_FACE, 0.98, 1, 2.2, false, true), skin, 0, -foreL - 0.005, 0.005, 0.12, 0, 0);
    put(eb, new THREE.CapsuleGeometry(0.011, 0.035, 2, 6), shadeHex(skin, 0.95), -side * 0.008, -foreL - 0.035, 0.045, 0.5, 0, -side * 0.3);
  }

  // things people wear or carry
  if (s.extras.includes('backpack')) put('body', new THREE.BoxGeometry(0.28 * fat, 0.36, 0.13, 2, 2, 2), pick(r, ['#2a2a2a', '#8a2a2a', '#2a5a8a', '#4a6a3a']), 0, SH - 0.2, -0.15 * fat);
  if (s.extras.includes('guitar')) {
    const cc = '#1a1410';
    put('body', new THREE.CylinderGeometry(0.17, 0.17, 0.09, 14), cc, 0.05, HIP + 0.12, -0.2, Math.PI / 2, 0, 0.35, 1, 1, 1.3);
    put('body', new THREE.BoxGeometry(0.06, 0.5, 0.04), cc, -0.08, SH + 0.05, -0.2, 0, 0, 0.35);
  }
  if (s.extras.includes('purse')) put('elbowL', new THREE.BoxGeometry(0.18, 0.14, 0.07), pick(r, ['#1a1a1a', '#e8e2d0', '#8a3a2a']), 0.03, -foreL + 0.05, 0.05);
  if (s.extras.includes('cane')) put('elbowR', new THREE.CylinderGeometry(0.012, 0.012, 0.85, 5).translate(0, -0.425, 0), '#3a2412', 0, -foreL - 0.06, 0.05);
  if (s.extras.includes('satchel')) {
    put('body', new THREE.BoxGeometry(0.1, 0.26, 0.32), '#3a2a1a', -shW - 0.04, HIP + 0.02, 0);
    put('body', new THREE.BoxGeometry(0.04, 0.72, 0.01), '#2a1a10', 0, (SH + HIP) / 2 + 0.05, 0.12 * fat, 0, 0, 0.7);
  }
  if (s.extras.includes('rod')) put('elbowR', new THREE.CylinderGeometry(0.006, 0.012, 1.7, 4).translate(0, -0.85, 0), '#2a2a2a', 0, -foreL - 0.06, 0.04, Math.PI - 0.5);
  if (s.extras.includes('camera')) { put('body', new THREE.BoxGeometry(0.13, 0.08, 0.06), '#1a1a1a', 0, SH - 0.22, chestF + 0.04); put('body', new THREE.CylinderGeometry(0.025, 0.025, 0.04, 8), '#3a3a3a', 0, SH - 0.22, chestF + 0.08, Math.PI / 2); }
  if (s.extras.includes('box')) { put('body', new THREE.BoxGeometry(0.34, 0.26, 0.28), '#b08a5a', 0, HIP + 0.18, 0.28 * fat); bone.armL.rotation.x = bone.armR.rotation.x = -0.9; root.userData.hold = -0.9; }
  if (s.extras.includes('ball')) put('elbowR', new THREE.IcosahedronGeometry(0.12, 2), '#d86a20', 0, -foreL - 0.12, 0.05);
  if (s.extras.includes('headset')) { H('head', new THREE.TorusGeometry(0.105, 0.008, 4, 12, Math.PI), '#1a1a1a', 0, 0.02, 0, 0, Math.PI / 2, 0); H('head', new THREE.BoxGeometry(0.012, 0.012, 0.08), '#1a1a1a', 0.1, -0.03, 0.05, 0, 0.4); }
  const prop = () => pick(r, ['#a8946a', '#2a2a2a', '#3a5a8a', '#8a3a2a', '#4a6a3a', '#e8e2d0']);
  if (s.extras.includes('tote')) { put('elbowL', new THREE.BoxGeometry(0.07, 0.3, 0.3), prop(), 0, -foreL - 0.2, 0.02); put('elbowL', new THREE.BoxGeometry(0.02, 0.14, 0.02), '#2a2a2a', 0, -foreL - 0.02, 0.02); }
  if (s.extras.includes('case')) { put('elbowR', new THREE.BoxGeometry(0.09, 0.3, 0.42), pick(r, ['#1a1a1a', '#2a2a30', '#5a3a1a', '#a8a8b0']), 0, -foreL - 0.2, 0.02); put('elbowR', new THREE.BoxGeometry(0.025, 0.05, 0.12), '#141414', 0, -foreL - 0.03, 0.02); }
  if (s.extras.includes('tool')) { put('elbowR', new THREE.CylinderGeometry(0.014, 0.014, 1.25, 5).translate(0, -0.1, 0), '#8a6a44', 0, -foreL - 0.06, 0.06, 0.25); put('elbowR', new THREE.BoxGeometry(0.26, 0.08, 0.05), pick(r, ['#2a2a2a', '#c8a030', '#3a6a3a', '#e04040']), 0, -foreL - 0.06 - 0.68, 0.06 - 0.18); }
  if (s.extras.includes('clipboard')) put('elbowL', new THREE.BoxGeometry(0.02, 0.3, 0.22), pick(r, ['#c8a060', '#e8e2d0', '#2a2a2a', '#f0f0f0']), 0.01, -foreL - 0.1, 0.05);
  if (s.extras.includes('cup')) put('elbowR', new THREE.CylinderGeometry(0.035, 0.028, 0.12, 8), pick(r, ['#f0f0f0', '#2a2a2a', '#c8c8cc', '#a8784a']), 0, -foreL - 0.07, 0.06);
  if (s.extras.includes('can')) { put('elbowR', new THREE.BoxGeometry(0.12, 0.16, 0.2), '#3a8a5a', 0, -foreL - 0.16, 0.04); put('elbowR', new THREE.CylinderGeometry(0.01, 0.015, 0.22, 5), '#3a8a5a', 0, -foreL - 0.14, 0.2, -1.0); }
  if (s.extras.includes('chair')) { put('body', new THREE.BoxGeometry(0.05, 0.75, 0.42), pick(r, ['#2a5ab0', '#c83a3a', '#3a6a3a', '#2a2a2a']), shW + 0.07, HIP + 0.02, 0, 0, 0, -0.12); }
  if (s.extras.includes('roller')) {
    root.userData.hold = -0.75;
    // something pushed on wheels in front of them (a cart, a stroller, a bin, a wheelchair)
    const c = pick(r, ['#2a2a2a', '#3a5a8a', '#6a6a72', '#2a5a3a', '#8a2a2a']);
    put('body', new THREE.BoxGeometry(0.5, 0.5, 0.62), c, 0, 0.4, 0.72);
    put('body', new THREE.CylinderGeometry(0.014, 0.014, 0.5, 5), '#b8b8c0', 0, 0.98, 0.36, 0, 0, Math.PI / 2);
    for (const sx of [-1, 1]) put('body', new THREE.BoxGeometry(0.02, 0.5, 0.02), '#b8b8c0', sx * 0.22, 0.74, 0.4, -0.35);
    for (const [wx, wz] of [[-0.21, 0.48], [0.21, 0.48], [-0.21, 0.96], [0.21, 0.96]]) put('body', new THREE.CylinderGeometry(0.075, 0.075, 0.04, 10), '#141414', wx, 0.075, wz, 0, 0, Math.PI / 2);
  }
  if (s.extras.includes('board')) put('elbowR', new THREE.BoxGeometry(0.2, 0.78, 0.02), pick(r, ['#c03030', '#f5c542', '#1a1a1a', '#2a8a5a']), 0.02, -foreL + 0.12, -0.08);

  // ---- one skinned mesh: every part moved to the rest pose and tied to its bone
  const geos: THREE.BufferGeometry[] = [];
  const boneList = BONES.map((n) => bone[n]);
  BONES.forEach((n, bi) => {
    const w = bone[n].matrixWorld;
    for (const g0 of parts[n]) {
      const g = (g0.index ? g0.toNonIndexed() : g0);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(w);
      const c = g.attributes.position.count;
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(c * 4).fill(0).map((_, i) => (i % 4 === 0 ? bi : 0)), 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(c * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4));
      geos.push(g);
    }
  });
  const merged = mergeGeometries(geos, false)!;
  for (const g of geos) g.dispose();
  const t = new THREE.CanvasTexture(atlas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const mesh = new THREE.SkinnedMesh(merged, new THREE.MeshStandardMaterial({ map: t, roughness: 0.82, metalness: 0 }));
  mesh.castShadow = true; mesh.receiveShadow = true;
  root.add(mesh);
  // the skeleton's rest pose is the bones as they stand now (a box carrier's arms are already raised: bind them straight)
  const ax = bone.armL.rotation.x; bone.armL.rotation.x = bone.armR.rotation.x = 0; root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(boneList as THREE.Bone[]));
  bone.armL.rotation.x = bone.armR.rotation.x = ax;
  // bones swing parts outside the rest pose's bounds: cull against a sphere that holds any pose
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5);
  if (s.age === 'kid') body.scale.setScalar(0.64 + r() * 0.08);
  // who this is, for how they react when something happens to them (reactions.ts)
  root.userData.who = { arch, age: s.age, build: s.build, fem: s.fem, seed };
  // a bag or case in one hand keeps that arm from swinging much (animateWalk)
  if (s.extras.some((e) => e === 'tote' || e === 'clipboard')) root.userData.carryL = true;
  if (s.extras.some((e) => e === 'case' || e === 'tool' || e === 'can')) root.userData.carryR = true;
  root.userData.head = bone.head;
  return { root, body, armL: bone.armL, armR: bone.armR, legL: bone.legL, legR: bone.legR };
}
