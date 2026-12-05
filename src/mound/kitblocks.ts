// The surveyed blocks: ordinary city blocks rebuilt from the exterior kit (kit.ts) on their real OpenStreetMap
// footprints and heights, one continuous street segment per district (docs/exterior-kit.md). The first three
// (Dallas St, Cooper & Young, South Main) are the approved quality bar; the other twelve districts follow them.
//
// A segment is one entry in BLOCKS: the street it runs along (from one point to another), the block preset that sets
// its building mix (kit.ts, BLOCK_PRESETS: Union Avenue and a Central Gardens side street are both Midtown but use
// different rules), and any site pieces (gates, light poles, pavilions, paths, bluff stairs and walls). Every building
// rebuilt here is listed in `skip` (real.ts leaves it alone) and gets a record in root.userData.records, including
// what is approximate (roof, height, entrance) so it can be corrected later. Landmark slots stay on their footprints:
// some are left exactly as they were, some get a kit placeholder that a custom model replaces later.
import * as THREE from 'three';
import { nearestOn, centroid, orientedRect, frame, W, rng, col, type P2 } from './orangemound';
import { BLOCK_PRESETS, DISTRICTS, Tiles, bake, buildCommercial, buildHouse, kitMats, pick, any, recordId, site, type BuildingRecord, type ComPreset, type ComShell, type District, type ResPreset, type ResShell, type SignAtlas } from './kit';
import { groundY } from './terrain';
import type { Colliders } from './collide';
import type { RealData, RealRoad } from './real';
import { brandKit, brandSign, unnamedBrand } from './brands';
import type { Assets } from './assets';
import type { Species, TreeKit } from './trees';

type Tree = { x: number; z: number; kind: Species; scale: number; yaw: number; tint: number };
interface SiteCtx {
  T: Tiles; Abs: Tiles; signs: SignAtlas; C: Colliders; D: RealData; trees: Tree[];
  lines(re: RegExp): RealRoad[]; halfW(rs: RealRoad[], x: number, z: number): number; free(x: number, z: number, r?: number): boolean;
  onRoad(x: number, z: number, pad?: number): boolean;
  note(what: string): void; // what the site placed, kept in root.userData.site for checking
}
interface BlockSpec {
  code: string; district: District; preset?: string; // a block preset name (BLOCK_PRESETS); the district's own if not
  use: 'residential' | 'commercial' | 'mixed';
  streets: RegExp[]; // the street the segment runs along, then cross streets
  path?: P2[]; depth?: number; // the segment: from path[0] to path[1], buildings within depth of the street
  center?: P2; radius?: number; zRange?: [number, number]; // or a corner: everything within radius
  maxGap: number; // how far a front wall may sit back from the sidewalk and still count as facing the street
  maxH?: number; maxArea?: number;
  names?: 'local' | 'civic'; // 'local': OSM business names on the signs (the approved first blocks); 'civic': only
  // historic, school, church, hospital and civic names; everything else gets a word for its trade
  courtyard?: boolean; curbCuts?: boolean; blades?: string[]; canopy?: boolean;
  site?: (c: SiteCtx) => void;
  ref: string; observed: string[]; estimated: string[];
}

// ---------------------------------------------------------------- the segments
export const BLOCKS: BlockSpec[] = [
  // ---- the approved first milestone
  {
    code: 'dallas-melrose', district: 'orangeMound', use: 'residential', streets: [/^Dallas Street$/],
    center: [2252, 2165], radius: 230, zRange: [1950, 2372], maxGap: 22, names: 'local',
    ref: 'Guide milestone 1; OSM footprints; guide district notes for Orange Mound', observed: ['footprint', 'setback', 'orientation', 'street side'], estimated: ['stories', 'roof type', 'porch', 'materials', 'house numbers'],
  },
  {
    code: 'cooper-young', district: 'cooperYoung', use: 'commercial', streets: [/^South Cooper Street$/, /^Young Avenue$/],
    center: [811.5, 1144.2], radius: 75, maxGap: 9, names: 'local',
    ref: 'Guide milestone 2; OSM footprints, heights and business names', observed: ['footprint', 'height', 'corner', 'business names'], estimated: ['bay rhythm', 'materials', 'awnings', 'sign bands'],
  },
  {
    code: 'south-main-ge-patterson', district: 'southMain', use: 'commercial', streets: [/^South Main Street$/, /^East G\. E\. Patterson Avenue$/],
    center: [-5371, -380], radius: 70, zRange: [-440, -306], maxGap: 9, names: 'local',
    ref: 'Guide milestone 3; OSM footprints, heights and business names; downtown-reference.md (South Main)', observed: ['footprint', 'height', 'business names'], estimated: ['bay rhythm', 'ground floor conversions', 'infill', 'loading doors'],
  },
  // ---- South Main from Beale down to G.E. Patterson (the arts district): the buildings the downtown dressing and the
  // landmarks leave plain, in the same warehouse-and-storefront kit as the G.E. Patterson corner (Jack, Phase 1:
  // "test the facade kit on the Main Street strip first")
  {
    code: 'south-main-beale-patterson', district: 'southMain', use: 'commercial', streets: [/^South Main Street$/],
    path: [[-5005, -1110], [-5362, -500]], depth: 45, maxGap: 9, names: 'civic',
    ref: 'Jack, Phase 1 roadmap; OSM footprints and heights; downtown-reference.md (South Main walk north from G.E. Patterson)', observed: ['footprint', 'height'], estimated: ['bay rhythm', 'ground floor conversions', 'infill', 'loading doors', 'materials'],
  },
  // ---- South Main south of G.E. Patterson (Central Station, the old warehouses past Crump), then the house-scale
  // stretches further south in French Fort and Soulsville (Jack, Phase 1: roll the Main Street kit out to the plain strips)
  {
    code: 'south-main-central-station', district: 'southMain', use: 'commercial', streets: [/^South Main Street$/],
    path: [[-5379, -310], [-5385, 600]], depth: 45, maxGap: 9, names: 'civic',
    ref: 'Jack, Phase 1 roadmap; OSM footprints and heights; downtown-reference.md (South Main)', observed: ['footprint', 'height'], estimated: ['bay rhythm', 'ground floor conversions', 'loading doors', 'materials'],
  },
  {
    code: 'south-main-french-fort', district: 'southMemphis', preset: 'frenchFort', use: 'mixed', streets: [/^South Main Street$/],
    path: [[-5428, 1530], [-5466, 2460]], depth: 80, maxGap: 22, names: 'civic',
    ref: 'Jack, Phase 1 roadmap; OSM footprints', observed: ['footprint', 'setback'], estimated: ['stories', 'roof type', 'porch', 'materials'],
  },
  {
    code: 'south-main-soulsville', district: 'southMemphis', preset: 'soulsville', use: 'mixed', streets: [/^South Main Street$/],
    path: [[-5300, 2850], [-5310, 3140]], depth: 45, maxGap: 22, names: 'civic',
    ref: 'Jack, Phase 1 roadmap; OSM footprints', observed: ['footprint', 'setback'], estimated: ['stories', 'roof type', 'porch', 'materials'],
  },
  // ---- Fairgrounds / Liberty Park: East Parkway from Central to Tiger Lane. The houses face the park; on the park
  // side, a public entrance with a named gate, ticket booths and a path in, and a separate fenced service edge
  {
    code: 'east-parkway-approach', district: 'fairgrounds', preset: 'fairgroundsEdge', use: 'residential', streets: [/^East Parkway South$/],
    path: [[1449, 450], [1437, 944]], depth: 60, maxGap: 30,
    ref: 'Jack, 30 Nov: East Parkway stadium approach; OSM footprints; fairgrounds.ts (Tiger Lane, the monument)', observed: ['footprint', 'setback', 'street side'], estimated: ['stories', 'roof type', 'porch', 'materials', 'gate and service edge positions'],
    site: (c) => {
      const ep = c.lines(/^East Parkway South$/), L = ep.map((r) => r.p);
      const parkX = (z: number) => { const q = nearestOn(L, 1440, z); return q.x + c.halfW(ep, q.x, q.z) + 2.6 + 3; };
      // light poles down the park side
      for (let z = 480; z < 925; z += 32) { const x = parkX(z); if (c.free(x, z, 0.6)) { c.note('lightPole'), site.lightPole(c.T, x, z, 8, Math.PI); c.C.addCircle(x, z, 0.25); } }
      // the public entrance north of Tiger Lane: piers and a named beam, ticket booths either side, a path in
      const zg = 880, xg = parkX(zg) + 3;
      if (c.free(xg + 1, zg, 4)) {
        c.note('gate@' + xg.toFixed(0) + ',' + zg.toFixed(0)), site.gate(c.T, c.signs, [xg, zg - 5], [xg, zg + 5], 4.2, col('#d8d0c0'), 'LIBERTY PARK');
        for (const s of [-1, 1]) { c.note('kiosk'), site.kiosk(c.T, xg + 4, zg + s * 8.5, 2.6, Math.PI, col('#e8e4da')); c.C.addCircle(xg + 4, zg + s * 8.5, 1.4); }
        for (const s of [-1, 1]) c.C.addCircle(xg, zg + s * 5, 0.7);
        c.note('path'), site.path(c.T, [[xg - 4, zg], [xg + 70, zg]], 4);
        for (const s of [-1, 1]) c.note('lightTower'), site.lightTower(c.T, xg + 40, zg + s * 16, 16, Math.PI);
      }
      // the service edge by Central: a fence, a rolling gate, a guard booth and striped service parking
      const zs = 520, xs = parkX(zs) + 2;
      if (c.free(xs + 2, zs, 3)) {
        c.note('fence'), site.fence(c.T, [xs, zs - 30], [xs, zs - 4], 2.2, col('#6a6e72'));
        c.note('fence'), site.fence(c.T, [xs, zs + 4], [xs, zs + 40], 2.2, col('#6a6e72'));
        for (let z = zs - 30; z < zs + 40; z += 0.8) if (Math.abs(z - zs) > 4) c.C.addCircle(xs, z, 0.3);
        c.note('kiosk'), site.kiosk(c.T, xs + 6, zs - 7, 2.2, Math.PI, col('#d8d4cc'));
        c.note('stripes'), site.stripes(c.T, [xs + 10, zs - 25], [xs + 10, zs + 30], 5.5);
        const u = c.signs.band('SERVICE ENTRANCE', '#1a1a1c', '#e8c030', 6);
        c.T.g('sign').quad([xs - 0.05, 2.3, zs - 4], [xs - 0.05, 2.3, zs + 4 - 4 - 0.01 + 4], [xs - 0.05, 2.9, zs + 4 - 4 - 0.01 + 4], [xs - 0.05, 2.9, zs - 4], [u.u1, u.v0], [u.u0, u.v0], [u.u0, u.v1], [u.u1, u.v1], [-1, 0, 0]);
      }
    },
  },
  // ---- Midtown: a Union storefront block (freestanding shops behind their lots, curb cuts) and a Central Gardens
  // turnoff (McLean south of Union: big porches, setbacks and old oaks)
  {
    code: 'union-midtown', district: 'midtown', preset: 'unionAve', use: 'commercial', streets: [/^Union Avenue$/],
    path: [[-560, -632], [-8, -573]], depth: 45, maxGap: 34, curbCuts: true, names: 'civic',
    ref: 'Jack, 30 Nov: one Union storefront block; OSM footprints and shop types', observed: ['footprint', 'setback', 'trade'], estimated: ['height', 'materials', 'signs'],
  },
  {
    code: 'mclean-central-gardens', district: 'midtown', preset: 'centralGardens', use: 'residential', streets: [/^South McLean Boulevard$/],
    path: [[-8, -573], [30, -250]], depth: 45, maxGap: 26,
    ref: 'Jack, 30 Nov: a residential turnoff; guide notes and Central Gardens design guidelines', observed: ['footprint', 'setback', 'street side'], estimated: ['stories', 'roof type', 'porch', 'materials'],
  },
  {
    code: 'mclean-apartments', district: 'midtown', preset: 'harborTown', use: 'commercial', streets: [/^South McLean Boulevard$/],
    path: [[-8, -573], [30, -250]], depth: 45, maxGap: 14, names: 'civic',
    ref: 'The brick apartment blocks at the head of McLean (OSM footprints)', observed: ['footprint', 'height'], estimated: ['stoops', 'materials', 'roof'],
  },
  // ---- Overton Square: Madison and Cooper into the courtyard; the theaters are landmark slots with kit placeholders
  {
    code: 'overton-square', district: 'overtonSquare', preset: 'overtonSquare', use: 'commercial', streets: [/^Madison Avenue$/, /^(North |South )?Cooper Street$/],
    center: [820, -640], radius: 190, maxGap: 16, courtyard: true, names: 'civic',
    ref: 'Jack, 30 Nov: Madison & Cooper into the courtyard; OSM footprints, theater names', observed: ['footprint', 'height', 'theater positions'], estimated: ['marquees', 'materials', 'courtyard doors'],
  },
  // ---- Overton Park: Poplar at Tucker, through the gate piers on Kenilworth into the park
  {
    code: 'poplar-tucker', district: 'overtonPark', preset: 'poplarPark', use: 'commercial', streets: [/^Poplar Avenue$/],
    path: [[200, -1365], [520, -1360]], depth: 45, maxGap: 30, names: 'civic',
    ref: 'Jack, 30 Nov: Poplar & Tucker gates into the park; OSM footprints and park roads', observed: ['footprint', 'park road'], estimated: ['gate design', 'pavilion', 'paths'],
    site: (c) => {
      const ken = c.lines(/^Kenilworth Place$/).map((r) => r.p), pop = c.lines(/^Poplar Avenue$/).map((r) => r.p);
      if (!ken.length) return;
      // where Kenilworth leaves Poplar: the gate piers either side of it, 18 m in
      let best: P2 = [356, -1380], bd = Infinity;
      for (const p of ken) for (let i = 0; i < p.length; i += 2) { const d = nearestOn(pop, p[i], p[i + 1]).d; if (d > 14 && d < bd) { bd = d; best = [p[i], p[i + 1]]; } }
      const q = nearestOn(pop, best[0], best[1]), dir: P2 = [(best[0] - q.x) / (q.d || 1), (best[1] - q.z) / (q.d || 1)], side: P2 = [-dir[1], dir[0]];
      const gx = q.x + dir[0] * 16, gz = q.z + dir[1] * 16, half = 5.5;
      c.note('gate@' + gx.toFixed(0) + ',' + gz.toFixed(0)), site.gate(c.T, c.signs, [gx - side[0] * half, gz - side[1] * half], [gx + side[0] * half, gz + side[1] * half], 2.6, col('#c8c0b0'));
      for (const s of [-1, 1]) {
        // low stone walls running off each pier, and a walk through a pedestrian gap beside the road
        const a: P2 = [gx + side[0] * s * (half + 0.6), gz + side[1] * s * (half + 0.6)], b: P2 = [gx + side[0] * s * (half + 18), gz + side[1] * s * (half + 18)];
        c.T.g('stone').box(frame((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dir[0], dir[1]), 0, 0, 0, 17.4, 0.9, 0.5, col('#c8c0b0'), 2.5);
        c.C.addCircle(gx + side[0] * s * half, gz + side[1] * s * half, 0.8);
        for (let k = 2; k < 18; k += 1.5) c.C.addCircle(gx + side[0] * s * (half + k), gz + side[1] * s * (half + k), 0.4);
      }
      const pw: P2[] = [[gx + side[0] * (half + 2.2) - dir[0] * 14, gz + side[1] * (half + 2.2) - dir[1] * 14]];
      for (let k = 0; k < 6; k++) pw.push([gx + side[0] * (half + 2.2 + k * k * 0.9) + dir[0] * k * 12, gz + side[1] * (half + 2.2 + k * k * 0.9) + dir[1] * k * 12]);
      c.note('path'), site.path(c.T, pw, 2.2, 'walk');
      // a pavilion and benches off the path, and layered canopy: big oaks over smaller understory trees
      const px = gx + side[0] * 28 + dir[0] * 46, pz = gz + side[1] * 28 + dir[1] * 46;
      if (c.free(px, pz, 6) && !c.onRoad(px, pz, 8)) { c.note('pavilion'), site.pavilion(c.T, px, pz, 8, 6, Math.atan2(dir[1], dir[0]), col('#4a5a4a'), col('#e8e4da')); c.C.addCircle(px, pz, 4.5); }
      for (let k = 1; k < 5; k++) { const [bx, bz] = pw[k]; c.note('bench'), site.bench(c.T, bx + side[0] * 2, bz + side[1] * 2, Math.atan2(-side[1], -side[0])); }
      const R = rng(4417);
      for (let k = 0; k < 70; k++) {
        const a = (R() - 0.5) * 140, b = 12 + R() * 110, tx = gx + side[0] * a + dir[0] * b, tz = gz + side[1] * a + dir[1] * b;
        if (!c.free(tx, tz, 1.6) || c.onRoad(tx, tz, 3) || Math.hypot(tx - px, tz - pz) < 8) continue;
        const big = R() < 0.55;
        c.trees.push({ x: tx, z: tz, kind: big ? 'oak' : R() < 0.5 ? 'magnolia' : 'myrtle', scale: big ? 1.2 + R() * 0.5 : 0.7 + R() * 0.3, yaw: R() * 40, tint: R() });
      }
    },
  },
  // ---- Crosstown: up Cleveland toward the Concourse (the Concourse and its tower stay a landmark slot)
  {
    code: 'cleveland-concourse', district: 'crosstown', preset: 'crosstownCleveland', use: 'commercial', streets: [/^North Cleveland Street$/],
    path: [[-1308, -2140], [-1187, -2368]], depth: 48, maxGap: 30, names: 'civic',
    ref: 'Jack, 30 Nov: Cleveland approach to the Concourse; OSM footprints', observed: ['footprint'], estimated: ['height', 'materials', 'signs'],
  },
  // ---- Medical District / The Edge: Marshall from Union (low painted brick shops and garage doors), then Madison
  // east to the campus (big wings, glass lobbies, drop-offs)
  {
    code: 'marshall-edge', district: 'medical', preset: 'edge', use: 'commercial', streets: [/^Marshall Avenue$/],
    path: [[-3434, -993], [-3621, -1184]], depth: 42, maxGap: 14, names: 'civic',
    ref: 'Jack, 30 Nov: Union & Marshall toward the campus; OSM footprints and trades', observed: ['footprint', 'trade'], estimated: ['height', 'garage doors', 'materials'],
  },
  {
    code: 'madison-campus', district: 'medical', preset: 'campus', use: 'commercial', streets: [/^Madison Avenue$/],
    path: [[-3200, -1172], [-2900, -1160]], depth: 70, maxGap: 30, maxH: 45, maxArea: 25000, canopy: true, names: 'civic',
    ref: 'The campus blocks on Madison at Dunlap; OSM footprints and names', observed: ['footprint', 'names'], estimated: ['lobby positions', 'drop-offs', 'height'],
  },
  // ---- Downtown: Main near Union (close-set storefronts), then Union down to Front (big masses, stone bases)
  {
    code: 'main-at-union', district: 'downtown', preset: 'mainStreet', use: 'commercial', streets: [/^(South |North )?Main Street$/, /^Union Avenue$/],
    path: [[-4870, -1560], [-4860, -1380]], depth: 36, maxGap: 8, maxH: 30, names: 'civic',
    ref: 'Jack, 30 Nov: walk from Main to Front near Union; OSM footprints', observed: ['footprint', 'height'], estimated: ['materials', 'bay rhythm', 'signs'],
  },
  {
    code: 'union-to-front', district: 'downtown', preset: 'frontStreet', use: 'commercial', streets: [/^Union Avenue$/, /^(South |North )?Front Street$/],
    path: [[-4835, -1447], [-5000, -1505]], depth: 40, maxGap: 10, maxH: 60, maxArea: 9000, names: 'civic',
    ref: 'Union between Main and Front; OSM footprints; courtsquare.ts and riverfront.ts already dress the named towers', observed: ['footprint', 'height'], estimated: ['entrances', 'materials'],
  },
  // ---- Beale toward the arena: the undressed bays between the dressed storefronts get narrow bays and blade signs
  {
    code: 'beale-to-forum', district: 'beale', preset: 'bealeBlock', use: 'commercial', streets: [/^Beale Street$/, /^(Rufus Thomas Boulevard|South 4th Street|Hernando Street)$/],
    path: [[-4700, -1050], [-4400, -1020]], depth: 45, maxGap: 12, names: 'civic', blades: ['BLUES', 'BBQ', 'BAR', 'LIVE', 'CLUB', 'SOUL', 'JUKE', 'HOT WINGS'],
    ref: 'Jack, 30 Nov: one entertainment block toward the arena edge; OSM footprints; downtown.ts dresses the named Beale storefronts', observed: ['footprint'], estimated: ['height', 'signs', 'bay rhythm'],
  },
  // ---- Riverfront: Union from Front down to Riverside, then the riverside park
  {
    code: 'union-to-riverside', district: 'riverfront', preset: 'riverPark', use: 'commercial', streets: [/^Union Avenue$/, /^Riverside Drive$/],
    path: [[-5000, -1505], [-5125, -1545]], depth: 30, maxGap: 12, names: 'civic',
    ref: 'Jack, 30 Nov: walk down from Front to Riverside; terrain from the elevation model', observed: ['grade', 'footprint'], estimated: ['stair and wall positions', 'pavilions'],
    site: (c) => {
      // the bluff: a retaining wall along the back of each Union sidewalk where the ground falls away, and a stair from
      // Riverside up to the bluff walk at the foot of Union; then pavilions, a kiosk and paths along the lower park
      const un = c.lines(/^Union Avenue$/), ul = un.map((r) => r.p);
      for (const s of [-1, 1]) {
        const pts: [number, number, number][] = [];
        for (let k = 0; k <= 10; k++) {
          const x0 = -5000 + (-5110 + 5000) * (k / 10), q = nearestOn(ul, x0, -1505 + (-1540 + 1505) * (k / 10));
          let dx = 0, dz = 0; { const q2 = nearestOn(ul, q.x + 2, q.z + 0.6); dx = q2.x - q.x; dz = q2.z - q.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
          const off = c.halfW(un, q.x, q.z) + 2.6 + 0.4, x = q.x - dz * off * s, z = q.z + dx * off * s;
          pts.push([x, z, groundY(x, z) + 0.9]);
        }
        if (Math.abs(pts[0][2] - pts[pts.length - 1][2]) > 1.5) c.note('wall'), site.wall(c.Abs, pts, col('#c8c0b0'));
      }
      const rv = c.lines(/^Riverside Drive$/), foot = nearestOn(rv.map((r) => r.p), -5121, -1543);
      const sx = foot.x + 10, sz = foot.z + 16, ex = sx + 22, ez = sz + 4;
      const y0 = groundY(sx, sz), y1 = groundY(ex, ez);
      if (y1 - y0 > 1 && c.free((sx + ex) / 2, (sz + ez) / 2, 2)) { c.note('stairs@' + sx.toFixed(0) + ',' + sz.toFixed(0)), site.stairs(c.Abs, [sx, sz], [ex, ez], y0, y1, 3.2, col('#d0c8b8')); }
      // the lower park: three pavilions and a kiosk along a riverside path, with long views kept open (no trees in front)
      const pathPts: P2[] = [];
      for (let k = 0; k < 7; k++) { const z = -1500 + k * 40, q = nearestOn(rv.map((r) => r.p), -5180, z); pathPts.push([q.x - c.halfW(rv, q.x, q.z) - 14, z]); }
      c.note('path'), site.path(c.T, pathPts, 3.5);
      pathPts.forEach(([x, z], k) => {
        if (k % 2 === 1 && c.free(x - 8, z, 5) && !c.onRoad(x - 8, z, 6)) { c.note('pavilion'), site.pavilion(c.T, x - 8, z, 7, 5, 0, col('#2f5a6a'), col('#e8e4da')); c.C.addCircle(x - 8, z, 3.8); }
        if (k === 2 && c.free(x + 5, z, 2)) { c.note('kiosk'), site.kiosk(c.T, x + 5, z, 2.6, Math.PI, col('#e8e4da')); c.C.addCircle(x + 5, z, 1.5); }
        if (k % 2 === 0) { c.note('bench'), site.bench(c.T, x - 3, z, 0); c.note('lightPole'), site.lightPole(c.T, x + 2.5, z, 5, Math.PI); c.C.addCircle(x + 2.5, z, 0.2); }
      });
    },
  },
  // ---- Mud Island: the Island Drive row houses (Harbor Town's south end, the part inside the map) and, on its own
  // preset, the River Park buildings
  {
    code: 'island-drive', district: 'mudIsland', preset: 'harborTown', use: 'commercial', streets: [/^Island Drive$/],
    path: [[-5149, -2950], [-5232, -2560]], depth: 70, maxGap: 22, names: 'civic',
    ref: 'Jack, 30 Nov: Island Drive into Harbor Town Square; the square itself is north of the map edge (z -2950)', observed: ['footprint', 'height'], estimated: ['units per building', 'stoops', 'roof'],
  },
  {
    code: 'river-park', district: 'mudIsland', preset: 'riverPark', use: 'commercial', streets: [/.*/],
    center: [-5300, -2120], radius: 170, maxGap: 60, names: 'civic',
    ref: 'Mud Island River Park buildings (OSM footprints), on their own preset', observed: ['footprint', 'height'], estimated: ['entrances', 'materials'],
  },
  // ---- Uptown / The Pinch: North Main storefronts from Jackson, and the porch-front houses on North 6th
  {
    code: 'north-main-pinch', district: 'uptown', preset: 'pinch', use: 'commercial', streets: [/^North Main Street$/, /^Jackson Avenue$/],
    path: [[-4483, -2672], [-4404, -2912]], depth: 40, maxGap: 12, names: 'civic',
    ref: 'Jack, 30 Nov: North Main storefronts; OSM footprints and trades', observed: ['footprint', 'trade'], estimated: ['height', 'materials', 'signs'],
  },
  {
    code: 'north-6th-houses', district: 'uptown', preset: 'uptownRes', use: 'residential', streets: [/^North 6th Street$/],
    path: [[-3793, -2863], [-3750, -2978]], depth: 80, maxGap: 30,
    ref: 'Uptown houses on North 6th (Greenlaw Avenue\'s blocks are north of the map edge)', observed: ['footprint', 'setback'], estimated: ['stories', 'roof type', 'porch', 'materials'],
  },
  // ---- South Memphis: McLemore at College in Soulsville; houses and storefronts at house scale (Stax stays a slot)
  {
    code: 'mclemore-college', district: 'southMemphis', preset: 'soulsville', use: 'mixed', streets: [/^(East |West )?McLemore Avenue$/, /^College Street$/],
    path: [[-3100, 1600], [-2500, 1600]], depth: 45, maxGap: 22, names: 'civic',
    ref: 'Jack, 30 Nov: McLemore & College in Soulsville; OSM footprints', observed: ['footprint', 'setback'], estimated: ['stories', 'roof type', 'materials', 'signs'],
  },
];

// trade words for unnamed or brand businesses (OSM shop and amenity tags)
const TRADE: Record<string, string> = {
  restaurant: 'GRILL', fast_food: 'BURGERS', cafe: 'COFFEE', bar: 'BAR', pub: 'PUB', bank: 'BANK', fuel: 'GAS', pharmacy: 'PHARMACY',
  hairdresser: 'SALON', beauty: 'BEAUTY', clothes: 'CLOTHING', books: 'BOOKS', ice_cream: 'ICE CREAM', car_repair: 'AUTO REPAIR', convenience: 'MARKET',
  supermarket: 'GROCERY', jewelry: 'JEWELRY', theatre: 'THEATRE', nightclub: 'CLUB', gift: 'GIFTS', bicycle: 'BIKES', tattoo: 'TATTOO', laundry: 'LAUNDRY',
  dentist: 'DENTIST', doctors: 'CLINIC', clinic: 'CLINIC', car_wash: 'CAR WASH', bakery: 'BAKERY', music: 'RECORDS', alcohol: 'LIQUOR', pet: 'PETS',
};
const CIVIC = /(School|Academy|College|University|Church|Cathedral|Chapel|Hospital|Library|Museum|Hall|Building|Theatre|Theater|Center$|Exchange|Station|Fire|Police|Post Office)/;
// national brands get a made-up name (Jack approves renames); the approved first blocks keep local names
const RENAME: Record<string, string> = {}; // local names that need a change on the sign (brands go through brands.ts)

// ---------------------------------------------------------------- landmark slots on the segments
export interface LandmarkSlot { id: string; name: string; bi: number; anchor: P2; height: number; ground: number; footprint: number[]; placeholder: boolean }
const SLOTS: { id: string; name?: RegExp; at?: P2; keep?: boolean; shell?: ComShell; marquee?: [string, string] }[] = [
  { id: 'orangeMound/historic-melrose', name: /^Memphis Public Libraries Orange Mound Branch$/, keep: true },
  { id: 'southMain/central-station', name: /^The Central Station Memphis/, keep: true },
  { id: 'southMain/arcade-restaurant', at: [-5352, -295], keep: true },
  { id: 'fairgrounds/university-theater', name: /^University Theater$/, keep: true },
  { id: 'fairgrounds/mid-south-coliseum', name: /^Mid-South Coliseum$/, keep: true },
  { id: 'overtonSquare/playhouse-on-the-square', name: /^Playhouse on the Square$/, shell: 'venue', marquee: ['PLAYHOUSE', 'NOW PLAYING'] },
  { id: 'overtonSquare/circuit-playhouse', name: /^Circuit Playhouse$/, shell: 'venue', marquee: ['CIRCUIT', 'TONIGHT 7:30'] },
  { id: 'overtonSquare/hattiloo-theatre', name: /^Hattiloo Theatre$/, shell: 'venue', marquee: ['THEATRE', 'NOW SHOWING'] },
  { id: 'overtonPark/brooks-museum', name: /^Brooks Museum of Art$/, keep: true },
  { id: 'overtonPark/levitt-shell', name: /^Levitt Shell$/, keep: true },
  { id: 'overtonPark/art-lofts', name: /^Art Lofts @ Overton$/, shell: 'storefront' },
  { id: 'crosstown/concourse', name: /^Crosstown Concourse$/, keep: true },
  { id: 'crosstown/theater', name: /^Crosstown Theater$/, keep: true },
  { id: 'medical/sun-studio', name: /^Sun Studio$/, keep: true },
  { id: 'medical/le-bonheur', name: /^Le Bonheur Children's Hospital$/, keep: true },
  { id: 'downtown/cotton-exchange', name: /^Cotton Exchange Building$/, keep: true },
  { id: 'downtown/88-union', name: /^88 Union Center$/, keep: true },
  { id: 'beale/first-baptist-beale', name: /^First Baptist Church Beale Street$/, keep: true },
  { id: 'beale/fedexforum', name: /^FedExForum$/, keep: true },
  { id: 'mudIsland/river-park-center', name: /^Mud Island$/, shell: 'venue', marquee: ['RIVER PARK', 'OPEN DAILY'] },
  { id: 'southMemphis/stax-museum', name: /^Stax Museum$/, keep: true },
  { id: 'southMemphis/stax-music-academy', name: /^Stax Music Academy$/, keep: true },
];

export interface KitBlocks {
  root: THREE.Group; skip: Set<number>; records: BuildingRecord[]; slots: LandmarkSlot[];
  setNight(n: number): void; update(x: number, z: number): void; plantTrees(kit: TreeKit, C: Colliders, shadows: boolean): THREE.Object3D | null;
}

const measured = (h: number) => { const l = (h - 1) / 3.4; return h >= 4.3 && Math.abs(l - Math.round(l)) < 0.03; }; // from building:levels
function areaOf(p: number[]) { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return s / 2; }
const inside = (p: number[], x: number, z: number) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) c = !c; return c; };

export function buildKitBlocks(D: RealData, C: Colliders, lowSpec: boolean, A: Assets | null, taken: Set<number>): KitBlocks {
  const root = new THREE.Group(); root.name = 'kit-blocks';
  const absRoot = new THREE.Group(); absRoot.name = 'kit-abs'; absRoot.userData.abs = true; root.add(absRoot);
  const { M, glow, signs } = kitMats(A);
  const skip = new Set<number>(), records: BuildingRecord[] = [], slots: LandmarkSlot[] = [];
  const siteLog: Record<string, Record<string, number>> = {};
  const cents = D.buildings.map((b) => centroid(b.p));
  const lines = (re: RegExp) => D.roads.filter((r) => r.n && re.test(r.n));
  const halfW = (rs: RealRoad[], x: number, z: number) => { let w = 9, bd = Infinity; for (const r of rs) { const q = nearestOn([r.p], x, z); if (q.d < bd) { bd = q.d; w = r.w; } } return w / 2; };
  const SW = 2.6; // the sidewalk (real.ts)
  const allRoadLines = D.roads.map((r) => r.p);
  const onRoad = (x: number, z: number, pad = 2) => D.roads.some((r) => { for (let i = 0; i + 3 < r.p.length; i += 2) { const ax = r.p[i], az = r.p[i + 1]; if (Math.abs(ax - x) > 80 || Math.abs(az - z) > 80) continue; if (nearestOn([[ax, az, r.p[i + 2], r.p[i + 3]]], x, z).d < r.w / 2 + pad) return true; } return false; });
  void allRoadLines;
  // the landmark slots: kept as they are, or rebuilt as a kit placeholder; either way recorded on their footprint
  const slotOf = new Map<number, (typeof SLOTS)[number]>();
  for (const s of SLOTS) {
    let bi = -1;
    if (s.name) bi = D.buildings.findIndex((b) => b.n && s.name!.test(b.n));
    else if (s.at) { let best = Infinity; D.buildings.forEach((b, i) => { const [x, z] = cents[i]; const d = Math.hypot(x - s.at![0], z - s.at![1]); if (b.r !== 1 && b.r !== 2 && (inside(b.p, s.at![0], s.at![1]) || d < 12) && d < best) { best = d; bi = i; } }); }
    if (bi < 0) continue;
    slots.push({ id: s.id, name: D.buildings[bi].n ?? s.id, bi, anchor: cents[bi], height: D.buildings[bi].h, ground: 0, footprint: D.buildings[bi].p, placeholder: !s.keep && !taken.has(bi) });
    slotOf.set(bi, s);
  }
  const trees: Tree[] = [];
  const blockParts: { parts: THREE.Mesh[]; c: P2; r: number }[] = [];

  for (const B of BLOCKS) {
    const T = new Tiles(), Abs = new Tiles();
    const P: { res?: ResPreset; com?: ComPreset } = (B.preset && BLOCK_PRESETS[B.preset]) || DISTRICTS[B.district];
    const streets = B.streets.map(lines), main = streets[0].map((r) => r.p);
    if (!main.length) continue;
    const others = streets.slice(1).flat(), crossL = others.map((r) => r.p);
    const allOther = D.roads.filter((r) => !B.streets.some((re) => r.n && re.test(r.n))).map((r) => r.p);
    // the segment's extent (for the distance switch) and the candidates on it
    let bc: P2 = B.center ?? [0, 0], br = B.radius ?? 0;
    let seg: { a: P2; u: P2; len: number } | null = null;
    if (B.path) { const [a, b] = B.path, len = Math.hypot(b[0] - a[0], b[1] - a[1]); seg = { a, u: [(b[0] - a[0]) / len, (b[1] - a[1]) / len], len }; bc = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; br = len / 2 + (B.depth ?? 40); }
    const cand: number[] = [];
    D.buildings.forEach((b, i) => {
      if (taken.has(i) || skip.has(i)) return;
      const sl = slotOf.get(i); if (sl && (sl.keep || !sl.shell)) return;
      const [x, z] = cents[i];
      if (seg) {
        const t = (x - seg.a[0]) * seg.u[0] + (z - seg.a[1]) * seg.u[1]; if (t < -12 || t > seg.len + 12) return;
        // stay in the segment's corridor: a long cross street must not pull in buildings blocks away
        if (Math.abs(-(x - seg.a[0]) * seg.u[1] + (z - seg.a[1]) * seg.u[0]) > (B.depth ?? 40) + 30) return;
        const dm = nearestOn(main, x, z).d, dc = crossL.length ? nearestOn(crossL, x, z).d : Infinity;
        if (Math.min(dm, dc) > (B.depth ?? 40)) return;
      } else if (Math.hypot(x - bc[0], z - bc[1]) > br) return;
      if (B.zRange && (z < B.zRange[0] || z > B.zRange[1])) return;
      if (b.r === 2 || b.r === 4 || b.r === 5 || b.t) return;
      const res = b.r === 1;
      if (B.use === 'residential' && !res) return;
      if (B.use === 'commercial' && res) return;
      cand.push(i);
    });
    const resC = cand.filter((i) => D.buildings[i].r === 1), comC = cand.filter((i) => D.buildings[i].r !== 1);
    let count = 0;

    // ---------------------------------------------------------------- houses
    if (resC.length && P.res) {
      const RP = P.res;
      const homeL = (x: number, z: number) => { const q0 = nearestOn(main, x, z), q1 = crossL.length ? nearestOn(crossL, x, z) : { d: Infinity, x: 0, z: 0 }; return q0.d <= q1.d ? { q: q0, rs: streets[0] } : { q: q1, rs: others }; };
      const rows = resC.map((bi) => {
        const [cx, cz] = cents[bi], { q, rs } = homeL(cx, cz);
        const along = seg ? (cx - seg.a[0]) * seg.u[0] + (cz - seg.a[1]) * seg.u[1] : q.z * 1000 + q.x;
        const sideV = seg ? Math.sign(-(cx - seg.a[0]) * seg.u[1] + (cz - seg.a[1]) * seg.u[0]) : Math.sign(cx - q.x);
        return { bi, cx, cz, q, rs, side: sideV || 1, along };
      }).filter((r) => r.q.d < B.maxGap + halfW(r.rs, r.q.x, r.q.z) + SW + 12).sort((a, b) => a.side - b.side || a.along - b.along);
      let prev: ResShell | null = null, prevSide = 0;
      for (const row of rows) {
        const bd = D.buildings[row.bi], o = orientedRect(bd.p);
        if (o.w < 4.5 || o.d < 4.5 || o.w * o.d > 320) continue;
        const ux = (row.q.x - row.cx) / (row.q.d || 1), uz = (row.q.z - row.cz) / (row.q.d || 1);
        // only the first row: nothing standing between the house and the street
        if (cents.some(([x2, z2], j) => j !== row.bi && Math.abs(x2 - row.cx) < 40 && Math.abs(z2 - row.cz) < 40 && (() => { const al = (x2 - row.cx) * ux + (z2 - row.cz) * uz, lat = Math.abs(-(x2 - row.cx) * uz + (z2 - row.cz) * ux); return al > 3 && al < row.q.d - 6 && lat < 3.5; })())) continue;
        const e1: P2 = [Math.cos(o.yaw), Math.sin(o.yaw)], e2: P2 = [-Math.sin(o.yaw), Math.cos(o.yaw)];
        const d1 = e1[0] * ux + e1[1] * uz, d2 = e2[0] * ux + e2[1] * uz;
        let n: P2, Wf: number, Dp: number;
        if (Math.abs(d1) > Math.abs(d2)) { n = [e1[0] * Math.sign(d1), e1[1] * Math.sign(d1)]; Wf = o.d; Dp = o.w; } else { n = [e2[0] * Math.sign(d2), e2[1] * Math.sign(d2)]; Wf = o.w; Dp = o.d; }
        const F = frame(o.cx, o.cz, n[0], n[1]), R = rng(row.bi * 31 + 11);
        // the observed form first (narrow lots get the front gable, wide ones porches or duplexes), then the block's
        // mix; never the same shell twice in a row on one side
        if (row.side !== prevSide) { prev = null; prevSide = row.side; }
        let shell: ResShell = pick(R, RP.shells);
        for (let tries = 0; tries < 6 && (shell === prev || (Wf < 7 && shell !== 'frontGable' && shell !== 'townhouse') || (Wf < 9.5 && shell === 'duplex')); tries++) shell = pick(R, RP.shells);
        if (Wf < 6.5) shell = 'frontGable';
        prev = shell;
        const free = (sd: number) => { let ok = 0; for (let b = -Dp / 2; b <= Dp / 2 + 3; b += 2) { const [x, z] = W(F, sd * (Wf / 2 + 1.7), b); if (C.free(x - 0.8, z - 0.8, x + 0.8, z + 0.8)) ok++; } return ok; };
        const fl = free(-1), fr = free(1), side: 1 | -1 = fr >= fl ? 1 : -1, drive = Math.max(fl, fr) >= Math.ceil((Dp + 3) / 2) && R() < 0.75;
        // an address: estimated on Dallas from Historic Melrose (843 Dallas, odd on the west); none elsewhere yet
        const num = B.code === 'dallas-melrose' ? String(Math.max(601, Math.round((843 + (row.q.z - 2269) * 0.62) / 2) * 2 + (row.side < 0 ? 1 : 0))) : null;
        const h = buildHouse(T, F, Wf, Dp, shell, RP, R, side, num, signs, lowSpec);
        const curb = halfW(row.rs, row.q.x, row.q.z) + SW;
        const walkEnd = row.q.d - curb + 0.05;
        let walk = false, driveway = false, tree = false;
        if (walkEnd > h.stepsEnd + 0.3) {
          const a = W(F, h.doorA - 0.6, h.stepsEnd), b = W(F, h.doorA + 0.6, h.stepsEnd), c = W(F, h.doorA + 0.6, walkEnd), d = W(F, h.doorA - 0.6, walkEnd);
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
          if (Math.abs(ta - h.doorA) > 1.6 && C.free(tx - 1, tz - 1, tx + 1, tz + 1)) { trees.push({ x: tx, z: tz, kind: R() < 0.8 ? 'oak' : 'magnolia', scale: 1.05 + R() * 0.4, yaw: R() * 40, tint: R() }); tree = true; }
        }
        if (R() < 0.35) { const [tx, tz] = W(F, (R() - 0.5) * Wf, -Dp / 2 - 4 - R() * 3); if (C.free(tx - 1.2, tz - 1.2, tx + 1.2, tz + 1.2)) trees.push({ x: tx, z: tz, kind: 'oak', scale: 1.1 + R() * 0.45, yaw: R() * 40, tint: R() }); }
        skip.add(row.bi); count++;
        const approx: BuildingRecord['approx'] = ['roof']; if (!measured(bd.h)) approx.push('height'); if (Wf < 6 || !walk) approx.push('entrance');
        records.push({
          id: recordId(B.district, B.code, bd.p), district: B.district, block: B.code, use: 'residential', footprint: bd.p, front: n, ground: 0, setback: +(walkEnd - Dp / 2).toFixed(1),
          shell, stories: h.stories, height: +h.height.toFixed(1), roof: h.roof, ridge: h.ridge,
          facade: { door: h.door, porchDepth: +h.porchDepth.toFixed(1), steps: h.steps },
          materials: { wall: h.wall, wallTint: h.wallTint, trim: h.trim, foundation: h.foundation, roof: h.roofTint },
          site: { walk, driveway, tree }, states: { entrance: h.door, night: h.nightParts },
          source: { ref: num ? `${B.ref}; address ${num} estimated` : B.ref, observed: B.observed, estimated: B.estimated, landmark: 'none' }, approx,
        });
      }
    }

    // ---------------------------------------------------------------- shops, warehouses, venues, institutions
    if (comC.length && P.com) {
      const CP = P.com;
      let cornerPt: P2 | null = null;
      if (crossL.length) { let best = Infinity; for (const p of main) for (let i = 0; i < p.length; i += 2) { const q = nearestOn(crossL, p[i], p[i + 1]); if (q.d < best) { best = q.d; cornerPt = [q.x, q.z]; } } if (best > 3) cornerPt = null; }
      for (const bi of comC) {
        const bd = D.buildings[bi], p = bd.p, n = p.length / 2, sl = slotOf.get(bi);
        if (bd.h > (B.maxH ?? 30) || Math.abs(areaOf(p)) > (B.maxArea ?? 6000)) continue; // towers and big boxes wait for their own pass
        const ccw = areaOf(p) > 0, street = new Map<number, 'primary' | 'secondary' | 'court'>(), service: number[] = [];
        let near = Infinity;
        for (let i = 0; i < n; i++) {
          const ax = p[i * 2], az = p[i * 2 + 1], ex = p[((i + 1) % n) * 2], ez = p[((i + 1) % n) * 2 + 1], len = Math.hypot(ex - ax, ez - az); if (len < 2.5) continue;
          let nx = (ez - az) / len, nz = -(ex - ax) / len; if (!ccw) { nx = -nx; nz = -nz; }
          const mx = (ax + ex) / 2, mz = (az + ez) / 2;
          const faces = (L: number[][], rs: RealRoad[]) => { if (!L.length) return Infinity; const q0 = nearestOn(L, mx, mz), q1 = nearestOn(L, mx + nx * 2, mz + nz * 2); return q1.d < q0.d - 1.2 ? q0.d - halfW(rs, q0.x, q0.z) - SW : Infinity; };
          const g0 = faces(main, streets[0]), g1 = crossL.length ? faces(crossL, others) : Infinity;
          if (g0 < B.maxGap && g0 <= g1) { street.set(i, 'primary'); near = Math.min(near, g0); }
          else if (g1 < B.maxGap) { street.set(i, crossL.length && g0 === Infinity ? 'primary' : 'secondary'); near = Math.min(near, g1); }
          else if (len > 5 && allOther.length) {
            const q0 = nearestOn(allOther, mx, mz), q1 = nearestOn(allOther, mx + nx * 2, mz + nz * 2);
            if (q0.d < 16 && q1.d < q0.d - 1) service.push(i);
            // a courtyard: open paved ground off the street, where the shops have small doors of their own
            else if (B.courtyard && len > 4 && q0.d > 14 && C.free(mx + nx * 4 - 1, mz + nz * 4 - 1, mx + nx * 4 + 1, mz + nz * 4 + 1)) street.set(i, 'court');
          }
        }
        if (![...street.values()].some((v) => v !== 'court')) { if (!sl) continue; }
        if (![...street.values()].includes('primary')) for (const [i, v] of street) if (v === 'secondary') street.set(i, 'primary');
        let corner = -1;
        if (cornerPt) { let best = 18; for (let i = 0; i < n; i++) { const d = Math.hypot(p[i * 2] - cornerPt[0], p[i * 2 + 1] - cornerPt[1]); const onSt = street.has(i) || street.has((i - 1 + n) % n); if (d < best && onSt) { best = d; corner = i; } } }
        const R = rng(bi * 17 + 5);
        let shell: ComShell = sl?.shell ?? (corner >= 0 ? 'cornerShop' : pick(R, CP.shells));
        if (B.district === 'southMain' && shell === 'cornerShop') shell = 'warehouseBay'; // the corner diner there is the Arcade (a landmark slot)
        if (CP.shells.length === 1 && !sl?.shell) shell = CP.shells[0][0];
        // the sign: on the approved first blocks the business's own name; elsewhere a civic or historic name, or a
        // word for the trade (brands show the game names Jack approved)
        let name: string | null = bd.n ?? null, poi = null as RealData['pois'][number] | null;
        if (!name) { const [cx, cz] = cents[bi]; poi = D.pois.find((q) => (q.a || q.s || q.t) && Math.abs(q.x - cx) < 40 && Math.abs(q.z - cz) < 40 && inside(p, q.x, q.z)) ?? null; name = poi?.n ?? null; }
        const trade = TRADE[bd.a ?? bd.s ?? poi?.a ?? poi?.s ?? poi?.t ?? ''] ?? null;
        let sign: string;
        const game = brandSign(D, bi); // a brand: the game name Jack approved (brands.ts)
        if (game) sign = game;
        else if (unnamedBrand(D, bi)) sign = trade ?? any(R, CP.words);
        else if (B.names === 'local' && name) sign = RENAME[name] ?? name;
        else if (name && CIVIC.test(name) && !bd.b) sign = name;
        else sign = trade ?? any(R, CP.words);
        sign = sign.toUpperCase();
        const bk = brandKit(D, bi, CP); // a brand's colors and lettering (brand bible); walls stay the district's
        const out = buildCommercial(T, p, Math.max(bd.h, 4.4), { shell, P: bk.P, R, street, corner, sign, signBand: bk.band ?? any(R, CP.bands), signFont: bk.font, service, marquee: sl?.marquee ?? null, blades: B.blades ?? null, canopy: B.canopy }, signs, lowSpec);
        // a lot in front of a freestanding shop: the apron, its stripes, and the curb cut through the sidewalk
        if (B.curbCuts && near > 5 && out.front) {
          let bestI = -1, bl = 0; for (const [i, v] of street) if (v === 'primary') { const len = Math.hypot(p[((i + 1) % n) * 2] - p[i * 2], p[((i + 1) % n) * 2 + 1] - p[i * 2 + 1]); if (len > bl) { bl = len; bestI = i; } }
          if (bestI >= 0) {
            const ax = p[bestI * 2], az = p[bestI * 2 + 1], ex = p[((bestI + 1) % n) * 2], ez = p[((bestI + 1) % n) * 2 + 1], [nx, nz] = out.front, dpt = Math.min(near, 30) + 0.3;
            T.g('drive').quad([ax + nx * 0.3, 0.03, az + nz * 0.3], [ex + nx * 0.3, 0.03, ez + nz * 0.3], [ex + nx * dpt, 0.03, ez + nz * dpt], [ax + nx * dpt, 0.03, az + nz * dpt], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
            if (near > 9) site.stripes(T, [ax + nx * 1.5, az + nz * 1.5], [ex + nx * 1.5, ez + nz * 1.5], 5.2);
            const cx2 = (ax + ex) / 2 + (ex - ax) * 0.3, cz2 = (az + ez) / 2 + (ez - az) * 0.3, t: P2 = [(ex - ax) / bl, (ez - az) / bl];
            const o0 = dpt, o1 = dpt + SW + 0.4;
            T.g('drive').quad([cx2 - t[0] * 3.5 + nx * o0, 0.18, cz2 - t[1] * 3.5 + nz * o0], [cx2 + t[0] * 3.5 + nx * o0, 0.18, cz2 + t[1] * 3.5 + nz * o0], [cx2 + t[0] * 3.5 + nx * o1, 0.06, cz2 + t[1] * 3.5 + nz * o1], [cx2 - t[0] * 3.5 + nx * o1, 0.06, cz2 - t[1] * 3.5 + nz * o1], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
          }
        }
        skip.add(bi); count++;
        const approx: BuildingRecord['approx'] = ['roof']; if (!measured(bd.h)) approx.push('height'); if (!out.door) approx.push('entrance');
        records.push({
          id: recordId(B.district, B.code, p), district: B.district, block: B.code, use: 'commercial', footprint: p, front: out.front ?? [0, 0], secondary: out.secondary ?? undefined, ground: 0, setback: Number.isFinite(near) ? +near.toFixed(1) : undefined,
          shell, stories: out.stories, height: out.height, roof: 'flat',
          facade: { door: out.door ?? cents[bi], bays: out.bays, ground: out.ground, awnings: out.awnings, sign },
          materials: { wall: out.wall, wallTint: out.wallTint, trim: out.trim, roof: 'membrane' },
          site: {}, states: { entrance: out.door ?? cents[bi], night: ['shop', 'door', 'sign', 'winLit', 'winDark', ...(out.blades ? ['blade signs'] : [])], service: out.service ?? undefined },
          source: { ref: B.ref, observed: B.observed, estimated: B.estimated, landmark: sl ? 'slot' : 'none', slot: sl?.id }, approx,
        });
      }
    }
    const placedSite: Record<string, number> = {};
    B.site?.({ T, Abs, signs, C, D, trees, lines, halfW, onRoad, free: (x, z, r = 1) => C.free(x - r, z - r, x + r, z + r), note: (w) => { placedSite[w] = (placedSite[w] ?? 0) + 1; } });
    if (B.site) siteLog[B.code] = placedSite;
    root.userData[B.code] = count;
    const g = new THREE.Group(); g.name = `kit-${B.code}`; root.add(g);
    const parts = bake(T, g, M, !lowSpec);
    const ga = new THREE.Group(); ga.name = `kit-${B.code}-abs`; ga.userData.abs = true; absRoot.add(ga);
    parts.push(...bake(Abs, ga, M, !lowSpec));
    blockParts.push({ parts, c: bc, r: br });
  }
  root.userData.records = records; root.userData.slots = slots; root.userData.site = siteLog;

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
