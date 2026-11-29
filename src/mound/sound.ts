// Sound for the free-roam level: the game's own SFX and music files, played with Web Audio, plus a little
// synthesized engine hum for Big Blue. Starts on the first tap or key (browsers require a gesture).

declare const __BUILD__: string;
const KEY = 'memphys-mane:v1:muted';

let ctx: AudioContext | null = null;
let master: GainNode;
let musicGain: GainNode;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
let musicSrc: AudioBufferSourceNode | null = null;
let musicKey = '';
let engine: { osc: OscillatorNode; osc2: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
let muted = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();

function url(name: string) { return `assets/audio/${name}.mp3?v=${__BUILD__}`; }

function load(name: string) {
  if (!ctx) return Promise.resolve(null);
  let p = buffers.get(name);
  if (!p) {
    const c = ctx;
    p = fetch(url(name)).then((r) => r.arrayBuffer()).then((b) => new Promise<AudioBuffer>((res, rej) => c.decodeAudioData(b, res, rej))).catch(() => null);
    buffers.set(name, p);
  }
  return p;
}

export const Sound = {
  get muted() { return muted; },
  unlock() {
    if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.35; musicGain.connect(master);
    for (const s of ['blip', 'select', 'sip', 'ding', 'horn', 'crash', 'jump', 'land', 'skid', 'boost', 'maneMode', 'bark', 'radio', 'eat', 'whiff', 'splash', 'spray', 'pour', 'burst', 'recalc', 'throw', 'tonk', 'clang', 'spin', 'ooh', 'hydrate']) void load(s);
  },
  toggleMute() {
    muted = !muted;
    try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* fine */ }
    if (ctx) master.gain.value = muted ? 0 : 1;
    return muted;
  },
  async sfx(name: string, volume = 0.6, rate = 1) {
    if (!ctx) return;
    const b = await load(name); if (!b || !ctx) return;
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
    const g = ctx.createGain(); g.gain.value = volume; s.connect(g); g.connect(master); s.start();
  },
  async music(name: string, volume = 0.35) {
    if (!ctx || musicKey === name) return;
    musicKey = name;
    musicSrc?.stop(); musicSrc = null;
    if (!name) return;
    const b = await load(name); if (!b || !ctx || musicKey !== name) return;
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(musicGain); s.start();
    musicGain.gain.value = volume;
    musicSrc = s;
  },
  musicVolume(v: number) { if (ctx) musicGain.gain.setTargetAtTime(v, ctx.currentTime, 0.3); },
  // Big Blue's engine: two detuned saws through a low-pass, pitch follows speed
  engine(on: boolean, speed01 = 0, throttle = 0) {
    if (!ctx) return;
    if (on && !engine) {
      const osc = ctx.createOscillator(), osc2 = ctx.createOscillator(), gain = ctx.createGain(), filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth'; osc2.type = 'square'; filter.type = 'lowpass'; filter.frequency.value = 380; gain.gain.value = 0;
      osc.connect(filter); osc2.connect(filter); filter.connect(gain); gain.connect(master);
      osc.start(); osc2.start();
      engine = { osc, osc2, gain, filter };
    }
    if (!engine) return;
    const t = ctx.currentTime;
    if (!on) { engine.gain.gain.setTargetAtTime(0, t, 0.1); const e = engine; engine = null; setTimeout(() => { try { e.osc.stop(); e.osc2.stop(); } catch { /* done */ } }, 400); return; }
    const f = 38 + speed01 * 70 + throttle * 10;
    engine.osc.frequency.setTargetAtTime(f, t, 0.08);
    engine.osc2.frequency.setTargetAtTime(f * 0.5 + 1.5, t, 0.08);
    engine.filter.frequency.setTargetAtTime(300 + speed01 * 500 + throttle * 200, t, 0.1);
    engine.gain.gain.setTargetAtTime(0.05 + throttle * 0.03, t, 0.1);
  },
};
