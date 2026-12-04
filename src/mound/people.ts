// Rigged, animated people for the sidewalks and Mane's friends. The bodies and animations are from Quaternius's
// Ultimate Animated Character Pack (CC0, converted by tools/mound/people). Each body is recolored per person (skin,
// clothes, hair) with vertex colors, so one shared material draws everybody. Mane stays a can.
//
// A rigged person is still a Rig: armL/armR/legL/legR are stand-ins. The code that poses people writes an arm's
// rotation.x the same way it does for the old primitive people (negative raises it forward), and updatePeople turns
// that into a turn of the real shoulder. Walking comes from the Walk clip, kept in step with the phase passed to
// animateWalk. Legs are posed with setPose ('sit' and so on) because the feet are driven by the clips.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rig } from './models';
import { poseHuman, updateHumans } from './humans';

declare const __BUILD__: string;
const BASE = 'assets/mound/people/';

export type Look = 'casual' | 'elder' | 'worker' | 'chef' | 'doctor' | 'suit';
export type Pose = 'walk' | 'sit' | 'cheer' | 'flinch' | 'pickup' | 'slump';
export interface PersonOpts { arch?: string; ride?: boolean; skin?: string; top?: string; apron?: boolean; cap?: string | null; scale?: number; pants?: string; look?: Look }

const FILES: [string, Look][] = [
  ['casual_male', 'casual'], ['casual_female', 'casual'], ['casual2_male', 'casual'], ['casual2_female', 'casual'],
  ['casual3_male', 'casual'], ['casual3_female', 'casual'], ['casual_bald', 'casual'],
  ['oldclassy_male', 'elder'], ['oldclassy_female', 'elder'], ['worker_male', 'worker'], ['worker_female', 'worker'],
  ['chef_male', 'chef'], ['chef_female', 'chef'], ['doctor_male_young', 'doctor'], ['doctor_female_young', 'doctor'],
  ['suit_male', 'suit'], ['suit_female', 'suit'],
];
// phones load a smaller set of lighter bodies (40% of the triangles, made by the converter)
const LOW = new Set(['casual_male', 'casual_female', 'casual2_female', 'casual3_male', 'oldclassy_female', 'worker_male', 'chef_male', 'doctor_female_young']);

// which material on each body takes which color
type Role = 'skin' | 'top' | 'pants' | 'hair' | 'hat' | 'keep';
function roleOf(look: Look, mat: string): Role {
  if (mat === 'Skin') return 'skin';
  if (mat === 'Hair') return 'hair';
  if (mat === 'Shirt' && (look === 'casual' || look === 'worker')) return 'top';
  if (mat === 'Pants' || (look === 'chef' && mat === 'DarkClothes') || (look === 'doctor' && mat === 'Black')) return 'pants';
  if (mat === 'Hat' && look === 'worker') return 'hat';
  return 'keep';
}
const ROLE_ID: Role[] = ['skin', 'top', 'pants', 'hair', 'hat', 'keep'];

interface Tpl { name: string; look: Look; scene: THREE.Object3D; role: Uint8Array; base: Float32Array; hasHat: boolean; q0?: [THREE.Quaternion, THREE.Quaternion] }
const tpls: Tpl[] = [];
let clips: Record<string, THREE.AnimationClip> = {};
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 });
// the pack is in centimeters with a 3.3 m tall body; people here stand about 1.75 m
const S = 1.75 / 328;

export const peopleReady = () => tpls.length > 0;

export async function loadPeople(low: boolean): Promise<void> {
  const L = new GLTFLoader();
  const v = '?v=' + __BUILD__;
  const list = FILES.filter(([n]) => !low || LOW.has(n));
  const got = await Promise.all(list.map(async ([n, look]) => [n, look, await L.loadAsync(BASE + n + (low ? '_lo' : '') + '.glb' + v)] as const));
  for (const [name, look, g] of got) {
    if (name === 'casual_male') clips = Object.fromEntries(g.animations.map((a) => [a.name, a]));
    const meshes: THREE.SkinnedMesh[] = [];
    // the mesh's node shares the name Body with the hip bone (the loader renamed the bone Body_1), and the clips must find the bone
    g.scene.traverse((c) => { if ((c as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(c as THREE.SkinnedMesh); else if (!(c as THREE.Bone).isBone && c.name === 'Body') c.name = 'BodyMesh'; else if ((c as THREE.Bone).isBone && c.name === 'Body_1') c.name = 'Body'; });
    if (!meshes.length) continue;
    const roles: number[] = [], base: number[] = [];
    let hasHat = false;
    const geos = meshes.map((m) => {
      const geo = m.geometry.clone();
      for (const k of Object.keys(geo.attributes)) if (!['position', 'skinIndex', 'skinWeight'].includes(k)) geo.deleteAttribute(k);
      const mat = m.material as THREE.MeshStandardMaterial;
      const role = roleOf(look, mat.name); if (role === 'hat') hasHat = true;
      // the pack's colors came through two color-space steps too dark; one step back gives the intended shades
      const c = mat.color.clone().convertLinearToSRGB();
      for (let i = 0; i < geo.attributes.position.count; i++) { roles.push(ROLE_ID.indexOf(role)); base.push(c.r, c.g, c.b); }
      return geo;
    });
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    merged.setAttribute('color', new THREE.BufferAttribute(new Float32Array(base), 3));
    const first = meshes[0];
    const one = new THREE.SkinnedMesh(merged, MAT);
    one.name = 'person';
    one.position.copy(first.position); one.quaternion.copy(first.quaternion); one.scale.copy(first.scale);
    first.parent!.add(one);
    one.bind(first.skeleton, first.bindMatrix);
    for (const m of meshes) m.parent!.remove(m);
    one.castShadow = true; one.receiveShadow = false;
    tpls.push({ name, look, scene: g.scene, role: new Uint8Array(roles), base: new Float32Array(base), hasHat });
  }
}

export interface SkinState {
  model: THREE.Object3D; mesh: THREE.SkinnedMesh; mixer: THREE.AnimationMixer; tpl: Tpl;
  acts: Record<string, THREE.AnimationAction>; upL: THREE.Bone; upR: THREE.Bone; head: THREE.Bone; fistR: THREE.Bone;
  phase: number; amount: number; idleT: number; pose: Pose; poseT: number; gone: number; rig: Rig;
}
const live = new Set<SkinState>();

const POSE_CLIP: Record<Exclude<Pose, 'walk'>, [string, boolean]> = { sit: ['SitDown', false], cheer: ['Victory', true], flinch: ['RecieveHit', true], pickup: ['PickUp', true], slump: ['Defeat', false] };

export function makeSkinned(seed: number, opts: PersonOpts): Rig | null {
  if (!tpls.length) return null;
  const r = (n: number) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor((seed / 233280) * n); };
  let look: Look = opts.look ?? (opts.apron ? 'chef' : (() => { const k = r(100); return k < 74 ? 'casual' : k < 87 ? 'elder' : k < 95 ? 'worker' : 'suit'; })());
  let pool = tpls.filter((t) => t.look === look);
  if (!pool.length) { look = 'casual'; pool = tpls.filter((t) => t.look === 'casual'); }
  if (!pool.length) pool = tpls;
  const tpl = pool[r(pool.length)];
  const skin = opts.skin ?? ['#6b4226', '#8d5a35', '#3e2516', '#a86a40', '#5a3820', '#c89070', '#4e2f1b'][r(7)];
  const top = opts.top ?? ['#8e2430', '#5d6270', '#3e5b3a', '#2a5bb8', '#f5c542', '#e8e8ee', '#4a2f6b', '#e07030', '#1a1a22', '#c8c0b0'][r(10)];
  const pants = opts.pants ?? ['#2f4a7a', '#1a1a22', '#6a6a72', '#c49a6c', '#22365c', '#3a3a3a'][r(6)];
  const hair = ['#14100c', '#2a1a10', '#3a2414', '#0e0c0c', '#5a3a20', '#14100c'][r(6)];
  const capC = opts.cap === undefined ? (look === 'casual' && r(4) === 0 ? ['#d43a3a', '#1a1020', '#2a5bb8', '#f5c542'][r(4)] : null) : opts.cap;

  const model = SkeletonUtils.clone(tpl.scene);
  model.scale.setScalar(S);
  let mesh!: THREE.SkinnedMesh;
  model.traverse((c) => { if ((c as THREE.SkinnedMesh).isSkinnedMesh) mesh = c as THREE.SkinnedMesh; });
  // this person's colors: a geometry of their own that shares everything with the template but the color
  const src = mesh.geometry, geo = new THREE.BufferGeometry();
  for (const k of ['position', 'skinIndex', 'skinWeight']) geo.setAttribute(k, src.attributes[k]);
  geo.setIndex(src.index);
  geo.boundingSphere = src.boundingSphere; geo.boundingBox = src.boundingBox;
  const pal: (THREE.Color | null)[] = [new THREE.Color(skin), new THREE.Color(top), new THREE.Color(pants), new THREE.Color(hair), capC ? new THREE.Color(capC) : null, null];
  const col = new Float32Array(tpl.base);
  for (let i = 0; i < tpl.role.length; i++) { const p = pal[tpl.role[i]]; if (p) { col[i * 3] = p.r; col[i * 3 + 1] = p.g; col[i * 3 + 2] = p.b; } }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  mesh.geometry = geo;
  mesh.castShadow = true;

  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body); body.add(model);
  const bone = (n: string) => model.getObjectByName(n) as THREE.Bone;
  const mixer = new THREE.AnimationMixer(model);
  const acts: Record<string, THREE.AnimationAction> = {};
  for (const [n, c] of Object.entries(clips)) { const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); acts[n] = a; }
  const rig: Rig = { root, body, armL: new THREE.Object3D(), armR: new THREE.Object3D(), legL: new THREE.Object3D(), legR: new THREE.Object3D() };
  const s: SkinState = { model, mesh, mixer, tpl, acts, upL: bone('UpperArmL'), upR: bone('UpperArmR'), head: bone('Head'), fistR: bone('FistR'), phase: 0, amount: 0, idleT: Math.random() * 4, pose: 'walk', poseT: 0, gone: 0, rig };
  rig.skin = s;
  // stand them in the idle pose before anything is attached to a bone
  pose(s, 0);
  root.updateMatrixWorld(true);
  if (capC && !tpl.hasHat) addCap(s, capC);
  if (opts.scale) root.scale.setScalar(opts.scale);
  live.add(s);
  return rig;
}

// a ball cap on the head bone, sized to the big heads of these bodies
function addCap(s: SkinState, color: string) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
  const end = s.model.getObjectByName('Head_end')!;
  const a = s.head.getWorldPosition(new THREE.Vector3()), b = end.getWorldPosition(new THREE.Vector3());
  const h = b.y - a.y, rad = h * 0.62;
  const cap = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(rad, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), m);
  const bill = new THREE.Mesh(new THREE.BoxGeometry(rad * 1.3, rad * 0.12, rad * 0.9), m); bill.position.set(0, rad * 0.05, rad * 1.1);
  cap.add(dome, bill);
  cap.position.set(a.x, a.y + h * 0.72, a.z + h * 0.02);
  cap.traverse((c) => { c.castShadow = true; });
  s.rig.root.add(cap); s.rig.root.updateMatrixWorld(true);
  s.head.attach(cap);
}

// something held in the right hand (a foam finger), standing up out of the fist
export function attachHand(r: Rig, obj: THREE.Object3D, primitiveDrop = -0.82) {
  const s = r.skin;
  if (!s) { obj.position.y = primitiveDrop; r.armR.add(obj); return; }
  r.root.updateMatrixWorld(true);
  const p = s.fistR.getWorldPosition(new THREE.Vector3());
  r.root.worldToLocal(p);
  obj.position.copy(p).add(new THREE.Vector3(0, 0.18, 0.05));
  r.root.add(obj); r.root.updateMatrixWorld(true);
  s.fistR.attach(obj);
}

export function setPose(r: Rig, p: Pose) {
  if (r.human) { poseHuman(r, p); return; }
  const s = r.skin;
  if (!s) {
    // the old primitive people: sitting is legs forward and the body lowered
    if (p === 'sit') { r.body.position.y = -0.45; r.legL.rotation.x = r.legR.rotation.x = -1.4; }
    else if (p === 'walk') { r.body.position.y = 0; r.body.rotation.x = 0; r.legL.rotation.x = r.legR.rotation.x = 0; r.armL.rotation.x = r.armR.rotation.x = 0; }
    else if (p === 'flinch' || p === 'cheer') { r.armL.rotation.x = r.armR.rotation.x = p === 'cheer' ? -2.8 : -2.2; }
    else if (p === 'pickup' || p === 'slump') { r.body.rotation.x = p === 'pickup' ? 0.6 : 0.3; }
    return;
  }
  if (s.pose !== p) { s.pose = p; s.poseT = 0; }
  live.add(s); s.gone = 0;
}

export function walkSkinned(r: Rig, phase: number, amount: number) {
  const s = r.skin!;
  s.phase = phase; s.amount = amount;
  r.armL.rotation.x = r.armR.rotation.x = r.legL.rotation.x = r.legR.rotation.x = 0;
  live.add(s); s.gone = 0;
}

const TAU = Math.PI * 2;
function pose(s: SkinState, dt: number) {
  const A = s.acts;
  for (const a of Object.values(A)) a.setEffectiveWeight(0);
  s.idleT += dt;
  if (s.pose === 'walk') {
    const w = Math.min(1, s.amount * 1.6);
    if (A.Walk) { A.Walk.setEffectiveWeight(w); A.Walk.time = (((s.phase / TAU) % 1) + 1) % 1 * A.Walk.getClip().duration; }
    if (A.Idle) { A.Idle.setEffectiveWeight(1 - w); A.Idle.time = s.idleT % A.Idle.getClip().duration; }
  } else {
    s.poseT += dt;
    const [n, loop] = POSE_CLIP[s.pose];
    const a = A[n];
    if (a) { const d = a.getClip().duration; a.setEffectiveWeight(1); a.time = loop ? s.poseT % d : Math.min(s.poseT, d - 0.001); }
  }
  s.mixer.update(0);
}

const _m = new THREE.Quaternion(), _p = new THREE.Quaternion(), _r = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
// the arms' resting turn (in the body's own space) from the first idle frame, for the stand-ins to turn from
function restArms(s: SkinState) {
  const A = s.acts;
  for (const a of Object.values(A)) a.setEffectiveWeight(0);
  if (A.Idle) { A.Idle.setEffectiveWeight(1); A.Idle.time = 0; }
  s.mixer.update(0);
  s.model.getWorldQuaternion(_m).invert();
  const q = (b: THREE.Bone) => b.getWorldQuaternion(new THREE.Quaternion()).premultiply(_m);
  return [q(s.upL), q(s.upR)] as [THREE.Quaternion, THREE.Quaternion];
}
function turnArm(s: SkinState, b: THREE.Bone, q0: THREE.Quaternion, ang: number) {
  s.model.getWorldQuaternion(_m).invert();
  b.parent!.getWorldQuaternion(_p).premultiply(_m).invert();
  _r.setFromAxisAngle(X, ang).multiply(q0);
  b.quaternion.copy(_p.multiply(_r));
}

function inScene(o: THREE.Object3D) {
  let v = true;
  while (o.parent) { if (!o.visible) v = false; o = o.parent; }
  return v && (o as THREE.Scene).isScene === true;
}

// once a frame, before drawing: animate everybody near the camera
export function updatePeople(dt: number, cam: THREE.Vector3, far = 85) {
  updateHumans(dt, cam, far);
  const wp = new THREE.Vector3();
  for (const s of live) {
    if (!inScene(s.rig.root)) { s.gone += dt; if (s.gone > 20) live.delete(s); continue; }
    s.gone = 0;
    s.rig.root.getWorldPosition(wp);
    if (wp.distanceToSquared(cam) > far * far) continue;
    const L = s.rig.armL.rotation.x, R = s.rig.armR.rotation.x;
    if ((L || R) && !s.tpl.q0) s.tpl.q0 = restArms(s);
    pose(s, dt);
    if (L) turnArm(s, s.upL, s.tpl.q0![0], L);
    if (R) turnArm(s, s.upR, s.tpl.q0![1], R);
  }
}
