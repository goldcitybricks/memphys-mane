// The open world's exploration layer: one object, one step() a frame, for every collectible and challenge system.
// main.ts builds it with a few hooks (where Mane is, how to pay him, what a milestone does) and calls step().
// Systems: Vinyl Records (vinyl.ts), Aquifer Cards + Knowledge + GamesOver (cards.ts, cardfacts.ts, ui.ts),
// historical markers + MEMPHIS HISTORY JOURNAL (markers.ts), the MEMPHIS MURAL MAP (murals.ts, muralart.ts), 36 Unique Stunt Jumps (jumps.ts; the ramps and the
// flight are main.ts's driving code, which calls jumpTry/jumpLand), MAYHEM (mayhem.ts data + icons, mayhemrun.ts
// one run; main.ts passes punches, water and soaks in through mayhemMelee/mayhemWet/mayhemSoak), 8 Splashgates
// (splashgates.ts sites + destination menu; main.ts draws the portals and moves you, calling gateFound/openGates).
// The save block and the reward ledger are in state.ts.
import * as THREE from 'three';
import { Sound } from '../sound';
import { makeBeam, makeTag } from '../models';
import { Grid, duplicates, type Entry } from './registry';
import { achieve, addMoney, claim, exOf, mark, unlock, type ExSave, type HostSave } from './state';
import { VINYL, VINYL_TIERS, VinylField } from './vinyl';
import { CARDS, CARD_ECON, CARD_ENTRIES, CardField, KNOW_TIERS, MERCHANTS, RARITIES, cardNo, emptyBook, knowledge, rankOf, restock, type CardBook, type Merchant } from './cards';
import { RARITY } from './cardfacts';
import { CardUI } from './ui';
import { HERO_MARKERS, PLACED_MARKERS, JournalUI, MARKERS, MARKER_CASH, MarkerField } from './markers';
import { MURALS, MURALS_ON, MURAL_ALL, MURAL_CASH, MuralField, MuralUI } from './murals';
export { MURALS_ON } from './murals';
import { BoltField, LIVE, MAYHEM, MAYHEM_ALL, MAYHEM_ENTRIES, MAYHEM_STEP, emptyMayhemStats, type MayhemStats } from './mayhem';
import { MayhemRun } from './mayhemrun';
import { GATE_SITES, gateMenu } from './splashgates';
import type { WetHit } from '../blasters';
import { JUMPS, JUMP_ALL, emptyJumpStats, judge, jumpPay, type JumpStats } from './jumps';

export interface ExHost {
  scene: THREE.Scene;
  save: HostSave;
  write(): void;
  // where Mane (or whatever he's riding) is, and how high off the ground
  actor(): { x: number; z: number; h: number; mode: 'foot' | 'car' | 'board' };
  resolve(p: { x: number; z: number }, r: number): void;
  sidewalk(x: number, z: number): { x: number; z: number };
  water?(x: number, z: number): boolean;
  // a spot standing in a roadway gets the nearest sidewalk spot and the heading that faces the street (null: not in a road)
  offRoad?(x: number, z: number): { x: number; z: number; yaw: number } | null;
  solid?(x: number, z: number, r: number): void; // a small solid post Mane can't walk through
  pay(n: number): void;
  spend(n: number): boolean;
  tier(at: number, fresh: boolean): void;
  knowTier(unlock: string | undefined, fresh: boolean): void;
  unlocked?(u: string, fresh: boolean): void; // a permanent unlock switched on (exclusive rides)
  // MAYHEM: what Mane is riding, hurting him, whether he's down (busted / dehydrated), lending a blaster for a run
  // (null puts things back), the harbor water for River Ruckus, and the HUD box
  ride?(): { kind: 'foot' | 'car' | 'boat' | 'board'; v: number };
  hurt?(n: number): void;
  down?(): boolean;
  lend?(b: number | null): void;
  harbor?(): { x: number; z: number }[];
  mayhemHud?(html: string | null): void;
  teleport(x: number, z: number): void;
  changed(): void; // a count on the HUD moved
  openPanel(): HTMLElement; // pauses and shows the menu's exploration page
}

type Spot = Entry & { i: number; y: number };

export type MapCat = 'PLACES' | 'VINYL' | 'CARDS' | 'MARKERS' | 'MURALS' | 'JUMPS' | 'MAYHEM' | 'GATES';
export const MAP_CATS: [MapCat, string][] = [['PLACES', 'PLACES'], ['MAYHEM', 'MAYHEM'], ['JUMPS', 'STUNT JUMPS'], ['GATES', 'SPLASHGATES'], ['MARKERS', 'MARKERS'], ...(MURALS_ON ? [['MURALS', 'MURALS'] as [MapCat, string]] : []), ['CARDS', 'CARDS'], ['VINYL', 'VINYL FOUND']];

export class Explore {
  readonly ex: ExSave;
  readonly vinyl: Spot[];
  readonly cards: Spot[];
  readonly markers: (Spot & { yaw: number })[];
  private mGrid: Grid<Spot>; private journal: JournalUI | null = null;
  readonly curbed = new Set<string>(); // markers whose map point was in a street, moved to the sidewalk
  readonly murals: (Spot & { yaw: number })[];
  private muGrid: Grid<Spot & { yaw: number }>; private muField: MuralField | null = null; private muUI: MuralUI | null = null; private muT = 0;
  readonly mayhemSpots: { a: { x: number; z: number }; b: { x: number; z: number } }[];
  private bolts: BoltField; run: MayhemRun | null = null; private mayCool = 0; private maySaid = 0; private mayHere = -1;
  readonly merchants: (Merchant & { mx: number; mz: number })[];
  private vGrid: Grid<Spot>; private cGrid: Grid<Spot>;
  private vField: VinylField; private cField: CardField;
  private vGot = new Set<string>(); private cGot = new Set<string>();
  private near: Spot[] = [];
  private t = 0;
  private queue: { big: string; small: string; color: string; ms: number }[] = [];
  private noteT = 0;
  private el = document.getElementById('exNote');
  private ui: CardUI | null = null;

  constructor(private host: ExHost) {
    this.ex = exOf(host.save, VINYL.length);
    this.ex.cards = { ...emptyBook(), ...(this.ex.cards ?? {}) };
    this.ex.jumps = { ...emptyJumpStats(), ...(this.ex.jumps ?? {}) };
    this.ex.mayhem = { ...emptyMayhemStats(), ...(this.ex.mayhem ?? {}) };
    // MAYHEM arenas: primary and secondary for each; River Ruckus on the harbor water off the launch
    // (River Ruckus moves onto the launch's harbor water on the first frame, once main.ts has built the launch)
    this.mayhemSpots = MAYHEM_ENTRIES.map((e) => {
      const [bx, bz] = String(e.meta!.alt).split(',').map(Number);
      const a = { x: e.x, z: e.z }, b = { x: bx, z: bz }; host.resolve(a, 1); host.resolve(b, 1);
      return { a, b };
    });
    this.bolts = new BoltField(MAYHEM.length);
    host.scene.add(this.bolts.root);
    // each record nudged clear of any wall the city put on its spot
    this.vinyl = VINYL.map((e, i) => { const p = { x: e.x, z: e.z }; host.resolve(p, 0.8); return { ...e, x: p.x, z: p.z, i, y: 0 }; });
    this.vGrid = new Grid(this.vinyl);
    for (const id of this.ex.found.V) this.vGot.add(id);
    // milestones already reached by carried-over Golden Cans count as claimed (their unlocks still switch on in
    // main.ts; their cash is never paid for cans)
    for (const at of VINYL_TIERS) if (this.ex.found.V.length >= at) claim(this.ex, `vinyl:tier${at}`);
    this.vField = new VinylField(this.vinyl);
    host.scene.add(this.vField.root);
    // cards: on the sidewalk by the place each one is about
    this.cards = CARD_ENTRIES.map((e, i) => { const p = host.sidewalk(e.x, e.z); host.resolve(p, 0.8); return { ...e, x: p.x, z: p.z, i, y: 0 }; });
    this.cGrid = new Grid(this.cards);
    for (const id of this.ex.found.C) this.cGot.add(id);
    this.cField = new CardField(this.cards);
    host.scene.add(this.cField.root);
    // merchants: a beam and a sign out front
    this.merchants = MERCHANTS.map((m) => { const p = host.sidewalk(m.x, m.z); host.resolve(p, 0.6); return { ...m, mx: p.x, mz: p.z }; });
    for (const m of this.merchants) {
      const b = makeBeam('#e84b56'); b.scale.set(0.5, 0.25, 0.5); b.position.set(m.mx, 0, m.mz); host.scene.add(b);
      const t = makeTag(`${m.name} · CARDS`, '#ff9aa2'); t.position.set(m.mx, 2.9, m.mz); host.scene.add(t);
    }
    // historical markers: on their real spot; one the map puts in the river goes to the nearest walk. Each faces
    // the walk it stands by
    this.markers = MARKERS.map((e, i) => {
      // one a landmark models itself (the Dr. King slab at the Lorraine) stands where the landmark put it
      const hero = HERO_MARKERS[e.meta!.db as number];
      if (hero) return { ...e, x: hero.x, z: hero.z, i, y: 0, yaw: hero.yaw };
      const placed = PLACED_MARKERS[e.meta!.db as number];
      if (placed) return { ...e, x: placed.x, z: placed.z, i, y: 0, yaw: placed.yaw };
      const w = this.onWalk(e.x, e.z);
      if (w.curbed) this.curbed.add(e.id);
      return { ...e, x: w.x, z: w.z, i, y: 0, yaw: w.yaw };
    });
    // two markers on one spot (the map has a few pairs half a meter apart) stand side by side along the walk
    for (let a = 0; a < this.markers.length; a++) for (let b = 0; b < a; b++) {
      const m = this.markers[a], o = this.markers[b];
      if (HERO_MARKERS[m.meta!.db as number] || (m.x - o.x) ** 2 + (m.z - o.z) ** 2 >= 1.2 ** 2) continue;
      const ax = Math.cos(o.yaw), az = -Math.sin(o.yaw);
      for (const k of [1.3, -1.3, 2.6, -2.6]) { const q = { x: o.x + ax * k, z: o.z + az * k }; host.resolve(q, 0.4); if (!host.offRoad?.(q.x, q.z) && this.markers.every((n, c) => c === a || (n.x - q.x) ** 2 + (n.z - q.z) ** 2 >= 1.2 ** 2)) { m.x = q.x; m.z = q.z; m.yaw = o.yaw; break; } }
    }
    this.mGrid = new Grid(this.markers);
    const drawn = this.markers.filter((m) => !HERO_MARKERS[m.meta!.db as number]);
    host.scene.add(new MarkerField(drawn.map((m) => ({ x: m.x, z: m.z, tpl: m.meta!.tpl as string, yaw: m.yaw }))).root);
    // solid: Mane walks round a marker's post, he doesn't walk through it
    for (const m of drawn) host.solid?.(m.x, m.z, m.meta!.tpl === 'riverwalk' ? 0.4 : 0.22);
    // murals: on the walk by their real spot, facing the street, backed up to the building line; two on one corner
    // stand side by side along the walk
    this.murals = MURALS.map((e, i) => {
      const w = this.onWalk(e.x, e.z), nx = Math.sin(w.yaw), nz = Math.cos(w.yaw);
      let p = { x: w.x, z: w.z };
      if (e.meta!.kind === 'wall') for (const d of [1.6, 1.2, 0.8, 0.4]) {
        const q = { x: w.x - nx * d, z: w.z - nz * d }, r = { ...q }; host.resolve(r, 0.3);
        if (Math.hypot(r.x - q.x, r.z - q.z) < 0.01 && !host.water?.(q.x, q.z)) { p = q; break; }
      }
      // its face needs room to stand in front: if a building is there it was facing the wrong way, and if it's tight
      // both ways it moves along the walk
      const free = (x: number, z: number, yaw: number) => { const q = { x: x + Math.sin(yaw) * 0.9, z: z + Math.cos(yaw) * 0.9 }, r = { ...q }; host.resolve(r, 0.3); return Math.hypot(r.x - q.x, r.z - q.z) < 0.05 && !host.water?.(q.x, q.z); };
      let yaw = w.yaw;
      if (!free(p.x, p.z, yaw)) {
        if (free(p.x, p.z, yaw + Math.PI)) yaw += Math.PI;
        else for (const k of [3, -3, 6, -6, 9, -9]) {
          const q = { x: p.x + Math.cos(yaw) * k, z: p.z - Math.sin(yaw) * k }; host.resolve(q, 0.3);
          if (!host.offRoad?.(q.x, q.z) && free(q.x, q.z, yaw)) { p = q; break; }
        }
      }
      return { ...e, x: p.x, z: p.z, i, y: 0, yaw };
    });
    const wide = (m: Entry) => (m.meta!.kind === 'wall' ? 5.6 : 1.4);
    for (let a = 0; a < this.murals.length; a++) for (let b = 0; b < a; b++) {
      const m = this.murals[a], o = this.murals[b], need = (wide(m) + wide(o)) / 2 + 0.4;
      if ((m.x - o.x) ** 2 + (m.z - o.z) ** 2 >= need ** 2) continue;
      const ax = Math.cos(o.yaw), az = -Math.sin(o.yaw);
      for (const k of [need, -need, need * 2, -need * 2, need * 3, -need * 3]) {
        const q = { x: o.x + ax * k, z: o.z + az * k }; host.resolve(q, 0.3);
        if (!host.offRoad?.(q.x, q.z) && this.murals.every((n, c) => c === a || (n.x - q.x) ** 2 + (n.z - q.z) ** 2 >= ((wide(m) + wide(n)) / 2 + 0.4) ** 2)) { m.x = q.x; m.z = q.z; m.yaw = o.yaw; break; }
      }
    }
    this.muGrid = new Grid(this.murals);
    if (this.murals.length) { this.muField = new MuralField(this.murals.map((m) => ({ e: m, x: m.x, z: m.z, yaw: m.yaw }))); host.scene.add(this.muField.root); }
    // solid: a wall is a row of posts Mane can't walk through, a box or a sign one
    for (const m of this.murals) {
      const ax = Math.cos(m.yaw), az = -Math.sin(m.yaw);
      if (m.meta!.kind === 'wall') for (let k = -2.4; k <= 2.41; k += 0.8) host.solid?.(m.x + ax * k, m.z + az * k, 0.3);
      else host.solid?.(m.x, m.z, m.meta!.kind === 'box' ? 0.45 : 0.12);
    }
    // Knowledge milestones re-apply their unlocks every load (cash only the first time, through claim)
    for (const k of KNOW_TIERS) if (knowledge(this.ex.found.C.length) >= k.at) { claim(this.ex, `know:${k.at}`); host.knowTier(k.unlock, false); }
    host.write();
  }

  // a spot on the walk by the street: one the map puts in the river goes to the nearest walk, one in a roadway to the
  // nearest sidewalk facing the street, clear of walls (markers and murals)
  private onWalk(x0: number, z0: number) {
    const host = this.host;
    let curbed = false;
    let p = { x: x0, z: z0 };
    if (host.water?.(p.x, p.z)) p = host.sidewalk(p.x, p.z);
    host.resolve(p, 0.4);
    const q = { ...p }; host.resolve(q, 0.3);
    if (host.water?.(p.x, p.z) || Math.hypot(q.x - p.x, q.z - p.z) > 0.01) { p = host.sidewalk(x0, z0); host.resolve(p, 0.4); }
    // the river's edge on the game map sits a little east of the real bank: walk inland to dry ground
    if (host.water?.(p.x, p.z)) { for (let k = 0; k < 200 && host.water(p.x, p.z); k++) p.x += 2; p.x += 3; host.resolve(p, 0.4); }
    const w = host.sidewalk(p.x, p.z);
    let yaw = (w.x - p.x) ** 2 + (w.z - p.z) ** 2 > 0.04 ? Math.atan2(w.x - p.x, w.z - p.z) : 0;
    // never in the street: one whose map point is on the pavement goes to the nearest sidewalk, facing the street
    const o = host.offRoad?.(p.x, p.z);
    if (o) {
      curbed = true; yaw = o.yaw;
      // clear of a wall at the back of the walk too; if a building sits right on the walk there and pushes it back
      // out into the street, try further along the walk, a few meters at a time each way
      const ax = Math.cos(o.yaw), az = -Math.sin(o.yaw);
      for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12, 16, -16, 20, -20]) {
        const c = host.offRoad!(o.x + ax * d, o.z + az * d) ?? { x: o.x + ax * d, z: o.z + az * d, yaw: o.yaw };
        const q = { x: c.x, z: c.z }; host.resolve(q, 0.4);
        if (!host.offRoad!(q.x, q.z) && !host.water?.(q.x, q.z)) { p = q; yaw = c.yaw; break; }
      }
    }
    return { x: p.x, z: p.z, yaw, curbed };
  }

  get vinylCount() { return this.ex.found.V.length; }
  get cardCount() { return this.ex.found.C.length; }
  get markerCount() { return this.ex.found.H.length; }
  get muralCount() { return this.ex.found.MU.filter((id) => this.murals.some((m) => m.id === id)).length; }
  get mayhemStats() { return this.ex.mayhem as MayhemStats; }
  get mayhemCount() { return this.ex.found.MY.length; }
  get mayhemOn() { return !!this.run; }
  get gateCount() { return this.ex.found.G.length; }
  gateKnown(id: string) { return this.ex.found.G.includes(id); }
  // a Splashgate seen for the first time: discovered for good, and a fast-travel destination from then on
  gateFound(id: string) {
    if (!mark(this.ex, 'G', id)) return false;
    const g = GATE_SITES.find((q) => q.id === id)!, n = this.ex.found.G.length;
    Sound.jingle('card', 0.4);
    this.notify('SPLASHGATE DISCOVERED', `${g.name} · ${n}/${GATE_SITES.length}${n > 1 ? ' · STEP IN TO TRAVEL' : ' · FIND ANOTHER TO TRAVEL'}`, '#7fe6ff', 2800);
    this.host.write(); this.host.changed();
    return true;
  }
  openGates(here: number, from: { x: number; z: number }, hot: boolean, pick: (i: number) => void) {
    gateMenu(this.host.openPanel(), here, new Set(this.ex.found.G), from, hot, pick);
  }
  get mayhemLive() { return LIVE.length; }
  // where challenge i's bolt is now (it moves to the other arena after a failed run, where that's on)
  boltAt(i: number) { const s = this.mayhemSpots[i]; return this.ex.mayhem?.at[MAYHEM[i].id] ? s.b : s.a; }

  // ---------- MAYHEM
  private harborSet = false;
  private mayhemStep(dt: number, a: { x: number; z: number; mode: string }) {
    if (!this.harborSet) {
      this.harborSet = true;
      const hb = this.host.harbor?.() ?? [], i = MAYHEM.findIndex((m) => m.id === 'MY11');
      if (hb.length > 1) this.mayhemSpots[i] = { a: hb[0], b: hb[hb.length - 1] };
    }
    this.mayCool -= dt;
    if (this.run) {
      this.run.step(dt);
      if (this.run.done) this.endMayhem();
    } else if (this.mayCool <= 0) {
      for (let i = 0; i < MAYHEM.length; i++) {
        const m = MAYHEM[i]; if (m.status !== 'live') continue;
        const p = this.boltAt(i), r = m.ride === 'foot' ? 2.5 : 6, d2 = (p.x - a.x) ** 2 + (p.z - a.z) ** 2;
        // a bolt you just finished re-arms only once you step away from it
        if (i === this.mayHere) { if (d2 > (r + 4) ** 2) this.mayHere = -1; continue; }
        if (d2 > r * r) continue;
        const ride = this.host.ride?.().kind ?? 'foot';
        const ok = m.ride === 'foot' ? ride === 'foot' || ride === 'board' : ride === m.ride;
        if (ok) { this.startMayhem(i); break; }
        if (this.t > this.maySaid) { this.maySaid = this.t + 6; this.notify(m.name, m.ride === 'foot' ? 'THIS ONE IS ON FOOT' : `BRING A ${m.ride.toUpperCase()}`, '#ff6a5a', 1800); }
      }
    }
    const t = this.t;
    this.bolts.update(t, (i) => { const p = this.boltAt(i); return !this.run && MAYHEM[i].status === 'live' && (p.x - a.x) ** 2 + (p.z - a.z) ** 2 < 220 * 220 ? p : null; });
  }
  startMayhem(i: number) {
    if (this.run) return false;
    const m = MAYHEM[i], p = this.boltAt(i);
    const st = this.mayhemStats; st.tries[m.id] = (st.tries[m.id] ?? 0) + 1;
    if (m.blaster !== undefined) this.host.lend?.(m.blaster);
    this.run = new MayhemRun(m, p.x, p.z, {
      scene: this.host.scene, actor: () => this.host.actor(), ride: () => this.host.ride?.() ?? { kind: this.host.actor().mode === 'car' ? 'car' : 'foot', v: 0 },
      resolve: (q, r) => this.host.resolve(q, r), water: this.host.water, hurt: (n) => this.host.hurt?.(n), down: () => this.host.down?.() ?? false,
      hud: (h) => this.host.mayhemHud?.(h),
    });
    Sound.jingle('mayhem', 0.7);
    this.notify(`MAYHEM! ${m.name}`, m.goal, '#ff4a3a', 2600);
    this.host.write();
    return true;
  }
  stopMayhem(why = 'CALLED OFF') { this.run?.lose(why); if (this.run) this.endMayhem(); }
  private endMayhem() {
    const r = this.run!; this.run = null;
    const m = r.ch, st = this.mayhemStats;
    r.dispose();
    if (m.blaster !== undefined) this.host.lend?.(null);
    this.mayCool = m.cooldown;
    this.mayHere = MAYHEM.indexOf(m);
    if (r.done !== 'won') {
      st.fails++;
      if (m.relocate) st.at[m.id] = st.at[m.id] ? 0 : 1;
      Sound.jingle('fail', 0.6);
      this.notify('MAYHEM FAILED', `${m.name} · ${r.why}${m.relocate ? ' · IT MOVED' : ''}`, '#ff6a5a', 3000);
      this.host.write();
      return;
    }
    const score = Math.max(0, Math.round(r.ch.stages.some((s) => s.survive) ? r.kills : r.t));
    st.best[m.id] = Math.max(st.best[m.id] ?? 0, score);
    st.at[m.id] = 0;
    const fresh = mark(this.ex, 'MY', m.id);
    let paid = 0;
    const n = this.ex.found.MY.length;
    if (fresh && claim(this.ex, `mayhem:${m.id}`)) { paid = MAYHEM_STEP * n; this.host.pay(paid); addMoney(this.ex, 'mayhem', paid); }
    Sound.jingle('mayhem', 0.8);
    this.notify('MAYHEM COMPLETED!', `${m.name} · ${n}/${MAYHEM.length}${paid ? ` · +$${paid.toLocaleString()}` : ` · BEST ${st.best[m.id]}`}`, '#ff9a3a', 3400);
    if (n >= MAYHEM.length && claim(this.ex, 'mayhem:all')) {
      this.host.pay(MAYHEM_ALL); addMoney(this.ex, 'mayhem', MAYHEM_ALL); achieve(this.ex, 'MAXIMUM MAYHEM');
      this.notify('MAXIMUM MAYHEM', `ALL ${MAYHEM.length} · +$${MAYHEM_ALL.toLocaleString()}`, '#ffd84a', 4200);
    }
    this.host.write(); this.host.changed();
  }
  mayhemMelee(x: number, z: number, yaw: number, reach: number) { return !!this.run?.melee(x, z, yaw, reach); }
  mayhemWet(h: WetHit) { return !!this.run?.wet(h); }
  mayhemSoak(p: object) { this.run?.soak(p); }
  get jumpCount() { return this.ex.found.J.length; }
  get jumpStats() { return this.ex.jumps as JumpStats; }
  jumpDone(i: number) { return this.ex.found.J.includes(JUMPS[i].id); }

  // ---------- Unique Stunt Jumps: the car just left jump i's ramp
  jumpTry(i: number) {
    if (!JUMPS[i]) return;
    this.jumpStats.tries++;
    if (!this.jumpDone(i)) this.notify('UNIQUE STUNT JUMP', JUMPS[i].name, '#ff9a3a', 1600);
  }
  // ...and came down. Returns a line for the landing toast (or '' if the jump was already done and nothing changed)
  jumpLand(i: number, dist: number, air: number, height = 0) {
    const e = JUMPS[i]; if (!e) return '';
    const st = this.jumpStats;
    st.best[e.id] = Math.max(st.best[e.id] ?? 0, Math.round(dist));
    st.bestAir = Math.max(st.bestAir, +air.toFixed(1)); st.bestDist = Math.max(st.bestDist, Math.round(dist)); st.bestHeight = Math.max(st.bestHeight ?? 0, +height.toFixed(1));
    const j = judge(i, dist, air);
    if (!j.ok) {
      if (this.jumpDone(i)) { this.host.write(); return ''; }
      st.fails++; this.host.write();
      Sound.jingle('fail', 0.5);
      this.notify('STUNT FAILED', `${e.name} · ${j.why}`, '#ff6a5a', 2400);
      return `UNIQUE JUMP MISSED: ${j.why}`;
    }
    st.landed = (st.landed ?? 0) + 1;
    if (!mark(this.ex, 'J', e.id)) { this.host.write(); return ''; }
    const n = this.ex.found.J.length;
    let paid = 0;
    if (claim(this.ex, `jump:${e.id}`)) { paid = jumpPay(n); this.host.pay(paid); addMoney(this.ex, 'jumps', paid); }
    Sound.jingle('stunt', 0.7);
    this.notify('UNIQUE STUNT JUMP COMPLETED!', `${e.name} · ${n}/${JUMPS.length}${paid ? ` · +$${paid.toLocaleString()}` : ''}`, '#ff9a3a', 3200);
    if (n >= JUMPS.length && claim(this.ex, 'jump:all')) {
      this.host.pay(JUMP_ALL); addMoney(this.ex, 'jumps', JUMP_ALL); achieve(this.ex, 'KING OF THE BLUFF'); unlock(this.ex, 'veh:bluff-king'); this.host.unlocked?.('veh:bluff-king', true);
      Sound.jingle('milestone', 0.6);
      this.notify('KING OF THE BLUFF', `ALL ${JUMPS.length} UNIQUE STUNT JUMPS · +$${JUMP_ALL.toLocaleString()}`, '#ffd84a', 4200);
    }
    this.host.write(); this.host.changed();
    return `UNIQUE STUNT ${n}/${JUMPS.length}: ${e.name}${paid ? ` +$${paid.toLocaleString()}` : ''}`;
  }
  get book() { return this.ex.cards as CardBook; }

  // a discovery banner: queued, one at a time, each fades on its own (never a pile of windows)
  notify(big: string, small = '', color = '#ffd84a', ms = 2800) {
    if (this.queue.length > 4) this.queue.shift();
    this.queue.push({ big, small, color, ms });
  }
  private noteStep(dt: number) {
    if (!this.el) return;
    this.noteT -= dt * 1000;
    if (this.noteT > 0) { if (this.noteT < 400) this.el.style.opacity = '0'; return; }
    const n = this.queue.shift();
    if (!n) return;
    this.el.innerHTML = `<b style="color:${n.color}">${n.big}</b>${n.small ? `<small>${n.small}</small>` : ''}`;
    this.el.style.opacity = '1'; this.noteT = n.ms;
  }

  step(dt: number) {
    this.t += dt;
    const a = this.host.actor();
    const r = a.mode === 'foot' ? 1.5 : a.mode === 'board' ? 2 : 3.2;
    // Vinyl Records: show the ones within sight; pick one up on foot, on a board, or by driving or riding over it
    let near = this.vGrid.near(a.x, a.z, 160, this.near);
    this.vField.update(this.t, near.map((s) => s.i), (i) => this.vGot.has(this.vinyl[i].id));
    for (const s of near) if (!this.vGot.has(s.id) && Math.abs(a.h - s.y) < 2.6 && (s.x - a.x) ** 2 + (s.z - a.z) ** 2 < r * r) this.takeVinyl(s);
    // Aquifer Cards: the same
    near = this.cGrid.near(a.x, a.z, 160, this.near);
    this.cField.update(this.t, near.map((s) => s.i), (i) => this.cGot.has(this.cards[i].id));
    for (const s of near) if (!this.cGot.has(s.id) && Math.abs(a.h - s.y) < 2.6 && (s.x - a.x) ** 2 + (s.z - a.z) ** 2 < r * r) this.addCard(s.i, 'found');
    if ((this.muT -= dt) <= 0) { this.muT = 0.5; this.muField?.update(a.x, a.z); } // real mural photos near Mane
    this.mayhemStep(dt, a);
    this.noteStep(dt);
    if ((this.roamT -= dt) <= 0) { this.roamT = 2; this.roamCheck(); }
  }

  // ---------- FREE ROAM COMPLETION: every category counts the same; planned MAYHEM stays out of it
  private roamT = 2;
  roamParts(): [string, number, number][] {
    const live = new Set(LIVE.map((m) => m.id));
    return [['VINYL RECORDS', this.ex.found.V.length, VINYL.length], ['AQUIFER CARDS', this.ex.found.C.length, CARDS.length], ['HISTORICAL MARKERS', this.ex.found.H.length, this.markers.length], ...(MURALS_ON ? [['MURALS', this.muralCount, this.murals.length] as [string, number, number]] : []),
      ['UNIQUE STUNT JUMPS', this.ex.found.J.length, JUMPS.length], ['MAYHEM', this.ex.found.MY.filter((id) => live.has(id)).length, LIVE.length], ['SPLASHGATES', this.ex.found.G.length, GATE_SITES.length]];
  }
  get freeRoam() { const p = this.roamParts(); return Math.floor((p.reduce((a, [, n, of]) => a + Math.min(1, n / of), 0) / p.length) * 1000) / 10; }
  private roamCheck() {
    if (this.freeRoam < 100 || !claim(this.ex, 'freeroam:all')) return;
    achieve(this.ex, 'FREE ROAM 100%');
    Sound.jingle('mayhem', 0.8);
    this.notify('FREE ROAM COMPLETE', '100% · THE WHOLE CITY IS YOURS', '#ffd84a', 4200);
    this.host.write();
  }

  // ---------- big-map icons by category (main.ts adds its own and owns the toggles)
  mapIcons(show: (cat: MapCat) => boolean) {
    const out: { x: number; z: number; color: string; letter: string; r: number; ring?: string }[] = [];
    if (show('VINYL')) for (const s of this.vinyl) if (this.vGot.has(s.id)) out.push({ x: s.x, z: s.z, color: '#6a6a72', letter: '', r: 3 });
    if (show('CARDS')) {
      for (const s of this.cards) if (this.cGot.has(s.id)) out.push({ x: s.x, z: s.z, color: '#4a8a6a', letter: '', r: 3 });
      for (const m of this.merchants) out.push({ x: m.mx, z: m.mz, color: '#3ae0a0', letter: 'C', r: 8 });
    }
    if (show('MARKERS')) for (const h of this.markers) out.push({ x: h.x, z: h.z, color: this.ex.found.H.includes(h.id) ? '#7a7a80' : '#e8c070', letter: '', r: 3.2 });
    if (show('MURALS')) for (const m of this.murals) out.push({ x: m.x, z: m.z, color: this.ex.found.MU.includes(m.id) ? '#7a7a80' : '#ff6ad5', letter: '', r: 3.6 });
    if (show('MAYHEM')) MAYHEM.forEach((m, i) => { if (m.status === 'live' && !(this.run && this.run.ch === m)) { const p = this.boltAt(i); out.push({ x: p.x, z: p.z, color: this.ex.found.MY.includes(m.id) ? '#8a8a90' : '#ff3a2a', letter: '!', r: 7, ring: '#ffd84a' }); } });
    return out;
  }

  takeVinyl(s: Spot) {
    if (!mark(this.ex, 'V', s.id)) return;
    this.vGot.add(s.id);
    const n = this.ex.found.V.length;
    let paid = 0;
    if (claim(this.ex, `vinyl:${s.id}`)) { paid = s.reward.cash ?? 0; this.host.pay(paid); addMoney(this.ex, 'vinyl', paid); }
    Sound.jingle('vinyl', 0.6);
    this.notify('VINYL RECORD FOUND', `${s.name} · ${n}/${VINYL.length}${paid ? ` · +$${paid.toLocaleString()}` : ''}`, '#ffd84a');
    for (const at of VINYL_TIERS) if (n >= at && claim(this.ex, `vinyl:tier${at}`)) { this.host.tier(at, true); Sound.jingle('milestone', 0.5); }
    this.host.write(); this.host.changed();
  }

  // a card into the binder: found out in the city, bought, or traded for. A first copy is a discovery
  // (+$25, Knowledge +2%); any other copy is a duplicate
  addCard(i: number, how: 'found' | 'bought' | 'traded') {
    const c = CARDS[i], book = this.book;
    const fresh = mark(this.ex, 'C', c.id);
    if (how === 'found' && !fresh) return; // a world spot only gives its card once
    book.own[c.id] = (book.own[c.id] ?? 0) + 1;
    if (fresh) {
      this.cGot.add(c.id);
      let paid = 0;
      if (claim(this.ex, `card:${c.id}`)) { paid = 25; this.host.pay(25); addMoney(this.ex, 'cards', 25); }
      Sound.jingle('card', 0.6);
      const n = this.ex.found.C.length;
      this.notify(`${c.rarity} CARD DISCOVERED!`, `#${cardNo(i)} · ${c.title} · KNOWLEDGE +2% (${knowledge(n)}%)${paid ? ' · CASH +$25' : ''} · CARD VALUE $${c.value} · ${n}/50`, RARITY[c.rarity].color, 3600);
      this.knowCheck();
    }
    this.host.write(); this.host.changed();
  }
  private knowCheck() {
    const n = this.ex.found.C.length, k = knowledge(n);
    for (const t of KNOW_TIERS) {
      if (k < t.at || !claim(this.ex, `know:${t.at}`)) continue;
      if (t.cash) { this.host.pay(t.cash); addMoney(this.ex, 'cards', t.cash); }
      if (t.unlock) unlock(this.ex, t.unlock);
      if (t.ach) achieve(this.ex, t.ach);
      this.host.knowTier(t.unlock, true);
      Sound.jingle('milestone', 0.5);
      this.notify(`KNOWLEDGE ${t.at}%`, `${rankOf(n)} · ${t.text}`, '#9fe0ff', 3800);
    }
  }

  // ---------- the card economy
  private stockNow(m: Merchant) {
    const book = this.book, n = Math.floor(Date.now() / (CARD_ECON.restockMin * 60000));
    if (book.stockAt !== n) { book.stockAt = n; book.stock = {}; }
    book.stock[m.id] ??= restock(this.cGot, n * 31 + m.id.length);
    return book.stock[m.id];
  }
  buy(m: Merchant, id: string, price: number) {
    const shelf = this.stockNow(m), k = shelf.indexOf(id);
    if (k < 0 || !this.host.spend(price)) return false;
    shelf.splice(k, 1);
    const b = this.book; b.bought++; b.cashOut += price;
    this.addCard(CARDS.findIndex((c) => c.id === id), 'bought');
    return true;
  }
  sell(id: string, price: number) {
    const b = this.book; if ((b.own[id] ?? 0) < 1) return false;
    b.own[id]--; b.sold++; b.cashIn += price; this.host.pay(price); addMoney(this.ex, 'cards', price);
    this.host.write(); this.host.changed();
    return true;
  }
  // give duplicates of one rarity; get a card (of that rarity you don't have yet if there is one, else any), or one
  // rarity up. Returns the card number you got
  trade(r: string, up: boolean) {
    const b = this.book, need = up ? CARD_ECON.tradeUp : CARD_ECON.tradeSame;
    const ri = RARITIES.indexOf(r as never); if (ri < 0 || (up && ri === RARITIES.length - 1)) return null;
    const dups = CARDS.filter((c) => c.rarity === r && (b.own[c.id] ?? 0) > 1);
    if (dups.reduce((a, c) => a + (b.own[c.id] - 1), 0) < need) return null;
    let left = need;
    for (const c of dups) while (left > 0 && b.own[c.id] > 1) { b.own[c.id]--; left--; }
    const want = up ? RARITIES[ri + 1] : r;
    const pool = CARDS.filter((c) => c.rarity === want), fresh = pool.filter((c) => !this.cGot.has(c.id));
    const pick = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length || pool.length))];
    b.traded++;
    this.addCard(pick.i, 'traded');
    return cardNo(pick.i);
  }

  // something to do right here (on foot): a card shop, or a historical marker to read
  interact(x: number, z: number) {
    const m = this.merchants.find((q) => (q.mx - x) ** 2 + (q.mz - z) ** 2 < 2.6 ** 2);
    if (m) return { label: `${m.name}: BUY, SELL, TRADE CARDS`, run: () => this.openShop(m) };
    let best: Spot | null = null, bd = 2.4 ** 2;
    for (const s of this.mGrid.near(x, z, 4, this.near)) { const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < bd) { bd = d; best = s; } }
    // a mural: anywhere along its wall (a marker right by you wins)
    let mu: (Spot & { yaw: number }) | null = null, md = 3.6 ** 2;
    for (const s of this.muGrid.near(x, z, 6, []) as (Spot & { yaw: number })[]) {
      const ax = Math.cos(s.yaw), az = -Math.sin(s.yaw), half = s.meta!.kind === 'wall' ? 2.6 : 0.4;
      const along = Math.max(-half, Math.min(half, (x - s.x) * ax + (z - s.z) * az)), d = (s.x + ax * along - x) ** 2 + (s.z + az * along - z) ** 2;
      if (d < md && (!best || d < bd)) { md = d; mu = s; }
    }
    if (mu) { const m = mu, seen = this.ex.found.MU.includes(m.id); return { label: `VIEW MURAL${seen ? '' : ` (+$${MURAL_CASH})`}: ${m.name.toUpperCase()}`, run: () => this.viewMural(m) }; }
    if (!best) return null;
    const h = best, seen = this.ex.found.H.includes(h.id);
    return { label: `READ HISTORICAL MARKER${seen ? '' : ` (+$${MARKER_CASH})`}: ${h.name.toUpperCase()}`, run: () => this.readMarker(h) };
  }
  readMarker(s: Spot) {
    const fresh = mark(this.ex, 'H', s.id);
    let paid = 0;
    if (fresh && claim(this.ex, `marker:${s.id}`)) { paid = MARKER_CASH; this.host.pay(paid); addMoney(this.ex, 'markers', paid); }
    Sound.jingle('marker', fresh ? 0.6 : 0.25);
    if (fresh) this.notify('HISTORICAL MARKER READ', `${s.name} · ${this.ex.found.H.length}/${this.markers.length}${paid ? ` · +$${paid}` : ''}`, '#e9c37a');
    this.journalUI().marker(s, fresh);
    this.host.write(); this.host.changed();
  }
  private journalUI() {
    const box = this.host.openPanel();
    return this.journal ??= new JournalUI(box, { read: () => new Set(this.ex.found.H), open: (id) => { const m = this.markers.find((q) => q.id === id); if (m) this.journal!.marker(m, false); } });
  }
  openJournal() { this.journalUI().journal(this.markers); }

  // ---------- the MEMPHIS MURAL MAP
  viewMural(s: Spot) {
    const fresh = mark(this.ex, 'MU', s.id);
    let paid = 0;
    if (fresh && claim(this.ex, `mural:${s.id}`)) { paid = MURAL_CASH; this.host.pay(paid); addMoney(this.ex, 'murals', paid); }
    Sound.jingle('marker', fresh ? 0.6 : 0.25);
    const n = this.muralCount;
    if (fresh) this.notify('MURAL FOUND', `${s.name} · ${n}/${this.murals.length}${paid ? ` · +$${paid}` : ''}`, '#ff6ad5');
    if (fresh && n >= this.murals.length && claim(this.ex, 'mural:all')) {
      this.host.pay(MURAL_ALL); addMoney(this.ex, 'murals', MURAL_ALL); achieve(this.ex, 'EVERY WALL IN MEMPHIS');
      Sound.jingle('milestone', 0.6);
      this.notify('EVERY WALL IN MEMPHIS', `ALL ${this.murals.length} MURALS · +$${MURAL_ALL.toLocaleString()}`, '#ffd84a', 4200);
    }
    this.muralUI().mural(s, fresh);
    this.host.write(); this.host.changed();
  }
  private muralUI() {
    const box = this.host.openPanel();
    return this.muUI ??= new MuralUI(box, {
      seen: () => new Set(this.ex.found.MU),
      open: (id) => { const m = this.murals.find((q) => q.id === id); if (m) this.muUI!.mural(m, false); },
      tile: (id) => this.muField!.tile(this.murals.findIndex((q) => q.id === id)),
    });
  }
  openMurals() { this.muralUI().album(this.murals); }
  private cardUI() {
    const box = this.host.openPanel();
    return this.ui ??= new CardUI(box, {
      found: () => this.cGot, book: () => this.book, cash: () => (this.host.save as { cash: number }).cash,
      buy: (id, p) => this.buy(this.merchants[0], id, p), sell: (id, p) => this.sell(id, p), trade: (r, up) => this.trade(r, up),
      stock: (m) => this.stockNow(m), nextRestock: () => CARD_ECON.restockMin * 60000 - (Date.now() % (CARD_ECON.restockMin * 60000)),
    });
  }
  openShop(m: Merchant) { this.cardUI().shop(m); Sound.jingle('card', 0.3); }
  openAlbum() { this.cardUI().album(); }

  // ---------- ?dev: window.__dev.ex
  dev() {
    const all = (): Spot[] => [...this.vinyl, ...this.cards, ...this.markers, ...this.murals, ...JUMPS.map((e, i) => ({ ...e, i, y: 0 })), ...MAYHEM_ENTRIES.filter((e) => e.status === 'live').map((e, i) => ({ ...e, ...this.boltAt(MAYHEM.findIndex((m) => m.id === e.id)), i, y: 0 }))];
    const got = (e: Entry) => this.vGot.has(e.id) || this.cGot.has(e.id) || this.ex.found.H.includes(e.id) || this.ex.found.MU.includes(e.id) || this.ex.found.J.includes(e.id) || this.ex.found.MY.includes(e.id);
    return {
      list: (cat?: string) => all().filter((e) => !cat || e.cat === cat).map((e) => ({ id: e.id, name: e.name, district: e.district, x: Math.round(e.x), z: Math.round(e.z), got: got(e), reward: e.reward, meta: e.meta })),
      tp: (id: string) => { const e = all().find((q) => q.id === id); if (e) this.host.teleport(e.x + 3, e.z); return !!e; },
      collect: (id: string) => { const s = this.vinyl.find((q) => q.id === id); if (s) this.takeVinyl(s); const c = this.cards.find((q) => q.id === id); if (c) this.addCard(c.i, 'found'); const h = this.markers.find((q) => q.id === id); if (h) this.readMarker(h); const mu = this.murals.find((q) => q.id === id); if (mu) this.viewMural(mu); return this.ex.found.V.length + this.ex.found.C.length + this.ex.found.H.length; },
      dupes: () => duplicates(all()),
      // markers moved off the street, and any still standing in one
      curbed: () => [...this.curbed],
      inRoad: () => this.markers.filter((m) => !HERO_MARKERS[m.meta!.db as number] && this.host.offRoad?.(m.x, m.z)).map((m) => m.id),
      muralsInRoad: () => this.murals.filter((m) => this.host.offRoad?.(m.x, m.z)).map((m) => m.id),
      // spots that are still in the water or inside a wall after the nudge
      validate: (inWall: (x: number, z: number) => boolean) => all().filter((e) => e.meta?.ride === 'boat' ? !this.host.water?.(e.x, e.z) : this.host.water?.(e.x, e.z) || inWall(e.x, e.z)).map((e) => e.id),
      save: () => JSON.parse(JSON.stringify(this.ex)) as ExSave,
      shop: () => this.openShop(this.merchants[0]),
      album: () => this.openAlbum(),
      journal: () => this.openJournal(),
      // land jump i as if it had been flown: dist meters, air seconds
      jump: (i: number, dist: number, air: number, h = 3) => { this.jumpTry(i); return this.jumpLand(i, dist, air, h); },
      jumps: () => JSON.parse(JSON.stringify(this.jumpStats)) as JumpStats,
      // MAYHEM: start one by id where it stands; win or lose the current run; the run's live state
      mayhem: (id: string) => { const i = MAYHEM.findIndex((m) => m.id === id); if (i < 0 || this.run) return false; const p = this.boltAt(i); this.host.teleport(p.x + 1, p.z); return this.startMayhem(i); },
      mayhemWin: () => { const r = this.run; if (!r) return false; r.done = 'won'; this.endMayhem(); return true; },
      mayhemLose: (why = 'TEST') => { this.stopMayhem(why); },
      mayhemRun: () => this.run && { id: this.run.ch.id, stage: this.run.stage, got: this.run.got, need: this.run.need, live: this.run.live, t: Math.round(this.run.t), kids: this.run.root.children.length },
      mayhemTargets: () => this.run?.targets() ?? [],
      mayhemStats: () => JSON.parse(JSON.stringify(this.mayhemStats)) as MayhemStats,
      roam: () => ({ pct: this.freeRoam, parts: this.roamParts() }),
      mayhemSpots: () => this.mayhemSpots.map((s, i) => ({ id: MAYHEM[i].id, status: MAYHEM[i].status, at: this.boltAt(i), a: s.a, b: s.b })),
      buy: (id: string) => { const c = CARDS.find((q) => q.id === id); return !!c && this.buy(this.merchants[0], id, Math.round(c.value * CARD_ECON.buyMult)); },
      stock: () => this.stockNow(this.merchants[0]),
      sell: (id: string) => { const c = CARDS.find((q) => q.id === id); return !!c && this.sell(id, Math.round(c.value * CARD_ECON.sellMult)); },
      trade: (r: string, up = false) => this.trade(r, up),
      merchants: () => this.merchants.map((m) => ({ id: m.id, x: Math.round(m.mx), z: Math.round(m.mz) })),
      completion: () => ({ vinyl: `${this.ex.found.V.length}/${VINYL.length}`, cards: `${this.ex.found.C.length}/50`, knowledge: knowledge(this.ex.found.C.length), markers: `${this.ex.found.H.length}/${this.markers.length}`, jumps: `${this.ex.found.J.length}/${JUMPS.length}`, mayhem: `${this.ex.found.MY.length}/${MAYHEM.length}`, mayhemLive: LIVE.length, gates: `${this.ex.found.G.length}/${GATE_SITES.length}`, freeRoam: this.freeRoam }),
    };
  }
}
