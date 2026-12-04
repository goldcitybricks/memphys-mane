// One MAYHEM run: spawns a challenge's targets around its arena, moves them, takes hits from main.ts (punches,
// water, ramming), counts them, runs the clock and the HUD, and cleans everything up when it ends.
import * as THREE from 'three';
import { Sound } from '../sound';
import type { WetHit } from '../blasters';
import { makeTarget, type Challenge, type Stage } from './mayhem';

export interface RunHost {
  scene: THREE.Scene;
  actor(): { x: number; z: number; h: number; mode: 'foot' | 'car' | 'board' };
  ride(): { kind: 'foot' | 'car' | 'boat' | 'board'; v: number };
  resolve(p: { x: number; z: number }, r: number): void;
  water?(x: number, z: number): boolean;
  hurt(n: number): void;
  down(): boolean; // busted or dehydrated
  hud(html: string | null): void;
}
interface Tgt { o: THREE.Object3D; x: number; z: number; hp: number; r: number; top: number; alive: boolean; a: number; vx: number; vz: number; wetT: number; hitT: number; bx: number; bz: number }
const SIZE: Record<string, [number, number]> = { bottle: [0.45, 1.5], boss: [1.4, 5], robot: [0.6, 2], pile: [0.8, 1], board: [0.7, 2.3], scrap: [1.6, 1.8], derby: [1.6, 1.8], barrel: [0.8, 1.3], can: [0.5, 0.8], box: [0.9, 1.3], gate: [4, 3.5], cone: [0.4, 1] };

export class MayhemRun {
  readonly root = new THREE.Group();
  t: number; stage = 0; got = 0; need = 0; kills = 0; done: 'won' | 'lost' | null = null; why = '';
  private tg: Tgt[] = []; private soaked = new WeakSet<object>(); private surviveT = 0; private offT = 0; private gateI = 0; private clock = 0;
  constructor(readonly ch: Challenge, readonly cx: number, readonly cz: number, private host: RunHost) {
    this.t = ch.dur;
    host.scene.add(this.root);
    this.spawn();
  }
  get st(): Stage { return this.ch.stages[this.stage]; }
  get total() { return this.ch.stages.reduce((a, s) => a + (s.survive ? 0 : s.n), 0); }
  private spot(ring: number, water: boolean, k: number, n: number) {
    for (let tries = 0; tries < 30; tries++) {
      const a = ((k + Math.random() * 0.6) / n) * Math.PI * 2, d = ring * (0.35 + Math.random() * 0.65);
      const p = { x: this.cx + Math.sin(a) * d, z: this.cz + Math.cos(a) * d };
      const w = !!this.host.water?.(p.x, p.z);
      if (w !== water) continue;
      if (!water) { const q = { ...p }; this.host.resolve(q, 1); if (Math.hypot(q.x - p.x, q.z - p.z) > 0.5) continue; }
      return p;
    }
    return null;
  }
  private add(kind: Stage['kind'], x: number, z: number, hp: number, a = 0) {
    const o = makeTarget(kind); o.position.set(x, 0, z); this.root.add(o);
    const [r, top] = SIZE[kind] ?? [0.6, 1.5];
    const t: Tgt = { o, x, z, hp, r, top, alive: true, a, vx: 0, vz: 0, wetT: 0, hitT: 0, bx: x, bz: z };
    this.tg.push(t);
    return t;
  }
  private spawn() {
    const s = this.st; this.got = 0; this.need = s.n; this.surviveT = s.survive ?? 0; this.gateI = 0;
    for (const t of this.tg) this.root.remove(t.o);
    this.tg = [];
    if (s.kind === 'soak') return;
    if (s.kind === 'gate') {
      // a loop of gates around the arena, a little wavy; only the next two show
      const ring = s.ring ?? 28;
      for (let k = 0; k < s.n; k++) {
        const a = (k / s.n) * Math.PI * 2, d = ring * (k % 2 ? 0.7 : 1);
        const g = this.add('gate', this.cx + Math.sin(a) * d, this.cz + Math.cos(a) * d, 1, a);
        g.o.rotation.y = a; g.o.visible = k < 2;
      }
      return;
    }
    for (let k = 0; k < s.n; k++) {
      const p = this.spot(s.ring ?? 16, s.kind === 'barrel', k, s.n);
      if (!p) continue;
      const t = this.add(s.kind, p.x, p.z, s.hp ?? 1, Math.random() * Math.PI * 2);
      if (s.move === 'roll') { t.vx = Math.sin(t.a) * 1.6; t.vz = Math.cos(t.a) * 1.6; }
    }
    // a stage that couldn't place all its targets (a cramped spot) asks only for what's there
    if (!s.survive && this.tg.length < s.n) this.need = Math.max(1, this.tg.length);
  }
  private kill(t: Tgt) {
    t.alive = false; this.root.remove(t.o); this.got++; this.kills++;
    Sound.sfx('tonk', 0.5, 0.9 + Math.random() * 0.3);
    if (this.st.survive) { // the machines keep coming
      const p = this.spot(this.st.ring ?? 18, false, Math.floor(Math.random() * 8), 8);
      if (p) { const n = this.add(this.st.kind, p.x, p.z, this.st.hp ?? 1); n.o.scale.setScalar(1); }
      return;
    }
    if (this.got >= this.need) this.next();
  }
  private next() {
    if (this.stage + 1 >= this.ch.stages.length) { this.done = 'won'; return; }
    this.stage++; this.spawn();
    Sound.jingle('mayhem', 0.4);
  }

  // ---------- hits from main.ts
  melee(x: number, z: number, yaw: number, reach: number) {
    if (!this.st?.hit.includes('melee')) return false;
    let any = false;
    for (const t of this.tg) {
      if (!t.alive) continue;
      const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz);
      if (d > reach + t.r || dx * Math.sin(yaw) + dz * Math.cos(yaw) < -0.3 * d) continue;
      t.hp--; t.hitT = 0.25; any = true;
      if (t.hp <= 0) this.kill(t);
    }
    return any;
  }
  wet(h: WetHit) {
    if (!this.st?.hit.includes('water')) return false;
    for (const t of this.tg) {
      if (!t.alive || t.wetT > 0 || h.y > t.top + 0.4) continue;
      if (Math.hypot(t.x - h.x, t.z - h.z) > t.r + (h.power >= 4 ? h.r : 0.25)) continue;
      t.wetT = 0.12; t.hitT = 0.2; t.hp -= h.power >= 4 ? 2 : 1;
      if (t.hp <= 0) this.kill(t);
      return true;
    }
    return false;
  }
  soak(p: object) {
    if (this.st?.kind !== 'soak' || this.soaked.has(p)) return;
    this.soaked.add(p); this.got++; this.kills++;
    if (this.got >= this.need) this.next();
  }

  // ---------- one frame
  step(dt: number) {
    if (this.done) return;
    this.clock += dt;
    this.t -= dt;
    const a = this.host.actor(), ride = this.host.ride(), s = this.st;
    for (const t of this.tg) {
      if (!t.alive) continue;
      t.wetT -= dt; t.hitT -= dt;
      if (s.move === 'chase') {
        const dx = a.x - t.x, dz = a.z - t.z, d = Math.hypot(dx, dz) || 1, sp = t.r > 1 ? 1.7 : 2.3;
        if (d > t.r + 0.9) { t.x += (dx / d) * sp * dt; t.z += (dz / d) * sp * dt; const p = { x: t.x, z: t.z }; this.host.resolve(p, t.r); t.x = p.x; t.z = p.z; }
        t.o.rotation.y = Math.atan2(dx, dz);
        if (d < t.r + 1.1 && ride.kind === 'foot' && t.hitT <= 0) { t.hitT = 1.1; this.host.hurt(t.r > 1 ? 10 : 5); Sound.sfx('tonk', 0.4, 0.5); }
      } else if (s.move === 'circle') {
        t.a += dt * 0.22; const R = (s.ring ?? 24) * 0.6;
        t.x = this.cx + Math.sin(t.a) * R; t.z = this.cz + Math.cos(t.a) * R; t.o.rotation.y = t.a + Math.PI / 2;
      } else if (s.move === 'slide') {
        const k = Math.sin(this.clock * 1.4 + t.a) * 3.5; t.x = t.bx + Math.cos(t.a) * k; t.z = t.bz - Math.sin(t.a) * k;
      } else if (s.move === 'roll') {
        t.x += t.vx * dt; t.z += t.vz * dt; t.o.rotation.y = Math.atan2(t.vx, t.vz); (t.o.children[0] as THREE.Object3D).rotation.x += dt * 4;
        if (Math.hypot(t.x - this.cx, t.z - this.cz) > 16) { t.vx = -t.vx; t.vz = -t.vz; }
      } else if (s.kind === 'barrel') t.o.position.y = Math.sin(this.clock * 2 + t.a) * 0.12;
      t.o.position.x = t.x; t.o.position.z = t.z;
      t.o.scale.setScalar(t.hitT > 0 ? 1.12 : 1);
      // driving into it, or just touching it
      const d = Math.hypot(a.x - t.x, a.z - t.z);
      if (s.hit.includes('ram') && (ride.kind === 'car' || ride.kind === 'boat') && Math.abs(ride.v) > 4 && d < t.r + 2.2) this.kill(t);
      else if (s.hit.includes('touch') && (ride.kind === 'foot' || ride.kind === 'board') && d < t.r + 0.9) this.kill(t);
    }
    if (s.kind === 'gate') {
      const g = this.tg[this.gateI];
      if (g && ride.kind === 'car' && Math.hypot(a.x - g.x, a.z - g.z) < 4.5) {
        g.alive = false; this.root.remove(g.o); this.got++; this.kills++; this.gateI++; Sound.sfx('ding', 0.4);
        const n2 = this.tg[this.gateI + 1]; if (n2) n2.o.visible = true;
        if (this.got >= this.need) this.next();
      }
    }
    if (s.survive) { this.surviveT -= dt; if (this.surviveT <= 0) this.next(); }
    // losing: the clock, getting busted or dehydrated, leaving the arena, or leaving the ride it needs
    const want = this.ch.ride;
    const wrong = want === 'foot' ? ride.kind === 'car' || ride.kind === 'boat' : ride.kind !== want;
    this.offT = wrong ? this.offT + dt : 0;
    if (!this.done) {
      if (this.host.down()) this.lose('YOU WENT DOWN');
      else if (Math.hypot(a.x - this.cx, a.z - this.cz) > 140) this.lose('YOU LEFT THE ARENA');
      else if (this.offT > 6) this.lose(want === 'foot' ? 'THIS ONE IS ON FOOT' : `YOU LEFT THE ${want.toUpperCase()}`);
      else if (this.t <= 0 && !(s.survive && this.surviveT <= 0)) this.lose('OUT OF TIME');
    }
    this.hud();
  }
  lose(why: string) { if (!this.done) { this.done = 'lost'; this.why = why; } }
  private hud() {
    const s = Math.max(0, Math.ceil(this.st?.survive ? this.surviveT : this.t)), mm = String(Math.floor(s / 60)).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
    const st = this.st, prog = st?.survive ? `MACHINES DOWN: ${this.kills}` : `${st?.kind === 'gate' ? 'GATES' : st?.kind === 'soak' ? 'COOLED OFF' : 'TARGETS'}: ${this.got}/${this.need}`;
    const stage = this.ch.stages.length > 1 ? ` · STAGE ${this.stage + 1}/${this.ch.stages.length}` : '';
    this.host.hud(`<b>MAYHEM!</b><i>${this.ch.name}${stage}</i><span>${st?.survive ? 'SURVIVE' : 'TIME REMAINING'}: ${mm}:${ss}</span><span>${prog}</span>`);
  }
  // every spawned thing goes
  dispose() {
    this.host.scene.remove(this.root);
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    this.tg = []; this.host.hud(null);
  }
  // live targets (for gates: the next one) for ?dev
  targets() { return (this.st?.kind === 'gate' ? this.tg.slice(this.gateI, this.gateI + 1) : this.tg.filter((t) => t.alive)).map((t) => ({ x: t.x, z: t.z })); }
  get live() { return this.tg.filter((t) => t.alive).length; }
}
