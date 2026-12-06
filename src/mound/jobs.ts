// Side jobs (Jack, 5 Dec 2026): the GTA-style work you start from inside a ride, on top of the taxi fares.
//   PARAMEDIC   Medic One: people wilting on the curb, load them up (three at a time), run them to a real hospital.
//   FIREFIGHTER Engine 9: cars and dumpsters on fire, hose them out with the roof cannon before the clock runs out.
//   VIGILANTE   any patrol car: a paper-tag speeder runs, ram it or soak it till it gives up.
//   WATER RUN   Big Blue (or a delivery van / box truck): cases of MEMPHYS Water to doors across town; crashes break bottles.
//   STREET RACE the checkered beams: stop in one in any car, three rivals, checkpoints along real streets.
// Start: N on a keyboard, R3 on a pad, the JOB button on a phone; the sirens in Medic One, Engine 9 or a patrol car
// start that one too. The same button quits. Out of the ride for ten seconds and the job's over.
// Everything lives here; main.ts passes a JobHost and calls step / wet / key / sirens / icons.
import * as THREE from 'three';
import { makeBeam, makeTag, type CarModel, type Rig } from './models';
import type { Pose } from './people';
import type { MapIcon } from './bigmap';
import type { WetHit } from './blasters';
import { track } from './analytics';

export type JobKind = 'medic' | 'fire' | 'vigil' | 'deliver' | 'race';
export interface JobSave { medic: number; fire: number; vigil: number; runs: number; races: Record<string, number>; wins: string[]; done: string[] }
export const EMPTY_JOBS = (): JobSave => ({ medic: 0, fire: 0, vigil: 0, runs: 0, races: {}, wins: [], done: [] });
// the ride Mane is in: main.ts's Veh (only what the jobs read and push around)
export interface JobCar { x: number; z: number; yaw: number; v: number; air: boolean; dmg: number; home: boolean; model: CarModel; sirenOn?: boolean; lights?: unknown; cannon?: unknown }
type P2 = { x: number; z: number };
type Spot = P2 & { yaw: number };
export interface JobHost {
  scene: THREE.Scene; puff: THREE.Texture; real: boolean;
  toast(big: string, small?: string, ms?: number): void;
  obj(text: string | null): void; // the objective line; null = back to the idle text
  pay(n: number): void;
  sfx(name: string, vol?: number, rate?: number): void;
  say(who: string, line: string, x: number, y: number, z: number, ms?: number): void;
  car(): JobCar | null; // the ride Mane's driving, null on foot
  busy(): string; // why a job can't start now ('' = free)
  curbs(a: P2, r0: number, r1: number, len: number): Spot[]; // free curb spots (right-hand side, facing the traffic)
  path(a: P2, b: P2, yaw?: number): P2[]; // along the streets ([] off the real map)
  person(seed: number): Rig; pose(r: Rig, p: Pose): void; walk(r: Rig, t: number): void; drop(r: Rig): void;
  carModel(id: string): CarModel;
  traffic(): { x: number; z: number; v: number }[];
  save: JobSave; write(): void;
}

// ER hospitals by their real names (medical district): where Medic One takes them
export const ER: (P2 & { name: string })[] = [
  { name: 'REGIONAL ONE HEALTH', x: -2990, z: -1340 },
  { name: 'LE BONHEUR CHILDREN\'S HOSPITAL', x: -2900, z: -1560 },
  { name: 'METHODIST UNIVERSITY HOSPITAL', x: -1880, z: -780 },
];
export const MEDIC_HOME = { x: -3040, z: -1300 }; // where Medic One waits (by Regional One)
// street races: from a start to a finish, along whatever streets the map says is quickest
export const RACES = [
  { id: 'riverside', name: 'RIVERSIDE SPRINT', a: { x: -5380, z: -980 }, b: { x: -4960, z: -1950 } },
  { id: 'union', name: 'UNION AVENUE DASH', a: { x: -3700, z: -1230 }, b: { x: -900, z: -620 } },
  { id: 'lamar', name: 'LAMAR LINE', a: { x: -2250, z: -120 }, b: { x: 350, z: 1500 } },
  { id: 'poplar', name: 'POPLAR TO THE PARK', a: { x: -3600, z: -1900 }, b: { x: -700, z: -1250 } },
];
const RACE_PAY = [400, 160, 60, 0];
const RIVALS = ['bluff-v8', 'velari', 'backbeat', 'unlimited', 'sunliner'];
const SUSPECTS = ['unlimited', 'ultima'];
const DELIVERY = new Set(['dockhand', 'crossdock', 'parcel-compact', 'haulwell', 'haulwell-long', 'delta-cold-chain', 'press-and-fold']);
const LAST = 10; // the level that finishes paramedic / firefighter / vigilante
const NAMES: Record<JobKind, string> = { medic: 'PARAMEDIC', fire: 'FIREFIGHTER', vigil: 'VIGILANTE', deliver: 'MEMPHYS WATER RUN', race: 'STREET RACE' };
const SICK = ['WHEW... IT\'S HOT OUT HERE.', 'I THINK I NEED A MINUTE.', 'SOMEBODY CALL... OH, THERE Y\'ALL ARE.', 'MY HEAD IS SPINNING.'];
const COLD = ['MEMPHYS WATER! FINALLY!', 'RIGHT ON TIME, MANE!', 'THE WHOLE OFFICE IS THIRSTY!', 'PUT IT ON MY TAB. KIDDING!'];
const CAUGHT = ['ALL RIGHT, ALL RIGHT!', 'IT\'S A PAPER TAG, MAN, IT\'S LEGAL!', 'I WAS LATE FOR SOMETHING!', 'MY CAR! IT\'S SOAKED!'];
const clock = (t: number) => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
const dist = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.z - b.z);
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const angDiff = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

// a car that drives itself along a line of street points (rivals, the suspect): speed from the bends ahead
class Runner {
  pts: P2[] = []; cum: number[] = []; s = 0; v = 0; yaw = 0; x = 0; z = 0; off = 1.8; offNow = 1.8; done = false; spin = 0;
  constructor(public model: CarModel, public top: number) { model.root.userData.tilt = [model.length, model.width]; }
  setPath(pts: P2[], from?: P2) {
    this.pts = from ? [from, ...pts] : pts; this.cum = [0];
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + dist(this.pts[i], this.pts[i - 1]));
    this.s = 0; this.done = this.pts.length < 2;
  }
  get len() { return this.cum[this.cum.length - 1] ?? 0; }
  at(s: number) {
    const c = this.cum; let i = 1;
    while (i < c.length - 1 && c[i] < s) i++;
    const a = this.pts[i - 1], b = this.pts[i] ?? a, L = c[i] - c[i - 1] || 1, t = Math.max(0, Math.min(1, (s - c[i - 1]) / L));
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
  }
  // the sharpest turn in the next stretch: how fast to take it
  want(skill: number) {
    const h = this.at(this.s + 4).yaw; let turn = 0;
    for (const d of [15, 30, 45]) turn = Math.max(turn, Math.abs(angDiff(this.at(this.s + d).yaw, h)));
    return Math.max(9, this.top * skill * (1 - 0.62 * Math.min(1, turn / 1.3)));
  }
  step(dt: number, target: number) {
    if (this.done) { this.v = Math.max(0, this.v - 14 * dt); }
    else this.v += Math.max(-14 * dt, Math.min(6.5 * dt, target - this.v));
    this.s = Math.min(this.len, this.s + this.v * dt);
    if (this.s >= this.len - 0.5) this.done = true;
    const p = this.at(this.s), ahead = this.at(this.s + 6);
    this.offNow += (this.off - this.offNow) * Math.min(1, dt * 1.5);
    const want = Math.atan2(ahead.x - p.x, ahead.z - p.z);
    this.yaw += angDiff(want, this.yaw) * Math.min(1, dt * 6);
    // the right-hand side of the street (curbs are on the right: x - dz, z + dx)
    this.x = p.x - Math.cos(p.yaw) * this.offNow; this.z = p.z + Math.sin(p.yaw) * this.offNow;
    this.place(dt);
  }
  place(dt: number) {
    const r = this.model.root; r.position.set(this.x, 0, this.z); r.rotation.set(0, this.yaw + this.spin, 0);
    for (const w of this.model.wheels) w.rotation.x += (this.v * dt) / 0.36;
  }
}

type Patient = { rig: Rig; at: Spot; beam: THREE.Group; tag: THREE.Sprite; state: 'wait' | 'board' | 'aboard' | 'done'; t: number };
type Fire = { at: Spot; x: number; z: number; r: number; hp: number; site: THREE.Group; flames: THREE.Mesh[]; puffs: THREE.Sprite[]; beam: THREE.Group; out: number };
type Stop = { at: Spot; rig: Rig; beam: THREE.Group; tag: THREE.Sprite; cases: number; gone: boolean };

export class Jobs {
  kind: JobKind | null = null;
  level = 0; t = 0; away = 0; car: JobCar | null = null; cash = 0;
  private marks: THREE.Object3D[] = []; // whatever this job put in the scene
  private dmg0 = 0; private hold = 0; private bumpT = 0; private pending = false;
  // paramedic
  patients: Patient[] = []; aboard = 0; private er: (Spot & { name: string }) | null = null; private erMark: THREE.Object3D[] = [];
  // firefighter
  fires: Fire[] = [];
  // vigilante
  suspect: { r: Runner; hp: number; caught: number; rig: Rig | null; t: number; tag: THREE.Sprite } | null = null;
  // delivery
  stops: Stop[] = []; stopI = 0; cargo = 100; legT = 0;
  // street race
  race: { def: (typeof RACES)[number]; path: P2[]; checks: P2[]; i: number; rivals: Runner[]; skill: number[]; place: number; t: number; count: number; finished: number; beam: THREE.Group | null; you: number } | null = null;
  private starts: { def: (typeof RACES)[number]; at: Spot; beam: THREE.Group; tag: THREE.Sprite; path: P2[] | null }[] = [];
  private flameM = new THREE.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, opacity: 0.85, toneMapped: false });
  private flameM2 = new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0.8, toneMapped: false });
  private flameG = new THREE.ConeGeometry(0.32, 1.3, 7);

  constructor(private h: JobHost) {
    if (!h.real) return;
    // the race starts: a checkered pink beam at a curb near each start
    for (const def of RACES) {
      const at = h.curbs(def.a, 0, 160, 8).sort((p, q) => dist(p, def.a) - dist(q, def.a))[0];
      if (!at) continue;
      const beam = makeBeam('#ff3aa0'); beam.scale.set(1.2, 0.3, 1.2); beam.position.set(at.x, 0, at.z);
      const tag = makeTag(`STREET RACE · ${def.name}`, '#ffb0e0'); tag.position.set(at.x, 3.6, at.z);
      h.scene.add(beam, tag);
      this.starts.push({ def, at, beam, tag, path: null });
    }
  }

  /** what this ride's job is ('' = none) */
  kindFor(c: JobCar): JobKind | '' {
    const id = c.model.style.id ?? '';
    if (id === 'medic-one') return 'medic';
    if (c.cannon) return 'fire';
    if (c.lights) return 'vigil';
    if (c.home || DELIVERY.has(id)) return 'deliver';
    return '';
  }
  hint(c: JobCar): string {
    const k = this.kindFor(c);
    return k === 'medic' ? 'SIRENS ON (OR N / R3 / JOB) FOR PARAMEDIC CALLS' : k === 'fire' ? 'SIRENS ON (OR N / R3 / JOB) FOR FIRE CALLS. HOLD FIRE FOR THE CANNON'
      : k === 'vigil' ? 'N / R3 / JOB FOR VIGILANTE: RUN DOWN THE PAPER-TAG SPEEDERS' : k === 'deliver' ? 'N / R3 / JOB FOR A MEMPHYS WATER RUN' : '';
  }
  get on() { return this.kind !== null; }

  /** the job button in a ride: quit the job that's on, or start this ride's. false = this ride has no job */
  key(c: JobCar): boolean {
    if (this.kind) { this.end('JOB OVER', `${NAMES[this.kind]} · YOU CALLED IT${this.cash ? ` · $${this.cash} EARNED` : ''}`); return true; }
    const k = this.kindFor(c); if (!k) return false;
    this.start(k, c); return true;
  }
  /** the sirens just came on: on duty, if that's the ride's job */
  sirens(c: JobCar) { if (!this.kind) { const k = this.kindFor(c); if (k === 'medic' || k === 'fire' || k === 'vigil') this.start(k, c); } }

  start(k: JobKind, c: JobCar) {
    const why = this.h.busy(); if (why) { this.h.toast('NOT NOW', why, 1600); return; }
    if (!this.h.real && k !== 'deliver') { this.h.toast('NO CALLS ON THIS MAP', '', 1400); return; }
    this.kind = k; this.car = c; this.level = 0; this.cash = 0; this.away = 0; this.dmg0 = c.dmg;
    this.h.sfx('select', 0.5);
    if (k === 'medic' || k === 'fire' || k === 'vigil') this.nextLevel();
    else if (k === 'deliver') this.startRun();
  }

  // ---------- the frame
  step(dt: number) {
    this.bumpT -= dt;
    for (const s of this.starts) { const show = !this.kind; s.beam.visible = s.tag.visible = show; if (show) s.beam.rotation.y += dt * 0.6; }
    if (!this.kind) { this.raceStart(); return; }
    const c = this.h.car();
    if (!c || c !== this.car) {
      this.away += dt;
      if (this.away > 10) { this.end('JOB OVER', 'YOU LEFT THE RIDE'); return; }
      this.h.obj(`${NAMES[this.kind]} · GET BACK IN · ${Math.ceil(10 - this.away)} S`);
      this.animate(dt);
      return;
    }
    this.away = 0;
    if (this.hold > 0) { this.hold -= dt; this.animate(dt); if (this.hold <= 0 && this.pending) { this.pending = false; this.nextLevel(); } return; }
    // a hard hit
    const hit = c.dmg - this.dmg0; this.dmg0 = c.dmg;
    switch (this.kind) {
      case 'medic': this.medicStep(dt, c, hit); break;
      case 'fire': this.fireStep(dt, c); break;
      case 'vigil': this.vigilStep(dt, c); break;
      case 'deliver': this.runStep(dt, c, hit); break;
      case 'race': this.raceStep(dt, c); break;
    }
    this.animate(dt);
  }

  private nextLevel() {
    this.clearMarks();
    this.level++;
    const L = this.level, c = this.car!;
    if (this.kind === 'medic') {
      const n = Math.min(L, 8), spots = this.spread(c, n, 90, 260 + L * 35, 1.3);
      if (!spots.length) { this.end('NO CALLS', 'TRY A BUSIER PART OF TOWN'); return; }
      this.patients = spots.map((at) => this.patient(at)); this.aboard = 0;
      this.t = 20 + spots.reduce((a, p) => a + dist(p, c) / 9, 0) + spots.length * 6;
      this.h.toast(`PARAMEDIC · LEVEL ${L}`, `${spots.length} ${spots.length > 1 ? 'PEOPLE' : 'PERSON'} DOWN IN THE HEAT. PICK THEM UP, THREE AT A TIME, AND RUN THEM TO THE ER.`, 2800);
    } else if (this.kind === 'fire') {
      const n = Math.min(1 + Math.floor((L - 1) / 2), 4), spots = this.spread(c, n, 110, 280 + L * 30, 4);
      if (!spots.length) { this.end('NO CALLS', 'TRY A BUSIER PART OF TOWN'); return; }
      this.fires = spots.map((at, i) => this.fire(at, i % 2 === 0 || L > 4));
      this.t = 35 + spots.reduce((a, p) => a + dist(p, c) / 8, 0) + n * 12;
      this.h.toast(`FIREFIGHTER · LEVEL ${L}`, `${n} FIRE${n > 1 ? 'S' : ''} CALLED IN. GET THERE AND HOLD FIRE ON THE ROOF CANNON.`, 2800);
    } else if (this.kind === 'vigil') {
      if (!this.spawnSuspect(c)) { this.end('NO CALLS', 'NOBODY SPEEDING AROUND HERE'); return; }
      this.t = 100;
      this.h.toast(`VIGILANTE · LEVEL ${L}`, 'A PAPER-TAG SPEEDER IS RUNNING. RAM IT OR SOAK IT TILL THEY PULL OVER.', 2800);
    }
  }
  private levelDone() {
    const L = this.level, k = this.kind as 'medic' | 'fire' | 'vigil', bonus = L * L * 10 + 50;
    this.payOut(bonus); track('job_level', { job: k, level: L });
    if (L > this.h.save[k]) { this.h.save[k] = L; }
    if (L >= LAST && !this.h.save.done.includes(k)) {
      this.h.save.done.push(k); this.payOut(2500); this.h.write(); track('job_complete', { job: k });
      this.h.toast(`${NAMES[k]} COMPLETE`, `ALL ${LAST} LEVELS · +$2,500 BONUS · THE CITY OWES YOU ONE, MANE`, 4200); this.h.sfx('ding', 0.8, 1.2);
      this.end('', ''); return;
    }
    this.h.write();
    this.h.toast(`LEVEL ${L} DONE`, `+$${bonus} BONUS · NEXT CALL COMING IN`, 2400); this.h.sfx('ding', 0.7, 1.1);
    this.hold = 2.3; this.pending = true; this.h.obj(`${NAMES[k]} · LEVEL ${L} DONE · NEXT CALL COMING IN`);
  }
  private payOut(n: number) { n = Math.round(n); if (n <= 0) return; this.h.pay(n); this.cash += n; }
  private fail(why: string) { this.end(`${NAMES[this.kind!]} OVER`, `${why}${this.level ? ` · REACHED LEVEL ${this.level}` : ''}${this.cash ? ` · $${this.cash} EARNED` : ''}`); }

  /** finish the job: everything it put out goes away */
  end(big: string, small: string) {
    if (big) this.h.toast(big, small, 3000);
    this.clearMarks();
    if (this.race) for (const r of this.race.rivals) this.h.scene.remove(r.model.root);
    if (this.race?.beam) this.h.scene.remove(this.race.beam);
    this.race = null;
    this.kind = null; this.car = null; this.hold = 0; this.pending = false;
    this.h.obj(null);
  }
  private clearMarks() {
    for (const o of this.marks) this.h.scene.remove(o);
    this.marks = [];
    for (const p of this.patients) { this.h.scene.remove(p.beam, p.tag); if (p.state === 'wait' || p.state === 'board') this.h.drop(p.rig); }
    this.patients = []; this.dropEr();
    for (const f of this.fires) this.h.scene.remove(f.site, f.beam);
    this.fires = [];
    if (this.suspect) { this.h.scene.remove(this.suspect.r.model.root, this.suspect.tag); if (this.suspect.rig) this.h.drop(this.suspect.rig); this.suspect = null; }
    for (const s of this.stops) { if (!s.gone) this.h.drop(s.rig); this.h.scene.remove(s.beam, s.tag); }
    this.stops = [];
  }
  private add<T extends THREE.Object3D>(o: T) { this.h.scene.add(o); this.marks.push(o); return o; }
  private beam(p: P2, color: string, text: string, k = 0.7) {
    const b = makeBeam(color); b.scale.set(k, 0.25, k); b.position.set(p.x, 0, p.z);
    const t = makeTag(text, '#ffe9a0'); t.position.set(p.x, 3.2, p.z);
    this.h.scene.add(b, t);
    return { b, t };
  }
  // n curb spots between r0 and r1 from the car, at least 40 m apart
  private spread(c: P2, n: number, r0: number, r1: number, len: number): Spot[] {
    const pool = this.h.curbs(c, r0, r1, len), out: Spot[] = [];
    for (let k = 0; k < pool.length * 2 && out.length < n; k++) { const p = pick(pool); if (p && !out.some((q) => dist(q, p) < 40)) out.push(p); }
    return out;
  }
  private side(p: Spot, k: number) { return { x: p.x - Math.cos(p.yaw) * k, z: p.z + Math.sin(p.yaw) * k }; }
  // stopped (or nearly) close enough to something
  private stopped(c: JobCar, p: P2, r: number) { return dist(c, p) < r && Math.abs(c.v) < 1.5 && !c.air; }

  // ---------- PARAMEDIC
  private patient(at: Spot): Patient {
    const rig = this.h.person(Math.floor(Math.random() * 9999)), s = this.side(at, 2.4);
    this.h.pose(rig, 'sit'); rig.root.position.set(s.x, 0, s.z); rig.root.rotation.y = at.yaw - Math.PI / 2; this.h.scene.add(rig.root);
    const { b, t } = this.beam(at, '#ff4a4a', 'PATIENT');
    return { rig, at, beam: b, tag: t, state: 'wait', t: 0 };
  }
  private dropEr() { for (const o of this.erMark) this.h.scene.remove(o); this.erMark = []; this.er = null; }
  private medicStep(dt: number, c: JobCar, hit: number) {
    this.t -= dt;
    if (this.t <= 0) { this.fail('OUT OF TIME'); return; }
    if (hit > 6 && this.aboard) { this.t -= 4; this.h.toast('EASY!', 'PATIENTS IN THE BACK · -4 S', 1200); }
    for (const p of this.patients) {
      if (p.state === 'wait' && this.stopped(c, p.at, 9)) {
        if (this.aboard + this.patients.filter((q) => q.state === 'board').length >= 3) { if (this.bumpT <= 0) { this.bumpT = 3; this.h.toast('FULL UP', 'THREE IN THE BACK. RUN THEM TO THE ER FIRST', 1600); } continue; }
        p.state = 'board'; p.t = 0; this.h.pose(p.rig, 'walk'); this.h.scene.remove(p.beam, p.tag);
        this.h.say('', pick(SICK), p.rig.root.position.x, 2.1, p.rig.root.position.z, 1800);
      }
      if (p.state === 'board') {
        // they walk around to the back doors
        p.t += dt;
        const back = { x: c.x - Math.sin(c.yaw) * (c.model.length / 2 + 0.6), z: c.z - Math.cos(c.yaw) * (c.model.length / 2 + 0.6) };
        const q = p.rig.root.position, dx = back.x - q.x, dz = back.z - q.z, d = Math.hypot(dx, dz);
        if (d < 0.7 || p.t > 5) { p.state = 'aboard'; this.aboard++; this.h.drop(p.rig); this.t += 6; this.h.sfx('blip', 0.5); this.h.toast('PATIENT ABOARD', `${this.aboard} IN THE BACK · +6 S`, 1200); }
        else { q.x += (dx / d) * 2.2 * dt; q.z += (dz / d) * 2.2 * dt; p.rig.root.rotation.y = Math.atan2(dx, dz); this.h.walk(p.rig, performance.now() / 120); }
      }
    }
    // the nearest ER, marked while anybody's aboard
    if (this.aboard) {
      const near = ER.reduce((a, q) => (dist(q, c) < dist(a, c) ? q : a));
      if (!this.er || this.er.name !== near.name) {
        this.dropEr();
        const at = this.h.curbs(near, 0, 140, 7).sort((p, q) => dist(p, near) - dist(q, near))[0] ?? { ...near, yaw: 0 };
        this.er = { ...at, name: near.name };
        const { b, t } = this.beam(at, '#ffffff', `ER · ${near.name}`, 1); this.erMark = [b, t];
      }
      if (this.stopped(c, this.er, 12)) {
        const n = this.aboard, pay = n * (40 + this.level * 12);
        this.aboard = 0; this.payOut(pay); this.t += n * 8; this.h.sfx('ding', 0.6);
        for (const p of this.patients) if (p.state === 'aboard') p.state = 'done';
        this.h.toast(`${this.er.name}`, `${n} PATIENT${n > 1 ? 'S' : ''} DELIVERED · +$${pay}`, 2000);
        this.dropEr();
      }
    } else if (this.er) this.dropEr();
    if (this.patients.every((p) => p.state === 'done')) { this.levelDone(); return; }
    const left = this.patients.filter((p) => p.state === 'wait').length;
    const er = this.er ? ` · ER ${Math.round(dist(c, this.er))} M` : '';
    const next = this.patients.filter((p) => p.state === 'wait').sort((a, b) => dist(a.at, c) - dist(b.at, c))[0];
    this.h.obj(`PARAMEDIC ${this.level} · ${clock(this.t)} · ${this.aboard}/3 ABOARD · ${left} WAITING${next ? ` ${Math.round(dist(next.at, c))} M` : ''}${er}`);
  }

  // ---------- FIREFIGHTER
  private fire(at: Spot, isCar: boolean): Fire {
    const p = this.side(at, isCar ? 0 : 3.2), site = new THREE.Group(); site.position.set(p.x, 0, p.z); site.rotation.y = at.yaw;
    let r = 2.2;
    if (isCar) {
      // a burnt-out car at the curb, on fire
      const m = this.h.carModel(pick(['ultima', 'levee-coupe', 'longroof', 'sunday-classic']));
      m.root.traverse((o) => { const mm = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (mm && !Array.isArray(mm) && mm.color) { const k = mm.clone(); k.color.multiplyScalar(0.18); if ('emissive' in k) k.emissive?.set('#000'); (o as THREE.Mesh).material = k; } });
      site.add(m.root); r = 3.2;
    } else {
      // a dumpster
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.3, 1.3), new THREE.MeshStandardMaterial({ color: '#2a5a3a', roughness: 0.7 })); box.position.y = 0.65; site.add(box);
    }
    const flames: THREE.Mesh[] = [];
    const n = isCar ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const f = new THREE.Mesh(this.flameG, i % 3 ? this.flameM : this.flameM2);
      f.position.set((Math.random() - 0.5) * (isCar ? 1.4 : 1.4), isCar ? 1.5 : 1.5, (Math.random() - 0.5) * (isCar ? 3.2 : 0.8)); f.userData.y = f.position.y; site.add(f); flames.push(f);
    }
    const puffs: THREE.Sprite[] = [];
    const mat = new THREE.SpriteMaterial({ map: this.h.puff, color: '#2a2622', transparent: true, opacity: 0.6, depthWrite: false });
    for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(mat.clone()); s.userData.t = i / 9; site.add(s); puffs.push(s); }
    this.h.scene.add(site);
    const { b, t } = this.beam(p, '#ff6a1a', isCar ? 'CAR FIRE' : 'DUMPSTER FIRE');
    this.marks.push(t);
    return { at, x: p.x, z: p.z, r, hp: isCar ? 1.4 : 1, site, flames, puffs, beam: b, out: 0 };
  }
  private fireStep(dt: number, c: JobCar) {
    this.t -= dt;
    if (this.t <= 0) { this.fail('THE FIRE GOT AWAY FROM YOU'); return; }
    const lit = this.fires.filter((f) => f.hp > 0);
    if (!lit.length) { this.levelDone(); return; }
    const next = lit.sort((a, b) => dist(a, c) - dist(b, c))[0];
    this.h.obj(`FIREFIGHTER ${this.level} · ${clock(this.t)} · ${lit.length} BURNING · NEAREST ${Math.round(dist(next, c))} M${dist(next, c) < 30 ? ' · HOLD FIRE' : ''}`);
  }
  /** water hit something: a fire (put it out) or the suspect's car (soak it). true = it hit one of ours */
  wet(h: WetHit): boolean {
    for (const f of this.fires) {
      if (f.hp <= 0 || h.y > 5 || dist(f, h) > f.r + h.r * 0.5) continue;
      f.hp -= 0.0035 * Math.max(1, h.power);
      if (f.hp <= 0) {
        f.out = 1; this.h.scene.remove(f.beam); this.h.sfx('splash', 0.6, 0.8);
        const pay = 30 + this.level * 10; this.payOut(pay);
        const left = this.fires.filter((q) => q.hp > 0).length;
        this.h.toast('FIRE\'S OUT', `+$${pay}${left ? ` · ${left} MORE` : ''}`, 1400);
      }
      return true;
    }
    const s = this.suspect;
    if (s && !s.caught && h.y < 2.2) {
      const fx = Math.sin(s.r.yaw), fz = Math.cos(s.r.yaw), dx = h.x - s.r.x, dz = h.z - s.r.z;
      if (Math.abs(dx * fx + dz * fz) < s.r.model.length / 2 + 0.4 && Math.abs(dx * fz - dz * fx) < s.r.model.width / 2 + 0.4) { s.hp -= 0.008 * Math.max(1, h.power); return true; }
    }
    return false;
  }

  // ---------- VIGILANTE
  private spawnSuspect(c: JobCar) {
    const spots = this.h.curbs(c, 110, 240, 6);
    for (let k = 0; k < 8 && spots.length; k++) {
      const at = pick(spots);
      const m = this.h.carModel(pick(SUSPECTS)), r = new Runner(m, Math.min(31, 24 + this.level * 0.8));
      if (!this.route(r, at, c)) continue;
      r.v = 12; r.yaw = at.yaw; r.step(0, 12); this.h.scene.add(m.root);
      const tag = makeTag('SUSPECT', '#ff6a6a'); this.h.scene.add(tag);
      this.suspect = { r, hp: 0.8 + this.level * 0.12, caught: 0, rig: null, t: 0, tag };
      return true;
    }
    return false;
  }
  // a run somewhere far, away from Mane
  private route(r: Runner, from: Spot | P2, away: P2) {
    const fx = from.x - away.x, fz = from.z - away.z, fl = Math.hypot(fx, fz) || 1;
    for (let k = 0; k < 4; k++) {
      const a = Math.atan2(fx / fl, fz / fl) + (Math.random() - 0.5) * 2.2, d = 500 + Math.random() * 500;
      const to = { x: from.x + Math.sin(a) * d, z: from.z + Math.cos(a) * d };
      const pts = this.h.path(from, to, 'yaw' in from ? from.yaw : r.yaw);
      if (pts.length > 2) { r.setPath(pts, { x: from.x, z: from.z }); r.off = 1.6; return true; }
    }
    return false;
  }
  private vigilStep(dt: number, c: JobCar) {
    const s = this.suspect; if (!s) return;
    const r = s.r;
    if (s.caught) {
      s.caught += dt; r.spin *= 0.98;
      r.v = Math.max(0, r.v - 16 * dt); r.place(dt);
      if (s.caught > 1.2 && !s.rig) {
        // the driver gets out, hands up
        const rig = this.h.person(Math.floor(Math.random() * 9999)), q = { x: r.x - Math.cos(r.yaw) * 2, z: r.z + Math.sin(r.yaw) * 2 };
        rig.root.position.set(q.x, 0, q.z); rig.root.rotation.y = Math.atan2(c.x - q.x, c.z - q.z); this.h.pose(rig, 'cheer'); this.h.scene.add(rig.root); s.rig = rig;
        this.h.say('SUSPECT', pick(CAUGHT), q.x, 2.2, q.z, 2000);
      }
      if (s.caught > 3.2) { this.levelDone(); }
      this.h.obj(`VIGILANTE ${this.level} · PULLED OVER`);
      s.tag.visible = false;
      return;
    }
    this.t -= dt;
    if (this.t <= 0) { this.fail('THEY GOT AWAY'); return; }
    const d = dist(r, c);
    if (d > 480) { this.fail('THEY GOT AWAY'); return; }
    // fast, and a little faster when you're right behind
    let target = r.want(1) * (d < 25 ? 1.08 : d > 200 ? 0.8 : 1);
    target = this.dodge(r, target, 0);
    r.step(dt, target);
    if (r.done || r.s > r.len - 30) this.route(r, { x: r.x, z: r.z }, c);
    if (this.ram(c, r, true)) {
      const k = Math.min(0.35, 0.06 + Math.abs(c.v - r.v * Math.cos(angDiff(c.yaw, r.yaw))) * 0.018);
      s.hp -= k;
    }
    s.tag.position.set(r.x, 3, r.z); s.tag.visible = d < 120;
    if (s.hp <= 0) { s.caught = 0.001; r.spin = (Math.random() < 0.5 ? -1 : 1) * 0.9; r.done = true; this.h.sfx('skid', 0.6); this.payOut(50 + this.level * 15); this.h.toast('BUSTED', `+$${50 + this.level * 15} · THEY'RE PULLING OVER`, 1600); }
    this.h.obj(`VIGILANTE ${this.level} · ${clock(this.t)} · SUSPECT ${Math.round(d)} M · ${'█'.repeat(Math.max(0, Math.ceil(s.hp * 5)))}`);
  }
  // a runner slows behind traffic in its lane, and pulls out around it
  private dodge(r: Runner, target: number, lane: number) {
    const fx = Math.sin(r.yaw), fz = Math.cos(r.yaw);
    let block = false, other = false;
    for (const t of this.h.traffic()) {
      const dx = t.x - r.x, dz = t.z - r.z, a = dx * fx + dz * fz;
      if (a < 2 || a > 16) continue;
      const side = -(dx * fz - dz * fx); // + right
      if (Math.abs(side - r.offNow) < 1.8) block = true;
      if (Math.abs(side + r.off) < 1.8) other = true;
    }
    if (block && !other) r.off = r.off > 0 ? -1.8 - lane : 1.8 + lane;
    else if (block) return Math.min(target, 4);
    else if (r.off < 0 && Math.random() < 0.01) r.off = 1.8 + lane;
    return target;
  }
  // Mane's ride against one of ours: push apart. true = a real hit
  private ram(c: JobCar, r: Runner, hard: boolean) {
    const fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), dx = c.x - r.x, dz = c.z - r.z;
    const a = dx * fx + dz * fz, s = dx * fz - dz * fx;
    const hl = r.model.length / 2 + c.model.length / 2 * 0.7, hw = r.model.width / 2 + c.model.width / 2 * 0.8;
    if (Math.abs(a) > hl || Math.abs(s) > hw) return false;
    // out the shallower side
    const pa = hl - Math.abs(a), ps = hw - Math.abs(s);
    if (pa < ps) { const k = Math.sign(a) * pa; c.x += fx * k; c.z += fz * k; } else { const k = Math.sign(s) * ps; c.x += fz * k; c.z -= fx * k; }
    if (this.bumpT > 0) return false;
    this.bumpT = 0.45;
    const rel = Math.abs(c.v - r.v * Math.cos(angDiff(c.yaw, r.yaw)));
    if (rel < 2) return false;
    c.v *= 0.7; r.v *= hard ? 0.6 : 0.85;
    if (hard) r.yaw += (Math.random() - 0.5) * 0.4;
    this.h.sfx('crash', Math.min(0.7, 0.2 + rel * 0.03));
    return true;
  }

  // ---------- MEMPHYS WATER RUN
  private startRun() {
    const c = this.car!, runs = this.h.save.runs, n = Math.min(6, 3 + Math.floor(runs / 3));
    const spots = this.spread(c, n, 120, 380 + n * 40, 6);
    if (spots.length < 2) { this.end('NO ORDERS', 'TRY A BUSIER PART OF TOWN'); return; }
    // nearest next, so it's a route
    const order: Spot[] = []; let at: P2 = c; const left = [...spots];
    while (left.length) { left.sort((p, q) => dist(p, at) - dist(q, at)); const n = left.shift()!; at = n; order.push(n); }
    this.stops = order.map((p, i) => {
      const rig = this.h.person(Math.floor(Math.random() * 9999)), s = this.side(p, 2.2);
      rig.root.position.set(s.x, 0, s.z); rig.root.rotation.y = p.yaw - Math.PI / 2; rig.root.visible = i === 0; this.h.scene.add(rig.root);
      const cases = 1 + Math.floor(Math.random() * 4);
      const { b, t } = this.beam(p, '#2a9aff', `ORDER · ${cases} CASE${cases > 1 ? 'S' : ''}`);
      b.visible = t.visible = i === 0;
      return { at: p, rig, beam: b, tag: t, cases, gone: false };
    });
    this.stopI = 0; this.cargo = 100; this.legT = 15 + dist(order[0], c) / 8;
    this.h.toast('MEMPHYS WATER RUN', `${order.length} ORDERS ON THE ROUTE. ON TIME PAYS A TIP. EVERY CRASH BREAKS BOTTLES.`, 2800);
  }
  private runStep(dt: number, c: JobCar, hit: number) {
    if (hit > 2) {
      this.cargo = Math.max(0, this.cargo - Math.min(40, hit * 1.6)); this.h.sfx('clang', 0.4, 1.3);
      if (this.cargo <= 0) { this.fail('EVERY BOTTLE IS BROKEN'); return; }
      this.h.toast('BOTTLES BROKE', `CARGO ${Math.round(this.cargo)}%`, 1000);
    }
    this.legT -= dt;
    const s = this.stops[this.stopI];
    if (this.stopped(c, s.at, 9)) {
      const base = 18 + s.cases * 8 + dist(s.at, this.stopI ? this.stops[this.stopI - 1].at : s.at) / 30;
      const tip = this.legT > 0 ? Math.round(base * 0.4) : 0, pay = Math.round(base * (this.cargo / 100)) + tip;
      this.payOut(pay); this.h.sfx('ding', 0.6);
      this.h.say('', pick(COLD), s.rig.root.position.x, 2.2, s.rig.root.position.z, 1800);
      this.h.pose(s.rig, 'cheer'); this.h.scene.remove(s.beam, s.tag);
      s.gone = true; const rig = s.rig; setTimeout(() => this.h.drop(rig), 2500); // they go back inside with it
      this.stopI++;
      if (this.stopI >= this.stops.length) {
        const bonus = this.cargo >= 90 ? 75 : 0;
        this.payOut(bonus); this.h.save.runs++; this.h.write();
        this.end('RUN COMPLETE', `${this.stops.length} ORDERS · $${this.cash} EARNED${bonus ? ' · +$75 NOT A BOTTLE BROKEN' : ''} · N / R3 / JOB FOR ANOTHER`);
        return;
      }
      const n = this.stops[this.stopI]; n.beam.visible = n.tag.visible = n.rig.root.visible = true;
      this.legT = 12 + dist(n.at, c) / 8;
      this.h.toast(`DELIVERED · +$${pay}`, `${tip ? `+$${tip} ON-TIME TIP · ` : ''}${this.stops.length - this.stopI} TO GO`, 1600);
    }
    const n = this.stops[this.stopI];
    this.h.obj(`WATER RUN · STOP ${this.stopI + 1}/${this.stops.length} · ${Math.round(dist(n.at, c))} M · ${this.legT > 0 ? `TIP ${clock(this.legT)}` : 'LATE'} · CARGO ${Math.round(this.cargo)}%`);
  }

  // ---------- STREET RACES
  private raceStart() {
    const c = this.h.car(); if (!c) return;
    for (const s of this.starts) {
      if (!this.stopped(c, s.at, 9)) continue;
      const why = this.h.busy(); if (why) return;
      if (c.model.length > 7.5 || c.lights || c.cannon) { if (this.bumpT <= 0) { this.bumpT = 4; this.h.toast('NOT IN THAT', 'BRING SOMETHING QUICKER', 1500); } return; }
      s.path ??= this.h.path(s.at, s.def.b, s.at.yaw);
      if (s.path.length < 2) { this.h.toast('NO RACE TODAY', 'THE ROUTE IS BLOCKED', 1400); return; }
      this.startRace(s.def, s.at, s.path, c); return;
    }
  }
  private startRace(def: (typeof RACES)[number], at: Spot, path: P2[], c: JobCar) {
    this.kind = 'race'; this.car = c; this.cash = 0; this.away = 0; this.dmg0 = c.dmg;
    const full = [{ x: at.x, z: at.z }, ...path];
    // checkpoints every ~160 m along the way, and the finish
    const checks: P2[] = []; let acc = 0;
    for (let i = 1; i < full.length; i++) { acc += dist(full[i], full[i - 1]); if (acc > 160 && i < full.length - 1) { checks.push(full[i]); acc = 0; } }
    checks.push(full[full.length - 1]);
    const fx = Math.sin(at.yaw), fz = Math.cos(at.yaw);
    const ids = [...RIVALS].sort(() => Math.random() - 0.5).slice(0, 3);
    const rivals = ids.map((id, i) => {
      const m = this.h.carModel(id), r = new Runner(m, 35);
      r.setPath(path, { x: at.x + fx * (8 + i * 7), z: at.z + fz * (8 + i * 7) });
      r.off = i % 2 ? -1.6 : 1.8; r.offNow = r.off; r.yaw = at.yaw; r.step(0, 0);
      this.h.scene.add(m.root); return r;
    });
    this.race = { def, path: full, checks, i: 0, rivals, skill: rivals.map(() => 0.86 + Math.random() * 0.1), place: 4, t: 0, count: 3.5, finished: 0, beam: null, you: 0 };
    this.markCheck();
    this.h.toast(def.name, '3 RIVALS · FOLLOW THE CHECKPOINTS · FIRST ACROSS TAKES $400', 2400);
  }
  private markCheck() {
    const R = this.race!; if (R.beam) this.h.scene.remove(R.beam);
    const p = R.checks[R.i], last = R.i === R.checks.length - 1;
    const b = makeBeam(last ? '#ffffff' : '#ffd23a'); b.scale.set(1.6, 0.4, 1.6); b.position.set(p.x, 0, p.z); this.h.scene.add(b); R.beam = b;
  }
  private raceStep(dt: number, c: JobCar) {
    const R = this.race!;
    if (R.count > 0) {
      // the countdown: hold at the line
      const was = Math.ceil(R.count); R.count -= dt; c.v = 0;
      const now = Math.ceil(R.count);
      if (now !== was) { this.h.toast(now > 0 ? String(now) : 'GO!', '', 700); this.h.sfx(now > 0 ? 'blip' : 'boost', 0.6, now > 0 ? 1 : 1.3); }
      for (const r of R.rivals) r.place(0);
      this.h.obj(`${R.def.name} · GET READY`);
      return;
    }
    R.t += dt;
    // you
    if (dist(c, R.checks[R.i]) < 16) {
      R.i++; this.h.sfx('blip', 0.5, 1.4);
      if (R.i >= R.checks.length) { this.raceOver(R.finished + 1); return; }
      this.markCheck();
    }
    // how far along you are (the nearest path point from the last checkpoint on)
    R.you = this.along(R, c);
    // them
    R.rivals.forEach((r, i) => {
      if (r.done) { r.step(dt, 0); return; }
      const gap = r.s - R.you, band = gap > 120 ? 0.88 : gap < -120 ? 1.12 : 1;
      let want = this.dodge(r, r.want(R.skill[i]) * band, 0);
      // never through another rival: hang back behind one in the same lane
      for (const o of R.rivals) if (o !== r && o.s > r.s && o.s - r.s < 7 && Math.abs(o.offNow - r.offNow) < 1.6) { want = Math.min(want, o.v * 0.95); if (Math.sign(o.off) === Math.sign(r.off)) r.off = -Math.sign(o.off) * 1.7; }
      r.step(dt, want);
      this.ram(c, r, false);
      if (r.done) { R.finished++; if (R.finished === 3) { this.raceOver(4); } }
    });
    if (!this.race) return;
    const place = 1 + R.rivals.filter((r) => r.done || r.s > R.you).length;
    R.place = place;
    if (R.t > 30 && dist(c, R.checks[R.i]) > 900) { this.raceOver(4, 'YOU WENT THE WRONG WAY'); return; }
    this.h.obj(`${R.def.name} · ${['1ST', '2ND', '3RD', '4TH'][place - 1]} · CHECKPOINT ${R.i + 1}/${R.checks.length} · ${Math.round(dist(c, R.checks[R.i]))} M · ${clock(R.t)}`);
  }
  private along(R: NonNullable<Jobs['race']>, c: P2) {
    let best = 0, bd = Infinity, acc = 0;
    for (let i = 1; i < R.path.length; i++) {
      const a = R.path[i - 1], b = R.path[i], L = dist(a, b) || 1;
      const t = Math.max(0, Math.min(1, ((c.x - a.x) * (b.x - a.x) + (c.z - a.z) * (b.z - a.z)) / (L * L)));
      const d = Math.hypot(a.x + (b.x - a.x) * t - c.x, a.z + (b.z - a.z) * t - c.z);
      if (d < bd) { bd = d; best = acc + L * t; }
      acc += L;
    }
    return best;
  }
  private raceOver(place: number, why = '') {
    const R = this.race!, id = R.def.id;
    if (place <= 3) {
      const first = place === 1 && !this.h.save.wins.includes(id);
      if (place === 1 && first) this.h.save.wins.push(id);
      const best = this.h.save.races[id];
      if (!best || R.t < best) this.h.save.races[id] = Math.round(R.t * 10) / 10;
      this.payOut(RACE_PAY[place - 1] + (first ? 250 : 0)); this.h.write();
      this.h.sfx('ding', 0.7, place === 1 ? 1.2 : 1);
      this.end(place === 1 ? 'YOU WIN!' : `${['', '1ST', '2ND', '3RD'][place]} PLACE`, `${R.def.name} · ${clock(R.t)} · +$${this.cash}${first ? ' · FIRST WIN BONUS' : ''}${best && R.t < best ? ' · NEW BEST' : ''}`);
    } else this.end('YOU LOST', `${R.def.name} · ${why || 'ALL THREE RIVALS BEAT YOU THERE'}`);
  }

  // ---------- the looks: flames, smoke, beams
  private animate(dt: number) {
    const now = performance.now() / 1000;
    for (const f of this.fires) {
      const k = Math.max(0, Math.min(1, f.hp));
      f.flames.forEach((m, i) => { m.visible = f.hp > 0; m.scale.set(1, (0.6 + 0.5 * Math.sin(now * 9 + i * 1.7) ** 2) * (0.4 + k * 0.8), 1); m.position.y = (m.userData.y as number) + (m.scale.y - 1) * 0.5; });
      if (f.hp <= 0) f.out += dt;
      for (const p of f.puffs) {
        let t = (p.userData.t as number) + dt * 0.35; if (t > 1) t -= 1; p.userData.t = t;
        p.position.set(Math.sin(t * 5 + now) * 0.3, 1.8 + t * 7, Math.cos(t * 4) * 0.3);
        p.scale.setScalar(1 + t * 3);
        const m = p.material as THREE.SpriteMaterial; m.opacity = (1 - t) * (f.hp > 0 ? 0.6 : Math.max(0, 0.4 - f.out * 0.06)); if (f.hp <= 0) m.color.set('#b8b8b8');
      }
    }
    for (const p of this.patients) if (p.state === 'wait') p.beam.rotation.y += dt;
  }

  /** map icons: race starts, and whatever the job's after */
  icons(): MapIcon[] {
    const out: MapIcon[] = [];
    if (!this.kind) for (const s of this.starts) out.push({ x: s.at.x, z: s.at.z, color: '#ff3aa0', letter: 'R', r: 7 });
    for (const p of this.patients) if (p.state === 'wait') out.push({ x: p.at.x, z: p.at.z, color: '#ff4a4a', letter: '+', r: 6 });
    if (this.er) out.push({ x: this.er.x, z: this.er.z, color: '#ffffff', letter: 'H', r: 8, ring: '#ff4a4a' });
    for (const f of this.fires) if (f.hp > 0) out.push({ x: f.x, z: f.z, color: '#ff6a1a', letter: '!', r: 7 });
    if (this.suspect && !this.suspect.caught) out.push({ x: this.suspect.r.x, z: this.suspect.r.z, color: '#ff2a2a', letter: '!', r: 6, ring: '#ffffff' });
    if (this.kind === 'deliver' && this.stops[this.stopI]) out.push({ x: this.stops[this.stopI].at.x, z: this.stops[this.stopI].at.z, color: '#2a9aff', letter: '$', r: 7 });
    if (this.race) { const p = this.race.checks[this.race.i]; if (p) out.push({ x: p.x, z: p.z, color: '#ffd23a', letter: String(this.race.i + 1), r: 7 }); for (const r of this.race.rivals) out.push({ x: r.x, z: r.z, color: '#ff3aa0', letter: '', r: 4 }); }
    return out;
  }
  /** the race spots, for tests */
  get raceSpots() { return this.starts.map((s) => ({ id: s.def.id, x: s.at.x, z: s.at.z, yaw: s.at.yaw })); }
}
