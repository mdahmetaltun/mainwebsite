import json
import os

EMB_NAMES = [
    "cover", "zoom", "chain", "safety",
    "optics", "cad", "sim", "arch", "dashboard", "workbench",
]
EMB = {k: open(f"emb/{k}.html", encoding="utf-8").read() for k in EMB_NAMES}

ORDER = [
    "cover", "sorun", "zoom", "fikir",
    "cihaz", "zincir", "parcalar", "optik",
    "cizimler", "doz", "guvenlik",
    "simulasyon", "mimari", "panel",
    "enerji", "dogrulama", "canli", "kapanis",
]
N = len(ORDER)


def bg(a="#6A5CFF", b="#19E3C8", cx=1560, cy=260):
    return (
        f'<svg data-alt="decorative" width="1920" height="1080" viewBox="0 0 1920 1080" '
        f'style="position:absolute;left:0;top:0;width:1920px;height:1080px;pointer-events:none">'
        f'<style>.sc{{animation:sc 11s linear infinite}}@keyframes sc{{from{{transform:translateY(-90px)}}to{{transform:translateY(1120px)}}}}'
        f'.tw{{animation:tw 6s ease-in-out infinite alternate}}@keyframes tw{{from{{opacity:.18}}to{{opacity:.65}}}}</style>'
        f'<defs>'
        f'<radialGradient id="g1" cx="{cx}" cy="{cy}" r="980" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{a}" stop-opacity=".34"/><stop offset="1" stop-color="#0B1026" stop-opacity="0"/></radialGradient>'
        f'<radialGradient id="g2" cx="140" cy="1020" r="880" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{b}" stop-opacity=".20"/><stop offset="1" stop-color="#0B1026" stop-opacity="0"/></radialGradient>'
        f'<pattern id="dp" width="44" height="44" patternUnits="userSpaceOnUse">'
        f'<circle cx="1.5" cy="1.5" r="1.2" fill="#B4BCEA" fill-opacity=".11"/></pattern>'
        f'<linearGradient id="sl" x1="0" x2="0" y1="0" y2="1">'
        f'<stop offset="0" stop-color="#19E3C8" stop-opacity="0"/><stop offset="1" stop-color="#19E3C8" stop-opacity=".07"/></linearGradient>'
        f'</defs>'
        f'<rect width="1920" height="1080" fill="url(#g1)"/>'
        f'<rect width="1920" height="1080" fill="url(#g2)"/>'
        f'<rect width="1920" height="1080" fill="url(#dp)"/>'
        f'<g class="sc"><rect y="-60" width="1920" height="60" fill="url(#sl)"/>'
        f'<rect y="0" width="1920" height="1.5" fill="#19E3C8" fill-opacity=".16"/></g>'
        f'<g class="tw"><circle cx="{cx}" cy="{cy}" r="180" fill="none" stroke="{a}" stroke-opacity=".20" stroke-width="1.5"/>'
        f'<circle cx="{cx}" cy="{cy}" r="300" fill="none" stroke="{a}" stroke-opacity=".11" stroke-width="1.5"/></g>'
        f'</svg>'
    )


def prog(i):
    w = round(1920 * (i + 1) / N)
    return (
        f'<svg data-alt="decorative" width="1920" height="6" viewBox="0 0 1920 6" '
        f'style="position:absolute;left:0;top:0;width:1920px;height:6px;pointer-events:none">'
        f'<defs><linearGradient id="pg" x1="0" x2="1">'
        f'<stop offset="0" stop-color="#19E3C8"/><stop offset=".5" stop-color="#6A5CFF"/><stop offset="1" stop-color="#FF4F6D"/>'
        f'</linearGradient></defs>'
        f'<rect width="1920" height="6" fill="#FFFFFF" fill-opacity=".06"/>'
        f'<rect width="{w}" height="6" fill="url(#pg)"/></svg>'
    )


FOOT = '<div class="foot">KENELAZER · OTONOM OPTİK KENE MÜCADELESİ</div><div class="pg"></div>'


def emb(k, l, t, w, h):
    return f'<x-embed style="position:absolute;left:{l}px;top:{t}px;width:{w}px;height:{h}px">{EMB[k]}</x-embed>'


def sec(sid, body, notes, tr="fade", style="", extra=""):
    ts = f' data-transition-style="{extra}"' if extra else ""
    st = f' style="{style}"' if style else ""
    return f'<section id="{sid}" lang="tr" data-transition="{tr}"{ts}{st}>\n{body}\n<aside>{notes}</aside>\n</section>\n'


S = {}

# 1. COVER
S["cover"] = sec(
    "cover",
    bg(cx=1420, cy=540)
    + prog(0)
    + emb("cover", 1044, 154, 756, 756)
    + """
<p class="eb r" style="position:absolute;left:120px;top:148px;width:860px;--i:0">KENELER LAZER PROJESİ · 2026</p>
<h1 class="r" style="position:absolute;left:120px;top:216px;width:900px;font-size:132px;--i:1">Keneyi gör.</h1>
<h1 class="r teal" style="position:absolute;left:120px;top:358px;width:900px;font-size:132px;--i:2">Tanı.</h1>
<h1 class="r coral" style="position:absolute;left:120px;top:500px;width:900px;font-size:132px;--i:3">Vur.</h1>
<div class="grow" style="position:absolute;left:120px;top:672px;width:340px;height:6px;border-radius:4px;background:linear-gradient(90deg,#19E3C8,#6A5CFF,#FF4F6D);--i:4"></div>
<p class="lead r" style="position:absolute;left:120px;top:712px;width:860px;--i:5"><b style="color:#FFFFFF">KeneLazer:</b> toprağa sabitlenen, çift kamera ve yapay zekâ ile keneyi doğrulayan ve yalnızca keneye 445 nm lazer darbesi gönderen otonom saha cihazı.</p>
<div class="r" style="position:absolute;left:120px;top:866px;width:860px;display:flex;gap:20px;align-items:center;--i:6">
  <div style="width:5px;height:60px;background:linear-gradient(180deg,#19E3C8,#FF4F6D);border-radius:3px"></div>
  <div>
    <p style="font-size:27px;font-weight:700;color:#FFFFFF">Prof. Dr. Ahmet Altun</p>
    <p style="font-size:22px;color:#A8B2E4">Sivas Cumhuriyet Üniversitesi · Bilimsel &amp; Mühendislik Sunumu</p>
  </div>
</div>""",
    "Açılış. Sağdaki canlı optik tarayıcı cihazın gözü: 0,70 × 0,70 m mat örtü taranıyor, kene bulununca eş eksenli nişan alınıyor ve 445 nm lazer yalnızca keneye gidiyor; böceğe ve örümceğe ateş yok.",
    extra="zoom",
)

# 2. SORUN (High-precision scientific anatomical blueprint SVG)
S["sorun"] = sec(
    "sorun",
    bg("#FF4F6D", "#6A5CFF", 1480, 420)
    + prog(1)
    + """
<svg data-alt="decorative" width="700" height="620" viewBox="0 0 700 620" style="position:absolute;left:1100px;top:110px;width:700px;height:620px;pointer-events:none">
  <defs>
    <radialGradient id="tickGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FF4F6D" stop-opacity=".22"/>
      <stop offset="100%" stop-color="#0B1026" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="350" cy="310" r="285" fill="url(#tickGlow)"/>
  <circle cx="350" cy="310" r="245" fill="none" stroke="rgba(143,132,255,0.22)" stroke-width="1.5" stroke-dasharray="6 8"/>
  <circle cx="350" cy="310" r="185" fill="none" stroke="rgba(255,79,109,0.26)" stroke-width="1.5"/>
  <line x1="70" y1="310" x2="630" y2="310" stroke="rgba(25,227,200,0.16)" stroke-dasharray="4 6"/>
  <line x1="350" y1="40" x2="350" y2="580" stroke="rgba(25,227,200,0.16)" stroke-dasharray="4 6"/>
  <!-- Anatomical Ixodidae blueprint -->
  <g transform="translate(350,315) scale(1.15)" fill="none" stroke="#FF6B85" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
    <!-- 4 pairs of articulated legs -->
    <path d="M58 -52 L115 -105 L162 -136 M66 -12 L134 -34 L184 -42 M66 28 L138 38 L186 64 M56 68 L116 112 L152 158"/>
    <path d="M-58 -52 L-115 -105 L-162 -136 M-66 -12 L-134 -34 L-184 -42 M-66 28 L-138 38 L-186 64 M-56 68 L-116 112 L-152 158"/>
    <!-- Idiosoma -->
    <ellipse cx="0" cy="24" rx="76" ry="108" fill="rgba(255,79,109,0.10)"/>
    <!-- Scutum -->
    <ellipse cx="0" cy="-42" rx="52" ry="48" fill="rgba(143,132,255,0.16)" stroke="#A99FFF"/>
    <!-- Capitulum / Hypostome -->
    <ellipse cx="0" cy="-118" rx="19" ry="26" fill="rgba(25,227,200,0.14)" stroke="#19E3C8"/>
    <!-- Festoons -->
    <path d="M-40 112 Q0 128 40 112" stroke-dasharray="6 6" stroke="#FFB627" stroke-width="2"/>
  </g>
  <!-- Scientific scale bar & annotations -->
  <g font-family="IBM Plex Mono, monospace" font-size="15">
    <text x="505" y="138" fill="#19E3C8">KAPİTULUM</text>
    <line x1="378" y1="180" x2="496" y2="134" stroke="rgba(25,227,200,0.5)"/>
    <text x="505" y="236" fill="#A99FFF">SCUTUM</text>
    <line x1="412" y1="266" x2="496" y2="232" stroke="rgba(169,159,255,0.5)"/>
    <text x="505" y="458" fill="#FFB627">8 EKLEMLİ BACAK</text>
    <line x1="452" y1="422" x2="498" y2="452" stroke="rgba(255,182,39,0.5)"/>
    <!-- Scale bar 1-6 mm -->
    <path d="M265 568 L265 578 L435 578 L435 568" fill="none" stroke="#F2F4FF" stroke-width="2.2"/>
    <text x="350" y="602" text-anchor="middle" fill="#B4BCEA">1,5 – 6,0 mm (Ixodidae)</text>
  </g>
</svg>
<p class="eb r" style="position:absolute;left:120px;top:148px;width:800px;--i:0">SORUN</p>
<h1 class="r" style="position:absolute;left:120px;top:208px;width:960px;--i:1">Kene görünmez.</h1>
<h1 class="r coral" style="position:absolute;left:120px;top:334px;width:960px;--i:2">Ama oradadır.</h1>
<p class="lead r" style="position:absolute;left:120px;top:492px;width:920px;--i:3">Otun ucunda konak bekler, geçen insana ya da hayvana tutunur. Türkiye’de Kırım-Kongo kanamalı ateşi (KKKA) bu yolla bulaşır.</p>
<div style="position:absolute;left:120px;top:692px;width:1680px;display:flex;gap:24px">
  <div class="card r" style="flex:1;border-top:3px solid #FF4F6D;--i:4"><p class="mono coral" style="font-size:17px;margin-bottom:8px">01 · EKOLOJİK MALİYET</p><h3 style="color:#FFFFFF">İlaç seçici değil</h3><p class="body" style="margin-top:10px;font-size:24px">Kimyasal ilaçlama keneyle birlikte polinatör ve yararlı böcekleri de etkiler.</p></div>
  <div class="card r" style="flex:1;border-top:3px solid #FFB627;--i:5"><p class="mono amber" style="font-size:17px;margin-bottom:8px">02 · VERİ EKSİKLİĞİ</p><h3 style="color:#FFFFFF">Yeri bilinmez</h3><p class="body" style="margin-top:10px;font-size:24px">Hangi çayırda, hangi saatte kaç kene aktif olduğunu sürekli ölçen yöntem yok.</p></div>
  <div class="card r" style="flex:1;border-top:3px solid #19E3C8;--i:6"><p class="mono teal" style="font-size:17px;margin-bottom:8px">03 · SAHA ZORLUĞU</p><h3 style="color:#FFFFFF">Emek pahalı</h3><p class="body" style="margin-top:10px;font-size:24px">Geleneksel bez sürükleme (flagging) anlık örnek verir, sahada 7/24 kalamaz.</p></div>
</div>"""
    + FOOT,
    "Sorun. Kene küçük ve görünmez; ilaçlama seçici değil; nerede kaç kene olduğunu sürekli ölçen bir yöntem yok. Sayı vermiyoruz; yerel vaka verisi eklenecekse kaynağıyla eklenmeli.",
)

# 3. ZOOM
S["zoom"] = sec(
    "zoom",
    bg("#19E3C8", "#6A5CFF", 1600, 200)
    + prog(2)
    + """
<p class="eb r" style="position:absolute;left:120px;top:116px;width:1000px;--i:0">ÇİFT ÖLÇEKLİ OPTİK MİMARİ</p>
<h2 class="r" style="position:absolute;left:120px;top:164px;width:1600px;--i:1">Çayırdan keneye dört kademede yakınlaşın</h2>"""
    + emb("zoom", 120, 272, 1680, 648)
    + FOOT,
    "Yakınlaşma: önce çayır, sonra 0,7 metrelik mat örtü, sonra geniş kameranın (0,152 mm/px) gördüğü aday, en sonda yakın kameranın (0,031 mm/px) keskin görüntüsü. Sol sütunda ölçek adım adım ilerler.",
    extra="zoom",
)

# 4. FİKİR (Clean visual flow pipeline)
S["fikir"] = sec(
    "fikir",
    """<div style="position:absolute;left:0;top:0;width:1920px;height:1080px;background:radial-gradient(circle at 18% 20%, #2b2288 0%, #141942 48%, #0b1026 100%)"></div>"""
    + bg("#6A5CFF", "#FF4F6D", 1650, 820)
    + prog(3)
    + """
<p class="eb r" style="position:absolute;left:120px;top:136px;width:900px;--i:0">TEMEL YAKLAŞIM</p>
<h2 class="r" style="position:absolute;left:120px;top:186px;width:1600px;--i:1">Üç aşamalı seçici müdahale zinciri</h2>
<!-- Animated SVG flow connectors behind cards -->
<svg width="1680" height="120" viewBox="0 0 1680 120" style="position:absolute;left:120px;top:465px;pointer-events:none">
  <style>.af{stroke-dasharray:10 8;animation:afd 1.1s linear infinite}@keyframes afd{to{stroke-dashoffset:-36}}</style>
  <line x1="510" y1="60" x2="585" y2="60" stroke="#19E3C8" stroke-width="4" class="af"/>
  <polygon points="585,50 603,60 585,70" fill="#19E3C8"/>
  <line x1="1095" y1="60" x2="1170" y2="60" stroke="#FF4F6D" stroke-width="4" class="af"/>
  <polygon points="1170,50 1188,60 1170,70" fill="#FF4F6D"/>
</svg>
<div style="position:absolute;left:120px;top:310px;width:1680px;display:flex;gap:80px">
  <div class="card pop" style="flex:1;padding:42px;border-top:4px solid #19E3C8;--i:1">
    <p class="mono teal" style="font-size:24px;font-weight:700">01 · ÇEKİM</p>
    <h1 style="font-size:112px;margin-top:12px;color:#FFFFFF">Bekle</h1>
    <p class="body" style="margin-top:24px;font-size:27px;color:#D6DCFF">Kazık üzerinden verilen düşük frekanslı titreşim keneyi 0,7 × 0,7 m’lik mat örtüye çağırır.</p>
    <p class="chip" style="display:inline-block;margin-top:26px">Hipotez · Saha Testi</p>
  </div>
  <div class="card pop" style="flex:1;padding:42px;border-top:4px solid #8F84FF;--i:2">
    <p class="mono vio" style="font-size:24px;font-weight:700">02 · DOĞRULAMA</p>
    <h1 style="font-size:112px;margin-top:12px;color:#C9FFF6">Tanı</h1>
    <p class="body" style="margin-top:24px;font-size:27px;color:#D6DCFF">Geniş kamera adayı bulur; galvo yakın kamerayı yönlendirir ve Hailo-8L NPU 25 ms’de sınıflar.</p>
    <p class="chip v" style="display:inline-block;margin-top:26px">0,031 mm/px · 68 ms</p>
  </div>
  <div class="card pop" style="flex:1;padding:42px;border-top:4px solid #FF4F6D;--i:3">
    <p class="mono coral" style="font-size:24px;font-weight:700">03 · MÜDAHALE</p>
    <h1 style="font-size:112px;margin-top:12px;color:#FFB6C4">Vur</h1>
    <p class="body" style="margin-top:24px;font-size:27px;color:#D6DCFF">RP2040 güvenlik kartı onay verirse 445 nm 2 W lazer yalnızca keneye 50 ms’lik darbe gönderir.</p>
    <p class="chip c" style="display:inline-block;margin-top:26px">Yalnızca Kene · 0 Kimyasal</p>
  </div>
</div>
<p class="r mono" style="position:absolute;left:120px;top:886px;width:1680px;font-size:24px;color:#19E3C8;--i:5">→ Böcek, örümcek, yaprak ya da 24 GHz radar menzilinde bir canlı varsa ateş kesinlikle engellenir.</p>"""
    + FOOT,
    "Fikrin tamamı üç fiil: bekle, tanı, vur. Çekim yalnız titreşimle; bu bir hipotez ve sahada test edilecek.",
    extra="fade circle",
)

# 5. CİHAZ (High-Resolution Photorealistic Field Render!)
S["cihaz"] = sec(
    "cihaz",
    """<div style="position:absolute;left:0;top:0;width:1920px;height:1080px;overflow:hidden">
  <img class="kb" src="/gorseller/hd-model-genel.jpg" alt="KeneLazer saha cihazının fotogerçekçi görseli" style="width:1920px;height:1080px;object-fit:cover;object-position:32% 50%">
</div>
<div style="position:absolute;left:1020px;top:0;width:900px;height:1080px;background:linear-gradient(90deg,rgba(11,16,38,0) 0%,rgba(11,16,38,0.88) 28%,#0B1026 82%)"></div>
<div style="position:absolute;left:0;top:820px;width:1920px;height:260px;background:linear-gradient(180deg,rgba(11,16,38,0) 0%,rgba(11,16,38,0.85) 100%)"></div>"""
    + prog(4)
    + """
<p class="eb r" style="position:absolute;left:1210px;top:138px;width:600px;--i:1">SAHA CİHAZI</p>
<h2 class="r" style="position:absolute;left:1210px;top:188px;width:600px;--i:2">Bir kazık, bir kol, bir optik kafa</h2>
<div class="card r" style="position:absolute;left:1210px;top:388px;width:600px;display:flex;flex-direction:column;gap:20px;padding:30px 34px;--i:3">
  <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid rgba(255,255,255,.12);padding-bottom:15px"><p style="font-size:24px;color:#B4BCEA">Optik kafa yüksekliği</p><p class="mono" style="font-size:26px;font-weight:700;color:#19E3C8">1,0 m (IP65)</p></div>
  <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid rgba(255,255,255,.12);padding-bottom:15px"><p style="font-size:24px;color:#B4BCEA">Hedef mat alanı</p><p class="mono" style="font-size:26px;font-weight:700;color:#19E3C8">0,70 × 0,70 m</p></div>
  <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid rgba(255,255,255,.12);padding-bottom:15px"><p style="font-size:24px;color:#B4BCEA">Lazer kaynağı</p><p class="mono" style="font-size:26px;font-weight:700;color:#FF7A92">445 nm · 2 W</p></div>
  <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid rgba(255,255,255,.12);padding-bottom:15px"><p style="font-size:24px;color:#B4BCEA">Yapay zekâ birimi</p><p class="mono" style="font-size:26px;font-weight:700;color:#A99FFF">Pi 5 + Hailo-8L</p></div>
  <div style="display:flex;justify-content:space-between;align-items:baseline"><p style="font-size:24px;color:#B4BCEA">Şebekesiz enerji</p><p class="mono" style="font-size:26px;font-weight:700;color:#FFD166">80 W + 30 Ah</p></div>
</div>
<div class="foot" style="left:120px;width:900px;color:#DCE2FF">KENELAZER · Ø40 mm ALÜMİNYUM KAZIK · 400 mm KOL</div><div class="pg"></div>""",
    "Cihazın kendisi. Alüminyum kazık toprağa çakılır, 400 mm kolun ucundaki IP65 optik kafa 1 metre yükseklikten 70×70 cm mat örtüye bakar.",
    extra="zoom",
)

# 6. ZİNCİR (Scientific Hardware Timing Analyzer)
S["zincir"] = sec(
    "zincir",
    bg("#FFB627", "#6A5CFF", 1650, 180)
    + prog(5)
    + """
<p class="eb r" style="position:absolute;left:120px;top:114px;width:1000px;--i:0">GERÇEK ZAMANLI KARAR ZİNCİRİ</p>
<h2 class="r" style="position:absolute;left:120px;top:162px;width:1600px;--i:1">Adaydan atışa yalnızca <span class="amber">68 milisaniye</span></h2>"""
    + emb("chain", 120, 274, 1680, 540)
    + """
<p class="body r" style="position:absolute;left:120px;top:848px;width:1680px;font-size:24px;--i:3">Galvo yakın kamerayı adaya çevirir (10 ms), HQ kare alınır (33 ms), Hailo-8L NPU sınıflar (25 ms). Karar keneyse RP2040 onay verir; darbe 74HC221 monostabil ile donanımda 50 ms ile fiziksel olarak kesilir.</p>"""
    + FOOT,
    "Zaman çizelgesi 28 kat yavaşlatıldı. Üç adım karar süresini verir: 10 + 33 + 25 = 68 ms. Ardından 50 ms lazer darbesi. Kene 68 ms içinde yarım milimetreden az hareket eder.",
)

# 7. PARÇALAR (High-Res Studio Exploded CAD Render + Crisp Vector Callout Pins!)
S["parcalar"] = sec(
    "parcalar",
    bg("#6A5CFF", "#19E3C8", 1180, 540)
    + prog(6)
    + """
<!-- High-res studio exploded CAD render seamlessly blended -->
<div style="position:absolute;left:640px;top:36px;width:1180px;height:960px;border-radius:28px;overflow:hidden;border:1px solid rgba(143,132,255,0.28);background:#151a2e">
  <img class="kb" src="/gorseller/hd-model-parcalar.jpg" alt="KeneLazer optik kafa patlatılmış 3B mühendislik görünümü" style="width:100%;height:100%;object-fit:contain;background:#151a2e">
  <!-- Crisp Vector Callout Overlay (infinite resolution SVG!) -->
  <svg viewBox="0 0 1180 960" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none" font-family="IBM Plex Mono, monospace">
    <defs>
      <filter id="sh"><feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000" flood-opacity="0.65"/></filter>
    </defs>
    <!-- Right-side callouts -->
    <g stroke="#19E3C8" stroke-width="1.8">
      <polyline points="620,130 820,130" fill="none"/><circle cx="620" cy="130" r="5" fill="#19E3C8"/>
      <polyline points="685,195 820,220" fill="none" stroke="#FFB627"/><circle cx="685" cy="195" r="5" fill="#FFB627"/>
      <polyline points="622,315 820,315" fill="none"/><circle cx="622" cy="315" r="5" fill="#19E3C8"/>
      <polyline points="612,445 820,425" fill="none" stroke="#8F84FF"/><circle cx="612" cy="445" r="5" fill="#8F84FF"/>
      <polyline points="790,545 840,545" fill="none" stroke="#FFB627"/><circle cx="790" cy="545" r="5" fill="#FFB627"/>
      <polyline points="785,685 840,685" fill="none" stroke="#FFB627"/><circle cx="785" cy="685" r="5" fill="#FFB627"/>
      <polyline points="635,845 820,825" fill="none" stroke="#FF4F6D"/><circle cx="635" cy="845" r="5" fill="#FF4F6D"/>
    </g>
    <!-- Left-side callouts -->
    <g stroke="#8F84FF" stroke-width="1.8">
      <polyline points="385,540 270,480" fill="none"/><circle cx="385" cy="540" r="5" fill="#8F84FF"/>
      <polyline points="520,545 270,600" fill="none" stroke="#FF4F6D"/><circle cx="520" cy="545" r="5" fill="#FF4F6D"/>
      <polyline points="565,645 270,715" fill="none" stroke="#FF4F6D"/><circle cx="565" cy="645" r="5" fill="#FF4F6D"/>
      <polyline points="485,785 270,835" fill="none" stroke="#19E3C8"/><circle cx="485" cy="785" r="5" fill="#19E3C8"/>
    </g>

    <!-- Right callout cards -->
    <g filter="url(#sh)">
      <rect x="824" y="102" width="320" height="54" rx="10" fill="rgba(12,18,44,0.92)" stroke="#19E3C8"/><text x="840" y="126" fill="#fff" font-size="16" font-weight="700" font-family="IBM Plex Sans">Güneş Paneli 80 W</text><text x="840" y="145" fill="#19E3C8" font-size="13">15° eğik · monokristal</text>
      <rect x="824" y="194" width="320" height="54" rx="10" fill="rgba(12,18,44,0.92)" stroke="#FFB627"/><text x="840" y="218" fill="#fff" font-size="16" font-weight="700" font-family="IBM Plex Sans">Durum Işığı</text><text x="840" y="237" fill="#FFB627" font-size="13">turuncu silahlı · kırmızı ateş</text>
      <rect x="824" y="288" width="320" height="54" rx="10" fill="rgba(12,18,44,0.92)" stroke="#19E3C8"/><text x="840" y="312" fill="#fff" font-size="16" font-weight="700" font-family="IBM Plex Sans">Yakın Kamera (HQ)</text><text x="840" y="331" fill="#19E3C8" font-size="13">50 mm lens · 0,031 mm/px</text>
      <rect x="824" y="398" width="320" height="54" rx="10" fill="rgba(12,18,44,0.92)" stroke="#8F84FF"/><text x="840" y="422" fill="#fff" font-size="16" font-weight="700" font-family="IBM Plex Sans">Dikroik Ayna (45°)</text><text x="840" y="441" fill="#A99FFF" font-size="13">445 nm yansır · eş eksen</text>
      <rect x="844" y="518" width="300" height="54" rx="10" fill="rgba(12,18,44,0.92)" stroke="#FFB627"/><text x="860" y="542" fill="#fff" font-size="16" font-weight="700" font-family="IBM Plex Sans">RP2040 + PIR (AM312)</text><text x="860" y="561" fill="#FFB627" font-size="13">tek ateş yetkilisi + hareket</text>
      <rect x="844" y="658" width="300" height="54" rx="10" fill="rgba(12,18,44,0.92)" stroke="#FFB627"/><text x="860" y="682" fill="#fff" font-size="16" font-weight="700" font-family="IBM Plex Sans">24 GHz Radar (LD2410C)</text><text x="860" y="701" fill="#FFB627" font-size="13">canlı algılayınca 60 s kilit</text>
      <rect x="824" y="798" width="320" height="54" rx="10" fill="rgba(12,18,44,0.92)" stroke="#FF4F6D"/><text x="840" y="822" fill="#fff" font-size="16" font-weight="700" font-family="IBM Plex Sans">27° Mekanik Diyafram</text><text x="840" y="841" fill="#FF8AA0" font-size="13">siyah eloksal · ışın zarfı</text>
    </g>

    <!-- Left callout cards -->
    <g filter="url(#sh)">
      <rect x="20" y="452" width="248" height="54" rx="10" fill="rgba(12,18,44,0.92)" stroke="#8F84FF"/><text x="34" y="476" fill="#fff" font-size="15.5" font-weight="700" font-family="IBM Plex Sans">Pi 5 + Hailo-8L NPU</text><text x="34" y="495" fill="#A99FFF" font-size="12.5">25 ms CNN sınıflama</text>
      <rect x="20" y="572" width="248" height="54" rx="10" fill="rgba(12,18,44,0.92)" stroke="#FF4F6D"/><text x="34" y="596" fill="#fff" font-size="15.5" font-weight="700" font-family="IBM Plex Sans">445 nm 2 W Lazer</text><text x="34" y="615" fill="#FF8AA0" font-size="12.5">bakır soğutucu · Sınıf 4</text>
      <rect x="20" y="688" width="248" height="54" rx="10" fill="rgba(12,18,44,0.92)" stroke="#FF4F6D"/><text x="34" y="712" fill="#fff" font-size="15.5" font-weight="700" font-family="IBM Plex Sans">Galvo X/Y Tarayıcı</text><text x="34" y="731" fill="#FF8AA0" font-size="12.5">±19,3° · 10 ms oturma</text>
      <rect x="20" y="808" width="248" height="54" rx="10" fill="rgba(12,18,44,0.92)" stroke="#19E3C8"/><text x="34" y="832" fill="#fff" font-size="15.5" font-weight="700" font-family="IBM Plex Sans">Geniş Kamera (CM3)</text><text x="34" y="851" fill="#19E3C8" font-size="12.5">tüm mat · 0,152 mm/px</text>
    </g>
  </svg>
</div>

<p class="eb r" style="position:absolute;left:120px;top:140px;width:460px;--i:0">ALT SİSTEMLER</p>
<h2 class="r" style="position:absolute;left:120px;top:190px;width:480px;font-size:58px;--i:1">Optik kafanın içi</h2>
<p class="body r" style="position:absolute;left:120px;top:350px;width:470px;font-size:24px;--i:2">Tüm optik, yapay zekâ ve güvenlik donanımı 220 × 160 × 110 mm IP65 gövde içinde modüler katmanlarda toplanır.</p>
<div style="position:absolute;left:120px;top:492px;width:470px;display:flex;flex-direction:column;gap:22px">
  <div class="card r" style="padding:20px 26px;border-left:5px solid #19E3C8;--i:3"><h3 class="teal" style="font-size:26px">Görme</h3><p class="body" style="font-size:22px;margin-top:6px">Geniş CM3, yakın HQ+50 mm ve 45° dikroik ayna</p></div>
  <div class="card r" style="padding:20px 26px;border-left:5px solid #FF4F6D;--i:4"><h3 class="coral" style="font-size:26px">Vurma</h3><p class="body" style="font-size:22px;margin-top:6px">445 nm 2 W diyot, galvo X/Y ve 27° mekanik diyafram</p></div>
  <div class="card r" style="padding:20px 26px;border-left:5px solid #FFB627;--i:5"><h3 class="amber" style="font-size:26px">Koruma</h3><p class="body" style="font-size:22px;margin-top:6px">24 GHz radar, PIR, RP2040 güvenlik kartı ve durum ışığı</p></div>
</div>"""
    + FOOT,
    "Parçalara ayrılmış görünüm. Üç ana grup: görme, vurma, koruma. Tüm bileşenler yüksek çözünürlüklü patlatılmış CAD görünümü üzerinde vektörel olarak etiketlendi.",
    extra="zoom",
)

# 8. OPTİK (Live Animated Coaxial Ray-Tracing Cross-Section!)
S["optik"] = sec(
    "optik",
    bg("#6A5CFF", "#19E3C8", 1400, 500)
    + prog(7)
    + emb("optics", 856, 134, 944, 780)
    + """
<p class="eb r" style="position:absolute;left:120px;top:140px;width:680px;--i:0">EŞ EKSENLİ OPTİK</p>
<h2 class="r" style="position:absolute;left:120px;top:190px;width:700px;font-size:56px;--i:1">Kamera nereye bakıyorsa lazer oraya gider</h2>
<div style="position:absolute;left:120px;top:420px;width:690px;display:flex;flex-direction:column;gap:22px">
  <div class="card r" style="padding:24px 30px;border-left:4px solid #8F84FF;--i:2">
    <h3 class="vio" style="font-size:27px">Sıfır paralaks (Koaksiyel yol)</h3>
    <p class="body" style="font-size:23px;margin-top:8px">45° dikroik ayna 445 nm lazeri aşağı yansıtırken, hedeften dönen görünür ışığı doğrudan HQ + 50 mm kameraya geçirir.</p>
  </div>
  <div class="card r" style="padding:24px 30px;border-left:4px solid #19E3C8;--i:3">
    <h3 class="teal" style="font-size:27px">Çift katmanlı açı sınırı</h3>
    <p class="body" style="font-size:23px;margin-top:8px">Yazılım ±19,3° (mat kenarı) ile sınırlar; siyah eloksal diyafram ışını mekanik olarak 27° konide hapseder.</p>
  </div>
  <div class="card r" style="padding:24px 30px;border-left:4px solid #FFB627;--i:4">
    <h3 class="amber" style="font-size:27px">Kapalı IP65 optik gövde</h3>
    <p class="body" style="font-size:23px;margin-top:8px">220 × 160 × 110 mm sızdırmaz muhafaza; lazer enerjisi yalnızca alt diyafram açıklığından çıkabilir.</p>
  </div>
</div>"""
    + FOOT,
    "Canlı eş eksenli ışın izleme kesiti: mavi 445 nm lazer ışını dikroik aynadan yansıyıp galvodan hedefe giderken, camgöbeği kesikli görünür ışık aynı eksenden geri çıkıp aynanın içinden kameraya ulaşır.",
)

# 9. ÇİZİMLER (Interactive 4-Sheet Crisp Vector CAD Blueprint Viewer!)
S["cizimler"] = sec(
    "cizimler",
    bg("#19E3C8", "#FF4F6D", 300, 200)
    + prog(8)
    + """
<p class="eb r" style="position:absolute;left:120px;top:128px;width:480px;--i:0">TEKNİK ÇİZİMLER</p>
<h2 class="r" style="position:absolute;left:120px;top:178px;width:480px;font-size:54px;--i:1">Dört pafta, milimetre ölçülü</h2>
<p class="body r" style="position:absolute;left:120px;top:410px;width:460px;font-size:24px;--i:2">Tüm teknik paftalar vektörel olarak üretildi; sağdaki sekmelerden dört mühendislik levhası arasında doğrudan geçiş yapabilirsiniz.</p>
<div class="card r" style="position:absolute;left:120px;top:604px;width:460px;padding:24px 28px;--i:3">
  <p class="mono teal" style="font-size:16px;font-weight:700;margin-bottom:10px">DOĞRULANMIŞ ANA ÖLÇÜLER</p>
  <p class="mono" style="font-size:19px;line-height:1.7;color:#DCE2FF">
    • Yükseklik: 1000 mm · Kol: 400 mm<br>
    • Mat: 700 × 700 mm (±19,3°)<br>
    • Diyafram: Ø43,8 → Ø74,3 mm (27°)<br>
    • Emniyet: 8 seri donanım halkası
  </p>
</div>"""
    + emb("cad", 620, 118, 1180, 810)
    + FOOT,
    "Dört etkileşimli vektörel CAD paftası: Genel düzen, Optik kafa kesiti, Işın geometrisi ve Güvenlik zinciri. Sekmelere tıklayarak her paftayı net çözünürlükte gösterebilirsiniz.",
)

# 10. DOZ (Upgraded Scientific Dose-Response & Thermal Model)
rows = [
    ("Larva & Nimf", "0,8 – 1,5 mm", 1, "0,1 J", "3–47 ms", "#19E3C8"),
    ("Ixodes erişkin", "~3,5 mm", 4, "0,4 J", "157 ms", "#8F84FF"),
    ("Dermacentor erişkin", "~4,5 mm", 8, "0,8 J", "≈400 ms", "#FFB627"),
    ("Hyalomma erişkin", "~6,0 mm", 26, "2,6 J", "1,3 s", "#FF4F6D"),
]
dz = ""
for i, (nm, sz, p, j, ms_txt, col) in enumerate(rows):
    w = max(48, round(660 * p / 26))
    dz += (
        f'<div class="card r" style="padding:20px 28px;display:grid;grid-template-columns:300px 1fr 220px;align-items:center;gap:24px;--i:{i+2}">'
        f'<div><p style="font-size:26px;font-weight:700;color:#FFFFFF">{nm}</p><p class="mono" style="font-size:17px;color:#8f9ad1;margin-top:4px">{sz} · {ms_txt}</p></div>'
        f'<div style="background:rgba(255,255,255,0.06);border-radius:12px;height:34px;overflow:hidden;position:relative">'
        f'<div class="grow" style="width:{w}px;max-width:100%;height:100%;border-radius:12px;background:linear-gradient(90deg,{col}aa,{col});--i:{i+1}"></div></div>'
        f'<p class="mono" style="text-align:right;font-size:24px;font-weight:700;color:{col}">{p} darbe · {j}</p>'
        f'</div>'
    )

S["doz"] = sec(
    "doz",
    bg("#FF4F6D", "#6A5CFF", 1700, 300)
    + prog(9)
    + """
<p class="eb r" style="position:absolute;left:120px;top:116px;width:1000px;--i:0">TERMAL LAZER DOZU</p>
<h2 class="r" style="position:absolute;left:120px;top:166px;width:1600px;--i:1">Kene büyüdükçe gerekli darbe artar</h2>
<div style="position:absolute;left:120px;top:290px;width:1180px;display:flex;flex-direction:column;gap:20px">"""
    + dz
    + """</div>
<!-- Right-side scientific thermal curve SVG card -->
<div class="card r" style="position:absolute;left:1336px;top:290px;width:464px;height:524px;padding:28px;display:flex;flex-direction:column;justify-content:space-between;--i:5">
  <div>
    <p class="mono teal" style="font-size:17px;font-weight:700">TERMAL MODEL · 445 nm</p>
    <h3 style="margin-top:8px;font-size:26px">70 °C Ölümcül Isınma</h3>
  </div>
  <svg viewBox="0 0 400 240" style="width:100%;height:240px">
    <defs>
      <linearGradient id="heatFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FF4F6D" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="#FF4F6D" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <!-- Axes -->
    <line x1="42" y1="20" x2="42" y2="200" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>
    <line x1="42" y1="200" x2="386" y2="200" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>
    <!-- 70 C Lethal threshold line -->
    <line x1="42" y1="62" x2="386" y2="62" stroke="#FF4F6D" stroke-width="1.6" stroke-dasharray="6 5"/>
    <text x="382" y="54" text-anchor="end" fill="#FF7A92" font-family="IBM Plex Mono" font-size="13" font-weight="700">70 °C eşik</text>
    <!-- Pulse staircase heating curve -->
    <path d="M42 186 L92 152 L114 158 L164 122 L186 128 L236 92 L258 98 L308 62 L334 62 L378 46" fill="none" stroke="#FFB627" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M42 186 L92 152 L114 158 L164 122 L186 128 L236 92 L258 98 L308 62 L334 62 L378 46 L378 200 L42 200 Z" fill="url(#heatFill)"/>
    <circle cx="308" cy="62" r="6" fill="#FF4F6D"/>
    <text x="36" y="190" text-anchor="end" fill="#8f9ad1" font-family="IBM Plex Mono" font-size="12">25°</text>
    <text x="36" y="66" text-anchor="end" fill="#FF7A92" font-family="IBM Plex Mono" font-size="12">70°</text>
    <text x="214" y="226" text-anchor="middle" fill="#8f9ad1" font-family="IBM Plex Mono" font-size="12.5">50 ms darbeler (2 W · 0,1 J/darbe)</text>
  </svg>
  <div style="border-top:1px solid rgba(255,255,255,0.12);padding-top:16px">
    <p class="mono" style="font-size:17px;color:#DCE2FF;line-height:1.6">
      • Güç: <b class="coral">2,0 W</b> (445 nm)<br>
      • Darbe: <b class="amber">50 ms</b> = 0,10 J<br>
      • Soğurma varsayımı: <b class="teal">%60</b>
    </p>
  </div>
</div>
<p class="body r" style="position:absolute;left:120px;top:852px;width:1680px;font-size:23px;--i:6">Her darbe donanımda 50 ms (0,1 J) ile sınırlıdır. Bu değerler termal ısınma hesabındandır; gerçek öldürme eşiği (min_kill_pulses) laboratuvarda doz-yanıt deneyiyle belirlenecektir.</p>"""
    + FOOT,
    "Doz: enerji = 2 W × 0,05 s × darbe. Larva tek darbe, Hyalomma erişkini 26 darbe. Sağdaki grafik 50 ms darbelerle 70 °C ölümcül eşiğe kademeli ısınmayı gösterir.",
)

# 11. GÜVENLİK (Dual-Rail Interlock Engineering Schematic!)
S["guvenlik"] = sec(
    "guvenlik",
    bg("#19E3C8", "#FF4F6D", 1650, 200)
    + prog(10)
    + """
<p class="eb r" style="position:absolute;left:120px;top:110px;width:1000px;--i:0">SINIF 4 LAZER GÜVENLİK MİMARİSİ</p>
<h2 class="r" style="position:absolute;left:120px;top:158px;width:1600px;--i:1">Sekiz seri donanım halkası, tek ateş yetkilisi</h2>"""
    + emb("safety", 120, 258, 1680, 456)
    + """
<div style="position:absolute;left:120px;top:744px;width:1680px;display:flex;gap:24px">
  <div class="card r" style="flex:1;padding:22px 28px;border-top:3px solid #8F84FF;--i:3"><h3 class="vio" style="font-size:26px">RP2040 karar verir</h3><p class="body" style="font-size:22px;margin-top:6px">Raspberry Pi 5 yalnızca UART isteği gönderir; donanım kilidini aşamaz.</p></div>
  <div class="card r" style="flex:1;padding:22px 28px;border-top:3px solid #FFB627;--i:4"><h3 class="amber" style="font-size:26px">50 ms donanım sınırı</h3><p class="body" style="font-size:22px;margin-top:6px">74HC221 yeniden tetiklenmez monostabil her darbeyi fiziksel olarak keser.</p></div>
  <div class="card r" style="flex:1;padding:22px 28px;border-top:3px solid #FF4F6D;--i:5"><h3 class="coral" style="font-size:26px">Canlı varsa 60 s kilit</h3><p class="body" style="font-size:22px;margin-top:6px">24 GHz radar/PIR algılaması veya 500 ms veri kesintisi ENABLE hattını açar.</p></div>
</div>"""
    + FOOT,
    "Üst hat 8 seri güç halkası, alt hat RP2040 + 74HC221 + sensör kontrol zinciri. Sağ üstteki 'TEST: CANLI YAKLAŞSIN' düğmesiyle canlı radar kilidini anında tetikleyebilirsiniz.",
)

# 12. SİMÜLASYON (Live Interactive Camera & AI Targeting Simulation!)
S["simulasyon"] = sec(
    "simulasyon",
    bg("#6A5CFF", "#19E3C8", 1300, 540)
    + prog(11)
    + """
<p class="eb r" style="position:absolute;left:120px;top:108px;width:1000px;--i:0">CANLI OPTİK &amp; YAPAY ZEKÂ SİMÜLASYONU</p>
<h2 class="r" style="position:absolute;left:120px;top:154px;width:1600px;font-size:54px;--i:1">Cihazın gözünden gerçek zamanlı tespit ve seçici atış</h2>"""
    + emb("sim", 120, 240, 1680, 696)
    + FOOT,
    "Canlı etkileşimli simülasyon. Sol panelde geniş kamera (0,7 m mat), sağ üstte 14 mm yakın kamera kırpıntısı ve sınıf olasılıkları. 'Sürü Gönder' ve 'İnsan Yaklaşsın (Radar)' düğmeleri doğrudan çalışır.",
)

# 13. MİMARİ (Animated Vector System & Data-Flow Diagram!)
S["mimari"] = sec(
    "mimari",
    bg("#19E3C8", "#6A5CFF", 1700, 900)
    + prog(12)
    + """
<p class="eb r" style="position:absolute;left:120px;top:116px;width:1000px;--i:0">DİJİTAL ALTYAPI &amp; VERİ AKIŞI</p>
<h2 class="r" style="position:absolute;left:120px;top:164px;width:1600px;--i:1">Karar sahada, kayıt sunucuda</h2>"""
    + emb("arch", 120, 272, 1260, 594)
    + """
<div style="position:absolute;left:1412px;top:272px;width:388px;display:flex;flex-direction:column;gap:22px">
  <div class="card r" style="padding:26px 28px;border-left:4px solid #19E3C8;--i:3"><p class="mono teal" style="font-size:21px;font-weight:700">01 · İNTERNETSİZ KARAR</p><p class="body" style="font-size:22px;margin-top:8px">Tespit, sınıflama ve 445 nm ateş kararı tamamen cihaz içinde (edge) alınır; bağlantı gerekmez.</p></div>
  <div class="card r" style="padding:26px 28px;border-left:4px solid #FFB627;--i:4"><p class="mono amber" style="font-size:21px;font-weight:700">02 · YEREL KUYRUK</p><p class="body" style="font-size:22px;margin-top:8px">Olaylar ve kırpıntılar yerel SQLite kuyruğunda tutulur; 60 s’de bir en fazla 50 olay gönderilir.</p></div>
  <div class="card r" style="padding:26px 28px;border-left:4px solid #FF4F6D;--i:5"><p class="mono coral" style="font-size:21px;font-weight:700">03 · BELİRTEÇ &amp; TEKİLLİK</p><p class="body" style="font-size:22px;margin-top:8px">HTTPS uçları erişim belirteciyle korunur; olay kimliği (idempotency) aynı kaydın çift sayılmasını önler.</p></div>
</div>"""
    + FOOT,
    "Vektörel ve hareketli veri akış şeması. Sol tarafta internetsiz çalışan saha cihazı, ortada şifreli HTTPS köprüsü, sağda FastAPI sunucusu ve canlı izleme paneli.",
)

# 14. PANEL (Crisp Live Telemetry Dashboard!)
S["panel"] = sec(
    "panel",
    bg("#6A5CFF", "#FF4F6D", 400, 300)
    + prog(13)
    + emb("dashboard", 780, 122, 1020, 796)
    + """
<p class="eb r" style="position:absolute;left:120px;top:140px;width:620px;--i:0">CANLI TELEMETRİ PANELİ</p>
<h2 class="r" style="position:absolute;left:120px;top:190px;width:620px;font-size:56px;--i:1">Her cihazın son 24 saati</h2>
<div style="position:absolute;left:120px;top:404px;width:620px;display:flex;flex-direction:column;gap:22px">
  <div class="card r" style="padding:22px 28px;border-left:4px solid #19E3C8;--i:2"><h3 class="teal" style="font-size:26px">Anlık metrikler</h3><p class="body" style="font-size:22px;margin-top:6px">Öldürülen kene, bırakılan canlı sayısı, toplam lazer darbesi ve akü gerilimi.</p></div>
  <div class="card r" style="padding:22px 28px;border-left:4px solid #FFB627;--i:3"><h3 class="amber" style="font-size:26px">Mekânsal &amp; tür analizi</h3><p class="body" style="font-size:22px;margin-top:6px">0,7 × 0,7 m mat koordinat haritası, saatlik yoğunluk ve cinse göre dağılım.</p></div>
  <div class="card r" style="padding:22px 28px;border-left:4px solid #FF4F6D;--i:4"><h3 class="coral" style="font-size:26px">Güvenli canlı akış</h3><p class="body" style="font-size:22px;margin-top:6px">TLS 1.3 ve erişim belirteciyle 15 saniyede bir otomatik güncellenir.</p></div>
</div>"""
    + FOOT,
    "Canlı telemetri paneli görünümü. Saatlik aktivite grafiği, mat üzerindeki isabet konumları, cinse göre dağılım ve son olay akışı tek ekranda izlenir.",
)

# 15. ENERJİ (KPIs + 24-Hour Solar/Battery SOC Curve + Power Breakdown)
st = [
    ("236", "Wh/gün", "günlük toplam tüketim", "#19E3C8"),
    ("80", "W", "monokristal güneş paneli", "#FFB627"),
    ("30", "Ah", "LiFePO4 akü · 12,8 V (384 Wh)", "#9A8FFF"),
    ("1,5", "gün", "güneşsiz otonom çalışma", "#FF5B78"),
]
sx = ""
for i, (n, u, l, c) in enumerate(st):
    sx += (
        f'<div class="card r" style="flex:1;padding:24px 28px;border-top:4px solid {c};--i:{i+2}">'
        f'<p style="font-family:Sora;font-size:88px;font-weight:800;letter-spacing:-3px;line-height:1;color:{c}">{n}</p>'
        f'<p class="mono" style="font-size:24px;color:#FFFFFF;margin-top:8px">{u}</p>'
        f'<p style="font-size:21px;color:#B4BCEA;margin-top:6px">{l}</p></div>'
    )

S["enerji"] = sec(
    "enerji",
    bg("#FFB627", "#19E3C8", 1600, 200)
    + prog(14)
    + """
<p class="eb r" style="position:absolute;left:120px;top:110px;width:1000px;--i:0">ENERJİ BÜTÇESİ</p>
<h2 class="r" style="position:absolute;left:120px;top:158px;width:1600px;--i:1">Şebekesiz, güneş enerjisiyle sürekli çalışma</h2>
<div style="position:absolute;left:120px;top:270px;width:1680px;display:flex;gap:24px">"""
    + sx
    + """</div>
<!-- Scientific 24h Solar + Battery SOC Curve & Load Breakdown -->
<div class="r" style="position:absolute;left:120px;top:548px;width:1680px;height:366px;display:grid;grid-template-columns:1.38fr 0.62fr;gap:24px;--i:6">
  <div class="card" style="padding:24px 30px;display:flex;flex-direction:column;justify-content:space-between">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <p class="mono teal" style="font-size:18px;font-weight:700">24 SAATLİK GÜNEŞ ÜRETİMİ VE AKÜ DOLULUK PROFİLİ (SİVAS YAZ ORTALAMASI)</p>
      <p class="mono" style="font-size:16px;color:#B4BCEA"><span style="color:#FFB627">■</span> Güneş (W) &nbsp; <span style="color:#19E3C8">━</span> Akü SOC (%)</p>
    </div>
    <svg viewBox="0 0 1040 245" style="width:100%;height:245px">
      <defs>
        <linearGradient id="sunA" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FFB627" stop-opacity="0.48"/>
          <stop offset="100%" stop-color="#FFB627" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <!-- Grid -->
      <g stroke="rgba(255,255,255,0.08)" stroke-width="1">
        <line x1="56" y1="30" x2="1010" y2="30"/><line x1="56" y1="88" x2="1010" y2="88"/>
        <line x1="56" y1="146" x2="1010" y2="146"/><line x1="56" y1="204" x2="1010" y2="204"/>
      </g>
      <!-- Solar bell curve (06:00 -> 20:00) -->
      <path d="M56 204 L280 204 C340 204 395 44 533 36 C670 44 725 204 786 204 L1010 204 Z" fill="url(#sunA)"/>
      <path d="M280 204 C340 204 395 44 533 36 C670 44 725 204 786 204" fill="none" stroke="#FFB627" stroke-width="3"/>
      <!-- LiFePO4 Battery SOC curve (dips overnight to ~62%, recharges to 100% by 14:00) -->
      <path d="M56 82 L290 124 C360 124 440 42 590 36 L750 38 L1010 80" fill="none" stroke="#19E3C8" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="290" cy="124" r="5" fill="#19E3C8"/><text x="290" y="146" text-anchor="middle" fill="#19E3C8" font-family="IBM Plex Mono" font-size="13">Min %62</text>
      <circle cx="590" cy="36" r="5" fill="#19E3C8"/><text x="590" y="24" text-anchor="middle" fill="#19E3C8" font-family="IBM Plex Mono" font-size="13">Tam Dolu %100</text>
      <!-- X axis hours -->
      <g fill="#8f9ad1" font-family="IBM Plex Mono" font-size="14" text-anchor="middle">
        <text x="56" y="232">00:00</text><text x="294" y="232">06:00</text><text x="533" y="232">12:00</text><text x="771" y="232">18:00</text><text x="1004" y="232">24:00</text>
      </g>
      <g fill="#8f9ad1" font-family="IBM Plex Mono" font-size="13" text-anchor="end">
        <text x="48" y="36">100%</text><text x="48" y="94">75%</text><text x="48" y="152">50%</text><text x="48" y="208">0%</text>
      </g>
    </svg>
  </div>

  <div class="card" style="padding:24px 30px;display:flex;flex-direction:column;justify-content:space-between">
    <p class="mono amber" style="font-size:18px;font-weight:700">TÜKETİM DAĞILIMI (≈ 9,8 W ORT.)</p>
    <div style="display:flex;flex-direction:column;gap:18px">
      <div><div style="display:flex;justify-content:space-between;font-size:19px;margin-bottom:6px"><span>Pi 5 + Hailo-8L NPU</span><span class="mono vio">~6,2 W (%63)</span></div><div style="height:12px;background:rgba(255,255,255,0.08);border-radius:99px"><div style="width:63%;height:100%;background:#8F84FF;border-radius:99px"></div></div></div>
      <div><div style="display:flex;justify-content:space-between;font-size:19px;margin-bottom:6px"><span>Kameralar + Radar + RP2040</span><span class="mono teal">~2,9 W (%30)</span></div><div style="height:12px;background:rgba(255,255,255,0.08);border-radius:99px"><div style="width:30%;height:100%;background:#19E3C8;border-radius:99px"></div></div></div>
      <div><div style="display:flex;justify-content:space-between;font-size:19px;margin-bottom:6px"><span>Galvo &amp; Titreşim</span><span class="mono amber">~0,6 W (%6)</span></div><div style="height:12px;background:rgba(255,255,255,0.08);border-radius:99px"><div style="width:8%;height:100%;background:#FFB627;border-radius:99px"></div></div></div>
      <div><div style="display:flex;justify-content:space-between;font-size:19px;margin-bottom:6px"><span>445 nm Lazer (darbe ort.)</span><span class="mono coral">&lt;0,1 W (&lt;%1)</span></div><div style="height:12px;background:rgba(255,255,255,0.08);border-radius:99px"><div style="width:2.5%;height:100%;background:#FF4F6D;border-radius:99px"></div></div></div>
    </div>
    <p class="mono" style="font-size:15px;color:#8f9ad1">Lazer yalnızca 50 ms atış anında enerji harcar.</p>
  </div>
</div>"""
    + FOOT,
    "Enerji bütçesi tasarım dokümanındaki hesaptan. Tüketimin %93’ü sürekli çalışan Pi 5, Hailo-8L, kameralar ve güvenlik sensörlerinden gelir; lazer darbe ortalaması %1’in altındadır.",
)

# 16. DOĞRULAMA
qs = [
    ("01", "Titreşim keneyi mata çekiyor mu?", "Hipotez", "a", "Titreşimli ve titreşimsiz kontrol matlarıyla eş zamanlı karşılaştırmalı saha denemesi."),
    ("02", "Kaç darbe keneyi kesin öldürür?", "Laboratuvar Deneyi", "v", "Ixodes ve Hyalomma evreleri için kontrollü doz-yanıt (min_kill_pulses) deneyi."),
    ("03", "Model Hyalomma ve Rhipicephalus’u tanıyor mu?", "Veri & Eğitim", "c", "Türkiye için kritik bu iki cinsin 0,031 mm/px makro görüntüleriyle yeniden eğitimi."),
    ("04", "Göz ve çevre güvenliği yeterli mi?", "Sınıf 4 Mühendislik", "", "IEC 60825 risk değerlendirmesi, IR kartla 27° koni doğrulaması ve kilit arıza testleri."),
]
qd = ""
for i, (num, q, tag, c, a) in enumerate(qs):
    qd += (
        f'<div class="card r" style="display:flex;flex-direction:column;gap:16px;padding:32px 36px;--i:{i+2}">'
        f'<div style="display:flex;justify-content:space-between;align-items:center">'
        f'<p class="chip {c}">{tag}</p><p class="mono" style="font-size:22px;color:#7480b8">{num}</p></div>'
        f'<h3 style="font-size:32px;color:#FFFFFF">{q}</h3>'
        f'<p class="body" style="font-size:24px">{a}</p></div>'
    )

S["dogrulama"] = sec(
    "dogrulama",
    bg("#FF4F6D", "#FFB627", 1700, 250)
    + prog(15)
    + """
<p class="eb r" style="position:absolute;left:120px;top:120px;width:1000px;--i:0">BİLİMSEL AÇIK SORULAR</p>
<h2 class="r" style="position:absolute;left:120px;top:170px;width:1600px;--i:1">Sahaya çıkmadan önce doğrulanacak dört başlık</h2>
<div style="position:absolute;left:120px;top:310px;width:1680px;display:grid;grid-template-columns:1fr 1fr;gap:26px">"""
    + qd
    + "</div>"
    + FOOT,
    "Dürüst bilimsel eksik listesi: titreşimle çekim hipotez, doz henüz laboratuvarda ölçülmedi, cins modeli Hyalomma/Rhipicephalus ile genişletilecek, Sınıf 4 lazer güvenlik doğrulaması zorunlu.",
)

# 17. CANLI (Interactive Engineering Workbench!)
S["canli"] = sec(
    "canli",
    bg("#6A5CFF", "#19E3C8", 1700, 200)
    + prog(16)
    + """
<p class="eb r" style="position:absolute;left:120px;top:108px;width:1000px;--i:0">ETKİLEŞİMLİ MÜHENDİSLİK MASASI</p>
<h2 class="r" style="position:absolute;left:120px;top:154px;width:1600px;font-size:54px;--i:1">Işın açısını, 27° diyaframı ve termal dozu test edin</h2>"""
    + emb("workbench", 120, 248, 1680, 686)
    + FOOT,
    "Etkileşimli mühendislik masası. İlk sekmede hedef konumunu sürükleyerek ±19,3° yazılım sınırı ile 27° mekanik diyafram kesimini canlı test edebilir; ikinci sekmede türe göre termal darbe hesabını değiştirebilirsiniz.",
)

# 18. KAPANIŞ
steps = [
    ("01", "Titreşim denemesi", "Çekim hipotezinin sahada kontrollü sınanması", "#19E3C8"),
    ("02", "Doz-yanıt deneyi", "Gerçek min_kill_pulses eşiğinin ölçülmesi", "#FFB627"),
    ("03", "Model eğitimi", "Hyalomma & Rhipicephalus makro veri seti", "#9A8FFF"),
    ("04", "İlk saha prototipi", "Tek matlık otonom KeneLazer pilot kurulumu", "#FF5B78"),
]
sp = ""
for i, (n, t, d, c) in enumerate(steps):
    sp += (
        f'<div class="card r" style="flex:1;padding:30px;display:flex;flex-direction:column;gap:12px;border-top:4px solid {c};--i:{i+3}">'
        f'<div style="display:flex;align-items:center;gap:14px">'
        f'<div style="width:18px;height:18px;border-radius:50%;background:{c};box-shadow:0 0 24px {c}"></div>'
        f'<p class="mono" style="font-size:22px;font-weight:700;color:{c}">ADIM {n}</p></div>'
        f'<h3 style="font-size:30px;color:#FFFFFF;margin-top:6px">{t}</h3>'
        f'<p class="body" style="font-size:23px">{d}</p></div>'
    )

S["kapanis"] = sec(
    "kapanis",
    bg("#FF4F6D", "#19E3C8", 1500, 300)
    + prog(17)
    + """
<p class="eb r" style="position:absolute;left:120px;top:134px;width:1000px;--i:0">YOL HARİTASI</p>
<h1 class="r" style="position:absolute;left:120px;top:194px;width:1600px;--i:1">Sahaya çıkıyoruz.</h1>
<div class="grow" style="position:absolute;left:120px;top:372px;width:1680px;height:4px;border-radius:4px;background:linear-gradient(90deg,#19E3C8,#FFB627,#8F84FF,#FF4F6D);--i:2"></div>
<div style="position:absolute;left:120px;top:418px;width:1680px;display:flex;gap:24px">"""
    + sp
    + """</div>
<div class="card r" style="position:absolute;left:120px;top:814px;width:1680px;padding:24px 34px;display:flex;justify-content:space-between;align-items:center;--i:8">
  <p style="font-size:24px;color:#DCE2FF"><b>Prof. Dr. Ahmet Altun</b> · Sivas Cumhuriyet Üniversitesi</p>
  <p class="mono" style="font-size:21px;color:#A99FFF">
    <a href="https://claude.ai/artifact/FcN3qJM97X152jb8ob6YPh" target="_blank" style="color:#19E3C8">3B Cihaz ↗</a> &nbsp;·&nbsp;
    <a href="https://claude.ai/artifact/Un3nQaCBBBbrPJWHQBkaZh" target="_blank" style="color:#A99FFF">Tasarım Dokümanı ↗</a> &nbsp;·&nbsp;
    <a href="https://github.com/mdahmetaltun/keneler/pull/2" target="_blank" style="color:#FFB627">GitHub PR #2 ↗</a>
  </p>
</div>"""
    + FOOT,
    "Kapanış. Önce titreşim ve doz-yanıt deneyleri, ardından Hyalomma ve Rhipicephalus makro verisiyle model eğitimi ve ilk tek matlık saha prototipi.",
)

os.makedirs("project/slides", exist_ok=True)
for k, v in S.items():
    with open(f"project/slides/{k}.html", "w", encoding="utf-8") as f:
        f.write(v)

dj = {
    "v": 5,
    "createdOnFiles": {"v": 1, "at": "2026-12-18T12:06:38Z"},
    "lists": "css",
    "format": {"v": 1, "shared": ["project/deck.css"]},
    "title": "KeneLazer proje sunumu",
    "cover": "cover",
    "order": ORDER,
    "sections": {
        "s1": {"description": "Neden: kene sorunu, ölçek ve fikir", "start": "cover"},
        "s2": {"description": "Cihaz: yapı, 68 ms karar zinciri, parçalar ve optik", "start": "cihaz"},
        "s3": {"description": "Mühendislik: çizimler, doz ve güvenlik", "start": "cizimler"},
        "s4": {"description": "Dijital: simülasyon, mimari ve panel", "start": "simulasyon"},
        "s5": {"description": "Enerji, açık sorular ve sonraki adımlar", "start": "enerji"},
    },
    "faces": {
        "sora": {"family": "Sora", "href": "https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&display=swap"},
        "ibm-plex-sans": {"family": "IBM Plex Sans", "href": "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap"},
        "ibm-plex-mono": {"family": "IBM Plex Mono", "href": "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&display=swap"},
    },
    "designSystems": [],
}
with open("project/deck.json", "w", encoding="utf-8") as f:
    json.dump(dj, f, ensure_ascii=False, indent=2)

print(f"Generated {len(S)} slides cleanly.")
