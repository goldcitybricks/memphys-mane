// Commercial businesses come from Jack's brand bible (brandbible.json, made by tools/mound/brand_bible.py from his
// MEMPHYS Brand Bible sheet): the single source of truth for every brand's game name, palette, sign style, slogan,
// hours, uniforms, vehicles, radio spot, products and gameplay. All of it is fictional design, never real-world data,
// and a real brand never appears on a sign.
//
// The registry (registry.ts) says which building carries which real brand (its OpenStreetMap brand tag, a branded POI
// inside it, or a name that starts with a known brand). The brand kit then dresses that building: its sign band takes
// the brand's colors and lettering, its awnings the palette, and its lot the brand's roadside sign (sitekits.ts). The
// building itself keeps its real footprint, orientation and its district's walls. A brand with no entry in the bible
// gets the trade word for its category, never its real name.
import bible from './brandbible.json';
import type { RealData } from './real';

export type BrandFont = 'italic' | 'serif' | 'script' | 'condensed' | 'rounded' | 'slab' | 'sans';
export interface Brand {
  name: string; cat: string; locations: number; pal: string[]; font: BrandFont; road: 'pylon' | 'monument' | 'blade' | 'panel';
  hours: [number, number] | null; days: 'wk' | 'all';
  logo: string; palette: string; exterior: string; night: string; roadside: string; uniforms: string; vehicles: string;
  slogan: string; radio: string; hours_npc: string; products: string; gameplay: string; status: string;
}
export const BIBLE = bible.brands as unknown as Record<string, Brand>;
export const BRAND_NAMES: Record<string, string> = Object.fromEntries(Object.entries(BIBLE).map(([k, b]) => [k, b.name]));

// the real brand on a building (for the inspector), or ''
export const realBrandOf = (D: RealData, bi: number) => D.reg?.br?.[bi] ?? '';
export const brandOf = (D: RealData, bi: number): Brand | null => BIBLE[realBrandOf(D, bi)] ?? null;
// what a sign on this building says for its brand: the game name, or null (no brand, or one not in the bible)
export const brandSign = (D: RealData, bi: number): string | null => brandOf(D, bi)?.name ?? null;
// true when the building carries a brand the bible doesn't cover yet (its sign must not use the real name)
export const unnamedBrand = (D: RealData, bi: number) => { const b = realBrandOf(D, bi); return !!b && !BIBLE[b]; };

// the sign colors: the brand's main color behind, and whichever palette color reads best on it for the letters
const lum = (h: string) => { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export function brandColors(b: Brand) {
  const pal = b.pal.length ? b.pal : ['#1e2c50', '#ffffff'];
  const bg = pal[0], fg = [...pal.slice(1), '#ffffff', '#1a1a1a'].reduce((best, c) => (contrast(bg, c) > contrast(bg, best) ? c : best));
  const accent = pal.find((c) => c !== bg && c !== fg) ?? fg;
  return { bg, fg, accent };
}
// canvas lettering for a sign in the brand's style (the device's own fonts; each falls back to a plain one)
export function fontCss(f: BrandFont | undefined, px: number) {
  switch (f) {
    case 'italic': return `italic bold ${px}px Arial, sans-serif`;
    case 'serif': return `bold ${px}px Georgia, "Times New Roman", serif`;
    case 'script': return `italic bold ${px}px "Brush Script MT", "Segoe Script", cursive`;
    case 'condensed': return `bold ${px}px Impact, "Arial Narrow", sans-serif`;
    case 'rounded': return `bold ${px}px "Arial Rounded MT Bold", Verdana, sans-serif`;
    case 'slab': return `bold ${px}px Rockwell, "Courier New", serif`;
    default: return `bold ${px}px "Arial Black", Arial, sans-serif`;
  }
}
// is it open at this hour of the day (0-24), by the bible's fictional hours
export function openAt(b: Brand, h: number, weekday = true) {
  if (b.days === 'wk' && !weekday) return false;
  if (!b.hours) return true;
  const [o, c] = b.hours; return (h >= o && h < c) || (c > 24 && h < c - 24);
}

// a place name that starts with a brand ("Starbucks Coffee", "Walgreens #1234"): the game name, else the name itself
const words = (v: string) => v.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
const BY_WORDS = Object.keys(BRAND_NAMES).map((k) => [words(k), k] as const).sort((a, b) => b[0].length - a[0].length);
export function gameName(name: string, brand?: string) {
  if (brand) return BRAND_NAMES[brand] ?? null; // a brand the bible doesn't cover: no name at all
  const w = words(name);
  for (const [kw, k] of BY_WORDS) if (kw.every((x, i) => w[i] === x)) return BRAND_NAMES[k];
  return name;
}

// the brand kit on a storefront: the district preset with the brand's awnings and sign band swapped in (walls,
// windows and shell stay the district's). One clone per brand and preset.
type Dressable = { awnings: string[]; awning: number; bands: [string, string][] };
const kitCache = new WeakMap<object, Map<string, Dressable>>();
export function brandKit<P extends Dressable>(D: RealData, bi: number, P: P): { P: P; band: [string, string] | null; font?: BrandFont } {
  const b = brandOf(D, bi); if (!b) return { P, band: null };
  let m = kitCache.get(P); if (!m) kitCache.set(P, (m = new Map()));
  const { bg, fg, accent } = brandColors(b), band: [string, string] = [bg, fg];
  let q = m.get(b.name) as P | undefined;
  if (!q) { q = { ...P, awnings: [bg, accent], awning: Math.max(P.awning, 0.6), bands: [band] }; m.set(b.name, q); }
  return { P: q, band, font: b.font };
}
