// The district cast: the 300 people from Jack's NPC & Pedestrian Design Guide (docs/npc-design-guide.md), 20 for each of
// the 15 districts. They are all built from the classic people kit (classic.ts): each row sets the clothes and props, and
// the person wearing them (skin, hair, face, age, build) varies with the seed, so one row can turn up as several
// different people. The rows themselves are in castdata.ts (generated from the guide by tools/cast/build-cast.ts).
//
// Who turns up where: the sidewalk crowd around Mane is a fixed pool (realtraffic.ts). When one of them walks in again up
// ahead, or wanders far off in the district Mane is standing in, they are recast from the district's table, weighted by
// the guide's time window (day, dusk / evening, schedule or event) against the game clock.
import type { Look } from './classic';
import { CAST_ROWS } from './castdata';

export type CastLook = Look;
// d day, e dusk / evening, x on a schedule or for an event
export type Win = 'd' | 'e' | 'x';
// the guide's shared locomotion: a stroller (deliberate walker), a brisk commuter, a waiting guest, a working
// pedestrian, someone pushing a cart, a runner, a cyclist (in their gear, on foot for now) or a skater
export type Move = 'stroll' | 'brisk' | 'wait' | 'work' | 'push' | 'run' | 'cycle' | 'skate';
export type CastRow = [id: string, district: number, name: string, win: Win, move: Move, look: CastLook, does: string];

export interface Cast { id: string; d: number; name: string; win: Win; move: Move; look: CastLook; does: string }
export const CAST: Cast[] = CAST_ROWS.map(([id, d, name, win, move, look, does]) => ({ id, d, name, win, move, look, does }));
export const CAST_BY_ID = new Map(CAST.map((c) => [c.id, c]));

export const DISTRICTS = ['', 'ORANGE MOUND', 'THE FAIRGROUNDS', 'COOPER-YOUNG', 'MIDTOWN', 'OVERTON SQUARE', 'OVERTON PARK', 'CROSSTOWN',
  'MEDICAL DISTRICT', 'DOWNTOWN', 'BEALE STREET', 'SOUTH MAIN', 'RIVERFRONT', 'MUD ISLAND', 'UPTOWN', 'SOUTH MEMPHIS'];
// the big map's place names (real.ts REAL_ZONES) to the guide's districts
const ZONE_D: Record<string, number> = {
  'ORANGE MOUND': 1, 'THE FAIRGROUNDS': 2, 'COOPER-YOUNG': 3, MIDTOWN: 4, 'OVERTON SQUARE': 5, 'OVERTON PARK': 6, CROSSTOWN: 7,
  'MEDICAL DISTRICT': 8, DOWNTOWN: 9, 'BEALE STREET': 10, 'SOUTH MAIN': 11, RIVERFRONT: 12, UPTOWN: 14, 'THE PINCH': 14,
  'FRENCH FORT': 15, SOULSVILLE: 15, ELMWOOD: 15, GLENVIEW: 15, 'SOUTH MEMPHIS': 15,
};
// Mud Island and Harbor Town have no name of their own on the big map: the island is west of the harbor, north of the
// launch (Island Drive runs x -5230..-5130, z -3100..-2560 on the real map)
export function districtAt(zone: string, x: number, z: number): number {
  if (x < -5000 && z < -1800 && z > -3300) return 13;
  return ZONE_D[zone] ?? 0;
}

const TABLES: Cast[][] = DISTRICTS.map((_, d) => CAST.filter((c) => c.d === d));
// how likely each window is at this hour (game clock, 0-24)
export function winWeight(win: Win, hour: number) {
  const day = hour >= 5 && hour < 17.5, late = hour >= 2 && hour < 5;
  if (win === 'x') return late ? 0.4 : day ? 0.45 : 0.6;
  if (win === 'd') return day ? 1 : late ? 0.04 : 0.12;
  return day ? (hour >= 16 ? 0.5 : 0.12) : late ? 0.6 : 1;
}
export const fits = (c: Cast, d: number, hour: number) => c.d === d && winWeight(c.win, hour) >= 0.4;

// a cast member for district d at this hour, leaning away from the ones already on the street
export function pickCast(d: number, hour: number, R: () => number, onStreet: Map<string, number>): Cast | null {
  const t = TABLES[d]; if (!t?.length) return null;
  let sum = 0;
  const w = t.map((c) => { const k = winWeight(c.win, hour) / (1 + 2.5 * (onStreet.get(c.id) ?? 0)); sum += k; return k; });
  let u = R() * sum;
  for (let i = 0; i < t.length; i++) { u -= w[i]; if (u <= 0) return t[i]; }
  return t[t.length - 1];
}

// walking speed (m/s) for each way of getting around
export function speedOf(m: Move, R: () => number) {
  switch (m) {
    case 'run': return 2.6 + R() * 0.6;
    case 'skate': return 3 + R();
    case 'cycle': return 1.5 + R() * 0.3;
    case 'brisk': return 1.4 + R() * 0.3;
    case 'push': return 0.8 + R() * 0.2;
    case 'wait': return 0.7 + R() * 0.3;
    case 'stroll': return 0.9 + R() * 0.3;
    default: return 1.0 + R() * 0.3;
  }
}
// which old type their reactions follow (reactions.ts): the tough workers, the proper office folks, and so on
export function temperArch(c: Cast) {
  const e = c.look.extras;
  if (c.move === 'skate') return 'skater';
  if (c.move === 'run') return 'jogger';
  if (c.look.top === 'suit' || c.look.top === 'coat') return 'office';
  if (e.includes('hivis') || c.look.top === 'coverall' || e.includes('badge')) return 'utility';
  if (e.includes('paint') || e.includes('camera')) return 'artist';
  return 'tourist';
}

// what they say when Mane walks up: a line for how they move, or one for their district (the guide asks for lines
// written around what they're doing; Jack's voice cast can change the wording)
const BY_MOVE: Record<Move, string[]> = {
  stroll: ['Afternoon, Mane.', 'Take your time, it\'s a nice day.', 'Look who it is!', 'Stay hydrated, can man.'],
  brisk: ['Can\'t stop, I\'m late!', 'Morning, Mane. Gotta run.', 'Excuse me, coming through.', 'On the clock, catch you later.'],
  wait: ['Give them room to come through.', 'Just waiting on my ride.', 'Pickup\'s around the corner.', 'You seen the bus?'],
  work: ['Busy one today.', 'Don\'t mind me, just working.', 'Watch your step, Mane.', 'Hand me a cold MEMPHYS when you get a chance.'],
  push: ['Mind the wheels!', 'Coming through, coming through.', 'Make a little room, baby.'],
  run: ['On your left!', 'Keep up, Mane!', 'One more mile!'],
  cycle: ['Bike lane, Mane!', 'Ringing my bell at you.', 'Watch the curb.'],
  skate: ['You next?', 'Clean line, Mane.', 'Bet you can\'t ollie in a can.'],
};
const BY_DISTRICT: string[][] = [
  [],
  ['Orange Mound raised me.', 'Park Avenue\'s looking good today.', 'Come sit on the porch a minute.'],
  ['Game day traffic, watch yourself.', 'Gates open soon.', 'Tiger Lane\'s packed.'],
  ['Cooper and Young, the center of the world.', 'Show tonight at the corner.', 'Watch the trestle, it\'s my photo.'],
  ['Midtown never sleeps, it just naps.', 'Line at the park\'s long today.', 'Madison\'s busy.'],
  ['Show lets out at ten.', 'Grab a seat in the courtyard.', 'Matinee was something.'],
  ['The Shell\'s got music tonight.', 'Stay on the trail.', 'Zoo\'s open, go say hi to the hippos.'],
  ['Meet me in the atrium.', 'Concourse is buzzing.', 'Art show upstairs tonight.'],
  ['Shift change, coming through.', 'Visitors use the front door.', 'Be safe out here, Mane.'],
  ['Lunch at Court Square?', 'Main Street Mall\'s got the trolley.', 'Front Street\'s a long walk.'],
  ['Beale\'s jumping tonight!', 'Doors at seven.', 'Hear that harmonica?'],
  ['Station\'s right up the street.', 'Gallery night on South Main.', 'Read the plaques, they matter.'],
  ['River looks good today.', 'Watch the barges go by.', 'Sunset from the bluff, can\'t beat it.'],
  ['Harbor Town\'s quiet. I like it.', 'Boat ramp\'s busy.', 'Walk the Greenbelt with me.'],
  ['The Pyramid catches the light just right.', 'Greenlaw\'s my block.', 'North Parkway, all day.'],
  ['Soulsville, USA.', 'Music\'s in the air over here.', 'Respect the history, Mane.'],
];
export function castLine(c: Cast, R: () => number) {
  const pool = R() < 0.5 ? BY_MOVE[c.move] : BY_DISTRICT[c.d];
  return pool[Math.floor(R() * pool.length)];
}
