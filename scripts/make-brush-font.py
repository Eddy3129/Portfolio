# The study's calligraphy, in the masters' own hands: characters cut from public-domain rubbings and facsimiles of their
# works (墨海, github.com/boku-kai, CC0), traced to outlines and set as one small font, the same on every machine.
# Nearly all are Dong Qichang (董其昌, 1555-1636); what he left no example of here comes from the others named below.
# A few characters none of them has are taken from Yuji Boku (OFL), into a font of their own.
#   pip install fonttools brotli pillow numpy scipy potracer
#   python scripts/make-brush-font.py YujiBoku-Regular.ttf     (github.com/google/fonts, ofl/yujiboku)
# Run again after adding a character drawn in BRUSH (Studio.jsx, .desk-text h1 span): pick its source and add it here.
import io, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import potrace
from fontTools import subset
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from PIL import Image
from scipy import ndimage

# character: work, number of the cutting in its glyphs/
PICKS = {}
def hand(work, **chars): PICKS.update({c: (work, n) for c, n in chars.items()})
# 董其昌 Dong Qichang
hand("kengosaijo", 展=4046, 英=41, 溪=4327, 樹=1408, 寒=3974, 江=2033, 釣=3721, 丙=3867, 午=4763, 方=4006, 智=2261, 行=926, 工=2289,
     夫=1041, 火=1604, 傾=3310, 壺=339, 杯=4155, 納=3664, 潤=410, 高=2297, 沖=1279, 低=1951)
hand("ryojunyoshinjinshiki", 大=374, 山=272, 清=16, 紅=267, 林=488, 書=486, 法=173, 數=35, 自=31)
hand("tokisho-rakushinfu", 鴻=187, 圖=315, 華=327, 語=306, 遠=341, 獨=594, 月=208, 生=622)
hand("tokisho-rinranteijo", 述=299)
hand("nenpitsujo", 青=82)
hand("kohakuko", 巫=42)
hand("seiyomonkanteibyohi", 冬=609)
hand("shujishogyojo", 探=1878)  # 王羲之 Wang Xizhi
hand("daieifujinhitsujinzugo", 點=133)  # attributed to Wang Xizhi
hand("kohotanhi", 藝=385)  # 歐陽詢 Ouyang Xun
hand("tahotohi", 粵=56, 台=1385)  # 顏真卿 Yan Zhenqing
hand("genpitohi", 茶=904, 請=1043)  # 柳公權 Liu Gongquan
hand("chomofu-santaisenjimon", 溫=588)  # 趙孟頫 Zhao Mengfu
BOKU = "技炙刮沫滾篩"  # nor has it 燙, which falls to House Kai

EM, ASC, DESC = 1000, 880, -120
MID = (ASC + DESC) / 2  # canvas "middle"

def fetch(c):
    work, n = PICKS[c]
    with urllib.request.urlopen(f"https://raw.githubusercontent.com/boku-kai/{work}/HEAD/glyphs/{n:04d}.jpg", timeout=60) as r:
        return c, Image.open(io.BytesIO(r.read())).convert("L")

def ink(im):
    """the writing alone, as a mask some 900 px across: the stone's pitting and any neighbour's stroke left out"""
    k = 900 / max(im.size)
    a = np.asarray(im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS), float)
    a = ndimage.gaussian_filter(a, 4.5)
    lo, hi = np.percentile(a, 2), np.percentile(a, 98)
    edge = np.median(np.concatenate([a[:9].ravel(), a[-9:].ravel(), a[:, :9].ravel(), a[:, -9:].ravel()]))
    m = a > (lo + hi) / 2 if edge < (lo + hi) / 2 else a < (lo + hi) / 2  # rubbings are white on black
    lab, n = ndimage.label(m)
    size = ndimage.sum(m, lab, range(1, n + 1))
    keep = np.zeros(n + 1, bool)
    for i, box in enumerate(ndimage.find_objects(lab)):
        y, x = box
        touches = y.start == 0 or x.start == 0 or y.stop == m.shape[0] or x.stop == m.shape[1]
        keep[i + 1] = size[i] > size.max() * (0.12 if touches else 0.012) and size[i] > 700
    m = keep[lab]
    holes, n = ndimage.label(~m)  # and pits within a stroke filled
    size = ndimage.sum(~m, holes, range(1, n + 1))
    small = np.concatenate([[False], size < 260])
    return m | small[holes]

def even(m):
    """thin writing loaded with a little more ink, so characters from different works sit together"""
    ys, xs = np.where(m)
    em = max(np.ptp(ys), np.ptp(xs)) / 920
    d = ndimage.distance_transform_edt(m)
    width = 2 * np.median(d[(d == ndimage.maximum_filter(d, 5)) & (d > 3)]) / em
    grow = min(max(0, (76 - width) / 2), 11) * em
    return ndimage.distance_transform_edt(~np.pad(m, 20)) <= grow if grow >= 1 else m

def outline(m):
    ys, xs = np.where(m)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    w, h = x1 - x0, y1 - y0
    s = min(920 / max(w, h), 760 / (w * h) ** 0.5)  # near one size to the eye, whether square or narrow
    at = lambda p: ((p.x - (x0 + x1) / 2) * s + EM / 2, MID - (p.y - (y0 + y1) / 2) * s)
    tt = TTGlyphPen(None)
    pen = Cu2QuPen(tt, 1.0)
    # Bitmap inverts what it is given, hence ~m
    for curve in potrace.Bitmap(~m).trace(turdsize=60, alphamax=1.1, opttolerance=0.6):
        pen.moveTo(at(curve.start_point))
        for seg in curve.segments:
            if seg.is_corner: pen.lineTo(at(seg.c)); pen.lineTo(at(seg.end_point))
            else: pen.curveTo(at(seg.c1), at(seg.c2), at(seg.end_point))
        pen.closePath()
    return tt.glyph()

with ThreadPoolExecutor(8) as pool: images = dict(pool.map(fetch, PICKS))
glyphs = {".notdef": TTGlyphPen(None).glyph(), "space": TTGlyphPen(None).glyph()}
cmap = {32: "space"}
for c, im in images.items():
    name = f"uni{ord(c):04X}"
    glyphs[name], cmap[ord(c)] = outline(even(ink(im))), name
fb = FontBuilder(EM, isTTF=True)
fb.setupGlyphOrder(list(glyphs))
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({g: (EM if g != "space" else 300, getattr(fb.font["glyf"][g], "xMin", 0)) for g in glyphs})
fb.setupHorizontalHeader(ascent=ASC, descent=DESC)
fb.setupNameTable({"familyName": "House Brush", "styleName": "Regular", "licenseDescription": "CC0 1.0. Traced from public-domain works by way of 墨海 (github.com/boku-kai)"})
fb.setupOS2(sTypoAscender=ASC, sTypoDescender=DESC, usWinAscent=ASC, usWinDescent=-DESC)
fb.setupPost()
fb.font.flavor = "woff2"
fb.save("app/fonts/house-brush.woff2")

boku = TTFont(sys.argv[1])
missing = [c for c in BOKU if ord(c) not in boku.getBestCmap()]
opt = subset.Options(flavor="woff2", layout_features=[], hinting=False)
s = subset.Subsetter(opt)
s.populate(unicodes=map(ord, BOKU))
s.subset(boku)
subset.save_font(boku, "app/fonts/house-boku.woff2", opt)
print("house-brush", len(PICKS), "characters; house-boku", len(BOKU), "missing:", "".join(missing) or "none")
