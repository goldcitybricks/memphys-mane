// The pause menu's SOUND submenu: RADIO and GAME SOUND EFFECTS sliders (with -/+ steps for controllers), SOUND ON/OFF,
// and BACK to the pause buttons. Levels live in sound.ts (saved between sessions). While the submenu is up the car
// radio plays again so you hear the level you pick; BACK pauses it with the rest of the game.
import { Sound } from './sound';

interface RadioLike { pause(p: boolean): void; level(): void; readonly plainSongs: boolean }

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function soundMenu(radio: RadioLike) {
  const side = $('mSide'), title = side.querySelector('h1') as HTMLElement;
  const onOff = () => (Sound.muted ? 'SOUND: OFF' : 'SOUND: ON');
  let blipT = 0;
  const show = () => {
    $('mSound').textContent = onOff(); $('sndAll').textContent = onOff();
    $('sndAll').classList.toggle('off', Sound.muted);
    for (const [id, v] of [['sndRadio', Sound.radioVol], ['sndFx', Sound.fxVol]] as const) {
      const pct = Math.round(v * 100);
      ($(id) as HTMLInputElement).value = String(pct);
      $(id + 'V').textContent = pct + '%';
    }
    $('sndNote').textContent = iOS && radio.plainSongs ? 'ON IPHONE SOME RADIO SONGS IGNORE THE SLIDER: SLIDE TO 0 TO MUTE THEM, OR USE THE PHONE\'S VOLUME BUTTONS.' : '';
  };
  const set = (which: 'radio' | 'fx', pct: number) => {
    const v = Math.round(Math.min(100, Math.max(0, pct)) / 5) * 5 / 100;
    if (which === 'radio') { Sound.setRadioVol(v); radio.level(); }
    else {
      Sound.setFxVol(v);
      // a little blip so you hear the new level (not on every pixel of a drag)
      const t = performance.now(); if (t - blipT > 140) { blipT = t; void Sound.sfx('blip', 0.6); }
    }
    show();
  };
  const wire = (which: 'radio' | 'fx', id: string) => {
    const input = $(id) as HTMLInputElement;
    input.addEventListener('input', () => set(which, +input.value));
    // keep the drag inside the slider (the menu and the map underneath listen for taps too)
    for (const ev of ['pointerdown', 'touchstart'] as const) input.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    $(id + 'Dn').addEventListener('click', () => set(which, +input.value - 10));
    $(id + 'Up').addEventListener('click', () => set(which, +input.value + 10));
  };
  wire('radio', 'sndRadio'); wire('fx', 'sndFx');

  let open = false;
  const enter = () => { open = true; side.classList.add('snd'); title.textContent = 'SOUND'; Sound.unlock(); show(); radio.pause(false); };
  const back = () => { if (!open) return; open = false; side.classList.remove('snd'); title.textContent = 'PAUSED'; radio.pause(true); show(); };
  $('mSound').addEventListener('click', enter);
  $('sndBack').addEventListener('click', back);
  $('sndAll').addEventListener('click', () => { Sound.toggleMute(); radio.level(); show(); if (!Sound.muted) void Sound.sfx('blip', 0.6); });
  // Escape / Backspace inside the submenu goes back instead of closing the whole menu
  window.addEventListener('keydown', (e) => { if (open && (e.key === 'Escape' || e.key === 'Backspace') && !(e.target instanceof HTMLInputElement && e.target.type === 'text')) { e.preventDefault(); e.stopImmediatePropagation(); back(); } }, true);
  show();
  return {
    get open() { return open; },
    // the pause menu opened: always on the pause buttons
    reset() { if (open) { open = false; side.classList.remove('snd'); title.textContent = 'PAUSED'; } show(); },
    back,
  };
}
