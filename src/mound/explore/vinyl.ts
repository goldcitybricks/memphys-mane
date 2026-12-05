// SYSTEM 01: Vinyl Records. 99 one-of-a-kind records hidden around the city (they replaced the Golden Cans).
// Spots come from tools/explore/spots.py (vinylspots.ts): parks, lots, alleys, plazas, under bridges, across all
// 15 districts. Each record is a made-up MEMPHYS SOUND pressing with an original title; no real album or label art.
import * as THREE from 'three';
import type { Entry } from './registry';
import { VINYL_SPOTS } from './vinylspots';
import { vinylId } from './state';

// original song titles for the label on each pressing (made up for the game)
const A = ['MIDNIGHT', 'BLUFF CITY', 'RIVER', 'GOLDEN', 'BACK DOOR', 'SUNDAY', 'TROLLEY', 'BIG MUDDY', 'COTTON ROW', 'NEON', 'PORCH LIGHT', 'HUMID', 'SLOW', 'ROYAL', 'SIDE STREET'];
const B = ['STOMP', 'SHUFFLE', 'GROOVE', 'BOOGIE', 'LULLABY', 'TWO-STEP', 'BREAKDOWN', 'RAMBLE', 'SERENADE', 'HUSTLE', 'TESTIMONY', 'SLIDE', 'WALTZ', 'JAM', 'GOSPEL', 'STRUT', 'SWAY', 'HOLLER', 'CRAWL', 'FUNK', 'DRIFT', 'RIFF', 'MOAN', 'BOUNCE', 'SHINE'];
const title = (i: number) => `${A[(i * 7) % A.length]} ${B[(i * 11 + Math.floor(i / A.length)) % B.length]}`;
const WHERE: Record<string, string> = { PARK: 'IN THE PARK', 'OPEN LAWN': 'ON THE LAWN', 'PARKING LOT': 'IN THE LOT', ALLEY: 'DOWN THE ALLEY', PLAZA: 'ON THE PLAZA', 'UNDER THE BRIDGE': 'UNDER THE OVERPASS', 'CEMETERY GROUNDS': 'BY THE OLD GATES' };
const DIFF = ['', 'EASY', 'MODERATE', 'HARD'];

export const VINYL: Entry[] = VINYL_SPOTS.map(([x, z, district, setting, dif, street], i) => ({
  id: vinylId(i + 1), cat: 'vinyl', name: `"${title(i)}"`, desc: `${WHERE[setting] ?? setting}${street ? ` OFF ${street.toUpperCase()}` : ''}`,
  x, z, district: district || 'MEMPHIS', asset: 'vinyl', radius: 1.5, collect: 'touch', reward: { cash: 1000 }, respawn: 'never', status: 'live',
  meta: { setting, difficulty: DIFF[dif], street },
}));

// what every 10 records puts outside each place you own (main.ts draws and hands them out)
export const VINYL_TIERS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 99];

// ---------- the record: black vinyl, real-looking grooves, the MEMPHYS SOUND label in the middle, a warm glow
function labelTex() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!, m = S / 2;
  g.fillStyle = '#0c0c0e'; g.beginPath(); g.arc(m, m, m, 0, Math.PI * 2); g.fill();
  // the grooves: fine rings, a couple of wider gaps between tracks
  for (let r = m - 3; r > m * 0.4; r -= 1.6) {
    const gap = Math.abs(r - m * 0.72) < 2 || Math.abs(r - m * 0.56) < 2;
    g.strokeStyle = gap ? '#050506' : r % 3.2 < 1.6 ? '#1c1c20' : '#121214'; g.lineWidth = gap ? 2.2 : 0.9;
    g.beginPath(); g.arc(m, m, r, 0, Math.PI * 2); g.stroke();
  }
  // the sheen across the grooves
  const sh = g.createLinearGradient(0, 0, S, S);
  sh.addColorStop(0.3, 'rgba(255,255,255,0)'); sh.addColorStop(0.47, 'rgba(180,200,255,0.16)'); sh.addColorStop(0.53, 'rgba(180,200,255,0.16)'); sh.addColorStop(0.7, 'rgba(255,255,255,0)');
  g.fillStyle = sh; g.beginPath(); g.arc(m, m, m - 2, 0, Math.PI * 2); g.arc(m, m, m * 0.38, 0, Math.PI * 2, true); g.fill();
  // the label: royal blue and gold
  const L = m * 0.36;
  g.fillStyle = '#1c3f84'; g.beginPath(); g.arc(m, m, L, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#f5c542'; g.lineWidth = 3; g.beginPath(); g.arc(m, m, L - 4, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#f5c542'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 17px system-ui, sans-serif'; g.fillText('MEMPHYS', m, m - 17);
  g.font = 'bold 10px system-ui, sans-serif'; g.fillText('SOUND', m, m - 4);
  g.font = '7px system-ui, sans-serif'; g.fillStyle = '#e8eefc'; g.fillText('ROYAL BY NATURE', m, m + 22);
  // a little crown
  g.fillStyle = '#f5c542'; g.beginPath(); g.moveTo(m - 9, m + 12); g.lineTo(m - 9, m + 5); g.lineTo(m - 4.5, m + 9); g.lineTo(m, m + 3); g.lineTo(m + 4.5, m + 9); g.lineTo(m + 9, m + 5); g.lineTo(m + 9, m + 12); g.fill();
  // the spindle hole
  g.fillStyle = '#000'; g.beginPath(); g.arc(m, m, 3.5, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// all 99 records as two instanced meshes (the disc and its glow); only the ones near Mane move or show
export class VinylField {
  readonly root = new THREE.Group();
  private disc: THREE.InstancedMesh;
  private glow: THREE.InstancedMesh;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  private shown = new Set<number>();
  constructor(readonly spots: { x: number; z: number; y: number }[]) {
    const tex = labelTex();
    // stood on edge, then turned so the label's top points up (the caps' UVs put it on its side)
    const geo = new THREE.CylinderGeometry(0.6, 0.6, 0.035, 40).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
    // the back cap's UVs come out upside down from the front's: turn them 180 so both sides read level as it spins
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute, back = geo.groups[2], idx = geo.getIndex()!, done = new Set<number>();
    for (let k = back.start; k < back.start + back.count; k++) {
      const v = idx.getX(k); if (done.has(v)) continue; done.add(v);
      uv.setXY(v, 1 - uv.getX(v), 1 - uv.getY(v));
    }
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28, metalness: 0.2, emissive: '#2a2a40', emissiveIntensity: 0.25 });
    const edge = new THREE.MeshStandardMaterial({ color: '#0a0a0c', roughness: 0.4 });
    this.disc = new THREE.InstancedMesh(geo, [edge, face, face], spots.length);
    this.glow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.72, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffc23a', transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), spots.length);
    for (const im of [this.disc, this.glow]) { im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(im); }
    this.disc.castShadow = true;
    for (let i = 0; i < spots.length; i++) this.place(i, 0, false);
  }
  // one record's matrix: floating a meter up, turning slowly, bobbing; scale 0 hides it
  private place(i: number, t: number, show: boolean) {
    const sp = this.spots[i], k = show ? 1 : 0;
    this.p.set(sp.x, sp.y + 1.05 + Math.sin(t * 2 + i) * 0.12, sp.z);
    this.q.setFromEuler(this.e.set(0.12, t * 1.6 + i, 0)); this.s.setScalar(k);
    this.disc.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    this.glow.setMatrixAt(i, this.m.compose(this.p, this.q.identity(), this.s));
  }
  // near: indices within sight (from the registry grid); got: already collected
  update(t: number, near: number[], got: (i: number) => boolean) {
    const now = new Set<number>();
    for (const i of near) if (!got(i)) { now.add(i); this.place(i, t, true); }
    for (const i of this.shown) if (!now.has(i)) this.place(i, t, false);
    if (now.size || this.shown.size) { this.disc.instanceMatrix.needsUpdate = true; this.glow.instanceMatrix.needsUpdate = true; }
    this.shown = now;
  }
}
