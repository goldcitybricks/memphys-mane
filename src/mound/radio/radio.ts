// Memphis Radio: the car radio in the open world. One <audio> element streams one file at a time (preload none, so a
// phone never holds a whole station in memory), routed through the game's master volume. Each station plays from its
// manifest (public/radio/<id>/manifest.json): songs, DJ drops between them, station IDs on tune-in, ad breaks, and on
// the talk stations talk segments. Anything with text but no recording yet is read by the browser's voice
// (RADIO.placeholderVoice). AUX plays the player's own files straight from their device (never uploaded). WEVL live is
// behind RADIO.wevl (off until WEVL says yes). How to add content: docs/radio.md.
// A song's file can also be a full https:// link (Jack's CDN). Those load with CORS so they go through the master
// volume like the rest; if the host doesn't allow that, the song plays on a plain second element instead (`bare`).
import { Sound } from '../sound';
import { BIBLE } from '../brands';
import { RADIO, dial, hostName, type Mood, type Station } from './stations';

declare const __BUILD__: string;

// one thing the station can play
export interface Item {
  file?: string; // relative to the station's folder (or ../../assets/... for a game track), or a full https:// link
  text?: string; // what it says: read aloud while there's no recording (and shown for talk)
  artist?: string; title?: string;
  tags?: string[]; // only plays when these hold: night, day, morning, rain, wanted, chase, sunday, afterheat, zone:BEALE STREET
  placeholder?: boolean; // a stand-in until the real song comes in (shown as such)
}
export interface Manifest { songs?: Item[]; ids?: Item[]; drops?: Item[]; ads?: Item[]; talk?: Item[] }
type Kind = 'song' | 'id' | 'drop' | 'ad' | 'talk';
interface Seg { kind: Kind; item: Item; url: string; bare?: boolean }

// what the world is doing, for tags and the "feels right" suggestion (main.ts fills it each frame)
export interface RadioWorld { zone: string; hour: number; rain: boolean; heat: number; afterHeat: boolean }

const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const inHours = (h: number, [a, b]: [number, number]) => (a <= b ? h >= a && h < b : h >= a || h < b);
const isSunday = () => new Date().getDay() === 0;
const crossOrigin = (u: string) => { try { return new URL(u, location.href).origin !== location.origin && !u.startsWith('blob:'); } catch { return false; } };
// hosts that answered without CORS this session: their songs go straight to the plain element
const noCors = new Set<string>();
const hostOf = (u: string) => { try { return new URL(u).host; } catch { return ''; } };

function holds(tags: string[] | undefined, w: RadioWorld) {
  for (const t of tags ?? []) {
    const ok = t === 'night' ? inHours(w.hour, [20, 5]) : t === 'day' ? inHours(w.hour, [7, 19]) : t === 'morning' ? inHours(w.hour, [5, 11])
      : t === 'rain' ? w.rain : t === 'wanted' ? w.heat >= 2 : t === 'chase' ? w.heat >= 3 : t === 'sunday' ? isSunday() : t === 'afterheat' ? w.afterHeat
      : t.startsWith('zone:') ? w.zone === t.slice(5).toUpperCase() : true;
    if (!ok) return false;
  }
  return true;
}
function moodHolds(m: Mood, w: RadioWorld) {
  return (!m.zones || m.zones.includes(w.zone)) && (!m.hours || inHours(w.hour, m.hours)) && (m.rain === undefined || m.rain === w.rain)
    && (!m.sunday || isSunday()) && (m.minHeat === undefined || w.heat >= m.minHeat) && (!m.afterHeat || w.afterHeat);
}

// the brand bible's radio spots, as placeholder ads until recorded ones come in
const BIBLE_ADS: Item[] = Object.values(BIBLE).filter((b) => b.radio).map((b) => ({ title: b.name, text: b.radio.replace(/^\[[^\]]*\]\s*/, '').replace(/[“”"]/g, '') }));

class Chan {
  man: Promise<Manifest> | null = null;
  order: number[] = []; pos = 0; sinceAd = 0; joined = false;
  bag = new Map<Kind, number[]>(); // shuffled bags so drops and ads don't repeat back to back
  constructor(public st: Station) {}
}

export class Radio {
  private chans = new Map<string, Chan>();
  private shared: Promise<Manifest> | null = null;
  private el = new Audio();
  private bare = new Audio(); // a remote song whose host doesn't send CORS: plays here, outside Web Audio
  private live: HTMLAudioElement | null = null;
  private gain: GainNode | null = null;
  private routed = false;
  private idx = 0;
  private cur: Seg | null = null;
  private token = 0; // bumps on every change, so a late load or a voice that ends after a retune is ignored
  private speaking = false;
  private fails = 0;
  private on = false; // in a car with the radio playing
  private held = false; // paused by the menu
  private world: RadioWorld = { zone: '', hour: 12, rain: false, heat: 0, afterHeat: false };
  private nudgeT = 0; private nudged = new Map<string, number>(); private suggest: Station | null = null;
  private hideT = 0; private nudgeUntil = 0;
  private aux: Item[] = []; private auxPos = 0;
  private picker: HTMLInputElement;
  private card: HTMLElement;
  private q = (c: string) => this.card.querySelector(c) as HTMLElement;

  constructor(card: HTMLElement) {
    this.el.preload = 'none';
    this.el.setAttribute('playsinline', '');
    this.el.addEventListener('ended', () => this.advance());
    this.el.addEventListener('error', () => this.failed(false));
    this.bare.preload = 'none';
    this.bare.setAttribute('playsinline', '');
    this.bare.addEventListener('ended', () => this.advance());
    this.bare.addEventListener('error', () => this.failed(true));
    this.card = card;
    card.innerHTML = '<div class="rf"></div><div class="rn"></div><div class="rh"></div><div class="rt"></div><div class="rx"></div><button class="rpick">PICK SONGS FROM THIS DEVICE</button>';
    this.picker = document.createElement('input');
    this.picker.type = 'file'; this.picker.accept = 'audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac'; this.picker.multiple = true; this.picker.style.display = 'none';
    document.body.appendChild(this.picker);
    this.picker.addEventListener('change', () => this.loadAux());
    this.q('.rpick').addEventListener('click', (e) => { e.stopPropagation(); this.pickAux(); });
    // tap the suggestion to tune to it
    this.q('.rx').addEventListener('click', (e) => { e.stopPropagation(); if (this.suggest) this.tune(dial().indexOf(this.suggest)); });
    // iPhones only let the page speak after a tap: say nothing on the first one so the placeholder voice works later
    const wake = () => { try { if (window.speechSynthesis && RADIO.placeholderVoice) speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch { /* no voice */ } window.removeEventListener('pointerdown', wake); };
    window.addEventListener('pointerdown', wake);
    const start = dial().findIndex((s) => s.id === 'mane-street');
    this.idx = Math.max(0, start);
  }

  // the element the current song is on
  private get out() { return this.cur?.bare ? this.bare : this.el; }
  get station() { return dial()[this.idx] ?? dial()[0]; }

  // ---------- the dial
  next() { this.tune(this.idx + 1); }
  prev() { this.tune(this.idx - 1); }
  tune(i: number) {
    const d = dial();
    this.idx = (i + d.length) % d.length;
    Sound.sfx('radio', 0.4);
    this.suggest = null;
    if (this.on) this.startStation();
    this.show(4200);
  }
  // getting in a car: the radio comes on where you left the dial (the same song, if you weren't gone long)
  enter() {
    this.on = true; this.held = false;
    const k = this.station.kind;
    if (this.cur?.kind === 'song' && this.cur.url && (k === 'music' || k === 'aux') && !this.out.ended) { this.route(); void this.out.play().catch(() => this.advance()); }
    else this.startStation();
    this.show(3200);
  }
  exit() { this.on = false; this.silence(false); this.card.classList.remove('on'); }
  pause(p: boolean) {
    if (!this.on || p === this.held) return;
    this.held = p;
    if (p) { this.el.pause(); this.bare.pause(); this.live?.pause(); if (this.speaking) { speechSynthesis.cancel(); this.speaking = false; } }
    else if (this.station.kind === 'live') this.playLive();
    else if (this.station.kind === 'off') return;
    else if (this.cur && this.out.src && !this.out.ended && this.cur.url) void this.out.play().catch(() => this.advance());
    else this.advance();
  }

  // ---------- AUX: the player's own files, played from their device
  pickAux() { this.picker.value = ''; this.picker.click(); }
  private loadAux() {
    const files = Array.from(this.picker.files ?? []).filter((f) => f.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name));
    if (!files.length) return;
    for (const a of this.aux) if (a.file?.startsWith('blob:')) URL.revokeObjectURL(a.file);
    this.aux = shuffle(files.map((f) => ({ file: URL.createObjectURL(f), title: f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' '), artist: 'YOUR MUSIC' })));
    this.auxPos = 0;
    const d = dial(), a = d.findIndex((s) => s.kind === 'aux');
    if (this.idx !== a) this.idx = a;
    if (this.on) this.startStation();
    this.show(3600);
  }

  // ---------- each frame
  step(dt: number, w: RadioWorld) {
    this.world = w;
    if (this.live) this.live.muted = Sound.muted;
    this.bare.muted = Sound.muted;
    if (this.speaking && Sound.muted) { speechSynthesis.cancel(); }
    if (!this.on || this.held) return;
    this.nudgeT -= dt;
    if (RADIO.nudge && this.nudgeT <= 0) { this.nudgeT = 2; this.nudgeCheck(); }
  }

  // ---------- the "feels right" suggestion
  private score(s: Station): [number, string] {
    let best = 0, label = '';
    for (const m of s.moods) if (m.weight > best && moodHolds(m, this.world)) { best = m.weight; label = m.label; }
    return [best, label];
  }
  private nudgeCheck() {
    const st = this.station;
    if (st.kind === 'off' || st.kind === 'aux') return; // you chose silence or your own music
    const [mine] = this.score(st);
    let top: Station | null = null, ts = 0, tl = '';
    for (const s of dial()) { if (s === st) continue; const [v, l] = this.score(s); if (v > ts) { top = s; ts = v; tl = l; } }
    if (!top || ts < 3 || ts <= mine) return;
    const key = `${top.id}|${tl}`, now = performance.now();
    if (now - (this.nudged.get(key) ?? -1e9) < 240000) return;
    this.nudged.set(key, now);
    this.suggest = top; this.nudgeUntil = now + 5200;
    this.render();
    const x = this.q('.rx');
    x.innerHTML = `&#9835; ${tl} &middot; FEELS LIKE <b style="color:${top.color}">${top.name} ${top.freq}</b><small>TAP HERE, OR CHANGE STATION</small>`;
    x.style.display = 'block';
    this.reveal(5200);
  }

  // ---------- playing
  private chanOf(s: Station) { let c = this.chans.get(s.id); if (!c) { c = new Chan(s); this.chans.set(s.id, c); } return c; }
  private manifest(c: Chan) {
    if (!c.man) {
      const base = new URL(`radio/${c.st.id}/manifest.json?v=${__BUILD__}`, location.href).href;
      c.man = fetch(base).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((m: Manifest) => {
        // file paths are relative to the station's folder
        const fix = (l?: Item[]) => (l ?? []).filter((x) => x && (x.file || x.text)).map((x) => ({ ...x, file: x.file ? new URL(x.file, base).href : undefined }));
        // placeholder songs bow out once the station has 3 real ones
        let songs = fix(m.songs);
        if (songs.filter((x) => !x.placeholder).length >= 3) songs = songs.filter((x) => !x.placeholder);
        const out: Manifest = { songs, ids: fix(m.ids), drops: fix(m.drops), ads: fix(m.ads), talk: fix(m.talk) };
        c.order = shuffle(out.songs!.map((_, i) => i));
        return out;
      });
    }
    return c.man;
  }
  private sharedAds() {
    if (!this.shared) {
      const base = new URL(`radio/_shared/manifest.json?v=${__BUILD__}`, location.href).href;
      this.shared = fetch(base).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((m: Manifest) => ({ ads: (m.ads ?? []).filter((x) => x && (x.file || x.text)).map((x) => ({ ...x, file: x.file ? new URL(x.file, base).href : undefined })) }));
    }
    return this.shared;
  }
  private silence(keep = false) {
    this.token++;
    if (!keep) { this.el.pause(); this.bare.pause(); }
    this.live?.pause();
    if (this.speaking) { speechSynthesis.cancel(); this.speaking = false; }
  }
  private startStation() {
    this.silence();
    this.cur = null; this.fails = 0;
    const st = this.station;
    this.el.removeAttribute('src'); this.el.load();
    this.bare.removeAttribute('src'); this.bare.load();
    if (st.kind === 'off') { this.render(); return; }
    if (st.kind === 'live') { this.playLive(); return; }
    if (st.kind === 'aux') { this.advance(); return; }
    void this.queueNext(true);
  }
  private advance() { if (!this.on || this.held || this.station.kind === 'off' || this.station.kind === 'live') return; if (this.station.kind === 'aux') return this.playAux(); void this.queueNext(false); }

  // the station's next thing: an ID on tune-in, then songs with drops and ad breaks (talk stations: talk instead)
  private async queueNext(tuneIn: boolean) {
    const tok = ++this.token, st = this.station, c = this.chanOf(st);
    const [m, sh] = await Promise.all([this.manifest(c), this.sharedAds()]);
    if (tok !== this.token || !this.on) return;
    const talky = st.kind === 'talk' || st.kind === 'interviews';
    const main: Kind = talky || !m.songs!.length ? 'talk' : 'song';
    let kind: Kind;
    if (tuneIn && !c.joined) kind = 'id';
    else if (tuneIn) kind = main;
    else if (this.cur?.kind === main) {
      if (c.sinceAd >= (talky ? 2 : RADIO.adEvery)) { kind = 'ad'; c.sinceAd = -RADIO.adsPerBreak + 1; }
      else kind = Math.random() < RADIO.dropChance ? 'drop' : main;
    } else if (this.cur?.kind === 'ad' && c.sinceAd < 0) { kind = 'ad'; c.sinceAd++; }
    else if (this.cur?.kind === 'ad') { kind = Math.random() < 0.6 ? 'id' : main; c.sinceAd = 0; }
    else kind = main;
    let item = this.pick(c, kind, kind === 'ad' ? [...m.ads!, ...sh.ads!, ...(RADIO.placeholderVoice ? BIBLE_ADS : [])] : m[kind === 'song' ? 'songs' : kind === 'id' ? 'ids' : kind === 'drop' ? 'drops' : 'talk']!);
    // nothing of that kind yet: a generated station ID, or straight to the main thing
    if (!item && kind === 'id') item = { text: `${st.name.toLowerCase()}, ${st.freq}. ${st.kind === 'music' ? `with ${hostName(st).toLowerCase()}.` : ''}` };
    if (!item && kind !== main) { kind = main; item = this.pick(c, main, main === 'song' ? m.songs! : m.talk!); }
    c.joined = true;
    if (kind === main) c.sinceAd++;
    if (!item) { this.cur = null; this.render(); this.q('.rt').textContent = 'NOTHING ON THIS STATION YET'; return; }
    this.play({ kind, item, url: item.file ?? '' }, tok, tuneIn && kind === 'song');
  }
  private pick(c: Chan, kind: Kind, list: Item[]): Item | null {
    const ok = list.map((x, i) => [x, i] as const).filter(([x]) => holds(x.tags, this.world) && (x.file || RADIO.placeholderVoice));
    if (!ok.length) return null;
    if (kind === 'song') {
      for (let n = 0; n < c.order.length; n++) {
        const i = c.order[c.pos++ % c.order.length]; if (c.pos >= c.order.length) { c.pos = 0; shuffle(c.order); }
        const x = list[i]; if (x && ok.some(([y]) => y === x)) return x;
      }
      return null;
    }
    // tagged lines (rain, a chase, this zone) come first when they hold: that's the station noticing
    const tagged = ok.filter(([x]) => x.tags?.length);
    const from = tagged.length && Math.random() < 0.7 ? tagged : ok;
    let bag = c.bag.get(kind)?.filter((i) => from.some(([, j]) => j === i));
    if (!bag?.length) bag = shuffle(from.map(([, i]) => i));
    const i = bag.shift()!; c.bag.set(kind, bag);
    return list[i];
  }
  private route() {
    if (this.routed) return;
    this.gain = Sound.route(this.el); this.routed = !!this.gain;
    if (this.gain) this.gain.gain.value = RADIO.volume;
  }
  private play(seg: Seg, tok: number, joinMid: boolean) {
    this.cur = seg;
    this.render();
    if (seg.kind === 'song' || seg.kind === 'id' || seg.kind === 'drop' || seg.kind === 'ad' || seg.kind === 'talk') this.reveal(seg.kind === 'song' || seg.kind === 'talk' ? 3400 : 0);
    if (seg.url) {
      if (!seg.bare && crossOrigin(seg.url) && noCors.has(hostOf(seg.url))) seg.bare = true;
      const onBare = !!seg.bare, el = onBare ? this.bare : this.el;
      (seg.bare ? this.el : this.bare).pause();
      if (seg.bare) { el.volume = RADIO.volume; el.muted = Sound.muted; }
      else {
        this.route();
        if (!this.routed) this.el.volume = Sound.muted ? 0 : RADIO.volume;
        // a remote file has to come with CORS to go through Web Audio (or it plays as silence)
        if (crossOrigin(seg.url)) this.el.crossOrigin = 'anonymous'; else this.el.removeAttribute('crossorigin');
      }
      el.src = seg.url;
      // tuning in lands mid-song, like a real station
      if (joinMid) el.addEventListener('loadedmetadata', () => { if (tok === this.token && isFinite(el.duration) && el.duration > 40) el.currentTime = el.duration * Math.random() * 0.55; }, { once: true });
      void el.play().then(() => { this.fails = 0; }).catch(() => { if (tok === this.token) this.failed(onBare); });
    } else this.say(seg.item.text ?? '', tok);
  }
  private failed(bare: boolean) {
    if (!this.on || this.held) return;
    const seg = this.cur;
    if (!seg?.url) return; // the element was just emptied for a new station
    if (!!seg.bare !== bare) return; // a late error from the element this song already left
    // a remote song refused with CORS: play it on the plain element (outside Web Audio)
    if (!bare && crossOrigin(seg.url) && !seg.url.startsWith('blob:')) { noCors.add(hostOf(seg.url)); seg.bare = true; this.play(seg, this.token, false); return; }
    // a file that isn't there yet but has words: read them
    if (seg?.url && seg.item.text && RADIO.placeholderVoice) { seg.url = ''; this.say(seg.item.text, this.token); return; }
    if (++this.fails > 6) { this.q('.rt').textContent = 'NO SIGNAL'; this.reveal(2400); return; }
    setTimeout(() => this.advance(), 400);
  }
  private say(text: string, tok: number) {
    const synth = window.speechSynthesis;
    if (!text || !synth || Sound.muted || !RADIO.placeholderVoice) { setTimeout(() => { if (tok === this.token) this.advance(); }, Math.min(6000, 1200 + text.length * 40)); return; }
    const u = new SpeechSynthesisUtterance(text), v = this.station.voice;
    u.pitch = v?.pitch ?? 1; u.rate = v?.rate ?? 1; u.volume = Math.min(1, RADIO.volume * 2.2);
    let done = false;
    const end = () => { if (done) return; done = true; this.speaking = false; if (tok === this.token) setTimeout(() => { if (tok === this.token) this.advance(); }, 350); };
    u.onend = end; u.onerror = end;
    // some phones never fire onend: a safety net from the length of the text
    setTimeout(end, 2500 + text.length * 95);
    this.speaking = true; synth.cancel(); synth.speak(u);
  }
  private playAux() {
    const tok = ++this.token;
    if (!this.aux.length) { this.cur = null; this.render(); this.reveal(5000); return; }
    const item = this.aux[this.auxPos++ % this.aux.length];
    this.play({ kind: 'song', item, url: item.file! }, tok, false);
  }
  private playLive() {
    this.render();
    if (!RADIO.wevl.enabled || !RADIO.wevl.streamUrl) return;
    if (!this.live) { this.live = new Audio(); this.live.preload = 'none'; this.live.setAttribute('playsinline', ''); }
    this.live.src = RADIO.wevl.streamUrl; this.live.volume = RADIO.volume * 2; this.live.muted = Sound.muted;
    void this.live.play().catch(() => { this.q('.rt').textContent = 'NO SIGNAL FROM WEVL RIGHT NOW'; this.reveal(3000); });
  }

  // ---------- the card
  private render() {
    const st = this.station, seg = this.cur;
    this.card.style.setProperty('--rc', st.color);
    this.q('.rf').textContent = st.freq;
    this.q('.rn').textContent = st.name;
    const host = hostName(st);
    this.q('.rh').textContent = st.kind === 'off' || st.kind === 'aux' ? '' : st.kind === 'live' ? 'LIVE FROM MEMPHIS' : host ? `WITH ${host}` : '';
    let now = '';
    if (st.kind === 'aux' && !this.aux.length) now = 'NO SONGS YET';
    else if (st.kind === 'live') now = '&#9679; LIVE';
    else if (seg) {
      const it = seg.item;
      now = seg.kind === 'song' ? `&#9835; ${esc(it.artist ?? '')}${it.artist && it.title ? ' &mdash; ' : ''}${esc(it.title ?? '')}${it.placeholder ? ' <i>(PLACEHOLDER)</i>' : ''}`
        : seg.kind === 'ad' ? `AD BREAK${it.title ? ` &middot; ${esc(it.title)}` : ''}`
        : seg.kind === 'talk' ? `${esc(it.title ?? 'ON THE LINE')}`
        : seg.kind === 'id' ? `${esc(st.freq)} ${esc(st.name)}` : `${esc(host)}`;
    }
    this.q('.rt').innerHTML = now;
    if (performance.now() > this.nudgeUntil) this.q('.rx').style.display = 'none';
    this.q('.rpick').style.display = st.kind === 'aux' ? 'block' : 'none';
    this.card.classList.toggle('aux', st.kind === 'aux');
  }
  private show(ms: number) { this.render(); this.reveal(ms); }
  private reveal(ms: number) {
    if (!ms || !this.on) return;
    this.card.classList.add('on');
    // AUX with nothing picked stays up so the PICK button can be tapped
    clearTimeout(this.hideT);
    this.hideT = window.setTimeout(() => { if (!(this.station.kind === 'aux' && !this.aux.length)) this.card.classList.remove('on'); }, ms);
  }
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
