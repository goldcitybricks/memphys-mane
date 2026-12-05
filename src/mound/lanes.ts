// Is a spot out in a street's lanes? For anything solid a builder sets down near a street (lamp posts, bollards,
// masts): the drive-around sweep (tools/mound/check-sweep.mjs) found posts standing in the lanes where a street met
// a junction or a plaza drawn over the map's street, and cars stopped dead on them.
import type { RealData } from './real';

type Seg = [number, number, number, number, number, number]; // ax, az, bx, bz, half width, street kind
const CELL = 40;
const grids = new WeakMap<RealData, Map<number, Seg[]>>();
function grid(D: RealData) {
  let g = grids.get(D);
  if (g) return g;
  g = new Map();
  for (const r of D.roads) {
    if (r.k < 1 || r.k > 5 || r.b2) continue; // streets cars use, on the ground
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const s: Seg = [r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], r.w / 2, r.k], pad = r.w / 2 + 1;
      for (let a = Math.floor((Math.min(s[0], s[2]) - pad) / CELL); a <= Math.floor((Math.max(s[0], s[2]) + pad) / CELL); a++)
        for (let b = Math.floor((Math.min(s[1], s[3]) - pad) / CELL); b <= Math.floor((Math.max(s[1], s[3]) + pad) / CELL); b++) {
          const k = a * 100003 + b; (g.get(k) ?? g.set(k, []).get(k)!).push(s);
        }
    }
  }
  grids.set(D, g);
  return g;
}
// true when (x, z) is more than `inset` meters in from the paved edge of a street (negative: that far out past it).
// maxK 4 leaves out service drives and alleys (5)
export function inLanes(D: RealData, x: number, z: number, inset = 0.4, maxK = 5) {
  for (const [ax, az, bx, bz, hw, k] of grid(D).get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) ?? []) {
    if (k > maxK) continue;
    const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
    if (Math.hypot(ax + ex * t - x, az + ez * t - z) < hw - inset) return true;
  }
  return false;
}
