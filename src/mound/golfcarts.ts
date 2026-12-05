// Golf carts: a row of plain two-seat carts parked by the clubhouse of every golf course on the real map, free to take
// and drive anywhere (Jack, 5 Dec 2026). Same chassis as NINO's cart (activation.ts `makeCart` with a `GolfLook`), but
// course paint, no names, no lights, a bag well with two bags, a cart number on the nose; Mane sits at the wheel.
// The courses on the map (OSM leisure=golf_course inside memphis.json's area):
//   Overton Park 9: south of the Abe Goodman Golf Clubhouse, between it and Golf Dr (overtonpark.ts draws the course)
//   Memphis Country Club: along the clubhouse's north wall off Central Ave (the map's 18 greens east of Goodwyn)
// Hooked from game/pit.ts after the curb cars (`addVeh` names them GOLF CART).
import { makeCart, type GolfLook } from './activation';
import { optimizeCar, type CarModel } from './models';

export interface GolfRow { course: string; x: number; z: number; /** along the row */ dx: number; dz: number; yaw: number; n: number; body: string; seat: string }
export const GOLF_ROWS: GolfRow[] = [
  { course: 'OVERTON PARK 9', x: 779.5, z: -1492, dx: 2.3, dz: 0, yaw: 0, n: 5, body: '#ecebe4', seat: '#c9b48e' },
  { course: 'MEMPHIS COUNTRY CLUB', x: 3535, z: 1463, dx: 2.3, dz: 0, yaw: Math.PI, n: 5, body: '#2e5a3c', seat: '#e8e2d0' },
];
export const GOLF_TIP: [string, string] = ['GOLF CART', 'TOPS OUT AROUND 19 MPH. STAY OFF THE GREENS'];

export function makeGolfCart(look: GolfLook, low: boolean): CarModel {
  const m = optimizeCar(makeCart(low, look).model); // one mesh a material (the wheels and windshield stay their own)
  m.root.userData.rideTip = GOLF_TIP;
  return m;
}

/** park every course's row; `low` (phones) parks three a course */
export function parkGolfCarts(add: (m: CarModel, x: number, z: number, yaw: number) => void, low: boolean) {
  for (const r of GOLF_ROWS) for (let i = 0; i < (low ? Math.min(3, r.n) : r.n); i++)
    add(makeGolfCart({ body: r.body, seat: r.seat, num: i + 1 }, low), r.x + r.dx * i, r.z + r.dz * i, r.yaw);
}
