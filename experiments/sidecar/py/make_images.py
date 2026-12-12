"""Synthetic test set: a simple cartoon figure on varied backgrounds, with its exact mask.
Written by the runner as a technical fixture, not as character art for the CHAR-05 rating."""
import sys
from pathlib import Path

import numpy as np

import pngio

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
H, W = 768, 1024
yy, xx = np.mgrid[0:H, 0:W]
rng = np.random.default_rng(7)


def figure(cx, cy, s):
    head = ((xx - cx) / (60 * s)) ** 2 + ((yy - (cy - 150 * s)) / (60 * s)) ** 2 <= 1
    body = (np.abs(xx - cx) <= 70 * s) & (yy >= cy - 90 * s) & (yy <= cy + 120 * s)
    arms = (np.abs(xx - cx) <= 140 * s) & (np.abs(yy - (cy - 40 * s)) <= 18 * s)
    legs = ((np.abs(xx - (cx - 35 * s)) <= 22 * s) | (np.abs(xx - (cx + 35 * s)) <= 22 * s)) & (yy > cy + 120 * s) & (yy <= cy + 260 * s)
    return head, body, arms, legs


def backgrounds(i):
    if i == 0: return np.full((H, W, 3), 245.0)                                     # plain light
    if i == 1: return np.dstack([np.linspace(40, 200, W)[None].repeat(H, 0)] * 3) * [1, .8, .6]  # gradient
    if i == 2: return rng.normal(128, 40, (H, W, 3)).clip(0, 255)                   # noise
    if i == 3: return np.where(((xx // 40) % 2)[..., None] == 0, [200, 60, 60], [60, 60, 200]).astype(float)  # stripes
    if i == 4: return np.full((H, W, 3), [30, 30, 40.0])                            # dark
    lo = rng.integers(0, 255, (H // 64 + 1, W // 64 + 1, 3)).astype(float)          # blotches
    return pngio.resize(lo, H, W)


rows = []
for i in range(8):
    cx, cy, s = 512 + (i % 3 - 1) * 180, 430, 1.0 + 0.15 * (i % 3)
    head, body, arms, legs = figure(cx, cy, s)
    img = backgrounds(i % 6).copy()
    img[legs] = [40, 40, 120]; img[body] = [230, 120, 40]; img[arms] = [240, 200, 160]; img[head] = [250, 210, 170]
    eyes = (((xx - (cx - 20 * s)) ** 2 + (yy - (cy - 160 * s)) ** 2) <= 64) | (((xx - (cx + 20 * s)) ** 2 + (yy - (cy - 160 * s)) ** 2) <= 64)
    img[eyes] = [20, 20, 20]
    mask = (head | body | arms | legs).astype(np.uint8) * 255
    pngio.write(out / f"img-{i + 1:02d}.png", img.clip(0, 255).astype(np.uint8))
    pngio.write(out / f"gt-{i + 1:02d}.png", mask)
print(f"wrote 8 images to {out.name}/")
