// The view downtown. The Pyramid, the I-40 bridge and 100 North Main are how you know where you are on the riverfront, so from
// Riverside, Front Street and the downtown grid they show through the haze a long way past where the rest of the
// city fades out (Jack, 4 Dec 2026; 100 North Main and One Commerce Square added 5 Dec). Only those get the long view: their own materials read their own fog
// distance (LM_FOG) instead of the scene's, and main.ts pushes the camera's far plane out to reach them while you're
// in the area. Nothing new is built and nothing streams in, so it costs no memory (phones crashed on memory before);
// the city around you still hides them wherever a building stands in the way, the way a real one would.
import * as THREE from 'three';

// the landmarks' own haze: main.ts sets it every frame (the scene's fog outside the area, the long view in it)
export const LM_FOG = { near: { value: 120 }, far: { value: 420 } };

// every material under these roots reads LM_FOG instead of the scene's fog distance (its color is still the fog's)
export function longHaze(...roots: THREE.Object3D[]) {
  const seen = new Set<THREE.Material>();
  for (const r of roots) r.traverse((o) => {
    const m = (o as THREE.Mesh).material; if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m]) {
      if (seen.has(mat) || (mat as THREE.ShaderMaterial).isShaderMaterial || !(mat as THREE.MeshStandardMaterial).fog) continue;
      seen.add(mat);
      const prev = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.bind(mat);
      mat.onBeforeCompile = (sh, rd) => {
        prev(sh, rd);
        sh.uniforms.lmFogNear = LM_FOG.near; sh.uniforms.lmFogFar = LM_FOG.far;
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nuniform float lmFogNear;\nuniform float lmFogFar;')
          .replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('smoothstep( fogNear, fogFar,', 'smoothstep( lmFogNear, lmFogFar,'));
      };
      mat.customProgramCacheKey = () => key() + '|longhaze';
      mat.needsUpdate = true;
    }
  });
  return seen.size;
}

// the Pyramid's middle, and the bridge's far end (where it stops past the middle of the river)
const PYR: [number, number] = [-4726, -2872], BRIDGE_END: [number, number] = [-6330, -2433];
// how far the long view reaches (to the far end of the bridge from the bottom of South Main is about 3.3 km)
export const VIEW_FAR = (lowSpec: boolean) => (lowSpec ? 2600 : 3400);

// how much you're "downtown" for the view, 0..1: Riverside Drive and Tom Lee Park, Front, Main and the grid east to
// about Danny Thomas, Mud Island and Harbor Town, down to the bottom of South Main; it fades out over the edge
// (200 m) so the haze doesn't jump. Out in Midtown or South Memphis they're out of sight and the haze is the city's.
export function viewK(x: number, z: number) {
  const X0 = -6400, X1 = -4050, Z0 = -3500, Z1 = 350, E = 200;
  const k = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / E, (b - v) / E));
  return Math.min(k(x, X0, X1), k(z, Z0, Z1));
}

// how far the far plane has to reach from here to take in the whole of both (with a margin)
export function viewReach(x: number, z: number) {
  return Math.max(Math.hypot(PYR[0] - x, PYR[1] - z) + 150, Math.hypot(BRIDGE_END[0] - x, BRIDGE_END[1] - z) + 120, Math.hypot(-4782 - x, -2651 - z) + 100);
}
