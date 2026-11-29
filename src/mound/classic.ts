// People of Memphis in the classic early-2000s open-world look: grown-up proportions, low-poly faceted bodies and
// hand-painted textures for faces and clothes (painted here on canvases, so there are no image files). Every type is an
// original design: church ladies in Sunday hats, Beale Street players, pitmasters, porch elders, jookin dancers,
// mechanics, utility crews, nurses, students, skaters, cruisers and more.
//
// A classic person is a plain Rig (rigid parts on pivots), so animateWalk and the old poses move it directly.
import * as THREE from 'three';
import type { Rig } from './models';

export type Arch =
  | 'churchLady' | 'deacon' | 'bluesFan' | 'tigersFan' | 'bealePlayer' | 'pitmaster' | 'porchElder' | 'jookin'
  | 'mechanic' | 'utility' | 'nurse' | 'student' | 'skater' | 'cruiser' | 'jogger' | 'office'
  | 'barber' | 'mailCarrier' | 'busDriver' | 'gardener' | 'fisher' | 'choir' | 'bandMember' | 'guard'
  | 'tourist' | 'artist' | 'courier' | 'hooper' | 'producer' | 'auntie' | 'uncle' | 'kid';
export const ARCHES: Arch[] = ['churchLady', 'deacon', 'bluesFan', 'tigersFan', 'bealePlayer', 'pitmaster', 'porchElder', 'jookin', 'mechanic', 'utility', 'nurse', 'student', 'skater', 'cruiser', 'jogger', 'office',
  'barber', 'mailCarrier', 'busDriver', 'gardener', 'fisher', 'choir', 'bandMember', 'guard', 'tourist', 'artist', 'courier', 'hooper', 'producer', 'auntie', 'uncle', 'kid'];

type Top = 'bandcoat' | 'tee' | 'hoodie' | 'jersey' | 'button' | 'coverall' | 'scrubs' | 'dress' | 'tank' | 'cardigan' | 'suit' | 'vest' | 'blouse';
type Bottom = 'jeans' | 'slacks' | 'shorts' | 'sweats' | 'scrubs' | 'leggings' | 'skirt' | 'none';
type Hair = 'fade' | 'afro' | 'braids' | 'bun' | 'bald' | 'locs' | 'waves' | 'puff' | 'short';
type Hat = 'straw' | 'bucket' | 'shako' | 'bonnet' | 'sunday' | 'fedora' | 'cap' | 'flatcap' | 'hard' | 'beanie' | 'durag' | 'band' | null;
type Extra = 'satchel' | 'rod' | 'camera' | 'box' | 'ball' | 'stole' | 'paint' | 'smock' | 'badge' | 'apron' | 'backpack' | 'guitar' | 'cane' | 'glasses' | 'shades' | 'beard' | 'mustache' | 'goatee' | 'board' | 'chain' | 'hivis' | 'purse' | 'gray';
interface Spec {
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
function tex(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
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
    g.fillStyle = '#e8e0d0'; g.fillRect(cx - 34, 30, 68, H - 30);
    g.fillStyle = 'rgba(120,50,20,0.35)'; for (let i = 0; i < 10; i++) { g.beginPath(); g.ellipse(cx - 30 + r() * 60, 50 + r() * 70, 2 + r() * 5, 1 + r() * 3, r(), 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#e8e0d0'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 30, 30); g.lineTo(cx - 20, 0); g.moveTo(cx + 30, 30); g.lineTo(cx + 20, 0); g.stroke();
  }
  if (s.extras.includes('chain')) { g.strokeStyle = '#e8c040'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, 2, 20, 0.2, Math.PI - 0.2); g.stroke(); }
  folds(g, W, H, r, 26);
  sideShade(g, W, H);
  // hem shadow
  const hg = g.createLinearGradient(0, H - 14, 0, H); hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = hg; g.fillRect(0, H - 14, W, 14);
  grain(g, W, H, r, 0.07);
  return tex(c);
}

function paintCloth(color: string, r: () => number, kind: 'denim' | 'plain' | 'sleeve' | 'stripe' = 'plain', stripe?: string) {
  const W = 64, H = 128; const [c, g] = canvas(W, H);
  g.fillStyle = color; g.fillRect(0, 0, W, H);
  if (kind === 'denim') { g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(W * 0.42, 0, W * 0.16, H); g.strokeStyle = '#c89040'; g.lineWidth = 1; g.beginPath(); g.moveTo(W * 0.24, 0); g.lineTo(W * 0.24, H); g.stroke(); }
  if (kind === 'stripe' && stripe) { g.fillStyle = stripe; g.fillRect(W * 0.2, 0, 4, H); g.fillRect(W * 0.8 - 4, 0, 4, H); }
  folds(g, W, H, r, 10, kind !== 'sleeve');
  sideShade(g, W, H, 0.3);
  grain(g, W, H, r, kind === 'denim' ? 0.12 : 0.06);
  return tex(c);
}

// the face: painted on the head's wrap, front in the middle
function paintFace(s: Spec, skin: string, r: () => number) {
  const W = 128, H = 64; const [c, g] = canvas(W, H);
  g.fillStyle = skin; g.fillRect(0, 0, W, H);
  const cx = W / 2;
  // cheekbones and jaw shading, ears
  const sh = g.createRadialGradient(cx, 32, 4, cx, 32, 30); sh.addColorStop(0, 'rgba(255,255,255,0.10)'); sh.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = sh; g.fillRect(0, 0, W, H);
  g.fillStyle = shadeHex(skin, 0.8); g.beginPath(); g.ellipse(cx - 30, 32, 3, 6, 0, 0, Math.PI * 2); g.ellipse(cx + 30, 32, 3, 6, 0, 0, Math.PI * 2); g.fill();
  const eyeY = 29, sp = 8.5;
  // brows
  const browC = s.extras.includes('gray') ? '#b8b4ac' : '#14100c';
  g.strokeStyle = browC; g.lineWidth = 2.2;
  for (const d of [-1, 1]) { g.beginPath(); g.moveTo(cx + d * (sp - 5), eyeY - 5.5); g.quadraticCurveTo(cx + d * sp, eyeY - 7.5, cx + d * (sp + 5), eyeY - 5); g.stroke(); }
  // eyes: sockets, whites, irises
  for (const d of [-1, 1]) {
    g.fillStyle = shadeHex(skin, 0.75); g.beginPath(); g.ellipse(cx + d * sp, eyeY, 5.5, 3.2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ece6dc'; g.beginPath(); g.ellipse(cx + d * sp, eyeY, 3.6, 1.9, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(cx + d * sp, eyeY, 1.6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1; g.beginPath(); g.ellipse(cx + d * sp, eyeY - 0.4, 3.8, 2, 0, Math.PI, Math.PI * 2); g.stroke();
  }
  if (s.age === 'elder') { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(cx + d * 5, eyeY + 9); g.quadraticCurveTo(cx + d * 9, eyeY + 14, cx + d * 8, eyeY + 18); g.stroke(); } }
  // nose
  g.fillStyle = shadeHex(skin, 0.72); g.beginPath(); g.moveTo(cx - 1.5, eyeY + 1); g.lineTo(cx - 4.5, eyeY + 9); g.lineTo(cx + 4.5, eyeY + 9); g.lineTo(cx + 1.5, eyeY + 1); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(cx - 0.8, eyeY + 1, 1.6, 6);
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.ellipse(cx - 2.4, eyeY + 9, 1.3, 0.8, 0, 0, Math.PI * 2); g.ellipse(cx + 2.4, eyeY + 9, 1.3, 0.8, 0, 0, Math.PI * 2); g.fill();
  // mouth
  const mY = eyeY + 15;
  g.fillStyle = s.fem ? '#8a3a3a' : shadeHex(skin, 0.6); g.beginPath(); g.ellipse(cx, mY, 5.5, 1.8, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - 5.5, mY); g.quadraticCurveTo(cx, mY + (r() < 0.5 ? 1.5 : 0), cx + 5.5, mY); g.stroke();
  // facial hair
  const fh = s.extras.includes('gray') ? '#a8a49c' : '#14100c';
  g.fillStyle = fh;
  if (s.extras.includes('mustache') || s.extras.includes('goatee') || s.extras.includes('beard')) { g.beginPath(); g.ellipse(cx, mY - 3, 6.5, 1.8, 0, 0, Math.PI * 2); g.fill(); }
  if (s.extras.includes('goatee')) { g.beginPath(); g.ellipse(cx, mY + 5, 4, 3.5, 0, 0, Math.PI * 2); g.fill(); }
  if (s.extras.includes('beard')) { g.globalAlpha = 0.85; g.beginPath(); g.moveTo(cx - 22, eyeY + 4); g.quadraticCurveTo(cx - 20, H - 4, cx, H - 2); g.quadraticCurveTo(cx + 20, H - 4, cx + 22, eyeY + 4); g.lineTo(cx + 12, mY + 1); g.lineTo(cx - 12, mY + 1); g.fill(); g.globalAlpha = 1; }
  // painted hair on the scalp (the hairline), and all round the back
  const hc = s.hairC ?? (s.extras.includes('gray') ? '#a8a49c' : '#14100c');
  if (s.hair !== 'bald') {
    g.fillStyle = hc;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, s.hair === 'fade' ? 22 : 30);
    g.lineTo(cx + 34, s.hair === 'fade' ? 20 : 26); g.quadraticCurveTo(cx + 22, 15, cx + 16, 17); g.quadraticCurveTo(cx, 12, cx - 16, 17); g.quadraticCurveTo(cx - 22, 15, cx - 34, s.hair === 'fade' ? 20 : 26);
    g.lineTo(0, s.hair === 'fade' ? 22 : 30); g.closePath(); g.fill();
    if (s.hair === 'waves') { g.strokeStyle = 'rgba(255,255,255,0.12)'; for (let y = 3; y < 18; y += 4) { g.beginPath(); for (let x = 0; x <= W; x += 6) g.lineTo(x, y + Math.sin(x * 0.5) * 1.2); g.stroke(); } }
  }
  grain(g, W, H, r, 0.05);
  return tex(c);
}

function mat(o: THREE.MeshStandardMaterialParameters) { return new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, flatShading: true, ...o }); }
// a limb piece hanging down from its pivot, front of the wrap facing +z
function hang(rTop: number, rBot: number, h: number, m: THREE.Material, sides = 6) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, sides, 1, false, Math.PI, Math.PI * 2); g.translate(0, -h / 2, 0);
  const me = new THREE.Mesh(g, m); return me;
}

export function makeClassic(arch: Arch, seed: number, skinOverride?: string): Rig {
  let st = (seed * 2654435761) >>> 0 || 1;
  const r = () => { st ^= st << 13; st >>>= 0; st ^= st >> 17; st ^= st << 5; st >>>= 0; return st / 4294967296; };
  for (let i = 0; i < 6; i++) r(); // nearby seeds start out alike: stir first
  const s = spec(arch, r);
  const skin = skinOverride ?? pick(r, SKINS);
  const fat = s.build === 'heavy' ? 1.28 : s.build === 'thin' ? 0.88 : 1;
  const tall = (s.fem ? 0.95 : 1) * (s.age === 'elder' ? 0.97 : 1) * (0.96 + r() * 0.08);
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const skinM = mat({ color: skin, roughness: 0.6 });
  const topT = paintTop(s, skin, r);
  const topM = mat({ map: topT });
  const sleeveC = s.top === 'tank' || s.top === 'vest' && false ? skin : s.extras.includes('hivis') ? s.topC : s.topC;
  const shortSleeve = ['tee', 'jersey', 'scrubs', 'tank', 'blouse', 'dress', 'vest'].includes(s.top);
  const sleeveM = s.top === 'tank' || s.top === 'jersey' ? skinM : mat({ map: paintCloth(s.top === 'vest' ? '#e8e2d0' : s.top === 'suit' ? s.topC : sleeveC, r, 'sleeve') });
  const botC = s.bottom === 'scrubs' ? s.topC : s.botC;
  const pantsM = s.bottom === 'none' && s.top === 'coverall' ? mat({ map: paintCloth(s.topC, r) })
    : s.bottom === 'none' || s.bottom === 'skirt' ? skinM
      : mat({ map: paintCloth(botC, r, s.bottom === 'jeans' ? 'denim' : s.bottom === 'sweats' ? 'stripe' : 'plain', '#e8e8e8') });
  const shoeM = mat({ color: s.shoeC, roughness: 0.5 });

  const HIP = 0.92 * tall, SH = 1.43 * tall;
  const shR = (s.fem ? 0.19 : 0.22) * fat, waR = (s.fem ? 0.15 : 0.17) * fat * (s.build === 'heavy' ? 1.12 : 1);
  // torso: an 8-sided barrel, flattened front to back
  const torsoG = new THREE.CylinderGeometry(shR, waR, SH - HIP + 0.04, 8, 2, false, Math.PI, Math.PI * 2);
  { const p = torsoG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (Math.abs(y) < 0.01) { p.setX(i, p.getX(i) * (s.build === 'heavy' ? 1.12 : 1.02)); p.setZ(i, p.getZ(i) * (s.build === 'heavy' ? 1.2 : 1.04)); } } }
  const torso = new THREE.Mesh(torsoG, topM); torso.scale.z = 0.64; torso.position.y = (SH + HIP) / 2 - 0.02; body.add(torso);
  // shoulders: a cap over the top of the torso
  const sc = new THREE.Mesh(new THREE.SphereGeometry(shR, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), topM); sc.scale.set(1, 0.32, 0.64); sc.position.y = SH + 0.02; body.add(sc);
  // hips
  const hipR = (s.fem ? 0.17 : 0.16) * fat;
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(waR, hipR, 0.14, 8, 1, false, Math.PI, Math.PI * 2), s.top === 'dress' || s.top === 'coverall' ? topM : pantsM === skinM ? shoeM : pantsM);
  if (s.bottom === 'none' && s.top !== 'dress' && s.top !== 'coverall') hips.material = topM;
  if (s.bottom === 'skirt') hips.material = mat({ color: s.botC });
  hips.scale.z = 0.7; hips.position.y = HIP + 0.02; body.add(hips);
  // skirt or dress: a short cone over the thighs
  if (s.top === 'dress' || s.bottom === 'skirt') {
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(hipR * 1.02, hipR * 1.45, 0.5, 10, 1, true, Math.PI, Math.PI * 2), s.top === 'dress' ? mat({ map: paintCloth(s.topC, r), side: THREE.DoubleSide }) : mat({ map: paintCloth(s.botC, r), side: THREE.DoubleSide }));
    sk.scale.z = 0.8; sk.position.y = HIP - 0.22; body.add(sk);
  }
  // neck and head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * (fat > 1 ? 1.25 : 1), 0.07 * (fat > 1 ? 1.3 : 1), 0.12, 6), skinM); neck.position.y = SH + 0.08; body.add(neck);
  const headG = new THREE.SphereGeometry(0.112, 10, 8, -Math.PI / 2);
  const head = new THREE.Mesh(headG, mat({ map: paintFace(s, skin, r), roughness: 0.6 }));
  head.scale.set(0.9, 1.12, 1); head.position.y = SH + 0.225;
  const headFrom = body.children.length; body.add(head);
  const hairC = s.hairC ?? (s.extras.includes('gray') ? '#a8a49c' : '#14100c');
  const hairM = mat({ color: hairC, roughness: 1 });
  const hy = head.position.y;
  if (s.hair === 'afro' || s.hair === 'puff') { const a = new THREE.Mesh(new THREE.IcosahedronGeometry(s.hair === 'afro' ? 0.15 : 0.085, 1), hairM); a.position.set(0, hy + (s.hair === 'afro' ? 0.04 : 0.12), s.hair === 'afro' ? -0.02 : -0.04); body.add(a); }
  if (s.hair === 'bun') { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), hairM); b.position.set(0, hy + 0.1, -0.08); body.add(b); }
  if (s.hair === 'locs' || s.hair === 'braids') {
    for (let i = 0; i < 9; i++) { const a = Math.PI * 0.55 + (i / 8) * Math.PI * 0.9; const l = s.hair === 'locs' ? 0.2 : 0.26; const d = hang(0.016, 0.012, l, hairM, 4); d.position.set(Math.cos(a) * 0.1, hy + 0.06, -Math.abs(Math.sin(a)) * 0.08 - 0.02); d.rotation.x = 0.15; body.add(d); }
  }
  // hats
  const hatM = mat({ color: s.hatC ?? '#2a2a2a', roughness: 0.7 });
  if (s.hat === 'sunday') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.012, 14), hatM); brim.position.y = hy + 0.07; brim.rotation.x = -0.12; body.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.11, 12), hatM); crown.position.y = hy + 0.12; body.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.025, 12), mat({ color: shadeHex(s.hatC!, 0.6) })); band.position.y = hy + 0.08; body.add(band);
    const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 0), mat({ color: pick(r, ['#f0f0f0', '#f5c542', '#e04080']) })); fl.position.set(0.11, hy + 0.11, 0.04); body.add(fl);
  } else if (s.hat === 'fedora') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 12), hatM); brim.position.y = hy + 0.075; body.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.11, 10), hatM); crown.position.y = hy + 0.13; body.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.117, 0.117, 0.022, 10), mat({ color: '#1a1a1a' })); band.position.y = hy + 0.09; body.add(band);
  } else if (s.hat === 'cap' || s.hat === 'flatcap') {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.118, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), hatM); c.scale.set(0.95, s.hat === 'flatcap' ? 0.55 : 0.8, 1.04); c.position.y = hy + 0.04; body.add(c);
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.1), hatM); bill.position.set(0, hy + 0.045, 0.14); bill.rotation.x = 0.12; body.add(bill);
  } else if (s.hat === 'hard') {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), hatM); c.scale.set(1, 0.85, 1.08); c.position.y = hy + 0.035; body.add(c);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 12), hatM); brim.scale.z = 1.15; brim.position.set(0, hy + 0.035, 0.015); body.add(brim);
  } else if (s.hat === 'beanie' || s.hat === 'durag') {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), hatM); c.scale.set(0.95, s.hat === 'beanie' ? 1.05 : 0.85, 1.02); c.position.y = hy + 0.03; body.add(c);
    if (s.hat === 'durag') { const t = hang(0.03, 0.015, 0.18, hatM, 4); t.position.set(0, hy + 0.02, -0.11); t.rotation.x = 0.3; body.add(t); }
  } else if (s.hat === 'band') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 10, 1, true), mat({ color: s.hatC, side: THREE.DoubleSide })); b.position.y = hy + 0.04; body.add(b);
  }
  if (s.hat === 'straw') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.014, 14), hatM); brim.position.y = hy + 0.07; body.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.08, 12), hatM); crown.position.y = hy + 0.11; body.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.117, 0.117, 0.02, 12), mat({ color: pick(r, ['#8a2a2a', '#2a3a6a', '#1a1a1a']) })); band.position.y = hy + 0.085; body.add(band);
  } else if (s.hat === 'bucket') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.125, 0.1, 10), hatM); crown.position.y = hy + 0.1; body.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.05, 12, 1, true), mat({ color: s.hatC, side: THREE.DoubleSide })); brim.position.y = hy + 0.04; body.add(brim);
  } else if (s.hat === 'shako') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.22, 10), hatM); crown.position.y = hy + 0.15; body.add(crown);
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.127, 0.127, 0.025, 10), mat({ color: '#e8c040', metalness: 0.4, roughness: 0.4 })); trim.position.y = hy + 0.25; body.add(trim);
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.08), mat({ color: '#0a0a0a', roughness: 0.3 })); bill.position.set(0, hy + 0.05, 0.13); body.add(bill);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 6), mat({ color: pick(r, ['#f0f0f0', '#e8c040', '#e04040']) })); plume.position.set(0, hy + 0.35, 0.02); plume.rotation.x = Math.PI; body.add(plume);
  } else if (s.hat === 'bonnet') {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), mat({ color: s.hatC, roughness: 0.35 })); b.scale.set(1, 0.85, 1.05); b.position.set(0, hy + 0.06, -0.03); body.add(b);
  }
  if (s.extras.includes('glasses') || s.extras.includes('shades')) {
    const gm = mat({ color: s.extras.includes('shades') ? '#0a0a0a' : '#3a2a1a', roughness: 0.3, metalness: 0.2 });
    for (const d of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, s.extras.includes('shades') ? 0.025 : 0.022, 0.006), gm); l.position.set(d * 0.032, hy + 0.012, 0.108); body.add(l); }
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.005, 0.005), gm); br.position.set(0, hy + 0.018, 0.11); body.add(br);
  }

  // the head and everything on it a size up (the classic look has slightly big heads)
  const hk = s.age === 'kid' ? 1.32 : 1.12;
  for (let i = headFrom; i < body.children.length; i++) { const o = body.children[i]; o.position.y = hy + (o.position.y - hy) * hk; o.position.x *= hk; o.position.z *= hk; o.scale.multiplyScalar(hk); }
  // legs: one tapered piece from the hip, a shoe at the bottom
  const legLen = HIP - 0.06, lr = 0.1 * fat * (s.bottom === 'sweats' || s.bottom === 'jeans' ? 1.06 : s.bottom === 'leggings' ? 0.85 : 1);
  const legM = s.top === 'coverall' ? pantsM : s.bottom === 'shorts' ? skinM : pantsM;
  const leg = () => {
    const g = new THREE.Group();
    const l = hang(lr, lr * (s.bottom === 'leggings' ? 0.55 : 0.72), legLen, legM); g.add(l);
    if (s.bottom === 'shorts') { const sh = hang(lr * 1.18, lr * 1.12, 0.38, pantsM); g.add(sh); l.material = skinM; }
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11 * Math.min(1.15, fat), 0.08, 0.26).translate(0, 0, 0.05), shoeM); shoe.position.y = -legLen - 0.02; g.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.115 * Math.min(1.15, fat), 0.02, 0.27).translate(0, 0, 0.05), mat({ color: s.shoeC === '#f0f0f0' ? '#d8d8d8' : '#f0f0f0' })); sole.position.y = -legLen - 0.06; g.add(sole);
    return g;
  };
  const legL = leg(), legR = leg();
  const hx = (s.fem ? 0.085 : 0.09) * fat;
  legL.position.set(hx, HIP, 0); legR.position.set(-hx, HIP, 0);
  body.add(legL, legR);

  // arms: sleeve, forearm, hand
  const armLen = 0.62 * tall;
  const arm = (side: number) => {
    const g = new THREE.Group();
    const upR = 0.058 * fat * (s.top === 'hoodie' || s.top === 'coverall' ? 1.2 : 1);
    const up = hang(upR, upR * 0.9, armLen * 0.48, shortSleeve && s.top !== 'tank' && s.top !== 'jersey' ? topM : sleeveM, 6);
    if (shortSleeve && s.top !== 'tank' && s.top !== 'jersey') { up.material = sleeveM; }
    g.add(up);
    const fore = hang(upR * 0.85, upR * 0.65, armLen * 0.46, shortSleeve ? skinM : sleeveM, 6); fore.position.y = -armLen * 0.48; g.add(fore);
    if (shortSleeve) { const ua = hang(upR * 0.9, upR * 0.86, armLen * 0.22, skinM, 6); ua.position.y = -armLen * 0.26; g.add(ua); up.scale.y = 0.55; }
    if (s.top === 'tank') up.material = skinM;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.1, 0.04), skinM); hand.position.y = -armLen - 0.04; g.add(hand);
    g.rotation.z = side * 0.06;
    return g;
  };
  const armL = arm(1), armR = arm(-1);
  armL.position.set(shR + 0.03, SH - 0.02, 0); armR.position.set(-shR - 0.03, SH - 0.02, 0);
  armL.userData.rz = 0.06; armR.userData.rz = -0.06;
  body.add(armL, armR);

  // carried things
  if (s.extras.includes('backpack')) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.28 * fat, 0.36, 0.13), mat({ color: pick(r, ['#2a2a2a', '#8a2a2a', '#2a5a8a', '#4a6a3a']) })); b.position.set(0, SH - 0.2, -0.17 * fat); body.add(b); }
  if (s.extras.includes('guitar')) {
    const cm = mat({ color: '#1a1410', roughness: 0.4 });
    const bodyG = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.1), cm); bodyG.position.set(0.05, HIP + 0.1, -0.2); bodyG.rotation.z = 0.35; body.add(bodyG);
    const neckG = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.06), cm); neckG.position.set(-0.08, SH + 0.05, -0.2); neckG.rotation.z = 0.35; body.add(neckG);
  }
  if (s.extras.includes('purse')) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.07), mat({ color: pick(r, ['#1a1a1a', '#e8e2d0', '#8a3a2a']), roughness: 0.4 })); p.position.set(0.02, -armLen + 0.1, 0.05); armL.add(p); }
  if (s.extras.includes('cane')) { const c = hang(0.012, 0.012, 0.85, mat({ color: '#3a2412' }), 5); c.position.set(0, -armLen - 0.05, 0.05); armR.add(c); }
  if (s.extras.includes('satchel')) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.32), mat({ color: '#3a2a1a', roughness: 0.6 })); bag.position.set(-shR - 0.06, HIP + 0.02, 0); body.add(bag);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.01), mat({ color: '#2a1a10' })); strap.position.set(0, (SH + HIP) / 2 + 0.05, 0.13 * fat); strap.rotation.z = 0.7; body.add(strap);
  }
  if (s.extras.includes('rod')) { const rod = hang(0.006, 0.012, 1.7, mat({ color: '#2a2a2a', roughness: 0.4 }), 4); rod.rotation.x = Math.PI - 0.5; rod.position.set(0, -armLen - 0.02, 0.04); armR.add(rod); }
  if (s.extras.includes('camera')) { const cam = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.06), mat({ color: '#1a1a1a', roughness: 0.3 })); cam.position.set(0, SH - 0.22, 0.15 * fat); body.add(cam); const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 8), mat({ color: '#3a3a3a' })); lens.rotation.x = Math.PI / 2; lens.position.set(0, SH - 0.22, 0.19 * fat); body.add(lens); }
  if (s.extras.includes('box')) { const bx = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.28), mat({ color: '#b08a5a', roughness: 0.9 })); bx.position.set(0, HIP + 0.18, 0.3 * fat); body.add(bx); armL.rotation.x = armR.rotation.x = -0.9; }
  if (s.extras.includes('ball')) { const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), mat({ color: '#d86a20', roughness: 0.8 })); ball.position.set(0, -armLen - 0.12, 0.05); armR.add(ball); }
  if (s.extras.includes('board')) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.78, 0.02), mat({ color: pick(r, ['#c03030', '#f5c542', '#1a1a1a', '#2a8a5a']) })); deck.position.set(0.02, -armLen + 0.12, -0.08); armR.add(deck);
  }
  if (s.age === 'kid') body.scale.setScalar(0.64 + r() * 0.08);
  body.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  return { root, body, armL, armR, legL, legR };
}
