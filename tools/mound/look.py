"""Builds the open world's 2027 look assets from CC0 Poly Haven downloads (https://polyhaven.com/license).

Run from the repo root with a folder of downloads:
    python3 tools/mound/look.py /path/to/downloads
It expects:
  kloofendal_overcast_puresky_2k.hdr          the gray sky for cloudy and rainy weather
  bark_brown_02_diff_1k.jpg, bark_brown_02_nor_gl_1k.jpg   tree bark
  shrub_02_diff_1k.png + shrub_02_alpha_1k.png             narrow leaves (willow oak)
  island_tree_01_leaves_diff_1k.png + _leaves_alpha_1k.png glossy oval leaves (southern magnolia)
  searsia_lucida_diff_1k.png + searsia_lucida_alpha_1k.png small oval leaves (crepe myrtle)
Writes public/assets/mound/sky_overcast.jpg (+ _lo), bark_diff.jpg, bark_nor.jpg, leaves.png, and prints the
leaf sprite rectangles for src/mound/trees.ts (LEAF_SPRITES).
"""
import sys, os, json
from collections import deque
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
SRC = sys.argv[1]
OUT = 'public/assets/mound'
os.makedirs(OUT, exist_ok=True)
J = lambda f: os.path.join(SRC, f)

# ---------- the overcast sky: tone-mapped the same way as sky.jpg (assets.py), a little darker for the gloom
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

if os.path.exists(J('kloofendal_overcast_puresky_2k.hdr')):
    rgb = read_hdr(J('kloofendal_overcast_puresky_2k.hdr'))
    rgb = rgb / np.percentile(rgb[: rgb.shape[0] // 2], 75) * 0.62  # same middle gray as the clear sky photo
    img = rgb / (1 + rgb)
    img = (np.power(img, 1 / 2.2) * 255).clip(0, 255).astype(np.uint8)
    im = Image.fromarray(img)
    im.save(os.path.join(OUT, 'sky_overcast.jpg'), quality=82, optimize=True)
    im.resize((1024, 512), Image.LANCZOS).save(os.path.join(OUT, 'sky_overcast_lo.jpg'), quality=82, optimize=True)

# ---------- bark: 512 color, 256 bumps
if os.path.exists(J('bark_brown_02_diff_1k.jpg')):
    Image.open(J('bark_brown_02_diff_1k.jpg')).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'bark_diff.jpg'), quality=82, optimize=True)
    Image.open(J('bark_brown_02_nor_gl_1k.jpg')).convert('RGB').resize((256, 256), Image.LANCZOS).save(os.path.join(OUT, 'bark_nor.jpg'), quality=88, optimize=True)

# ---------- leaves: single leaves cut out of three plant atlases, packed into one small sheet. The game paints its
# leaf clumps from these at load time (trees.ts), so the cards are real leaves instead of painted ovals.
def alpha(p):
    a = np.asarray(Image.open(p)).astype(np.float32)
    if a.ndim == 3: a = a[..., -1] if a.shape[2] == 4 else a[..., 0]
    if a.max() > 255: a = a / 256
    return a.clip(0, 255).astype(np.uint8)

def blobs(a, min_area, max_area):
    m = a > 128; h, w = m.shape; seen = np.zeros_like(m); out = []
    for y in range(0, h, 2):
        for x in range(0, w, 2):
            if not m[y, x] or seen[y, x]: continue
            q = deque([(y, x)]); seen[y, x] = True; x0 = x1 = x; y0 = y1 = y; n = 0
            while q:
                cy, cx = q.popleft(); n += 1
                x0 = min(x0, cx); x1 = max(x1, cx); y0 = min(y0, cy); y1 = max(y1, cy)
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not seen[ny, nx]: seen[ny, nx] = True; q.append((ny, nx))
            fill = n / ((x1 - x0 + 1) * (y1 - y0 + 1))
            if min_area <= n <= max_area and fill > 0.3: out.append((x0, y0, x1 + 1, y1 + 1, n))
    return out

KINDS = [  # (color, alpha, how many leaves to keep)
    ('shrub_02_diff_1k.png', 'shrub_02_alpha_1k.png', 6),
    ('island_tree_01_leaves_diff_1k.png', 'island_tree_01_leaves_alpha_1k.png', 6),
    ('searsia_lucida_diff_1k.png', 'searsia_lucida_alpha_1k.png', 6),
]
CELL = 256
if all(os.path.exists(J(c)) for c, _, _ in KINDS):
    sheet = Image.new('RGBA', (CELL * 3, CELL), (0, 0, 0, 0)); rects = []
    for col, (cf, af, keep) in enumerate(KINDS):
        c = Image.open(J(cf)).convert('RGB'); a = alpha(J(af))
        found = sorted(blobs(a, 1500, 60000), key=lambda b: -b[4])[:keep]
        # pack: up to 6 leaves in a 3 x 2 grid in this kind's cell, each scaled to fit its slot
        mine = []
        for i, (x0, y0, x1, y1, _) in enumerate(found):
            leaf = c.crop((x0, y0, x1, y1)).convert('RGBA'); leaf.putalpha(Image.fromarray(a[y0:y1, x0:x1]))
            sw, sh = CELL // 3, CELL // 2
            s = min((sw - 4) / leaf.width, (sh - 4) / leaf.height); leaf = leaf.resize((max(1, int(leaf.width * s)), max(1, int(leaf.height * s))), Image.LANCZOS)
            ox, oy = col * CELL + (i % 3) * sw + (sw - leaf.width) // 2, (i // 3) * sh + (sh - leaf.height) // 2
            sheet.alpha_composite(leaf, (ox, oy)); mine.append([ox, oy, leaf.width, leaf.height])
        rects.append(mine)
    sheet.save(os.path.join(OUT, 'leaves.png'), optimize=True)
    print('LEAF_SPRITES =', json.dumps(rects))
print('done')
