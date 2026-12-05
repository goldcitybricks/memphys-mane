// The shared registry for everything you find or finish out in the open world: Vinyl Records, Aquifer Cards,
// historical markers, murals, Splashgates, stunt jumps, MAYHEM. Entries are plain data (no state; state is in the save,
// see state.ts). A Grid buckets them in 200 m cells so a frame only looks at the few cells around Mane.

export type Category = 'vinyl' | 'card' | 'marker' | 'mural' | 'gate' | 'jump' | 'mayhem' | 'merchant';
export interface Source { org: string; url: string; date?: string; status: 'verified' | 'needs-check' }
export interface Entry {
  id: string; // unique and permanent (saved): V001, C017, H012, G04, J05, MY03
  cat: Category;
  name: string;
  desc?: string;
  x: number; z: number; y?: number; // meters on the real map (x east, z south); y above the ground
  district: string;
  asset: string; // which shared model draws it
  radius: number; // how close Mane (on foot) has to get; vehicles get a little more
  collect: 'touch' | 'interact' | 'trigger';
  reward: { cash?: number; knowledge?: number; unlock?: string };
  respawn: 'never' | 'repeatable';
  requires?: string[]; // unlocks or finds needed first
  deps?: string[]; // gameplay it needs (boat, rc, ...)
  status: 'live' | 'planned' | 'deferred'; // planned/deferred stay out of the achievable completion
  sources?: Source[];
  meta?: Record<string, string | number>;
}

const CELL = 200;
export class Grid<T extends { x: number; z: number }> {
  private cells = new Map<number, T[]>();
  constructor(readonly items: T[]) { for (const it of items) this.add(it); }
  private key(cx: number, cz: number) { return (cx + 1000) * 4096 + (cz + 1000); }
  add(it: T) { const k = this.key(Math.floor(it.x / CELL), Math.floor(it.z / CELL)); (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(it); }
  // every item within r meters of (x, z)
  near(x: number, z: number, r: number, out: T[] = []) {
    out.length = 0;
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const c = this.cells.get(this.key(cx, cz)); if (!c) continue;
      for (const it of c) if ((it.x - x) ** 2 + (it.z - z) ** 2 <= r * r) out.push(it);
    }
    return out;
  }
}

// registry checks for the ?dev tools: duplicate IDs and the same spot used twice
export function duplicates(entries: Entry[]) {
  const seen = new Set<string>(), dup: string[] = [];
  for (const e of entries) { if (seen.has(e.id)) dup.push(e.id); seen.add(e.id); }
  return dup;
}
