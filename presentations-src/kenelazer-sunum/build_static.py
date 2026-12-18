#!/usr/bin/env python3
"""Build a self-contained static web bundle in dist/ ready for FTP hosting."""

import html
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PROJECT_DIR = ROOT / "project"
GORSELLER_DIR = ROOT / "gorseller"
DIST_DIR = ROOT / "dist"

FONT_INJECT = (
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800'
    '&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600;700&display=swap">'
)

X_EMBED_RE = re.compile(r"<x-embed([^>]*)>(.*?)</x-embed>", re.DOTALL | re.IGNORECASE)
ASIDE_RE = re.compile(r"<aside>(.*?)</aside>", re.DOTALL | re.IGNORECASE)
TITLE_RE = re.compile(r"<h[12][^>]*>(.*?)</h[12]>", re.DOTALL | re.IGNORECASE)
TAG_RE = re.compile(r"<[^>]+>")


def transform_slide(raw: str) -> tuple[str, str, str]:
    notes_m = ASIDE_RE.search(raw)
    notes = html.unescape(TAG_RE.sub("", notes_m.group(1))).strip() if notes_m else ""

    title_m = TITLE_RE.search(raw)
    title = html.unescape(TAG_RE.sub("", title_m.group(1))).strip() if title_m else ""

    def repl_embed(m: re.Match) -> str:
        attrs = m.group(1)
        inner = m.group(2).strip()
        if "<head>" in inner:
            inner = inner.replace("<head>", "<head>" + FONT_INJECT, 1)
        srcdoc = html.escape(inner, quote=True)
        return (
            f'<iframe class="x-embed-frame"{attrs} '
            f'frameborder="0" allowtransparency="true" '
            f'srcdoc="{srcdoc}"></iframe>'
        )

    out = X_EMBED_RE.sub(repl_embed, raw)
    # Rewrite absolute /gorseller/ paths to relative ./gorseller/ for any FTP subfolder
    out = out.replace('src="/gorseller/', 'src="./gorseller/')
    return out, notes, title


def build() -> None:
    if DIST_DIR.exists():
        shutil.rmtree(DIST_DIR)
    (DIST_DIR / "gorseller").mkdir(parents=True, exist_ok=True)

    # Copy CSS and referenced HD images
    shutil.copy2(PROJECT_DIR / "deck.css", DIST_DIR / "deck.css")
    for img_name in ("hd-model-genel.jpg", "hd-model-parcalar.jpg"):
        src = GORSELLER_DIR / img_name
        if src.exists():
            shutil.copy2(src, DIST_DIR / "gorseller" / img_name)

    deck = json.loads((PROJECT_DIR / "deck.json").read_text(encoding="utf-8"))
    order = deck.get("order", [])
    sections = deck.get("sections", {})
    section_starts = {v["start"]: v["description"] for v in sections.values() if "start" in v}

    current_section = ""
    slides = []
    for idx, sid in enumerate(order):
        if sid in section_starts:
            current_section = section_starts[sid]
        raw = (PROJECT_DIR / "slides" / f"{sid}.html").read_text(encoding="utf-8")
        rendered, notes, heading = transform_slide(raw)
        slides.append({
            "index": idx,
            "id": sid,
            "title": heading or sid,
            "section": current_section,
            "notes": notes,
            "html": rendered,
        })

    payload = {
        "title": deck.get("title", "KeneLazer proje sunumu"),
        "slides": slides,
    }
    (DIST_DIR / "slides.json").write_text(
        json.dumps(payload, ensure_ascii=False), encoding="utf-8"
    )

    # Build static index.html using relative paths
    from serve import render_index_html

    index_html = render_index_html()
    index_html = index_html.replace('href="/project/deck.css"', 'href="./deck.css"')
    index_html = index_html.replace("fetch('/api/deck')", "fetch('./slides.json')")
    (DIST_DIR / "index.html").write_text(index_html, encoding="utf-8")

    total_kb = sum(p.stat().st_size for p in DIST_DIR.rglob("*") if p.is_file()) // 1024
    print(f"Built static FTP bundle in {DIST_DIR} ({total_kb} KB total):")
    for p in sorted(DIST_DIR.rglob("*")):
        if p.is_file():
            print(f"  {p.relative_to(DIST_DIR)} ({p.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    build()
