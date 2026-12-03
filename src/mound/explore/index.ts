// The open world's exploration layer: one object, one step() a frame, for every collectible and challenge system.
// main.ts builds it with a few hooks (where Mane is, how to pay him, what a milestone does) and calls step().
// Systems so far: Vinyl Records (vinyl.ts). The save block and the reward ledger are in state.ts.
import * as THREE from 'three';
import { Sound } from '../sound';
import { Grid, duplicates, type Entry } from './registry';
import { addMoney, claim, exOf, mark, type ExSave, type HostSave } from './state';
import { VINYL, VINYL_TIERS, VinylField } from './vinyl';

export interface ExHost {
  scene: THREE.Scene;
  save: HostSave;
  write(): void;
  // where Mane (or whatever he's riding) is, and how high off the ground
  actor(): { x: number; z: number; h: number; mode: 'foot' | 'car' | 'board' };
  resolve(p: { x: number; z: number }, r: number): void;
  water?(x: number, z: number): boolean;
  pay(n: number): void;
  tier(at: number, fresh: boolean): void;
  teleport(x: number, z: number): void;
  changed(): void; // a count on the HUD moved
}

type Spot = Entry & { i: number; y: number };

export class Explore {
  readonly ex: ExSave;
  readonly vinyl: Spot[];
  private vGrid: Grid<Spot>;
  private vField: VinylField;
  private vGot = new Set<string>();
  private near: Spot[] = [];
  private t = 0;
  private queue: { big: string; small: string; color: string; ms: number }[] = [];
  private noteT = 0;
  private el = document.getElementById('exNote');

  constructor(private host: ExHost) {
    this.ex = exOf(host.save, VINYL.length);
    host.write();
    // each record nudged clear of any wall the city put on its spot
    this.vinyl = VINYL.map((e, i) => { const p = { x: e.x, z: e.z }; host.resolve(p, 0.8); return { ...e, x: p.x, z: p.z, i, y: 0 }; });
    this.vGrid = new Grid(this.vinyl);
    for (const id of this.ex.found.V) this.vGot.add(id);
    // milestones already reached by carried-over Golden Cans count as claimed (their unlocks still switch on in
    // main.ts; their cash is never paid for cans)
    for (const at of VINYL_TIERS) if (this.ex.found.V.length >= at) claim(this.ex, `vinyl:tier${at}`);
    host.write();
    this.vField = new VinylField(this.vinyl);
    host.scene.add(this.vField.root);
  }

  get vinylCount() { return this.ex.found.V.length; }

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
    // Vinyl Records: show the ones within sight; pick one up on foot, on a board, or by driving or riding over it
    const near = this.vGrid.near(a.x, a.z, 160, this.near);
    this.vField.update(this.t, near.map((s) => s.i), (i) => this.vGot.has(this.vinyl[i].id));
    const r = a.mode === 'foot' ? 1.5 : a.mode === 'board' ? 2 : 3.2;
    for (const s of near) {
      if (this.vGot.has(s.id) || Math.abs(a.h - s.y) > 2.6) continue;
      if ((s.x - a.x) ** 2 + (s.z - a.z) ** 2 < r * r) this.takeVinyl(s);
    }
    this.noteStep(dt);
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

  // ---------- ?dev: window.__dev.ex
  dev() {
    const all = (): Entry[] => [...this.vinyl];
    return {
      list: (cat?: string) => all().filter((e) => !cat || e.cat === cat).map((e) => ({ id: e.id, name: e.name, district: e.district, x: Math.round(e.x), z: Math.round(e.z), got: this.vGot.has(e.id), reward: e.reward, meta: e.meta })),
      tp: (id: string) => { const e = all().find((q) => q.id === id); if (e) this.host.teleport(e.x + 3, e.z); return !!e; },
      collect: (id: string) => { const s = this.vinyl.find((q) => q.id === id); if (s) this.takeVinyl(s); return this.ex.found.V.length; },
      dupes: () => duplicates(all()),
      // spots that are still in the water or inside a wall after the nudge
      validate: (inWall: (x: number, z: number) => boolean) => all().filter((e) => this.host.water?.(e.x, e.z) || inWall(e.x, e.z)).map((e) => e.id),
      save: () => JSON.parse(JSON.stringify(this.ex)) as ExSave,
      completion: () => ({ vinyl: `${this.ex.found.V.length}/${VINYL.length}` }),
    };
  }
}
