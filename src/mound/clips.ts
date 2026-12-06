// CLIP IT: a dashcam for the open world. The game canvas (and the game's own sound, radio included) is recorded all
// the time in short back-to-back pieces; we keep the last finished piece plus the one being recorded, so a clip is
// always the last LEN..2*LEN seconds. CLIP IT (button, V key, hold SELECT on a controller) or a big moment (stunt jump,
// big crash, losing the patrol) keeps them. The review screen trims it and "bakes" the final video: the kept pieces
// are played through a 2D canvas with the MEMPHYS Water mark and #LegendOfMEMPHYS drawn on, recorded again, and that
// file is what SHARE (the phone's share sheet: Instagram, TikTok, Messages...) and SAVE (a download) hand over.
// No social logins: the share sheet posts with the player's own apps.

const PREF_KEY = 'memphys-mane:v1:clips';
export const TAG = '#LegendOfMEMPHYS';
// burned into the bottom right of every clip, and in the share text (Jack, 6 Dec 2026)
export const PLAY_LINE = ['Play free online at', 'memphyswater.com'];

export interface Seg { blob: Blob; ms: number }
export interface Clip { segs: Seg[]; ms: number; type: string; why: string; at: number }
export interface ClipPrefs { auto: boolean; hq: boolean }

// mp4 first (Safari on iPhone records only that, newer Chrome too; it's what Instagram and TikTok want), else webm
const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4;codecs=avc1.42E01E,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export function pickType() {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
  return TYPES.find((t) => { try { return MediaRecorder.isTypeSupported(t); } catch { return false; } }) ?? '';
}
const ext = (type: string) => (type.includes('mp4') ? 'mp4' : 'webm');
const bare = (type: string) => type.split(';')[0] || 'video/webm';

export function loadPrefs(phone: boolean): ClipPrefs {
  try { const v = JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); return { auto: v.auto !== false, hq: typeof v.hq === 'boolean' ? v.hq : !phone }; } catch { return { auto: true, hq: !phone }; }
}
export function savePrefs(p: ClipPrefs) { try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch { /* fine */ } }

// how the recording is set up: phones keep shorter pieces at a lower bitrate (memory and heat), and LOW quality
// drops the bitrate and frame rate again
export function setup(phone: boolean, hq: boolean) {
  return {
    len: phone ? 10000 : 15000, // one piece; a clip is 1-2 pieces long
    keep: phone ? 15000 : 20000, // the trim the review screen starts with: the last this many ms
    fps: phone && !hq ? 24 : 30,
    bps: phone ? (hq ? 3_000_000 : 1_500_000) : hq ? 6_000_000 : 3_000_000,
    out: phone ? 960 : 1280, // the baked video's longer side, at most
  };
}

interface Live { rec: MediaRecorder; chunks: Blob[]; ms: number; since: number; done: Promise<Blob>; w: number; h: number }

// the rolling recorder
export class ClipRecorder {
  readonly type = pickType();
  private vstream: MediaStream | null = null;
  private cur: Live | null = null;
  private prev: Seg | null = null;
  private paused = false;
  private cfg: ReturnType<typeof setup>;
  private failed = false;
  private errors = 0; // recorders that broke: after a few, CLIP IT gives up for this session
  constructor(private canvas: HTMLCanvasElement, private audio: () => MediaStream | null, private phone: boolean, hq: boolean) {
    this.cfg = setup(phone, hq);
  }
  get ok() { return !!this.type && !this.failed && this.errors < 4 && typeof (this.canvas as HTMLCanvasElement & { captureStream?: unknown }).captureStream === 'function'; }
  get settings() { return this.cfg; }
  // seconds of game kept right now
  get have() { return ((this.prev?.ms ?? 0) + (this.cur?.ms ?? 0)) / 1000; }
  quality(hq: boolean) { this.cfg = setup(this.phone, hq); this.vstream?.getTracks().forEach((t) => t.stop()); this.vstream = null; this.drop(); }

  private begin() {
    if (!this.ok) return;
    try {
      if (!this.vstream) this.vstream = this.canvas.captureStream(this.cfg.fps);
      const a = this.audio();
      const s = new MediaStream([...this.vstream.getVideoTracks(), ...(a ? a.getAudioTracks() : [])]);
      const rec = new MediaRecorder(s, { mimeType: this.type, videoBitsPerSecond: this.cfg.bps, audioBitsPerSecond: 96_000 });
      const chunks: Blob[] = [];
      const done = new Promise<Blob>((res) => {
        rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = () => res(new Blob(chunks, { type: rec.mimeType || this.type }));
      });
      // a recorder that breaks (the phone ran short, say) is dropped; the next frame starts a fresh one
      rec.onerror = () => { if (this.cur?.rec === rec) { this.cur = null; this.errors++; } };
      rec.start(1000);
      this.cur = { rec, chunks, ms: 0, since: performance.now(), done, w: this.canvas.width, h: this.canvas.height };
      if (this.paused) rec.pause();
    } catch (e) { console.warn('clips', e); this.failed = true; this.cur = null; }
  }
  private async finish(l: Live): Promise<Seg | null> {
    try { if (l.rec.state !== 'inactive') l.rec.stop(); } catch { return null; }
    const blob = await l.done;
    return blob.size ? { blob, ms: l.ms } : null;
  }
  private drop() { const c = this.cur; this.cur = null; this.prev = null; if (c) void this.finish(c); }

  // once a frame. off: the game is paused (menus, the review screen, the page hidden): nothing is recorded
  tick(off: boolean) {
    if (!this.ok) return;
    const now = performance.now();
    if (!this.cur) { if (off) return; this.paused = false; this.begin(); return; }
    const c = this.cur;
    if (off !== this.paused) {
      this.paused = off;
      try { if (off) { c.ms += now - c.since; c.rec.pause(); } else { c.since = now; c.rec.resume(); } } catch { /* fine */ }
      return;
    }
    if (off) return;
    c.ms += now - c.since; c.since = now;
    // a piece is long enough: it becomes the kept one and a fresh piece starts straight after. The canvas changing
    // size (the phone turned, the game dropping its resolution) ends a piece too: a video can't change size midway
    if (c.ms >= this.cfg.len || c.w !== this.canvas.width || c.h !== this.canvas.height) {
      this.cur = null; this.begin();
      void this.finish(c).then((s) => { if (s) this.prev = s; });
    }
  }

  // keep what we have as a clip (the recording carries on in a fresh piece)
  async take(why: string): Promise<Clip | null> {
    const c = this.cur, p = this.prev;
    if (!c) return null;
    const now = performance.now();
    if (!this.paused) c.ms += now - c.since;
    this.cur = null; this.begin();
    const s = await this.finish(c);
    const segs = [p, s].filter((x): x is Seg => !!x && x.ms > 200);
    // the piece just finished is the history for the next clip
    if (s) this.prev = s;
    if (!segs.length) return null;
    return { segs, ms: segs.reduce((a, x) => a + x.ms, 0), type: this.type, why, at: Date.now() };
  }
}

// ---------- the mark burned into every shared clip
const logo = new Image();
logo.src = 'assets/art/logo.png';
export function drawMark(g: CanvasRenderingContext2D, w: number, h: number) {
  const s = Math.min(w, h * 1.78) / 1280 * 1.15;
  g.save();
  // top left: the game's logo
  if (logo.complete && logo.naturalWidth) {
    const lw = 210 * s, lh = lw * (logo.naturalHeight / logo.naturalWidth);
    g.globalAlpha = 0.92; g.drawImage(logo, 22 * s, 18 * s, lw, lh); g.globalAlpha = 1;
  }
  // top right: a MEMPHYS WATER pill with a drop (Jack's mockup, 6 Dec 2026)
  const pad = 22 * s, ph = 46 * s;
  g.font = `900 ${26 * s}px "Arial Black", Impact, ui-sans-serif, sans-serif`;
  const word = 'MEMPHYS WATER', tw = g.measureText(word).width;
  const pw = tw + 70 * s, px = w - pad - pw, py = 22 * s;
  g.fillStyle = 'rgba(7,10,28,0.78)'; g.strokeStyle = '#f5c542'; g.lineWidth = 3 * s;
  g.beginPath(); g.roundRect(px, py, pw, ph, ph / 2); g.fill(); g.stroke();
  // the drop
  const dx = px + 28 * s, dy = py + ph / 2 + 4 * s, dr = 10 * s;
  g.fillStyle = '#5ce1ff';
  g.beginPath(); g.moveTo(dx, dy - dr * 2.1); g.bezierCurveTo(dx + dr * 0.4, dy - dr * 1.2, dx + dr, dy - dr * 0.5, dx + dr, dy); g.arc(dx, dy, dr, 0, Math.PI); g.bezierCurveTo(dx - dr, dy - dr * 0.5, dx - dr * 0.4, dy - dr * 1.2, dx, dy - dr * 2.1); g.fill();
  g.fillStyle = '#fff1a8'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(word, px + 48 * s, py + ph / 2 + 2 * s);
  // bottom right: where to play it, so a clip brings people to the game
  g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const rx = w - pad - 6 * s, line = (t: string, size: number, y: number) => {
    g.font = `italic 800 ${size * s}px "Segoe UI", "Helvetica Neue", Arial, ui-sans-serif, sans-serif`;
    g.lineWidth = 5 * s; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.strokeText(t, rx, y);
    g.fillStyle = '#ffffff'; g.fillText(t, rx, y);
  };
  line(PLAY_LINE[0], 27, h - pad - 40 * s);
  line(PLAY_LINE[1], 30, h - pad - 6 * s);
  g.restore();
}

// where a moment of the clip (ms from its start) sits: which piece, and how far into it
function locate(clip: Clip, t: number) {
  let o = 0;
  for (let i = 0; i < clip.segs.length; i++) { const m = clip.segs[i].ms; if (t < o + m || i === clip.segs.length - 1) return { i, local: Math.max(0, Math.min(m, t - o)) / 1000, start: o }; o += m; }
  return { i: 0, local: 0, start: 0 };
}

const wait = (el: HTMLElement, ev: string, ms = 4000) => new Promise<boolean>((res) => {
  const t = setTimeout(() => { el.removeEventListener(ev, on); res(false); }, ms);
  const on = () => { clearTimeout(t); el.removeEventListener(ev, on); res(true); };
  el.addEventListener(ev, on);
});

// ---------- baking: play the trimmed pieces through a canvas with the mark on, and record that
export class Baker {
  readonly v = document.createElement('video');
  readonly canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  private gain: GainNode | null = null; // the video's sound, once it's routed through the game's audio
  private loaded = -1;
  private url = '';
  private clip: Clip | null = null;
  private job = 0;
  constructor(private audioCtx: () => AudioContext | null, private speakers: () => AudioNode | null) {
    this.v.playsInline = true; this.v.setAttribute('playsinline', ''); this.v.preload = 'auto'; this.v.crossOrigin = 'anonymous';
  }
  use(clip: Clip | null) { this.cancel(); this.clip = clip; this.loaded = -1; if (this.url) URL.revokeObjectURL(this.url); this.url = ''; this.v.removeAttribute('src'); this.v.load(); }
  cancel() { this.job++; this.v.pause(); }

  private async load(i: number) {
    if (!this.clip) return false;
    if (this.loaded === i) return true;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(this.clip.segs[i].blob);
    this.v.src = this.url; this.loaded = i;
    if (this.v.readyState < 1 && !(await wait(this.v, 'loadedmetadata'))) return false;
    // recorded webm has no length written in: seeking far once makes the browser find it
    if (!isFinite(this.v.duration)) { this.v.currentTime = 1e6; await wait(this.v, 'durationchange', 1500); }
    if (!this.locked) this.size(out(this.v.videoWidth || 1280, this.v.videoHeight || 720, this.max));
    return true;
  }
  private max = 1280;
  private locked = false; // while baking the output size stays put (pieces can differ in size; each is scaled to fit)
  setMax(n: number) { this.max = n; }
  private size([w, h]: [number, number]) { if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } }
  private seek(t: number) { const d = this.v.duration; this.v.currentTime = Math.max(0, isFinite(d) ? Math.min(t, d - 0.05) : t); return wait(this.v, 'seeked', 2500); }
  private paint() { const { width: w, height: h } = this.canvas; this.g.drawImage(this.v, 0, 0, w, h); drawMark(this.g, w, h); }

  // one still frame at t ms (dragging the trim handles)
  async still(t: number) {
    if (!this.clip) return;
    const id = ++this.job, at = locate(this.clip, t);
    this.v.pause();
    if (!(await this.load(at.i)) || id !== this.job) return;
    await this.seek(at.local);
    if (id === this.job) this.paint();
  }

  // the final video for [from, to] ms; progress 0..1 as it goes. Plays out loud through the game's sound (it doubles as
  // the preview). null if it was cancelled or failed.
  async bake(from: number, to: number, type: string, bps: number, progress: (k: number) => void): Promise<Blob | null> {
    const clip = this.clip; if (!clip) return null;
    const id = ++this.job;
    const ctx = this.audioCtx();
    let dest: MediaStreamAudioDestinationNode | null = null;
    if (ctx) {
      try {
        if (!this.gain) { const src = ctx.createMediaElementSource(this.v); this.gain = ctx.createGain(); src.connect(this.gain); const sp = this.speakers(); if (sp) this.gain.connect(sp); }
        dest = ctx.createMediaStreamDestination(); this.gain.connect(dest);
      } catch (e) { console.warn('clip audio', e); dest = null; }
    }
    const a = locate(clip, from);
    this.locked = false;
    if (!(await this.load(a.i))) return null;
    this.locked = true;
    const vs = this.canvas.captureStream(30);
    const stream = new MediaStream([...vs.getVideoTracks(), ...(dest ? dest.stream.getAudioTracks() : [])]);
    let rec: MediaRecorder;
    try { rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bps, audioBitsPerSecond: 128_000 }); } catch { this.locked = false; return null; }
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise<void>((res) => { rec.onstop = () => res(); });
    const cleanup = () => { try { if (dest) this.gain?.disconnect(dest); } catch { /* fine */ } vs.getTracks().forEach((t) => t.stop()); };
    let started = false, ok = true;
    for (let i = a.i; i < clip.segs.length && ok; i++) {
      const segStart = clip.segs.slice(0, i).reduce((s, x) => s + x.ms, 0);
      if (segStart >= to) break;
      if (!(await this.load(i)) || id !== this.job) { ok = false; break; }
      const t0 = Math.max(0, from - segStart) / 1000, t1 = Math.min(clip.segs[i].ms, to - segStart) / 1000;
      await this.seek(t0);
      if (id !== this.job) { ok = false; break; }
      this.paint();
      if (!started) { rec.start(500); started = true; } else rec.resume();
      try { await this.v.play(); } catch { this.v.muted = true; try { await this.v.play(); } catch { ok = false; break; } }
      // draw every frame until this piece's part is done
      await new Promise<void>((res) => {
        const tick = () => {
          if (id !== this.job) { res(); return; }
          this.paint();
          const t = this.v.currentTime;
          progress(Math.min(1, (segStart + t * 1000 - from) / (to - from)));
          if (t >= t1 - 0.02 || this.v.ended) { res(); return; }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      this.v.pause(); this.v.muted = false;
      if (id !== this.job) { ok = false; break; }
      try { rec.pause(); } catch { /* fine */ }
    }
    if (started) { try { rec.stop(); } catch { /* fine */ } await stopped; }
    this.locked = false;
    cleanup();
    if (!ok || id !== this.job || !chunks.length) return null;
    progress(1);
    return new Blob(chunks, { type: rec.mimeType || type });
  }
}
function out(w: number, h: number, max: number): [number, number] {
  const k = Math.min(1, max / Math.max(w, h));
  return [Math.round((w * k) / 2) * 2, Math.round((h * k) / 2) * 2];
}

export function clipName(type: string, at = Date.now()) {
  const d = new Date(at), p = (n: number) => String(n).padStart(2, '0');
  return `memphys-mane-clip-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.${ext(type)}`;
}
export function asFile(blob: Blob, name: string) { return new File([blob], name, { type: bare(blob.type) }); }
// the phone's share sheet when it can take a video file; false = it can't (the caller downloads instead)
export async function shareFile(file: File): Promise<'shared' | 'cancelled' | 'no'> {
  const n = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (!n.share || !n.canShare || !n.canShare({ files: [file] })) return 'no';
  try { await n.share({ files: [file], title: 'Legend of MEMPHYS', text: `${PLAY_LINE.join(' ')} ${TAG}` }); return 'shared'; }
  catch (e) { return (e as Error)?.name === 'AbortError' ? 'cancelled' : 'no'; }
}
export function download(blob: Blob, name: string) {
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
