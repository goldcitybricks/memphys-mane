// Real brands never appear on a sign: each gets the game name Jack approved (brands.json, from his
// MEMPHYS_Brand_Conversion sheet, 3 Dec 2026). The registry (registry.ts) says which building carries which brand,
// from its OpenStreetMap brand tag, a branded POI inside it, or a name that starts with a known brand. A brand with no
// approved name gets the trade word for its category instead, never its real name.
import data from './brands.json';
import type { RealData } from './real';

export const BRAND_NAMES: Record<string, string> = data.brands;
// the real brand on a building (for the inspector), or ''
export const realBrandOf = (D: RealData, bi: number) => D.reg?.br?.[bi] ?? '';
// what a sign on this building says for its brand: the game name, or null (no brand, or one not yet named)
export const brandSign = (D: RealData, bi: number): string | null => { const b = realBrandOf(D, bi); return b ? BRAND_NAMES[b] ?? null : null; };
// true when the building carries a brand that has no approved game name yet (its sign must not use the real name)
export const unnamedBrand = (D: RealData, bi: number) => { const b = realBrandOf(D, bi); return !!b && !BRAND_NAMES[b]; };
// a place name that starts with a brand ("Starbucks Coffee", "Walgreens #1234"): the game name, else the name itself
const words = (v: string) => v.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
const BY_WORDS = Object.keys(BRAND_NAMES).map((k) => [words(k), k] as const).sort((a, b) => b[0].length - a[0].length);
export function gameName(name: string, brand?: string) {
  if (brand) return BRAND_NAMES[brand] ?? null; // a brand with no game name yet: no name at all
  const w = words(name);
  for (const [kw, k] of BY_WORDS) if (kw.every((x, i) => w[i] === x)) return BRAND_NAMES[k];
  return name;
}
