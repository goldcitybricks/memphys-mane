// Flat collision on the ground plane: buildings are boxes, trees and poles are circles. A grid keeps lookups cheap.
import type * as THREE from 'three';
import type { Rect } from './layout';

export interface Box extends Rect { h: number }
// tree: a tree's trunk, and its bark's radius at chest height (0 for the thin stems of a crepe myrtle)
export interface Circle { x: number; z: number; r: number; soft?: Soft; tree?: number }
// a little street prop a ride can plow through (a one-way sign, a stop sign): its instances, so it can be knocked flat
// kind: what it is (street furniture, streetprops.ts: a trash can spills); hit: knocked over already (it stays gone)
export interface Soft { x: number; z: number; parts: [THREE.InstancedMesh, number][]; kind?: string; hit?: boolean }
// a building footprint of any shape (the real map's buildings): flat x,z pairs, with its bounding box
// noRoof: solid up to h, but no roof to stand on up there (a pyramid's point, a spire's crown: the walk stops below)
export interface Poly extends Rect { p: number[]; h: number; top?: number; noRoof?: boolean }

const CELL = 16;

export class Colliders {
  boxes: Box[] = [];
  circles: Circle[] = [];
  polys: Poly[] = [];
  private grid = new Map<string, { b: Box[]; c: Circle[]; p?: Poly[] }>();

  private cells(x0: number, z0: number, x1: number, z1: number, fn: (k: string) => void) {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) fn(i + ',' + j);
  }
  private cell(k: string) { let c = this.grid.get(k); if (!c) { c = { b: [], c: [] }; this.grid.set(k, c); } return c; }

  addBox(x0: number, z0: number, x1: number, z1: number, h = 10) {
    const b: Box = { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), h };
    this.boxes.push(b);
    this.cells(b.x0, b.z0, b.x1, b.z1, (k) => this.cell(k).b.push(b));
    return b;
  }
  addPoly(p: number[], h = 10, roof = true) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    const q: Poly = { p, h, x0, z0, x1, z1 };
    if (!roof) q.noRoof = true;
    this.polys.push(q);
    this.cells(x0, z0, x1, z1, (k) => (this.cell(k).p ??= []).push(q));
    return q;
  }
  addCircle(x: number, z: number, r: number) {
    const c: Circle = { x, z, r };
    this.circles.push(c);
    this.cells(x - r, z - r, x + r, z + r, (k) => this.cell(k).c.push(c));
    return c;
  }

  // take a building's collider back out (a builder that redrew it registers its own that match what you see)
  removePoly(q: Poly) {
    this.cells(q.x0, q.z0, q.x1, q.z1, (k) => { const g = this.grid.get(k); if (g?.p) { const n = g.p.indexOf(q); if (n >= 0) g.p.splice(n, 1); } });
    this.deadPolys++; (q as Poly & { dead?: boolean }).dead = true;
    // the flat list is only for looking through; tidy it now and then rather than on every removal
    if (this.deadPolys > 256) { this.polys = this.polys.filter((p) => !(p as Poly & { dead?: boolean }).dead); this.deadPolys = 0; }
  }
  private deadPolys = 0;
  // a ride plowing through: every soft prop this circle touches comes out of the colliders and is handed back
  smash(x: number, z: number, r: number, only?: (s: Soft) => boolean): Soft[] {
    const out: Soft[] = [];
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const c = this.grid.get(i + ',' + j); if (!c) continue;
      for (const s of c.c) if (s.soft && Math.hypot(x - s.x, z - s.z) < r + s.r && (!only || only(s.soft))) { s.soft.hit = true; out.push(s.soft); s.soft = undefined; this.removeCircle(s); }
    }
    return out;
  }
  // the tree trunk at (x, z), if a drop stopped against one
  treeAt(x: number, z: number, pad = 0.15): Circle | null {
    const c = this.grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)); if (!c) return null;
    for (const s of c.c) if (s.tree !== undefined && Math.hypot(x - s.x, z - s.z) < s.r + pad) return s;
    return null;
  }
  private removeCircle(c: Circle) {
    this.cells(c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r, (k) => { const g = this.grid.get(k); if (g) { const n = g.c.indexOf(c); if (n >= 0) g.c.splice(n, 1); } });
    const n = this.circles.indexOf(c); if (n >= 0) this.circles.splice(n, 1);
  }

  // is this footprint free (for placing things at build time)
  free(x0: number, z0: number, x1: number, z1: number) {
    let ok = true;
    this.cells(x0, z0, x1, z1, (k) => {
      const c = this.grid.get(k); if (!c || !ok) return;
      for (const b of c.b) if (x0 < b.x1 && x1 > b.x0 && z0 < b.z1 && z1 > b.z0) { ok = false; return; }
      if (c.p) for (const q of c.p) if (x0 < q.x1 && x1 > q.x0 && z0 < q.z1 && z1 > q.z0) { ok = false; return; }
      for (const s of c.c) if (s.x + s.r > x0 && s.x - s.r < x1 && s.z + s.r > z0 && s.z - s.r < z1) { ok = false; return; }
    });
    return ok;
  }

  // Roofs (Jack, 6 Dec 2026: "we need to be able to walk around on roofs, especially if we land on a roof with the
  // helicopter"): the highest building or box top right under (x, z) that is no higher than `reach` (meters over the
  // ground here), or 0. A building goes up level from its footprint's high corner like the drawn ones (real.ts
  // setFooting), so its roof is one height all over, measured here from the ground under the spot. Slivers (the thin
  // retaining walls along a dig) are no place to stand.
  footY?: (x: number, z: number) => number; // the ground a footprint stands on (its highest corner wins)
  hereY?: (x: number, z: number) => number; // the ground under whoever is asking
  roofAt(x: number, z: number, reach: number): number {
    const c = this.grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)); if (!c) return 0;
    let best = 0; const here = this.hereY ? this.hereY(x, z) : 0;
    for (const b of c.b) {
      if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || Math.min(b.x1 - b.x0, b.z1 - b.z0) < 1.2) continue;
      const t = b.h + 0.02; if (t <= reach && t > best) best = t;
    }
    if (c.p) for (const q of c.p) {
      if (q.noRoof || x < q.x0 || x > q.x1 || z < q.z0 || z > q.z1) continue;
      const P = q.p, n = P.length; let ins = false;
      for (let i = 0, j = n - 2; i < n; j = i, i += 2) if ((P[i + 1] > z) !== (P[j + 1] > z) && x < P[j] + ((z - P[j + 1]) * (P[i] - P[j])) / (P[i + 1] - P[j + 1])) ins = !ins;
      if (!ins || !this.wide(q)) continue;
      let t = q.h;
      if (this.footY) { if (q.top === undefined) { let f = -Infinity, cx = 0, cz = 0; for (let i = 0; i < n; i += 2) { f = Math.max(f, this.footY(P[i], P[i + 1])); cx += P[i]; cz += P[i + 1]; } q.top = Math.max(f, this.footY(cx / (n / 2), cz / (n / 2))) + q.h; } t = q.top - here; }
      t += 0.02; if (t <= reach && t > best) best = t;
    }
    return best;
  }
  // wide enough to stand on: not a sliver (narrowest across of its bounding box, or of its edges for a skewed one)
  private wide(q: Poly) {
    const w = q as Poly & { wideK?: boolean }; if (w.wideK !== undefined) return w.wideK;
    let ok = Math.min(q.x1 - q.x0, q.z1 - q.z0) >= 1.2;
    if (ok && q.p.length === 8) { const P = q.p, e1 = Math.hypot(P[2] - P[0], P[3] - P[1]), e2 = Math.hypot(P[4] - P[2], P[5] - P[3]); ok = Math.min(e1, e2) >= 1.2; }
    return (w.wideK = ok);
  }

  // push a circle out of everything it overlaps. `y` lets a jump clear low things.
  // returns the push (0,0 if nothing was hit)
  // `walls` skips the small round things (poles, trees, hydrants) and only looks at buildings and boxes
  resolve(p: { x: number; z: number }, r: number, y = 0, walls = false): { hit: boolean; nx: number; nz: number } {
    let hit = false, nx = 0, nz = 0;
    for (let pass = 0; pass < 2; pass++) {
      const k = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL);
      // look at the 3x3 neighborhood
      const ci = Math.floor(p.x / CELL), cj = Math.floor(p.z / CELL);
      void k;
      const seenB = new Set<Box>(), seenC = new Set<Circle>(), seenP = new Set<Poly>();
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
        const c = this.grid.get(i + ',' + j); if (!c) continue;
        for (const b of c.b) {
          if (seenB.has(b) || y > b.h) continue; seenB.add(b);
          const qx = Math.max(b.x0, Math.min(p.x, b.x1)), qz = Math.max(b.z0, Math.min(p.z, b.z1));
          let dx = p.x - qx, dz = p.z - qz;
          const d2 = dx * dx + dz * dz;
          if (d2 >= r * r) continue;
          let d = Math.sqrt(d2);
          if (d < 1e-4) {
            // center is inside the box: push out the nearest side
            const opts = [[p.x - b.x0, -1, 0], [b.x1 - p.x, 1, 0], [p.z - b.z0, 0, -1], [b.z1 - p.z, 0, 1]];
            opts.sort((a, b2) => a[0] - b2[0]);
            dx = opts[0][1]; dz = opts[0][2]; d = 0;
            p.x += dx * (opts[0][0] + r); p.z += dz * (opts[0][0] + r);
          } else { dx /= d; dz /= d; p.x += dx * (r - d); p.z += dz * (r - d); }
          hit = true; nx += dx; nz += dz;
        }
        if (c.p) for (const q of c.p) {
          if (seenP.has(q) || y > q.h) continue; seenP.add(q);
          if (p.x < q.x0 - r || p.x > q.x1 + r || p.z < q.z0 - r || p.z > q.z1 + r) continue;
          // nearest point on the outline, and whether the center is inside
          const P = q.p, n = P.length;
          let best = Infinity, bx = 0, bz = 0, inside = false;
          for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
            const ax = P[j], az = P[j + 1], ex = P[i] - ax, ez = P[i + 1] - az;
            if ((P[i + 1] > p.z) !== (az > p.z) && p.x < ax + ((p.z - az) * ex) / ez) inside = !inside;
            const t = Math.max(0, Math.min(1, ((p.x - ax) * ex + (p.z - az) * ez) / (ex * ex + ez * ez || 1)));
            const cx = ax + ex * t, cz = az + ez * t, d2 = (p.x - cx) ** 2 + (p.z - cz) ** 2;
            if (d2 < best) { best = d2; bx = cx; bz = cz; }
          }
          const d = Math.sqrt(best);
          if (!inside && d >= r) continue;
          let dx = (p.x - bx) / (d || 1), dz = (p.z - bz) / (d || 1);
          if (inside) { dx = -dx; dz = -dz; p.x = bx + dx * r; p.z = bz + dz * r; }
          else { p.x += dx * (r - d); p.z += dz * (r - d); }
          hit = true; nx += dx; nz += dz;
        }
        if (!walls && y < 6) for (const s of c.c) {
          if (seenC.has(s)) continue; seenC.add(s);
          let dx = p.x - s.x, dz = p.z - s.z;
          const rr = r + s.r, d2 = dx * dx + dz * dz;
          if (d2 >= rr * rr) continue;
          const d = Math.sqrt(d2) || 1e-4; dx /= d; dz /= d;
          p.x += dx * (rr - d); p.z += dz * (rr - d);
          hit = true; nx += dx; nz += dz;
        }
      }
    }
    const l = Math.hypot(nx, nz) || 1;
    return { hit, nx: nx / l, nz: nz / l };
  }
  // the first building or box in the way along a segment from (x0, y0, z0) to (x1, y1, z1), padded by `pad`:
  // the fraction along it where it hits, 1 if it's clear. One the line passes over (lower than the line there) is
  // no block. Poles and trees are thin enough to see past. For the camera.
  ray(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, pad = 0): number {
    const dx = x1 - x0, dz = z1 - z0;
    let best = 1;
    const seenB = new Set<Box>(), seenP = new Set<Poly>();
    this.cells(Math.min(x0, x1) - pad, Math.min(z0, z1) - pad, Math.max(x0, x1) + pad, Math.max(z0, z1) + pad, (k) => {
      const c = this.grid.get(k); if (!c) return;
      for (const b of c.b) {
        if (seenB.has(b)) continue; seenB.add(b);
        // slab test against the padded box
        let t0 = 0, t1 = best;
        const ax = b.x0 - pad, bx = b.x1 + pad, az = b.z0 - pad, bz = b.z1 + pad;
        if (Math.abs(dx) < 1e-9) { if (x0 < ax || x0 > bx) continue; } else { let u = (ax - x0) / dx, v = (bx - x0) / dx; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); }
        if (Math.abs(dz) < 1e-9) { if (z0 < az || z0 > bz) continue; } else { let u = (az - z0) / dz, v = (bz - z0) / dz; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); }
        if (t0 > t1 || t0 >= best) continue;
        if (y0 + (y1 - y0) * t0 > b.h) continue;
        best = t0;
      }
      if (c.p) for (const q of c.p) {
        if (seenP.has(q)) continue; seenP.add(q);
        if (Math.max(x0, x1) < q.x0 - pad || Math.min(x0, x1) > q.x1 + pad || Math.max(z0, z1) < q.z0 - pad || Math.min(z0, z1) > q.z1 + pad) continue;
        const P = q.p, n = P.length;
        for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
          // segment against each edge, the edge pushed out by `pad` along its normal (either side works for a camera)
          const ax = P[j], az = P[j + 1], ex = P[i] - ax, ez = P[i + 1] - az, el = Math.hypot(ex, ez) || 1;
          for (const sd of pad ? [-1, 1] : [0]) {
            const ox = ax - (ez / el) * pad * sd, oz = az + (ex / el) * pad * sd;
            const den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
            const t = ((ox - x0) * ez - (oz - z0) * ex) / den, u = ((ox - x0) * dz - (oz - z0) * dx) / den;
            if (t < 0 || t >= best || u < -pad / el || u > 1 + pad / el) continue;
            if (y0 + (y1 - y0) * t > q.h) continue;
            best = t;
          }
        }
      }
    });
    return best;
  }
  // does a circle here touch a building or box (not the poles and trees)
  inWall(x: number, z: number, r: number) { return this.resolve({ x, z }, r, 0, true).hit; }
}
