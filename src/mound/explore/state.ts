// The exploration save: one versioned block (`ex`) inside the open world's save (memphys-mane:v1:mound).
// Every unique find is an ID in a list; every one-time reward is a key in `claimed`. A reward is paid only by
// `claim()`, which records the key first, so reloading, dying, getting busted, re-entering a zone, swapping rides
// or restarting can never pay it twice. Nothing here is ever removed: cash is the only thing BUSTED and
// DEHYDRATED touch, and that lives outside this block.

export const EX_VERSION = 1;

import { track } from '../analytics';
// readable names for the analytics `found` event
const CAT_NAME: Record<string, string> = { V: 'vinyl', C: 'card', H: 'marker', MU: 'mural', G: 'splashgate', J: 'stunt_jump', MY: 'mayhem' };
export type Cat = 'V' | 'C' | 'H' | 'MU' | 'G' | 'J' | 'MY';
export interface ExSave {
  v: number;
  found: Record<Cat, string[]>; // unique discoveries / completions, in the order they happened
  at: Record<string, number>; // when each was first found (ms since 1970)
  claimed: string[]; // one-time rewards already paid
  unlocks: string[]; // permanent unlocks (rewards that switch something on)
  ach: string[]; // achievements
  money: Record<string, number>; // cash earned per system
  migrated?: { cans: number }; // Golden Cans carried over into Vinyl Records (once)
  cards?: import('./cards').CardBook; // Aquifer Cards: copies owned, shop shelves and the transaction counts
  jumps?: import('./jumps').JumpStats; // Unique Stunt Jumps: tries, fails, best distance per jump
  mayhem?: import('./mayhem').MayhemStats; // MAYHEM: tries and personal bests per challenge, which arena each is at
}

export interface HostSave { cans: number[]; cash: number; earned: number; ex?: ExSave }

const blank = (): ExSave => ({ v: EX_VERSION, found: { V: [], C: [], H: [], MU: [], G: [], J: [], MY: [] }, at: {}, claimed: [], unlocks: [], ach: [], money: {} });

export const vinylId = (n: number) => `V${String(n).padStart(3, '0')}`;

// the exploration block of a save, made (and old saves carried over) the first time
export function exOf(save: HostSave, vinylCount: number): ExSave {
  const had = save.ex;
  const ex: ExSave = { ...blank(), ...(had ?? {}) };
  ex.found = { ...blank().found, ...(had?.found ?? {}) };
  for (const k of Object.keys(ex.found) as Cat[]) ex.found[k] = [...new Set(ex.found[k])];
  ex.claimed = [...new Set(ex.claimed)]; ex.unlocks = [...new Set(ex.unlocks)]; ex.ach = [...new Set(ex.ach)];
  // Golden Cans -> Vinyl Records: can i becomes record i + 1; the 100th can takes the first record still out there.
  // Progress carries over one for one (up to 99); no cash is paid for them (the cans never paid any)
  if (!ex.migrated) {
    const got = new Set(ex.found.V);
    const cans = [...new Set(save.cans ?? [])].filter((i) => Number.isInteger(i) && i >= 0).sort((a, b) => a - b);
    let moved = 0;
    for (const i of cans) {
      let id = i < vinylCount ? vinylId(i + 1) : '';
      if (!id || got.has(id)) { let n = 1; while (n <= vinylCount && got.has(vinylId(n))) n++; id = n <= vinylCount ? vinylId(n) : ''; }
      if (!id) continue;
      got.add(id); ex.found.V.push(id); moved++;
    }
    ex.migrated = { cans: moved };
  }
  ex.v = EX_VERSION;
  save.ex = ex;
  return ex;
}

// a unique find: true the first time (and records when)
export function mark(ex: ExSave, cat: Cat, id: string) {
  if (ex.found[cat].includes(id)) return false;
  ex.found[cat].push(id); ex.at[id] = Date.now(); track('found', { cat: CAT_NAME[cat] ?? cat, id, total: ex.found[cat].length });
  return true;
}
// a one-time reward: true only the first time this key is claimed
export function claim(ex: ExSave, key: string) {
  if (ex.claimed.includes(key)) return false;
  ex.claimed.push(key);
  return true;
}
export function unlock(ex: ExSave, key: string) { if (!ex.unlocks.includes(key)) ex.unlocks.push(key); }
export function achieve(ex: ExSave, key: string) { if (ex.ach.includes(key)) return false; ex.ach.push(key); return true; }
export function addMoney(ex: ExSave, cat: string, n: number) { ex.money[cat] = (ex.money[cat] ?? 0) + n; }
