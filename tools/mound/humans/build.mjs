// The street people's bodies, hair and animations, from Quaternius's CC0 Universal Base Characters and Universal
// Animation Library 1 + 2 (sources: tools/mound/humans/fetch.sh). Writes public/assets/mound/humans/:
//   body_m.glb, body_f.glb          the two rigged bodies (mesh + skeleton, no textures), full detail
//   body_m_lo.glb, body_f_lo.glb    the same simplified for phones (about 35% of the triangles)
//   hair.glb                        hairstyles and eyebrows, static meshes placed around the head in the bind pose
//   anims.glb                       the clips the game uses, rotations only (plus the pelvis's height), resampled
//   skin_m.jpg / skin_f.jpg (1024), *_lo.jpg (512), skinn_m.png / skinn_f.png normals (1024, 512 for _lo), hair.jpg, hairn.png
//   sh /tmp/... fetch.sh /tmp/humans-src && node tools/mound/humans/build.mjs /tmp/humans-src
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup, resample, simplify, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const SRC = process.argv[2] || '/tmp/humans-src';
const OUT = path.resolve('public/assets/mound/humans');
fs.mkdirSync(OUT, { recursive: true });
const io = new NodeIO();
const UBC = path.join(SRC, 'ubc/Universal Base Characters[Standard]');
const BASE = path.join(UBC, 'Base Characters/Godot - UE');
const TEX = path.join(UBC, 'Base Characters/Textures');

// a .gltf without its images (some it names aren't in the zip; the textures are written separately below)
async function readBare(file) {
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  delete json.images; delete json.textures; delete json.samplers;
  for (const m of json.materials ?? []) { delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture; if (m.pbrMetallicRoughness) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; } m.extensions = {}; }
  const resources = {};
  for (const b of json.buffers) resources[b.uri] = new Uint8Array(fs.readFileSync(path.join(path.dirname(file), b.uri)));
  return io.readJSON({ json, resources });
}
const KEEP_ATTR = new Set(['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0']);
function stripAttrs(doc) {
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const s of p.listSemantics()) if (!KEEP_ATTR.has(s)) p.setAttribute(s, null);
}

await MeshoptSimplifier.ready;
for (const [sex, file] of [['m', 'Superhero_Male_FullBody.gltf'], ['f', 'Superhero_Female_FullBody.gltf']]) {
  for (const lo of [false, true]) {
    const doc = await readBare(path.join(BASE, file));
    stripAttrs(doc);
    // the body only: eyebrows come from hair.glb (one shared set for everybody); eyes stay
    for (const n of doc.getRoot().listNodes()) if (n.getName() === 'Eyebrows') { n.getMesh()?.dispose(); n.dispose(); }
    if (lo) {
      await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.35, error: 0.004, lockBorder: false }));
    }
    await doc.transform(prune(), dedup());
    await io.write(path.join(OUT, `body_${sex}${lo ? '_lo' : ''}.glb`), doc);
  }
}

// hair: static meshes around the head, in the same bind pose as the bodies (Origin at 0)
{
  const dir = path.join(UBC, 'Hairstyles/Origin at 0/glTF (Godot)');
  const out = await readBare(path.join(dir, 'Hair_Buzzed.gltf'));
  const scene = out.getRoot().getDefaultScene() ?? out.getRoot().listScenes()[0];
  for (const n of out.getRoot().listNodes()) if (n.getMesh()) n.getMesh().setName('Hair_Buzzed'), n.setName('Hair_Buzzed');
  const { mergeDocuments } = await import('@gltf-transform/functions');
  for (const f of ['Hair_Beard', 'Hair_Buns', 'Hair_BuzzedFemale', 'Hair_Long', 'Hair_SimpleParted', 'Eyebrows_Female', 'Eyebrows_Regular']) {
    const d = await readBare(path.join(dir, f + '.gltf'));
    for (const n of d.getRoot().listNodes()) if (n.getMesh()) { n.getMesh().setName(f); n.setName(f); }
    const map = mergeDocuments(out, d);
    for (const s of d.getRoot().listScenes()) for (const c of s.listChildren()) scene.addChild(map.get(c));
  }
  for (const s of out.getRoot().listScenes()) if (s !== scene) s.dispose();
  for (const b of out.getRoot().listBuffers().slice(1)) b.dispose();
  const buf = out.getRoot().listBuffers()[0];
  for (const a of out.getRoot().listAccessors()) a.setBuffer(buf);
  stripAttrs(out);
  await out.transform(prune(), dedup());
  await io.write(path.join(OUT, 'hair.glb'), out);
}

// animations: the clips the game plays, from both libraries. Only rotations travel (each body keeps its own bone
// lengths), plus the pelvis's translation for the bob and the crouches
const CLIPS = {
  'UAL1.glb': ['Idle_Loop', 'Idle_Talking_Loop', 'Idle_LookAround_Loop', 'Idle_Tired_Loop', 'Walk_Loop', 'Walk_Formal_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop',
    'Sitting_Idle_Loop', 'Sitting_Talking_Loop', 'Celebration', 'Hit_Chest', 'Hit_Head', 'Hit_Stomach', 'Death01', 'Death02', 'PickUp_Kneeling',
    'Punch_Jab', 'Punch_Cross', 'Kick', 'Dance_Loop', 'Driving_Loop', 'Push_Loop', 'Crying', 'Dodge_Left', 'Roll', 'Interact', 'Drink', 'Fixing_Kneeling', 'Counter_Angry'],
  'UAL2.glb': ['Idle_FoldArms_Loop', 'Idle_TalkingPhone_Loop', 'Idle_No_Loop', 'Walk_Carry_Loop', 'Hit_Knockback', 'IdleToLay', 'LayToIdle', 'Melee_Hook', 'Melee_Uppercut', 'Yes', 'Surprise', 'KipUp'],
};
{
  const { mergeDocuments } = await import('@gltf-transform/functions');
  let out = null;
  for (const [file, keep] of Object.entries(CLIPS)) {
    const doc = await io.read(path.join(SRC, file));
    const root = doc.getRoot();
    for (const a of root.listAnimations()) {
      if (!keep.includes(a.getName())) { a.dispose(); continue; }
      for (const c of a.listChannels()) {
        const n = c.getTargetNode()?.getName(), p = c.getTargetPath();
        if (p === 'scale' || (p === 'translation' && n !== 'pelvis')) { c.getSampler()?.dispose(); c.dispose(); }
      }
    }
    // no mesh: the skeleton's nodes are what the clips find by name
    for (const n of root.listNodes()) { if (n.getMesh()) n.setMesh(null); if (n.getSkin()) n.setSkin(null); }
    for (const m of root.listMeshes()) m.dispose();
    for (const s of root.listSkins()) s.dispose();
    for (const m of root.listMaterials()) m.dispose();
    await doc.transform(resample({ tolerance: 2e-4 }), prune({ keepLeaves: true }), dedup());
    if (!out) { out = doc; continue; }
    const map = mergeDocuments(out, doc);
    // the second file's skeleton came along too: point its clips at the first one's bones (same names) and drop it
    const byName = new Map(out.getRoot().listNodes().filter((n) => !map.has(n) || true).map((n) => [n.getName(), n]));
    const firstNodes = new Map();
    for (const n of out.getRoot().listNodes()) if (![...map.values()].includes(n)) firstNodes.set(n.getName(), n);
    for (const a of doc.getRoot().listAnimations()) {
      const ma = map.get(a);
      for (const c of ma.listChannels()) { const t = firstNodes.get(c.getTargetNode().getName()); if (t) c.setTargetNode(t); }
    }
    for (const s of doc.getRoot().listScenes()) map.get(s)?.dispose();
    for (const n of doc.getRoot().listNodes()) map.get(n)?.dispose();
    void byName;
  }
  for (const b of out.getRoot().listBuffers().slice(1)) b.dispose();
  const buf = out.getRoot().listBuffers()[0];
  for (const a of out.getRoot().listAccessors()) a.setBuffer(buf);
  // only what a clip still reads
  const used = new Set();
  for (const a of out.getRoot().listAnimations()) for (const s of a.listSamplers()) { used.add(s.getInput()); used.add(s.getOutput()); }
  for (const a of out.getRoot().listAccessors()) if (!used.has(a)) a.dispose();
  await out.transform(prune({ keepLeaves: true }));
  await io.write(path.join(OUT, 'anims.glb'), out);
  console.log('clips', out.getRoot().listAnimations().length);
}

// textures: the skin (its colors are taken back to neutral in the shader and tinted per person), normal maps, hair
const img = (f) => sharp(f).removeAlpha();
for (const [sex, base, nrm] of [['m', 'T_Superhero_Male_Dark.png', 'T_Superhero_Male_Normal.png'], ['f', 'T_Superhero_Female_Dark_BaseColor.png', 'T_Superhero_Female_Normal.png']]) {
  for (const [sfx, size] of [['', 1024], ['_lo', 512]]) {
    await img(path.join(TEX, base)).resize(size, size).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(OUT, `skin_${sex}${sfx}.jpg`));
    await img(path.join(TEX, nrm)).resize(size, size).jpeg({ quality: 90, mozjpeg: true }).toFile(path.join(OUT, `skinn_${sex}${sfx}.jpg`));
  }
}
for (const [sfx, size] of [['', 1024], ['_lo', 512]]) {
  await img(path.join(TEX, '../../Hairstyles/Textures/T_Hair_1_BaseColor.png')).resize(size, size).jpeg({ quality: 85, mozjpeg: true }).toFile(path.join(OUT, `hair${sfx}.jpg`));
  await img(path.join(TEX, '../../Hairstyles/Textures/T_Hair_1_Normal.png')).resize(size, size).jpeg({ quality: 90, mozjpeg: true }).toFile(path.join(OUT, `hairn${sfx}.jpg`));
}
await img(path.join(BASE, 'T_Eye_Brown.png')).resize(128, 128).jpeg({ quality: 88 }).toFile(path.join(OUT, 'eye.jpg'));
for (const f of fs.readdirSync(OUT)) console.log(f.padEnd(22), (fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0), 'KB');
