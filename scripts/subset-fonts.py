"""Build the site's webfonts in static/fonts from the Google Fonts source tree.

Sources (all SIL OFL 1.1; licence texts sit next to the fonts):
  ofl/instrumentsans/InstrumentSans[wdth,wght].ttf and -Italic, from github.com/Instrument/instrument-sans
  ofl/ibmplexsans/IBMPlexSans[wdth,wght].ttf, from github.com/googlefonts/plex
  ofl/notosanssymbols2/NotoSansSymbols2-Regular.ttf, from github.com/notofonts/symbols

With nix, the tree is `nix build --print-out-paths nixpkgs#google-fonts.src`:

  PYTHONHASHSEED=0 SOURCE_DATE_EPOCH=0 nix shell --impure \
    --expr '(import <nixpkgs> {}).python3.withPackages (ps: [ps.fonttools ps.brotli])' \
    --command python3 scripts/subset-fonts.py <tree>/ofl static/fonts

The two variables make the output byte-identical from run to run. The checked-in files came from
github.com/google/fonts at 5174b3333331c966c38f4355d50b03ca1c1df2f9 (Instrument Sans upstream
7fa22308a3d0c94ee2b3cd537a1196b65db34a3e, Plex upstream 3e312890b3b9e47378b30dedfe4196a42151243c,
Noto Sans Symbols 2 upstream 25b00f0d3f40873a005287514ba2a48558655314) with fontTools 4.63.0, and hash (sha256):

  fabb7facea912ef7608bb7d4edf2a3a23ae9f5ad5893e65294d7efd365e345d3  instrument-sans.woff2
  8b2ce6a4dc57aefe2d3c2eb44cca27911d7b4cd3f07447240c5a00e68edeafdf  instrument-sans-italic.woff2
  774a2d304419564ea64a290a88cad72059f564cad1717b9306b9965183a442d7  bitcoin-sign.woff2

Instrument Sans lacks a few characters the site uses, so bitcoin-sign.woff2 carries them for custom.css to serve
through unicode-range. From IBM Plex Sans, varying with weight like the text around them: the bitcoin sign (U+20BF),
"≈" and "฿". At one weight: "✦" from Noto Sans Symbols 2, and the mathematical italic small letters (U+1D44E-1D467
and U+210E, used in formulas) drawn as Instrument Sans Italic's own a-z. Plex has a Reserved Font Name, which an OFL
font changed by subsetting must not use, so that file is renamed. Emoji, CJK and kana are left to the system's fonts.
"""
import os
import sys

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._c_m_a_p import CmapSubtable
from fontTools.varLib.instancer import instantiateVariableFont

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)

# Latin-1, Latin Extended-A (names in posts) and the punctuation, arrows and signs the fonts draw.
LATIN = [
    *range(0x20, 0x7F),
    *range(0xA0, 0x180),
    0x2C6, 0x2DA, 0x2DC,
    0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E,
    0x2022, 0x2026, 0x2030, 0x2039, 0x203A, 0x20AC, 0x2122,
    0x2190, 0x2191, 0x2192, 0x2193, 0x2212,
]

FEATURES = ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "case", "tnum", "pnum"]

# The sign file is drawn at size-adjust 103.15% (Instrument's cap height over Plex's, 720/698). A glyph taken from a
# 1000-unit font with Instrument's proportions is scaled by the inverse so it lands at Instrument's size.
TO_SIGN_FACE = 698 / 720

# U+1D455 is unassigned; mathematical italic small h is U+210E.
MATH_ITALIC = {cp: chr(ord("a") + cp - 0x1D44E) for cp in range(0x1D44E, 0x1D468) if cp != 0x1D455}
MATH_ITALIC[0x210E] = "h"


def build(path, name, unicodes, features, rename=None, extra=()):
    font = instantiateVariableFont(TTFont(path), {"wdth": 100, "wght": (400, 700)})
    if rename:
        for record in font["name"].names:
            if record.nameID not in (0, 13, 14):  # copyright and licence stay as they are
                record.string = (
                    record.toUnicode()
                    .replace("IBM Plex Sans", rename)
                    .replace("IBMPlexSans", rename.replace(" ", ""))
                )
    options = Options()
    options.flavor = "woff2"
    options.layout_features = features
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.notdef_outline = True
    options.hinting = False
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)
    for add in extra:
        add(font)
    font.flavor = "woff2"
    dest = os.path.join(out, name)
    font.save(dest)
    print(f"{name}\t{os.path.getsize(dest)}")


def copy_glyphs(path, chars, scale, credit):
    """Return a step for build() that copies glyphs from another font into the subset, at one weight.

    chars maps each code point to add onto the source character whose glyph it takes.
    """

    def add(font):
        source = TTFont(path)
        if "fvar" in source:
            source = instantiateVariableFont(source, {"wdth": 100, "wght": 400})
        source_cmap, source_glyphs = source.getBestCmap(), source.getGlyphSet()
        order = list(font.getGlyphOrder())
        glyf, hmtx = font["glyf"], font["hmtx"]
        hvar = font["HVAR"].table
        # One delta set of zeros: the copies keep their advance at every weight.
        store = hvar.VarStore.VarData[0]
        store.Item.append([0] * store.VarRegionCount)
        store.ItemCount = len(store.Item)
        fixed = len(store.Item) - 1
        mapping = {}
        for cp, char in sorted(chars.items()):
            source_name = source_cmap[ord(char)]
            name = f"u{cp:04X}"
            outline = DecomposingRecordingPen(source_glyphs)  # the source's components don't exist here
            source_glyphs[source_name].draw(outline)
            pen = TTGlyphPen(None)
            outline.replay(TransformPen(pen, (scale, 0, 0, scale, 0, 0)))
            glyph = pen.glyph()
            glyf.glyphs[name] = glyph
            order.append(name)
            glyph.recalcBounds(glyf)
            hmtx.metrics[name] = (round(source["hmtx"][source_name][0] * scale), getattr(glyph, "xMin", 0))
            font["gvar"].variations[name] = []
            hvar.AdvWidthMap.mapping[name] = fixed
            mapping[cp] = name
        font.setGlyphOrder(order)
        glyf.glyphOrder = order
        font["maxp"].numGlyphs = len(order)
        tables = font["cmap"].tables
        if any(cp > 0xFFFF for cp in mapping) and not any(t.format == 12 for t in tables):
            wide = CmapSubtable.newSubtable(12)
            wide.platformID, wide.platEncID, wide.language = 3, 10, 0
            wide.cmap = dict(font.getBestCmap())
            tables.append(wide)
        for table in tables:
            if table.isUnicode():
                table.cmap.update({cp: n for cp, n in mapping.items() if cp <= 0xFFFF or table.format == 12})
        for record in font["name"].names:
            if record.nameID == 0:
                record.string = f"{record.toUnicode()} {credit}"

    return add


build(f"{src}/instrumentsans/InstrumentSans[wdth,wght].ttf", "instrument-sans.woff2", LATIN, FEATURES)
build(f"{src}/instrumentsans/InstrumentSans-Italic[wdth,wght].ttf", "instrument-sans-italic.woff2", LATIN, FEATURES)
build(
    f"{src}/ibmplexsans/IBMPlexSans[wdth,wght].ttf",
    "bitcoin-sign.woff2",
    [0x20BF, 0x2248, 0x0E3F],
    [],
    rename="Payjoin Bitcoin Sign",
    extra=[
        # From Noto's cap height (714) to Plex's (698); the face's size-adjust then brings it to Instrument's.
        copy_glyphs(
            f"{src}/notosanssymbols2/NotoSansSymbols2-Regular.ttf",
            {0x2726: "✦"},
            698 / 714,
            "✦ from Noto Sans Symbols 2, Copyright 2022 The Noto Project Authors.",
        ),
        copy_glyphs(
            f"{src}/instrumentsans/InstrumentSans-Italic[wdth,wght].ttf",
            MATH_ITALIC,
            TO_SIGN_FACE,
            "Mathematical italic letters from Instrument Sans Italic, "
            "Copyright 2022 The Instrument Sans Project Authors.",
        ),
    ],
)
