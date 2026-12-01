// Turns Jack's NPC design guide (docs/npc-design-guide.md: 15 districts x 20 characters) into src/mound/castdata.ts.
// Each row's "Appearance and props" cue is read into the classic people kit (classic.ts): a top, a bottom, shoes, a hat
// and the things they wear or carry, with colors from the words in the cue. The output is plain data, one line per
// character, so a look can be touched up by hand there; run this again only when the guide changes.
//   npx tsx tools/cast/build-cast.ts
import { readFileSync, writeFileSync } from 'node:fs';

const md = readFileSync('docs/npc-design-guide.md', 'utf8');

// real businesses get game names (the ones already in the game reuse their names from southuptown.ts)
const RENAME: [RegExp, string][] = [
  [/^Stax museum/, 'Trax museum'], [/^Memphis Slim/, 'Memphys Slim'], [/^Four Way/, 'Five Way'],
  [/^Lafayette’s/, 'Lafitte’s'], [/^Earnestine’s/, 'Ernestina’s'], [/^Listening Lab/, 'Listening Room'],
];
const DIST_KEY = ['', 'om', 'fg', 'cy', 'mt', 'os', 'op', 'ct', 'md', 'dt', 'bs', 'sm', 'rf', 'mi', 'up', 'so'];

type Win = 'd' | 'e' | 'x';
interface Row { d: number; n: number; name: string; look: string; does: string; win: Win }
const rows: Row[] = [];
let d = 0;
for (const line of md.split('\n')) {
  const h = /^## (\d+)\./.exec(line); if (h) { d = +h[1]; continue; }
  const m = /^\| (\d+) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \|$/.exec(line);
  if (!m || !d) continue;
  const w = m[5].toLowerCase();
  rows.push({ d, n: +m[1], name: m[2], look: m[3], does: m[4], win: w.startsWith('day') ? 'd' : w.startsWith('dusk') ? 'e' : 'x' });
}
if (rows.length !== 300) throw new Error(`expected 300 rows, read ${rows.length}`);

// a small seeded random, so the same guide always gives the same file
let st = 90101;
const R = () => { st = (st * 16807) % 2147483647; return st / 2147483647; };
const pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];

const BRIGHT = ['#f5c542', '#e04080', '#30b0e0', '#ff7a2a', '#5ac85a', '#e04040', '#8a5ac8'];
const LIGHT = ['#a8c8e8', '#e8d8a0', '#c8e0c0', '#e8b8c8', '#d8d0f0', '#f0e0c8'];
const MUTED = ['#5d6270', '#3e5b3a', '#6a4a3a', '#4a5a7a', '#7a6a4a', '#5a3a4a', '#8a7a5a'];
const COLORS: [RegExp, string | string[]][] = [
  [/\bnavy\b/, '#1d2a4a'], [/\bblack\b/, '#1a1a1e'], [/\bcharcoal\b/, '#3a3a40'], [/\bwhite\b/, '#ececea'], [/\bgr[ae]y\b/, '#6a6a72'],
  [/dull green/, '#5a6a48'], [/dark green/, '#2a4430'], [/\bgreen\b/, '#3e5b3a'], [/\bkhaki/, '#b8a47a'], [/\btan\b/, '#c4a272'],
  [/\bred\b/, '#a82a2a'], [/\bblue\b/, '#2a5bb8'], [/\bleather\b/, '#2a1a12'], [/\bvelvet\b/, '#5a1a3a'], [/\bcorduroy\b/, '#7a5a3a'],
  [/\blinen\b/, '#e0d6c0'], [/\bflannel\b/, '#8a2a2a'], [/\bdenim\b/, ['#4a6488', '#3a5070', '#5a78a0']], [/\bcanvas\b/, ['#a8946a', '#8a7a52', '#6a6040']],
  [/\bcamo|olive\b/, '#5a5a34'], [/\bdark\b|\bdeep\b/, ['#25262e', '#2a2230', '#1e2a2a', '#30261e']],
  [/\bbright|neon|colou?rful|block-color|color-block|sparkly|shiny|vintage-print|floral|graphic\b/, BRIGHT], [/\blight\b|\bsoft\b|\bpastel\b/, LIGHT],
  [/\bfaded|worn|sun-faded|weathered\b/, ['#8a8a7a', '#7a8a9a', '#9a8a7a']], [/\bteam/, ['#12173f', '#f5b112', '#0d3182']],
];
const colorIn = (s: string): string | null => { for (const [re, c] of COLORS) if (re.test(s)) return Array.isArray(c) ? pick(c) : c; return null; };

// what a phrase is: the kind of garment or thing, from its head noun
const TOPS: [RegExp, string][] = [
  [/scrub/, 'scrubs'], [/coverall|overalls|dungarees/, 'coverall'], [/chest protector/, 'gilet'],
  [/blazer|\bsuit\b|dress jacket|sport coat|well-cut jacket|tailored/, 'suit'],
  [/waistcoat|sweater vest|pinstripe vest|charcoal vest|dark vest|neat vest|uniform vest|plain vest|shiny vest|patchwork vest|canvas vest|utility vest|long utility vest/, 'vest'],
  [/fleece vest|quilted vest|wind vest|trail vest|field vest|fishing vest|padded vest|sleeveless padded vest/, 'gilet'],
  [/hoodie|sweatshirt/, 'hoodie'], [/singlet|sleeveless|tank/, 'tank'], [/jersey|practice top/, 'jersey'],
  [/cardigan|sweater|crewneck/, 'cardigan'],
  [/trench|raincoat|\bcoat\b|travel coat|white coat/, 'coat'],
  [/jacket|shell|windbreaker|bomber|fleece|anorak|tracksuit|warm-up/, 'jacket'], [/smock/, 'button'],
  [/blouse/, 'blouse'], [/polo|shirt|button|overshirt|button-down|button-up/, 'button'], [/\btee\b|t-shirt|layered tees/, 'tee'],
];
const BOTTOMS: [RegExp, string][] = [
  [/shorts/, 'shorts'], [/tights|leggings/, 'leggings'], [/joggers|track pants|sweatpants|athletic pants|tracksuit/, 'sweats'],
  [/jeans|\bdenim\b(?! (jacket|shirt|apron))/, 'jeans'], [/skirt/, 'skirt'],
  [/trousers|slacks|chinos|pants|cargoes|khakis|cords/, 'slacks'],
];
// the things people wear or carry, as the kit's extras
const PROPS: [RegExp, string][] = [
  [/reflective|high-vis|high-visibility|hi-vis|bright vest|event vest|marked vest/, 'hivis'],
  [/apron|smock/, 'apron'], [/sunglasses/, 'shades'], [/(?<!sun)glasses/, 'glasses'], [/badge|lanyard|name tag/, 'badge'],
  [/scarf|neck scarf/, 'scarf'], [/paint-marked|paint-specked|face paint|paint apron|chalk/, 'paint'],
  [/camera|binocular|tripod/, 'camera'], [/backpack|pannier|camera pack/, 'backpack'],
  [/guitar|bass gig bag/, 'guitar'],
  [/stroller|wheelchair|luggage cart|suitcase|wheeled|rolling|trolley|hand truck|\bcart\b|janitorial cart|recycling bin|\bbin\b|\bcage\b/, 'roller'],
  [/satchel|messenger|sling|shoulder bag|crossbody|camera bag|photo bag|pouch\b|duffel|kit bag|treatment bag|maintenance bag/, 'satchel'],
  [/tote|reusable bag|shopping bag|grocer|gym bag|mesh bag|lunch bag|takeout bag|carryout bags|garment bag|ball bag|picnic basket|bag of/, 'tote'],
  [/case\b|toolbox|cooler|insulated (bag|carrier|case|backpack)|road case|pedalboard|tool case|hard case/, 'case'],
  [/carton|parcel|crate|box of|boxed|cone stack|tool bucket|bucket with|squeegee bucket|basket\b|insulated carrier|toolbox/, 'box'],
  [/rake|broom|grabber|leaf blower|wand|squeegee|baton|flag\b|banner|easel|umbrella|(?<!vinyl |soft )\bbrush\b|ladder|stepladder|mounting stand|level\b|pole/, 'tool'],
  [/clipboard|tablet|scanner|order pad|program|menus|folder|folio|notebook|sketch pad|script|catalog|guidebook|booklet|brochure|\bmap\b|map card|run sheet|note cards|receipt|timetable|newspaper|paper|paperback|ticket|list on|passes|route card|route sign|printout|work order|work order|photo sleeves|flyer|book tote|document/, 'clipboard'],
  [/\bcup\b|mug|tumbler|flask|coffee|water holder/, 'cup'], [/basketball|\bball\b/, 'ball'],
  [/(?<!menu )\bboard\b|\bdeck\b/, 'board'], [/fishing|gear case/, 'rod'], [/watering can/, 'can'], [/folding chair|folding seat|chair sleeve|folding cushion|rolled blanket/, 'chair'],
  [/whistle/, 'whistle'], [/headset|earpiece/, 'headset'],
];

function readLook(r: Row, move: string) {
  const t = r.look.toLowerCase(), nm = r.name.toLowerCase();
  // the phrases, the outer layer first ("X over Y" is X outside; "Y under X" is X outside)
  let parts = t.replace(/ and (?=[a-z])/g, ', ').split(/,\s*/).map((s) => s.trim()).filter(Boolean);
  parts = parts.flatMap((p) => { let m = /(.+) over (?:a |an )?(.+)/.exec(p); if (m) return [m[1], m[2]]; m = /(.+) under (?:a |an )?(.+)/.exec(p); if (m) return [m[2], m[1]]; return [p]; });
  let top: string | null = null, topC: string | null = null, sleeveC: string | null = null, bottom: string | null = null, botC: string | null = null;
  let shoeC: string | null = null, hat: string | null = null, hatC: string | null = null, apronC: string | null = null;
  const extras = new Set<string>();
  for (const p of parts) {
    // hats first (a "cap" is never a top)
    const hm = /helmet|hard hat|bucket hat|visor|wide hat|wide-brim|wide brim|sun hat|broad hat|brimmed hat|brimmed cap|knit cap|knit hat|wool cap|beanie|baseball cap|ball cap|peaked cap|logo cap|flat cap|cropped cap|stitched cap|pressed cap|rainproof cap|faded cap|colorful cap|weathered cap|\bcap\b|bandanna|cloth hat|headlamp/.exec(p);
    if (hm && !hat) {
      const k = hm[0];
      hat = k === 'helmet' ? 'helmet' : k === 'hard hat' ? 'hard' : /bucket|cloth hat/.test(k) ? 'bucket' : k === 'visor' ? 'visor'
        : /wide|sun hat|broad|brimmed hat/.test(k) ? 'straw' : /knit|wool|beanie/.test(k) ? 'beanie' : k === 'flat cap' ? 'flatcap'
        : k === 'bandanna' ? 'durag' : k === 'headlamp' ? 'band' : 'cap';
      hatC = colorIn(p) ?? (hat === 'helmet' ? pick(BRIGHT) : hat === 'straw' ? pick(['#d8c48a', '#c8b890', '#8a7a5a']) : pick(MUTED));
      if (/helmet with rear light/.test(p)) hatC = '#2a2a2a';
      continue;
    }
    if (/shoe|sneaker|trainer|boot|clog|loafer|sandal|high-top|slipper|flats\b|heels/.test(p)) {
      shoeC ??= colorIn(p) ?? (/boot/.test(p) ? pick(['#3a2414', '#1a1410', '#5a3a1a']) : /white/.test(p) ? '#f0f0f0' : /sneaker|trainer|high-top/.test(p) ? pick(['#f0f0f0', '#2a2a2a', '#d43a3a', '#30b0e0']) : /sandal|slipper|clog/.test(p) ? pick(['#8a6a44', '#e8e2d0', '#2a2a2a']) : '#141414');
      continue;
    }
    const tp = TOPS.find(([re]) => re.test(p));
    const bt = BOTTOMS.find(([re]) => re.test(p));
    // a phrase that names a prop is a prop, even if it says "jacket" (a "paint-marked work jacket" is a top though)
    const isTop = tp && !/apron|bag|case|pouch|holster|sleeve(s)?$|socks|cuff|band|patch|\bstrips?\b/.test(p.replace(/sleeves? (shirt|tee)/, ''));
    if (isTop && !top) { top = tp![1]; topC = colorIn(p); if (top === 'vest' || top === 'gilet') { /* sleeves come from the next top phrase */ } }
    else if (isTop && (top === 'vest' || top === 'gilet') && !sleeveC) sleeveC = colorIn(p) ?? pick([...MUTED, '#e8e2d0']);
    if (bt && !/jacket|shirt|apron|overshirt/.test(p) && !bottom) { bottom = bt[1]; botC = colorIn(p); }
    for (const [re, e] of PROPS) if (re.test(p)) extras.add(e);
    if (/apron/.test(p) && !apronC) apronC = colorIn(p) ?? (/kitchen|rubber|waterproof/.test(p) ? pick(['#e8e0d0', '#2a2a2a']) : null);
  }
  // fill in what the cue leaves open
  top ??= move === 'run' ? 'tank' : move === 'cycle' ? 'jersey' : /skate|kid|student/.test(nm) ? 'tee' : 'button';
  if (/stroller|wheelchair/.test(nm)) extras.add('roller');
  if (/security|officer|patrol/.test(nm)) extras.add('badge');
  if (/officer|patrol/.test(nm)) { topC = '#1d2f66'; hat = 'cap'; hatC = '#141a2e'; extras.add('hivis'); bottom = 'slacks'; botC = '#141a2e'; }
  if (/security/.test(nm)) topC = '#1e1e24';
  if (move === 'push') extras.add('roller');
  if (/umpire/.test(nm)) topC = '#1a1a1e';
  if (top === 'scrubs') bottom = 'scrubs';
  if (top === 'coverall') bottom = 'none';
  topC ??= top === 'scrubs' ? pick(['#2a8a8a', '#3a5ab0', '#8a3a8a', '#1d2a4a']) : top === 'suit' ? pick(['#22222a', '#2a3550', '#3a2a22']) : top === 'coat' ? pick(['#6a5a3a', '#3a3a40', '#5a2a2a', '#2a3a4a']) : pick([...MUTED, ...MUTED, ...BRIGHT, '#e8e2d0', '#1a1a22']);
  bottom ??= /\bcourt\b|shooter|coach|\brunner\b(?!.*kitchen)|jogger|referee|basketball/.test(nm) && !/kitchen|delivery|freight|cleanup|reservation/.test(nm) ? 'shorts' : pick(['jeans', 'slacks', 'slacks', 'jeans']);
  botC ??= bottom === 'jeans' ? pick(['#2f4a7a', '#3a5070', '#22365c']) : bottom === 'shorts' ? pick(['#6a5a3a', '#2a3a5a', '#1a1a1a', '#c8b890']) : bottom === 'scrubs' || bottom === 'none' ? topC : pick(['#1a1a22', '#3a3a40', '#5a4a3a', '#22365c', '#b8a47a']);
  shoeC ??= pick(['#141414', '#f0f0f0', '#3a2414', '#2a2a2a']);
  if (/cyclist|rider|bike/.test(nm) && !hat) { hat = 'helmet'; hatC = pick(BRIGHT); }
  // ages and builds the cue gives
  const age = /student|skater|filmer|scorekeeper/.test(nm) ? 'young' : /elder|porch regular|porch storyteller|porch gardener|porch reader|grandparent/.test(nm) || /reading glasses on a cord/.test(t) ? 'elder' : undefined;
  const build = /stocky|broad-shouldered|heavy-set/.test(t) ? 'heavy' : /\bthin\b|\btall\b|\bslim build/.test(t) ? 'thin' : undefined;
  return { top, topC, sleeveC, bottom, botC, shoeC, hat, hatC, apronC, extras: [...extras], age, build };
}

// how they get around (the guide's shared locomotion roles)
function moveOf(r: Row) {
  const n = r.name.toLowerCase(), t = (r.look + ' ' + r.does).toLowerCase();
  if (/skater|al town line|\bdeck\b|board/.test(n) || (/\bboard\b/.test(t) && /skat/.test(t))) return 'skate';
  if (/runner|jogger|stair climber/.test(n) && !/kitchen runner|delivery runner|cleanup runner|freight runner|reservation runner/.test(n)) return 'run';
  if (/cyclist|rider|bike messenger|rental bike/.test(n)) return 'cycle';
  if (/stroller|wheelchair|\bcart\b|trolley|\bbin\b|hand truck|\bcage\b|luggage|suitcase|wheeled|rolling crate/.test(t + ' ' + n)) return 'push';
  if (/waits|waiting|queue|line regular|takes position|holds the door|stands|sits|sets the chair|pauses|watches|studies/.test(t) || /usher|host|attendant|doorman|porter|marshal|flagger|helper|volunteer/.test(n)) return 'wait';
  if (/commuter|courier|delivery|driver|runner|clerk|worker|nurse|technician|tech\b|staff|crew/.test(n)) return 'brisk';
  if (/visitor|tourist|walker|guest|browser|reader|watcher|photographer|sketcher|patron|regular|shopper|fan|enthusiast/.test(n)) return 'stroll';
  return 'work';
}

const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const out: string[] = [];
out.push('// GENERATED by tools/cast/build-cast.ts from docs/npc-design-guide.md (Jack\'s NPC & Pedestrian Design Guide, 1 Dec 2026).');
out.push('// 300 characters, 20 for each of the 15 districts. Hand edits are fine: the generator is only rerun when the guide changes.');
out.push('// [id, district, name, window, move, look, does]. window: d day, e dusk / evening, x on a schedule or for an event.');
out.push("import type { CastLook, CastRow } from './cast';");
out.push('export const CAST_ROWS: CastRow[] = [');
for (const r of rows) {
  let name = r.name; for (const [re, s] of RENAME) name = name.replace(re, s);
  const move = moveOf(r), L = readLook(r, move);
  const look: string[] = [`top: '${L.top}'`, `topC: '${L.topC}'`];
  if (L.sleeveC) look.push(`sleeveC: '${L.sleeveC}'`);
  look.push(`bottom: '${L.bottom}'`, `botC: '${L.botC}'`, `shoeC: '${L.shoeC}'`);
  if (L.hat) look.push(`hat: '${L.hat}'`, `hatC: '${L.hatC}'`);
  if (L.apronC && L.extras.includes('apron')) look.push(`apronC: '${L.apronC}'`);
  look.push(`extras: [${L.extras.map((e) => `'${e}'`).join(', ')}]`);
  if (L.age) look.push(`age: '${L.age}'`);
  if (L.build) look.push(`build: '${L.build}'`);
  const id = DIST_KEY[r.d] + String(r.n).padStart(2, '0');
  if (r.n === 1) out.push(`  // ${r.d}. ${md.split('\n').find((l) => l.startsWith(`## ${r.d}.`))!.slice(3 + String(r.d).length + 2)}`);
  out.push(`  [${q(id)}, ${r.d}, ${q(name)}, '${r.win}', '${move}', { ${look.join(', ')} } as CastLook, ${q(r.does)}],`);
}
out.push('];');
writeFileSync('src/mound/castdata.ts', out.join('\n') + '\n');
console.log(`wrote ${rows.length} characters`);
