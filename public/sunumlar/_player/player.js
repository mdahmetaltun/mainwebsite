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
    if (!still) autos.forEach(function (a) {
      a.el.style.animation = anim(a.b.fx, 600 + orders.indexOf(a.b.order) * 520);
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

  /* ---------- Gezinme ---------- */
  function go(n, opts) {
    opts = opts || {};
    n = Math.max(0, Math.min(slides.length - 1, n));
    if (n === cur) { if (opts.step != null) { step = opts.step; setStep(slides[cur], step); render(); } return; }
    var prev = cur >= 0 ? slides[cur] : null, next = slides[n];
    var dir = n > cur ? 'next' : 'prev';
    if (busy) { clearTimeout(busy.t); busy.done(); }
    slides.forEach(function (s) { s.classList.remove('ds-t-fade', 'ds-t-push-next', 'ds-t-push-prev'); });
    next.classList.add('ds-cur');
    if (prev && !still) {
      // Geçişi, ayrılan slaytın data-transition değeri belirler.
      var t = (dir === 'next' ? prev : next).getAttribute('data-transition') || 'fade';
      prev.classList.remove('ds-cur');
      prev.classList.add('ds-leaving');
      if (t === 'push') { next.classList.add('ds-t-push-' + dir); prev.classList.add('ds-o-push-' + dir); }
      else next.classList.add('ds-t-fade');
      var done = function () {
        prev.classList.remove('ds-leaving', 'ds-o-push-next', 'ds-o-push-prev');
        busy = null;
      };
      busy = { t: setTimeout(done, 600), done: done };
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
    var s = slides[cur];
    if (step < s._groups.length) { step++; setStep(s, step); render(); }
    else if (cur < slides.length - 1) go(cur + 1);
  }
  function back() {
    var s = slides[cur];
    if (step > 0) { step--; setStep(s, step); render(); }
    else if (cur > 0) go(cur - 1, { step: 'all' });
  }

  /* ---------- Ölçek ---------- */
  function fit() {
    var k = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    stage.style.transform = 'translate(-50%,-50%) scale(' + k + ')';
  }
  window.addEventListener('resize', fit);
  fit();

  /* ---------- Arayüz ---------- */
  var icon = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; };
  var ui = document.createElement('div');
  ui.className = 'ds-ui';
  ui.setAttribute('role', 'toolbar');
  ui.setAttribute('aria-label', T('Sunum denetimleri', 'Presentation controls'));
  var SOUND_ON_ICON = icon('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>');
  var SOUND_OFF_ICON = icon('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/>');
  ui.innerHTML =
    '<a href="' + (body.getAttribute('data-back') || '/#sunumlar') + '" title="' + T('Tüm sunumlar', 'All presentations') + '">' +
      icon('<path d="M15 18l-6-6 6-6"/>') + '<span class="ds-hide-sm">' + T('Sunumlar', 'Presentations') + '</span></a>' +
    '<span class="ds-sep"></span>' +
    '<button type="button" data-act="prev" aria-label="' + T('Önceki', 'Previous') + '">' + icon('<path d="M19 12H5M11 18l-6-6 6-6"/>') + '</button>' +
    '<span class="ds-count" aria-live="polite"></span>' +
    '<button type="button" data-act="next" aria-label="' + T('Sonraki', 'Next') + '">' + icon('<path d="M5 12h14M13 6l6 6-6 6"/>') + '</button>' +
    '<span class="ds-sep"></span>' +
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
  hint.textContent = T('← → ya da boşluk ile ilerleyin · F tam ekran', 'Use ← → or space to move · F for full screen');
  body.appendChild(ui); body.appendChild(bar); body.appendChild(notes); body.appendChild(hint);
  setTimeout(function () { hint.classList.add('is-gone'); }, 3500);
  var count = ui.querySelector('.ds-count');
  var notesBtn = ui.querySelector('[data-act="notes"]');
  var soundBtn = ui.querySelector('[data-act="sound"]');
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
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
  }
  ui.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'prev') back();
    else if (a === 'next') forward();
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
    else if (k === 'f' || k === 'F') toggleFull();
    else if (k === 'm' || k === 'M') toggleSound();
    else if (k === 'n' || k === 'N') toggleNotes();
    else if (k === 'Escape' && !notes.hidden) toggleNotes();
  });

  // Slayta tıklamak ilerletir; bağlantılar ve denetimler hariç.
  stage.addEventListener('click', function (e) {
    if (e.target.closest('a, button, video[controls]')) return;
    if (e.clientX < window.innerWidth * 0.25) back(); else forward();
  });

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
    idleT = setTimeout(function () { if (!ui.matches(':hover')) body.classList.add('ds-idle'); }, 2600);
  }
  ['mousemove', 'keydown', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, wake, { passive: true }); });
  wake();

  window.addEventListener('hashchange', function () {
    var n = parseInt(location.hash.slice(1), 10);
    if (n >= 1 && n !== cur + 1) go(n - 1);
  });

  var start = parseInt(location.hash.slice(1), 10);
  go(start >= 1 ? start - 1 : 0);
})();
