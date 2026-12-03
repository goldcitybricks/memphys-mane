"""Proposes open-world collectible spots from the real map data (public/assets/mound/memphis.json).

  python3 tools/explore/spots.py vinyl > src/mound/explore/vinylspots.ts

Every spot is on open, walkable ground: a park lawn, a parking lot, a service alley, a pedestrian plaza, or the
ground under a bridge. Never inside a building outline, never in water, never within 150 m of the map edge.
Spots are spread over the 15 districts (DISTRICTS in src/mound/explore/districts.ts) with a minimum spacing,
and seeded, so the same data always gives the same spots. The game nudges each one out of any wall (C.resolve)
and the ?dev validator (window.__dev.ex.validate()) reports any spot that still sits in a wall or the water.
"""
import json, math, random, sys

D = json.load(open('public/assets/mound/memphis.json'))
T = lambda a: [v / 10 for v in a]
BOX = D['box']
# the 15 districts: name, anchor x, z (same list as src/mound/explore/districts.ts)
DISTRICTS = [
    ('RIVERFRONT', -5300, -700), ('MUD ISLAND', -5280, -1900), ('DOWNTOWN', -4750, -1750), ('BEALE STREET', -4760, -1060),
    ('SOUTH MAIN', -5000, -250), ('UPTOWN', -3900, -2600), ('MEDICAL DISTRICT', -3300, -1300), ('CROSSTOWN', -2300, -1900),
    ('MIDTOWN', -1200, -1000), ('OVERTON PARK', 700, -2150), ('OVERTON SQUARE', 950, -600), ('COOPER-YOUNG', 700, 1150),
    ('THE FAIRGROUNDS', 1900, 850), ('ORANGE MOUND', 2450, 2350), ('SOUTH MEMPHIS', -2900, 1600),
]
MUD = (-5450, -5073, -2534, -1343)

def district(x, z):
    if MUD[0] < x < MUD[1] and MUD[2] < z < MUD[3]: return 'MUD ISLAND'
    best = min((d for d in DISTRICTS if d[0] != 'MUD ISLAND'), key=lambda d: (d[1] - x) ** 2 + (d[2] - z) ** 2)
    return best[0]

def inside(p, x, z):
    n = len(p) // 2; c = False; j = n - 1
    for i in range(n):
        xi, zi, xj, zj = p[2 * i], p[2 * i + 1], p[2 * j], p[2 * j + 1]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: c = not c
        j = i
    return c

def bbox(p):
    xs, zs = p[0::2], p[1::2]; return min(xs), min(zs), max(xs), max(zs)

CELL = 100
class Grid:
    def __init__(self, polys):
        self.g = {}
        for k, p in enumerate(polys):
            x0, z0, x1, z1 = bbox(p)
            for cx in range(int(x0 // CELL), int(x1 // CELL) + 1):
                for cz in range(int(z0 // CELL), int(z1 // CELL) + 1): self.g.setdefault((cx, cz), []).append(k)
        self.p = polys; self.b = [bbox(p) for p in polys]
    def hit(self, x, z, m=0.0):
        for k in self.g.get((int(x // CELL), int(z // CELL)), []):
            x0, z0, x1, z1 = self.b[k]
            if x0 - m <= x <= x1 + m and z0 - m <= z <= z1 + m:
                if m == 0 and not inside(self.p[k], x, z): continue
                if m > 0 and not any(inside(self.p[k], x + dx, z + dz) for dx, dz in ((0, 0), (m, 0), (-m, 0), (0, m), (0, -m))): continue
                return k
        return None

blds = Grid([T(b['p']) for b in D['buildings']])
water = Grid([T(a['p']) for a in D['areas'] if a['t'] == 'w'])
def open_ground(x, z, m=3.0):
    if x < BOX[0] + 450 or x > BOX[2] - 150 or z < BOX[1] + 150 or z > BOX[3] - 150: return False
    if water.hit(x, z, 4) is not None: return False
    return blds.hit(x, z, m) is None

rng = random.Random(901)
cands = []  # (x, z, setting, difficulty, where)
def interior(p, tries=40):
    x0, z0, x1, z1 = bbox(p)
    for _ in range(tries):
        x, z = rng.uniform(x0, x1), rng.uniform(z0, z1)
        if inside(p, x, z) and all(inside(p, x + dx, z + dz) for dx, dz in ((5, 0), (-5, 0), (0, 5), (0, -5))): return x, z
    return None
for a in D['areas']:
    t = a['t']; p = T(a['p']); n = a.get('n', '')
    if t not in 'gpkc': continue
    x0, z0, x1, z1 = bbox(p)
    if (x1 - x0) * (z1 - z0) < 900: continue
    q = interior(p)
    if not q or not open_ground(*q): continue
    if t == 'k': cands.append((*q, 'PARKING LOT', 1, n))
    elif t == 'c' and 'Cemetery' in n: cands.append((*q, 'CEMETERY GROUNDS', 3, n))
    elif t in 'gp': cands.append((*q, 'PARK' if (t == 'p' or 'Park' in n) else 'OPEN LAWN', 1 if n else 2, n))
for r in D['roads']:
    p = T(r['p'])
    if len(p) < 4: continue
    k = len(p) // 4 * 2
    x, z = (p[k - 2] + p[k]) / 2 if k >= 2 else p[0], (p[k - 1] + p[k + 1]) / 2 if k >= 2 else p[1]
    if r['k'] == 5 and open_ground(x, z, 2): cands.append((x, z, 'ALLEY', 2, r.get('n', '')))
    elif r['k'] == 6 and open_ground(x, z, 2): cands.append((x, z, 'PLAZA', 1, r.get('n', '')))
    elif r.get('b2') and r['k'] <= 3:
        # under the bridge: the ground beneath the middle of the span (if it isn't river)
        if open_ground(x, z, 2): cands.append((x, z, 'UNDER THE BRIDGE', 3, r.get('n', '')))

def street_near(x, z):
    best, bd = '', 1e9
    for r in D['roads']:
        if not r.get('n') or r['k'] > 4: continue
        p = r['p']
        for i in range(0, len(p), 2):
            d = (p[i] / 10 - x) ** 2 + (p[i + 1] / 10 - z) ** 2
            if d < bd: bd, best = d, r['n']
    return best

def pick(total, quota_hi, min_gap):
    by = {}
    for c in cands: by.setdefault(district(c[0], c[1]), []).append(c)
    names = [d[0] for d in DISTRICTS]
    quota = {n: total // len(names) for n in names}
    for n in names[: total - sum(quota.values())]: quota[n] += 1
    out = []
    for n in names:
        pool = by.get(n, []); rng.shuffle(pool)
        # take settings in turn, so a district isn't all parking lots
        settings = sorted({c[2] for c in pool}, key=lambda s: ['UNDER THE BRIDGE', 'ALLEY', 'PARK', 'PLAZA', 'PARKING LOT', 'OPEN LAWN', 'CEMETERY GROUNDS'].index(s))
        got = []; si = 0; guard = 0
        while len(got) < quota[n] and pool and guard < 4000:
            guard += 1
            s = settings[si % len(settings)]; si += 1
            c = next((c for c in pool if c[2] == s and all(math.hypot(c[0] - g[0], c[1] - g[1]) > min_gap for g in got + out)), None)
            if c: got.append(c); pool.remove(c)
            elif not any(all(math.hypot(c[0] - g[0], c[1] - g[1]) > min_gap * 0.5 for g in got + out) for c in pool): break
            elif si > len(settings) * 6:
                c = next((c for c in pool if all(math.hypot(c[0] - g[0], c[1] - g[1]) > min_gap * 0.5 for g in got + out)), None)
                if c: got.append(c); pool.remove(c)
        if len(got) < quota[n]: print(f'// {n}: only {len(got)} of {quota[n]}', file=sys.stderr)
        out += got
    # a district that came up short: the rest go to whoever has room, still spaced out
    left = [c for n in names for c in by.get(n, []) if c not in out]
    rng.shuffle(left)
    for c in left:
        if len(out) >= total: break
        if all(math.hypot(c[0] - g[0], c[1] - g[1]) > min_gap for g in out): out.append(c)
    return out

if __name__ == '__main__':
    kind = sys.argv[1] if len(sys.argv) > 1 else 'vinyl'
    total, gap, seed = {'vinyl': (99, 140, 901), 'cards': (50, 160, 1887)}[kind]
    rng.seed(seed)
    spots = pick(total, 0, gap)
    print(f'// generated by tools/explore/spots.py {kind}: x, z (meters), district, setting, difficulty 1-3, nearest street')
    print(f'export const {kind.upper()}_SPOTS: [number, number, string, string, number, string][] = [')
    for x, z, s, dif, _ in spots:
        print(f"  [{x:.1f}, {z:.1f}, '{district(x, z)}', '{s}', {dif}, {json.dumps(street_near(x, z))}],")
    print('];')
    print(f'// {len(spots)} spots', file=sys.stderr)
