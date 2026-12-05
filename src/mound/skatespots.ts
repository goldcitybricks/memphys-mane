// Everything the board can grind, and the skate parks with timed Skate Jam sessions. Data only (no three.js), so a
// landmark module (Tobey Skate Park, Al Town DIY) and the street furniture can tag their edges here cheaply.
//
// Heights are in the board's frame: meters above the ground the board rolls on at that spot (main.ts groundAt, the
// same numbers the skate plaza, the stunt ramps and the raised floors use). A dug-in bowl's floor is below 0.
//
//   addEdges([{ ax, az, bx, bz, h, kind: 'rail' }])           // any rail, ledge, coping, bench seat, anywhere
//   addEdges([{ ax, az, bx, bz, h: 1.6, hb: 0.4, kind: 'rail' }]) // a handrail down a stair set: h at a, hb at b
//   addPark({ id: 'tobey', name: 'TOBEY SKATE PARK', x, z, r, start: { x, z, yaw }, gaps: [...] })
//   addPark({ ..., ground: (x, z) => y | null })               // a park's own riding surface (bowls), null = not mine

export type EdgeKind = 'rail' | 'ledge' | 'coping' | 'bench' | 'curb';
export interface Edge {
  ax: number; az: number; bx: number; bz: number;
  h: number; hb?: number; // height at a, and at b when it slopes (handrails); hb defaults to h
  kind: EdgeKind;
  name?: string; // shown in the trick line for a named piece ("THE WAVE"), optional
  gone?: () => boolean; // knocked over (a bench a car ran down): no longer grindable
}
// a named gap: take off inside `from`, land (or lock onto a grind) inside `to` without touching down between
export type Box = [x0: number, z0: number, x1: number, z1: number];
export interface Gap { name: string; pts: number; from: Box; to: Box }
export interface ParkGoal { kind: 'score' | 'combo' | 'grind' | 'manual' | 'air' | 'gap' | 'tricks' | 'caps' | 'special'; n: number; text: string; gap?: string }
export interface Park {
  id: string; name: string;
  x: number; z: number; r: number; // the park's area: a session keeps running while you're inside it (and a bit)
  start: { x: number; z: number; yaw: number }; // the session marker, where the board drops in
  gaps?: Gap[];
  goals?: ParkGoal[]; // left out: a standard set scaled for the park (skatejam.ts goalsFor)
  caps?: { x: number; z: number; y: number }[]; // the five MEMPHYS caps to grab in a session; left out: placed over its edges
  ground?: (x: number, z: number) => number | null;
  time?: number; // session seconds, default 120
}

// ---- edges, in 20 m cells so a falling board only checks the few near it
const CELL = 20;
const cells = new Map<string, Edge[]>();
const ck = (i: number, j: number) => `${i},${j}`;
export function addEdges(list: Edge[]) {
  for (const e of list) {
    const i0 = Math.floor(Math.min(e.ax, e.bx) / CELL), i1 = Math.floor(Math.max(e.ax, e.bx) / CELL);
    const j0 = Math.floor(Math.min(e.az, e.bz) / CELL), j1 = Math.floor(Math.max(e.az, e.bz) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = ck(i, j); let c = cells.get(k); if (!c) cells.set(k, (c = []));
      if (!c.includes(e)) c.push(e);
    }
  }
}
export function removeEdges(list: Edge[]) { for (const c of cells.values()) for (const e of list) { const i = c.indexOf(e); if (i >= 0) c.splice(i, 1); } }
// the edges within reach of (x, z): this cell and its neighbors
export function edgesNear(x: number, z: number, out: Edge[] = []) {
  out.length = 0;
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = cells.get(ck(i + a, j + b)); if (c) for (const e of c) if (!out.includes(e)) out.push(e); }
  return out;
}
export const edgeH = (e: Edge, u: number) => e.h + ((e.hb ?? e.h) - e.h) * u;

// ---- parks
export const PARKS: Park[] = [];
export function addPark(p: Park) {
  const i = PARKS.findIndex((q) => q.id === p.id);
  if (i >= 0) PARKS[i] = p; else PARKS.push(p);
}
export const parkAt = (x: number, z: number, grow = 0) => PARKS.find((p) => Math.hypot(x - p.x, z - p.z) < p.r + grow) ?? null;
// a park's own riding surface here, or null (then the board rides main.ts groundAt)
export function parkGround(x: number, z: number): number | null {
  for (const p of PARKS) if (p.ground && Math.hypot(x - p.x, z - p.z) < p.r + 4) { const y = p.ground(x, z); if (y !== null) return y; }
  return null;
}
export const inBox = (b: Box, x: number, z: number) => x >= Math.min(b[0], b[2]) && x <= Math.max(b[0], b[2]) && z >= Math.min(b[1], b[3]) && z <= Math.max(b[1], b[3]);
