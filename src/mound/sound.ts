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
let squealN: { osc: OscillatorNode; lfo: OscillatorNode; noise: AudioBufferSourceNode; gain: GainNode; bp: BiquadFilterNode } | null = null;
let siren: { osc: OscillatorNode; lfo: OscillatorNode; gain: GainNode } | null = null;
let rainN: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let stepBuf: AudioBuffer | null = null;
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
  // a footstep: a short, soft thump of filtered noise (a sneaker on pavement). k 0..1 how hard, run: a heavier slap
  step(k: number, run = false) {
    if (!ctx || muted) return;
    if (!stepBuf) { const len = Math.floor(ctx.sampleRate * 0.08); stepBuf = ctx.createBuffer(1, len, ctx.sampleRate); const d = stepBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    const t = ctx.currentTime, src = ctx.createBufferSource(); src.buffer = stepBuf; src.playbackRate.value = (run ? 0.8 : 1) * (0.9 + Math.random() * 0.2);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = run ? 900 : 1300;
    const g = ctx.createGain(); g.gain.value = 0.03 + k * 0.05;
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  },
  // rain: filtered noise, looped
  rain(vol: number) {
    if (!ctx) return;
    if (vol > 0.02 && !rainN) {
      const len = ctx.sampleRate * 2, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.5;
      const gain = ctx.createGain(); gain.gain.value = 0;
      src.connect(f); f.connect(gain); gain.connect(master); src.start();
      rainN = { src, gain };
    }
    if (!rainN) return;
    if (vol <= 0.02) { rainN.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.5); const r = rainN; rainN = null; setTimeout(() => { try { r.src.stop(); } catch { /* done */ } }, 2500); return; }
    rainN.gain.gain.setTargetAtTime(vol * 0.12, ctx.currentTime, 0.5);
  },
  // the patrol's siren: a wail swept by a slow LFO, louder the closer they are (0 turns it off)
  siren(vol: number, fast = false) {
    if (!ctx) return;
    if (vol > 0.001 && !siren) {
      const osc = ctx.createOscillator(), lfo = ctx.createOscillator(), depth = ctx.createGain(), gain = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.value = 820; lfo.type = 'sine'; lfo.frequency.value = 0.35; depth.gain.value = 260; gain.gain.value = 0;
      lfo.connect(depth); depth.connect(osc.frequency); osc.connect(gain); gain.connect(master);
      osc.start(); lfo.start();
      siren = { osc, lfo, gain };
    }
    if (!siren) return;
    const t = ctx.currentTime;
    if (vol <= 0.001) { siren.gain.gain.setTargetAtTime(0, t, 0.2); const s = siren; siren = null; setTimeout(() => { try { s.osc.stop(); s.lfo.stop(); } catch { /* done */ } }, 900); return; }
    siren.lfo.frequency.setTargetAtTime(fast ? 2.6 : 0.35, t, 0.3);
    siren.gain.gain.setTargetAtTime(Math.min(0.06, vol * 0.06), t, 0.2);
  },
  // tires letting go: a screech (a wobbling tone plus a narrow band of noise), louder and higher the harder they
  // slide. 0 lets it die away
  squeal(vol: number, pitch = 1) {
    if (!ctx) return;
    if (vol > 0.01 && !squealN) {
      const len = ctx.sampleRate, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource(); noise.buffer = b; noise.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 9;
      const osc = ctx.createOscillator(); osc.type = 'triangle'; osc.frequency.value = 1150;
      const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = 11; depth.gain.value = 45; lfo.connect(depth); depth.connect(osc.frequency);
      const og = ctx.createGain(); og.gain.value = 0.35;
      const gain = ctx.createGain(); gain.gain.value = 0;
      noise.connect(bp); bp.connect(gain); osc.connect(og); og.connect(gain); gain.connect(master);
      noise.start(); osc.start(); lfo.start();
      squealN = { osc, lfo, noise, gain, bp };
    }
    if (!squealN) return;
    const t = ctx.currentTime;
    if (vol <= 0.01) { squealN.gain.gain.setTargetAtTime(0, t, 0.08); const q = squealN; squealN = null; setTimeout(() => { try { q.osc.stop(); q.lfo.stop(); q.noise.stop(); } catch { /* done */ } }, 600); return; }
    squealN.gain.gain.setTargetAtTime(Math.min(0.16, vol * 0.16), t, 0.05);
    squealN.osc.frequency.setTargetAtTime(1000 * pitch + vol * 250, t, 0.08);
    squealN.bp.frequency.setTargetAtTime(1500 * pitch + vol * 500, t, 0.08);
  },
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
