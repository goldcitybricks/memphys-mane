// Places on the real map you can buy and use: save spots (a small and a large one in every district), the
// MEMPHYS Water retail partners (each has a MEMPHYS machine out front) and the car washes.
// Coordinates are on the real map (x east, z south, meters). `road` is the street the place fronts, `at` a point on
// that street, and `toward` a point on the side of the street the place is on (the building, or the shop).
import type { RealData } from './real';

export type Size = 'SMALL' | 'LARGE' | 'STARTER';
export interface PlaceDef { id: string; name: string; price: number; size: Size; d: number; road: string; at: [number, number]; toward: [number, number] }
export interface PartnerDef { shop: string; addr: string; road: string; at: [number, number]; toward: [number, number]; note?: string }
export interface WashDef { name: string; addr: string; road: string; at: [number, number]; note?: string }

// district numbers are the guide's (cast.ts DISTRICTS); each spot is on a real building of the right size
export const SAVE_SPOTS: PlaceDef[] = [
  { id: 'r-om-s', d: 1, size: 'SMALL', price: 300, name: 'THE SHOTGUN ON BALTIMORE', road: 'Baltimore Street', at: [2469.0, 2332.7], toward: [2451.9, 2332.6] },
  { id: 'r-om-l', d: 1, size: 'LARGE', price: 1200, name: 'THE PARK AVE FOURPLEX', road: 'Park Avenue', at: [2482.4, 2416.0], toward: [2481.8, 2438.9] },
  { id: 'r-fg-s', d: 2, size: 'SMALL', price: 350, name: 'THE MIDLAND AVE BUNGALOW', road: 'Midland Avenue', at: [2202.5, 1115.6], toward: [2202.0, 1129.8] },
  { id: 'r-fg-l', d: 2, size: 'LARGE', price: 1500, name: 'THE HOME RUN LANE LOFTS', road: 'Home Run Lane', at: [2027.4, 827.4], toward: [2061.9, 828.8] },
  { id: 'r-cy-s', d: 3, size: 'SMALL', price: 400, name: 'THE YOUNG AVE COTTAGE', road: 'Young Avenue', at: [703.7, 1143.8], toward: [702.9, 1165.8] },
  { id: 'r-cy-l', d: 3, size: 'LARGE', price: 1500, name: 'THE FELIX AVE TRIPLEX', road: 'Felix Avenue', at: [777.2, 1256.3], toward: [778.2, 1235.1] },
  { id: 'r-md-s', d: 4, size: 'SMALL', price: 350, name: 'THE WAR MEMORIAL BUNGALOW', road: 'War Memorial Drive', at: [-1155.0, -1057.0], toward: [-1177.6, -1053.2] },
  { id: 'r-md-l', d: 4, size: 'LARGE', price: 1600, name: 'THE MADISON AVE FLATS', road: 'Madison Avenue', at: [-1217.2, -953.3], toward: [-1213.4, -983.0] },
  { id: 'r-os-s', d: 5, size: 'SMALL', price: 450, name: 'THE MONROE AVE STUDIO', road: 'Monroe Avenue', at: [922.3, -589.2], toward: [925.1, -612.6] },
  { id: 'r-os-l', d: 5, size: 'LARGE', price: 1800, name: 'THE FLORENCE ST LOFT', road: 'Florence Street', at: [731.4, -726.7], toward: [709.1, -729.5] },
  { id: 'r-op-s', d: 6, size: 'SMALL', price: 500, name: 'THE PRENTISS PLACE COTTAGE', road: 'Prentiss Place', at: [392.3, -2212.1], toward: [395.3, -2237.5] },
  { id: 'r-op-l', d: 6, size: 'LARGE', price: 2200, name: 'THE McLEAN BLVD MANOR', road: 'North McLean Boulevard', at: [238.1, -2596.3], toward: [217.9, -2598.6] },
  { id: 'r-ct-s', d: 7, size: 'SMALL', price: 300, name: 'THE MERRIWETHER SHOTGUN', road: 'Merriwether Avenue', at: [-2330.0, -1870.3], toward: [-2332.3, -1851.5] },
  { id: 'r-ct-l', d: 7, size: 'LARGE', price: 1600, name: 'THE RED SOX LANE LOFTS', road: 'Red Sox Lane West', at: [-2546.3, -2081.1], toward: [-2586.8, -2086.3] },
  { id: 'r-me-s', d: 8, size: 'SMALL', price: 300, name: 'THE ORLEANS ST ROOM', road: 'North Orleans Street', at: [-3456.8, -1263.4], toward: [-3466.2, -1267.8] },
  { id: 'r-me-l', d: 8, size: 'LARGE', price: 1400, name: 'THE COURT AVE APARTMENTS', road: 'Court Avenue', at: [-3344.4, -1329.9], toward: [-3351.6, -1306.5] },
  { id: 'r-dt-s', d: 9, size: 'SMALL', price: 600, name: 'THE JEFFERSON AVE STUDIO', road: 'Jefferson Avenue', at: [-4599.4, -1857.6], toward: [-4595.8, -1868.5] },
  { id: 'r-dt-l', d: 9, size: 'LARGE', price: 3000, name: 'THE MADISON AVE PENTHOUSE', road: 'Madison Avenue', at: [-4842.9, -1692.8], toward: [-4836.2, -1713.6] },
  // the free one everybody starts with, a short walk from Uncle T's pit
  { id: 'r-bs-0', d: 10, size: 'STARTER', price: 0, name: 'THE RUFUS THOMAS ROOM', road: 'Rufus Thomas Boulevard', at: [-4644.2, -1067.4], toward: [-4657.9, -1069.0] },
  { id: 'r-bs-s', d: 10, size: 'SMALL', price: 550, name: 'THE GEORGE W. LEE STUDIO', road: 'Lieutenant George W. Lee Avenue', at: [-4850.3, -982.7], toward: [-4846.6, -994.2] },
  { id: 'r-bs-l', d: 10, size: 'LARGE', price: 2500, name: 'THE PEABODY PLACE SUITE', road: 'Peabody Place', at: [-4794.1, -1171.6], toward: [-4802.3, -1146.7] },
  { id: 'r-sm-s', d: 11, size: 'SMALL', price: 450, name: 'THE SHOTGUN ON S 2ND', road: 'South 2nd Street', at: [-5151.0, -4.4], toward: [-5173.5, -5.2] },
  { id: 'r-sm-l', d: 11, size: 'LARGE', price: 2000, name: 'THE BUTLER AVE LOFT', road: 'East Butler Avenue', at: [-4956.0, -395.9], toward: [-4956.7, -370.5] },
  { id: 'r-rf-s', d: 12, size: 'SMALL', price: 550, name: 'THE TALBOT AVE STUDIO', road: 'Talbot Avenue', at: [-5325.3, -747.9], toward: [-5337.2, -727.3] },
  { id: 'r-rf-l', d: 12, size: 'LARGE', price: 2200, name: 'THE TALBOT AVE RIVER LOFT', road: 'Talbot Avenue', at: [-5214.2, -680.9], toward: [-5223.0, -666.7] },
  { id: 'r-mi-s', d: 13, size: 'SMALL', price: 600, name: 'THE SAND BAR COTTAGE', road: 'Sand Bar Loop', at: [-5087.4, -2868.3], toward: [-5088.6, -2861.4] },
  { id: 'r-mi-l', d: 13, size: 'LARGE', price: 2500, name: 'THE NIGHT SAIL HOUSE', road: 'Night Sail Drive South', at: [-5145.9, -2707.1], toward: [-5169.1, -2711.2] },
  { id: 'r-up-s', d: 14, size: 'SMALL', price: 300, name: 'THE LANE AVE SHOTGUN', road: 'Lane Avenue', at: [-3237.7, -2409.9], toward: [-3240.8, -2390.8] },
  { id: 'r-up-l', d: 14, size: 'LARGE', price: 1300, name: 'THE GENE LOGAN APARTMENTS', road: 'Gene Logan Boulevard', at: [-3121.7, -2546.6], toward: [-3128.7, -2525.1] },
  { id: 'r-so-s', d: 15, size: 'SMALL', price: 250, name: 'THE EDITH AVE SHOTGUN', road: 'Edith Avenue', at: [-2963.0, 1477.2], toward: [-2962.4, 1457.7] },
  { id: 'r-so-l', d: 15, size: 'LARGE', price: 1100, name: 'THE NEPTUNE ST FOURPLEX', road: 'Neptune Street', at: [-2999.8, 1463.0], toward: [-3027.9, 1462.0] },
];

// MEMPHYS Water retail partners (Jack's list, 1 Dec 2026; real names, his call). Each gets a MEMPHYS machine
// out front on the sidewalk. Positions are worked out from the street grid and the map's shop points.
export const PARTNERS: PartnerDef[] = [
  { shop: "FAT CHARLIE'S SPEAKEASY", addr: '107 Harbor Town Square', road: 'Island Drive', at: [-5152.6, -2938.5], toward: [-5137.6, -2938.5], note: 'Harbor Town is past the north edge of the map: the machine is at the top of Island Drive, the closest spot on Mud Island' },
  { shop: 'PYRAMID WINE & SPIRITS', addr: '120 A.W. Willis Ave', road: 'North 2nd Street', at: [-4266.2, -2937.4], toward: [-4281.2, -2937.4], note: 'A.W. Willis is right on the north edge: the machine is on N 2nd at the corner' },
  { shop: 'WRAPZODY GOURMET WRAPZ DELI', addr: '99 N Main St', road: 'North Main Street', at: [-4739.0, -1893.3], toward: [-4724.0, -1893.3] },
  { shop: 'SMOKERS OUTLET', addr: '6 S Main St', road: 'South Main Street', at: [-4813.2, -1669.7], toward: [-4798.2, -1669.7] },
  { shop: 'DOWNTOWN WINE & SPIRITS', addr: '105 Madison Ave', road: 'Madison Avenue', at: [-4779.1, -1672.5], toward: [-4779.1, -1657.5] },
  { shop: "MACIEL'S TORTAS & TACOS", addr: '45 S Main St', road: 'South Main Street', at: [-4827.0, -1627.0], toward: [-4812.0, -1627.0] },
  { shop: '901 SMOKEY MART', addr: '26 S 2nd St', road: 'South 2nd Street', at: [-4700.0, -1623.8], toward: [-4715.0, -1623.8] },
  { shop: 'STIX EXPRESS DOWNTOWN', addr: '150 Peabody Place (entrance on S 2nd St)', road: 'South 2nd Street', at: [-4835.3, -1213.7], toward: [-4820.3, -1213.7] },
  { shop: 'ESCO MEMPHIS', addr: '158 Lt. George W. Lee Ave', road: 'Lieutenant George W. Lee Avenue', at: [-4881.4, -992.6], toward: [-4881.4, -1007.6] },
  { shop: 'ELECTRIC TACOS', addr: '310 Beale St', road: 'Beale Street', at: [-4700.0, -1052.1], toward: [-4700.0, -1067.1] },
  { shop: 'WALKING PANTS CURIOSITIES', addr: '153 Beale St', road: 'Beale Street', at: [-4829.2, -1088.9], toward: [-4829.2, -1103.9] },
  { shop: "RENEE'S SANDWICH SHOP", addr: '202 GE Patterson Ave', road: 'East G. E. Patterson Avenue', at: [-5044.2, -304.6], toward: [-5044.2, -289.6] },
  { shop: 'VALERO', addr: '630 S B.B. King Blvd', road: 'South B. B. King Boulevard', at: [-4979.8, -110.1], toward: [-4994.8, -110.1] },
  { shop: "MACIEL'S TORTAS & TACOS MIDTOWN", addr: '820 S Cooper St', road: 'South Cooper Street', at: [823.7, 920.1], toward: [808.7, 920.1] },
  { shop: 'MARATHON', addr: '943 East Parkway S', road: 'East Parkway South', at: [1413.3, 1138.1], toward: [1398.3, 1138.1] },
];

// the drive-through car washes, over the street out front
export const REAL_WASHES: WashDef[] = [
  { name: 'MANE ST SUDS', addr: '2019 Union Ave', road: 'Union Avenue', at: [639.7, -492.1] },
  { name: 'MANE ST SUDS', addr: '3294 Poplar Ave', road: 'Poplar Avenue', at: [3699.5, -213.9], note: 'the real address is about half a mile past the east edge of the map: the wash is on Poplar just inside it' },
];

export interface RoadSpot { x: number; z: number; dx: number; dz: number; w: number }
// the exact point on the named street nearest (x, z), with the street's heading and width there
export function roadSpot(D: RealData, road: string, x: number, z: number): RoadSpot | null {
  let best: RoadSpot | null = null, bd = Infinity;
  for (const r of D.roads) {
    if (r.n !== road) continue;
    const p = r.p;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], az = p[i - 1], dx = p[i] - ax, dz = p[i + 1] - az, L2 = dx * dx + dz * dz;
      if (L2 < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      const px = ax + t * dx, pz = az + t * dz, d = Math.hypot(px - x, pz - z);
      if (d < bd) { const L = Math.sqrt(L2); bd = d; best = { x: px, z: pz, dx: dx / L, dz: dz / L, w: r.w }; }
    }
  }
  return best;
}
// which side of the street (x, z) is on: the unit vector from the middle of the street toward it
export function sideToward(s: RoadSpot, x: number, z: number) {
  const nx = -s.dz, nz = s.dx, k = (x - s.x) * nx + (z - s.z) * nz >= 0 ? 1 : -1;
  return { nx: nx * k, nz: nz * k };
}
