"""Bakes Mane's can label for the free-roam level from Jack's MEMPHYS Mane mascot art.

  python3 tools/mound/mane_label.py path/to/memphys-mane.png public/assets/mound/mane_label.jpg

The art is a flat front view, so the front half of the wrap is the art bent around the can (each column of the
wrap looks up the art at center + half_width * sin(angle)), which reads flat from the front like the drawing.
The arms drawn over the can's edges are covered from the other side of the can. The back half is the same label
with the face painted out. u = 0.5 is the front of the can; u grows toward the can's +x (its left hand, the viewer's right from the front).
"""
import math
import sys

import numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
rgba = Image.open(src).convert('RGBA')
# see-through bits (between the arms and the can) become can color
im = Image.new('RGB', rgba.size, (226, 214, 168)); im.paste(rgba, mask=rgba.split()[3])
# the label band of the can in the art (pixels): left/right edges and top/bottom of the printed part
X0, X1, Y0, Y1 = 103, 381, 52, 452
CX, HW = (X0 + X1) / 2, (X1 - X0) / 2
label = im.crop((X0, Y0, X1, Y1))
lw, lh = label.size
px = label.load()

# the drawing shades the can (darker toward its edges, lighter in the middle); the game lights the can itself, so
# flatten that out. Find the can color behind the print from the cream pixels only (not the ink, gold or gloves),
# spread it smoothly under the print, and scale every pixel so that background comes out exactly PLAIN.
PLAIN = (229, 217, 172)
A = np.asarray(label).astype(np.float32)
r_, g_, b_ = A[..., 0] + 1, A[..., 1], A[..., 2]
cream = ((A.mean(-1) > 95) & (b_ / r_ > 0.42) & (b_ / r_ < 0.88) & (g_ / r_ > 0.86)).astype(np.float32)


def blur(a, n=14, passes=3):
    for _ in range(passes):
        for ax in (0, 1):
            c = np.cumsum(np.pad(a, [(n + 1, n) if i == ax else (0, 0) for i in range(a.ndim)], mode='edge'), axis=ax)
            a = (np.take(c, range(2 * n + 1, c.shape[ax]), axis=ax) - np.take(c, range(0, c.shape[ax] - 2 * n - 1), axis=ax)) / (2 * n + 1)
    return a


wsum = blur(cream)
bg = np.stack([blur(A[..., k] * cream) / np.maximum(wsum, 1e-3) for k in range(3)], -1)
bg[wsum < 1e-3] = PLAIN
A = np.clip(A * (np.array(PLAIN, np.float32) / np.maximum(bg, 30)), 0, 255)
label = Image.fromarray(A.astype(np.uint8))
px = label.load()


def extend(x0, x1, y0, y1, frm):
    """cover a box with the can color just beside it, row by row (keeps the can's shading)"""
    for y in range(max(0, y0 - Y0), min(lh, y1 - Y0)):
        c = px[frm - X0, y]
        for x in range(x0 - X0, x1 - X0):
            px[x, y] = c


# the right arm and fist on the hip: plain can
for y in range(0, lh):
    yy = y + Y0
    fx = 342 if 395 <= yy < 452 else 352 if 330 <= yy < 395 else 354 if yy >= 278 else 368  # the fist reaches further in; above the arm, just the can's shaded edge
    edge = px[fx - 1 - X0, y]
    if sum(edge) < 3 * 170: edge = PLAIN  # don't smear ink or gold sideways
    for x in range(fx - X0, lw):
        t = min(1, (x - (fx - X0)) / 14)
        px[x, y] = tuple(int(edge[k] * (1 - t) + (229, 217, 172)[k] * t) for k in range(3))
extend(X0, 112, 52, 205, 113)   # the waving hand's edge
# right of the face the drawing is still shaded by the arm beside it: there, keep only the ink and the gold
for y in range(lh):
    for x in range(300 - X0, lw):
        c = px[x, y]; l = sum(c) / 3
        if c[2] / (c[0] + 1) < 0.42: continue  # gold
        t = min(1, max(0, (l - 110) / 50))
        px[x, y] = tuple(int(c[k] * (1 - t) + PLAIN[k] * t) for k in range(3))

# the back: the same label without the face or the side print. The bridge, MEMPHYS, the waves under the face and
# the Mane script stay; between them is plain can color.
back = label.copy()
bp = back.load()
for y in range(184 - Y0, 395 - Y0):
    for x in range(lw):
        bp[x, y] = (229, 217, 172)
# and on the back only the ink stays: everything light becomes exactly the plain can color (no leftover shading boxes)
for y in range(lh):
    for x in range(lw):
        c = bp[x, y]; l = sum(c) / 3
        t = min(1, max(0, (l - 120) / 60))  # 0 = ink, 1 = can
        bp[x, y] = tuple(int(c[k] * (1 - t) + PLAIN[k] * t) for k in range(3))

W, H = 1536, 768
outp = Image.new('RGB', (W, H))
op = outp.load()
lab = label.resize((lw, H)).load()
bak = back.resize((lw, H)).load()
for c in range(W):
    th = (c / W - 0.5) * 2 * math.pi  # 0 = front, + toward the can's left (screen left)
    # the can's sides, between the front and the back print, are plain can; the print fades into them
    a = abs(th) if abs(th) <= math.pi / 2 else math.pi - abs(th)
    edge = 63 if abs(th) <= math.pi / 2 else 46  # where the print starts fading into the plain side
    fade = min(1, max(0, (a - math.radians(edge)) / math.radians(7 if abs(th) <= math.pi / 2 else 12)))
    if fade >= 1:
        for r in range(H):
            op[c, r] = PLAIN
        continue
    if abs(th) <= math.pi / 2:
        x = CX + HW * 0.97 * math.sin(th) / math.sin(math.radians(66)) - X0  # the art's edge (and its outline) lands in the fade
        p = lab
    else:
        t2 = th - math.copysign(math.pi, th)  # angle seen from behind
        x = CX + HW * 0.97 * math.sin(t2) / math.sin(math.radians(58)) - X0
        p = bak
    x = min(lw - 1, max(0, int(round(x))))
    for r in range(H):
        q = p[x, r]
        op[c, r] = tuple(int(q[k] * (1 - fade) + PLAIN[k] * fade) for k in range(3))
outp = outp.filter(ImageFilter.SMOOTH)
outp.save(out, quality=88)
print('ok', outp.size)
