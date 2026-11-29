"""Bakes Mane's can label for the free-roam level from Jack's MEMPHYS Mane mascot art.

  python3 tools/mound/mane_label.py path/to/memphys-mane.png public/assets/mound/mane_label.jpg

The art is a flat front view, so the front half of the wrap is the art bent around the can (each column of the
wrap looks up the art at center + half_width * sin(angle)), which reads flat from the front like the drawing.
The arms drawn over the can's edges are covered from the other side of the can. The back half is the same label
with the face painted out. u = 0.5 is the front of the can; u grows toward the can's +x (its left hand, the viewer's right from the front).
"""
import math
import sys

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


def extend(x0, x1, y0, y1, frm):
    """cover a box with the can color just beside it, row by row (keeps the can's shading)"""
    for y in range(max(0, y0 - Y0), min(lh, y1 - Y0)):
        c = px[frm - X0, y]
        for x in range(x0 - X0, x1 - X0):
            px[x, y] = c


# the right arm and fist on the hip: plain can
for y in range(278 - Y0, lh):
    edge = px[353 - X0, y]
    for x in range(354 - X0, lw):
        t = min(1, (x - (354 - X0)) / 14)
        px[x, y] = tuple(int(edge[k] * (1 - t) + (229, 217, 172)[k] * t) for k in range(3))
extend(X0, 112, 52, 205, 113)   # the waving hand's edge

# the back: the same label without the face or the side print. The bridge, MEMPHYS, the waves under the face and
# the Mane script stay; between them is plain can color.
back = label.copy()
bp = back.load()
for y in range(188 - Y0, 395 - Y0):
    for x in range(lw):
        bp[x, y] = (229, 217, 172)

PLAIN = (229, 217, 172)
W, H = 1536, 768
outp = Image.new('RGB', (W, H))
op = outp.load()
lab = label.resize((lw, H)).load()
bak = back.resize((lw, H)).load()
for c in range(W):
    th = (c / W - 0.5) * 2 * math.pi  # 0 = front, + toward the can's left (screen left)
    # the can's sides, between the front and the back print, are plain can; the print fades into them
    a = abs(th) if abs(th) <= math.pi / 2 else math.pi - abs(th)
    fade = min(1, max(0, (a - math.radians(62)) / math.radians(14)))
    if fade >= 1:
        for r in range(H):
            op[c, r] = PLAIN
        continue
    if abs(th) <= math.pi / 2:
        x = CX + HW * 0.97 * math.sin(th) / math.sin(math.radians(76)) - X0
        p = lab
    else:
        t2 = th - math.copysign(math.pi, th)  # angle seen from behind
        x = CX + HW * 0.97 * math.sin(t2) / math.sin(math.radians(76)) - X0
        p = bak
    x = min(lw - 1, max(0, int(round(x))))
    for r in range(H):
        q = p[x, r]
        op[c, r] = tuple(int(q[k] * (1 - fade) + PLAIN[k] * fade) for k in range(3))
outp = outp.filter(ImageFilter.SMOOTH)
outp.save(out, quality=88)
print('ok', outp.size)
