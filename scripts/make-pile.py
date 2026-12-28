"""The cut pile of a carpet from above, as heights, one tile that repeats (lib/centre/carpet.js): make-pile.py <out.webp>
Tufts stand 12 mm apart (on the half metre the tile covers) in uneven rows, each a twist of yarn cut flat, some a little longer or lighter than the rest."""
import sys, numpy as np
from PIL import Image
N, T = 512, 40  # pixels and tufts to a side
r = np.random.default_rng(7)
gx, gy = np.meshgrid(np.arange(T), np.arange(T))
cx, cy = gx + 0.5 + (gy % 2) * 0.5 + r.uniform(-0.24, 0.24, (T, T)), gy + 0.5 + r.uniform(-0.24, 0.24, (T, T))
tall, turn, size = r.normal(1, 0.13, (T, T)), r.uniform(0, 6.28, (T, T)), r.uniform(0.6, 0.76, (T, T))
y, x = np.mgrid[0:N, 0:N] / N * T
h = np.zeros((N, N))
for i in range(-1, 2):
    for j in range(-2, 3):
        a, b = (np.floor(x).astype(int) + j) % T, (np.floor(y).astype(int) + i) % T
        dx, dy = (x - cx[b, a] + T / 2) % T - T / 2, (y - cy[b, a] + T / 2) % T - T / 2
        d = np.hypot(dx, dy) / size[b, a]
        ply = 0.5 + 0.5 * np.sin(2 * np.arctan2(dy, dx) + d * 5 + turn[b, a])  # the two plies, wound round each other
        h = np.maximum(h, tall[b, a] * np.sqrt(np.clip(1 - d * d, 0, 1)) * (0.8 + 0.2 * ply))
h = np.clip(h / 1.25 + r.normal(0, 0.02, (N, N)), 0, 1)
Image.fromarray((h * 255).astype("uint8")).convert("RGB").save(sys.argv[1], quality=82, method=6)
