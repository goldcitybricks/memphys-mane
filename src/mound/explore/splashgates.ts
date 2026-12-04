// The 8 Splashgates: swirling water portals on the sidewalk, one in each of eight neighborhoods. Walk or drive close
// to one and it's discovered for good; step into it and the destination menu lists every gate you've found. The
// water washes off your stars and any club beef. Sealed while a MAYHEM run is on (leaving the arena would end it),
// while you're being busted or dehydrated, and for a short recharge after each trip. Game magic, not geology.
// Spots are real street corners (meters on the real map, from memphis.json); main.ts snaps each to the sidewalk.
import type { Entry } from './registry';

export interface GateSite { id: string; name: string; district: string; x: number; z: number; where: string }
export const GATE_SITES: GateSite[] = [
  { id: 'G01', name: 'BEALE ST', district: 'BEALE STREET', x: -4700, z: -1062, where: 'Beale Street, east of Second' },
  { id: 'G02', name: 'THE PYRAMID', district: 'UPTOWN', x: -4824, z: -2492, where: 'the riverside drive by the Pyramid, south of the I-40 ramp' },
  { id: 'G03', name: 'MUD ISLAND', district: 'MUD ISLAND', x: -5215, z: -2190, where: 'the Mud Island River Park lot' },
  { id: 'G04', name: 'SOUTH MAIN', district: 'SOUTH MAIN', x: -5371, z: -330, where: 'South Main at G.E. Patterson, by Central Station' },
  { id: 'G05', name: 'CROSSTOWN', district: 'CROSSTOWN', x: -1187, z: -2480, where: 'Concourse Avenue, by Crosstown Arts' },
  { id: 'G06', name: 'OVERTON SQUARE', district: 'OVERTON SQUARE', x: 950, z: -600, where: 'Madison Avenue at Overton Square' },
  { id: 'G07', name: 'COOPER-YOUNG', district: 'COOPER-YOUNG', x: 811, z: 1160, where: 'South Cooper Street, just south of Young Avenue' },
  { id: 'G08', name: 'ORANGE MOUND', district: 'ORANGE MOUND', x: 1338, z: 2384, where: '2280 Park Avenue, just west of Airways' },
];

export const GATE_FIND_R = 28; // close enough to discover it
export const GATE_COOL = 20; // seconds before the water will take you again
export const GATE_ENTRIES: Entry[] = GATE_SITES.map((g) => ({
  id: g.id, cat: 'gate', name: `SPLASHGATE · ${g.name}`, desc: g.where, x: g.x, z: g.z, district: g.district, asset: 'splashgate',
  radius: GATE_FIND_R, collect: 'trigger', reward: {}, respawn: 'never', status: 'live',
}));

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// the destination menu, in the pause menu's exploration box. pick(i) travels; number keys 1-8 work too
export function gateMenu(box: HTMLElement, here: number, found: Set<string>, from: { x: number; z: number }, hot: boolean, pick: (i: number) => void) {
  const rows = GATE_SITES.map((g, i) => {
    const has = found.has(g.id), km = (Math.hypot(g.x - from.x, g.z - from.z) / 1000).toFixed(1);
    if (i === here) return `<div class="gRow here"><b>${i + 1}</b><span>${esc(g.name)}<small>YOU ARE HERE</small></span></div>`;
    if (!has) return `<div class="gRow locked"><b>${i + 1}</b><span>???<small>NOT FOUND YET · ${esc(g.district)}</small></span></div>`;
    return `<button class="gRow exRow" data-g="${i}"><b>${i + 1}</b><span>${esc(g.name)}<small>${esc(g.district)} · ${km} KM</small></span></button>`;
  }).join('');
  box.innerHTML = `<div class="exHead"><b>SPLASHGATE · ${esc(GATE_SITES[here].name)}</b><span>${found.size}/${GATE_SITES.length} FOUND · PICK WHERE THE WATER TAKES YOU${hot ? ' · IT WASHES OFF YOUR STARS' : ''}</span></div>
    <div class="gList">${rows}</div><p class="exFoot">TAP A GATE OR PRESS ITS NUMBER. RESUME TO STAY PUT. SPLASHGATES ARE GAME MAGIC, NOT GEOLOGY.</p>`;
  box.querySelectorAll<HTMLElement>('[data-g]').forEach((b) => b.addEventListener('click', () => pick(+b.dataset.g!)));
  const key = (e: KeyboardEvent) => {
    if (box.style.display === 'none' || !box.querySelector('.gList')) { removeEventListener('keydown', key); return; }
    const n = +e.key - 1;
    if (Number.isInteger(n) && n >= 0 && n < GATE_SITES.length && n !== here && found.has(GATE_SITES[n].id)) { e.preventDefault(); removeEventListener('keydown', key); pick(n); }
  };
  addEventListener('keydown', key);
}
