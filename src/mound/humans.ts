// The street people, 2027: real-proportioned rigged bodies (Quaternius Universal Base Characters, CC0) moving with
// motion-library clips (Quaternius Universal Animation Library 1 + 2, CC0). Converted by tools/mound/humans/build.mjs.
//
// Every person is still the district cast's look (classic.ts Spec: top, bottom, colors, hair, hat, props), so the
// 300 characters and all their variety carry over. The clothes are drawn on the body by one shared shader from a
// per-vertex map of the body (which part, how far along it), so a tee, a hoodie, shorts or slacks are only numbers:
// sleeve length, hem, neckline, pant length, thickness. Skirts, dresses and coat tails are a skinned skirt; hats, hair
// and props are small shared meshes on the bones, shown or hidden per person.
//
// It is a plain Rig like the classic people: the game poses armL/armR/legL/legR (with the elbow and knee as their
// first child), body and root.userData.head the same way, and those turns are laid over the clip each frame, so the
// reactions, fight-backs, busts and downed people work unchanged. Walking plays the walk clip in step with the phase.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Rig } from './models';
import type { Spec, Hair, Hat, Extra } from './classic';

declare const __BUILD__: string;
const BASE = 'assets/mound/humans/';

// ---------- the body map: which part every vertex belongs to and how far along it, for the clothes
const PART = { head: 0, torso: 1, arm: 2, hand: 3, leg: 4, foot: 5 } as const;
function partOf(bone: string): number {
  if (bone === 'Head' || bone === 'neck_01') return PART.head;
  if (/^(spine|pelvis|root|clavicle)/.test(bone)) return PART.torso;
  if (/^(upperarm|lowerarm)/.test(bone)) return PART.arm;
  if (/^(hand|index|middle|ring|pinky|thumb)/.test(bone)) return PART.hand;
  if (/^(thigh|calf)/.test(bone)) return PART.leg;
  return PART.foot;
}

interface Tpl {
  sex: 'm' | 'f'; scene: THREE.Object3D; body: THREE.SkinnedMesh;
  hair: Map<string, THREE.Object3D>; hats: Map<string, THREE.Object3D>; props: Map<string, THREE.Object3D>; skirts: Map<string, THREE.SkinnedMesh>;
  rest: Record<string, THREE.Quaternion>; headTop: number; shoulder: number; armLen: number; axes: THREE.Vector4; meas: [number, number, number, number];
}
const tpls: Partial<Record<'m' | 'f', Tpl>> = {};
let clips: Record<string, THREE.AnimationClip> = {};
let ready = false, lowQ = false;
export const humansReady = () => ready;

// ---------- materials, shared
let skinTex: Record<'m' | 'f', THREE.Texture>, skinN: Record<'m' | 'f', THREE.Texture>, hairTex: THREE.Texture, hairN: THREE.Texture, eyeM: THREE.MeshStandardMaterial;
const SKIN_REF = new THREE.Vector3(0.404, 0.18, 0.084); // the texture's own skin tone (linear), taken back out before the person's goes in

const HUMAN_VERT_HEAD = /* glsl */ `
attribute vec4 region;
uniform vec4 uTop; uniform vec4 uBot; uniform vec4 uMore; uniform vec4 uFit; uniform vec4 uFit2; uniform vec4 uAxes; uniform vec4 uMeas;
varying vec4 vPart; varying vec3 vBind; varying float vFr; varying float vArm;
`;
// the clothes are worked out from where a point is on the body in the bind pose (heights and the arm's reach are just
// its position), so a hem is a clean line wherever it falls across a triangle.
// uTop: sleeve end along the arm, neckline height, hem height, thickness. uBot: pant end along the leg, waist height,
// thickness, shoe line. uMore: v-neck depth, hem along the leg, -, -. uMeas: pelvis, neck, hip and ankle heights.
// uAxes: the arm's line (y, z), the leg's (x, z)
const COVER = /* glsl */ `
vec3 cover(vec3 b, vec4 w, float fr) {
  float tT = (b.y - uMeas.x) / (uMeas.y - uMeas.x), tL = (uMeas.z - b.y) / (uMeas.z - uMeas.w), tA = (abs(b.x) - uFit2.z) / uFit2.w;
  float neck = uTop.y - uMore.x * clamp(fr * 2.0, 0.0, 1.0) * (1.0 - min(1.0, abs(b.x) / uFit2.z * 2.5));
  // the neckline is only round the neck: out over the shoulders the top goes all the way up
  neck += 0.3 * smoothstep(0.32, 0.5, abs(b.x) / uFit2.z);
  float top = w.x * step(uTop.z, tT) * step(tT, neck) + w.y * step(tA, uTop.x) + w.z * step(tL, uMore.y);
  float bot = w.x * step(tT, uBot.y) + w.z * step(tL, uBot.x);
  float shoe = w.w + w.z * step(uBot.w, tL);
  return vec3(top, bot * (1.0 - top), shoe);
}
`;
const HUMAN_VERT_BODY = /* glsl */ `
{
  float part = region.x, t = region.y, fr = region.z;
  float isT = step(abs(part - 1.0), 0.1), isA = step(abs(part - 2.0), 0.1), isL = step(abs(part - 4.0), 0.1), isF = step(abs(part - 5.0), 0.1);
  vPart = vec4(isT, isA, isL, isF); vBind = transformed; vFr = fr; vArm = isA;
  vec3 cv = cover(transformed, vPart, fr);
  // the build: limbs and waist drawn in toward their bones (the base bodies are superheroes), a belly for the heavy.
  // Each fades back to 1 where the part meets the next, so nothing tears at the joints
  vec3 P = transformed;
  float fa = mix(1.0, uFit.x, smoothstep(-0.12, 0.1, t) * (1.0 - smoothstep(0.86, 1.02, t)));
  if (isA > 0.5) P.yz = uAxes.xy + (P.yz - uAxes.xy) * fa;
  float fl = mix(1.0, uFit.y, smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.86, 0.97, t)));
  if (isL > 0.5) { float ax = sign(P.x) * uAxes.z; float az = uAxes.w; P.xz = vec2(ax, az) + (P.xz - vec2(ax, az)) * fl; }
  float waist = smoothstep(-0.22, 0.05, t) * (1.0 - smoothstep(0.6, 0.85, t));
  float chest = smoothstep(0.45, 0.62, t) * (1.0 - smoothstep(0.86, 1.0, t));
  float ft = 1.0 + (uFit.z - 1.0) * waist + (uFit2.x - 1.0) * chest;
  // the upper back and shoulders (lats, traps, the top of the chest): an ordinary build, not a bodybuilder's V
  float lats = smoothstep(0.5, 0.72, t);
  float fx = ft * (1.0 + (uFit2.y - 1.0) * lats);
  if (isT > 0.5) { P.x *= fx; P.z = -0.02 + (P.z + 0.02) * ft * mix(1.0, 1.0 + (uFit2.y - 1.0) * 0.6, lats * step(P.z, -0.02)) + uFit.w * exp(-((t - 0.28) * (t - 0.28)) / 0.0484) * max(fr, 0.0); }
  transformed = P;
  transformed += objectNormal * (cv.z * 0.012 + cv.x * uTop.w + cv.y * uBot.z);
}
`;
const HUMAN_FRAG_HEAD = /* glsl */ `
uniform vec4 uTop; uniform vec4 uBot; uniform vec4 uMore; uniform vec4 uFit2; uniform vec4 uMeas;
uniform vec3 uSkin; uniform vec3 uTopC; uniform vec3 uArmC; uniform vec3 uBotC; uniform vec3 uShoeC; uniform vec3 uAccC;
uniform vec4 uPat; uniform sampler2D uPrint; uniform vec2 uPrintOn;
varying vec4 vPart; varying vec3 vBind; varying float vFr; varying float vArm;
float hhash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;
// uPat: x top pattern (0 plain, 1 jersey mesh, 2 hi-vis bands, 3 suit: shirt and tie in the V, 4 placket, 5 knit
// rib, 6 all-over print from uPrint), y bottom pattern (0 plain, 1 denim, 2 side stripe), z apron/smock (1), w print scale
const HUMAN_FRAG_MAP = /* glsl */ `
vec4 sd = texture2D(map, vMapUv);
vec3 skinC = sd.rgb / vec3(${SKIN_REF.x}, ${SKIN_REF.y}, ${SKIN_REF.z}) * uSkin;
vec3 cv = cover(vBind, vPart, vFr);
vec4 vCov = vec4(cv, vArm);
float t = (vBind.y - uMeas.x) / (uMeas.y - uMeas.x), fr = vFr, sd2 = vBind.x / uFit2.z;
float grainN = hhash(floor(vMapUv * 900.0)) - 0.5;
// the top, over the body or as sleeves of another color
vec3 topC = mix(uTopC, uArmC, vCov.w);
float wv = sin(vMapUv.x * 1400.0) * sin(vMapUv.y * 1400.0);
topC *= 1.0 + grainN * 0.08 + wv * 0.03;
if (uPat.x > 0.5 && uPat.x < 1.5) topC *= 0.92 + 0.12 * step(0.5, fract(vMapUv.x * 260.0 + vMapUv.y * 260.0));
if (uPat.x > 1.5 && uPat.x < 2.5) { float band = step(abs(t - 0.62), 0.035) + step(abs(t - 0.32), 0.035); topC = mix(topC, vec3(0.75, 0.75, 0.72), band * (1.0 - vCov.w)); }
if (uPat.x > 2.5 && uPat.x < 3.5) { float v = step(abs(sd2) * 2.2, (t - 0.55) * 1.3) * step(0.1, fr) * (1.0 - vCov.w); topC = mix(topC, vec3(0.86), v); topC = mix(topC, uAccC, v * step(abs(sd2), 0.035) * step(t, 0.93)); }
if (uPat.x > 3.5 && uPat.x < 4.5) topC *= 1.0 - 0.35 * step(abs(sd2), 0.012) * step(0.1, fr) * (1.0 - vCov.w);
if (uPat.x > 4.5 && uPat.x < 5.5) topC *= 0.9 + 0.12 * step(0.5, fract(vMapUv.x * 300.0));
// 6: an all-over print (uPrint tiled across the body and sleeves in bind space: NINO's floral shirt, activation.ts)
if (uPat.x > 5.5) { vec4 fc = texture2D(uPrint, fract(vBind.xy * 3.2 + vec2(fr > 0.0 ? 0.0 : 0.41, 0.0))); topC = fc.rgb * (1.0 + grainN * 0.06); }
// a print on the chest (front) and one on the back
if (uPrintOn.x + uPrintOn.y > 0.0 && vCov.w < 0.5) {
  vec2 pu = vec2(0.5 + sd2 * 1.05 * sign(fr + 1e-4), 1.0 - (t - 0.38) / (0.42 * uPat.w));
  float on = (fr > 0.0 ? uPrintOn.x : uPrintOn.y) * step(0.0, pu.x) * step(pu.x, 1.0) * step(0.0, pu.y) * step(pu.y, 1.0) * step(0.15, abs(fr));
  vec4 pc = texture2D(uPrint, pu);
  topC = mix(topC, pc.rgb, pc.a * on);
}
vec3 botC = uBotC * (1.0 + grainN * 0.1);
if (uPat.y > 0.5 && uPat.y < 1.5) botC *= 0.88 + 0.2 * step(0.5, fract((vMapUv.x + vMapUv.y) * 700.0)) + grainN * 0.12;
if (uPat.y > 1.5) botC = mix(botC, vec3(0.9), step(abs(abs(sd2) - 0.98), 0.05) * (1.0 - step(0.5, abs(fr))));
vec3 shoeC = uShoeC * (1.0 + grainN * 0.05);
vec3 c = skinC;
c = mix(c, botC, vCov.y);
c = mix(c, topC, vCov.x);
// an apron or a smock over the front
float apr = uPat.z * step(0.25, fr) * step(abs(sd2), 0.55) * step(t, 0.62) * (vCov.x + vCov.y) * (1.0 - vCov.w);
c = mix(c, uAccC, apr);
c = mix(c, shoeC, vCov.z);
diffuseColor.rgb *= c;
`;
const clothK = 'clamp(dot(cover(vBind, vPart, vFr), vec3(1.0)), 0.0, 1.0)';
function bodyMaterial(sex: 'm' | 'f') {
  const m = new THREE.MeshStandardMaterial({ map: skinTex[sex], normalMap: skinN[sex], roughness: 0.6, metalness: 0 });
  const u = {
    uTop: { value: new THREE.Vector4() }, uBot: { value: new THREE.Vector4() }, uMore: { value: new THREE.Vector4() }, uFit: { value: new THREE.Vector4(1, 1, 1, 0) }, uFit2: { value: new THREE.Vector4(1, 0, 0, 0) }, uAxes: { value: new THREE.Vector4() }, uMeas: { value: new THREE.Vector4() },
    uSkin: { value: new THREE.Color() }, uTopC: { value: new THREE.Color() }, uArmC: { value: new THREE.Color() }, uBotC: { value: new THREE.Color() }, uShoeC: { value: new THREE.Color() }, uAccC: { value: new THREE.Color() },
    uPat: { value: new THREE.Vector4(0, 0, 0, 1) }, uPrint: { value: blankPrint() }, uPrintOn: { value: new THREE.Vector2() },
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = HUMAN_VERT_HEAD + COVER + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + HUMAN_VERT_BODY);
    sh.fragmentShader = HUMAN_FRAG_HEAD + COVER + sh.fragmentShader
      .replace('#include <map_fragment>', HUMAN_FRAG_MAP)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(0.55, 0.92, ${clothK}) - vCov.z * 0.35;`)
      .replace('#include <normal_fragment_maps>', `vec3 geoN = normal;\n#include <normal_fragment_maps>\nnormal = normalize(mix(normal, geoN, ${clothK} * 0.88));`);
  };
  m.customProgramCacheKey = () => 'human-body';
  return m;
}
let blank: THREE.Texture | null = null;
function blankPrint() { if (!blank) { blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; } return blank; }
const prints = new Map<string, THREE.Texture>();
// the words or the number on a shirt, one texture per print, shared
function printTex(text: string, color: string) {
  const k = text + color;
  let t = prints.get(k);
  if (!t) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d')!;
    const num = /^\d+$/.test(text);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    // as big as fits across the chest
    let px = num ? 112 : 76;
    g.font = `900 ${px}px "Arial Black", Impact, sans-serif`;
    const w = g.measureText(text).width;
    if (w > 244) { px = Math.floor(px * 244 / w); g.font = `900 ${px}px "Arial Black", Impact, sans-serif`; }
    if (num) { g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 6; g.strokeText(text, 128, 66); }
    g.fillText(text, 128, 66);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false;
    prints.set(k, t);
  }
  return t;
}
const solids = new Map<string, THREE.MeshStandardMaterial>();
function solid(color: string, rough = 0.75, metal = 0) {
  const k = color + rough + metal;
  let m = solids.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); solids.set(k, m); }
  return m;
}
const hairMats = new Map<string, THREE.MeshStandardMaterial>();
function hairMat(color: string) {
  let m = hairMats.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: hairTex, normalMap: hairN, roughness: 0.78, metalness: 0 });
    const c = new THREE.Color(color);
    // the texture is a light gray: take it to the hair's color, keeping its strands
    m.color.copy(c).multiplyScalar(1.9);
    hairMats.set(color, m);
  }
  return m;
}

// ---------- loading
const loadTex = (url: string, srgb = true) => new Promise<THREE.Texture>((res, rej) => new THREE.TextureLoader().load(url, (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; res(t); }, undefined, rej));

export async function loadHumans(low: boolean): Promise<void> {
  lowQ = low;
  const L = new GLTFLoader(), v = '?v=' + __BUILD__, lo = low ? '_lo' : '';
  const [bm, bf, hair, anims, sm, sf, nm, nf, ht, hn, et] = await Promise.all([
    L.loadAsync(BASE + 'body_m' + lo + '.glb' + v), L.loadAsync(BASE + 'body_f' + lo + '.glb' + v), L.loadAsync(BASE + 'hair.glb' + v), L.loadAsync(BASE + 'anims.glb' + v),
    loadTex(BASE + 'skin_m' + lo + '.jpg' + v), loadTex(BASE + 'skin_f' + lo + '.jpg' + v), loadTex(BASE + 'skinn_m' + lo + '.jpg' + v, false), loadTex(BASE + 'skinn_f' + lo + '.jpg' + v, false),
    loadTex(BASE + 'hair' + lo + '.jpg' + v), loadTex(BASE + 'hairn' + lo + '.jpg' + v, false), loadTex(BASE + 'eye.jpg' + v),
  ]);
  skinTex = { m: sm, f: sf }; skinN = { m: nm, f: nf }; hairTex = ht; hairN = hn;
  eyeM = new THREE.MeshStandardMaterial({ map: et, roughness: 0.15 });
  clips = Object.fromEntries(anims.animations.map((a) => [a.name, a]));
  const hairSrc = new Map<string, THREE.Mesh>();
  hair.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) hairSrc.set(o.name, o as THREE.Mesh); });
  tpls.m = buildTpl('m', bm.scene, hairSrc);
  tpls.f = buildTpl('f', bf.scene, hairSrc);
  ready = true;
}

// where each hairstyle was made to sit (the head bone of the body it was fitted on)
const HAIR_SRC: Record<string, 'm' | 'f'> = { Hair_Buzzed: 'm', Hair_SimpleParted: 'm', Hair_Beard: 'm', Eyebrows_Regular: 'm', Hair_Buns: 'f', Hair_Long: 'f', Hair_BuzzedFemale: 'f', Eyebrows_Female: 'f' };
const HEAD_AT: Record<'m' | 'f', THREE.Vector3> = { m: new THREE.Vector3(0, 1.6, -0.017), f: new THREE.Vector3(0, 1.55, -0.011) };

function buildTpl(sex: 'm' | 'f', scene: THREE.Object3D, hairSrc: Map<string, THREE.Mesh>): Tpl {
  let body!: THREE.SkinnedMesh;
  scene.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    if (/eye/i.test(m.name)) { m.material = eyeM; m.castShadow = false; } else body = m;
  });
  scene.updateMatrixWorld(true);
  const bone = (n: string) => scene.getObjectByName(n) as THREE.Bone;
  const J = (n: string) => bone(n).getWorldPosition(new THREE.Vector3());
  const pelvisY = J('pelvis').y, neckY = J('neck_01').y, hipY = J('thigh_l').y, ankleY = J('foot_l').y;
  const shL = J('upperarm_l'), handL = J('hand_l'), shoulder = Math.abs(shL.x);

  // the body map
  const g = body.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const bones = body.skeleton.bones, reg = new Float32Array(pos.count * 4), p = new THREE.Vector3();
  const armLen = handL.x - shL.x;
  for (let i = 0; i < pos.count; i++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
    const part = partOf(bones[best].name);
    p.fromBufferAttribute(pos, i).applyMatrix4(body.matrixWorld);
    let t: number;
    if (part === PART.arm || part === PART.hand) t = (Math.abs(p.x) - shL.x) / armLen;
    else if (part === PART.leg || part === PART.foot) t = (hipY - p.y) / (hipY - ankleY);
    else t = (p.y - pelvisY) / (neckY - pelvisY);
    // which way the surface faces (front +), and how far out to the side (shoulder = 1)
    const nz = g.attributes.normal.getZ(i);
    reg.set([part, t, nz, p.x / shoulder], i * 4);
  }
  g.setAttribute('region', new THREE.BufferAttribute(reg, 4));
  body.castShadow = true; body.receiveShadow = true;
  // bones swing parts outside the bind pose's bounds
  body.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.4);
  body.frustumCulled = true;

  // skirts: a dress to mid-calf, a skirt (or a coat's tails) to the knee
  const skirts = new Map<string, THREE.SkinnedMesh>();
  const pel = bones.findIndex((b) => b.name === 'pelvis'), thL = bones.findIndex((b) => b.name === 'thigh_l'), thR = bones.findIndex((b) => b.name === 'thigh_r');
  const waistY = pelvisY + 0.1;
  for (const [name, hemY, hemR] of [['knee', J('calf_l').y + 0.02, 0.27], ['long', J('calf_l').y - 0.2, 0.3], ['coat', J('calf_l').y + 0.06, 0.25]] as const) {
    const seg = 28, rows = 8, P: number[] = [], N: number[] = [], SI: number[] = [], SW: number[] = [], UV: number[] = [], R: number[] = [], I: number[] = [];
    for (let r = 0; r <= rows; r++) {
      const k = r / rows, y = waistY + (hemY - waistY) * k;
      const rad = (sex === 'f' ? 0.16 : 0.17) + (hemR - 0.16) * Math.pow(k, 0.8);
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * Math.PI * 2, x = Math.sin(a) * rad * 1.08, z = Math.cos(a) * rad * 0.82 - 0.03;
        P.push(x, y, z); N.push(Math.sin(a), 0.15, Math.cos(a)); UV.push(s / seg * 0.02 + 0.5, k * 0.02 + 0.5);
        // the top rides the pelvis, the lower part follows the thigh on its side
        const side = x >= 0 ? thL : thR, wT = Math.min(1, k * 1.2) * Math.min(1, Math.abs(x) / rad * 1.6);
        SI.push(pel, side, 0, 0); SW.push(1 - wT * 0.6, wT * 0.6, 0, 0);
        R.push(PART.torso, -0.5, Math.cos(a), Math.sin(a));
      }
    }
    for (let r = 0; r < rows; r++) for (let s = 0; s < seg; s++) { const a = r * (seg + 1) + s, b = a + seg + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); sg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); sg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
    sg.setAttribute('region', new THREE.Float32BufferAttribute(R, 4)); sg.setIndex(I);
    sg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 1);
    const inv = body.matrixWorld.clone().invert(); sg.applyMatrix4(inv);
    const sk = new THREE.SkinnedMesh(sg, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }));
    sk.name = 'skirt_' + name; sk.visible = false; sk.castShadow = true;
    body.parent!.add(sk); sk.bind(body.skeleton, body.bindMatrix);
    skirts.set(name, sk);
  }

  // hair and eyebrows on the head, moved from the head they were fitted on to this one
  const head = bone('Head'), hairs = new Map<string, THREE.Object3D>();
  for (const [name, src] of hairSrc) {
    const m = new THREE.Mesh(src.geometry, hairMat('#14100c'));
    m.name = name; m.castShadow = !name.startsWith('Eyebrows');
    src.updateMatrixWorld(true);
    m.applyMatrix4(src.matrixWorld);
    m.position.sub(HEAD_AT[HAIR_SRC[name] ?? 'm']).add(HEAD_AT[sex]);
    m.visible = false;
    scene.add(m); scene.updateMatrixWorld(true); head.attach(m);
    hairs.set(name, m);
  }
  // the head's top, for hats
  const hb = new THREE.Box3();
  for (let i = 0; i < pos.count; i++) if (reg[i * 4] === PART.head) hb.expandByPoint(p.fromBufferAttribute(pos, i).applyMatrix4(body.matrixWorld));
  const headTop = hb.max.y, headC = hb.getCenter(new THREE.Vector3()), headR = (hb.max.x - hb.min.x) / 2;

  // procedural hair the pack doesn't have: an afro, a puff, locs
  const afro = new THREE.Mesh(fuzzBall(headR * 1.45, 1), hairMat('#14100c'));
  afro.position.set(headC.x, headTop - headR * 0.55, headC.z - headR * 0.18); afro.scale.set(1.02, 0.92, 1); afro.name = 'Afro';
  const puff = new THREE.Mesh(fuzzBall(headR * 0.75, 2), hairMat('#14100c'));
  puff.position.set(headC.x, headTop + headR * 0.25, headC.z - headR * 0.55); puff.name = 'Puff';
  const locs = new THREE.Group(); locs.name = 'Locs';
  {
    const lg = new THREE.CapsuleGeometry(0.014, 0.26, 2, 5); lg.translate(0, -0.13, 0);
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 0.18 + (i / (n - 1)) * Math.PI * 1.64, l = new THREE.Mesh(lg, hairMat('#14100c'));
      l.position.set(headC.x + Math.sin(a) * headR * 0.95, headTop - headR * 0.35 - Math.max(0, Math.cos(a)) * 0.04, headC.z - Math.cos(a) * headR * 0.95 - 0.01);
      l.rotation.set(-Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25); l.scale.y = 0.75 + ((i * 37) % 10) / 20;
      locs.add(l);
    }
    const cap = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.06, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), hairMat('#14100c'));
    cap.position.set(headC.x, headTop - headR * 1.02, headC.z - 0.01); locs.add(cap);
  }
  for (const o of [afro, puff, locs]) { o.visible = false; o.traverse((c) => { c.castShadow = true; }); scene.add(o); scene.updateMatrixWorld(true); head.attach(o); hairs.set(o.name, o); }

  // hats
  const hats = new Map<string, THREE.Object3D>();
  for (const h of HATS) {
    const o = makeHat(h, headR); o.name = 'hat_' + h;
    o.position.set(headC.x, headTop, headC.z); o.visible = false;
    o.traverse((c) => { c.castShadow = true; });
    scene.add(o); scene.updateMatrixWorld(true); head.attach(o); hats.set(h, o);
  }
  // stand in the idle pose before anything goes into a hand (so it sits right as they move); the hair and hats went
  // on in the bind pose, where the head was measured
  const rest: Record<string, THREE.Quaternion> = {};
  for (const n of STRAIGHTEN) { const b = bone(n); if (b) rest[n] = b.quaternion.clone(); }
  const mixer = new THREE.AnimationMixer(scene);
  if (clips.Idle_Loop) { const a = mixer.clipAction(clips.Idle_Loop); a.play(); mixer.update(0); }
  scene.updateMatrixWorld(true);
  // props
  const props = new Map<string, THREE.Object3D>();
  const hr = bone('hand_r'), hl = bone('hand_l'), chest = bone('spine_03');
  const at = (name: string, o: THREE.Object3D, b: THREE.Bone, place: (o: THREE.Object3D) => void) => {
    o.name = name; o.visible = false; place(o); o.traverse((c) => { c.castShadow = true; });
    scene.add(o); scene.updateMatrixWorld(true); b.attach(o); props.set(name, o);
  };
  const handR = J('hand_r'), handLp = J('hand_l'), chestP = J('spine_03'), front = J('spine_03').z;
  const below = (h: THREE.Vector3, dy: number) => new THREE.Vector3(h.x, h.y - dy, h.z + 0.02);
  for (const name of PROPS) {
    const o = makeProp(name);
    if (!o) continue;
    const spot = PROP_AT[name] ?? 'handR';
    at(name, o, spot === 'handL' ? hl : spot === 'chest' ? chest : spot === 'head' ? head : hr, (q) => {
      if (spot === 'handR') q.position.copy(below(handR, 0.09));
      else if (spot === 'handL') q.position.copy(below(handLp, 0.09));
      else if (spot === 'chest') q.position.set(0, chestP.y, front);
      else q.position.set(headC.x, headC.y, headC.z);
    });
  }
  mixer.stopAllAction(); mixer.uncacheRoot(scene);
  const foot = J('foot_l');
  return { rest, sex, scene, body, hair: hairs, hats, props, skirts, headTop, shoulder, armLen, meas: [pelvisY, neckY, hipY, ankleY], axes: new THREE.Vector4(shL.y, shL.z, Math.abs(J('thigh_l').x), (J('thigh_l').z + foot.z) / 2) };
}

// a ball of hair: a sphere with its surface roughed up into tufts
function fuzzBall(r: number, seed: number) {
  const g = new THREE.IcosahedronGeometry(r, 3), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 61 + seed) * Math.sin(v.y * 57) * Math.sin(v.z * 67 + seed * 3);
    v.multiplyScalar(1 + n * 0.06); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- hats: the head's top is y 0, the face toward +z, sized to the head (headR)
const HATS: Exclude<Hat, null>[] = ['straw', 'bucket', 'shako', 'bonnet', 'sunday', 'fedora', 'cap', 'flatcap', 'hard', 'beanie', 'durag', 'band', 'helmet', 'visor'];
function lathe(pts: [number, number][], seg = 24) { return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg); }
function makeHat(h: Exclude<Hat, null>, R: number): THREE.Object3D {
  const g = new THREE.Group(), r = R * 1.06;
  const add = (geo: THREE.BufferGeometry, part = 'main', y = 0, z = 0) => { const m = new THREE.Mesh(geo, solid('#2a2a2a')); m.userData.part = part; m.position.set(0, y, z); g.add(m); return m; };
  switch (h) {
    case 'cap': case 'flatcap': {
      const flat = h === 'flatcap';
      add(new THREE.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), 'main', -r * (flat ? 0.62 : 0.42)).scale.set(1, flat ? 0.55 : 0.85, 1.05);
      const bill = add(lathe([[0, 0], [r * 0.95, 0.004], [r * 0.98, 0.012], [0, 0.012]], 16), 'main', -r * (flat ? 0.55 : 0.4), r * 0.55);
      bill.scale.set(0.82, 1, 0.75); bill.rotation.x = flat ? 0.1 : 0.12;
      if (!flat) add(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 8), 'main', r * 0.43, 0);
      break;
    }
    case 'fedora': case 'sunday': case 'straw': {
      const wide = h === 'sunday' ? 2.15 : h === 'straw' ? 1.95 : 1.65;
      add(lathe([[0, 0.002], [r * wide, -0.012], [r * wide * 1.01, 0.004], [r * 1.02, 0.012], [0, 0.012]], 28), 'main', -r * 0.34);
      add(lathe([[r * 0.98, 0], [r * 0.96, r * 0.62], [r * 0.6, r * 0.8], [r * 0.25, r * (h === 'fedora' ? 0.68 : 0.78)], [0, r * 0.74]], 24), 'main', -r * 0.34).scale.set(1, 1, 1.12);
      add(new THREE.CylinderGeometry(r * 1.0, r * 1.0, r * 0.16, 24, 1, true), 'band', -r * 0.24);
      if (h === 'sunday') { const f = add(new THREE.IcosahedronGeometry(r * 0.22, 1), 'flower', -r * 0.12, 0); f.position.x = r * 0.9; }
      break;
    }
    case 'bucket': {
      add(lathe([[r * 1.45, -r * 0.05], [r * 1.05, r * 0.2], [r * 0.98, r * 0.65], [r * 0.6, r * 0.78], [0, r * 0.78]], 24), 'main', -r * 0.5);
      break;
    }
    case 'hard': {
      add(new THREE.SphereGeometry(r * 1.08, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 'main', -r * 0.4).scale.set(1, 0.95, 1.12);
      add(lathe([[r * 1.08, 0], [r * 1.25, -0.006], [r * 1.25, 0.006], [r * 1.08, 0.012]], 24), 'main', -r * 0.4).scale.set(1, 1, 1.15);
      add(new THREE.BoxGeometry(0.02, 0.02, r * 2.1), 'main', r * 0.62, 0);
      break;
    }
    case 'helmet': add(new THREE.SphereGeometry(r * 1.1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 1.8), 'main', -r * 0.45).scale.set(1, 1, 1.15); break;
    case 'beanie': case 'durag': {
      const b = add(new THREE.SphereGeometry(r * 1.02, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 'main', -r * (h === 'beanie' ? 0.5 : 0.62));
      b.scale.set(1, h === 'beanie' ? 1.12 : 0.92, 1.06);
      if (h === 'beanie') add(new THREE.CylinderGeometry(r * 1.05, r * 1.05, r * 0.3, 20, 1, true), 'band', -r * 0.42);
      else { const tail = add(new THREE.BoxGeometry(0.06, 0.2, 0.01), 'main', -r * 0.9, -r * 0.95); tail.rotation.x = 0.2; }
      break;
    }
    case 'band': add(new THREE.CylinderGeometry(r * 1.03, r * 1.03, r * 0.28, 20, 1, true), 'main', -r * 0.42).scale.set(1, 1, 1.1); break;
    case 'visor': {
      add(new THREE.CylinderGeometry(r * 1.03, r * 1.03, r * 0.3, 20, 1, true), 'main', -r * 0.42).scale.set(1, 1, 1.1);
      const b = add(lathe([[0, 0], [r * 0.95, 0.004], [r * 0.98, 0.012], [0, 0.012]], 16), 'main', -r * 0.32, r * 0.55); b.scale.set(0.85, 1, 0.8);
      break;
    }
    case 'shako': {
      add(new THREE.CylinderGeometry(r * 1.0, r * 1.06, r * 1.4, 22), 'main', r * 0.2);
      add(new THREE.CylinderGeometry(r * 0.12, r * 0.12, r * 0.6, 8), 'band', r * 1.1, r * 0.75);
      const v = add(lathe([[0, 0], [r * 0.9, 0.004], [r * 0.95, 0.012], [0, 0.012]], 16), 'main', -r * 0.4, r * 0.5); v.scale.set(0.8, 1, 0.7);
      break;
    }
    case 'bonnet': add(new THREE.IcosahedronGeometry(r * 1.2, 3), 'main', -r * 0.2, -r * 0.25).scale.set(1, 0.9, 1.08); break;
  }
  return g;
}

// ---------- props on the bones
const PROPS: Extra[] = ['glasses', 'shades', 'chain', 'badge', 'backpack', 'purse', 'satchel', 'guitar', 'camera', 'cane', 'box', 'ball', 'cup', 'clipboard', 'tote', 'case', 'board', 'headset', 'rod', 'can', 'tool'];
const PROP_AT: Partial<Record<Extra, 'handR' | 'handL' | 'chest' | 'head'>> = { glasses: 'head', shades: 'head', headset: 'head', chain: 'chest', badge: 'chest', backpack: 'chest', guitar: 'chest', camera: 'chest', box: 'chest', satchel: 'chest', purse: 'handL', tote: 'handL', clipboard: 'handL' };
function makeProp(e: Extra): THREE.Object3D | null {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, rough = 0.7, metal = 0) => { const m = new THREE.Mesh(geo, solid(color, rough, metal)); m.position.set(x, y, z); g.add(m); return m; };
  switch (e) {
    case 'glasses': case 'shades': {
      const c = e === 'shades' ? '#0c0c0e' : '#3a2a1a';
      for (const sx of [-1, 1]) { const l = add(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 16), c, sx * 0.034, 0.025, 0.105, 0.2, 0.4); l.rotation.x = Math.PI / 2; const arm = add(new THREE.BoxGeometry(0.004, 0.006, 0.1), c, sx * 0.068, 0.028, 0.06); void arm; }
      add(new THREE.BoxGeometry(0.02, 0.005, 0.005), c, 0, 0.03, 0.106);
      return g;
    }
    case 'headset': { const b = add(new THREE.TorusGeometry(0.105, 0.007, 5, 16, Math.PI), '#1a1a1a', 0, 0.02, -0.01); b.rotation.y = Math.PI / 2; add(new THREE.SphereGeometry(0.03, 8, 6), '#1a1a1a', 0.1, -0.01, 0); return g; }
    case 'chain': { const t = add(new THREE.TorusGeometry(0.1, 0.007, 6, 24), '#d4a838', 0, 0.12, -0.04, 0.25, 1); t.rotation.x = Math.PI / 2 - 0.5; t.scale.set(1, 1.3, 1); add(new THREE.CylinderGeometry(0.025, 0.025, 0.006, 12), '#d4a838', 0, 0.05, 0.1, 0.25, 1).rotation.x = Math.PI / 2; return g; }
    case 'badge': add(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 6), '#e8c040', 0.08, 0.03, 0.11, 0.3, 0.9).rotation.x = Math.PI / 2; return g;
    case 'backpack': { add(new THREE.BoxGeometry(0.3, 0.38, 0.14), '#2a2a2a', 0, -0.05, -0.32, 0.85); add(new THREE.BoxGeometry(0.24, 0.16, 0.05), '#1e1e1e', 0, -0.13, -0.41, 0.85); return g; }
    case 'satchel': { add(new THREE.BoxGeometry(0.28, 0.24, 0.08), '#6a4a2a', 0.18, -0.38, 0.0, 0.8); const s = add(new THREE.BoxGeometry(0.04, 0.6, 0.01), '#4a3018', 0.0, -0.05, 0.12); s.rotation.z = 0.7; return g; }
    case 'guitar': { const b = add(new THREE.BoxGeometry(0.34, 0.45, 0.09), '#7a3a1a', 0, -0.15, -0.3, 0.4); b.rotation.z = 0.5; const n = add(new THREE.BoxGeometry(0.05, 0.5, 0.03), '#2a1a10', -0.2, 0.25, -0.3); n.rotation.z = 0.5; return g; }
    case 'camera': { add(new THREE.BoxGeometry(0.13, 0.085, 0.06), '#1a1a1a', 0, -0.12, 0.17, 0.5); add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), '#3a3a3a', 0, -0.12, 0.215, 0.3).rotation.x = Math.PI / 2; return g; }
    case 'box': add(new THREE.BoxGeometry(0.38, 0.28, 0.3), '#b08a5a', 0, -0.5, 0.38, 0.95); return g;
    case 'purse': { add(new THREE.BoxGeometry(0.2, 0.15, 0.08), '#1a1a1a', 0, -0.1, 0, 0.5); return g; }
    case 'tote': add(new THREE.BoxGeometry(0.06, 0.32, 0.3), '#a8946a', 0, -0.2, 0, 0.9); return g;
    case 'clipboard': add(new THREE.BoxGeometry(0.02, 0.3, 0.22), '#c8a060', 0, -0.1, 0.03, 0.8); return g;
    case 'case': add(new THREE.BoxGeometry(0.09, 0.3, 0.42), '#1a1a1a', 0, -0.18, 0, 0.5); return g;
    case 'cane': add(new THREE.CylinderGeometry(0.012, 0.012, 0.88, 6).translate(0, -0.44, 0), '#3a2412', 0, 0, 0.02, 0.6); return g;
    case 'ball': add(new THREE.IcosahedronGeometry(0.12, 2), '#d86a20', 0, -0.1, 0.04, 0.8); return g;
    case 'cup': add(new THREE.CylinderGeometry(0.035, 0.028, 0.12, 10), '#f0f0f0', 0, -0.02, 0.05, 0.6); return g;
    case 'board': add(new THREE.BoxGeometry(0.2, 0.78, 0.02), '#c03030', 0, -0.05, -0.08, 0.6); return g;
    case 'rod': { const r = add(new THREE.CylinderGeometry(0.006, 0.012, 1.7, 5).translate(0, 0.85, 0), '#2a2a2a', 0, 0, 0.03); r.rotation.x = 0.5; return g; }
    case 'can': add(new THREE.BoxGeometry(0.12, 0.16, 0.2), '#3a8a5a', 0, -0.12, 0.02, 0.6); return g;
    case 'tool': { const t = add(new THREE.CylinderGeometry(0.014, 0.014, 1.25, 5), '#8a6a44', 0, -0.1, 0.05); t.rotation.x = 0.25; return g; }
  }
  return null;
}

const STRAIGHTEN = ['pelvis', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r'];
// ---------- a person
export interface HumanState {
  tpl: Tpl; model: THREE.Object3D; mixer: THREE.AnimationMixer; acts: Map<string, THREE.AnimationAction>;
  bones: Record<string, THREE.Bone>; rig: Rig; head: THREE.Object3D;
  phase: number; amount: number; walking: boolean; idleT: number; clip: string; clipT: number; once: string | null; onceT: number;
  gone: number; skip: number; walkClip: string; idleClip: string; kid: boolean;
  casters: THREE.Mesh[]; sh: boolean | null; // shadow LOD: only people near the camera cast one
  det?: THREE.Object3D[]; detOn?: boolean; // the eyes and brows: a draw each, too small to see from down the block
}
const live = new Set<HumanState>();

function hashStr(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

export interface HumanLook { s: Spec; skin: string; seed: number; arch: string }
export function makeHuman({ s, skin, seed, arch }: HumanLook): Rig | null {
  const tpl = tpls[s.fem ? 'f' : 'm'];
  if (!tpl) return null;
  let st = (seed * 2246822519) >>> 0 || 1;
  const r = () => { st ^= st << 13; st >>>= 0; st ^= st >> 17; st ^= st << 5; st >>>= 0; return st / 4294967296; };
  const model = SkeletonUtils.clone(tpl.scene);
  const bones: Record<string, THREE.Bone> = {};
  let body!: THREE.SkinnedMesh;
  const skirts: Record<string, THREE.SkinnedMesh> = {};
  model.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones[o.name] = o as THREE.Bone;
    const m = o as THREE.SkinnedMesh;
    if (m.isSkinnedMesh && m.name.startsWith('skirt_')) skirts[m.name.slice(6)] = m;
    else if (m.isSkinnedMesh && m.material !== eyeM) body = m;
  });
  // ---- the clothes
  const mat = bodyMaterial(tpl.sex), u = mat.userData.u; mat.userData.own = true;
  body.material = mat;
  u.uSkin.value.set(skin); u.uTopC.value.set(s.topC); u.uArmC.value.set(s.top === 'vest' || s.top === 'gilet' ? s.sleeveC ?? '#e8e2d0' : s.topC);
  const coverall = s.top === 'coverall', scrubs = s.bottom === 'scrubs';
  u.uBotC.value.set(coverall || scrubs ? s.topC : s.botC || s.topC); u.uShoeC.value.set(s.shoeC);
  // [sleeve end, neckline, hem, thickness]
  const TOPS: Record<string, [number, number, number, number, number?, number?]> = {
    tee: [0.36, 0.93, -0.02, 0.012], jersey: [0.03, 0.88, -0.08, 0.014, 0, 1], tank: [-0.08, 0.86, -0.02, 0.008, 0.08], hoodie: [1.0, 0.99, -0.1, 0.03, 0, 5],
    button: [r() < 0.5 ? 0.98 : 0.42, 0.97, -0.04, 0.014, 0.06, 4], coverall: [0.98, 0.97, -0.2, 0.02, 0.05, 4], scrubs: [0.35, 0.95, -0.05, 0.014, 0.16],
    dress: [r() < 0.5 ? 0.28 : 0.04, 0.9, -0.6, 0.01, 0.05], cardigan: [0.98, 0.9, -0.08, 0.02, 0.25, 5], suit: [1.0, 0.98, -0.15, 0.022, 0, 3],
    vest: [0.98, 0.98, -0.02, 0.016, 0, 3], blouse: [0.34, 0.9, -0.02, 0.012, 0.12], jacket: [1.0, 0.99, -0.08, 0.03, 0.08, 4], coat: [1.0, 0.99, -0.6, 0.032, 0.2, 4],
    gilet: [0.98, 0.98, -0.06, 0.03, 0.05], bandcoat: [1.0, 0.99, -0.12, 0.022, 0, 2],
  };
  const T = TOPS[s.top] ?? TOPS.tee;
  u.uTop.value.set(T[0], T[1], T[2], T[3]);
  const [pY, nY, hY, aY] = tpl.meas, hemY = pY + T[2] * (nY - pY);
  u.uMore.value.set(T[4] ?? 0, s.top === 'dress' ? -1 : (hY - hemY) / (hY - aY), 0, 0);
  let pat = T[5] ?? 0;
  if (s.extras.includes('hivis')) pat = 2;
  // [pant end along the leg, waist, thickness, shoe line]
  const B: Record<string, [number, number]> = { jeans: [1.0, 0.016], slacks: [1.0, 0.015], shorts: [0.4, 0.016], sweats: [1.0, 0.022], scrubs: [1.0, 0.016], leggings: [0.98, 0.003], skirt: [0.02, 0.006], none: [coverall ? 1.0 : 0.02, 0.006] };
  const b = B[s.bottom] ?? B.jeans;
  u.uBot.value.set(b[0], 0.12, b[1], 0.965);
  u.uPat.value.set(pat, s.bottom === 'jeans' ? 1 : s.bottom === 'sweats' ? 2 : 0, s.extras.includes('apron') || s.extras.includes('smock') ? 1 : 0, 1);
  if (s.extras.includes('apron') || s.extras.includes('smock')) u.uAccC.value.set(s.apronC ?? (s.extras.includes('smock') ? '#2a2a30' : '#ece6d8'));
  else if (s.top === 'suit') u.uAccC.value.set(['#8a1a1a', '#1a2a5a', '#2a2a2a', '#5a1a4a'][Math.floor(r() * 4)]);
  if (s.print) {
    const num = /^\d+$/.test(s.print);
    u.uPrint.value = printTex(s.print, s.printC ?? '#f0f0f0');
    u.uPrintOn.value.set(1, num ? 1 : 0);
    u.uPat.value.w = num ? 1.1 : 0.8;
  }
  // a skirt, a dress, or the tails of a coat
  const skirtKind = s.top === 'dress' ? 'long' : s.bottom === 'skirt' ? 'knee' : s.top === 'coat' ? 'coat' : null;
  if (skirtKind) {
    const sk = skirts[skirtKind]; sk.visible = true;
    const sm = new THREE.MeshStandardMaterial({ color: s.top === 'dress' || s.top === 'coat' ? s.topC : s.botC, roughness: 0.9, side: THREE.DoubleSide });
    sk.material = sm;
  }
  // ---- hair
  const gray = s.extras.includes('gray');
  const hairC = s.hairC ?? (gray ? '#9c978e' : ['#14100c', '#1c140e', '#0e0c0c', '#2a1a10'][Math.floor(r() * 4)]);
  const hm = hairMat(hairC);
  const lightSkin = new THREE.Color(skin).getHSL({ h: 0, s: 0, l: 0 }).l > 0.45;
  const style = hairStyle(s.hair, s.fem, lightSkin, r);
  const hatOn = s.hat && s.hat !== 'band' && s.hat !== 'visor';
  const brows = s.fem ? 'Eyebrows_Female' : 'Eyebrows_Regular', beard = s.extras.some((e) => e === 'beard' || e === 'goatee' || e === 'mustache');
  for (const n of tpl.hair.keys()) {
    const want = n === style || n === brows || (n === 'Hair_Beard' && beard);
    // a big hat sits over the hair: keep only what shows under it
    if (!want || (hatOn && (n === 'Afro' || n === 'Puff' || n === 'Hair_Buns'))) continue;
    const c = model.getObjectByName(n)!;
    c.visible = true;
    c.traverse((q) => { if ((q as THREE.Mesh).isMesh) (q as THREE.Mesh).material = hm; });
  }
  // ---- the hat
  const hatObj = s.hat ? model.getObjectByName('hat_' + s.hat) : null;
  if (s.hat && hatObj) {
    hatObj.visible = true;
    const c = s.hatC ?? '#2a2a2a';
    hatObj.traverse((q) => {
      const m = q as THREE.Mesh; if (!m.isMesh) return;
      const part = m.userData.part;
      m.material = part === 'band' ? solid('#' + new THREE.Color(c).multiplyScalar(0.55).getHexString(), 0.6) : part === 'flower' ? solid('#f0e8f0', 0.8) : solid(c, s.hat === 'hard' || s.hat === 'helmet' ? 0.35 : s.hat === 'straw' ? 0.95 : 0.8);
    });
  }
  // ---- the props
  for (const e of s.extras) {
    const o = model.getObjectByName(e);
    if (o && tpl.props.has(e)) o.visible = true;
  }
  // ---- the body: build, age
  const heavy = s.build === 'heavy', thin = s.build === 'thin', f = s.fem;
  // [arms, legs, waist, belly] and [chest]: the base bodies are superheroes; most people are not
  // [arms, legs, waist, belly, chest, shoulders]: the base bodies are superheroes; Memphis mostly isn't
  const fit = f ? (heavy ? [0.94, 1.0, 1.14, 0.06, 1.0, 0.95] : thin ? [0.78, 0.82, 0.9, 0, 0.9, 0.88] : [0.85, 0.9, 0.98, 0.015, 0.94, 0.92])
    : (heavy ? [0.84, 0.92, 1.2, 0.1, 0.92, 0.9] : thin ? [0.64, 0.76, 0.88, 0, 0.8, 0.8] : [0.7, 0.84, 1.0, 0.03, 0.84, 0.84]);
  if (s.age === 'elder') { fit[0] *= 0.94; fit[1] *= 0.95; fit[3] += 0.02; }
  u.uFit.value.set(fit[0], fit[1], fit[2], fit[3]); u.uFit2.value.set(fit[4], fit[5], tpl.shoulder, tpl.armLen); u.uAxes.value.copy(tpl.axes); u.uMeas.value.set(...tpl.meas);
  const root = new THREE.Group(), bodyG = new THREE.Group();
  root.add(bodyG); bodyG.add(model);
  const tall = (s.fem ? 0.985 : 0.965) * (s.age === 'elder' ? 0.97 : 1) * (0.96 + r() * 0.07);
  model.scale.setScalar(tall);
  if (s.age === 'kid') { model.scale.setScalar(0.62 + r() * 0.08); bones.Head.scale.setScalar(1.22); }

  // ---- the stand-ins the game poses (same as the classic people)
  const proxy = (name: string) => { const o = new THREE.Object3D(); o.name = name; return o; };
  const armL = proxy('armL'), armR = proxy('armR'), legL = proxy('legL'), legR = proxy('legR'), headP = proxy('head');
  armL.add(proxy('elbowL')); armR.add(proxy('elbowR')); legL.add(proxy('kneeL')); legR.add(proxy('kneeR'));
  for (const o of [armL, armR, legL, legR, headP]) { o.visible = false; bodyG.add(o); }
  const rig: Rig = { root, body: bodyG, armL, armR, legL, legR };
  root.userData.head = headP;
  root.userData.who = { arch, age: s.age, build: s.build, fem: s.fem, seed };
  if (s.extras.includes('box')) root.userData.hold = -0.9;
  if (s.extras.some((e) => e === 'tote' || e === 'clipboard' || e === 'purse')) root.userData.carryL = true;
  if (s.extras.some((e) => e === 'case' || e === 'tool' || e === 'can' || e === 'cane')) root.userData.carryR = true;
  root.userData.human = true;

  const mixer = new THREE.AnimationMixer(model);
  const formal = s.top === 'suit' || s.age === 'elder' || s.top === 'dress';
  const idles = ['Idle_Loop', 'Idle_Loop', 'Idle_LookAround_Loop', 'Idle_Talking_Loop', s.extras.includes('headset') ? 'Idle_TalkingPhone_Loop' : 'Idle_FoldArms_Loop'];
  const h: HumanState = {
    tpl, model, mixer, acts: new Map(), bones, rig, head: headP,
    phase: 0, amount: 0, walking: false, idleT: r() * 6, clip: '', clipT: 0, once: null, onceT: 0, gone: 0, skip: Math.floor(r() * 4), casters: [], sh: null,
    kid: s.age === 'kid', walkClip: formal ? 'Walk_Formal_Loop' : 'Walk_Loop', idleClip: s.age === 'elder' ? 'Idle_Loop' : idles[Math.floor(r() * idles.length)],
  };
  (rig as Rig & { human?: HumanState }).human = h;
  model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.castShadow) h.casters.push(m); });
  live.add(h);
  pose(h, 0);
  return rig;
}
function hairStyle(h: Hair, fem: boolean, light: boolean, r: () => number): string | null {
  switch (h) {
    case 'bald': return null;
    case 'fade': case 'waves': return fem ? 'Hair_BuzzedFemale' : 'Hair_Buzzed';
    case 'short': return fem ? (r() < 0.5 ? 'Hair_BuzzedFemale' : 'Puff') : light ? 'Hair_SimpleParted' : 'Hair_Buzzed';
    case 'afro': return 'Afro';
    case 'puff': return 'Puff';
    case 'bun': return 'Hair_Buns';
    case 'braids': return fem ? 'Hair_Long' : 'Locs';
    case 'locs': return 'Locs';
  }
  return null;
}

// ---------- moving
const TAU = Math.PI * 2;
export function walkHuman(r: Rig, phase: number, amount: number) {
  const h = (r as Rig & { human?: HumanState }).human!;
  h.phase = phase; h.amount = amount; h.walking = true;
  // the walk is the clip's: the stand-ins rest (a reaction sets them again after this)
  r.armL.rotation.set(0, 0, 0); r.armR.rotation.set(0, 0, 0); r.legL.rotation.set(0, 0, 0); r.legR.rotation.set(0, 0, 0);
  for (const a of [r.armL, r.armR, r.legL, r.legR]) { a.children[0].userData.k = 0; a.children[0].userData.e = 0; }
  if (r.root.userData.hold !== undefined) r.armL.rotation.x = r.armR.rotation.x = 0;
  live.add(h); h.gone = 0;
}
export type HumanPose = 'walk' | 'sit' | 'cheer' | 'flinch' | 'pickup' | 'slump';
const POSE_CLIP: Record<Exclude<HumanPose, 'walk'>, string> = { sit: 'Sitting_Idle_Loop', cheer: 'Celebration', flinch: 'Hit_Chest', pickup: 'PickUp_Kneeling', slump: 'Idle_Tired_Loop' };
export function poseHuman(r: Rig, p: HumanPose) {
  const h = (r as Rig & { human?: HumanState }).human!;
  h.once = p === 'walk' ? null : POSE_CLIP[p]; h.onceT = 0;
  if (p === 'walk') h.walking = true;
}
// a one-off clip (a punch, a hit, a kick): plays once, then back to walking or standing
export function playHuman(r: Rig, clip: string) {
  const h = (r as Rig & { human?: HumanState }).human;
  if (!h || !clips[clip]) return;
  h.once = clip; h.onceT = 0;
}

function act(h: HumanState, name: string) {
  let a = h.acts.get(name);
  if (!a && clips[name]) { a = h.mixer.clipAction(clips[name]); a.play(); h.acts.set(name, a); }
  return a;
}
function pose(h: HumanState, dt: number) {
  for (const a of h.acts.values()) a.setEffectiveWeight(0);
  h.idleT += dt;
  if (h.once) {
    h.onceT += dt;
    const a = act(h, h.once);
    if (a) {
      const d = a.getClip().duration, loop = /_Loop$/.test(h.once);
      a.setEffectiveWeight(1); a.time = loop ? h.onceT % d : Math.min(h.onceT, d - 0.001);
      if (!loop && h.onceT > d + 0.4 && !/^(Death|IdleToLay)/.test(h.once)) h.once = null;
    }
  }
  if (!h.once) {
    const w = h.walking ? Math.min(1, h.amount * 1.6) : 0, run = h.walking ? Math.max(0, Math.min(1, (h.amount - 1.05) * 3)) : 0;
    const wa = act(h, h.walkClip), ja = run > 0 ? act(h, 'Jog_Fwd_Loop') : null, ia = act(h, h.idleClip);
    const ph = (((h.phase / TAU) % 1) + 1) % 1;
    if (wa) { wa.setEffectiveWeight(w * (1 - run)); wa.time = ph * wa.getClip().duration; }
    if (ja) { ja.setEffectiveWeight(w * run); ja.time = ph * ja.getClip().duration; }
    if (ia) { ia.setEffectiveWeight(1 - w); ia.time = h.idleT % ia.getClip().duration; }
  }
  h.mixer.update(0);
  // the library's idles stand in a crouch, knees bent: stand them up most of the way (the feet are planted after)
  const st = h.once ? (/^Idle_(Loop|Talking|LookAround|FoldArms)/.test(h.once) ? 0.6 : 0) : (h.walking ? 1 - Math.min(1, h.amount * 1.6) : 1) * 0.6;
  if (st > 0) for (const n of STRAIGHTEN) { const b = h.bones[n], q = h.tpl.rest[n]; if (b && q) b.quaternion.slerp(q, n === 'pelvis' ? st * 0.7 : st); }
  if (h.kid) h.bones.Head.scale.setScalar(1.22);
  h.walking = false;
}

// lay the game's turns of the stand-ins over the clip: each in the frame of the classic joint it belongs to
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _c = new THREE.Quaternion(), _e = new THREE.Euler();
function bodySpace(h: HumanState, b: THREE.Object3D, out: THREE.Quaternion) {
  // b's turn relative to the body group (the frame the stand-ins live in)
  b.getWorldQuaternion(out);
  h.rig.body.getWorldQuaternion(_qb).invert();
  return out.premultiply(_qb);
}
function turn(h: HumanState, bone: THREE.Bone, frame: THREE.Quaternion, e: THREE.Euler) {
  if (e.x === 0 && e.y === 0 && e.z === 0) return;
  // delta in body space: frame * R(e) * frame^-1
  _q.setFromEuler(e); _c.copy(frame).multiply(_q).multiply(_q2.copy(frame).invert());
  bodySpace(h, bone, _q);
  _q.premultiply(_c);
  bodySpace(h, bone.parent!, _qp).invert();
  bone.quaternion.copy(_qp.multiply(_q));
  bone.updateMatrixWorld(true);
}
const ID = new THREE.Quaternion();
const TUCK = { m: 0.13, f: 0.09 };
function layer(h: HumanState) {
  const r = h.rig, B = h.bones;
  h.model.updateMatrixWorld(true);
  // the library's arms hang out wide (they cleared a bodybuilder's lats): bring them in to an ordinary person's sides
  if (!h.once || /^Idle_/.test(h.once)) { const k = TUCK[h.tpl.sex]; _e.set(0, 0, -k); turn(h, B.upperarm_l, ID, _e); _e.set(0, 0, k); turn(h, B.upperarm_r, ID, _e); }
  const limb = (prox: THREE.Object3D, upper: string, lower: string, isLeg: boolean) => {
    const e = prox.rotation, j = prox.children[0], t = e.x;
    turn(h, B[upper], ID, e);
    // the knee or elbow: one the game holds, or folded with a leg swung up (sitting), or an arm raised
    let k: number;
    if (isLeg) k = t < -0.7 ? Math.min(1.75, -t * 1.08) : (j.userData.k ?? 0);
    else k = j.userData.f ?? (t < -0.45 ? -0.4 : (j.userData.e ?? 0));
    if (k) { _e.set(k, 0, 0); _q2.setFromEuler(e); turn(h, B[lower], _q2.clone(), _e); }
  };
  limb(r.legL, 'thigh_l', 'calf_l', true); limb(r.legR, 'thigh_r', 'calf_r', true);
  limb(r.armL, 'upperarm_l', 'lowerarm_l', false); limb(r.armR, 'upperarm_r', 'lowerarm_r', false);
  turn(h, B.Head, ID, h.head.rotation);
}

// feet on the ground: the motion library's mannequin stands lower than these bodies, so a standing clip would sink
// them into the street. Lift the model so the lower foot sits at its own ankle height (not for sitting, lying, kneeling)
const _fp = new THREE.Vector3(), _fq = new THREE.Vector3();
const NO_PLANT = /^(Sitting|Death|IdleToLay|LayToIdle|PickUp|Driving|Push)/;
function plant(h: HumanState) {
  const r = h.rig, m = h.model;
  if ((h.once && NO_PLANT.test(h.once)) || r.legL.rotation.x < -0.7 || r.legR.rotation.x < -0.7 || Math.abs(r.body.rotation.x) > 0.3) { m.position.y = 0; return; }
  const fl = h.bones.foot_l, fr = h.bones.foot_r;
  if (!fl || !fr) return;
  fl.getWorldPosition(_fp); fr.getWorldPosition(_fq);
  r.body.worldToLocal(_fp); r.body.worldToLocal(_fq);
  const low = Math.min(_fp.y, _fq.y) - m.position.y, want = h.tpl.meas[3] * m.scale.y;
  m.position.y = Math.max(-0.04, Math.min(0.16, want - low));
}

function inScene(o: THREE.Object3D) {
  let v = true;
  while (o.parent) { if (!o.visible) v = false; o = o.parent; }
  return v && (o as THREE.Scene).isScene === true;
}
let frameN = 0;
// once a frame, before drawing: animate everybody near the camera (the far ones a few times a second)
export function updateHumans(dt: number, cam: THREE.Vector3, far = 90) {
  frameN++;
  const wp = new THREE.Vector3();
  for (const h of live) {
    if (!inScene(h.rig.root)) { h.gone += dt; if (h.gone > 3) live.delete(h); continue; } // (walkHuman adds them back)
    h.gone = 0;
    h.rig.root.getWorldPosition(wp);
    const d2 = wp.distanceToSquared(cam);
    // shadows only up close (on phones only the body's, and closer still): the shadow pass skins every caster again
    const sr = lowQ ? 16 : 40, sh = d2 < sr * sr;
    if (sh !== h.sh) { h.sh = sh; for (const m of h.casters) m.castShadow = sh && (!lowQ || (m as THREE.SkinnedMesh).isSkinnedMesh && !m.name.startsWith('skirt_')); }
    // the eyes and brows only up close (two draws a person that nobody can see past half a block)
    if (!h.det) { h.det = []; h.model.traverse((o) => { if ((o as THREE.Mesh).isMesh && /^(Eyes|Eyebrows)/.test(o.name) && o.visible) h.det!.push(o); }); h.detOn = true; }
    const dr = lowQ ? 18 : 30, detOn = d2 < dr * dr;
    if (detOn !== h.detOn) { h.detOn = detOn; for (const o of h.det) o.visible = detOn; }
    if (d2 > far * far) continue;
    // past 30 m (20 on phones) every fourth frame is plenty
    const near = lowQ ? 20 : 30;
    if (d2 > near * near && (frameN + h.skip) % 4 !== 0) { h.idleT += dt; continue; }
    pose(h, d2 > near * near ? dt * 4 : dt);
    layer(h);
    plant(h);
  }
}
export const humanCount = () => live.size;
// someone leaving the street for good: free what is theirs alone (their clothing material, the bones' texture, the
// animation bindings) and let the rest be. The body's geometry and the skin and hair textures are the template's,
// shared by everybody: freeing those made every other person upload them again
export function dropHuman(r: Rig) {
  const h = (r as Rig & { human?: HumanState }).human;
  if (!h) return false;
  live.delete(h);
  h.mixer.stopAllAction(); h.mixer.uncacheRoot(h.model);
  h.model.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.isSkinnedMesh) m.skeleton.dispose();
    if ((m as THREE.Mesh).isMesh && m.material) for (const mt of Array.isArray(m.material) ? m.material : [m.material]) if (mt.userData.own) mt.dispose();
  });
  return true;
}
