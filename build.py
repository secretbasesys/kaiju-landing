#!/usr/bin/env python3
"""KAIJU LANDING — single-file build: inline css/js/assets, subset fonts."""
import base64, json, os, re, sys
from fontTools import subset as ftsubset

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/workspace/downloads/kaiju-landing.html"
SRC = ["src/data.js", "src/audio.js", "src/art.js", "src/game.js", "src/ui.js", "src/main.js"]

html = open(os.path.join(ROOT, "src/page.html"), encoding="utf-8").read()
css = open(os.path.join(ROOT, "src/style.css"), encoding="utf-8").read()
js = {p: open(os.path.join(ROOT, p), encoding="utf-8").read() for p in SRC}

all_text = html + css + "".join(js.values())
chars = set(all_text) | set("0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
                            " .,:;·—–-+×%/()[]{}<>!?@#$&*=_'\"”“‘’★●○▓▲▼…→←↑↓")
chars = {c for c in chars if ord(c) >= 32}


def subset_font(src, out, flavor="woff2"):
    opts = ftsubset.Options()
    opts.flavor = flavor
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.recalc_bounds = True
    opts.drop_tables += ["DSIG"]
    font = ftsubset.load_font(src, opts)
    s = ftsubset.Subsetter(options=opts)
    s.populate(text="".join(sorted(chars)))
    s.subset(font)
    font.save(out)
    return os.path.getsize(out)


b1 = subset_font(os.path.join(ROOT, "src/bhs.ttf"), os.path.join(ROOT, "src/bhs.woff2"))
b2 = subset_font(os.path.join(ROOT, "src/oswald700.woff2"), os.path.join(ROOT, "src/oswald.woff2"))
print("fonts: bhs", b1 // 1024, "KB · oswald", b2 // 1024, "KB ·", len(chars), "chars")

bhs = base64.b64encode(open(os.path.join(ROOT, "src/bhs.woff2"), "rb").read()).decode()
osw = base64.b64encode(open(os.path.join(ROOT, "src/oswald.woff2"), "rb").read()).decode()

font_css = (
    "@font-face{font-family:'BHS';src:url(data:font/woff2;base64," + bhs + ") format('woff2');font-weight:900;font-display:swap}"
    "@font-face{font-family:'Oswald';src:url(data:font/woff2;base64," + osw + ") format('woff2');font-weight:700;font-display:swap}"
)

assets = {}
adir = os.path.join(ROOT, "assets")
for f in sorted(os.listdir(adir)):
    if f.endswith(".webp"):
        with open(os.path.join(adir, f), "rb") as fh:
            assets[f[:-5]] = "data:image/webp;base64," + base64.b64encode(fh.read()).decode()

title_img = assets.get("title", "")

body_js = "window.K=window.K||{};window.K.ASSET_SRC=" + json.dumps(assets) + ";\n" + ";\n".join(js[p] for p in SRC)

html = html.replace("<style>/*CSS*/</style>", "<style>\n" + font_css + "\n" + css + "\n</style>")
html = html.replace("<script>/*JS*/</script>", "<script>\n" + body_js + "\n</script>")
# preconnect-ish: set title art early


os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, "w", encoding="utf-8").write(html)
print("built", OUT, os.path.getsize(OUT) // 1024, "KB · assets", len(assets))
