// Skateboarding: the plaza at the Fairgrounds (ledges, kickers, a funbox, rails, a manual pad, a bank) and the board
// itself. The trick list is our own: flips and grabs named for the city, spins counted in 180s, grinds with a
// balance meter, manuals, and a combo that keeps going as long as you keep rolling into the next trick.
import * as THREE from 'three';
import type { Colliders } from './collide';
import type { Rig } from './models';
import { type Edge, edgeH, edgesNear, inBox, parkAt, parkGround } from './skatespots';

// ---- the plaza: x 44..98, z 12..118 on the Fairgrounds lawn, east of the Bowl
export const PLAZA = { x0: 44, z0: 12, x1: 98, z1: 118 };
export const PLAZA_DOORS: { side: 'w' | 'e' | 's'; at: number }[] = [{ side: 'w', at: 65 }, { side: 'e', at: 40 }, { side: 'e', at: 95 }, { side: 's', at: 70 }];
export const JAM_SPOT = { x: 50, z: 62 };

export interface Feature { k: 'box' | 'ramp'; x0: number; z0: number; x1: number; z1: number; h0: number; h1: number; axis: 'x' | 'z'; color?: string }
export interface Rail extends Edge { kind: 'rail' | 'ledge' | 'coping' }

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
// a skate park's own surface (its bowls) wins inside the park (skatespots.ts addPark ground)
const gnd = (x: number, z: number) => parkGround(x, z) ?? ground(x, z);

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

// ---- tricks. The everyday tricks carry the real skate names (kickflip, 50-50, indy); the specials, which need a full
// MANE METER, carry the city's (Jack, 5 Dec 2026). The stick picks the trick: none, the four directions, the diagonals
type Dir = 'none' | 'up' | 'down' | 'left' | 'right' | 'ul' | 'ur' | 'dl' | 'dr';
interface Flip { name: string; pts: number; dur: number; roll: number; turn: number; pitch: number; special?: boolean }
const T = Math.PI * 2;
export const FLIPS: Record<Dir, Flip> = {
  none: { name: 'KICKFLIP', pts: 100, dur: 0.4, roll: T, turn: 0, pitch: 0 },
  left: { name: 'HEELFLIP', pts: 100, dur: 0.4, roll: -T, turn: 0, pitch: 0 },
  right: { name: 'POP SHOVE-IT', pts: 100, dur: 0.34, roll: 0, turn: Math.PI, pitch: 0 },
  up: { name: 'IMPOSSIBLE', pts: 150, dur: 0.45, roll: 0, turn: 0, pitch: T },
  down: { name: 'VARIAL FLIP', pts: 150, dur: 0.44, roll: T, turn: Math.PI, pitch: 0 },
  ul: { name: 'HARDFLIP', pts: 175, dur: 0.44, roll: T, turn: 0, pitch: Math.PI },
  ur: { name: '360 FLIP', pts: 225, dur: 0.5, roll: T, turn: T, pitch: 0 },
  dl: { name: 'VARIAL HEELFLIP', pts: 175, dur: 0.44, roll: -T, turn: -Math.PI, pitch: 0 },
  dr: { name: '360 SHOVE-IT', pts: 150, dur: 0.42, roll: 0, turn: T, pitch: 0 },
};
// specials: FLIP while holding GRAB with the MANE METER full. Four directions and none (diagonals use the nearest)
export const SPECIALS: Record<'none' | 'up' | 'down' | 'left' | 'right', Flip> = {
  none: { name: 'BLUFF CITY FLIP', pts: 700, dur: 0.7, roll: T * 2, turn: T, pitch: 0, special: true },
  left: { name: 'RIVERBOAT SHOVE', pts: 650, dur: 0.6, roll: 0, turn: T * 2, pitch: 0, special: true },
  right: { name: 'TRESTLE FLIP', pts: 750, dur: 0.7, roll: -T * 2, turn: 0, pitch: T, special: true },
  up: { name: 'MUD ISLAND FLIP', pts: 800, dur: 0.72, roll: 0, turn: Math.PI, pitch: T * 2, special: true },
  down: { name: 'DOUBLE DRIP', pts: 900, dur: 0.78, roll: T * 2, turn: T * 1.5, pitch: 0, special: true },
};
export const GRABS: Record<Dir, string> = { none: 'INDY', left: 'MELON', right: 'TAIL GRAB', up: 'NOSEGRAB', down: 'METHOD', ul: 'STALEFISH', ur: 'CROSSBONE', dl: 'JAPAN', dr: 'AIRWALK' };
// grinds and slides: which way the board sits on the edge (slide = across it) and how it tips (nose down < 0)
interface Grind { name: string; slide: boolean; tip: number; yo: number }
export const GRINDS: Record<Dir, Grind> = {
  none: { name: '50-50', slide: false, tip: 0, yo: 0 },
  up: { name: 'NOSEGRIND', slide: false, tip: -0.28, yo: 0 },
  down: { name: '5-0', slide: false, tip: 0.28, yo: 0 },
  left: { name: 'BOARDSLIDE', slide: true, tip: 0, yo: 0 },
  right: { name: 'LIPSLIDE', slide: true, tip: 0, yo: Math.PI },
  ul: { name: 'CROOKED GRIND', slide: false, tip: -0.22, yo: 0.45 },
  ur: { name: 'SMITH GRIND', slide: false, tip: 0.22, yo: -0.35 },
  dl: { name: 'FEEBLE GRIND', slide: false, tip: 0.22, yo: 0.35 },
  dr: { name: 'NOSESLIDE', slide: true, tip: -0.2, yo: 0 },
};
// the same trick again in one combo is worth less each time, so a long combo wants variety
const REPEAT = [1, 0.75, 0.5, 0.25, 0.1];
// the MANE METER: banked points fill it, a bail empties it; full, FLIP + GRAB throws a special
const METER_FILL = 5000;

export interface SkateInput { x: number; y: number; ollie: boolean; flip: boolean; grab: boolean; grabPressed: boolean }
// what a landed combo had in it, for the park sessions' goals (skatejam.ts)
export interface ComboStats { grindM: number; manualS: number; airS: number; airH: number; gaps: string[]; tricks: string[]; specials: number }
export interface SkateEvent { kind: 'trick' | 'land' | 'bail' | 'grind' | 'bonk' | 'special' | 'gap'; text: string; pts?: number; stats?: ComboStats; n?: number }
const freshStats = (): ComboStats => ({ grindM: 0, manualS: 0, airS: 0, airH: 0, gaps: [], tricks: [], specials: 0 });

export class Skater {
  x = 0; z = 0; y = 0; vy = 0; yaw = 0; v = 0;
  air = false;
  spin = 0; // yaw turned in the air, radians
  flip: { f: Flip; t: number; n: number } | null = null; // n: 1, or 2 for a double (FLIP again while it's turning)
  grab: { name: string; t: number } | null = null;
  grind: { e: Edge; g: Grind; name: string; t: number; len: number; dir: 1 | -1; bal: number; drift: number; time: number } | null = null;
  manual: { bal: number; time: number; nose: boolean } | null = null;
  bail = 0;
  combo = { names: [] as string[], pts: 0, stats: freshStats() };
  chain = 0; // seconds since you landed: the combo stays open for a beat so you can link the next trick
  meter = 0; // MANE METER, 0..1
  private groundVy = 0;
  private airFrom = { x: 0, z: 0, y: 0 };
  private airT = 0;
  private near: Edge[] = [];
  best = 0;
  crouch = 0;
  wheelSpin = 0;
  // feel: the steer eases in (the board carves instead of snapping), the rider leans into the carve, a push is a
  // kick of the back foot, and how hard the last touchdown was (main.ts squashes Mane and dips the camera on it)
  steer = 0;
  pushT = 0;
  landHit = 0;

  start(x: number, z: number, yaw: number, v: number) {
    Object.assign(this, { x, z, yaw, v, y: gnd(x, z), vy: 0, air: false, spin: 0, flip: null, grab: null, grind: null, manual: null, bail: 0, chain: 0 });
    this.combo = { names: [], pts: 0, stats: freshStats() };
  }

  get balance() { return this.grind ? this.grind.bal : this.manual ? this.manual.bal : null; }
  get mult() { return Math.max(1, this.combo.names.length); }
  get comboText() { const n = this.combo.names; return n.length ? `${n.length > 4 ? '... + ' : ''}${n.slice(-4).join(' + ')}` : ''; }
  get comboValue() { return Math.round(this.combo.pts) * this.mult; }
  get comboBase() { return Math.round(this.combo.pts); }

  // a trick into the combo; the same name again is worth less (REPEAT), and the meter fills a little
  private add(name: string, pts: number, ev: SkateEvent[]) {
    const seen = this.combo.names.filter((n) => n === name).length;
    const k = REPEAT[Math.min(seen, REPEAT.length - 1)];
    this.combo.names.push(name); this.combo.pts += pts * k; this.combo.stats.tricks.push(name);
    this.meter = Math.min(1, this.meter + (pts * k) / METER_FILL);
    ev.push({ kind: 'trick', text: name, pts: Math.round(pts * k) });
  }
  // the repeat factor for something that keeps scoring while you hold it (a grind, a grab, a manual)
  private held(name: string) { const seen = this.combo.names.filter((n) => n === name).length; return REPEAT[Math.min(Math.max(0, seen - 1), REPEAT.length - 1)]; }
  private bank(ev: SkateEvent[]) {
    if (!this.combo.names.length) return;
    const total = this.comboValue, n = this.combo.names.length;
    this.meter = Math.min(1, this.meter + total / (METER_FILL * 4));
    ev.push({ kind: 'land', text: n > 1 ? `${n}X COMBO` : this.combo.names[0], pts: total, n, stats: this.combo.stats });
    this.combo = { names: [], pts: 0, stats: freshStats() };
  }
  private doBail(ev: SkateEvent[]) {
    this.bail = 1.3; this.v *= 0.2; this.flip = null; this.grab = null; this.grind = null; this.manual = null; this.spin = 0;
    this.combo = { names: [], pts: 0, stats: freshStats() }; this.meter = 0;
    ev.push({ kind: 'bail', text: 'BAIL!' });
  }
  private takeOff(vy: number) {
    this.air = true; this.vy = vy; this.spin = 0; this.airT = 0; this.manual = null; this.chain = 0;
    this.airFrom = { x: this.x, z: this.z, y: this.y };
  }

  update(dt: number, inp: SkateInput, C: Colliders, boost: number): SkateEvent[] {
    const ev: SkateEvent[] = [];
    if (this.bail > 0) {
      this.bail -= dt; this.v *= Math.exp(-dt * 4);
      this.move(dt, C);
      return ev;
    }
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const dir = dirOf(inp); this.lockDir = dir;

    // ---- on a rail, a ledge, a bench, the coping
    if (this.grind) {
      const g = this.grind, e = g.e;
      if (e.gone?.()) { this.grind = null; this.takeOff(0); this.pose(dt); return ev; }
      g.time += dt;
      // down a handrail the board picks up speed, up one it slows
      const slope = ((e.hb ?? e.h) - e.h) / g.len * g.dir;
      this.v = Math.max(3, Math.min(14, Math.abs(this.v) - 9.8 * slope * dt * 0.8));
      const step = g.dir * this.v * dt;
      g.t += step; this.combo.stats.grindM += Math.abs(step);
      g.drift += (Math.random() - 0.5) * dt * 2.5 + Math.sign(g.bal || 0.01) * dt * (0.35 + g.time * 0.18);
      g.bal += (g.drift - inp.x * 2.4) * dt;
      g.drift *= Math.exp(-dt * 0.5);
      this.combo.pts += (120 + (e.kind === 'rail' ? 40 : 0) + (g.g.slide ? 20 : 0)) * dt * this.held(g.name);
      const u = g.t / g.len;
      this.x = e.ax + (e.bx - e.ax) * u; this.z = e.az + (e.bz - e.az) * u; this.y = edgeH(e, Math.max(0, Math.min(1, u)));
      if (Math.abs(g.bal) > 1) { this.grind = null; this.air = true; this.vy = 0; this.doBail(ev); return ev; }
      if (inp.ollie || inp.flip) {
        this.grind = null; this.takeOff(5.5 * boost);
        if (inp.flip) this.startFlip(inp, dir, ev);
      } else if ((u < 0 || u > 1) && !this.chainOn(g, u)) { this.grind = null; this.takeOff(1.5); }
      else if (inp.grabPressed && GRINDS[dir] !== g.g) {
        // switch to another grind on the same edge: it joins the combo
        g.g = GRINDS[dir]; g.name = grindName(g.g, e); g.bal *= 0.6; this.add(g.name, 100, ev); ev.push({ kind: 'grind', text: '' });
      }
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
      if (inp.y < -0.2 && !this.manual) this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 9 * -inp.y * dt);
      this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 0.35 * dt);
      // slopes speed you up going down and slow you going up
      const ahead = gnd(this.x + fx * 0.3, this.z + fz * 0.3) - gnd(this.x - fx * 0.3, this.z - fz * 0.3);
      this.v -= 9.8 * (ahead / 0.6) * dt * 0.9;
      this.v = Math.max(-9, Math.min(top * 1.2, this.v));
      this.yaw -= this.steer * 2.3 * dt * Math.min(1, 0.4 + Math.abs(this.v) / 6) * (this.v < -0.5 ? -1 : 1);
      if (this.manual) {
        // balance with up/down: the board tips the way it's already going, more the longer you hold it
        const m = this.manual; m.time += dt; this.combo.stats.manualS += dt;
        m.bal += (Math.sin(m.time * 2.3) * 0.6 + Math.sign(m.bal || 0.01) * (0.4 + m.time * 0.2) - inp.y * 2.2) * dt;
        this.combo.pts += 100 * dt * this.held(m.nose ? 'NOSE MANUAL' : 'MANUAL');
        if (Math.abs(m.bal) > 1) this.doBail(ev);
        else if (inp.grabPressed || Math.abs(this.v) < 1) { this.manual = null; this.chain = 0; }
      } else if (inp.grabPressed && Math.abs(this.v) > 2) {
        const nose = dir === 'up' || dir === 'ul' || dir === 'ur';
        this.manual = { bal: (Math.random() - 0.5) * 0.2, time: 0, nose }; this.add(nose ? 'NOSE MANUAL' : 'MANUAL', 50, ev);
      }
      if (!this.manual && this.combo.names.length) { this.chain += dt; if (this.chain > 0.6) this.bank(ev); }
      if ((inp.ollie || inp.flip) && this.bail <= 0) {
        this.takeOff(5.6 * (boost > 1 ? 1.2 : 1) + Math.max(0, this.groundVy) * 0.9);
        this.crouch = 0;
        if (inp.flip) this.startFlip(inp, dir, ev);
      }
    } else {
      // ---- in the air
      this.airT += dt; this.combo.stats.airS += dt;
      this.combo.stats.airH = Math.max(this.combo.stats.airH, this.y - this.airFrom.y);
      this.spin -= inp.x * 6.8 * dt;
      // and a little steer on the way down: lean the line left or right to line up the landing
      this.yaw -= inp.x * 0.45 * dt;
      if (inp.flip) {
        // FLIP again while the board's still turning: a double (once)
        if (this.flip && this.flip.n === 1 && !this.flip.f.special && this.flip.t < this.flip.f.dur * 0.7) {
          this.flip.n = 2; this.add(`DOUBLE ${this.flip.f.name}`, this.flip.f.pts * 1.5, ev);
        } else if (!this.flip && !this.grab) this.startFlip(inp, dir, ev);
        else if (!this.flip && this.grab && this.meter >= 1) { this.grab = null; this.startFlip(inp, dir, ev); }
      }
      if (inp.grab && !this.flip) {
        if (!this.grab) { const n = GRABS[dir]; this.grab = { name: n, t: 0 }; this.add(n, 100, ev); }
        this.grab.t += dt; this.combo.pts += 250 * dt * this.held(this.grab.name);
      } else if (this.grab && !inp.grab) this.grab = null;
    }
    if (this.flip) {
      const f = this.flip; f.t += dt;
      if (f.t >= f.f.dur * f.n) this.flip = null;
    }

    this.move(dt, C, ev);
    this.pose(dt);
    return ev;
  }

  // FLIP: a flip trick by the stick; held GRAB with a full meter makes it a special
  private startFlip(inp: SkateInput, dir: Dir, ev: SkateEvent[]) {
    if (inp.grab && this.meter >= 1) {
      const f = SPECIALS[dir4(dir)];
      this.flip = { f, t: 0, n: 1 }; this.add(f.name, f.pts, ev); this.combo.stats.specials++;
      ev.push({ kind: 'special', text: f.name });
      return;
    }
    const f = FLIPS[dir]; this.flip = { f, t: 0, n: 1 }; this.add(f.name, f.pts, ev);
  }

  private move(dt: number, C: Colliders, ev: SkateEvent[] = []) {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const ox = this.x, oz = this.z, oy = this.y;
    this.x += fx * this.v * dt; this.z += fz * this.v * dt;
    if (this.air) { this.vy -= 18 * dt; this.y += this.vy * dt; }
    let h = gnd(this.x, this.z);
    // a wall of a feature: bonk
    // (in the air against where the board was last step: falling past the ground in one step is a landing, not a wall)
    if (h > (this.air ? Math.max(this.y, oy) + 0.1 : oy + 0.3)) {
      const fast = Math.abs(this.v) > 7;
      this.x = ox; this.z = oz; this.v = -this.v * 0.25; h = gnd(ox, oz);
      if (this.air && fast && this.bail <= 0) { this.doBail(ev); return; }
      if (!this.air && Math.abs(this.v) > 1.5) ev.push({ kind: 'bonk', text: '' });
    }
    const edges = this.air ? edgesNear(this.x, this.z, this.near) : null;
    // in the air over a bench or a planter, its round collider would push the board off before it could land on the
    // seat: near an edge that's below the board, only walls count
    const overEdge = !!edges && edges.some((e) => { const q = onEdge(e, this.x, this.z); return q && q.d < 1.2 && this.y > edgeH(e, q.u) - 0.15; });
    const p = { x: this.x, z: this.z };
    const hit = C.resolve(p, 0.38, this.y, overEdge);
    if (hit.hit) {
      this.x = p.x; this.z = p.z; const dot = Math.sin(this.yaw) * hit.nx + Math.cos(this.yaw) * hit.nz;
      if (dot < -0.5) { if (this.air && Math.abs(this.v) > 8 && this.bail <= 0) { this.doBail(ev); return; } this.v *= 0.3; }
    }
    if (this.air && edges) {
      // grind: falling onto a rail or an edge
      if (this.vy <= 0 && this.bail <= 0) {
        for (const e of edges) {
          if (e.gone?.()) continue;
          const q = onEdge(e, this.x, this.z);
          if (!q || q.u < 0.02 || q.u > 0.98) continue;
          const eh = edgeH(e, q.u);
          if (q.d < 0.5 && this.y <= eh + 0.12 && oy >= eh - 0.25) {
            if (this.flip && this.flip.t < this.flip.f.dur * this.flip.n * 0.7) break; // still flipping: no catch
            const dx = e.bx - e.ax, dz = e.bz - e.az, len = Math.hypot(dx, dz);
            const along = (fx * dx + fz * dz) / len;
            // only rolling along it locks on: straight up and down a bowl wall past the coping (a vert air) or coming
            // down square across a rail doesn't
            if (Math.abs(this.v * along) < 1.5) continue;
            const dir = along >= 0 ? 1 : -1;
            const g = GRINDS[this.lockDir];
            this.landSpin(ev); this.gapCheck(ev);
            this.grind = { e, g, name: grindName(g, e), t: q.u * len, len, dir, bal: (Math.random() - 0.5) * 0.3, drift: (Math.random() - 0.5) * 0.6, time: 0 };
            this.yaw = Math.atan2(dx * dir, dz * dir);
            this.v = Math.max(4, Math.abs(this.v));
            this.landHit = Math.max(2, -this.vy * 0.6);
            this.y = eh; this.vy = 0;
            this.flip = null; this.grab = null; this.air = false;
            this.add(this.grind.name, 100, ev);
            ev.push({ kind: 'grind', text: '' });
            return;
          }
        }
      }
    }
    if (this.air) {
      if (this.y <= h) {
        // landing
        this.y = h; this.air = false; this.crouch = Math.min(1, 0.45 + -this.vy / 10); this.landHit = -this.vy;
        const badFlip = this.flip && this.flip.t < this.flip.f.dur * this.flip.n * 0.75;
        const rem = Math.abs(((this.spin % Math.PI) + Math.PI) % Math.PI);
        const off = Math.min(rem, Math.PI - rem);
        if (badFlip || off > 0.85 || this.vy < -15) { this.doBail(ev); this.vy = 0; return; }
        this.landSpin(ev); this.gapCheck(ev);
        this.flip = null; this.grab = null; this.vy = 0; this.chain = 0;
      }
    } else {
      // off a lip: the climb up to it carries on as lift (a stunt ramp throws you up and out, a curb just drops you).
      // The climb is last step's: this step's drop off the lip would read as a fall
      const climb = this.groundVy;
      this.groundVy = (h - oy) / Math.max(dt, 1e-3);
      if (h < this.y - 0.08) { this.takeOff(Math.max(0, climb) * 1.15); this.groundVy = 0; }
      // up a steep transition to its coping (a bowl wall, the wave at Tobey): the wall runs out under you and you go on
      // up, straight up, into the air over the lip, and come back down the same wall (a stunt ramp is never this steep)
      else if (climb > 3 && climb / Math.max(0.5, Math.abs(this.v)) > 1.2 && this.groundVy < climb * 0.4) {
        this.takeOff(Math.min(9, climb * 0.95)); this.v *= 0.06; this.groundVy = 0; this.y = Math.max(h, oy);
      }
      else this.y = h;
    }
  }
  // off the end of an edge onto the next piece of the same run (a bowl's coping comes in short pieces round its curve):
  // the grind carries on, same trick, same balance
  private chainOn(g: NonNullable<Skater['grind']>, u: number) {
    const e = g.e, endB = u > 1, px = endB ? e.bx : e.ax, pz = endB ? e.bz : e.az, ph = endB ? (e.hb ?? e.h) : e.h;
    const hx = (endB ? e.bx - e.ax : e.ax - e.bx) / g.len, hz = (endB ? e.bz - e.az : e.az - e.bz) / g.len; // heading off the end
    // the next piece starts at this end, or runs past it (two runs of coping that overlap where two bowls meet)
    for (const n of edgesNear(px, pz, this.near)) {
      if (n === e || n.gone?.()) continue;
      const q = onEdge(n, px, pz); if (!q || q.d > 0.45 || q.u < -0.15 || q.u > 1.15) continue;
      const len = Math.hypot(n.bx - n.ax, n.bz - n.az); if (len < 0.2) continue;
      const ux = (n.bx - n.ax) / len, uz = (n.bz - n.az) / len, dot = ux * hx + uz * hz;
      if (Math.abs(dot) < 0.5) continue; // a sharp corner: you come off
      const dir: 1 | -1 = dot > 0 ? 1 : -1, t = Math.max(0, Math.min(1, q.u)) * len;
      if ((dir > 0 && len - t < 0.15) || (dir < 0 && t < 0.15) || Math.abs(edgeH(n, t / len) - ph) > 0.3) continue; // nothing left of it that way
      g.e = n; g.len = len; g.dir = dir; g.t = t; g.name = grindName(g.g, n);
      this.yaw = Math.atan2(ux * dir, uz * dir);
      return true;
    }
    return false;
  }
  // the stick as it is when the board meets an edge picks the grind
  private lockDir: Dir = 'none';

  private landSpin(ev: SkateEvent[]) {
    const halves = Math.round(Math.abs(this.spin) / Math.PI);
    if (halves > 0) this.add(`${halves * 180}`, 100 * halves, ev);
    this.spin = 0;
  }
  // a named gap in a park: took off in its `from`, came down (or locked on) in its `to`
  private gapCheck(ev: SkateEvent[]) {
    const p = parkAt(this.x, this.z, 10);
    if (!p?.gaps) return;
    for (const g of p.gaps) if (inBox(g.from, this.airFrom.x, this.airFrom.z) && inBox(g.to, this.x, this.z)) {
      this.add(g.name, g.pts, ev); this.combo.stats.gaps.push(g.name); ev.push({ kind: 'gap', text: g.name, pts: g.pts });
    }
  }

  private pose(dt: number) { this.crouch = Math.max(0, this.crouch - dt * 4); this.wheelSpin += this.v * dt / 0.03; }

  // put Mane and the board where the skater is
  apply(mane: Rig, b: Board, t: number) {
    const yaw = this.yaw + this.spin;
    // leaning into the carve, more the faster it's rolling
    const roll = this.air || this.grind ? 0 : this.steer * Math.min(1, Math.abs(this.v) / 6) * 0.2;
    b.root.position.set(this.x, this.y, this.z); b.root.rotation.set(0, yaw, roll * 0.5);
    b.trick.rotation.set(0, 0, 0); b.trick.position.set(0, 0, 0);
    let lift = 0;
    if (this.flip) {
      const f = this.flip.f, n = this.flip.n, u = Math.min(1, this.flip.t / (f.dur * n)), e = u * u * (3 - 2 * u);
      b.trick.position.y = Math.sin(u * Math.PI) * (f.special ? 0.55 : 0.35);
      b.trick.rotation.set(f.pitch * n * e, f.turn * n * e, f.roll * n * e);
      lift = Math.sin(u * Math.PI) * (f.special ? 0.7 : 0.45);
    }
    if (this.grind) { const g = this.grind.g; b.trick.rotation.set(g.tip, g.slide ? Math.PI / 2 * 0.9 : g.yo, 0); }
    if (this.manual) b.trick.rotation.x = this.manual.nose ? 0.22 : -0.22;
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
    // grabs: the hand goes down to the deck: front hand for the nose grabs, back hand for the tail, both for a few
    if (this.grab) {
      const n = this.grab.name, front = n === 'NOSEGRAB' || n === 'MELON' || n === 'CROSSBONE' || n === 'JAPAN';
      const arm = front ? mane.armL : mane.armR;
      arm.rotation.set(0.4, 0, front ? -0.3 : 0.3); mane.body.rotation.z = front ? -0.25 : 0.25;
      if (n === 'METHOD' || n === 'STALEFISH') { mane.body.rotation.x = -0.35; mane.legL.rotation.x -= 0.5; mane.legR.rotation.x -= 0.5; }
      if (n === 'AIRWALK') { mane.legL.rotation.x -= 0.9; mane.legR.rotation.x += 0.6; }
    }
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

const grindName = (g: Grind, e: Edge) => e.name ? `${g.name} ON ${e.name}` : g.name;
// where (x, z) falls along an edge (u 0..1) and how far off its line it is
function onEdge(e: Edge, x: number, z: number) {
  const dx = e.bx - e.ax, dz = e.bz - e.az, l2 = dx * dx + dz * dz;
  if (l2 < 0.01) return null;
  const u = ((x - e.ax) * dx + (z - e.az) * dz) / l2;
  return { u, d: Math.hypot(x - (e.ax + dx * u), z - (e.az + dz * u)) };
}
export function dirOf(i: { x: number; y: number }): Dir {
  const m = Math.hypot(i.x, i.y);
  if (m < 0.45) return 'none';
  // eight ways, 45 degrees each
  const a = Math.atan2(i.y, i.x) / (Math.PI / 4), k = ((Math.round(a) % 8) + 8) % 8;
  return (['right', 'ur', 'up', 'ul', 'left', 'dl', 'down', 'dr'] as Dir[])[k];
}
const dir4 = (d: Dir): 'none' | 'up' | 'down' | 'left' | 'right' => d === 'ul' || d === 'ur' ? 'up' : d === 'dl' || d === 'dr' ? 'down' : d;
