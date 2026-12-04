// MAYHEM (Phase F): 20 timed arcade challenges, found out in the city. Walk (or drive, or sail) into a floating
// lightning bolt and a challenge starts: its targets appear around you, a timer runs, the HUD counts them down.
// One engine runs every challenge from data (MAYHEM below): a challenge is a list of stages, a stage is a kind of
// target, how many, and what knocks one out (a punch or bat, water, a ramming car or boat, driving through a gate,
// soaking a passer-by, just touching it). Robots chase Mane and hurt him; a boss takes many hits.
// Everything a run spawns lives in one group and is removed when it ends (won, lost or abandoned). Temporary
// equipment (a blaster you don't carry, full ammo) goes back to how it was. Rewards go through claim().
import * as THREE from 'three';
import type { Entry } from './registry';
import { MAYHEM_SPOTS } from './mayhemspots';

export type Hit = 'melee' | 'water' | 'ram' | 'touch' | 'gate' | 'soak';
export type TargetKind = 'bottle' | 'robot' | 'pile' | 'board' | 'scrap' | 'derby' | 'barrel' | 'can' | 'box' | 'boss' | 'gate' | 'soak' | 'cone';
export interface Stage { kind: TargetKind; n: number; hit: Hit[]; move?: 'chase' | 'circle' | 'slide' | 'roll'; hp?: number; survive?: number; ring?: number }
export interface Challenge {
  id: string; name: string; goal: string; ride: 'foot' | 'car' | 'boat'; dur: number; stages: Stage[];
  blaster?: number; // a blaster index lent for the run (BLASTERS in blasters.ts)
  status: 'live' | 'planned'; why?: string; relocate: boolean; cooldown: number;
}

const C = (id: string, name: string, goal: string, ride: Challenge['ride'], stages: Stage[], o: Partial<Challenge> = {}): Challenge =>
  ({ id, name, goal, ride, dur: 120, stages, status: 'live', relocate: true, cooldown: 8, ...o });
const MW: Hit[] = ['melee', 'water'];
export const MAYHEM: Challenge[] = [
  C('MY01', 'BOTTLE BASH', 'SMASH 25 BIG PLASTIC BOTTLE CORP. BOTTLES', 'foot', [{ kind: 'bottle', n: 25, hit: MW }]),
  C('MY02', 'ROBOT RUMBLE', 'KNOCK OUT 12 MALFUNCTIONING WAREHOUSE ROBOTS', 'foot', [{ kind: 'robot', n: 12, hit: MW, move: 'chase', hp: 2 }]),
  C('MY03', 'PLASTIC PANIC', 'CLEAR 20 HEAPS OF PLASTIC WASTE', 'foot', [{ kind: 'pile', n: 20, hit: ['touch', 'melee', 'water'] }], { dur: 90 }),
  C('MY04', 'FORKLIFT FRENZY', 'DRIVE THE YARD COURSE: 12 GATES', 'car', [{ kind: 'gate', n: 12, hit: ['gate'], ring: 30 }], { dur: 90 }),
  C('MY05', 'CAN CANNON', 'HIT 15 ARCADE TARGETS FROM RANGE', 'foot', [{ kind: 'board', n: 15, hit: ['water'], ring: 20 }], { blaster: 5 }),
  C('MY06', 'JUNKYARD JUNT', 'WRECK 10 SCRAP CARS', 'car', [{ kind: 'scrap', n: 10, hit: ['ram'], ring: 28 }]),
  C('MY07', 'HYDRATION NATION', 'COOL OFF 12 PEOPLE', 'foot', [{ kind: 'soak', n: 12, hit: ['soak'] }], { blaster: 0 }),
  C('MY08', 'HEAVY METAL', 'BEAT 3 WAVES OF ROBOTS', 'foot', [{ kind: 'robot', n: 5, hit: MW, move: 'chase', hp: 2 }, { kind: 'robot', n: 6, hit: MW, move: 'chase', hp: 3 }, { kind: 'robot', n: 7, hit: MW, move: 'chase', hp: 3 }], { dur: 150 }),
  C('MY09', 'PARKING LOT PANDEMONIUM', 'DEMOLITION DERBY: RAM 8 DERBY CARS', 'car', [{ kind: 'derby', n: 8, hit: ['ram'], move: 'circle', ring: 26 }]),
  C('MY10', 'SPLASH ATTACK', 'KNOCK OVER 15 MOVING TARGETS', 'foot', [{ kind: 'board', n: 15, hit: MW, move: 'slide', ring: 14 }]),
  C('MY11', 'RIVER RUCKUS', 'SMASH 12 FLOATING BARRELS BY BOAT', 'boat', [{ kind: 'barrel', n: 12, hit: ['ram'], ring: 40 }], { dur: 150, relocate: false }),
  C('MY12', 'POTHOLE POWER', 'RUN THE CONE COURSE: 10 GATES', 'car', [{ kind: 'gate', n: 10, hit: ['gate'], ring: 30 }], { dur: 60 }),
  C('MY13', 'KICK THE CAN', 'KNOCK 15 ROLLING CANS FLYING', 'foot', [{ kind: 'can', n: 15, hit: ['melee', 'touch'], move: 'roll' }], { dur: 90 }),
  C('MY14', 'ROOFTOP RUMBLE', 'A ROOFTOP ENCOUNTER', 'foot', [], { status: 'planned', why: 'NO ACCESSIBLE ROOFTOPS YET' }),
  C('MY15', 'RC RAMPAGE', 'CLEAR MINIATURE TARGETS WITH AN RC CAR', 'foot', [], { status: 'planned', why: 'THE RC CAR ONLY LAUNCHES FROM ITS VAN; NO CHALLENGE HOOK YET' }),
  C('MY16', 'DELIVERY DESTRUCTION', 'PLOW THROUGH 15 CRATES', 'car', [{ kind: 'box', n: 15, hit: ['ram'], ring: 30 }], { dur: 90 }),
  C('MY17', 'MANE VS. MACHINES', 'SURVIVE 90 SECONDS OF CORPORATE ROBOTS', 'foot', [{ kind: 'robot', n: 6, hit: MW, move: 'chase', hp: 2, survive: 90 }], { dur: 90 }),
  C('MY18', 'THE BIG SPLASH', 'COOL OFF 8, THEN 10, THEN 12 PEOPLE', 'foot', [{ kind: 'soak', n: 8, hit: ['soak'] }, { kind: 'soak', n: 10, hit: ['soak'] }, { kind: 'soak', n: 12, hit: ['soak'] }], { dur: 180, blaster: 3 }),
  C('MY19', 'BOTTLE BOSS', 'TAKE DOWN THE GIANT BOTTLE MASCOT', 'foot', [{ kind: 'boss', n: 1, hit: MW, move: 'chase', hp: 30 }]),
  C('MY20', 'MAXIMUM MANE', 'BOTTLES, THEN ROBOTS, THEN THE BOSS', 'foot', [{ kind: 'bottle', n: 10, hit: MW }, { kind: 'robot', n: 6, hit: MW, move: 'chase', hp: 2 }, { kind: 'boss', n: 1, hit: MW, move: 'chase', hp: 20 }], { dur: 180 }),
];
export const MAYHEM_STEP = 500;
export const MAYHEM_ALL = 100000;
export const LIVE = MAYHEM.filter((m) => m.status === 'live');

export const MAYHEM_ENTRIES: Entry[] = MAYHEM.map((m) => {
  const [a, b] = MAYHEM_SPOTS[m.id];
  return {
    id: m.id, cat: 'mayhem', name: m.name, desc: m.goal, x: a[0], z: a[1], district: a[2], asset: 'bolt', radius: m.ride === 'foot' ? 2.5 : 5,
    collect: 'trigger', reward: { cash: MAYHEM_STEP }, respawn: 'repeatable', status: m.status, deps: m.ride === 'foot' ? [] : [m.ride],
    meta: { alt: `${b[0]},${b[1]}`, altDistrict: b[2], ride: m.ride, dur: m.dur, why: m.why ?? '' },
  };
});

export interface MayhemStats { tries: Record<string, number>; best: Record<string, number>; fails: number; at: Record<string, 0 | 1> }
export const emptyMayhemStats = (): MayhemStats => ({ tries: {}, best: {}, fails: 0, at: {} });

// ---------- models: shared geometry and materials, one small mesh per live target
const lam = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o });
let kit: Record<string, () => THREE.Object3D> | null = null;
function makeKit() {
  const bottle = lam('#7fd0ff', { transparent: true, opacity: 0.75, roughness: 0.15 }), cap = lam('#e83a3a'), label = lam('#f2f2f2');
  const metal = lam('#9aa4b0', { metalness: 0.6, roughness: 0.35 }), dark = lam('#2a2f38'), eye = new THREE.MeshBasicMaterial({ color: '#ff3a3a' });
  const plastic = lam('#d8e4ec'), rust = lam('#8a4a2a'), wood = lam('#b8874a'), orange = lam('#ff7a1a'), white = lam('#ffffff'), red = lam('#d42a2a');
  const gold = lam('#f5c542', { metalness: 0.4 }), blue = lam('#1c3f84');
  const g = (...m: THREE.Mesh[]) => { const o = new THREE.Group(); for (const x of m) { x.castShadow = true; o.add(x); } return o; };
  const M = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  const robot = (s: number) => g(M(new THREE.BoxGeometry(0.8 * s, 1 * s, 0.6 * s), metal, 0, 0.9 * s), M(new THREE.BoxGeometry(0.6 * s, 0.45 * s, 0.5 * s), dark, 0, 1.65 * s), M(new THREE.BoxGeometry(0.4 * s, 0.08 * s, 0.05 * s), eye, 0, 1.7 * s, 0.26 * s), M(new THREE.CylinderGeometry(0.12 * s, 0.12 * s, 0.4 * s, 8), dark, -0.25 * s, 0.2 * s), M(new THREE.CylinderGeometry(0.12 * s, 0.12 * s, 0.4 * s, 8), dark, 0.25 * s, 0.2 * s));
  const bot = (s: number) => g(M(new THREE.CylinderGeometry(0.28 * s, 0.32 * s, 1.1 * s, 12), bottle, 0, 0.55 * s), M(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, 0.3 * s, 10), bottle, 0, 1.25 * s), M(new THREE.CylinderGeometry(0.13 * s, 0.13 * s, 0.12 * s, 10), cap, 0, 1.45 * s), M(new THREE.CylinderGeometry(0.33 * s, 0.33 * s, 0.3 * s, 12), label, 0, 0.6 * s));
  const car = (c: THREE.Material) => g(M(new THREE.BoxGeometry(1.8, 0.7, 4), c, 0, 0.6), M(new THREE.BoxGeometry(1.6, 0.55, 2), dark, 0, 1.2, -0.2));
  kit = {
    bottle: () => bot(1), boss: () => { const b = bot(3.2); b.add(M(new THREE.SphereGeometry(0.25, 8, 6), eye, -0.35, 2.4, 0.95)); b.add(M(new THREE.SphereGeometry(0.25, 8, 6), eye, 0.35, 2.4, 0.95)); return b; },
    robot: () => robot(1), pile: () => g(M(new THREE.DodecahedronGeometry(0.7, 0), plastic, 0, 0.4), M(new THREE.CylinderGeometry(0.2, 0.25, 0.7, 8), bottle, 0.4, 0.5, 0.2)),
    board: () => g(M(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 6), dark, 0, 0.7), M(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 20).rotateX(Math.PI / 2), red, 0, 1.6), M(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 20).rotateX(Math.PI / 2), white, 0, 1.6), M(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 16).rotateX(Math.PI / 2), red, 0, 1.6)),
    scrap: () => car(rust), derby: () => car(orange), barrel: () => g(M(new THREE.CylinderGeometry(0.6, 0.6, 1.2, 12), blue, 0, 0.3), M(new THREE.TorusGeometry(0.6, 0.06, 6, 16).rotateX(Math.PI / 2), white, 0, 0.6)),
    can: () => g(M(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 14).rotateZ(Math.PI / 2), gold, 0, 0.35)), box: () => g(M(new THREE.BoxGeometry(1.2, 1.2, 1.2), wood, 0, 0.6)),
    gate: () => { const o = g(M(new THREE.ConeGeometry(0.35, 1.2, 10), orange, -3.5, 0.6), M(new THREE.ConeGeometry(0.35, 1.2, 10), orange, 3.5, 0.6), M(new THREE.BoxGeometry(7, 0.25, 0.25), gold, 0, 3)); return o; },
    cone: () => g(M(new THREE.ConeGeometry(0.3, 0.9, 10), orange, 0, 0.45)), soak: () => new THREE.Group(),
  };
}
export function makeTarget(k: TargetKind) { if (!kit) makeKit(); return kit![k](); }

// the activation icon: a gold lightning bolt in a red glow, all 20 in two instanced meshes
export class BoltField {
  readonly root = new THREE.Group();
  private bolt: THREE.InstancedMesh; private glow: THREE.InstancedMesh;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0);
  constructor(private n: number) {
    const sh = new THREE.Shape([[0.1, 0.9], [-0.35, 0.05], [-0.02, 0.05], [-0.15, -0.9], [0.35, 0.15], [0.02, 0.15], [0.25, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false }).translate(0, 0, -0.08);
    this.bolt = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#ffd84a', emissive: '#ff9a1a', emissiveIntensity: 0.8, metalness: 0.3, roughness: 0.3 }), n);
    this.glow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.95, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), n);
    for (const im of [this.bolt, this.glow]) { im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(im); }
    for (let i = 0; i < n; i++) this.place(i, 0, null);
  }
  private place(i: number, t: number, sp: { x: number; z: number } | null) {
    const show = !!sp; sp ??= { x: 0, z: 0 };
    this.p.set(sp.x, 1.5 + Math.sin(t * 2 + i) * 0.15, sp.z); this.q.setFromAxisAngle(this.up, t * 1.2 + i); this.s.setScalar(show ? 1 : 0);
    this.bolt.setMatrixAt(i, this.m.compose(this.p, this.q, this.s)); this.glow.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
  }
  // at: where bolt i stands now, or null to hide it
  update(t: number, at: (i: number) => { x: number; z: number } | null) {
    for (let i = 0; i < this.n; i++) this.place(i, t, at(i));
    this.bolt.instanceMatrix.needsUpdate = true; this.glow.instanceMatrix.needsUpdate = true;
  }
}
