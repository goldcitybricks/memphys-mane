// Water blasters: six of our own designs in loud 90s backyard plastic (neon green, orange, yellow, purple, teal).
//   DRIZZLER: a little pistol with a tank on top, a steady stream
//   BIG GULP: a pump rifle with a ball tank; pump to charge, let go to lob a water balloon-size blast
//   SPRINKLER: a flat fan nozzle, a wide spray up close
//   TRIPLE DIP: three bottle tanks on a long purple barrel, three streams side by side
//   RIVER PACK: twin tanks on your back and a hose to the wand; it holds the most and just keeps going
//   BLUFF CANNON: a chunky grey body with two pressure balls; hold to build pressure, let go for a long hard jet
import * as THREE from 'three';
import type { Colliders } from './collide';
import { heightAt } from './skate';

export type BlasterKind = 'drizzler' | 'gulp' | 'sprinkler' | 'triple' | 'pack' | 'cannon';
export const BLASTERS: { kind: BlasterKind; name: string; max: number; tip: string }[] = [
  { kind: 'drizzler', name: 'DRIZZLER', max: 120, tip: 'HOLD FIRE FOR A STEADY STREAM' },
  { kind: 'gulp', name: 'BIG GULP', max: 10, tip: 'HOLD TO PUMP, LET GO TO LOB A WATER BLAST' },
  { kind: 'sprinkler', name: 'SPRINKLER', max: 50, tip: 'HOLD FOR A WIDE SPRAY, UP CLOSE' },
  { kind: 'triple', name: 'TRIPLE DIP', max: 90, tip: 'THREE STREAMS AT ONCE' },
  { kind: 'pack', name: 'RIVER PACK', max: 400, tip: 'BACKPACK TANKS: THE STREAM THAT DOES NOT QUIT' },
  { kind: 'cannon', name: 'BLUFF CANNON', max: 8, tip: 'HOLD TO BUILD PRESSURE, LET GO FOR A LONG HARD JET' },
];

const plastic = (c: string) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.3 });
const NEON = { green: '#7cff3a', orange: '#ff7a1a', yellow: '#ffe14a', purple: '#7a34e8', teal: '#3ad8e0', grey: '#c8c8d0', red: '#ff3a2a' };

// the blaster models point along +z with the grip at the origin
export function makeBlaster(kind: BlasterKind) {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const tube = (r: number, len: number, r2 = r) => new THREE.CylinderGeometry(r, r2, len, 14);
  const ball = (r: number) => new THREE.SphereGeometry(r, 14, 10);
  const pill = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 4, 12);
  const X = Math.PI / 2;
  const grip = (c: string, z = -0.02) => add(box(0.06, 0.16, 0.08), plastic(c), 0, -0.06, z, 0.3);
  if (kind === 'drizzler') {
    const body = plastic(NEON.green);
    grip(NEON.green); add(box(0.08, 0.09, 0.3), body, 0, 0.05, 0.08);
    add(tube(0.022, 0.1), plastic(NEON.orange), 0, 0.05, 0.27, X);
    add(pill(0.05, 0.16), plastic(NEON.yellow), 0, 0.14, 0.04, X);
    add(box(0.02, 0.05, 0.03), plastic(NEON.orange), 0, -0.02, 0.06); // trigger
  } else if (kind === 'gulp') {
    grip(NEON.yellow, -0.08);
    add(tube(0.045, 0.64), plastic(NEON.orange), 0, 0.05, 0.16, X);
    add(tube(0.06, 0.14), plastic(NEON.yellow), 0, 0.0, 0.3, X); // pump grip
    add(tube(0.035, 0.07, 0.05), plastic(NEON.red), 0, 0.05, 0.5, X);
    add(pill(0.075, 0.2), plastic(NEON.green), 0, 0.15, -0.02, X);
    add(ball(0.08), plastic(NEON.yellow), 0, 0.17, -0.2);
  } else if (kind === 'sprinkler') {
    grip(NEON.purple);
    add(box(0.11, 0.11, 0.28), plastic(NEON.purple), 0, 0.05, 0.08);
    add(box(0.34, 0.035, 0.09), plastic(NEON.yellow), 0, 0.05, 0.27);
    for (const s of [-1, 1]) add(pill(0.04, 0.14), plastic(NEON.teal), s * 0.08, 0.14, 0.04, X);
  } else if (kind === 'triple') {
    grip(NEON.purple, -0.06);
    add(tube(0.035, 0.7), plastic(NEON.purple), 0, 0.04, 0.2, X);
    add(tube(0.02, 0.3), plastic(NEON.teal), 0, 0.04, 0.6, X);
    add(box(0.12, 0.02, 0.02), plastic(NEON.yellow), 0, 0.04, 0.72); // the three-way tip
    for (const z of [-0.1, 0.02, 0.14]) add(pill(0.045, 0.1), plastic(NEON.yellow), 0, 0.17, z);
    add(box(0.06, 0.1, 0.16), plastic(NEON.purple), 0, -0.02, -0.22); // stock
  } else if (kind === 'pack') {
    // the wand (the tanks ride on Mane's back: see makePack)
    grip(NEON.grey, -0.04);
    add(tube(0.04, 0.46), plastic(NEON.grey), 0, 0.05, 0.12, X);
    add(tube(0.05, 0.12), plastic(NEON.yellow), 0, 0.05, 0.02, X);
    add(tube(0.03, 0.08, 0.04), plastic(NEON.orange), 0, 0.05, 0.38, X);
  } else {
    grip(NEON.grey, -0.04);
    add(box(0.13, 0.15, 0.6), plastic(NEON.grey), 0, 0.07, 0.12);
    add(tube(0.06, 0.12, 0.08), plastic(NEON.orange), 0, 0.07, 0.48, X);
    for (const z of [0.0, 0.2]) add(ball(0.085), plastic(NEON.purple), 0, 0.15, z);
    add(pill(0.06, 0.18), plastic(NEON.purple), 0, 0.12, -0.22, X);
    add(tube(0.012, 0.3), plastic(NEON.purple), 0.07, 0.02, 0.1, X);
  }
  return g;
}

// the River Pack's twin tanks and hose, worn on the back
export function makePack() {
  const g = new THREE.Group();
  const yellow = plastic(NEON.yellow), purple = plastic(NEON.purple);
  for (const s of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 4, 12), yellow); t.position.set(s * 0.11, 0.85, -0.42); t.castShadow = true; g.add(t);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 12), purple); band.position.set(s * 0.11, 0.78, -0.42); g.add(band);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 8), plastic(NEON.red)); cap.position.set(s * 0.11, 1.12, -0.42); g.add(cap);
  }
  const hose = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.015, 6, 16, Math.PI), plastic('#f0e8c8'));
  hose.position.set(-0.3, 0.75, -0.2); hose.rotation.set(0, Math.PI / 2, 0); g.add(hose);
  return g;
}

interface Drop { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; size: number; ball: boolean; mist: boolean }
export interface WetHit { x: number; z: number; y: number; r: number; power: number }

// all the water in the air, drawn with one instanced mesh, plus wet spots on the ground
export class Water {
  drops: Drop[] = [];
  private mesh: THREE.InstancedMesh;
  private spots: THREE.InstancedMesh;
  private spotLife: { x: number; z: number; y: number; t: number; s: number }[] = [];
  private o = new THREE.Object3D();
  private MAX: number;
  constructor(scene: THREE.Scene, lowSpec: boolean) {
    this.MAX = lowSpec ? 360 : 700;
    const m = new THREE.MeshStandardMaterial({ color: '#cfefff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.7, emissive: '#3a7aa0', emissiveIntensity: 0.25 });
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), m, this.MAX);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    scene.add(this.mesh);
    const sm = new THREE.MeshStandardMaterial({ color: '#000000', transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const sg = new THREE.CircleGeometry(1, 14); sg.rotateX(-Math.PI / 2);
    this.spots = new THREE.InstancedMesh(sg, sm, 80); this.spots.count = 0; this.spots.frustumCulled = false; this.spots.receiveShadow = true;
    scene.add(this.spots);
  }

  shoot(x: number, y: number, z: number, dx: number, dy: number, dz: number, speed: number, opts: { size?: number; ball?: boolean; spread?: number } = {}) {
    if (this.drops.length >= this.MAX) this.drops.shift();
    const s = opts.spread ?? 0.04;
    this.drops.push({ x, y, z, vx: dx * speed + (Math.random() - 0.5) * s * speed, vy: dy * speed + (Math.random() - 0.5) * s * speed, vz: dz * speed + (Math.random() - 0.5) * s * speed, life: 3, size: opts.size ?? 0.07, ball: !!opts.ball, mist: false });
  }

  private splash(x: number, y: number, z: number, n: number, big: boolean) {
    for (let i = 0; i < n && this.drops.length < this.MAX; i++) {
      const a = Math.random() * Math.PI * 2, sp = (big ? 5 : 2.5) * Math.random();
      this.drops.push({ x, y: y + 0.05, z, vx: Math.cos(a) * sp, vy: 1.5 + Math.random() * (big ? 5 : 2.5), vz: Math.sin(a) * sp, life: 0.6 + Math.random() * 0.4, size: big ? 0.08 : 0.04, ball: false, mist: true });
    }
  }
  private wet(x: number, y: number, z: number, s: number) {
    if (this.spotLife.length >= 80) this.spotLife.shift();
    this.spotLife.push({ x, z, y: y + 0.075, t: 8, s });
  }

  // move the water; `hit` is asked about each drop and returns true when the drop struck something
  update(dt: number, C: Colliders, hit: (h: WetHit) => boolean) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.vy -= (d.ball ? 11 : 9.8) * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      d.life -= dt;
      let gone = d.life <= 0;
      if (!gone && !d.mist) {
        const g = heightAt(d.x, d.z);
        const blocked = d.y < 7 && !C.free(d.x - 0.05, d.z - 0.05, d.x + 0.05, d.z + 0.05);
        const struck = hit({ x: d.x, y: d.y, z: d.z, r: d.ball ? 2.6 : 0.6, power: d.ball ? 4 : d.size > 0.08 ? 1.2 : 1 });
        if (d.y <= g + 0.02 || blocked || struck) {
          gone = true;
          this.splash(d.x, Math.max(g, d.y), d.z, d.ball ? 34 : 3, d.ball);
          if (d.y <= g + 0.3) this.wet(d.x, g, d.z, d.ball ? 2.2 : 0.35 + Math.random() * 0.25);
        }
      } else if (d.mist && d.y < 0) gone = true;
      if (gone) this.drops.splice(i, 1);
    }
    const o = this.o;
    let n = 0;
    for (const d of this.drops) {
      if (n >= this.MAX) break;
      const sp = Math.hypot(d.vx, d.vy, d.vz);
      o.position.set(d.x, d.y, d.z);
      // stretch each drop along its motion so a stream reads as a stream
      o.scale.set(d.size, d.size, d.size * (d.ball ? 1 : 1 + Math.min(4, sp * 0.15)));
      o.lookAt(d.x + d.vx, d.y + d.vy, d.z + d.vz);
      o.updateMatrix(); this.mesh.setMatrixAt(n++, o.matrix);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
    let k = 0;
    for (let i = this.spotLife.length - 1; i >= 0; i--) {
      const s = this.spotLife[i]; s.t -= dt;
      if (s.t <= 0) { this.spotLife.splice(i, 1); continue; }
      const f = Math.min(1, s.t / 3);
      o.position.set(s.x, s.y, s.z); o.rotation.set(0, 0, 0); o.scale.set(s.s * (0.8 + f * 0.2), 1, s.s * (0.8 + f * 0.2)); o.updateMatrix();
      this.spots.setMatrixAt(k++, o.matrix);
    }
    this.spots.count = k; this.spots.instanceMatrix.needsUpdate = true;
  }
}
