#!/usr/bin/env python3
"""Turns an OpenStreetMap download of Memphis into the game's map file.

  python3 tools/mound/osm_build.py <folder of .osm tiles> public/assets/mound/memphis.json [scale]

Roads are split where they meet, so every road piece runs from one junction to the next (the traffic graph).
Only what falls inside the play area (AREA, from the Riverfront to Orange Mound) is kept.

The tiles are plain OSM XML from the OpenStreetMap API (/api/0.6/map?bbox=...). Map data
(c) OpenStreetMap contributors, available under the Open Database License (ODbL): see CREDITS.md.

Coordinates: x runs east, z runs south, one unit is one meter (times `scale`). Numbers are stored as
integers in tenths of a meter to keep the file small.
"""
import glob, json, math, sys
import xml.etree.ElementTree as ET

LAT0, LON0 = 35.1300, -90.0000  # the origin: about the middle of Midtown
KX = math.cos(math.radians(LAT0)) * 111320.0
KZ = 110574.0
# the play area: the whole rectangle from the Riverfront to Orange Mound, North Parkway to the south edge of Glenview
# (meters at scale 1). It began as the cut-out polygon in CORE; Uptown / The Pinch (the upper gap) and South Memphis
# (French Fort, Soulsville, Glenview and the blocks between, the lower gap) filled it in on 30 Nov 2026.
AREA = [(-5750, -2950), (3850, -2950), (3850, 3450), (-5750, 3450)]
# the original, fully detailed play area: Downtown and the Riverfront; the band from Poplar down past Central that
# joins Downtown to Midtown; all of Midtown; and Orange Mound to the southeast. Outside it (the fill), the map is
# built a little lighter so phones keep up: no garages, sheds or tiny outbuildings, no unnamed service drives, and
# building outlines simplified a bit more.
CORE = [(-5750, -2950), (-4000, -2950), (-4000, -2130), (-3000, -1830), (-2000, -1710), (-2000, -2950), (3850, -2950),
        (3850, 3450), (1000, 3450), (1000, 1600), (-2000, 1600), (-2000, 470), (-4000, 470), (-4000, 600), (-5750, 600)]

CTL = {}  # traffic control nodes: id -> (traffic_signals | stop, direction, stop=all)

def load(folder):
    nodes, ways, rels, pois = {}, {}, {}, {}
    for f in sorted(glob.glob(folder + '/*.osm')):
        for _, el in ET.iterparse(f):
            if el.tag == 'node':
                i = int(el.get('id'))
                nodes[i] = (float(el.get('lat')), float(el.get('lon')))
                tags = {t.get('k'): t.get('v') for t in el.findall('tag')}
                if 'name' in tags and ('shop' in tags or 'amenity' in tags or 'tourism' in tags or 'leisure' in tags or 'historic' in tags):
                    pois[i] = tags
                if tags.get('highway') in ('traffic_signals', 'stop'):
                    CTL[i] = (tags['highway'], tags.get('direction', ''), tags.get('stop', ''))
                el.clear()
            elif el.tag == 'way':
                i = int(el.get('id'))
                if i not in ways:
                    ways[i] = ([int(n.get('ref')) for n in el.findall('nd')], {t.get('k'): t.get('v') for t in el.findall('tag')})
                el.clear()
            elif el.tag == 'relation':
                i = int(el.get('id'))
                if i not in rels:
                    rels[i] = ([(m.get('type'), int(m.get('ref')), m.get('role')) for m in el.findall('member')], {t.get('k'): t.get('v') for t in el.findall('tag')})
                el.clear()
    return nodes, ways, rels, pois

def dp(pts, eps):
    """Douglas-Peucker simplify"""
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]
    dx, dz = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dz) or 1e-9
    best, bi = -1, 0
    for i in range(1, len(pts) - 1):
        d = abs((pts[i][0] - a[0]) * dz - (pts[i][1] - a[1]) * dx) / L
        if d > best: best, bi = d, i
    if best <= eps: return [a, b]
    return dp(pts[:bi + 1], eps)[:-1] + dp(pts[bi:], eps)

ROAD = {  # class: (code, default width in meters, default lanes)
    'trunk': (1, 16, 4), 'primary': (1, 15, 4), 'secondary': (2, 13, 4), 'tertiary': (3, 11, 2),
    'primary_link': (2, 8, 1), 'secondary_link': (3, 8, 1), 'tertiary_link': (3, 8, 1), 'trunk_link': (2, 8, 1),
    'residential': (4, 9, 2), 'unclassified': (4, 9, 2), 'living_street': (4, 7, 2), 'service': (5, 5.5, 1),
    'pedestrian': (6, 8, 0), 'busway': (5, 7, 2),
}
# Verified heights (meters) for the Downtown skyline and a few landmarks, by OSM name.
# OSM has a height for very few buildings, so these win over the tags. r: 4 pyramid,
# 5 setbacks with a pyramid crown; t: a tower rising to this height off the main mass.
HEIGHT_OVERRIDE = {
    '100 North Main': {'h': 131},
    'Raymond James Tower': {'h': 123},
    'One Commerce Square': {'h': 121},
    'Sterick Building': {'h': 111, 'r': 5},
    'First Tennessee Bank Building': {'h': 101},
    'Memphis Pyramid': {'h': 98, 'r': 4},
    'Lincoln American Tower': {'h': 88},
    'Exchange Building': {'h': 76},
    'Crosstown Concourse': {'h': 40, 't': 56},
}
BTYPE_H = {'house': 5.2, 'detached': 5.2, 'garage': 3.0, 'shed': 2.6, 'roof': 4.0, 'apartments': 10.0, 'retail': 5.5, 'commercial': 7.0,
           'church': 11.0, 'school': 8.0, 'college': 10.0, 'university': 12.0, 'industrial': 8.0, 'warehouse': 8.0, 'hospital': 18.0,
           'office': 14.0, 'hotel': 20.0, 'civic': 10.0, 'public': 10.0, 'stadium': 20.0}

def main():
    folder, out = sys.argv[1], sys.argv[2]
    scale = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
    nodes, ways, rels, pois = load(folder)
    def P(nid):
        la, lo = nodes[nid]
        return ((lo - LON0) * KX * scale, -(la - LAT0) * KZ * scale)
    def line(ids):
        return [P(n) for n in ids if n in nodes]
    q = lambda v: int(round(v * 10))
    flat = lambda pts: [c for p in pts for c in (q(p[0]), q(p[1]))]

    roads, rails, blds, areas, water = [], [], [], [], []
    poly = [(x * scale, z * scale) for x, z in AREA]
    bx0, bz0 = min(p[0] for p in poly), min(p[1] for p in poly)
    bx1, bz1 = max(p[0] for p in poly), max(p[1] for p in poly)
    core = [(x * scale, z * scale) for x, z in CORE]
    def inside(x, z, poly=poly):
        c = False
        for (ax, az), (ex, ez) in zip(poly, poly[1:] + poly[:1]):
            if (az > z) != (ez > z) and x < ax + (z - az) * (ex - ax) / (ez - az): c = not c
        return c
    def edge_d(x, z):
        best = 1e18
        for (ax, az), (ex, ez) in zip(poly, poly[1:] + poly[:1]):
            dx, dz = ex - ax, ez - az; t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
            best = min(best, math.hypot(x - ax - dx * t, z - az - dz * t))
        return best
    def light(x, z): return not inside(x, z, core)  # in the fill, built lighter
    def inbox(x, z, m=0):
        if not (bx0 - m <= x <= bx1 + m and bz0 - m <= z <= bz1 + m): return False
        return inside(x, z) or (m > 0 and edge_d(x, z) < m)
    # the road graph: which nodes are shared by more than one road (junctions)
    def keep_road(t):
        hw = t.get('highway')
        if hw not in ROAD: return False
        if hw == 'service' and t.get('service') in ('parking_aisle', 'driveway', 'drive-through'): return False
        if t.get('area') == 'yes' or t.get('tunnel') in ('yes', 'building_passage'): return False
        return True
    use = {}
    for wid, (ids, t) in ways.items():
        if keep_road(t):
            for k, n in enumerate(ids): use[n] = use.get(n, 0) + (1 if 0 < k < len(ids) - 1 else 2)
    gnodes, gindex = [], {}
    def gn(nid):
        if nid not in gindex:
            gindex[nid] = len(gnodes) // 2; x, z = P(nid); gnodes.extend((q(x), q(z)))
        return gindex[nid]
    for wid, (ids, t) in ways.items():
        if not keep_road(t): continue
        ids = [n for n in ids if n in nodes]
        if len(ids) < 2: continue
        hw = t['highway']
        code, w, lanes = ROAD[hw]
        try: lanes = int(t.get('lanes', lanes))
        except ValueError: pass
        if 'lanes' in t and code < 5: w = max(w * 0.6, lanes * 3.3 + 1.5)
        cut = [0] + [k for k in range(1, len(ids) - 1) if use.get(ids[k], 0) >= 2] + [len(ids) - 1]
        for a, b in zip(cut, cut[1:]):
            seg = ids[a:b + 1]
            pts = dp([P(n) for n in seg], 0.6)
            if not any(inbox(x, z, 150) for x, z in pts): continue
            if hw == 'service' and not t.get('name') and all(light(x, z) for x, z in pts): continue
            r = {'k': code, 'w': round(w * scale, 1), 'l': lanes, 'a': gn(seg[0]), 'b': gn(seg[-1]), 'p': flat(pts)}
            if t.get('name'): r['n'] = t['name']
            if t.get('oneway') == 'yes': r['o'] = 1
            ms = t.get('maxspeed', '')
            if ms.endswith('mph'):
                try: r['v'] = int(ms.split()[0])
                except ValueError: pass
            # stop signs on this piece: which end they guard (the end the sign is nearer, or the one its direction faces)
            for k, n in enumerate(seg):
                c = CTL.get(n)
                if not c or c[0] != 'stop': continue
                if k == 0 or k == len(seg) - 1: end = 'a' if k == 0 else 'b'
                else:
                    da, db = math.hypot(*(x - y for x, y in zip(P(n), P(seg[0])))), math.hypot(*(x - y for x, y in zip(P(n), P(seg[-1]))))
                    end = 'b' if c[1] == 'forward' else 'a' if c[1] == 'backward' else ('a' if da < db else 'b')
                    if min(da, db) > 30: continue
                r['s' + end] = 2 if c[2] == 'all' else 1
            if t.get('bridge') == 'yes': r['b2'] = 1
            roads.append(r)
    for wid, (ids, t) in ways.items():
        if 'highway' in t: continue
        if t.get('railway') in ('rail', 'tram') and t.get('tunnel') != 'yes':
            if t.get('service') in ('yard', 'siding', 'spur') and t['railway'] == 'rail': continue
            pts = dp(line(ids), 0.5)
            if len(pts) >= 2 and any(inbox(x, z, 100) for x, z in pts): rails.append({'t': 1 if t['railway'] == 'tram' else 0, 'p': flat(pts), **({'b': 1} if t.get('bridge') == 'yes' else {})})
        elif ('building' in t or t.get('name') in HEIGHT_OVERRIDE and 'building:part' in t) and len(ids) >= 4 and ids[0] == ids[-1]:
            pts = dp(line(ids[:-1]), 0.35)
            if len(pts) < 3: continue
            mx, mz = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
            if not inbox(mx, mz): continue
            bt = t.get('building', 'yes')
            if light(mx, mz) and not t.get('name'):
                if bt in ('garage', 'garages', 'shed', 'carport', 'roof', 'hut'): continue
                pts = dp(line(ids[:-1]), 0.9)
                if len(pts) < 3: continue
                if abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))) / 2 < 30: continue
            h = None
            try:
                if 'height' in t: h = float(t['height'].split()[0].replace('m', ''))
                elif 'building:levels' in t: h = float(t['building:levels']) * 3.4 + 1.0
            except ValueError: h = None
            area = abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))) / 2
            if h is None:
                h = BTYPE_H.get(bt, 6.0 if area < 600 else 9.0)
                if bt == 'yes' and area < 200: h = 5.0
            b = {'h': round(h * scale, 1), 'p': flat(pts)}
            if bt in ('house', 'detached', 'semidetached_house', 'bungalow'): b['r'] = 1  # gable roof
            elif bt in ('garage', 'shed'): b['r'] = 2
            elif bt == 'church': b['r'] = 3
            ov = HEIGHT_OVERRIDE.get(t.get('name'))
            if ov:
                b['h'] = round(ov['h'] * scale, 1)
                if 'r' in ov: b['r'] = ov['r']
                if 't' in ov: b['t'] = round(ov['t'] * scale, 1)
            if t.get('name'): b['n'] = t['name']
            for k in ('shop', 'amenity', 'brand'):
                if t.get(k): b[k[0]] = t[k]
            blds.append(b)
        else:
            kind = None
            lu, le, na = t.get('landuse'), t.get('leisure'), t.get('natural')
            if le in ('park', 'garden', 'playground') or lu in ('grass', 'recreation_ground', 'cemetery', 'village_green', 'meadow') or na in ('grassland', 'scrub', 'wood'): kind = 'g'
            elif le == 'pitch': kind = 'p'
            elif t.get('amenity') == 'parking' and t.get('parking', 'surface') == 'surface': kind = 'k'
            elif lu in ('commercial', 'retail', 'industrial', 'railway', 'construction'): kind = 'c'
            elif na == 'water' or t.get('waterway') == 'riverbank' or le == 'swimming_pool': kind = 'w'
            if kind and len(ids) >= 4 and ids[0] == ids[-1]:
                pts = dp(line(ids[:-1]), 0.8)
                if len(pts) >= 3 and any(inbox(x, z, 300) for x, z in pts):
                    a = {'t': kind, 'p': flat(pts)}
                    if t.get('name'): a['n'] = t['name']
                    if t.get('sport'): a['s'] = t['sport']
                    areas.append(a)
    # multipolygon water and parks: stitch the outer ways into rings
    for rid, (mem, t) in rels.items():
        if t.get('type') != 'multipolygon': continue
        kind = 'w' if t.get('natural') == 'water' or t.get('waterway') == 'riverbank' else 'g' if t.get('leisure') == 'park' or t.get('landuse') in ('grass', 'cemetery') else None
        if not kind: continue
        segs = [list(ways[r][0]) for (ty, r, role) in mem if ty == 'way' and role == 'outer' and r in ways]
        rings = []
        while segs:
            ring = segs.pop(0)
            changed = True
            while ring[0] != ring[-1] and changed:
                changed = False
                for s in segs:
                    if s[0] == ring[-1]: ring += s[1:]
                    elif s[-1] == ring[-1]: ring += s[::-1][1:]
                    elif s[-1] == ring[0]: ring = s[:-1] + ring
                    elif s[0] == ring[0]: ring = s[::-1][:-1] + ring
                    else: continue
                    segs.remove(s); changed = True; break
            rings.append(ring)
        for ring in rings:
            pts = dp(line(ring), 1.5)
            if len(pts) >= 3 and any(inbox(x, z, 2000) for x, z in pts): areas.append({'t': kind, 'p': flat(pts), **({'n': t['name']} if t.get('name') else {})})
    poi = []
    for nid, t in pois.items():
        x, z = P(nid)
        if not inbox(x, z): continue
        o = {'x': q(x), 'z': q(z), 'n': t['name']}
        for k in ('shop', 'amenity', 'tourism', 'leisure', 'brand', 'cuisine'):
            if t.get(k): o[k[0] if k != 'cuisine' else 'c'] = t[k]
        poi.append(o)
    # traffic signals: where they stand (the game snaps them to junctions)
    sig = []
    for nid, c in CTL.items():
        if c[0] != 'traffic_signals' or nid not in nodes: continue
        x, z = P(nid)
        if inbox(x, z, 50): sig.extend((q(x), q(z)))
    data = {'credit': '© OpenStreetMap contributors (ODbL)', 'origin': [LAT0, LON0], 'scale': scale, 'box': [round(v) for v in (bx0, bz0, bx1, bz1)], 'area': [round(c) for p in poly for c in p], 'nodes': gnodes,
            'roads': roads, 'rails': rails, 'buildings': blds, 'areas': areas, 'pois': poi, 'sig': sig}
    with open(out, 'w') as f: json.dump(data, f, separators=(',', ':'))
    print(f'signals {len(sig)//2} stops {sum(("sa" in r) + ("sb" in r) for r in roads)} nodes {len(gnodes)//2} roads {len(roads)} rails {len(rails)} buildings {len(blds)} areas {len(areas)} pois {len(poi)}')

if __name__ == '__main__':
    main()
