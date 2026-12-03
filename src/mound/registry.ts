// The building registry (tools/mound/osm_registry.py): what each building in the map is, according to OpenStreetMap,
// and how sure we are. The district (kit.ts) decides how a building looks; this decides what it is for, and so which
// site kit dresses it (sitekits.ts): pumps under a gas station's canopy, a steeple on a church, docks on a warehouse.
//
// Confidence is kept next to everything and shown in the inspector (?inspect): what a site kit adds (pumps,
// bollards, a parked trailer) is generated to suit the category, never real-world data.

declare const __BUILD__: string;

export const CONF = ['Unknown', 'Inferred', 'Verified (broad)', 'Verified'] as const;
export interface GasSite { k: 'gas'; f: number; s: number; c: number[] } // confidence, the store's building, its canopies
export interface Registry {
  cats: string[]; conf: string[];
  c: number[]; k: number[]; // per building: category index, confidence 0..3
  sites: GasSite[];
  br?: Record<string, string>; // building index -> its real brand (signs show the game name: brands.ts)
}
// the developer file: loaded only by the inspector
export interface RegistryTags {
  id: string[]; why: string[]; tags: Record<string, string>[]; pois: Record<string, Record<string, string>[]>; sites: string[];
}

export async function loadRegistry(): Promise<Registry | null> {
  try {
    const r = await fetch(`assets/mound/registry.json?v=${__BUILD__}`);
    return r.ok ? ((await r.json()) as Registry) : null;
  } catch { return null; }
}
let tagsP: Promise<RegistryTags | null> | null = null;
export function loadRegistryTags() {
  return (tagsP ??= fetch(`assets/mound/registry-tags.json?v=${__BUILD__}`).then((r) => (r.ok ? (r.json() as Promise<RegistryTags>) : null)).catch(() => null));
}

export const catOf = (R: Registry | null | undefined, bi: number) => (R ? R.cats[R.c[bi]] ?? 'unknown' : 'unknown');
export const confOf = (R: Registry | null | undefined, bi: number) => (R ? R.k[bi] ?? 0 : 0);
