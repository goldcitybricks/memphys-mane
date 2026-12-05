// Controllers for the TV: phones joined over the room code, and Bluetooth/USB gamepads (the browser Gamepad API).
// Every controller becomes a PadState; they are merged and fed into `Input`, so game code never knows the difference.
// While a menu is up the D-pad / left stick moves a highlight between its buttons, X picks, Circle backs out.
import { Input, type Btn } from './input';
import { B, emptyPad, type PadState } from '../net/pad';
import type { Host } from '../net/link';

// The classic PS2 open-world layout, on foot and in a car (Jack, 30 Nov). Where the game has no exact match,
// the nearest thing: R1 on foot hops on the skateboard, L1 held on foot aims and locks on (a quick tap still centres
// the camera; flick the right stick for the next target, R3 swaps shoulders while aiming),
// R3 in a car starts the ride's job (taxi fare, gate shuttle, ice cream chime), Select steps the camera distance, L2/R2 grab on the skateboard.
// The map is in the Start menu.
type Table = [number, Btn[]][];
// SELECT: a tap steps the camera distance, held it's CLIP IT (handled in update())
const SHARED: Table = [[B.TRI, ['action']], [B.START, ['menu']]];
const FOOT: Table = [
  ...SHARED, [B.X, ['sprint']], [B.SQ, ['jump']], [B.O, ['fire']], [B.R1, ['board']],
  [B.L1, ['aim']], [B.L2, ['prevW']], [B.R2, ['nextW']], [B.R3, ['behind']],
];
// on the skateboard: Square ollies, Circle flips, L2/R2 grab, L1 centres the camera
const BOARD: Table = [...FOOT.filter(([n]) => n !== B.L2 && n !== B.R2 && n !== B.L1), [B.L1, ['center']], [B.L2, ['swap']], [B.R2, ['swap']]];
// X and Square are the gas and the brake: they drive Input.y, not a button
const CAR: Table = [
  // L1 is the radio, handled in update(): a tap is the next station, L1 + D-pad left/right steps back or forward
  ...SHARED, [B.O, ['fire']], [B.R1, ['brake']],
  [B.L2, ['lookL']], [B.R2, ['lookR']], [B.L3, ['horn']], [B.R3, ['job']],
];
export const PAD_HELP = 'ON FOOT: STICK OR D-PAD MOVE · X SPRINT · SQUARE JUMP · CIRCLE FIRE · TRIANGLE GET IN, TALK · R1 SKATEBOARD · L1 HOLD TO AIM AND LOCK ON (TAP TO CENTER CAMERA, FLICK RIGHT STICK FOR NEXT TARGET, R3 SWAPS SHOULDER) · L2/R2 PREVIOUS/NEXT BLASTER. ON THE BOARD: SQUARE OLLIE · CIRCLE FLIP (STICK PICKS IT, AGAIN FOR A DOUBLE) · HOLD L2 OR R2 GRAB, TAP ON THE GROUND TO MANUAL, TAP ON A RAIL TO SWITCH GRINDS · FULL MANE METER: HOLD L2 + CIRCLE = SPECIAL · R3 LOOK BEHIND. IN A CAR: X GAS · SQUARE BRAKE/REVERSE · TRIANGLE GET OUT · CIRCLE DRIVE-BY · R1 HANDBRAKE · L1 NEXT STATION (HOLD L1 + D-PAD LEFT/RIGHT FOR PREVIOUS/NEXT) · L2/R2 LOOK LEFT/RIGHT · L3 HORN · R3 START THE RIDE\'S JOB. IN THE SKYMANE: X CLIMB · SQUARE DESCEND · STICK TILTS AND TURNS. SELECT CAMERA (IN A CAR IT STEPS ON TO THE CINEMATIC CAMERA; HOLD SELECT: CLIP IT) · L1 + UP WATCHES AN INSTANT REPLAY WHEN ONE IS OFFERED · START PAUSE AND MAP · RIGHT STICK LOOKS AROUND';

const DEAD = 0.18;
const dz = (v: number) => (Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD));
const $ = (id: string) => document.getElementById(id);
// the menus, top-most first
const OVERLAYS = ['clipBox', 'shopBox', 'padRoom', 'menu', 'start', 'locked'];

class PadsImpl {
  private phones = new Map<number, PadState>();
  private pads: PadState[] = [];
  private prev = 0; // merged buttons last frame
  private tapped = 0; // presses from phone messages since last frame, so a quick tap is never lost between two frames
  private ours = new Set<Btn>(); // game buttons we are holding down in Input
  private active = false; // a controller has been touched: show the menu highlight
  private focus: HTMLElement | null = null;
  private navT = 0;
  private l1 = { held: false, used: false }; // the car radio on L1
  private sel = { t: 0, used: false }; // SELECT: tap = camera distance, hold = CLIP IT
  private mask = 0; // buttons still held from a menu pick: ignored until let go, so PLAY doesn't also jump
  private host: Host | null = null;
  private sentMode = '';
  note: (big: string, small?: string) => void = () => {};
  mode: () => string = () => 'foot';

  init() {
    window.addEventListener('gamepadconnected', (e) => { this.active = true; this.note('CONTROLLER CONNECTED', e.gamepad.id.replace(/\(.*\)/, '').slice(0, 40).toUpperCase()); });
    $('padOpen')?.addEventListener('click', () => void this.openRoom());
    $('padOpen2')?.addEventListener('click', () => void this.openRoom());
    $('padClose')?.addEventListener('click', () => { $('padRoom')!.style.display = 'none'; });
  }

  // call once a frame, before Input.poll()
  update(dt: number) {
    this.readGamepads();
    // tell the phones when Mane gets in or out of a ride, so their buttons say GAS, REVERSE, EXIT (src/pad/main.ts)
    const md = this.mode();
    if (this.host && md !== this.sentMode) { this.sentMode = md; this.host.broadcast({ t: 'mode', m: md }); }
    const all = [...this.phones.values(), ...this.pads];
    let b = this.tapped, lx = 0, ly = 0, rx = 0, ry = 0;
    this.tapped = 0;
    for (const p of all) {
      b |= p.b;
      if (Math.hypot(p.lx, p.ly) > Math.hypot(lx, ly)) { lx = p.lx; ly = p.ly; }
      if (Math.hypot(p.rx, p.ry) > Math.hypot(rx, ry)) { rx = p.rx; ry = p.ry; }
    }
    if (b || lx || ly || rx || ry) this.active = true;
    const edge = b & ~this.prev; this.prev = b;
    const dx = (b & (1 << B.RIGHT) ? 1 : 0) - (b & (1 << B.LEFT) ? 1 : 0);
    const dy = (b & (1 << B.DOWN) ? 1 : 0) - (b & (1 << B.UP) ? 1 : 0);

    const menu = this.overlay();
    const want = new Set<Btn>();
    if (menu) {
      Input.setPad(0, 0); this.mask = b;
      this.nav(menu, edge, dt, lx + dx, ly + dy);
    } else {
      this.clearFocus();
      this.mask &= b;
      const m = this.mode(), heli = m === 'heli', car = m === 'car' || heli, live = b & ~this.mask;
      for (const [n, btns] of car ? CAR : m === 'board' ? BOARD : FOOT) if (live & (1 << n)) for (const x of btns) want.add(x);
      // the radio: with L1 held the D-pad tunes instead of steering; a plain tap of L1 is the next station
      let rdx = dx, rdy = dy;
      const l1 = car && !!(live & (1 << B.L1));
      if (l1) {
        if (!this.l1.held) this.l1 = { held: true, used: false };
        const tap = (x: Btn) => { Input.press(x); Input.release(x); this.l1.used = true; };
        if (edge & (1 << B.LEFT)) tap('radioPrev');
        if (edge & (1 << B.RIGHT)) tap('radio');
        if (edge & (1 << B.UP)) tap('replay'); // the INSTANT REPLAY offer (cinema.ts)
        rdx = 0; rdy = 0;
      } else if (this.l1.held) { if (!this.l1.used && car) { Input.press('radio'); Input.release('radio'); } this.l1.held = false; }
      if (live & (1 << B.SELECT)) { this.sel.t += dt; if (this.sel.t >= 0.55 && !this.sel.used) { this.sel.used = true; Input.press('clip'); Input.release('clip'); } }
      else { if (this.sel.t > 0 && !this.sel.used) { Input.press('camView'); Input.release('camView'); } this.sel = { t: 0, used: false }; }
      const mx = Math.max(-1, Math.min(1, lx + rdx));
      let my = Math.max(-1, Math.min(1, ly + rdy));
      // in a car, X is the gas and Square the brake/reverse; the stick's up/down still works if neither is held
      const gas = (live & (1 << B.X) ? 1 : 0) - (live & (1 << B.SQ) ? 1 : 0);
      // in the Skymane they climb and descend instead, and the stick tilts it forward and back
      if (heli) { if (live & (1 << B.X)) want.add('up'); if (live & (1 << B.SQ)) want.add('down'); }
      else if (car && (live & ((1 << B.X) | (1 << B.SQ)))) my = -gas;
      Input.setPad(mx, -my);
      if (rx || ry) { Input.camDX += rx * 430 * dt; Input.camDY += ry * 260 * dt; Input.lastDrag = performance.now(); }
    }
    for (const x of want) if (!this.ours.has(x)) { Input.press(x); this.ours.add(x); }
    for (const x of [...this.ours]) if (!want.has(x)) { Input.release(x); this.ours.delete(x); }
  }

  private readGamepads() {
    this.pads.length = 0;
    const list = navigator.getGamepads?.() ?? [];
    for (const g of list) {
      if (!g || !g.connected) continue;
      const p = emptyPad();
      g.buttons.forEach((x, i) => { if (i < 16 && (x.pressed || x.value > 0.4)) p.b |= 1 << i; });
      p.lx = dz(g.axes[0] ?? 0); p.ly = dz(g.axes[1] ?? 0); p.rx = dz(g.axes[2] ?? 0); p.ry = dz(g.axes[3] ?? 0);
      this.pads.push(p);
    }
  }

  // ---------- menus with a controller
  private overlay() {
    for (const id of OVERLAYS) { const el = $(id); if (el && el.style.display && el.style.display !== 'none') return el; }
    return null;
  }
  private nav(menu: HTMLElement, edge: number, dt: number, x: number, y: number) {
    const items = Array.from(menu.querySelectorAll<HTMLElement>('button, a.button')).filter((e) => e.offsetParent !== null && e.closest('#noteBox') === null);
    if (!items.length) return;
    if (!this.focus || !items.includes(this.focus)) this.setFocus(items.find((e) => /^(go|mResume|padClose)$/.test(e.id)) ?? items[0]);
    let i = items.indexOf(this.focus!);
    // move the highlight: a fresh push moves at once, a held one repeats
    const dir = Math.abs(y) > 0.6 ? Math.sign(y) : Math.abs(x) > 0.6 ? Math.sign(x) : 0;
    if (!dir) this.navT = 0;
    else if (this.navT <= 0) { i = (i + dir + items.length) % items.length; this.setFocus(items[i]); this.navT = this.navT === 0 ? 0.35 : 0.14; }
    else this.navT -= dt;
    if (!this.active) this.focus?.classList.remove('padfocus');
    if (edge & ((1 << B.X) | (1 << B.TRI))) this.focus?.click();
    if (edge & ((1 << B.O) | (1 << B.START)) && menu.id === 'shopBox') $('shopLeave')?.click();
    if (edge & ((1 << B.O) | (1 << B.START)) && menu.id === 'clipBox') $('clipBack')?.click();
    if (edge & (1 << B.O)) { if (menu.id === 'padRoom') $('padClose')?.click(); else if (menu.id === 'menu') ($('sndBack')?.offsetParent ? $('sndBack') : $('mResume'))?.click(); }
    if (edge & (1 << B.START)) { if (menu.id === 'start') $('go')?.click(); else if (menu.id === 'menu') $('mResume')?.click(); else if (menu.id === 'padRoom') $('padClose')?.click(); }
    if (edge & (1 << B.SELECT) && menu.id === 'menu') $('mResume')?.click();
  }
  private setFocus(el: HTMLElement) { this.focus?.classList.remove('padfocus'); this.focus = el; if (this.active) el.classList.add('padfocus'); }
  private clearFocus() { this.focus?.classList.remove('padfocus'); this.focus = null; }

  // ---------- the phone room
  async openRoom() {
    const box = $('padRoom')!;
    box.style.display = 'flex';
    if (this.host) return;
    $('padCode')!.textContent = '····';
    $('padStatus')!.textContent = 'OPENING A ROOM...';
    try {
      const [{ Host, peerParam }, { default: qrcode }] = await Promise.all([import('../net/link'), import('qrcode-generator')]);
      const host = new Host({
        join: (g) => {
          this.phones.set(g.slot, emptyPad()); this.active = true; this.roster();
          g.send({ t: 'mode', m: this.mode() });
          this.note(`PHONE ${g.slot} CONNECTED`, 'START PAUSES · SELECT OPENS THE MAP');
          // first phone in: get the QR out of the way so they can press PLAY
          if (this.phones.size === 1) box.style.display = 'none';
        },
        leave: (g) => { this.phones.delete(g.slot); this.roster(); this.note(`PHONE ${g.slot} LEFT`, 'SCAN THE CODE AGAIN TO REJOIN'); },
        msg: (g, m) => {
          if (m.t !== 'pad') return;
          const n = (v: unknown) => (typeof v === 'number' && isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
          this.tapped |= (m.b as number) | 0;
          this.phones.set(g.slot, { b: (m.b as number) | 0, lx: n(m.lx), ly: n(m.ly), rx: n(m.rx), ry: n(m.ry) });
        },
        status: (s) => { if (s === 'lost') $('padStatus')!.textContent = 'RECONNECTING...'; else if (s === 'open') this.roster(); },
      });
      const code = await host.open();
      this.host = host;
      const peer = peerParam();
      const url = new URL(`controller.html?room=${code}${peer ? `&peer=${encodeURIComponent(peer)}` : ''}`, location.href).href;
      const q = qrcode(0, 'M'); q.addData(url); q.make();
      ($('padQr') as HTMLImageElement).src = q.createDataURL(8, 2);
      $('padCode')!.textContent = code;
      $('padUrl')!.textContent = url.replace(/^https?:\/\//, '').replace(/\?.*$/, '');
      this.roster();
    } catch {
      $('padStatus')!.textContent = 'COULD NOT OPEN A ROOM. CHECK THE INTERNET AND TRY AGAIN.';
    }
  }
  private roster() {
    const s = [...this.phones.keys()].sort().map((n) => `P${n}`);
    $('padStatus')!.textContent = s.length ? `CONNECTED: ${s.join(' · ')}` : 'WAITING FOR A PHONE...';
  }
}

export const Pads = new PadsImpl();
