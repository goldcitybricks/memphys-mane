// Every texture in the free-roam level is painted on a canvas at load time: no image files, and it keeps the
// chunky early-2000s look (small textures, nearest-neighbor where it helps).
import * as THREE from 'three';

type Paint = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function canvasTex(w: number, h: number, paint: Paint, opts: { repeat?: boolean; pixel?: boolean } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  paint(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (opts.pixel) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; }
  t.anisotropy = 4;
  return t;
}

// seeded random so the town looks the same every visit
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function noise(g: CanvasRenderingContext2D, w: number, h: number, n: number, colors: string[], size = 2, seed = 1) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { g.fillStyle = colors[Math.floor(r() * colors.length)]; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), size, size); }
}

export const grassTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#5f7f3a'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 1400, ['#6d8f42', '#53712f', '#7a9a4a', '#4b6629', '#86a24f'], 2, 3);
  noise(g, w, h, 40, ['#7a7a44', '#6a6a3a'], 2, 9); // dry patches
}, { repeat: true });

export const dirtTex = () => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#8a6a44'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 500, ['#7a5c3a', '#9a7a52', '#6e5234'], 2, 5);
}, { repeat: true });

// one tile of road running along +x: asphalt, edge lines, dashed center (double yellow on the big streets)
export function roadTex(lanes: 2 | 4) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#3b3c42'; g.fillRect(0, 0, w, h);
    noise(g, w, h, 1600, ['#34353b', '#45464d', '#2e2f34', '#4c4d55'], 2, 11);
    // patches and cracks: this is Memphis
    g.fillStyle = 'rgba(30,30,36,0.35)'; g.fillRect(20, 30, 18, 10); g.fillRect(90, 84, 12, 14);
    g.strokeStyle = 'rgba(30,30,36,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(60, 10); g.lineTo(70, 30); g.lineTo(64, 50); g.stroke();
    g.fillStyle = '#d8d6cc'; g.fillRect(0, 3, w, 2); g.fillRect(0, h - 5, w, 2);
    g.fillStyle = '#e8b830';
    if (lanes === 4) { g.fillRect(0, h / 2 - 3, w, 2); g.fillRect(0, h / 2 + 1, w, 2); g.fillStyle = '#d8d6cc'; for (let x = 0; x < w; x += 32) { g.fillRect(x, h / 4, 16, 2); g.fillRect(x, (3 * h) / 4, 16, 2); } }
    else for (let x = 0; x < w; x += 32) g.fillRect(x, h / 2 - 1, 16, 2);
  }, { repeat: true });
}

export const asphaltTex = () => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#3b3c42'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 400, ['#34353b', '#45464d', '#2e2f34'], 2, 13);
}, { repeat: true });

export const sidewalkTex = () => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#a9a69c'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 300, ['#9d9a90', '#b5b2a8', '#8f8c83'], 2, 17);
  g.fillStyle = '#86837a'; g.fillRect(0, 0, w, 1); g.fillRect(0, 32, w, 1); g.fillRect(0, 0, 1, h);
}, { repeat: true });

export const lotTex = () => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#4a4b52'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 300, ['#43444a', '#55565e'], 2, 19);
  g.fillStyle = '#c8c4b8'; g.fillRect(0, 0, 1, 26);
}, { repeat: true });

export const railTex = () => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#6b5e50'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 500, ['#5e5246', '#7a6c5c', '#8a8070'], 2, 23);
  g.fillStyle = '#4a3624'; for (let x = 2; x < w; x += 10) g.fillRect(x, 14, 5, 36); // ties
  g.fillStyle = '#b8b8c0'; g.fillRect(0, 22, w, 3); g.fillRect(0, 40, w, 3); // rails
}, { repeat: true });

// house siding: horizontal boards, one window pair, a door. Tinted per house with vertex colors, so it's painted near-white.
export const sidingTex = () => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d9d5cc'; for (let y = 3; y < h; y += 5) g.fillRect(0, y, w, 1);
  const win = (x: number) => {
    g.fillStyle = '#ffffff'; g.fillRect(x - 1, 17, 14, 18);
    g.fillStyle = '#2b3550'; g.fillRect(x, 18, 12, 16);
    g.fillStyle = '#5a6a92'; g.fillRect(x, 18, 5, 7); g.fillStyle = '#ffffff'; g.fillRect(x, 25, 12, 1); g.fillRect(x + 6, 18, 1, 16);
  };
  win(6); win(46);
  g.fillStyle = '#ffffff'; g.fillRect(25, 22, 14, 42); g.fillStyle = '#7a4a2a'; g.fillRect(27, 24, 10, 40); g.fillStyle = '#e0b040'; g.fillRect(34, 44, 2, 2);
}, { pixel: true });

export const brickTex = (base = '#8e4a34') => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < h; y += 4) { g.fillRect(0, y, w, 1); for (let x = (y / 4) % 2 ? 0 : 4; x < w; x += 8) g.fillRect(x, y, 1, 4); }
  noise(g, w, h, 120, ['rgba(255,255,255,0.08)', 'rgba(0,0,0,0.12)'], 2, 29);
}, { repeat: true, pixel: true });

// shopfront: big glass, an awning stripe, a sign band left blank (the sign is its own mesh so each shop gets words)
export const shopTex = () => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#f2efe8'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < 30; y += 4) g.fillRect(0, y, w, 1);
  g.fillStyle = '#1e2638'; g.fillRect(4, 34, 56, 28);
  g.fillStyle = '#3c5078'; g.fillRect(6, 36, 20, 10); g.fillRect(38, 36, 20, 10);
  g.fillStyle = '#d8d2c0'; g.fillRect(31, 34, 2, 28);
  g.fillStyle = '#ffe08a'; g.fillRect(8, 52, 8, 6); g.fillRect(44, 50, 10, 8); // warm lights inside
  for (let x = 6; x < 58; x += 10) { g.fillStyle = '#2b3550'; g.fillRect(x, 8, 7, 14); g.fillStyle = '#5a6a92'; g.fillRect(x, 8, 3, 5); }
}, { pixel: true });

export const roofTex = () => canvasTex(32, 32, (g, w, h) => {
  g.fillStyle = '#e0ddd6'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.16)'; for (let y = 0; y < h; y += 3) for (let x = (y / 3) % 2 ? 0 : 2; x < w; x += 4) g.fillRect(x, y, 1, 3);
  for (let y = 2; y < h; y += 3) g.fillRect(0, y, w, 1);
}, { repeat: true, pixel: true });

// a sign: text on a colored board, sized by the caller
export function signTex(text: string, bg: string, fg: string, opts: { w?: number; h?: number; border?: string; font?: string } = {}) {
  const w = opts.w ?? 256, h = opts.h ?? 64;
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (opts.border) { g.strokeStyle = opts.border; g.lineWidth = Math.max(3, h / 14); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth); }
    g.fillStyle = fg;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = Math.floor(h * 0.62);
    g.font = `900 ${size}px ${opts.font ?? 'Impact, "Arial Black", sans-serif'}`;
    while (g.measureText(text).width > w * 0.9 && size > 8) { size -= 2; g.font = `900 ${size}px ${opts.font ?? 'Impact, "Arial Black", sans-serif'}`; }
    g.fillText(text, w / 2, h / 2 + 2);
  });
}

// Mane's label: cream can, gold MEMPHYS band, his face (eyes, brows, gold grill), drawn once around the cylinder
export const maneTex = () => canvasTex(256, 128, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#c9b475'); grad.addColorStop(0.5, '#fffbe6'); grad.addColorStop(1, '#c9b475');
  g.fillStyle = '#f2e6b8'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d8c88e'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
  // gold band low on the can
  g.fillStyle = '#c8901e'; g.fillRect(0, 92, w, 18);
  g.fillStyle = '#fff1a8'; g.font = '900 14px Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('MEMPHYS', w * 0.25, 101); g.fillText('MEMPHYS', w * 0.75, 101);
  // face sits at u = 0.25 (three's cylinder starts its UVs facing -z... we rotate the mesh so the face points +z)
  const fx = w * 0.25;
  g.fillStyle = '#1a1020';
  g.fillRect(fx - 26, 26, 16, 5); g.fillRect(fx + 10, 26, 16, 5); // brows
  g.fillStyle = '#ffffff'; g.fillRect(fx - 24, 33, 13, 17); g.fillRect(fx + 11, 33, 13, 17);
  g.fillStyle = '#1a1020'; g.fillRect(fx - 18, 37, 7, 11); g.fillRect(fx + 15, 37, 7, 11);
  // grin with the gold grill
  g.fillStyle = '#1a1020'; g.fillRect(fx - 20, 60, 40, 16);
  g.fillStyle = '#f5c542'; g.fillRect(fx - 18, 62, 36, 8);
  g.fillStyle = '#a8701a'; for (let x = fx - 18; x < fx + 18; x += 6) g.fillRect(x, 62, 1, 8);
  g.fillStyle = '#fff1a8'; g.fillRect(fx - 14, 63, 4, 2);
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  void grad;
});

export const memphysCanTex = (gold = false) => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = gold ? '#f5c542' : '#f2e6b8'; g.fillRect(0, 0, w, h);
  g.fillStyle = gold ? '#fff1a8' : '#c8901e'; g.fillRect(0, 26, w, 14);
  g.fillStyle = gold ? '#a8701a' : '#fff1a8'; g.font = '900 11px Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('MEMPHYS', w / 4, 33); g.fillText('MEMPHYS', (3 * w) / 4, 33);
});

// big painted wall murals (original art: shapes, not real people)
export function muralTex(kind: 'mound' | 'river' | 'keepers') {
  return canvasTex(512, 192, (g, w, h) => {
    if (kind === 'mound') {
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#f08a2e'); sky.addColorStop(1, '#ffd36a');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#c0501c'; g.beginPath(); g.arc(w / 2, h + 40, 150, Math.PI, 0); g.fill(); // the mound, orange
      g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(w / 2, 70, 34, 0, Math.PI * 2); g.fill();
      // a row of little shotgun houses on the mound
      for (let i = 0; i < 7; i++) { const x = 110 + i * 46, y = 132 - Math.sin((i / 6) * Math.PI) * 22; g.fillStyle = ['#f4f1ea', '#7fb0d8', '#e8c85a', '#9ac08a', '#f4f1ea', '#d88a8a', '#c9b8e8'][i]; g.fillRect(x, y, 24, 22); g.fillStyle = '#5a3a2a'; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 12, y - 12); g.lineTo(x + 27, y); g.fill(); g.fillStyle = '#3a2a1a'; g.fillRect(x + 9, y + 10, 6, 12); }
      g.fillStyle = '#1a1020'; g.font = '900 34px Impact, sans-serif'; g.textAlign = 'center'; g.fillText('ORANGE MOUND', w / 2, 40);
      g.font = '900 18px Impact, sans-serif'; g.fillText('EST. 1890  ·  BUILT BY US, FOR US', w / 2, h - 12);
    } else if (kind === 'river') {
      g.fillStyle = '#1c3f84'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 12) { g.fillStyle = y % 24 ? '#2a5bb8' : '#5ce1ff'; g.fillRect(0, y + Math.sin(y) * 3, w, 3); }
      g.fillStyle = '#f5c542'; g.font = '900 44px Impact, sans-serif'; g.textAlign = 'center'; g.fillText('THE WATER REMEMBERS', w / 2, h / 2 + 14);
    } else {
      g.fillStyle = '#4a2f6b'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f5c542'; g.font = '900 64px Impact, sans-serif'; g.textAlign = 'center'; g.fillText('901', w / 2, 92);
      g.font = '900 26px Impact, sans-serif'; g.fillStyle = '#fff1a8'; g.fillText('MIDTOWN · BLUFF CITY · M-TOWN', w / 2, 150);
      for (let i = 0; i < 40; i++) { g.fillStyle = ['#d43a3a', '#5ce1ff', '#9ac08a', '#f08a2e'][i % 4]; g.fillRect((i * 53) % w, (i * 31) % h, 6, 6); }
    }
  });
}

export const skyTex = () => canvasTex(4, 256, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#24306a');
  grad.addColorStop(0.35, '#6a6fb0');
  grad.addColorStop(0.55, '#e8a0a0');
  grad.addColorStop(0.68, '#ffc27a');
  grad.addColorStop(1, '#ffd9a0');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
});
