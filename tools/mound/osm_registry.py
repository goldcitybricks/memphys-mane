#!/usr/bin/env python3
"""The building registry: what every building in the game map is, according to OpenStreetMap.

  python3 tools/mound/osm_registry.py <folder of .osm tiles> public/assets/mound/memphis.json public/assets/mound

Reads the same OSM tiles as osm_build.py (every tag, node, way and relation is in them) and the game's map file, and
writes two files next to the map:

  registry.json       loaded with the map: per game building, its category, how sure we are, and its OSM id; plus
                      "sites" (a gas station = its store, its pump canopies and the lot they share)
  registry-tags.json  loaded only by the developer inspector (?inspect): the original OSM tags and the reason for
                      each classification

Confidence (never shown to players as fact; the inspector shows it next to everything):
  3 Verified          the building's own tags name its use, or a business POI node stands inside its footprint
  2 Verified (broad)  only a broad class is tagged (building=commercial, retail, industrial ...), not the business
  1 Inferred          worked out from where it stands: inside a school campus, a fuel lot, a landuse area; or a bare
                      pump canopy next to a small store
  0 Unknown           building=yes and nothing else to go on

POIs are joined to the footprint that contains them, never to the nearest building. Map data (c) OpenStreetMap
contributors, ODbL (see CREDITS.md).
"""
import glob, json, math, sys, os, collections
import xml.etree.ElementTree as ET

LAT0, LON0 = 35.1300, -90.0000
KX = math.cos(math.radians(LAT0)) * 111320.0
KZ = 110574.0
AREA = (-5750, -2950, 3850, 3450)
ZONES = [('RIVERFRONT', -5380, -700), ('DOWNTOWN', -4750, -1750), ('BEALE STREET', -4760, -1060), ('SOUTH MAIN', -5000, -250),
  ('MEDICAL DISTRICT', -3300, -1300), ('MIDTOWN', -1200, -1000), ('CROSSTOWN', -2300, -1900), ('OVERTON PARK', 700, -2150),
  ('OVERTON SQUARE', 950, -600), ('COOPER-YOUNG', 700, 1150), ('THE FAIRGROUNDS', 1900, 850), ('ORANGE MOUND', 2450, 2350),
  ('UPTOWN', -3400, -2550), ('THE PINCH', -4350, -2700), ('FRENCH FORT', -5350, 1100), ('SOULSVILLE', -2950, 1450),
  ('ELMWOOD', -2610, 800), ('GLENVIEW', -150, 2150), ('SOUTH MEMPHIS', -3600, 2900)]
ZONE = {'ORANGE MOUND': 'orangeMound', 'THE FAIRGROUNDS': 'fairgrounds', 'COOPER-YOUNG': 'cooperYoung', 'MIDTOWN': 'midtown',
  'OVERTON SQUARE': 'overtonSquare', 'OVERTON PARK': 'overtonPark', 'CROSSTOWN': 'crosstown', 'MEDICAL DISTRICT': 'medical',
  'DOWNTOWN': 'downtown', 'BEALE STREET': 'beale', 'SOUTH MAIN': 'southMain', 'RIVERFRONT': 'riverfront', 'UPTOWN': 'uptown',
  'THE PINCH': 'uptown', 'FRENCH FORT': 'southMemphis', 'SOULSVILLE': 'southMemphis', 'ELMWOOD': 'southMemphis',
  'GLENVIEW': 'southMemphis', 'SOUTH MEMPHIS': 'southMemphis'}

def district(x, z):
    if x < -5000 and -3300 < z < -1800: return 'mudIsland'
    n = min(ZONES, key=lambda r: (r[1] - x) ** 2 + (r[2] - z) ** 2)[0]
    return ZONE[n]

def P(la, lo): return ((lo - LON0) * KX, -(la - LAT0) * KZ)

# ---- category from tags (the registry seed). Returns (category, specificity) ; specificity 'specific' | 'broad' | None
AMENITY = {
  'fuel': 'gas_station', 'restaurant': 'restaurant', 'fast_food': 'fast_food', 'cafe': 'cafe', 'bar': 'bar', 'pub': 'bar',
  'nightclub': 'nightclub', 'place_of_worship': 'church', 'school': 'school', 'kindergarten': 'school', 'childcare': 'childcare',
  'college': 'college', 'university': 'college', 'hospital': 'hospital', 'clinic': 'clinic', 'doctors': 'clinic', 'dentist': 'clinic',
  'pharmacy': 'pharmacy', 'police': 'police', 'fire_station': 'fire_station', 'bank': 'bank', 'atm': 'atm', 'car_wash': 'car_wash',
  'library': 'library', 'theatre': 'venue', 'cinema': 'venue', 'arts_centre': 'venue', 'events_venue': 'venue', 'community_centre': 'community',
  'social_facility': 'community', 'social_centre': 'community', 'post_office': 'post_office', 'post_depot': 'post_office',
  'parking': 'parking', 'townhall': 'government', 'courthouse': 'government', 'veterinary': 'clinic', 'studio': 'office',
  'shelter': 'shelter', 'toilets': 'minor', 'bench': 'minor', 'waste_basket': 'minor', 'vending_machine': 'minor', 'drinking_water': 'minor',
  'bicycle_parking': 'minor', 'parking_entrance': 'minor', 'fountain': 'minor', 'charging_station': 'minor', 'telephone': 'minor',
  'bicycle_rental': 'minor', 'post_box': 'minor', 'recycling': 'minor', 'waste_disposal': 'minor', 'loading_dock': 'minor',
  'parking_space': 'minor', 'motorcycle_parking': 'minor', 'grave_yard': 'cemetery', 'marketplace': 'retail', 'ice_cream': 'restaurant',
  'food_court': 'restaurant', 'car_rental': 'auto', 'prison': 'government', 'music_school': 'school', 'driving_school': 'school',
  'funeral_hall': 'funeral', 'casino': 'venue', 'exhibition_centre': 'venue', 'conference_centre': 'venue', 'stripclub': 'nightclub',
  'dojo': 'gym', 'bus_station': 'transit', 'ferry_terminal': 'transit', 'taxi': 'minor', 'clock': 'minor', 'hunting_stand': 'minor',
}
SHOP = {'convenience': 'convenience', 'supermarket': 'grocery', 'car_repair': 'auto', 'car_parts': 'auto', 'tyres': 'auto', 'car': 'auto',
  'hairdresser': 'barber', 'barber': 'barber', 'beauty': 'barber', 'alcohol': 'liquor', 'storage_rental': 'storage', 'wholesale': 'warehouse',
  'funeral_directors': 'funeral', 'laundry': 'laundry', 'dry_cleaning': 'laundry', 'chemist': 'pharmacy', 'bakery': 'restaurant',
  'pawnbroker': 'retail', 'tobacco': 'retail', 'variety_store': 'retail', 'dollar': 'retail'}
BUILDING = {  # building=* values that name a function on their own
  'house': 'house', 'detached': 'house', 'semidetached_house': 'house', 'bungalow': 'house', 'residential': 'residential',
  'apartments': 'apartments', 'dormitory': 'apartments', 'terrace': 'apartments', 'garage': 'outbuilding', 'garages': 'outbuilding',
  'shed': 'outbuilding', 'carport': 'outbuilding', 'roof': 'canopy', 'church': 'church', 'chapel': 'church', 'cathedral': 'church',
  'mosque': 'church', 'synagogue': 'church', 'temple': 'church', 'religious': 'church', 'school': 'school', 'kindergarten': 'school',
  'college': 'college', 'university': 'college', 'hospital': 'hospital', 'fire_station': 'fire_station', 'warehouse': 'warehouse',
  'industrial': 'industrial', 'manufacture': 'industrial', 'hotel': 'hotel', 'office': 'office', 'retail': 'retail', 'supermarket': 'grocery',
  'commercial': 'commercial', 'civic': 'government', 'government': 'government', 'public': 'government', 'stadium': 'venue',
  'parking': 'parking', 'train_station': 'transit', 'transportation': 'transit', 'service': 'utility', 'greenhouse': 'outbuilding',
  'kiosk': 'retail', 'barn': 'outbuilding', 'hut': 'outbuilding', 'sports_centre': 'gym', 'grandstand': 'venue', 'pavilion': 'shelter',
  'gazebo': 'shelter', 'construction': 'construction', 'ruins': 'ruins', 'storage_tank': 'utility', 'silo': 'industrial',
}
BROAD = {'residential', 'commercial', 'industrial', 'retail', 'office', 'government'}  # a class, but not what the place is
LANDUSE = {'residential': 'house?', 'commercial': 'commercial', 'retail': 'retail', 'industrial': 'industrial', 'railway': 'industrial',
  'religious': 'church', 'education': 'school', 'cemetery': 'cemetery'}

def classify_tags(t):
    """the function named by a feature's own tags: (category, source key) or (None, None)"""
    a = t.get('amenity')
    if a in AMENITY and AMENITY[a] != 'minor': return AMENITY[a], 'amenity'
    s = t.get('shop')
    if s: return SHOP.get(s, 'retail'), 'shop'
    if t.get('tourism') in ('hotel', 'motel', 'guest_house', 'hostel'): return 'hotel', 'tourism'
    if t.get('tourism') in ('museum', 'gallery', 'attraction'): return 'museum', 'tourism'
    if t.get('healthcare'): return ('hospital' if t['healthcare'] == 'hospital' else 'clinic'), 'healthcare'
    if t.get('office'): return 'office', 'office'
    if t.get('craft'): return 'workshop', 'craft'
    if t.get('leisure') in ('fitness_centre', 'sports_centre', 'sports_hall'): return 'gym', 'leisure'
    if t.get('leisure') in ('stadium',): return 'venue', 'leisure'
    if t.get('man_made') in ('water_tower', 'storage_tank', 'silo'): return 'utility', 'man_made'
    if t.get('power') in ('substation',): return 'utility', 'power'
    if t.get('building:use'): return BUILDING.get(t['building:use'], t['building:use']), 'building:use'
    return None, None

def pip(x, z, poly):
    c = False
    for (ax, az), (ex, ez) in zip(poly, poly[1:] + poly[:1]):
        if (az > z) != (ez > z) and x < ax + (z - az) * (ex - ax) / (ez - az): c = not c
    return c

def area(p): return abs(sum(p[i][0] * p[i - 1][1] - p[i - 1][0] * p[i][1] for i in range(len(p)))) / 2

# the categories the game knows, in a fixed order (registry.json stores the index); kits.ts names the same list
CATS = ['unknown', 'house', 'residential', 'apartments', 'outbuilding', 'canopy', 'commercial', 'retail', 'office', 'industrial',
        'warehouse', 'gas_station', 'convenience', 'grocery', 'restaurant', 'fast_food', 'cafe', 'bar', 'nightclub', 'church',
        'school', 'childcare', 'college', 'hospital', 'clinic', 'pharmacy', 'police', 'fire_station', 'bank', 'atm', 'car_wash',
        'auto', 'barber', 'laundry', 'liquor', 'storage', 'funeral', 'hotel', 'library', 'museum', 'venue', 'community',
        'government', 'post_office', 'parking', 'gym', 'workshop', 'utility', 'transit', 'shelter', 'cemetery', 'construction',
        'ruins', 'mixed_use']
CONF = ['Unknown', 'Inferred', 'Verified (broad)', 'Verified']
KEEP_POI = ('name', 'brand', 'operator', 'opening_hours', 'religion', 'denomination', 'cuisine', 'fuel:diesel', 'compressed_air')


def load(folder):
    nodes, ntags, ways, rels = {}, {}, {}, {}
    for f in sorted(glob.glob(os.path.join(folder, '*.osm'))):
        for _, el in ET.iterparse(f):
            if el.tag == 'node':
                i = int(el.get('id')); nodes[i] = (float(el.get('lat')), float(el.get('lon')))
                tg = {t.get('k'): t.get('v') for t in el.findall('tag')}
                if tg: ntags[i] = tg
                el.clear()
            elif el.tag == 'way':
                i = int(el.get('id'))
                if i not in ways: ways[i] = ([int(n.get('ref')) for n in el.findall('nd')], {t.get('k'): t.get('v') for t in el.findall('tag')})
                el.clear()
            elif el.tag == 'relation':
                i = int(el.get('id'))
                if i not in rels: rels[i] = ([(m.get('type'), int(m.get('ref')), m.get('role')) for m in el.findall('member')], {t.get('k'): t.get('v') for t in el.findall('tag')})
                el.clear()
    return nodes, ntags, ways, rels


class Grid:
    """polygons in 100 m cells, for point-in-polygon lookups"""
    def __init__(self, items, cell=100):
        self.c, self.items, self.g = cell, items, collections.defaultdict(list)
        for k, o in enumerate(items):
            b = o['bb']
            for a in range(int(b[0] // cell), int(b[2] // cell) + 1):
                for c in range(int(b[1] // cell), int(b[3] // cell) + 1): self.g[(a, c)].append(k)
    def at(self, x, z):
        out = []
        for k in self.g.get((int(x // self.c), int(z // self.c)), []):
            o = self.items[k]; b = o['bb']
            if b[0] <= x <= b[2] and b[1] <= z <= b[3] and pip(x, z, o['pts']): out.append(o)
        return out
    def near(self, x, z, r):
        out = []
        for a in range(int((x - r) // self.c), int((x + r) // self.c) + 1):
            for c in range(int((z - r) // self.c), int((z + r) // self.c) + 1):
                for k in self.g.get((a, c), []): out.append(self.items[k])
        return list({id(o): o for o in out}.values())


def poly_obj(oid, pts, t):
    cx, cz = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    return {'id': oid, 'pts': pts, 'c': (cx, cz), 'bb': (min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts)), 'a': area(pts), 't': t}


def main():
    tiles, mj, outd = sys.argv[1], sys.argv[2], sys.argv[3]
    nodes, ntags, ways, rels = load(tiles)
    P_ = lambda n: P(*nodes[n])
    ring = lambda ids: [P_(n) for n in ids if n in nodes]
    x0, z0, x1, z1 = AREA
    near_area = lambda x, z, m=300: x0 - m <= x <= x1 + m and z0 - m <= z <= z1 + m

    # OSM building outlines (to borrow their tags) and property polygons (fuel lots, campuses, landuse)
    obld, props = [], []
    for wid, (ids, t) in ways.items():
        if len(ids) < 4 or ids[0] != ids[-1]: continue
        pts = ring(ids[:-1])
        if len(pts) < 3: continue
        if 'building' in t: o = poly_obj(f'w{wid}', pts, t); near_area(*o['c']) and obld.append(o)
        elif classify_tags(t)[0] or t.get('landuse') in LANDUSE or t.get('amenity') in AMENITY:
            o = poly_obj(f'w{wid}', pts, t); near_area(*o['c'], 2000) and props.append(o)
    for rid, (mem, t) in rels.items():
        if t.get('type') != 'multipolygon': continue
        outer = [r for (ty, r, role) in mem if ty == 'way' and role == 'outer' and r in ways]
        if len(outer) != 1: continue  # single-ring outers only: good enough for point-in tests
        pts = ring(ways[outer[0]][0][:-1])
        if len(pts) < 3: continue
        if 'building' in t: o = poly_obj(f'r{rid}', pts, t); near_area(*o['c']) and obld.append(o)
        elif classify_tags(t)[0] or t.get('landuse') in LANDUSE: o = poly_obj(f'r{rid}', pts, t); near_area(*o['c'], 2000) and props.append(o)
    GO, GP = Grid(obld, 50), Grid(props)

    # business POI nodes
    pois = []
    for i, t in ntags.items():
        cat, src = classify_tags(t)
        if not cat or cat == 'minor': continue
        x, z = P(*nodes[i])
        if near_area(x, z, 50): pois.append({'id': f'n{i}', 'x': x, 'z': z, 't': t, 'cat': cat})

    # the game's buildings (tenths of a meter)
    D = json.load(open(mj))
    gb = []
    for bi, b in enumerate(D['buildings']):
        p = b['p']; pts = [(p[k] / 10, p[k + 1] / 10) for k in range(0, len(p), 2)]
        o = poly_obj(bi, pts, {}); o['bi'] = bi; gb.append(o)
    GG = Grid(gb, 50)

    # 1. each game building takes the tags of the OSM outline it came from: the one whose centre is within 3 m and
    #    whose area is closest (osm_build.py simplified the outline a little, so the centre moves a few cm)
    for o in gb:
        best, bd = None, 1e9
        for c in GO.near(*o['c'], 4):
            d = math.hypot(c['c'][0] - o['c'][0], c['c'][1] - o['c'][1])
            if d < 3:
                s = d + abs(math.log((c['a'] + 1) / (o['a'] + 1))) * 5
                if s < bd: best, bd = c, s
        o['osm'] = best

    # 2. POIs into the game footprint that contains them (the smallest, if outlines overlap)
    inside = collections.defaultdict(list); loose = []
    for q in pois:
        hs = GG.at(q['x'], q['z'])
        if hs: inside[min(hs, key=lambda o: o['a'])['bi']].append(q)
        else: loose.append(q)

    # 3. classify
    cat_of, conf_of, why = [0] * len(gb), [0] * len(gb), [''] * len(gb)
    for o in gb:
        t = o['osm']['t'] if o['osm'] else {}
        bt = t.get('building', 'yes') if o['osm'] else None
        cat, conf, basis = None, 0, ''
        own, src = classify_tags(t)
        ins = inside.get(o['bi'], [])
        if bt == 'roof': cat, conf, basis = 'canopy', 3, 'building=roof' + (f' with {src}={t.get(src)}' if own else '')  # a canopy, whatever it shelters
        elif own: cat, conf, basis = own, 3, f'own tag {src}={t.get(src)}'
        elif ins:
            cs = collections.Counter(q['cat'] for q in ins)
            cat = cs.most_common(1)[0][0] if len(cs) == 1 else 'mixed_use'
            conf, basis = 3, f'{len(ins)} POI node(s) inside the footprint: ' + ', '.join(q['id'] for q in ins[:6])
        elif bt in BUILDING and BUILDING[bt] not in BROAD: cat, conf, basis = BUILDING[bt], 3, f'building={bt}'
        elif bt in BUILDING: cat, conf, basis = BUILDING[bt], 2, f'building={bt} (a class, not the business)'
        if conf in (0, 2):
            ps = GP.at(*o['c'])
            fn = [p for p in ps if (classify_tags(p['t'])[0] or AMENITY.get(p['t'].get('amenity'))) not in (None, 'parking', 'minor')]
            if fn:
                p = min(fn, key=lambda p: p['a']); pc = classify_tags(p['t'])[0] or AMENITY.get(p['t'].get('amenity'))
                cat, conf, basis = pc, 1, f"stands inside {p['id']} ({', '.join(f'{k}={p['t'][k]}' for k in ('amenity', 'shop', 'landuse', 'name') if k in p['t'])})"
            elif conf == 0:
                lu = [p for p in ps if p['t'].get('landuse') in LANDUSE]
                if lu:
                    p = min(lu, key=lambda p: p['a']); l = p['t']['landuse']; c = LANDUSE[l]
                    if c == 'house?': c = 'outbuilding' if o['a'] < 45 else 'house' if o['a'] < 400 else 'residential'
                    cat, conf, basis = c, 1, f"landuse={l} ({p['id']}), footprint {o['a']:.0f} m2"
        if cat not in CATS: cat = 'mixed_use' if cat else 'unknown'
        if not cat: cat = 'unknown'
        cat_of[o['bi']], conf_of[o['bi']], why[o['bi']] = CATS.index(cat), conf, basis or 'no use tagged (building=yes)'

    # 4. gas station sites: the fuel evidence (fuel POIs, fuel lots, buildings tagged fuel) and the pump canopies
    C = lambda name: CATS.index(name)
    fuel = [(q['x'], q['z'], q['id'], q['t'].get('brand', '')) for q in pois if q['t'].get('amenity') == 'fuel']
    fuel += [(p['c'][0], p['c'][1], p['id'], p['t'].get('brand', '')) for p in props if p['t'].get('amenity') == 'fuel']
    fuel += [(o['c'][0], o['c'][1], f"game building {o['bi']}", o['osm']['t'].get('brand', '') if o['osm'] else '') for o in gb if cat_of[o['bi']] == C('gas_station') or (o['osm'] and o['osm']['t'].get('amenity') == 'fuel')]
    canopies = [o for o in gb if cat_of[o['bi']] == C('canopy') and 40 < o['a'] < 1500]
    sites, used = [], set()
    def store_near(x, z, r):
        best, bd = None, 1e9
        for o in GG.near(x, z, r):
            if o['bi'] in used or cat_of[o['bi']] in (C('canopy'), C('house'), C('apartments'), C('church'), C('school'), C('college'), C('hospital')): continue
            if not (25 < o['a'] < 900): continue
            d = math.hypot(o['c'][0] - x, o['c'][1] - z)
            if d < r and d < bd: best, bd = o, d
        return best
    for cn in canopies:
        if cn['bi'] in used: continue
        fx = [f for f in fuel if math.hypot(f[0] - cn['c'][0], f[1] - cn['c'][1]) < 70]
        st = store_near(*cn['c'], 55)
        if fx: conf, basis = 3, 'pump canopy within 70 m of ' + fx[0][2]
        elif st and 100 < cn['a'] < 800 and cat_of[st['bi']] in (C('unknown'), C('commercial'), C('retail'), C('convenience'), C('gas_station')):
            conf, basis = 1, 'bare pump canopy (building=roof) next to a small store; no fuel tag in OSM'
        else: continue
        group = [cn] + [o for o in canopies if o is not cn and o['bi'] not in used and math.hypot(o['c'][0] - cn['c'][0], o['c'][1] - cn['c'][1]) < 30]
        for o in group: used.add(o['bi'])
        if st: used.add(st['bi'])
        sites.append({'k': 'gas', 'conf': conf, 'why': basis, 'store': st['bi'] if st else -1, 'canopies': [o['bi'] for o in group], 'brand': next((f[3] for f in fx if f[3]), '')})
    # fuel POIs with no canopy mapped: the store alone (the kit puts the pumps out front if there's room)
    for f in fuel:
        if any(math.hypot(gb[s['canopies'][0]]['c'][0] - f[0], gb[s['canopies'][0]]['c'][1] - f[1]) < 70 for s in sites if s['canopies']): continue
        st = store_near(f[0], f[1], 40)
        if st:
            used.add(st['bi'])
            sites.append({'k': 'gas', 'conf': 3, 'why': 'fuel tagged in OSM (' + f[2] + '), no canopy mapped', 'store': st['bi'], 'canopies': [], 'brand': f[3]})
    for s in sites:
        for bi in [s['store']] + s['canopies']:
            if bi < 0: continue
            if bi == s['store']:
                was = cat_of[bi]; cat_of[bi] = C('gas_station')
                conf_of[bi] = max(s['conf'], conf_of[bi]) if was in (C('gas_station'), C('convenience')) else s['conf']
            else: conf_of[bi] = s['conf']
            why[bi] = (why[bi] + '; ' if why[bi] and not why[bi].startswith('no use') else '') + 'gas station site: ' + s['why']

    # 5. brands: the OSM brand tag on the building or a POI inside it; failing that, a name that starts with a known
    #    brand (only on business buildings, so "AutoZone Park" and "Levitt Shell" stay what they are). Signs show the
    #    game name Jack approved (src/mound/brandbible.json), never the real one
    BRANDS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'mound', 'brandbible.json')))['brands']
    norm = lambda v: ''.join(ch for ch in v.lower().replace('&', ' and ') if ch.isalnum() or ch == ' ').split()
    by_words = sorted(((norm(k), k) for k in BRANDS), key=lambda kv: -len(kv[0]))
    BRANDABLE = {C(c) for c in ('gas_station', 'convenience', 'grocery', 'restaurant', 'fast_food', 'cafe', 'bar', 'retail', 'commercial', 'bank', 'atm',
                                'pharmacy', 'hotel', 'auto', 'car_wash', 'storage', 'office', 'gym', 'clinic', 'mixed_use', 'unknown', 'laundry', 'barber', 'workshop')}
    def by_name(name):
        w = norm(name)
        for kw, k in by_words:
            if w[:len(kw)] == kw: return k
        return ''
    brand = {}
    for o in gb:
        bi = o['bi']; t = o['osm']['t'] if o['osm'] else {}
        b = t.get('brand', '') or next((q['t']['brand'] for q in inside.get(bi, []) if q['t'].get('brand')), '')
        if not b and cat_of[bi] in BRANDABLE:
            for nm in [t.get('name', '')] + [q['t'].get('name', '') for q in inside.get(bi, [])]:
                if nm and (b := by_name(nm)): break
        if b: brand[bi] = b
    for st in sites:
        if st['brand'] and st['store'] >= 0: brand[st['store']] = st['brand']  # the fuel brand, not a food counter inside
    unknown = sorted({b for b in brand.values() if b not in BRANDS})
    found = {b for b in brand.values() if b in BRANDS}
    print(f'brands on buildings: {len(brand)} buildings, {len(found)} of {len(BRANDS)} approved brands; not in brandbible.json (trade word): {unknown}')
    print('approved brands with no building in the game (POI only, nothing to sign):', sorted(set(BRANDS) - found))

    # 6. write
    ids = [(gb[i]['osm']['id'] if gb[i]['osm'] else '') for i in range(len(gb))]
    reg = {'credit': '© OpenStreetMap contributors (ODbL)', 'cats': CATS, 'conf': CONF, 'c': cat_of, 'k': conf_of,
           'sites': [{'k': s['k'], 'f': s['conf'], 's': s['store'], 'c': s['canopies']} for s in sites],
           'br': {str(bi): b for bi, b in sorted(brand.items())}}
    with open(os.path.join(outd, 'registry.json'), 'w') as f: json.dump(reg, f, separators=(',', ':'))
    tags = {'id': ids, 'why': why, 'tags': [], 'pois': {}}
    for i, o in enumerate(gb):
        t = o['osm']['t'] if o['osm'] else {}
        tags['tags'].append(t)
    for bi, qs in inside.items(): tags['pois'][bi] = [{'id': q['id'], **{k: q['t'][k] for k in q['t'] if k in KEEP_POI or k in ('amenity', 'shop', 'office', 'tourism', 'craft', 'healthcare', 'leisure')}} for q in qs]
    tags['sites'] = [s['why'] for s in sites]
    with open(os.path.join(outd, 'registry-tags.json'), 'w') as f: json.dump(tags, f, separators=(',', ':'), ensure_ascii=False)
    cc = collections.Counter(conf_of)
    print(f"buildings {len(gb)} matched to OSM {sum(1 for o in gb if o['osm'])} | " + ', '.join(f'{CONF[k]} {cc[k]}' for k in range(4)) +
          f" | gas sites {len(sites)} ({sum(1 for s in sites if s['conf'] == 1)} inferred) | POIs inside {sum(map(len, inside.values()))}, loose {len(loose)}")


if __name__ == '__main__':
    main()
