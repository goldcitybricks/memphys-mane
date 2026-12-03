#!/usr/bin/env python3
"""Historical marker inventory (Phase D). Reads the verbatim HMDB Memphis list and writes
docs/historical-markers-inventory.md + tools/explore/hmdb/inventory.json. Nothing here is invented:
every row is an HMDB record; anything we could not check is flagged, not guessed.

  python3 tools/explore/markers.py
"""
import json, math, os, re
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'tools/explore/hmdb/hmdb-memphis-list.txt')
LAT0, LON0 = 35.13, -90.0
KX, KZ = math.cos(math.radians(LAT0)) * 111320, 110574
BOX = (-5750, -2950, 3850, 3450)
EDGE = 150  # stay off the very edge of the map
MUD = (-5450, -5073, -2534, -1343)
DISTRICTS = [('RIVERFRONT', -5300, -700), ('DOWNTOWN', -4750, -1750), ('BEALE STREET', -4760, -1060),
             ('SOUTH MAIN', -5000, -250), ('UPTOWN', -3900, -2600), ('MEDICAL DISTRICT', -3300, -1300),
             ('CROSSTOWN', -2300, -1900), ('MIDTOWN', -1200, -1000), ('OVERTON PARK', 700, -2150),
             ('OVERTON SQUARE', 950, -600), ('COOPER-YOUNG', 700, 1150), ('THE FAIRGROUNDS', 1900, 850),
             ('ORANGE MOUND', 2450, 2350), ('SOUTH MEMPHIS', -2900, 1600)]


def district(x, z):
    if MUD[0] < x < MUD[1] and MUD[2] < z < MUD[3]:
        return 'MUD ISLAND'
    return min(DISTRICTS, key=lambda d: (d[1] - x) ** 2 + (d[2] - z) ** 2)[0]


def style(code, title, d=''):
    if d == 'MUD ISLAND':
        return 'riverwalk'    # the Riverwalk river-model plaques
    if re.match(r'^4E\s*\d+', code or ''):
        return 'thc'          # Tennessee Historical Commission cast sign
    if re.search(r'mile', title, re.I) and re.search(r'river|\d', title, re.I):
        return 'riverwalk'
    return 'plaque'


rows = []
for line in open(SRC, encoding='utf-8'):
    if line.startswith('#') or not line.strip():
        continue
    p = line.rstrip('\n').split('|')
    p += [''] * (8 - len(p))
    n, db, title, lat, lon, hood, code, note = p[:8]
    rows.append(dict(n=int(n), db=db.strip(), title=title.strip(), lat=lat.strip(), lon=lon.strip(),
                     hood=hood.strip(), code=code.strip(), note=note.strip()))

out = []
for r in rows:
    r['url'] = f"https://www.hmdb.org/m.asp?m={r['db']}" if r['db'].isdigit() else ''
    note = r['note'].lower()
    if not r['db'].isdigit() or not r['title'] or 'not retrieved' in note:
        r['class'] = 'gap'
    elif any(k in note for k in ('missing', 'removed')):
        r['class'] = 'gone'
    elif not r['lat'] or not r['lon']:
        r['class'] = 'nocoord'
    else:
        lat, lon = float(r['lat']), float(r['lon'])
        x, z = (lon - LON0) * KX, -(lat - LAT0) * KZ
        r['x'], r['z'] = round(x, 1), round(z, 1)
        inside = BOX[0] + EDGE < x < BOX[2] - EDGE and BOX[1] + EDGE < z < BOX[3] - EDGE
        if not inside:
            r['class'] = 'outside'
        else:
            r['district'] = district(x, z)
            r['style'] = style(r['code'], r['title'], r['district'])
            water = x < -5450 and not (MUD[0] < x < MUD[1] and MUD[2] < z < MUD[3])
            if water:
                r['class'] = 'verify'; r['why'] = 'coordinates fall in the river; needs a shore spot'
            elif any(k in note for k in ('damaged', 'unreadable')):
                r['class'] = 'verify'; r['why'] = f"HMDB says {r['note']}"
            else:
                r['class'] = 'inside'
    out.append(r)

# duplicates: same HMDB id twice (a true duplicate record) vs. different markers sharing one spot
by_db = defaultdict(list)
for r in out:
    if r['db'].isdigit():
        by_db[r['db']].append(r)
dupes = []
for db, rs in by_db.items():
    for extra in rs[1:]:
        extra['class'] = 'dupe'; dupes.append(extra)
spots = defaultdict(list)
for r in out:
    if r['class'] in ('inside', 'verify'):
        spots[(round(r['x'] / 4), round(r['z'] / 4))].append(r)
shared = [rs for rs in spots.values() if len(rs) > 1]
same_title = defaultdict(list)
for r in out:
    if r['class'] in ('inside', 'verify'):
        same_title[r['title'].lower()].append(r)
twins = [rs for rs in same_title.values() if len(rs) > 1]

cnt = defaultdict(int)
for r in out:
    cnt[r['class']] += 1
inside = [r for r in out if r['class'] == 'inside']
verify = [r for r in out if r['class'] == 'verify']
by_d = defaultdict(int)
for r in inside + verify:
    by_d[r['district']] += 1
by_s = defaultdict(int)
for r in inside + verify:
    by_s[r['style']] += 1

json.dump([{k: r.get(k) for k in ('n', 'db', 'title', 'x', 'z', 'district', 'style', 'code', 'class', 'why', 'url')}
           for r in out if r['class'] in ('inside', 'verify')],
          open(os.path.join(ROOT, 'tools/explore/hmdb/inventory.json'), 'w'), indent=0)

L = []
w = L.append
w('# Historical marker inventory (Memphis play area)\n')
w('Source: the Historical Marker Database (HMDB) place search for Memphis, Tennessee, retrieved 2026-12-03 '
  '(`tools/explore/hmdb/hmdb-memphis-list.txt`, verbatim). Generated by `python3 tools/explore/markers.py`. '
  'No marker is invented: every row links to its HMDB record. Coordinates are HMDB\'s, converted to game meters '
  '(x east, z south of 35.13 N, 90.0 W). Playable box minus a 150 m edge band.\n')
w('## Totals\n')
w('| | Count |\n|---|---|')
w(f'| HMDB records researched | {len(out)} |')
w(f'| Not fully retrieved (list page cut off, or no id/title) | {cnt["gap"]} |')
w(f'| Listed by HMDB as missing or removed | {cnt["gone"]} |')
w(f'| No coordinates in the HMDB list (includes damaged/unreadable) | {cnt["nocoord"]} |')
w(f'| Duplicate records removed (same HMDB id twice) | {cnt["dupe"]} |')
w(f'| Outside the playable boundary | {cnt["outside"]} |')
w(f'| **Verified inside the boundary** | **{cnt["inside"]}** |')
w(f'| Inside, needs extra verification | {cnt["verify"]} |')
w('')
w('Different markers that share a title (for example a front and back plaque, or a series) are kept as separate '
  f'markers because HMDB gives them separate ids. {len(twins)} titles repeat inside the box; '
  f'{len(shared)} spots hold more than one marker within about 4 m and will share one post or wall.\n')
w('## By district (verified + needs verification)\n')
w('| District | Markers |\n|---|---|')
for d, c in sorted(by_d.items(), key=lambda t: -t[1]):
    w(f'| {d} | {c} |')
w('\n## By marker template\n')
w('| Template | Markers |\n|---|---|')
names = {'thc': 'Tennessee Historical Commission cast sign (4E codes)', 'plaque': 'Plaque on post or wall',
         'riverwalk': 'Mud Island Riverwalk river-mile marker'}
for s, c in sorted(by_s.items(), key=lambda t: -t[1]):
    w(f'| {names[s]} | {c} |')
w('\n## Needs extra verification\n')
w('| # | Marker | Why | HMDB |\n|---|---|---|---|')
for r in verify:
    w(f"| {r['n']} | {r['title']} | {r['why']} | [{r['db']}]({r['url']}) |")
w('\n## Not counted\n')
for k, label in (('gap', 'Not fully retrieved'), ('gone', 'Missing or removed'), ('nocoord', 'No coordinates')):
    rs = [r for r in out if r['class'] == k]
    w(f'**{label} ({len(rs)}):** ' + ('; '.join(f"#{r['n']} {r['title'] or '(no title)'}"
                                             + (f" ({r['note']})" if r['note'] else '') for r in rs) or 'none') + '\n')
w('## Proposed placement (verified, inside the boundary)\n')
w('Final spots are nudged to the nearest sidewalk in game; these are the HMDB coordinates.\n')
w('| # | Marker | Code | District | x | z | Template | HMDB |\n|---|---|---|---|---|---|---|---|')
for r in sorted(inside + verify, key=lambda r: (r['district'], r['title'])):
    w(f"| {r['n']} | {r['title']} | {r['code']} | {r['district']} | {r['x']:.0f} | {r['z']:.0f} | {r['style']} | "
      f"[{r['db']}]({r['url']}) |")
w('\n## Outside the boundary\n')
w('; '.join(f"{r['title']} ({r.get('hood') or 'Memphis'})" for r in out if r['class'] == 'outside'))
open(os.path.join(ROOT, 'docs/historical-markers-inventory.md'), 'w').write('\n'.join(L) + '\n')
print({k: v for k, v in cnt.items()}, 'districts', dict(by_d), 'styles', dict(by_s), 'twins', len(twins), 'shared', len(shared))

# the game's marker list: src/mound/explore/markerspots.ts. Markers sharing a spot are spread 1.3 m apart so each
# post stands on its own
groups = defaultdict(list)
for r in inside + verify:
    groups[(round(r['x'] / 4), round(r['z'] / 4))].append(r)
for rs in groups.values():
    for k, r in enumerate(sorted(rs, key=lambda r: int(r['db']))):
        r['gx'], r['gz'] = r['x'] + (k - (len(rs) - 1) / 2) * 1.3, r['z']
T = ['// Generated by tools/explore/markers.py from the HMDB inventory (docs/historical-markers-inventory.md). Do not edit.',
     '// [hmdb id, title, marker code, x, z, district, template, needs-check]',
     'export const MARKER_SPOTS: [number, string, string, number, number, string, string, 0 | 1][] = [']
for r in sorted(inside + verify, key=lambda r: int(r['db'])):
    T.append(f"  [{r['db']}, {json.dumps(r['title'])}, {json.dumps(r['code'])}, {r['gx']:.1f}, {r['gz']:.1f}, "
             f"{json.dumps(r['district'])}, '{r['style']}', {1 if r['class'] == 'verify' else 0}],")
T.append('];')
open(os.path.join(ROOT, 'src/mound/explore/markerspots.ts'), 'w').write('\n'.join(T) + '\n')

# summaries -> src/mound/explore/markertext.ts (only markers placed in the game)
summ = {}
for line in open(os.path.join(ROOT, 'tools/explore/hmdb/summaries.txt'), encoding='utf-8'):
    if line.startswith('#') or '|' not in line:
        continue
    k, t = line.rstrip('\n').split('|', 1)
    summ[int(k)] = t
placed = {int(r['db']) for r in inside + verify}
T = ['// Generated by tools/explore/markers.py from tools/explore/hmdb/summaries.txt. Do not edit.',
     '// Short original summaries of each real marker, written only from the opening of its inscription as HMDB lists it',
     '// (tools/explore/hmdb/excerpts-p*.txt); the full text is on the linked HMDB record.',
     'export const MARKER_TEXT: Record<number, string> = {']
for k in sorted(summ):
    if k in placed:
        T.append(f'  {k}: {json.dumps(summ[k], ensure_ascii=False)},')
T.append('};')
open(os.path.join(ROOT, 'src/mound/explore/markertext.ts'), 'w').write('\n'.join(T) + '\n')
print('summaries', len([k for k in summ if k in placed]), 'of', len(placed), 'missing', sorted(placed - set(summ)))
