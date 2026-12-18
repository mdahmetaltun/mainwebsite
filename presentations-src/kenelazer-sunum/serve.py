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

    template = '<!doctype html>\n<html lang="tr">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n  <title>__TITLE__</title>\n__FONTS__\n  <link rel="stylesheet" href="/project/deck.css">\n  <style>\n    *, *::before, *::after { box-sizing: border-box; }\n    html, body {\n      margin: 0;\n      padding: 0;\n      width: 100%;\n      height: 100%;\n      height: 100dvh;\n      overflow: hidden;\n      overflow: clip;\n      background: #090c1e;\n      color: #F2F4FF;\n      font-family: \'IBM Plex Sans\', -apple-system, BlinkMacSystemFont, sans-serif;\n      user-select: none;\n      -webkit-tap-highlight-color: transparent;\n      touch-action: manipulation;\n    }\n\n    .app {\n      position: fixed;\n      inset: 0;\n      display: flex;\n      flex-direction: column;\n      width: 100%;\n      height: 100%;\n      height: 100dvh;\n      overflow: hidden;\n      overflow: clip;\n    }\n\n    .viewport {\n      position: relative;\n      flex: 1 1 auto;\n      min-height: 0;\n      min-width: 0;\n      display: flex;\n      align-items: center;\n      justify-content: center;\n      overflow: hidden;\n      background: radial-gradient(circle at 50% 45%, #161d42 0%, #090c1e 75%);\n    }\n\n    .stage-box {\n      position: relative;\n      overflow: hidden;\n      overflow: clip;\n      contain: layout size style;\n      border-radius: 10px;\n      box-shadow: 0 24px 80px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.08);\n      background: #121735;\n      flex-shrink: 0;\n    }\n\n    body.is-fs .stage-box {\n      border-radius: 0;\n      box-shadow: none;\n    }\n\n    #stage {\n      position: absolute;\n      left: 0;\n      top: 0;\n      width: 1920px;\n      height: 1080px;\n      transform-origin: top left;\n    }\n\n    #stage > section {\n      position: relative;\n      width: 1920px;\n      height: 1080px;\n      overflow: hidden;\n      user-select: text;\n    }\n\n    #stage > section aside {\n      display: none;\n    }\n\n    .x-embed-frame {\n      border: 0;\n      background: transparent;\n      display: block;\n    }\n\n    .notes-panel {\n      display: none;\n      flex: 0 0 auto;\n      background: #10152f;\n      border-top: 1px solid rgba(255, 255, 255, 0.12);\n      padding: 10px max(16px, env(safe-area-inset-right, 0px)) 10px max(16px, env(safe-area-inset-left, 0px));\n      font-size: 13.5px;\n      line-height: 1.5;\n      color: #c8cff4;\n      max-height: 24dvh;\n      overflow-y: auto;\n      -webkit-overflow-scrolling: touch;\n    }\n    .notes-panel.open {\n      display: block;\n    }\n    .notes-label {\n      font-family: \'IBM Plex Mono\', monospace;\n      font-size: 11px;\n      letter-spacing: 1.5px;\n      text-transform: uppercase;\n      color: #19E3C8;\n      margin-bottom: 4px;\n    }\n\n    .toolbar {\n      flex: 0 0 auto;\n      width: 100%;\n      max-width: 100%;\n      min-height: 54px;\n      background: rgba(13, 17, 38, 0.96);\n      -webkit-backdrop-filter: blur(12px);\n      backdrop-filter: blur(12px);\n      border-top: 1px solid rgba(255, 255, 255, 0.12);\n      display: flex;\n      align-items: center;\n      justify-content: space-between;\n      padding: 8px max(14px, env(safe-area-inset-right, 0px)) max(8px, env(safe-area-inset-bottom, 0px)) max(14px, env(safe-area-inset-left, 0px));\n      gap: 10px;\n      z-index: 30;\n    }\n\n    body.is-fs .toolbar {\n      background: rgba(9, 12, 30, 0.88);\n    }\n\n    .tb-group {\n      display: flex;\n      align-items: center;\n      gap: 7px;\n      min-width: 0;\n      flex-shrink: 0;\n    }\n\n    .tb-btn {\n      appearance: none;\n      border: 1px solid rgba(255, 255, 255, 0.15);\n      background: rgba(255, 255, 255, 0.06);\n      color: #F2F4FF;\n      border-radius: 9px;\n      min-height: 38px;\n      padding: 6px 12px;\n      font-size: 13px;\n      font-weight: 500;\n      font-family: inherit;\n      cursor: pointer;\n      display: inline-flex;\n      align-items: center;\n      justify-content: center;\n      gap: 6px;\n      white-space: nowrap;\n      flex-shrink: 0;\n      transition: background 140ms ease, border-color 140ms ease, transform 100ms ease;\n    }\n    .tb-btn svg {\n      width: 17px;\n      height: 17px;\n      flex-shrink: 0;\n      fill: none;\n      stroke: currentColor;\n      stroke-width: 2.1;\n      stroke-linecap: round;\n      stroke-linejoin: round;\n    }\n    .tb-btn:hover:not(:disabled) {\n      background: rgba(106, 92, 255, 0.25);\n      border-color: rgba(143, 132, 255, 0.55);\n    }\n    .tb-btn:active:not(:disabled) {\n      transform: scale(0.96);\n    }\n    .tb-btn:disabled {\n      opacity: 0.35;\n      cursor: default;\n    }\n    .tb-btn.active {\n      background: rgba(25, 227, 200, 0.18);\n      border-color: rgba(25, 227, 200, 0.55);\n      color: #19E3C8;\n    }\n    .tb-btn.tb-close {\n      text-decoration: none;\n      background: rgba(255, 79, 109, 0.16);\n      border-color: rgba(255, 79, 109, 0.45);\n      color: #ffd0d9;\n    }\n    .tb-btn.tb-close:hover {\n      background: rgba(255, 79, 109, 0.3);\n      border-color: rgba(255, 79, 109, 0.8);\n      color: #ffffff;\n    }\n\n    .counter {\n      font-family: \'IBM Plex Mono\', monospace;\n      font-size: 13px;\n      color: #19E3C8;\n      padding: 0 6px;\n      white-space: nowrap;\n      font-variant-numeric: tabular-nums;\n    }\n\n    .slide-meta {\n      font-size: 13px;\n      color: #B4BCEA;\n      white-space: nowrap;\n      overflow: hidden;\n      text-overflow: ellipsis;\n      min-width: 0;\n      flex: 1 1 auto;\n      text-align: center;\n      padding: 0 8px;\n    }\n    .slide-meta strong {\n      color: #F2F4FF;\n      font-weight: 600;\n    }\n\n    .drawer-backdrop {\n      display: none;\n      position: fixed;\n      inset: 0;\n      background: rgba(5, 8, 22, 0.76);\n      -webkit-backdrop-filter: blur(6px);\n      backdrop-filter: blur(6px);\n      z-index: 50;\n      align-items: center;\n      justify-content: center;\n      padding: max(14px, env(safe-area-inset-top, 0px)) max(14px, env(safe-area-inset-right, 0px)) max(14px, env(safe-area-inset-bottom, 0px)) max(14px, env(safe-area-inset-left, 0px));\n    }\n    .drawer-backdrop.open {\n      display: flex;\n    }\n\n    .drawer {\n      width: min(1100px, 100%);\n      max-height: 86dvh;\n      background: #121735;\n      border: 1px solid rgba(255, 255, 255, 0.14);\n      border-radius: 16px;\n      display: flex;\n      flex-direction: column;\n      overflow: hidden;\n      box-shadow: 0 30px 90px rgba(0, 0, 0, 0.7);\n    }\n    .drawer-head {\n      display: flex;\n      align-items: center;\n      justify-content: space-between;\n      gap: 10px;\n      padding: 12px 16px;\n      border-bottom: 1px solid rgba(255, 255, 255, 0.1);\n    }\n    .drawer-head h3 {\n      font-size: 15px;\n      margin: 0;\n      font-family: \'Sora\', sans-serif;\n    }\n    .drawer-grid {\n      padding: 14px;\n      overflow-y: auto;\n      -webkit-overflow-scrolling: touch;\n      display: grid;\n      grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));\n      gap: 10px;\n    }\n    .slide-card {\n      text-align: left;\n      background: rgba(27, 34, 80, 0.75);\n      border: 1px solid rgba(255, 255, 255, 0.12);\n      border-radius: 12px;\n      padding: 11px 13px;\n      color: #F2F4FF;\n      cursor: pointer;\n      transition: transform 120ms ease, border-color 120ms ease, background 120ms ease;\n    }\n    .slide-card:hover {\n      transform: translateY(-2px);\n      border-color: rgba(143, 132, 255, 0.65);\n      background: rgba(40, 50, 112, 0.85);\n    }\n    .slide-card.current {\n      border-color: #19E3C8;\n      box-shadow: 0 0 0 1px #19E3C8 inset;\n    }\n    .slide-card .num {\n      font-family: \'IBM Plex Mono\', monospace;\n      font-size: 11px;\n      color: #19E3C8;\n      margin-bottom: 5px;\n    }\n    .slide-card .stitle {\n      font-size: 13.5px;\n      font-weight: 600;\n      line-height: 1.3;\n      margin-bottom: 5px;\n    }\n    .slide-card .ssec {\n      font-size: 11px;\n      color: #9ba5d8;\n      line-height: 1.35;\n    }\n\n    @media (max-width: 1024px) {\n      .slide-meta {\n        display: none;\n      }\n    }\n\n    @media (max-width: 720px) {\n      .toolbar {\n        padding: 6px max(10px, env(safe-area-inset-right, 0px)) max(8px, env(safe-area-inset-bottom, 0px)) max(10px, env(safe-area-inset-left, 0px));\n        gap: 6px;\n        min-height: 52px;\n      }\n      .tb-group {\n        gap: 6px;\n      }\n      .tb-btn {\n        min-width: 40px;\n        min-height: 40px;\n        padding: 0 9px;\n      }\n      .tb-btn .btn-label {\n        display: none;\n      }\n      .counter {\n        font-size: 12.5px;\n        padding: 0 4px;\n      }\n    }\n\n    @media (max-width: 370px) {\n      .toolbar {\n        padding: 6px max(6px, env(safe-area-inset-right, 0px)) max(8px, env(safe-area-inset-bottom, 0px)) max(6px, env(safe-area-inset-left, 0px));\n        gap: 4px;\n      }\n      .tb-group {\n        gap: 4px;\n      }\n      .tb-btn {\n        min-width: 35px;\n        min-height: 36px;\n        padding: 0 6px;\n      }\n      .tb-btn svg {\n        width: 16px;\n        height: 16px;\n      }\n      .counter {\n        font-size: 11.5px;\n        padding: 0 2px;\n      }\n    }\n\n    @media (max-height: 480px) {\n      .toolbar {\n        min-height: 44px;\n        padding-top: 4px;\n        padding-bottom: max(4px, env(safe-area-inset-bottom, 0px));\n      }\n      .tb-btn {\n        min-height: 34px;\n      }\n    }\n  </style>\n</head>\n<body>\n  <div class="app">\n    <main class="viewport" id="viewport">\n      <div class="stage-box" id="stageBox">\n        <div id="stage"></div>\n      </div>\n    </main>\n\n    <div class="notes-panel" id="notesPanel">\n      <div class="notes-label">Konuşmacı Notu</div>\n      <div id="notesText"></div>\n    </div>\n\n    <footer class="toolbar" role="toolbar" aria-label="Sunum kontrolleri">\n      <div class="tb-group">\n        <button class="tb-btn" id="prevBtn" title="Önceki slayt (←)" aria-label="Önceki slayt">\n          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>\n          <span class="btn-label">Önceki</span>\n        </button>\n        <span class="counter" id="counter" aria-live="polite">1 / 18</span>\n        <button class="tb-btn" id="nextBtn" title="Sonraki slayt (→)" aria-label="Sonraki slayt">\n          <span class="btn-label">Sonraki</span>\n          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>\n        </button>\n      </div>\n\n      <div class="slide-meta" id="slideMeta"></div>\n\n      <div class="tb-group">\n        <button class="tb-btn" id="gridBtn" title="Tüm slaytlar (G)" aria-label="Tüm slaytlar">\n          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>\n          <span class="btn-label">Slaytlar</span>\n        </button>\n        <button class="tb-btn" id="notesBtn" title="Konuşmacı notları (N)" aria-label="Konuşmacı notları">\n          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v12H8l-4 4z"/><path d="M8 9h8M8 12h5"/></svg>\n          <span class="btn-label">Notlar</span>\n        </button>\n        <button class="tb-btn" id="fsBtn" title="Tam ekran (F)" aria-label="Tam ekran">\n          <svg id="fsIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>\n          <span class="btn-label" id="fsLabel">Tam Ekran</span>\n        </button>\n        <a class="tb-btn tb-close" href="/#sunumlar" title="Sunumu kapat ve ana sayfaya dön" aria-label="Sunumu kapat">\n          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>\n          <span class="btn-label">Kapat</span>\n        </a>\n      </div>\n    </footer>\n  </div>\n\n  <div class="drawer-backdrop" id="drawerBackdrop">\n    <div class="drawer" role="dialog" aria-label="Slayt listesi">\n      <div class="drawer-head">\n        <h3>KeneLazer Proje Sunumu · Slaytlar</h3>\n        <button class="tb-btn" id="closeDrawerBtn" aria-label="Slayt listesini kapat">\n          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>\n          <span class="btn-label">Kapat</span>\n        </button>\n      </div>\n      <div class="drawer-grid" id="drawerGrid"></div>\n    </div>\n  </div>\n\n  <script>\n    let slides = [];\n    let current = 0;\n\n    const viewport = document.getElementById(\'viewport\');\n    const stageBox = document.getElementById(\'stageBox\');\n    const stage = document.getElementById(\'stage\');\n    const counter = document.getElementById(\'counter\');\n    const slideMeta = document.getElementById(\'slideMeta\');\n    const notesPanel = document.getElementById(\'notesPanel\');\n    const notesText = document.getElementById(\'notesText\');\n    const prevBtn = document.getElementById(\'prevBtn\');\n    const nextBtn = document.getElementById(\'nextBtn\');\n    const gridBtn = document.getElementById(\'gridBtn\');\n    const notesBtn = document.getElementById(\'notesBtn\');\n    const fsBtn = document.getElementById(\'fsBtn\');\n    const fsIcon = document.getElementById(\'fsIcon\');\n    const fsLabel = document.getElementById(\'fsLabel\');\n    const drawerBackdrop = document.getElementById(\'drawerBackdrop\');\n    const drawerGrid = document.getElementById(\'drawerGrid\');\n    const closeDrawerBtn = document.getElementById(\'closeDrawerBtn\');\n\n    const FS_ENTER_PATH = \'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>\';\n    const FS_EXIT_PATH = \'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>\';\n\n    function getNativeFsEl() {\n      return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null;\n    }\n\n    function isFsActive() {\n      return Boolean(getNativeFsEl()) || document.body.classList.contains(\'immersive-fs\');\n    }\n\n    function syncFsUi() {\n      const active = isFsActive();\n      document.body.classList.toggle(\'is-fs\', active);\n      fsBtn.classList.toggle(\'active\', active);\n      fsIcon.innerHTML = active ? FS_EXIT_PATH : FS_ENTER_PATH;\n      if (fsLabel) fsLabel.textContent = active ? \'Tam Ekrandan Çık\' : \'Tam Ekran\';\n      fsBtn.title = active ? \'Tam ekrandan çık (F)\' : \'Tam ekran (F)\';\n      fsBtn.setAttribute(\'aria-label\', active ? \'Tam ekrandan çık\' : \'Tam ekran\');\n    }\n\n    let fitRaf = 0;\n    function fitStage() {\n      if (fitRaf) cancelAnimationFrame(fitRaf);\n      fitRaf = requestAnimationFrame(() => {\n        fitRaf = 0;\n        const pad = isFsActive() ? 0 : (window.innerWidth <= 640 ? 8 : 20);\n        const vw = Math.min(viewport.clientWidth || window.innerWidth, window.innerWidth);\n        const vh = Math.min(viewport.clientHeight || window.innerHeight, window.innerHeight);\n        const availW = Math.max(100, vw - pad);\n        const availH = Math.max(100, vh - pad);\n        const scale = Math.min(availW / 1920, availH / 1080);\n        const boxW = Math.round(1920 * scale);\n        const boxH = Math.round(1080 * scale);\n        stageBox.style.width = boxW + \'px\';\n        stageBox.style.height = boxH + \'px\';\n        stage.style.transform = \'scale(\' + scale + \')\';\n      });\n    }\n\n    function parseHash() {\n      const h = decodeURIComponent(location.hash.replace(/^#/, \'\')).trim();\n      if (!h) return 0;\n      const byId = slides.findIndex(s => s.id === h);\n      if (byId >= 0) return byId;\n      const num = parseInt(h, 10);\n      if (!Number.isNaN(num) && num >= 1 && num <= slides.length) return num - 1;\n      return 0;\n    }\n\n    function renderDrawer() {\n      drawerGrid.innerHTML = slides.map((s, idx) => `\n        <button class="slide-card ${idx === current ? \'current\' : \'\'}" data-idx="${idx}">\n          <div class="num">${String(idx + 1).padStart(2, \'0\')} · ${s.id}</div>\n          <div class="stitle">${s.title}</div>\n          <div class="ssec">${s.section || \'\'}</div>\n        </button>\n      `).join(\'\');\n      drawerGrid.querySelectorAll(\'.slide-card\').forEach(btn => {\n        btn.addEventListener(\'click\', () => {\n          goTo(parseInt(btn.dataset.idx, 10));\n          toggleDrawer(false);\n        });\n      });\n    }\n\n    function goTo(idx, updateHash = true) {\n      if (!slides.length) return;\n      current = Math.max(0, Math.min(slides.length - 1, idx));\n      const slide = slides[current];\n      stage.style.counterReset = \'page \' + current;\n      stage.innerHTML = slide.html;\n\n      counter.textContent = `${current + 1} / ${slides.length}`;\n      slideMeta.innerHTML = `<strong>${slide.title}</strong>${slide.section ? \' · \' + slide.section : \'\'}`;\n      notesText.textContent = slide.notes || \'Bu slayt için konuşmacı notu yok.\';\n      prevBtn.disabled = current === 0;\n      nextBtn.disabled = current === slides.length - 1;\n\n      if (updateHash) {\n        history.replaceState(null, \'\', \'#\' + slide.id);\n      }\n      if (drawerBackdrop.classList.contains(\'open\')) {\n        renderDrawer();\n      }\n    }\n\n    function toggleDrawer(force) {\n      const open = typeof force === \'boolean\' ? force : !drawerBackdrop.classList.contains(\'open\');\n      drawerBackdrop.classList.toggle(\'open\', open);\n      gridBtn.classList.toggle(\'active\', open);\n      if (open) renderDrawer();\n    }\n\n    function toggleNotes() {\n      const open = notesPanel.classList.toggle(\'open\');\n      notesBtn.classList.toggle(\'active\', open);\n      fitStage();\n    }\n\n    function enterImmersiveFs() {\n      document.body.classList.add(\'immersive-fs\');\n      syncFsUi();\n      fitStage();\n    }\n\n    function toggleFullscreen() {\n      const nativeEl = getNativeFsEl();\n      if (nativeEl) {\n        const exitFn = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;\n        if (exitFn) exitFn.call(document);\n        return;\n      }\n      if (document.body.classList.contains(\'immersive-fs\')) {\n        document.body.classList.remove(\'immersive-fs\');\n        syncFsUi();\n        fitStage();\n        return;\n      }\n      const el = document.documentElement;\n      const reqFn = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;\n      const canNative = Boolean(reqFn) && document.fullscreenEnabled !== false && document.webkitFullscreenEnabled !== false;\n      if (canNative) {\n        try {\n          const res = reqFn.call(el);\n          if (res && typeof res.catch === \'function\') {\n            res.catch(enterImmersiveFs);\n          } else {\n            setTimeout(() => {\n              if (!getNativeFsEl()) enterImmersiveFs();\n            }, 250);\n          }\n          return;\n        } catch (_) {}\n      }\n      enterImmersiveFs();\n    }\n\n    prevBtn.addEventListener(\'click\', () => goTo(current - 1));\n    nextBtn.addEventListener(\'click\', () => goTo(current + 1));\n    gridBtn.addEventListener(\'click\', () => toggleDrawer());\n    closeDrawerBtn.addEventListener(\'click\', () => toggleDrawer(false));\n    drawerBackdrop.addEventListener(\'click\', (e) => {\n      if (e.target === drawerBackdrop) toggleDrawer(false);\n    });\n    notesBtn.addEventListener(\'click\', toggleNotes);\n    fsBtn.addEventListener(\'click\', toggleFullscreen);\n\n    // Dokunmatik yatay kaydırma ile slayt geçişi\n    let touchX = null;\n    let touchY = null;\n    viewport.addEventListener(\'touchstart\', (e) => {\n      if (e.touches.length !== 1) return;\n      touchX = e.touches[0].clientX;\n      touchY = e.touches[0].clientY;\n    }, { passive: true });\n    viewport.addEventListener(\'touchend\', (e) => {\n      if (touchX === null || e.changedTouches.length !== 1) return;\n      const dx = e.changedTouches[0].clientX - touchX;\n      const dy = e.changedTouches[0].clientY - touchY;\n      touchX = null;\n      touchY = null;\n      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {\n        if (dx < 0) goTo(current + 1);\n        else goTo(current - 1);\n      }\n    }, { passive: true });\n\n    window.addEventListener(\'resize\', fitStage);\n    window.addEventListener(\'orientationchange\', () => setTimeout(fitStage, 120));\n    if (window.visualViewport) {\n      window.visualViewport.addEventListener(\'resize\', fitStage);\n    }\n    document.addEventListener(\'fullscreenchange\', () => { syncFsUi(); fitStage(); });\n    document.addEventListener(\'webkitfullscreenchange\', () => { syncFsUi(); fitStage(); });\n    window.addEventListener(\'hashchange\', () => goTo(parseHash(), false));\n\n    document.addEventListener(\'keydown\', (e) => {\n      if (e.key === \'Escape\') {\n        if (drawerBackdrop.classList.contains(\'open\')) {\n          toggleDrawer(false);\n          return;\n        }\n        if (document.body.classList.contains(\'immersive-fs\')) {\n          document.body.classList.remove(\'immersive-fs\');\n          syncFsUi();\n          fitStage();\n          return;\n        }\n      }\n      if (e.metaKey || e.ctrlKey || e.altKey) return;\n      if (e.key === \'ArrowRight\' || e.key === \'PageDown\' || e.key === \' \') {\n        e.preventDefault();\n        goTo(current + 1);\n      } else if (e.key === \'ArrowLeft\' || e.key === \'PageUp\') {\n        e.preventDefault();\n        goTo(current - 1);\n      } else if (e.key === \'Home\') {\n        e.preventDefault();\n        goTo(0);\n      } else if (e.key === \'End\') {\n        e.preventDefault();\n        goTo(slides.length - 1);\n      } else if (e.key.toLowerCase() === \'g\') {\n        toggleDrawer();\n      } else if (e.key.toLowerCase() === \'n\') {\n        toggleNotes();\n      } else if (e.key.toLowerCase() === \'f\') {\n        toggleFullscreen();\n      }\n    });\n\n    fetch(\'/api/deck\')\n      .then(r => r.json())\n      .then(data => {\n        slides = data.slides || [];\n        syncFsUi();\n        fitStage();\n        goTo(parseHash(), false);\n      });\n  </script>\n</body>\n</html>\n'
    return template.replace("__TITLE__", title).replace("__FONTS__", font_links)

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
