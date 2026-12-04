# Ahmet Altun logo: usage guide

**Idea:** Two A's, the initials of Ahmet Altun, interlace like a chain link: the brown A stands behind, the red A crosses in front of it. Read side by side they could look like an M; offsetting and overlapping them keeps them two letters. The crossbars are capsule-shaped (pharmacology).

## Files (`final/`)

| File | Use |
|---|---|
| `symbol-color.svg` | Main mark on light backgrounds (the gap around the red A is porcelain) |
| `symbol-reversed.svg` | On dark brown backgrounds (porcelain A, gap in brown) |
| `symbol-black.svg` | One colour on white |
| `symbol-small.svg` | 48 px and smaller: thicker strokes |
| `icon-tile.svg` | App icon / favicon / site header: brown tile |
| `lockup-horizontal.svg` · `lockup-horizontal-reversed.svg` · `lockup-stacked.svg` · `lockup-tile*.svg` | Mark + name + title |
| `favicon.*`, `icon-*.png`, `apple-touch-icon.png`, `maskable-512.png` | Web and app icons |

The gap where the A's cross is drawn in the background colour, so on any other background use the matching file. Earlier versions: `archive-au/` (Au tile), `archive-doseline/` (dose-line AA).

## Colours

| Name | HEX | RGB | Approx. CMYK |
|---|---|---|---|
| Capsule red | `#E03E24` | 224, 62, 36 | 0, 85, 90, 0 |
| Altun gold | `#EDAE1F` | 237, 174, 31 | 0, 30, 90, 0 |
| Ink brown | `#2A1A14` | 42, 26, 20 | 0, 40, 50, 90 |
| Porcelain | `#FBF5EC` | 251, 245, 236 | 0, 2, 6, 1 |

Approximate Pantone matches: red ≈ 7417 C, gold ≈ 7409 C, brown ≈ 4625 C (confirm with a print sample).

## Type

Bricolage Grotesque (SIL Open Font License, so logo use is allowed). Name: weight 800, width 85. Title: weight 500.

## Rules

- **Clear space:** at least the height of one capsule crossbar ×2 on every side of the mark.
- **Minimum size:** main mark 32 px / 8 mm wide; below that use `symbol-small` or `icon-tile`.
- **Background:** colour version on light backgrounds, reversed version on dark backgrounds.
- **Do not:** stretch it, rotate it, swap which A is in front, add a shadow or gradient, or change the colours.

## Regenerating

```bash
python scripts/logo_build.py
```

Note: this cannot guarantee trademark clearance. If you plan commercial use, have a trademark search done.
