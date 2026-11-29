// The map: a squeezed-down Orange Mound and Midtown. Not survey-accurate, but the streets are in the right order
// and the places sit where locals expect them: Park Ave through the Mound, Uncle T's at Park & Airways, the
// Fairgrounds between the Mound and Midtown, the trestle at Cooper & Young, the Square up on Madison.
// x runs east, z runs south (north is -z). One unit is one meter.

export interface Road { name: string; axis: 'x' | 'z'; c: number; a: number; b: number; w: number; lanes: 2 | 4 }

export const BOUNDS = { x0: -480, x1: 480, z0: -340, z1: 300 };

export const ROADS: Road[] = [
  { name: 'MADISON AVE', axis: 'x', c: -280, a: -480, b: -150, w: 12, lanes: 2 },
  { name: 'CENTRAL AVE', axis: 'x', c: -160, a: -480, b: 480, w: 12, lanes: 2 },
  { name: 'SOUTHERN AVE', axis: 'x', c: -15, a: -480, b: 480, w: 12, lanes: 2 },
  { name: 'YOUNG AVE', axis: 'x', c: 60, a: -480, b: -150, w: 10, lanes: 2 },
  { name: 'CARNES AVE', axis: 'x', c: 60, a: 110, b: 480, w: 10, lanes: 2 },
  { name: 'PARK AVE', axis: 'x', c: 160, a: -480, b: 480, w: 16, lanes: 4 },
  { name: 'COOPER ST', axis: 'z', c: -400, a: -340, b: 300, w: 12, lanes: 2 },
  { name: 'E PARKWAY', axis: 'z', c: -150, a: -340, b: 300, w: 16, lanes: 4 },
  { name: 'HOLLYWOOD ST', axis: 'z', c: 110, a: -340, b: 300, w: 12, lanes: 2 },
  { name: 'PENDLETON ST', axis: 'z', c: 250, a: -15, b: 300, w: 10, lanes: 2 },
  { name: 'AIRWAYS BLVD', axis: 'z', c: 400, a: -340, b: 300, w: 14, lanes: 4 },
];

export const RAIL_Z = -38;
export const SIDEWALK = 3;

export interface Rect { x0: number; z0: number; x1: number; z1: number }
export const rect = (x0: number, z0: number, x1: number, z1: number): Rect => ({ x0, z0, x1, z1 });
export const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
export const inside = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

// a road's paved rect, optionally grown (to include sidewalks)
export function roadRect(r: Road, grow = 0): Rect {
  const h = r.w / 2 + grow;
  return r.axis === 'x' ? rect(r.a, r.c - h, r.b, r.c + h) : rect(r.c - h, r.a, r.c + h, r.b);
}

// the places, kept clear of filler houses
export const LANDMARKS = {
  pit: rect(322, 96, 394, 152), // Uncle T's Pit, NW corner of Park & Airways, facing Park
  church: rect(262, 98, 310, 152), // New Hope, on Park
  moundHigh: rect(118, 170, 244, 298), // the high school stadium, south of Park
  moundPark: rect(256, -7, 394, 54), // community center, mural, court
  mill: rect(118, -7, 210, 54), // the old feed mill by the tracks
  fairgrounds: rect(-142, -7, 102, 152), // the big stadium and the lawn
  fairNorth: rect(-142, -154, 102, -44), // the coliseum, the water tower, a park
  overtonPark: rect(-480, -340, -150, -288), // trees and the band shell
  clockSquare: rect(-352, -272, -308, -232), // the Square's clock tower courtyard
  memorial: rect(-174, -184, -158, -168), // the soldier statue at E Parkway & Central
};

// which part of town a spot is in (for the name card and for what gets built there)
export type Zone = 'ORANGE MOUND' | 'THE FAIRGROUNDS' | 'COOPER-YOUNG' | 'OVERTON SQUARE' | 'OVERTON PARK' | 'MIDTOWN' | 'THE TRACKS';
export function zoneAt(x: number, z: number): Zone {
  if (x < -150) {
    if (z < -288) return 'OVERTON PARK';
    if (z < -215) return 'OVERTON SQUARE';
    if (z > -15 && x < -250) return 'COOPER-YOUNG';
    return 'MIDTOWN';
  }
  if (x < 110) return 'THE FAIRGROUNDS';
  if (z > -15) return 'ORANGE MOUND';
  if (z > -60) return 'THE TRACKS';
  return 'MIDTOWN';
}

// what gets built along a street at a spot
export type Style = 'shotgun' | 'bungalow' | 'shop' | 'none';
export function styleAt(x: number, z: number, road: Road): Style {
  const zone = zoneAt(x, z);
  if (zone === 'THE FAIRGROUNDS' || zone === 'OVERTON PARK') return 'none';
  if (zone === 'OVERTON SQUARE') return road.name === 'MADISON AVE' || road.name === 'COOPER ST' ? 'shop' : 'bungalow';
  if (zone === 'COOPER-YOUNG') return (road.name === 'COOPER ST' && z < 110) || (road.name === 'YOUNG AVE' && x < -300) ? 'shop' : 'bungalow';
  if (zone === 'ORANGE MOUND') {
    if (road.name === 'PARK AVE' || road.name === 'AIRWAYS BLVD') return (Math.floor(x / 37) + Math.floor(z / 41)) % 3 === 0 ? 'bungalow' : 'shop';
    return 'shotgun';
  }
  if (zone === 'THE TRACKS') return 'none';
  return 'bungalow';
}

// cross streets of a road, as the coordinate along it
export function crossings(r: Road): number[] {
  const out: number[] = [];
  for (const o of ROADS) {
    if (o.axis === r.axis) continue;
    if (o.c > r.a - 1 && o.c < r.b + 1 && r.c > o.a - 1 && r.c < o.b + 1) out.push(o.c);
  }
  return out.sort((a, b) => a - b);
}

// the traffic lights all run one cycle: east-west streets go first, then north-south
export const SIGNAL_CYCLE = 24;
export function signalAt(axis: 'x' | 'z', t: number): 'g' | 'y' | 'r' {
  const u = ((t % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  if (axis === 'x') return u < 9.5 ? 'g' : u < 12 ? 'y' : 'r';
  return u < 12 ? 'r' : u < 21.5 ? 'g' : 'y';
}
