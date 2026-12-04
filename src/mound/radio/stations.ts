// Memphis Radio: the dial (Jack's station table, 4 Dec 2026). Edit this file to rename a station, set a host, or
// change where a station "feels right". The songs, DJ drops, ads and talk live in public/radio/<id>/manifest.json
// (how to add them: docs/radio.md). Nothing here downloads audio; the radio streams one file at a time while you drive.

export type StationKind = 'music' | 'talk' | 'interviews' | 'live' | 'aux' | 'off';

// A host. Until Jack confirms a host (and the host says yes), the radio shows `placeholder`, never `name`.
// `name` keeps Jack's note of who it might be; it is not shown in the game while `confirmed` is false.
export interface Host { placeholder: string; name?: string; confirmed: boolean; note?: string }

// When a station "feels right": any of these moods matching (all of a mood's own conditions) earns it `weight`.
// The radio may then suggest it on screen (RADIO.nudge). Zones are the place names in real.ts REAL_ZONES.
export interface Mood {
  label: string; // shown in the suggestion, e.g. "RAINY NIGHT ON BEALE"
  weight: number;
  zones?: string[];
  hours?: [number, number]; // game clock, 0-24; [22, 4] wraps past midnight
  rain?: boolean;
  sunday?: boolean; // the player's real-world Sunday
  minHeat?: number; // wanted level at least this
  afterHeat?: boolean; // the minute after the cops lose you
}

export interface Station {
  id: string; // folder name under public/radio/
  name: string;
  freq: string;
  kind: StationKind;
  sound: string; // the table's "Sound" column
  host: Host;
  color: string; // the radio card's accent
  feels: string; // the table's "Where it feels right" column, as written
  moods: Mood[];
  voice?: { pitch: number; rate: number }; // the placeholder voice (spoken drops) until real recordings come in
}

export const RADIO = {
  // suggest the station that fits where you are and what's happening (a quiet line on the radio card)
  nudge: true,
  // speak DJ drops, ads and talk that have text but no recording yet, with the browser's voice. Turn off once the
  // real recordings are in, or if the robot voice is too much.
  placeholderVoice: true,
  volume: 0.38,
  // a DJ drop between songs this often (0..1), an ad break after this many songs, this many ads in a break
  dropChance: 0.45,
  adEvery: 3,
  adsPerBreak: 2,
  // WEVL 89.9 live. OFF until WEVL gives written permission to rebroadcast their stream in the game. When they do,
  // set enabled: true and paste the stream URL they give you (an https MP3/AAC stream). With it off, WEVL isn't on the dial.
  wevl: { enabled: false, streamUrl: '' },
};

const DT = ['DOWNTOWN', 'SOUTH MAIN', 'THE PINCH'];

export const STATIONS: Station[] = [
  {
    id: 'mane-street', name: 'MANE STREET RADIO', freq: '96.7', kind: 'music', color: '#f5c542',
    sound: 'Memphis rap, underground hip-hop, trunk-rattling bass',
    host: { placeholder: 'THE MANE STREET DJ', name: 'DJ Spanish Fly', confirmed: false, note: 'Jack\'s table: "DJ SPANISH FLY??"' },
    feels: 'Cruising Orange Mound, South Memphis, Downtown',
    moods: [{ label: 'CRUISING ORANGE MOUND', weight: 3, zones: ['ORANGE MOUND'] }, { label: 'SOUTH MEMPHIS', weight: 3, zones: ['SOUTH MEMPHIS', 'SOULSVILLE', 'ELMWOOD', 'FRENCH FORT'] }, { label: 'DOWNTOWN', weight: 2, zones: DT }],
    voice: { pitch: 0.8, rate: 1.05 },
  },
  {
    id: 'bluff-city', name: 'BLUFF CITY', freq: '95.5', kind: 'music', color: '#ff9a3c',
    sound: 'Memphis soul, funk, classic R&B',
    host: { placeholder: 'THE BLUFF CITY HOST', name: 'Soul? Who? Tundrea?', confirmed: false, note: 'Jack\'s table: "SOUL?? WHO?? TUNDREA??"' },
    feels: 'Driving Main Street at sunset or crossing into Midtown',
    moods: [{ label: 'MAIN STREET AT SUNSET', weight: 4, zones: DT, hours: [17, 20.5] }, { label: 'CROSSING INTO MIDTOWN', weight: 3, zones: ['MIDTOWN', 'MEDICAL DISTRICT'] }],
    voice: { pitch: 1, rate: 0.95 },
  },
  {
    id: 'blue-note', name: 'THE BLUE NOTE', freq: '91.1', kind: 'music', color: '#4f8bff',
    sound: 'Blues, electric guitar, juke-joint performances',
    host: { placeholder: 'THE BLUE NOTE HOST', name: 'Matt Isbell', confirmed: false, note: 'Named by Jack; waiting on Matt Isbell\'s OK' },
    feels: 'Riverside, Beale Street, rainy nights',
    moods: [{ label: 'BEALE STREET', weight: 4, zones: ['BEALE STREET'] }, { label: 'THE RIVERSIDE', weight: 3, zones: ['RIVERFRONT'] }, { label: 'A RAINY NIGHT', weight: 3, rain: true, hours: [19, 5] }],
    voice: { pitch: 0.85, rate: 0.9 },
  },
  {
    id: 'park-avenue-praise', name: 'PARK AVENUE PRAISE', freq: '94.4', kind: 'music', color: '#c78bff',
    sound: 'Gospel choirs, quartet singing, contemporary gospel',
    host: { placeholder: 'THE PRAISE HOST', name: 'Tundrea', confirmed: false, note: 'Jack\'s table: "TUNDREA?"' },
    feels: 'Sunday mornings, neighborhood drives, heading home after a chaotic night',
    moods: [{ label: 'SUNDAY MORNING', weight: 5, sunday: true, hours: [6, 12.5] }, { label: 'A NEIGHBORHOOD DRIVE', weight: 2, zones: ['ORANGE MOUND', 'GLENVIEW', 'SOULSVILLE', 'COOPER-YOUNG'], hours: [7, 18] }, { label: 'HEADING HOME AFTER A CHAOTIC NIGHT', weight: 4, afterHeat: true, hours: [21, 6] }],
    voice: { pitch: 1.1, rate: 0.9 },
  },
  {
    id: 'crossroads', name: 'THE CROSSROADS', freq: '101.5', kind: 'music', color: '#d9653b',
    sound: 'Rockabilly, country, roots rock, Memphis garage rock',
    host: { placeholder: 'THE CROSSROADS HOST', name: 'James Ray Please?', confirmed: false, note: 'Jack\'s table: "JAMES RAY PLEASE?"' },
    feels: 'Crosstown, Uptown, long drives south',
    moods: [{ label: 'CROSSTOWN', weight: 3, zones: ['CROSSTOWN'] }, { label: 'UPTOWN', weight: 3, zones: ['UPTOWN', 'THE PINCH'] }, { label: 'A LONG DRIVE SOUTH', weight: 2, zones: ['SOUTH MEMPHIS', 'FRENCH FORT', 'ELMWOOD'] }],
    voice: { pitch: 0.95, rate: 1 },
  },
  {
    id: 'wyrd', name: 'WYRD', freq: '104.3', kind: 'music', color: '#7dff6a',
    sound: 'Indie rock, punk, alternative, experimental Memphis music',
    host: { placeholder: 'THE WYRD HOST', name: 'WYXR? or Unapologetic Radio?', confirmed: false, note: 'Jack\'s table: "WYXR? OR UNAPOLOGETIC RADIO?" (a partner station, not a person yet)' },
    feels: 'Cooper-Young, Overton Square, Al Town Skatepark',
    moods: [{ label: 'COOPER-YOUNG', weight: 4, zones: ['COOPER-YOUNG'] }, { label: 'OVERTON SQUARE', weight: 4, zones: ['OVERTON SQUARE', 'OVERTON PARK'] }],
    voice: { pitch: 1.05, rate: 1.1 },
  },
  {
    id: 'river-after-dark', name: 'RIVER AFTER DARK', freq: '107.1', kind: 'music', color: '#ff4fa3',
    sound: 'Southern R&B, dance music, electronic production, late-night slow jams',
    host: { placeholder: 'THE AFTER DARK HOST', name: 'Gill Yum', confirmed: false, note: 'Named by Jack; waiting on Gill Yum\'s OK' },
    feels: 'Downtown clubs, Beale after midnight, driving past the river lights',
    moods: [{ label: 'BEALE AFTER MIDNIGHT', weight: 5, zones: ['BEALE STREET'], hours: [0, 4.5] }, { label: 'DOWNTOWN AFTER DARK', weight: 3, zones: DT, hours: [21, 4] }, { label: 'PAST THE RIVER LIGHTS', weight: 4, zones: ['RIVERFRONT'], hours: [20, 5] }],
    voice: { pitch: 0.9, rate: 0.9 },
  },
  {
    id: 'neighborhood-line', name: 'THE NEIGHBORHOOD LINE', freq: '88.9', kind: 'talk', color: '#5ce1ff',
    sound: 'Call-in talk, local arguments, advice, sports, news, interviews, civic talk',
    host: { placeholder: 'THE NEIGHBORHOOD LINE HOST', confirmed: false, note: 'Jack\'s table: "WHO IS THIS??"' },
    feels: 'Any commute where you want to hear what the city thinks',
    moods: [{ label: 'THE MORNING COMMUTE', weight: 2, hours: [7, 9.5] }, { label: 'THE DRIVE HOME', weight: 2, hours: [16.5, 18.5] }],
    voice: { pitch: 1, rate: 1 },
  },
  {
    id: 'chathaven', name: 'CHATHAVEN', freq: '98.9', kind: 'interviews', color: '#ffd84f',
    sound: '7 different interviews',
    host: { placeholder: 'THE CHATHAVEN HOST', confirmed: false, note: 'Jack\'s table: "8 people - 1 host & 7 interviews?"' },
    feels: 'Following an event, a flood warning, or a high-profile wanted chase',
    moods: [{ label: 'A HIGH-PROFILE CHASE', weight: 5, minHeat: 3 }, { label: 'THE FLOOD WARNING', weight: 3, rain: true }],
    voice: { pitch: 1, rate: 1 },
  },
  {
    id: 'wevl', name: 'WEVL', freq: '89.9', kind: 'live', color: '#ffffff',
    sound: 'Live radio broadcast from 89.9 FM WEVL in Memphis',
    host: { placeholder: 'ALL HOSTS AND SHOWS', confirmed: true, name: 'ALL HOSTS AND SHOWS' },
    feels: '', moods: [],
  },
  {
    id: 'aux', name: 'AUX', freq: 'YOUR MUSIC', kind: 'aux', color: '#bff4ff',
    sound: 'Personal playlist', host: { placeholder: 'NO HOST', confirmed: true, name: '' }, feels: 'Wherever the player wants', moods: [],
  },
  { id: 'off', name: 'RADIO OFF', freq: '', kind: 'off', color: '#8a93b8', sound: '', host: { placeholder: '', confirmed: true }, feels: '', moods: [] },
];

export const hostName = (s: Station) => (s.host.confirmed && s.host.name ? s.host.name : s.host.placeholder);
// what's on the dial: WEVL only once its permission flag is on
export const dial = () => STATIONS.filter((s) => s.kind !== 'live' || (RADIO.wevl.enabled && !!RADIO.wevl.streamUrl));
