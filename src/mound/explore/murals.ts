// MEMPHIS MURAL MAP: the real murals of Memphis, each at its real spot, credited to its artist and to the site that
// lists it (the Downtown Memphis Commission's mural guide and the Memphis Art Project at Rhodes College). Spots and
// credits come from tools/explore/murals/murals.txt through tools/explore/murals.py (muralspots.ts; inventory in
// docs/murals-inventory.md, artist list in docs/mural-credits-and-permissions.md). Walk up to one to view it: the
// first look pays and adds it to the MURAL MAP album.
//
// Cheap on phones: every wall is one of three instanced bodies, and every painted face is one merged mesh on one
// shared atlas (our stand-in painting with the title and artist). A real photo (muralart.ts) loads only for the
// mural Mane is standing near, at most a few at a time, and is dropped again when he walks off.
import * as THREE from 'three';
import { surfaceY } from '../terrain';
import type { Entry } from './registry';
import { MURAL_SPOTS } from './muralspots';
import { MURAL_ART, PULLED, muralPhoto } from './muralart';

// Shelved (Dec 2026): Jack wants the murals in only once each wall can show the real artwork. Until then the whole
// system is off in the game (no walls, album, menu button, map filter, stats line or completion share); `?murals`
// turns it on to preview. To bring it back for everyone, set this to true.
export const MURALS_ON = typeof location !== 'undefined' && new URLSearchParams(location.search).has('murals');

export const MURAL_CASH = 75;
export const MURAL_ALL = 2500; // every mural seen
export const DM_URL = 'https://downtownmemphis.com/explore/arts-and-culture/murals';
export const maUrl = (slug: string) => `https://www.memphisart.org/artwork/${slug}/`;
export const KINDS = { wall: 'MURAL', box: 'PAINTED BOX', sign: 'MURAL' } as const;
export type Kind = keyof typeof KINDS;

export const MURALS: Entry[] = MURAL_SPOTS.filter(([id]) => MURALS_ON && !PULLED.has(id)).map(([id, title, artists, year, x, z, district, kind, check, dm, ma, where]) => ({
  id, cat: 'mural', name: title, x, z, district, asset: `mural:${kind}`, radius: 3.5, collect: 'interact', reward: { cash: MURAL_CASH },
  respawn: 'never', status: 'live',
  sources: [...(dm ? [{ org: 'Downtown Memphis Commission', url: DM_URL, status: (check ? 'needs-check' : 'verified') as 'needs-check' | 'verified' }] : []),
    ...(ma ? [{ org: 'Memphis Art Project', url: maUrl(ma), status: (check ? 'needs-check' : 'verified') as 'needs-check' | 'verified' }] : [])],
  meta: { artists, year, kind, where, ma, dm, check },
}));

// how big each kind's painted face is (meters) and where its middle sits
const FACE: Record<Kind, { w: number; h: number; y: number; z: number }> = {
  wall: { w: 5, h: 2.5, y: 1.6, z: 0.16 },
  box: { w: 0.86, h: 1.4, y: 1.0, z: 0.31 },
  sign: { w: 1.4, h: 0.7, y: 1.95, z: 0.035 },
};

// ---------- the stand-in painting: bold shapes in Memphis colors, the title across it, the artist along the bottom
const PALETTES = [['#f5c542', '#e8473b', '#1d3c78', '#2ab3a6', '#fff4dc'], ['#ff7a3d', '#6a2c91', '#ffd23f', '#1b998b', '#f7f7ff'],
  ['#e63946', '#1d3557', '#a8dadc', '#f1faee', '#ffb703'], ['#3a86ff', '#ff006e', '#fb5607', '#ffbe0b', '#14213d'],
  ['#2d6a4f', '#95d5b2', '#ffd166', '#ef476f', '#073b4c'], ['#7b2cbf', '#5ce1e6', '#ff9f1c', '#2ec4b6', '#1a1a2e']];
function rnd(seed: string) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; }
export function paintMural(g: CanvasRenderingContext2D, ox: number, oy: number, w: number, h: number, e: Entry) {
  const r = rnd(e.id + e.name), pal = PALETTES[Math.floor(r() * PALETTES.length)], c = () => pal[Math.floor(r() * pal.length)];
  g.save(); g.beginPath(); g.rect(ox, oy, w, h); g.clip();
  g.fillStyle = c(); g.fillRect(ox, oy, w, h);
  const style = Math.floor(r() * 4);
  for (let i = 0; i < 9; i++) {
    g.fillStyle = c(); g.strokeStyle = c(); g.lineWidth = 4 + r() * 10;
    const x = ox + r() * w, y = oy + r() * h, s = (0.15 + r() * 0.45) * h;
    if (style === 0) { g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill(); } // dots
    else if (style === 1) { g.save(); g.translate(x, y); g.rotate(r() * Math.PI); g.fillRect(-w, -s / 4, w * 2, s / 2); g.restore(); } // bands
    else if (style === 2) { g.beginPath(); g.moveTo(ox, y); for (let k = 0; k <= 8; k++) g.lineTo(ox + (k * w) / 8, y + (k % 2 ? -s / 3 : s / 3)); g.stroke(); } // zigzags
    else { g.beginPath(); g.moveTo(ox + w / 2, oy + h); const a = r() * Math.PI, b = a + 0.25; g.lineTo(ox + w / 2 + Math.cos(a) * w, oy + h - Math.sin(a) * w); g.lineTo(ox + w / 2 + Math.cos(b) * w, oy + h - Math.sin(b) * w); g.fill(); } // sunburst
  }
  // the title, big, outlined like a sign painter would
  const t = e.name.replace(/^"|"$/g, '').toUpperCase(), fs = Math.min(h * 0.34, (w * 1.7) / Math.max(6, t.length));
  g.font = `900 ${fs}px "Arial Black", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = fs * 0.22; g.strokeStyle = '#111'; g.strokeText(t, ox + w / 2, oy + h * 0.45, w * 0.94);
  g.fillStyle = '#fff'; g.fillText(t, ox + w / 2, oy + h * 0.45, w * 0.94);
  const by = String(e.meta?.artists || '');
  if (by) {
    g.font = `700 ${Math.max(9, h * 0.1)}px system-ui, sans-serif`; g.textAlign = 'left';
    const tag = `by ${by}`, tw = Math.min(w - 8, g.measureText(tag).width);
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(ox + 3, oy + h * 0.82, tw + 8, h * 0.15);
    g.fillStyle = '#fff'; g.fillText(tag, ox + 7, oy + h * 0.9, w - 16);
  }
  g.restore();
}

const TW = 256, TH = 128, COLS = 8;
type Spot = { e: Entry; x: number; z: number; yaw: number };
export class MuralField {
  readonly root = new THREE.Group();
  private photos = new Map<string, { mesh: THREE.Mesh | null; gone: boolean }>();
  private loader = new THREE.TextureLoader();
  constructor(private spots: Spot[]) {
    this.root.userData.abs = true; // placed at true height here; the per-frame lift leaves it alone
    // one atlas: a 256 x 128 tile per mural
    const rows = Math.max(1, Math.ceil(spots.length / COLS));
    const cv = document.createElement('canvas'); cv.width = TW * COLS; cv.height = TH * rows;
    const g = cv.getContext('2d')!;
    spots.forEach((s, i) => paintMural(g, (i % COLS) * TW, Math.floor(i / COLS) * TH, TW, TH, s.e));
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    // the painted faces: one merged mesh
    const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    spots.forEach((s, i) => {
      const f = FACE[(s.e.meta!.kind as Kind) ?? 'wall'], y0 = surfaceY(s.x, s.z), cs = Math.cos(s.yaw), sn = Math.sin(s.yaw);
      // a box is taller than wide: it shows the middle of its tile
      const u0 = (i % COLS) / COLS, v0 = 1 - (Math.floor(i / COLS) + 1) / rows, du = 1 / COLS, dv = 1 / rows;
      const cut = s.e.meta!.kind === 'box' ? 0.32 : 0;
      const b = pos.length / 3;
      for (const [lx, ly, uu, vv] of [[-f.w / 2, -f.h / 2, u0 + du * cut, v0], [f.w / 2, -f.h / 2, u0 + du * (1 - cut), v0], [f.w / 2, f.h / 2, u0 + du * (1 - cut), v0 + dv], [-f.w / 2, f.h / 2, u0 + du * cut, v0 + dv]]) {
        v.set(lx * cs + f.z * sn, y0 + f.y + ly, -lx * sn + f.z * cs); v.x += s.x; v.z += s.z;
        pos.push(v.x, v.y, v.z); uv.push(uu, vv); n.set(sn, 0, cs); nor.push(n.x, n.y, n.z);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx); geo.computeBoundingSphere();
    const faces = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 }));
    faces.receiveShadow = true;
    this.root.add(faces);
    // the bodies: a brick wall, a phone box, a sign on a post
    const brick = new THREE.MeshStandardMaterial({ color: '#8a4b38', roughness: 0.95 });
    const metal = new THREE.MeshStandardMaterial({ color: '#3b4048', roughness: 0.6, metalness: 0.4 });
    const bodies: [Kind, THREE.BufferGeometry, THREE.Material][] = [
      ['wall', new THREE.BoxGeometry(5.4, 3.0, 0.3).translate(0, 1.5, 0), brick],
      ['wall', new THREE.BoxGeometry(5.6, 0.14, 0.4).translate(0, 3.05, 0), new THREE.MeshStandardMaterial({ color: '#b9b2a4', roughness: 0.9 })],
      ['box', new THREE.BoxGeometry(1.0, 2.0, 0.6).translate(0, 1.0, 0), metal],
      ['sign', new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8).translate(0, 1.15, 0), metal],
      ['sign', new THREE.BoxGeometry(1.5, 0.8, 0.06).translate(0, 1.95, 0), metal],
    ];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    for (const [kind, g2, mat] of bodies) {
      const mine = spots.filter((s) => s.e.meta!.kind === kind);
      if (!mine.length) continue;
      const im = new THREE.InstancedMesh(g2, mat, mine.length);
      mine.forEach((s, i) => { p.set(s.x, surfaceY(s.x, s.z), s.z); q.setFromAxisAngle(up, s.yaw); im.setMatrixAt(i, m.compose(p, q, one)); });
      im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere();
      this.root.add(im);
    }
  }
  // a stand-in painting as a picture for the mural's page, painted again on its own (on phones the atlas's canvas is
  // let go once it's on the GPU)
  tile(i: number) {
    const c = document.createElement('canvas'); c.width = TW * 2; c.height = TH * 2;
    paintMural(c.getContext('2d')!, 0, 0, TW * 2, TH * 2, this.spots[i].e);
    return c.toDataURL('image/jpeg', 0.85);
  }
  // real photos: on the face of the murals within reach, dropped once Mane is well away
  update(x: number, z: number) {
    for (const s of this.spots) {
      if (!MURAL_ART[s.e.id]) continue;
      const d2 = (s.x - x) ** 2 + (s.z - z) ** 2, have = this.photos.get(s.e.id);
      if (!have && d2 < 45 * 45 && this.photos.size < 4) this.load(s);
      else if (have && d2 > 80 * 80) this.drop(s.e.id);
    }
  }
  private load(s: Spot) {
    const rec = { mesh: null as THREE.Mesh | null, gone: false };
    this.photos.set(s.e.id, rec);
    this.loader.load(muralPhoto(s.e.id), (t) => {
      if (rec.gone) { t.dispose(); return; }
      t.colorSpace = THREE.SRGBColorSpace;
      const f = FACE[(s.e.meta!.kind as Kind) ?? 'wall'], img = t.image as { width: number; height: number };
      const k = Math.min(f.w / img.width, f.h / img.height), w = img.width * k, h = img.height * k;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -4 }));
      const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw), z0 = f.z + 0.005;
      mesh.position.set(s.x + z0 * sn, surfaceY(s.x, s.z) + f.y, s.z + z0 * cs); mesh.rotation.y = s.yaw;
      rec.mesh = mesh; this.root.add(mesh);
    }, undefined, () => { /* no photo file yet: the stand-in stays */ });
  }
  private drop(id: string) {
    const rec = this.photos.get(id)!; rec.gone = true; this.photos.delete(id);
    if (rec.mesh) { this.root.remove(rec.mesh); (rec.mesh.material as THREE.MeshStandardMaterial).map?.dispose(); (rec.mesh.material as THREE.Material).dispose(); rec.mesh.geometry.dispose(); }
  }
}

export interface MuralHost {
  seen(): Set<string>;
  open(id: string): void;
  tile(id: string): string;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
// the mural's page (walk up and VIEW) and the MURAL MAP album in the pause menu: plain DOM in #exBox
export class MuralUI {
  private district = '';
  private all: Entry[] = [];
  constructor(private box: HTMLElement, private h: MuralHost) {}
  static credits(e: Entry) {
    const m = e.meta!, out: string[] = [];
    if (m.dm) out.push(`<a href="${DM_URL}" target="_blank" rel="noopener">downtownmemphis.com</a> (Downtown Memphis Commission mural guide)`);
    if (m.ma) out.push(`<a href="${maUrl(String(m.ma))}" target="_blank" rel="noopener">memphisart.org</a> (Memphis Art Project, Rhodes College)`);
    return out.join(' · ');
  }
  mural(e: Entry, fresh: boolean) {
    const m = e.meta!, real = MURAL_ART[e.id];
    const see = m.ma ? maUrl(String(m.ma)) : DM_URL;
    const pic = real ? `<img class="muImg" src="${muralPhoto(e.id)}" alt="${esc(e.name)}"><p class="exSrc">${esc(real.photo)}</p>`
      : `<img class="muImg" src="${this.h.tile(e.id)}" alt=""><p class="exSrc">Our stand-in painting. <a href="${see}" target="_blank" rel="noopener">See the real mural</a>.</p>`;
    this.box.innerHTML = `<div class="exHead"><b>${KINDS[(m.kind as Kind) ?? 'wall']}</b><span>${esc(e.district)}</span></div>
      <div class="exMarker"><h3>${esc(e.name)}</h3>
      <p class="muBy">${m.artists ? `by <b>${esc(String(m.artists))}</b>` : 'Artist not named by the listing sites'}${m.year ? ` · ${esc(String(m.year))}` : ''}</p>
      ${pic}
      ${m.where ? `<p class="exMeta">${esc(String(m.where))}</p>` : ''}
      <p class="exSrc">Listed by ${MuralUI.credits(e)}${m.check ? ' (spot placed from the address; still being checked)' : ''}</p>
      ${fresh ? `<p class="exMsg">FIRST LOOK · +$${MURAL_CASH} · ADDED TO YOUR MURAL MAP</p>` : ''}
      <button class="exBtn" data-j="1">MURAL MAP</button> <button class="exBtn" data-a="1">ARTISTS</button></div>`;
    (this.box.querySelector('[data-j]') as HTMLElement).onclick = () => this.album();
    (this.box.querySelector('[data-a]') as HTMLElement).onclick = () => this.artists();
  }
  album(all: Entry[] = this.all) {
    this.all = all;
    const seen = this.h.seen(), by = new Map<string, Entry[]>();
    for (const e of all) (by.get(e.district) ?? by.set(e.district, []).get(e.district)!).push(e);
    const ds = [...by.keys()].sort();
    if (!this.district || !by.has(this.district)) this.district = ds[0];
    const rows = by.get(this.district)!.slice().sort((a, b) => a.name.localeCompare(b.name));
    const n = all.filter((e) => seen.has(e.id)).length;
    this.box.innerHTML = `<div class="exHead"><b>MEMPHIS MURAL MAP</b><span>${n}/${all.length} MURALS SEEN</span><button class="exBtn" data-a="1">ARTISTS</button></div>
      <div class="exChips">${ds.map((d) => { const k = by.get(d)!.filter((e) => seen.has(e.id)).length; return `<button data-d="${esc(d)}" class="exChip${d === this.district ? ' on' : ''}">${esc(d)} ${k}/${by.get(d)!.length}</button>`; }).join('')}</div>
      <div class="exRows">${rows.map((e) => seen.has(e.id) ? `<button class="exRow" data-m="${e.id}"><span>${esc(e.name)}</span><small>${esc(String(e.meta!.artists || 'artist not named'))}</small></button>` : `<div class="exRow"><span>? ? ?</span><small>not seen yet</small></div>`).join('')}</div>
      <p class="exFoot">Murals, titles and artists from the Downtown Memphis Commission (<a href="${DM_URL}" target="_blank" rel="noopener">downtownmemphis.com</a>) and the Memphis Art Project at Rhodes College (<a href="https://www.memphisart.org" target="_blank" rel="noopener">memphisart.org</a>). Every mural belongs to its artist.</p>`;
    this.box.querySelectorAll<HTMLElement>('[data-d]').forEach((b) => (b.onclick = () => { this.district = b.dataset.d!; this.album(); }));
    this.box.querySelectorAll<HTMLElement>('[data-m]').forEach((b) => (b.onclick = () => this.h.open(b.dataset.m!)));
    (this.box.querySelector('[data-a]') as HTMLElement).onclick = () => this.artists();
  }
  // every artist in the city, seen or not: the credits are never locked
  artists() {
    const by = new Map<string, string[]>();
    for (const e of this.all.length ? this.all : MURALS) { const a = String(e.meta!.artists || ''); if (a) (by.get(a) ?? by.set(a, []).get(a)!).push(e.name); }
    const names = [...by.keys()].sort((a, b) => a.localeCompare(b));
    this.box.innerHTML = `<div class="exHead"><b>THE ARTISTS</b><span>${names.length} CREDITS</span><button class="exBtn" data-j="1">MURAL MAP</button></div>
      <div class="exRows">${names.map((a) => `<div class="exRow"><span>${esc(a)}</span><small>${by.get(a)!.map(esc).join(' · ')}</small></div>`).join('')}</div>
      <p class="exFoot">Listings: Downtown Memphis Commission (<a href="${DM_URL}" target="_blank" rel="noopener">downtownmemphis.com</a>) and the Memphis Art Project at Rhodes College (<a href="https://www.memphisart.org" target="_blank" rel="noopener">memphisart.org</a>). Some murals' artists aren't named by either site; they're on the map all the same.</p>`;
    (this.box.querySelector('[data-j]') as HTMLElement).onclick = () => this.album();
  }
}
