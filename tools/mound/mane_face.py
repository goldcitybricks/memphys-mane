"""Mane's moving face: takes the printed face off his can label and draws his expressions as an atlas of overlays.

  python3 tools/mound/mane_face.py [--sheet out.png]

Reads public/assets/mound/mane_wrap.jpg (baked by mane_label.py) and writes
  public/assets/mound/mane_blank.jpg  the same label with the brows, eyes, nose and mouth taken off (plain can there)
  public/assets/mound/mane_face.png   4 x 4 cells of 256 x 192 (RGBA): row 0-1 upper face (brows, eyes, nose),
                                      row 2-3 the mouth. Each cell covers 341 x 256 label pixels (drawn at 0.75).
The game lays two strips of can over the label (maneface.ts) and slides their UVs to the cell it wants.
Cell 0 of each half is the printed face itself, cut back out of the label, so his resting look is the art.
Needs numpy, scipy, Pillow.
"""
import math
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = 'public/assets/mound/'
src = Image.open(ROOT + 'mane_wrap.jpg').convert('RGB')
A = np.asarray(src).astype(np.float32)
H, W = A.shape[:2]
PLAIN = np.array((229, 217, 172), np.float32)

# the two strips, in label pixels: (left, top), each 341 x 256
UP = (515, 232)
LO = (510, 420)
RW, RH = 341, 256
CW, CH = 256, 192

# ---------- 1. the face's zone on the label: the background there is flat can color (mane_label.py flattened it), so
# the whole zone goes plain. Its edge runs between the face and the words, the pyramid and the waves around it.
ZONE = [(520, 259), (766, 259), (769, 244), (811, 244), (816, 259), (850, 259), (850, 298), (827, 304), (827, 372), (834, 380), (834, 428),
        (852, 432), (852, 470), (836, 520), (813, 558), (786, 594), (772, 600), (762, 640), (598, 640), (590, 598),
        (576, 592), (550, 566), (548, 500), (510, 494), (505, 400), (520, 380)]


def poly_mask(pts, w=W, h=H):
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return np.asarray(m) > 127


face = poly_mask(ZONE)
soft = np.clip(ndimage.gaussian_filter(face.astype(np.float32), 1.0) * 2 - 0.5, 0, 1)
# fill it from the can color round its edge (smoothly, so no patch shows), not one flat color
far = np.abs(A - PLAIN).sum(-1)
known = (ndimage.binary_erosion(~face, iterations=2) & (far < 36)).astype(np.float32)


def spread(sg):
    num = np.stack([ndimage.gaussian_filter(A[..., k] * known, sg) for k in range(3)], -1)
    den = ndimage.gaussian_filter(known, sg)[..., None]
    return num / np.maximum(den, 1e-5), den


wide, _ = spread(40)
near, dn = spread(10)
k = np.clip(dn * 8, 0, 1)
fill = near * k + wide * (1 - k)
blank = A * (1 - soft[..., None]) + fill * soft[..., None]
Image.fromarray(np.clip(blank, 0, 255).astype(np.uint8)).save(ROOT + 'mane_blank.jpg', quality=92)

# ---------- 2. the atlas
S = 3  # drawn 3x then shrunk, for smooth ink
INK = (24, 18, 6, 255)
WHITE = (242, 233, 194, 255)
LID = (226, 214, 168, 255)  # the shaded lid over a half-shut eye, can color a little darker
HI = (255, 252, 236, 255)
GOLD = (228, 178, 40, 255)
GOLD_D = (150, 108, 18, 255)
GOLD_H = (255, 232, 140, 255)
MOUTH = (44, 22, 14, 255)
TONGUE = (176, 64, 52, 255)
SWEAT = (150, 205, 235, 235)


class Cell:
    def __init__(self, org):
        self.ox, self.oy = org
        self.im = Image.new('RGBA', (RW * S, RH * S), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    def p(self, x, y):
        return ((x - self.ox) * S, (y - self.oy) * S)

    def poly(self, pts, fill):
        self.d.polygon([self.p(*q) for q in pts], fill=fill)

    def ellipse(self, cx, cy, rx, ry, fill, rot=0.0, n=72):
        self.poly([(cx + rx * math.cos(t) * math.cos(rot) - ry * math.sin(t) * math.sin(rot),
                    cy + rx * math.cos(t) * math.sin(rot) + ry * math.sin(t) * math.cos(rot))
                   for t in np.linspace(0, 2 * math.pi, n, endpoint=False)], fill)

    def ring(self, cx, cy, rx, ry, w, fill=None, ink=INK):
        if fill:
            self.ellipse(cx, cy, rx + w / 2, ry + w / 2, ink)
            self.ellipse(cx, cy, rx - w / 2, ry - w / 2, fill)
        else:
            self.line([(cx + rx * math.cos(t), cy + ry * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 73)], w, ink)

    def line(self, pts, w, color=INK):
        for a, b in zip(pts, pts[1:]):
            dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy) or 1
            nx, ny = -dy / l * w / 2, dx / l * w / 2
            self.poly([(a[0] + nx, a[1] + ny), (b[0] + nx, b[1] + ny), (b[0] - nx, b[1] - ny), (a[0] - nx, a[1] - ny)], color)
        for q in pts: self.ellipse(q[0], q[1], w / 2, w / 2, color, n=16)

    def stroke(self, ctrl, w0, w1=None, bulge=0.0, color=INK, n=48, cap=True):
        """a brush line along a bezier through ctrl (any number of control points), width w0 -> w1, fatter mid-way by bulge"""
        w1 = w0 if w1 is None else w1
        pts = [bez(ctrl, t) for t in np.linspace(0, 1, n)]
        L, R = [], []
        for i, (x, y) in enumerate(pts):
            t = i / (n - 1)
            a, b = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]
            tx, ty = b[0] - a[0], b[1] - a[1]; l = math.hypot(tx, ty) or 1
            nx, ny = -ty / l, tx / l
            w = (w0 + (w1 - w0) * t + bulge * math.sin(math.pi * t)) / 2
            L.append((x + nx * w, y + ny * w)); R.append((x - nx * w, y - ny * w))
        self.poly(L + R[::-1], color)
        if cap:
            for (x, y), w in ((pts[0], w0), (pts[-1], w1)):
                if w > 1: self.ellipse(x, y, w / 2, w / 2, color, n=24)

    def clear_ellipse(self, cx, cy, rx, ry):
        m = Image.new('L', self.im.size, 0)
        ImageDraw.Draw(m).ellipse([*self.p(cx - rx, cy - ry), *self.p(cx + rx, cy + ry)], fill=255)
        a = np.asarray(self.im).copy(); a[np.asarray(m) > 0] = 0
        self.im = Image.fromarray(a); self.d = ImageDraw.Draw(self.im)

    def out(self):
        return self.im.resize((CW, CH), Image.LANCZOS)


def bez(c, t):
    c = [np.array(q, np.float64) for q in c]
    while len(c) > 1:
        c = [c[i] * (1 - t) + c[i + 1] * t for i in range(len(c) - 1)]
    return tuple(c[0])


def cut(org, mask):
    """the printed face itself, in a strip, where mask is set (label-size mask)"""
    x0, y0 = org
    rgb = np.asarray(src)[y0:y0 + RH, x0:x0 + RW]
    al = (mask[y0:y0 + RH, x0:x0 + RW] * 255).astype(np.uint8)
    im = Image.fromarray(np.dstack([rgb, al]), 'RGBA')
    return im.resize((CW, CH), Image.LANCZOS)


# where the upper half (brows, eyes, nose) ends and the mouth begins, across the face
def split_mask():
    m = np.zeros((H, W), bool)
    for x in range(W):
        y = 446 if x < 615 else 494 if x < 712 else 470 if x < 800 else 448
        m[:y, x] = True
    return m


upper = split_mask()
# the printed features alone (ink, eye whites, nose, teeth), so the resting face doesn't bring a patch of old can along
feat = ndimage.binary_fill_holes((far > 26) & face)
feat = ndimage.binary_dilation(feat, iterations=3) & face
feat = np.clip(ndimage.gaussian_filter(feat.astype(np.float32), 1.0) * 2 - 0.4, 0, 1)
soft_face = soft
nose_m = Image.new('L', (W, H), 0); ImageDraw.Draw(nose_m).ellipse([619, 404, 708, 490], fill=255)
nose_m = ndimage.gaussian_filter(np.asarray(nose_m).astype(np.float32) / 255, 0.8)
NOSE = cut(UP, nose_m)  # the printed nose, laid on every drawn upper face

# ---------- the eyes and brows
EL, ER = (611, 372), (775, 383)  # eye centers (his right on the viewer's left)


def eye(c, cx, cy, rx, ry, px=0, py=0, pr=1.0, lid=None, w=10, look_hi=True):
    """an eye: cream white in a thick ink ring, a big black pupil (offset px, py), a white glint;
    lid = y of a heavy upper lid line (above it is shaded can color)"""
    c.ring(cx, cy, rx, ry, w, WHITE)
    prx, pry = rx * 0.5 * pr, ry * 0.58 * pr
    c.ellipse(cx + px, cy + py, prx, pry, INK)
    if look_hi: c.ellipse(cx + px - prx * 0.3, cy + py - pry * 0.42, max(3.5, prx * 0.28), max(3.5, prx * 0.3), HI)
    if lid is not None:
        # paint out the white above the lid line, then the line
        top = [(cx - rx - 1, lid)] + [(cx + rx * math.cos(t), cy + ry * math.sin(t)) for t in np.linspace(math.pi, 2 * math.pi, 40)] + [(cx + rx + 1, lid)]
        c.poly(top, LID)
        c.ring(cx, cy, rx, ry, w)
        c.stroke([(cx - rx - 2, lid + 2), (cx, lid - 3), (cx + rx + 2, lid + 2)], w + 2, w + 2)


def brows(c, l, r, wl=13, wr=13):
    c.stroke(l, 7, 9, bulge=wl * 1.6)
    c.stroke(r, 9, 7, bulge=wr * 1.6)


def up_blink(c):
    # his resting brows, lids shut in smug curves with lashes
    brows(c, [(540, 296), (575, 258), (640, 282), (675, 300)], [(695, 305), (760, 248), (820, 250), (842, 272)])
    for (cx, cy), s in ((EL, 1), (ER, -1)):
        c.stroke([(cx - 48, cy - 2), (cx, cy + 22), (cx + 48, cy - 2)], 8, 8, bulge=6)
        c.stroke([(cx - 40, cy + 6), (cx - 56, cy - 4)], 6, 3)


def up_shock(c):
    brows(c, [(545, 262), (578, 228), (640, 236), (668, 256)], [(700, 258), (735, 236), (800, 228), (836, 252)], 11, 11)
    eye(c, EL[0], EL[1] - 6, 52, 70, 0, 0, 0.55)
    eye(c, ER[0], ER[1] - 6, 52, 68, 0, 0, 0.55)


def up_determined(c):
    eye(c, EL[0], EL[1] + 4, 48, 56, 10, 10, 0.95, lid=EL[1] - 6)
    eye(c, ER[0], ER[1] + 4, 48, 54, 8, 10, 0.95, lid=ER[1] - 6)
    brows(c, [(538, 290), (585, 290), (640, 318), (672, 342)], [(712, 338), (745, 310), (800, 290), (845, 288)], 18, 18)


def up_happy(c):
    brows(c, [(542, 282), (575, 250), (640, 262), (670, 284)], [(700, 290), (745, 248), (815, 244), (840, 266)], 12, 12)
    # shut in happy arches, a crease under each
    for cx, cy in (EL, ER):
        c.stroke([(cx - 46, cy + 18), (cx - 10, cy - 34), (cx + 10, cy - 34), (cx + 46, cy + 18)], 9, 9, bulge=9)
        c.stroke([(cx - 26, cy + 42), (cx, cy + 50), (cx + 26, cy + 42)], 5, 5, bulge=2)


def spiral(c, cx, cy, r, turns=2.4, w=8):
    pts = [(cx + (r * t / (turns * 2 * math.pi)) * math.cos(t), cy + (r * t / (turns * 2 * math.pi)) * math.sin(t))
           for t in np.linspace(0.3, turns * 2 * math.pi, 120)]
    c.line(pts, w)


def up_dizzy(c):
    c.ring(EL[0], EL[1], 48, 62, 10, WHITE); c.ring(ER[0], ER[1], 48, 58, 10, WHITE)
    spiral(c, EL[0], EL[1], 38); spiral(c, ER[0], ER[1], 36)
    brows(c, [(545, 280), (580, 262), (630, 276), (665, 300)], [(700, 282), (740, 300), (800, 276), (838, 290)], 10, 10)


def up_worried(c):
    eye(c, EL[0], EL[1], 48, 64, -12, 4, 0.8)
    eye(c, ER[0], ER[1], 48, 60, -12, 4, 0.8)
    # brows up in the middle, down at the ends
    brows(c, [(540, 318), (570, 300), (630, 270), (668, 252)], [(704, 256), (740, 268), (800, 296), (840, 318)], 12, 12)
    # a bead of sweat
    sx, sy = 845, 300
    c.poly([(sx, sy - 22)] + [(sx + 12 * math.cos(t), sy + 8 + 13 * math.sin(t)) for t in np.linspace(-0.25, math.pi + 0.25, 30)], SWEAT)
    c.ellipse(sx - 4, sy + 5, 3, 4, HI)


def up_wince(c):
    # squeezed shut: >  <
    for (cx, cy), s in ((EL, 1), (ER, -1)):
        c.stroke([(cx - 38 * s, cy - 30), (cx + 30 * s, cy + 2)], 9, 12)
        c.stroke([(cx + 30 * s, cy + 2), (cx - 38 * s, cy + 30)], 12, 9)
    brows(c, [(540, 300), (580, 300), (630, 316), (668, 330)], [(706, 330), (750, 312), (800, 300), (842, 300)], 13, 13)


def up_blink_wide(c):
    pass


# ---------- the mouth
def teeth(c, top, bot, x0, x1, n, row_y=None, tw=None):
    """a row of gold teeth: the band between curves top(x) and bot(x) from x0 to x1, cut into n teeth"""
    xs = np.linspace(x0, x1, n + 1)
    for i in range(n):
        a, b = xs[i] + 1.5, xs[i + 1] - 1.5
        q = [(x, top(x) + 1.5) for x in np.linspace(a, b, 8)] + [(x, bot(x) - 1.5) for x in np.linspace(b, a, 8)]
        c.poly(q, GOLD)
        # shade the lower right of each tooth, glint its upper left
        mx = (a + b) / 2
        c.poly([(x, bot(x) - 2) for x in np.linspace(a, b, 6)] + [(x, (bot(x) * 2 + top(x)) / 3) for x in np.linspace(b, a, 6)], GOLD_D)
        c.ellipse(a + (b - a) * 0.3, top(mx) + (bot(mx) - top(mx)) * 0.28, (b - a) * 0.13, (bot(mx) - top(mx)) * 0.16, GOLD_H)


def lo_shock(c):
    # a tall round O
    cx, cy = 674, 556
    c.ellipse(cx, cy, 56, 66, INK)
    c.ellipse(cx, cy + 2, 45, 55, MOUTH)
    c.ellipse(cx, cy + 36, 30, 15, TONGUE)
    top = lambda x: cy - 53 + 0.011 * (x - cx) ** 2
    teeth(c, top, lambda x: top(x) + 19, cx - 32, cx + 32, 3)
    c.stroke([(cx - 84, cy - 34), (cx - 74, cy - 10)], 7, 4)
    c.stroke([(cx + 84, cy - 34), (cx + 74, cy - 10)], 7, 4)


def lo_grimace(c):
    # teeth clenched in a wide flat box with the corners pulled down
    x0, x1, y0, y1 = 560, 800, 505, 572
    top = lambda x: y0 + 6 * math.sin(math.pi * (x - x0) / (x1 - x0)) * -1 + 4
    bot = lambda x: y1 - 6 * math.sin(math.pi * (x - x0) / (x1 - x0))
    out = [(x, top(x) - 9) for x in np.linspace(x0 - 9, x1 + 9, 30)] + [(x, bot(x) + 9) for x in np.linspace(x1 + 9, x0 - 9, 30)]
    c.poly(out, INK)
    mid = lambda x: (top(x) + bot(x)) / 2
    teeth(c, top, lambda x: mid(x) - 1.5, x0 + 4, x1 - 4, 6)
    teeth(c, lambda x: mid(x) + 1.5, bot, x0 + 4, x1 - 4, 6)
    c.stroke([(x0 - 6, mid(x0) - 22), (x0 - 18, mid(x0)), (x0 - 6, mid(x0) + 24)], 5, 4)
    c.stroke([(x1 + 6, mid(x1) - 22), (x1 + 18, mid(x1)), (x1 + 6, mid(x1) + 24)], 5, 4)


def lo_laugh(c):
    # his grin thrown wide open: the gold top row, a tongue
    cx = 683
    top = lambda x: 498 - 0.0017 * (x - cx) ** 2
    bot = lambda x: 632 - 0.0068 * (x - cx) ** 2
    x0, x1 = cx - 152, cx + 152
    xs = np.linspace(x0, x1, 60)
    c.poly([(x, top(x) - 9) for x in xs] + [(x, max(top(x) - 9, bot(x) + 9)) for x in xs[::-1]], INK)
    xi = np.linspace(x0 + 22, x1 - 22, 60)
    c.poly([(x, top(x) + 2) for x in xi] + [(x, max(top(x) + 2, bot(x) - 2)) for x in xi[::-1]], MOUTH)
    c.ellipse(cx + 4, 600, 62, 22, TONGUE)
    c.stroke([(cx + 4, 586), (cx + 4, 604)], 3, 2, color=(120, 36, 30, 255))
    teeth(c, lambda x: top(x) + 1, lambda x: top(x) + 34, cx - 112, cx + 112, 6)
    for x, s_ in ((x0, 1), (x1, -1)):
        c.stroke([(x - 12 * s_, top(x) - 22), (x + 2 * s_, top(x) - 2), (x - 6 * s_, top(x) + 18)], 6, 4)


def lo_wobble(c):
    # a wobbly line, one gold tooth, the tongue hanging out the side
    pts = [(560, 532), (600, 512), (640, 548), (680, 514), (720, 550), (760, 516), (800, 536)]
    for a, b, cc in zip(pts[0::2], pts[1::2] + [pts[-1]], pts[2::2] + [pts[-1]]):
        pass
    c.stroke(pts, 10, 10, n=80)
    c.poly([(716, 538), (744, 529), (748, 556), (722, 562)], TONGUE)
    c.ellipse(734, 562, 15, 18, TONGUE)
    c.stroke([(734, 548), (734, 570)], 2, 2, color=(120, 36, 30, 255))
    c.poly([(626, 528), (650, 528), (648, 550), (630, 548)], GOLD)
    c.stroke([(626, 528), (650, 528), (648, 550), (630, 548), (626, 528)], 3, 3, n=40)


def lo_worried(c):
    # a nervous wavy grimace, the teeth showing in a little band
    x0, x1 = 575, 790
    top = lambda x: 548 - 14 * math.sin(math.pi * (x - x0) / (x1 - x0)) + 5 * math.sin((x - x0) / 18)
    bot = lambda x: top(x) + 30
    out = [(x, top(x) - 9) for x in np.linspace(x0 - 8, x1 + 8, 40)] + [(x, bot(x) + 9) for x in np.linspace(x1 + 8, x0 - 8, 40)]
    c.poly(out, INK)
    teeth(c, top, bot, x0 + 4, x1 - 4, 7)
    c.stroke([(x0 - 4, top(x0) + 12), (x0 - 18, top(x0) + 34)], 5, 3)
    c.stroke([(x1 + 4, top(x1) + 12), (x1 + 18, top(x1) + 34)], 5, 3)


def lo_ooh(c):
    # a small puckered o (sipping, whistling)
    cx, cy = 690, 545
    c.ellipse(cx, cy, 22, 26, INK); c.ellipse(cx, cy + 2, 13, 16, MOUTH)
    c.stroke([(cx - 34, cy - 10), (cx - 28, cy + 4)], 4, 3); c.stroke([(cx + 34, cy - 10), (cx + 28, cy + 4)], 4, 3)


def lo_ouch(c):
    # the grin clenched and pulled down on one side
    x0, x1 = 560, 800
    top = lambda x: 520 + 22 * ((x - 680) / 120) ** 2
    bot = lambda x: 566 + 4 * ((x - 680) / 120) ** 2
    out = [(x, top(x) - 9) for x in np.linspace(x0 - 8, x1 + 8, 40)] + [(x, bot(x) + 9) for x in np.linspace(x1 + 8, x0 - 8, 40)]
    c.poly(out, INK)
    mid = lambda x: (top(x) + bot(x)) / 2
    teeth(c, top, lambda x: mid(x) - 1.5, x0 + 6, x1 - 6, 6)
    teeth(c, lambda x: mid(x) + 1.5, bot, x0 + 6, x1 - 6, 6)


def nosed(fn):
    def go(c):
        fn(c)
        c.im.alpha_composite(NOSE.resize(c.im.size, Image.LANCZOS))
    return go


UPPER = [None, nosed(up_blink), nosed(up_shock), nosed(up_determined), nosed(up_happy), nosed(up_dizzy), nosed(up_worried), nosed(up_wince)]
LOWER = [None, lo_shock, lo_grimace, lo_laugh, lo_wobble, lo_worried, lo_ooh, lo_ouch]

atlas = Image.new('RGBA', (CW * 4, CH * 4), (0, 0, 0, 0))
for half, (org, fns) in enumerate(((UP, UPPER), (LO, LOWER))):
    for i, fn in enumerate(fns):
        if fn is None:
            m = feat * (upper if half == 0 else ~upper)
            cell = cut(org, m)
        else:
            c = Cell(org); fn(c); cell = c.out()
        atlas.paste(cell, ((i % 4) * CW, (half * 2 + i // 4) * CH))
atlas.save(ROOT + 'mane_face.png', optimize=True)

if '--sheet' in sys.argv:
    # every pairing the game uses, on the blank label, for a look
    from itertools import product
    blank_im = Image.open(ROOT + 'mane_blank.jpg').convert('RGBA')
    PAIRS = [(0, 0), (1, 0), (2, 1), (3, 2), (4, 3), (5, 4), (6, 5), (7, 7), (0, 6), (3, 5)]
    tiles = []
    for u, l in PAIRS:
        b = blank_im.copy()
        for half, (org, k) in enumerate(((LO, l), (UP, u))):
            cell = atlas.crop(((k % 4) * CW, ((1 - half) * 2 + k // 4) * CH, (k % 4 + 1) * CW, ((1 - half) * 2 + k // 4 + 1) * CH)).resize((RW, RH), Image.LANCZOS)
            b.alpha_composite(cell, org)
        tiles.append(b.crop((470, 200, 900, 660)).resize((215, 230)))
    sheet = Image.new('RGB', (215 * 5, 230 * 2))
    for i, t in enumerate(tiles): sheet.paste(t, ((i % 5) * 215, (i // 5) * 230))
    sheet.save(sys.argv[sys.argv.index('--sheet') + 1])

if '--mask' in sys.argv:
    Image.fromarray((soft * 255).astype(np.uint8)).crop((460, 200, 920, 680)).save(sys.argv[sys.argv.index('--mask') + 1])
