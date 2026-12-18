/* Sunum oynatıcısı: tek sayfadaki <section> slaytlarını sırayla gösterir.
   Klavye: ← → boşluk PageUp/PageDown Home End, F tam ekran, N konuşmacı notları.
   Adres: #3 üçüncü slayt. ?still=1 animasyonsuz kapak görüntüsü içindir. */
(function () {
  'use strict';
  var stage = document.getElementById('ds-stage');
  if (!stage) return;
  var body = document.body;
  var params = new URLSearchParams(location.search);
  var still = params.has('still');
  var isEmbed = false;
  try { isEmbed = window.self !== window.top; } catch (e) { isEmbed = true; }
  if (still) body.classList.add('ds-still');
  var en = (document.documentElement.lang || '').indexOf('en') === 0;
  var T = function (tr, e) { return en ? e : tr; };
  var hasSoundDeck = !!stage.querySelector('video[data-sound="on"]');
  var userSound = null; // null = otomatik (önizlemede sessiz, tam ekran sunumda sesli)
  function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function soundAllowed() {
    if (still || isEmbed) return false;
    if (userSound !== null) return userSound;
    return isFullscreen();
  }

  var slides = Array.prototype.slice.call(stage.children).filter(function (n) { return n.tagName === 'SECTION'; });
  if (!slides.length) return;
  var cur = -1, step = 0, busy = null;
  var isPrezi = !still && body.getAttribute('data-layout') === 'prezi';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var prezi = null;

  /* ---------- Adımlar: fragment ve tıklamayla gelen build-in ---------- */
  function buildIn(el) {
    var parts = (el.getAttribute('data-build-in') || '').trim().split(/\s+/);
    return { fx: parts[0] || 'fade', order: parseInt(parts[1], 10) || 1, auto: parts.indexOf('auto') > -1 };
  }
  var FX = { fade: 'ds-fade', rise: 'ds-rise', drop: 'ds-drop', left: 'ds-left', right: 'ds-right', scale: 'ds-scale', pop: 'ds-pop' };
  function anim(fx, delay) {
    return (FX[fx] || 'ds-fade') + ' ' + (fx === 'pop' ? 520 : 600) + 'ms cubic-bezier(.2,.7,.2,1) ' + delay + 'ms both';
  }

  slides.forEach(function (s) {
    // Zamanlı girişler: ilki ~600 ms sonra, sonrakiler 520 ms arayla.
    var autos = [], clicks = [];
    s.querySelectorAll('[data-build-in]').forEach(function (el) {
      var b = buildIn(el);
      (b.auto ? autos : clicks).push({ el: el, b: b });
    });
    var orders = autos.map(function (a) { return a.b.order; })
      .filter(function (v, i, a) { return a.indexOf(v) === i; })
      .sort(function (a, b) { return a - b; });
    s._autoEls = [];
    if (!still) autos.forEach(function (a) {
      var spec = anim(a.b.fx, 600 + orders.indexOf(a.b.order) * 520);
      a.el._dsAutoAnim = spec;
      a.el.style.animation = spec;
      s._autoEls.push(a.el);
    });

    // Tıklama adımları: reveal.js'e benzer fragment'lar ve otomatik olmayan build-in'ler.
    var frags = Array.prototype.slice.call(s.querySelectorAll('.fragment')).map(function (el, i) {
      var idx = el.getAttribute('data-fragment-index');
      return { el: el, key: idx == null ? 1e6 + i : parseFloat(idx), kind: 'frag' };
    });
    clicks.forEach(function (c, i) { frags.push({ el: c.el, key: 2e6 + c.b.order * 100 + i, kind: 'build', fx: c.b.fx }); });
    frags.sort(function (a, b) { return a.key - b.key; });
    var groups = [];
    frags.forEach(function (f) {
      var last = groups[groups.length - 1];
      if (last && last.key === f.key && f.key < 1e6) last.items.push(f);
      else groups.push({ key: f.key, items: [f] });
    });
    s._groups = still ? [] : groups;
    if (still) frags.forEach(function (f) { f.el.classList.add('visible'); });
  });

  function setStep(s, n) {
    var groups = s._groups;
    groups.forEach(function (g, i) {
      var on = i < n;
      g.items.forEach(function (f) {
        if (f.kind === 'frag') {
          f.el.classList.toggle('visible', on);
          f.el.classList.toggle('current-fragment', on && i === n - 1);
        } else {
          f.el.classList.toggle('ds-step-wait', !on);
          f.el.style.animation = on && i === n - 1 ? anim(f.fx, 0) : '';
        }
      });
    });
  }

  /* ---------- Canlı ögeler: video ve gömülü sayfalar ---------- */
  // Sesli videolarda yerel loop sesi sonsuza dek tekrar etmesin: ilk oynatma bitince sessiz döngüye geçer.
  stage.querySelectorAll('video[data-sound="on"]').forEach(function (v) {
    if (v.hasAttribute('loop')) {
      v._softLoop = true;
      v.removeAttribute('loop');
      v.addEventListener('ended', function () {
        if (!v.closest('section.ds-cur') || still) return;
        v.muted = true;
        try { v.currentTime = 0; } catch (e) {}
        v.play().catch(function () {});
      });
    }
  });

  function syncSlideSound(restart) {
    if (cur < 0) return;
    var allow = soundAllowed();
    slides[cur].querySelectorAll('video[data-sound="on"]').forEach(function (v) {
      if (allow) {
        if (restart) { try { v.currentTime = 0; } catch (e) {} }
        v.muted = false;
        var p = v.play();
        if (p && p.catch) p.catch(function () { v.muted = true; v.play().catch(function () {}); });
      } else {
        v.muted = true;
      }
    });
    updateSoundBtn();
  }

  function activate(s, on) {
    s.querySelectorAll('video').forEach(function (v) {
      if (on) {
        try { v.currentTime = 0; } catch (e) {}
        if (still) return;
        v.muted = !(v.getAttribute('data-sound') === 'on' && soundAllowed());
        var p = v.play();
        if (p && p.catch) p.catch(function () { v.muted = true; v.play().catch(function () {}); });
      } else {
        v.muted = true;
        v.pause();
      }
    });
    s.querySelectorAll('iframe[data-srcdoc]').forEach(function (f) {
      if (on) f.srcdoc = f.getAttribute('data-srcdoc');
      else f.removeAttribute('srcdoc');
    });
  }

  /* ---------- Prezi 2B Uzamsal Tuval Motoru ---------- */
  function initPrezi() {
    body.classList.add('ds-prezi');
    var world = document.createElement('div');
    world.id = 'ds-world';

    var nCount = slides.length;
    var cols = nCount <= 12 ? 4 : nCount <= 20 ? 5 : 6;
    var dx = 2580, dy = 1820;
    var rots = [-3.6, 2.7, -2.2, 3.5, -3.0, 2.1];
    var scales = [1.0, 0.94, 1.03, 0.96];
    var nodes = [];

    for (var i = 0; i < nCount; i++) {
      var row = Math.floor(i / cols);
      var colInRow = i % cols;
      var col = (row % 2 === 0) ? colInRow : (cols - 1 - colInRow);
      var x = col * dx;
      var y = row * dy + Math.sin(i * 1.15) * 240;
      var rot = (i === 0 || i === nCount - 1) ? 0 : rots[i % rots.length];
      var s = (i === 0 || i === nCount - 1) ? 1.05 : scales[i % scales.length];
      nodes.push({ x: x, y: y, rot: rot, s: s });
    }

    // Düzgün Catmull-Rom → Kübik Bezier rota oluştur
    function splineD(pts, count) {
      if (count <= 0) return '';
      if (count === 1) return 'M ' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
      var d = 'M ' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
      var t = 0.28;
      for (var k = 0; k < count - 1; k++) {
        var p0 = pts[Math.max(0, k - 1)];
        var p1 = pts[k];
        var p2 = pts[k + 1];
        var p3 = pts[Math.min(count - 1, k + 2)];
        var c1x = p1.x + (p2.x - p0.x) * t;
        var c1y = p1.y + (p2.y - p0.y) * t;
        var c2x = p2.x - (p3.x - p1.x) * t;
        var c2y = p2.y - (p3.y - p1.y) * t;
        d += ' C ' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ', ' +
             c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ', ' +
             p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
      }
      return d;
    }

    var SVG_NS = 'http://www.w3.org/2000/svg';
    var routeSvg = document.createElementNS(SVG_NS, 'svg');
    routeSvg.id = 'ds-route';
    var fullD = splineD(nodes, nCount);

    var basePath = document.createElementNS(SVG_NS, 'path');
    basePath.setAttribute('class', 'ds-route-base');
    basePath.setAttribute('d', fullD);

    var glowPath = document.createElementNS(SVG_NS, 'path');
    glowPath.setAttribute('class', 'ds-route-glow');
    glowPath.setAttribute('d', fullD);

    var litPath = document.createElementNS(SVG_NS, 'path');
    litPath.setAttribute('class', 'ds-route-lit');
    litPath.setAttribute('d', fullD);

    routeSvg.appendChild(basePath);
    routeSvg.appendChild(glowPath);
    routeSvg.appendChild(litPath);

    var nodeDots = [];
    nodes.forEach(function (nd) {
      var c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('class', 'ds-route-node');
      c.setAttribute('cx', nd.x.toFixed(1));
      c.setAttribute('cy', nd.y.toFixed(1));
      c.setAttribute('r', '26');
      routeSvg.appendChild(c);
      nodeDots.push(c);
    });

    routeSvg.setAttribute('width', '1');
    routeSvg.setAttribute('height', '1');
    world.appendChild(routeSvg);

    var framesWrap = document.createElement('div');
    framesWrap.id = 'ds-frames';

    slides.forEach(function (sec, idx) {
      var nd = nodes[idx];
      sec.style.left = (nd.x - 960) + 'px';
      sec.style.top = (nd.y - 540) + 'px';
      sec.style.transform = 'scale(' + nd.s + ') rotate(' + nd.rot + 'deg)';
      sec.setAttribute('data-slide-num', (idx < 9 ? '0' : '') + (idx + 1));
      framesWrap.appendChild(sec);
    });

    world.appendChild(framesWrap);
    stage.appendChild(world);

    // Rota toplam uzunluğunu ve her düğümdeki kümülatif uzunluğu ölç
    var totalLen = 0;
    var nodeLens = [0];
    try {
      totalLen = litPath.getTotalLength() || 0;
      if (totalLen > 0) {
        var tmpPath = document.createElementNS(SVG_NS, 'path');
        routeSvg.appendChild(tmpPath);
        for (var j = 1; j < nCount; j++) {
          tmpPath.setAttribute('d', splineD(nodes, j + 1));
          nodeLens.push(tmpPath.getTotalLength());
        }
        routeSvg.removeChild(tmpPath);
        litPath.style.strokeDasharray = totalLen;
        litPath.style.strokeDashoffset = totalLen;
        glowPath.style.strokeDasharray = totalLen;
        glowPath.style.strokeDashoffset = totalLen;
      }
    } catch (e) {}

    var cam = { x: nodes[0].x, y: nodes[0].y, k: 0.4, rot: 0 };
    var litOffset = totalLen;
    var rafId = null;
    var overview = false;

    function applyCam() {
      var vw = window.innerWidth, vh = window.innerHeight;
      world.style.transform =
        'translate3d(' + (vw / 2).toFixed(2) + 'px,' + (vh / 2).toFixed(2) + 'px,0) ' +
        'scale(' + cam.k.toFixed(5) + ') ' +
        'rotate(' + (-cam.rot).toFixed(3) + 'deg) ' +
        'translate3d(' + (-cam.x).toFixed(2) + 'px,' + (-cam.y).toFixed(2) + 'px,0)';
    }

    function applyRoute(off) {
      litOffset = off;
      if (totalLen > 0) {
        litPath.style.strokeDashoffset = off.toFixed(1);
        glowPath.style.strokeDashoffset = off.toFixed(1);
      }
    }

    function targetFor(idx) {
      var vw = window.innerWidth, vh = window.innerHeight;
      var nd = nodes[idx];
      var k = Math.min(vw / (1920 * nd.s), vh / (1080 * nd.s)) * 0.965;
      return { x: nd.x, y: nd.y, k: k, rot: nd.rot };
    }

    function overviewTarget() {
      var vw = window.innerWidth, vh = window.innerHeight;
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      nodes.forEach(function (nd) {
        var hw = 1040 * nd.s, hh = 620 * nd.s;
        if (nd.x - hw < minX) minX = nd.x - hw;
        if (nd.x + hw > maxX) maxX = nd.x + hw;
        if (nd.y - hh < minY) minY = nd.y - hh;
        if (nd.y + hh > maxY) maxY = nd.y + hh;
      });
      var padX = 480, padY = 480;
      var bw = (maxX - minX) + padX * 2;
      var bh = (maxY - minY) + padY * 2;
      var k = Math.min(vw / bw, vh / bh);
      return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, k: k, rot: 0 };
    }

    function flyTo(target, opts) {
      opts = opts || {};
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      var targetOff = opts.routeOff != null ? opts.routeOff : litOffset;
      if (opts.instant || reduceMotion) {
        cam.x = target.x; cam.y = target.y; cam.k = target.k; cam.rot = target.rot;
        applyCam();
        applyRoute(targetOff);
        body.classList.remove('ds-flying');
        if (opts.onMid) opts.onMid();
        if (opts.onDone) opts.onDone();
        return;
      }
      var x0 = cam.x, y0 = cam.y, k0 = cam.k, r0 = cam.rot, o0 = litOffset;
      var dist = Math.hypot(target.x - x0, target.y - y0);
      var dip = opts.dip != null ? opts.dip : Math.min(0.60, Math.max(0.30, dist / 6000));
      var dur = opts.dur != null ? opts.dur : Math.min(1220, Math.max(820, 760 + dist * 0.11));
      var t0 = performance.now();
      var midFired = false;
      body.classList.add('ds-flying');

      function tick(now) {
        var t = Math.min(1, (now - t0) / dur);
        // Yumuşak kübik hızlan-yavaşla
        var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        cam.x = x0 + (target.x - x0) * e;
        cam.y = y0 + (target.y - y0) * e;
        cam.rot = r0 + (target.rot - r0) * e;
        var kBase = k0 + (target.k - k0) * e;
        cam.k = kBase * (1 - dip * Math.sin(Math.PI * t));
        applyCam();
        applyRoute(o0 + (targetOff - o0) * e);

        if (!midFired && t >= 0.44) {
          midFired = true;
          if (opts.onMid) opts.onMid();
        }
        if (t < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          rafId = null;
          body.classList.remove('ds-flying');
          if (!midFired && opts.onMid) opts.onMid();
          if (opts.onDone) opts.onDone();
        }
      }
      rafId = requestAnimationFrame(tick);
    }

    function setOverview(on, opts) {
      opts = opts || {};
      var nextState = on == null ? !overview : !!on;
      if (nextState === overview) return;
      overview = nextState;
      body.classList.toggle('ds-overview', overview);
      if (overviewBtn) overviewBtn.setAttribute('aria-pressed', String(overview));
      if (overview) {
        flyTo(overviewTarget(), { dur: 820, dip: 0.06, instant: !!opts.instant });
      } else {
        flyTo(targetFor(Math.max(0, cur)), { dur: 820, dip: 0.10, instant: !!opts.instant });
      }
    }

    function focusSlide(n, prevIdx) {
      var wasOverview = overview;
      if (overview) {
        overview = false;
        body.classList.remove('ds-overview');
        if (overviewBtn) overviewBtn.setAttribute('aria-pressed', 'false');
      }
      var target = targetFor(n);
      var rOff = totalLen > 0 ? Math.max(0, totalLen - (nodeLens[n] || 0)) : 0;

      nodeDots.forEach(function (dot, i) { dot.classList.toggle('is-visited', i <= n); });

      var activateCur = function () {
        slides.forEach(function (s, i) {
          var isC = i === n;
          s.classList.toggle('ds-cur', isC);
          s.classList.toggle('ds-prezi-dim', !isC);
        });
        // Prezi modunda data-build-in auto animasyonlarını yeniden tetikle
        var nextSec = slides[n];
        if (nextSec && nextSec._autoEls && nextSec._autoEls.length) {
          nextSec._autoEls.forEach(function (el) { el.style.animation = 'none'; });
          void nextSec.offsetWidth;
          nextSec._autoEls.forEach(function (el) { el.style.animation = el._dsAutoAnim; });
        }
      };

      if (prevIdx < 0) {
        // İlk açılış: seçili slayt baştan %100 opak, hafif uzaktan sinematik yakınlaşma
        slides[n].classList.remove('ds-prezi-dim');
        slides[n].classList.add('ds-cur');
        cam.x = target.x;
        cam.y = target.y + 120;
        cam.k = target.k * 0.84;
        cam.rot = target.rot - 1.6;
        applyCam();
        applyRoute(rOff);
        activateCur();
        flyTo(target, { dur: 760, dip: 0, routeOff: rOff });
      } else {
        // Ayrılan slayttan ds-cur'u kaldır; kamera hedefe yaklaşırken yeni slayta ekle
        slides[prevIdx].classList.remove('ds-cur');
        slides[prevIdx].classList.add('ds-prezi-dim');
        flyTo(target, {
          dip: wasOverview ? 0.08 : undefined,
          dur: wasOverview ? 860 : undefined,
          routeOff: rOff,
          onMid: activateCur
        });
      }
    }

    return {
      focusSlide: focusSlide,
      toggleOverview: setOverview,
      isOverview: function () { return overview; },
      resize: function () {
        if (cur < 0) return;
        flyTo(overview ? overviewTarget() : targetFor(cur), { instant: true });
      }
    };
  }

  /* ---------- Gezinme ---------- */
  function go(n, opts) {
    opts = opts || {};
    n = Math.max(0, Math.min(slides.length - 1, n));
    if (n === cur) {
      if (prezi && prezi.isOverview()) prezi.toggleOverview(false);
      if (opts.step != null) { step = opts.step; setStep(slides[cur], step); render(); }
      return;
    }
    var prevIdx = cur;
    var prev = cur >= 0 ? slides[cur] : null, next = slides[n];
    var dir = n > cur ? 'next' : 'prev';

    if (prezi) {
      if (prev) activate(prev, false);
      cur = n;
      stage.style.counterReset = 'page ' + n;
      step = opts.step === 'all' ? next._groups.length : (opts.step || 0);
      setStep(next, step);
      prezi.focusSlide(n, prevIdx);
      activate(next, true);
      render();
      return;
    }

    if (busy) { clearTimeout(busy.t); busy.done(); }
    var T_ALL = [
      'ds-t-fade', 'ds-o-fade',
      'ds-t-push-next', 'ds-t-push-prev', 'ds-o-push-next', 'ds-o-push-prev',
      'ds-t-zoom-next', 'ds-t-zoom-prev', 'ds-o-zoom-next', 'ds-o-zoom-prev',
      'ds-t-rise-next', 'ds-t-rise-prev', 'ds-o-rise-next', 'ds-o-rise-prev',
      'ds-t-wipe-next', 'ds-t-wipe-prev', 'ds-o-wipe-next', 'ds-o-wipe-prev',
      'ds-t-flip-next', 'ds-t-flip-prev', 'ds-o-flip-next', 'ds-o-flip-prev'
    ];
    slides.forEach(function (s) { s.classList.remove.apply(s.classList, T_ALL); });
    next.classList.add('ds-cur');
    if (prev && !still) {
      // Geçişi, gelen/ayrılan slaytın data-transition değeri belirler.
      var t = (dir === 'next' ? next : prev).getAttribute('data-transition')
           || (dir === 'next' ? prev : next).getAttribute('data-transition')
           || 'push';
      prev.classList.remove('ds-cur');
      prev.classList.add('ds-leaving');
      if (t === 'push' || t === 'zoom' || t === 'rise' || t === 'wipe' || t === 'flip') {
        next.classList.add('ds-t-' + t + '-' + dir);
        prev.classList.add('ds-o-' + t + '-' + dir);
      } else {
        next.classList.add('ds-t-fade');
        prev.classList.add('ds-o-fade');
      }
      var done = function () {
        prev.classList.remove('ds-leaving');
        prev.classList.remove.apply(prev.classList, T_ALL);
        busy = null;
      };
      busy = { t: setTimeout(done, 640), done: done };
      activate(prev, false);
    } else if (prev) {
      prev.classList.remove('ds-cur');
      activate(prev, false);
    }
    cur = n;
    // Gizli slaytlar sayacı artırmaz; sayfa numarası (counter(page)) doğru çıksın.
    stage.style.counterReset = 'page ' + n;
    step = opts.step === 'all' ? next._groups.length : (opts.step || 0);
    setStep(next, step);
    activate(next, true);
    render();
  }
  function forward() {
    if (prezi && prezi.isOverview()) { prezi.toggleOverview(false); return; }
    var s = slides[cur];
    if (step < s._groups.length) { step++; setStep(s, step); render(); }
    else if (cur < slides.length - 1) go(cur + 1);
  }
  function back() {
    if (prezi && prezi.isOverview()) { prezi.toggleOverview(false); return; }
    var s = slides[cur];
    if (step > 0) { step--; setStep(s, step); render(); }
    else if (cur > 0) go(cur - 1, { step: 'all' });
  }

  /* ---------- Ölçek ---------- */
  var isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) ||
    (window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches);
  if (isTouchDevice) body.classList.add('ds-touch');

  function fit() {
    if (prezi) { prezi.resize(); return; }
    var vw = Math.min(document.documentElement.clientWidth || window.innerWidth, window.innerWidth);
    var vh = Math.min(document.documentElement.clientHeight || window.innerHeight, window.innerHeight);
    var k = Math.min(vw / 1920, vh / 1080);
    stage.style.transform = 'translate(-50%,-50%) scale(' + k + ')';
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 120); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);

  var backUrl = body.getAttribute('data-back') || '/#sunumlar';
  function exitDeck() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(function () {});
      return;
    }
    if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
      return;
    }
    window.location.href = backUrl;
  }

  /* ---------- Arayüz ---------- */
  var icon = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; };
  var closeBtn = document.createElement('a');
  closeBtn.className = 'ds-close';
  closeBtn.href = backUrl;
  closeBtn.title = T('Sunumu kapat (Esc)', 'Close presentation (Esc)');
  closeBtn.setAttribute('aria-label', T('Sunumu kapat', 'Close presentation'));
  closeBtn.innerHTML = icon('<path d="M18 6L6 18M6 6l12 12"/>') + '<span class="ds-hide-sm">' + T('Kapat', 'Close') + '</span>';

  var ui = document.createElement('div');
  ui.className = 'ds-ui';
  ui.setAttribute('role', 'toolbar');
  ui.setAttribute('aria-label', T('Sunum denetimleri', 'Presentation controls'));
  var SOUND_ON_ICON = icon('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>');
  var SOUND_OFF_ICON = icon('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/>');
  var OVERVIEW_ICON = icon('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>');
  ui.innerHTML =
    '<a href="' + backUrl + '" title="' + T('Tüm sunumlar', 'All presentations') + '">' +
      icon('<path d="M15 18l-6-6 6-6"/>') + '<span class="ds-hide-sm">' + T('Sunumlar', 'Presentations') + '</span></a>' +
    '<span class="ds-sep"></span>' +
    '<button type="button" data-act="prev" aria-label="' + T('Önceki', 'Previous') + '">' + icon('<path d="M19 12H5M11 18l-6-6 6-6"/>') + '</button>' +
    '<span class="ds-count" aria-live="polite"></span>' +
    '<button type="button" data-act="next" aria-label="' + T('Sonraki', 'Next') + '">' + icon('<path d="M5 12h14M13 6l6 6-6 6"/>') + '</button>' +
    '<span class="ds-sep"></span>' +
    (isPrezi ? '<button type="button" data-act="overview" aria-pressed="false" title="' + T('Genel bakış haritası (O)', 'Overview map (O)') + '" aria-label="' + T('Genel bakış', 'Overview') + '">' + OVERVIEW_ICON + '</button>' : '') +
    (hasSoundDeck ? '<button type="button" data-act="sound" aria-pressed="false" title="' + T('Ses efekti (M)', 'Sound effect (M)') + '" aria-label="' + T('Ses efekti', 'Sound effect') + '">' + SOUND_OFF_ICON + '</button>' : '') +
    '<button type="button" data-act="notes" aria-pressed="false" title="' + T('Konuşmacı notları (N)', 'Speaker notes (N)') + '" aria-label="' + T('Konuşmacı notları', 'Speaker notes') + '">' + icon('<path d="M4 4h16v12H8l-4 4z"/><path d="M8 9h8M8 12h5"/>') + '</button>' +
    '<button type="button" data-act="full" title="' + T('Tam ekran (F)', 'Full screen (F)') + '" aria-label="' + T('Tam ekran', 'Full screen') + '">' + icon('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>') + '</button>';
  var bar = document.createElement('div');
  bar.className = 'ds-progress';
  var notes = document.createElement('div');
  notes.className = 'ds-notes';
  notes.hidden = true;
  var hint = document.createElement('div');
  hint.className = 'ds-hint';
  hint.textContent = isPrezi
    ? T('← → veya fare tekerleği ile gezinin · O genel bakış · F tam ekran · Esc çıkış', 'Use ← → or scroll to navigate · O overview map · F full screen · Esc exit')
    : T('← → ya da boşluk ile ilerleyin · F tam ekran · Esc çıkış', 'Use ← → or space to move · F full screen · Esc exit');
  if (!isEmbed) body.appendChild(closeBtn);
  body.appendChild(ui); body.appendChild(bar); body.appendChild(notes); body.appendChild(hint);
  setTimeout(function () { hint.classList.add('is-gone'); }, 3800);
  var count = ui.querySelector('.ds-count');
  var notesBtn = ui.querySelector('[data-act="notes"]');
  var soundBtn = ui.querySelector('[data-act="sound"]');
  var overviewBtn = ui.querySelector('[data-act="overview"]');

  if (isPrezi) {
    prezi = initPrezi();
    window.__dsPrezi = {
      toggleOverview: function (on) { prezi.toggleOverview(on); },
      isOverview: function () { return prezi.isOverview(); },
      go: go
    };
  } else {
    fit();
  }

  function updateSoundBtn() {
    if (!soundBtn) return;
    var on = soundAllowed();
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.innerHTML = on ? SOUND_ON_ICON : SOUND_OFF_ICON;
    soundBtn.title = on ? T('Sesi kapat (M)', 'Mute sound (M)') : T('Sesi aç (M)', 'Enable sound (M)');
  }
  function toggleSound() {
    if (!hasSoundDeck) return;
    userSound = !soundAllowed();
    syncSlideSound(userSound);
  }
  function onFullscreenChange() {
    if (!isFullscreen()) userSound = null;
    syncSlideSound(isFullscreen());
  }
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);

  function render() {
    count.textContent = (cur + 1) + ' / ' + slides.length;
    bar.style.width = ((cur + 1) / slides.length * 100) + '%';
    var aside = slides[cur].querySelector('aside');
    var txt = aside ? aside.textContent.trim() : '';
    notes.textContent = txt || T('Bu slaytta not yok.', 'No notes on this slide.');
    if (!still) history.replaceState(null, '', '#' + (cur + 1));
  }
  function toggleNotes() {
    notes.hidden = !notes.hidden;
    notesBtn.setAttribute('aria-pressed', String(!notes.hidden));
  }
  function toggleFull() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    } else if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(function () {});
    } else if (document.documentElement.webkitRequestFullscreen) {
      document.documentElement.webkitRequestFullscreen();
    }
  }
  ui.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'prev') back();
    else if (a === 'next') forward();
    else if (a === 'overview' && prezi) prezi.toggleOverview();
    else if (a === 'notes') toggleNotes();
    else if (a === 'sound') toggleSound();
    else if (a === 'full') toggleFull();
  });

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter') { e.preventDefault(); forward(); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' || k === 'Backspace') { e.preventDefault(); back(); }
    else if (k === 'Home') go(0);
    else if (k === 'End') go(slides.length - 1, { step: 'all' });
    else if ((k === 'o' || k === 'O') && prezi) { e.preventDefault(); prezi.toggleOverview(); }
    else if (k === 'f' || k === 'F') toggleFull();
    else if (k === 'm' || k === 'M') toggleSound();
    else if (k === 'n' || k === 'N') toggleNotes();
    else if (k === 'Escape') {
      if (!notes.hidden) toggleNotes();
      else if (prezi && prezi.isOverview()) prezi.toggleOverview(false);
      else if (!isEmbed) exitDeck();
    }
  });

  // Slayta tıklamak ilerletir; genel bakışta tıklanan slayta yakınlaşır.
  stage.addEventListener('click', function (e) {
    if (e.target.closest('a, button, video[controls]')) return;
    if (prezi && prezi.isOverview()) {
      var hit = e.target.closest('section');
      if (hit) {
        var idx = slides.indexOf(hit);
        if (idx >= 0) { go(idx); return; }
      }
      prezi.toggleOverview(false);
      return;
    }
    if (e.clientX < window.innerWidth * 0.25) back(); else forward();
  });

  // Prezi modunda fare tekerleği ile akıcı geçiş
  if (prezi) {
    var wheelLock = 0;
    window.addEventListener('wheel', function (e) {
      if (e.target.closest('.ds-notes')) return;
      var now = Date.now();
      if (now - wheelLock < 760) return;
      if (Math.abs(e.deltaY) > 28) {
        wheelLock = now;
        if (e.deltaY > 0) forward(); else back();
      }
    }, { passive: true });
  }

  // Dokunmatik kaydırma
  var tx = null, ty = null;
  window.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchend', function (e) {
    if (tx == null) return;
    var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) forward(); else back(); }
    tx = null;
  }, { passive: true });

  // Fare durunca denetimler gizlenir.
  var idleT;
  function wake() {
    body.classList.remove('ds-idle');
    clearTimeout(idleT);
    idleT = setTimeout(function () { if (!ui.matches(':hover') && !closeBtn.matches(':hover')) body.classList.add('ds-idle'); }, 2600);
  }
  ['mousemove', 'keydown', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, wake, { passive: true }); });
  wake();

  window.addEventListener('hashchange', function () {
    var n = parseInt(location.hash.slice(1), 10);
    if (n >= 1 && n !== cur + 1) go(n - 1);
  });

  var start = parseInt(location.hash.slice(1), 10);
  go(start >= 1 ? start - 1 : 0);
  if (prezi && params.has('overview')) {
    prezi.toggleOverview(true, { instant: true });
  }
})();
