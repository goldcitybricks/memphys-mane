// Park sessions: a timed Skate Jam at each skate park on the map (skatespots.ts PARKS: Tobey Skate Park, Al Town DIY).
// Roll into the purple beam at the park's gate on the board or on foot and the clock starts: score, and work down the
// park's goals (score tiers, a big combo, grind and manual lengths, its named gaps, a special, the five MEMPHYS caps).
// A goal pays once ever; a park with every goal done is MASTERED. Bests and goals keep in their own save key.
// The MANE METER and the combo multiplier on the board's HUD live here too (they show anywhere you skate).
import * as THREE from 'three';
import { PARKS, edgeH, edgesNear, type Park, type ParkGoal } from './skatespots';
import type { Skater, SkateEvent } from './skate';

export interface JamHost {
  scene: THREE.Scene;
  actor(): { x: number; z: number; y: number; mode: 'foot' | 'car' | 'board' };
  busy(): boolean; // another job is running (a Rib Run, the plaza jam, MAYHEM, a bust)
  boardOn(): void;
  beam(color: string): THREE.Object3D; tag(text: string, color: string): THREE.Object3D;
  toast(big: string, small?: string, ms?: number): void;
  sfx(name: string, vol?: number, rate?: number): void;
  jingle(kind: 'stunt' | 'fail' | 'milestone', vol?: number): void;
  pay(n: number): void;
  timer(show: boolean, big?: string, small?: string): void;
  obj(text: string | null): void; // the objective line (null: back to the idle line)
}

const KEY = 'memphys-mane:v1:skate';
interface Saved { best: Record<string, number>; goals: Record<string, string[]> }
function load(): Saved { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.best && s.goals) return s; } catch { /* a fresh save */ } return { best: {}, goals: {} }; }

const GOAL_PAY = 250, MASTER_PAY = 2500;
// the standard goals for a park; a park can bring its own (Park.goals)
export function goalsFor(p: Park): (ParkGoal & { id: string })[] {
  const g: ParkGoal[] = p.goals ?? [
    { kind: 'score', n: 10000, text: 'SCORE 10,000' },
    { kind: 'score', n: 25000, text: 'PRO SCORE: 25,000' },
    { kind: 'score', n: 50000, text: 'LEGEND SCORE: 50,000' },
    { kind: 'combo', n: 5000, text: 'LAND A 5,000 POINT COMBO' },
    { kind: 'grind', n: 20, text: 'GRIND 20 M IN ONE COMBO' },
    { kind: 'manual', n: 4, text: 'MANUAL 4 SECONDS IN ONE COMBO' },
    { kind: 'tricks', n: 10, text: 'LAND 10 DIFFERENT TRICKS' },
    { kind: 'special', n: 1, text: 'LAND A SPECIAL' },
    ...(p.gaps ?? []).map((q): ParkGoal => ({ kind: 'gap', n: 1, gap: q.name, text: `HIT THE ${q.name}` })),
    { kind: 'caps', n: 5, text: 'GRAB ALL 5 MEMPHYS CAPS' },
  ];
  return g.map((q, i) => ({ ...q, id: `${q.kind}:${q.gap ?? q.n}:${i}` }));
}
// the five caps: the park's own spots, or over five of its edges spread around the park (a jump up off the edge)
function capSpots(p: Park) {
  if (p.caps?.length) return p.caps.slice(0, 5);
  const near = edgesNear(p.x, p.z).filter((e) => Math.hypot((e.ax + e.bx) / 2 - p.x, (e.az + e.bz) / 2 - p.z) < p.r);
  near.sort((a, b) => Math.atan2(a.az + a.bz - 2 * p.z, a.ax + a.bx - 2 * p.x) - Math.atan2(b.az + b.bz - 2 * p.z, b.ax + b.bx - 2 * p.x));
  const out: { x: number; z: number; y: number }[] = [];
  for (let i = 0; i < 5 && near.length; i++) {
    const e = near[Math.floor((i * near.length) / 5)];
    out.push({ x: (e.ax + e.bx) / 2, z: (e.az + e.bz) / 2, y: edgeH(e, 0.5) + 1.4 });
  }
  return out;
}

function capModel() {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 18, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c9d6e8', metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide }));
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d')!; c.fillStyle = '#1c5fd6'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#f5c542'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('M', 32, 35);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.33, 18), new THREE.MeshStandardMaterial({ map: tex, emissive: '#1c3f84', emissiveIntensity: 0.6, side: THREE.DoubleSide }));
  g.add(rim, face);
  return g;
}

export class ParkJams {
  private saved = load();
  private marks = new Map<string, THREE.Object3D[]>();
  private latch = '';
  on: { p: Park; time: number; score: number; goals: (ParkGoal & { id: string })[]; done: Set<string>; fresh: string[]; tricks: Set<string>; caps: THREE.Object3D[]; got: number; specials: number } | null = null;
  private capGeo: THREE.Group | null = null;
  private meterEl: HTMLDivElement;
  constructor(private h: JamHost) {
    // the MANE METER: a slim bar over the trick line, gold when it's full (FLIP + GRAB throws a special)
    const el = document.createElement('div'); el.id = 'maneMeter';
    el.innerHTML = '<span>MANE METER</span><i></i>';
    Object.assign(el.style, { position: 'absolute', left: '50%', bottom: 'calc(34% + 52px)', width: '150px', marginLeft: '-75px', height: '7px', border: '2px solid #000', background: 'rgba(0,0,0,.45)', display: 'none', pointerEvents: 'none' });
    const sp = el.firstElementChild as HTMLElement; Object.assign(sp.style, { position: 'absolute', left: '0', right: '0', top: '-15px', fontSize: '10px', textAlign: 'center', color: '#fff', textShadow: '0 1px 0 #000' });
    const bar = el.lastElementChild as HTMLElement; Object.assign(bar.style, { position: 'absolute', left: '0', top: '0', bottom: '0', width: '0%', background: '#3e8ad4' });
    (document.getElementById('hud') ?? document.body).appendChild(el);
    this.meterEl = el;
  }

  get best() { return this.saved.best; }
  doneAt(id: string) { return this.saved.goals[id]?.length ?? 0; }
  mastered(id: string) { const p = PARKS.find((q) => q.id === id); return !!p && this.doneAt(id) >= goalsFor(p).length; }
  // map icons: one per park (skatespots registers them when the landmark builds)
  icons() { return PARKS.map((p) => ({ x: p.start.x, z: p.start.z, done: this.mastered(p.id) })); }

  // the board's HUD: meter + the combo line with its multiplier
  hud(sk: Skater | null) {
    const show = !!sk;
    this.meterEl.style.display = show ? 'block' : 'none';
    if (!sk) return '';
    const bar = this.meterEl.lastElementChild as HTMLElement;
    bar.style.width = `${Math.round(sk.meter * 100)}%`;
    const full = sk.meter >= 1;
    bar.style.background = full ? '#f5c542' : '#3e8ad4';
    (this.meterEl.firstElementChild as HTMLElement).textContent = full ? 'MANE METER FULL · FLIP + GRAB = SPECIAL' : 'MANE METER';
    return sk.combo.names.length ? `<b>${sk.comboBase.toLocaleString()} X ${sk.mult}</b>${sk.comboText}` : '';
  }

  step(dt: number, now: number) {
    // a beam and a name at every park's gate
    for (const p of PARKS) if (!this.marks.has(p.id)) {
      const b = this.h.beam('#b07cff'); b.position.set(p.start.x, 0, p.start.z); this.h.scene.add(b);
      const t = this.h.tag(`SKATE JAM · ${p.name}`, '#d8b8ff'); t.position.set(p.start.x, 3.2, p.start.z); this.h.scene.add(t);
      this.marks.set(p.id, [b, t]);
    }
    for (const [, m] of this.marks) m[0].rotation.y += dt;
    const a = this.h.actor();
    if (!this.on) {
      let at = '';
      for (const p of PARKS) if (a.mode !== 'car' && Math.hypot(a.x - p.start.x, a.z - p.start.z) < 3) at = p.id;
      if (at && at !== this.latch && !this.h.busy()) this.start(PARKS.find((p) => p.id === at)!);
      this.latch = at;
      return;
    }
    const s = this.on;
    s.time -= dt;
    // the caps spin and bob; skate (or jump) through one to grab it
    for (const c of s.caps) {
      if (!c.visible) continue;
      c.rotation.y += dt * 3; c.position.y = (c.userData.y as number) + Math.sin(now / 400 + c.userData.k) * 0.12;
      if (Math.hypot(a.x - c.position.x, a.z - c.position.z) < 1.1 && Math.abs(a.y + 0.8 - c.position.y) < 0.75) {
        c.visible = false; s.got++; this.h.sfx('ding', 0.5, 1 + s.got * 0.08);
        this.h.toast(`MEMPHYS CAP ${s.got}/5`, s.got === 5 ? 'ALL FIVE!' : '', 1200);
        this.check('caps', s.got);
      }
    }
    const left = Math.hypot(a.x - s.p.x, a.z - s.p.z) > s.p.r + 30 || a.mode === 'car';
    this.h.timer(true, clock(s.time), `${s.p.name} · ${s.score.toLocaleString()} · GOALS ${this.doneCount()}/${s.goals.length}`);
    const next = s.goals.find((g) => !s.done.has(g.id));
    this.h.obj(next ? `NEXT GOAL: ${next.text}` : 'EVERY GOAL DONE. RUN UP THE SCORE.');
    if (s.time <= 0 || left) this.end(left && s.time > 0);
  }
  private doneCount() { const s = this.on!; return s.goals.filter((g) => s.done.has(g.id)).length; }

  start(p: Park) {
    const prev = new Set(this.saved.goals[p.id] ?? []);
    const caps = capSpots(p).map((c, k) => {
      if (!this.capGeo) this.capGeo = capModel();
      const m = this.capGeo.clone(); m.position.set(c.x, c.y, c.z); m.userData.y = c.y; m.userData.k = k; this.h.scene.add(m); return m;
    });
    this.on = { p, time: p.time ?? 120, score: 0, goals: goalsFor(p), done: prev, fresh: [], tricks: new Set(), caps, got: 0, specials: 0 };
    for (const m of this.marks.get(p.id) ?? []) m.visible = false;
    if (this.h.actor().mode === 'foot') this.h.boardOn();
    const left = this.on.goals.filter((g) => !prev.has(g.id));
    this.h.toast(`SKATE JAM: ${p.name}`, `${clock(this.on.time)} ON THE CLOCK · ${left.length ? `${left.length} GOALS LEFT` : 'PARK MASTERED: GO FOR THE BEST'}${this.saved.best[p.id] ? ` · BEST ${this.saved.best[p.id].toLocaleString()}` : ''}`, 3200);
    this.h.sfx('select', 0.6);
  }

  // a goal's progress: a goal done for the first time ever pays now
  private check(kind: ParkGoal['kind'], v: number, gap?: string) {
    const s = this.on; if (!s) return;
    for (const g of s.goals) {
      if (g.kind !== kind || s.done.has(g.id) || (gap !== undefined && g.gap !== gap) || v < g.n) continue;
      s.done.add(g.id); s.fresh.push(g.id);
      this.h.pay(GOAL_PAY); this.h.jingle('milestone', 0.5);
      this.h.toast('GOAL!', `${g.text} · +$${GOAL_PAY}`, 2000);
    }
  }

  // every skate event while a session runs
  event(e: SkateEvent) {
    const s = this.on; if (!s) return;
    if (e.kind === 'trick') { if (!/^\d+$/.test(e.text)) s.tricks.add(e.text.replace(/^DOUBLE /, '').replace(/ ON .*/, '')); }
    else if (e.kind === 'land' && e.pts) {
      s.score += e.pts;
      const st = e.stats;
      this.check('score', s.score); this.check('combo', e.pts);
      this.check('tricks', s.tricks.size);
      if (st) {
        this.check('grind', st.grindM); this.check('manual', st.manualS); this.check('air', st.airH);
        for (const gp of st.gaps) this.check('gap', 1, gp);
        if (st.specials) { s.specials += st.specials; this.check('special', s.specials); }
      }
    }
  }

  end(walked = false) {
    const s = this.on; if (!s) return;
    this.on = null;
    for (const c of s.caps) this.h.scene.remove(c);
    for (const m of this.marks.get(s.p.id) ?? []) m.visible = true;
    this.h.timer(false); this.h.obj(null);
    const id = s.p.id, best = s.score > (this.saved.best[id] ?? 0);
    if (best) this.saved.best[id] = s.score;
    const was = this.saved.goals[id]?.length ?? 0;
    this.saved.goals[id] = [...s.done];
    const pay = Math.floor(s.score / 40);
    let master = 0;
    if (s.done.size >= s.goals.length && was < s.goals.length) master = MASTER_PAY;
    this.h.pay(pay + master);
    try { localStorage.setItem(KEY, JSON.stringify(this.saved)); } catch { /* private mode */ }
    const tier = s.score >= 50000 ? 'LEGEND OF THE BLUFF' : s.score >= 25000 ? 'BLUFF CITY PRO' : s.score >= 10000 ? 'LOCAL HERO' : 'KEEP PUSHING';
    this.h.toast(walked ? `LEFT THE PARK: ${s.score.toLocaleString()}` : `JAM OVER: ${s.score.toLocaleString()}`,
      `${tier} · ${s.fresh.length} NEW GOAL${s.fresh.length === 1 ? '' : 'S'} · ${s.done.size}/${s.goals.length} DONE · +$${pay + master}${best ? ' · NEW BEST!' : ''}${master ? ` · ${s.p.name} MASTERED!` : ''}`, 5000);
    this.h.jingle(s.fresh.length || best ? 'stunt' : 'fail', 0.6);
  }
}
const clock = (t: number) => { const s = Math.max(0, Math.ceil(t)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
