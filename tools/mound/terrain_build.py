#!/usr/bin/env python3
"""Bakes the real ground of Memphis into the game's heightmap.

  python3 tools/mound/terrain_build.py <folder of terrarium tiles> public/assets/mound/memphis.json public/assets/mound/terrain.png

The elevations are the USGS 3D Elevation Program (3DEP) bare-earth model (public domain), read from the
AWS Terrain Tiles (terrarium PNGs, zoom 14, https://registry.opendata.aws/terrain-tiles/), named t_<x>_<y>.png.
Download them with --fetch in place of the folder's contents (about 35 tiles, 3 MB).

The output is one RGB PNG on a regular grid, STEP meters apart, over the map's box plus a margin:
  R, G: the height in UNIT steps (5 cm) plus 32768, high byte then low byte
  B:    255 where the cell is open water (the river, the harbor, the lakes): the height there is the water's
        surface, and the game drops the bed a meter under it
Heights are relative to the ground at Beale & Main (the start), so the game's y = 0 is about where you begin.
"""
import glob, json, math, os, struct, subprocess, sys, zlib
import numpy as np
from PIL import Image

STEP = 10.0  # meters per cell
UNIT = 0.05  # meters per height step
MARGIN = 400.0
Z = 14
LAT0, LON0 = 35.1300, -90.0000  # same origin as osm_build.py
KX = math.cos(math.radians(LAT0)) * 111320.0
KZ = 110574.0

def tile_xy(lat, lon):
    n = 2 ** Z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n

def main():
    folder, mapfile, out = sys.argv[1], sys.argv[2], sys.argv[3]
    D = json.load(open(mapfile))
    bx0, bz0, bx1, bz1 = D['box']
    x0, z0 = bx0 - MARGIN, bz0 - MARGIN
    W = int(math.ceil((bx1 + MARGIN - x0) / STEP)) + 1
    H = int(math.ceil((bz1 + MARGIN - z0) / STEP)) + 1
    xs = x0 + np.arange(W) * STEP
    zs = z0 + np.arange(H) * STEP
    lon = LON0 + xs / KX
    lat = LAT0 - zs / KZ
    tx = np.array([tile_xy(LAT0, l)[0] for l in lon])
    ty = np.array([tile_xy(l, LON0)[1] for l in lat])
    if '--fetch' in sys.argv:
        os.makedirs(folder, exist_ok=True)
        for x in range(int(tx.min()), int(tx.max()) + 1):
            for y in range(int(ty.min()), int(ty.max()) + 1):
                f = f'{folder}/t_{x}_{y}.png'
                if not os.path.exists(f): subprocess.run(['curl', '-sf', '-o', f, f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png'], check=True)
    # stitch the tiles into one big elevation image
    X0, Y0 = int(tx.min()), int(ty.min())
    X1, Y1 = int(tx.max()), int(ty.max())
    big = np.zeros(((Y1 - Y0 + 1) * 256, (X1 - X0 + 1) * 256), np.float64)
    for x in range(X0, X1 + 1):
        for y in range(Y0, Y1 + 1):
            a = np.asarray(Image.open(f'{folder}/t_{x}_{y}.png').convert('RGB'), np.float64)
            big[(y - Y0) * 256:(y - Y0 + 1) * 256, (x - X0) * 256:(x - X0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    # bilinear sample at every grid point
    px = (tx - X0) * 256 - 0.5
    py = (ty - Y0) * 256 - 0.5
    PX, PY = np.meshgrid(px, py)
    ix, iy = np.floor(PX).astype(int), np.floor(PY).astype(int)
    fx, fy = PX - ix, PY - iy
    g = lambda yy, xx: big[np.clip(yy, 0, big.shape[0] - 1), np.clip(xx, 0, big.shape[1] - 1)]
    elev = (g(iy, ix) * (1 - fx) * (1 - fy) + g(iy, ix + 1) * fx * (1 - fy) + g(iy + 1, ix) * (1 - fx) * fy + g(iy + 1, ix + 1) * fx * fy)
    # a light blur takes out the survey noise so streets ride smooth, but keeps the bluff and the embankments
    k = np.array([1, 4, 6, 4, 1], np.float64); k /= k.sum()
    pad = np.pad(elev, 2, mode='edge')
    elev = sum(k[i] * pad[:, i:i + W] for i in range(5))[2:-2, :]
    pad = np.pad(elev, ((2, 2), (0, 0)), mode='edge')
    elev = sum(k[i] * pad[i:i + H, :] for i in range(5))
    # open water: every OSM water area, rasterized; its surface is the low end of the ground inside it
    water = np.zeros((H, W), bool)
    level = np.full((H, W), np.nan)
    def raster(p):
        pts = [(p[i] / 10, p[i + 1] / 10) for i in range(0, len(p), 2)]
        mask = np.zeros((H, W), bool)
        ax = [(x - x0) / STEP for x, _ in pts]; az = [(z - z0) / STEP for _, z in pts]
        r0, r1 = max(0, int(min(az))), min(H - 1, int(max(az)) + 1)
        for r in range(r0, r1 + 1):
            cross = []
            for i in range(len(pts)):
                j = i - 1
                if (az[i] > r) != (az[j] > r): cross.append(ax[j] + (r - az[j]) * (ax[i] - ax[j]) / (az[i] - az[j]))
            cross.sort()
            for a, b in zip(cross[::2], cross[1::2]):
                c0, c1 = max(0, int(math.ceil(a))), min(W - 1, int(math.floor(b)))
                if c1 >= c0: mask[r, c0:c1 + 1] = True
        return mask
    for a in D['areas']:
        if a['t'] != 'w': continue
        m = raster(a['p'])
        if m.sum() == 0: continue
        lv = np.percentile(elev[m], 20)
        level[m] = np.fmin(np.nan_to_num(level[m], nan=1e9), lv)
        water |= m
    lvl = np.where(water, level, elev)
    elev = np.where(water, np.minimum(elev, lvl), elev)
    # heights relative to the start: Beale at Main
    nodes = D['nodes']
    def node_of(a, b):
        A = set()
        for r in D['roads']:
            if r.get('n') == a: A.update((r['a'], r['b']))
        for r in D['roads']:
            if r.get('n') == b:
                for n in (r['a'], r['b']):
                    if n in A: return nodes[n * 2] / 10, nodes[n * 2 + 1] / 10
        return -4990, -1140
    sx, sz = node_of('Beale Street', 'South Main Street')
    base = elev[int(round((sz - z0) / STEP)), int(round((sx - x0) / STEP))]
    rel = np.round((elev - base) / UNIT).astype(int) + 32768
    assert rel.min() >= 0 and rel.max() < 65536
    img = np.zeros((H, W, 3), np.uint8)
    img[..., 0] = rel >> 8; img[..., 1] = rel & 255; img[..., 2] = np.where(water, 255, 0)
    Image.fromarray(img, 'RGB').save(out, optimize=True)
    meta = {'x0': x0, 'z0': z0, 'step': STEP, 'w': W, 'h': H, 'unit': UNIT, 'base': round(float(base), 2)}
    json.dump(meta, open(out.replace('.png', '.json'), 'w'))
    print(f'{W}x{H} cells, start {base:.1f} m above sea level, range {(elev - base).min():.1f} .. {(elev - base).max():.1f} m, water cells {water.sum()}, {os.path.getsize(out) // 1024} KB')

if __name__ == '__main__':
    main()
