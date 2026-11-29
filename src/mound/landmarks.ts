// Street-level landmarks on the real map: small hand-placed things the OSM data doesn't carry.
// Signs are redrawn in our own style from Jack's reference photos (never the photos themselves).
import * as THREE from 'three';
import type { Colliders } from './collide';

// a black honorary street sign with gold lettering: the big name, the street type under it,
// and a small "Honorary" tag, like the City of Memphis signs at Park & Airways
function honoraryTexture(name: string, kind: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d')!;
  g.fillStyle = '#121212'; g.beginPath(); g.roundRect(0, 0, 512, 320, 34); g.fill();
  g.strokeStyle = '#d9a640'; g.lineWidth = 10; g.beginPath(); g.roundRect(14, 14, 484, 292, 24); g.stroke();
  g.fillStyle = '#f0b64a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 132px "Arial Black", Arial, Helvetica, sans-serif'; g.fillText(name, 256, 138, 440);
  g.font = 'bold 46px Arial, Helvetica, sans-serif'; g.fillText(kind, 236, 248, 300);
  g.font = 'bold 20px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.fillText('Honorary', 396, 250);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// a wooden utility pole with the sign bolted on, the sign's face looking along `face` (radians, 0 = +z)
function poleSign(name: string, kind: string, x: number, z: number, face: number, C: Colliders) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const wood = new THREE.MeshStandardMaterial({ color: '#8a7560', roughness: 0.95 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 9, 10), wood); pole.position.y = 4.5; pole.castShadow = true; g.add(pole);
  const face_ = new THREE.MeshStandardMaterial({ map: honoraryTexture(name, kind), roughness: 0.5, emissive: '#f0b64a', emissiveIntensity: 0 });
  const back = new THREE.MeshStandardMaterial({ color: '#3a3a3a', roughness: 0.6, metalness: 0.4 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.94, 0.04), [back, back, back, back, face_, back]);
  sign.position.set(0, 4.6, 0); sign.rotation.y = face; sign.translateZ(0.2); sign.castShadow = true; g.add(sign);
  // a second face on the back, so it reads from both directions of traffic
  const sign2 = sign.clone(); sign2.rotation.y = face + Math.PI; sign2.position.set(0, 4.6, 0); sign2.translateZ(0.24); g.add(sign2);
  C.addCircle(x, z, 0.25);
  return g;
}

// Park Ave & Airways Blvd, Orange Mound: honorary 8Ball Boulevard on Airways and MJG Avenue on Park
// (Jack approved the real names, 29 Nov). Airways runs north-south at x ≈ 1376, Park east-west at z ≈ 2372.
export function parkAirwaysSigns(C: Colliders) {
  const g = new THREE.Group(); g.name = 'park-airways-signs';
  g.add(poleSign('MJG', 'AVENUE', 1375.5 + 15, 2372 - 11.8, Math.PI / 2, C)); // northeast corner, on Park, facing traffic along Park
  g.add(poleSign('8Ball', 'BOULEVARD', 1375.5 - 12, 2372 + 15, 0, C)); // southwest corner, on Airways, facing traffic along Airways
  return g;
}
