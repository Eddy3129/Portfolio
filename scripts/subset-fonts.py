# The Chinese faces for machines without the Mac's own (Songti, Kaiti), cut down to the characters the site uses.
# Run again after adding Chinese text; a character left out falls back to the visitor's own font.
#   pip install fonttools brotli
#   python scripts/subset-fonts.py LXGWWenKaiTC-Regular.ttf "NotoSerifSC[wght].ttf"     (both from github.com/google/fonts, ofl/)
import glob, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

text = "".join(open(f, encoding="utf-8").read() for d in ("app", "components", "lib") for e in ("js", "jsx", "css") for f in glob.glob(f"{d}/**/*.{e}", recursive=True))
chars = set(re.findall(r"[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]", text)) | set(map(chr, range(32, 127))) | set("·—’")
for src, out in zip(sys.argv[1:], ("house-kai", "house-song")):
    font = TTFont(src)
    if "fvar" in font:
        font = instantiateVariableFont(font, {"wght": 600})
    missing = sorted(c for c in chars if ord(c) not in font.getBestCmap())
    opt = subset.Options(flavor="woff2", layout_features=["kern", "locl"], hinting=False)
    s = subset.Subsetter(opt)
    s.populate(unicodes=map(ord, chars))
    s.subset(font)
    subset.save_font(font, f"app/fonts/{out}.woff2", opt)
    print(out, len(chars), "characters, missing:", "".join(missing) or "none")
