"""Builds the Altun = Au logo family as pure-path SVGs (no live text).

Needs fontTools and brand/logo/fonts/Bricolage.ttf (Bricolage Grotesque, SIL OFL: logo use allowed).
Run: python scripts/logo_build.py
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "brand" / "logo" / "final"
OUT.mkdir(parents=True, exist_ok=True)
SRC = ROOT / "brand" / "logo" / "fonts" / "Bricolage.ttf"

GOLD, INK, PAPER = "#EDAE1F", "#2A1A14", "#FBF5EC"

_cache = {}
def font(wght, wdth, opsz=96):
    key = (wght, wdth, opsz)
    if key not in _cache:
        _cache[key] = instantiateVariableFont(TTFont(SRC), {"wght": wght, "wdth": wdth, "opsz": opsz})
    return _cache[key]

def text_path(txt, size, x, y, wght=800, wdth=85, opsz=96, track=0.0, anchor="start"):
    """Return (svg path d, width) for txt with baseline at y."""
    f = font(wght, wdth, opsz)
    gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm
    s = size / upm
    names = [cmap[ord(c)] for c in txt]
    adv = [f["hmtx"][n][0] for n in names]
    width = (sum(adv) + track * upm * (len(txt) - 1)) * s
    if anchor == "middle": x -= width / 2
    pen = SVGPathPen(gs)
    cx = 0.0
    for n, a in zip(names, adv):
        gs[n].draw(TransformPen(pen, (s, 0, 0, -s, x + cx * s, y)))
        cx += a + track * upm
    return pen.getCommands(), width

def ink_bounds(txt, size, **kw):
    f = font(kw.get("wght", 800), kw.get("wdth", 85), kw.get("opsz", 96))
    gs, cmap = f.getGlyphSet(), f.getBestCmap()
    bp = BoundsPen(gs)
    gs[cmap[ord(txt[0])]].draw(bp)
    return bp.bounds

def svg(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{body}</svg>\n'

RED = "#E03E24"
# "Interlaced AA": a brown A behind, a red A crossing in front of it like a chain link.
A1, BAR1 = "M30 212 L96 36 L162 212", "M66 150 H126"
A2, BAR2 = "M110 226 L166 88 L222 226", "M136 172 H196"

def mark(a1=INK, a2=RED, bar1=RED, bar2=GOLD, halo=PAPER, sw=18):
    """halo = the background colour; it cuts the gap where the red A crosses the brown one."""
    gap = sw + 16
    g = lambda w: f'<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="{w}">'
    return (g(sw) + f'<path stroke="{a1}" d="{A1}"/><path stroke="{bar1}" d="{BAR1}"/></g>'
            + g(gap) + f'<path stroke="{halo}" d="{A2}"/></g>'
            + g(sw) + f'<path stroke="{a2}" d="{A2}"/><path stroke="{bar2}" d="{BAR2}"/></g>')

def icon(bg=INK):
    r = 56
    sq = f"M{r} 0H{256-r}A{r} {r} 0 0 1 256 {r}V{256-r}A{r} {r} 0 0 1 {256-r} 256H{r}A{r} {r} 0 0 1 0 {256-r}V{r}A{r} {r} 0 0 1 {r} 0Z"
    return (f'<path fill="{bg}" d="{sq}"/><g transform="translate(26 22) scale(.8)">'
            + mark(PAPER, RED, RED, GOLD, bg, sw=26) + "</g>")

files = {
    "symbol-color.svg": svg(256, 256, mark()),
    "symbol-reversed.svg": svg(256, 256, mark(PAPER, RED, RED, GOLD, INK)),
    "symbol-black.svg": svg(256, 256, mark("#000", "#000", "#000", "#000", "#fff")),
    "symbol-small.svg": svg(256, 256, mark(sw=26)),
    "icon-tile.svg": svg(256, 256, icon()),
}

def lockup(dark, word_fill, sub_fill, stacked=False):
    m = mark(PAPER, RED, RED, GOLD, INK) if dark else mark()
    if not stacked:
        name, wn = text_path("Ahmet Altun", 112, 296, 150, wght=800, wdth=85, track=-0.02)
        sub, ws = text_path("Prof. Dr., Tıbbi Farmakoloji", 40, 300, 214, wght=500, wdth=100, opsz=24)
        w = int(296 + max(wn, ws) + 12)
        return svg(w, 256, f'{m}<path fill="{word_fill}" d="{name}"/><path fill="{sub_fill}" d="{sub}"/>')
    _, wn = text_path("Ahmet Altun", 96, 0, 0, wght=800, wdth=85, track=-0.02)
    W = int(max(wn, 256) + 8)
    name, _ = text_path("Ahmet Altun", 96, W / 2, 330, wght=800, wdth=85, track=-0.02, anchor="middle")
    sub, _ = text_path("Prof. Dr., Tıbbi Farmakoloji", 34, W / 2, 384, wght=500, wdth=100, opsz=24, anchor="middle")
    return svg(W, 400, f'<g transform="translate({(W-256)/2},-10)">{m}</g><path fill="{word_fill}" d="{name}"/><path fill="{sub_fill}" d="{sub}"/>')

def lockup_tile(word_fill, sub_fill):
    name, wn = text_path("Ahmet Altun", 112, 296, 150, wght=800, wdth=85, track=-0.02)
    sub, ws = text_path("Prof. Dr., Tıbbi Farmakoloji", 40, 300, 214, wght=500, wdth=100, opsz=24)
    return svg(int(296 + max(wn, ws) + 12), 256, f'{icon()}<path fill="{word_fill}" d="{name}"/><path fill="{sub_fill}" d="{sub}"/>')

files["lockup-tile.svg"] = lockup_tile(INK, "#6E574A")
files["lockup-tile-reversed.svg"] = lockup_tile(PAPER, "#C4AD9C")
files["lockup-horizontal.svg"] = lockup(False, INK, "#6E574A")
files["lockup-horizontal-reversed.svg"] = lockup(True, PAPER, "#C4AD9C")
files["lockup-stacked.svg"] = lockup(False, INK, "#6E574A", stacked=True)

if __name__ == "__main__":
  for name, content in files.items():
    (OUT / name).write_text(content)
    print("wrote", name, len(content), "bytes")
