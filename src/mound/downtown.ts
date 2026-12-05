// Downtown, Beale and Main the way a Memphian sees them from the sidewalk: storefronts, signs, awnings, neon,
// the two Beale Street arches, the green lamp posts, the brick street, the Main Street Mall and South Main.
// Everything is redrawn in our own style from Jack's walking videos (29 Nov 2026); no video pixels are used.
// The block-by-block notes are in docs/downtown-reference.md.
//
// Each building is found in the OpenStreetMap data by its name (or the spot it stands on), and its face toward the
// named street gets a painted facade, set just in front of the plain wall. Local businesses keep their real names;
// national chains get made-up ones.
import * as THREE from 'three';
import { makeTreeKit } from './trees';
import type { Colliders } from './collide';
import type { RealData } from './real';
import { inLanes } from './lanes';

// ---------- the looks
interface Blade { text: string; bg: string; fg: string; at: number; y: number; w?: number; h?: number; shape?: 'tall' | 'round' | 'box'; neon?: boolean; sub?: string }
interface Awning { a: string; b?: string; text?: string; fg?: string; from?: number; to?: number; y?: number }
interface Look {
  wall: string; trim: string; floors: number; h?: number;
  brick?: boolean;
  win?: 'sash' | 'arch' | 'wide' | 'ribbon' | 'none' | 'shutter' | 'bigarch';
  winFrame?: string;
  bays?: number;
  store?: string; // storefront frame color
  band?: { text: string; bg: string; fg: string; neon?: boolean; script?: boolean };
  painted?: { text: string; fg: string; y: number; size?: number }; // ghost sign or painted lettering high on the wall
  flag?: boolean; // a stars-and-stripes mural across the top floors
  arcade?: boolean; // arched openings on the ground floor
  awning?: Awning;
  blades?: Blade[];
  braces?: boolean; // the steel braces holding up a facade with nothing behind it (Silky O'Sullivan's)
  marquee?: { text: string; sub?: string; at: number; w: number; bulbs?: string };
  roofRail?: boolean; // a roof patio railing
  lit?: number; // share of upper windows lit at night
}
type Spec = Look & { n?: string; at?: [number, number]; st: RegExp; also?: RegExp; also2?: Partial<Look> };

const BEALE = /^Beale Street$/;
const MAIN = /^(South |North )?Main Street$/;

// colors seen on the street
const K = {
  brownBrick: '#6a3a2a', redBrick: '#9a4a36', darkBrick: '#4e2c22', orangeBrick: '#b0643e', tanBrick: '#c49a6a',
  cream: '#e6d8b8', buff: '#d8c49a', stucco: '#d6c8aa', paleGrey: '#c8c4bc', green: '#2f5a3a', bealeGreen: '#3a6a4a',
  teal: '#3aa0a8', black: '#1a1a1c', white: '#f2efe8', red: '#c0262c', gold: '#e8b830', navy: '#1e2c50',
};

// ---------- Beale Street, Main to Ida B. Wells (blocks named by the cross streets on the street signs)
// Main → 2nd: the Orpheum on the corner, the lawn and Hansen building on one side, Lansky Bros. on the other.
// 2nd → B.B. King Blvd: the strip. 2nd's corner is B.B. King's across from Blues City Cafe.
// B.B. King Blvd → Rufus Thomas Blvd: Alfred's on the corner, Handy Park across.
// Rufus Thomas → Ida B. Wells: the Tin Roof corner, the Daisy theatres, the police station, then the arch.
const SPECS: Spec[] = [
  // ---- Main & Beale
  { n: 'The Orpheum', st: MAIN, also: BEALE, wall: '#c9b48e', trim: '#a8946e', floors: 5, h: 22, brick: true, win: 'sash', bays: undefined, store: '#3a3430', lit: 0.3,
    blades: [{ text: 'ORPHEUM', bg: '#b8401c', fg: '#ffd860', at: 0.97, y: 8, w: 1.5, h: 9, shape: 'tall', neon: true }],
    marquee: { text: 'ORPHEUM', sub: 'BROADWAY SEASON', at: 0.6, w: 9, bulbs: '#ffe080' },
    also2: { blades: [{ text: 'BROADWAY CLUB', bg: '#1a1a1c', fg: '#e8c040', at: 0.18, y: 6, w: 1.0, h: 4.5, shape: 'tall', neon: true }], marquee: undefined } },
  { n: 'Lansky Brothers Building', st: BEALE, also: /^South 2nd Street$/, wall: K.orangeBrick, trim: '#d8c090', floors: 3, h: 13, brick: true, win: 'sash', store: K.bealeGreen,
    band: { text: 'LANSKY BROS. · CLOTHIER TO THE KING', bg: K.bealeGreen, fg: K.white },
    blades: [{ text: 'CAFE', bg: K.black, fg: '#ff6a3a', at: 0.15, y: 6.5, w: 1.3, h: 3.8, shape: 'tall', neon: true, sub: 'ROCK' }] },
  // ---- 2nd → B.B. King Blvd, the side with B.B. King's (FedExForum behind it)
  { n: "B.B. King's Blues Club", st: BEALE, also: /^South 2nd Street$/, wall: K.darkBrick, trim: '#8a6a50', floors: 2, h: 9.5, brick: true, win: 'wide', store: K.black,
    band: { text: "B.B. KING'S BLUES CLUB", bg: K.black, fg: '#ffd040', neon: true },
    blades: [
      { text: "B.B. KING'S", bg: '#1c3a9a', fg: '#ffd040', at: 0.88, y: 6.5, w: 1.6, h: 5.5, shape: 'tall', neon: true, sub: 'BLUES CLUB' },
      { text: "B.B. KING'S", bg: '#c02a2a', fg: '#ffffff', at: 0.25, y: 6.5, w: 1.6, h: 5.5, shape: 'tall', neon: true, sub: 'BLUES CLUB' },
    ] },
  { n: "B.B. Kings Company Store", st: BEALE, wall: K.white, trim: K.black, floors: 2, h: 9, win: 'sash', store: K.black,
    band: { text: "B.B. KING'S COMPANY STORE", bg: K.black, fg: K.white } },
  { n: 'Memphis (musical gifts)', st: BEALE, wall: '#7a3a6a', trim: '#e0d0a0', floors: 2, h: 9, win: 'sash', store: '#3a2050',
    band: { text: 'MEMPHIS MUSIC', bg: '#2a1a40', fg: '#ff60d0', neon: true },
    blades: [{ text: 'Memphis', bg: '#2a2a2a', fg: '#ffd040', at: 0.5, y: 5.5, w: 2, h: 2, shape: 'round', neon: true }] },
  { at: [-4835, -1069], st: BEALE, wall: '#4a4048', trim: '#c8b8d8', floors: 2, h: 9, win: 'sash', store: '#2a2030',
    band: { text: "WALKIN' PANTS CURIOSITIES", bg: '#2a1a40', fg: '#c080ff', neon: true } },
  { n: "Flynn's Restaurant and Bar", st: BEALE, wall: K.redBrick, trim: '#e0d0b0', floors: 2, h: 9, brick: true, win: 'sash', store: K.green,
    band: { text: "TATER RED'S · LUCKY MOJOS", bg: '#7a1a1a', fg: '#ffd040' } },
  { n: 'A. Schwab', st: BEALE, wall: '#a85a3e', trim: '#e8dcc0', floors: 3, h: 13, brick: true, win: 'sash', store: '#2a3a5a', lit: 0.2,
    painted: { text: 'A. SCHWAB · DRY GOODS · EST. 1876', fg: '#f0e6d0', y: 11.2, size: 0.9 },
    awning: { a: '#c8202a', b: K.white, text: 'A. SCHWAB', fg: '#1e2c50' },
    blades: [{ text: 'A. Schwab', bg: K.white, fg: '#b0202a', at: 0.8, y: 5.6, w: 2.2, h: 1.3, shape: 'box' }] },
  { at: [-4795, -1054], st: BEALE, wall: '#8a4a34', trim: '#e0d0b0', floors: 3, h: 12, brick: true, win: 'sash', store: '#2a3a5a',
    awning: { a: '#c8202a', b: K.white } },
  { n: 'The Pig On Beale', st: BEALE, wall: K.brownBrick, trim: '#d8c8a8', floors: 2, h: 9, brick: true, win: 'sash', store: K.black,
    band: { text: 'THE PIG ON BEALE', bg: K.black, fg: '#ff8ab0', neon: true },
    blades: [{ text: 'PIG', bg: '#e0607a', fg: K.white, at: 0.85, y: 5.8, w: 1.8, h: 1.8, shape: 'round', neon: true, sub: 'ON BEALE' }] },
  { n: "Silky O'Sullivans", st: BEALE, wall: '#5a3428', trim: '#7a5038', floors: 3, h: 15, brick: true, win: 'bigarch', store: '#2a4a2a', braces: true, lit: 0,
    band: { text: "SILKY O'SULLIVAN'S", bg: '#1a3a1a', fg: '#f0d040', neon: true },
    blades: [{ text: '☘', bg: '#2a8a3a', fg: K.white, at: 0.05, y: 6.5, w: 1.9, h: 1.9, shape: 'round', neon: true, sub: "SILKY'S" }] },
  // ---- 2nd → B.B. King Blvd, the side with Blues City Cafe
  { n: 'Blues City Cafe', st: BEALE, also: /^South 2nd Street$/, wall: '#c07a4a', trim: K.bealeGreen, floors: 2, h: 9, brick: true, win: 'sash', store: K.bealeGreen,
    band: { text: 'BEST MEAL ON BEALE', bg: '#a01818', fg: K.white, neon: true },
    blades: [{ text: 'BLUES', bg: K.white, fg: '#c01818', at: 0.92, y: 6.6, w: 1.9, h: 2.4, shape: 'box', neon: true, sub: 'CITY CAFE' }] },
  { n: 'Blues City Box Office', st: BEALE, wall: '#8a5a3a', trim: K.bealeGreen, floors: 2, h: 9, brick: true, win: 'sash', store: K.bealeGreen,
    band: { text: 'OPEN LATE · LIVE MUSIC', bg: '#a01818', fg: K.white, neon: true } },
  { n: 'Blues City General Store', st: BEALE, wall: '#7a4a32', trim: '#e0d0b0', floors: 2, h: 9, brick: true, win: 'sash', store: K.green,
    band: { text: 'BLUES CITY GENERAL STORE', bg: K.green, fg: K.white } },
  { n: 'Club 152 On Beale', st: BEALE, wall: '#3a3a40', trim: '#9a9aa8', floors: 3, h: 12, win: 'wide', store: K.black,
    band: { text: 'CLUB 152', bg: K.black, fg: '#40d0ff', neon: true } },
  { n: 'Burrito Blues Mexican Grill', st: BEALE, wall: '#d8b060', trim: '#7a3a2a', floors: 2, h: 9, win: 'sash', store: '#7a3a2a',
    band: { text: 'BURRITO BLUES', bg: '#7a3a2a', fg: '#ffd040' } },
  { at: [-4784, -1098], st: BEALE, wall: '#7a3a2a', trim: K.bealeGreen, floors: 2, h: 9, brick: true, win: 'sash', store: K.bealeGreen,
    band: { text: "KING'S PALACE CAFE", bg: K.bealeGreen, fg: '#ffe0a0' },
    awning: { a: '#b8282e', b: K.white, text: '162', fg: K.white } },
  { at: [-4775, -1095], st: BEALE, wall: '#6a5040', trim: '#e0d0b0', floors: 2, h: 9, brick: true, win: 'sash', store: '#5a2a1a',
    band: { text: 'GUMBO · BLUES · BBQ', bg: K.black, fg: '#ff3030', neon: true } },
  { n: 'Beale Street Tap Room', st: BEALE, wall: '#5a3a2a', trim: '#c8b8a0', floors: 2, h: 9, brick: true, win: 'sash', store: K.black,
    band: { text: 'BEALE STREET TAP ROOM', bg: K.black, fg: '#f0c040', neon: true } },
  { n: 'Blues Hall', st: BEALE, wall: '#4a8a78', trim: '#e0e8e0', floors: 2, h: 9, win: 'sash', store: '#2e6a5a',
    band: { text: 'JUKE JOINT · DELTA BLUES', bg: '#1a2a2a', fg: '#60d0ff', neon: true },
    awning: { a: '#2f7a5a' },
    blades: [{ text: 'BLUES HALL', bg: '#2a4a6a', fg: K.white, at: 0.85, y: 6.2, w: 2.0, h: 1.5, shape: 'box', sub: 'JUKE JOINT' }] },
  { n: 'Rum Boogie Cafe', st: BEALE, also: /^South B\. B\. King Boulevard$/, wall: '#6a3a2a', trim: '#e0d0b0', floors: 2, h: 9.5, brick: true, win: 'sash', store: K.black,
    awning: { a: '#2a6a3a', b: '#b8282e' },
    blades: [
      { text: 'RUM', bg: '#1a1a1c', fg: '#ff5a2a', at: 0.92, y: 6.4, w: 1.9, h: 1.9, shape: 'round', neon: true, sub: 'BOOGIE' },
      { text: 'Rum Boogie', bg: '#2a3aa0', fg: '#ffd040', at: 0.55, y: 6.6, w: 1.4, h: 3.2, shape: 'tall', neon: true, sub: 'CAFE' },
    ] },
  // ---- B.B. King Blvd → Rufus Thomas
  { at: [-4714, -1033], st: BEALE, wall: '#d8c8a8', trim: '#6a4a3a', floors: 1, h: 5, win: 'none', store: '#3a2a20', roofRail: true,
    band: { text: 'PATIO BAR', bg: '#2a5a9a', fg: K.white, neon: true } },
  { n: "Alfred's", at: [-4700, -1030], st: BEALE, also: /^South B\. B\. King Boulevard$/, wall: '#dccaa6', trim: '#8a6a4a', floors: 3, h: 13.5, win: 'shutter', arcade: true, store: '#7a2a20', lit: 0.4,
    awning: { a: '#1f5a3a', text: "WORLD FAMOUS ALFRED'S ON BEALE STREET", fg: K.white },
    blades: [{ text: "ALFRED'S", bg: '#c01818', fg: K.white, at: 0.15, y: 6.2, w: 1.9, h: 1.9, shape: 'round', neon: true }] },
  { at: [-4676, -1033], st: BEALE, wall: '#8a5a3a', trim: '#e0d0b0', floors: 2, h: 8.5, brick: true, win: 'sash', store: '#8a1a1a',
    band: { text: "DYER'S BURGERS · SINCE 1912", bg: '#8a1a1a', fg: '#ffe080', neon: true } },
  { at: [-4665, -1029], st: BEALE, wall: '#e0a050', trim: '#2a5a8a', floors: 2, h: 8.5, win: 'sash', store: '#2a5a8a',
    band: { text: "WET WALLY'S DAIQUIRIS", bg: '#2a5a8a', fg: '#ffe060', neon: true } },
  // ---- Rufus Thomas → Ida B. Wells
  { at: [-4629, -1020], st: BEALE, also: /^Rufus Thomas Boulevard$/, wall: '#8a3e2e', trim: '#2a4a9a', floors: 2, h: 9.5, brick: true, win: 'wide', winFrame: '#b8282e', store: '#2a4a9a',
    band: { text: 'DRINKS TO GO', bg: '#2a4a9a', fg: '#ff4040', neon: true },
    blades: [{ text: 'Tin Top', bg: '#8a1a2a', fg: K.white, at: 0.85, y: 6.2, w: 1.3, h: 3, shape: 'tall', neon: true, sub: 'LIVE MUSIC' }] },
  { n: 'Green Room', st: BEALE, wall: '#3a4a3a', trim: '#a0c0a0', floors: 2, h: 8, win: 'wide', store: K.black,
    band: { text: 'GREEN ROOM', bg: K.black, fg: '#40ff80', neon: true } },
  { at: [-4593, -1020], st: BEALE, wall: '#a86a4a', trim: '#e0d0b0', floors: 2, h: 8, brick: true, win: 'sash', store: K.black,
    band: { text: 'PEOPLES ON BEALE · POOL', bg: K.black, fg: '#ffb040', neon: true } },
  { at: [-4568, -1003], st: BEALE, wall: '#e8dcc0', trim: '#a8946e', floors: 2, h: 11, win: 'none', store: '#3a2a2a', arcade: true,
    painted: { text: 'DAISY', fg: '#8a6a4a', y: 8.6, size: 1.4 } },
  { at: [-4545, -1019], st: BEALE, wall: '#6a3a2a', trim: '#d8c8a8', floors: 2, h: 8, brick: true, win: 'sash', store: '#1a2a4a',
    band: { text: "LEW'S BLUE NOTE", bg: '#1a2a4a', fg: '#60a0ff', neon: true } },
  { n: 'New Daisy Theatre', st: BEALE, wall: '#c8a870', trim: '#e8e0c8', floors: 2, h: 12, brick: true, win: 'none', store: '#2a2a3a',
    marquee: { text: 'WELCOME TO', sub: 'BEALE STREET', at: 0.5, w: 8, bulbs: '#ffe8a0' },
    blades: [{ text: 'DAISY', bg: '#2a3a6a', fg: '#ffe060', at: 0.18, y: 7, w: 1.2, h: 4, shape: 'tall', neon: true, sub: 'NEW' }] },
  { n: 'Memphis Police Department - Entertainment District Unit', st: BEALE, wall: '#d8c8a8', trim: '#3a3a4a', floors: 2, h: 11, win: 'sash', store: '#1a2030', flag: true,
    blades: [{ text: 'POLICE', bg: '#1a2a5a', fg: K.white, at: 0.15, y: 6.5, w: 1.1, h: 4.4, shape: 'tall', neon: true }] },
];

// ---------- the Main Street Mall and South Main
const MAIN_SPECS: Spec[] = [
  { n: 'Majestic Grille', at: [-4964, -1254], st: MAIN, wall: '#d8ccb0', trim: '#9a8a6a', floors: 4, h: 16, win: 'sash', store: '#3a1a1a',
    blades: [{ text: 'MAJESTIC', bg: '#8a1a1a', fg: '#ffe080', at: 0.5, y: 8, w: 1.4, h: 6, shape: 'tall', neon: true }] },
  { n: 'Kress Building', st: MAIN, wall: '#ecdcb0', trim: '#d0a040', floors: 5, h: 18, win: 'sash', store: '#3a3a3a',
    painted: { text: 'KRESS', fg: '#c8901c', y: 16.6, size: 1.8 } },
  { at: [-4790, -1693], st: MAIN, also: /^Madison Avenue$/, wall: K.white, trim: '#b8b0a0', floors: 2, h: 9, win: 'wide', store: '#3a3a3a',
    band: { text: 'Walgrins', bg: K.white, fg: '#d01818', script: true } },
  { n: 'Blue Plate Cafe', at: [-4744, -1712], st: /^Court Avenue$/, wall: '#c8b898', trim: '#2a3a6a', floors: 3, h: 12, win: 'sash', store: '#2a3a6a',
    band: { text: 'BLUE PLATE CAFE', bg: '#2a3a6a', fg: K.white } },
];

const SOUTH_MAIN_SPECS: Spec[] = [
  // the Arcade, Memphis's oldest cafe, on the corner of Main and G.E. Patterson
  { at: [-5352, -295], st: MAIN, wall: '#e8d8a8', trim: '#b8282e', floors: 2, h: 8.5, win: 'wide', store: '#9a1a1a',
    band: { text: 'ARCADE RESTAURANT', bg: '#b8282e', fg: K.white, neon: true },
    blades: [{ text: 'Arcade', bg: '#b8282e', fg: '#60e0c0', at: 0.92, y: 5.4, w: 1.4, h: 2.6, shape: 'tall', neon: true, sub: 'RESTAURANT' }] },
];

// ---------- painting
let PX = 20; // texture pixels per meter (named storefronts; the plain ones use fewer)

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function fit(g: CanvasRenderingContext2D, text: string, maxW: number, size: number, font = 'Arial Black, Arial, Helvetica, sans-serif', weight = 'bold') {
  let s = size;
  for (; s > 6; s -= 1) { g.font = `${weight} ${s}px ${font}`; if (g.measureText(text).width <= maxW) break; }
  return s;
}

// a facade texture and its night glow
function paintFacade(L: Look, len: number, h: number, seed: number, px = PX) {
  const W = Math.min(1024, Math.ceil(len * px)), H = Math.min(1024, Math.ceil(h * px));
  const sx = W / len, sy = H / h; // pixels per meter
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  // the night glow only needs half the detail
  const l = document.createElement('canvas'); l.width = Math.ceil(W / 2); l.height = Math.ceil(H / 2); const lg = l.getContext('2d')!;
  lg.fillStyle = '#000'; lg.fillRect(0, 0, l.width, l.height); lg.scale(0.5, 0.5);
  const R = rng(seed);
  const Y = (m: number) => H - m * sy; // meters up from the sidewalk to canvas y
  // wall
  g.fillStyle = L.wall; g.fillRect(0, 0, W, H);
  if (L.brick) {
    // brick coursing and a few darker bricks
    g.fillStyle = 'rgba(0,0,0,0.10)';
    for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
    for (let i = 0; i < (W * H) / 40; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.07)'; g.fillRect(Math.floor(R() * W), Math.floor(R() * H / 3) * 3, 4, 2); }
  } else {
    for (let i = 0; i < (W * H) / 60; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)'; g.fillRect(Math.floor(R() * W), Math.floor(R() * H), 2, 2); }
  }
  const GH = Math.min(4.4, h - 0.6); // the storefront story
  const top = h - 0.7;
  // cornice and the band between the shop and the floors above
  g.fillStyle = L.trim; g.fillRect(0, Y(h), W, 0.7 * sy);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, Y(top), W, 0.12 * sy);
  for (let x = 4; x < W; x += 10) { g.fillStyle = L.trim; g.fillRect(x, Y(top), 4, 0.18 * sy); }
  if (L.floors > 1) { g.fillStyle = L.trim; g.fillRect(0, Y(GH + 0.35), W, 0.35 * sy); }
  // upper floors
  const nUp = L.floors - 1;
  if (nUp > 0 && L.win !== 'none') {
    const fh = (top - GH - 0.35) / nUp;
    const bays = L.bays ?? Math.max(1, Math.round(len / (L.win === 'bigarch' ? 5.5 : L.win === 'wide' ? 4 : 2.8)));
    const bw = len / bays;
    for (let f = 0; f < nUp; f++) {
      const y0 = GH + 0.35 + f * fh;
      if (L.win === 'ribbon') {
        const wy = y0 + fh * 0.25, wh = fh * 0.5;
        g.fillStyle = '#2a3440'; g.fillRect(0.3 * sx, Y(wy + wh), W - 0.6 * sx, wh * sy);
        if (R() < (L.lit ?? 0.4)) { lg.fillStyle = '#ffe0a0'; lg.fillRect(0.3 * sx, Y(wy + wh), W - 0.6 * sx, wh * sy); }
        continue;
      }
      if (L.win === 'bigarch' && f < nUp - 1) continue; // Silky's: the big arches are at the top
      for (let b = 0; b < bays; b++) {
        const cx = (b + 0.5) * bw;
        let ww = L.win === 'wide' ? bw * 0.7 : L.win === 'bigarch' ? bw * 0.75 : Math.min(1.3, bw * 0.45);
        let wh = L.win === 'bigarch' ? fh * nUp * 0.62 : fh * 0.58;
        const wy = L.win === 'bigarch' ? GH + 0.35 + fh * (nUp - 1) * 0.5 : y0 + fh * 0.2;
        if (L.win === 'bigarch') ww = Math.min(ww, wh * 0.8);
        const x0 = (cx - ww / 2) * sx, x1 = (cx + ww / 2) * sx, yt = Y(wy + wh), yb = Y(wy);
        const arch = L.win === 'arch' || L.win === 'bigarch';
        const path = (k: CanvasRenderingContext2D, pad: number) => {
          k.beginPath();
          if (arch) { const r = (x1 - x0) / 2 + pad; k.moveTo(x0 - pad, yb + pad); k.lineTo(x0 - pad, yt + r); k.arc((x0 + x1) / 2, yt + r, r, Math.PI, 0); k.lineTo(x1 + pad, yb + pad); k.closePath(); }
          else k.rect(x0 - pad, yt - pad, x1 - x0 + pad * 2, yb - yt + pad * 2);
        };
        g.fillStyle = L.winFrame ?? L.trim; path(g, 3); g.fill();
        // Silky's arches are open to the sky: the facade has nothing behind it
        if (L.win === 'bigarch') { g.fillStyle = '#9ab8d0'; path(g, 0); g.fill(); g.fillStyle = 'rgba(60,110,60,0.6)'; g.fillRect(x0, yb - (yb - yt) * 0.3, x1 - x0, (yb - yt) * 0.3); continue; }
        const gr = g.createLinearGradient(x0, yt, x1, yb); gr.addColorStop(0, '#8aa4bc'); gr.addColorStop(0.5, '#34445a'); gr.addColorStop(1, '#1c2430');
        g.fillStyle = gr; path(g, 0); g.fill();
        g.fillStyle = L.winFrame ?? L.trim; g.fillRect(x0, (yt + yb) / 2 - 1, x1 - x0, 2); if (L.win !== 'wide') g.fillRect((x0 + x1) / 2 - 1, yt, 2, yb - yt);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x0 - 3, yb + 3, x1 - x0 + 6, 3); // sill shadow
        if (L.win === 'shutter') { g.fillStyle = '#2a3a2a'; g.fillRect(x0 - 0.45 * sx, yt, 0.4 * sx, yb - yt); g.fillRect(x1 + 0.05 * sx, yt, 0.4 * sx, yb - yt); }
        if (R() < (L.lit ?? 0.35)) { lg.fillStyle = R() < 0.75 ? '#ffd890' : '#c8e0ff'; path(lg, 0); lg.fill(); }
      }
    }
  }
  if (L.flag) {
    // a stars-and-stripes mural across the upper floor
    const y0 = GH + 0.6, y1 = top - 0.2, x1 = W;
    for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? K.white : '#b8282e'; g.fillRect(0, Y(y0 + ((y1 - y0) * (k + 1)) / 7), x1, ((y1 - y0) / 7) * sy + 1); }
    g.fillStyle = '#1e2c6a'; g.fillRect(0, Y(y1), W * 0.4, (y1 - y0) * 0.55 * sy);
    g.fillStyle = K.white; for (let i = 0; i < 18; i++) g.fillRect(((i % 6) + 0.4) * (W * 0.4) / 6, Y(y1) + (Math.floor(i / 6) + 0.4) * (y1 - y0) * 0.55 * sy / 3, 3, 3);
  }
  if (L.painted) {
    const p = L.painted, s = fit(g, p.text, W * 0.9, (p.size ?? 1) * sy);
    g.font = `bold ${s}px Georgia, 'Times New Roman', serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = p.fg; g.globalAlpha = 0.9; g.fillText(p.text, W / 2, Y(p.y)); g.globalAlpha = 1;
  }
  // the storefront story
  const store = L.store ?? '#2a2a2a';
  if (L.arcade) {
    const n = Math.max(2, Math.round(len / 3.6)), aw = len / n;
    for (let i = 0; i < n; i++) {
      const x0 = (i * aw + 0.45) * sx, x1 = ((i + 1) * aw - 0.45) * sx, r = (x1 - x0) / 2, yb = Y(0), yt = Y(GH - 0.3) + r;
      g.fillStyle = '#2a2420'; g.beginPath(); g.moveTo(x0, yb); g.lineTo(x0, yt); g.arc((x0 + x1) / 2, yt, r, Math.PI, 0); g.lineTo(x1, yb); g.fill();
      lg.fillStyle = '#ffc070'; lg.globalAlpha = 0.6; lg.beginPath(); lg.moveTo(x0, yb); lg.lineTo(x0, yt); lg.arc((x0 + x1) / 2, yt, r, Math.PI, 0); lg.lineTo(x1, yb); lg.fill(); lg.globalAlpha = 1;
    }
  } else {
    g.fillStyle = store; g.fillRect(0, Y(GH), W, GH * sy);
    const n = Math.max(1, Math.round(len / 3.2)), pw = len / n;
    const doorBay = Math.floor(R() * n);
    for (let i = 0; i < n; i++) {
      const x0 = (i * pw + 0.3) * sx, x1 = ((i + 1) * pw - 0.3) * sx;
      const door = i === doorBay;
      const yt = Y(Math.min(3.0, GH - 0.8)), yb = Y(door ? 0.02 : 0.55);
      const gr = g.createLinearGradient(x0, yt, x1, yb); gr.addColorStop(0, '#6a8098'); gr.addColorStop(0.6, '#26303c'); gr.addColorStop(1, '#151a20');
      g.fillStyle = gr; g.fillRect(x0, yt, x1 - x0, yb - yt);
      if (door) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x0 + (x1 - x0) * 0.3, yt + 4, (x1 - x0) * 0.4, yb - yt - 4); }
      // transom
      g.fillStyle = '#3a4656'; g.fillRect(x0, Y(GH - 0.35), x1 - x0, (GH - 0.35 - Math.min(3.0, GH - 0.8) - 0.1) * sy);
      if (R() < 0.8) { const lgr = lg.createLinearGradient(0, yt, 0, yb); lgr.addColorStop(0, R() < 0.5 ? '#e0a050' : '#d0b080'); lgr.addColorStop(1, '#3a2410'); lg.fillStyle = lgr; lg.globalAlpha = 0.7; lg.fillRect(x0, yt, x1 - x0, yb - yt); lg.globalAlpha = 1; }
    }
    // kickplate tiles
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, Y(0.55), W, 0.55 * sy);
  }
  // the sign band over the shop
  if (L.band) {
    const b = L.band, bx = W * 0.06, bw = W * 0.88, by = Y(GH - 0.05), bh = 0.75 * sy;
    g.fillStyle = b.bg; g.fillRect(bx, by, bw, bh);
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh);
    const font = b.script ? "'Brush Script MT', 'Segoe Script', cursive" : 'Arial Black, Arial, Helvetica, sans-serif';
    const s = fit(g, b.text, bw * 0.94, bh * 0.78, font, b.script ? 'bold' : 'bold');
    for (const k of b.neon ? [g, lg] : [g]) {
      k.font = `bold ${s}px ${font}`; k.textAlign = 'center'; k.textBaseline = 'middle';
      if (k === g && b.neon) { g.shadowColor = b.fg; g.shadowBlur = 6; }
      k.fillStyle = b.fg; k.fillText(b.text, W / 2, by + bh / 2 + 1);
      g.shadowBlur = 0;
    }
  }
  const tex = (cv: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  return { map: tex(c), lit: tex(l) };
}

// a sign face: text on a colored board, vertical letters on the tall ones
function paintSign(B: Blade, w: number, h: number) {
  const W = Math.max(32, Math.ceil(w * 48)), H = Math.max(32, Math.ceil(h * 48));
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const round = B.shape === 'round';
  g.fillStyle = round ? 'rgba(0,0,0,0)' : B.bg; g.fillRect(0, 0, W, H);
  if (round) { g.fillStyle = B.bg; g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 1, 0, Math.PI * 2); g.fill(); g.strokeStyle = B.fg; g.lineWidth = W * 0.05; g.beginPath(); g.arc(W / 2, H / 2, W / 2 - W * 0.06, 0, Math.PI * 2); g.stroke(); }
  else { g.strokeStyle = B.fg; g.lineWidth = Math.max(2, W * 0.04); g.strokeRect(g.lineWidth, g.lineWidth, W - g.lineWidth * 2, H - g.lineWidth * 2); }
  g.fillStyle = B.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (B.neon) { g.shadowColor = B.fg; g.shadowBlur = 8; }
  if (B.shape === 'tall') {
    // letters stacked top to bottom, with a little line across the bottom
    const letters = [...B.text.replace(/ /g, '')];
    const subH = B.sub ? H * 0.12 : 0;
    const lh = (H - subH - H * 0.06) / letters.length;
    const s = Math.min(lh * 0.92, W * 0.7);
    g.font = `bold ${s}px Arial Black, Arial, Helvetica, sans-serif`;
    letters.forEach((ch, i) => g.fillText(ch, W / 2, H * 0.04 + lh * (i + 0.5)));
    if (B.sub) { const ss = fit(g, B.sub, W * 0.86, subH * 0.6); g.font = `bold ${ss}px Arial, Helvetica, sans-serif`; g.fillText(B.sub, W / 2, H - subH * 0.6); }
  } else {
    const main = B.text, sub = B.sub;
    const s = fit(g, main, W * (round ? 0.72 : 0.86), H * (sub ? 0.42 : 0.6), /[a-z]/.test(main) ? "Georgia, 'Times New Roman', serif" : undefined);
    g.font = `bold ${s}px ${/[a-z]/.test(main) ? "Georgia, 'Times New Roman', serif" : 'Arial Black, Arial, Helvetica, sans-serif'}`;
    g.fillText(main, W / 2, sub ? H * 0.42 : H / 2);
    if (sub) { const ss = fit(g, sub, W * (round ? 0.6 : 0.8), H * 0.2); g.font = `bold ${ss}px Arial, Helvetica, sans-serif`; g.fillText(sub, W / 2, H * 0.72); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// arched lettering for the Beale Street gateway arches: big bubble letters along the curve and a plaque under it
function paintArch(big: string, plaque: string) {
  const W = 1024, H = 384;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const l = document.createElement('canvas'); l.width = W; l.height = H; const lg = l.getContext('2d')!;
  lg.fillStyle = '#000'; lg.fillRect(0, 0, W, H);
  const cx = W / 2, cy = 900, r = 800; // a gentle arc
  const letters = [...big];
  const span = 0.62; // radians across
  letters.forEach((ch, i) => {
    if (ch === ' ') return;
    const a = -Math.PI / 2 - span / 2 + (span * (i + 0.5)) / letters.length;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    for (const k of [g, lg]) {
      k.save(); k.translate(x, y); k.rotate(a + Math.PI / 2);
      k.font = `bold ${ch !== ch.toUpperCase() ? 62 : 104}px Arial Black, Arial, Helvetica, sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle';
      if (k === g) { g.lineWidth = 16; g.strokeStyle = '#123a52'; g.strokeText(ch, 0, 0); g.fillStyle = '#5ac8e0'; g.fillText(ch, 0, 0); g.fillStyle = '#fffbe0'; for (let d = -30; d <= 30; d += 20) g.fillRect(d - 3, -6, 6, 6); }
      else { k.fillStyle = '#7ad8f0'; k.fillText(ch, 0, 0); }
      k.restore();
    }
  });
  // the plaque
  g.fillStyle = '#1e2a34'; g.beginPath(); g.roundRect(W / 2 - 190, 210, 380, 64, 14); g.fill();
  g.strokeStyle = '#c8d0d8'; g.lineWidth = 4; g.beginPath(); g.roundRect(W / 2 - 182, 216, 364, 52, 10); g.stroke();
  g.fillStyle = '#e8eef2'; g.font = 'bold 40px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(plaque, W / 2, 243);
  lg.fillStyle = '#9ab0c0'; lg.font = 'bold 40px Georgia, serif'; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillText(plaque, W / 2, 243);
  const t = (cv: HTMLCanvasElement) => { const x = new THREE.CanvasTexture(cv); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
  return { map: t(c), lit: t(l) };
}

// ---------- geometry helpers
type Line = number[];
function linesOf(D: RealData, re: RegExp): Line[] { return D.roads.filter((r) => r.n && re.test(r.n)).map((r) => r.p); }
function nearest(lines: Line[], x: number, z: number) {
  let best = { d: Infinity, x: 0, z: 0, tx: 1, tz: 0 };
  for (const p of lines) for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    const qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz);
    if (d < best.d) { const l = Math.sqrt(L2); best = { d, x: qx, z: qz, tx: dx / l, tz: dz / l }; }
  }
  return best;
}
// how far a spot is from a building outline (0 when it is inside)
function distTo(p: number[], x: number, z: number) {
  let inside = false, d = Infinity;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i + 1] > z) !== (p[j + 1] > z) && x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) inside = !inside;
    d = Math.min(d, nearest([[p[j], p[j + 1], p[i], p[i + 1]]], x, z).d);
  }
  return inside ? 0 : d;
}
const centroid = (p: number[]) => { let x = 0, z = 0; const n = p.length / 2; for (let k = 0; k < p.length; k += 2) { x += p[k]; z += p[k + 1]; } return [x / n, z / n]; };

interface Face { ax: number; az: number; ex: number; ez: number; len: number; nx: number; nz: number }
// the edge of a building outline that faces the street
function faceToward(p: number[], lines: Line[]): Face | null {
  const [cx, cz] = centroid(p), n = p.length / 2;
  let best: Face | null = null, bs = Infinity;
  for (let i = 0; i < n; i++) {
    const ax = p[i * 2], az = p[i * 2 + 1], ex = p[((i + 1) % n) * 2], ez = p[((i + 1) % n) * 2 + 1];
    const len = Math.hypot(ex - ax, ez - az); if (len < 2.5) continue;
    let nx = (ez - az) / len, nz = -(ex - ax) / len;
    const mx = (ax + ex) / 2, mz = (az + ez) / 2;
    if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; }
    const q = nearest(lines, mx, mz);
    if (q.d > 30) continue;
    if (nx * (q.x - mx) + nz * (q.z - mz) <= 0) continue; // faces away from the street
    const s = q.d + 12 / len;
    if (s < bs) { bs = s; best = { ax, az, ex, ez, len, nx, nz }; }
  }
  return best;
}

// a group whose local x runs along the face and local z points out to the street
function faceFrame(f: Face) {
  const gr = new THREE.Group();
  const th = Math.atan2(f.nx, f.nz);
  const lx = Math.cos(th), lz = -Math.sin(th); // where local +x points
  const tx = (f.ex - f.ax) / f.len, tz = (f.ez - f.az) / f.len;
  if (lx * tx + lz * tz > 0) gr.position.set(f.ax, 0, f.az); else gr.position.set(f.ex, 0, f.ez);
  gr.rotation.y = th;
  return gr;
}

// ---------- the build
export interface Downtown { root: THREE.Group; setNight(n: number): void; dressed: Set<number>; glows: [THREE.Material, number, number][] }

export function buildDowntown(D: RealData, C: Colliders, lowSpec: boolean, reserve: Set<number> = new Set()): Downtown {
  const root = new THREE.Group(); root.name = 'downtown';
  // where each storefront is: x/z a camera spot out in the street (for testing), door = the middle of the shopfront on the sidewalk
  const spots: { n: string; x: number; z: number; yaw: number; door: { x: number; z: number; yaw: number } }[] = []; root.userData.spots = spots;
  PX = lowSpec ? 14 : 20;
  const GEN = lowSpec ? 8 : 12; // the plain storefronts
  const dayGlow: [THREE.MeshStandardMaterial, number, number][] = []; // [material, day, night]
  const glow = (m: THREE.MeshStandardMaterial, day: number, night: number) => { dayGlow.push([m, day, night]); return m; };
  const named = new Map<string, number[]>();
  D.buildings.forEach((b, i) => { if (b.n) (named.get(b.n) ?? named.set(b.n, []).get(b.n)!).push(i); });
  const cents = D.buildings.map((b) => centroid(b.p));
  const used = new Set<number>();
  const find = (s: Spec, lines: Line[]): number => {
    // by name: the one with that name nearest the street (or nearest the given spot); by spot: the building there
    const cand = s.n ? named.get(s.n) ?? [] : [];
    const pick = (ids: number[]) => {
      let bi = -1, bd = Infinity;
      for (const i of ids) {
        if (used.has(i)) continue;
        const [x, z] = cents[i];
        const d = s.at ? distTo(D.buildings[i].p, s.at[0], s.at[1]) : nearest(lines, x, z).d;
        if (d < bd) { bd = d; bi = i; }
      }
      return s.at && bd > 12 ? -1 : bi;
    };
    if (cand.length) return pick(cand);
    if (!s.at) return -1;
    const near: number[] = [];
    cents.forEach(([x, z], i) => { if (Math.abs(x - s.at![0]) < 40 && Math.abs(z - s.at![1]) < 40 && D.buildings[i].r !== 1 && D.buildings[i].r !== 2) near.push(i); });
    return pick(near);
  };
  const plane = (w: number, h: number, m: THREE.Material) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#2a2c30', roughness: 0.5, metalness: 0.6 });
  const signCache = new Map<string, THREE.MeshStandardMaterial>();
  const signMat = (B: Blade, w: number, h: number) => {
    const k = `${B.text}|${B.sub}|${B.bg}|${B.fg}|${B.shape}|${w}|${h}`;
    let m = signCache.get(k);
    if (!m) {
      const t = paintSign(B, w, h);
      m = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0, roughness: 0.5, transparent: B.shape === 'round', alphaTest: B.shape === 'round' ? 0.5 : 0 });
      glow(m, B.neon ? 0.12 : 0, B.neon ? 0.95 : 0.35);
      signCache.set(k, m);
    }
    return m;
  };

  // a facade on one face of a building
  // `corner`: the cross street; sign positions (0..1 along the face) count 1 as the end at that corner
  function dress(f: Face, L: Look, seed: number, corner?: Line[], px = PX) {
    const h = L.h ?? L.floors * 3.9 + 1;
    const fr = faceFrame(f);
    let flip = false;
    if (corner?.length) {
      const th = fr.rotation.y, ox = fr.position.x, oz = fr.position.z;
      flip = nearest(corner, ox, oz).d < nearest(corner, ox + Math.cos(th) * f.len, oz - Math.sin(th) * f.len).d;
    }
    const U = (a: number) => (flip ? 1 - a : a);
    const { map, lit } = paintFacade(L, f.len, h, seed, px);
    const m = glow(new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: lit, emissiveIntensity: 0, roughness: 0.85 }), 0, 0.9);
    const p = plane(f.len, h, m); p.position.set(f.len / 2, h / 2, 0.07); p.receiveShadow = true; fr.add(p);
    // a little cornice ledge so the top edge reads
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(f.len, 0.35, 0.45), new THREE.MeshStandardMaterial({ color: L.trim, roughness: 0.8 }));
    ledge.position.set(f.len / 2, h - 0.2, 0.2); ledge.castShadow = !lowSpec; fr.add(ledge);
    // awning
    if (L.awning) {
      const A = L.awning, a0 = (A.from ?? 0.06) * f.len, a1 = (A.to ?? 0.94) * f.len, aw = a1 - a0, ay = A.y ?? 3.9, dep = 1.5, drop = 0.7;
      const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d')!;
      g.fillStyle = A.a; g.fillRect(0, 0, 256, 64);
      if (A.b) { g.fillStyle = A.b; for (let x = 0; x < 256; x += 32) g.fillRect(x + 16, 0, 16, 64); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(aw / 2)), 1);
      const am = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide });
      const slope = Math.hypot(dep, drop);
      const s = plane(aw, slope, am); s.position.set(a0 + aw / 2, ay - drop / 2, 0.07 + dep / 2); s.rotation.x = -Math.PI / 2 + Math.atan2(drop, dep); s.castShadow = !lowSpec; fr.add(s);
      // the valance, with lettering when it has any
      const vc = document.createElement('canvas'); vc.width = Math.min(1024, Math.ceil(aw * 40)); vc.height = 16; const vg = vc.getContext('2d')!;
      vg.fillStyle = A.a; vg.fillRect(0, 0, vc.width, 16);
      if (A.text) { const sz = fit(vg, A.text, vc.width * 0.95, 13, 'Arial, Helvetica, sans-serif'); vg.font = `bold ${sz}px Arial, Helvetica, sans-serif`; vg.fillStyle = A.fg ?? '#fff'; vg.textAlign = 'center'; vg.textBaseline = 'middle'; vg.fillText(A.text, vc.width / 2, 9); }
      else if (A.b) { vg.fillStyle = A.b; for (let x = 0; x < vc.width; x += 16) vg.fillRect(x + 8, 0, 8, 16); }
      const vt = new THREE.CanvasTexture(vc); vt.colorSpace = THREE.SRGBColorSpace;
      const v = plane(aw, 0.4, new THREE.MeshStandardMaterial({ map: vt, roughness: 0.9, side: THREE.DoubleSide })); v.position.set(a0 + aw / 2, ay - drop - 0.2, 0.07 + dep); fr.add(v);
    }
    // projecting signs
    for (const B of L.blades ?? []) {
      const w = B.w ?? 1.4, hh = B.h ?? 3, x = Math.max(0.3, Math.min(f.len - 0.3, U(B.at) * f.len)), out = 0.35 + w / 2;
      const m2 = signMat(B, w, hh);
      const sg = new THREE.Group(); sg.position.set(x, B.y, 0);
      if (B.shape !== 'round') { const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, hh + 0.12, w + 0.12), darkMetal); box.position.z = out; sg.add(box); }
      else { const rim = new THREE.Mesh(new THREE.CylinderGeometry(w / 2 + 0.04, w / 2 + 0.04, 0.14, 24), darkMetal); rim.rotation.z = Math.PI / 2; rim.position.z = out; sg.add(rim); }
      for (const sd of [1, -1]) { const pl = plane(w, hh, m2); pl.rotation.y = (sd * Math.PI) / 2; pl.position.set(sd * 0.09, 0, out); sg.add(pl); }
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.4), darkMetal); arm.position.set(0, hh / 2 - 0.1, 0.2); sg.add(arm);
      fr.add(sg);
    }
    // a theatre marquee with chase lights
    if (L.marquee) {
      const Mq = L.marquee, mw = Math.min(Mq.w, f.len - 0.4), mx = Math.max(mw / 2 + 0.2, Math.min(f.len - mw / 2 - 0.2, U(Mq.at) * f.len)), md = 2.2, mh = 1.5, my = 4.6;
      const B: Blade = { text: Mq.text, sub: Mq.sub, bg: '#f4f0e4', fg: '#1a1a1a', at: 0, y: 0 };
      const front = signMat({ ...B, shape: 'box', neon: true }, mw, mh);
      const side = signMat({ ...B, shape: 'box', neon: true }, md, mh);
      const body = new THREE.Mesh(new THREE.BoxGeometry(mw, mh, md), [side, side, darkMetal, darkMetal, front, front]);
      body.position.set(mx, my, 0.07 + md / 2); body.castShadow = !lowSpec; fr.add(body);
      const bulbs = glow(new THREE.MeshStandardMaterial({ color: Mq.bulbs ?? '#ffe080', emissive: Mq.bulbs ?? '#ffe080', emissiveIntensity: 0.3 }), 0.4, 1.4);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(mw + 0.1, 0.16, md + 0.1), bulbs); bar.position.set(mx, my - mh / 2 - 0.1, 0.07 + md / 2); fr.add(bar);
      const bar2 = bar.clone(); bar2.position.y = my + mh / 2 + 0.1; fr.add(bar2);
    }
    // Silky's: steel braces from the sidewalk up the face, behind a low barrier
    if (L.braces) {
      const n = Math.max(3, Math.round(f.len / 4));
      for (let i = 0; i < n; i++) {
        const x = (f.len * (i + 0.5)) / n, foot = 2.8;
        const len2 = Math.hypot(foot, h - 1);
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, len2, 0.3), darkMetal);
        b.position.set(x, (h - 1) / 2 + 0.2, 0.3 + foot / 2); b.rotation.x = -Math.atan2(foot, h - 1); b.castShadow = !lowSpec; fr.add(b);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, h * 0.9, 0.3), darkMetal); post.position.set(x, h * 0.45, 0.35); fr.add(post);
      }
      const wall = new THREE.Mesh(new THREE.BoxGeometry(f.len, 0.9, 0.4), new THREE.MeshStandardMaterial({ color: '#b8b0a0', roughness: 0.95 }));
      wall.position.set(f.len / 2, 0.45, 3.2); fr.add(wall);
      // keep people off the braces
      const wx = (k: number, z: number) => { const v = new THREE.Vector3(k, 0, z).applyEuler(fr.rotation).add(fr.position); return v; };
      for (let k = 0; k <= 1; k += 0.2) { const v = wx(k * f.len, 1.7); C.addCircle(v.x, v.z, 1.6); }
    }
    if (L.roofRail) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(f.len, 0.9, 0.06), darkMetal); rail.position.set(f.len / 2, h + 0.45, 0.2); fr.add(rail);
      for (let k = 0; k < 4; k++) { const u = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.3, 8), new THREE.MeshStandardMaterial({ color: k % 2 ? '#2a5a9a' : '#c8282e' })); u.position.set(f.len * (k + 0.5) / 4, h + 2.4, -2); fr.add(u); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4), darkMetal); pole.position.set(f.len * (k + 0.5) / 4, h + 1.2, -2); fr.add(pole); }
    }
    root.add(fr);
    spots.push({ n: L.band?.text ?? L.blades?.[0]?.text ?? L.painted?.text ?? '', x: (f.ax + f.ex) / 2 + f.nx * 12, z: (f.az + f.ez) / 2 + f.nz * 12, yaw: Math.atan2(-f.nx, -f.nz),
      door: { x: (f.ax + f.ex) / 2 + f.nx * 1.8, z: (f.az + f.ez) / 2 + f.nz * 1.8, yaw: Math.atan2(f.nx, f.nz) } });
  }

  function apply(list: Spec[], seed0: number) {
    list.forEach((s, k) => {
      const lines = linesOf(D, s.st), alsoL = s.also ? linesOf(D, s.also) : undefined;
      const bi = find(s, lines); if (bi < 0) return;
      used.add(bi);
      const bd = D.buildings[bi];
      const h = s.h ?? s.floors * 3.9 + 1;
      bd.h = h; // the real height, so the roof sits on top of the facade
      const f = faceToward(bd.p, lines);
      if (f) dress(f, s, seed0 + k * 31, alsoL);
      if (alsoL) {
        const f2 = faceToward(bd.p, alsoL);
        if (f2 && (!f || Math.abs(f2.nx * f.nx + f2.nz * f.nz) < 0.7)) dress(f2, { ...s, ...(s.also2 ?? {}), awning: s.also2?.awning, blades: s.also2?.blades ?? [] }, seed0 + k * 31 + 7, lines);
      }
    });
  }
  apply(SPECS, 100);
  apply(MAIN_SPECS, 900);
  apply(SOUTH_MAIN_SPECS, 1300);

  // ---------- every other building along Beale (Main to Ida B. Wells): two-story brick storefronts with awnings
  const bealeLines = linesOf(D, BEALE);
  const nodes = (re: RegExp) => new Set(D.roads.filter((r) => r.n && re.test(r.n)).flatMap((r) => [r.a, r.b]));
  const at = (a: RegExp, b: RegExp) => { const A = nodes(a); for (const n of nodes(b)) if (A.has(n)) return [D.nodes[n * 2], D.nodes[n * 2 + 1]] as [number, number]; return null; };
  const bMain = at(BEALE, MAIN) ?? [-4990, -1140];
  const bIda = at(BEALE, /^Ida B\. Wells Street$/) ?? [-4502, -1029];
  const VERN: Look[] = [
    { wall: K.brownBrick, trim: '#d8c8a8', floors: 2, h: 9, brick: true, win: 'sash', store: K.black, awning: { a: '#2f6a4a' } },
    { wall: K.redBrick, trim: '#e8dcc0', floors: 2, h: 8.5, brick: true, win: 'arch', store: '#3a2a20', awning: { a: '#b8282e', b: K.white } },
    { wall: '#d8c8a8', trim: '#6a4a3a', floors: 2, h: 9, win: 'sash', store: '#2a3a5a' },
    { wall: K.darkBrick, trim: '#c8b090', floors: 3, h: 12, brick: true, win: 'sash', store: K.black, awning: { a: '#1e2c50' } },
    { wall: K.tanBrick, trim: '#5a3a2a', floors: 2, h: 8.5, brick: true, win: 'wide', store: '#5a1a1a', band: { text: 'LIVE MUSIC', bg: K.black, fg: '#ff5050', neon: true } },
  ];
  let vk = 0;
  D.buildings.forEach((bd, i) => {
    if (used.has(i) || bd.r === 1 || bd.r === 2) return;
    const [x, z] = cents[i];
    if (x < Math.min(bMain[0], bIda[0]) - 5 || x > Math.max(bMain[0], bIda[0]) + 5) return;
    const q = nearest(bealeLines, x, z); if (q.d > 28) return;
    const f = faceToward(bd.p, bealeLines); if (!f || nearest(bealeLines, (f.ax + f.ex) / 2, (f.az + f.ez) / 2).d > 13 || bd.h > 20) return;
    const L = VERN[(i * 7 + vk++) % VERN.length];
    bd.h = L.h!;
    dress(f, L, 2000 + i, undefined, GEN);
    used.add(i);
  });

  // ---------- the Main Street Mall: storefronts on every building along it
  const mallLines = D.roads.filter((r) => r.n && MAIN.test(r.n) && r.k === 6).map((r) => r.p);
  const MALL: Look[] = [
    { wall: '#d8d0c0', trim: '#a8a090', floors: 4, brick: false, win: 'sash', store: '#2a2a2a' },
    { wall: '#9a5a40', trim: '#e0d4bc', floors: 3, brick: true, win: 'sash', store: '#1e2c50', awning: { a: '#1e2c50' } },
    { wall: '#c8b898', trim: '#8a7a5a', floors: 5, win: 'arch', store: '#3a2a20' },
    { wall: '#e8e0d0', trim: '#b0a890', floors: 6, win: 'ribbon', store: '#2a2a2a' },
    { wall: '#a8a8a8', trim: '#d8d8d8', floors: 4, win: 'wide', store: '#1a1a1a', awning: { a: '#2a2a2a' } },
  ];
  if (mallLines.length) {
    D.buildings.forEach((bd, i) => {
      if (used.has(i) || reserve.has(i) || bd.r === 1 || bd.r === 2) return;
      const [x, z] = cents[i];
      const q = nearest(mallLines, x, z); if (q.d > 45) return;
      const f = faceToward(bd.p, mallLines); if (!f || nearest(mallLines, (f.ax + f.ex) / 2, (f.az + f.ez) / 2).d > 18) return;
      const base = MALL[(i * 13) % MALL.length];
      // tall towers: dress only their base, so the tower keeps its own look above
      const tall = bd.h > 26;
      const L: Look = tall ? { ...base, floors: 2, h: 9, win: 'wide' } : { ...base, floors: Math.max(2, Math.round(bd.h / 3.9)), h: Math.max(7.5, bd.h) };
      if (!tall) bd.h = L.h!;
      dress(f, L, 3000 + i, undefined, GEN);
      used.add(i);
    });
  }

  // ---------- the Peabody: thirteen stories of tan brick over a cream stone base, the canopy on Union
  {
    const ids = named.get('The Peabody Memphis') ?? [];
    for (const i of ids) {
      if (reserve.has(i)) continue; // built in full by peabody.ts
      const bd = D.buildings[i]; bd.h = 50;
      const f = faceToward(bd.p, linesOf(D, /^Union Avenue$/));
      if (f) {
        dress(f, { wall: '#c8a478', trim: '#e8dcc0', floors: 13, h: 50, brick: true, win: 'sash', store: '#3a2a1e', awning: { a: '#1a1a1a' }, band: { text: 'THE PEABODY', bg: '#1a1a1a', fg: '#e8c870', neon: true }, lit: 0.5 }, 4000 + i, undefined, GEN);
      }
      const f2 = faceToward(bd.p, linesOf(D, /^South 2nd Street$|^2nd Street$/));
      if (f2) dress(f2, { wall: '#c8a478', trim: '#e8dcc0', floors: 13, h: 50, brick: true, win: 'sash', store: '#3a2a1e', lit: 0.5 }, 4100 + i, undefined, GEN);
      used.add(i);
    }
  }

  // ---------- the Lorraine Motel, now the National Civil Rights Museum: a respectful landmark, nothing to do there
  {
    const ids = named.get('National Civil Rights Museum') ?? [];
    const mul = linesOf(D, /^Mulberry Street$/);
    for (const i of ids.slice(0, 1)) {
      const bd = D.buildings[i]; bd.h = 8;
      const f = faceToward(bd.p, mul); if (!f) continue;
      const fr = faceFrame(f);
      // two stories of motel rooms: turquoise doors, the balcony walkway and its railing
      const W = Math.min(1024, Math.ceil(f.len * PX)), H = 8 * PX;
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
      g.fillStyle = '#d8c8a0'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#e8e0cc'; g.fillRect(0, 0, W, 0.8 * PX);
      const rooms = Math.max(4, Math.round(f.len / 4.2));
      for (let k = 0; k < rooms; k++) for (const fl of [0, 1]) {
        const x0 = (k * f.len) / rooms * PX, rw = (f.len / rooms) * PX, yb = H - (fl * 3.6 + 0.2) * PX;
        g.fillStyle = '#3aa8a0'; g.fillRect(x0 + rw * 0.12, yb - 2.3 * PX, rw * 0.22, 2.3 * PX); // door
        g.fillStyle = '#7ab8c8'; g.fillRect(x0 + rw * 0.45, yb - 2.0 * PX, rw * 0.45, 1.3 * PX); // window
        g.fillStyle = '#e8e8e0'; g.fillRect(x0 + rw * 0.45, yb - 2.0 * PX + 0.62 * PX, rw * 0.45, 2);
      }
      g.fillStyle = '#2a8a88'; g.fillRect(0, H - 3.65 * PX, W, 0.18 * PX); // balcony edge
      for (let x = 0; x < W; x += 0.5 * PX) g.fillRect(x, H - 4.6 * PX, 2, 0.95 * PX); // railing pickets
      g.fillRect(0, H - 4.65 * PX, W, 3);
      // the wreath on the balcony rail outside room 306
      const wx = W * 0.62, wy = H - 4.2 * PX;
      g.strokeStyle = '#2a6a2a'; g.lineWidth = 0.22 * PX; g.beginPath(); g.arc(wx, wy, 0.42 * PX, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#e8e8e8'; g.lineWidth = 0.1 * PX; g.beginPath(); g.arc(wx, wy, 0.42 * PX, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#c82a2a'; g.fillRect(wx - 0.1 * PX, wy + 0.3 * PX, 0.2 * PX, 0.5 * PX);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const p = plane(f.len, 8, new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); p.position.set(f.len / 2, 4, 0.07); fr.add(p);
      const walk = new THREE.Mesh(new THREE.BoxGeometry(f.len, 0.22, 1.6), new THREE.MeshStandardMaterial({ color: '#d8d0c0', roughness: 0.9 })); walk.position.set(f.len / 2, 3.6, 0.85); fr.add(walk);
      // the sign: a turquoise pylon, "Lorraine" in yellow script, MOTEL in red, the letter board under it
      const toSt = nearest(mul, (f.ax + f.ex) / 2, (f.az + f.ez) / 2).d;
      const sign = new THREE.Group(); sign.position.set(f.len * 0.15, 0, Math.max(3, Math.min(12, toSt - 6)));
      const teal = new THREE.MeshStandardMaterial({ color: '#4ac0c0', roughness: 0.5 });
      for (const sx of [-0.5, 0.5]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 8, 0.3), teal); post.position.set(sx, 4, 0); sign.add(post); }
      const word = (text: string, fg: string, bg: string, w: number, h: number, y: number, script = false) => {
        const cc = document.createElement('canvas'); cc.width = Math.ceil(w * 64); cc.height = Math.ceil(h * 64); const k = cc.getContext('2d')!;
        k.fillStyle = bg; k.fillRect(0, 0, cc.width, cc.height);
        const font = script ? "'Brush Script MT', 'Segoe Script', cursive" : 'Arial Black, Arial, sans-serif';
        const s = fit(k, text, cc.width * 0.9, cc.height * 0.8, font); k.font = `bold ${s}px ${font}`; k.fillStyle = fg; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(text, cc.width / 2, cc.height / 2);
        const tt = new THREE.CanvasTexture(cc); tt.colorSpace = THREE.SRGBColorSpace;
        const mm = glow(new THREE.MeshStandardMaterial({ map: tt, emissive: '#ffffff', emissiveMap: tt, emissiveIntensity: 0, roughness: 0.5 }), 0.05, 0.8);
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), [teal, teal, teal, teal, mm, mm]); box.position.y = y; sign.add(box);
      };
      word('Lorraine', '#f8d030', '#2a8a9a', 3.4, 1.2, 8.6, true);
      word('MOTEL', '#d82a2a', '#f4f0e4', 2.6, 1.0, 7.3);
      word('NATIONAL CIVIL RIGHTS MUSEUM', '#1a1a1a', '#f4f0e4', 2.6, 1.2, 5.9);
      sign.rotation.y = Math.PI / 2; fr.add(sign); // the face looks up and down the street, as the real one does
      const v = new THREE.Vector3(sign.position.x, 0, sign.position.z).applyEuler(fr.rotation).add(fr.position); C.addCircle(v.x, v.z, 0.9);
      root.add(fr);
      spots.push({ n: 'LORRAINE', x: v.x + f.nx * 14, z: v.z + f.nz * 14, yaw: Math.atan2(-f.nx, -f.nz), door: { x: v.x + f.nx * 1.8, z: v.z + f.nz * 1.8, yaw: Math.atan2(f.nx, f.nz) } });
      used.add(i);
    }
  }

  // ---------- the two Beale Street arches
  const bealeDir = (from: [number, number], toward: [number, number]) => { const dx = toward[0] - from[0], dz = toward[1] - from[1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  function arch(cx: number, cz: number, tx: number, tz: number, span: number, westText: [string, string], eastText: [string, string]) {
    const g = new THREE.Group(); g.position.set(cx, 0, cz);
    // local x across the street, local z along Beale (toward the east)
    g.rotation.y = Math.atan2(tx, tz);
    const postM = new THREE.MeshStandardMaterial({ color: '#1e2a2e', roughness: 0.5, metalness: 0.5 });
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 7.2, 10), postM); post.position.set((s * span) / 2, 3.6, 0); post.castShadow = !lowSpec; g.add(post);
      const v = new THREE.Vector3((s * span) / 2, 0, 0).applyEuler(g.rotation).add(g.position); C.addCircle(v.x, v.z, 0.35);
    }
    // the curved truss
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-span / 2, 7.0, 0), new THREE.Vector3(0, 9.6, 0), new THREE.Vector3(span / 2, 7.0, 0));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.12, 6), postM); g.add(tube);
    const tube2 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-span / 2, 6.4, 0), new THREE.Vector3(0, 8.8, 0), new THREE.Vector3(span / 2, 6.4, 0)), 24, 0.08, 6), postM); g.add(tube2);
    // lettering on both faces
    for (const [face, [big, plaque]] of [[-1, westText], [1, eastText]] as const) {
      const { map, lit } = paintArch(big, plaque);
      const m = glow(new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: lit, emissiveIntensity: 0, transparent: true, alphaTest: 0.3, roughness: 0.5 }), 0.1, 1.2);
      const p = plane(span * 0.98, span * 0.98 * (384 / 1024), m);
      p.position.set(0, 7.6, face * 0.16); if (face < 0) p.rotation.y = Math.PI;
      g.add(p);
    }
    root.add(g);
  }
  {
    // Main end: just east of the Orpheum corner, "BEALE STREET" over the "MEMPHIS" plaque, the same both ways
    const toward2nd = at(BEALE, /^South 2nd Street$/) ?? [bMain[0] + 120, bMain[1] + 37];
    const [tx, tz] = bealeDir(bMain, toward2nd);
    arch(bMain[0] + tx * 22, bMain[1] + tz * 22, tx, tz, 16, ['BEALE STREET', 'MEMPHIS'], ['BEALE STREET', 'MEMPHIS']);
    // east end at Ida B. Wells: "HOME of the BLUES" toward the clubs, "BEALE STREET" toward the church
    const back = at(BEALE, /^Rufus Thomas Boulevard$/) ?? [bIda[0] - 145, bIda[1] - 17];
    const [ux, uz] = bealeDir(back, bIda);
    arch(bIda[0] - ux * 12, bIda[1] - uz * 12, ux, uz, 14, ['HOME of the BLUES', 'BEALE STREET'], ['BEALE STREET', 'MEMPHIS']);
  }

  // ---------- the brick street, the green lamp posts and trees: Beale (2nd to Ida B. Wells) and the Main Street Mall
  const paverTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d')!;
    g.fillStyle = '#6a3a30'; g.fillRect(0, 0, 64, 64);
    const R = rng(5);
    for (let y = 0; y < 64; y += 8) for (let x = -16; x < 64; x += 16) { const o = (y / 8) % 2 ? 8 : 0; g.fillStyle = ['#7e4a3e', '#6c4036', '#88564a', '#603a32'][Math.floor(R() * 4)]; g.fillRect(x + o + 1, y + 1, 14, 6); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  })();
  const paverM = new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const walkM = new THREE.MeshStandardMaterial({ color: '#b8a888', roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const strip = (p: number[], o0: number, o1: number, y: number, s: number, pos: number[], uv: number[]) => {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], ex = p[i + 2], ez = p[i + 3], l = Math.hypot(ex - ax, ez - az) || 1, nx = (ez - az) / l, nz = -(ex - ax) / l;
      const q = [[ax + nx * o0, az + nz * o0], [ex + nx * o0, ez + nz * o0], [ex + nx * o1, ez + nz * o1], [ax + nx * o1, az + nz * o1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(q[k][0], y, q[k][1]); uv.push(q[k][0] / s, q[k][1] / s); }
    }
  };
  const mesh = (pos: number[], uv: number[], m: THREE.Material) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    // all faces up, whatever the winding
    const nrm = g.getAttribute('normal') as THREE.BufferAttribute; for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
    const me = new THREE.Mesh(g, m); me.material = m; (me.material as THREE.Material).side = THREE.DoubleSide; me.receiveShadow = true; return me;
  };
  const pedBeale = D.roads.filter((r) => r.n && BEALE.test(r.n) && r.k === 6).map((r) => r.p);
  {
    const pp: number[] = [], pu: number[] = [], wp: number[] = [], wu: number[] = [];
    for (const p of pedBeale) { strip(p, -4.2, 4.2, 0.045, 1.1, pp, pu); strip(p, 4.2, 7.4, 0.13, 3, wp, wu); strip(p, -7.4, -4.2, 0.13, 3, wp, wu); }
    for (const p of mallLines) { strip(p, -11, 11, 0.045, 1.1, pp, pu); }
    if (pp.length) root.add(mesh(pp, pu, paverM));
    if (wp.length) root.add(mesh(wp, wu, walkM));
  }
  // lamp posts: dark green, two acorn globes on a crossbar (Beale has them every few doors)
  {
    const spots: [number, number][] = [];
    const along = (lines: Line[], off: number, step: number) => {
      for (const p of lines) for (let i = 0; i + 3 < p.length; i += 2) {
        const ax = p[i], az = p[i + 1], ex = p[i + 2], ez = p[i + 3], l = Math.hypot(ex - ax, ez - az), nx = (ez - az) / l, nz = -(ex - ax) / l;
        for (let s = step / 2; s < l; s += step) for (const sd of [1, -1]) {
          const x = ax + ((ex - ax) * s) / l + nx * off * sd, z = az + ((ez - az) * s) / l + nz * off * sd;
          if (!C.free(x - 0.3, z - 0.3, x + 0.3, z + 0.3) || inLanes(D, x, z, -0.5) || spots.some(([a, b]) => Math.hypot(a - x, b - z) < step * 0.6)) continue;
          spots.push([x, z]);
        }
      }
    };
    // the walking-street blocks keep the posts at 4.6 m; where Beale carries cars they stand back past the curb (a fixed
    // 4.6 m put them in the lanes of the wider blocks: the drive-around sweep found cars stopping dead on them)
    const bealeRoads = D.roads.filter((r) => r.n && BEALE.test(r.n) && r.p.some((v, k) => k % 2 === 0 && v > Math.min(bMain[0], bIda[0]) - 10 && v < Math.max(bMain[0], bIda[0]) + 10));
    along(bealeRoads.filter((r) => r.k === 6).map((r) => r.p), 4.6, 24);
    for (const r of bealeRoads.filter((r) => r.k !== 6)) along([r.p], Math.max(4.6, r.w / 2 + 0.8), 24);
    along(mallLines, 7.5, 26);
    const post = new THREE.CylinderGeometry(0.09, 0.14, 4.6, 8); post.translate(0, 2.3, 0);
    const bar = new THREE.BoxGeometry(1.3, 0.08, 0.08); bar.translate(0, 4.5, 0);
    const globe = new THREE.SphereGeometry(0.22, 10, 8); globe.scale(1, 1.3, 1);
    const g1 = globe.clone().translate(-0.6, 4.75, 0), g2 = globe.clone().translate(0.6, 4.75, 0);
    const postM = new THREE.MeshStandardMaterial({ color: '#2e4a3a', roughness: 0.6, metalness: 0.3 });
    const globeM = glow(new THREE.MeshStandardMaterial({ color: '#f4f0e0', emissive: '#ffe0a0', emissiveIntensity: 0, roughness: 0.3 }), 0, 1.6);
    const n = spots.length;
    if (n) {
      const ip = new THREE.InstancedMesh(post, postM, n), ib = new THREE.InstancedMesh(bar, postM, n), ia = new THREE.InstancedMesh(g1, globeM, n), ic = new THREE.InstancedMesh(g2, globeM, n);
      const m4 = new THREE.Matrix4();
      spots.forEach(([x, z], k) => { m4.makeRotationY(k * 1.3).setPosition(x, 0, z); for (const im of [ip, ib, ia, ic]) im.setMatrixAt(k, m4); C.addCircle(x, z, 0.2); });
      for (const im of [ip, ib, ia, ic]) { im.castShadow = !lowSpec && im === ip; im.computeBoundingSphere(); root.add(im); }
    }
    // the Main Street Mall's trees: two rows in grates either side of the trolley tracks
    const trees: [number, number][] = [];
    for (const p of mallLines) for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], ex = p[i + 2], ez = p[i + 3], l = Math.hypot(ex - ax, ez - az), nx = (ez - az) / l, nz = -(ex - ax) / l;
      for (let s = 7; s < l - 3; s += 13) for (const sd of [1, -1]) { const x = ax + ((ex - ax) * s) / l + nx * 4.8 * sd, z = az + ((ez - az) * s) / l + nz * 4.8 * sd; if (C.free(x - 0.6, z - 0.6, x + 0.6, z + 0.6)) trees.push([x, z]); }
    }
    if (trees.length) {
      // leafy street oaks from the shared tree kit, kept small to fit the grates
      for (const me of makeTreeKit(lowSpec).bake(trees.map(([x, z], k) => ({ x, z, kind: 'oak' as const, scale: 0.58 + ((k * 0.37) % 1) * 0.1, yaw: k * 1.7, tint: (k * 0.29) % 1 })), !lowSpec)) { me.updateMatrix(); root.add(me); }
      for (const [x, z] of trees) C.addCircle(x, z, 0.3);
    }
  }

  // ---------- trolley stops: the green kiosks with a clock on top (Main Street Mall and South Main)
  {
    const shelterM = new THREE.MeshStandardMaterial({ color: '#2a4a3e', roughness: 0.6, metalness: 0.2 });
    const roofM = new THREE.MeshStandardMaterial({ color: '#1e3a30', roughness: 0.7 });
    const clockT = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d')!; g.fillStyle = '#f4f0e4'; g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(32, 32); g.lineTo(32, 12); g.moveTo(32, 32); g.lineTo(46, 36); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const clockM = glow(new THREE.MeshStandardMaterial({ map: clockT, emissive: '#ffffff', emissiveMap: clockT, emissiveIntensity: 0, transparent: true, alphaTest: 0.5 }), 0, 0.5);
    const all = D.roads.filter((r) => r.n && MAIN.test(r.n)).map((r) => r.p);
    const stops: [number, number, number][] = [];
    // one every ~300 m along Main, on the east side
    let acc = 150;
    for (const p of all) for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], ex = p[i + 2], ez = p[i + 3], l = Math.hypot(ex - ax, ez - az), nx = (ez - az) / l, nz = -(ex - ax) / l;
      acc += l; if (acc < 300) continue; acc = 0;
      const off = D.roads.find((r) => r.p === p)!.w / 2 + 2.2;
      const x = (ax + ex) / 2 + nx * off, z = (az + ez) / 2 + nz * off;
      if (C.free(x - 1.6, z - 1.6, x + 1.6, z + 1.6)) stops.push([x, z, Math.atan2(nx, nz)]);
    }
    for (const [x, z, yaw] of stops.slice(0, 14)) {
      const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = yaw;
      for (const [px, pz] of [[-1.4, -0.7], [1.4, -0.7], [-1.4, 0.7], [1.4, 0.7]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.7, 6), shelterM); c.position.set(px, 1.35, pz); s.add(c); }
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.6, 0.06), shelterM); back.position.set(0, 1.4, -0.7); s.add(back);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 0.8, 4), roofM); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.6); roof.position.y = 3.1; s.add(roof);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 12), shelterM); cap.position.y = 3.7; s.add(cap);
      for (const sd of [1, -1]) { const ck = plane(0.7, 0.7, clockM); ck.position.set(0, 3.75, sd * 0.26); if (sd < 0) ck.rotation.y = Math.PI; s.add(ck); }
      root.add(s);
      C.addCircle(x, z, 1.3);
    }
  }

  const api = {
    root,
    dressed: used, // buildings with a redrawn facade here, so real.ts leaves their ground floor alone
    glows: dayGlow, // the lit windows and signs (real.ts lets look-alikes share one when it merges the meshes)
    setNight(n: number) { for (const [m, day, night] of dayGlow) m.emissiveIntensity = day + (night - day) * n; },
  };
  api.setNight(0);
  return api;
}
