"""Clean the Learning world island: patch the holes left by background removal, then sharpen lightly.
Usage: python scripts/island-hd.py <1600px original.webp>   (original: git show 17fbb62:public/world/grand-island.webp)"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

A = np.array(Image.open(sys.argv[1]).convert("RGBA")).astype(float)
al = A[..., 3]
solid = al > 250
# enclosed holes, plus the notches a small closing bridges
want = nd.binary_fill_holes(nd.binary_closing(np.pad(solid, 40), nd.generate_binary_structure(2, 1), iterations=9))[40:-40, 40:-40]
lab, n = nd.label(want & ~solid)
rng = np.random.default_rng(3)
for i, s in enumerate(nd.find_objects(lab), 1):
    m = lab[s] == i
    if m.sum() < 3 or (m.sum() < 60 and nd.binary_dilation(m, iterations=2).sum() and al[s][m].min() > 0 and s[0].start < 3):
        continue
    p = 14
    y0, y1, x0, x1 = max(0, s[0].start - p), min(A.shape[0], s[0].stop + p), max(0, s[1].start - p), min(A.shape[1], s[1].stop + p)
    box = A[y0:y1, x0:x1]
    # also replace the ragged pixels just around the hole
    hole = nd.binary_dilation(lab[y0:y1, x0:x1] == i, iterations=3) & want[y0:y1, x0:x1]
    keep = ~hole & (box[..., 3] > 250)
    idx = nd.distance_transform_edt(~keep, return_distances=False, return_indices=True)
    for c in range(3):
        f = box[..., c][tuple(idx)]
        for _ in range(400):  # smooth membrane from the rim
            g = nd.uniform_filter(f, 3, mode="nearest")
            f = np.where(hole, g, box[..., c] * keep + f * ~keep)
        ref = box[..., c] - nd.gaussian_filter(box[..., c], 3)
        grain = rng.normal(0, max(2.0, min(7.0, ref[keep].std() * 0.35)), f.shape)
        box[..., c] = np.where(hole, f + nd.gaussian_filter(grain, 0.7) * 1.4, box[..., c])
    box[..., 3] = np.where(hole, 255, box[..., 3])
# no colour from the removed background bleeding into the outline
edge = A[..., 3] < 250
idx = nd.distance_transform_edt(edge, return_distances=False, return_indices=True)
for c in range(3):
    A[..., c] = np.where(edge, A[..., c][tuple(idx)], A[..., c])
img = Image.fromarray(np.clip(A, 0, 255).astype("uint8"), "RGBA")
rgb = img.convert("RGB").filter(ImageFilter.UnsharpMask(1.1, 45, 2))
rgb.putalpha(img.getchannel("A"))
rgb.save("public/world/grand-island-hd-1600.webp", quality=88, method=6)
rgb.resize((1000, 707), Image.LANCZOS).save("public/world/grand-island-hd-1000.webp", quality=86, method=6)
