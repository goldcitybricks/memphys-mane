// Street litter that moves: old newspapers and fallen leaves lie in the gutters and along the sidewalks around Mane,
// and the wind a fast car pushes ahead and drags behind it lifts them, swirls them and lets them flutter back down.
// A blaster hitting a tree knocks a few leaves loose from the crown (drop). Two InstancedMeshes (paper, leaves), a
// fixed pool kept around Mane: pieces left far behind are laid down again ahead of him, out of sight.
import * as THREE from 'three';

// something moving fast enough to stir the litter: where it is, its velocity, how wide its wind is
export interface Gust { x: number; z: number; vx: number; vz: number; r: number }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; rx: number; rz: number; wx: number; wy: number; wz: number; air: boolean; leaf: boolean; i: number; h: number; ph: number }

const LEAF_COLS = ['#b0521e', '#c8822a', '#8a3a1a', '#d8a838', '#7a5a2a', '#a8642a', '#6a4a22'];
const PAPER_COLS = ['#e8e4d8', '#dcd6c4', '#efece4', '#d8d2be'];

function paperTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 48; const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 48);
  g.fillStyle = '#3a3a3a'; g.fillRect(4, 3, 56, 7); // the masthead
  g.fillStyle = '#9a9a9a';
  for (let col = 0; col < 3; col++) for (let y = 14; y < 45; y += 3) if ((y * 7 + col * 13) % 11 > 1) g.fillRect(4 + col * 19, y, 16, 1);
  g.fillStyle = '#7a7a7a'; g.fillRect(23, 16, 16, 12); // a photo
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function leafTex() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 32; const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(16, 1); g.quadraticCurveTo(31, 10, 16, 30); g.quadraticCurveTo(1, 10, 16, 1); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(16, 3); g.lineTo(16, 31); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Litter {
  private bits: Bit[] = [];
  private paper: THREE.InstancedMesh;
  private leaves: THREE.InstancedMesh;
  private o = new THREE.Object3D();
  private dirty = true;
  private cx = NaN; private cz = NaN;
  readonly R0 = 6; readonly R1 = 40; readonly FAR = 52;
  // spot: somewhere to lay a piece (gutter or sidewalk); curb: how high the ground is there over the street (a sidewalk)
  constructor(scene: THREE.Scene, low: boolean, private spot: (cx: number, cz: number, r0: number, r1: number) => { x: number; z: number } | null, private curb: (x: number, z: number) => number = () => 0) {
    const nP = low ? 40 : 90, nL = low ? 70 : 170;
    const pg = new THREE.PlaneGeometry(0.46, 0.34, 2, 1); pg.rotateX(-Math.PI / 2);
    { const a = pg.attributes.position; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i)) < 0.01) a.setY(i, 0.03); pg.computeVertexNormals(); } // folded down the middle
    const lg = new THREE.PlaneGeometry(0.13, 0.16); lg.rotateX(-Math.PI / 2);
    this.paper = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ map: paperTex(), roughness: 0.95, side: THREE.DoubleSide }), nP);
    this.leaves = new THREE.InstancedMesh(lg, new THREE.MeshStandardMaterial({ map: leafTex(), roughness: 0.9, side: THREE.DoubleSide, alphaTest: 0.5 }), nL);
    for (const [m, n, cols] of [[this.paper, nP, PAPER_COLS], [this.leaves, nL, LEAF_COLS]] as const) {
      m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false;
      for (let i = 0; i < n; i++) {
        m.setColorAt(i, new THREE.Color(cols[i % cols.length]));
        this.bits.push({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, rx: 0, rz: 0, wx: 0, wy: 0, wz: 0, air: false, leaf: m === this.leaves, i, h: m === this.leaves ? 0.035 : 0.045, ph: Math.random() * 6 });
      }
      scene.add(m);
    }
  }
  // lay a piece down somewhere new around (cx, cz): in a gutter or on the sidewalk
  private place(b: Bit, cx: number, cz: number, r0: number) {
    const p = this.spot(cx, cz, r0, this.R1);
    if (!p) { b.y = -50; return; }
    b.x = p.x; b.z = p.z; b.y = b.h + this.curb(p.x, p.z); b.air = false; b.vx = b.vy = b.vz = 0;
    b.yaw = Math.random() * 6.28; b.rx = (Math.random() - 0.5) * 0.15; b.rz = (Math.random() - 0.5) * 0.15;
  }
  // leaves shaken loose from a tree's crown (a blaster hit the trunk): they flutter down around it
  drop(x: number, z: number, top: number, spread: number, n: number) {
    // the pieces farthest from Mane go
    const list = this.bits.filter((b) => b.leaf && !b.air).sort((a, b) => Math.hypot(b.x - this.cx, b.z - this.cz) - Math.hypot(a.x - this.cx, a.z - this.cz));
    for (let k = 0; k < Math.min(n, list.length); k++) {
      const b = list[k], a = Math.random() * 6.28, r = Math.random() * spread;
      b.x = x + Math.cos(a) * r; b.z = z + Math.sin(a) * r; b.y = top * (0.75 + Math.random() * 0.3);
      b.vx = (Math.random() - 0.5) * 1.2; b.vz = (Math.random() - 0.5) * 1.2; b.vy = 0; b.air = true;
      b.wx = (Math.random() - 0.5) * 8; b.wy = (Math.random() - 0.5) * 4; b.wz = (Math.random() - 0.5) * 8;
    }
    this.dirty = true;
  }
  update(dt: number, cx: number, cz: number, gusts: Gust[], wind = 0) {
    const first = Number.isNaN(this.cx);
    // teleported (a Splashgate, a respawn): lay everything down again around the new spot
    const jumped = first || Math.hypot(cx - this.cx, cz - this.cz) > 40;
    this.cx = cx; this.cz = cz;
    for (const b of this.bits) {
      if (jumped) { this.place(b, cx, cz, 0); this.dirty = true; continue; }
      // left behind: it comes back out of sight ahead of Mane, past the near ring
      if (b.y < -10 || Math.hypot(b.x - cx, b.z - cz) > this.FAR) { this.place(b, cx, cz, this.R1 * 0.75); this.dirty = true; continue; }
      // the wind of anything going by fast
      for (const g of gusts) {
        const dx = b.x - g.x, dz = b.z - g.z, d2 = dx * dx + dz * dz;
        if (d2 > g.r * g.r) continue;
        const sp = Math.hypot(g.vx, g.vz); if (sp < 4) continue;
        const d = Math.sqrt(d2), k = 1 - d / g.r;
        // it's pulled along after the car and thrown out to the side, and lifted (paper lifts more than a leaf)
        const ux = g.vx / sp, uz = g.vz / sp, side = dx * uz - dz * ux >= 0 ? 1 : -1, px = uz * side, pz = -ux * side;
        const pull = Math.min(1, k * dt * 6);
        b.vx += (g.vx * 0.55 - b.vx) * pull + px * sp * 0.25 * k * dt * 4;
        b.vz += (g.vz * 0.55 - b.vz) * pull + pz * sp * 0.25 * k * dt * 4;
        b.vy += sp * (b.leaf ? 1.1 : 1.4) * k * dt * (b.air ? 1.5 : 3);
        if (!b.air) { b.air = true; b.wx = (Math.random() - 0.5) * 14; b.wy = (Math.random() - 0.5) * 8; b.wz = (Math.random() - 0.5) * 14; }
      }
      if (b.air) {
        this.dirty = true;
        b.ph += dt * 5;
        // light things: gravity, a low terminal speed, air drag, and a flutter side to side as they come down
        b.vy -= 4 * dt; if (b.vy < (b.leaf ? -1.1 : -1.6)) b.vy = b.leaf ? -1.1 : -1.6;
        const f = Math.exp(-dt * (b.leaf ? 1.6 : 1.2)); b.vx *= f; b.vz *= f;
        const fl = b.vy < 0 ? Math.sin(b.ph) * (b.leaf ? 0.9 : 0.5) : 0;
        b.x += (b.vx + fl * Math.cos(b.yaw) + wind) * dt; b.z += (b.vz + fl * Math.sin(b.yaw)) * dt; b.y += b.vy * dt;
        b.yaw += b.wy * dt; b.rx += b.wx * dt; b.rz += b.wz * dt;
        const s = Math.exp(-dt * 0.8); b.wx *= s; b.wz *= s; b.wy *= s;
        const floor = b.y < 0.4 ? b.h + this.curb(b.x, b.z) : b.h;
        if (b.y <= floor) {
          b.y = floor; b.vy = 0;
          // it lands and skids to a stop, lying flat (whichever side up)
          b.vx *= 0.4; b.vz *= 0.4;
          if (Math.hypot(b.vx, b.vz) < 0.3) { b.air = false; b.rx = Math.round(b.rx / Math.PI) * Math.PI + (Math.random() - 0.5) * 0.15; b.rz = (Math.random() - 0.5) * 0.15; }
        }
      }
    }
    if (!this.dirty) return;
    this.dirty = false;
    const o = this.o;
    for (const b of this.bits) {
      o.position.set(b.x, b.y, b.z); o.rotation.set(b.rx, b.yaw, b.rz, 'YXZ'); o.updateMatrix();
      (b.leaf ? this.leaves : this.paper).setMatrixAt(b.i, o.matrix);
    }
    this.paper.instanceMatrix.needsUpdate = true; this.leaves.instanceMatrix.needsUpdate = true;
  }
  // ?dev: where the pieces are
  where() { return this.bits.map((b) => ({ x: b.x, y: b.y, z: b.z, air: b.air, leaf: b.leaf })); }
  // ?dev: how many pieces are in the air right now
  get flying() { return this.bits.filter((b) => b.air).length; }
  set visible(v: boolean) { this.paper.visible = this.leaves.visible = v; }
}
