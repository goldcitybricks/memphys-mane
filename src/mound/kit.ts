// The exterior building kit: reusable shells, materials and per-district presets for the ordinary buildings of the
// real-map city (docs/exterior-kit.md). Hero landmarks keep their own hand-built files; everything else on a block that
// has been surveyed is rebuilt from these parts, on its real OpenStreetMap footprint and height.
//
//  - shells: six houses (narrow front-gable, porch bungalow, low brick cottage, two-story porch house, small-lot
//    townhouse, duplex) and six commercial forms (storefront, corner shop, service garage, warehouse bay, institutional
//    wing, venue entrance)
//  - pieces: gable and hip roofs, porches with posts, brick piers or iron columns, rails, stoops and steps, foundations,
//    recessed window and door openings with sills and lintels, sign bands, awnings, parapets with coping, loading doors
//  - materials: red, buff and painted brick, lap siding, shingles, standing seam, concrete block, stone, stucco,
//    storefront glazing and a flat roof membrane. Wall, trim, foundation, roof, glass and sign materials are separate,
//    so each can be changed on its own.
//  - night: house windows (some lit, some dark), doors, shop windows, signs and porch lights each have their own
//    material, so each switches on its own curve at dusk.
//
// Everything is merged into a handful of meshes per block (one per material), so a phone draws a whole block in about
// fifteen draw calls. Nothing here uses photo pixels except the shared brick, siding and shingle photos.
import * as THREE from 'three';
import { G, frame, W, Wd, col, canvas, tex, brickFrom, sidingTex, shingleTex, type Fr, type P2 } from './orangemound';
import type { Assets } from './assets';

// ---------------------------------------------------------------- the districts and their presets
export type District =
  | 'orangeMound' | 'fairgrounds' | 'cooperYoung' | 'midtown' | 'overtonSquare' | 'overtonPark' | 'crosstown' | 'medical'
  | 'downtown' | 'beale' | 'southMain' | 'riverfront' | 'mudIsland' | 'uptown' | 'southMemphis';
export type ResShell = 'frontGable' | 'porchBungalow' | 'brickCottage' | 'twoStoryPorch' | 'townhouse' | 'duplex';
export type ComShell = 'storefront' | 'cornerShop' | 'serviceGarage' | 'warehouseBay' | 'institutional' | 'venue';
export type WallMat = 'brick' | 'buff' | 'painted' | 'siding' | 'block' | 'stone' | 'stucco';
export type Ground = 'shop' | 'adapted' | 'loading' | 'infill';
type W8<T> = [T, number][]; // weighted choices

export interface ResPreset {
  shells: W8<ResShell>;
  walls: W8<[WallMat, string[]]>; // wall material and its paint or brick tints
  gable: WallMat; // what fills the gable ends (siding, or shingle accents read as siding here)
  trims: string[]; roofs: string[]; roofMat: 'shingle' | 'seam';
  foundation: [WallMat, string][]; // brick piers, block, a painted band
  posts: W8<'post' | 'pier' | 'iron'>;
  sill: [number, number]; // how high the floor sits (crawlspace), meters
  porchDepth: [number, number];
  trees: number; // share of yards with a mature shade tree out front
}
export interface ComPreset {
  shells: W8<ComShell>;
  walls: W8<[WallMat, string[]]>;
  trims: string[]; frames: string[]; // cornice and sill color; storefront frame color
  bay: [number, number]; // storefront bay width
  ground: W8<Ground>;
  upper: 'hung' | 'loft' | 'sash';
  reveal: number; // how deep the upper windows sit in the wall
  infill: number; // share of upper openings bricked in
  awnings: string[]; awning: number; // colors, share of bays with one
  bands: [string, string][]; // sign band background and letters
  words: string[]; // generic sign words for unnamed shops (no real brands)
  parapet: [number, number];
}
export interface Preset { label: string; res?: ResPreset; com?: ComPreset; notes: string }

const SIDING = ['#f4f2ec', '#ecebe4', '#e6dcc0', '#c8d4d8', '#d4dcc8', '#e8d8c8', '#c4ccd8', '#f0e4b0'];
const RED = ['#ffffff', '#f0d8d0', '#d8b4a8', '#c8a090'];
const BUFF = ['#ffffff', '#f4ecd8', '#e8dcc4'];
const SHINGLE = ['#5a5a5e', '#48484c', '#6a5446', '#3a3a3e', '#4a4440'];
const TRIM = ['#f2f0ea', '#f2f0ea', '#ece6d6'];
const resBase: ResPreset = {
  shells: [['frontGable', 3], ['porchBungalow', 3], ['brickCottage', 2], ['twoStoryPorch', 1], ['duplex', 1]],
  walls: [[['siding', SIDING], 5], [['brick', RED], 3], [['buff', BUFF], 2]],
  gable: 'siding', trims: TRIM, roofs: SHINGLE, roofMat: 'shingle',
  foundation: [['brick', '#c8a090'], ['block', '#b8b4ac'], ['painted', '#9a948a']],
  posts: [['post', 3], ['pier', 2], ['iron', 1]], sill: [0.45, 0.9], porchDepth: [1.8, 2.6], trees: 0.45,
};
const comBase: ComPreset = {
  shells: [['storefront', 4], ['cornerShop', 1]],
  walls: [[['brick', RED], 3], [['painted', ['#e8e0d0', '#d8c8a8', '#c8d0c8']], 2], [['buff', BUFF], 1]],
  trims: ['#e4dccb', '#d8d0c0'], frames: ['#2a2a2c', '#3a3430', '#5a4a3a'], bay: [4.5, 6], ground: [['shop', 1]],
  upper: 'hung', reveal: 0.18, infill: 0.05, awnings: ['#b8282e', '#1e2c50', '#2f6a4a', '#1a1a1a'], awning: 0.4,
  bands: [['#1a1a1c', '#f4f0e4'], ['#f4f0e4', '#1e2c50'], ['#2f6a4a', '#f4f0e4'], ['#8a1a1a', '#ffe8c0']],
  words: ['MARKET', 'BARBER', 'DINER', 'RECORDS', 'TACOS', 'COFFEE', 'BOOKS', 'BIKES', 'TAILOR', 'GALLERY'], parapet: [0.5, 1.1],
};
// one row per district, from the guide's table (section 2). Blocks pick res or com by use; commercial corridors and
// residential side streets in the same district get different defaults.
export const DISTRICTS: Record<District, Preset> = {
  orangeMound: {
    label: 'ORANGE MOUND', notes: 'Park & Airways, side streets near Historic Melrose: narrow front gables, porch bungalows, low brick cottages; low commercial along Park.',
    res: { ...resBase, shells: [['frontGable', 4], ['porchBungalow', 3], ['brickCottage', 3], ['duplex', 1]], walls: [[['siding', SIDING], 5], [['brick', RED], 3], [['buff', BUFF], 2]], foundation: [['brick', '#b88878'], ['block', '#b8b4ac']], posts: [['post', 4], ['iron', 2], ['pier', 1]] },
    com: { ...comBase, walls: [[['block', ['#e8e4da', '#d8d0c0']], 2], [['brick', RED], 2], [['painted', ['#e8e0d0', '#f0e4b0']], 1]], words: ['WINGS', 'BARBER', 'TIRES', 'BEAUTY', 'MARKET', 'LAUNDRY', 'BBQ', 'PHONES'], awning: 0.25 },
  },
  fairgrounds: {
    label: 'FAIRGROUNDS', notes: 'Liberty Park: wide low venue shells, gates, pavilions and service buildings; residential shells only at the edges.',
    res: resBase,
    com: { ...comBase, shells: [['venue', 2], ['institutional', 2], ['serviceGarage', 1]], walls: [[['block', ['#d8d4cc', '#c8c4bc']], 2], [['stucco', ['#e0dcd2']], 1]], ground: [['shop', 1], ['loading', 1]], upper: 'sash', awning: 0 },
  },
  cooperYoung: {
    label: 'COOPER-YOUNG', notes: 'Cooper & Young: deep-porch Craftsman bungalows and taller decorative houses on the side streets; storefronts at the sidewalk at the core, painted and exposed brick, display glass, recessed doors and canvas awnings.',
    res: { ...resBase, shells: [['porchBungalow', 5], ['twoStoryPorch', 2], ['frontGable', 2]], gable: 'siding', posts: [['pier', 4], ['post', 2]], porchDepth: [2.4, 3.0], trees: 0.6, roofs: ['#3a3a3e', '#4a4440', '#2e3430'] },
    com: { ...comBase, walls: [[['brick', ['#ffffff', '#e8c8b8', '#d0a898']], 3], [['painted', ['#e8e0d0', '#c8d8d0', '#e8c890', '#d0b8c8', '#b8c8d8']], 3]], bay: [4.2, 5.6], awning: 0.6, awnings: ['#2f6a4a', '#b8282e', '#1e2c50', '#c86a1a', '#5a1a1a'], words: ['RECORDS', 'COFFEE', 'TACOS', 'GALLERY', 'BIKES', 'VINTAGE', 'BAKERY', 'TATTOO'], parapet: [0.7, 1.4] },
  },
  midtown: {
    label: 'MIDTOWN', notes: 'Union, Madison, Central Gardens: porch bungalows, cottages, two-story homes; low retail and garage bays on Union and Madison.',
    res: { ...resBase, shells: [['porchBungalow', 3], ['twoStoryPorch', 3], ['brickCottage', 2], ['frontGable', 1]], posts: [['pier', 3], ['post', 2]], trees: 0.7 },
    com: { ...comBase, shells: [['storefront', 3], ['serviceGarage', 1]], walls: [[['block', ['#e8e4da', '#d8d0c0']], 2], [['painted', ['#e8e0d0', '#d0d8e0']], 2]], ground: [['shop', 3], ['loading', 1]] },
  },
  overtonSquare: {
    label: 'OVERTON SQUARE', notes: 'Madison & Cooper: theater entrances with tall recesses and marquees, connected low-rise dining bays, stucco accents.',
    res: resBase,
    com: { ...comBase, shells: [['storefront', 3], ['venue', 1]], walls: [[['painted', ['#e8dcc8', '#d8c8b0', '#c8d0c8']], 2], [['stucco', ['#f0e8d8', '#e8dcc8']], 2], [['brick', RED], 1]], awning: 0.6 },
  },
  overtonPark: {
    label: 'OVERTON PARK', notes: 'Gate piers, pavilions, clubhouse-scale shells; the Shell, zoo entrance and Brooks building get their own footprints.',
    res: { ...resBase, trees: 0.8 },
    com: { ...comBase, shells: [['institutional', 2], ['venue', 1]], walls: [[['stone', ['#e8e0d0', '#d8d0c0']], 2], [['brick', RED], 1]], awning: 0 },
  },
  crosstown: {
    label: 'CROSSTOWN', notes: 'Concourse Ave: the Concourse is a landmark slot; around it small commercial bays, shop rows and neighborhood housing, industrial windows and pale bands.',
    res: resBase,
    com: { ...comBase, shells: [['storefront', 2], ['warehouseBay', 2], ['serviceGarage', 1]], upper: 'sash', ground: [['shop', 2], ['loading', 1], ['adapted', 1]] },
  },
  medical: {
    label: 'MEDICAL DISTRICT', notes: 'Institutional wings with distinct arrivals; The Edge with painted brick, steel sash and roll-up doors; Victorian Village houses behind lawns.',
    res: { ...resBase, shells: [['twoStoryPorch', 4], ['townhouse', 2], ['porchBungalow', 1]], sill: [0.8, 1.3] },
    com: { ...comBase, shells: [['institutional', 2], ['serviceGarage', 2], ['warehouseBay', 1]], walls: [[['painted', ['#d8d0c0', '#c8c0b0', '#b8c0c8']], 2], [['brick', RED], 2]], upper: 'sash', ground: [['loading', 2], ['shop', 1], ['adapted', 1]] },
  },
  downtown: {
    label: 'DOWNTOWN', notes: 'Court Square, Main & Madison, Front & Union: tower base, shaft and roof are separate; masonry storefront bays between towers.',
    com: { ...comBase, walls: [[['stone', ['#e8e0d0', '#d8d0c0', '#c8c0b0']], 3], [['brick', RED], 2]], upper: 'hung', reveal: 0.3, awning: 0.3 },
    res: resBase,
  },
  beale: {
    label: 'BEALE STREET', notes: 'Continuous narrow bays with party walls, varied parapets, blade signs, neon and balconies (downtown.ts dresses Beale itself).',
    com: { ...comBase, bay: [4, 5.5], awning: 0.5, parapet: [0.8, 1.6] },
  },
  southMain: {
    label: 'SOUTH MAIN', notes: 'G.E. Patterson and the warehouse blocks: broad warehouse-to-loft bays, tall stories, deep openings, loading doors, mixed intact, infilled and adapted bays.',
    com: {
      ...comBase, shells: [['warehouseBay', 4], ['cornerShop', 1]],
      walls: [[['brick', ['#e8c0b0', '#d8a898', '#c89888', '#f0d0c0']], 4], [['painted', ['#d8ccb4', '#c8b8a0', '#a8a8a0']], 1], [['buff', BUFF], 1]],
      trims: ['#d8d0bc', '#c8bca8'], frames: ['#1e2022', '#2a2a2c', '#3a3a3a'], bay: [4.4, 5.6],
      ground: [['shop', 4], ['adapted', 3], ['loading', 2], ['infill', 1]], upper: 'loft', reveal: 0.42, infill: 0.18,
      awnings: ['#1a1a1a', '#5a1a1a', '#2a3a2a'], awning: 0.25, words: ['LOFTS', 'GALLERY', 'ANTIQUES', 'STUDIO', 'CAFE', 'BAR', 'SUPPLY CO.', 'PRINT SHOP'], parapet: [0.6, 1.3],
    },
  },
  riverfront: {
    label: 'RIVERFRONT', notes: 'Tom Lee Park: shade structures, kiosks, restrooms, retaining walls and stairs; big masses stay up on the bluff.',
    com: { ...comBase, shells: [['institutional', 1], ['venue', 1]], walls: [[['block', ['#d8d4cc']], 1], [['stone', ['#e0d8c8']], 1]], awning: 0 },
  },
  mudIsland: {
    label: 'MUD ISLAND', notes: 'Harbor Town: compact porch-front houses, small-lot townhomes, village retail; docks and River Park structures separate.',
    res: { ...resBase, shells: [['townhouse', 3], ['frontGable', 2], ['twoStoryPorch', 2]], roofMat: 'seam', roofs: ['#5a6a70', '#4a5a5a', '#6a6a6a'], foundation: [['brick', '#b88878']], posts: [['post', 1]] },
    com: { ...comBase, walls: [[['siding', SIDING], 1], [['brick', RED], 1]], awning: 0.5 },
  },
  uptown: {
    label: 'UPTOWN / THE PINCH', notes: 'North Main around Jackson: low Pinch commercial bays with parapets; Greenlaw porch fronts and infill houses.',
    res: { ...resBase, shells: [['frontGable', 3], ['twoStoryPorch', 2], ['townhouse', 1]] },
    com: { ...comBase, walls: [[['brick', RED], 3], [['painted', ['#e0d8c8', '#c8c0b0']], 1]] },
  },
  southMemphis: {
    label: 'SOUTH MEMPHIS', notes: 'Soulsville porch houses, churches and low music and food storefronts; Glenview bungalows and cottages; French Fort bluff buildings.',
    res: { ...resBase, shells: [['porchBungalow', 3], ['frontGable', 3], ['brickCottage', 2]], trees: 0.6 },
    com: { ...comBase, walls: [[['block', ['#e8e4da', '#f0e4b0']], 2], [['brick', RED], 2]] },
  },
};

export function pick<T>(R: () => number, w: W8<T>): T {
  let t = 0; for (const [, k] of w) t += k;
  let r = R() * t; for (const [v, k] of w) { r -= k; if (r <= 0) return v; }
  return w[w.length - 1][0];
}
export const any = <T,>(R: () => number, a: T[]) => a[Math.floor(R() * a.length)];
const lerp = (R: () => number, [a, b]: [number, number]) => a + (b - a) * R();

// ---------------------------------------------------------------- the building record (guide, "minimum building record")
export interface BuildingRecord {
  id: string; // stable: district and block code plus the footprint's rounded centre, so a map rebuild keeps it
  district: District; block: string; use: 'residential' | 'commercial';
  footprint: number[]; front: P2; secondary?: P2; ground: number; setback?: number;
  shell: ResShell | ComShell; stories: number; height: number; roof: 'gable' | 'hip' | 'flat'; ridge?: 'front' | 'side';
  facade: { door: P2; porchDepth?: number; steps?: number; bays?: number; ground?: Ground[]; awnings?: number; sign?: string };
  materials: { wall: WallMat; wallTint: string; trim: string; foundation?: WallMat; roof: string };
  site: { walk?: boolean; driveway?: boolean; tree?: boolean };
  states: { entrance: P2; night: string[]; service?: P2 };
  source: { ref: string; observed: string[]; estimated: string[]; landmark: 'none' | 'slot' };
}
export const recordId = (district: District, block: string, p: number[]) => {
  let x = 0, z = 0; const n = p.length / 2; for (let k = 0; k < p.length; k += 2) { x += p[k]; z += p[k + 1]; }
  return `${district}/${block}/${Math.round(x / n)}_${Math.round(z / n)}`;
};

// ---------------------------------------------------------------- textures
// the opening atlas: 4 x 2 cells of 256 px (and a night map: what glows)
export const CELL = { hung: 0, door: 1, vent: 2, display: 3, shopDoor: 4, sash: 5, loading: 6, loft: 7 } as const;
export function cellUV(i: number) { const u0 = (i % 4) / 4, v1 = 1 - Math.floor(i / 4) * 0.5; return { u0, u1: u0 + 0.25, v0: v1 - 0.5, v1 }; }
function openingAtlas() {
  const [c, g] = canvas(1024, 512), [l, lg] = canvas(1024, 512);
  lg.fillStyle = '#000'; lg.fillRect(0, 0, 1024, 512);
  const cell = (i: number, fn: () => void) => {
    const x = (i % 4) * 256, y = Math.floor(i / 4) * 256;
    for (const k of [g, lg]) { k.save(); k.translate(x, y); k.beginPath(); k.rect(0, 0, 256, 256); k.clip(); }
    fn(); g.restore(); lg.restore();
  };
  const glass = (x: number, y: number, w: number, h: number, lit = '#ffd890', curtain = 0, bright = false) => {
    // shop glass catches the street and sky; house windows read darker
    const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, bright ? '#b8ccd8' : '#6a8094'); gr.addColorStop(0.5, bright ? '#6a8090' : '#2e3c4a'); gr.addColorStop(1, bright ? '#3a4a58' : '#1a222c');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.13)'; g.beginPath(); g.moveTo(x, y + h * 0.6); g.lineTo(x + w * 0.55, y); g.lineTo(x + w * 0.8, y); g.lineTo(x, y + h); g.fill();
    lg.fillStyle = lit; lg.fillRect(x, y, w, h);
    if (curtain) { g.fillStyle = 'rgba(232,224,200,0.85)'; g.fillRect(x, y, w * curtain, h); g.fillRect(x + w * (1 - curtain), y, w * curtain, h); lg.fillStyle = '#b88848'; lg.fillRect(x, y, w * curtain, h); lg.fillRect(x + w * (1 - curtain), y, w * curtain, h); }
  };
  // 0 double-hung house window: white sash, two lights, curtains
  cell(0, () => { g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 256, 256); glass(18, 14, 220, 106, '#ffd890', 0.2); glass(18, 134, 220, 108, '#ffd890', 0.2); g.fillStyle = '#f2f0ea'; g.fillRect(18, 118, 220, 18); });
  // 1 house front door: a painted panel door with a small light, under a transom
  cell(1, () => {
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 256, 256);
    glass(24, 8, 208, 30, '#ffcc80');
    g.fillStyle = '#5a3a2a'; g.fillRect(24, 46, 208, 210);
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (const [x, y, w, h] of [[44, 130, 70, 50], [142, 130, 70, 50], [44, 196, 70, 50], [142, 196, 70, 50]]) g.fillRect(x, y, w, h);
    glass(52, 60, 152, 56, '#ffcc80');
    g.fillStyle = '#d8c070'; g.fillRect(196, 160, 10, 16);
  });
  // 2 gable vent: louvers in a white frame
  cell(2, () => { g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#3a3a3a'; g.fillRect(30, 30, 196, 196); g.fillStyle = '#e8e6de'; for (let y = 38; y < 220; y += 22) g.fillRect(30, y, 196, 12); });
  // 3 storefront display: a dark metal frame, the glass, shelves and goods behind it, a lit interior at night
  cell(3, () => {
    g.fillStyle = '#26282a'; g.fillRect(0, 0, 256, 256);
    glass(8, 8, 240, 232, '#ffe2a8', 0, true);
    const R = (() => { let s = 7; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
    for (const sy of [96, 160, 220]) { g.fillStyle = 'rgba(240,236,220,0.28)'; g.fillRect(8, sy, 240, 4); for (let x = 14; x < 240; x += 14 + R() * 16) { g.fillStyle = ['rgba(200,60,50,0.55)', 'rgba(60,110,160,0.55)', 'rgba(230,200,90,0.55)', 'rgba(240,240,230,0.5)'][Math.floor(R() * 4)]; g.fillRect(x, sy - 14 - R() * 16, 8 + R() * 8, 14 + R() * 16); } }
    lg.fillStyle = 'rgba(0,0,0,0.3)'; for (const sy of [96, 160, 220]) lg.fillRect(8, sy, 240, 4);
    g.fillStyle = '#26282a'; g.fillRect(124, 8, 8, 232);
  });
  // 4 shop door: aluminum-framed glass door under a transom, push bar
  cell(4, () => {
    g.fillStyle = '#26282a'; g.fillRect(0, 0, 256, 256);
    glass(16, 10, 224, 40, '#fff0c8', 0, true); glass(36, 62, 184, 186, '#fff0c8', 0, true);
    g.fillStyle = '#26282a'; g.fillRect(36, 150, 184, 10); g.fillStyle = '#c8c8c8'; g.fillRect(50, 140, 150, 6);
  });
  // 5 steel industrial sash: many small lights, a few tinted or replaced
  cell(5, () => {
    g.fillStyle = '#202224'; g.fillRect(0, 0, 256, 256);
    glass(6, 6, 244, 244, '#ffd090');
    g.fillStyle = '#202224'; for (let x = 6; x < 250; x += 40.6) g.fillRect(x, 6, 4, 244); for (let y = 6; y < 250; y += 40.6) g.fillRect(6, y, 244, 4);
    g.fillStyle = 'rgba(200,210,200,0.35)'; for (const [x, y] of [[48, 48], [130, 170], [170, 88]]) g.fillRect(x, y, 36, 36);
  });
  // 6 loading door: a rolled steel door in a steel jamb (stays dark; a strip of light under it at night)
  cell(6, () => {
    g.fillStyle = '#3a3c3e'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#8a8c88'; g.fillRect(14, 10, 228, 246);
    for (let y = 14; y < 256; y += 9) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(14, y, 228, 2); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(14, y + 2, 228, 1); }
    g.fillStyle = 'rgba(80,50,30,0.25)'; g.fillRect(14, 200, 228, 56);
    lg.fillStyle = '#ffb060'; lg.fillRect(14, 250, 228, 6);
  });
  // 7 loft window: tall two-over-two wood sash under a segmental head (South Main's warehouse lofts)
  cell(7, () => {
    g.fillStyle = '#3a2e26'; g.fillRect(0, 0, 256, 256);
    glass(16, 12, 224, 112, '#ffd8a0', 0.12); glass(16, 134, 224, 112, '#ffd8a0', 0.12);
    g.fillStyle = '#3a2e26'; g.fillRect(124, 12, 8, 236); g.fillRect(16, 122, 224, 12);
  });
  return { map: tex(c, false, 4), lit: tex(l, false, 2) };
}
function plainTex(seed: number, base: string, fn: (g: CanvasRenderingContext2D, R: () => number) => void, size = 256) {
  const [c, g] = canvas(size, size); g.fillStyle = base; g.fillRect(0, 0, size, size);
  let s = seed; const R = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  fn(g, R); return tex(c, true, 4);
}
// a light, desaturated brick for painted brick (vertex color is the paint)
function paintedBrick(img: HTMLImageElement | null) {
  const [c, g] = canvas(512, 512);
  if (img) { g.filter = 'grayscale(1) brightness(1.7) contrast(0.55)'; g.drawImage(img, 0, 0, 512, 512); g.filter = 'none'; }
  else { g.fillStyle = '#eeeeea'; g.fillRect(0, 0, 512, 512); g.fillStyle = 'rgba(0,0,0,0.1)'; for (let y = 0; y < 512; y += 21) g.fillRect(0, y, 512, 2); }
  return tex(c, true);
}

// ---------------------------------------------------------------- materials (made once, shared by every block)
export interface KitMats { M: Record<string, THREE.Material>; glow: [THREE.MeshStandardMaterial, number, number][]; signs: SignAtlas }
let shared: KitMats | null = null;
export function kitMats(A: Assets | null): KitMats {
  if (shared) return shared;
  const img = (s: 'brick' | 'siding' | 'roof') => A?.surf[s]?.color ?? null;
  const nor = A?.surf.brick.normal ?? null;
  const glow: KitMats['glow'] = [];
  const lit = (m: THREE.MeshStandardMaterial, day: number, night: number) => { glow.push([m, day, night]); m.emissiveIntensity = day; return m; };
  const AT = openingAtlas(), signs = new SignAtlas();
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...o });
  const openings = (night: number, day = 0) => lit(std({ map: AT.map, emissive: '#ffffff', emissiveMap: AT.lit, roughness: 0.35 }), day, night);
  const M: Record<string, THREE.Material> = {
    // walls
    brick: std({ map: brickFrom(img('brick'), 'red'), normalMap: nor }),
    buff: std({ map: brickFrom(img('brick'), 'tan'), normalMap: nor }),
    painted: std({ map: paintedBrick(img('brick')), normalMap: nor, roughness: 0.8 }),
    siding: std({ map: sidingTex(img('siding')), roughness: 0.8 }),
    block: std({ map: plainTex(21, '#e8e6e0', (g, R) => { for (let y = 0; y < 256; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < 256; x += 64) { g.fillStyle = `rgba(0,0,0,${0.03 + R() * 0.04})`; g.fillRect(x + 2, y + 2, 60, 28); } g.fillStyle = 'rgba(0,0,0,0.14)'; for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 256, 2); for (let y = 0; y < 256; y += 32) for (let x = (y / 32) % 2 ? 32 : 0; x < 256; x += 64) g.fillRect(x, y, 2, 32); }) }),
    stone: std({ map: plainTex(22, '#ece6d8', (g, R) => { for (let y = 0; y < 256; y += 42) for (let x = (y / 42) % 2 ? -48 : 0; x < 256; x += 96) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + R() * 0.05})`; g.fillRect(x + 2, y + 2, 92, 38); } g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < 256; y += 42) g.fillRect(0, y, 256, 2); }) }),
    stucco: std({ map: plainTex(23, '#ece8de', (g, R) => { for (let i = 0; i < 2500; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'; g.fillRect(R() * 256, R() * 256, 2, 2); } }) }),
    // roofs and trim
    shingle: std({ map: shingleTex(img('roof')), roughness: 0.95 }),
    seam: std({ map: plainTex(24, '#b8bcbc', (g) => { for (let x = 0; x < 256; x += 32) { g.fillStyle = '#d8dcdc'; g.fillRect(x, 0, 3, 256); g.fillStyle = '#8a8e8e'; g.fillRect(x + 3, 0, 2, 256); } }), roughness: 0.45, metalness: 0.35 }),
    flat: std({ map: plainTex(25, '#8a8a8e', (g, R) => { for (let i = 0; i < 1800; i++) { const v = 100 + R() * 80; g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(R() * 256, R() * 256, 2, 2); } }), roughness: 1 }),
    paint: std({ roughness: 0.65 }),
    metal: std({ roughness: 0.4, metalness: 0.6 }),
    awning: std({ roughness: 0.95, side: THREE.DoubleSide }),
    walk: new THREE.MeshStandardMaterial({ color: '#d4d0c6', roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    drive: new THREE.MeshStandardMaterial({ color: '#c4c0b8', roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    // night states: house windows that come on, house windows that stay dark, doors, shop windows, signs, lamps
    winLit: openings(0.85), winDark: openings(0), door: openings(0.55), shop: openings(1.0, 0.06),
    sign: lit(new THREE.MeshStandardMaterial({ map: signs.tex, emissive: '#ffffff', emissiveMap: signs.tex, roughness: 0.6 }), 0.04, 0.95),
    plaque: lit(new THREE.MeshStandardMaterial({ map: signs.tex, emissive: '#ffffff', emissiveMap: signs.tex, roughness: 0.6 }), 0, 0.25),
    lamp: lit(std({ color: '#f0ece0', emissive: '#ffe0a0', roughness: 0.3 }), 0, 2.2),
  };
  // the wall photos tile every 1.4 m (brick) or 3.2 m (siding); the plain ones every 2.5 m
  shared = { M, glow, signs };
  return shared;
}
export const WALL_SCALE: Record<string, number> = { brick: 1.4, buff: 1.4, painted: 1.4, siding: 3.2, block: 2.5, stone: 2.5, stucco: 2.5, shingle: 2, seam: 2, flat: 4 };

// sign bands and house numbers, painted into one shared texture on shelves 64 px tall (made as they're asked for)
export class SignAtlas {
  c: HTMLCanvasElement; g: CanvasRenderingContext2D; tex: THREE.CanvasTexture; x = 0; y = 0; static S = 1024; static H = 64;
  constructor() { [this.c, this.g] = canvas(SignAtlas.S, SignAtlas.S); this.g.fillStyle = '#000'; this.g.fillRect(0, 0, SignAtlas.S, SignAtlas.S); this.tex = tex(this.c, false, 4); }
  private alloc(w: number) {
    w = Math.min(SignAtlas.S, Math.ceil(w));
    if (this.x + w > SignAtlas.S) { this.x = 0; this.y += SignAtlas.H; }
    if (this.y + SignAtlas.H > SignAtlas.S) { this.x = 0; this.y = 0; } // full: reuse from the top (only ever a few blocks)
    const r = { x: this.x, y: this.y, w }; this.x += w; return r;
  }
  private uv(r: { x: number; y: number; w: number }) { const S = SignAtlas.S; return { u0: r.x / S, u1: (r.x + r.w) / S, v0: 1 - (r.y + SignAtlas.H) / S, v1: 1 - r.y / S }; }
  band(text: string, bg: string, fg: string, aspect: number) {
    const r = this.alloc(SignAtlas.H * Math.max(2, aspect)), g = this.g, H = SignAtlas.H;
    g.fillStyle = bg; g.fillRect(r.x, r.y, r.w, H);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(r.x, r.y, r.w, 3); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(r.x, r.y + H - 4, r.w, 4);
    let s = 44; for (; s > 10; s -= 2) { g.font = `bold ${s}px Arial Black, Arial, sans-serif`; if (g.measureText(text).width < r.w * 0.86) break; }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, r.x + r.w / 2, r.y + H / 2 + 2);
    this.tex.needsUpdate = true; return this.uv(r);
  }
  plaque(num: string) {
    const r = this.alloc(SignAtlas.H * 2), g = this.g, H = SignAtlas.H;
    g.fillStyle = '#1e1e20'; g.fillRect(r.x, r.y, r.w, H); g.fillStyle = '#e8d8a0'; g.font = 'bold 40px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, r.x + r.w / 2, r.y + H / 2 + 2);
    this.tex.needsUpdate = true; return this.uv(r);
  }
}

// ---------------------------------------------------------------- the geometry builder: one G per material
export class Tiles {
  t: Record<string, G> = {};
  g(m: string) { return (this.t[m] ??= new G()); }
}
// an edge of a wall seen from outside: from p0 to p1, facing n
export interface Edge { p0: P2; p1: P2; n: P2; t: P2; len: number }
export function edgeOf(p0: P2, p1: P2, n: P2): Edge { const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1; return { p0, p1, n, t: [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len], len }; }
const at = (e: Edge, a: number, b = 0): P2 => [e.p0[0] + e.t[0] * a + e.n[0] * b, e.p0[1] + e.t[1] * a + e.n[1] * b];
const v3 = (p: P2, y: number) => [p[0], y, p[1]];
export interface Opening { a0: number; a1: number; yb: number; yt: number; cell: number; mat: string; depth: number; sill?: boolean; lintel?: boolean; infill?: boolean; trim?: THREE.Color }

// a wall with real openings in it: the solid parts around the holes, the reveals (jambs, head and sill) going back
// into the wall, and the glass (or a door, or bricked-in infill) at the back. Sills and lintels stick out.
export function wallWith(T: Tiles, e: Edge, y0: number, y1: number, mat: string, k: THREE.Color, ops: Opening[], trimK: THREE.Color, detail = true) {
  const s = WALL_SCALE[mat] ?? 2, wg = T.g(mat);
  const ys = [...new Set([y0, y1, ...ops.flatMap((o) => [o.yb, o.yt]).filter((y) => y > y0 && y < y1)])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < ys.length; i++) {
    const lo = ys[i], hi = ys[i + 1];
    const cov = ops.filter((o) => o.yb <= lo + 1e-3 && o.yt >= hi - 1e-3).sort((a, b) => a.a0 - b.a0);
    let a = 0;
    const solid = (a0: number, a1: number) => { if (a1 - a0 > 0.01) wg.wall(at(e, a0), at(e, a1), lo, hi, e.n, a0 / s, a1 / s, lo / s, hi / s, k); };
    for (const o of cov) { solid(a, o.a0); a = Math.max(a, o.a1); }
    solid(a, e.len);
  }
  const rk = k.clone().multiplyScalar(0.78), right: P2 = [e.n[1], -e.n[0]]; // the viewer's right, looking at the wall
  const flip = right[0] * e.t[0] + right[1] * e.t[1] < 0; // the edge runs right to left as seen from outside
  for (const o of ops) {
    const d = o.depth, w = o.a1 - o.a0, h = o.yt - o.yb;
    const A0 = at(e, o.a0), A1 = at(e, o.a1), B0 = at(e, o.a0, -d), B1 = at(e, o.a1, -d);
    // reveals: they face into the opening
    wg.quad(v3(A0, o.yb), v3(B0, o.yb), v3(B0, o.yt), v3(A0, o.yt), [0, o.yb / s], [d / s, o.yb / s], [d / s, o.yt / s], [0, o.yt / s], [e.t[0], 0, e.t[1]], rk);
    wg.quad(v3(A1, o.yb), v3(B1, o.yb), v3(B1, o.yt), v3(A1, o.yt), [0, o.yb / s], [d / s, o.yb / s], [d / s, o.yt / s], [0, o.yt / s], [-e.t[0], 0, -e.t[1]], rk);
    wg.quad(v3(A0, o.yt), v3(A1, o.yt), v3(B1, o.yt), v3(B0, o.yt), [0, 0], [w / s, 0], [w / s, d / s], [0, d / s], [0, -1, 0], rk.clone().multiplyScalar(0.8));
    if (o.yb > y0 + 0.01) wg.quad(v3(A0, o.yb), v3(A1, o.yb), v3(B1, o.yb), v3(B0, o.yb), [0, 0], [w / s, 0], [w / s, d / s], [0, d / s], [0, 1, 0], rk);
    // the back: glass, a door, or the wall bricked in (lighter, newer brick) with a small window
    const back = (u0: number, u1: number, v0: number, v1: number, m: string, kk: THREE.Color = new THREE.Color(1, 1, 1)) => {
      const L = flip ? B1 : B0, Rr = flip ? B0 : B1;
      T.g(m).quad(v3(L, o.yb), v3(Rr, o.yb), v3(Rr, o.yt), v3(L, o.yt), [u0, v0], [u1, v0], [u1, v1], [u0, v1], [e.n[0], 0, e.n[1]], kk);
    };
    if (o.infill) {
      back(o.a0 / s, o.a1 / s, o.yb / s, o.yt / s, mat, k.clone().lerp(new THREE.Color(1, 0.96, 0.9), 0.25));
      const cw = Math.min(w * 0.5, 1.2), ch = Math.min(h * 0.4, 1.4), mid = (o.a0 + o.a1) / 2, yb = o.yb + h * 0.45;
      const P0 = at(e, flip ? mid + cw / 2 : mid - cw / 2, -d + 0.02), P1 = at(e, flip ? mid - cw / 2 : mid + cw / 2, -d + 0.02), u = cellUV(CELL.sash);
      T.g('winDark').quad(v3(P0, yb), v3(P1, yb), v3(P1, yb + ch), v3(P0, yb + ch), [u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1], [e.n[0], 0, e.n[1]]);
    } else { const u = cellUV(o.cell); back(u.u0, u.u1, u.v0, u.v1, o.mat, o.trim); }
    if (!detail) continue;
    const mid = at(e, (o.a0 + o.a1) / 2), F = frame(mid[0], mid[1], e.n[0], e.n[1]);
    if (o.sill) T.g('paint').box(F, 0, 0.06, o.yb - 0.1, w + 0.2, 0.1, 0.2, trimK);
    if (o.lintel) T.g('paint').box(F, 0, 0.02, o.yt, w + 0.3, 0.24, 0.08, trimK);
  }
}

// ---------------------------------------------------------------- houses
export interface HouseOut { door: P2; doorA: number; stepsEnd: number; porchDepth: number; steps: number; stories: number; height: number; roof: 'gable' | 'hip'; ridge: 'front' | 'side'; wall: WallMat; wallTint: string; trim: string; foundation: WallMat; roofTint: string; nightParts: string[] }
// a house on a Wf (front) x Dp (deep) rectangle in frame F, its front at b = +Dp/2 facing the street
export function buildHouse(T: Tiles, F: Fr, Wf: number, Dp: number, shell: ResShell, P: ResPreset, R: () => number, side: 1 | -1, num: string | null, signs: SignAtlas, lowSpec: boolean): HouseOut {
  const [wmat0, tints] = pick(R, P.walls);
  // cottages are brick; townhouses and two-stories can be anything
  const wmat: WallMat = shell === 'brickCottage' && wmat0 === 'siding' ? 'brick' : wmat0;
  const tintS = wmat === 'siding' ? any(R, SIDING.concat(tints)) : any(R, tints);
  const wallK = col(tintS), trimS = any(R, P.trims), trimK = col(trimS), roofS = any(R, P.roofs), roofK = col(roofS);
  const [fmat, fcol] = any(R, P.foundation), fK = col(fcol);
  const sill = lerp(R, P.sill), front = Dp / 2;
  const porch = shell === 'brickCottage' ? 0 : shell === 'townhouse' ? 0 : Math.min(lerp(R, P.porchDepth), Dp * 0.3);
  const two = shell === 'twoStoryPorch' || shell === 'townhouse', wallH = two ? 5.8 : 3.0, eave = sill + wallH;
  const a0 = -Wf / 2, a1 = Wf / 2, b0 = -Dp / 2, b1 = front - porch - (porch ? 0 : 0.9); // stoop houses leave 0.9 m for the stoop
  const winMat = () => (R() < 0.45 ? 'winLit' : 'winDark');
  // where the door is
  const doorA = shell === 'frontGable' ? side * Wf * 0.22 : shell === 'duplex' ? -Wf * 0.3 : shell === 'brickCottage' ? -side * Wf * 0.18 : shell === 'townhouse' ? side * (Wf / 2 - 1.2) : -Wf * 0.12 * side;
  const doors = shell === 'duplex' ? [doorA, -doorA] : [doorA];
  // the four walls, each with its openings (the front one with the door)
  const c = [W(F, a0, b0), W(F, a1, b0), W(F, a1, b1), W(F, a0, b1)];
  const nF = Wd(F, 0, 1), nR = Wd(F, 1, 0), nB = Wd(F, 0, -1), nL = Wd(F, -1, 0);
  const eF = edgeOf(c[3], c[2], nF), eR = edgeOf(c[2], c[1], nR), eB = edgeOf(c[1], c[0], nB), eL = edgeOf(c[0], c[3], nL);
  const floors = two ? [sill + 0.9, sill + 3.6] : [sill + 0.9];
  const win = (a: number, y: number, w = 0.95, h = 1.45): Opening => ({ a0: a - w / 2, a1: a + w / 2, yb: y, yt: y + h, cell: CELL.hung, mat: winMat(), depth: 0.1, sill: true, lintel: wmat !== 'siding', trim: undefined });
  const fo: Opening[] = [];
  for (const da of doors) fo.push({ a0: da - a0 - 0.5, a1: da - a0 + 0.5, yb: sill, yt: sill + 2.15, cell: CELL.door, mat: 'door', depth: 0.12, lintel: wmat !== 'siding' });
  floors.forEach((y, fi) => {
    const slots = fi ? (Wf > 7 ? [0.22, 0.5, 0.78] : [0.3, 0.7]) : shell === 'duplex' ? [0.38, 0.62] : Wf > 8 ? [0.2, 0.44, 0.72] : [0.25, 0.75];
    for (const f of slots) { const a = Wf * f; if (fi || doors.every((da) => Math.abs(a - (da - a0)) > 1.25)) fo.push(win(a, y, shell === 'brickCottage' && fi === 0 ? 1.3 : 0.95)); }
  });
  const side3 = (e: Edge) => { const o: Opening[] = []; const n = Math.max(1, Math.floor(e.len / 3.4)); for (const y of floors) for (let k = 0; k < n; k++) o.push(win((e.len * (k + 0.5)) / n, y, 0.9, 1.4)); return o; };
  const wallTop = eave;
  wallWith(T, eF, sill, wallTop, wmat, wallK, fo, trimK, !lowSpec);
  wallWith(T, eR, sill, wallTop, wmat, wallK, side3(eR), trimK, !lowSpec);
  wallWith(T, eL, sill, wallTop, wmat, wallK, side3(eL), trimK, !lowSpec);
  wallWith(T, eB, sill, wallTop, wmat, wallK, [win(eB.len * 0.3, floors[0])], trimK, !lowSpec);
  // the foundation: brick piers with dark gaps, block, or a painted band, set a touch proud of the wall
  const fs = WALL_SCALE[fmat] ?? 2;
  for (const e of [eF, eR, eB, eL]) {
    const p0 = at(e, -0.03, 0.04), p1 = at(e, e.len + 0.03, 0.04);
    T.g(fmat).wall(p0, p1, 0, sill, e.n, 0, e.len / fs, 0, sill / fs, fK);
    if (fmat === 'brick' && e === eF) for (let a = 1.8; a < e.len - 1.2; a += 2.4) T.g('paint').wall(at(e, a, 0.05), at(e, a + 1.0, 0.05), 0.08, sill - 0.12, e.n, 0, 1, 0, 1, col('#2a2622'));
  }
  // a band of trim at the eaves and corner boards on siding
  for (const e of [eF, eR, eB, eL]) T.g('paint').wall(at(e, -0.05, 0.03), at(e, e.len + 0.05, 0.03), eave - 0.22, eave, e.n, 0, 1, 0, 1, trimK);
  if (wmat === 'siding' && !lowSpec) for (const [x, z] of c) T.g('paint').box(frame(x, z, nF[0], nF[1]), 0, 0, sill, 0.16, wallH, 0.16, trimK);
  // roofs (the ridge runs along whichever way the shell is built)
  const rmat = P.roofMat, rg = T.g(rmat);
  let roof: 'gable' | 'hip' = 'gable', ridge: 'front' | 'side' = 'side';
  const fillEnds = (ends: { v: number[][]; n: number[] }[], h: number) => { const gm = P.gable, gs = WALL_SCALE[gm] ?? 2, gk = gm === 'siding' ? (wmat === 'siding' ? wallK : col(any(R, SIDING))) : wallK; for (const en of ends) T.g(gm).tri(en.v[0], en.v[1], en.v[2], [0, eave / gs], [Wf / gs, eave / gs], [Wf / gs / 2, (eave + h) / gs], en.n, gk); };
  if (shell === 'frontGable' || shell === 'townhouse') {
    const rise = Math.min(4, Wf * (shell === 'townhouse' ? 0.5 : 0.42));
    fillEnds(rg.gable(F, a0, a1, b0, b1, eave, rise, 0.4, true, roofK), rise); ridge = 'front';
    // the vent in the front gable
    const vu = cellUV(CELL.vent), vp = W(F, 0, b1 + 0.03), r0: P2 = [vp[0] - nF[1] * 0.4, vp[1] + nF[0] * 0.4], r1: P2 = [vp[0] + nF[1] * 0.4, vp[1] - nF[0] * 0.4];
    T.g('winDark').quad(v3(r0, eave + rise * 0.35), v3(r1, eave + rise * 0.35), v3(r1, eave + rise * 0.35 + 0.8), v3(r0, eave + rise * 0.35 + 0.8), [vu.u0, vu.v0], [vu.u1, vu.v0], [vu.u1, vu.v1], [vu.u0, vu.v1], [nF[0], 0, nF[1]]);
  } else if (shell === 'porchBungalow' || shell === 'duplex') {
    // a low side gable sweeping out over the porch
    const rise = Math.min(3, (front - b0) * 0.3);
    fillEnds(rg.gable(F, a0, a1, b0, front, eave, rise, 0.5, false, roofK), rise);
  } else {
    // a hip: cottages low and broad, two-stories steeper
    rg.hip(F, a0, a1, b0, b1, eave, shell === 'brickCottage' ? 0.42 : 0.55, 9, 0.4, roofK, 2, T.g('paint'), trimK); roof = 'hip';
  }
  if (two && !lowSpec) T.g('brick').box(F, a0 + 0.9, b0 + 1.6, eave - 1, 0.7, 4.2, 0.7, col('#c8a090'), 1.4); // a chimney
  // the porch (or stoop): a deck on the foundation, posts or piers, a rail, a roof
  let porchTop = sill;
  if (porch > 0) {
    const pb0 = b1, pb1 = front, pa0 = shell === 'frontGable' ? (side > 0 ? a0 + Wf * 0.12 : a0) : a0, pa1 = shell === 'frontGable' ? (side > 0 ? a1 : a1 - Wf * 0.12) : a1;
    const pm = (pa0 + pa1) / 2, pw = pa1 - pa0;
    T.g(fmat).box(F, pm, (pb0 + pb1) / 2, 0, pw, sill, pb1 - pb0, fK, fs);
    T.g('paint').box(F, pm, (pb0 + pb1) / 2, sill - 0.04, pw + 0.04, 0.06, pb1 - pb0 + 0.04, col('#8a8680'));
    const postKind = pick(R, P.posts), postH = 2.55, nPost = Math.max(2, Math.round(pw / 2.6) + 1);
    for (let k = 0; k < nPost; k++) {
      const a = pa0 + 0.22 + ((pw - 0.44) * k) / (nPost - 1), b = pb1 - 0.25;
      if (postKind === 'pier') { T.g(wmat === 'siding' ? 'brick' : wmat).box(F, a, b, sill, 0.55, 1.0, 0.55, wmat === 'siding' ? col('#c8a090') : wallK, 1.4); T.g('paint').box(F, a, b, sill + 1.0, 0.3, postH - 1.0, 0.3, trimK); T.g('paint').box(F, a, b, sill + 1.0, 0.62, 0.08, 0.62, trimK); }
      else if (postKind === 'iron') { const [x, z] = W(F, a, b); T.g('metal').cyl(x, sill, z, 0.05, 0.05, postH, 5, col('#1e1e1e')); }
      else T.g('paint').box(F, a, b, sill, 0.16, postH, 0.16, trimK);
    }
    // the rail, left open where the steps come up
    if (!lowSpec) for (const [r0, r1] of [[pa0 + 0.2, doorA - 0.85], [doorA + 0.85, pa1 - 0.2]]) if (r1 - r0 > 0.5) {
      T.g('paint').box(F, (r0 + r1) / 2, pb1 - 0.25, sill + 0.85, r1 - r0, 0.07, 0.07, trimK);
      for (let a = r0 + 0.2; a < r1; a += 0.35) T.g('paint').box(F, a, pb1 - 0.25, sill, 0.04, 0.85, 0.04, trimK);
    }
    porchTop = sill + postH;
    if (shell === 'frontGable' || shell === 'twoStoryPorch') T.g(rmat).hip(F, pa0, pa1, pb0 - 0.5, pb1, porchTop, 0.32, 9, 0.3, roofK, 2, T.g('paint'), trimK);
  } else {
    // a stoop with a little hood over the door
    T.g(fmat === 'brick' ? 'brick' : 'paint').box(F, doorA, b1 + 0.45, 0, 1.7, sill, 0.9, fmat === 'brick' ? fK : col('#b4aea2'), 1.4);
    if (!lowSpec) { const ends = T.g(rmat).gable(F, doorA - 0.9, doorA + 0.9, b1 - 0.1, b1 + 0.9, sill + 2.45, 0.6, 0.1, true, roofK); for (const en of ends) T.g('paint').tri(en.v[0], en.v[1], en.v[2], [0, 0], [1, 0], [0.5, 1], en.n, trimK); }
  }
  // steps down to the walk: as many as the floor is high, the last one on the ground
  const steps = Math.max(1, Math.round(sill / 0.18)), sb = (porch > 0 ? front : b1 + 0.9);
  for (const da of doors) for (let s = 0; s < steps; s++) {
    const hgt = sill * (steps - s) / (steps + 1);
    T.g('paint').box(F, da, sb + 0.14 + s * 0.28, 0, 1.5, hgt, 0.28, col('#b8b2a6'));
  }
  // the porch light by the door and the house number beside it
  const lampN = Wd(F, 0, 1);
  for (const da of doors) T.g('lamp').box(F, da + 0.75, b1 + 0.08, sill + 1.95, 0.16, 0.26, 0.12);
  if (num) {
    const u = signs.plaque(num), da = doors[0] - 0.95, y = sill + 1.75, p = W(F, da, b1 + 0.03);
    const r: P2 = [lampN[1], -lampN[0]]; // viewer's right
    const L: P2 = [p[0] - r[0] * 0.2, p[1] - r[1] * 0.2], Rr: P2 = [p[0] + r[0] * 0.2, p[1] + r[1] * 0.2];
    T.g('plaque').quad(v3(L, y), v3(Rr, y), v3(Rr, y + 0.2), v3(L, y + 0.2), [u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1], [lampN[0], 0, lampN[1]]);
  }
  const door = W(F, doorA, sb + steps * 0.28 + 0.2);
  return { door, doorA, stepsEnd: sb + steps * 0.28, porchDepth: porch, steps, stories: two ? 2 : 1, height: eave, roof, ridge, wall: wmat, wallTint: tintS, trim: trimS, foundation: fmat, roofTint: roofS, nightParts: ['winLit', 'winDark', 'door', 'lamp', 'plaque'] };
}

// ---------------------------------------------------------------- commercial buildings on their real outline
export interface ComPlan {
  shell: ComShell; P: ComPreset; R: () => number;
  street: Map<number, 'primary' | 'secondary'>; // which edges face a street
  corner: number; // the outline vertex at the street corner (or -1)
  sign: string | null; signBand: [string, string];
  service: number[]; // edges with a loading or service door (an alley or a side street)
}
export interface ComOut { stories: number; height: number; bays: number; ground: Ground[]; awnings: number; wall: WallMat; wallTint: string; trim: string; door: P2 | null; service: P2 | null; front: P2 | null; secondary: P2 | null }
const area = (p: number[]) => { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return s / 2; };
export function buildCommercial(T: Tiles, poly: number[], h: number, plan: ComPlan, signs: SignAtlas, lowSpec: boolean): ComOut {
  const { P, R } = plan;
  const [wmat, tints] = pick(R, P.walls), tintS = any(R, tints), wallK = col(tintS), trimS = any(R, P.trims), trimK = col(trimS), frameK = col(any(R, P.frames));
  const n = poly.length / 2, ccw = area(poly) > 0;
  const groundH = Math.min(h, P.upper === 'loft' ? 4.8 : 4.4), floorH = P.upper === 'loft' ? 4.2 : 3.8;
  const uppers = Math.max(0, Math.floor((h - groundH - 0.5) / floorH));
  const par = lerp(R, P.parapet), top = h + par;
  const out: ComOut = { stories: 1 + uppers, height: h, bays: 0, ground: [], awnings: 0, wall: wmat, wallTint: tintS, trim: trimS, door: null, service: null, front: null, secondary: null };
  const pt = (i: number): P2 => [poly[(i % n) * 2], poly[(i % n) * 2 + 1]];
  let signed = false;
  for (let i = 0; i < n; i++) {
    const p0 = pt(i), p1 = pt(i + 1), len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (len < 0.05) continue;
    let nx = (p1[1] - p0[1]) / len, nz = -(p1[0] - p0[0]) / len; if (!ccw) { nx = -nx; nz = -nz; }
    const e = edgeOf(p0, p1, [nx, nz]), role = plan.street.get(i), ops: Opening[] = [];
    if (role && len >= 3) {
      if (role === 'primary' && !out.front) out.front = [nx, nz]; else if (role === 'secondary' && !out.secondary) out.secondary = [nx, nz];
      const nb = Math.max(1, Math.round(len / lerp(R, P.bay))), bw = len / nb, pier = Math.min(0.55, bw * 0.12);
      // the bay at the corner (on either face) is the corner entrance
      const cornerAt = plan.corner === i ? 0 : plan.corner === (i + 1) % n ? nb - 1 : -1;
      const garage = plan.shell === 'serviceGarage';
      for (let q = 0; q < nb; q++) {
        const x0 = q * bw + pier / 2, x1 = (q + 1) * bw - pier / 2, w = x1 - x0;
        let gk: Ground = garage ? (q % 2 ? 'shop' : 'loading') : plan.shell === 'warehouseBay' ? pick(R, P.ground) : 'shop';
        if (q === cornerAt) gk = 'shop';
        if (role === 'secondary' && gk === 'shop' && q !== cornerAt && R() < 0.4) gk = plan.shell === 'warehouseBay' ? 'infill' : 'shop';
        out.ground.push(gk); out.bays++;
        const gTop = Math.min(groundH - 0.9, 3.4);
        const doorHere = q === cornerAt || (gk === 'shop' && (q % 2 === 0 || nb === 1));
        if (gk === 'shop') {
          // display glass over a bulkhead, a recessed door at one side of the bay, a transom over both
          if (doorHere && w > 2.6) {
            const left = q === cornerAt ? cornerAt === 0 : R() < 0.5, dw = 1.15;
            const d0 = left ? x0 : x1 - dw;
            ops.push({ a0: d0, a1: d0 + dw, yb: 0, yt: 2.55, cell: CELL.shopDoor, mat: 'door', depth: 1.0, trim: frameK });
            ops.push({ a0: left ? x0 + dw : x0, a1: left ? x1 : x1 - dw, yb: 0.5, yt: 2.55, cell: CELL.display, mat: 'shop', depth: 0.22, trim: frameK });
            if (!out.door) out.door = at(e, d0 + dw / 2, 0.6);
          } else ops.push({ a0: x0, a1: x1, yb: 0.5, yt: 2.55, cell: CELL.display, mat: 'shop', depth: 0.22, trim: frameK });
          ops.push({ a0: x0, a1: x1, yb: 2.7, yt: gTop, cell: CELL.sash, mat: 'shop', depth: 0.22, trim: frameK });
        } else if (gk === 'adapted') {
          // an old loading opening filled with new storefront glass, deep in the masonry
          ops.push({ a0: x0 + 0.1, a1: x1 - 0.1, yb: 0.35, yt: gTop + 0.2, cell: CELL.display, mat: 'shop', depth: 0.5, lintel: true, trim: frameK });
        } else if (gk === 'loading') {
          ops.push({ a0: x0 + 0.2, a1: Math.min(x1 - 0.2, x0 + 3.8), yb: 0, yt: Math.min(gTop + 0.2, 3.6), cell: CELL.loading, mat: 'winDark', depth: 0.35, lintel: true });
          if (!out.service) out.service = at(e, x0 + 1.5, 0.8);
        } else ops.push({ a0: x0 + 0.3, a1: x1 - 0.3, yb: 0.6, yt: gTop, cell: CELL.sash, mat: 'winDark', depth: 0.12, infill: true, sill: true, lintel: true });
        // the windows upstairs: one or two per bay, deep in the wall, some bricked in
        for (let f = 0; f < uppers; f++) {
          const yb = groundH + f * floorH + 0.75, yt = yb + floorH - 1.35, pair = w > 4.2 && P.upper !== 'loft';
          const ww = pair ? Math.min(1.3, w * 0.32) : Math.min(P.upper === 'loft' ? 2.0 : 1.4, w * 0.55);
          for (const cxx of pair ? [x0 + w * 0.28, x0 + w * 0.72] : [x0 + w / 2]) {
            const inf = R() < P.infill;
            ops.push({ a0: cxx - ww / 2, a1: cxx + ww / 2, yb, yt, cell: P.upper === 'loft' ? CELL.loft : P.upper === 'sash' ? CELL.sash : CELL.hung, mat: R() < 0.5 ? 'winLit' : 'winDark', depth: P.reveal, sill: true, lintel: true, infill: inf });
          }
        }
        // awnings over the shop bays
        if (gk === 'shop' && R() < P.awning && !lowSpec) {
          const ak = col(any(R, P.awnings)), mid = at(e, (x0 + x1) / 2), F = frame(mid[0], mid[1], nx, nz), yA = gTop + 0.05;
          const L0 = at(e, x0 + 0.05), L1 = at(e, x1 - 0.05), D0 = at(e, x0 + 0.05, 1.4), D1 = at(e, x1 - 0.05, 1.4);
          T.g('awning').quad(v3(L0, yA), v3(L1, yA), v3(D1, yA - 0.55), v3(D0, yA - 0.55), [0, 0], [1, 0], [1, 1], [0, 1], [nx * 0.4, 1, nz * 0.4], ak);
          T.g('awning').box(F, 0, 1.4, yA - 0.85, w - 0.1, 0.3, 0.03, ak);
          out.awnings++;
        }
      }
      // the sign band and the cornice between the shops and the floors above (or the parapet, one story)
      const bandY = Math.min(groundH - 0.75, 3.5), bandH = Math.min(0.75, groundH - bandY - 0.05);
      const mid = at(e, len / 2), F = frame(mid[0], mid[1], nx, nz);
      T.g('paint').box(F, 0, 0.1, groundH - 0.05, len + 0.1, 0.28, 0.28, trimK);
      if (role === 'primary' && plan.sign && !signed && (plan.shell !== 'warehouseBay' || len > 8)) {
        signed = true;
        const sw = Math.min(len - 1, Math.max(4, plan.sign.length * 0.55)), right: P2 = [nz, -nx];
        const u = signs.band(plan.sign, plan.signBand[0], plan.signBand[1], sw / bandH);
        const c0 = at(e, len / 2, 0.08), L: P2 = [c0[0] - right[0] * sw / 2, c0[1] - right[1] * sw / 2], Rr: P2 = [c0[0] + right[0] * sw / 2, c0[1] + right[1] * sw / 2];
        T.g('sign').quad(v3(L, bandY), v3(Rr, bandY), v3(Rr, bandY + bandH), v3(L, bandY + bandH), [u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1], [nx, 0, nz]);
      }
      // a raised parapet panel in the middle of the main face on some buildings
      if (role === 'primary' && R() < 0.5 && len > 6) { T.g(wmat).wall(at(e, len * 0.3, 0.01), at(e, len * 0.7, 0.01), top, top + 0.7, e.n, 0, len * 0.4 / 1.4, top / 1.4, (top + 0.7) / 1.4, wallK); T.g('paint').box(F, 0, 0, top + 0.7, len * 0.4 + 0.2, 0.12, 0.4, trimK); }
    } else if (len >= 5) {
      // a side or back wall: a few small high windows, and the service door where one is used
      if (plan.service.includes(i)) { ops.push({ a0: len * 0.3, a1: len * 0.3 + Math.min(3.4, len * 0.4), yb: 0, yt: 3.2, cell: CELL.loading, mat: 'winDark', depth: 0.3, lintel: true }); if (!out.service) out.service = at(e, len * 0.3 + 1.5, 0.8); }
      if (!lowSpec) for (let f = 0; f < uppers; f++) for (let a = 2.5; a < len - 2; a += 5.5) if (R() < 0.6) ops.push({ a0: a - 0.5, a1: a + 0.5, yb: groundH + f * floorH + 0.9, yt: groundH + f * floorH + 2.3, cell: CELL.sash, mat: R() < 0.3 ? 'winLit' : 'winDark', depth: P.reveal * 0.7, sill: true, infill: R() < P.infill * 2 });
    }
    wallWith(T, e, 0, top, wmat, wallK, ops, trimK, !lowSpec);
    // the parapet: its inside face and a coping on top
    const ip0 = at(e, 0, -0.3), ip1 = at(e, len, -0.3);
    T.g(wmat).wall(ip0, ip1, h, top, [-nx, -nz], 0, len / 1.4, h / 1.4, top / 1.4, wallK.clone().multiplyScalar(0.85));
    const mid = at(e, len / 2, -0.12); T.g('paint').box(frame(mid[0], mid[1], nx, nz), 0, 0, top, len + 0.1, 0.12, 0.42, trimK);
  }
  // the flat roof
  const pts: THREE.Vector2[] = []; for (let k = 0; k < n; k++) pts.push(new THREE.Vector2(poly[k * 2], poly[k * 2 + 1]));
  const rk = new THREE.Color(1, 1, 1);
  try { for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) T.g('flat').tri([pts[a].x, h, pts[a].y], [pts[b].x, h, pts[b].y], [pts[c].x, h, pts[c].y], [pts[a].x / 4, pts[a].y / 4], [pts[b].x / 4, pts[b].y / 4], [pts[c].x / 4, pts[c].y / 4], [0, 1, 0], rk); }
  catch { const m = pts.reduce((s, v) => s.add(v), new THREE.Vector2()).divideScalar(n); for (let k = 0; k < n; k++) { const a = pts[k], b = pts[(k + 1) % n]; T.g('flat').tri([m.x, h, m.y], [a.x, h, a.y], [b.x, h, b.y], [0, 0], [1, 0], [0, 1], [0, 1, 0], rk); } }
  // a rooftop unit or two on the bigger roofs
  if (!lowSpec && Math.abs(area(poly)) > 250) { const m = pts.reduce((s, v) => s.add(v), new THREE.Vector2()).divideScalar(n); T.g('metal').box(frame(m.x, m.y, 1, 0), (R() - 0.5) * 3, (R() - 0.5) * 3, h, 2.2, 1.2, 1.6, col('#b8bcbc')); }
  return out;
}

// ---------------------------------------------------------------- put a block's parts together
export function bake(T: Tiles, root: THREE.Group, M: Record<string, THREE.Material>, shadows: boolean) {
  const parts: THREE.Mesh[] = [];
  for (const [k, g] of Object.entries(T.t)) {
    if (g.empty) continue;
    const me = g.build(M[k], shadows && !['walk', 'drive', 'winLit', 'winDark', 'door', 'shop', 'sign', 'plaque', 'lamp'].includes(k));
    me.name = `kit-${k}`; me.userData.detail = ['paint', 'metal', 'awning', 'lamp', 'plaque', 'walk', 'drive'].includes(k);
    root.add(me); parts.push(me);
  }
  return parts;
}
