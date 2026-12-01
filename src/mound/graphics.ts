// The High graphics setting for desktops (phones always run the light mode).
// High: sharper sun shadows (a 4096 map), ambient occlusion in the corners and under cars, a live reflection of
// the street around you on car paint and wet pavement (a small cube camera that follows the action), sharper
// textures at an angle, more pixels and a longer view down the street.
import * as THREE from 'three';
import type { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { HI_SURFACES, loadHi, type Surface } from './assets';

const KEY = 'mound.graphics';

export interface Gfx {
  readonly high: boolean;
  set(high: boolean, remember?: boolean): void;
  update(now: number, at: { x: number; z: number }): void;
}

export function setupGraphics(o: {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; sun: THREE.DirectionalLight;
  composer: EffectComposer | null; fog: THREE.Fog; fogFar: number; wetMats: THREE.MeshStandardMaterial[]; photoMaps: { s: Surface; tex: THREE.Texture }[]; resize: () => void;
  lowSpec: boolean;
}): Gfx {
  const { renderer, scene, camera, sun, composer, fog } = o;
  let high = false;
  try { high = !o.lowSpec && localStorage.getItem(KEY) !== 'normal'; } catch { high = !o.lowSpec; }

  // ambient occlusion, right after the scene is drawn
  let gtao: GTAOPass | null = null;
  if (composer) {
    gtao = new GTAOPass(scene, camera, 1, 1);
    gtao.blendIntensity = 0.7;
    gtao.updateGtaoMaterial({ radius: 0.4, distanceExponent: 1.6, thickness: 0.8, scale: 1, samples: 12 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    composer.insertPass(gtao, 1);
  }

  // the street around you, for reflections
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cubeCam = new THREE.CubeCamera(1, 160, cubeRT);
  let cubeAt = 0, scanAt = 0;
  const shiny = new Set<THREE.MeshStandardMaterial>();
  function scan() {
    // car paint (the clearcoat paint) and the pavement that shines when it rains
    scene.traverse((c) => {
      const m = (c as THREE.Mesh).material;
      if (!m) return;
      for (const mm of Array.isArray(m) ? m : [m]) if ((mm as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial && (mm as THREE.MeshPhysicalMaterial).clearcoat > 0) shiny.add(mm as THREE.MeshStandardMaterial);
    });
    for (const m of o.wetMats) shiny.add(m);
  }
  function anisotropy(n: number) {
    scene.traverse((c) => {
      const m = (c as THREE.Mesh).material;
      if (!m) return;
      for (const mm of Array.isArray(m) ? m : [m]) {
        for (const k of ['map', 'normalMap', 'roughnessMap'] as const) {
          const t = (mm as THREE.MeshStandardMaterial)[k];
          if (t && t.anisotropy !== n && t.wrapS === THREE.RepeatWrapping && !(t.image as { freed?: boolean } | undefined)?.freed) { t.anisotropy = n; t.needsUpdate = true; }
        }
      }
    });
  }

  // the sharper 2k photos: fetched the first time High is on, swapped back out on Normal
  const hiImg = new Map<Surface, HTMLImageElement>();
  const loImg = new Map<THREE.Texture, unknown>();
  let hiAsked = false;
  function photos() {
    if (high && !hiAsked) {
      hiAsked = true;
      for (const s of HI_SURFACES) loadHi(s).then((im) => { hiImg.set(s, im); photos(); }).catch(() => { /* keep the 1k photo */ });
    }
    for (const { s, tex } of o.photoMaps) {
      if (!loImg.has(tex)) loImg.set(tex, tex.image);
      const want = high ? hiImg.get(s) ?? loImg.get(tex) : loImg.get(tex);
      if (tex.image !== want) { tex.dispose(); tex.image = want; tex.needsUpdate = true; } // a new size needs a fresh GPU texture
    }
  }

  function apply() {
    const max = renderer.capabilities.getMaxAnisotropy();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, high ? 2 : 1.5));
    sun.shadow.mapSize.set(high ? 4096 : o.lowSpec ? 1024 : 2048, high ? 4096 : o.lowSpec ? 1024 : 2048);
    sun.shadow.radius = high ? 2 : o.lowSpec ? 1 : 3;
    sun.shadow.map?.dispose(); sun.shadow.map = null;
    if (gtao) gtao.enabled = high;
    fog.far = high ? o.fogFar * 1.4 : o.fogFar; fog.near = fog.far * 0.3;
    camera.far = fog.far + 60; camera.updateProjectionMatrix();
    anisotropy(high ? Math.min(16, max) : Math.min(8, max));
    if (high) scan();
    for (const m of shiny) { m.envMap = high ? cubeRT.texture : null; m.envMapIntensity = 1; m.needsUpdate = true; }
    if (!high) shiny.clear();
    photos();
    o.resize();
  }
  apply();

  return {
    get high() { return high; },
    set(h: boolean, remember = true) {
      if (o.lowSpec) h = false;
      if (h === high) return;
      high = h;
      if (remember) try { localStorage.setItem(KEY, h ? 'high' : 'normal'); } catch { /* private mode: just this visit */ }
      apply();
    },
    update(now: number, at: { x: number; z: number }) {
      if (!high) return;
      // a new look around every tenth of a second, from just above the action
      if (now > cubeAt) {
        cubeAt = now + 100;
        cubeCam.position.set(at.x, 2.8, at.z); // above the car's roof, so it doesn't see itself from inside
        cubeCam.update(renderer, scene);
      }
      // cars that showed up since (police, the fire engine) get the reflection too
      if (now > scanAt) {
        scanAt = now + 4000;
        const before = shiny.size; scan();
        if (shiny.size !== before) for (const m of shiny) if (m.envMap !== cubeRT.texture) { m.envMap = cubeRT.texture; m.needsUpdate = true; }
      }
    },
  };
}
