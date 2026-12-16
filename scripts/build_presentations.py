#!/usr/bin/env python3
"""Sunumlar bölümünü üretir.

  python3 scripts/build_presentations.py import <artifact-files klasörü>
      Claude'dan indirilen desteleri presentations-src/<slug>/ altına,
      görsel ve videoları public/sunumlar/_media/ altına (sha256 ile tekilleştirerek) kopyalar.
      Web sayfası türündeki sunumları public/sunumlar/<slug>/ altına olduğu gibi kopyalar.
  python3 scripts/build_presentations.py build
      Her desteyi public/sunumlar/<slug>/index.html olarak bağımsız bir sayfaya çevirir
      ve public/data/presentations.json dosyasını yazar.
  python3 scripts/build_presentations.py covers [slug ...]
      Headless Chrome ile her sunumun ilk slaytından public/sunumlar/<slug>/cover.jpg üretir.

Liste ve başlıklar: presentations-src/presentations.json
"""
from __future__ import annotations
import hashlib
import html
import json
import re
import shutil
import subprocess
import sys
import time
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'presentations-src'
PUB = ROOT / 'public' / 'sunumlar'
MEDIA = PUB / '_media'
META = SRC / 'presentations.json'
OUT_JSON = ROOT / 'public' / 'data' / 'presentations.json'
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'


def load_meta():
    return json.loads(META.read_text(encoding='utf-8'))


# ---------------------------------------------------------------- import
def media_name(path: Path) -> str:
    data = path.read_bytes()
    ext = path.suffix.lower()
    name = hashlib.sha256(data).hexdigest()[:16] + ext
    MEDIA.mkdir(parents=True, exist_ok=True)
    dest = MEDIA / name
    if not dest.exists():
        dest.write_bytes(data)
    return '/sunumlar/_media/' + name


def import_all(art: Path):
    aliases = {}
    alias_file = art.parent / 'aliases.txt'
    if alias_file.exists():
        for line in alias_file.read_text().splitlines():
            parts = line.split()
            if len(parts) == 2:
                aliases[parts[0]] = parts[1]

    def find_blob(deck: str, bid: str):
        hits = [p for p in (art / deck).glob(bid + '.*') if p.is_file()]
        if hits:
            return hits[0]
        target = aliases.get(f'{deck}/{bid}')
        if target:
            tdeck, tid = target.split('/')
            hits = [p for p in (art / tdeck).glob(tid + '.*') if p.is_file()]
            if hits:
                return hits[0]
        return None

    for m in load_meta():
        src = art / m['source']
        if m.get('kind') == 'web':
            dest = PUB / m['slug']
            for f in src.rglob('*'):
                if f.is_file():
                    out = dest / f.relative_to(src)
                    out.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(f, out)
            print('web  ', m['slug'])
            continue
        dest = SRC / m['slug']
        if dest.exists():
            shutil.rmtree(dest)
        (dest / 'slides').mkdir(parents=True)
        deck = json.loads((src / 'project' / 'deck.json').read_text(encoding='utf-8'))
        only = m.get('only')
        files = sorted((src / 'project' / 'slides').glob('*.html'))
        if only:
            files = [f for f in files if f.stem.startswith(only)]
            deck['order'] = [i for i in deck.get('order', []) if i.startswith(only)]
            if not str(deck.get('cover', '')).startswith(only):
                deck['cover'] = deck['order'][0] if deck['order'] else None
        for f in files:
            shutil.copy2(f, dest / 'slides' / f.name)
        (dest / 'deck.json').write_text(json.dumps(deck, ensure_ascii=False, indent=1), encoding='utf-8')
        css = src / 'project' / 'deck.css'
        if css.exists():
            shutil.copy2(css, dest / 'deck.css')
        # Destenin kullandığı her /_blob/ kimliğini medya dosyasına bağla.
        text = ''.join(p.read_text(encoding='utf-8') for p in dest.rglob('*') if p.is_file() and p.suffix in ('.html', '.css', '.json'))
        blobs, missing = {}, []
        for bid in sorted(set(re.findall(r'/_blob/([0-9a-f]{32})', text))):
            p = find_blob(m['source'], bid)
            if p:
                blobs[bid] = media_name(p)
            else:
                missing.append(bid)
        (dest / 'blobs.json').write_text(json.dumps(blobs, indent=1), encoding='utf-8')
        print('deck ', m['slug'], len(files), 'slayt', len(blobs), 'medya', ('EKSİK: ' + ', '.join(missing)) if missing else '')


# ---------------------------------------------------------------- build
ICONS = {
    'Activity': '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    'Book': '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    'Chart': '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    'Chat': '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    'Check': '<path d="M20 6 9 17l-5-5"/>',
    'CheckCircle': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    'Clock': '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    'Cloud': '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    'Code': '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
    'Database': '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
    'Globe': '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    'GraduationCap': '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    'Home': '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    'Key': '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
    'Lightbulb': '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
    'Lightning': '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    'Link': '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    'Lock': '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'PaperPlane': '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    'Play': '<path d="m6 3 14 9-14 9z"/>',
    'Search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    'Settings': '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    'Star': '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
    'ThumbsUp': '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
    'Tool': '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    'Trust': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    'Users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    'Verified': '<path d="M12 2l2.4 1.8 3-.2.9 2.9 2.5 1.7-1 2.8 1 2.8-2.5 1.7-.9 2.9-3-.2L12 22l-2.4-1.8-3 .2-.9-2.9-2.5-1.7 1-2.8-1-2.8 2.5-1.7.9-2.9 3 .2z"/><path d="m9 12 2 2 4-4"/>',
    'Warning': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
}
ICONS['Wrench'] = ICONS['Tool']

ATTR = re.compile(r'([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+)))?')


def attrs_of(tag_inner: str) -> dict:
    out = {}
    for m in ATTR.finditer(tag_inner):
        v = next((g for g in m.group(2, 3, 4) if g is not None), None)
        out[m.group(1)] = html.unescape(v) if v is not None else None
    return out


def attrs_str(a: dict) -> str:
    return ''.join(f' {k}' if v is None else f' {k}="{html.escape(v, quote=True)}"' for k, v in a.items())


def top_svgs(s: str):
    """Yuvalanmış svg'leri hesaba katarak en dıştaki <svg>…</svg> aralıklarını verir."""
    i = 0
    while True:
        start = s.find('<svg', i)
        if start < 0:
            return
        depth, j = 0, start
        for m in re.finditer(r'<svg\b|</svg>', s[start:]):
            depth += 1 if m.group(0) != '</svg>' else -1
            if depth == 0:
                j = start + m.end()
                break
        else:
            return
        yield start, j
        i = j


def scope_css(css: str, scope: str, suffix: str) -> str:
    """Bir svg'nin <style> kurallarını yalnız o svg'ye uygular; @keyframes adlarını tekilleştirir."""
    names = re.findall(r'@(?:-webkit-)?keyframes\s+([\w-]+)', css)

    def rename(text):
        for n in names:
            text = re.sub(r'(?<![\w-])' + re.escape(n) + r'(?![\w-])', n + suffix, text)
        return text

    def walk(text):
        out, i = [], 0
        while i < len(text):
            j = text.find('{', i)
            if j < 0:
                out.append(text[i:])
                break
            head = text[i:j].strip()
            depth, k = 0, j
            while k < len(text):
                if text[k] == '{':
                    depth += 1
                elif text[k] == '}':
                    depth -= 1
                    if depth == 0:
                        break
                k += 1
            inner = text[j + 1:k]
            if re.match(r'@(-webkit-)?keyframes', head):
                out.append(rename(head) + '{' + inner + '}')
            elif head.startswith('@'):
                out.append(head + '{' + walk(inner) + '}')
            else:
                sels = []
                for sel in head.split(','):
                    sel = sel.strip()
                    if not sel:
                        continue
                    if re.match(r'svg(?![\w-])', sel):
                        sels.append(scope + sel[3:])
                    elif sel in ('*', ':root', 'html', 'body'):
                        sels.append(scope + (' *' if sel == '*' else ''))
                    else:
                        sels.append(scope + ' ' + sel)
                out.append(','.join(sels) + '{' + rename(inner) + '}')
            i = k + 1
        return ''.join(out)

    return walk(css)


SVG_N = [0]


def isolate_svg(svg: str) -> str:
    """Satır içi svg'nin kimliklerini ve <style> kurallarını slaytlar arası çakışmasın diye tekilleştirir."""
    SVG_N[0] += 1
    n = SVG_N[0]
    suffix = f'_s{n}'
    ids = set(re.findall(r'\sid="([^"]+)"', svg[svg.index('>'):]))
    for i in ids:
        e = re.escape(i)
        svg = re.sub(r'(\sid=")' + e + '"', r'\g<1>' + i + suffix + '"', svg)
        svg = re.sub(r'url\(\s*#' + e + r'\s*\)', f'url(#{i}{suffix})', svg)
        svg = re.sub(r'((?:xlink:)?href=")#' + e + '"', r'\g<1>#' + i + suffix + '"', svg)
    if '<style' in svg:
        cls = f'ds-svg{n}'
        head_end = svg.index('>')
        head = svg[:head_end]
        if re.search(r'\sclass="', head):
            head = re.sub(r'(\sclass=")', r'\g<1>' + cls + ' ', head, count=1)
        else:
            head += f' class="{cls}"'
        svg = head + svg[head_end:]
        svg = re.sub(r'(<style\b[^>]*>)(.*?)(</style>)',
                     lambda m: m.group(1) + scope_css(m.group(2), 'svg.' + cls, suffix) + m.group(3), svg, flags=re.S)
    return svg


def render_slide(raw: str, blobs: dict, warn) -> str | None:
    s = raw.strip()
    m = re.match(r'<section\b([^>]*)>', s)
    if not m:
        warn('section yok')
        return None
    if 'hidden' in attrs_of(m.group(1)):
        return None
    # 1. /_blob/ adreslerini medya dosyalarına çevir
    def blob(mm):
        bid = mm.group(1)
        if bid not in blobs:
            warn('eksik medya ' + bid)
            return mm.group(0)
        return blobs[bid]
    s = re.sub(r'/_blob/([0-9a-f]{32})', blob, s)
    # 2. <x-embed>: korumalı iframe (içerik ana sayfada çalışmasın diye srcdoc olarak)
    def embed(mm):
        a = attrs_of(mm.group(1))
        a = {k: v for k, v in a.items() if k in ('style', 'id', 'class') or k.startswith('data-')}
        a['class'] = ('ds-embed ' + (a.get('class') or '')).strip()
        a['sandbox'] = 'allow-scripts'
        a['title'] = ''
        a['data-srcdoc'] = mm.group(2)
        return '<iframe' + attrs_str(a) + '></iframe>'
    s = re.sub(r'<x-embed\b([^>]*)>(.*?)</x-embed>', embed, s, flags=re.S)
    # 3. Svg kimlikleri ve <style> kuralları her çizime özel olsun (aynı sayfada onlarca slayt var)
    out, last = [], 0
    for a, b in top_svgs(s):
        out.append(s[last:a])
        out.append(isolate_svg(s[a:b]))
        last = b
    out.append(s[last:])
    s = ''.join(out)
    # 4. <x-icon>
    def icon(mm):
        a = attrs_of(mm.group(1))
        name = a.get('name', '')
        if name not in ICONS:
            warn('bilinmeyen simge ' + name)
        a.setdefault('aria-hidden', 'true')
        return f'<x-icon{attrs_str(a)}><svg viewBox="0 0 24 24">{ICONS.get(name, "")}</svg></x-icon>'
    s = re.sub(r'<x-icon\b([^>]*?)/?>(\s*</x-icon>)?', icon, s)
    # 5. Video: <img data-video> → <video>
    def video(mm):
        a = attrs_of(mm.group(1))
        v = {'src': a.pop('data-video'), 'poster': a.pop('src', ''), 'muted': None, 'playsinline': None, 'preload': 'metadata'}
        if a.pop('data-video-sound', None) == 'on':
            v['data-sound'] = 'on'
        alt = a.pop('alt', '')
        if alt:
            v['aria-label'] = alt
        for k in ('data-crop', 'data-video-still'):
            a.pop(k, None)
        if 'width:1920px' not in (a.get('style') or '').replace(' ', ''):
            v['loop'] = None
        v.update(a)
        return '<video' + attrs_str(v) + '></video>'
    s = re.sub(r'<img\b([^>]*\bdata-video=[^>]*)>', video, s)
    return s


def fonts_html(deck: dict, blobs: dict) -> str:
    links, faces = [], []
    for f in (deck.get('faces') or {}).values():
        if f.get('href', '').startswith('https://fonts.googleapis.com/'):
            links.append(f'<link rel="stylesheet" href="{html.escape(f["href"])}">')
        elif f.get('src', '').startswith('/_blob/'):
            bid = f['src'][7:]
            if bid in blobs:
                faces.append(f"@font-face{{font-family:'{f['family']}';src:url({blobs[bid]});font-display:swap}}")
    if links:
        links.insert(0, '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>')
    return '\n'.join(links), ''.join(faces)


PAGE = '''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · Ahmet Altun</title>
<meta name="description" content="{desc}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="/sunumlar/{slug}/cover.jpg">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
{fonts}
<link rel="stylesheet" href="/sunumlar/_player/player.css?v=4">
<style>{faces}
{css}</style>
</head>
<body class="ds-body{inline}{kinetic}"{layout_attr}{accent_attr} data-back="/#sunumlar">
<div id="ds-stage">
{slides}
</div>
<script src="/sunumlar/_player/player.js?v=4"></script>
</body>
</html>
'''


def build():
    meta = load_meta()
    public = []
    for m in meta:
        slug = m['slug']
        entry = {k: m[k] for k in ('slug', 'title', 'title_en', 'event', 'event_en', 'date', 'lang', 'tags', 'tags_en') if k in m}
        entry['kind'] = m.get('kind', 'deck')
        entry['url'] = f'/sunumlar/{slug}/'
        entry['cover'] = f'/sunumlar/{slug}/cover.jpg'
        if m.get('featured'):
            entry['featured'] = True
        if entry['kind'] == 'web':
            public.append(entry)
            continue
        d = SRC / slug
        deck = json.loads((d / 'deck.json').read_text(encoding='utf-8'))
        blobs = json.loads((d / 'blobs.json').read_text(encoding='utf-8'))
        files = {p.stem: p for p in (d / 'slides').glob('*.html')}
        order = [i for i in deck.get('order', []) if i in files] + sorted(set(files) - set(deck.get('order', [])))
        parts = []
        for sid in order:
            r = render_slide(files[sid].read_text(encoding='utf-8'), blobs, lambda msg, sid=sid: print(f'  ! {slug}/{sid}: {msg}'))
            if r:
                parts.append(r)
        fonts, faces = fonts_html(deck, blobs)
        css = (d / 'deck.css').read_text(encoding='utf-8') if (d / 'deck.css').exists() else ''
        css = re.sub(r'/_blob/([0-9a-f]{32})', lambda mm: blobs.get(mm.group(1), mm.group(0)), css)
        title = m['title_en'] if m.get('lang') == 'en' else m['title']
        desc = (m.get('event_en') if m.get('lang') == 'en' else m.get('event')) or ''
        layout = deck.get('layout', '')
        layout_attr = f' data-layout="{html.escape(layout)}"' if layout else ''
        accent = deck.get('preziAccent', '')
        accent_attr = f' style="--ds-accent:{html.escape(accent)}"' if accent else ''
        kinetic = ' ds-kinetic' if deck.get('kinetic') else ''
        page = PAGE.format(lang=m.get('lang', 'tr'), title=html.escape(title), desc=html.escape(desc), slug=slug,
                           fonts=fonts, faces=faces, css=css, inline='' if 'format' in deck else ' ds-inline',
                           kinetic=kinetic, layout_attr=layout_attr, accent_attr=accent_attr,
                           slides='\n'.join(parts))
        out = PUB / slug
        out.mkdir(parents=True, exist_ok=True)
        (out / 'index.html').write_text(page, encoding='utf-8')
        entry['slides'] = len(parts)
        public.append(entry)
        print(f'{slug}: {len(parts)} slayt, {len(page) // 1024} KB')
    OUT_JSON.write_text(json.dumps(public, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f'{len(public)} sunum → {OUT_JSON.relative_to(ROOT)}')


# ---------------------------------------------------------------- covers
def covers(only):
    port = 8765
    server = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '-d', str(ROOT / 'public')],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    tmp = ROOT / '.cover-tmp.png'
    try:
        time.sleep(1)
        for m in load_meta():
            slug = m['slug']
            if only and slug not in only:
                continue
            web = m.get('kind') == 'web'
            url = f'http://127.0.0.1:{port}/sunumlar/{slug}/' + ('' if web else f"?still=1#{m.get('cover_slide', 1)}")
            subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
                            '--window-size=1920,1080', f'--virtual-time-budget={6000 if web else 2500}',
                            f'--screenshot={tmp}', url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=90)
            dest = PUB / slug / 'cover.jpg'
            subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '78', '--resampleWidth', '1200',
                            str(tmp), '--out', str(dest)], stdout=subprocess.DEVNULL, check=True)
            print('kapak', slug)
    finally:
        server.terminate()
        tmp.unlink(missing_ok=True)


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'build'
    if cmd == 'import':
        import_all(Path(sys.argv[2]))
    elif cmd == 'build':
        build()
    elif cmd == 'covers':
        covers(set(sys.argv[2:]))
    else:
        print(__doc__)
