// The CLIP IT screens (mound.html #bClip, #clipNote, #clipBox): the "CLIP SAVED · REVIEW" note, and the review screen
// with the preview, the trim bar, SHARE / SAVE / DISCARD and the clip settings. The recording itself is clips.ts.
import { asFile, Baker, clipName, download, shareFile, TAG, type Clip, type ClipPrefs } from './clips';
import { track } from './analytics';

const $ = (id: string) => document.getElementById(id)!;
const MIN = 2000; // the shortest trim, ms
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const mmss = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export interface ClipHost {
  baker: Baker;
  prefs: ClipPrefs;
  type: string;
  bps: () => number;
  keep: () => number; // the trim a new clip starts with, ms
  setPrefs: (p: ClipPrefs) => void; // saved, and the recorder told
  onOpen: () => void; // pause the game
  onClose: () => void;
  toast: (big: string, small?: string, ms?: number) => void;
  phone: boolean;
}

export class ClipUI {
  clip: Clip | null = null;
  open = false;
  private from = 0;
  private to = 0;
  private baked: { key: string; blob: Blob; url: string } | null = null;
  private baking = false;
  private bakerFor: Clip | null = null;
  private pending: '' | 'share' | 'save' = '';
  private rebakeT = 0;
  private noteT = 0;
  private noteAt = -1e9;
  private box = $('clipBox');
  private vid = $('clipVid') as HTMLVideoElement;
  private stage = $('clipStage');
  private win = $('clipWin');
  private head = $('clipHead');
  private track = $('clipTrack');

  constructor(private h: ClipHost) {
    this.stage.appendChild(h.baker.canvas);
    h.baker.setMax(h.phone ? 960 : 1280);
    this.vid.playsInline = true; this.vid.loop = true;
    // the note sits over the game: on a touch screen it answers the touch itself (the game's touch handling can
    // swallow the click a tap would make)
    const press = (id: string, fn: () => void) => {
      const el = $(id);
      el.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
      el.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }, { passive: false });
    };
    press('clipReview', () => this.review());
    press('clipX', () => this.hideNote());
    $('clipShare').addEventListener('click', () => this.share());
    $('clipSave').addEventListener('click', () => this.save());
    $('clipDiscard').addEventListener('click', () => this.discard());
    $('clipBack').addEventListener('click', () => this.close());
    $('clipAuto').addEventListener('click', () => { this.h.prefs.auto = !this.h.prefs.auto; this.h.setPrefs(this.h.prefs); this.labels(); });
    $('clipHq').addEventListener('click', () => { this.h.prefs.hq = !this.h.prefs.hq; this.h.setPrefs(this.h.prefs); this.labels(); });
    window.addEventListener('keydown', (e) => { if (this.open && (e.key === 'Escape' || e.key === 'Backspace')) { e.preventDefault(); e.stopImmediatePropagation(); this.close(); } }, true);
    this.trimDrag();
    this.labels();
  }

  // ---------- a new clip: keep it and say so (the game carries on)
  kept(clip: Clip) {
    this.forget();
    this.clip = clip; this.from = this.to = 0;
    const why = clip.why ? `${clip.why} · ` : '';
    $('clipNoteT').textContent = `${why}CLIP SAVED`;
    const n = $('clipNote'); n.style.display = 'flex';
    this.noteAt = performance.now();
    clearTimeout(this.noteT); this.noteT = window.setTimeout(() => this.hideNote(), 6500);
  }
  hideNote() { $('clipNote').style.display = 'none'; clearTimeout(this.noteT); this.noteAt = -1e9; }
  // the note's still up: a second press of CLIP IT opens the review instead of clipping again
  get noteUp() { return performance.now() - this.noteAt < 6500; }

  // drop the clip and anything made from it
  private forget() {
    this.h.baker.use(null); this.bakerFor = null;
    if (this.baked) URL.revokeObjectURL(this.baked.url);
    this.baked = null; this.pending = ''; this.baking = false;
    this.vid.pause(); this.vid.removeAttribute('src'); this.vid.load();
    this.clip = null;
  }

  // ---------- the review screen
  review() {
    this.hideNote();
    this.open = true;
    this.h.onOpen();
    this.box.style.display = 'flex';
    this.labels();
    const c = this.clip;
    this.box.classList.toggle('empty', !c);
    if (!c) { $('clipInfo').textContent = `NO CLIP YET. ${this.h.phone ? 'TAP CLIP IT' : 'PRESS V (OR CLICK CLIP IT)'} TO KEEP THE LAST FEW SECONDS. STUNT JUMPS, BIG CRASHES AND LOSING THE PATROL CLIP THEMSELVES.`; return; }
    this.fit();
    if (this.bakerFor !== c) { this.h.baker.use(c); this.bakerFor = c; }
    if (!this.to) { this.to = c.ms; this.from = Math.max(0, c.ms - this.h.keep()); }
    this.drawTrim();
    if (this.baked && this.baked.key === this.key()) this.showVideo();
    else this.bake();
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.h.baker.cancel(); this.baking = false; this.pending = '';
    this.vid.pause();
    this.box.style.display = 'none';
    this.h.onClose();
  }
  private discard() {
    if (!this.clip) { this.close(); return; }
    this.forget(); this.from = this.to = 0;
    this.close();
    this.h.toast('CLIP DISCARDED', '', 1200);
  }

  private key() { return `${this.clip?.at}:${Math.round(this.from)}-${Math.round(this.to)}`; }
  private showVideo() {
    if (!this.baked) return;
    this.stage.classList.add('done');
    if (this.vid.src !== this.baked.url) this.vid.src = this.baked.url;
    this.vid.currentTime = 0;
    void this.vid.play().catch(() => { this.vid.muted = true; void this.vid.play().catch(() => {}); });
    this.busy('');
    this.buttons();
  }
  // the stage takes the clip's own shape (a phone's screen is wider than 16:9), the trim bar its width
  private fit() {
    const c = this.h.baker.canvas;
    if (c.width > 0 && c.height > 0) this.stage.style.setProperty('--ar', `${c.width} / ${c.height}`);
    this.track.style.width = `${this.stage.offsetWidth}px`;
  }
  private busy(text: string) { const b = $('clipBusy'); b.textContent = text; b.style.display = text ? 'block' : 'none'; }

  private async bake() {
    const c = this.clip; if (!c) return;
    const key = this.key();
    this.stage.classList.remove('done'); this.vid.pause();
    this.baking = true; this.buttons();
    this.busy('MAKING YOUR CLIP...');
    const blob = await this.h.baker.bake(this.from, this.to, this.h.type, this.h.bps(), (k) => {
      if (k < 0.05) this.fit();
      this.busy(`MAKING YOUR CLIP ${Math.round(k * 100)}%`);
      this.head.style.left = `${((this.from + k * (this.to - this.from)) / c.ms) * 100}%`;
    });
    if (key !== this.key() || this.clip !== c || !this.open) return; // trimmed again, closed, or a new clip
    this.baking = false;
    if (!blob) { this.busy('COULD NOT MAKE THE CLIP. TRY A SHORTER TRIM.'); this.buttons(); return; }
    if (this.baked) URL.revokeObjectURL(this.baked.url);
    this.baked = { key, blob, url: URL.createObjectURL(blob) };
    this.showVideo();
    if (this.pending === 'save') { this.pending = ''; this.save(); }
  }
  private buttons() {
    const ready = !!this.baked && this.baked.key === this.key() && !this.baking;
    const s = $('clipShare');
    s.textContent = this.pending === 'share' && ready ? 'TAP TO SHARE' : 'SHARE';
    s.classList.toggle('ready', this.pending === 'share' && ready);
    $('clipSave').textContent = this.pending === 'save' && !ready ? 'SAVING...' : 'SAVE';
  }
  private labels() {
    $('clipAuto').textContent = `AUTO CLIPS: ${this.h.prefs.auto ? 'ON' : 'OFF'}`;
    $('clipHq').textContent = `QUALITY: ${this.h.prefs.hq ? 'HIGH' : 'LOW'}`;
  }

  // ---------- SHARE / SAVE
  private ready() { return this.baked && this.baked.key === this.key() && !this.baking ? this.baked.blob : null; }
  private async share() {
    const blob = this.ready();
    // the phone wants a fresh tap to open the share sheet, so a clip still being made asks for one more tap when done
    if (!blob) { this.pending = 'share'; this.buttons(); if (!this.baking) void this.bake(); return; }
    this.pending = ''; this.buttons();
    const name = clipName(blob.type, this.clip?.at);
    const r = await shareFile(asFile(blob, name));
    track('clip_shared', { how: r === 'no' ? 'download' : r });
    if (r === 'no') { download(blob, name); this.h.toast('CLIP DOWNLOADED', `POST IT WITH ${TAG}`, 2600); }
  }
  private save() {
    const blob = this.ready();
    if (!blob) { this.pending = 'save'; this.buttons(); if (!this.baking) void this.bake(); return; }
    this.pending = ''; this.buttons();
    const name = clipName(blob.type, this.clip?.at);
    // on an iPhone the share sheet is how a video gets into Photos ("Save Video")
    if (isIOS) { track('clip_saved'); void shareFile(asFile(blob, name)).then((r) => { if (r === 'no') download(blob, name); }); return; }
    download(blob, name); track('clip_saved');
    this.h.toast('CLIP SAVED', 'IT\'S IN YOUR DOWNLOADS', 1800);
  }

  // ---------- the trim bar: drag either end (or the middle to slide it); a still of that moment shows while dragging
  private drawTrim() {
    const c = this.clip; if (!c) return;
    const L = (this.from / c.ms) * 100, W = ((this.to - this.from) / c.ms) * 100;
    this.win.style.left = `${L}%`; this.win.style.width = `${W}%`;
    $('clipInfo').textContent = `${mmss(this.from)} – ${mmss(this.to)} · ${Math.round((this.to - this.from) / 1000)} S${c.why ? ` · ${c.why}` : ''}`;
  }
  private trimDrag() {
    let mode: '' | 'l' | 'r' | 'm' = '', x0 = 0, f0 = 0, t0 = 0, lastStill = 0;
    const down = (e: PointerEvent) => {
      const c = this.clip; if (!c) return;
      const t = e.target as HTMLElement;
      mode = t.classList.contains('l') ? 'l' : t.classList.contains('r') ? 'r' : t.closest('#clipWin') ? 'm' : '';
      if (!mode) {
        // a tap on the bar outside the window: move the nearer end there
        const r = this.track.getBoundingClientRect(), at = ((e.clientX - r.left) / r.width) * c.ms;
        mode = Math.abs(at - this.from) < Math.abs(at - this.to) ? 'l' : 'r';
      }
      x0 = e.clientX; f0 = this.from; t0 = this.to;
      this.track.setPointerCapture(e.pointerId);
      this.h.baker.cancel(); this.baking = false; this.stage.classList.remove('done'); this.vid.pause(); clearTimeout(this.rebakeT);
      this.busy(''); move(e);
      e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      const c = this.clip; if (!mode || !c) return;
      const r = this.track.getBoundingClientRect();
      const d = ((e.clientX - x0) / r.width) * c.ms, at = ((e.clientX - r.left) / r.width) * c.ms;
      if (mode === 'l') this.from = Math.max(0, Math.min(this.to - MIN, e.type === 'pointerdown' && e.target === this.track ? at : f0 + d));
      else if (mode === 'r') this.to = Math.min(c.ms, Math.max(this.from + MIN, e.type === 'pointerdown' && e.target === this.track ? at : t0 + d));
      else { const len = t0 - f0, f = Math.max(0, Math.min(c.ms - len, f0 + d)); this.from = f; this.to = f + len; }
      this.drawTrim();
      const now = performance.now();
      if (now - lastStill > 120) { lastStill = now; const t = mode === 'r' ? this.to - 1 : this.from; this.head.style.left = `${(t / c.ms) * 100}%`; void this.h.baker.still(t); }
      this.buttons();
    };
    const up = () => {
      if (!mode) return; mode = '';
      // let go: make the clip for the new trim after a moment (in case they grab it again)
      this.rebakeT = window.setTimeout(() => { if (this.open) void this.bake(); }, 450);
    };
    this.track.addEventListener('pointerdown', down);
    this.track.addEventListener('pointermove', move);
    this.track.addEventListener('pointerup', up); this.track.addEventListener('pointercancel', up);
    // the playhead follows the finished video
    this.vid.addEventListener('timeupdate', () => { const c = this.clip; if (c && this.baked) this.head.style.left = `${((this.from + this.vid.currentTime * 1000) / c.ms) * 100}%`; });
  }
}
