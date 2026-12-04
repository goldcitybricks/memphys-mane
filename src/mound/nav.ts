// Getting around the streets, for the units and trucks that chase or answer calls. The old neighborhood map routes
// on its own grid; the real map plugs one of these in so they drive the real Memphis streets.
export interface Pt { x: number; z: number }
export interface StreetNav {
  // the way along the streets from one spot to another: points to drive through, in order. With `yaw` (a vehicle
  // already rolling that way) it keeps to the street it's driving down and only turns around when that's far shorter
  path(fx: number, fz: number, tx: number, tz: number, yaw?: number): Pt[];
  // a spot on a drivable street r0 to r1 m from (cx, cz), facing toward it; avoid keeps it this far from a second spot
  navSpawn(cx: number, cz: number, r0: number, r1: number, avoid?: { x: number; z: number; r: number }): (Pt & { yaw: number }) | null;
  // a spot just off a street (setback m from its edge) and the curb in front of it, r0 to r1 m from (cx, cz)
  curbSpot(cx: number, cz: number, r0: number, r1: number, setback: number): (Pt & { curb: Pt }) | null;
}
