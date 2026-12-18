#!/usr/bin/env python3
"""Local presentation viewer server for KeneLazer slide deck."""

import html
import json
import mimetypes
import os
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parent
PROJECT_DIR = ROOT / "project"
GORSELLER_DIR = ROOT / "gorseller"

BLOB_MAP = {
    "c927ab78a1338f2ee153f798d054e5f0": "model-genel.jpg",
    "618bd52e5a7767152845892bb97b632d": "model-parcalar2.jpg",
    "f55e59c74def3919a6103a6648f880ca": "model-kesit.jpg",
    "2c2d1941c3e9e46360257580c88be92e": "mimari-sema.jpg",
    "2e156631cb7c6b400117871f27fc6ede": "cihaz-paneli.jpg",
    "f6591b96b813cf697e264ef3bff76dcc": "simulasyon.jpg",
    "3e8134a5af4e7dac48e2cde6affa36dc": "kamera-atis.jpg",
    "b86ffc591975c0a7618dcf8c3392c8e4": "cizim-1.jpg",
    "962e06df748ac56d2936b5778994f5f1": "cizim-2.jpg",
    "c144a872a09542da733c0dbac69a5c57": "cizim-3.jpg",
    "ee261324638aedf991acf32c0494d33d": "cizim-4.jpg",
}

X_EMBED_RE = re.compile(
    r"<x-embed([^>]*)>(.*?)</x-embed>", re.DOTALL | re.IGNORECASE
)
ASIDE_RE = re.compile(r"<aside>(.*?)</aside>", re.DOTALL | re.IGNORECASE)
TITLE_RE = re.compile(r"<h[12][^>]*>(.*?)</h[12]>", re.DOTALL | re.IGNORECASE)
TAG_RE = re.compile(r"<[^>]+>")


FONT_INJECT = (
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800'
    '&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600;700&display=swap">'
)


def transform_slide_html(raw: str) -> tuple[str, str, str]:
    notes_match = ASIDE_RE.search(raw)
    notes = html.unescape(TAG_RE.sub("", notes_match.group(1))).strip() if notes_match else ""

    title_match = TITLE_RE.search(raw)
    title = html.unescape(TAG_RE.sub("", title_match.group(1))).strip() if title_match else ""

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

    transformed = X_EMBED_RE.sub(repl_embed, raw)
    return transformed, notes, title


def load_deck_payload() -> dict:
    deck_json_path = PROJECT_DIR / "deck.json"
    deck = json.loads(deck_json_path.read_text(encoding="utf-8"))
    order = deck.get("order", [])
    sections = deck.get("sections", {})

    # Map slide id -> section description
    section_starts = {v["start"]: v["description"] for v in sections.values() if "start" in v}
    current_section = ""
    slides = []
    for idx, slide_id in enumerate(order):
        if slide_id in section_starts:
            current_section = section_starts[slide_id]
        slide_path = PROJECT_DIR / "slides" / f"{slide_id}.html"
        raw = slide_path.read_text(encoding="utf-8") if slide_path.exists() else ""
        rendered_html, notes, heading = transform_slide_html(raw)
        slides.append(
            {
                "index": idx,
                "id": slide_id,
                "title": heading or slide_id,
                "section": current_section,
                "notes": notes,
                "html": rendered_html,
            }
        )

    return {
        "title": deck.get("title", "Presentation"),
        "faces": deck.get("faces", {}),
        "slides": slides,
    }


def render_index_html() -> str:
    payload = load_deck_payload()
    font_links = "\n".join(
        f'  <link rel="stylesheet" href="{html.escape(face["href"], quote=True)}">'
        for face in payload.get("faces", {}).values()
        if isinstance(face, dict) and face.get("href")
    )
    title = html.escape(payload.get("title", "KeneLazer Sunum"))

    return f"""<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
{font_links}
  <link rel="stylesheet" href="/project/deck.css">
  <style>
    *, *::before, *::after {{ box-sizing: border-box; }}
    html, body {{
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #090c1e;
      color: #F2F4FF;
      font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      user-select: none;
    }}

    .app {{
      display: flex;
      flex-direction: column;
      width: 100vw;
      height: 100vh;
    }}

    .viewport {{
      position: relative;
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      background: radial-gradient(circle at 50% 45%, #161d42 0%, #090c1e 75%);
    }}

    .stage-box {{
      position: relative;
      overflow: hidden;
      border-radius: 10px;
      box-shadow: 0 24px 80px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.08);
      background: #121735;
    }}

    #stage {{
      position: absolute;
      left: 0;
      top: 0;
      width: 1920px;
      height: 1080px;
      transform-origin: top left;
    }}

    #stage > section {{
      position: relative;
      width: 1920px;
      height: 1080px;
      overflow: hidden;
      user-select: text;
    }}

    #stage > section aside {{
      display: none;
    }}

    .x-embed-frame {{
      border: 0;
      background: transparent;
      display: block;
    }}

    .notes-panel {{
      display: none;
      background: #10152f;
      border-top: 1px solid rgba(255, 255, 255, 0.12);
      padding: 12px 24px;
      font-size: 14px;
      line-height: 1.5;
      color: #c8cff4;
      max-height: 130px;
      overflow-y: auto;
    }}
    .notes-panel.open {{
      display: block;
    }}
    .notes-label {{
      font-family: 'IBM Plex Mono', monospace;
      font-size: 11px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      color: #19E3C8;
      margin-bottom: 4px;
    }}

    .toolbar {{
      height: 54px;
      background: rgba(13, 17, 38, 0.96);
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 18px;
      gap: 12px;
      z-index: 20;
    }}

    .tb-group {{
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }}

    .tb-btn {{
      appearance: none;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.05);
      color: #F2F4FF;
      border-radius: 8px;
      padding: 6px 12px;
      font-size: 13px;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: background 140ms ease, border-color 140ms ease;
    }}
    .tb-btn:hover:not(:disabled) {{
      background: rgba(106, 92, 255, 0.25);
      border-color: rgba(143, 132, 255, 0.55);
    }}
    .tb-btn:disabled {{
      opacity: 0.35;
      cursor: default;
    }}
    .tb-btn.active {{
      background: rgba(25, 227, 200, 0.18);
      border-color: rgba(25, 227, 200, 0.55);
      color: #19E3C8;
    }}

    .counter {{
      font-family: 'IBM Plex Mono', monospace;
      font-size: 13px;
      color: #19E3C8;
      padding: 0 8px;
      white-space: nowrap;
    }}

    .slide-meta {{
      font-size: 13px;
      color: #B4BCEA;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 44vw;
    }}
    .slide-meta strong {{
      color: #F2F4FF;
      font-weight: 600;
    }}

    .drawer-backdrop {{
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(5, 8, 22, 0.72);
      backdrop-filter: blur(6px);
      z-index: 40;
      align-items: center;
      justify-content: center;
      padding: 28px;
    }}
    .drawer-backdrop.open {{
      display: flex;
    }}

    .drawer {{
      width: min(1100px, 94vw);
      max-height: 82vh;
      background: #121735;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 16px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 30px 90px rgba(0, 0, 0, 0.7);
    }}
    .drawer-head {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 20px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }}
    .drawer-head h3 {{
      font-size: 16px;
      margin: 0;
      font-family: 'Sora', sans-serif;
    }}
    .drawer-grid {{
      padding: 18px;
      overflow-y: auto;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 12px;
    }}
    .slide-card {{
      text-align: left;
      background: rgba(27, 34, 80, 0.75);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 12px;
      padding: 12px 14px;
      color: #F2F4FF;
      cursor: pointer;
      transition: transform 120ms ease, border-color 120ms ease, background 120ms ease;
    }}
    .slide-card:hover {{
      transform: translateY(-2px);
      border-color: rgba(143, 132, 255, 0.65);
      background: rgba(40, 50, 112, 0.85);
    }}
    .slide-card.current {{
      border-color: #19E3C8;
      box-shadow: 0 0 0 1px #19E3C8 inset;
    }}
    .slide-card .num {{
      font-family: 'IBM Plex Mono', monospace;
      font-size: 11px;
      color: #19E3C8;
      margin-bottom: 6px;
    }}
    .slide-card .stitle {{
      font-size: 14px;
      font-weight: 600;
      line-height: 1.3;
      margin-bottom: 6px;
    }}
    .slide-card .ssec {{
      font-size: 11px;
      color: #9ba5d8;
      line-height: 1.35;
    }}
  </style>
</head>
<body>
  <div class="app">
    <main class="viewport" id="viewport">
      <div class="stage-box" id="stageBox">
        <div id="stage"></div>
      </div>
    </main>

    <div class="notes-panel" id="notesPanel">
      <div class="notes-label">Konuşmacı Notu</div>
      <div id="notesText"></div>
    </div>

    <footer class="toolbar">
      <div class="tb-group">
        <button class="tb-btn" id="prevBtn" title="Önceki slayt (←)">← Önceki</button>
        <span class="counter" id="counter">1 / 18</span>
        <button class="tb-btn" id="nextBtn" title="Sonraki slayt (→)">Sonraki →</button>
      </div>

      <div class="slide-meta" id="slideMeta"></div>

      <div class="tb-group">
        <button class="tb-btn" id="gridBtn" title="Tüm slaytlar (G)">Slaytlar</button>
        <button class="tb-btn" id="notesBtn" title="Konuşmacı notları (N)">Notlar</button>
        <button class="tb-btn" id="fsBtn" title="Tam ekran (F)">Tam Ekran</button>
      </div>
    </footer>
  </div>

  <div class="drawer-backdrop" id="drawerBackdrop">
    <div class="drawer" role="dialog" aria-label="Slayt listesi">
      <div class="drawer-head">
        <h3>KeneLazer Proje Sunumu · Slaytlar</h3>
        <button class="tb-btn" id="closeDrawerBtn">Kapat (Esc)</button>
      </div>
      <div class="drawer-grid" id="drawerGrid"></div>
    </div>
  </div>

  <script>
    let slides = [];
    let current = 0;

    const viewport = document.getElementById('viewport');
    const stageBox = document.getElementById('stageBox');
    const stage = document.getElementById('stage');
    const counter = document.getElementById('counter');
    const slideMeta = document.getElementById('slideMeta');
    const notesPanel = document.getElementById('notesPanel');
    const notesText = document.getElementById('notesText');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const gridBtn = document.getElementById('gridBtn');
    const notesBtn = document.getElementById('notesBtn');
    const fsBtn = document.getElementById('fsBtn');
    const drawerBackdrop = document.getElementById('drawerBackdrop');
    const drawerGrid = document.getElementById('drawerGrid');
    const closeDrawerBtn = document.getElementById('closeDrawerBtn');

    function fitStage() {{
      const pad = document.fullscreenElement ? 0 : 24;
      const availW = Math.max(320, viewport.clientWidth - pad);
      const availH = Math.max(180, viewport.clientHeight - pad);
      const scale = Math.min(availW / 1920, availH / 1080);
      const boxW = Math.round(1920 * scale);
      const boxH = Math.round(1080 * scale);
      stageBox.style.width = boxW + 'px';
      stageBox.style.height = boxH + 'px';
      stage.style.transform = 'scale(' + scale + ')';
    }}

    function parseHash() {{
      const h = decodeURIComponent(location.hash.replace(/^#/, '')).trim();
      if (!h) return 0;
      const byId = slides.findIndex(s => s.id === h);
      if (byId >= 0) return byId;
      const num = parseInt(h, 10);
      if (!Number.isNaN(num) && num >= 1 && num <= slides.length) return num - 1;
      return 0;
    }}

    function renderDrawer() {{
      drawerGrid.innerHTML = slides.map((s, idx) => `
        <button class="slide-card ${{idx === current ? 'current' : ''}}" data-idx="${{idx}}">
          <div class="num">${{String(idx + 1).padStart(2, '0')}} · ${{s.id}}</div>
          <div class="stitle">${{s.title}}</div>
          <div class="ssec">${{s.section || ''}}</div>
        </button>
      `).join('');
      drawerGrid.querySelectorAll('.slide-card').forEach(btn => {{
        btn.addEventListener('click', () => {{
          goTo(parseInt(btn.dataset.idx, 10));
          toggleDrawer(false);
        }});
      }});
    }}

    function goTo(idx, updateHash = true) {{
      if (!slides.length) return;
      current = Math.max(0, Math.min(slides.length - 1, idx));
      const slide = slides[current];
      stage.style.counterReset = 'page ' + current;
      stage.innerHTML = slide.html;

      counter.textContent = `${{current + 1}} / ${{slides.length}}`;
      slideMeta.innerHTML = `<strong>${{slide.title}}</strong>${{slide.section ? ' · ' + slide.section : ''}}`;
      notesText.textContent = slide.notes || 'Bu slayt için konuşmacı notu yok.';
      prevBtn.disabled = current === 0;
      nextBtn.disabled = current === slides.length - 1;

      if (updateHash) {{
        history.replaceState(null, '', '#' + slide.id);
      }}
      if (drawerBackdrop.classList.contains('open')) {{
        renderDrawer();
      }}
    }}

    function toggleDrawer(force) {{
      const open = typeof force === 'boolean' ? force : !drawerBackdrop.classList.contains('open');
      drawerBackdrop.classList.toggle('open', open);
      gridBtn.classList.toggle('active', open);
      if (open) renderDrawer();
    }}

    function toggleNotes() {{
      const open = notesPanel.classList.toggle('open');
      notesBtn.classList.toggle('active', open);
      fitStage();
    }}

    function toggleFullscreen() {{
      if (!document.fullscreenElement) {{
        document.documentElement.requestFullscreen?.();
      }} else {{
        document.exitFullscreen?.();
      }}
    }}

    prevBtn.addEventListener('click', () => goTo(current - 1));
    nextBtn.addEventListener('click', () => goTo(current + 1));
    gridBtn.addEventListener('click', () => toggleDrawer());
    closeDrawerBtn.addEventListener('click', () => toggleDrawer(false));
    drawerBackdrop.addEventListener('click', (e) => {{
      if (e.target === drawerBackdrop) toggleDrawer(false);
    }});
    notesBtn.addEventListener('click', toggleNotes);
    fsBtn.addEventListener('click', toggleFullscreen);

    window.addEventListener('resize', fitStage);
    document.addEventListener('fullscreenchange', fitStage);
    window.addEventListener('hashchange', () => goTo(parseHash(), false));

    document.addEventListener('keydown', (e) => {{
      if (e.key === 'Escape' && drawerBackdrop.classList.contains('open')) {{
        toggleDrawer(false);
        return;
      }}
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {{
        e.preventDefault();
        goTo(current + 1);
      }} else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {{
        e.preventDefault();
        goTo(current - 1);
      }} else if (e.key === 'Home') {{
        e.preventDefault();
        goTo(0);
      }} else if (e.key === 'End') {{
        e.preventDefault();
        goTo(slides.length - 1);
      }} else if (e.key.toLowerCase() === 'g') {{
        toggleDrawer();
      }} else if (e.key.toLowerCase() === 'n') {{
        toggleNotes();
      }} else if (e.key.toLowerCase() === 'f') {{
        toggleFullscreen();
      }}
    }});

    fetch('/api/deck')
      .then(r => r.json())
      .then(data => {{
        slides = data.slides || [];
        fitStage();
        goTo(parseHash(), false);
      }});
  </script>
</body>
</html>
"""


class DeckHandler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:
        sys.stdout.write(f"[server] {self.address_string()} - {format % args}\n")
        sys.stdout.flush()

    def _send_bytes(self, data: bytes, content_type: str, status: int = 200) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    def _send_file(self, path: Path) -> None:
        if not path.is_file():
            self._send_bytes(b"Not found", "text/plain; charset=utf-8", 404)
            return
        ctype, _ = mimetypes.guess_type(str(path))
        if not ctype:
            ctype = "application/octet-stream"
        elif ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype = f"{ctype}; charset=utf-8"
        self._send_bytes(path.read_bytes(), ctype)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        req_path = unquote(parsed.path)

        if req_path in ("/", "/index.html"):
            page = render_index_html().encode("utf-8")
            self._send_bytes(page, "text/html; charset=utf-8")
            return

        if req_path == "/api/deck":
            body = json.dumps(load_deck_payload(), ensure_ascii=False).encode("utf-8")
            self._send_bytes(body, "application/json; charset=utf-8")
            return

        if req_path.startswith("/_blob/"):
            blob_id = req_path.removeprefix("/_blob/").strip("/")
            filename = BLOB_MAP.get(blob_id)
            if filename:
                self._send_file(GORSELLER_DIR / filename)
            else:
                self._send_bytes(b"Unknown blob", "text/plain; charset=utf-8", 404)
            return

        # Serve project/, gorseller/, emb/ safely
        rel = req_path.lstrip("/")
        candidate = (ROOT / rel).resolve()
        if ROOT in candidate.parents and candidate.is_file():
            self._send_file(candidate)
            return

        self._send_bytes(b"Not found", "text/plain; charset=utf-8", 404)


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True


def main() -> None:
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "8765"))
    server = ReusableThreadingHTTPServer((host, port), DeckHandler)
    print(f"KeneLazer presentation UI running at http://{host}:{port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
