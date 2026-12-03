// The developer inspector (open the Open World with ?inspect): aim the crosshair at a building and press I (or tap
// INSPECT; tap the panel to close it) to see what the map knows about it: its OSM id and original tags, the category and confidence from the
// registry (registry.ts) and why, the district and facade area it's styled by, and which site kit dressed it and what
// that kit generated. Generated pieces are listed as generated: they are never real-world data.
import * as THREE from 'three';
import type { RealData } from './real';
import { CONF, catOf, confOf, loadRegistryTags } from './registry';
import { KIT_NAMES, KIT_PIECES, type SiteKits } from './sitekits';
import { groundY } from './terrain';
import { BRAND_NAMES, brandOf, openAt, realBrandOf } from './brands';
import { streetClock } from './traffic';

export interface InspectSource {
  D: RealData; sites: SiteKits; taken: (bi: number) => string | null; areaAt: (x: number, z: number) => { district: string; area: string };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const inside = (p: number[], x: number, z: number) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) c = !c; return c; };

export function makeInspector(src: InspectSource, camera: THREE.Camera, scene: THREE.Scene) {
  const { D } = src;
  // the outlines in 50 m cells
  const CELL = 50, grid = new Map<number, number[]>(), gk = (a: number, b: number) => a * 100003 + b;
  D.buildings.forEach((b, bi) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < b.p.length; k += 2) { x0 = Math.min(x0, b.p[k]); x1 = Math.max(x1, b.p[k]); z0 = Math.min(z0, b.p[k + 1]); z1 = Math.max(z1, b.p[k + 1]); }
    for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let c = Math.floor(z0 / CELL); c <= Math.floor(z1 / CELL); c++) { const k = gk(a, c); (grid.get(k) ?? grid.set(k, []).get(k)!).push(bi); }
  });
  // the first building the view ray meets (walking along it half a meter at a time)
  const ray = new THREE.Raycaster();
  function pick(): number {
    ray.setFromCamera(new THREE.Vector2(0, 0), camera as THREE.PerspectiveCamera);
    const o = ray.ray.origin, d = ray.ray.direction;
    for (let t = 1; t < 300; t += 0.5) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, g = groundY(x, z);
      if (y < g - 0.5) break;
      for (const bi of grid.get(gk(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
        const b = D.buildings[bi]; if (y > g + Math.max(b.h, b.t ?? 0) + 1.2) continue;
        if (inside(b.p, x, z)) return bi;
      }
    }
    return -1;
  }

  // ---- the page bits
  const css = 'position:fixed;z-index:60;font:12px/1.35 ui-monospace,Menlo,monospace;color:#f4f0e4;';
  const cross = document.createElement('div');
  cross.style.cssText = css + 'left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border:2px solid #ffd860;border-radius:50%;pointer-events:none;box-shadow:0 0 0 1px #000;';
  const btn = document.createElement('button');
  btn.textContent = 'INSPECT (I)';
  btn.style.cssText = css + 'right:10px;top:10px;padding:6px 10px;background:#1e2c50;border:1px solid #ffd860;border-radius:6px;font-weight:bold;';
  const panel = document.createElement('div');
  panel.style.cssText = css + 'right:10px;top:46px;width:min(420px,46vw);max-height:78vh;overflow:auto;background:rgba(14,16,22,0.92);border:1px solid #555;border-radius:8px;padding:10px;display:none;';
  document.body.append(cross, btn, panel);

  let mark: THREE.LineSegments | null = null;
  function highlight(bi: number) {
    if (mark) { scene.remove(mark); mark.geometry.dispose(); mark = null; }
    if (bi < 0) return;
    const b = D.buildings[bi], h = Math.max(b.h, 1), pts: number[] = [], n = b.p.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = b.p[i * 2], az = b.p[i * 2 + 1], ex = b.p[j * 2], ez = b.p[j * 2 + 1], ga = groundY(ax, az), ge = groundY(ex, ez);
      pts.push(ax, ga + 0.1, az, ex, ge + 0.1, ez, ax, ga + h, az, ex, ge + h, ez, ax, ga, az, ax, ga + h, az);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    mark = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ffd860', depthTest: false }));
    mark.renderOrder = 10; scene.add(mark);
  }

  // the brand bible entry: all of it fictional design (Jack's sheet), never real-world data
  function bibleRows(bi: number, row: (k: string, v: string) => string) {
    const b = brandOf(D, bi); if (!b) return '';
    const h = streetClock.hour, open = openAt(b, h), hh = (v: number) => { const x = ((v % 24) + 24) % 24, m = Math.round((x % 1) * 60); return `${Math.floor(x)}:${String(m).padStart(2, '0')}`; };
    const sw = b.pal.map((c) => `<span title="${esc(c)}" style="display:inline-block;width:14px;height:14px;margin-right:3px;vertical-align:middle;border:1px solid #555;background:${esc(c)}"></span>`).join('');
    const line = (k: string, v: string) => (v ? row(k, esc(v)) : '');
    return row('Brand bible', `<span style="color:#ff9ad0">fictional design (${esc(b.status || 'Concept')}), not verified</span>`) +
      row('Palette', `${sw} <span style="color:#888">${esc(b.palette)}</span>`) +
      line('Logo', b.logo) + line('Exterior', b.exterior) + line('Night', b.night) + line('Roadside', b.roadside) +
      row('Slogan', `<i>${esc(b.slogan)}</i>`) +
      row('Hours', `${b.hours ? `${hh(b.hours[0])} to ${hh(b.hours[1])}` : 'open 24 hours'}${b.days === 'wk' ? ', closed weekends' : ''} <span style="color:${open ? '#7ae08a' : '#ff7a6a'}">(${open ? 'open' : 'closed'} at game time ${hh(h)})</span><br><span style="color:#888">${esc(b.hours_npc)}</span>`) +
      line('Uniforms', b.uniforms) + line('Vehicles', b.vehicles) + line('Products', b.products) + line('Gameplay', b.gameplay) + line('Radio spot', b.radio);
  }

  async function show(bi: number) {
    highlight(bi);
    panel.style.display = 'block';
    if (bi < 0) { panel.innerHTML = '<b>No building under the crosshair.</b>'; return; }
    const b = D.buildings[bi], reg = D.reg;
    let cx = 0, cz = 0; for (let k = 0; k < b.p.length; k += 2) { cx += b.p[k]; cz += b.p[k + 1]; } cx /= b.p.length / 2; cz /= b.p.length / 2;
    const ar = src.areaAt(cx, cz), kit = src.sites.kitOf(bi), hero = src.taken(bi), conf = confOf(reg, bi);
    const confC = ['#ff7a6a', '#ffb030', '#9ad0ff', '#7ae08a'][conf];
    const row = (k: string, v: string) => `<tr><td style="color:#9aa;padding-right:8px;vertical-align:top">${k}</td><td>${v}</td></tr>`;
    const head = `<div style="font-size:14px;font-weight:bold;margin-bottom:6px">${esc(b.n ?? 'Building')} <span style="color:#888">#${bi}</span></div>`;
    let html = head + '<table>' +
      row('Category', `<b>${esc(catOf(reg, bi))}</b>`) +
      row('Confidence', `<b style="color:${confC}">${CONF[conf]}</b>`) +
      row('District', `${esc(ar.district)} <span style="color:#888">(facade area: ${esc(ar.area)})</span>`) +
      row('Height', `${b.h.toFixed(1)} m`) +
      (realBrandOf(D, bi) ? row('Brand', `${esc(BRAND_NAMES[realBrandOf(D, bi)] ?? 'no game name yet (sign shows a trade word)')} <span style="color:#888">(OSM: ${esc(realBrandOf(D, bi))})</span>`) : '') +
      row('Site kit', hero ? `<span style="color:#ffd860">none: ${esc(hero)} (kept as built)</span>` : kit ? `${KIT_NAMES[kit]}` : '<span style="color:#888">none (district facade only)</span>');
    html += bibleRows(bi, row);
    if (kit && !hero) html += row('Kit placed', `<span style="color:#ffb030">${esc(src.sites.generated(bi).join(', ') || 'nothing (no room)')}</span><br><span style="color:#888">Generated to suit the category, not real-world data. Kit can add: ${esc(KIT_PIECES[kit])}</span>`);
    html += '</table><div id="insp-tags" style="margin-top:8px;color:#888">Loading the OSM record…</div>';
    panel.innerHTML = html;
    const tags = await loadRegistryTags();
    const el = panel.querySelector('#insp-tags'); if (!el) return;
    if (!tags) { el.textContent = 'registry-tags.json is missing: run tools/mound/osm_registry.py'; return; }
    const id = tags.id[bi], t = tags.tags[bi] ?? {}, pois = tags.pois[String(bi)] ?? [];
    const link = id ? `<a style="color:#9ad0ff" target="_blank" rel="noopener" href="https://www.openstreetmap.org/${id[0] === 'w' ? 'way' : 'relation'}/${id.slice(1)}">${id[0] === 'w' ? 'way' : 'relation'} ${id.slice(1)}</a>` : '<span style="color:#ff7a6a">no OSM outline matched</span>';
    let s = '<table>' + row('OSM', link) + row('Why', esc(tags.why[bi] ?? '')) + '</table>';
    const keys = Object.keys(t).sort();
    s += `<div style="margin-top:6px;color:#9aa">Original tags (${keys.length})</div><table>` + keys.map((k) => row(esc(k), esc(t[k]))).join('') + '</table>';
    for (const q of pois) s += `<div style="margin-top:6px;color:#9aa">POI inside: <a style="color:#9ad0ff" target="_blank" rel="noopener" href="https://www.openstreetmap.org/node/${q.id.slice(1)}">node ${q.id.slice(1)}</a></div><table>` + Object.keys(q).filter((k) => k !== 'id').sort().map((k) => row(esc(k), esc(q[k]))).join('') + '</table>';
    s += '<div style="margin-top:8px;color:#666">Map data © OpenStreetMap contributors (ODbL)</div>';
    el.innerHTML = s;
    el.setAttribute('style', 'margin-top:8px');
  }

  const go = () => void show(pick());
  panel.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).tagName === 'A') return; e.stopPropagation(); panel.style.display = 'none'; highlight(-1); });
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); go(); });
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === 'i' || e.key === 'I') go();
  });
  return { pick, show };
}
