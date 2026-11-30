// Controllers for the TV: phones joined over the room code, and Bluetooth/USB gamepads (the browser Gamepad API).
// Every controller becomes a PadState; they are merged and fed into `Input`, so game code never knows the difference.
// While a menu is up the D-pad / left stick moves a highlight between its buttons, X picks, Circle backs out.
import { Input, type Btn } from './input';
import { B, emptyPad, type PadState } from '../net/pad';
import type { Host } from '../net/link';

// DualShock layout to game actions. One button can do two things where the game only reads one per mode
// (X jumps on foot, handbrakes in a car; Circle is the board on foot, the radio in a car).
const MAP: [number, Btn[]][] = [
  [B.X, ['jump', 'brake']], [B.TRI, ['action']], [B.SQ, ['sprint']], [B.O, ['board', 'radio']],
  [B.R2, ['fire']], [B.L2, ['swap']], [B.L1, ['lookL']], [B.R1, ['lookR']],
  [B.START, ['menu']], [B.SELECT, ['map']], [B.L3, ['sprint']], [B.R3, ['horn']],
];
export const PAD_HELP = 'LEFT STICK OR D-PAD MOVE · RIGHT STICK LOOK · X JUMP / OLLIE / HANDBRAKE · TRIANGLE GET IN, TALK · SQUARE RUN (HORN IN A CAR) · CIRCLE SKATEBOARD (RADIO IN A CAR) · R2 FIRE · L2 SWAP BLASTER · L1/R1 LOOK LEFT/RIGHT IN A CAR · START PAUSE · SELECT MAP';

const DEAD = 0.18;
const dz = (v: number) => (Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD));
const $ = (id: string) => document.getElementById(id);
// the menus, top-most first
const OVERLAYS = ['padRoom', 'menu', 'start', 'locked'];

class PadsImpl {
  private phones = new Map<number, PadState>();
  private pads: PadState[] = [];
  private prev = 0; // merged buttons last frame
  private tapped = 0; // presses from phone messages since last frame, so a quick tap is never lost between two frames
  private ours = new Set<Btn>(); // game buttons we are holding down in Input
  private active = false; // a controller has been touched: show the menu highlight
  private focus: HTMLElement | null = null;
  private navT = 0;
  private mask = 0; // buttons still held from a menu pick: ignored until let go, so PLAY doesn't also jump
  private host: Host | null = null;
  private seen = new Set<number>();
  note: (big: string, small?: string) => void = () => {};

  init() {
    window.addEventListener('gamepadconnected', (e) => { this.active = true; this.note('CONTROLLER CONNECTED', e.gamepad.id.replace(/\(.*\)/, '').slice(0, 40).toUpperCase()); });
    $('padOpen')?.addEventListener('click', () => void this.openRoom());
    $('padOpen2')?.addEventListener('click', () => void this.openRoom());
    $('padClose')?.addEventListener('click', () => { $('padRoom')!.style.display = 'none'; });
  }

  // call once a frame, before Input.poll()
  update(dt: number) {
    this.readGamepads();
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
      for (const [n, btns] of MAP) if (b & ~this.mask & (1 << n)) for (const x of btns) want.add(x);
      const mx = Math.max(-1, Math.min(1, lx + dx)), my = Math.max(-1, Math.min(1, ly + dy));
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
    if (edge & (1 << B.O)) { if (menu.id === 'padRoom') $('padClose')?.click(); else if (menu.id === 'menu') $('mResume')?.click(); }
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
