/* Ortak arayüz hareketleri, anlık ön-yükleme (prefetch) ve üst ilerleme çubuğu.
   İşletim sistemindeki "hareketi azalt" ayarına ve portalın Sakin moduna uyar; betik çalışmazsa içerik olduğu gibi görünür. */
(function () {
  var root = document.documentElement;
  var still = root.dataset.calm === '1' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- üst ince ilerleme çubuğu (navigasyon ve bulut istekleri için canlı geri bildirim)
  var bar = document.createElement('div');
  bar.className = 'al-top-bar';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  var barTimer = null;
  var barPending = 0;
  function barStart() {
    barPending++;
    clearTimeout(barTimer);
    barTimer = setTimeout(function () {
      if (barPending > 0) {
        bar.classList.add('is-on');
        bar.style.transform = 'scaleX(0.72)';
      }
    }, 110);
  }
  function barDone() {
    barPending = Math.max(0, barPending - 1);
    if (barPending > 0) return;
    clearTimeout(barTimer);
    if (!bar.classList.contains('is-on')) return;
    bar.style.transform = 'scaleX(1)';
    setTimeout(function () {
      bar.classList.remove('is-on');
      bar.style.transform = 'scaleX(0)';
    }, 220);
  }
  window.__alProgress = { start: barStart, done: barDone };
  window.addEventListener('pageshow', function () { barPending = 0; bar.classList.remove('is-on'); bar.style.transform = 'scaleX(0)'; });

  // ---------- akıllı link ön-yükleme (hover / touchstart + boşta ısınma)
  var prefetched = new Set();
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var allowPrefetch = !(conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '')));

  function prefetchHref(href) {
    if (!allowPrefetch || !href) return;
    try {
      var u = new URL(href, location.origin);
      if (u.origin !== location.origin) return;
      if (!u.pathname.startsWith('/projeler/autilearn/')) return;
      if (u.pathname === location.pathname && !u.search) return;
      if (/\.(pdf|csv|png|jpg|jpeg|webp|onnx|zip)$/i.test(u.pathname)) return;
      var key = u.pathname + u.search;
      if (prefetched.has(key) || prefetched.size > 24) return;
      prefetched.add(key);
      var l = document.createElement('link');
      l.rel = 'prefetch';
      l.as = 'document';
      l.href = u.href;
      document.head.appendChild(l);
    } catch (e) {}
  }

  document.addEventListener('pointerenter', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (a) prefetchHref(a.getAttribute('href'));
  }, true);
  document.addEventListener('touchstart', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (a) prefetchHref(a.getAttribute('href'));
  }, { passive: true, capture: true });
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    var href = a.getAttribute('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('javascript:')) return;
    try {
      var u = new URL(href, location.origin);
      if (u.origin === location.origin && (u.pathname !== location.pathname || u.search !== location.search)) {
        barStart();
      }
    } catch (err) {}
  }, false);

  // Üst menüdeki ana hedefleri tarayıcı boştayken arka planda ısıt
  if (allowPrefetch) {
    var warm = function () {
      var navLinks = document.querySelectorAll('#siteMenu a[href^="/projeler/autilearn/"]');
      Array.prototype.slice.call(navLinks, 0, 6).forEach(function (a) { prefetchHref(a.getAttribute('href')); });
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 2200 });
    else setTimeout(warm, 1400);
  }

  // ---------- girişler: her grubun parçaları sırayla yükselir
  var GROUPS = ['.doors', '.eco-grid', '.promise ul', '.next-steps', '.catalog-modules', '.stats', '.findings'];
  var SINGLES = ['.staff-strip', '.promise', '.catalog-phase-heading', '.page-head', '.card'];
  if (!still && 'IntersectionObserver' in window) {
    var targets = [];
    GROUPS.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (g) {
        Array.prototype.forEach.call(g.children, function (el, i) { el.style.setProperty('--d', Math.min(i, 6)); targets.push(el); });
      });
    });
    SINGLES.forEach(function (sel) { document.querySelectorAll(sel).forEach(function (el) { targets.push(el); }); });
    targets = targets.filter(function (el, i) {
      // portalın kendi hareket katmanı (.reveal) ve menü bu işe karışmaz; aynı öğe iki kez sayılmaz
      return targets.indexOf(el) === i && !el.closest('.reveal, .site-nav, [data-viz]');
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
        e.target.addEventListener('transitionend', function done(ev) {
          if (ev.target !== e.target || ev.propertyName !== 'transform') return;
          e.target.classList.remove('ui-rise', 'is-in');
          e.target.style.removeProperty('--d');
          e.target.removeEventListener('transitionend', done);
        });
      });
    }, { rootMargin: '0px 0px 40px 0px' });
    targets.forEach(function (el) { el.classList.add('ui-rise'); io.observe(el); });
  }

  // ---------- sekmeler: seçili sekmenin arkasında kayan zemin
  document.querySelectorAll('.tabs').forEach(function (tabs) {
    var pill = document.createElement('span');
    pill.className = 'tab-pill';
    pill.setAttribute('aria-hidden', 'true');
    tabs.insertBefore(pill, tabs.firstChild);
    tabs.classList.add('has-pill');
    function place() {
      var on = tabs.querySelector('button.on');
      if (!on) { pill.style.opacity = '0'; return; }
      pill.style.opacity = '1';
      pill.style.width = on.offsetWidth + 'px';
      pill.style.transform = 'translateX(' + on.offsetLeft + 'px)';
    }
    if (still) pill.style.transition = 'none';
    new MutationObserver(place).observe(tabs, { subtree: true, attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    place();
  });
})();
