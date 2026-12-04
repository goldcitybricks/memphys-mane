// Loads the free-roam level's photo textures and sky (all CC0 from Poly Haven, prepared by tools/mound/assets.py).
// Each surface has a color photo, a normal map (bumps) and a roughness map. The sky is an HDR photo that lights
// the whole scene, plus a small JPG of it to show behind everything.
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

declare const __BUILD__: string;
const BASE = 'assets/mound/';
const v = () => '?v=' + __BUILD__;

export type Surface = 'asphalt' | 'sidewalk' | 'grass' | 'brick' | 'siding' | 'roof' | 'stucco' | 'dirt' | 'lot' | 'gravel';
export const SURFACES: Surface[] = ['asphalt', 'sidewalk', 'grass', 'brick', 'siding', 'roof', 'stucco', 'dirt', 'lot', 'gravel'];
// the ones with a sharper 2k color photo for the High setting (the ground you see at a low angle, and brick)
export const HI_SURFACES: Surface[] = ['asphalt', 'sidewalk', 'grass', 'brick', 'dirt', 'lot'];
export const loadHi = (s: Surface) => img(`${BASE}${s}_hi.jpg${v()}`);

export interface PBRSet { color: HTMLImageElement; normal: THREE.Texture; rough: THREE.Texture }
export interface Assets { surf: Record<Surface, PBRSet>; env: THREE.Texture; sky: THREE.Texture; label: THREE.Texture; board: THREE.Texture;
  // the 2027 look (tools/mound/look.py): the gray sky for cloudy and rainy weather, tree bark and real leaves.
  // Null with ?oldlook (the look from before, kept as a rollback) or when one fails to load.
  look: { overcast: THREE.Texture; bark: THREE.Texture; barkNor: THREE.Texture; leaves: HTMLImageElement } | null }

// ?oldlook: the open world's look from before the 2027 graphics pass (lighting, sky, trees, Downtown props), as a rollback
export const OLD_LOOK = typeof location !== 'undefined' && new URLSearchParams(location.search).has('oldlook');

function img(url: string) {
  return new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
}

// lo: phones get the small set (512 color, 256 bumps and roughness, made by downscaling the 1k ones): iPhones close the
// tab when the page uses too much memory, and the full set alone is about 170 MB on the GPU
export async function loadAssets(renderer: THREE.WebGLRenderer, onProgress: (f: number) => void, lo = false): Promise<Assets> {
  const L = lo ? '_lo' : '';
  const tl = new THREE.TextureLoader();
  let done = 0; const total = SURFACES.length * 3 + 4 + (OLD_LOOK ? 0 : 4);
  const tick = <T>(p: Promise<T>) => p.then((x) => { onProgress(++done / total); return x; });
  const tex = (url: string, srgb = false) => tick(tl.loadAsync(url).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }));
  const entries = await Promise.all(SURFACES.map(async (s) => {
    const [color, normal, rough] = await Promise.all([tick(img(`${BASE}${s}_diff${L}.jpg${v()}`)), tex(`${BASE}${s}_nor${L}.jpg${v()}`), tex(`${BASE}${s}_arm${L}.jpg${v()}`)]);
    return [s, { color, normal, rough }] as const;
  }));
  // the MEMPHYS can label and billboard art (from Jack's brand images)
  const [hdr, sky, label, board] = await Promise.all([
    tick(new HDRLoader().loadAsync(`${BASE}sky_1k.hdr${v()}`)),
    tick(tl.loadAsync(`${BASE}sky.jpg${v()}`)),
    tex(`${BASE}memphys_label.jpg${v()}`, true),
    tex(`${BASE}memphys_board.jpg${v()}`, true),
  ]);
  board.wrapS = board.wrapT = THREE.ClampToEdgeWrapping;
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromEquirectangular(hdr).texture;
  hdr.dispose(); pm.dispose();
  sky.mapping = THREE.EquirectangularReflectionMapping; sky.colorSpace = THREE.SRGBColorSpace;
  const look = OLD_LOOK ? null : await Promise.all([
    tex(`${BASE}sky_overcast${L}.jpg${v()}`, true), tex(`${BASE}bark_diff.jpg${v()}`, true), tex(`${BASE}bark_nor.jpg${v()}`), tick(img(`${BASE}leaves.png${v()}`)),
  ]).then(([overcast, bark, barkNor, leaves]) => { overcast.wrapS = THREE.RepeatWrapping; overcast.wrapT = THREE.ClampToEdgeWrapping; return { overcast, bark, barkNor, leaves }; }).catch(() => null);
  return { surf: Object.fromEntries(entries) as Record<Surface, PBRSet>, env, sky, label, board, look };
}

// the sun in that sky photo: 48 degrees up, toward +x/+z in three's equirect layout (measured from the HDR)
export const SUN_DIR = (() => {
  const u = 0.595, elev = (48 * Math.PI) / 180, phi = (u - 0.5) * Math.PI * 2;
  return new THREE.Vector3(Math.cos(phi) * Math.cos(elev), Math.sin(elev), Math.sin(phi) * Math.cos(elev)).normalize();
})();
