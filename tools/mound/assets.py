"""Prepares the free-roam level's CC0 textures (Poly Haven) for the web.

Run from the repo root with a folder of Poly Haven downloads:
    python3 tools/mound/assets.py /path/to/downloads
It expects <name>_diff.jpg, <name>_nor.jpg (the nor_gl one), <name>_arm.jpg at 1k, plus sky_1k.hdr and sky_2k.hdr
(kloofendal_48d_partly_cloudy_puresky), and optionally <name>_diff2k.jpg (the 2k color photo, for the High
graphics setting). Anything missing from the folder is skipped, so you can rebuild just some. Writes public/assets/mound/.
All of it is CC0 (public domain) from https://polyhaven.com.
"""
import sys, os, shutil
import numpy as np
from PIL import Image

SRC = sys.argv[1]
OUT = 'public/assets/mound'
os.makedirs(OUT, exist_ok=True)

TEX = {  # our name: poly haven name
    'asphalt': 'asphalt_02',
    'sidewalk': 'concrete_pavement',
    'grass': 'leafy_grass',
    'brick': 'brick_wall_02',
    'siding': 'white_planks_clean',
    'roof': 'grey_roof_01',
    'stucco': 'beige_wall_001',
    'dirt': 'park_dirt',
    'lot': 'worn_asphalt',
    'gravel': 'gravel_ground_01',
}

def fix_siding(im, kind):
    im = im.rotate(90, expand=True)  # boards run sideways on a house
    if kind == 'nor':  # rotating a normal map swaps and flips its x/y
        a = np.asarray(im).astype(np.int16)
        r, g = a[..., 0].copy(), a[..., 1].copy()
        a[..., 0] = g; a[..., 1] = 255 - r
        im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    return im

for ours, ph in TEX.items():
    for kind, size, q in [('diff', 1024, 82), ('nor', 512, 88), ('arm', 512, 85)]:
        f = os.path.join(SRC, f'{ph}_{kind}.jpg')
        if not os.path.exists(f): continue
        im = Image.open(f).convert('RGB')
        if ours == 'siding': im = fix_siding(im, kind)
        im = im.resize((size, size), Image.LANCZOS)
        im.save(os.path.join(OUT, f'{ours}_{kind}.jpg'), quality=q, optimize=True)
    # the sharper color photo the High setting swaps in
    f = os.path.join(SRC, f'{ph}_diff2k.jpg')
    if os.path.exists(f):
        im = Image.open(f).convert('RGB')
        if ours == 'siding': im = fix_siding(im, 'diff')
        im.resize((2048, 2048), Image.LANCZOS).save(os.path.join(OUT, f'{ours}_hi.jpg'), quality=78, optimize=True)

def read_hdr(p):
    data = open(p, 'rb').read()
    i = data.index(b'\n\n'); rest = data[i + 2:]
    j = rest.index(b'\n'); _, h, _, w = rest[:j].decode().split(); h = int(h); w = int(w); rest = rest[j + 1:]
    out = np.zeros((h, w, 4), np.uint8); pos = 0
    for y in range(h):
        pos += 4
        for c in range(4):
            x = 0
            while x < w:
                n = rest[pos]; pos += 1
                if n > 128:
                    n -= 128; out[y, x:x + n, c] = rest[pos]; pos += 1
                else:
                    out[y, x:x + n, c] = np.frombuffer(rest[pos:pos + n], np.uint8); pos += n
                x += n
    e = out[..., 3].astype(np.int32) - 136
    return out[..., :3].astype(np.float32) * np.power(2.0, e)[..., None]

# the sky picture behind everything: tone-mapped once to a small jpg; the 1k HDR lights the scene
if not os.path.exists(os.path.join(SRC, 'sky_2k.hdr')):
    print('done (no sky in this folder)'); sys.exit()
rgb = read_hdr(os.path.join(SRC, 'sky_2k.hdr')) * 0.9
img = rgb / (1 + rgb)
img = (np.power(img, 1 / 2.2) * 255).clip(0, 255).astype(np.uint8)
Image.fromarray(img).save(os.path.join(OUT, 'sky.jpg'), quality=85, optimize=True)
shutil.copy(os.path.join(SRC, 'sky_1k.hdr'), os.path.join(OUT, 'sky_1k.hdr'))
print('done')
