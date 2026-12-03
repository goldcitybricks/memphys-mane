// The whole city from the exterior kit (docs/exterior-kit.md, "City-wide pass"). The surveyed blocks (kitblocks.ts)
// are hand-tuned; everything else that is an ordinary house or a low shop building gets a kit shell picked by where it
// stands: its district (the big map's neighborhoods) and, inside a district, the area (Union Avenue and the Central
// Gardens side streets are both Midtown but use different rules; the Edge and the Madison campus are both the
// Medical District).
//
// Cost. Kit buildings have far more detail than the plain boxes, so only the chunks right around the player are
// built with them ("near" chunks, real.ts NEAR); the rest of the streamed city keeps the cheap boxes, and a chunk is
// rebuilt when it changes between the two. Each near chunk bakes into one mesh per kit material. The plan for each
// building (which way it faces, its shell, its walk and yard trees) is worked out once and kept, so a chunk built
// again looks the same, and yard trees stand whether the chunk is near or far.
import * as THREE from 'three';
import { orientedRect, frame, W, rng, centroid, type P2 } from './orangemound';
import { BLOCK_PRESETS, DISTRICTS, Tiles, bake, buildCommercial, buildHouse, kitMats, pick, any, type ComPreset, type ComShell, type District, type ResPreset, type ResShell } from './kit';
import type { RealData } from './real';
import { brandKit, brandSign, unnamedBrand } from './brands';
import type { Assets } from './assets';

const SW = 2.6; // the sidewalk (real.ts)
const ZONE: Record<string, District> = {
  'ORANGE MOUND': 'orangeMound', 'THE FAIRGROUNDS': 'fairgrounds', 'COOPER-YOUNG': 'cooperYoung', MIDTOWN: 'midtown', 'OVERTON SQUARE': 'overtonSquare',
  'OVERTON PARK': 'overtonPark', CROSSTOWN: 'crosstown', 'MEDICAL DISTRICT': 'medical', DOWNTOWN: 'downtown', 'BEALE STREET': 'beale', 'SOUTH MAIN': 'southMain',
  RIVERFRONT: 'riverfront', UPTOWN: 'uptown', 'THE PINCH': 'uptown', 'FRENCH FORT': 'southMemphis', SOULSVILLE: 'southMemphis', ELMWOOD: 'southMemphis',
  GLENVIEW: 'southMemphis', 'SOUTH MEMPHIS': 'southMemphis',
};
const TRADE: Record<string, string> = {
  restaurant: 'GRILL', fast_food: 'BURGERS', cafe: 'COFFEE', bar: 'BAR', pub: 'PUB', bank: 'BANK', fuel: 'GAS', pharmacy: 'PHARMACY',
  hairdresser: 'SALON', beauty: 'BEAUTY', clothes: 'CLOTHING', books: 'BOOKS', ice_cream: 'ICE CREAM', car_repair: 'AUTO REPAIR', convenience: 'MARKET',
  supermarket: 'GROCERY', jewelry: 'JEWELRY', nightclub: 'CLUB', gift: 'GIFTS', bicycle: 'BIKES', tattoo: 'TATTOO', laundry: 'LAUNDRY',
  dentist: 'DENTIST', doctors: 'CLINIC', clinic: 'CLINIC', car_wash: 'CAR WASH', bakery: 'BAKERY', music: 'RECORDS', alcohol: 'LIQUOR', pet: 'PETS',
};
// real names shown on signs: civic and historic ones only; brands get their approved game names (brands.ts), other
// businesses a trade word
const CIVIC = /(School|Academy|College|University|Church|Cathedral|Chapel|Hospital|Library|Museum|Hall|Theatre|Theater|Exchange|Station|Fire|Police|Post Office)/;
const NOT_SHOPS = /school|church|hospital|academy|elementary|university|college|library|station|museum|temple|ministr|cathedral|chapel|clinic|center|stadium|arena|forum|hall|apartments|tower/i;

export interface Area { district: District; area: string; res: ResPreset; com: ComPreset }
type Tree = { x: number; z: number; kind: 'oak' | 'magnolia' };
interface HousePlan { kind: 'house'; F: ReturnType<typeof frame>; Wf: number; Dp: number; shell: ResShell; side: 1 | -1; walkEnd: number; drive: boolean; P: ResPreset; seed: number }
interface ShopPlan { kind: 'shop'; shell: ComShell; P: ComPreset; street: Map<number, 'primary' | 'secondary' | 'court'>; corner: number; service: number[]; sign: string; seed: number; blades: string[] | null; canopy: boolean }
type Plan = HousePlan | ShopPlan | null;

export interface KitCity {
  areaAt(x: number, z: number): Area;
  // trees the kit plans in a chunk's yards (deterministic: the same whether the chunk is built near or far)
  yardTrees(bis: number[]): Tree[];
  // a near chunk: build the kit buildings into T; returns true for a building it took (the box builder skips it)
  take(T: Tiles, bi: number): boolean;
  finish(T: Tiles, g: THREE.Group): THREE.Mesh[];
  stats: { houses: number; shops: number };
}

export function makeKitCity(D: RealData, lowSpec: boolean, A: Assets | null, zones: [string, number, number, number?][], skip: (bi: number) => boolean, dressed: Set<number>, free: (x: number, z: number, r: number) => boolean): KitCity {
  const { M, signs } = kitMats(A);
  // ---- roads, bucketed on a grid for the nearest-street questions
  const CELL = 40, grid = new Map<number, number[]>();
  const gk = (i: number, j: number) => (i + 4096) * 8192 + (j + 4096);
  const segs: { ax: number; az: number; ex: number; ez: number; k: number; w: number; n: string }[] = [];
  D.roads.forEach((r) => {
    if (r.k > 5 || r.b2) return;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const s = segs.length; segs.push({ ax: r.p[i], az: r.p[i + 1], ex: r.p[i + 2], ez: r.p[i + 3], k: r.k, w: r.w, n: r.n ?? '' });
      const i0 = Math.floor(Math.min(r.p[i], r.p[i + 2]) / CELL), i1 = Math.floor(Math.max(r.p[i], r.p[i + 2]) / CELL), j0 = Math.floor(Math.min(r.p[i + 1], r.p[i + 3]) / CELL), j1 = Math.floor(Math.max(r.p[i + 1], r.p[i + 3]) / CELL);
      for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) { const k = gk(a, b); (grid.get(k) ?? grid.set(k, []).get(k)!).push(s); }
    }
  });
  // the nearest street (k: the most minor class that counts) within reach of a point
  const nearest = (x: number, z: number, reach: number, maxK = 4) => {
    let best = { d: Infinity, x: 0, z: 0, s: -1 };
    const i0 = Math.floor((x - reach) / CELL), i1 = Math.floor((x + reach) / CELL), j0 = Math.floor((z - reach) / CELL), j1 = Math.floor((z + reach) / CELL);
    for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) for (const s of grid.get(gk(a, b)) ?? []) {
      const g = segs[s]; if (g.k > maxK) continue;
      const dx = g.ex - g.ax, dz = g.ez - g.az, t = Math.max(0, Math.min(1, ((x - g.ax) * dx + (z - g.az) * dz) / (dx * dx + dz * dz || 1)));
      const px = g.ax + dx * t, pz = g.az + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < best.d) best = { d, x: px, z: pz, s };
    }
    return best;
  };

  // ---- district and area
  const res0 = DISTRICTS.midtown.res!, com0 = DISTRICTS.midtown.com!;
  const zoneAt = (x: number, z: number) => { let best = '', bd = Infinity; for (const [n, zx, zz] of zones) { const d = (zx - x) ** 2 + (zz - z) ** 2; if (d < bd) { bd = d; best = n; } } return best; };
  function areaAt(x: number, z: number): Area {
    const zone = zoneAt(x, z);
    const district: District = x < -5000 && z < -1800 && z > -3300 ? 'mudIsland' : ZONE[zone] ?? 'midtown';
    const Dd = DISTRICTS[district];
    let area: string = district, res = Dd.res ?? res0, com = Dd.com ?? com0;
    const use = (k: string) => { const b = BLOCK_PRESETS[k]; if (!b) return; area = k; if (b.res) res = b.res; if (b.com) com = b.com; };
    switch (district) {
      case 'fairgrounds': use('fairgroundsEdge'); break;
      case 'midtown': if (x > -700 && x < 700 && z > -560 && z < 300) use('centralGardens'); break;
      case 'overtonSquare': use('overtonSquare'); break;
      case 'overtonPark': use('poplarPark'); break;
      case 'crosstown': use('crosstownCleveland'); break;
      case 'medical': use('edge'); break;
      case 'downtown': use(x < -4950 ? 'frontStreet' : 'mainStreet'); break;
      case 'beale': use('bealeBlock'); break;
      case 'riverfront': use('riverPark'); break;
      case 'mudIsland': use('harborTown'); break;
      case 'uptown': use('pinch'); { const u = BLOCK_PRESETS.uptownRes; if (u?.res) res = u.res; } break;
      case 'southMemphis': use(zone === 'GLENVIEW' ? 'glenview' : zone === 'FRENCH FORT' ? 'frenchFort' : 'soulsville'); break;
    }
    return { district, area, res, com };
  }

  // ---- plans, worked out once per building
  const plans = new Map<number, Plan>();
  const recent: { x: number; z: number; shell: ResShell }[] = [];
  const areaOf = (p: number[]) => { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return s / 2; };
  const inside = (p: number[], x: number, z: number) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) c = !c; return c; };

  function planHouse(bi: number): HousePlan | null {
    const bd = D.buildings[bi], o = orientedRect(bd.p);
    if (o.w < 4.5 || o.d < 4.5 || o.w * o.d > 320 || bd.h > 10) return null; // apartment blocks keep the box for now
    const q = nearest(o.cx, o.cz, 60); if (q.s < 0) return null;
    const road = segs[q.s], ux = (q.x - o.cx) / (q.d || 1), uz = (q.z - o.cz) / (q.d || 1);
    const e1: P2 = [Math.cos(o.yaw), Math.sin(o.yaw)], e2: P2 = [-Math.sin(o.yaw), Math.cos(o.yaw)];
    const d1 = e1[0] * ux + e1[1] * uz, d2 = e2[0] * ux + e2[1] * uz;
    let n: P2, Wf: number, Dp: number;
    if (Math.abs(d1) > Math.abs(d2)) { n = [e1[0] * Math.sign(d1), e1[1] * Math.sign(d1)]; Wf = o.d; Dp = o.w; } else { n = [e2[0] * Math.sign(d2), e2[1] * Math.sign(d2)]; Wf = o.w; Dp = o.d; }
    const F = frame(o.cx, o.cz, n[0], n[1]), R = rng(bi * 31 + 11), P = areaAt(o.cx, o.cz).res;
    // the observed form first (narrow lots get the front gable), then the area's mix; a neighbor never shares a shell
    let shell: ResShell = pick(R, P.shells);
    const near = recent.filter((h) => Math.abs(h.x - o.cx) < 22 && Math.abs(h.z - o.cz) < 22);
    for (let t = 0; t < 6 && (near.some((h) => h.shell === shell) || (Wf < 7 && shell !== 'frontGable' && shell !== 'townhouse') || (Wf < 9.5 && shell === 'duplex')); t++) shell = pick(R, P.shells);
    if (Wf < 6.5) shell = 'frontGable';
    recent.push({ x: o.cx, z: o.cz, shell }); if (recent.length > 64) recent.shift();
    const freeSide = (sd: number) => { let ok = 0; for (let b = -Dp / 2; b <= Dp / 2 + 3; b += 2) { const [x, z] = W(F, sd * (Wf / 2 + 1.7), b); if (free(x, z, 0.8)) ok++; } return ok; };
    const fl = freeSide(-1), fr = freeSide(1), side: 1 | -1 = fr >= fl ? 1 : -1;
    const walkEnd = q.d - (road.w / 2 + SW) + 0.05;
    return { kind: 'house', F, Wf, Dp, shell, side, walkEnd, drive: Math.max(fl, fr) >= Math.ceil((Dp + 3) / 2) && R() < 0.75, P, seed: bi * 31 + 11 };
  }

  function planShop(bi: number): ShopPlan | null {
    const bd = D.buildings[bi], p = bd.p, n = p.length / 2;
    if (dressed.has(bi) || bd.r === 3 || bd.r === 4 || bd.r === 5 || bd.t || bd.h < 4.4 || bd.h > 30 || (bd.n && NOT_SHOPS.test(bd.n))) return null;
    const ar = Math.abs(areaOf(p)); if (ar < 40 || ar > 6000) return null;
    const [cx, cz] = centroid(p), A_ = areaAt(cx, cz);
    const ccw = areaOf(p) > 0, faces: { i: number; s: number; gap: number; k: number }[] = [], service: number[] = [];
    for (let i = 0; i < n; i++) {
      const ax = p[i * 2], az = p[i * 2 + 1], ex = p[((i + 1) % n) * 2], ez = p[((i + 1) % n) * 2 + 1], len = Math.hypot(ex - ax, ez - az); if (len < 2.5) continue;
      let nx = (ez - az) / len, nz = -(ex - ax) / len; if (!ccw) { nx = -nx; nz = -nz; }
      const mx = (ax + ex) / 2, mz = (az + ez) / 2, q0 = nearest(mx, mz, 50, 5); if (q0.s < 0) continue;
      const q1 = nearest(mx + nx * 2, mz + nz * 2, 52, 5); if (!(q1.d < q0.d - 1.2)) continue;
      const g = segs[q0.s], gap = q0.d - g.w / 2 - SW;
      if (g.k <= 4 && gap < 14) faces.push({ i, s: q0.s, gap, k: g.k });
      else if (len > 5 && q0.d < 16) service.push(i);
    }
    if (!faces.length) return null;
    // the main street is the biggest one the building faces; the others are secondary faces
    const kMain = Math.min(...faces.map((f) => f.k)), nMain = segs[faces.find((f) => f.k === kMain)!.s].n;
    const street = new Map<number, 'primary' | 'secondary' | 'court'>();
    for (const f of faces) street.set(f.i, f.k === kMain && (segs[f.s].n === nMain || !nMain) ? 'primary' : 'secondary');
    // a corner: a vertex between faces on two different streets
    let corner = -1;
    for (const f of faces) { const prev = faces.find((g) => g.i === (f.i - 1 + n) % n); if (prev && segs[prev.s].n !== segs[f.s].n) { corner = f.i; break; } }
    const R = rng(bi * 17 + 5);
    let P = A_.com;
    // Union and the other big streets in Midtown are the freestanding-shop corridors; the Medical District's big
    // buildings are the campus wings
    if (A_.district === 'midtown' && kMain <= 2 && BLOCK_PRESETS.unionAve?.com) P = BLOCK_PRESETS.unionAve.com;
    if (A_.district === 'medical' && (ar > 1500 || bd.h > 12) && BLOCK_PRESETS.campus?.com) P = BLOCK_PRESETS.campus.com;
    let shell: ComShell = corner >= 0 && R() < 0.7 ? 'cornerShop' : pick(R, P.shells);
    if (P.shells.length === 1) shell = P.shells[0][0];
    if (shell === 'cornerShop' && corner < 0) shell = 'storefront';
    let name: string | null = bd.n ?? null, poi = null as RealData['pois'][number] | null;
    if (!name) { poi = D.pois.find((q) => (q.a || q.s || q.t) && Math.abs(q.x - cx) < 40 && Math.abs(q.z - cz) < 40 && inside(p, q.x, q.z)) ?? null; name = poi?.n ?? null; }
    const trade = TRADE[bd.a ?? bd.s ?? poi?.a ?? poi?.s ?? poi?.t ?? ''] ?? null;
    // a brand shows the game name Jack approved (brands.ts); a civic or historic name shows as it is
    const sign = (brandSign(D, bi) ?? (name && CIVIC.test(name) && !bd.b && !unnamedBrand(D, bi) ? name : trade ?? any(R, P.words))).toUpperCase();
    return { kind: 'shop', shell, P, street, corner, service, sign, seed: bi * 17 + 5, blades: A_.area === 'bealeBlock' ? ['BLUES', 'BBQ', 'BAR', 'LIVE', 'CLUB', 'SOUL'] : null, canopy: P === BLOCK_PRESETS.campus?.com };
  }

  const planOf = (bi: number): Plan => {
    if (plans.has(bi)) return plans.get(bi)!;
    const bd = D.buildings[bi];
    const pl = skip(bi) ? null : bd.r === 1 ? planHouse(bi) : bd.r === 2 ? null : planShop(bi);
    plans.set(bi, pl); return pl;
  };

  const stats = { houses: 0, shops: 0 };
  return {
    areaAt, stats,
    yardTrees(bis) {
      const out: Tree[] = [];
      for (const bi of bis) {
        const pl = planOf(bi); if (!pl || pl.kind !== 'house') continue;
        const R = rng(pl.seed + 999), { F, Wf, Dp, walkEnd, side } = pl;
        if (walkEnd - Dp / 2 > 5 && R() < pl.P.trees) { const ta = -side * (Wf / 2 - 0.5) * (0.4 + R() * 0.6), tb = Dp / 2 + (walkEnd - Dp / 2) * (0.45 + R() * 0.25), [tx, tz] = W(F, ta, tb); out.push({ x: tx, z: tz, kind: R() < 0.8 ? 'oak' : 'magnolia' }); }
        if (R() < 0.3) { const [tx, tz] = W(F, (R() - 0.5) * Wf, -Dp / 2 - 4 - R() * 3); out.push({ x: tx, z: tz, kind: 'oak' }); }
      }
      return out;
    },
    take(T, bi) {
      const pl = planOf(bi); if (!pl) return false;
      const bd = D.buildings[bi];
      if (pl.kind === 'house') {
        const R = rng(pl.seed), { F, Wf, Dp, walkEnd, side } = pl;
        const h = buildHouse(T, F, Wf, Dp, pl.shell, pl.P, R, side, null, signs, lowSpec);
        if (walkEnd > h.stepsEnd + 0.3 && walkEnd < 40) {
          const a = W(F, h.doorA - 0.6, h.stepsEnd), b = W(F, h.doorA + 0.6, h.stepsEnd), c = W(F, h.doorA + 0.6, walkEnd), d = W(F, h.doorA - 0.6, walkEnd);
          T.g('walk').quad([a[0], 0.03, a[1]], [b[0], 0.03, b[1]], [c[0], 0.03, c[1]], [d[0], 0.03, d[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
        }
        if (pl.drive && walkEnd > Dp / 2 && walkEnd < 40) {
          const a0 = side * (Wf / 2 + 0.5), a1 = side * (Wf / 2 + 3.1), b0 = -Dp / 2 + 1, b1 = walkEnd;
          const q = [W(F, a0, b0), W(F, a1, b0), W(F, a1, b1), W(F, a0, b1)];
          T.g('drive').quad([q[0][0], 0.025, q[0][1]], [q[1][0], 0.025, q[1][1]], [q[2][0], 0.025, q[2][1]], [q[3][0], 0.025, q[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
        }
        stats.houses++;
        return true;
      }
      const R = rng(pl.seed), bk = brandKit(D, bi, pl.P); // a brand's colors and lettering (brand bible)
      buildCommercial(T, bd.p, Math.max(bd.h, 4.4), { shell: pl.shell, P: bk.P, R, street: pl.street, corner: pl.corner, sign: pl.sign, signBand: bk.band ?? any(R, pl.P.bands), signFont: bk.font, service: pl.service, marquee: null, blades: pl.blades, canopy: pl.canopy }, signs, lowSpec);
      stats.shops++;
      return true;
    },
    finish(T, g) { return bake(T, g, M, !lowSpec); },
  };
}
