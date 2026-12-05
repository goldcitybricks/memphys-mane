"""Find a spot on the game map from street names: the corner of two streets, a point between two corners, or a
street's middle. Uses the real OSM roads in public/assets/mound/memphis.json (tenths of a meter, x east, z south)."""
import json, math, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
D = json.load(open(os.path.join(ROOT, 'public/assets/mound/memphis.json')))
ROADS = {}
for r in D['roads']:
    n = r.get('n')
    if not n:
        continue
    p = [v / 10 for v in r['p']]
    ROADS.setdefault(n, []).append([(p[i], p[i + 1]) for i in range(0, len(p), 2)])

# short names used in the source list -> every OSM name that is that street
ALIAS = {
    'Main': ['North Main Street', 'South Main Street'], 'Front': ['North Front Street', 'South Front Street'],
    '2nd': ['North 2nd Street', 'South 2nd Street'], '3rd': ['North 3rd Street', 'South Third Street', 'North B. B. King Boulevard', 'North B.B. King Boulevard', 'South B. B. King Boulevard'],
    'MLK': ['Dr. Martin Luther King Jr Avenue'],
    'BB King': ['North B. B. King Boulevard', 'North B.B. King Boulevard', 'South B. B. King Boulevard'],
    '4th': ['North 4th Street', 'South 4th Street'], '5th': ['North 5th Street', 'South 5th Street'],
    'Danny Thomas': ['North Danny Thomas Boulevard', 'South Danny Thomas Boulevard'],
    'Pontotoc': ['East Pontotoc Avenue'], 'GE Patterson': ['East G. E. Patterson Avenue', 'West G. E. Patterson Avenue'],
    'Butler': ['East Butler Avenue', 'West Butler Avenue'], 'Georgia': ['East Georgia Avenue', 'West Georgia Avenue'],
    'Carolina': ['East Carolina Avenue', 'West Carolina Avenue'], 'Escape Alley': ["General Washburn's Escape Alley"],
    'Isabel': ['Maggie H. Isabell Street'], 'Cleveland': ['North Cleveland Street', 'South Cleveland Street'],
    'Cooper': ['North Cooper Street', 'South Cooper Street'], 'McLean': ['North McLean Boulevard', 'South McLean Boulevard'],
    'Watkins': ['North Watkins Street', 'South Watkins Street'], 'McLemore': ['East McLemore Avenue', 'West McLemore Avenue'],
    'Manassas': ['North Manassas Street', 'South Manassas Street'], 'Lauderdale': ['North Lauderdale Street', 'South Lauderdale Street'],
    'Orleans': ['North Orleans Street', 'South Orleans Street'], 'Evergreen': ['North Evergreen Street', 'South Evergreen Street'],
}


def lines(name):
    names = ALIAS.get(name) or [n for n in ROADS if n == name or n.startswith(name + ' ') or n.endswith(' ' + name)
                                or re.sub(r' (Street|Avenue|Boulevard|Alley|Drive|Road)$', '', n) == name]
    out = [l for n in names for l in ROADS.get(n, [])]
    if not out:
        raise KeyError(f'no street called {name!r} on the map')
    return out


def segs(name):
    for l in lines(name):
        for a, b in zip(l, l[1:]):
            yield a, b


def _closest(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    L = dx * dx + dz * dz or 1e-9
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L))
    return (a[0] + dx * t, a[1] + dz * t)


def corner(a, b, near=None):
    """where streets a and b meet (or come closest); with near, the meeting closest to that point"""
    best, bd = None, 1e18
    A, B = list(segs(a)), list(segs(b))
    for s in A:
        for t in B:
            for p, (u, v) in ((s[0], t), (s[1], t), (t[0], s), (t[1], s)):
                q = _closest(p, u, v)
                d = math.dist(p, q)
                if near is not None:
                    d = d * 1000 + math.dist(q, near) if d < 25 else 1e12 + d
                if d < bd:
                    bd, best = d, ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
    gap = bd if near is None else (bd // 1000 if bd < 1e12 else bd - 1e12)
    if gap > 60:
        raise ValueError(f'{a} and {b} never meet (closest {gap:.0f} m)')
    return best


def middle(name):
    pts = [p for l in lines(name) for p in l]
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))


def spot(loc):
    """'A & B' corner; 'A & B > A & C @0.3' a point 30% of the way between two corners; '@ A' a street's middle;
    any of them may end in '+dx,dz' (meters east, south)"""
    off = (0.0, 0.0)
    m = re.search(r'\+\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*$', loc)
    if m:
        off = (float(m.group(1)), float(m.group(2))); loc = loc[:m.start()].strip()
    if loc.startswith('@'):
        p = middle(loc[1:].strip())
    elif '>' in loc:
        f = 0.5
        m = re.search(r'@\s*([\d.]+)\s*$', loc)
        if m:
            f = float(m.group(1)); loc = loc[:m.start()].strip()
        a, b = [s.strip() for s in loc.split('>')]
        p0 = corner(*[s.strip() for s in a.split('&')])
        p1 = corner(*[s.strip() for s in b.split('&')], near=p0)
        p = (p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f)
    else:
        p = corner(*[s.strip() for s in loc.split('&')])
    return (round(p[0] + off[0], 1), round(p[1] + off[1], 1))


if __name__ == '__main__':
    import sys
    for a in sys.argv[1:]:
        print(a, spot(a))
