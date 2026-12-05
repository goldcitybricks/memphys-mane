// Mane's face: the printed face comes off the can label (mane_blank.jpg) and goes back on as two thin strips of can
// just over it, upper (brows, eyes, nose) and lower (mouth), each showing one cell of mane_face.png. Changing his look
// only rewrites the strips' UVs (22 vertices each): no new textures, no shader, one extra 1024x768 image.
// The atlas comes from tools/mound/mane_face.py; cell 0 of each half is the printed art itself.
import * as THREE from 'three';

declare const __BUILD__: string;

export type Mood = 'smirk' | 'shock' | 'grit' | 'grin' | 'dizzy' | 'worried' | 'wince' | 'sip';
// [upper cell, lower cell, upper cell while blinking (-1: no blink)]
const LOOK: Record<Mood, [number, number, number]> = {
  smirk: [0, 0, 1], shock: [2, 1, 1], grit: [3, 2, 1], grin: [4, 3, -1],
  dizzy: [5, 4, -1], worried: [6, 5, 1], wince: [7, 7, -1], sip: [1, 6, -1],
};
export const MOODS = Object.keys(LOOK) as Mood[];

// the label's mapping (models.ts makeMane): 1536 x 768 wrapped from theta = PI, from y1 at the top down to y0
const LW = 1536, LH = 768;
// the strips, in label pixels (same as UP / LO in mane_face.py), 341 x 256
const STRIPS = [[515, 232], [510, 420]] as const;
const SW = 341, SH = 256;

let atlas: THREE.Texture | null = null;
function faceTex() {
  if (!atlas) {
    atlas = new THREE.TextureLoader().load('assets/mound/mane_face.png?v=' + __BUILD__);
    atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  }
  return atlas;
}

export interface FaceCues {
  down: boolean; busted: boolean; hyd: number; heat: number; aim: boolean; fight: boolean; sip: boolean;
  fall: boolean; air: boolean; cash: number; shake: number; glow: boolean;
}

export class ManeFace {
  private strips: { uv: THREE.BufferAttribute; base: Float32Array; cell: number }[] = [];
  private flashM: Mood | null = null; private flashT = 0; private flashP = 0;
  private blinkT = 2; private blinkOn = 0;
  private last: FaceCues | null = null;
  private sipped = false;
  pinned: Mood | null = null;
  mood: Mood = 'smirk';

  /** label: the can's printed cylinder (radius r, from y0 to y1), the strips go on its parent */
  constructor(label: THREE.Mesh, r: number, y0: number, y1: number) {
    const lm = label.material as THREE.MeshStandardMaterial;
    const mat = new THREE.MeshStandardMaterial({
      map: faceTex(), emissiveMap: faceTex(), color: lm.color, emissive: lm.emissive, roughness: lm.roughness, metalness: lm.metalness,
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    for (const [px, py] of STRIPS) {
      const t0 = Math.PI + (px / LW) * Math.PI * 2, tl = (SW / LW) * Math.PI * 2;
      const top = y1 - (py / LH) * (y1 - y0), bot = y1 - ((py + SH) / LH) * (y1 - y0);
      const g = new THREE.CylinderGeometry(r * 1.004, r * 1.004, top - bot, 12, 1, true, t0, tl);
      const m = new THREE.Mesh(g, mat);
      m.position.copy(label.position); m.position.y = (top + bot) / 2;
      m.receiveShadow = true; m.castShadow = false; m.renderOrder = 1;
      label.parent!.add(m);
      const uv = g.getAttribute('uv') as THREE.BufferAttribute;
      this.strips.push({ uv, base: Float32Array.from(uv.array as Float32Array), cell: -1 });
    }
    this.show('smirk', false);
  }

  private setCell(half: 0 | 1, cell: number) {
    const s = this.strips[half];
    if (s.cell === cell) return;
    s.cell = cell;
    const col = cell % 4, row = half * 2 + Math.floor(cell / 4);
    const a = s.uv.array as Float32Array;
    for (let i = 0; i < a.length; i += 2) { a[i] = (col + s.base[i]) / 4; a[i + 1] = 1 - (row + 1 - s.base[i + 1]) / 4; }
    s.uv.needsUpdate = true;
  }
  private show(m: Mood, blink: boolean) {
    const [u, l, b] = LOOK[m];
    this.setCell(0, blink && b >= 0 ? b : u); this.setCell(1, l);
    this.mood = m;
  }
  /** a quick reaction for sec seconds; a stronger one (prio) cuts in over a weaker one */
  react(m: Mood, sec: number, prio = 1) {
    if (this.flashT > 0 && prio < this.flashP) return;
    this.flashM = m; this.flashT = sec; this.flashP = prio;
  }

  step(dt: number, c: FaceCues) {
    const was = this.last;
    if (was) {
      // money in: a big gold grin; a knock (a crash, a hit): shock in a ride, a wince on foot; losing water: a wince
      if (c.cash > was.cash) this.react('grin', 1.8, 1);
      if (c.shake - was.shake > 0.22) this.react('shock', 0.8, 2);
      if (c.hyd < was.hyd - 1.5) this.react('wince', 0.55, 3);
    }
    // the last gulp of a cold one: AHH
    if (this.sipped && !c.sip) this.react('grin', 1.6, 2);
    this.sipped = c.sip;
    this.last = { ...c };
    this.flashT = Math.max(0, this.flashT - dt);
    let m: Mood;
    if (this.pinned) m = this.pinned;
    else if (c.down) m = 'dizzy';
    else if (c.busted) m = 'worried';
    else if (c.sip) m = 'sip';
    else if (this.flashT > 0 && this.flashM) m = this.flashM;
    else if (c.fall || c.air) m = 'shock';
    else if (c.aim || c.fight) m = 'grit';
    else if (c.hyd < 25 || c.heat >= 3) m = 'worried';
    else if (c.glow) m = 'grin';
    else m = 'smirk';
    // blinks every few seconds, now and then a double
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blinkOn = 0.13; this.blinkT = Math.random() < 0.2 ? 0.28 : 2.2 + Math.random() * 3.6; }
    this.blinkOn = Math.max(0, this.blinkOn - dt);
    this.show(m, this.blinkOn > 0 && !this.pinned);
  }
}
