// The surveyed blocks: ordinary city blocks rebuilt from the exterior kit (kit.ts) on their real OpenStreetMap
// footprints and heights. This is the guide's first milestone (docs/exterior-kit.md):
//
//  1. Orange Mound, Dallas Street across from Historic Melrose (the old Melrose High, now the Orange Mound library),
//     Spottswood to Park: one continuous row of houses on both sides, front walks, driveways and shade trees
//  2. Cooper & Young: the four corners and the storefront runs toward the side streets
//  3. South Main between Butler and G.E. Patterson: the warehouse and storefront block, both sides of Main
//
// A new block is one more entry in BLOCKS. Every building rebuilt here is listed in `skip` (real.ts leaves it alone)
// and gets a record (kit.ts, BuildingRecord) in root.userData.records for review and defect logging by building ID.
// Landmark slots on these blocks are left standing and recorded with their anchor, so a hand-built model can replace
// them later without moving the footprint.
import * as THREE from 'three';
import { nearestOn, centroid, orientedRect, frame, W, rng, type P2 } from './orangemound';
import { DISTRICTS, Tiles, bake, buildCommercial, buildHouse, kitMats, pick, any, recordId, type BuildingRecord, type ComShell, type District, type ResShell } from './kit';
import type { Colliders } from './collide';
import type { RealData } from './real';
import type { Assets } from './assets';
import type { Species, TreeKit } from './trees';

interface BlockSpec {
  code: string; district: District; use: 'residential' | 'commercial';
  streets: RegExp[]; // the street the block faces first, then the cross street
  center: P2; radius: number; zRange?: [number, number]; // where to look
  maxGap: number; // how far a front wall may sit back from the street's edge
  ref: string; observed: string[]; estimated: string[];
}
export const BLOCKS: BlockSpec[] = [
  {
    code: 'dallas-melrose', district: 'orangeMound', use: 'residential', streets: [/^Dallas Street$/],
    center: [2252, 2165], radius: 230, zRange: [1950, 2372], maxGap: 22,
    ref: 'Guide milestone 1; OSM footprints; guide district notes for Orange Mound (Jack has not sent photos of this street yet)',
    observed: ['footprint', 'setback', 'orientation', 'street side'], estimated: ['stories', 'roof type', 'porch', 'materials', 'house numbers'],
  },
  {
    code: 'cooper-young', district: 'cooperYoung', use: 'commercial', streets: [/^South Cooper Street$/, /^Young Avenue$/],
    center: [811.5, 1144.2], radius: 75, maxGap: 9,
    ref: 'Guide milestone 2; OSM footprints, heights and business names', observed: ['footprint', 'height', 'corner', 'business names'], estimated: ['bay rhythm', 'materials', 'awnings', 'sign bands'],
  },
  {
    code: 'south-main-ge-patterson', district: 'southMain', use: 'commercial', streets: [/^South Main Street$/, /^East G\. E\. Patterson Avenue$/],
    center: [-5371, -380], radius: 70, zRange: [-440, -306], maxGap: 9,
    ref: 'Guide milestone 3; OSM footprints, heights and business names; downtown-reference.md (South Main)', observed: ['footprint', 'height', 'business names'], estimated: ['bay rhythm', 'ground floor conversions', 'infill', 'loading doors'],
  },
];
// national brands get a made-up name (Jack approves renames); local places keep theirs
const RENAME: Record<string, string> = { 'Bank of America': 'BANK' };

export interface LandmarkSlot { id: string; name: string; bi: number; anchor: P2; height: number; ground: number; footprint: number[] }
const SLOTS: { id: string; name?: RegExp; at?: P2 }[] = [
  { id: 'orangeMound/historic-melrose', name: /^Memphis Public Libraries Orange Mound Branch$/ },
  { id: 'southMain/central-station', name: /^The Central Station Memphis/ },
  { id: 'southMain/arcade-restaurant', at: [-5352, -295] },
];

export interface KitBlocks {
  root: THREE.Group; skip: Set<number>; records: BuildingRecord[]; slots: LandmarkSlot[];
  setNight(n: number): void; update(x: number, z: number): void; plantTrees(kit: TreeKit, C: Colliders, shadows: boolean): THREE.Object3D | null;
}

export function buildKitBlocks(D: RealData, C: Colliders, lowSpec: boolean, A: Assets | null, taken: Set<number>): KitBlocks {
  const root = new THREE.Group(); root.name = 'kit-blocks';
  const { M, glow, signs } = kitMats(A);
  const skip = new Set<number>(), records: BuildingRecord[] = [], slots: LandmarkSlot[] = [];
  const cents = D.buildings.map((b) => centroid(b.p));
  const lines = (re: RegExp) => D.roads.filter((r) => r.n && re.test(r.n));
  const halfW = (rs: typeof D.roads, x: number, z: number) => { let w = 9, bd = Infinity; for (const r of rs) { const q = nearestOn([r.p], x, z); if (q.d < bd) { bd = q.d; w = r.w; } } return w / 2; };
  const SW = 2.6; // the sidewalk (real.ts)
  const inside = (p: number[], x: number, z: number) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) c = !c; return c; };
  // the landmark slots: left alone, recorded
  for (const s of SLOTS) {
    let bi = -1;
    if (s.name) bi = D.buildings.findIndex((b) => b.n && s.name!.test(b.n));
    else if (s.at) { let best = Infinity; D.buildings.forEach((b, i) => { const [x, z] = cents[i]; const d = Math.hypot(x - s.at![0], z - s.at![1]); if (b.r !== 1 && b.r !== 2 && (inside(b.p, s.at![0], s.at![1]) || d < 12) && d < best) { best = d; bi = i; } }); }
    if (bi >= 0) slots.push({ id: s.id, name: D.buildings[bi].n ?? s.id, bi, anchor: cents[bi], height: D.buildings[bi].h, ground: 0, footprint: D.buildings[bi].p });
  }
  const reserved = new Set(slots.map((s) => s.bi));
  const trees: { x: number; z: number; kind: Species; scale: number; yaw: number; tint: number }[] = [];
  const blockParts: { parts: THREE.Mesh[]; c: P2; r: number }[] = [];

  for (const B of BLOCKS) {
    const T = new Tiles(), P = DISTRICTS[B.district];
    const streets = B.streets.map(lines), main = streets[0].map((r) => r.p);
    if (!main.length) continue;
    const allOther = D.roads.filter((r) => !B.streets.some((re) => r.n && re.test(r.n))).map((r) => r.p);
    const cand: number[] = [];
    D.buildings.forEach((b, i) => {
      if (taken.has(i) || reserved.has(i) || skip.has(i)) return;
      const [x, z] = cents[i];
      if (Math.hypot(x - B.center[0], z - B.center[1]) > B.radius) return;
      if (B.zRange && (z < B.zRange[0] || z > B.zRange[1])) return;
      const res = b.r === 1;
      if ((B.use === 'residential') !== res || b.r === 2 || b.r === 4 || b.r === 5 || b.t) return;
      cand.push(i);
    });

    if (B.use === 'residential' && P.res) {
      const RP = P.res;
      // along the street, each side in order, so neighbors can be told apart
      const rows = cand.map((bi) => {
        const [cx, cz] = cents[bi], q = nearestOn(main, cx, cz);
        return { bi, cx, cz, q, side: Math.sign((cx - q.x) * 1 + (cz - q.z) * 0.001) || 1, along: q.z * 1000 + q.x };
      }).filter((r) => r.q.d < B.maxGap + halfW(streets[0], r.q.x, r.q.z) + SW + 12).sort((a, b) => a.side - b.side || a.along - b.along);
      let prev: ResShell | null = null, prevSide = 0, k = 0;
      for (const row of rows) {
        const bd = D.buildings[row.bi], o = orientedRect(bd.p);
        if (o.w < 4.5 || o.d < 4.5 || o.w * o.d > 320) continue;
        // only the first row: nothing standing between the house and the street
        const ux = (row.q.x - row.cx) / (row.q.d || 1), uz = (row.q.z - row.cz) / (row.q.d || 1);
        if (cents.some(([x2, z2], j) => j !== row.bi && Math.abs(x2 - row.cx) < 40 && Math.abs(z2 - row.cz) < 40 && (() => { const al = (x2 - row.cx) * ux + (z2 - row.cz) * uz, lat = Math.abs(-(x2 - row.cx) * uz + (z2 - row.cz) * ux); return al > 3 && al < row.q.d - 6 && lat < 3.5; })())) continue;
        // the face toward the street
        const e1: P2 = [Math.cos(o.yaw), Math.sin(o.yaw)], e2: P2 = [-Math.sin(o.yaw), Math.cos(o.yaw)];
        const d1 = e1[0] * ux + e1[1] * uz, d2 = e2[0] * ux + e2[1] * uz;
        let n: P2, Wf: number, Dp: number;
        if (Math.abs(d1) > Math.abs(d2)) { n = [e1[0] * Math.sign(d1), e1[1] * Math.sign(d1)]; Wf = o.d; Dp = o.w; } else { n = [e2[0] * Math.sign(d2), e2[1] * Math.sign(d2)]; Wf = o.w; Dp = o.d; }
        const F = frame(o.cx, o.cz, n[0], n[1]), R = rng(row.bi * 31 + 11);
        // the observed form first (narrow lots get the front gable, wide ones porches or duplexes), then the
        // district's mix; never the same shell twice in a row on one side
        if (row.side !== prevSide) { prev = null; prevSide = row.side; }
        let shell: ResShell = pick(R, RP.shells);
        for (let tries = 0; tries < 6 && (shell === prev || (Wf < 7 && shell !== 'frontGable' && shell !== 'townhouse') || (Wf < 9.5 && shell === 'duplex')); tries++) shell = pick(R, RP.shells);
        if (Wf < 6.5) shell = 'frontGable';
        prev = shell;
        // which side the driveway goes on: the side with room
        const free = (sd: number) => { let ok = 0; for (let b = -Dp / 2; b <= Dp / 2 + 3; b += 2) { const [x, z] = W(F, sd * (Wf / 2 + 1.7), b); if (C.free(x - 0.8, z - 0.8, x + 0.8, z + 0.8)) ok++; } return ok; };
        const fl = free(-1), fr = free(1), side: 1 | -1 = fr >= fl ? 1 : -1, drive = Math.max(fl, fr) >= Math.ceil((Dp + 3) / 2) && R() < 0.75;
        // an address (estimated: Historic Melrose is 843 Dallas, odd on the west side)
        const num = String(Math.max(601, Math.round((843 + (row.q.z - 2269) * 0.62) / 2) * 2 + (row.side < 0 ? 1 : 0)));
        const h = buildHouse(T, F, Wf, Dp, shell, RP, R, side, num, signs, lowSpec);
        // the yard: a walk from the steps to the back of the sidewalk, a driveway, a shade tree
        const curb = halfW(streets[0], row.q.x, row.q.z) + SW; // from the street's middle to the back of the sidewalk
        const walkEnd = row.q.d - curb + 0.05; // in the house's frame, b runs toward the street from its centre
        const doorA = h.doorA;
        let walk = false, driveway = false, tree = false;
        if (walkEnd > h.stepsEnd + 0.3) {
          const a = W(F, doorA - 0.6, h.stepsEnd), b = W(F, doorA + 0.6, h.stepsEnd), c = W(F, doorA + 0.6, walkEnd), d = W(F, doorA - 0.6, walkEnd);
          T.g('walk').quad([a[0], 0.03, a[1]], [b[0], 0.03, b[1]], [c[0], 0.03, c[1]], [d[0], 0.03, d[1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
          walk = true;
        }
        if (drive && walkEnd > Dp / 2) {
          const a0 = side * (Wf / 2 + 0.5), a1 = side * (Wf / 2 + 3.1), b0 = -Dp / 2 + 1, b1 = walkEnd;
          const p = [W(F, a0, b0), W(F, a1, b0), W(F, a1, b1), W(F, a0, b1)];
          T.g('drive').quad([p[0][0], 0.025, p[0][1]], [p[1][0], 0.025, p[1][1]], [p[2][0], 0.025, p[2][1]], [p[3][0], 0.025, p[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
          driveway = true;
        }
        if (walkEnd - Dp / 2 > 5 && R() < RP.trees) {
          const ta = -side * (Wf / 2 - 0.5) * (0.4 + R() * 0.6), tb = Dp / 2 + (walkEnd - Dp / 2) * (0.45 + R() * 0.25), [tx, tz] = W(F, ta, tb);
          if (Math.abs(ta - doorA) > 1.6 && C.free(tx - 1, tz - 1, tx + 1, tz + 1)) { trees.push({ x: tx, z: tz, kind: R() < 0.8 ? 'oak' : 'magnolia', scale: 1.05 + R() * 0.4, yaw: R() * 40, tint: R() }); tree = true; }
        }
        if (R() < 0.35) { const [tx, tz] = W(F, (R() - 0.5) * Wf, -Dp / 2 - 4 - R() * 3); if (C.free(tx - 1.2, tz - 1.2, tx + 1.2, tz + 1.2)) trees.push({ x: tx, z: tz, kind: 'oak', scale: 1.1 + R() * 0.45, yaw: R() * 40, tint: R() }); }
        skip.add(row.bi); k++;
        records.push({
          id: recordId(B.district, B.code, bd.p), district: B.district, block: B.code, use: 'residential', footprint: bd.p, front: n, ground: 0, setback: +(walkEnd - Dp / 2).toFixed(1),
          shell, stories: h.stories, height: +h.height.toFixed(1), roof: h.roof, ridge: h.ridge,
          facade: { door: h.door, porchDepth: +h.porchDepth.toFixed(1), steps: h.steps },
          materials: { wall: h.wall, wallTint: h.wallTint, trim: h.trim, foundation: h.foundation, roof: h.roofTint },
          site: { walk, driveway, tree }, states: { entrance: h.door, night: h.nightParts },
          source: { ref: `${B.ref}; address ${num} estimated`, observed: B.observed, estimated: B.estimated, landmark: 'none' },
        });
      }
      root.userData[B.code] = k;
    } else if (P.com) {
      const CP = P.com;
      const cross = streets[1]?.map((r) => r.p) ?? [];
      // the street corner, where the two streets meet
      let cornerPt: P2 | null = null;
      if (cross.length) { let best = Infinity; for (const p of main) for (let i = 0; i < p.length; i += 2) { const q = nearestOn(cross, p[i], p[i + 1]); if (q.d < best) { best = q.d; cornerPt = [q.x, q.z]; } } if (best > 3) cornerPt = null; }
      let k = 0;
      for (const bi of cand) {
        const bd = D.buildings[bi], p = bd.p, n = p.length / 2;
        if (bd.h > 30 || Math.abs(areaOf(p)) > 6000) continue; // towers and big boxes wait for their own pass
        const ccw = areaOf(p) > 0, street = new Map<number, 'primary' | 'secondary'>(), service: number[] = [];
        let near = Infinity;
        for (let i = 0; i < n; i++) {
          const ax = p[i * 2], az = p[i * 2 + 1], ex = p[((i + 1) % n) * 2], ez = p[((i + 1) % n) * 2 + 1], len = Math.hypot(ex - ax, ez - az); if (len < 2.5) continue;
          let nx = (ez - az) / len, nz = -(ex - ax) / len; if (!ccw) { nx = -nx; nz = -nz; }
          const mx = (ax + ex) / 2, mz = (az + ez) / 2;
          const faces = (L: number[][], rs: typeof D.roads) => { if (!L.length) return Infinity; const q0 = nearestOn(L, mx, mz), q1 = nearestOn(L, mx + nx * 2, mz + nz * 2); return q1.d < q0.d - 1.2 ? q0.d - halfW(rs, q0.x, q0.z) - SW : Infinity; };
          const g0 = faces(main, streets[0]), g1 = cross.length ? faces(cross, streets[1]) : Infinity;
          if (g0 < B.maxGap && g0 <= g1) { street.set(i, 'primary'); near = Math.min(near, g0); }
          else if (g1 < B.maxGap) { street.set(i, cross.length && g0 === Infinity ? 'primary' : 'secondary'); near = Math.min(near, g1); }
          else if (len > 5 && allOther.length) { const q0 = nearestOn(allOther, mx, mz), q1 = nearestOn(allOther, mx + nx * 2, mz + nz * 2); if (q0.d < 16 && q1.d < q0.d - 1) service.push(i); }
        }
        if (!street.size) continue;
        // a building facing only the cross street counts it as its main street
        if (![...street.values()].includes('primary')) for (const [i] of street) street.set(i, 'primary');
        // the corner vertex: the outline point nearest the corner, if it is close and on a street face
        let corner = -1;
        if (cornerPt) { let best = 18; for (let i = 0; i < n; i++) { const d = Math.hypot(p[i * 2] - cornerPt[0], p[i * 2 + 1] - cornerPt[1]); const onSt = street.has(i) || street.has((i - 1 + n) % n); if (d < best && onSt) { best = d; corner = i; } } }
        const R = rng(bi * 17 + 5);
        let shell: ComShell = corner >= 0 ? 'cornerShop' : pick(R, CP.shells);
        if (B.district === 'southMain' && shell === 'cornerShop') shell = 'warehouseBay'; // the corner diner here is the Arcade (a landmark slot)
        // the sign: the building's own name, or a business mapped inside it, or a plain word for the trade
        let name = bd.n ?? null;
        if (!name) { const [cx, cz] = cents[bi]; const poi = D.pois.find((q) => (q.a || q.s || q.t) && Math.abs(q.x - cx) < 40 && Math.abs(q.z - cz) < 40 && inside(p, q.x, q.z)); name = poi?.n ?? null; }
        if (name && RENAME[name]) name = RENAME[name];
        const sign = (name ?? any(R, CP.words)).toUpperCase();
        const out = buildCommercial(T, p, Math.max(bd.h, 4.4), { shell, P: CP, R, street, corner, sign, signBand: any(R, CP.bands), service }, signs, lowSpec);
        skip.add(bi); k++;
        records.push({
          id: recordId(B.district, B.code, p), district: B.district, block: B.code, use: 'commercial', footprint: p, front: out.front ?? [0, 0], secondary: out.secondary ?? undefined, ground: 0, setback: +near.toFixed(1),
          shell, stories: out.stories, height: out.height, roof: 'flat',
          facade: { door: out.door ?? cents[bi], bays: out.bays, ground: out.ground, awnings: out.awnings, sign },
          materials: { wall: out.wall, wallTint: out.wallTint, trim: out.trim, roof: 'membrane' },
          site: {}, states: { entrance: out.door ?? cents[bi], night: ['shop', 'door', 'sign', 'winLit', 'winDark'], service: out.service ?? undefined },
          source: { ref: B.ref, observed: B.observed, estimated: B.estimated, landmark: 'none' },
        });
      }
      root.userData[B.code] = k;
    }
    const g = new THREE.Group(); g.name = `kit-${B.code}`; root.add(g);
    blockParts.push({ parts: bake(T, g, M, !lowSpec), c: B.center, r: B.radius });
  }
  root.userData.records = records; root.userData.slots = slots;

  return {
    root, skip, records, slots,
    setNight(n: number) { for (const [m, d, nn] of glow) m.emissiveIntensity = d + (nn - d) * n; },
    // the whole block out to 700 m; porch posts, rails, steps, awnings and walks only within 180 m
    update(x: number, z: number) {
      for (const b of blockParts) {
        const d = Math.hypot(b.c[0] - x, b.c[1] - z) - b.r;
        for (const me of b.parts) me.visible = d < (me.userData.detail ? 180 : 700);
      }
    },
    plantTrees(kit: TreeKit, Cc: Colliders, shadows: boolean) {
      if (!trees.length) return null;
      const g = new THREE.Group(); g.name = 'kit-trees';
      for (const me of kit.bake(trees, shadows)) g.add(me);
      for (const t of trees) Cc.addCircle(t.x, t.z, 0.3);
      root.add(g); return g;
    },
  };
}
function areaOf(p: number[]) { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return s / 2; }
