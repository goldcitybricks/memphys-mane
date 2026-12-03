// The 15 districts the exploration systems count by (same list as tools/explore/spots.py). Mud Island is its own
// box; everywhere else goes to the nearest anchor.
export const DISTRICTS: [string, number, number][] = [
  ['RIVERFRONT', -5300, -700], ['MUD ISLAND', -5280, -1900], ['DOWNTOWN', -4750, -1750], ['BEALE STREET', -4760, -1060],
  ['SOUTH MAIN', -5000, -250], ['UPTOWN', -3900, -2600], ['MEDICAL DISTRICT', -3300, -1300], ['CROSSTOWN', -2300, -1900],
  ['MIDTOWN', -1200, -1000], ['OVERTON PARK', 700, -2150], ['OVERTON SQUARE', 950, -600], ['COOPER-YOUNG', 700, 1150],
  ['THE FAIRGROUNDS', 1900, 850], ['ORANGE MOUND', 2450, 2350], ['SOUTH MEMPHIS', -2900, 1600],
];
const MUD = [-5450, -5073, -2534, -1343];
export function districtOf(x: number, z: number) {
  if (x > MUD[0] && x < MUD[1] && z > MUD[2] && z < MUD[3]) return 'MUD ISLAND';
  let best = DISTRICTS[0], bd = Infinity;
  for (const d of DISTRICTS) { if (d[0] === 'MUD ISLAND') continue; const k = (d[1] - x) ** 2 + (d[2] - z) ** 2; if (k < bd) { bd = k; best = d; } }
  return best[0];
}
// the playable box (memphis.json `box`): x east, z south, meters from 35.1300 N, 90.0000 W
export const PLAY_BOX = { x0: -5750, z0: -2950, x1: 3850, z1: 3450 };
export const inPlay = (x: number, z: number, m = 0) => x > PLAY_BOX.x0 + m && x < PLAY_BOX.x1 - m && z > PLAY_BOX.z0 + m && z < PLAY_BOX.z1 - m;
// meters on the real map from latitude/longitude (tools/mound/osm_build.py)
const LAT0 = 35.13, LON0 = -90.0, KX = Math.cos((LAT0 * Math.PI) / 180) * 111320, KZ = 110574;
export const fromLatLon = (lat: number, lon: number) => ({ x: (lon - LON0) * KX, z: -(lat - LAT0) * KZ });
