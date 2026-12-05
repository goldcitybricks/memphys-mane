// Skateboarding: the plaza at the Fairgrounds (ledges, kickers, a funbox, rails, a manual pad, a bank) and the board
// itself. The trick list is our own: flips and grabs named for the city, spins counted in 180s, grinds with a
// balance meter, manuals, and a combo that keeps going as long as you keep rolling into the next trick.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { Rig } from './models';

// ---- the plaza: x 44..98, z 12..118 on the Fairgrounds lawn, east of the Bowl
export const PLAZA = { x0: 44, z0: 12, x1: 98, z1: 118 };
export const PLAZA_DOORS: { side: 'w' | 'e' | 's'; at: number }[] = [{ side: 'w', at: 65 }, { side: 'e', at: 40 }, { side: 'e', at: 95 }, { side: 's', at: 70 }];
export const JAM_SPOT = { x: 50, z: 62 };

export interface Feature { k: 'box' | 'ramp'; x0: number; z0: number; x1: number; z1: number; h0: number; h1: number; axis: 'x' | 'z'; color?: string }
export interface Rail { ax: number; az: number; bx: number; bz: number; h: number; kind: 'rail' | 'ledge' | 'coping' }

const box = (x0: number, z0: number, x1: number, z1: number, h: number, color?: string): Feature => ({ k: 'box', x0, z0, x1, z1, h0: h, h1: h, axis: 'x', color });
// a ramp's height goes from h0 at the low end of its axis to h1 at the high end
const ramp = (x0: number, z0: number, x1: number, z1: number, axis: 'x' | 'z', h0: number, h1: number): Feature => ({ k: 'ramp', x0, z0, x1, z1, h0, h1, axis });

export const FEATURES: Feature[] = [
  // kicker by the west door, launches you east
  ramp(54, 24, 58.5, 29, 'x', 0, 1.0),
  // the funbox: up, a flat top with a rail down the middle, down
  ramp(62, 26, 66, 34, 'x', 0, 1.0), box(66, 26, 76, 34, 1.0), ramp(76, 26, 80, 34, 'x', 1.0, 0),
  // two ledges
  box(50, 49.4, 64, 50.6, 0.5, '#b8b4ac'), box(70, 49.3, 90, 50.7, 0.62, '#b8b4ac'),
  // manual pad
  box(54, 84, 66, 90, 0.25),
  // a kicker that points back west
  ramp(86, 80, 90.5, 86, 'x', 1.1, 0),
  // the bank along the south wall, with a deck and coping
  ramp(50, 102, 94, 111, 'z', 0, 1.7), box(50, 111, 94, 116.5, 1.7),
];

export const RAILS: Rail[] = [
  { ax: 66.6, az: 30, bx: 75.4, bz: 30, h: 1.42, kind: 'rail' },
  { ax: 66, az: 26, bx: 76, bz: 26, h: 1.0, kind: 'ledge' }, { ax: 66, az: 34, bx: 76, bz: 34, h: 1.0, kind: 'ledge' },
  { ax: 50, az: 49.4, bx: 64, bz: 49.4, h: 0.5, kind: 'ledge' }, { ax: 50, az: 50.6, bx: 64, bz: 50.6, h: 0.5, kind: 'ledge' },
  { ax: 70, az: 49.3, bx: 90, bz: 49.3, h: 0.62, kind: 'ledge' }, { ax: 70, az: 50.7, bx: 90, bz: 50.7, h: 0.62, kind: 'ledge' },
  { ax: 52, az: 70, bx: 70, bz: 70, h: 0.72, kind: 'rail' }, { ax: 76, az: 66, bx: 94, bz: 66, h: 0.82, kind: 'rail' },
  { ax: 54, az: 84, bx: 66, bz: 84, h: 0.25, kind: 'ledge' }, { ax: 54, az: 90, bx: 66, bz: 90, h: 0.25, kind: 'ledge' },
  { ax: 50, az: 111, bx: 94, bz: 111, h: 1.7, kind: 'coping' },
];

// how high the ground is here (0 off the features)
export function heightAt(x: number, z: number) {
  if (x < PLAZA.x0 || x > PLAZA.x1 || z < PLAZA.z0 || z > PLAZA.z1) return 0;
  let h = 0;
  for (const f of FEATURES) {
    if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
    const u = f.axis === 'x' ? (x - f.x0) / (f.x1 - f.x0) : (z - f.z0) / (f.z1 - f.z0);
    h = Math.max(h, f.h0 + (f.h1 - f.h0) * u);
  }
  return h;
}

// the ground the board rolls on: the plaza by default; main.ts hands in its own (the stunt ramps, raised floors)
// so the board rides up a stunt ramp and launches off the lip instead of sinking through it (Jack, 5 Dec 2026)
let ground: (x: number, z: number) => number = heightAt;
export function setSkateGround(f: (x: number, z: number) => number) { ground = f; }

// skateparks built into the real map (Tobey Skate Park, Al Town): each hands in its own ground (bowls dug below the
// street, banks, ledges), measured like groundAt (above the dug ground under it); main.ts groundAt takes the highest
// of these and the rest of the ground, so Mane walks the same surfaces the board rides. (Their grind edges and
// session spots go to skatespots.ts.)
export interface SkateGround { x0: number; z0: number; x1: number; z1: number; at(x: number, z: number): number }
export const SKATE_GROUNDS: SkateGround[] = [];
export function skateGroundAt(x: number, z: number) {
  let h = 0;
  for (const p of SKATE_GROUNDS) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) h = Math.max(h, p.at(x, z));
  return h;
}

// ---- the board model
export interface Board { root: THREE.Group; trick: THREE.Group }
export function makeBoard(): Board {
  const root = new THREE.Group(), trick = new THREE.Group(); root.add(trick);
  const deckM = new THREE.MeshStandardMaterial({ color: '#1c3f84', roughness: 0.6 });
  const gripM = new THREE.MeshStandardMaterial({ color: '#1a1a1e', roughness: 1 });
  const metal = new THREE.MeshStandardMaterial({ color: '#c8c8d0', metalness: 1, roughness: 0.3 });
  const wheelM = new THREE.MeshStandardMaterial({ color: '#f5c542', roughness: 0.5 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.62), deckM); deck.position.y = 0.11; trick.add(deck);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.004, 0.6), gripM); grip.position.y = 0.125; trick.add(grip);
  for (const s of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.14), deckM); tail.position.set(0, 0.135, s * 0.37); tail.rotation.x = -s * 0.35; trick.add(tail);
    const truck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.05), metal); truck.position.set(0, 0.075, s * 0.24); trick.add(truck);
    for (const w of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.035, 10).rotateZ(Math.PI / 2), wheelM); wh.position.set(w * 0.1, 0.03, s * 0.24); trick.add(wh); }
  }
  // a gold M on the bottom
  const logo = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.003, 0.2), new THREE.MeshStandardMaterial({ color: '#f5c542', metalness: 0.5, roughness: 0.3 })); logo.position.y = 0.096; trick.add(logo);
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  return { root, trick };
}

// ---- tricks
type Dir = 'none' | 'up' | 'down' | 'left' | 'right';
const FLIPS: Record<Dir, { name: string; pts: number; dur: number; roll: number; turn: number; pitch: number }> = {
  none: { name: 'BLUFF CITY FLIP', pts: 150, dur: 0.42, roll: Math.PI * 2, turn: 0, pitch: 0 },
  right: { name: 'TRESTLE FLIP', pts: 175, dur: 0.42, roll: -Math.PI * 2, turn: 0, pitch: 0 },
  left: { name: 'RIVERBOAT SHOVE', pts: 175, dur: 0.38, roll: 0, turn: Math.PI * 2, pitch: 0 },
  up: { name: 'MUD ISLAND FLIP', pts: 200, dur: 0.45, roll: 0, turn: 0, pitch: Math.PI * 2 },
  down: { name: 'DOUBLE DRIP', pts: 300, dur: 0.6, roll: Math.PI * 4, turn: Math.PI, pitch: 0 },
};
const GRABS: Record<Dir, string> = { none: 'MANE GRAB', left: 'LEMON PEPPER GRAB', right: 'BEALE ST GRAB', up: 'SMOKER GRAB', down: 'FREEZE CUP GRAB' };
const GRIND_NAMES: Record<Rail['kind'], string> = { rail: 'RAIL RIDE', ledge: 'CURB SLIDE', coping: 'COPING SCRAPE' };

export interface SkateInput { x: number; y: number; ollie: boolean; flip: boolean; grab: boolean; grabPressed: boolean }
export interface SkateEvent { kind: 'trick' | 'land' | 'bail' | 'grind' | 'bonk'; text: string; pts?: number }

export class Skater {
  x = 0; z = 0; y = 0; vy = 0; yaw = 0; v = 0;
  air = false;
  spin = 0; // yaw turned in the air, radians
  flip: { f: typeof FLIPS[Dir]; t: number } | null = null;
  grab: { name: string; t: number; amt: number } | null = null;
  grind: { r: Rail; t: number; len: number; dir: 1 | -1; bal: number; drift: number; time: number } | null = null;
  manual: { bal: number; time: number } | null = null;
  bail = 0;
  combo = { names: [] as string[], pts: 0 };
  chain = 0; // seconds since you landed: the combo stays open for a beat so you can link the next trick
  private groundVy = 0;
  best = 0;
  crouch = 0;
  wheelSpin = 0;
  // feel: the steer eases in (the board carves instead of snapping), the rider leans into the carve, a push is a
  // kick of the back foot, and how hard the last touchdown was (main.ts squashes Mane and dips the camera on it)
  steer = 0;
  pushT = 0;
  landHit = 0;

  start(x: number, z: number, yaw: number, v: number) {
    Object.assign(this, { x, z, yaw, v, y: ground(x, z), vy: 0, air: false, spin: 0, flip: null, grab: null, grind: null, manual: null, bail: 0, chain: 0 });
    this.combo = { names: [], pts: 0 };
  }

  get balance() { return this.grind ? this.grind.bal : this.manual ? this.manual.bal : null; }
  get comboText() { return this.combo.names.length ? `${this.combo.names.slice(-4).join(' + ')}${this.combo.names.length > 4 ? ' ...' : ''}` : ''; }
  get comboValue() { return Math.round(this.combo.pts) * Math.max(1, this.combo.names.length); }

  private add(name: string, pts: number, ev: SkateEvent[]) { this.combo.names.push(name); this.combo.pts += pts; ev.push({ kind: 'trick', text: name, pts }); }
  private bank(ev: SkateEvent[]) {
    if (!this.combo.names.length) return;
    const total = this.comboValue;
    ev.push({ kind: 'land', text: this.combo.names.length > 1 ? `${this.combo.names.length}X COMBO` : this.combo.names[0], pts: total });
    this.combo = { names: [], pts: 0 };
  }
  private doBail(ev: SkateEvent[]) {
    this.bail = 1.3; this.v *= 0.2; this.flip = null; this.grab = null; this.grind = null; this.manual = null; this.spin = 0;
    this.combo = { names: [], pts: 0 };
    ev.push({ kind: 'bail', text: 'BAIL!' });
  }

  update(dt: number, inp: SkateInput, C: Colliders, boost: number): SkateEvent[] {
    const ev: SkateEvent[] = [];
    if (this.bail > 0) {
      this.bail -= dt; this.v *= Math.exp(-dt * 4);
      this.move(dt, C);
      return ev;
    }
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);

    // ---- on a rail
    if (this.grind) {
      const g = this.grind;
      g.time += dt;
      g.t += g.dir * Math.max(3, Math.abs(this.v)) * dt;
      g.drift += (Math.random() - 0.5) * dt * 2.5 + Math.sign(g.bal || 0.01) * dt * (0.35 + g.time * 0.18);
      g.bal += (g.drift - inp.x * 2.4) * dt;
      g.drift *= Math.exp(-dt * 0.5);
      this.combo.pts += (120 + (g.r.kind === 'rail' ? 40 : 0)) * dt;
      const r = g.r;
      const u = g.t / g.len;
      this.x = r.ax + (r.bx - r.ax) * u; this.z = r.az + (r.bz - r.az) * u; this.y = r.h;
      if (Math.abs(g.bal) > 1) { this.air = true; this.grind = null; this.vy = 0; this.doBail(ev); return ev; }
      if (inp.ollie || inp.flip) { this.grind = null; this.air = true; this.vy = 5.5 * boost; this.spin = 0; if (inp.flip) this.startFlip(inp); }
      else if (u < 0 || u > 1) { this.grind = null; this.air = true; this.vy = 1.5; this.spin = 0; }
      this.pose(dt);
      return ev;
    }

    if (!this.air) {
      // ---- rolling
      const push = inp.y > 0.1 && !this.manual ? inp.y : 0;
      const top = 11 * boost;
      if (push) { this.v += 7 * push * (1 - Math.max(0, this.v) / top) * dt; this.pushT += dt * 5.5; }
      else if (this.pushT % Math.PI > 0.05) this.pushT += dt * 5.5; // finish the kick that's under way
      this.steer += (inp.x - this.steer) * Math.min(1, dt * 9);
      if (inp.y < -0.2) this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 9 * -inp.y * dt);
      this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 0.35 * dt);
      // slopes speed you up going down and slow you going up
      const ahead = ground(this.x + fx * 0.3, this.z + fz * 0.3) - ground(this.x - fx * 0.3, this.z - fz * 0.3);
      this.v -= 9.8 * (ahead / 0.6) * dt * 0.9;
      this.v = Math.max(-9, Math.min(top * 1.2, this.v));
      this.yaw -= this.steer * 2.3 * dt * Math.min(1, 0.4 + Math.abs(this.v) / 6) * (this.v < -0.5 ? -1 : 1);
      if (this.manual) {
        const m = this.manual; m.time += dt;
        m.bal += (Math.sin(m.time * 2.3) * 0.6 + Math.sign(m.bal || 0.01) * (0.4 + m.time * 0.2) - inp.y * 2.2) * dt;
        this.combo.pts += 100 * dt;
        if (Math.abs(m.bal) > 1) this.doBail(ev);
        if (inp.grabPressed) { this.manual = null; this.chain = 0; }
      } else if (inp.grabPressed && Math.abs(this.v) > 2) { this.manual = { bal: (Math.random() - 0.5) * 0.2, time: 0 }; this.add('MANUAL', 50, ev); }
      if (!this.manual && this.combo.names.length) { this.chain += dt; if (this.chain > 0.6) this.bank(ev); }
      if ((inp.ollie || inp.flip) && this.bail <= 0) {
        this.air = true; this.vy = 5.6 * (boost > 1 ? 1.2 : 1) + Math.max(0, this.groundVy) * 0.9; this.spin = 0; this.manual = null; this.chain = 0;
        this.crouch = 0;
        if (inp.flip) this.startFlip(inp);
      }
    } else {
      // ---- in the air
      this.spin -= inp.x * 6.8 * dt;
      // and a little steer on the way down: lean the line left or right to line up the landing
      this.yaw -= inp.x * 0.45 * dt;
      if (inp.flip && !this.flip && !this.grab) this.startFlip(inp);
      if (inp.grab && !this.flip) {
        if (!this.grab) { const n = GRABS[dirOf(inp)]; this.grab = { name: n, t: 0, amt: 0 }; this.add(n, 120, ev); }
        this.grab.t += dt; this.combo.pts += 200 * dt;
      } else if (this.grab) this.grab = null;
    }
    if (this.flip) { this.flip.t += dt; if (this.flip.t >= this.flip.f.dur) this.flip = null; }
    if (this.flip && this.flip.t < dt * 1.5) this.add(this.flip.f.name, this.flip.f.pts, ev);

    this.move(dt, C, ev);
    this.pose(dt);
    return ev;
  }

  private startFlip(inp: SkateInput) { this.flip = { f: FLIPS[dirOf(inp)], t: 0 }; }

  private move(dt: number, C: Colliders, ev: SkateEvent[] = []) {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const ox = this.x, oz = this.z, oy = this.y;
    this.x += fx * this.v * dt; this.z += fz * this.v * dt;
    if (this.air) { this.vy -= 18 * dt; this.y += this.vy * dt; }
    let h = ground(this.x, this.z);
    // a wall of a feature: bonk
    if (h > (this.air ? this.y + 0.05 : oy + 0.3)) {
      this.x = ox; this.z = oz; this.v = -this.v * 0.25; h = ground(ox, oz);
      if (!this.air && Math.abs(this.v) > 1.5) ev.push({ kind: 'bonk', text: '' });
    }
    const p = { x: this.x, z: this.z };
    const hit = C.resolve(p, 0.38, this.y);
    if (hit.hit) { this.x = p.x; this.z = p.z; const dot = Math.sin(this.yaw) * hit.nx + Math.cos(this.yaw) * hit.nz; if (dot < -0.5) this.v *= 0.3; }
    if (this.air) {
      // grind: falling onto a rail or ledge edge
      if (this.vy <= 0 && this.bail <= 0) {
        for (const r of RAILS) {
          const dx = r.bx - r.ax, dz = r.bz - r.az, len = Math.hypot(dx, dz);
          const u = ((this.x - r.ax) * dx + (this.z - r.az) * dz) / (len * len);
          if (u < 0.02 || u > 0.98) continue;
          const px = r.ax + dx * u, pz = r.az + dz * u;
          const d = Math.hypot(this.x - px, this.z - pz);
          if (d < 0.5 && this.y <= r.h + 0.12 && oy >= r.h - 0.25) {
            if (this.flip && this.flip.t < this.flip.f.dur * 0.7) break; // still flipping: no catch
            const along = (fx * dx + fz * dz) / len;
            this.grind = { r, t: u * len, len, dir: along >= 0 ? 1 : -1, bal: (Math.random() - 0.5) * 0.3, drift: (Math.random() - 0.5) * 0.6, time: 0 };
            this.yaw = Math.atan2(dx * this.grind.dir, dz * this.grind.dir);
            this.v = Math.max(4, Math.abs(this.v));
            this.landHit = Math.max(2, -this.vy * 0.6);
            this.y = r.h; this.vy = 0;
            this.landSpin(ev);
            this.flip = null; this.grab = null; this.air = false;
            this.add(GRIND_NAMES[r.kind], 100, ev);
            ev.push({ kind: 'grind', text: '' });
            return;
          }
        }
      }
      if (this.y <= h) {
        // landing
        this.y = h; this.air = false; this.crouch = Math.min(1, 0.45 + -this.vy / 10); this.landHit = -this.vy;
        const badFlip = this.flip && this.flip.t < this.flip.f.dur * 0.75;
        const rem = Math.abs(((this.spin % Math.PI) + Math.PI) % Math.PI);
        const off = Math.min(rem, Math.PI - rem);
        if (badFlip || off > 0.85 || this.vy < -15) { this.doBail(ev); this.vy = 0; return; }
        this.landSpin(ev);
        this.flip = null; this.grab = null; this.vy = 0; this.chain = 0;
      }
    } else {
      // off a lip: the climb up to it carries on as lift (a stunt ramp throws you up and out, a curb just drops you).
      // The climb is last step's: this step's drop off the lip would read as a fall
      const climb = this.groundVy;
      this.groundVy = (h - oy) / Math.max(dt, 1e-3);
      if (h < this.y - 0.08) { this.air = true; this.vy = Math.max(0, climb) * 1.15; this.spin = 0; this.groundVy = 0; }
      // up a steep transition to its coping (a bowl wall, the wave at Tobey): the wall runs out under you and you go on
      // up, straight up, into the air over the lip, and come back down the same wall (a stunt ramp is never this steep)
      else if (climb > 3 && climb / Math.max(0.5, Math.abs(this.v)) > 1.2 && this.groundVy < climb * 0.4) {
        this.air = true; this.vy = Math.min(9, climb * 0.95); this.v *= 0.06; this.spin = 0; this.groundVy = 0; this.y = Math.max(h, oy);
      }
      else this.y = h;
    }
  }

  private landSpin(ev: SkateEvent[]) {
    const halves = Math.round(Math.abs(this.spin) / Math.PI);
    if (halves > 0) this.add(`${halves * 180}`, 100 * halves, ev);
    this.spin = 0;
  }

  private pose(dt: number) { this.crouch = Math.max(0, this.crouch - dt * 4); this.wheelSpin += this.v * dt / 0.03; }

  // put Mane and the board where the skater is
  apply(mane: Rig, b: Board, t: number) {
    const yaw = this.yaw + this.spin;
    // leaning into the carve, more the faster it's rolling
    const roll = this.air || this.grind ? 0 : this.steer * Math.min(1, Math.abs(this.v) / 6) * 0.2;
    b.root.position.set(this.x, this.y, this.z); b.root.rotation.set(0, yaw, roll * 0.5);
    b.trick.rotation.set(0, 0, 0); b.trick.position.set(0, 0, 0);
    if (this.flip) {
      const u = Math.min(1, this.flip.t / this.flip.f.dur), e = u * u * (3 - 2 * u);
      b.trick.position.y = Math.sin(u * Math.PI) * 0.35;
      b.trick.rotation.set(this.flip.f.pitch * e, this.flip.f.turn * e, this.flip.f.roll * e);
    }
    if (this.grind) b.trick.rotation.y = this.grind.r.kind === 'rail' ? Math.PI / 2 * 0.9 : 0.35;
    if (this.manual) b.trick.rotation.x = -0.22;
    const lift = this.flip ? Math.sin(Math.min(1, this.flip.t / this.flip.f.dur) * Math.PI) * 0.45 : 0;
    mane.root.position.set(this.x, this.y + 0.13 + lift, this.z);
    mane.root.rotation.set(0, yaw, roll * 1.4);
    // stand sideways on the deck, knees bent
    const crouch = (this.air ? 0.4 : 0.15) + this.crouch * 0.4 + (this.grab ? 0.3 : 0);
    mane.body.rotation.set(0, Math.PI / 2, 0);
    mane.body.position.y = -crouch * 0.14;
    mane.legL.rotation.set(-crouch * 0.6, 0, 0.25); mane.legR.rotation.set(crouch * 0.6, 0, -0.25);
    // pushing: the back foot comes off the deck, sweeps the street and comes back up, the front knee dips with it
    const kick = !this.air && !this.grind && !this.manual ? Math.max(0, Math.sin(this.pushT)) : 0;
    if (kick > 0) { mane.legR.rotation.z = -0.25 - kick * 0.75; mane.legR.rotation.x += kick * 0.3; mane.body.position.y -= kick * 0.05; }
    mane.armL.rotation.set(0, 0, 1.1 + Math.sin(t * 3) * 0.1); mane.armR.rotation.set(0, 0, -1.1 - Math.sin(t * 3 + 1) * 0.1);
    if (this.grab) { mane.armR.rotation.set(0.4, 0, 0.3); mane.body.rotation.z = 0.25; }
    const bal = this.balance;
    if (bal !== null) { mane.body.rotation.x = bal * 0.5; mane.armL.rotation.z = 1.4 + bal * 0.6; mane.armR.rotation.z = -1.4 + bal * 0.6; }
    if (this.bail > 0) {
      const u = 1 - this.bail / 1.3;
      mane.root.position.y = this.y + Math.sin(Math.min(1, u * 2) * Math.PI) * 0.4;
      mane.body.rotation.set(Math.min(1, u * 2.5) * 1.5, Math.PI / 2, 0);
      // lying flat the can's axis runs through the body's origin: lift it by the can's radius (plus a little for a
      // tilted street or dirt) so he lies on the ground, not half under it (Jack, 4 Dec 2026)
      mane.body.position.y = 0.38 * Math.sin(Math.min(1, u * 2.5) * 1.5);
      b.root.position.set(this.x + Math.sin(this.yaw) * u * 2, this.y, this.z + Math.cos(this.yaw) * u * 2);
      b.trick.rotation.z = u * 6;
    }
  }
}

function dirOf(i: SkateInput): Dir {
  if (Math.abs(i.y) > 0.45 && Math.abs(i.y) >= Math.abs(i.x)) return i.y > 0 ? 'up' : 'down';
  if (Math.abs(i.x) > 0.45) return i.x < 0 ? 'left' : 'right';
  return 'none';
}
