// Mane's wardrobe: the clothier on Beale (hats and hair, shirts, shoes, glasses), what he owns and what he has on.
// Every piece is an original design built for his shape: a can with a printed face, rubber-hose arms and legs.
// Shirts are open-front jackets so the face on the label always shows; shoes replace his tan sneakers; hats sit on
// the lid; glasses sit over the printed eyes. The shop screen is a category-tabbed grid with prices; the big preview
// is Mane himself, in the street, with the camera swung round in front of him (main.ts `shopCam`).
import * as THREE from 'three';
import { inked, type Rig } from './models';

export type Slot = 'hat' | 'shirt' | 'shoes' | 'glasses';
export const SLOTS: { id: Slot; name: string }[] = [
  { id: 'hat', name: 'HATS & HAIR' }, { id: 'shirt', name: 'SHIRTS' }, { id: 'shoes', name: 'SHOES' }, { id: 'glasses', name: 'GLASSES' },
];

// the shop's name. A stand-in until Jack picks one (see the PR): the building out front keeps its historic name
export const SHOP_NAME = 'BROTHERS ON BEALE';
export const SHOP_LINE = 'CLOTHIER TO THE KINGS OF BEALE SINCE 1946';

type HatKind = 'porkpie' | 'fedora' | 'bucket' | 'cap' | 'beanie' | 'stovepipe' | 'boater' | 'pomp' | 'afro' | 'mohawk' | 'crown';
type ShirtKind = 'solid' | 'stripe' | 'leopard' | 'plaid' | 'sparkle' | 'varsity' | 'track';
type ShoeKind = 'high' | 'low' | 'wing' | 'boot';
type GlassKind = 'round' | 'aviator' | 'star' | 'visor' | 'three' | 'horn';
export interface Item {
  id: string; slot: Slot; name: string; price: number; blurb: string;
  hat?: HatKind; shirt?: ShirtKind; shoe?: ShoeKind; glass?: GlassKind;
  a: string; b?: string; c?: string; metal?: number;
}
const I = (o: Item) => o;
export const ITEMS: Item[] = [
  // hats and hair
  I({ id: 'h-porkpie', slot: 'hat', name: 'MIDNIGHT PORK PIE', price: 60, blurb: 'FLAT TOP, SHORT BRIM. A BEALE STREET STAPLE.', hat: 'porkpie', a: '#1c1a1e', b: '#7a1f2a' }),
  I({ id: 'h-fedora', slot: 'hat', name: 'CREAM FEDORA', price: 120, blurb: 'PINCHED CROWN, BLACK BAND. SUNDAY BEST.', hat: 'fedora', a: '#e8dcc0', b: '#1a1a1c' }),
  I({ id: 'h-bucket', slot: 'hat', name: 'RIVER BUCKET', price: 50, blurb: 'SOFT BRIM FOR LONG DAYS ON THE MISSISSIPPI.', hat: 'bucket', a: '#2a6ab0' }),
  I({ id: 'h-cap', slot: 'hat', name: 'BACKWARD CAP', price: 40, blurb: 'BILL TO THE BACK. ALL BUSINESS UP FRONT.', hat: 'cap', a: '#c8282e', b: '#f2efe8' }),
  I({ id: 'h-beanie', slot: 'hat', name: 'BLUFF BEANIE', price: 45, blurb: 'GOLD KNIT WITH A POM. FOR THE ONE COLD WEEK.', hat: 'beanie', a: '#e8b830', b: '#1e2c50' }),
  I({ id: 'h-boater', slot: 'hat', name: 'COTTON BOATER', price: 90, blurb: 'FLAT STRAW, STRIPED RIBBON. FRONT STREET, 1920.', hat: 'boater', a: '#e6cf8a', b: '#c8282e', c: '#1e2c50' }),
  I({ id: 'h-stovepipe', slot: 'hat', name: 'STOVEPIPE', price: 250, blurb: 'TALL ENOUGH TO SEE OVER THE CROWD AT THE PARADE.', hat: 'stovepipe', a: '#141216', b: '#b02a6a' }),
  I({ id: 'h-pomp', slot: 'hat', name: 'MIDNIGHT POMP', price: 150, blurb: 'A JET BLACK SWOOP. TAKES A WHOLE TIN OF POMADE.', hat: 'pomp', a: '#121018' }),
  I({ id: 'h-afro', slot: 'hat', name: 'CLOUD AFRO', price: 150, blurb: 'BIG, ROUND AND PROUD.', hat: 'afro', a: '#2a1a12' }),
  I({ id: 'h-mohawk', slot: 'hat', name: 'MOUND MOHAWK', price: 110, blurb: 'ORANGE SPIKES, STRAIGHT DOWN THE MIDDLE.', hat: 'mohawk', a: '#ff6a1a' }),
  I({ id: 'h-crown', slot: 'hat', name: 'GOLD CROWN', price: 900, blurb: 'FOR THE KING OF BEALE. THE GEMS ARE GLASS. PROBABLY.', hat: 'crown', a: '#f2c230', b: '#c8282e', metal: 0.8 }),
  // shirts (open in front, so the face on the can always shows)
  I({ id: 's-bowling', slot: 'shirt', name: 'BLUFF CITY BOWLER', price: 80, blurb: 'TEAL WITH A CREAM PANEL. LEAGUE NIGHT EVERY NIGHT.', shirt: 'stripe', a: '#1f8a8a', b: '#efe4c4', c: '#efe4c4' }),
  I({ id: 's-plaid', slot: 'shirt', name: 'DELTA FLANNEL', price: 60, blurb: 'RED PLAID, SLEEVES ROLLED.', shirt: 'plaid', a: '#a8242a', b: '#1a1a1c', c: '#1a1a1c' }),
  I({ id: 's-track', slot: 'shirt', name: 'RIVER TRACK JACKET', price: 90, blurb: 'ZIP COLLAR, TWO WHITE STRIPES DOWN THE ARMS.', shirt: 'track', a: '#1e3a8a', b: '#f2efe8', c: '#1e3a8a' }),
  I({ id: 's-varsity', slot: 'shirt', name: 'BLUFF VARSITY', price: 180, blurb: 'NAVY BODY, CREAM SLEEVES, A STAR ON THE BACK.', shirt: 'varsity', a: '#1e2c50', b: '#efe4c4', c: '#e8b830' }),
  I({ id: 's-leopard', slot: 'shirt', name: 'LEOPARD LOUNGE COAT', price: 220, blurb: 'SPOTS FOR DAYS. BLACK SATIN LAPELS.', shirt: 'leopard', a: '#d8a24a', b: '#2a1a10', c: '#141216' }),
  I({ id: 's-pink', slot: 'shirt', name: 'PINK STAGE JACKET', price: 300, blurb: 'PINK AND BLACK, BUILT FOR THE SPOTLIGHT.', shirt: 'solid', a: '#f07ab0', b: '#141216', c: '#141216' }),
  I({ id: 's-gold', slot: 'shirt', name: 'GOLD LAME JACKET', price: 600, blurb: 'IT CATCHES EVERY LIGHT ON BEALE. WEAR SHADES.', shirt: 'sparkle', a: '#e8b830', b: '#fff2a8', c: '#e8b830', metal: 0.75 }),
  // shoes
  I({ id: 'f-tans', slot: 'shoes', name: 'CLASSIC TANS', price: 0, blurb: 'THE CHUNKY TAN HIGH-TOPS MANE CAME IN WITH.', shoe: 'high', a: '#c9a35b', b: '#c9a35b', c: '#efe5c8' }),
  I({ id: 'f-snow', slot: 'shoes', name: 'SNOW LOWS', price: 90, blurb: 'CLEAN WHITE LOW-TOPS. KEEP THEM OUT OF THE PUDDLES.', shoe: 'low', a: '#f4f2ec', b: '#f4f2ec', c: '#d8d4cc' }),
  I({ id: 'f-red', slot: 'shoes', name: 'REDLINE HIGH-TOPS', price: 120, blurb: 'CHERRY RED WITH WHITE TOES.', shoe: 'high', a: '#c8282e', b: '#f2efe8', c: '#f2efe8' }),
  I({ id: 'f-blue', slot: 'shoes', name: 'BLUE SUEDES', price: 200, blurb: 'SOFT BLUE SUEDE. DO NOT STEP ON THEM.', shoe: 'wing', a: '#3a5ac8', b: '#3a5ac8', c: '#e8e0d0' }),
  I({ id: 'f-spect', slot: 'shoes', name: 'SPECTATORS', price: 160, blurb: 'BLACK AND WHITE TWO-TONES FOR THE DANCE FLOOR.', shoe: 'wing', a: '#f2efe8', b: '#141216', c: '#141216' }),
  I({ id: 'f-boots', slot: 'shoes', name: 'MIDNIGHT BOOTS', price: 180, blurb: 'TALL BLACK BOOTS WITH A GOLD HEEL.', shoe: 'boot', a: '#1a1618', b: '#1a1618', c: '#e8b830' }),
  I({ id: 'f-gold', slot: 'shoes', name: 'GOLD KICKS', price: 500, blurb: 'SOLID GOLD LOOK. HEAVY? NOT AT ALL.', shoe: 'high', a: '#e8b830', b: '#f6d660', c: '#f2efe8', metal: 0.7 }),
  // glasses
  I({ id: 'g-round', slot: 'glasses', name: 'ROUND SHADES', price: 40, blurb: 'LITTLE ROUND BLACK LENSES. VERY BLUES.', glass: 'round', a: '#141216', b: '#c8b070' }),
  I({ id: 'g-horn', slot: 'glasses', name: 'HORN RIMS', price: 50, blurb: 'THICK BLACK FRAMES, CLEAR GLASS. STUDY HALL.', glass: 'horn', a: '#1a1416', b: '#cfe6ff' }),
  I({ id: 'g-3d', slot: 'glasses', name: 'MATINEE 3-D', price: 30, blurb: 'RED AND BLUE, FROM THE ORPHEUM LOBBY.', glass: 'three', a: '#f2efe8', b: '#e0282e', c: '#2aa0e0' }),
  I({ id: 'g-star', slot: 'glasses', name: 'STAR SHADES', price: 80, blurb: 'PINK STARS. FOR THE ROCK AND ROLL KIND OF NIGHT.', glass: 'star', a: '#ff4fa8', b: '#3a0a2a' }),
  I({ id: 'g-aviator', slot: 'glasses', name: 'GOLD AVIATORS', price: 120, blurb: 'GOLD WIRE, BIG TEARDROP LENSES.', glass: 'aviator', a: '#e8b830', b: '#3a2a18', metal: 0.8 }),
  I({ id: 'g-visor', slot: 'glasses', name: 'NEON VISOR', price: 100, blurb: 'ONE WRAPAROUND LENS. THE FUTURE OF BEALE.', glass: 'visor', a: '#1a1a1c', b: '#3af0e0' }),
];
export const ITEM = new Map(ITEMS.map((i) => [i.id, i]));
export const DEFAULT_SHOES = 'f-tans';
export interface Wear { hat: string; shirt: string; shoes: string; glasses: string }
export const NO_WEAR: Wear = { hat: '', shirt: '', shoes: DEFAULT_SHOES, glasses: '' };

// ---------- the pieces (all in Mane's body frame: +z is his front, the lid is at y 1.33, the can is 0.345 round)
const mat = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0, ...o });
const V = (pts: number[][]) => pts.map(([x, y]) => new THREE.Vector2(x, y));
const CAN_R = 0.345, LID = 1.31;
// where the printed eyes are on the label (angle round the can from +z, height), measured off mane_wrap.jpg: the pupils
// are at u 0.404 and 0.502, 48% down the label. The face is printed a little to his right of +z, centered on FACE.
export const EYE = { y: 0.81, l: 0.01, r: -0.6 };
export const FACE = (EYE.l + EYE.r) / 2;
// how wide the printed face is, round the can: a jacket leaves this much open in front
const FACE_GAP = 1.9;

function texOf(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 256, h = 128, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
  return t;
}
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function buildHat(it: Item): THREE.Group {
  const g = new THREE.Group();
  const A = mat(it.a, { roughness: it.metal ? 0.3 : 0.8, metalness: it.metal ?? 0 }), B = mat(it.b ?? it.a);
  const add = (m: THREE.Mesh, ink = 1.06) => { g.add(ink ? inked(m, ink, ink, ink) : m); return m; };
  const cyl = (r0: number, r1: number, h: number, m: THREE.Material, y: number, seg = 28) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); x.position.y = y; return x; };
  const lathe = (pts: number[][], m: THREE.Material, seg = 28) => new THREE.Mesh(new THREE.LatheGeometry(V(pts), seg), m);
  switch (it.hat) {
    case 'porkpie':
      add(cyl(0.43, 0.43, 0.03, A, LID));
      add(cyl(0.3, 0.315, 0.17, A, LID + 0.1));
      g.add(cyl(0.318, 0.322, 0.05, B, LID + 0.045, 28));
      g.add(cyl(0.26, 0.26, 0.012, mat('#0c0a0e'), LID + 0.186)); // the flat top's groove
      g.rotation.z = -0.1; break;
    case 'fedora': {
      const brim = add(lathe([[0.3, 0.02], [0.42, 0.0], [0.5, 0.045], [0.5, 0.06], [0.42, 0.02], [0.3, 0.04]], A, 32), 0); brim.position.y = LID - 0.02;
      const crown = add(lathe([[0.31, 0], [0.3, 0.14], [0.26, 0.21], [0.12, 0.2], [0.05, 0.24], [0, 0.23]], A), 1.05); crown.position.y = LID; crown.scale.z = 1.1;
      g.add(cyl(0.312, 0.316, 0.055, B, LID + 0.035));
      g.rotation.z = 0.12; g.rotation.x = 0.06; break;
    }
    case 'bucket': {
      add(lathe([[0, 0.2], [0.27, 0.2], [0.31, 0.04], [0.46, -0.06], [0.45, -0.08], [0.3, 0.0]], A, 32), 1.04).position.y = LID - 0.01; break;
    }
    case 'cap': {
      const dome = add(new THREE.Mesh(new THREE.SphereGeometry(0.335, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), A), 1.04); dome.scale.y = 0.62; dome.position.y = LID - 0.04;
      const bill = add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.025, 24, 1, false, Math.PI / 2, Math.PI), A), 1.08); bill.position.set(0, LID - 0.02, -0.28); bill.scale.z = 0.8;
      g.add(cyl(0.035, 0.035, 0.03, B, LID + 0.17, 10));
      g.rotation.z = -0.06; break;
    }
    case 'beanie': {
      const dome = add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), A), 1.04); dome.scale.y = 0.85; dome.position.y = LID - 0.06;
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.045, 8, 32), B); cuff.rotation.x = Math.PI / 2; cuff.position.y = LID - 0.03; g.add(cuff);
      add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 1), B), 1.1).position.y = LID + 0.29; break;
    }
    case 'boater':
      add(cyl(0.45, 0.45, 0.025, A, LID));
      add(cyl(0.3, 0.3, 0.14, A, LID + 0.08));
      g.add(cyl(0.304, 0.304, 0.03, B, LID + 0.04)); g.add(cyl(0.304, 0.304, 0.02, mat(it.c ?? '#1e2c50'), LID + 0.065));
      g.rotation.z = 0.08; break;
    case 'stovepipe':
      add(cyl(0.41, 0.41, 0.03, A, LID));
      add(cyl(0.285, 0.27, 0.5, A, LID + 0.26));
      g.add(cyl(0.29, 0.288, 0.07, B, LID + 0.06));
      g.rotation.z = -0.07; break;
    case 'pomp': {
      const gloss = mat(it.a, { roughness: 0.25, metalness: 0.2 });
      const cap = add(new THREE.Mesh(new THREE.SphereGeometry(0.33, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), gloss), 1.04); cap.scale.y = 0.45; cap.position.y = LID - 0.04;
      // the swoop: a fat roll up front, curling forward over the brow
      const roll = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.26, 4, 14), gloss), 1.08); roll.rotation.z = Math.PI / 2; roll.position.set(0, LID + 0.17, 0.16); roll.scale.set(1, 1.15, 1);
      const wave = add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 10), gloss), 1.08); wave.position.set(0.06, LID + 0.24, 0.27); wave.scale.set(1.5, 0.75, 0.9);
      // sideburns down the sides of the can
      for (const s of [1, -1]) { const sb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.1), gloss); sb.position.set(s * (CAN_R + 0.01), LID - 0.12, 0.05); g.add(sb); }
      break;
    }
    case 'afro': {
      const fro = add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 2), mat(it.a, { roughness: 1, flatShading: true })), 1.04);
      fro.scale.set(1, 0.72, 0.95); fro.position.set(0, LID + 0.12, -0.04); break;
    }
    case 'mohawk': {
      const m = mat(it.a, { roughness: 0.6 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.6), m); base.position.y = LID + 0.01; g.add(base);
      for (let i = 0; i < 5; i++) {
        const z = 0.26 - i * 0.13, h = 0.3 + (i === 1 || i === 2 ? 0.1 : i === 3 ? 0.05 : 0);
        const sp = add(new THREE.Mesh(new THREE.ConeGeometry(0.085, h, 4), m), 1.1); sp.scale.x = 0.5; sp.position.set(0, LID + h / 2, z); sp.rotation.x = -0.25;
      }
      break;
    }
    case 'crown': {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.29, 0.1, 28, 1, true), new THREE.MeshStandardMaterial({ color: it.a, metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide })), 0).position.y = LID + 0.04;
      for (let i = 0; i < 8; i++) {
        const t = (i / 8) * Math.PI * 2;
        const p = add(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), A), 0); p.position.set(Math.sin(t) * 0.295, LID + 0.15, Math.cos(t) * 0.295);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), A); ball.position.set(Math.sin(t) * 0.295, LID + 0.23, Math.cos(t) * 0.295); g.add(ball);
        if (i % 2 === 0) { const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), mat(i % 4 ? '#2a8ad4' : it.b!, { roughness: 0.1, metalness: 0.3, emissive: i % 4 ? '#0a2a6a' : '#5a0a0a' })); gem.position.set(Math.sin(t) * 0.305, LID + 0.04, Math.cos(t) * 0.305); g.add(gem); }
      }
      g.rotation.z = 0.12; break;
    }
  }
  return g;
}

function shirtTex(it: Item) {
  const k = it.shirt!;
  return texOf((g, w, h) => {
    g.fillStyle = it.a; g.fillRect(0, 0, w, h);
    const r = rng(it.id.length * 97 + w);
    if (k === 'stripe') { g.fillStyle = it.b!; g.fillRect(w * 0.38, 0, w * 0.24, h); g.fillStyle = it.a; g.fillRect(w * 0.47, 0, w * 0.06, h); }
    else if (k === 'plaid') {
      g.globalAlpha = 0.55; g.fillStyle = it.b!;
      for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 10, h);
      for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 10);
      g.globalAlpha = 0.35; g.fillStyle = '#f2e6c8';
      for (let x = 20; x < w; x += 32) g.fillRect(x, 0, 2, h);
      for (let y = 20; y < h; y += 32) g.fillRect(0, y, w, 2);
      g.globalAlpha = 1;
    } else if (k === 'leopard') {
      for (let i = 0; i < 70; i++) {
        const x = r() * w, y = r() * h, s = 4 + r() * 6;
        g.fillStyle = it.b!; g.beginPath(); g.ellipse(x, y, s * 1.3, s, r() * 3, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#b87a2a'; g.beginPath(); g.ellipse(x, y, s * 0.6, s * 0.45, 0, 0, Math.PI * 2); g.fill();
      }
    } else if (k === 'sparkle') {
      for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? it.b! : '#a87a10'; g.fillRect(r() * w, r() * h, 2, 2); }
    } else if (k === 'varsity') {
      // a star on the back (the back of the can is the middle of the texture)
      g.fillStyle = it.c!; g.beginPath();
      for (let i = 0; i < 10; i++) { const t = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 14 : 34; g.lineTo(w / 2 + Math.cos(t) * rr, h * 0.42 + Math.sin(t) * rr); }
      g.fill();
      g.fillStyle = it.b!; g.fillRect(0, h - 12, w, 6);
    } else if (k === 'track') { g.fillStyle = it.b!; g.fillRect(0, h * 0.62, w, 5); g.fillRect(0, h * 0.62 + 9, w, 5); }
  });
}
// an open-front jacket: back and sides round the can, lapels on the edges, collar and sleeves
function buildShirt(it: Item, rig: { armL: THREE.Object3D; armR: THREE.Object3D } | null): { body: THREE.Group; sleeves: THREE.Object3D[] } {
  const body = new THREE.Group();
  const shine = it.metal ? { metalness: it.metal, roughness: 0.35 } : { roughness: 0.85 };
  const m = new THREE.MeshStandardMaterial({ map: shirtTex(it), side: THREE.DoubleSide, ...shine });
  const y0 = 0.47, y1 = 1.12, h = y1 - y0, start = FACE + FACE_GAP / 2, len = Math.PI * 2 - FACE_GAP;
  const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.368, 0.385, h, 40, 1, true, start, len), m);
  jacket.position.y = (y0 + y1) / 2; body.add(jacket);
  // the edge trim: lapels down the front edges, the collar and the hem
  const trim = mat(it.c ?? it.a, it.metal ? { metalness: it.metal, roughness: 0.35 } : {});
  for (const t of [start, start + len]) {
    const lap = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.035), trim);
    lap.position.set(Math.sin(t) * 0.378, (y0 + y1) / 2, Math.cos(t) * 0.378); lap.rotation.y = t; body.add(inked(lap, 1.12, 1.4, 1.4));
    // a wide notch lapel up top, folded out
    const fold = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.02), trim);
    fold.position.set(Math.sin(t) * 0.392, y1 - 0.14, Math.cos(t) * 0.392); fold.rotation.set(0, t, t === start ? 0.25 : -0.25); body.add(fold);
  }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.035, 8, 40, len), trim);
  collar.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 + start); collar.position.y = y1; body.add(collar);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.02, 6, 40, len), trim);
  hem.rotation.copy(collar.rotation); hem.position.y = y0; body.add(hem);
  // sleeves on the hose arms (they swing with them)
  const sleeves: THREE.Object3D[] = [];
  if (rig) for (const arm of [rig.armL, rig.armR]) {
    const sl = new THREE.Group();
    const sm = new THREE.MeshStandardMaterial({ color: it.shirt === 'varsity' ? it.b! : it.shirt === 'stripe' ? it.a : '#ffffff', map: it.shirt === 'varsity' || it.shirt === 'stripe' ? null : m.map, ...shine });
    const tube = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.062, 0.17, 14), sm), 1.1);
    tube.position.y = -0.07; sl.add(tube);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.015, 6, 14), trim); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.155; sl.add(cuff);
    if (it.shirt === 'track') for (const s of [1, -1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.012), mat(it.b!)); st.position.set(s * 0.02, -0.07, 0.07); sl.add(st); }
    arm.add(sl); sleeves.push(sl);
  }
  return { body, sleeves };
}

// one shoe, built where the sneaker sits (its origin is the ankle end of the hose, the sole ~0.1 below)
function buildShoe(it: Item): THREE.Group {
  const g = new THREE.Group();
  const shine = it.metal ? { metalness: it.metal, roughness: 0.3 } : {};
  const up = mat(it.a, { roughness: 0.7, ...shine }), toeM = mat(it.b ?? it.a, { roughness: 0.6, ...shine }), soleM = mat(it.c ?? '#efe5c8', { roughness: 0.8 });
  const sph = (r: number, m: THREE.Material) => new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), m);
  switch (it.shoe) {
    case 'high': {
      const u = inked(sph(0.1, up), 1.08); u.scale.set(1, 0.95, 1.2); u.position.set(0, 0.035, 0.02); g.add(u);
      const t = inked(sph(0.095, toeM), 1.08); t.scale.set(1.08, 0.72, 1.1); t.position.set(0, -0.005, 0.13); g.add(t);
      const lace = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.012, 6, 18), soleM); lace.rotation.x = Math.PI / 2; lace.position.y = 0.09; g.add(lace);
      break;
    }
    case 'low': {
      const u = inked(sph(0.1, up), 1.08); u.scale.set(1, 0.7, 1.35); u.position.set(0, -0.01, 0.06); g.add(u);
      const t = inked(sph(0.09, toeM), 1.08); t.scale.set(1.08, 0.62, 1.1); t.position.set(0, -0.02, 0.15); g.add(t);
      break;
    }
    case 'wing': {
      // a dress shoe: long and low, a pointed cap toe in the second color, a dark heel
      const u = inked(sph(0.095, up), 1.08); u.scale.set(0.95, 0.68, 1.5); u.position.set(0, -0.015, 0.06); g.add(u);
      const t = inked(sph(0.085, toeM), 1.08); t.scale.set(1, 0.6, 1.35); t.position.set(0, -0.025, 0.17); g.add(t);
      const heel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.08), toeM); heel.position.set(0, -0.08, -0.05); g.add(heel);
      break;
    }
    case 'boot': {
      const shaft = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.2, 16), up), 1.08); shaft.position.set(0, 0.06, 0); g.add(shaft);
      const t = inked(sph(0.1, up), 1.08); t.scale.set(1.0, 0.7, 1.35); t.position.set(0, -0.02, 0.1); g.add(t);
      const heel = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.09), soleM); heel.position.set(0, -0.08, -0.04); g.add(heel);
      break;
    }
  }
  if (it.shoe !== 'boot') {
    const base = inked(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, it.shoe === 'wing' ? 0.2 : 0.17, 4, 12), soleM), 1.06);
    base.rotation.x = Math.PI / 2; base.scale.set(1.12, 1, it.shoe === 'wing' ? 0.3 : 0.42); base.position.set(0, -0.06, it.shoe === 'wing' ? 0.09 : 0.08); g.add(base);
  } else {
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.12, 4, 12), mat('#141216')); sole.rotation.x = Math.PI / 2; sole.scale.set(1.08, 1, 0.3); sole.position.set(0, -0.07, 0.07); g.add(sole);
  }
  return g;
}

// glasses over the printed eyes: each lens sits flat a hair off the can, square to it
function buildGlasses(it: Item): THREE.Group {
  const g = new THREE.Group();
  const frame = mat(it.a, it.metal ? { metalness: it.metal, roughness: 0.3 } : { roughness: 0.4 });
  const tint = it.glass === 'horn'
    ? new THREE.MeshStandardMaterial({ color: it.b, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: it.b, roughness: 0.08, metalness: 0.5 });
  const R = CAN_R + 0.03;
  const at = (o: THREE.Object3D, t: number, y: number, out = R) => { o.position.set(Math.sin(t) * out, y, Math.cos(t) * out); o.rotation.y = t; return o; };
  const mid = FACE;
  if (it.glass === 'visor') {
    const span = EYE.l - EYE.r + 0.75;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.13, 32, 1, true, mid - span / 2, span), new THREE.MeshStandardMaterial({ color: it.b, roughness: 0.05, metalness: 0.6, emissive: it.b, emissiveIntensity: 0.25, side: THREE.DoubleSide }));
    band.position.y = EYE.y; g.add(band);
    for (const y of [EYE.y + 0.07, EYE.y - 0.07]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.012, 5, 32, span), frame); rim.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 + mid - span / 2); rim.position.y = y; g.add(rim); }
  } else {
    for (const [i, t] of [EYE.l, EYE.r].entries()) {
      const L = new THREE.Group();
      const color = it.glass === 'three' ? (i ? it.c! : it.b!) : null;
      const lensM = color ? new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.75, roughness: 0.1 }) : tint;
      if (it.glass === 'star') {
        const s = new THREE.Shape();
        for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? 0.045 : 0.1; if (k) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        const st = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: false }), frame); L.add(inked(st, 1.1, 1.1, 1.0));
        const inner = new THREE.Mesh(new THREE.ShapeGeometry(s), tint); inner.scale.setScalar(0.7); inner.position.z = 0.017; L.add(inner);
      } else {
        const w = it.glass === 'aviator' ? 0.085 : it.glass === 'horn' ? 0.08 : 0.07;
        const lens = new THREE.Mesh(new THREE.CircleGeometry(w, 24), lensM);
        if (it.glass === 'aviator') { lens.scale.set(1, 1.05, 1); lens.position.y = -0.012; }
        if (it.glass === 'horn' || it.glass === 'three') lens.scale.set(1.1, 0.8, 1);
        L.add(lens);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(w, it.glass === 'horn' ? 0.018 : it.glass === 'round' ? 0.01 : 0.012, 6, 24), frame);
        rim.scale.copy(lens.scale); rim.position.copy(lens.position); L.add(rim);
      }
      g.add(at(L, t, EYE.y));
    }
    // the bridge across the nose, and the arms back round the sides of the can
    const bridge = new THREE.Mesh(new THREE.TorusGeometry(R + 0.005, 0.01, 5, 10, EYE.l - EYE.r - 0.3), frame);
    bridge.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 + EYE.r + 0.15); bridge.position.y = EYE.y + 0.03; g.add(bridge);
    for (const [a0, a1] of [[EYE.l + 0.2, EYE.l + 1.4], [EYE.r - 1.4, EYE.r - 0.2]]) {
      const arm = new THREE.Mesh(new THREE.TorusGeometry(CAN_R + 0.012, 0.01, 5, 14, a1 - a0), frame);
      arm.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 + a0); arm.position.y = EYE.y + 0.02; g.add(arm);
    }
  }
  return g;
}

// ---------- putting it on
interface Worn { add: THREE.Object3D[]; hid: THREE.Object3D[] }
function strip(o: THREE.Object3D) {
  o.removeFromParent();
  o.traverse((c) => {
    const m = c as THREE.Mesh; if (!m.isMesh || c.userData.ink) return;
    m.geometry.dispose();
    for (const mm of Array.isArray(m.material) ? m.material : [m.material]) { (mm as THREE.MeshStandardMaterial).map?.dispose(); mm.dispose(); }
  });
}
/** dress a Mane rig in an outfit (takes off whatever the last call put on) */
export function dressMane(rig: Rig, w: Wear) {
  const prev = rig.root.userData.worn as Worn | undefined;
  if (prev) { prev.add.forEach(strip); prev.hid.forEach((o) => (o.visible = true)); }
  const worn: Worn = { add: [], hid: [] };
  const put = (parent: THREE.Object3D, o: THREE.Object3D) => { o.traverse((c) => { if ((c as THREE.Mesh).isMesh && !c.userData.ink) c.castShadow = true; }); parent.add(o); worn.add.push(o); };
  const hat = ITEM.get(w.hat), shirt = ITEM.get(w.shirt), shoes = ITEM.get(w.shoes), gl = ITEM.get(w.glasses);
  if (hat) put(rig.body, buildHat(hat));
  if (gl) put(rig.body, buildGlasses(gl));
  if (shirt) { const s = buildShirt(shirt, rig); put(rig.body, s.body); worn.add.push(...s.sleeves); }
  if (shoes && shoes.id !== DEFAULT_SHOES) {
    for (const leg of [rig.legL, rig.legR]) {
      const sneaker = leg.children[1]; if (!sneaker) continue;
      for (const c of sneaker.children) if (!c.userData.gear) { c.visible = false; worn.hid.push(c); }
      const s = buildShoe(shoes); s.userData.gear = true; put(sneaker, s);
    }
  }
  rig.root.userData.worn = worn;
}

// ---------- the shop screen
export interface ShopHost {
  cash(): number; spend(n: number): void;
  owned(): string[]; own(id: string): void;
  wear(): Wear; setWear(w: Wear): void;
  preview(w: Wear): void; // dress Mane in what's being tried on
  sfx(name: string, vol?: number): void;
  close(): void;
}
const $ = (id: string) => document.getElementById(id)!;
export class ShopUI {
  open = false;
  private tab: Slot = 'hat';
  get aisle() { return this.tab; }
  private sel = 0;
  private trying: Wear = { ...NO_WEAR };
  private thumbs = new Map<string, string>();
  private keyFn = (e: KeyboardEvent) => this.key(e);
  constructor(private host: ShopHost) {
    $('shopLeave').addEventListener('click', () => this.close());
    $('shopAct').addEventListener('click', () => this.act());
    $('shopOff').addEventListener('click', () => this.takeOff());
    window.addEventListener('keydown', this.keyFn, true);
  }
  show() {
    this.open = true; this.trying = { ...this.host.wear() };
    if (!this.thumbs.size) this.makeThumbs();
    $('shopBox').style.display = 'flex';
    this.setTab(this.tab);
  }
  close() {
    if (!this.open) return;
    this.open = false; $('shopBox').style.display = 'none';
    this.host.preview(this.host.wear()); // whatever he tried on and didn't buy comes off
    this.host.close();
  }
  private list() { return ITEMS.filter((i) => i.slot === this.tab); }
  private setTab(t: Slot) {
    this.tab = t;
    const worn = this.host.wear()[t];
    this.sel = Math.max(0, this.list().findIndex((i) => i.id === worn));
    this.render();
  }
  private pick(i: number) {
    const L = this.list(); this.sel = (i + L.length) % L.length;
    this.trying = { ...this.host.wear(), [this.tab]: L[this.sel].id };
    this.host.preview(this.trying);
    this.host.sfx('blip', 0.3);
    this.render();
  }
  private act() {
    const it = this.list()[this.sel]; if (!it) return;
    const owned = this.host.owned().includes(it.id) || it.price === 0;
    const w = this.host.wear();
    if (!owned) {
      if (this.host.cash() < it.price) { this.host.sfx('whiff', 0.4); this.flash(`NEED $${it.price - this.host.cash()} MORE. RUN RIBS, WIN JAMS, HIT THE STUNT JUMPS.`); return; }
      this.host.spend(it.price); this.host.own(it.id); this.host.sfx('ding', 0.6);
      this.host.setWear({ ...w, [it.slot]: it.id }); this.flash(`SOLD! ${it.name} · -$${it.price}`);
    } else if (w[it.slot] === it.id) { this.takeOff(); return; }
    else { this.host.setWear({ ...w, [it.slot]: it.id }); this.host.sfx('select', 0.5); this.flash(`WEARING ${it.name}`); }
    this.trying = { ...this.host.wear() }; this.host.preview(this.trying);
    this.render();
  }
  private takeOff() {
    const w = this.host.wear(); const t = this.tab;
    if (!w[t] || (t === 'shoes' && w[t] === DEFAULT_SHOES)) return;
    this.host.setWear({ ...w, [t]: t === 'shoes' ? DEFAULT_SHOES : '' }); this.host.sfx('whiff', 0.3);
    this.trying = { ...this.host.wear() }; this.host.preview(this.trying);
    this.flash('TOOK IT OFF'); this.render();
  }
  private flashT = 0;
  private flash(s: string) { const el = $('shopMsg'); el.textContent = s; el.style.opacity = '1'; clearTimeout(this.flashT); this.flashT = window.setTimeout(() => (el.style.opacity = '0'), 2200); }
  private key(e: KeyboardEvent) {
    if (!this.open) return;
    const cols = Math.max(1, Math.round($('shopGrid').clientWidth / Math.max(1, ($('shopGrid').firstElementChild as HTMLElement | null)?.offsetWidth ?? 1)));
    const k = e.code;
    let used = true;
    if (k === 'Escape' || k === 'Backspace' || k === 'KeyP') this.close();
    else if (k === 'ArrowRight' || k === 'KeyD') this.pick(this.sel + 1);
    else if (k === 'ArrowLeft' || k === 'KeyA') this.pick(this.sel - 1);
    else if (k === 'ArrowDown' || k === 'KeyS') this.pick(Math.min(this.list().length - 1, this.sel + cols));
    else if (k === 'ArrowUp' || k === 'KeyW') this.pick(Math.max(0, this.sel - cols));
    else if (k === 'Enter' || k === 'KeyE' || k === 'Space') this.act();
    else if (k === 'KeyX') this.takeOff();
    else if (k === 'Tab' || k === 'KeyC' || k === 'KeyQ' || k === 'KeyZ') {
      const i = SLOTS.findIndex((s) => s.id === this.tab), d = k === 'KeyQ' || k === 'KeyZ' || (k === 'Tab' && e.shiftKey) ? -1 : 1;
      this.setTab(SLOTS[(i + d + SLOTS.length) % SLOTS.length].id); this.host.sfx('blip', 0.3);
    } else used = false;
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  private render() {
    const w = this.host.wear(), own = this.host.owned();
    $('shopCash').textContent = `$${this.host.cash().toLocaleString()}`;
    $('shopTabs').innerHTML = '';
    for (const s of SLOTS) {
      const b = document.createElement('button'); b.className = 'shopTab' + (s.id === this.tab ? ' on' : ''); b.textContent = s.name;
      b.addEventListener('click', () => { this.setTab(s.id); this.host.sfx('blip', 0.3); });
      $('shopTabs').appendChild(b);
    }
    const grid = $('shopGrid'); grid.innerHTML = '';
    this.list().forEach((it, i) => {
      const b = document.createElement('button');
      const has = own.includes(it.id) || it.price === 0, on = w[it.slot] === it.id;
      b.className = 'shopItem' + (i === this.sel ? ' sel' : '') + (on ? ' worn' : '');
      b.innerHTML = `<img src="${this.thumbs.get(it.id) ?? ''}" alt=""><span class="${has ? 'own' : this.host.cash() < it.price ? 'poor' : ''}">${on ? 'WEARING' : has ? 'OWNED' : '$' + it.price}</span>`;
      b.addEventListener('click', () => { if (i === this.sel && this.trying[it.slot] === it.id) this.act(); else this.pick(i); });
      grid.appendChild(b);
    });
    const it = this.list()[this.sel];
    const has = !!it && (own.includes(it.id) || it.price === 0), on = !!it && w[it.slot] === it.id;
    $('shopName').textContent = it?.name ?? '';
    $('shopBlurb').textContent = it?.blurb ?? '';
    const act = $('shopAct') as HTMLButtonElement;
    act.textContent = !it ? '' : on ? 'TAKE OFF' : has ? 'WEAR IT' : `BUY $${it.price}`;
    act.classList.toggle('poor', !!it && !has && this.host.cash() < it.price);
    const off = $('shopOff') as HTMLButtonElement;
    off.style.display = w[this.tab] && !(this.tab === 'shoes' && w.shoes === DEFAULT_SHOES) && !on ? '' : 'none';
    off.textContent = this.tab === 'shoes' ? 'BACK TO TANS' : 'TAKE OFF ' + (ITEM.get(w[this.tab])?.name ?? '');
    (grid.children[this.sel] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' });
  }
  // the tiles: each piece on a dark stand-in Mane, rendered once on a throwaway renderer
  private makeThumbs() {
    const S = 160;
    let r: THREE.WebGLRenderer;
    try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { return; }
    r.setSize(S, S); r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#40384a', 2.2));
    const key = new THREE.DirectionalLight('#fff4e0', 2.2); key.position.set(2, 3, 4); scene.add(key);
    const dummy = mannequin(); scene.add(dummy.root);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
    for (const it of ITEMS) {
      dressMane(dummy, { ...NO_WEAR, [it.slot]: it.id });
      // frame each kind of piece: the top for hats, the face for glasses, the body for shirts (turned to show the back), the feet for shoes
      const [y, d, turn, look] = it.slot === 'hat' ? [1.55, 2.0, 0.5, 1.4] : it.slot === 'glasses' ? [0.86, 1.25, 0.3, 0.8] : it.slot === 'shirt' ? [1.0, 3.0, 2.5, 0.8] : [0.25, 1.4, 0.9, 0.05];
      dummy.root.rotation.y = turn;
      cam.position.set(0, y, d); cam.lookAt(0, look, 0);
      r.render(scene, cam);
      this.thumbs.set(it.id, r.domElement.toDataURL('image/png'));
    }
    dressMane(dummy, { hat: '', shirt: '', shoes: DEFAULT_SHOES, glasses: '' });
    r.dispose(); r.forceContextLoss();
  }
}
// a dark stand-in can with hose arms and legs (the shop's display form)
function mannequin(): Rig {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const dark = mat('#2a2630', { roughness: 0.6 }), hose = mat('#141216');
  const can = new THREE.Mesh(new THREE.CylinderGeometry(CAN_R, CAN_R, 0.98, 32), dark); can.position.y = 0.83; body.add(can);
  const limb = (x: number, y: number, len: number) => {
    const g = new THREE.Group(); g.position.set(x, y, 0);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), hose); t.position.y = -len / 2; g.add(t);
    const end = new THREE.Group(); end.position.y = -len; g.add(end);
    body.add(g); return g;
  };
  const armL = limb(0.36, 0.93, 0.36), armR = limb(-0.36, 0.93, 0.36);
  armL.rotation.z = 0.32; armR.rotation.z = -0.32;
  const legL = limb(0.13, 0.36, 0.26), legR = limb(-0.13, 0.36, 0.26);
  for (const l of [legL, legR]) { l.children[1].position.y = -0.255; const s = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), dark); s.scale.set(1, 0.7, 1.4); s.position.z = 0.06; l.children[1].add(s); }
  return { root, body, armL, armR, legL, legR };
}
