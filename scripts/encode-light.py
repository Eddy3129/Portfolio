"""Turns baked light (.npy) into the images the site loads: encode-light.py [--level] <in dir> <out dir> <name>...
--level brings each to the same brightness (its 98th percentile at 1.7), for the floors, whose lamps are only guessed at"""
import sys, numpy as np
from PIL import Image, ImageFilter
args = [a for a in sys.argv[1:] if a != "--level"]
level = len(args) < len(sys.argv) - 1
src, out, *names = args
RANGE = 2.0  # the brightest light kept; lib/centre/lit.js multiplies it back
for n in names:
    a = np.load(f"{src}/{n}.npy")
    if level: a = a * 1.7 / np.percentile(a.mean(2), 98)
    a = a / RANGE
    a = np.clip(a / np.maximum(1, a.max(2, keepdims=True)), 0, 1)  # too bright: dimmed as a whole, or its colour would turn
    a = np.where(a <= 0.0031308, a * 12.92, 1.055 * np.power(a, 1 / 2.4) - 0.055)
    Image.fromarray((a * 255 + 0.5).astype("uint8")).filter(ImageFilter.GaussianBlur(0.8)).save(f"{out}/{n}.webp", quality=88, method=6)
