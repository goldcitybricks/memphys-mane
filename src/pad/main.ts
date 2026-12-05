// The phone controller page: a DualShock-style pad that joins the TV's room and streams its state.
// Every finger is tracked on its own, so you can hold the stick, fire, and slide across face buttons at once.
import { cleanCode, join, type Joined } from '../net/link';
import { B, emptyPad, type PadState } from '../net/pad';

const $ = (id: string) => document.getElementById(id)!;
const state: PadState = emptyPad();
let link: Joined | null = null;

// ---------- connecting
const codeEl = $('code') as HTMLInputElement;
const room = cleanCode(new URLSearchParams(location.search).get('room') ?? '');
codeEl.value = room;
codeEl.addEventListener('input', () => { codeEl.value = cleanCode(codeEl.value); if (codeEl.value.length === 4) void connect(); });
$('joinBtn').addEventListener('click', () => void connect());

let connecting = false, slot = 0;
async function connect() {
  const code = cleanCode(codeEl.value);
  if (code.length !== 4) { $('msg').textContent = 'THE CODE IS 4 LETTERS'; return; }
  if (connecting) return;
  connecting = true; codeEl.blur();
  $('msg').textContent = `CONNECTING TO ${code}...`; $('msg').style.color = '#5ce1ff';
  try {
    link = await join(code, { role: 'pad' }, {
      msg: (m) => {
        if (m.t === 'welcome') { slot = Number(m.slot); $('status').textContent = `P${slot} · ROOM ${code}`; }
        if (m.t === 'mode') setMode(String(m.m));
        if (m.t === 'full') fail('THAT GAME IS FULL');
        if (m.t === 'buzz') navigator.vibrate?.(Math.min(400, Number(m.ms) || 60));
      },
      closed: (why) => fail(why),
    });
    $('join').style.display = 'none';
    $('status').textContent = slot ? `P${slot} · ROOM ${code}` : `ROOM ${code}`;
    const qs = new URLSearchParams(location.search); qs.set('room', code); history.replaceState(null, '', `?${qs}`);
    void keepAwake();
  } catch (e) { fail((e as Error).message); }
  connecting = false;
}
function fail(why: string) {
  link?.close(); link = null; connecting = false;
  $('join').style.display = 'flex';
  $('msg').style.color = ''; $('msg').textContent = `${why}. CHECK THE CODE ON THE TV AND TRY AGAIN.`;
  $('status').textContent = 'NOT CONNECTED';
}

// ---------- labels: the TV says when Mane gets in or out of a ride, and the pad relabels itself to match
// (the PS2 layout in src/mound/pads.ts: X is the gas, Square the brake and reverse, Triangle gets out)
type Mode = 'foot' | 'car' | 'board' | 'heli';
const LABELS: Record<string, Record<Mode, string>> = {
  '.l2': { foot: 'PREV BLASTER', car: 'LOOK LEFT', board: 'GRAB', heli: 'LOOK LEFT' },
  '.l1': { foot: 'CENTER CAM', car: 'RADIO (+D-PAD ◀▶)', board: 'CENTER CAM', heli: 'RADIO (+D-PAD ◀▶)' },
  '.r2': { foot: 'NEXT BLASTER', car: 'LOOK RIGHT', board: 'GRAB', heli: 'LOOK RIGHT' },
  '.r1': { foot: 'SKATEBOARD', car: 'HAND BRAKE', board: 'GET OFF', heli: '—' },
  '.tri': { foot: 'GET IN · TALK', car: 'EXIT', board: 'TALK', heli: 'EXIT (LANDED)' },
  '.cir': { foot: 'FIRE', car: 'DRIVE-BY', board: 'FLIP', heli: '—' },
  '.squ': { foot: 'JUMP', car: 'BRAKE · REVERSE', board: 'OLLIE', heli: 'DESCEND' },
  '.crs': { foot: 'SPRINT', car: 'GAS · DRIVE', board: 'PUSH', heli: 'CLIMB' },
  '#ls': { foot: 'MOVE', car: 'STEER', board: 'STEER', heli: 'TILT · TURN' },
  '#l3': { foot: '—', car: 'HORN', board: '—', heli: '—' },
  '#r3': { foot: 'LOOK BACK', car: 'RIDE JOB', board: 'LOOK BACK', heli: '—' },
};
let mode: Mode = 'foot';
function setMode(m: string) {
  if (m !== 'foot' && m !== 'car' && m !== 'board' && m !== 'heli') return;
  mode = m;
  for (const [sel, l] of Object.entries(LABELS)) { const el = document.querySelector(`#pad ${sel} small`); if (el) el.textContent = l[mode]; }
  document.body.classList.toggle('driving', mode === 'car' || mode === 'heli');
  if (link) $('status').textContent = `${slot ? `P${slot} · ` : ''}${mode === 'car' ? 'DRIVING' : mode === 'heli' ? 'FLYING' : mode === 'board' ? 'SKATING' : 'ON FOOT'}`;
}
setMode('foot');

// keep the screen on while you play
let lock: { release(): Promise<void> } | null = null;
async function keepAwake() {
  try { lock = await (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen') ?? null; } catch { /* not allowed */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { state.b = 0; state.lx = state.ly = state.rx = state.ry = 0; send(true); }
  else if (link && !lock) void keepAwake();
});

// ---------- touch
type Hold = { kind: 'btn'; bit: number } | { kind: 'dpad'; el: HTMLElement } | { kind: 'stick'; el: HTMLElement; side: 'l' | 'r' };
const holds = new Map<number, Hold>();
const pad = $('pad');

function hit(x: number, y: number): Hold | null {
  const el = document.elementFromPoint(x, y) as HTMLElement | null;
  const t = el?.closest<HTMLElement>('[data-b], [data-dpad], [data-stick]');
  if (!t) return null;
  if (t.dataset.stick) return { kind: 'stick', el: t, side: t.dataset.stick as 'l' | 'r' };
  if (t.dataset.dpad) return { kind: 'dpad', el: t };
  return { kind: 'btn', bit: Number(t.dataset.b) };
}

function dpadBits(el: HTMLElement, x: number, y: number) {
  const r = el.getBoundingClientRect();
  const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
  if (Math.hypot(dx, dy) < r.width * 0.1) return 0;
  const a = Math.atan2(dy, dx), s = Math.PI / 8; // 8 ways: 45 degree slices
  let b = 0;
  if (Math.abs(a) < 3 * s) b |= 1 << B.RIGHT;
  if (Math.abs(a) > 5 * s) b |= 1 << B.LEFT;
  if (a > s && a < 7 * s) b |= 1 << B.DOWN;
  if (a < -s && a > -7 * s) b |= 1 << B.UP;
  return b;
}

const sticks: Record<'l' | 'r', { x: number; y: number }> = { l: { x: 0, y: 0 }, r: { x: 0, y: 0 } };
function stickMove(h: Extract<Hold, { kind: 'stick' }>, x: number, y: number) {
  const r = h.el.getBoundingClientRect(), R = r.width * 0.42;
  let dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
  const l = Math.hypot(dx, dy);
  if (l > R) { dx = (dx / l) * R; dy = (dy / l) * R; }
  sticks[h.side] = { x: dx / R, y: dy / R };
  (h.el.firstElementChild as HTMLElement).style.transform = `translate(${dx}px, ${dy}px)`;
}

function recompute(touches: TouchList) {
  let b = 0;
  const live = new Set<string>();
  for (const t of Array.from(touches)) {
    const h = holds.get(t.identifier);
    if (!h) continue;
    if (h.kind === 'btn') b |= 1 << h.bit;
    else if (h.kind === 'dpad') b |= dpadBits(h.el, t.clientX, t.clientY);
    else { stickMove(h, t.clientX, t.clientY); live.add(h.side); }
  }
  for (const s of ['l', 'r'] as const) if (!live.has(s)) { sticks[s] = { x: 0, y: 0 }; ($(s + 's').firstElementChild as HTMLElement).style.transform = ''; }
  // light up what's held; buzz on a fresh press (Android: iPhones can't vibrate from a web page)
  if (b & ~state.b) navigator.vibrate?.(12);
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-b]'))) el.classList.toggle('on', (b & (1 << Number(el.dataset.b))) !== 0);
  ([['du', B.UP], ['dd', B.DOWN], ['dl', B.LEFT], ['dr', B.RIGHT]] as const).forEach(([c, n]) => document.querySelector(`#dpad .${c}`)!.classList.toggle('on', (b & (1 << n)) !== 0));
  const was = state.b;
  state.b = b; state.lx = sticks.l.x; state.ly = sticks.l.y; state.rx = sticks.r.x; state.ry = sticks.r.y;
  send(b !== was);
}

pad.addEventListener('touchstart', (e) => {
  e.preventDefault();
  for (const t of Array.from(e.changedTouches)) { const h = hit(t.clientX, t.clientY); if (h) holds.set(t.identifier, h); }
  recompute(e.touches);
}, { passive: false });
pad.addEventListener('touchmove', (e) => {
  e.preventDefault();
  // a finger on the buttons can roll from one to the next (square to cross, say); sticks and the D-pad keep their finger
  for (const t of Array.from(e.changedTouches)) {
    const h = holds.get(t.identifier);
    if (h?.kind === 'btn') { const n = hit(t.clientX, t.clientY); if (n?.kind === 'btn') holds.set(t.identifier, n); }
  }
  recompute(e.touches);
}, { passive: false });
const end = (e: TouchEvent) => { for (const t of Array.from(e.changedTouches)) holds.delete(t.identifier); recompute(e.touches); };
pad.addEventListener('touchend', end); pad.addEventListener('touchcancel', end);
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ---------- sending: buttons go at once, sticks at most 30 times a second, and a heartbeat so a lost packet can't stick a button
let lastSent = 0, lastKey = '';
const q = (v: number) => Math.round(v * 100) / 100;
function send(force = false) {
  if (!link) return;
  const now = performance.now();
  const msg = { t: 'pad', b: state.b, lx: q(state.lx), ly: q(state.ly), rx: q(state.rx), ry: q(state.ry) };
  const key = JSON.stringify(msg);
  if (!force && (key === lastKey ? now - lastSent < 500 : now - lastSent < 33)) return;
  link.send(msg); lastSent = now; lastKey = key;
}
setInterval(() => send(), 40);

// came from the TV's QR code: join straight away
if (room.length === 4) void connect();
