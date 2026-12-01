// Phones keep less in memory. iPhones close the tab when a page holds too much, and the city's static meshes keep a
// second copy of every vertex in JavaScript after it is on the GPU. In lean mode those copies are let go once uploaded
// (the GPU keeps its own). Only for meshes nothing reads back after they are first drawn: the streamed city chunks,
// the kit buildings and the landmarks, all built through the builders that call lean().
import type * as THREE from 'three';

let on = false;
export const setLean = (v: boolean) => { on = v; };
function drop(this: THREE.BufferAttribute) { (this as unknown as { array: ArrayLike<number> | null }).array = null; }
export function lean(g: THREE.BufferGeometry) {
  if (!on) return g;
  if (!g.boundingSphere) g.computeBoundingSphere();
  for (const a of Object.values(g.attributes)) (a as THREE.BufferAttribute).onUpload(drop);
  return g;
}
