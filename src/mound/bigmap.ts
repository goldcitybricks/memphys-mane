// The full-city map in the pause menu: every street with its name, the neighborhoods, and where everything is.
// Drag to move around, pinch or scroll (or + and -) to zoom, tap to drop a waypoint (tap it again to clear it).
import { BOUNDS, LANDMARKS, ROADS, RAIL_Z, roadRect } from './layout';
import { MAP_SCALE } from './world';

export interface MapIcon { x: number; z: number; color: string; letter: string; r?: number; ring?: string }
export interface MapNote { x: number; z: number; text: string }
export interface MapState { you: { x: number; z: number; yaw: number }; icons: MapIcon[]; waypoint: { x: number; z: number } | null; notes?: MapNote[] }

const ZONES: [string, number, number][] = [
  ['ORANGE MOUND', 330, 235], ['THE FAIRGROUNDS', -20, 70], ['COOPER-YOUNG', -320, 110], ['OVERTON SQUARE', -250, -250],
  ['OVERTON PARK', -320, -318], ['MIDTOWN', -290, -100], ['MIDTOWN', 260, -190], ['THE TRACKS', 260, -46],
];
const PLACES: [string, keyof typeof LANDMARKS][] = [['MOUND HIGH', 'moundHigh'], ['COMMUNITY CENTER', 'moundPark'], ['FEED MILL', 'mill'], ['COLISEUM', 'fairNorth'], ['NEW HOPE', 'church']];

export class BigMap {
  private g: CanvasRenderingContext2D;
  zoom = 1;
  cx = (BOUNDS.x0 + BOUNDS.x1) / 2;
  cz = (BOUNDS.z0 + BOUNDS.z1) / 2;
  private drag: { id: number; x: number; y: number; moved: number } | null = null;
  private pinch: { d: number; z: number } | null = null;
  private pts = new Map<number, { x: number; y: number }>();
  state: MapState | null = null;
  // the real map: its own neighborhoods and street names (x, z, angle) instead of the old map's
  // zones: [name, x, z, tier] (tier 1: a neighborhood shown only zoomed in); wide: broad names shown only zoomed out;
  // places: landmarks shown zoomed in
  real: { zones: [string, number, number, number?][]; wide?: [string, number, number][]; places?: [string, number, number][]; streets: [string, number, number, number, number][] } | null = null;
  // hitNote: the index of the pinned note you tapped, or -1
  onTap: (x: number, z: number, hitWaypoint: boolean, hitNote: number) => void = () => {};

  constructor(private canvas: HTMLCanvasElement, private base: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault(); canvas.setPointerCapture(e.pointerId);
      this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pts.size === 1) this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
      else if (this.pts.size === 2) { const [a, b] = [...this.pts.values()]; this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.zoom }; if (this.drag) this.drag.moved = 99; }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.pts.has(e.pointerId)) return;
      this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pinch && this.pts.size >= 2) { const [a, b] = [...this.pts.values()]; this.setZoom(this.pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(10, this.pinch.d)); return; }
      const d = this.drag; if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
      const s = this.scale() / (window.devicePixelRatio || 1);
      this.cx -= dx / s; this.cz -= dy / s; this.clamp(); this.draw();
    });
    const up = (e: PointerEvent) => {
      if (!this.pts.has(e.pointerId)) return;
      this.pts.delete(e.pointerId);
      const d = this.drag;
      if (d && d.id === e.pointerId && d.moved < 8 && !this.pinch) this.tap(e);
      if (this.pts.size < 2) this.pinch = null;
      if (!this.pts.size) this.drag = null;
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.setZoom(this.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2)); }, { passive: false });
  }

  setZoom(z: number) { this.zoom = Math.max(1, Math.min(5, z)); this.clamp(); this.draw(); }
  center(x: number, z: number) { this.cx = x; this.cz = z; this.clamp(); }

  // pixels per meter at the current zoom (zoom 1 shows the whole city)
  private scale() {
    const W = this.canvas.width, H = this.canvas.height;
    return Math.min(W / (BOUNDS.x1 - BOUNDS.x0), H / (BOUNDS.z1 - BOUNDS.z0)) * this.zoom;
  }
  private clamp() {
    const s = this.scale(), hw = this.canvas.width / s / 2, hh = this.canvas.height / s / 2;
    const mx = (BOUNDS.x0 + BOUNDS.x1) / 2, mz = (BOUNDS.z0 + BOUNDS.z1) / 2;
    this.cx = hw * 2 >= BOUNDS.x1 - BOUNDS.x0 ? mx : Math.max(BOUNDS.x0 + hw, Math.min(BOUNDS.x1 - hw, this.cx));
    this.cz = hh * 2 >= BOUNDS.z1 - BOUNDS.z0 ? mz : Math.max(BOUNDS.z0 + hh, Math.min(BOUNDS.z1 - hh, this.cz));
  }
  private toWorld(px: number, py: number) {
    const s = this.scale();
    return { x: this.cx + (px - this.canvas.width / 2) / s, z: this.cz + (py - this.canvas.height / 2) / s };
  }
  private tap(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect(), k = this.canvas.width / r.width;
    const px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k;
    const w = this.toWorld(px, py);
    const wp = this.state?.waypoint;
    const hit = !!wp && Math.hypot(wp.x - w.x, wp.z - w.z) * this.scale() < 22 * k;
    let note = -1, nd = 20 * k;
    (this.state?.notes ?? []).forEach((n, i) => { const d = Math.hypot(n.x - w.x, n.z - w.z) * this.scale(); if (d < nd) { nd = d; note = i; } });
    if (w.x < BOUNDS.x0 || w.x > BOUNDS.x1 || w.z < BOUNDS.z0 || w.z > BOUNDS.z1) return;
    this.onTap(w.x, w.z, hit, note);
  }

  // size the canvas to its box (sharp on retina) and draw
  fit() {
    const r = this.canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(50, Math.round(r.width * dpr)), H = Math.max(50, Math.round(r.height * dpr));
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.clamp(); this.draw();
  }

  draw() {
    const g = this.g, W = this.canvas.width, H = this.canvas.height, s = this.scale();
    const dpr = W / Math.max(1, this.canvas.getBoundingClientRect().width);
    const X = (x: number) => (x - this.cx) * s + W / 2, Z = (z: number) => (z - this.cz) * s + H / 2;
    g.fillStyle = '#121a10'; g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true;
    g.drawImage(this.base, X(BOUNDS.x0), Z(BOUNDS.z0), (BOUNDS.x1 - BOUNDS.x0) * s, (BOUNDS.z1 - BOUNDS.z0) * s);
    void MAP_SCALE;
    const font = (px: number, italic = false) => `${italic ? 'italic ' : ''}800 ${Math.round(px * dpr)}px ui-monospace, Menlo, Consolas, monospace`;
    if (this.real) {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.font = font(Math.max(7, Math.min(12, s * 6 / dpr)));
      for (const [name, x, z, ang, len] of this.real.streets) {
        if (len * s < 60 * dpr || name.length * 6 * dpr > len * s) continue;
        const px = X(x), py = Z(z); if (px < -100 || py < -20 || px > W + 100 || py > H + 20) continue;
        let a = ang; if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
        g.save(); g.translate(px, py); g.rotate(a); g.fillStyle = '#2a2a34'; g.fillText(name, 0, 0.5); g.restore();
      }
      g.font = font(Math.max(11, Math.min(26, s * 40 / dpr)), true);
      const near = this.zoom >= 1.8;
      const label = (name: string, x: number, z: number) => { g.lineWidth = 4 * dpr; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.strokeText(name, X(x), Z(z)); g.fillStyle = 'rgba(255,241,168,0.9)'; g.fillText(name, X(x), Z(z)); };
      for (const [name, x, z, tier] of this.real.zones) if (near || !tier) label(name, x, z);
      if (!near) for (const [name, x, z] of this.real.wide ?? []) label(name, x, z);
      if (this.zoom >= 2.2 && this.real.places) {
        g.font = font(Math.max(8, Math.min(13, s * 7 / dpr)));
        for (const [name, x, z] of this.real.places) { g.lineWidth = 3 * dpr; g.strokeStyle = '#000'; g.strokeText(name, X(x), Z(z)); g.fillStyle = '#d8f0c8'; g.fillText(name, X(x), Z(z)); }
      }
      g.font = font(9); g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillText('© OpenStreetMap contributors', 8 * dpr, H - 10 * dpr); g.textAlign = 'center';
    }
    if (!this.real) {
    // the tracks get ties
    g.strokeStyle = '#8a7a66'; g.lineWidth = Math.max(1, s * 2);
    g.setLineDash([Math.max(2, s * 3), Math.max(2, s * 3)]);
    g.beginPath(); g.moveTo(X(BOUNDS.x0), Z(RAIL_Z)); g.lineTo(X(BOUNDS.x1), Z(RAIL_Z)); g.stroke(); g.setLineDash([]);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    // neighborhoods
    g.font = font(Math.max(11, Math.min(26, s * 14 / dpr)), true);
    for (const [name, x, z] of ZONES) { g.lineWidth = 4 * dpr; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.strokeText(name, X(x), Z(z)); g.fillStyle = 'rgba(255,241,168,0.85)'; g.fillText(name, X(x), Z(z)); }
    // places
    g.font = font(Math.max(8, Math.min(13, s * 7 / dpr)));
    for (const [name, k] of PLACES) { const q = LANDMARKS[k]; const x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2; g.lineWidth = 3 * dpr; g.strokeStyle = '#000'; g.strokeText(name, X(x), Z(z)); g.fillStyle = '#d8f0c8'; g.fillText(name, X(x), Z(z)); }
    // street names along the streets
    g.font = font(Math.max(7, Math.min(12, s * 6 / dpr)));
    for (const r of ROADS) {
      const q = roadRect(r);
      const len = (r.b - r.a) * s;
      if (len < 120 * dpr) continue;
      const reps = Math.max(1, Math.floor(len / (420 * dpr)));
      for (let i = 0; i < reps; i++) {
        const t = r.a + ((i + 0.5) / reps) * (r.b - r.a) + (r.axis === 'x' ? 30 : 22);
        const x = r.axis === 'x' ? t : (q.x0 + q.x1) / 2, z = r.axis === 'x' ? (q.z0 + q.z1) / 2 : t;
        g.save(); g.translate(X(x), Z(z)); if (r.axis === 'z') g.rotate(-Math.PI / 2);
        g.fillStyle = '#3a3a44'; g.fillText(r.name, 0, 0.5);
        g.restore();
      }
    }
    }
    const st = this.state;
    if (!st) return;
    // icons
    for (const ic of st.icons) {
      const x = X(ic.x), y = Z(ic.z), r = (ic.r ?? 7) * dpr;
      if (x < -r || y < -r || x > W + r || y > H + r) continue;
      g.fillStyle = ic.color; g.strokeStyle = ic.ring ?? '#000'; g.lineWidth = 2 * dpr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
      if (ic.letter) { g.fillStyle = '#070a1c'; g.font = font(r / dpr * 1.25); g.fillText(ic.letter, x, y + dpr * 0.5); }
    }
    // your own notes: a pink flag with what you wrote
    for (const n of st.notes ?? []) {
      const x = X(n.x), y = Z(n.z);
      if (x < -200 || y < -40 || x > W + 200 || y > H + 40) continue;
      g.strokeStyle = '#000'; g.lineWidth = 2 * dpr;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 16 * dpr); g.stroke();
      g.fillStyle = '#ff8ad8'; g.beginPath(); g.moveTo(x, y - 16 * dpr); g.lineTo(x + 11 * dpr, y - 12 * dpr); g.lineTo(x, y - 8 * dpr); g.closePath(); g.fill(); g.stroke();
      if (n.text) {
        g.font = font(10); const tw = g.measureText(n.text).width;
        g.fillStyle = 'rgba(7,10,28,0.8)'; g.fillRect(x + 13 * dpr, y - 19 * dpr, tw + 8 * dpr, 14 * dpr);
        g.fillStyle = '#ffd0f0'; g.textAlign = 'left'; g.fillText(n.text, x + 17 * dpr, y - 12 * dpr + dpr * 0.5); g.textAlign = 'center';
      }
    }
    // waypoint: a gold pin
    if (st.waypoint) {
      const x = X(st.waypoint.x), y = Z(st.waypoint.z);
      g.fillStyle = '#fff1a8'; g.strokeStyle = '#000'; g.lineWidth = 2 * dpr;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7 * dpr, y - 14 * dpr); g.arc(x, y - 16 * dpr, 7.5 * dpr, Math.PI * 0.85, Math.PI * 0.15); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#d43a3a'; g.beginPath(); g.arc(x, y - 16 * dpr, 3 * dpr, 0, Math.PI * 2); g.fill();
    }
    // you: the arrow, with a halo so it's easy to find
    {
      const x = X(st.you.x), y = Z(st.you.z);
      g.fillStyle = 'rgba(255,241,168,0.25)'; g.beginPath(); g.arc(x, y, 14 * dpr, 0, Math.PI * 2); g.fill();
      g.save(); g.translate(x, y); g.rotate(Math.PI - st.you.yaw);
      g.fillStyle = '#fff1a8'; g.strokeStyle = '#000'; g.lineWidth = 2 * dpr;
      g.beginPath(); g.moveTo(0, -9 * dpr); g.lineTo(6.5 * dpr, 7 * dpr); g.lineTo(0, 3 * dpr); g.lineTo(-6.5 * dpr, 7 * dpr); g.closePath(); g.fill(); g.stroke();
      g.restore();
    }
    // north
    g.fillStyle = '#070a1c'; g.strokeStyle = '#f5c542'; g.lineWidth = 2 * dpr;
    g.beginPath(); g.arc(W - 22 * dpr, 22 * dpr, 13 * dpr, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#fff1a8'; g.font = font(13); g.fillText('N', W - 22 * dpr, 22.5 * dpr);
  }
}
