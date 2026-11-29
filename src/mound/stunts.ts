// Stunt spots: plywood kickers on open lawns, each with a road run-up behind it and room to land.
// A ramp is a wedge that starts at (x, z) and climbs `len` meters along (dx, dz) to `h` high.
import * as THREE from 'three';

export interface Ramp { id: number; name: string; x: number; z: number; dx: number; dz: number; len: number; h: number; w: number; need: number }

const R = (id: number, name: string, x: number, z: number, dx: number, dz: number, h = 2.2, len = 9): Ramp => ({ id, name, x, z, dx, dz, len, h, w: 6, need: 20 });
export const RAMPS: Ramp[] = [
  R(0, 'THE BOWL LAWN', -130, 0, 1, 0),
  R(1, 'FAIRGROUNDS SOUTH', -120, 140, 1, 0),
  R(2, 'PARKWAY GREEN', -130, 240, 1, 0),
  R(3, 'OVERTON MEADOW', -130, -305, 1, 0),
  R(4, 'MIDTOWN BACK LOT', -375, -35, 1, 0),
  R(5, 'CENTRAL HOP', 70, -185, 0, -1),
  R(6, 'YOUNG AVE LEAP', 60, 186, 0, 1),
  R(7, 'THE FIFTY-YARD LINE', 200, 186, 0, 1, 2.6, 10),
  R(8, 'TRACKSIDE RUN', 370, -40, -1, 0, 2.6, 10),
  R(9, 'PENDLETON DROP', 230, 280, -1, 0),
  R(10, 'OVER THE TRACKS', -290, -30, 0, -1, 2.6, 10),
  R(11, 'HOLLYWOOD SOUTH', 130, 280, 1, 0),
];

// the ramp under this point, and how far up it you are (0 to 1)
export function rampAt(x: number, z: number): { r: Ramp; u: number } | null {
  for (const r of RAMPS) {
    const ox = x - r.x, oz = z - r.z;
    const u = ox * r.dx + oz * r.dz;
    if (u < 0 || u > r.len) continue;
    if (Math.abs(-ox * r.dz + oz * r.dx) > r.w / 2) continue;
    return { r, u: u / r.len };
  }
  return null;
}
export const rampY = (x: number, z: number) => { const a = rampAt(x, z); return a ? a.r.h * a.u : 0; };

// a plywood wedge with yellow-and-black chevrons down the sides and a pair of cones at the foot
function chevrons() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f5c542'; g.fillRect(0, 0, 128, 32);
  g.fillStyle = '#1a1a1e';
  for (let i = -1; i < 9; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 8, 0); g.lineTo(i * 16 + 24, 32); g.lineTo(i * 16 + 16, 32); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function plank() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c89a5a'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#b8874a' : '#d2a868'; g.fillRect(0, i * 16, 64, 15); g.fillStyle = '#8a6030'; g.fillRect(0, i * 16 + 15, 64, 1); }
  g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(32, 10); g.lineTo(46, 30); g.lineTo(38, 30); g.lineTo(38, 54); g.lineTo(26, 54); g.lineTo(26, 30); g.lineTo(18, 30); g.fill();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let mats: THREE.Material[] | null = null;
export function makeRamp(r: Ramp) {
  if (!mats) {
    const ch = chevrons(); ch.repeat.set(0.25, 0.45);
    const pl = plank(); pl.repeat.set(0.18, 0.18);
    mats = [new THREE.MeshStandardMaterial({ map: ch, roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: pl, roughness: 0.85 }), new THREE.MeshStandardMaterial({ color: '#ff7a1a', roughness: 0.6 })];
  }
  const g = new THREE.Group();
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(r.len, 0), new THREE.Vector2(r.len, r.h)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: r.w, bevelEnabled: false });
  geo.rotateY(-Math.PI / 2); geo.translate(r.w / 2, 0, 0);
  const m = new THREE.Mesh(geo, [mats[0], mats[1]]); m.castShadow = true; m.receiveShadow = true; g.add(m);
  for (const s of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 10), mats[2]);
    cone.position.set(s * (r.w / 2 + 0.5), 0.35, 0.2); cone.castShadow = true; g.add(cone);
  }
  g.position.set(r.x, 0, r.z); g.rotation.y = Math.atan2(r.dx, r.dz);
  return g;
}
