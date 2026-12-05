// Keyboard, mouse, touch and controllers (via pads.ts) for the free-roam level. Game code reads `Input` only.
// Touch: the stick rests bottom-left; a left thumb on it, or anywhere on the left 45%, drives it, drag on the right half turns the camera, buttons on the right.

export type Btn = 'action' | 'jump' | 'brake' | 'radio' | 'radioPrev' | 'horn' | 'sprint' | 'menu' | 'fire' | 'swap' | 'board' | 'map' | 'lookL' | 'lookR'
  // controller only: centre the camera, look behind, cycle the camera distance, previous/next blaster, a ride's job
  | 'center' | 'behind' | 'camView' | 'prevW' | 'nextW' | 'job'
  // aim mode: hold to aim (right mouse, L1), the phone's AIM button toggles it; swap shoulders; lock on/off; next target
  | 'aim' | 'aimTog' | 'shoulder' | 'lockTog' | 'cycleL' | 'cycleR'
  // CLIP IT: keep the last few seconds of play (V, the CLIP IT button, hold SELECT on a controller)
  | 'clip'
  // cinema.ts: the cinematic driving camera (G, the CINE button) and the INSTANT REPLAY offer (Y, L1 + up on a controller)
  | 'cine' | 'replay'
  // the Skymane (helicopter): climb and descend, from a controller's X and Square (the keys are Space and Shift)
  | 'up' | 'down';

class InputImpl {
  x = 0; // -1..1 right
  y = 0; // -1..1 forward (up on the stick, W)
  camDX = 0; // camera turn this frame, in pixels of drag
  camDY = 0;
  touch = false;
  dragging = false; // a camera drag is going on right now
  lastDrag = 0;
  private keys = new Set<string>();
  private px = 0; private py = 0; // a gamepad or phone controller (pads.ts)
  private down = new Set<Btn>();
  private pressed = new Set<Btn>();
  private stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  private look = { id: -1, x: 0, y: 0 };
  private mouse = { down: false, x: 0, y: 0 };
  // free aim. Computer: the cursor is the aim (mx/my, last moved at mouseAt); the game sets clickFire when a left click
  // should pull the trigger (on foot) and freeLook when plain mouse moves should turn the camera (aimed in with a scope).
  // Phone: slide a thumb off the FIRE button and the shot goes that way (aimX/aimY, -1..1, up is +y, while aimOn).
  rmb = false; // aim mode is being held on the right mouse button
  mx = -1; my = -1; mouseAt = -1e9; clickFire = false; freeLook = false; mouseFire = false;
  aimX = 0; aimY = 0; aimOn = false;
  private aimT = { id: -1, ox: 0, oy: 0, el: null as HTMLElement | null };
  stickEl!: HTMLElement;
  knobEl!: HTMLElement;

  attach(surface: HTMLElement) {
    const map: Record<string, Btn> = { KeyE: 'action', Enter: 'action', KeyF: 'fire', KeyQ: 'swap', KeyB: 'board', Space: 'jump', KeyR: 'radio', KeyT: 'radioPrev', BracketRight: 'radio', BracketLeft: 'radioPrev', KeyH: 'horn', ShiftLeft: 'sprint', ShiftRight: 'sprint', Escape: 'menu', KeyP: 'menu', KeyM: 'map', KeyZ: 'lookL', KeyC: 'lookR', KeyX: 'shoulder', Tab: 'lockTog', KeyV: 'clip', KeyG: 'cine', KeyY: 'replay', KeyN: 'job' };
    window.addEventListener('keydown', (e) => {
      // typing a map note: the keys are letters, not controls
      if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
      if (e.repeat) { if (map[e.code] || e.code.startsWith('Arrow')) e.preventDefault(); return; }
      this.keys.add(e.code);
      const b = map[e.code]; if (b) { this.press(b); e.preventDefault(); }
      if (e.code === 'Space') this.press('brake');
      if (e.code.startsWith('Arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); const b = map[e.code]; if (b) this.release(b); if (e.code === 'Space') this.release('brake'); });
    window.addEventListener('blur', () => { this.keys.clear(); this.down.clear(); this.resetStick(); });

    // mouse drag turns the camera on desktop; on foot a left click fires (at the cursor) and the right button drags
    surface.addEventListener('mousedown', (e) => {
      this.mx = e.clientX; this.my = e.clientY; this.mouseAt = performance.now();
      if (e.button === 0 && this.clickFire && !this.touch) { this.mouseFire = true; this.press('fire'); e.preventDefault(); return; }
      // the right button held is aim mode (and still turns the camera while it's down)
      if (e.button === 2 && !this.touch) { this.press('aim'); this.rmb = true; }
      this.mouse = { down: true, x: e.clientX, y: e.clientY };
    });
    // the mouse wheel steps the lock-on to the next target
    surface.addEventListener('wheel', (e) => { if (!this.isDown('aim') || Math.abs(e.deltaY) < 4) return; e.preventDefault(); const b: Btn = e.deltaY > 0 ? 'cycleR' : 'cycleL'; this.press(b); this.release(b); }, { passive: false });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      this.mx = e.clientX; this.my = e.clientY; this.mouseAt = performance.now();
      if (!this.mouse.down) {
        // aimed in: the mouse turns the camera without a button held, like a shooter
        if (this.freeLook && !this.touch) { this.camDX += e.movementX * 0.8; this.camDY += e.movementY * 0.8; this.lastDrag = performance.now(); }
        return;
      }
      this.camDX += e.clientX - this.mouse.x; this.camDY += e.clientY - this.mouse.y; this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.lastDrag = performance.now();
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 2) { this.release('aim'); this.rmb = false; } this.mouse.down = false; if (this.mouseFire) { this.mouseFire = false; this.release('fire'); } });
    document.addEventListener('mouseleave', () => { this.mouseAt = -1e9; });

    // Touches are heard on the whole page (capture phase), not just the game canvas: on iPhones, after a turn of the
    // screen or a toolbar sliding in, a touch could land on the page around the canvas and the stick never heard it,
    // so it sat still. Touches on buttons, the minimap, menus and other screens are theirs, not the stick's.
    const ui = (t: Touch) => { const el = t.target as Element | null; return !!el?.closest?.('button, a, input, .btn, #mapwrap, .overlay, #wheel, #menu, #rotate, #clipNote'); };
    // a finger iOS never told us lifted (a system swipe, the toolbar, a turn of the screen) would block it for good
    const prune = (e: TouchEvent) => {
      const live = (id: number) => Array.from(e.touches).some((t) => t.identifier === id);
      if (this.stick.id >= 0 && !live(this.stick.id)) this.resetStick();
      if (this.look.id >= 0 && !live(this.look.id)) this.look.id = -1;
      if (this.aimT.id >= 0 && !live(this.aimT.id)) this.dropAim();
    };
    document.addEventListener('touchstart', (e) => {
      prune(e);
      let mine = false;
      for (const t of Array.from(e.changedTouches)) {
        if (ui(t)) continue;
        mine = true; this.touch = true;
        // a thumb on or near the stick drives it from its home spot; anywhere else on the left, the stick comes to the thumb
        const h = this.home(), near = !!h && Math.hypot(t.clientX - h.x, t.clientY - h.y) < 95;
        if ((near || t.clientX < this.width() * 0.45) && this.stick.id < 0) {
          const ox = near ? h!.x : t.clientX, oy = near ? h!.y : t.clientY;
          this.stick = { id: t.identifier, ox, oy, x: t.clientX, y: t.clientY }; this.showStick(true);
        }
        else if (this.look.id < 0) this.look = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
      this.syncStick(); if (mine && e.cancelable) e.preventDefault();
    }, { passive: false, capture: true });
    document.addEventListener('touchmove', (e) => {
      let mine = false;
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.stick.id) { this.stick.x = t.clientX; this.stick.y = t.clientY; mine = true; }
        if (t.identifier === this.look.id) { this.camDX += (t.clientX - this.look.x) * 1.4; this.camDY += (t.clientY - this.look.y) * 1.4; this.look.x = t.clientX; this.look.y = t.clientY; this.lastDrag = performance.now(); mine = true; }
      }
      this.syncStick(); if (mine && e.cancelable) e.preventDefault();
    }, { passive: false, capture: true });
    const end = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.stick.id) { this.stick.id = -1; this.showStick(false); }
        if (t.identifier === this.look.id) this.look.id = -1;
      }
      prune(e);
      this.syncStick();
    };
    document.addEventListener('touchend', end, { capture: true }); document.addEventListener('touchcancel', end, { capture: true });
    // turning the phone or leaving the page drops any held stick (iOS doesn't always send the touch's end)
    const drop = () => this.resetStick();
    window.addEventListener('orientationchange', drop); window.addEventListener('pagehide', drop);
    document.addEventListener('visibilitychange', () => { if (document.hidden) drop(); });
  }

  // a touch button: press on touchstart, release on touchend
  bindButton(el: HTMLElement, b: Btn) {
    const on = (e: Event) => { e.preventDefault(); e.stopPropagation(); this.touch = true; this.press(b); el.classList.add('down'); };
    const off = (e: Event) => { e.preventDefault(); e.stopPropagation(); this.release(b); el.classList.remove('down'); };
    el.addEventListener('touchstart', on, { passive: false }); el.addEventListener('touchend', off); el.addEventListener('touchcancel', off);
    el.addEventListener('mousedown', on); el.addEventListener('mouseup', off); el.addEventListener('mouseleave', (e) => { if (this.down.has(b)) off(e); });
  }

  // the FIRE button doubles as an aim stick: a tap fires the usual way, sliding off it points the shot that way
  // (the button follows the thumb a little so you can feel it's a stick)
  bindAim(el: HTMLElement) {
    const R = 46;
    el.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0]; if (!t || this.aimT.id >= 0) return;
      this.aimT = { id: t.identifier, ox: t.clientX, oy: t.clientY, el }; this.aimOn = false; this.aimX = this.aimY = 0;
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier !== this.aimT.id) continue;
        let dx = t.clientX - this.aimT.ox, dy = t.clientY - this.aimT.oy;
        const l = Math.hypot(dx, dy);
        if (l > R) { dx *= R / l; dy *= R / l; }
        // a little slack so a thumb resting on FIRE doesn't wander the aim
        if (!this.aimOn && l < 14) continue;
        this.aimOn = true; this.aimX = dx / R; this.aimY = -dy / R;
        el.style.transform = `translate(${(dx * 0.35).toFixed(1)}px, ${(dy * 0.35).toFixed(1)}px)`;
        e.preventDefault();
      }
    }, { passive: false });
    const end = (e: TouchEvent) => { for (const t of Array.from(e.changedTouches)) if (t.identifier === this.aimT.id) this.dropAim(); };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }
  private dropAim() { this.aimT.el && (this.aimT.el.style.transform = ''); this.aimT.id = -1; this.aimOn = false; this.aimX = this.aimY = 0; }
  // the cursor's in the window and was moved lately (or is clicking): the mouse is doing the aiming
  mouseAim() { return !this.touch && this.mx >= 0 && (this.mouseFire || performance.now() - this.mouseAt < 4000); }

  private sx = 0; private sy = 0;
  private syncStick() {
    if (this.stick.id < 0) { this.sx = 0; this.sy = 0; return; }
    const R = 48;
    let dx = this.stick.x - this.stick.ox, dy = this.stick.y - this.stick.oy;
    const l = Math.hypot(dx, dy);
    if (l > R) { this.stick.ox += (dx / l) * (l - R); this.stick.oy += (dy / l) * (l - R); dx = (dx / l) * R; dy = (dy / l) * R; }
    this.sx = dx / R; this.sy = -dy / R;
    if (Math.hypot(this.sx, this.sy) < 0.12) { this.sx = 0; this.sy = 0; }
    if (this.stickEl) { this.stickEl.style.left = this.stick.ox + 'px'; this.stickEl.style.top = this.stick.oy + 'px'; this.knobEl.style.transform = `translate(${dx}px, ${dy}px)`; }
  }
  // the screen's width as the page sees it now (the visual viewport follows a turn of the phone more reliably on iOS)
  private width() { return window.visualViewport?.width || window.innerWidth || document.documentElement.clientWidth; }
  // the stick's resting centre, in the bottom-left thumb zone (CSS places it, safe areas included)
  private home() {
    if (!this.stickEl) return null;
    const r = this.stickEl.getBoundingClientRect();
    return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }
  // the stick always shows on touch screens; while held it follows the thumb, on release it goes back home
  private showStick(on: boolean) {
    if (!this.stickEl) return;
    this.stickEl.classList.toggle('on', on);
    if (!on) { this.stickEl.style.left = ''; this.stickEl.style.top = ''; if (this.knobEl) this.knobEl.style.transform = ''; }
  }
  // drop any held stick or camera drag (pausing, the page going to the background)
  resetStick() { this.stick.id = -1; this.look.id = -1; this.sx = 0; this.sy = 0; this.showStick(false); this.dropAim(); }

  press(b: Btn) { if (!this.down.has(b)) this.pressed.add(b); this.down.add(b); }
  release(b: Btn) { this.down.delete(b); }
  isDown(b: Btn) { return this.down.has(b); }
  consume(b: Btn) { const p = this.pressed.has(b); this.pressed.delete(b); return p; }

  // call once a frame
  poll() {
    const k = (c: string) => this.keys.has(c);
    const kx = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
    const ky = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    this.x = Math.max(-1, Math.min(1, kx + this.sx + this.px));
    this.y = Math.max(-1, Math.min(1, ky + this.sy + this.py));
    // keyboard camera: Q/E... E is the action key, so use Q and Z/C? keep it simple: J and L
    if (k('KeyJ')) this.camDX -= 6;
    if (k('KeyL')) this.camDX += 6;
    this.dragging = performance.now() - this.lastDrag < 1500;
  }
  setPad(x: number, y: number) { this.px = x; this.py = y; }
  takeCam() { const d = [this.camDX, this.camDY]; this.camDX = 0; this.camDY = 0; return d; }
  clearPressed() { this.pressed.clear(); }
}

export const Input = new InputImpl();
