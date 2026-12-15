"""Build the site's webfonts in static/fonts from the Google Fonts source tree.

Sources (both SIL OFL 1.1; licence texts sit next to the fonts):
  ofl/instrumentsans/InstrumentSans[wdth,wght].ttf and -Italic, from github.com/Instrument/instrument-sans
  ofl/ibmplexsans/IBMPlexSans[wdth,wght].ttf, from github.com/googlefonts/plex

With nix, the tree is `nix build --print-out-paths nixpkgs#google-fonts.src`:

  PYTHONHASHSEED=0 SOURCE_DATE_EPOCH=0 nix shell --impure \
    --expr '(import <nixpkgs> {}).python3.withPackages (ps: [ps.fonttools ps.brotli])' \
    --command python3 scripts/subset-fonts.py <tree>/ofl static/fonts

The two variables make the output byte-identical from run to run. The checked-in files came from
github.com/google/fonts at 5174b3333331c966c38f4355d50b03ca1c1df2f9 (Instrument Sans upstream
7fa22308a3d0c94ee2b3cd537a1196b65db34a3e, Plex upstream 3e312890b3b9e47378b30dedfe4196a42151243c)
with fontTools 4.63.0, and hash (sha256):

  fabb7facea912ef7608bb7d4edf2a3a23ae9f5ad5893e65294d7efd365e345d3  instrument-sans.woff2
  8b2ce6a4dc57aefe2d3c2eb44cca27911d7b4cd3f07447240c5a00e68edeafdf  instrument-sans-italic.woff2
  bc32c4e03c6e035643a20dd0d6d4bfdb4cd100cdae0d5d8f9e098b439f3565ed  bitcoin-sign.woff2

Instrument Sans has no bitcoin sign (U+20BF), so bitcoin-sign.woff2 carries IBM Plex Sans's, at the same weight
range, for custom.css to serve through unicode-range. Plex has a Reserved Font Name, which an OFL font changed by
subsetting must not use, so that file is renamed.
"""
import os
import sys

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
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


def build(path, name, unicodes, features, rename=None):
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
    font.flavor = "woff2"
    dest = os.path.join(out, name)
    font.save(dest)
    print(f"{name}\t{os.path.getsize(dest)}")


build(f"{src}/instrumentsans/InstrumentSans[wdth,wght].ttf", "instrument-sans.woff2", LATIN, FEATURES)
build(f"{src}/instrumentsans/InstrumentSans-Italic[wdth,wght].ttf", "instrument-sans-italic.woff2", LATIN, FEATURES)
build(f"{src}/ibmplexsans/IBMPlexSans[wdth,wght].ttf", "bitcoin-sign.woff2", [0x20BF], [],
      rename="Payjoin Bitcoin Sign")
