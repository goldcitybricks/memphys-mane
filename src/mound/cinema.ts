// Cinema (Jack, 5 Dec 2026: "would Rockstar approve?"). Three things, kept rare and optional, the way GTA does them:
//  - CineCam: a cinematic camera you toggle while driving (G, the CINE button, or a step of SELECT's camera cycle on a
//    controller). It cuts on its own between a low chase, a bumper cam, rooftop shots that watch you go by, a low pass
//    from the roadside and a tracking shot off the side.
//  - SlowMo: a beat of slow motion on a big moment only: a near miss with oncoming traffic at speed, a huge jump, a
//    helicopter brought down. One shared cool-down so it never gets old.
//  - Replay: the last few seconds are always kept as poses (cheap: position, rotation and shown/hidden of a few dozen roots, 15-20 times
//    a second). After a big crash, a big jump or a helicopter takedown an INSTANT REPLAY pill offers it for a few
//    seconds; nothing plays unless you ask. It runs the moment back from three angles (trackside, slow low chase, high
//    orbit) while the game stands still, and CLIP IT keeps the replay (V / the CLIP button during it, or the auto clip).
// Everything lives here so main.ts only hooks in: `frame()` (replay, slow-mo, recording), `camera_()` (CineCam) and
// the moments (`autoClip`, `skyDown`).
import * as THREE from 'three';

export interface CineHost {
  phone: boolean;
  // the first wall or building along a segment: the fraction along it, 1 if clear (collide.ts `ray`)
  ray(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, pad?: number): number;
  toast(big: string, small?: string, ms?: number): void;
  // the replay is starting / over: quiet the engine and the siren, clip what was just watched
  quiet(): void;
  clip(why: string): void;
}
// the car the cinematic camera watches: logic-space position (y = height over the ground), heading, speed, size
export interface Subject { x: number; y: number; z: number; yaw: number; v: number; lat: number; len: number; air: boolean }
// a car in traffic for the near-miss watch (traffic.ts Car has `speed`, a police Unit `v`)
interface Other { x: number; z: number; yaw: number; speed?: number; v?: number; model: { length: number; width: number } }

const PREFS = 'memphys-mane:v1:cinema';
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const DEG = 180 / Math.PI;
// the field of view that keeps something `size` meters tall filling a fair part of the frame from `d` meters away
const zoomFov = (d: number, size: number, max: number) => clamp(2 * Math.atan(size / Math.max(1, d)) * DEG, 14, max);

// ---------- the cinematic driving camera
type Shot = 'chase' | 'roof' | 'bumper' | 'pass' | 'side';
const ORDER: Shot[] = ['chase', 'roof', 'bumper', 'pass', 'side'];
const SHOT_NAME: Record<Shot, string> = { chase: 'LOW CHASE', roof: 'ROOFTOP', bumper: 'BUMPER CAM', pass: 'ROADSIDE', side: 'TRACKING' };

export class CineCam {
  on = false;
  shot: Shot = 'chase';
  private i = 0;
  private t = 0; // seconds into this shot
  private side = 1;
  private fix = new THREE.Vector3(); // a fixed camera spot (rooftop, roadside)
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private blocked = 0; // seconds a fixed shot has lost sight of the car
  private fresh = true; // first frame of a shot: no smoothing (it's a cut)
  constructor(private h: CineHost) {}

  toggle(on = !this.on) {
    this.on = on;
    document.body.classList.toggle('cineCam', on);
    if (on) { this.i = 0; this.cut('chase'); }
    return on;
  }
  // a hard cut to the next shot that can be set up from here
  next(s?: Subject) {
    for (let k = 0; k < ORDER.length; k++) {
      this.i = (this.i + 1) % ORDER.length;
      const want = ORDER[this.i];
      if ((want === 'roof' || want === 'pass') && s && !this.place(want, s)) continue;
      this.cut(want);
      return;
    }
    this.cut('chase');
  }
  private cut(s: Shot) { this.shot = s; this.t = 0; this.blocked = 0; this.fresh = true; this.side = Math.random() < 0.5 ? -1 : 1; }

  // a fixed spot ahead of the car: up on a roof (or high over the street) or low at the roadside. It has to see the
  // car now and the road ahead, or it isn't used
  private place(kind: 'roof' | 'pass', s: Subject) {
    const back = s.v < -1 ? Math.PI : 0, fx = Math.sin(s.yaw + back), fz = Math.cos(s.yaw + back), rx = fz, rz = -fx;
    const sp = Math.abs(s.v);
    const tries = kind === 'roof'
      ? [[40, 18, 16], [55, -20, 20], [35, -16, 13], [60, 24, 24], [28, 12, 26]]
      : [[24, 5.5, 0.45], [30, -5.5, 0.45], [20, 7, 0.6], [36, -7, 0.7]];
    const ahead = clamp(sp * 1.4, 0.6, 1.6);
    for (const [d0, sd, hy] of tries) {
      const d = d0 * ahead, side = sd * (kind === 'roof' ? 1 : this.side);
      const cx = s.x + fx * d + rx * side, cz = s.z + fz * d + rz * side, cy = s.y + hy;
      // sees the car now, and the road where the car is headed (just short of the camera)
      if (this.h.ray(s.x, s.y + 1, s.z, cx, cy, cz, 0.2) < 0.98) continue;
      const mx = s.x + fx * d * 0.9, mz = s.z + fz * d * 0.9;
      if (this.h.ray(mx, s.y + 1, mz, cx, cy, cz, 0.2) < 0.98) continue;
      this.fix.set(cx, cy, cz);
      return true;
    }
    return false;
  }

  // after main's camera: put the camera where this shot wants it (logic space, like the rest of the game)
  drive(cam: THREE.PerspectiveCamera, s: Subject, dt: number, baseFov: number) {
    this.t += dt;
    const back = s.v < -1 ? Math.PI : 0, fx = Math.sin(s.yaw + back), fz = Math.cos(s.yaw + back), rx = fz, rz = -fx;
    const big = s.len > 8, sp = Math.abs(s.v);
    const want = new THREE.Vector3(), at = new THREE.Vector3(s.x, s.y + (big ? 1.6 : 0.8), s.z);
    let fov = baseFov, smooth = 7, done = false;
    switch (this.shot) {
      case 'chase': {
        const d = 3.6 + s.len * 0.45;
        want.set(s.x - fx * d + rx * 0.7 * this.side, s.y + (big ? 1.6 : 0.6), s.z - fz * d + rz * 0.7 * this.side);
        at.set(s.x + fx * 8, s.y + (big ? 1.8 : 0.9), s.z + fz * 8);
        fov = baseFov + 10 + clamp(sp / 30, 0, 1) * 6; smooth = 9;
        done = this.t > 6.5;
        break;
      }
      case 'bumper': {
        const d = s.len / 2 + 0.25;
        want.set(s.x + fx * d, s.y + (big ? 1.2 : 0.55), s.z + fz * d);
        at.set(s.x + fx * 30, s.y + (big ? 1.2 : 0.7), s.z + fz * 30);
        fov = baseFov + 12; smooth = 0;
        done = this.t > 5;
        break;
      }
      case 'side': {
        const d = 5.5 + s.len * 0.35;
        want.set(s.x + rx * d * this.side + fx * 1.5, s.y + 1.1, s.z + rz * d * this.side + fz * 1.5);
        at.set(s.x + fx * 1.2, s.y + 0.8, s.z + fz * 1.2);
        fov = baseFov - 6; smooth = 5;
        done = this.t > 5;
        break;
      }
      case 'roof': case 'pass': {
        want.copy(this.fix);
        const d = Math.hypot(this.fix.x - s.x, this.fix.z - s.z, this.fix.y - s.y);
        fov = zoomFov(d, this.shot === 'roof' ? 9 : 5, baseFov + 8); smooth = 0;
        // lost sight of it (a building between) for half a second, it's long gone past, or it's taking too long
        this.blocked = this.h.ray(this.fix.x, this.fix.y, this.fix.z, s.x, s.y + 1, s.z, 0.1) < 0.97 ? this.blocked + dt : 0;
        const past = (s.x - this.fix.x) * fx + (s.z - this.fix.z) * fz;
        done = this.blocked > 0.5 || past > (this.shot === 'roof' ? 30 : 16) || d > 110 || this.t > 9;
        break;
      }
    }
    // never through a wall: a close shot pulls in toward the car, in front of whatever's between
    if (this.shot !== 'roof' && this.shot !== 'pass') {
      const t = this.h.ray(s.x, s.y + 1, s.z, want.x, want.y, want.z, 0.25);
      if (t < 1) { const k = Math.max(0.1, t - 0.05); want.set(s.x + (want.x - s.x) * k, s.y + 1 + (want.y - s.y - 1) * k, s.z + (want.z - s.z) * k); }
    }
    if (this.fresh || smooth === 0) { this.pos.copy(want); this.look.copy(at); this.fresh = false; }
    else { const k = Math.min(1, dt * smooth); this.pos.lerp(want, k); this.look.lerp(at, Math.min(1, dt * 12)); }
    cam.position.copy(this.pos);
    cam.lookAt(this.look);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (done) this.next(s);
  }
  get label() { return SHOT_NAME[this.shot]; }
}

// ---------- slow motion for the rare big moment
export class SlowMo {
  private from = 0; private to = 0; private depth = 1;
  private cd = 0; // no new slow-mo before this (performance.now ms)
  private jumpSeen: unknown = null; // the launch already slowed
  private missCd = 0;
  enabled = true;
  why = '';
  // start one: `ms` long at `depth` time (0.3 = a third of normal speed); `gap` = ms before another can start
  fire(why: string, ms: number, depth: number, gap = 30000, force = false) {
    const now = performance.now();
    if (!this.enabled || (!force && now < this.cd) || now < this.to) return false;
    this.from = now; this.to = now + ms; this.depth = depth; this.cd = now + gap; this.why = why;
    return true;
  }
  // the time scale right now: eases in over 0.15 s, holds, eases back out over the last 0.35 s
  scale(now = performance.now()) {
    if (now >= this.to) return 1;
    const a = clamp((now - this.from) / 150, 0, 1), b = clamp((this.to - now) / 350, 0, 1);
    const k = Math.min(a, b);
    return 1 + (this.depth - 1) * k * k * (3 - 2 * k);
  }
  get active() { return performance.now() < this.to; }

  // a huge jump (not a Unique Stunt Jump: those have their own slow motion): high, or a long time in the air
  jump(launch: unknown, s: Subject, airT: number, vy: number) {
    if (!s.air || !launch || launch === this.jumpSeen) return;
    if (airT < 0.35 || Math.abs(vy) > 4) return; // around the top of the arc
    if (s.y < 6 && airT < 1.1) return;
    this.jumpSeen = launch;
    this.fire('HUGE JUMP', 1500, 0.38, 25000);
  }
  // oncoming traffic missed by under a meter at speed: the moment it's alongside
  nearMiss(s: Subject, lists: Iterable<Other>[], toast: (big: string, small?: string, ms?: number) => void) {
    const now = performance.now();
    if (now < this.missCd || now < this.cd || s.air || Math.abs(s.v) < 22) return;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), rx = fz, rz = -fx;
    const mvx = fx * s.v + rx * s.lat, mvz = fz * s.v + rz * s.lat;
    for (const list of lists) for (const o of list) {
      const dx = o.x - s.x, dz = o.z - s.z;
      if (dx * dx + dz * dz > 100) continue;
      const lz = dx * fx + dz * fz, lx = dx * rx + dz * rz;
      if (Math.abs(lz) > (s.len + o.model.length) * 0.35) continue; // not alongside yet
      const gap = Math.abs(lx) - (1.0 + o.model.width * 0.5);
      if (gap < 0.15 || gap > 1.0) continue; // a hit, or not close
      const ov = o.speed ?? o.v ?? 0, ovx = Math.sin(o.yaw) * ov, ovz = Math.cos(o.yaw) * ov;
      if (Math.hypot(mvx - ovx, mvz - ovz) < 20) continue; // passing the same way: not a near miss
      this.missCd = now + 60000;
      if (this.fire('NEAR MISS', 1000, 0.3, 30000)) toast('NEAR MISS', '', 900);
      return;
    }
  }
}

// ---------- instant replay
interface Frame { t: number; n: number; objs: THREE.Object3D[]; d: Float32Array }
interface Take { why: string; te: number; t0: number; t1: number; subject: THREE.Object3D; frames: Frame[] }
type RShot = { kind: 'trackside' | 'chase' | 'orbit'; a: number; b: number; rate: number; cam: THREE.Vector3; ang?: number };

export class Replay {
  readonly max: number; // objects kept per frame
  readonly hz: number;
  private ring: Frame[] = [];
  private head = 0; private count = 0;
  private lastRec = -1e9;
  simT = 0; // game seconds (the replay's clock: hit-stop and slow-mo are in it, pauses aren't)
  private pend: { why: string; te: number; pre: number; post: number; subject: THREE.Object3D } | null = null;
  private take: Take | null = null;
  private offerUntil = 0;
  private offerCd = 0;
  enabled = true;
  // playing
  playing = false;
  private shots: RShot[] = [];
  private si = 0; private st = 0; // shot index, its clock (game seconds)
  private saved = new Map<THREE.Object3D, { p: THREE.Vector3; q: THREE.Quaternion; vis: boolean }>();
  private savedFov = 60;
  private look = new THREE.Vector3();
  wantClip = false;
  private el: { note: HTMLButtonElement; box: HTMLDivElement; tag: HTMLElement; tip: HTMLElement; clip: HTMLButtonElement };
  // scratch
  private qa = new THREE.Quaternion(); private qb = new THREE.Quaternion(); private va = new THREE.Vector3(); private vb = new THREE.Vector3();

  constructor(private h: CineHost, private onTap: (what: 'replay' | 'skip' | 'clip') => void) {
    this.hz = h.phone ? 15 : 20;
    this.max = h.phone ? 24 : 40;
    const n = Math.ceil(this.hz * 7.5);
    for (let i = 0; i < n; i++) this.ring.push({ t: 0, n: 0, objs: new Array(this.max), d: new Float32Array(this.max * 8) });
    this.el = this.buildUi();
  }

  // one frame of the game went by (dt in game seconds): keep the poses every 1/hz s
  record(dt: number, objs: THREE.Object3D[]) {
    this.simT += dt;
    if (this.playing) return;
    if (this.simT - this.lastRec >= 1 / this.hz - 1e-4) {
      this.lastRec = this.simT;
      const f = this.ring[this.head];
      f.t = this.simT; f.n = Math.min(objs.length, this.max);
      for (let i = 0; i < f.n; i++) {
        const o = objs[i]; f.objs[i] = o;
        const p = o.position, q = o.quaternion, k = i * 8;
        f.d[k] = p.x; f.d[k + 1] = p.y; f.d[k + 2] = p.z; f.d[k + 3] = q.x; f.d[k + 4] = q.y; f.d[k + 5] = q.z; f.d[k + 6] = q.w; f.d[k + 7] = o.visible ? 1 : 0;
      }
      for (let i = f.n; i < this.max; i++) f.objs[i] = undefined as unknown as THREE.Object3D; // let go of cars long gone
      this.head = (this.head + 1) % this.ring.length; this.count = Math.min(this.count + 1, this.ring.length);
    }
    // a moment marked a little while ago: once what came after it is in, it can be offered
    if (this.pend && this.simT >= this.pend.te + this.pend.post) this.keep();
  }

  // something worth seeing again just happened to `subject`; `pre`/`post` seconds around it go in the replay
  mark(why: string, subject: THREE.Object3D, pre = 3, post = 1.3) {
    const now = performance.now();
    if (!this.enabled || this.playing || this.pend || now < this.offerCd) return false;
    this.pend = { why, te: this.simT, pre, post, subject };
    return true;
  }
  private keep() {
    const p = this.pend!; this.pend = null;
    const frames: Frame[] = [];
    const n = this.ring.length;
    for (let k = this.count; k >= 1; k--) {
      const f = this.ring[(this.head - k + n) % n];
      if (f.t < p.te - p.pre || f.t > p.te + p.post) continue;
      // a copy: the ring keeps going while the offer is up
      frames.push({ t: f.t, n: f.n, objs: f.objs.slice(0, f.n), d: f.d.slice(0, f.n * 8) });
    }
    if (frames.length < this.hz * 1.5 || !frames.some((f) => f.objs.includes(p.subject))) return;
    this.take = { why: p.why, te: p.te, t0: frames[0].t, t1: frames[frames.length - 1].t, subject: p.subject, frames };
    this.offerUntil = performance.now() + 6500;
    this.offerCd = performance.now() + 20000;
    this.el.note.querySelector('small')!.textContent = p.why;
    this.el.note.style.display = 'flex';
  }
  get offered() { return !!this.take && !this.playing && performance.now() < this.offerUntil; }
  // the offer runs out on its own
  tick() {
    if (this.take && !this.playing && performance.now() >= this.offerUntil) { this.take = null; this.el.note.style.display = 'none'; }
  }
  drop() { this.take = null; this.pend = null; this.el.note.style.display = 'none'; }

  // ---------- playing it back
  start(cam: THREE.PerspectiveCamera) {
    const tk = this.take;
    if (!tk || this.playing) return false;
    this.el.note.style.display = 'none';
    // everything the replay moves goes back exactly where it is now when it's over
    this.saved.clear();
    for (const f of tk.frames) for (const o of f.objs) if (!this.saved.has(o)) this.saved.set(o, { p: o.position.clone(), q: o.quaternion.clone(), vis: o.visible });
    this.savedFov = cam.fov;
    this.shots = this.plan(tk);
    this.si = 0; this.st = this.shots[0].a; this.playing = true; this.wantClip = false; this.resetClipButton();
    this.look.set(0, 0, 0);
    document.body.classList.add('cineReplay');
    this.el.tip.textContent = document.body.classList.contains('touch') ? 'TAP TO SKIP' : 'ANY KEY OR CLICK TO SKIP · V CLIP IT';
    this.el.box.style.display = 'block';
    this.h.quiet();
    return true;
  }
  stop(cam: THREE.PerspectiveCamera) {
    if (!this.playing) return;
    this.playing = false;
    for (const [o, s] of this.saved) { o.position.copy(s.p); o.quaternion.copy(s.q); o.visible = s.vis; }
    this.saved.clear();
    cam.fov = this.savedFov; cam.updateProjectionMatrix();
    document.body.classList.remove('cineReplay');
    this.el.box.style.display = 'none';
    this.take = null;
    if (this.wantClip) { this.wantClip = false; this.h.clip('INSTANT REPLAY'); }
  }

  // where the subject was at game time t (and which way it was going over the quarter second before)
  private at(tk: Take, t: number, out: THREE.Vector3) {
    const fr = tk.frames;
    let i = 0;
    while (i < fr.length - 2 && fr[i + 1].t <= t) i++;
    const a = fr[i], b = fr[Math.min(i + 1, fr.length - 1)];
    const ia = a.objs.indexOf(tk.subject), ib = b.objs.indexOf(tk.subject);
    if (ia < 0 && ib < 0) return out.copy(tk.subject.position);
    if (ia < 0 || ib < 0 || b === a) { const f = ia >= 0 ? a : b, k = (ia >= 0 ? ia : ib) * 8; return out.set(f.d[k], f.d[k + 1], f.d[k + 2]); }
    const u = clamp((t - a.t) / Math.max(1e-4, b.t - a.t), 0, 1), ka = ia * 8, kb = ib * 8;
    return out.set(a.d[ka] + (b.d[kb] - a.d[ka]) * u, a.d[ka + 1] + (b.d[kb + 1] - a.d[ka + 1]) * u, a.d[ka + 2] + (b.d[kb + 2] - a.d[ka + 2]) * u);
  }
  private heading(tk: Take, t: number) {
    const p = this.at(tk, t, new THREE.Vector3()), q = this.at(tk, t - 0.3, new THREE.Vector3());
    const dx = p.x - q.x, dz = p.z - q.z;
    if (dx * dx + dz * dz > 0.04) return Math.atan2(dx, dz);
    // standing still: the way the body faces
    const e = new THREE.Euler().setFromQuaternion(tk.subject.quaternion, 'YXZ');
    return e.y;
  }

  // the three angles: trackside (real time), a low chase (slow), a high orbit (real time)
  private plan(tk: Take): RShot[] {
    const te = tk.te, t0 = tk.t0, t1 = tk.t1;
    const pE = this.at(tk, te, new THREE.Vector3()), yE = this.heading(tk, te - 0.2);
    const fx = Math.sin(yE), fz = Math.cos(yE), rx = fz, rz = -fx;
    const sees = (c: THREE.Vector3) => this.h.ray(pE.x, pE.y + 1, pE.z, c.x, c.y, c.z, 0.2) > 0.98;
    // trackside: a little before the spot and off to one side, so it comes at the camera and goes past
    const sides = Math.random() < 0.5 ? [1, -1] : [-1, 1];
    let track: THREE.Vector3 | null = null;
    // (something up in the air, a helicopter: from down on the street, looking up at it)
    const high = pE.y > 6;
    const spots = high ? [[0, 26, 2 - pE.y], [10, 34, 3 - pE.y], [0, 18, 12 - pE.y], [6, 30, 0]] : [[7, 9, 1.6], [4, 7, 1.4], [10, 13, 2.5], [6, 10, 7]];
    for (const [back, side, up] of spots) {
      for (const sd of sides) {
        const c = new THREE.Vector3(pE.x - fx * back + rx * side * sd, pE.y + up, pE.z - fz * back + rz * side * sd);
        if (sees(c)) { track = c; break; }
      }
      if (track) break;
    }
    track ??= new THREE.Vector3(pE.x + rx * 4, pE.y + 14, pE.z + rz * 4);
    // the orbit: high over the spot, a third of the way around while it plays
    let r = 15, up = 10;
    const a0 = yE + Math.PI * 0.75;
    for (const [rr, uu] of [[15, 10], [11, 14], [8, 22]]) { const c = new THREE.Vector3(pE.x + Math.sin(a0) * rr, pE.y + uu, pE.z + Math.cos(a0) * rr); if (sees(c)) { r = rr; up = uu; break; } r = rr; up = uu; }
    const chaseFrom = Math.max(t0, te - 1.4);
    return [
      { kind: 'trackside', a: t0, b: t1, rate: 1, cam: track },
      { kind: 'chase', a: chaseFrom, b: Math.min(t1, te + 1.1), rate: 0.4, cam: new THREE.Vector3() },
      { kind: 'orbit', a: Math.max(t0, te - 2.2), b: t1, rate: 1, cam: new THREE.Vector3(r, up, a0), ang: a0 },
    ];
  }

  // one frame of the replay (dt in real seconds): poses at the shot's clock, then the camera
  frame(dt: number, cam: THREE.PerspectiveCamera, baseFov: number): void {
    const tk = this.take!;
    const sh = this.shots[this.si];
    this.st += dt * sh.rate;
    if (this.st > sh.b) {
      this.si++;
      if (this.si >= this.shots.length) { this.stop(cam); return; }
      this.st = this.shots[this.si].a; this.look.set(0, 0, 0);
      return this.frame(0, cam, baseFov);
    }
    this.pose(tk, this.st);
    const s = this.at(tk, this.st, this.va);
    const tgt = this.vb.set(s.x, s.y + 0.9, s.z);
    let fov = baseFov;
    if (sh.kind === 'trackside') {
      cam.position.copy(sh.cam);
      fov = zoomFov(cam.position.distanceTo(tgt), 4.5, baseFov);
    } else if (sh.kind === 'chase') {
      const y = this.heading(tk, this.st), d = 6;
      const want = new THREE.Vector3(s.x - Math.sin(y) * d, s.y + 0.7, s.z - Math.cos(y) * d);
      const t = this.h.ray(s.x, s.y + 1, s.z, want.x, want.y, want.z, 0.25);
      if (t < 1) want.lerpVectors(new THREE.Vector3(s.x, s.y + 1, s.z), want, Math.max(0.1, t - 0.05));
      if (this.look.lengthSq() === 0) cam.position.copy(want); else cam.position.lerp(want, Math.min(1, dt * 3));
      fov = baseFov + 8;
    } else {
      const pE = this.at(tk, tk.te, new THREE.Vector3());
      const r = sh.cam.x, up = sh.cam.y, a = sh.ang! + (this.st - sh.a) * 0.3;
      cam.position.set(pE.x + Math.sin(a) * r, pE.y + up, pE.z + Math.cos(a) * r);
      fov = zoomFov(cam.position.distanceTo(tgt), 6, baseFov);
    }
    if (this.look.lengthSq() === 0) this.look.copy(tgt); else this.look.lerp(tgt, Math.min(1, dt * 10));
    cam.lookAt(this.look);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this.el.tag.textContent = sh.rate < 1 ? 'REPLAY · SLOW' : 'REPLAY';
  }

  // every kept object where it was at game time t; ones that weren't kept then (out of range, not yet there) hide
  private pose(tk: Take, t: number) {
    const fr = tk.frames;
    let i = 0;
    while (i < fr.length - 2 && fr[i + 1].t <= t) i++;
    const a = fr[i], b = fr[Math.min(i + 1, fr.length - 1)];
    const u = clamp((t - a.t) / Math.max(1e-4, b.t - a.t), 0, 1);
    for (const o of this.saved.keys()) {
      const ia = a.objs.indexOf(o), ib = b.objs.indexOf(o);
      if (ia < 0 && ib < 0) { o.visible = false; continue; }
      if (ia < 0 || ib < 0) {
        const f = ia >= 0 ? a : b, k = (ia >= 0 ? ia : ib) * 8;
        o.visible = f.d[k + 7] > 0;
        o.position.set(f.d[k], f.d[k + 1], f.d[k + 2]); o.quaternion.set(f.d[k + 3], f.d[k + 4], f.d[k + 5], f.d[k + 6]);
        continue;
      }
      const ka = ia * 8, kb = ib * 8;
      o.visible = (u < 0.5 ? a.d[ka + 7] : b.d[kb + 7]) > 0;
      o.position.set(a.d[ka] + (b.d[kb] - a.d[ka]) * u, a.d[ka + 1] + (b.d[kb + 1] - a.d[ka + 1]) * u, a.d[ka + 2] + (b.d[kb + 2] - a.d[ka + 2]) * u);
      this.qa.set(a.d[ka + 3], a.d[ka + 4], a.d[ka + 5], a.d[ka + 6]); this.qb.set(b.d[kb + 3], b.d[kb + 4], b.d[kb + 5], b.d[kb + 6]);
      o.quaternion.slerpQuaternions(this.qa, this.qb, u);
    }
  }

  // ---------- the pill, the letterbox, SKIP and CLIP IT
  private buildUi() {
    const css = document.createElement('style');
    css.textContent = `
      #replayNote { position: fixed; left: 50%; bottom: 27%; transform: translateX(-50%); display: none; flex-direction: column; align-items: center; gap: 2px; padding: 8px 16px; background: rgba(7,10,28,0.85); border: 2px solid #f5c542; border-radius: 10px; color: #fff1a8; font: 800 14px ui-monospace, Menlo, monospace; text-shadow: 1px 1px 0 #000; cursor: pointer; z-index: 6; pointer-events: auto; animation: replayIn 0.25s ease-out; }
      #replayNote small { color: #bfc6e8; font-size: 10px; font-weight: 700; }
      #replayNote kbd { font: inherit; color: #7fe6ff; }
      body.touch #replayNote kbd { display: none; }
      body.touch #replayNote { bottom: calc(max(10px, env(safe-area-inset-bottom)) + 4px); }
      @keyframes replayIn { from { opacity: 0; transform: translate(-50%, 8px); } }
      #replayBox { position: fixed; inset: 0; display: none; z-index: 20; pointer-events: auto; cursor: pointer; }
      #replayBox::before, #replayBox::after { content: ''; position: absolute; left: 0; right: 0; height: 9vh; background: #000; }
      #replayBox::before { top: 0; } #replayBox::after { bottom: 0; }
      #replayTag { position: absolute; left: max(18px, env(safe-area-inset-left)); top: calc(9vh + 12px); color: #fff; font: 800 18px ui-monospace, Menlo, monospace; letter-spacing: 2px; text-shadow: 2px 2px 0 #000; }
      #replayTag::before { content: ''; display: inline-block; width: 10px; height: 10px; margin-right: 8px; border-radius: 50%; background: #ff3a2a; box-shadow: 0 0 6px #ff3a2a; animation: recDot 1.6s ease-in-out infinite; }
      #replayTip { position: absolute; left: 0; right: 0; bottom: 2vh; text-align: center; color: #bfc6e8; font: 700 11px ui-monospace, Menlo, monospace; z-index: 1; }
      #replayClip { position: absolute; right: max(18px, env(safe-area-inset-right)); top: calc(9vh + 8px); font: 800 12px ui-monospace, Menlo, monospace; color: #ffd0c8; background: rgba(7,10,28,0.7); border: 2px solid #ff6a5a; border-radius: 8px; padding: 6px 10px; cursor: pointer; }
      #replayClip.on { background: #ff6a5a; color: #070a1c; }
      body.cineReplay #hud, body.cineReplay #controls { visibility: hidden; }
      #bCine { position: fixed; top: 6px; left: calc(50% + 40px); height: 30px; padding: 0 10px; border-radius: 8px; border: 2px solid #b07cff; background: rgba(7,10,28,0.55); color: #e2d0ff; font: 800 11px ui-monospace, Menlo, monospace; text-shadow: 1px 1px 0 #000; display: none; z-index: 4; pointer-events: auto; }
      body.touch.driving #bCine { display: block; }
      body.cineCam #bCine { background: rgba(176,124,255,0.55); color: #fff; }
    `;
    document.head.appendChild(css);
    const note = document.createElement('button');
    note.id = 'replayNote';
    note.innerHTML = '<span>&#9654; INSTANT REPLAY <kbd>· Y</kbd></span><small></small>';
    const box = document.createElement('div'); box.id = 'replayBox';
    box.innerHTML = '<div id="replayTag">REPLAY</div><button id="replayClip">&#9679; CLIP IT</button><div id="replayTip"></div>';
    document.body.append(note, box);
    const tip = box.querySelector('#replayTip') as HTMLElement, clip = box.querySelector('#replayClip') as HTMLButtonElement;
    tip.textContent = this.h.phone ? 'TAP TO SKIP' : 'ANY KEY OR CLICK TO SKIP · V CLIP IT';
    const tap = (what: 'replay' | 'skip' | 'clip') => (e: Event) => { e.preventDefault(); e.stopPropagation(); this.onTap(what); };
    note.addEventListener('pointerdown', tap('replay'));
    clip.addEventListener('pointerdown', tap('clip'));
    box.addEventListener('pointerdown', tap('skip'));
    return { note, box, tag: box.querySelector('#replayTag') as HTMLElement, tip, clip };
  }
  // CLIP IT pressed during the replay: it's kept when the replay ends
  clipLater() {
    if (this.wantClip) return;
    this.wantClip = true; this.el.clip.classList.add('on'); this.el.clip.textContent = '● CLIPS AT THE END';
  }
  resetClipButton() { this.el.clip.classList.remove('on'); this.el.clip.innerHTML = '&#9679; CLIP IT'; }
}

// ---------- the one menu switch for both (slow-mo + replay offers), saved
export function loadCinePrefs(): { moments: boolean } {
  try { const p = JSON.parse(localStorage.getItem(PREFS) ?? '{}'); return { moments: p.moments !== false }; } catch { return { moments: true }; }
}
export function saveCinePrefs(p: { moments: boolean }) { try { localStorage.setItem(PREFS, JSON.stringify(p)); } catch { /* private mode */ } }
