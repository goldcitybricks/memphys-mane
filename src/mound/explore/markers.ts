// Real Memphis historical markers (Phase D). Every one is an HMDB record inside the map (markerspots.ts, generated
// by tools/explore/markers.py; inventory in docs/historical-markers-inventory.md). Nothing here is invented: the
// in-game text is a short original summary of the real inscription (markertext.ts), and the panel links the record.
// Three shared models, each one instanced: a Tennessee Historical Commission cast sign on a tall post, a plaque on
// a short post, and the low Riverwalk stones on Mud Island.
import * as THREE from 'three';
import { surfaceY } from '../terrain';
import type { Entry } from './registry';
import { MARKER_SPOTS } from './markerspots';
import { MARKER_TEXT } from './markertext';
import { MLK_LINES, MLK_MARKER } from '../civilrights';
import { MELROSE_MARKER } from '../orangemound';

// markers a hero landmark models itself, to match the real one: they stand where the landmark put them (not on the
// map point), the shared models leave them out, and the panel shows the words actually cut in them
export const HERO_MARKERS: Record<number, { x: number; z: number; yaw: number; lines: string[] }> = {
  296992: { ...MLK_MARKER, lines: MLK_LINES }, // Dr. King's slab in front of room 306 (civilrights.ts)
};
// markers drawn as usual but standing where a landmark's photos put them, not on the nearest walk to the map point
export const PLACED_MARKERS: Record<number, { x: number; z: number; yaw: number }> = {
  317213: MELROSE_MARKER, // Melrose School 1914-1979: on the lawn right of the entry tower, facing Dallas (orangemound.ts)
};

export const MARKER_CASH = 100;
export const markerId = (db: number) => `H${db}`;
export const hmdbUrl = (db: number) => `https://www.hmdb.org/m.asp?m=${db}`;
export const TEMPLATES = { thc: 'STATE HISTORICAL MARKER', plaque: 'HISTORIC PLAQUE', riverwalk: 'RIVERWALK MARKER' } as const;
export type Template = keyof typeof TEMPLATES;

export const MARKERS: Entry[] = MARKER_SPOTS.map(([db, title, code, x, z, district, tpl, check]) => ({
  id: markerId(db), cat: 'marker', name: title, desc: MARKER_TEXT[db], x: (HERO_MARKERS[db] ?? PLACED_MARKERS[db])?.x ?? x, z: (HERO_MARKERS[db] ?? PLACED_MARKERS[db])?.z ?? z, district,
  asset: `marker:${tpl}`, radius: 2.4, collect: 'interact', reward: { cash: MARKER_CASH }, respawn: 'never',
  status: 'live', sources: [{ org: 'Historical Marker Database (HMDB)', url: hmdbUrl(db), status: check ? 'needs-check' : 'verified' }],
  meta: { db, code, tpl },
}));

// a face texture per template: a raised border and lines of "text" (the real words are in the reading panel)
function faceTex(bg: string, fg: string, head: string) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, 128, 96);
  g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(5, 5, 118, 86);
  g.fillStyle = fg; g.font = 'bold 13px Georgia, serif'; g.textAlign = 'center'; g.fillText(head, 64, 24);
  for (let y = 36; y < 84; y += 7) g.fillRect(16 + ((y * 7) % 9), y, 96 - ((y * 5) % 14), 2.4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

type Spot = { x: number; z: number; tpl: string; yaw: number };
// every marker as a few instanced meshes; they never move, so they sit on the ground once and are left alone
export class MarkerField {
  readonly root = new THREE.Group();
  constructor(spots: Spot[]) {
    this.root.userData.abs = true; // placed at true height here; the per-frame lift leaves it alone
    const parts: [Template, THREE.BufferGeometry, THREE.Material | THREE.Material[]][] = [];
    const post = new THREE.MeshStandardMaterial({ color: '#2b2f2c', roughness: 0.6, metalness: 0.5 });
    const edge = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.6 });
    const face = (bg: string, fg: string, h: string) => new THREE.MeshStandardMaterial({ map: faceTex(bg, fg, h), roughness: 0.5, metalness: 0.3 });
    // state sign: a 1.1 x 0.8 cast plate on a 1.9 m post
    const thcFace = face('#23402f', '#e8e2c8', 'TENNESSEE'), thcEdge = edge('#23402f');
    parts.push(['thc', new THREE.CylinderGeometry(0.05, 0.05, 1.9, 8).translate(0, 0.95, 0), post]);
    parts.push(['thc', new THREE.BoxGeometry(1.1, 0.8, 0.06).translate(0, 2.2, 0), [thcEdge, thcEdge, thcEdge, thcEdge, thcFace, thcFace]]);
    // plaque: bronze, tilted, on a 0.9 m post
    const brFace = face('#5a3d1e', '#e9c37a', 'MEMPHIS'), brEdge = edge('#6b4a24');
    parts.push(['plaque', new THREE.CylinderGeometry(0.06, 0.07, 0.95, 8).translate(0, 0.47, 0), post]);
    parts.push(['plaque', new THREE.BoxGeometry(0.75, 0.55, 0.05).rotateX(-0.5).translate(0, 1.05, 0), [brEdge, brEdge, brEdge, brEdge, brFace, brFace]]);
    // Riverwalk: a low concrete block with a bronze top
    const stone = new THREE.MeshStandardMaterial({ color: '#b9b2a4', roughness: 0.9 });
    const rwFace = face('#4c3a22', '#e3c58a', 'RIVER'), rwEdge = edge('#4c3a22');
    parts.push(['riverwalk', new THREE.BoxGeometry(0.7, 0.55, 0.5).translate(0, 0.27, 0), stone]);
    parts.push(['riverwalk', new THREE.BoxGeometry(0.6, 0.04, 0.4).rotateX(-0.35).translate(0, 0.58, 0), [rwEdge, rwEdge, rwFace, rwFace, rwEdge, rwEdge]]);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    for (const [tpl, geo, mat] of parts) {
      const mine = spots.filter((o) => o.tpl === tpl);
      if (!mine.length) continue;
      const im = new THREE.InstancedMesh(geo, mat, mine.length);
      mine.forEach((o, i) => { p.set(o.x, surfaceY(o.x, o.z), o.z); q.setFromAxisAngle(up, o.yaw); im.setMatrixAt(i, m.compose(p, q, s)); });
      im.castShadow = true; im.computeBoundingSphere();
      this.root.add(im);
    }
  }
}

export interface MarkerHost {
  read(): Set<string>;
  open(id: string): void;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
// the reading panel and the MEMPHIS HISTORY JOURNAL (pause menu): plain DOM in #exBox
export class JournalUI {
  private district = '';
  constructor(private box: HTMLElement, private h: MarkerHost) {}
  marker(e: Entry, fresh: boolean) {
    const db = e.meta!.db as number, tpl = e.meta!.tpl as Template, code = e.meta!.code as string;
    const cut = HERO_MARKERS[db]?.lines;
    const text = cut ? `<p class="exCut">${cut.map(esc).join('<br>')}</p>${e.desc ? `<p>${esc(e.desc)}</p>` : ''}` : e.desc ? `<p>${esc(e.desc)}</p>` : `<p class="exSrc">The summary of this marker's inscription is still being written. Its full text is on the record below.</p>`;
    this.box.innerHTML = `<div class="exHead"><b>${TEMPLATES[tpl]}${code ? ` · ${esc(code)}` : ''}</b><span>${esc(e.district)}</span></div>
      <div class="exMarker"><h3>${esc(e.name)}</h3>${text}
      <p class="exSrc">Source: <a href="${hmdbUrl(db)}" target="_blank" rel="noopener">Historical Marker Database, marker ${db}</a>${e.sources?.[0].status === 'needs-check' ? ' (placement still being checked)' : ''}</p>
      ${fresh ? '<p class="exMsg">FIRST READ · +$100 · ADDED TO YOUR HISTORY JOURNAL</p>' : ''}
      <button class="exBtn" data-j="1">HISTORY JOURNAL</button></div>`;
    (this.box.querySelector('[data-j]') as HTMLElement).onclick = () => this.journal();
  }
  journal(all: Entry[] = this.all) {
    this.all = all;
    const read = this.h.read(), by = new Map<string, Entry[]>();
    for (const e of all) (by.get(e.district) ?? by.set(e.district, []).get(e.district)!).push(e);
    const ds = [...by.keys()].sort();
    if (!this.district || !by.has(this.district)) this.district = ds[0];
    const rows = by.get(this.district)!.slice().sort((a, b) => a.name.localeCompare(b.name));
    this.box.innerHTML = `<div class="exHead"><b>MEMPHIS HISTORY JOURNAL</b><span>${read.size}/${all.length} MARKERS READ</span></div>
      <div class="exChips">${ds.map((d) => { const n = by.get(d)!.filter((e) => read.has(e.id)).length; return `<button data-d="${esc(d)}" class="exChip${d === this.district ? ' on' : ''}">${esc(d)} ${n}/${by.get(d)!.length}</button>`; }).join('')}</div>
      <div class="exRows">${rows.map((e) => read.has(e.id) ? `<button class="exRow" data-m="${e.id}"><span>${esc(e.name)}</span><small>${esc(String(e.meta!.code || ''))}</small></button>` : `<div class="exRow"><span>? ? ?</span><small>not read yet</small></div>`).join('')}</div>`;
    this.box.querySelectorAll<HTMLElement>('[data-d]').forEach((b) => (b.onclick = () => { this.district = b.dataset.d!; this.journal(); }));
    this.box.querySelectorAll<HTMLElement>('[data-m]').forEach((b) => (b.onclick = () => this.h.open(b.dataset.m!)));
  }
  private all: Entry[] = [];
}
