// What a soaked person looks like: their clothes go darker and shiny, and they drip for a while as it wears off.
import * as THREE from 'three';
import type { Rig } from './models';

// a street person's body material (humans.ts) draws their clothes in its shader from per-person colors: it is theirs
// alone already, and a clone would drop the shader (and the clothes with it), so their cloth colors go darker instead
type Cloth = Record<string, { value: THREE.Color }>;
const CLOTH = ['uTopC', 'uArmC', 'uBotC', 'uShoeC', 'uAccC'];
interface Wet { rig: Rig; level: number; mats: { m: THREE.MeshStandardMaterial; c: THREE.Color; r: number }[]; cloth: { u: Cloth; c: THREE.Color[] }[]; dripT: number }
const MAX_DRIPS = 160;

export class WetLook {
  private wet = new Map<Rig, Wet>();
  private drips: THREE.InstancedMesh;
  private d: { x: number; y: number; z: number; vy: number; life: number }[] = [];
  private m4 = new THREE.Matrix4();
  constructor(scene: THREE.Scene) {
    const g = new THREE.SphereGeometry(0.03, 5, 4); g.scale(1, 1.9, 1);
    this.drips = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#bfe6ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85 }), MAX_DRIPS);
    this.drips.count = 0; this.drips.frustumCulled = false; scene.add(this.drips);
  }
  // soaked: go fully wet (again)
  soak(rig: Rig) {
    let w = this.wet.get(rig);
    if (!w) {
      // each person gets their own copy of their materials, so darkening them doesn't touch anyone else
      const mats: Wet['mats'] = [], cloth: Wet['cloth'] = [];
      rig.root.traverse((o) => {
        const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const copy = list.map((m) => {
          if (!(m instanceof THREE.MeshStandardMaterial)) return m;
          const u = m.userData.u as Cloth | undefined;
          if (u?.uTopC) { cloth.push({ u, c: CLOTH.map((k) => u[k].value.clone()) }); return m; }
          const c = m.clone(); mats.push({ m: c, c: m.color.clone(), r: m.roughness }); return c;
        });
        mesh.material = Array.isArray(mesh.material) ? copy : copy[0];
      });
      w = { rig, level: 0, mats, cloth, dripT: 0 }; this.wet.set(rig, w);
    }
    w.level = 1;
  }
  isWet(rig: Rig) { return (this.wet.get(rig)?.level ?? 0) > 0; }
  update(dt: number) {
    for (const w of this.wet.values()) {
      if (w.level <= 0) continue;
      w.level = Math.max(0, w.level - dt / 16); // dries off over about 16 seconds
      const k = w.level;
      for (const { m, c, r } of w.mats) { m.color.copy(c).multiplyScalar(1 - 0.4 * k); m.roughness = r * (1 - k) + 0.18 * k; }
      for (const { u, c } of w.cloth) CLOTH.forEach((key, i) => u[key].value.copy(c[i]).multiplyScalar(1 - 0.4 * k));
      // drips off the clothes, more while they're soaked through
      w.dripT -= dt;
      if (w.rig.root.visible && w.dripT <= 0 && this.d.length < MAX_DRIPS) {
        w.dripT = 0.05 + (1 - k) * 0.35;
        const p = w.rig.root.position;
        this.d.push({ x: p.x + (Math.random() - 0.5) * 0.5, y: p.y + 0.5 + Math.random() * 1.0, z: p.z + (Math.random() - 0.5) * 0.5, vy: 0, life: 1.2 });
      }
    }
    let n = 0;
    for (let i = this.d.length - 1; i >= 0; i--) {
      const q = this.d[i];
      q.vy -= 9.8 * dt; q.y += q.vy * dt; q.life -= dt;
      if (q.y < 0.15 || q.life <= 0) { this.d.splice(i, 1); continue; }
      this.m4.makeTranslation(q.x, q.y, q.z); this.drips.setMatrixAt(n++, this.m4);
    }
    this.drips.count = n; this.drips.instanceMatrix.needsUpdate = true;
  }
}
