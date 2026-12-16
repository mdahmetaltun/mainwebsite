/* Anamnez Analiz — arayüz. Bağımlılık yok; internet olmadan çalışır. */
(() => {
  'use strict';

  // ------------------------------------------------------------------ yardımcılar
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nf0 = new Intl.NumberFormat('tr', { maximumFractionDigits: 0 });
  const pctf = new Intl.NumberFormat('tr', { style: 'percent', maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const pct0 = new Intl.NumberFormat('tr', { style: 'percent', maximumFractionDigits: 0 });
  const pct = (v, d = 1) => (v == null ? '–' : (d ? pctf : pct0).format(v / 100));
  const mmss = (s) => { s = Math.max(0, Math.round(s || 0)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }; // video zaman damgası (dk:sn)
  const dur = (s) => { s = Math.round(s || 0); const m = Math.floor(s / 60); return m ? `${m} dk ${s % 60} sn` : `${s} sn`; };
  const dtf = new Intl.DateTimeFormat('tr', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const when = (iso) => { if (!iso) return '–'; const d = new Date(iso); const today = new Date(); const tf = d.toLocaleTimeString('tr', { hour: '2-digit', minute: '2-digit' }); if (d.toDateString() === today.toDateString()) return `Bugün ${tf}`; const y = new Date(today); y.setDate(today.getDate() - 1); if (d.toDateString() === y.toDateString()) return `Dün ${tf}`; return dtf.format(d); };
  const ROLE = { hekim: 'Hekim', hasta: 'Hasta', diger: 'Diğer', bilinmiyor: 'Konuşmacı' };
  const SCORE = [{ v: 0, label: 'Yok', aria: 'Yapılmadı (0)' }, { v: 1, label: 'Kısmen', aria: 'Kısmen (1)' }, { v: 2, label: 'Tam', aria: 'Yapıldı (2)' }];
  const SCORE_WORD = { 0: 'Yok', 1: 'Kısmen', 2: 'Tam' };
  const scoreChoices = (it) => {
    const min = it.min_puan ?? 0, max = it.max ?? 2;
    if (min === 0 && max === 2) return SCORE;
    return Array.from({ length: max - min + 1 }, (_, idx) => {
      const v = min + idx, label = it.etiketler?.[v] || it.etiketler?.[String(v)] || `Puan ${v}`;
      return { v, label: String(v), aria: `${label} (${v})` };
    });
  };
  const scoreLabel = (it, score) => score == null ? 'Değerlendirilemedi' :
    it.etiketler?.[score] || it.etiketler?.[String(score)] || SCORE_WORD[score] || `Puan ${score}`;
  // puanı 1-5 renk düzeyine eşler (0-2 ölçeğinde 0→1, 1→3, 2→5); 0 = puansız
  const tierOf = (it, v) => {
    if (v == null) return 0;
    const min = it.min_puan ?? 0, max = it.max ?? 2;
    return max > min ? 1 + Math.round(((v - min) / (max - min)) * 4) : 0;
  };
  const tierPct = (p) => (p == null ? 0 : p < 35 ? 1 : p < 50 ? 2 : p < 65 ? 3 : p < 80 ? 4 : 5);
  const BAND = ['', 'Yetersiz', 'Gelişmeli', 'Orta', 'İyi', 'Çok iyi'];
  const scoreSeg = (i, sm) => {
    const aiDiff = i.puan_ai != null && i.puan !== i.puan_ai;
    return `<div class="segmented score-seg${sm ? ' sm' : ''}" data-scale="${i.min_puan ?? 0}-${i.max ?? 2}" role="group" aria-label="${esc(i.id)} puanı">${scoreChoices(i).map((s) => {
      const ai = aiDiff && s.v === i.puan_ai, aria = `${s.aria}${ai ? ' – yapay zekâ ön-puanı' : ''}`;
      return `<button data-score="${s.v}" data-tier="${tierOf(i, s.v)}" class="${ai ? 'is-ai' : ''}" aria-pressed="${i.puan === s.v}" aria-label="${esc(aria)}" title="${esc(aria)}">${s.label}</button>`;
    }).join('')}</div>`;
  };
  const isLow = (it) => it.puan != null && it.puan <= (it.dusuk_esik ?? 0);
  const isPartial = (it) => it.puan != null && it.puan > (it.dusuk_esik ?? 0) && it.puan <= (it.orta_esik ?? 1);
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = () => matchMedia('(max-width: 1199px)').matches;
  const ICON = {
    check: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7"/></svg>',
    pen: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13.5h5.5"/><path d="M10.75 2.75a1.4 1.4 0 0 1 2 2L5 12.5l-2.5.75.75-2.5z"/></svg>',
    play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5v9l7-4.5z" fill="currentColor"/></svg>',
    flag: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M8 2 14.5 13.5h-13z"/><path d="M8 6.5v3M8 11.5v.25" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5"/></svg>',
    next: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5"/></svg>',
    plus: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="m15.5 10.5 6-3.5v10l-6-3.5z"/></svg>',
    close: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>',
    link: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6.5 9.5a3 3 0 0 0 4.2 0l2.1-2.1a3 3 0 0 0-4.2-4.2l-.9.9M9.5 6.5a3 3 0 0 0-4.2 0L3.2 8.6a3 3 0 0 0 4.2 4.2l.9-.9"/></svg>',
    globe: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M2 8h12M8 2c1.8 1.7 2.6 3.7 2.6 6S9.8 12.3 8 14c-1.8-1.7-2.6-3.7-2.6-6S6.2 3.7 8 2z"/></svg>',
    yt: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="3" width="14" height="10" rx="3" fill="#e62117"/><path d="M6.5 5.8v4.4L10.3 8z" fill="#fff"/></svg>',
    drive: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.6 1.8h4.8l4.5 7.8-2.4 4.2-4.5-7.8z" fill="#ffba00"/><path d="M1.1 9.6 3.5 13.8h9L14.9 9.6H5.9z" fill="#2684fc"/><path d="M5.6 1.8 1.1 9.6l2.4 4.2 4.5-7.8z" fill="#00ac47"/></svg>',
    vimeo: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" rx="4" fill="#1ab7ea"/><path d="M12.8 5.4c-.1 1.1-.8 2.6-2.3 4.5-1.5 2-2.8 3-3.9 3-.7 0-1.2-.6-1.6-1.9l-.9-3.2c-.3-1.2-.7-1.9-1.1-1.9-.1 0-.4.2-1 .6l-.5-.7 1.7-1.5c.8-.7 1.4-1 1.8-1.1.9-.1 1.5.6 1.7 2 .2 1.5.4 2.5.5 2.8.3 1.2.6 1.8.9 1.8.3 0 .7-.4 1.2-1.2.5-.8.8-1.4.8-1.8.1-.7-.2-1.1-.8-1.1-.3 0-.6.1-.9.2.6-2 1.8-3 3.5-2.9 1.3 0 1.9.8 1.8 2.4z" fill="#fff"/></svg>',
  };

  // ------------------------------------------------------------------ uzak API & Google OAuth oturumu
  const _qsApi = new URLSearchParams(location.search).get('api');
  if (_qsApi) { try { sessionStorage.setItem('anamnez_api_base', _qsApi.replace(/\/+$/, '')); } catch {} }
  const getApiBase = () => {
    try { const s = sessionStorage.getItem('anamnez_api_base'); if (s) return s.replace(/\/+$/, ''); } catch {}
    return String((window.ANAMNEZ_CONFIG && window.ANAMNEZ_CONFIG.apiBase) || '').replace(/\/+$/, '');
  };
  const apiUrl = (path) => { const b = getApiBase(); return b ? `${b}${path}` : path; };
  const getToken = () => { try { return sessionStorage.getItem('anamnez_token') || ''; } catch { return ''; } };
  const setToken = (tok) => { try { tok ? sessionStorage.setItem('anamnez_token', tok) : sessionStorage.removeItem('anamnez_token'); } catch {} };
  const authHeaders = (extra = {}) => {
    const h = { ...extra };
    const tok = getToken();
    if (tok) h.Authorization = `Bearer ${tok}`;
    return h;
  };

  async function api(path, opts = {}) {
    const baseHeaders = opts.body ? { 'Content-Type': 'application/json' } : {};
    const headers = authHeaders({ ...baseHeaders, ...(opts.headers || {}) });
    const r = await fetch(apiUrl(path), {
      credentials: 'include',
      ...opts,
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    if (r.status === 401 && path !== '/api/auth/me') {
      setToken('');
      showAuthGate(state.auth, 'Oturum süresi doldu. Lütfen yetkili e-posta hesabınızla yeniden giriş yapın.');
      throw new Error('Giriş gerekli');
    }
    if (!r.ok) { let m = `${r.status}`; try { m = (await r.json()).detail || m; } catch { /* düz metin */ } throw new Error(m); }
    return r.json();
  }

  const DEMO = window.ANAMNEZ_DEMO || null; // tanıtım sürümü: kayıtlı analizler, yükleme kapalı
  const mediaUrl = (id, kind) => {
    if (DEMO) return (DEMO.media[id] || {})[kind] || '';
    const u = apiUrl(`/api/isler/${id}/${kind}`);
    const tok = getToken();
    return tok ? `${u}?t=${encodeURIComponent(tok)}` : u;
  };
  const view = $('#view');
  const sheet = $('#sheet');
  const state = { jobs: [], filter: null, sort: 'yeni', search: '', sys: null, auth: null, poll: null, report: null, job: null, tab: 'degerlendirme', itemFilter: 'tum', strip: null, sel: null, trMode: 'duz', diffOpen: null };
  const normTr = (s) => String(s || '').replace(/İ/g, 'i').replace(/I/g, 'i').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const jobTime = (j) => { const t = Date.parse(j?.olusturma || ''); return Number.isFinite(t) ? t : 0; };
  const jobSearchText = (j) => {
    const scen = j.secenekler?.senaryo === 'kotu_haber_olum' ? 'kotu haber olum haberi' : 'anamnez';
    const cat = CAT.find((c) => c.test(j));
    return normTr(`${j.baslik || ''} ${j.dosya || ''} ${j.kaynak_turu || ''} ${j.id || ''} ${j.olusturma || ''} ${when(j.olusturma)} ${scen} ${cat ? cat.label : ''}`);
  };
  const matchesSearch = (j, q) => {
    const tokens = normTr(q).split(/\s+/).filter(Boolean);
    if (!tokens.length) return true;
    const hay = jobSearchText(j);
    return tokens.every((t) => hay.includes(t));
  };
  const sortJobs = (list, mode = state.sort) => {
    const arr = [...list];
    if (mode === 'eski') return arr.sort((a, b) => jobTime(a) - jobTime(b));
    if (mode === 'puan-desc') return arr.sort((a, b) => ((b.ozet?.yuzde ?? -1) - (a.ozet?.yuzde ?? -1)) || (jobTime(b) - jobTime(a)));
    if (mode === 'puan-asc') return arr.sort((a, b) => ((a.ozet?.yuzde ?? 999) - (b.ozet?.yuzde ?? 999)) || (jobTime(b) - jobTime(a)));
    return arr.sort((a, b) => jobTime(b) - jobTime(a));
  };

  // ------------------------------------------------------------------ kabuk
  const typing = () => /input|textarea|select/i.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
  const search = $('#search');
  search.addEventListener('input', () => {
    state.search = search.value.trim();
    const inline = $('#jobs-search');
    if (inline && inline.value !== search.value) inline.value = search.value;
    if (route().name !== 'list') {
      location.hash = '#kayitlar';
    } else {
      renderJobs();
    }
  });
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && search.value) {
      e.preventDefault();
      search.value = '';
      state.search = '';
      const inline = $('#jobs-search');
      if (inline) inline.value = '';
      if (route().name === 'list') renderJobs();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !typing()) {
      e.preventDefault();
      const target = $('#jobs-search') || search;
      target.focus();
      target.select();
    }
  });

  // tema: açık (varsayılan) ↔ koyu; seçim yalnız bu tarayıcıda saklanır
  const THEMES = [{ id: null, label: 'açık' }, { id: 'dark', label: 'koyu' }];
  const themeBtn = $('#theme');
  const themeNow = () => Math.max(0, THEMES.findIndex((t) => t.id === (document.documentElement.dataset.theme || null)));
  const showTheme = () => themeBtn.setAttribute('aria-label', `Tema: ${THEMES[themeNow()].label}. Değiştirmek için tıklayın`);
  showTheme();
  themeBtn.addEventListener('click', () => {
    const next = THEMES[(themeNow() + 1) % THEMES.length];
    if (next.id) document.documentElement.dataset.theme = next.id; else delete document.documentElement.dataset.theme;
    try { next.id ? localStorage.setItem('anamnez-tema', next.id) : localStorage.removeItem('anamnez-tema'); } catch { /* depolama kapalı */ }
    showTheme(); redrawCharts();
  });
  // grafikler renklerini CSS değişkenlerinden çizim anında okur; tema değişince yeniden çizilir
  function redrawCharts() { if (!state.report) return; drawStrip(); if (['yuz', 'iletisim', 'bakis'].includes(state.tab)) drawPanel(); }

  function setNav(name) { $$('[data-nav]').forEach((a) => (a.dataset.nav === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))); }

  async function loadSystem() {
    try { state.sys = await api('/api/sistem'); } catch { state.sys = null; }
    const s = state.sys, dot = $('#sys-dot'), mini = $('#sys-mini');
    if (!s) { dot.className = 'rail-dot bad'; mini.textContent = 'Sunucuya ulaşılamıyor'; return; }
    const llm = s.dil_modeli || {};
    const ok = s.konusmaci_ayirma_hazir && s.yuz_analizi_hazir && (llm.kapali || (llm.erisilebilir && llm.model_yuklu));
    dot.className = `rail-dot ${ok ? 'ok' : 'bad'}`;
    mini.textContent = ok ? 'Tüm bileşenler hazır' : 'Bazı bileşenler hazır değil';
    $('.rail-item[data-nav="system"]').title = mini.textContent;
    drawReady();
  }
  const asrName = (b) => ({ mlx: 'Whisper (Apple GPU)', faster_whisper: 'Whisper (faster-whisper)', sherpa: 'Whisper (ONNX)' })[b] || b;

  // ------------------------------------------------------------------ yönlendirme
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    if (h.startsWith('kayit-') || h.startsWith('kayit/')) { const [id, tab] = h.slice(6).split('/'); return { name: 'report', id, tab }; }
    if (h.startsWith('altin-')) return { name: 'goldEdit', id: h.slice(6) };
    if (h === 'altin') return { name: 'gold' };
    if (h === 'rubrik') return { name: 'rubric' };
    if (h === 'kotu-haber') return { name: 'badnews' };
    if (h === 'kullanicilar') return { name: 'users' };
    if (h === 'sistem') return { name: 'system' };
    return { name: 'list', sub: h.split('/')[1] };
  }
  window.addEventListener('hashchange', render);
  // ekran girişi: görünüm her çizimde yumuşakça belirir (hareket azaltma tercihinde CSS kapatır)
  function enter() { view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); }
  // sayılar 0'dan hedefe sayarak yükselir; metindeki ilk tam sayı canlandırılır
  function countUp(root = view) {
    if (reduced()) return;
    $$('[data-count]', root).forEach((el) => {
      const txt = el.textContent, m = txt.match(/\d+/); if (!m || /\d[.,]\d/.test(txt)) return;
      const to = +m[0], t0 = performance.now(), dur = 900;
      const step = (now) => { const k = Math.min(1, (now - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - k, 3))); el.textContent = txt.replace(m[0], String(v)); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }
  function render() {
    goldFlush();
    enter();
    clearInterval(state.poll); state.poll = null; state.report = null; state.strip = null; state.sel = null;
    const r = route();
    setNav(r.name === 'report' ? 'list' : r.name === 'goldEdit' ? 'gold' : r.name);
    sheet.classList.toggle('is-desk', r.name === 'report' || r.name === 'goldEdit');
    sheet.scrollTop = 0;
    if (r.name === 'list') return renderList();
    if (r.name === 'report') return renderReport(r.id);
    if (r.name === 'gold') return renderGoldList();
    if (r.name === 'goldEdit') return renderGoldEdit(r.id);
    if (r.name === 'rubric') return renderRubric();
    if (r.name === 'badnews') return renderBadNews();
    if (r.name === 'users') return renderUsers();
    return renderSystem();
  }

  // ================================================================== KAYITLAR
  const CAT = [
    { id: 'bekliyor', label: 'Tamamlandı', test: (j) => j.durum === 'tamamlandi' && !(j.ozet && j.ozet.onaylandi) },
    { id: 'isleniyor', label: 'Analiz ediliyor', test: (j) => ['yukleniyor', 'sirada', 'isleniyor'].includes(j.durum) },
    { id: 'onaylandi', label: 'Eğitici onayladı', test: (j) => j.durum === 'tamamlandi' && j.ozet && j.ozet.onaylandi },
    { id: 'hata', label: 'Hata', test: (j) => j.durum === 'hata' },
  ];

  async function renderList() {
    view.innerHTML = `
      <div class="page-head">
        <div><h1 class="big">Kayıtlar</h1><p class="finding" id="finding">&nbsp;</p></div>
        <button class="btn primary" id="new-up">${ICON.plus}Yeni analiz</button>
      </div>
      <div class="jobs-toolbar">
        <div class="jobs-search-box" role="search">
          <svg class="js-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="7" cy="7" r="4.75"/><path d="m10.5 10.5 3 3" stroke-linecap="round"/></svg>
          <input id="jobs-search" type="search" value="${esc(state.search)}" placeholder="Kayıt ara: öğrenci adı, başlık, tarih, kötü haber, anamnez…" aria-label="Kayıtlarda dinamik ara" autocomplete="off">
          <span class="js-count num" id="js-count"></span>
          <button type="button" class="js-clear" id="js-clear" aria-label="Aramayı temizle" ${state.search ? '' : 'hidden'}>×</button>
        </div>
        <div class="sort-seg" id="sort-seg" role="group" aria-label="Tarihe ve puana göre sırala">
          <button type="button" data-sort="yeni" aria-pressed="${state.sort === 'yeni'}">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v10M4.5 9.5 8 13l3.5-3.5"/></svg>
            En yeni
          </button>
          <button type="button" data-sort="eski" aria-pressed="${state.sort === 'eski'}">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V3M4.5 6.5 8 3l3.5 3.5"/></svg>
            En eski
          </button>
          <button type="button" data-sort="puan-desc" aria-pressed="${state.sort === 'puan-desc'}">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 2.5 1.7 3.4 3.8.6-2.7 2.6.6 3.8L8 11.1 4.6 12.9l.6-3.8L2.5 6.5l3.8-.6z"/></svg>
            Yüksek puan
          </button>
        </div>
      </div>
      <div class="chips" id="counts" role="group" aria-label="Duruma göre süz"></div>
      <div id="jobs"></div>
      ${uploadDialog()}
      <div class="dropzone-overlay" id="drop-overlay" hidden><div>${ICON.video}<strong>Videoyu bırakın</strong><span>Analiz için yükleme penceresi açılır</span></div></div>`;
    const jSearch = $('#jobs-search');
    const jClear = $('#js-clear');
    const syncClear = (val) => {
      state.search = val.trim();
      if (search.value !== val) search.value = val;
      if (jClear) jClear.hidden = !state.search;
      renderJobs();
    };
    jSearch?.addEventListener('input', () => syncClear(jSearch.value));
    jSearch?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && jSearch.value) { e.preventDefault(); jSearch.value = ''; syncClear(''); }
    });
    jClear?.addEventListener('click', () => { jSearch.value = ''; syncClear(''); jSearch.focus(); });
    $$('#sort-seg button').forEach((b) => b.addEventListener('click', () => {
      state.sort = b.dataset.sort;
      $$('#sort-seg button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.sort === state.sort)));
      renderJobs();
    }));
    bindUpload();
    drawReady();
    if (route().sub === 'baglanti') openLink(); else if (route().sub === 'yukle') openUpload();
    await refreshJobs();
  }

  function uploadDialog() {
    return `<dialog class="dlg" id="up-dlg" aria-labelledby="up-h">
      <form method="dialog" class="dlg-inner" id="upload">
        <header class="dlg-head"><h2 id="up-h">Yeni görüşme analizi</h2><button class="btn ghost icon-btn" value="cancel" aria-label="Kapat">${ICON.close}</button></header>
        <div class="segmented src-switch" role="tablist" aria-label="Video kaynağı">
          <button type="button" role="tab" aria-selected="true" aria-pressed="true" data-src="dosya">Dosya</button>
          <button type="button" role="tab" aria-selected="false" aria-pressed="false" data-src="baglanti">Bağlantı</button>
        </div>
        <div class="link-pane" id="link-pane" hidden>
          <div class="field"><label for="url">Video bağlantısı</label>
            <div class="url-wrap"><span class="url-src" id="url-src" aria-hidden="true">${ICON.link}</span><input class="input" id="url" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://… bağlantısını yapıştırın"></div>
            <span class="meta" id="url-kind">YouTube, herkese açık Google Drive dosyası, Vimeo ya da doğrudan video bağlantısı.</span>
            <p class="field-error" id="url-err" role="alert" hidden></p></div>
          <p class="meta net-note">${ICON.globe}<span>Video bu bilgisayara indirilir; yalnız indirme için internet gerekir, analiz yine yerelde yapılır. Paylaşma hakkınız olan videoları kullanın; gerçek hasta videolarını herkese açık bağlantıyla paylaşmayın.</span></p>
        </div>
        <label class="drop" id="drop">
          <input type="file" id="file" class="sr" accept="video/*,audio/*,.mkv,.m4a">
          <span class="drop-icon" aria-hidden="true">${ICON.video}</span>
          <strong>Videoyu buraya bırakın ya da seçin</strong>
          <span class="meta">MP4, MOV, MKV, WEBM ya da ses dosyası. Dosya bu bilgisayardan çıkmaz.</span>
          <span class="file" id="file-name"></span>
        </label>
        <div class="field"><label for="title">Başlık</label><input class="input" id="title" placeholder="3. sınıf · göğüs ağrısı istasyonu" maxlength="120"></div>
        <div class="opts">
          <label class="check"><input type="checkbox" class="switch" id="opt-face" checked><span>Yüz ifadesi analizi<span class="meta">Gözlenen ifade; puana eklenmez</span></span></label>
          <label class="check"><input type="checkbox" class="switch" id="opt-llm" checked><span>Dil modeliyle değerlendirme<span class="meta">Kapalıysa yalnız kurallar çalışır</span></span></label>
        </div>
        <div class="progress" id="up-progress" hidden><span style="width:0"></span></div>
        <div class="ready" id="ready"></div>
        <footer class="dlg-foot"><span class="meta" id="up-status" role="status"></span><button class="btn" value="cancel">Vazgeç</button><button class="btn primary" id="send" type="button" disabled>Analize gönder</button></footer>
      </form>
    </dialog>`;
  }

  function drawReady() {
    const el = $('#ready'), s = state.sys; if (!el) return;
    if (!s) { el.textContent = 'Sistem durumu okunamadı.'; return; }
    const llm = s.dil_modeli || {}, llmOk = llm.erisilebilir && llm.model_yuklu;
    el.innerHTML = `<span><span class="dot ok"></span>Konuşma tanıma: ${esc(asrName(s.konusma_tanima))}</span>
      <span><span class="dot ${s.yuz_analizi_hazir ? 'ok' : 'bad'}"></span>Yüz ifadesi analizi ${s.yuz_analizi_hazir ? 'hazır' : 'kurulmamış'}</span>
      <span><span class="dot ${llm.kapali ? '' : llmOk ? 'ok' : 'bad'}"></span>Dil modeli ${llm.kapali ? 'kapalı' : llmOk ? `hazır (${esc(llm.model)})` : `hazır değil · <a class="link" href="#sistem">Sistem durumu</a>`}</span>`;
  }

  async function refreshJobs(fromPoll = false) {
    const previous = state.jobs;
    try { state.jobs = await api('/api/isler'); } catch (e) {
      if (fromPoll && route().name === 'list' && $('#jobs')) {
        let error = $('#jobs-error');
        if (!error) { $('#jobs').insertAdjacentHTML('beforebegin', '<p class="error" id="jobs-error" role="alert"></p>'); error = $('#jobs-error'); }
        error.textContent = `Kayıtlar güncellenemedi: ${e.message}`;
      } else {
        $('#jobs') && ($('#jobs').innerHTML = `<p class="error">Kayıtlar yüklenemedi: ${esc(e.message)}. <button class="link" id="retry">Yeniden dene</button></p>`);
        $('#retry')?.addEventListener('click', () => refreshJobs());
      }
      return;
    }
    $('#jobs-error')?.remove();
    updateNavCount();
    if (route().name === 'list') {
      const byId = new Map(state.jobs.map((job) => [job.id, job]));
      const listChanged = previous.length !== state.jobs.length || previous.some((old) => {
        const current = byId.get(old.id);
        return !current || old.durum !== current.durum || CAT.some((cat) => cat.test(old) !== cat.test(current));
      });
      if (!fromPoll || listChanged) renderJobs();
      else updateJobProgress();
    }
    const busy = state.jobs.some(CAT[1].test);
    clearInterval(state.poll); state.poll = busy ? setInterval(() => refreshJobs(true), 2000) : null;
  }

  function updateJobProgress() {
    const cards = new Map($$('#jobs .rec[data-job-id]').map((card) => [card.dataset.jobId, card]));
    state.jobs.filter(CAT[1].test).forEach((job) => {
      const card = cards.get(job.id), progress = card && $('.rec-progress', card);
      if (!progress) return;
      const [step, percent] = progress.children;
      step.textContent = job.adim || 'Sırada';
      percent.textContent = pct(job.ilerleme, 0);
      $('.progress > span', card).style.width = `${Math.round(job.ilerleme || 0)}%`;
    });
  }

  function updateNavCount() {
    const el = $('#nav-count'); el.textContent = ''; el.setAttribute('aria-label', '');
  }

  function renderJobs() {
    const jobs = state.jobs;
    const counts = CAT.map((c) => ({ ...c, n: jobs.filter(c.test).length }));
    $('#counts').innerHTML = `<button class="chip" aria-pressed="${!state.filter}" data-cat="">Tümü <span class="num">${nf0.format(jobs.length)}</span></button>`
      + counts.map((c) => `<button class="chip" aria-pressed="${state.filter === c.id}" data-cat="${c.id}"><span class="chip-dot"></span>${c.label} <span class="num">${nf0.format(c.n)}</span></button>`).join('');
    $$('#counts .chip').forEach((b) => b.addEventListener('click', () => { state.filter = b.dataset.cat || null; renderJobs(); }));

    const waiting = jobs.filter(CAT[0].test), busy = jobs.filter(CAT[1].test);
    const fin = $('#finding');
    if (!jobs.length) fin.textContent = 'Henüz kayıt yok. İlk görüşme videosunu yükleyerek başlayın.';
    else if (waiting.length) { const oldest = waiting.reduce((a, b) => (a.olusturma < b.olusturma ? a : b)); fin.innerHTML = `<strong>${waiting.length} kayıt hazır.</strong> En eskisi ${esc(when(oldest.olusturma).toLowerCase())} yüklendi${busy.length ? `; ${busy.length} kayıt analiz ediliyor` : ''}.`; }
    else if (busy.length) fin.textContent = `${busy.length} kayıt analiz ediliyor; bitince burada görünecek.`;
    else fin.textContent = 'Bekleyen kayıt yok.';

    const cat = CAT.find((c) => c.id === state.filter);
    const q = state.search;
    const rows = sortJobs(jobs.filter((j) => (!cat || cat.test(j)) && matchesSearch(j, q)), state.sort);
    const jc = $('#js-count');
    if (jc) {
      jc.textContent = q || cat ? `${nf0.format(rows.length)} / ${nf0.format(jobs.length)}` : `${nf0.format(jobs.length)} kayıt`;
    }
    const jClear = $('#js-clear');
    if (jClear) jClear.hidden = !q;
    const box = $('#jobs');
    if (!jobs.length) {
      box.innerHTML = `<button class="empty-hero" id="empty-up"><span class="drop-icon">${ICON.video}</span><strong>İlk görüşme videosunu yükleyin</strong><span>Videoyu bu alana sürükleyin ya da tıklayın. Analiz bitince ön-puanı ve incelemeniz gereken maddeleri burada göreceksiniz.</span></button>`;
      $('#empty-up').addEventListener('click', openUpload); return;
    }
    if (!rows.length) {
      box.innerHTML = `<div class="empty">${q ? `“${esc(state.search)}” ile eşleşen kayıt yok. <button class="link" id="empty-clear">Aramayı temizle</button>` : `${esc(cat.label)} durumunda kayıt yok.`}</div>`;
      $('#empty-clear')?.addEventListener('click', () => { search.value = ''; const js = $('#jobs-search'); if (js) js.value = ''; state.search = ''; renderJobs(); });
      return;
    }
    box.innerHTML = `<ul class="rec-grid">${rows.map(jobCard).join('')}</ul>`;
    countUp(box);
    $$('#jobs [data-retry]').forEach((b) => b.addEventListener('click', async (e) => { e.preventDefault(); try { await api(`/api/isler/${b.dataset.retry}/yeniden`, { method: 'POST' }); refreshJobs(); } catch (err) { b.textContent = err.message; } }));
    $$('#jobs img.thumb-img').forEach((img) => img.addEventListener('error', () => img.remove(), { once: true }));
  }

  function jobCard(j, idx = 0) {
    const o = j.ozet || {};
    const done = j.durum === 'tamamlandi';
    let pill, body;
    if (CAT[0].test(j)) pill = '<span class="pill pos">Tamamlandı</span>';
    else if (CAT[2].test(j)) pill = '<span class="pill pos">Eğitici onayladı</span>';
    else if (j.durum === 'hata') pill = '<span class="pill neg">Hata</span>';
    else pill = `<span class="pill">${j.durum === 'sirada' ? 'Sırada' : j.durum === 'yukleniyor' ? 'Yükleniyor' : 'Analiz ediliyor'}</span>`;
    if (done) {
      body = `<dl class="rec-stats">
        <div><dt>Ön-puan</dt><dd class="num score" ${o.yuzde != null ? `data-tier="${tierPct(o.yuzde)}"` : ''} data-count>${o.yuzde != null ? pct(o.yuzde, 0) : '–'}</dd></div>
        <div><dt>Düzeltilen</dt><dd class="num">${nf0.format(o.duzeltilen || 0)}</dd></div>
        <div><dt>Kritik eksik</dt><dd class="num ${o.kritik ? 'neg' : ''}">${nf0.format(o.kritik || 0)}</dd></div>
      </dl>`;
    } else if (j.durum === 'hata') {
      body = `<p class="rec-err">${esc((j.hata || 'Bilinmeyen hata').split(':')[0])} · <button class="link" data-retry="${j.id}">Yeniden dene</button></p>`;
    } else {
      body = `<div class="rec-progress"><span>${esc(j.adim || 'Sırada')}</span><span class="num">${pct(j.ilerleme, 0)}</span></div><div class="progress"><span style="width:${Math.round(j.ilerleme || 0)}%"></span></div>`;
    }
    return `<li class="rec ${CAT[0].test(j) ? 'is-waiting' : ''}" data-job-id="${esc(j.id)}" style="--i:${Math.min(idx, 12)}">
      <a class="rec-link" href="#kayit-${j.id}">
        <div class="thumb">${done || j.durum === 'hata' ? `<img class="thumb-img" loading="lazy" alt="" src="${mediaUrl(j.id, 'poster')}">` : ''}<span class="thumb-ph" aria-hidden="true">${ICON.video}</span>${pill}${done && o.sure_sn != null ? `<span class="thumb-dur num">${mmss(o.sure_sn)}</span>` : ''}${done && o.kalite && o.kalite !== 'iyi' ? `<span class="thumb-q ${o.kalite}" title="${o.kalite === 'zayif' ? 'Kayıt kalitesi düşük: bazı bölümler güvenilir değil' : 'Kayıt kalitesi orta'}">${o.kalite === 'zayif' ? 'Düşük kalite' : 'Orta kalite'}</span>` : ''}</div>
        <div class="rec-body"><h2 class="rec-title">${esc(j.baslik)}</h2><p class="sub">${j.kaynak_url ? `<span class="src-tag">${ICON[{ YouTube: 'yt', 'Google Drive': 'drive', Vimeo: 'vimeo' }[j.kaynak_turu] || 'link']}${esc(j.kaynak_turu || 'Bağlantı')}</span> · ` : ''}${esc(when(j.olusturma))}${j.kaynak_url ? '' : ` · ${esc(j.dosya)}`}</p></div>
      </a>
      <div class="rec-foot">${body}</div>
    </li>`;
  }

  // ------------------------------------------------------------------ yükleme
  let openLink = () => openUpload(); // bağlantı sekmesiyle aç (bindUpload içinde tanımlanır)
  let syncLink = () => {};             // bağlantı desteği sistem durumundan okunur; pencere her açıldığında güncellenir
  function openUpload() { const d = $('#up-dlg'); if (d && !d.open) { syncLink(); d.showModal(); } }
  function bindUpload() {
    const dlg = $('#up-dlg'), file = $('#file'), drop = $('#drop'), send = $('#send');
    let chosen = null;
    $('#new-up').addEventListener('click', openUpload);
    const pick = (f) => { if (!f) return; chosen = f; $('#file-name').textContent = `${f.name} · ${(f.size / 1048576).toLocaleString('tr', { maximumFractionDigits: 1 })} MB`; send.disabled = false; if (!$('#title').value) $('#title').value = f.name.replace(/\.[^.]+$/, ''); };
    file.addEventListener('change', () => pick(file.files[0]));
    // kaynak seçimi: dosya | bağlantı
    let mode = 'dosya';
    const urlIn = $('#url'), urlErr = $('#url-err'), linkOk = () => state.sys?.baglanti_destegi !== false;
    const kindOf = (u) => { try { const h = new URL(u).hostname.toLowerCase(); if (/(^|\.)(youtube\.com|youtu\.be)$/.test(h)) return ['yt', 'YouTube videosu']; if (/(^|\.)(drive|docs)\.google\.com$/.test(h)) return ['drive', /\/folders\//.test(u) ? 'Drive klasörü — videonun kendi bağlantısını verin' : 'Google Drive dosyası (herkese açık olmalı)']; if (/(^|\.)vimeo\.com$/.test(h)) return ['vimeo', 'Vimeo videosu']; return ['link', /\.(mp4|mov|m4v|webm|mkv)(\?|$)/i.test(u) ? 'Doğrudan video dosyası' : 'Web bağlantısı — sayfada video aranır']; } catch { return null; } };
    const showKind = () => {
      const v = urlIn.value.trim(), k = v ? kindOf(v) : null;
      $('#url-src').innerHTML = ICON[k ? k[0] : 'link'];
      $('#url-kind').textContent = !v ? 'YouTube, herkese açık Google Drive dosyası, Vimeo ya da doğrudan video bağlantısı.' : k ? k[1] : 'Geçerli bir bağlantı değil (https:// ile başlamalı).';
      urlErr.hidden = true;
      if (mode === 'baglanti') send.disabled = !k || !linkOk();
    };
    const setMode = (m) => {
      mode = m;
      $$('.src-switch [data-src]', dlg).forEach((b) => { const on = b.dataset.src === m; b.setAttribute('aria-selected', on); b.setAttribute('aria-pressed', on); });
      $('#link-pane').hidden = m !== 'baglanti'; drop.hidden = m === 'baglanti';
      send.textContent = m === 'baglanti' ? 'İndir ve analiz et' : 'Analize gönder';
      if (m === 'baglanti') { showKind(); urlIn.focus(); } else send.disabled = !chosen;
    };
    $$('.src-switch [data-src]', dlg).forEach((b) => b.addEventListener('click', () => setMode(b.dataset.src)));
    syncLink = () => { const b = $('.src-switch [data-src="baglanti"]', dlg); b.disabled = !linkOk(); b.title = linkOk() ? '' : 'Bağlantıdan içe aktarma için yt-dlp gerekli: uv pip install yt-dlp'; if (!linkOk() && mode === 'baglanti') setMode('dosya'); };
    urlIn.addEventListener('input', showKind);
    urlIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!send.disabled) send.click(); } });
    openLink = (u) => { openUpload(); setMode('baglanti'); if (u) { urlIn.value = u; showKind(); } };
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => { e.stopPropagation(); pick(e.dataTransfer.files[0]); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // dışına tıklayınca kapanır
    // sayfanın herhangi bir yerine sürükle-bırak
    const overlay = $('#drop-overlay');
    let depth = 0;
    const hasFiles = (e) => { const t = [...(e.dataTransfer?.types || [])]; return t.includes('Files') || t.includes('text/uri-list'); };
    view.ondragenter = (e) => { if (!hasFiles(e) || dlg.open || route().name !== 'list') return; e.preventDefault(); depth++; overlay.hidden = false; };
    view.ondragover = (e) => { if (hasFiles(e) && !dlg.open && route().name === 'list') e.preventDefault(); };
    view.ondragleave = () => { if (--depth <= 0) { depth = 0; if (overlay) overlay.hidden = true; } };
    view.ondrop = (e) => {
      if (!hasFiles(e) || dlg.open || route().name !== 'list') return;
      e.preventDefault(); depth = 0; overlay.hidden = true;
      if (e.dataTransfer.files.length) { openUpload(); pick(e.dataTransfer.files[0]); return; }
      const u = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain') || '').split('\n').find((x) => /^https?:/.test(x.trim()));
      if (u) openLink(u.trim());
    };
    send.addEventListener('click', async () => {
      if (mode === 'baglanti') {
        if (DEMO) { $('#up-status').textContent = 'Bu tanıtım sayfasında analiz yapılamaz.'; return; }
        const status = $('#up-status');
        send.disabled = true; status.textContent = 'Bağlantı denetleniyor…'; urlErr.hidden = true;
        try {
          await api('/api/isler/baglanti', { method: 'POST', body: { url: urlIn.value.trim(), baslik: $('#title').value, yuz: $('#opt-face').checked, llm: $('#opt-llm').checked } });
        } catch (e) { urlErr.textContent = e.message; urlErr.hidden = false; status.textContent = ''; send.disabled = false; urlIn.focus(); return; }
        urlIn.value = ''; $('#title').value = ''; status.textContent = ''; setMode('dosya');
        dlg.close(); state.filter = null; refreshJobs(); return;
      }
      if (!chosen) return;
      if (DEMO) { $('#up-status').textContent = 'Bu tanıtım sayfasında analiz yapılamaz; uygulamayı Mac\'inizde ./run.sh ile çalıştırın.'; return; }
      const fd = new FormData();
      fd.append('dosya', chosen); fd.append('baslik', $('#title').value); fd.append('yuz', $('#opt-face').checked); fd.append('llm', $('#opt-llm').checked);
      const xhr = new XMLHttpRequest(), bar = $('#up-progress'), status = $('#up-status');
      bar.hidden = false; send.disabled = true; status.textContent = 'Yükleniyor…';
      xhr.upload.onprogress = (e) => { if (e.lengthComputable) { const p = e.loaded / e.total; bar.firstElementChild.style.width = `${p * 100}%`; status.textContent = `Yükleniyor ${pct0.format(p)}`; } };
      xhr.onload = () => {
        if (xhr.status >= 300) { status.textContent = `Yüklenemedi: ${(() => { try { return JSON.parse(xhr.responseText).detail; } catch { return xhr.status; } })()}`; send.disabled = false; return; }
        chosen = null; file.value = ''; $('#file-name').textContent = ''; $('#title').value = ''; bar.hidden = true; status.textContent = '';
        dlg.close(); state.filter = null; refreshJobs();
      };
      xhr.onerror = () => { status.textContent = 'Bağlantı kesildi; yükleme tamamlanmadı.'; send.disabled = false; };
      xhr.open('POST', apiUrl('/api/isler'));
      xhr.withCredentials = true;
      const tok = getToken();
      if (tok) xhr.setRequestHeader('Authorization', `Bearer ${tok}`);
      xhr.send(fd);
    });
  }

  // ================================================================== RAPOR (inceleme masası)
  async function renderReport(id) {
    view.innerHTML = `<div class="desk"><header class="desk-head"><a class="back" href="#kayitlar">${ICON.back}Kayıtlar</a><div class="skeleton" style="height:28px;width:min(420px,70%)"></div></header>
      <div class="desk-body"><div class="col skeleton"></div><div class="col skeleton"></div><div class="col skeleton"></div></div></div>`;
    let job;
    try { job = await api(`/api/isler/${id}`); } catch (e) { sheet.classList.remove('is-desk'); view.innerHTML = `<a class="back" href="#kayitlar">${ICON.back}Kayıtlar</a><h1 class="big" style="margin-top:12px">Kayıt bulunamadı</h1><p class="finding">${esc(e.message)}</p>`; return; }
    state.job = job;
    if (job.durum !== 'tamamlandi') { sheet.classList.remove('is-desk'); return renderPending(job); }
    try { state.report = await api(`/api/isler/${id}/rapor`); } catch (e) { sheet.classList.remove('is-desk'); view.innerHTML = `<a class="back" href="#kayitlar">${ICON.back}Kayıtlar</a><h1 class="big" style="margin-top:12px">${esc(job.baslik)}</h1><p class="finding error">Rapor açılamadı: ${esc(e.message)}</p>`; return; }
    const want = route().tab; state.tab = TABS.some((t) => t.id === want) ? want : 'degerlendirme'; state.itemFilter = 'tum';
    const first = items().find((i) => i.incele && !i.onaylandi);
    state.sel = narrow() ? null : first?.id || null;
    drawReport();
  }

  // app/pipeline.py STEPS ile aynı sıra ve adlar
  const PIPE = [
    ['Video indiriliyor', 'Bağlantıdan içe aktarma'], ['Ses ayrıştırılıyor', 'Ses kanalı ayrılıyor'],
    ['Konuşma tanınıyor', 'Whisper ile yazıya dökülüyor'], ['Konuşmacılar ayrılıyor', 'Hekim ve hasta sesleri ayrılıyor'],
    ['Transkript düzeltiliyor', 'Dil modeli konuşma tanıma hatalarını düzeltiyor'], ['Yüz ifadeleri analiz ediliyor', 'Yüz, ifade ve bakış'],
    ['Dil modeli değerlendiriyor', 'Rubrik maddeleri puanlanıyor'], ['Rapor hazırlanıyor', 'Eksikler ve empati fırsatları'],
  ];
  function stepsHTML(job) {
    const list = job.kaynak_url ? PIPE : PIPE.slice(1);
    const cur = list.findIndex(([n]) => n === job.adim);
    return `<ol class="steps">${list.map(([n, sub], i) => {
      const st = cur < 0 ? 'wait' : i < cur ? 'done' : i === cur ? 'run' : 'wait';
      return `<li class="step ${st}" style="--i:${i}"><span class="step-dot" aria-hidden="true">${st === 'done' ? ICON.check : i + 1}</span><span class="step-txt"><b>${esc(n)}${n === 'Transkript düzeltiliyor' ? '<span class="new-tag">Yeni</span>' : ''}</b><span class="meta">${esc(sub)}</span></span>${st === 'run' ? '<span class="sr">sürüyor</span>' : st === 'done' ? '<span class="sr">tamamlandı</span>' : ''}</li>`;
    }).join('')}</ol>`;
  }
  function renderPending(job) {
    const err = job.durum === 'hata';
    view.innerHTML = `
      <a class="back" href="#kayitlar">${ICON.back}Kayıtlar</a>
      <div class="page-head" style="margin-top:8px"><div><h1 class="big">${esc(job.baslik)}</h1>
        <p class="finding">${err ? `<span class="neg">Analiz tamamlanamadı:</span> ${esc(job.hata || '')}` : `${esc(job.adim || 'Sırada')} · <span class="num">${pct(job.ilerleme, 0)}</span>`}</p></div>
        ${err ? '<button class="btn primary" id="retry">Yeniden analiz et</button>' : ''}</div>
      ${err ? '' : `<div class="pending"><div class="progress lg"><span style="width:${Math.round(job.ilerleme || 0)}%"></span></div>
      ${stepsHTML(job)}
      <p class="meta">Bu sayfa analiz bitince kendiliğinden inceleme masasına dönüşür. 10 dakikalık bir görüşme, Apple M serisi bir bilgisayarda birkaç dakika sürer.</p></div>`}`;
    $('#retry')?.addEventListener('click', async () => { await api(`/api/isler/${job.id}/yeniden`, { method: 'POST' }); render(); });
    if (!err) state.poll = setInterval(async () => { try { const j = await api(`/api/isler/${job.id}`); if (j.durum !== job.durum || j.ilerleme !== job.ilerleme) { clearInterval(state.poll); if (route().id === job.id) renderReport(job.id); } } catch { /* sonraki denemede */ } }, 2000);
  }

  function items() { return state.report.kontrol_listesi.bolumler.flatMap((b) => b.maddeler); }
  const itemById = (id) => items().find((i) => i.id === id);

  function finding(rep) {
    const kl = rep.kontrol_listesi;
    const crit = items().filter((i) => i.kritik && isLow(i));
    const parts = [];
    if (crit.length) parts.push(`<span class="neg">Kritik madde yapılmadı: ${esc(crit.map((i) => `“${i.metin}”`).join(', '))}.</span>`);
    const missing = items().filter((i) => isLow(i) && !i.kritik).length;
    if (missing) parts.push(`${missing} madde daha yapılmadı.`);
    parts.push(rep.onay ? 'Eğitici değerlendirmeyi onayladı.' : 'Puanlar yapay zekâ tarafından verildi; dilediğiniz puanı değiştirebilirsiniz.');
    return parts.join(' ');
  }

  function drawReport() {
    const rep = state.report, job = state.job;
    const ok = !!rep.onay;
    view.innerHTML = `
      <div class="desk">
        <header class="desk-head">
          <a class="back" href="#kayitlar">${ICON.back}Kayıtlar</a>
          <div class="desk-title">
            <h1 id="rep-title">${esc(job.baslik || rep.baslik)}</h1><span id="rep-state">${ok ? '<span class="pill pos">Eğitici onayladı</span>' : '<span class="pill">Yapay zekâ analizi</span>'}</span><span id="rep-quality">${qualityPill(rep)}</span>
          </div>
          <div class="actions">
            ${DEMO ? '' : '<button class="btn ghost secondary" id="rerun">Yeniden analiz et</button><button class="btn secondary" id="print">Yazdır</button>'}
            <button class="btn ${ok ? '' : 'primary'}" id="approve">${ok ? 'Onayı geri al' : 'Onayla'}</button>
          </div>
          <p class="finding" id="rep-finding">${finding(rep)}</p>
          <details class="models"><summary>${esc(dur(rep.sure_sn))} görüşme · ${esc(when(rep.olusturma).toLocaleLowerCase('tr'))} analiz edildi${rep.uyarilar?.length ? ` · <span class="warn-text">${rep.uyarilar.length} uyarı</span>` : ''}</summary>
            <div id="rep-details">${detailsHTML(rep)}</div></details>
          <p class="finding error" id="rep-msg" role="alert" hidden></p>
        </header>
        <div class="desk-body">
          <section class="col col-media" aria-label="Video ve transkript">
            <video class="player" id="player" controls preload="metadata" playsinline poster="${mediaUrl(job.id, 'poster')}" src="${mediaUrl(job.id, 'video')}"></video>
            <div class="col-head"><h2 id="tr-h">Transkript</h2><span class="tr-actions" id="tr-actions">${trActions(rep)}</span></div>
            ${corrBanner(rep)}
            <div class="lines" id="lines" aria-labelledby="tr-h">${linesHTML(rep)}</div>
          </section>
          <section class="col col-work" aria-label="Değerlendirme">
            <div class="tabs" role="tablist" aria-label="Rapor bölümleri" id="tabs"></div>
            <div class="col-scroll" id="work-scroll"><div id="panel" role="tabpanel"></div></div>
          </section>
          <aside class="col col-side" id="side" aria-label="Seçili madde ve özet"></aside>
        </div>
        <section class="desk-strip strip-panel" aria-labelledby="strip-h">
          <header><h2 id="strip-h">Görüşme akışı</h2><ul class="legend" id="strip-legend"></ul></header>
          <div class="strip" id="strip"></div>
        </section>
      </div>`;
    bindReport();
    drawTabs(); drawPanel(); drawSide();
    drawStrip();
    // açılışta seçilen maddeyi orta sütunda görünür yap (yalnız o sütun kayar)
    const sc = $('#work-scroll'), row = state.sel && $(`.item[data-id="${state.sel}"]`);
    if (sc && row && !narrow()) sc.scrollTop = row.offsetTop - sc.offsetTop - sc.clientHeight / 3;
  }

  // ------------------------------------------------------------------ kalite, imza, rol düzeltme
  const QLV = { iyi: ['pos', 'Kayıt kalitesi iyi'], orta: ['warn', 'Kayıt kalitesi orta'], zayif: ['neg', 'Kayıt kalitesi düşük'] };
  function qualityPill(rep) {
    const k = rep.kalite; if (!k) return '';
    const [cls, lab] = QLV[k.seviye] || QLV.orta;
    return `<button class="pill ${cls} pill-btn" data-open-details title="${esc(k.ozet)}">${lab}</button>`;
  }
  function detailsHTML(rep) {
    const im = rep.imza, k = rep.kalite, lm = im?.dil_modeli;
    return `${k ? `<h4>Kayıt kalitesi</h4><ul class="checks">${k.denetimler.map((c) => `<li><span class="dot ${c.seviye === 'iyi' ? 'ok' : c.seviye === 'zayif' ? 'bad' : 'mid'}"></span><b>${esc(c.ad)}:</b> ${esc(c.aciklama)}</li>`).join('')}</ul>` : ''}
      ${(rep.uyarilar || []).length ? `<h4>Uyarılar</h4><ul>${rep.uyarilar.map((w) => `<li class="warn-text">${esc(w)}</li>`).join('')}</ul>` : ''}
      <h4>Kullanılan modeller</h4><ul>${Object.entries(rep.modeller || {}).map(([k2, v]) => `<li>${esc({ konusma_tanima: 'Konuşma tanıma', konusmaci_ayirma: 'Konuşmacı ayırma', yuz: 'Yüz ifadesi', dil_modeli: 'Dil modeli' }[k2] || k2)}: ${esc(v)}</li>`).join('')}</ul>
      ${im ? `<h4>Değerlendirme imzası <span class="mono">${esc(im.kod_ozeti || '')}</span></h4><p class="meta">Aynı imzalı raporlar aynı yöntemle puanlanmıştır ve karşılaştırılabilir. Rubrik ${esc(im.rubrik)} · istem ${esc(im.istem)} · kod ${esc(im.kod)}${lm ? ` · ${esc(lm.model)}${lm.ozet ? ` (${esc(lm.ozet)})` : ''} · ${nf0.format(lm.oylama)} oy, tohum ${nf0.format(lm.tohum)}${lm.onbellekten ? ` · ${nf0.format(lm.onbellekten)} yanıt önbellekten` : ''}` : ' · dil modeli kullanılmadı'}</p>` : '<p class="meta">Bu rapor imza özelliğinden önce üretildi; yeniden analiz edilirse imza eklenir.</p>'}`;
  }
  function lowConf(keys) {
    const k = state.report.kalite; if (!k) return '';
    const hit = keys.filter((x) => k.dusuk_guven.includes(x)); if (!hit.length) return '';
    const why = k.denetimler.filter((c) => c.seviye === 'zayif').map((c) => c.aciklama);
    return `<p class="notice lowconf"><b>Düşük güven.</b> Bu bölüm kayıt kalitesinden etkileniyor: ${esc(why.join('; '))}. ${keys.some((x) => ['empati', 'iletisim', 'bakis_konusma'].includes(x)) ? 'Transkriptte konuşmacı etiketine tıklayarak rolleri düzeltebilirsiniz.' : ''}</p>`;
  }
  const roleFixCount = (rep) => { const d = rep.roller?.duzeltme; return d ? d.konusmaci + d.ifade : 0; };
  function trActions(rep) {
    if (DEMO) return `<span class="meta num">${nf0.format(rep.transkript.length)} ifade</span>`;
    return `<span class="meta num">${nf0.format(rep.transkript.length)} ifade</span>
      <button class="btn ghost sm" id="swap-roles" title="Hekim ve hasta etiketlerini bütün transkriptte yer değiştir">Rolleri takas et</button>
      ${roleFixCount(rep) ? `<button class="btn ghost sm" id="reset-roles">Rol düzeltmelerini geri al</button>` : ''}`;
  }
  // kelime düzeyinde fark (LCS): çıkan kelimeler üstü çizili, girenler vurgulu
  function wordDiff(a, b) {
    // noktalama ve büyük/küçük harf farkı değişiklik sayılmaz: yalnız kelimenin kendisi değiştiyse işaretlenir
    const key = (w) => w.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]/gu, '');
    const x = a.split(/\s+/).filter(Boolean), y = b.split(/\s+/).filter(Boolean), n = x.length, m = y.length;
    const kx = x.map(key), ky = y.map(key);
    const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = kx[i] === ky[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n && j < m) { if (kx[i] === ky[j]) { out.push(esc(y[j])); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push(`<del>${esc(x[i++])}</del>`); else out.push(`<ins>${esc(y[j++])}</ins>`); }
    while (i < n) out.push(`<del>${esc(x[i++])}</del>`);
    while (j < m) out.push(`<ins>${esc(y[j++])}</ins>`);
    return out.join(' ');
  }
  const corrCount = (rep) => rep.transkript.filter((u) => u.ham_metin != null).length;
  function corrNote(rep) {
    const n = corrCount(rep); if (!n) return '';
    return `<p class="corr-note">${ICON.pen}<span><b class="num">${nf0.format(n)}</b> transkript satırı dil modeliyle düzeltildi. Ham metin saklanır; transkriptte “Ham” görünümüne geçebilirsiniz.</span></p>`;
  }
  // transkriptin üstünde: kaç satırın düzeltildiği ve Düzeltilmiş/Ham anahtarı; özellik yoksa nasıl açılacağı
  function corrBanner(rep) {
    const n = corrCount(rep);
    if (n) return `<div class="corr-banner" id="corr-banner">${ICON.pen}<span class="cb-txt"><b class="num">${nf0.format(n)} satır</b> yapay zekâ ile düzeltildi. Turuncu satırlardaki etikete tıklayıp neyin değiştiğini görün.</span>${trModeHTML(rep)}</div>`;
    if (rep.transkript_duzeltme) return `<div class="corr-banner off" id="corr-banner">${ICON.pen}<span class="cb-txt">Transkript düzeltme çalıştı; düzeltilecek satır bulunmadı.</span></div>`;
    return `<div class="corr-banner off" id="corr-banner">${ICON.pen}<span class="cb-txt"><b>Yeni:</b> transkript düzeltme bu kayıt analiz edildikten sonra eklendi. Konuşma tanıma hatalarının düzeltilmesi için kaydı yeniden analiz edin.</span></div>`;
  }
  function trModeHTML(rep) {
    if (!corrCount(rep)) return '';
    return `<span class="segmented tr-mode" role="group" aria-label="Transkript görünümü"><button data-tr-mode="duz" aria-pressed="${state.trMode === 'duz'}">Düzeltilmiş</button><button data-tr-mode="ham" aria-pressed="${state.trMode === 'ham'}">Ham</button></span>`;
  }
  function lineText(u) {
    const corr = u.ham_metin != null;
    const shown = corr && state.trMode === 'ham' ? u.ham_metin : u.text;
    const open = corr && state.diffOpen === u.uid;
    return `<span class="txt">${esc(shown)}${corr ? `<button class="corr-badge" data-diff-uid="${u.uid}" aria-expanded="${open}" title="Dil modelinin yaptığı değişikliği göster">${ICON.pen}${open ? 'Gizle' : state.trMode === 'ham' ? 'Düzeltmeyi gör' : 'AI düzeltti'}</button>` : ''}</span>${open ? `<span class="diff" role="note"><span class="diff-h">Değişiklik · <del>çıkan</del> · <ins>giren</ins></span>${wordDiff(u.ham_metin, u.text)}</span>` : ''}`;
  }
  function linesHTML(rep) {
    return rep.transkript.map((u, i) => `<div class="line ${u.rol_duzeltildi ? 'fixed' : ''} ${u.ham_metin != null ? 'corrected' : ''}" style="--i:${Math.min(i, 20)}" data-uid="${u.uid}" data-t="${u.start}" role="button" tabindex="0"><span class="t num">${mmss(u.start)}</span>${DEMO ? `<span class="who ${u.rol}">${esc(ROLE[u.rol] || u.rol)}</span>` : `<button class="who who-btn ${u.rol}" data-role-uid="${u.uid}" aria-label="${esc(u.uid)} konuşmacısı ${esc(ROLE[u.rol] || u.rol)}; ${u.rol === 'hekim' ? 'hasta' : 'hekim'} olarak işaretlemek için tıklayın" title="Konuşmacıyı değiştir">${esc(ROLE[u.rol] || u.rol)}${u.rol_duzeltildi ? '<span class="fix-dot" aria-hidden="true"></span>' : ''}</button>`}${lineText(u)}</div>`).join('');
  }
  async function sendRoles(body) {
    const sc = $('#work-scroll'), keep = sc?.scrollTop ?? 0, lines = $('#lines'), keepL = lines?.scrollTop ?? 0;
    let r;
    try { r = await api(`/api/isler/${state.job.id}/roller`, { method: 'PUT', body }); } catch (e) { showMsg(`Rol kaydedilemedi: ${e.message}`); return; }
    state.report = r;
    if (state.sel && !itemById(state.sel)) state.sel = null;
    $('#lines').innerHTML = linesHTML(r); $('#lines').scrollTop = keepL;
    $('#tr-actions').innerHTML = trActions(r); bindTrActions();
    $('#rep-finding').innerHTML = finding(r); $('#rep-quality').innerHTML = qualityPill(r); $('#rep-details').innerHTML = detailsHTML(r);
    drawTabs(); drawPanel(); drawSide(); drawStrip();
    if (sc) sc.scrollTop = keep;
  }
  function redrawLines() { const l = $('#lines'); if (!l) return; const keep = l.scrollTop; l.innerHTML = linesHTML(state.report); l.scrollTop = keep; }
  function bindTrActions() {
    const rep = state.report;
    $$('[data-tr-mode]').forEach((b) => b.addEventListener('click', () => {
      state.trMode = b.dataset.trMode; state.diffOpen = null;
      $$('[data-tr-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      redrawLines();
    }));
    $('#swap-roles')?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.textContent = 'Emin misiniz? Tekrar tıklayın'; setTimeout(() => { delete btn.dataset.armed; btn.textContent = 'Rolleri takas et'; }, 5000); return; }
      const orig = Object.fromEntries((rep.transkript || []).map((u) => [u.speaker_ai ?? u.speaker, null]));
      const map = rep.roller?.eslesme || {}, body = { konusmaci: {} };
      Object.keys(orig).forEach((spk) => { const r0 = map[spk]; if (r0 === 'hekim') body.konusmaci[spk] = 'hasta'; else if (r0 === 'hasta') body.konusmaci[spk] = 'hekim'; });
      sendRoles(body);
    });
    $('#reset-roles')?.addEventListener('click', () => sendRoles({ sifirla: true }));
  }

  // sağ panel: seçili madde ayrıntısı ya da genel özet
  function drawSide() {
    const el = $('#side'); if (!el) return;
    const it = state.sel && itemById(state.sel);
    if (it && !narrow()) { el.innerHTML = detailHTML(it, true); bindDetail(el, it); return; }
    const rep = state.report, kl = rep.kontrol_listesi, t = kl.toplam;
    const crit = items().filter((i) => i.kritik && isLow(i));
    const todo = items().filter((i) => i.incele && !i.onaylandi);
    el.innerHTML = `
      <div class="side-pad">
        <div class="score-card" ${t.yuzde != null ? `data-tier="${tierPct(t.yuzde)}"` : ''}><span class="kpi-label">Ön-puan${t.eksiksiz === false ? ' (geçici)' : ''}</span><span class="score-big num" data-count>${pct(t.yuzde, 0)}</span>${t.yuzde != null ? `<span class="score-band">${BAND[tierPct(t.yuzde)]}</span>` : ''}<span class="meta num">${nf0.format(kl.puanlanan_madde_sayisi ?? items().length)} / ${nf0.format(kl.madde_sayisi ?? items().length)} ölçüt puanlandı${kl.duzeltilen_madde_sayisi ? ` · ${kl.duzeltilen_madde_sayisi} düzeltme` : ''}</span>${distHTML()}</div>
        <dl class="mini-kpis">
          <div><dt>Düzeltilen</dt><dd class="num">${nf0.format(kl.duzeltilen_madde_sayisi || 0)}</dd></div>
          <div><dt>Kritik eksik</dt><dd class="num ${crit.length ? 'neg' : ''}">${nf0.format(crit.length)}</dd></div>
          <div><dt>Düşük puan</dt><dd class="num">${nf0.format(items().filter(isLow).length)}</dd></div>
        </dl>
        ${gazeLine()}
        <h3 class="side-h">Bölümler</h3>
        <ul class="sec-bars">${kl.bolumler.filter((b) => b.madde_sayisi || b.max).map((b) => `<li ${b.yuzde != null ? `data-tier="${tierPct(b.yuzde)}"` : ''}><span class="sec-name">${esc(b.ad)}</span><span class="num meta">${b.yuzde == null ? `${b.puanlanan_madde_sayisi ?? 0}/${b.madde_sayisi ?? 0} puanlandı` : pct(b.yuzde, 0)}</span><span class="bar"><span style="width:${b.yuzde ?? 0}%"></span></span></li>`).join('')}</ul>
        ${todo.length ? `<h3 class="side-h">İncelemenizi bekleyenler</h3><ul class="todo">${todo.map((i) => `<li><button data-pick="${i.id}"><span class="id">${esc(i.id)}</span><span>${esc(i.metin)}</span>${ICON.next}</button></li>`).join('')}</ul>` : '<p class="ok-note">İncelemenizi bekleyen madde kalmadı.</p>'}
        ${corrNote(rep)}
        <p class="kbd-hint"><kbd>↑</kbd><kbd>↓</kbd> madde seç · puan tuşları · <kbd>Enter</kbd> kanıtı oynat</p>
      </div>`;
    $$('[data-pick]', el).forEach((b) => b.addEventListener('click', () => select(b.dataset.pick, true)));
    countUp(el);
  }

  // puan dağılımı: her puan değerinde kaç madde var (renk + sayı + etiket; yalnız renge dayanmaz)
  function distHTML() {
    const all = items(); if (!all.length) return '';
    const ref = all[0], rows = scoreChoices(ref).map((s) => ({ v: s.v, tier: tierOf(ref, s.v), label: scoreLabel(ref, s.v), n: all.filter((i) => i.puan === s.v).length }));
    const none = all.filter((i) => i.puan == null).length;
    const parts = rows.filter((r) => r.n).map((r) => `<span data-tier="${r.tier}" style="flex:${r.n}" title="${esc(`${r.v} · ${r.label}: ${r.n} madde`)}"></span>`).join('')
      + (none ? `<span class="none" style="flex:${none}" title="Puansız: ${none} madde"></span>` : '');
    const aria = rows.map((r) => `${r.v} ${r.label}: ${r.n}`).join(', ') + (none ? `, puansız: ${none}` : '');
    return `<div class="dist" role="img" aria-label="${esc(`Puan dağılımı – ${aria}`)}">${parts}</div>
      <ul class="dist-legend" aria-hidden="true">${rows.map((r) => `<li data-tier="${r.tier}" title="${esc(`${r.v} · ${r.label}: ${r.n} madde`)}"><i>${r.v}</i><b>${r.n}</b></li>`).join('')}${none ? `<li><i class="none"></i>Puansız <b>${none}</b></li>` : ''}</ul>`;
  }

  function detailHTML(i, inSide) {
    const reviewed = i.onaylandi, changed = i.duzeltildi;
    const ai = i.puan_ai == null ? (i.kaynak === 'eğitici' ? 'Eğitici puanı gerekli' : 'Değerlendirilemedi') : `Ön-puan: ${scoreLabel(i, i.puan_ai)}`;
    const list = visibleItems(), k = list.findIndex((x) => x.id === i.id);
    return `<div class="detail">
      ${inSide ? `<div class="detail-nav"><button class="btn ghost sm" data-close>${ICON.back}Özet</button><span class="meta num">${k >= 0 ? `${k + 1} / ${list.length}` : ''}</span>
        <span class="nav-pair"><button class="btn ghost icon-btn sm" data-step="-1" aria-label="Önceki madde" ${k <= 0 ? 'disabled' : ''}>${ICON.back}</button><button class="btn ghost icon-btn sm" data-step="1" aria-label="Sonraki madde" ${k < 0 || k >= list.length - 1 ? 'disabled' : ''}>${ICON.next}</button></span></div>` : ''}
      <div class="detail-head"><span class="id">${esc(i.id)}</span><h2>${esc(i.metin)}</h2>
        <div class="tags">${i.kritik ? `<span class="tag ${isLow(i) ? 'neg' : ''}">Kritik</span>` : ''}${i.incele && !reviewed ? '<span class="tag warn">İncelenecek</span>' : ''}${changed ? '<span class="tag">Düzeltildi</span>' : reviewed ? '<span class="tag pos">Onaylandı</span>' : ''}</div></div>
      <div class="detail-score">
        ${scoreSeg(i, false)}
        <span class="meta">${esc(ai)}${reviewed ? ' · <button class="link" data-reset>Ön-puana dön</button>' : ''}</span>
      </div>
      ${i.incele && !reviewed && i.uyarilar.length ? `<div class="flags">${i.uyarilar.map((w) => `<p class="flag">${ICON.flag}<span>${esc(w)}</span></p>`).join('')}</div>` : ''}
      ${i.gerekce ? `<h3 class="side-h">Gerekçe</h3><p class="why">${esc(i.gerekce)}</p>` : ''}
      <h3 class="side-h">Kanıt <span class="meta num">${i.kanit.length}</span></h3>
      ${i.kanit.length ? `<ul class="evidence">${i.kanit.map((e) => `<li><button data-seek="${e.t}" data-uid="${e.uid}"><span class="t num">${ICON.play}${mmss(e.t)}</span><span class="ev-who">${esc(ROLE[e.rol] || e.rol || '')}</span><span class="ev-txt">${esc(e.metin)}</span></button></li>`).join('')}</ul>` : '<p class="meta">Transkriptte bu maddeye ait ifade bulunamadı.</p>'}
      <p class="src">Kaynak: ${esc(i.kaynak)}${i.kararlilik ? ` · model oyları ${esc(i.kararlilik)}` : ''} · ağırlık ${esc(i.agirlik ?? 1)}${i.egitici_notu ? ` · Not: ${esc(i.egitici_notu)}` : ''}</p>
    </div>`;
  }

  function bindDetail(el, it) {
    $$('.detail [data-score]', el).forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); setScore(it, +b.dataset.score); }));
    $('.detail [data-reset]', el)?.addEventListener('click', (e) => { e.stopPropagation(); setScore(it, null); });
    $('[data-close]', el)?.addEventListener('click', () => { state.sel = null; markSelected(); drawSide(); state.strip?.highlight([]); });
    $$('[data-step]', el).forEach((b) => b.addEventListener('click', () => step(+b.dataset.step)));
  }

  function visibleItems() {
    const F = { tum: () => true, incele: (i) => i.incele && !i.onaylandi, yok: isLow };
    return items().filter(F[state.itemFilter]);
  }

  function select(id, scroll) {
    if (state.tab !== 'degerlendirme') { state.tab = 'degerlendirme'; drawTabs(); drawPanel(); }
    state.sel = id;
    if (!visibleItems().some((i) => i.id === id)) { state.itemFilter = 'tum'; drawPanel(); }
    if (narrow()) drawPanel(); else markSelected();
    drawSide();
    const it = itemById(id); state.strip?.highlight(it ? it.kanit.map((k) => k.t) : []);
    const row = $(`.item[data-id="${id}"]`);
    if (row && scroll) row.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    return row;
  }
  function markSelected() { $$('.item').forEach((el) => el.setAttribute('aria-current', String(el.dataset.id === state.sel))); }
  function step(d) {
    const list = visibleItems(); if (!list.length) return;
    const k = list.findIndex((i) => i.id === state.sel);
    const n = list[Math.min(list.length - 1, Math.max(0, k < 0 ? 0 : k + d))];
    select(n.id, true)?.focus({ preventScroll: true });
  }

  const TABS = [
    { id: 'degerlendirme', label: 'Değerlendirme' },
    { id: 'eksikler', label: 'Eksikler' },
    { id: 'iletisim', label: 'İletişim' },
    { id: 'empati', label: 'Empati' },
    { id: 'bakis', label: 'Bakış' },
    { id: 'yuz', label: 'Yüz' },
  ];
  function drawTabs() {
    const ops = state.report.empati.firsatlar.length, todo = items().filter((i) => i.incele && !i.onaylandi).length;
    const n = { degerlendirme: todo, empati: ops };
    $('#tabs').innerHTML = TABS.map((t) => `<button role="tab" id="tab-${t.id}" aria-controls="panel" aria-selected="${state.tab === t.id}" tabindex="${state.tab === t.id ? 0 : -1}" data-tab="${t.id}">${t.label}${n[t.id] ? `<span class="n num ${t.id === 'degerlendirme' ? 'warn' : ''}">${n[t.id]}</span>` : ''}</button>`).join('');
    $('#panel').setAttribute('aria-labelledby', `tab-${state.tab}`);
  }

  function bindReport() {
    const id = state.job.id, player = $('#player'), lines = $('#lines');
    $('#print')?.addEventListener('click', () => window.print());
    // geri dönüşü zor işlemler ikinci tıklamayla onaylanır (tarayıcı iletişim kutusu kullanılmaz)
    const arm = (btn, label, ms = 5000) => { if (btn.dataset.armed) return true; btn.dataset.armed = '1'; const old = btn.textContent; btn.textContent = label; setTimeout(() => { delete btn.dataset.armed; if (btn.textContent === label) btn.textContent = old; }, ms); return false; };
    $('#rerun')?.addEventListener('click', async (e) => { if (!arm(e.currentTarget, 'Düzeltmeler silinir, yine de?')) return; try { await api(`/api/isler/${id}/yeniden`, { method: 'POST' }); render(); } catch (err) { showMsg(`Yeniden analiz başlatılamadı: ${err.message}`); } });
    $('#approve').addEventListener('click', async (e) => {
      const rep = state.report, btn = e.currentTarget;
      try {
        if (rep.onay) { const r = await api(`/api/isler/${id}/onay`, { method: 'DELETE' }); Object.assign(rep, r); }
        else {
          const n = rep.kontrol_listesi.incelenecek_madde_sayisi;
          if (n && !arm(btn, `${n} madde incelenmedi, yine de onayla`)) return;
          const r = await api(`/api/isler/${id}/onay`, { method: 'POST', body: {} }); Object.assign(rep, r);
        }
      } catch (err) { showMsg(`İşlem yapılamadı: ${err.message}`); return; }
      delete btn.dataset.armed;
      const ok = !!rep.onay;
      $('#rep-state').innerHTML = ok ? '<span class="pill pos">Eğitici onayladı</span>' : '<span class="pill">Yapay zekâ analizi</span>';
      btn.textContent = ok ? 'Onayı geri al' : 'Onayla'; btn.classList.toggle('primary', !ok);
      $('#rep-finding').innerHTML = finding(rep); drawSide();
    });
    $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; state.tab = b.dataset.tab; drawTabs(); drawPanel(); $('#work-scroll').scrollTop = 0; $(`#tab-${state.tab}`).focus(); });
    $('#tabs').addEventListener('keydown', (e) => { if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return; const i = TABS.findIndex((t) => t.id === state.tab); state.tab = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length].id; drawTabs(); drawPanel(); $(`#tab-${state.tab}`).focus(); });
    lines.addEventListener('click', (e) => {
      const db = e.target.closest('[data-diff-uid]');
      if (db) { e.stopPropagation(); state.diffOpen = state.diffOpen === db.dataset.diffUid ? null : db.dataset.diffUid; redrawLines(); $(`[data-diff-uid="${db.dataset.diffUid}"]`, lines)?.focus(); return; }
      const rb = e.target.closest('[data-role-uid]');
      if (rb) { e.stopPropagation(); const u = state.report.transkript.find((x) => x.uid === rb.dataset.roleUid); if (u) sendRoles({ ifadeler: { [u.uid]: u.rol === 'hekim' ? 'hasta' : 'hekim' } }); return; }
      const l = e.target.closest('.line'); if (l) seek(+l.dataset.t);
    });
    bindTrActions();
    view.querySelector('[data-open-details]')?.addEventListener('click', () => { const d = $('details.models'); if (d) d.open = true; });
    lines.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('line')) { e.preventDefault(); seek(+e.target.dataset.t); } });
    let userScroll = 0;
    lines.addEventListener('wheel', () => { userScroll = Date.now(); }, { passive: true });
    lines.addEventListener('touchmove', () => { userScroll = Date.now(); }, { passive: true });
    const utts = state.report.transkript;
    let cur = null;
    player.addEventListener('timeupdate', () => {
      const t = player.currentTime;
      state.strip?.playhead(t);
      let k = -1; for (let i = 0; i < utts.length; i++) { if (utts[i].start <= t + 0.05) k = i; else break; }
      const u = k >= 0 && t <= utts[k].end + 1.5 ? utts[k] : null;
      if (u?.uid === cur) return;
      cur = u?.uid || null;
      $$('.line[aria-current]', lines).forEach((x) => x.removeAttribute('aria-current'));
      if (!u) return;
      const el = $(`.line[data-uid="${u.uid}"]`, lines); el.setAttribute('aria-current', 'true');
      if (Date.now() - userScroll > 4000) { const top = el.offsetTop - lines.offsetTop; if (top < lines.scrollTop || top > lines.scrollTop + lines.clientHeight - el.offsetHeight) lines.scrollTo({ top: top - 40, behavior: reduced() ? 'auto' : 'smooth' }); }
    });
    let rz, wasNarrow = narrow();
    window.onresize = () => { clearTimeout(rz); rz = setTimeout(() => { if (!state.report) return; drawStrip(); if (narrow() !== wasNarrow) { wasNarrow = narrow(); drawPanel(); drawSide(); } }, 150); };
  }

  // klavye: ↑↓ / j k madde, 0 1 2 puan, Enter ilk kanıt
  document.addEventListener('keydown', (e) => {
    if (!state.report || state.tab !== 'degerlendirme' || typing() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest?.('.tabs, video, .lines, .segmented')) return;
    if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); step(-1); }
    else if (state.sel && scoreChoices(itemById(state.sel)).some((s) => String(s.v) === e.key)) {
      e.preventDefault(); setScore(itemById(state.sel), +e.key);
    }
    else if (e.key === 'Enter' && state.sel && e.target.classList?.contains('item')) { const it = itemById(state.sel); if (it?.kanit[0]) seek(it.kanit[0].t, it.kanit[0].uid); }
  });

  function showMsg(text) { const m = $('#rep-msg'); if (!m) return; m.textContent = text; m.hidden = false; setTimeout(() => { m.hidden = true; }, 6000); }

  function seek(t, uid) {
    const p = $('#player'); if (!p) return;
    p.currentTime = Math.max(0, t - 0.3);
    p.play().catch(() => {});
    if (uid) { const el = $(`.line[data-uid="${uid}"]`); if (el) { el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200); } }
    if (narrow()) p.scrollIntoView({ block: 'nearest' });
  }
  view.addEventListener('click', (e) => { const b = e.target.closest('[data-seek]'); if (b) seek(+b.dataset.seek, b.dataset.uid); });
  view.addEventListener('keydown', (e) => { const b = e.target.closest('[data-seek][role="button"]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); seek(+b.dataset.seek, b.dataset.uid); } });

  // ------------------------------------------------------------------ sekmeler
  function drawPanel() {
    const p = $('#panel');
    ({ degerlendirme: panelChecklist, eksikler: panelGaps, iletisim: panelComm, empati: panelEmpathy, bakis: panelGaze, yuz: panelFace })[state.tab](p);
  }

  function panelChecklist(p) {
    const all = items();
    const flagged = all.filter((i) => i.incele && !i.onaylandi), zero = all.filter(isLow);
    const F = { tum: () => true, incele: (i) => i.incele && !i.onaylandi, yok: isLow };
    const secs = state.report.kontrol_listesi.bolumler;
    p.innerHTML = `
      ${lowConf(['kontrol_listesi'])}
      <div class="toolbar">
        <div class="segmented" role="group" aria-label="Maddeleri süz">
          <button aria-pressed="${state.itemFilter === 'tum'}" data-f="tum">Tümü <span class="num">${all.length}</span></button>
          <button aria-pressed="${state.itemFilter === 'yok'}" data-f="yok">Düşük puan <span class="num">${zero.length}</span></button>
        </div>
        <span class="meta">${esc(state.report.kontrol_listesi.rubrik)}</span>
      </div>
      ${secs.map((b) => {
        const its = b.maddeler.filter(F[state.itemFilter]);
        if (!its.length) return '';
        return `<section class="section" aria-label="${esc(b.ad)}">
          <div class="section-head"><h3>${esc(b.ad)}</h3><span class="score num">${b.yuzde != null ? `<span class="sec-pct" data-tier="${tierPct(b.yuzde)}">${pct(b.yuzde, 0)}</span>` : ''}${b.max ? `<b>${nf0.format(b.puan)}</b> / ${nf0.format(b.max)}` : '–'}</span></div>
          ${its.map(itemRow).join('')}
        </section>`;
      }).join('') || `<div class="empty" style="margin-top:12px">${state.itemFilter === 'incele' ? 'İncelemenizi bekleyen madde kalmadı.' : 'Yapılmayan madde yok.'}</div>`}`;
    $$('.toolbar [data-f]', p).forEach((b) => b.addEventListener('click', () => { state.itemFilter = b.dataset.f; panelChecklist(p); drawSide(); }));
    $$('.item', p).forEach((el) => {
      const it = all.find((i) => i.id === el.dataset.id);
      el.addEventListener('mouseenter', () => state.strip?.highlight(it.kanit.map((k) => k.t)));
      el.addEventListener('mouseleave', () => { const s = state.sel && itemById(state.sel); state.strip?.highlight(s ? s.kanit.map((k) => k.t) : []); });
      el.addEventListener('click', (e) => {
        if (e.target.closest('.inline-detail')) return;
        const sb = e.target.closest('[data-score]');
        if (sb) { setScore(it, +sb.dataset.score); return; }
        if (e.target.closest('button, a')) return;
        if (narrow() && state.sel === it.id) { state.sel = null; drawPanel(); return; }
        select(it.id);
      });
      if (narrow() && state.sel === it.id) bindDetail(el, it);
    });
  }

  function itemRow(i) {
    const reviewed = i.onaylandi, changed = i.duzeltildi, sel = state.sel === i.id;
    const ai = i.puan_ai == null ? (i.kaynak === 'eğitici' ? 'Eğitici puanı gerekli' : 'Değerlendirilemedi') : `Ön-puan ${scoreLabel(i, i.puan_ai)}`;
    const status = changed ? `Düzeltildi · ${ai.toLocaleLowerCase('tr')}` : reviewed ? 'Onaylandı' : ai;
    return `<div class="item ${changed ? 'changed' : ''} ${i.incele && !reviewed ? 'flagged' : ''}" data-id="${i.id}" data-tier="${tierOf(i, i.puan)}" tabindex="0" aria-current="${sel}">
      <span class="id">${esc(i.id)}</span>
      <div class="what"><span class="what-txt">${esc(i.metin)}</span>${i.kritik ? `<span class="tag ${isLow(i) ? 'neg' : ''}">Kritik</span>` : ''}${i.incele && !reviewed ? `<span class="flag-ic" title="İncelenecek">${ICON.flag}</span>` : ''}
        <span class="item-meta">${i.puan != null ? `<span class="score-word">${esc(scoreLabel(i, i.puan))}</span> · ` : ''}${esc(status)} · ${nf0.format(i.kanit.length)} kanıt</span></div>
      ${scoreSeg(i, true)}
      ${narrow() && sel ? `<div class="inline-detail">${detailHTML(i, false)}</div>` : ''}
    </div>`;
  }

  async function setScore(it, score) {
    if (!it) return;
    if (score !== null && it.onaylandi && it.puan === score) return;
    const scroller = $('#work-scroll'), keep = scroller?.scrollTop ?? 0, keepSheet = sheet.scrollTop;
    try {
      const r = await api(`/api/isler/${state.job.id}/maddeler/${it.id}`, { method: 'PUT', body: { puan: score } });
      state.report.kontrol_listesi = r.kontrol_listesi; state.report.onay = r.onay;
    } catch (e) { showMsg(`Puan kaydedilemedi: ${e.message}`); return; }
    $('#rep-finding').innerHTML = finding(state.report);
    if (state.tab === 'degerlendirme') panelChecklist($('#panel'));
    drawTabs(); drawSide();
    if (scroller) scroller.scrollTop = keep;
    sheet.scrollTop = keepSheet;
    $(`.item[data-id="${it.id}"]`)?.focus({ preventScroll: true });
  }

  function panelGaps(p) {
    const rep = state.report, g = rep.eksikler, c = rep.vaka;
    const zero = items().filter(isLow).sort((a, b) => (b.kritik - a.kritik) || (b.agirlik - a.agirlik));
    const part = items().filter(isPartial);
    const prio = { 'yüksek': 'neg', orta: 'warn', 'düşük': '' };
    p.innerHTML = `
      ${c ? `<div class="block"><div class="block-head"><h2>Vaka</h2><span class="meta">Dil modelinin görüşmeden çıkardığı</span></div>
        <p class="prose"><strong>${esc(c.ana_yakinma)}.</strong> ${esc(c.hasta_ozeti)}</p>
        ${c.olasi_on_tanilar?.length ? `<h3 style="margin-top:16px">Olası ön tanılar</h3><ul class="list">${c.olasi_on_tanilar.map((d) => `<li><span>${esc(d.tani)}</span><span class="sub">${esc(d.gerekce)}</span></li>`).join('')}</ul>` : ''}</div>` : ''}
      <div class="block"><div class="block-head"><h2>Düşük puanlanan ölçütler</h2><span class="meta num">${zero.length} ölçüt</span></div>
        ${zero.length ? `<ul class="list">${zero.map((i) => `<li><button class="link-row" data-pick="${i.id}"><span>${esc(i.metin)}${i.kritik ? '<span class="tag neg">Kritik</span>' : ''}</span><span class="meta mono">${esc(i.id)}</span></button><span class="sub">${esc(i.gerekce)}</span></li>`).join('')}</ul>` : '<div class="empty">Düşük puanlanan ölçüt yok.</div>'}
        ${part.length ? `<h3 style="margin-top:16px">Kısmen karşılanan ölçütler</h3><ul class="list">${part.map((i) => `<li><button class="link-row" data-pick="${i.id}"><span>${esc(i.metin)}</span><span class="meta mono">${esc(i.id)}</span></button><span class="sub">${esc(i.gerekce)}</span></li>`).join('')}</ul>` : ''}</div>
      <div class="block"><div class="block-head"><h2>Bu vakaya özgü eksik sorular</h2></div>
        ${c ? (g.vakaya_ozgu.length ? `<ul class="list">${g.vakaya_ozgu.map((q) => `<li><span>${esc(q.konu)}</span><span class="pill ${prio[q.oncelik] || ''}">${esc(q.oncelik)} öncelik</span><span class="sub">${esc(q.neden_onemli)}</span></li>`).join('')}</ul>` : '<div class="empty">Bu ana yakınma için önemli bir soru atlanmamış.</div>')
          : '<div class="empty">Vakaya özgü analiz için dil modeli gerekir; bu kayıt yalnız kural tabanlı değerlendirildi. Sistem durumu ekranından dil modelini kontrol edin.</div>'}
        ${g.atlanan_alarm_bulgulari?.length ? `<h3 style="margin-top:16px">Sorgulanmayan alarm bulguları</h3><ul class="bullets" style="margin-top:8px">${g.atlanan_alarm_bulgulari.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>
      ${c ? `<div class="block"><div class="block-head"><h2>Öğrenciye geri bildirim</h2></div>
        <div class="two"><div><h3>Güçlü yönler</h3><ul class="bullets" style="margin-top:8px">${c.guclu_yonler.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div><h3>Geliştirilecek yönler</h3><ul class="bullets" style="margin-top:8px">${c.gelistirilecek_yonler.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
        <p class="prose" style="margin-top:16px">${esc(c.genel_degerlendirme)}</p></div>` : ''}`;
    $$('[data-pick]', p).forEach((b) => b.addEventListener('click', () => select(b.dataset.pick, true)));
  }

  function panelComm(p) {
    const m = state.report.iletisim;
    const share = m.hekim_konusma_orani;
    const qt = m.soru_tipleri;
    p.innerHTML = `${lowConf(['iletisim'])}
      <div class="kpis">
        <div class="kpi"><div class="kpi-label">Hekim payı</div><div class="kpi-value num">${share == null ? '–' : pct0.format(share)}</div></div>
        <div class="kpi"><div class="kpi-label">Sorulan soru</div><div class="kpi-value num">${nf0.format(m.soru_sayisi)}</div></div>
        <div class="kpi"><div class="kpi-label">Söz kesme</div><div class="kpi-value num ${m.kesintiler.length ? 'neg' : ''}">${nf0.format(m.kesintiler.length)}</div></div>
        <div class="kpi"><div class="kpi-label">Konuşma hızı</div><div class="kpi-value num">${m.hekim_konusma_hizi_kelime_dk == null ? '–' : nf0.format(m.hekim_konusma_hizi_kelime_dk)}<small>kelime/dk</small></div></div>
      </div>
      <div class="block" style="margin-top:24px"><div class="block-head"><h2>Konuşma süresi</h2><span class="meta">Hekim ${esc(dur(m.hekim_konusma_sn))} · hasta ${esc(dur(m.hasta_konusma_sn))}</span></div>
        ${share == null ? '<div class="empty">Roller belirlenemediği için hesaplanamadı.</div>' : `<div class="share" role="img" aria-label="Hekim yüzde ${Math.round(share * 100)}, hasta yüzde ${Math.round((1 - share) * 100)}"><span style="width:${share * 100}%;background:var(--lane-hekim)"></span><span style="width:${(1 - share) * 100}%;background:var(--lane-hasta)"></span></div>
        <div class="share-labels"><span>Hekim <b class="num">${pct0.format(share)}</b></span><span>Hasta <b class="num">${pct0.format(1 - share)}</b></span></div>`}
        ${m.ilk_anlatim ? `<p class="meta" style="margin-top:10px">Hastanın ilk anlatımı ${esc(m.ilk_anlatim.sure.toLocaleString('tr'))} sn sürdü ve ${m.ilk_anlatim.kesildi ? '<span class="error">hekim tarafından kesildi</span>' : 'kesilmedi'}.</p>` : ''}</div>
      <div class="block"><div class="block-head"><h2>Soru tipleri</h2><span class="meta">Açık uçlu: anlatmaya davet eder; odaklı: ne zaman, nerede, kaç; kapalı: evet/hayır</span></div><div id="qtypes"></div></div>
      <div class="block"><div class="block-head"><h2>Sorular</h2><span class="meta num">${m.sorular.length} soru</span></div>
        <div id="qlist">${m.sorular.length ? m.sorular.slice(0, 8).map(qRow).join('') : '<div class="empty">Hekim konuşmasında soru tespit edilmedi.</div>'}</div>
        ${m.sorular.length > 8 ? `<button class="link" id="qmore" style="margin-top:8px">Tüm soruları göster (${m.sorular.length})</button>` : ''}</div>
      <div class="block"><div class="block-head"><h2>Tıbbi jargon</h2></div>
        ${m.jargon.length ? `<ul class="list">${m.jargon.map((j) => `<li><span>${esc(j.terim)}</span><button class="link num" data-seek="${j.t}" data-uid="${j.uid}">${mmss(j.t)}</button></li>`).join('')}</ul><p class="meta" style="margin-top:6px">Terim açıklandıysa sorun yoktur; bağlamı transkriptten kontrol edin.</p>` : '<p class="prose">Hekim konuşmasında açıklanmadan kullanılmış tıbbi terim bulunmadı.</p>'}
        ${m.uzun_sessizlikler.length ? `<p class="meta" style="margin-top:10px">${m.uzun_sessizlikler.length} uzun sessizlik (5 saniyeden uzun): ${m.uzun_sessizlikler.map((g) => `<button class="link num" data-seek="${g.t}">${mmss(g.t)}</button> (${g.sure.toLocaleString('tr')} sn)`).join(', ')}</p>` : ''}</div>`;
    Charts.barList($('#qtypes'), [{ label: 'Açık uçlu', value: qt.acik }, { label: 'Odaklı', value: qt.odakli }, { label: 'Kapalı', value: qt.kapali }], { thin: true, colour: 'var(--chart-1)' });
    $('#qmore')?.addEventListener('click', (e) => { $('#qlist').innerHTML = m.sorular.map(qRow).join(''); e.target.remove(); });
  }
  const QT = { acik: 'Açık uçlu', odakli: 'Odaklı', kapali: 'Kapalı' };
  const qRow = (q) => `<div class="qrow" data-seek="${q.t}" data-uid="${q.uid}" role="button" tabindex="0"><span class="t num">${mmss(q.t)}</span><span class="kind">${QT[q.tur]}</span><span class="txt">${esc(q.metin)}</span></div>`;

  function panelEmpathy(p) {
    const e = state.report.empati, s = e.ozet;
    p.innerHTML = `${lowConf(['empati'])}
      <div class="block"><div class="block-head"><h2>Empatik fırsatlar</h2>
        <span class="meta">${s.firsat_sayisi ? `${s.firsat_sayisi} fırsatın ${s.empatik_yanit_sayisi} tanesine empatik yanıt verildi` : ''}</span></div>
        <p class="meta" style="margin-bottom:12px">Hastanın endişe, korku ya da üzüntüsünü belli ettiği anlar ve hekimin ardından verdiği yanıt. Sözel ipuçları, yüz ifadesi ve dil modeli birlikte kullanılır; puana eklenmez.</p>
        ${e.firsatlar.length ? e.firsatlar.map((o) => `<div class="op">
            <button class="t num" data-seek="${o.t}" data-uid="${o.uid || ''}" aria-label="${mmss(o.t)} anına git">${mmss(o.t)}</button>
            <div class="said"><span class="who">Hasta</span>${esc(o.hasta)}</div>
            <span class="pill ${o.empatik_yanit ? 'pos' : 'neg'}">${o.empatik_yanit ? 'Empatik yanıt' : 'Yanıt kaçtı'}</span>
            <div class="resp"><span class="who">Hekim</span>${esc(o.hekim_yaniti)}</div>
            <p class="src">Kaynak: ${esc(o.kaynak)}${o.llm_aciklama ? ` · ${esc(o.llm_aciklama)}` : ''}</p>
          </div>`).join('') : '<div class="empty">Bu görüşmede hastanın duygusunu belli ettiği bir an tespit edilmedi.</div>'}
      </div>`;
  }

  // hekimin bakışı: baş yönelimine dayalı göz teması ve aşağı bakma (puana eklenmez)
  const GAZE = [
    { k: 'temas', label: 'Hastaya bakıyor', v: '--accent' },
    { k: 'dik', label: 'Başı dik', v: '--accent' },
    { k: 'asagi', label: 'Aşağı bakıyor', v: '--warning' },
    { k: 'baska', label: 'Başka yöne', v: '--muted' },
    { k: 'yok', label: 'Yüz görünmüyor', v: '--control' },
  ];
  const gazeOf = () => state.report.yuz?.bakis || null;
  function gazeLine() {
    const b = gazeOf(); if (!b?.hesaplandi) return '';
    const o = b.oranlar || {};
    return `<div class="gaze-line"><div><dt>Göz teması</dt><dd class="num">${o.goz_temasi == null ? '–' : pct0.format(o.goz_temasi)}</dd></div><div><dt>Aşağı bakma</dt><dd class="num warn">${pct0.format(o.asagi_bakma || 0)}</dd></div><button class="link" data-tab-go="bakis">Ayrıntı</button></div>`;
  }
  view.addEventListener('click', (e) => { const b = e.target.closest('[data-tab-go]'); if (!b || !state.report) return; state.tab = b.dataset.tabGo; drawTabs(); drawPanel(); $('#work-scroll').scrollTop = 0; });

  function panelGaze(p) {
    const b = gazeOf();
    if (!b || !b.hesaplandi) { p.innerHTML = `<div class="empty">${b?.uyarilar?.length ? esc(b.uyarilar.join(' ')) : 'Bu kayıtta hekimin bakışı ölçülmedi: yüz analizi kapalı, yeniden analiz gerekiyor ya da hekimin yüzü yeterince görünmedi.'}</div>`; return; }
    const o = b.oranlar || {}, cs = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const shown = GAZE.filter((g) => (g.k === 'temas' ? o.goz_temasi : g.k === 'dik' ? o.bas_dik : g.k === 'asagi' ? o.asagi_bakma : g.k === 'baska' ? o.baska_yone : o.yuz_yok) != null);
    const val = (k) => ({ temas: o.goz_temasi, dik: o.bas_dik, asagi: o.asagi_bakma, baska: o.baska_yone, yok: o.yuz_yok })[k] || 0;
    const ctx = b.konusma_baglami || {};
    const conf = { yuksek: 'yüksek', orta: 'orta', dusuk: 'düşük' }[b.guven] || '–';
    const ctxRow = (lab, c) => c ? `<li><span>${lab} <span class="meta num">(${esc(dur(c.sure_sn))})</span></span><span class="gaze-mini">${c.goz_temasi != null ? `<b class="num">${pct0.format(c.goz_temasi)}</b> göz teması · ` : ''}<b class="num">${pct0.format(c.asagi_bakma || 0)}</b> aşağı</span></li>` : '';
    p.innerHTML = `${lowConf(['bakis', 'bakis_konusma'])}
      <p class="notice">${esc(b.not || 'Baş yönelimine dayalı yaklaşık ölçümdür; puana eklenmez.')} Eşleştirme güveni ${conf}.</p>
      <div class="kpis" style="margin-top:16px">
        <div class="kpi"><div class="kpi-label">Göz teması</div><div class="kpi-value num">${o.goz_temasi == null ? '–' : pct0.format(o.goz_temasi)}</div><div class="meta">${b.hasta_yonu ? `Hasta görüntünün ${b.hasta_yonu === 'sol' ? 'solunda' : 'sağında'}` : 'Hasta görünmüyor'}</div></div>
        <div class="kpi"><div class="kpi-label">Aşağı bakma</div><div class="kpi-value num warn">${pct0.format(o.asagi_bakma || 0)}</div><div class="meta num">${nf0.format(b.asagi_bakma_donem_sayisi || 0)} dönem</div></div>
        <div class="kpi"><div class="kpi-label">En uzun aşağı bakma</div><div class="kpi-value num">${esc(dur(b.en_uzun_asagi_bakma_sn || 0))}</div></div>
        <div class="kpi"><div class="kpi-label">Hasta konuşurken göz teması</div><div class="kpi-value num">${b.hasta_konusurken_goz_temasi == null ? '–' : pct0.format(b.hasta_konusurken_goz_temasi)}</div></div>
      </div>
      <div class="block" style="margin-top:24px"><div class="block-head"><h2>Zamanın dağılımı</h2></div>
        <div class="share gaze-share" role="img" aria-label="${shown.map((g) => `${g.label} yüzde ${Math.round(val(g.k) * 100)}`).join(', ')}">${shown.map((g) => `<span style="width:${val(g.k) * 100}%;background:var(${g.v})${g.k === 'asagi' ? '' : ''}"></span>`).join('')}</div>
        <ul class="legend" style="margin-top:10px">${shown.map((g) => `<li><svg width="12" height="12"><rect width="12" height="12" rx="3" fill="${cs(g.v)}"/></svg>${g.label} <b class="num">${pct0.format(val(g.k))}</b></li>`).join('')}</ul></div>
      <div class="block"><div class="block-head"><h2>Saniye saniye bakış</h2><span class="meta">Tıklayınca video o ana gider</span></div><div class="gaze-strip" id="gaze-strip"></div></div>
      ${ctx.hasta_konusurken || ctx.hekim_konusurken ? `<div class="block"><div class="block-head"><h2>Konuşma sırasına göre</h2><span class="meta">Hasta konuşurken göz teması dinlediğini gösterir</span></div>
        <ul class="list">${ctxRow('Hasta konuşurken', ctx.hasta_konusurken)}${ctxRow('Hekim konuşurken', ctx.hekim_konusurken)}</ul></div>` : ''}
      <div class="block"><div class="block-head"><h2>Aşağı bakma dönemleri</h2><span class="meta num">${nf0.format((b.asagi_bakma_donemleri || []).length)} dönem</span></div>
        ${b.asagi_bakma_donemleri?.length ? `<ul class="list">${[...b.asagi_bakma_donemleri].sort((x, y) => y.sure - x.sure).map((d) => `<li><span>${esc(dur(d.sure))} <span class="meta">aşağı bakış</span></span><button class="link num" data-seek="${d.baslangic}">${mmss(d.baslangic)}–${mmss(d.bitis)}</button></li>`).join('')}</ul>` : '<p class="prose">Belirgin bir aşağı bakma dönemi yok.</p>'}</div>
      ${b.uyarilar?.length ? `<div class="block"><ul class="bullets meta">${b.uyarilar.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}`;
    // saniye şeridi
    const el = $('#gaze-strip'), ser = b.zaman_serisi || [], T = Math.max(1, state.report.sure_sn || (ser.at(-1)?.t || 1));
    const W = Math.max(280, el.clientWidth), H = 40, NS = 'http://www.w3.org/2000/svg', X = (t) => (W * Math.min(T, t)) / T;
    const col = Object.fromEntries(GAZE.map((g) => [g.k, cs(g.v)]));
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Hekimin bakışı, saniye saniye: ${pct0.format(o.goz_temasi || 0)} göz teması, ${pct0.format(o.asagi_bakma || 0)} aşağı bakma.`);
    ser.forEach((x, i) => { const r = document.createElementNS(NS, 'rect'); const t1 = ser[i + 1]?.t ?? x.t + 1; r.setAttribute('x', X(x.t)); r.setAttribute('y', 0); r.setAttribute('width', Math.max(1, X(t1) - X(x.t) + 0.5)); r.setAttribute('height', 26); r.setAttribute('fill', col[x.d] || col.yok); r.dataset.t = x.t; const tt = document.createElementNS(NS, 'title'); tt.textContent = `${mmss(x.t)} ${GAZE.find((g) => g.k === x.d)?.label || x.d}`; r.appendChild(tt); svg.appendChild(r); });
    const step = [10, 15, 30, 60, 120, 300, 600].find((st) => T / st <= Math.max(3, Math.floor(W / 80))) || 600;
    for (let t = 0; t <= T + 0.01; t += step) { const tx = document.createElementNS(NS, 'text'); tx.setAttribute('x', X(t)); tx.setAttribute('y', 39); tx.setAttribute('font-size', 11); tx.setAttribute('fill', cs('--muted')); tx.setAttribute('text-anchor', t === 0 ? 'start' : t >= T - step / 2 ? 'end' : 'middle'); tx.textContent = mmss(t); svg.appendChild(tx); }
    svg.addEventListener('click', (e) => { const r = e.target.closest('[data-t]'); if (r) seek(+r.dataset.t); });
    el.innerHTML = ''; el.appendChild(svg);
  }

  function panelFace(p) {
    const f = state.report.yuz;
    if (!f || !f.roller) { p.innerHTML = `<div class="empty">${f && f.uyarilar?.length ? esc(f.uyarilar.join(' ')) : 'Bu kayıtta yüz ifadesi analizi yapılmadı: video yok ya da analiz kapatıldı.'}</div>`; return; }
    const R = f.roller, doc = R.hekim, pat = R.hasta;
    const conf = { yuksek: 'yüksek', orta: 'orta', dusuk: 'düşük' }[f.esleme?.guven] || '–';
    const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    p.innerHTML = `
      ${lowConf(['yuz'])}<p class="notice">Yüz ifadesi içsel duyguyu değil, kameranın gördüğü ifadeyi gösterir; bilimsel geçerliliği tartışmalıdır. Kişinin olağan yüz ifadesi de bir sınıfa düşebilir; değişimlere bakın. Bu sonuçlar puana eklenmez.</p>
      <div class="block" style="margin-top:20px"><div class="chart-head"><h3>Yüz ifadesinin olumluluğu (valans)</h3><div id="face-legend"></div></div>
        <div class="chart" id="face-chart"></div>
        <p class="meta" style="margin-top:6px">−1 olumsuz, 0 nötr, +1 olumlu. Yüzler konuşmacılarla ağız hareketi üzerinden eşleştirildi; eşleştirme güveni ${conf}.</p></div>
      <div class="block"><div class="two">${['hekim', 'hasta'].map((k) => { const r = R[k]; return `<div><div class="block-head"><h2>${ROLE[k]}</h2><span class="meta num">${r ? `Görünür: ${pct0.format(r.gorunurluk)}` : ''}</span></div>${r && r.dagilim ? `<div id="dist-${k}"></div>` : '<div class="empty">Yüz tespit edilmedi.</div>'}</div>`; }).join('')}</div></div>
      <div class="block"><div class="block-head"><h2>Hastada belirgin olumsuz ifade</h2></div>
        ${f.hasta_olumsuz_donemler?.length ? `<ul class="list">${f.hasta_olumsuz_donemler.map((e) => `<li><span>${esc(e.baskin)} · <span class="num">${e.sure.toLocaleString('tr')} sn</span></span><button class="link num" data-seek="${e.baslangic}">${mmss(e.baslangic)}</button></li>`).join('')}</ul>` : '<p class="prose">Hastanın yüzünde, kendi olağan ifadesine göre belirgin bir olumsuz değişim görülmedi.</p>'}</div>`;
    ['hekim', 'hasta'].forEach((k) => { const r = R[k]; if (r && r.dagilim) Charts.barList($(`#dist-${k}`), Object.entries(r.dagilim).filter(([, v]) => v > 0).slice(0, 5).map(([l, v]) => ({ label: l, value: v * 100 })), { thin: true, colour: k === 'hekim' ? 'var(--lane-hekim)' : 'var(--lane-hasta)', format: (v) => pct0.format(v / 100) }); });
    // ortak zaman ızgarası (1 sn)
    const T = Math.ceil(state.report.sure_sn || 1);
    const grid = (s) => { const out = new Array(T + 1).fill(null); (s || []).forEach((x) => { const i = Math.round(x.t); if (i <= T) out[i] = x.v; }); for (let i = 1; i < out.length; i++) if (out[i] == null && out[i - 1] != null && (i < 2 || out[i - 2] != null)) out[i] = out[i - 1]; return out; };
    const labels = Array.from({ length: T + 1 }, (_, i) => mmss(i));
    const series = [];
    if (doc?.zaman_serisi) series.push({ name: 'Hekim', values: grid(doc.zaman_serisi), colour: css('--lane-hekim') });
    if (pat?.zaman_serisi) series.push({ name: 'Hasta', values: grid(pat.zaman_serisi), colour: css('--lane-hasta') });
    const spans = (f.hasta_olumsuz_donemler || []).map((e) => ({ from: Math.round(e.baslangic), to: Math.min(T, Math.round(e.bitis)), label: e.baskin }));
    if (series.length) Charts.line($('#face-chart'), { labels, series, height: 200, yTicks: [-1, -0.5, 0, 0.5, 1], format: Charts.fmt.dec(2), tickFormat: Charts.fmt.dec(1), annotations: spans, legend: '#face-legend' });
  }

  // ------------------------------------------------------------------ görüşme akışı şeridi
  function drawStrip() {
    const el = $('#strip'); if (!el) return;
    const rep = state.report, T = Math.max(1, rep.sure_sn || 1);
    const W = Math.max(320, el.clientWidth), L = W < 520 ? 52 : 64, R = 8, X = (t) => L + ((W - L - R) * Math.min(T, Math.max(0, t))) / T;
    const lane = { hekim: 4, hasta: 24, olay: 44 }, LH = 14, axisY = 76, H = 86;
    const NS = 'http://www.w3.org/2000/svg';
    const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const C = { hekim: css('--lane-hekim'), hasta: css('--lane-hasta'), ink: css('--text'), muted: css('--muted'), neg: css('--negative'), grid: css('--grid'), accent: css('--accent'), surface: css('--surface') };
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('width', W); s.setAttribute('height', H);
    s.setAttribute('role', 'img');
    const ops = rep.empati.firsatlar, ints = rep.iletisim.kesintiler, neg = rep.yuz?.hasta_olumsuz_donemler || [];
    s.setAttribute('aria-label', `Görüşme akışı, ${dur(T)}: ${rep.transkript.length} konuşma sırası, ${ops.length} empatik fırsat, ${ints.length} söz kesme. Tıklayınca video o ana gider.`);
    const add = (tag, a, parent = s) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); parent.appendChild(n); return n; };
    const label = (txt, y) => { const t = add('text', { x: 0, y: y + 11, 'font-size': 12, fill: C.muted }); t.textContent = txt; };
    label('Hekim', lane.hekim); label('Hasta', lane.hasta); label('Olaylar', lane.olay);
    // zaman ızgarası
    const step = [5, 10, 15, 30, 60, 120, 300, 600].find((st) => T / st <= Math.max(3, Math.floor((W - L) / 70))) || 600;
    for (let t = 0; t <= T + 0.01; t += step) {
      add('line', { x1: X(t), x2: X(t), y1: 0, y2: axisY - 10, stroke: C.grid, 'stroke-width': 1, 'shape-rendering': 'crispEdges' });
      const tx = add('text', { x: X(t), y: axisY + 4, 'font-size': 11, fill: C.muted, 'text-anchor': t === 0 ? 'start' : 'middle', 'font-variant-numeric': 'tabular-nums' }); tx.textContent = mmss(t);
    }
    // hastanın olumsuz ifade dönemleri: hasta şeridinin arkasında soluk alan
    neg.forEach((e) => { const r = add('rect', { x: X(e.baslangic), y: lane.hasta - 3, width: Math.max(2, X(e.bitis) - X(e.baslangic)), height: LH + 6, fill: C.neg, opacity: 0.14 }); add('title', {}, r).textContent = `Hastada olumsuz ifade: ${e.baskin}, ${mmss(e.baslangic)}`; });
    // hekimin aşağı bakma dönemleri: hekim şeridinin arkasında amber gölge
    const down = rep.yuz?.bakis?.hesaplandi ? rep.yuz.bakis.asagi_bakma_donemleri || [] : [];
    down.forEach((d) => { const r = add('rect', { x: X(d.baslangic), y: lane.hekim - 3, width: Math.max(2, X(d.bitis) - X(d.baslangic)), height: LH + 6, fill: css('--warning'), opacity: 0.22, 'data-t': d.baslangic }); add('title', {}, r).textContent = `Hekim aşağı bakıyor: ${mmss(d.baslangic)}–${mmss(d.bitis)}`; });
    // konuşma sıraları
    rep.transkript.forEach((u) => {
      const ln = u.rol === 'hekim' ? 'hekim' : u.rol === 'hasta' ? 'hasta' : null; if (!ln) return;
      const r = add('rect', { class: 'turn', x: X(u.start), y: lane[ln], width: Math.max(2, X(u.end) - X(u.start) - 1), height: LH, rx: 3, fill: C[ln], 'data-t': u.start, 'data-uid': u.uid });
      add('title', {}, r).textContent = `${mmss(u.start)} ${ROLE[u.rol]}: ${u.text}`;
    });
    // olaylar: empatik fırsat (dolu = yanıt verildi, içi boş kırmızı = kaçtı), söz kesme (üçgen)
    const cy = lane.olay + LH / 2;
    ops.forEach((o) => { const x = X(o.t), d = 6; const g = add('path', { d: `M${x} ${cy - d}L${x + d} ${cy}L${x} ${cy + d}L${x - d} ${cy}Z`, fill: o.empatik_yanit ? C.ink : C.surface, stroke: o.empatik_yanit ? C.ink : C.neg, 'stroke-width': 1.5, 'data-t': o.t }); add('title', {}, g).textContent = `${mmss(o.t)} Empatik fırsat (${o.kaynak}): ${o.empatik_yanit ? 'empatik yanıt verildi' : 'yanıt kaçtı'}`; });
    ints.forEach((e) => { const x = X(e.t); const g = add('path', { d: `M${x} ${cy - 6}L${x + 6} ${cy + 5}L${x - 6} ${cy + 5}Z`, fill: C.neg, 'data-t': e.t }); add('title', {}, g).textContent = `${e.zaman} Söz kesme`; });
    const hl = add('g', {});
    const ph = add('line', { x1: X(0), x2: X(0), y1: 0, y2: axisY - 10, stroke: C.ink, 'stroke-width': 1.5, opacity: 0 });
    el.innerHTML = ''; el.appendChild(s);
    s.addEventListener('click', (e) => { const tgt = e.target.closest('[data-t]'); if (tgt) return seek(+tgt.dataset.t, tgt.dataset.uid); const r = s.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * W; if (x >= L) seek(((x - L) / (W - L - R)) * T); });
    // açıklama: yalnız ekrandaki türler
    const lg = [];
    lg.push(`<li><svg width="14" height="10"><rect width="14" height="10" rx="3" fill="${C.hekim}"/></svg>Hekim</li>`);
    lg.push(`<li><svg width="14" height="10"><rect width="14" height="10" rx="3" fill="${C.hasta}"/></svg>Hasta</li>`);
    if (ops.some((o) => o.empatik_yanit)) lg.push(`<li><svg width="12" height="12"><path d="M6 1L11 6L6 11L1 6Z" fill="${C.ink}" stroke="${C.ink}" stroke-width="1.5"/></svg>Empatik yanıt</li>`);
    if (ops.some((o) => !o.empatik_yanit)) lg.push(`<li><svg width="12" height="12"><path d="M6 1L11 6L6 11L1 6Z" fill="${C.surface}" stroke="${C.neg}" stroke-width="1.5"/></svg>Kaçan fırsat</li>`);
    if (ints.length) lg.push(`<li><svg width="12" height="12"><path d="M6 1L11 10L1 10Z" fill="${C.neg}"/></svg>Söz kesme</li>`);
    if (neg.length) lg.push(`<li><svg width="14" height="10"><rect width="14" height="10" fill="${C.neg}" opacity="0.14"/></svg>Olumsuz ifade</li>`);
    if (down.length) lg.push(`<li><svg width="14" height="10"><rect width="14" height="10" fill="${css('--warning')}" opacity="0.35"/></svg>Hekim aşağı bakıyor</li>`);
    lg.push(`<li><svg width="4" height="12"><rect width="3" height="12" fill="${C.accent}"/></svg>Seçili maddenin kanıtı</li>`);
    $('#strip-legend').innerHTML = lg.join('');
    state.strip = {
      playhead(t) { ph.setAttribute('x1', X(t)); ph.setAttribute('x2', X(t)); ph.setAttribute('opacity', 1); },
      highlight(ts) { hl.innerHTML = ''; ts.forEach((t) => add('rect', { x: X(t) - 1.5, y: 0, width: 3, height: axisY - 10, fill: C.accent, opacity: 0.9 }, hl)); },
    };
    const p = $('#player'); if (p && p.currentTime) state.strip.playhead(p.currentTime);
    const it = state.sel && itemById(state.sel); if (it) state.strip.highlight(it.kanit.map((k) => k.t));
  }

  // ================================================================== ALTIN TRANSKRİPT (elle düzeltme)
  // Videoyu izleyerek transkripti düzeltme ekranı. Kayıt data/altin/<iş>.tsv'ye gider (scripts/olc.py okur);
  // rapor ve puanlar değişmez. Değişiklikler 1,5 sn sonra kendiliğinden kaydedilir.
  const G_ROLES = [['hekim', 'Hekim'], ['hasta', 'Hasta'], ['diger', 'Diğer']];
  const G_STATE = { taslak: ['warn', 'Taslak'], tamamlandi: ['pos', 'Tamamlandı'] };
  const MOD = /Mac|iP/.test(navigator.platform) ? '⌘' : 'Ctrl';
  const ALT = /Mac|iP/.test(navigator.platform) ? '⌥' : 'Alt';
  let G = null; // açık düzenleyicinin durumu

  async function renderGoldList() {
    view.innerHTML = '<div class="page-head"><div><h1 class="big">Transkript düzelt</h1><p class="finding">Yükleniyor…</p></div></div>';
    let list; try { list = await api('/api/altin'); } catch (e) { $('.finding').textContent = `Liste okunamadı: ${e.message}`; return; }
    const done = list.filter((j) => j.altin?.durum === 'tamamlandi');
    const mins = done.reduce((a, j) => a + (j.sure_sn || 0), 0) / 60;
    list.sort((a, b) => ((b.altin ? 1 : 0) - (a.altin ? 1 : 0)) || (jobTime(b) - jobTime(a)));
    view.innerHTML = `
      <div class="page-head"><div><h1 class="big">Transkript düzelt</h1>
        <p class="finding">Videoyu izleyerek transkripti düzeltin. Düzelttiğiniz metin <strong>doğru cevap</strong> olarak saklanır: konuşma tanıma ve hekim/hasta ayırma bununla ölçülür, sistem tekrar eden hatalardan sözlük çıkarır, yeterli veri birikince model bununla eğitilir. Rapor ve puanlar değişmez.</p></div></div>
      <ol class="g-flow">
        <li><b>1 · Düzelt</b><span>Yanlış kelimeyi düzeltin, konuşmacıyı seçin, iki kişinin karıştığı satırı bölün.</span></li>
        <li><b>2 · Tamamlandı</b><span>Videonun sonuna gelince “Tamamlandı” deyin; ancak o zaman ölçüme ve eğitime girer.</span></li>
        <li><b>3 · Öğrenme</b><span>Ölçüm, sözlük ve eğitim verisi tamamlanan dosyalardan üretilir.</span></li>
      </ol>
      <p class="meta" style="margin:14px 0 8px"><span class="num">${done.length}</span> kayıt tamamlandı · <span class="num">${nf0.format(mins)}</span> dk düzeltilmiş ses</p>
      ${list.length ? `<ul class="g-list">${list.map((j) => {
        const st = j.altin ? G_STATE[j.altin.durum] || G_STATE.taslak : null;
        return `<li><a class="g-item" href="#altin-${esc(j.id)}">
          <img src="${esc(mediaUrl(j.id, 'poster'))}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
          <span class="g-item-txt"><b>${esc(j.baslik)}</b><span class="meta">${j.sure_sn ? dur(j.sure_sn) : ''}${j.senaryo === 'kotu_haber' ? ' · kötü haber' : ''}${j.altin?.guncelleme ? ` · son düzenleme ${esc(when(j.altin.guncelleme))}` : ''}</span></span>
          ${st ? `<span class="pill ${st[0]}">${st[1]}</span>` : '<span class="pill">Başlanmadı</span>'}${ICON.next}</a></li>`;
      }).join('')}</ul>` : '<div class="empty">Henüz analizi tamamlanmış kayıt yok.</div>'}`;
  }

  async function renderGoldEdit(id) {
    view.innerHTML = `<div class="gold"><header class="g-head"><a class="back" href="#altin">${ICON.back}Transkript düzelt</a><div class="skeleton" style="height:28px;width:min(420px,70%)"></div></header></div>`;
    let job, d;
    try { [job, d] = await Promise.all([api(`/api/isler/${id}`), api(`/api/isler/${id}/altin`)]); }
    catch (e) { sheet.classList.remove('is-desk'); view.innerHTML = `<a class="back" href="#altin">${ICON.back}Transkript düzelt</a><h1 class="big" style="margin-top:12px">Açılamadı</h1><p class="finding error">${esc(e.message)}</p>`; return; }
    // her satır özgün satırla (rapor transkripti) başlangıç zamanından eşleşir; bölünen/eklenen satırın eşi yoktur
    const byStart = new Map(d.ozgun.map((o) => [o.start.toFixed(2), o]));
    const guessed = new Set((d.durum?.tahmini || []).map((t) => Number(t).toFixed(2)));
    G = { id, job, rows: d.satirlar.map((r) => ({ ...r, o: byStart.get(Number(r.start).toFixed(2)) || null, g: guessed.has(Number(r.start).toFixed(2)) })),
      durum: d.durum?.durum || 'taslak', konum: d.durum?.konum || 0, cur: 0, stopAt: null, timer: null, saving: false, again: false,
      dirty: false, savedAt: d.durum?.guncelleme || null, isNew: d.kaynak === 'rapor', undo: [], rate: 1 };
    G.cur = Math.min(G.konum, G.rows.length - 1);
    view.innerHTML = `<div class="gold">
      <header class="g-head">
        <a class="back" href="#altin">${ICON.back}Transkript düzelt</a>
        <div class="g-title"><h1>${esc(job.baslik || job.dosya || id)}</h1><span id="g-state"></span></div>
        <div class="g-actions"><span class="meta" id="g-save" aria-live="polite"></span>
          <button class="btn sm" id="g-undo" disabled title="Son satır işlemini geri al (${MOD}+Z, metin kutusu dışında)">Geri al</button>
          <button class="btn sm primary" id="g-done"></button></div>
        <div class="g-progress" aria-hidden="true"><span id="g-bar"></span></div>
      </header>
      <div class="g-body">
        <aside class="g-side">
          <video id="g-player" src="${esc(mediaUrl(id, 'video'))}" poster="${esc(mediaUrl(id, 'poster'))}" controls preload="metadata" playsinline></video>
          <div class="g-ctl">
            <div class="segmented" role="group" aria-label="Oynatma hızı">${[0.75, 1, 1.25, 1.5].map((r) => `<button data-rate="${r}" aria-pressed="${r === 1}">${String(r).replace('.', ',')}×</button>`).join('')}</div>
            <label class="g-check"><input type="checkbox" id="g-stop" checked> Satır sonunda dur</label>
            <label class="g-check"><input type="checkbox" id="g-follow" checked> Oynayan satırı izle</label>
          </div>
          <details class="g-help" open><summary>Kısayollar ve ipuçları</summary>
            <dl>
              <div><dt><kbd>${MOD}</kbd> <kbd>↵</kbd></dt><dd>Satırı baştan oynat</dd></div>
              <div><dt><kbd>Esc</kbd></dt><dd>Durdur / devam et</dd></div>
              <div><dt><kbd>${ALT}</kbd> <kbd>↓</kbd> <kbd>↑</kbd></dt><dd>Sonraki / önceki satır</dd></div>
              <div><dt><kbd>${ALT}</kbd> <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></dt><dd>Hekim / hasta / diğer</dd></div>
              <div><dt><kbd>${ALT}</kbd> <kbd>↵</kbd></dt><dd>İmlecin olduğu yerden satırı böl</dd></div>
              <div><dt><kbd>${MOD}</kbd> <kbd>S</kbd></dt><dd>Hemen kaydet</dd></div>
            </dl>
            <ul class="meta">
              <li>Duyduğunuzu olduğu gibi yazın; anlaşılmayan yeri tahmin etmeyin, silin.</li>
              <li>İki kişinin sözü tek satırdaysa imleci ikinci kişinin ilk kelimesine koyup bölün; yeni satır karşı role geçer.</li>
              <li>Hiç yazılmamış bir konuşma varsa “+” ile altına satır ekleyin.</li>
            </ul>
          </details>
        </aside>
        <section class="g-rows" id="g-rows" aria-label="Transkript satırları"></section>
      </div></div>`;
    const p = $('#g-player');
    p.addEventListener('timeupdate', goldTick);
    p.addEventListener('ratechange', () => { G && (G.rate = p.playbackRate); });
    $$('.g-ctl [data-rate]').forEach((b) => b.addEventListener('click', () => { p.playbackRate = +b.dataset.rate; $$('.g-ctl [data-rate]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
    $('#g-done').addEventListener('click', () => { G.durum = G.durum === 'tamamlandi' ? 'taslak' : 'tamamlandi'; if (G.durum === 'tamamlandi') G.konum = G.rows.length - 1; goldHead(); goldSave(true); });
    $('#g-undo').addEventListener('click', goldUndo);
    const rows = $('#g-rows');
    rows.addEventListener('input', (e) => { const ta = e.target.closest('.g-text'); if (!ta) return; G.rows[+ta.dataset.i].text = ta.value; autoGrow(ta); goldMark(+ta.dataset.i); goldDirty(); });
    rows.addEventListener('focusin', (e) => { const r = e.target.closest('.g-row'); if (r) goldFocus(+r.dataset.i, false); });
    rows.addEventListener('click', goldClick);
    rows.addEventListener('keydown', goldKey);
    goldDraw();
    goldHead();
    if (G.cur > 0) requestAnimationFrame(() => $(`.g-row[data-i="${G.cur}"]`)?.scrollIntoView({ block: 'center' }));
  }

  const autoGrow = (ta) => { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight}px`; };

  function goldRowHTML(r, i) {
    const changed = goldChanged(r);
    return `<div class="g-row ${i === G.cur ? 'is-cur' : ''} ${i <= G.konum ? 'is-seen' : ''}" data-i="${i}">
      <button class="g-play ${r.g ? 'is-guess' : ''}" data-gplay="${i}" title="${r.g ? 'Başlangıç zamanı tahmini; eğitim verisine girmez. Videoyu bu satırın başladığı yerde durdurup ⏱ düğmesine basın. ' : ''}Bu satırı oynat (${MOD}+↵)" aria-label="${mmss(r.start)} satırını oynat">${ICON.play}<span class="num">${r.g ? '≈' : ''}${mmss(r.start)}</span></button>
      <div class="segmented g-role" role="group" aria-label="Konuşmacı">${G_ROLES.map(([v, l]) => `<button data-grol="${v}" class="r-${v}" aria-pressed="${r.rol === v}">${l}</button>`).join('')}</div>
      <span class="g-flag" data-flag>${changed}</span>
      <div class="g-acts">
        <button class="btn ghost icon-btn sm ${r.g ? 'is-guess' : ''}" data-gact="settime" title="Satırın başlangıcını videodaki şu ana al" aria-label="Başlangıcı şu ana al"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="9" r="5"/><path d="M8 6.5V9l1.6 1.2M6.5 2h3"/></svg></button>
        <button class="btn ghost icon-btn sm" data-gact="split" title="İmlecin olduğu yerden böl (${ALT}+↵)" aria-label="Satırı böl"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2 8h12M5 4.5 8 2l3 2.5M5 11.5 8 14l3-2.5"/></svg></button>
        <button class="btn ghost icon-btn sm" data-gact="merge" title="Alttaki satırla birleştir" aria-label="Alttaki satırla birleştir" ${i === G.rows.length - 1 ? 'disabled' : ''}><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M5 2.5 8 5l3-2.5M5 13.5 8 11l3 2.5M2 8h12"/></svg></button>
        <button class="btn ghost icon-btn sm" data-gact="add" title="Altına boş satır ekle" aria-label="Altına satır ekle">${ICON.plus}</button>
        <button class="btn ghost icon-btn sm" data-gact="del" title="Satırı sil" aria-label="Satırı sil">${ICON.close}</button>
      </div>
      <textarea class="g-text" data-i="${i}" rows="1" spellcheck="true" lang="tr" aria-label="${mmss(r.start)} satır metni">${esc(r.text)}</textarea>
      ${r.o && r.o.text !== r.text ? `<p class="g-orig"><span>Sistem:</span> ${esc(r.o.text)}</p>` : ''}
    </div>`;
  }
  function goldChanged(r) {
    if (!r.o) return '<span class="tag warn">Yeni satır</span>';
    const t = r.o.text !== r.text, ro = r.o.rol !== r.rol;
    return t || ro ? `<span class="tag pos">${t && ro ? 'Metin ve rol düzeltildi' : t ? 'Metin düzeltildi' : 'Rol düzeltildi'}</span>` : '';
  }
  function goldDraw(focus) {
    const rows = $('#g-rows'); if (!rows) return;
    rows.innerHTML = G.rows.map(goldRowHTML).join('') + `<button class="btn ghost g-addend" data-gact="addend">${ICON.plus}Sona satır ekle</button>`;
    $$('.g-text', rows).forEach(autoGrow);
    if (focus) { const ta = $(`.g-text[data-i="${focus.i}"]`); if (ta) { ta.focus(); ta.setSelectionRange(focus.pos ?? 0, focus.pos ?? 0); } }
  }
  function goldMark(i) {
    const row = $(`.g-row[data-i="${i}"]`); if (!row) return;
    row.querySelector('[data-flag]').innerHTML = goldChanged(G.rows[i]);
    const r = G.rows[i], orig = row.querySelector('.g-orig');
    if (r.o && r.o.text !== r.text) { if (!orig) row.insertAdjacentHTML('beforeend', `<p class="g-orig"><span>Sistem:</span> ${esc(r.o.text)}</p>`); }
    else orig?.remove();
  }
  function goldHead() {
    const n = G.rows.length, seen = Math.min(n, G.konum + 1), done = G.durum === 'tamamlandi';
    const st = G_STATE[G.durum];
    $('#g-state').innerHTML = `<span class="pill ${st[0]}">${st[1]}</span><span class="meta num">${seen}/${n} satır gözden geçirildi</span>`;
    $('#g-bar').style.width = `${(100 * seen) / Math.max(1, n)}%`;
    const b = $('#g-done'); b.textContent = done ? 'Taslağa geri al' : 'Tamamlandı olarak işaretle'; b.classList.toggle('primary', !done);
    $('#g-undo').disabled = !G.undo.length;
    goldSaveLabel();
  }
  function goldSaveLabel(err) {
    const el = $('#g-save'); if (!el) return;
    el.classList.toggle('neg-text', !!err);
    el.textContent = err ? `Kaydedilemedi: ${err}` : G.saving ? 'Kaydediliyor…' : G.dirty ? 'Değişiklik var' : G.savedAt && !G.isNew ? `Kaydedildi · ${when(G.savedAt)}` : 'Henüz kaydedilmedi';
  }
  function goldDirty() { G.dirty = true; goldSaveLabel(); clearTimeout(G.timer); G.timer = setTimeout(() => goldSave(), 1500); }
  const goldBody = (g) => ({ satirlar: g.rows.map(({ start, end, rol, text }) => ({ start, end, rol, text })), durum: g.durum, konum: g.konum,
    tahmini: g.rows.filter((r) => r.g && r.text.trim()).map((r) => r.start) });
  // kayıtlar sırayla gider: biri sürerken gelen istek beklemeye alınır, bitince en güncel hâl bir kez daha yazılır
  async function goldSave(force) {
    if (!G || (!G.dirty && !force)) return;
    clearTimeout(G.timer);
    if (G.saving) { G.again = true; return; }
    const g = G; g.saving = true; g.dirty = false; goldSaveLabel();
    try {
      const r = await api(`/api/isler/${g.id}/altin`, { method: 'PUT', body: goldBody(g) });
      g.savedAt = r.durum.guncelleme; g.isNew = false;
    } catch (e) { g.dirty = true; if (G === g) goldSaveLabel(e.message); g.saving = false; g.again = false; return; }
    g.saving = false;
    if (g.again && G === g) { g.again = false; return goldSave(true); }
    if (G === g) goldSaveLabel();
  }
  // sayfadan ayrılırken bekleyen değişiklik kaybolmasın
  function goldFlush() {
    if (!G) return;
    const g = G; G = null; clearTimeout(g.timer);
    $('#g-player')?.pause();
    if (!g.dirty && !g.again) return;
    fetch(apiUrl(`/api/isler/${g.id}/altin`), { method: 'PUT', keepalive: true, credentials: 'include', headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(goldBody(g)) }).catch(() => {});
  }
  window.addEventListener('beforeunload', (e) => { if (G?.dirty) { goldFlush(); e.preventDefault(); } });

  function goldFocus(i, scroll = true) {
    if (!G || i < 0 || i >= G.rows.length) return;
    const prev = $('.g-row.is-cur'); prev?.classList.remove('is-cur');
    G.cur = i;
    const row = $(`.g-row[data-i="${i}"]`); row?.classList.add('is-cur');
    if (i > G.konum) { for (let k = G.konum + 1; k <= i; k++) $(`.g-row[data-i="${k}"]`)?.classList.add('is-seen'); G.konum = i; goldHead(); goldDirty(); }
    if (scroll) row?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  }
  function goldPlay(i) {
    const p = $('#g-player'), r = G.rows[i]; if (!p || !r) return;
    goldFocus(i, false);
    p.currentTime = Math.max(0, r.start - 0.15);
    G.stopAt = $('#g-stop').checked ? r.end + 0.25 : null;
    p.play().catch(() => {});
  }
  function goldTick() {
    const p = $('#g-player'); if (!G || !p) return;
    const t = p.currentTime;
    if (G.stopAt != null && t >= G.stopAt) { p.pause(); G.stopAt = null; }
    let k = -1; for (let i = 0; i < G.rows.length; i++) { if (G.rows[i].start <= t + 0.05) k = i; else break; }
    $$('.g-row.is-playing').forEach((el) => { if (+el.dataset.i !== k) el.classList.remove('is-playing'); });
    if (k < 0) return;
    const row = $(`.g-row[data-i="${k}"]`); if (!row || row.classList.contains('is-playing')) return;
    row.classList.add('is-playing');
    if ($('#g-follow').checked && !p.paused && document.activeElement?.classList?.contains('g-text') !== true) row.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
  }

  // satır yapısını değiştiren işlemler (böl, birleştir, ekle, sil, rol) geri alınabilir
  function goldSnap() { G.undo.push(JSON.stringify(G.rows)); if (G.undo.length > 50) G.undo.shift(); }
  function goldUndo() {
    if (!G?.undo.length) return;
    G.rows = JSON.parse(G.undo.pop());
    G.cur = Math.min(G.cur, G.rows.length - 1);
    goldDraw({ i: G.cur }); goldHead(); goldDirty();
  }
  const OTHER = { hekim: 'hasta', hasta: 'hekim', diger: 'hekim' };
  function goldSplit(i, pos) {
    const r = G.rows[i], txt = r.text;
    if (pos == null || pos <= 0 || pos >= txt.length) { // imleç yoksa ortadaki kelime arasından böl
      const mid = Math.floor(txt.length / 2), sp = txt.indexOf(' ', mid);
      pos = sp > 0 ? sp : txt.lastIndexOf(' ', mid);
    }
    const a = txt.slice(0, pos).trim(), b = txt.slice(pos).trim();
    if (!a || !b) return;
    goldSnap();
    // video satırın içinde durdurulmuşsa ayırma noktası o andır (gerçek zaman); değilse metin oranından tahmin
    const p = $('#g-player'), now = p ? p.currentTime : -1, real = now > r.start + 0.1 && now < r.end - 0.1;
    const t = Math.round((real ? now : r.start + (r.end - r.start) * (pos / Math.max(1, txt.length))) * 100) / 100;
    G.rows.splice(i, 1, { ...r, text: a, end: t }, { start: t, end: r.end, rol: OTHER[r.rol], text: b, o: null, g: !real });
    goldDraw({ i: i + 1, pos: 0 }); goldHead(); goldDirty();
  }
  function goldStruct(act, i) {
    const r = G.rows[i];
    if (act === 'merge' && G.rows[i + 1]) {
      goldSnap(); const n = G.rows[i + 1], pos = r.text.length + 1;
      G.rows.splice(i, 2, { ...r, text: `${r.text} ${n.text}`.trim(), end: Math.max(r.end, n.end) });
      goldDraw({ i, pos });
    } else if (act === 'add' || act === 'addend') {
      goldSnap();
      const at = act === 'addend' ? G.rows.length : i + 1, base = act === 'addend' ? G.rows[G.rows.length - 1] : r;
      const p = $('#g-player'), now = p && !p.paused ? p.currentTime : base ? base.end : 0;
      const nx = G.rows[at];
      const start = Math.round(Math.max(base ? base.start : 0, Math.min(now, nx ? nx.start : now)) * 100) / 100;
      G.rows.splice(at, 0, { start, end: nx ? Math.max(start, nx.start) : start + 2, rol: base ? OTHER[base.rol] : 'hekim', text: '', o: null, g: true });
      goldDraw({ i: at });
    } else if (act === 'settime') {
      const p = $('#g-player'); if (!p) return;
      const t = Math.round(p.currentTime * 100) / 100, prev = G.rows[i - 1], nx = G.rows[i + 1];
      if ((prev && t <= prev.start) || (nx && t >= nx.start)) return showGoldHint('Video bu satırın komşularının arasında bir anda olmalı.');
      goldSnap(); r.start = t; r.g = false;
      if (prev) prev.end = t;
      if (r.end < t) r.end = nx ? nx.start : t + 2;
      goldDraw({ i });
    } else if (act === 'del') {
      goldSnap(); G.rows.splice(i, 1);
      G.cur = Math.min(i, G.rows.length - 1);
      goldDraw({ i: G.cur });
    } else return;
    goldHead(); goldDirty();
  }
  function goldRole(i, rol) {
    if (G.rows[i].rol === rol) return;
    goldSnap(); G.rows[i].rol = rol;
    $$(`.g-row[data-i="${i}"] [data-grol]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset.grol === rol));
    goldMark(i); goldHead(); goldDirty();
  }
  function showGoldHint(msg) { const el = $('#g-save'); if (el) { el.textContent = msg; el.classList.add('neg-text'); setTimeout(() => goldSaveLabel(), 4000); } }
  function goldClick(e) {
    const row = e.target.closest('.g-row');
    const pl = e.target.closest('[data-gplay]'); if (pl) return goldPlay(+pl.dataset.gplay);
    const ro = e.target.closest('[data-grol]'); if (ro && row) return goldRole(+row.dataset.i, ro.dataset.grol);
    const ac = e.target.closest('[data-gact]'); if (!ac) return;
    if (ac.dataset.gact === 'addend') return goldStruct('addend', G.rows.length - 1);
    const i = +row.dataset.i;
    if (ac.dataset.gact === 'split') { const ta = $(`.g-text[data-i="${i}"]`); return goldSplit(i, ta.selectionStart); }
    goldStruct(ac.dataset.gact, i);
  }
  function goldKey(e) {
    const ta = e.target.closest('.g-text'); if (!ta) return;
    const i = +ta.dataset.i, mod = e.metaKey || e.ctrlKey;
    if (mod && e.key === 'Enter') { e.preventDefault(); goldPlay(i); }
    else if (e.altKey && e.key === 'Enter') { e.preventDefault(); goldSplit(i, ta.selectionStart); }
    else if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault(); const j = i + (e.key === 'ArrowDown' ? 1 : -1);
      const nx = $(`.g-text[data-i="${j}"]`); if (nx) { nx.focus(); goldFocus(j); }
    } else if (e.altKey && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) { e.preventDefault(); goldRole(i, G_ROLES[+e.code.slice(5) - 1][0]); }
    else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const nx = $(`.g-text[data-i="${i + 1}"]`); if (nx) { nx.focus(); goldFocus(i + 1); } }
  }
  document.addEventListener('keydown', (e) => {
    if (!G) return;
    const p = $('#g-player');
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); goldSave(true); }
    else if (e.key === 'Escape' && p) { e.preventDefault(); G.stopAt = null; p.paused ? p.play().catch(() => {}) : p.pause(); }
    else if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !typing()) { e.preventDefault(); goldUndo(); }
  });

  // ================================================================== RUBRİK
  async function renderRubric() {
    view.innerHTML = '<div class="page-head"><div><h1 class="big">Rubrik</h1><p class="finding">Yükleniyor…</p></div></div>';
    let r; try { r = await api('/api/rubrik'); } catch (e) { $('.finding').textContent = `Rubrik okunamadı: ${e.message}`; return; }
    const crit = r.maddeler.filter((m) => m.kritik).length;
    view.innerHTML = `
      <div class="page-head"><div><h1 class="big">Rubrik</h1><p class="finding">${esc(r.ad)} · sürüm ${esc(r.surum)} · ${r.maddeler.length} madde, ${r.bolumler.length} bölüm, ${crit} kritik madde. Fakültenin kendi OSCE listesi aynı biçimde <code>app/rubric/</code> klasörüne konarak kullanılabilir.</p></div></div>
      ${r.bolumler.map((b) => { const its = r.maddeler.filter((m) => m.bolum === b.id); return `<section class="block" style="margin-top:28px"><div class="block-head"><h2>${esc(b.ad)}</h2><span class="meta num">${its.length} madde</span></div>
        <div class="table-wrap"><table><thead><tr><th scope="col" style="width:56px">No</th><th scope="col">Madde ve ölçüt</th><th scope="col" class="n" style="width:80px">Ağırlık</th><th scope="col" style="width:170px">Nasıl değerlendirilir</th></tr></thead>
        <tbody>${its.map((m) => `<tr><td class="mono meta">${esc(m.id)}</td><td><span style="font-weight:500">${esc(m.metin)}</span>${m.kritik ? '<span class="tag neg">Kritik</span>' : ''}<span class="sub">${esc(m.aciklama)}</span></td><td class="n num">${m.agirlik}</td><td>${esc(m.degerlendirme)}</td></tr>`).join('')}</tbody></table></div></section>`; }).join('')}`;
  }

  // ================================================================== KÖTÜ HABER VERME
  async function renderBadNews() {
    view.innerHTML = '<div class="page-head"><div><h1 class="big">Ölüm haberi değerlendirmesi</h1><p class="finding">Rubrik ve kayıtlar yükleniyor…</p></div></div>';
    let rubric, jobs, system;
    try {
      [rubric, jobs, system] = await Promise.all([
        api('/api/rubrik?senaryo=kotu_haber_olum'), api('/api/isler'), api('/api/sistem'),
      ]);
    } catch (e) {
      view.innerHTML = `<div class="page-head"><div><h1 class="big">Ölüm haberi değerlendirmesi</h1><p class="finding error">Ekran yüklenemedi: ${esc(e.message)}</p></div></div>`;
      return;
    }
    const records = sortJobs(jobs.filter((j) => j.secenekler?.senaryo === 'kotu_haber_olum'), 'yeni');
    const scale = Object.entries(rubric.olcek.etiketler).sort(([a], [b]) => +a - +b);
    view.innerHTML = `
      <div class="badnews-page">
        <div class="page-head"><div><h1 class="big">Ölüm haberi değerlendirmesi</h1>
          <p class="finding">Atatürk Üniversitesi'nin sağladığı öğrenim rehberi ve hasta/eğitici formlarından uyarlanan ${rubric.maddeler.length} ölçüt. Görüşmeyi yerel yapay zekâ ön puanlar; eğitici kanıtları gözden geçirip onaylar.</p></div>
          <a class="btn" href="#kayitlar">Tüm kayıtlar</a></div>
        <div class="badnews-notice"><strong>Eğitim amaçlı ön değerlendirme.</strong> Otomatik puan klinik karar veya tek başına not değildir. Puanların tamamı yapay zekâ tarafından transkript ve ölçümlere dayanarak verilir; eğitici isterse her puanı değiştirebilir.</div>
        <div class="badnews-grid">
          <section class="badnews-form-panel" aria-labelledby="badnews-source-title">
            <h2 id="badnews-source-title">Google Drive videosunu değerlendir</h2>
            <p>Bağlantıya sahip olanların erişebildiği tek bir video dosyasının bağlantısını yapıştırın. Video bu bilgisayara indirilir ve analiz yerelde çalışır.</p>
            <form id="badnews-form">
              <div class="field"><label for="badnews-url">Google Drive video bağlantısı</label>
                <input class="input" id="badnews-url" type="url" inputmode="url" autocomplete="url" required placeholder="https://drive.google.com/file/d/…/view">
                <span class="meta">Drive'da dosya erişimini bağlantı üzerinden açmanız gerekir. Klasör bağlantısı kabul edilmez.</span></div>
              <div class="field"><label for="badnews-title">Görüşme başlığı</label>
                <input class="input" id="badnews-title" maxlength="120" placeholder="Örn. Ölüm haberi · simülasyon 1"></div>
              <label class="check badnews-option"><input type="checkbox" class="switch" id="badnews-face">
                <span>Gözlenen yüz ifadesi ve baş yönelimi göstergelerini hesapla
                  <span class="meta">İsteğe bağlı görüntü analizi; içsel duygu ya da gerçek göz teması çıkarmaz ve puana eklenmez.</span></span></label>
              <label class="check badnews-option"><input type="checkbox" class="switch" id="badnews-llm" checked>
                <span>Yerel dil modeliyle rubriği puanla
                  <span class="meta">Kapalıysa yalnız ölçülebilir göstergeler kullanılır.</span></span></label>
              <div class="badnews-form-foot"><p class="badnews-status" id="badnews-status" role="status" aria-live="polite" hidden></p>
                <button class="btn primary" id="badnews-submit" type="submit" ${system.baglanti_destegi ? '' : 'disabled'}>Videoyu analiz et</button></div>
              ${system.baglanti_destegi ? '' : '<p class="field-error" role="alert">Bağlantıdan içe aktarma kullanılamıyor. Sistem ayarlarında yt-dlp kurulumu ve bağlantı desteğini kontrol edin.</p>'}
            </form>
            <p class="meta badnews-privacy">Gerçek hasta kaydını herkese açık bağlantıyla paylaşmayın. Yalnız kullanım ve işleme izniniz olan kayıtları, kurumunuzun onaylı güvenli paylaşım yöntemiyle kullanın.</p>
          </section>
          <section class="badnews-scale" aria-labelledby="badnews-scale-title">
            <div class="block-head"><div><h2 id="badnews-scale-title">Değerlendirme skalası</h2><p class="meta">${esc(rubric.ad)} · ${rubric.maddeler.length} ölçüt</p></div></div>
            <ol class="likert-key">${scale.map(([n, label]) => `<li><b>${esc(n)}</b><span>${esc(label)}</span></li>`).join('')}</ol>
            <p class="meta">Otomatik puanlar transkript kanıtına dayanır. Doğrudan gözlenemeyen maddeler (hazırlık, ortam, görsel ilgi) dolaylı kanıtla puanlanır ve gerekçede belirtilir. Eğitici dilediği puanı değiştirebilir.</p>
          </section>
        </div>
        ${rubric.bolumler.map((b) => {
          const criteria = rubric.maddeler.filter((m) => m.bolum === b.id);
          return `<section class="block badnews-rubric"><div class="block-head"><h2>${esc(b.ad)}</h2><span class="meta num">${criteria.length} ölçüt</span></div>
            <ul>${criteria.map((m) => `<li><div><strong>${esc(m.metin)}</strong><span>${esc(m.aciklama)}</span></div>
              <span class="tag ${m.ai ? '' : 'warn'}">${m.ai ? (m.degerlendirme === 'Zamanlama metriği' ? 'Ölçüm' : 'AI + kanıt') : 'Eğitici puanlar'}</span>${m.kritik ? '<span class="tag neg">Kritik</span>' : ''}</li>`).join('')}</ul></section>`;
        }).join('')}
        <section class="block badnews-records"><div class="block-head"><h2>Bu rubrikle analiz edilen görüşmeler</h2><span class="meta num">${records.length} kayıt · en yeni önce</span></div>
          ${records.length ? `<ul>${records.map((j) => `<li><a href="#kayit-${j.id}"><strong>${esc(j.baslik || j.dosya)}</strong><span class="meta">${esc(when(j.olusturma))} · ${esc(j.durum === 'tamamlandi' ? (j.ozet?.onaylandi ? 'Eğitici onayladı' : 'İnceleme bekliyor') : j.durum === 'hata' ? 'Analiz hatası' : `${j.adim || 'Sırada'} · ${pct(j.ilerleme, 0)}`)}</span></a>${j.ozet?.yuzde != null ? `<span class="num">${pct(j.ozet.yuzde, 0)}</span>` : ''}</li>`).join('')}</ul>` : '<div class="empty">Henüz bu rubrikle analiz yok. Google Drive bağlantısı girerek başlayın.</div>'}</section>
      </div>`;
    $('#badnews-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = $('#badnews-submit'), status = $('#badnews-status');
      const url = $('#badnews-url').value.trim();
      let parsedUrl;
      try { parsedUrl = new URL(url); } catch { parsedUrl = null; }
      if (parsedUrl?.hostname === 'drive.google.com' && parsedUrl.pathname.split('/').includes('folders')) {
        status.hidden = false;
        status.classList.add('error');
        status.textContent = 'Bu bir Google Drive klasör bağlantısı; analiz başlamadı ve kuyruğa kayıt eklenmedi. Klasörü açıp videonun yanındaki ⋮ → Paylaş → Bağlantıyı kopyala adımlarını izleyin, sonra video dosyasının bağlantısını buraya yapıştırın.';
        $('#badnews-url').focus();
        return;
      }
      button.disabled = true;
      status.hidden = false;
      status.classList.remove('error');
      status.textContent = 'Bağlantı doğrulanıyor. Video kuyruğa eklendiğinde analiz ekranına geçilecek…';
      try {
        const job = await api('/api/isler/baglanti', { method: 'POST', body: {
          url, baslik: $('#badnews-title').value.trim(),
          yuz: $('#badnews-face').checked, llm: $('#badnews-llm').checked, senaryo: 'kotu_haber_olum',
        } });
        location.hash = `#kayit-${job.id}`;
      } catch (err) {
        status.classList.add('error');
        status.textContent = `Analiz başlatılamadı: ${err.message}`;
        button.disabled = false;
      }
    });
  }

  // ================================================================== SİSTEM
  async function renderSystem() {
    view.innerHTML = '<div class="page-head"><div><h1 class="big">Sistem durumu</h1><p class="finding">Denetleniyor…</p></div></div>';
    await loadSystem();
    const s = state.sys;
    if (!s) { $('.finding').textContent = 'Sunucuya ulaşılamıyor.'; return; }
    const llm = s.dil_modeli || {};
    const llmOk = llm.erisilebilir && llm.model_yuklu;
    const ready = [true, s.konusmaci_ayirma_hazir, s.yuz_analizi_hazir, llm.kapali || llmOk];
    const missing = ready.filter((x) => !x).length;
    const yes = (b) => (b ? '<span class="pill pos">Hazır</span>' : '<span class="pill neg">Eksik</span>');
    view.innerHTML = `
      <div class="page-head"><div><h1 class="big">Sistem durumu</h1><p class="finding">${missing ? `<span class="neg">${missing} bileşen hazır değil;</span> analizler bu bileşen olmadan sürer.` : 'Tüm bileşenler hazır. Analizler bu bilgisayarda yapılır, internet gerekmez.'} Sürüm ${esc(s.surum)}.</p></div>
        <button class="btn" id="recheck">Yeniden denetle</button></div>
      <div class="sys-grid">
      <section class="sys-card"><header><h2>Konuşma tanıma</h2>${yes(true)}</header><p>Videodaki konuşmayı yazıya döker.</p>
        <dl class="kv"><div><dt>Motor</dt><dd>${esc(asrName(s.konusma_tanima))}</dd></div><div><dt>Model</dt><dd class="mono">${esc(s.konusma_modeli || '–')}</dd></div><div><dt>Apple GPU</dt><dd>${s.apple_silicon ? 'Var' : 'Yok'}</dd></div></dl></section>
      <section class="sys-card"><header><h2>Konuşmacı ayırma</h2>${yes(s.konusmaci_ayirma_hazir)}</header><p>Hekim ve hastanın sözlerini birbirinden ayırır.</p>
        <dl class="kv"><div><dt>Model</dt><dd>pyannote 3.0 + 3D-Speaker</dd></div></dl>
        ${s.konusmaci_ayirma_hazir ? '' : '<pre>python -m app.download</pre>'}</section>
      <section class="sys-card"><header><h2>Yüz ifadesi analizi</h2>${yes(s.yuz_analizi_hazir)}</header><p>Hekim ve hastanın yüz ifadesini izler; puana eklenmez.</p>
        <dl class="kv"><div><dt>Model</dt><dd>${esc(s.yuz_tespit || 'YuNet')} + HSEmotion</dd></div></dl>
        ${s.yuz_analizi_hazir ? '' : '<pre>python -m app.download</pre>'}</section>
      <section class="sys-card"><header><h2>Dil modeli</h2>${llm.kapali ? '<span class="pill">Kapalı</span>' : yes(llmOk)}</header><p>Kontrol listesini anlamına göre puanlar, vakaya özgü eksikleri ve geri bildirimi yazar.</p>
        <dl class="kv"><div><dt>Model</dt><dd class="mono">${esc(llm.model || '–')}</dd></div><div><dt>Sunucu</dt><dd>${llm.kapali ? 'Kapalı' : llm.erisilebilir ? 'Erişilebilir' : 'Ulaşılamıyor'}</dd></div></dl>
        ${llm.kapali || llmOk ? '' : `<p class="meta" style="margin-top:12px">Ollama'yı başlatın ve modeli indirin; o zamana kadar yalnız kural tabanlı değerlendirme yapılır.</p><pre>ollama serve\nollama pull ${esc(llm.model || 'gemma4:latest')}</pre>`}</section>
      <section class="sys-card"><header><h2>Veri</h2><span class="pill pos">Yerel</span></header><p>Videolar, transkriptler ve raporlar bu bilgisayardaki <code>data/</code> klasöründe tutulur.</p>
        <dl class="kv"><div><dt>Dışarıya veri gönderimi</dt><dd>Yok</dd></div><div><dt>Kayıt sayısı</dt><dd class="num">${nf0.format(state.jobs.length)}</dd></div></dl></section>
      </div>`;
    $('#recheck').addEventListener('click', renderSystem);
  }

  // ================================================================== KİMLİK DOĞRULAMA, LANDİNG & KULLANICILAR
  const ROLE_TR = { superadmin: 'Süper Yönetici', egitici: 'Eğitici', izleyici: 'İzleyici' };
  const SUPERADMIN_DEFAULT = (window.ANAMNEZ_CONFIG && window.ANAMNEZ_CONFIG.superadminEmail) || 'md.ahmetaltun.38@gmail.com';
  const GOOGLE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.8-2.1-6.8-5H1.2v3.1C3.2 21.3 7.3 24 12 24z"/><path fill="#FBBC05" d="M5.2 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3V6.6H1.2C.4 8.2 0 10.1 0 12s.4 3.8 1.2 5.4l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.3 0 3.2 2.7 1.2 6.6l4 3.1c1-2.9 3.6-4.9 6.8-4.9z"/></svg>';

  function genPassword(len = 12) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%';
    const arr = new Uint32Array(len);
    crypto.getRandomValues(arr);
    return Array.from(arr, (n) => chars[n % chars.length]).join('');
  }

  async function waitForFirebase(ms = 4000) {
    const t0 = Date.now();
    while (!window.ANAMNEZ_FB && Date.now() - t0 < ms) {
      await new Promise((r) => setTimeout(r, 40));
    }
    return window.ANAMNEZ_FB || { enabled: false, ready: Promise.resolve({ user: null, token: '' }) };
  }

  function showAuthGate(info, errMsg = '', okMsg = '') {
    const gate = $('#auth-gate');
    if (!gate) return;
    const sa = info?.superadmin || SUPERADMIN_DEFAULT;
    const noBackend = !info;
    gate.innerHTML = `
      <div class="lp-shell">
        <div class="lp-bg" aria-hidden="true"></div>
        <div class="lp-orbit" aria-hidden="true">
          <svg viewBox="0 0 800 800" fill="none">
            <g class="lp-ring-outer">
              <circle cx="400" cy="400" r="340" stroke="rgba(94,234,212,0.14)" stroke-width="1" stroke-dasharray="4 10"/>
              <path d="M400 60 A340 340 0 0 1 695 230" stroke="rgba(94,234,212,0.42)" stroke-width="1.6" stroke-linecap="round"/>
              <path d="M400 740 A340 340 0 0 1 120 595" stroke="rgba(56,189,248,0.32)" stroke-width="1.4" stroke-linecap="round"/>
              <circle cx="695" cy="230" r="3.5" fill="#5eead4"/>
              <circle cx="120" cy="595" r="2.8" fill="#38bdf8"/>
            </g>
            <g class="lp-ring-mid">
              <circle cx="400" cy="400" r="245" stroke="rgba(56,189,248,0.18)" stroke-width="1" stroke-dasharray="2 8"/>
              <path d="M188 278 A245 245 0 0 1 520 186" stroke="rgba(56,189,248,0.46)" stroke-width="1.8" stroke-linecap="round"/>
              <path d="M610 525 A245 245 0 0 1 355 641" stroke="rgba(94,234,212,0.38)" stroke-width="1.5" stroke-linecap="round"/>
              <circle cx="520" cy="186" r="3.5" fill="#7dd3fc"/>
              <circle cx="215" cy="558" r="3" fill="#fbbf24"/>
            </g>
            <g class="lp-ring-inner">
              <circle cx="400" cy="400" r="158" stroke="rgba(94,234,212,0.20)" stroke-width="1"/>
              <path d="M400 242 A158 158 0 0 1 548 345" stroke="rgba(251,191,36,0.48)" stroke-width="1.8" stroke-linecap="round"/>
              <circle cx="548" cy="345" r="3" fill="#fbbf24"/>
            </g>
          </svg>
        </div>
        <header class="lp-nav">
          <div class="lp-brand">
            <span class="lp-brand-mark"><img src="logo.svg" alt=""></span>
            <span class="lp-brand-text">
              <strong>Anamnez Analiz</strong>
              <span>KLİNİK İLETİŞİM &amp; KÖTÜ HABER AI</span>
            </span>
          </div>
          <div class="lp-nav-right">
            <span class="lp-inst-pill">Tıp Eğitimi · OSCE Değerlendirme</span>
            <a class="lp-back-link" href="/">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5"/></svg>
              Ana site
            </a>
          </div>
        </header>

        <section class="lp-hero">
          <div class="lp-copy">
            <span class="lp-eyebrow"><span class="lp-pulse" aria-hidden="true"></span>TIP EĞİTİMİ · KLİNİK İLETİŞİM ASİSTANI</span>
            <h1 class="lp-title">Hasta görüşmelerini <em>yapay zekâ ile</em> değerlendirin.</h1>
            <p class="lp-lead">Anamnez ve kötü haber verme videolarını otomatik yazıya döker, puanlar ve eğitici onayına sunar.</p>

            <div class="lp-scene" aria-label="Hekim ve hasta görüşmesinin yapay zekâ destekli analizi">
              <div class="lp-scene-frame">
                <img class="lp-scene-img" src="static/hero-scene.jpg?v=20261214h" alt="Hekim ile hasta arasında empatik klinik görüşme ve canlı ses dalgası illüstrasyonu">
              </div>

              <div class="lp-float lp-chip-voice" aria-hidden="true">
                <span class="lp-eq"><i></i><i></i><i></i><i></i><i></i></span>
                <span>Ses → Yazı<small>Hekim &amp; Hasta ayrımı</small></span>
              </div>

              <div class="lp-float lp-chip-empathy" aria-hidden="true">
                <span class="lp-heart-dot"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 16.5s-6.2-3.9-6.2-8.2A3.6 3.6 0 0 1 10 5.9a3.6 3.6 0 0 1 6.2 2.4c0 4.3-6.2 8.2-6.2 8.2z"/></svg></span>
                <span>Empati &amp; Bakış<small>İfade ve göz teması</small></span>
              </div>

              <div class="lp-float lp-chip-score" aria-hidden="true">
                <span class="lp-check-dot"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m4.5 10.5 3.6 3.6 7.4-7.8"/></svg></span>
                <span>AI Ön-Puan</span>
                <span class="lp-mini-bar"><span></span></span>
                <span class="lp-score-val">%92</span>
              </div>
            </div>
          </div>

          <div class="lp-login-wrap">
            <div class="lp-login-card">
              <div class="lp-card-head">
                <span class="lp-shield" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v6c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6l-7-3z"/><path d="M9.5 12.2 11.3 14l3.5-3.8"/></svg>
                </span>
                <div>
                  <h2>Yetkili Eğitici Girişi</h2>
                  <p>Google veya kurumsal e-postanızla oturum açın</p>
                </div>
              </div>

              <button class="lp-google-btn" id="lp-google-btn" type="button">
                ${GOOGLE_SVG}
                <span id="lp-google-lbl">Google ile Giriş Yap</span>
              </button>

              <div class="lp-divider" aria-hidden="true"><span>veya e-posta ve şifre ile</span></div>

              <form class="lp-form" id="lp-login-form" novalidate>
                <div class="lp-field">
                  <label for="lp-email">E-posta adresi</label>
                  <div class="lp-input-box">
                    <svg class="lp-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2.5" y="4.5" width="15" height="11" rx="2"/><path d="m3.5 6 6.5 4.8L16.5 6"/></svg>
                    <input id="lp-email" type="email" autocomplete="username" placeholder="akademisyen@kurum.edu.tr" required>
                  </div>
                </div>

                <div class="lp-field">
                  <div class="lp-field-top">
                    <label for="lp-pass">Şifre</label>
                    <button type="button" class="lp-link-btn" id="lp-reset-btn">Şifremi unuttum</button>
                  </div>
                  <div class="lp-input-box">
                    <svg class="lp-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="4" y="9" width="12" height="8" rx="2"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9"/></svg>
                    <input id="lp-pass" type="password" autocomplete="current-password" placeholder="••••••••" required>
                    <button type="button" class="lp-eye" id="lp-eye" aria-label="Şifreyi göster">
                      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2.2 10s2.8-5 7.8-5 7.8 5 7.8 5-2.8 5-7.8 5-7.8-5-7.8-5z"/><circle cx="10" cy="10" r="2.3"/></svg>
                    </button>
                  </div>
                </div>

                <p class="lp-msg is-err" id="lp-err" ${errMsg ? '' : 'hidden'}>${esc(errMsg)}</p>
                <p class="lp-msg is-ok" id="lp-ok" ${okMsg ? '' : 'hidden'}>${esc(okMsg)}</p>

                <button class="lp-submit" id="lp-submit" type="submit">
                  <span id="lp-submit-lbl">Giriş Yap</span>
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8h9M9 4.5 12.5 8 9 11.5"/></svg>
                </button>
              </form>

              <div class="lp-gov">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="4.5" y="9" width="11" height="7.5" rx="1.8"/><path d="M7.2 9V6.8a2.8 2.8 0 0 1 5.6 0V9"/></svg>
                <div><strong>Açık kayıt kapalıdır.</strong> Yeni kullanıcı hesapları yalnızca süper yönetici (<code>${esc(sa)}</code>) tarafından tanımlanır.</div>
              </div>

              ${noBackend ? `<form class="auth-api-form" id="auth-api-form">
                <label for="auth-api-in">Arka uç (Cloud Run) sunucu adresi</label>
                <div class="auth-api-row">
                  <input id="auth-api-in" type="url" placeholder="https://anamnez-analiz-xxxx.run.app" value="${esc(getApiBase())}" required>
                  <button class="btn primary sm" type="submit">Bağlan</button>
                </div>
              </form>` : ''}
            </div>
          </div>
        </section>

        <footer class="lp-foot">
          <span>Anamnez Analiz · Klinik İletişim Değerlendirme Platformu</span>
          <a href="/">← ahmetaltun.cumhuriyet.edu.tr</a>
        </footer>
      </div>`;
    gate.hidden = false;

    const emailIn = $('#lp-email', gate);
    const passIn = $('#lp-pass', gate);
    const errEl = $('#lp-err', gate);
    const okEl = $('#lp-ok', gate);
    const btn = $('#lp-submit', gate);
    const btnLbl = $('#lp-submit-lbl', gate);
    const gBtn = $('#lp-google-btn', gate);
    const gLbl = $('#lp-google-lbl', gate);
    const setErr = (m) => { errEl.textContent = m || ''; errEl.hidden = !m; if (m) okEl.hidden = true; };
    const setOk = (m) => { okEl.textContent = m || ''; okEl.hidden = !m; if (m) errEl.hidden = true; };

    async function completeFirebaseLogin(fb, token) {
      setToken(token);
      const r = await fetch(apiUrl('/auth/firebase'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ idToken: token }),
      });
      if (!r.ok) {
        let detail = 'Erişim yetkiniz doğrulanamadı.';
        try { detail = (await r.json()).detail || detail; } catch {}
        setToken('');
        await fb.signOut();
        throw new Error(detail);
      }
      state.auth = await api('/api/auth/me');
      renderAuthChrome(state.auth);
      hideAuthGate();
      loadSystem();
      api('/api/isler').then((j) => { state.jobs = j; updateNavCount(); }).catch(() => {});
      render();
    }

    gBtn?.addEventListener('click', async () => {
      setErr('');
      gBtn.disabled = true;
      btn.disabled = true;
      gLbl.textContent = 'Google ile doğrulanıyor…';
      try {
        const fb = await waitForFirebase();
        if (!fb.enabled) throw new Error('Firebase kimlik doğrulaması yüklenemedi.');
        const { token } = await fb.signInWithGoogle();
        await completeFirebaseLogin(fb, token);
      } catch (err) {
        setErr(err.message || 'Google ile giriş yapılamadı.');
        gBtn.disabled = false;
        btn.disabled = false;
        gLbl.textContent = 'Google ile Giriş Yap';
      }
    });

    $('#lp-eye', gate)?.addEventListener('click', () => {
      const show = passIn.type === 'password';
      passIn.type = show ? 'text' : 'password';
    });

    $('#lp-reset-btn', gate)?.addEventListener('click', async () => {
      const em = emailIn.value.trim();
      if (!em) { setErr('Şifre sıfırlama bağlantısı göndermek için önce e-posta adresinizi yazın.'); emailIn.focus(); return; }
      setErr('');
      try {
        const fb = await waitForFirebase();
        if (!fb.enabled) throw new Error('Firebase bağlantısı hazır değil.');
        await fb.sendReset(em);
        setOk(`Şifre belirleme / sıfırlama bağlantısı ${em} adresine gönderildi. Gelen kutunuzu ve spam klasörünü kontrol edin.`);
      } catch (e) { setErr(e.message); }
    });

    $('#lp-login-form', gate)?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const em = emailIn.value.trim();
      const pw = passIn.value;
      if (!em || !pw) { setErr('Lütfen e-posta adresinizi ve şifrenizi girin.'); return; }
      setErr('');
      btn.disabled = true;
      if (gBtn) gBtn.disabled = true;
      btnLbl.textContent = 'Doğrulanıyor…';
      try {
        const fb = await waitForFirebase();
        if (!fb.enabled) throw new Error('Firebase kimlik doğrulaması yüklenemedi.');
        const { token } = await fb.signIn(em, pw);
        await completeFirebaseLogin(fb, token);
      } catch (err) {
        setErr(err.message || 'Giriş yapılamadı.');
        btn.disabled = false;
        if (gBtn) gBtn.disabled = false;
        btnLbl.textContent = 'Giriş Yap';
      }
    });

    $('#auth-api-form', gate)?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = $('#auth-api-in', gate).value.trim().replace(/\/+$/, '');
      if (val) { try { sessionStorage.setItem('anamnez_api_base', val); } catch {} location.reload(); }
    });
  }

  function hideAuthGate() {
    const gate = $('#auth-gate');
    if (gate) { gate.hidden = true; gate.innerHTML = ''; }
  }

  function renderAuthChrome(info) {
    const navUsers = $('#nav-users');
    const chip = $('#auth-user');
    const pText = $('#privacy-text');
    const isSuper = info?.user?.rol === 'superadmin';
    if (navUsers) navUsers.hidden = !isSuper;
    if (pText && (info?.auth_enabled || getApiBase())) {
      pText.textContent = info?.auth_enabled ? 'Yetkili oturum aktif' : 'Uzak analiz sunucusu';
    }
    if (!chip) return;
    if (!info?.auth_enabled || !info?.authenticated || !info.user) {
      chip.hidden = true; chip.innerHTML = ''; return;
    }
    const u = info.user;
    const init = (u.ad || u.email || '?').trim().slice(0, 1).toUpperCase();
    chip.innerHTML = `
      ${u.resim ? `<img class="user-avatar" src="${esc(u.resim)}" alt="" referrerpolicy="no-referrer">` : `<span class="user-avatar">${esc(init)}</span>`}
      <span class="user-meta"><b title="${esc(u.email)}">${esc(u.ad || u.email)}</b><span>${esc(ROLE_TR[u.rol] || u.rol)}</span></span>
      <button class="btn ghost sm" id="btn-logout" type="button">Çıkış</button>`;
    chip.hidden = false;
    $('#btn-logout').addEventListener('click', async () => {
      try { const fb = await waitForFirebase(1000); if (fb.enabled) await fb.signOut(); } catch {}
      try { await api('/auth/logout', { method: 'POST' }); } catch {}
      setToken('');
      location.reload();
    });
  }

  async function renderUsers() {
    if (state.auth?.user?.rol !== 'superadmin') {
      view.innerHTML = '<div class="page-head"><div><h1 class="big">Yetkisiz alan</h1><p class="finding">Kullanıcı yönetimi yalnızca süper yönetici hesabına açıktır.</p></div></div>';
      return;
    }
    view.innerHTML = '<div class="page-head"><div><h1 class="big">Kullanıcılar</h1><p class="finding">Yükleniyor…</p></div></div>';
    let data;
    try { data = await api('/api/admin/users'); } catch (e) { $('.finding').textContent = `Kullanıcı listesi alınamadı: ${e.message}`; return; }
    const users = data.users || [];
    const activeN = users.filter((u) => u.aktif).length;
    const initPw = genPassword(12);
    view.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="big">Kullanıcı yönetimi</h1>
          <p class="finding"><span class="num">${users.length}</span> tanımlı hesap · <span class="num">${activeN}</span> aktif · Depolama: <code>${esc(data.kalici_depolama)}</code> · Giriş: <code>Firebase E-posta</code></p>
        </div>
      </div>
      <div class="users-grid">
        <section class="users-card">
          <h2>Yeni yetkili kullanıcı tanımla</h2>
          <form class="u-form" id="u-add-form">
            <label class="u-field"><span>E-posta adresi</span>
              <input id="u-email" type="email" required placeholder="akademisyen@kurum.edu.tr" autocomplete="off">
            </label>
            <label class="u-field"><span>Ad soyad</span>
              <input id="u-name" type="text" placeholder="Dr. Ayşe Yılmaz" maxlength="120">
            </label>
            <label class="u-field"><span>Başlangıç şifresi (Google ile girecekse boş bırakabilirsiniz)</span>
              <div class="u-pw-row">
                <input id="u-pass" type="text" minlength="6" value="${esc(initPw)}" placeholder="Boş = yalnız Google girişi" autocomplete="new-password">
                <button class="btn sm" type="button" id="u-gen-pw">Üret</button>
              </div>
            </label>
            <label class="u-field"><span>Yetki rolü</span>
              <select id="u-role">
                <option value="egitici">Eğitici (analiz, puanlama ve onay)</option>
                <option value="izleyici">İzleyici (yalnızca görüntüleme)</option>
              </select>
            </label>
            <label class="u-field"><span>Kurum / Not (isteğe bağlı)</span>
              <input id="u-note" type="text" placeholder="Ör. Atatürk Üniv. Tıp Eğitimi" maxlength="240">
            </label>
            <button class="btn primary" type="submit">${ICON.plus}Kullanıcıyı oluştur</button>
            <p class="meta" id="u-msg" aria-live="polite"></p>
            <div class="u-cred-box" id="u-cred" hidden></div>
          </form>
        </section>
        <section class="users-card">
          <h2>Yetkili hesaplar</h2>
          <ul class="u-list">${users.map((u) => `
            <li class="u-row ${u.aktif ? '' : 'is-off'}">
              <div class="u-info">
                <b>${esc(u.ad || u.email)} ${u.sabit ? '<span class="pill pos">Süper Yönetici</span>' : `<span class="pill ${u.aktif ? 'pos' : 'neg'}">${u.aktif ? 'Aktif' : 'Pasif'}</span>`}</b>
                <span class="mono">${esc(u.email)}</span>
                <span class="meta">${u.not ? `${esc(u.not)} · ` : ''}${u.son_giris ? `Son giriş: ${esc(when(u.son_giris))}` : 'Henüz giriş yapmadı'}</span>
              </div>
              <div class="u-acts">
                ${u.sabit ? '<span class="meta">Sabit yönetici</span>' : `
                  <select data-urole="${esc(u.email)}" aria-label="Rol">
                    <option value="egitici" ${u.rol === 'egitici' ? 'selected' : ''}>Eğitici</option>
                    <option value="izleyici" ${u.rol === 'izleyici' ? 'selected' : ''}>İzleyici</option>
                  </select>
                  <button class="btn sm" type="button" data-ureset="${esc(u.email)}">Şifre sıfırla</button>
                  <button class="btn sm" type="button" data-utoggle="${esc(u.email)}" data-aktif="${u.aktif ? '1' : '0'}">${u.aktif ? 'Pasifleştir' : 'Etkinleştir'}</button>
                  <button class="btn ghost sm" type="button" data-udel="${esc(u.email)}">Sil</button>
                `}
              </div>
            </li>`).join('')}
          </ul>
        </section>
      </div>`;

    $('#u-gen-pw')?.addEventListener('click', () => { $('#u-pass').value = genPassword(12); });

    $('#u-add-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = $('#u-msg');
      const credBox = $('#u-cred');
      const email = $('#u-email').value.trim();
      const ad = $('#u-name').value.trim();
      const pass = $('#u-pass').value;
      const rol = $('#u-role').value;
      const not = $('#u-note').value.trim();
      credBox.hidden = true;
      msg.classList.remove('neg-text');
      msg.textContent = 'Yetki kaydı ve Firebase hesabı oluşturuluyor…';
      try {
        await api('/api/admin/users', { method: 'POST', body: { email, ad, rol, not, aktif: true } });
        const fb = await waitForFirebase();
        let fbRes = { created: false, alreadyExists: false, googleOnly: !pass.trim() };
        if (fb.enabled && pass.trim()) {
          fbRes = await fb.provisionUser(email, pass.trim(), ad);
        }
        await renderUsers();
        const box = $('#u-cred');
        if (box) {
          if (fbRes.googleOnly) {
            box.innerHTML = `<strong>${esc(email)} yetkilendirildi.</strong>
              <span>Kullanıcı bu Google hesabıyla doğrudan "Google ile Giriş Yap" düğmesinden oturum açabilir.</span>`;
            box.hidden = false;
          } else if (fbRes.created) {
            box.innerHTML = `<strong>Kullanıcı oluşturuldu ve yetkilendirildi.</strong>
              <span>E-posta: <code>${esc(email)}</code> · Şifre: <code>${esc(pass)}</code></span>
              <button class="btn sm" type="button" id="u-copy-cred">Bilgileri kopyala</button>`;
            box.hidden = false;
            $('#u-copy-cred')?.addEventListener('click', () => {
              navigator.clipboard?.writeText(`Anamnez Analiz Giriş Bilgileri\nAdres: ${location.origin}${location.pathname}\nE-posta: ${email}\nŞifre: ${pass}`);
              $('#u-copy-cred').textContent = 'Kopyalandı';
            });
          } else if (fbRes.alreadyExists) {
            box.innerHTML = `<strong>${esc(email)} yetkilendirildi.</strong>
              <span>Bu e-posta Firebase'de zaten kayıtlı olduğundan mevcut şifresiyle giriş yapabilir; gerekirse yanındaki "Şifre sıfırla" düğmesini kullanabilirsiniz.</span>`;
            box.hidden = false;
          }
        }
      } catch (err) { msg.classList.add('neg-text'); msg.textContent = err.message; }
    });

    $$('[data-urole]').forEach((sel) => sel.addEventListener('change', async () => {
      try { await api(`/api/admin/users/${encodeURIComponent(sel.dataset.urole)}`, { method: 'PATCH', body: { rol: sel.value } }); renderUsers(); }
      catch (err) { alert(err.message); }
    }));
    $$('[data-ureset]').forEach((btn) => btn.addEventListener('click', async () => {
      const em = btn.dataset.ureset;
      btn.disabled = true;
      try {
        const fb = await waitForFirebase();
        if (!fb.enabled) throw new Error('Firebase hazır değil.');
        await fb.sendReset(em);
        btn.textContent = 'Gönderildi';
      } catch (err) {
        alert(err.message);
        btn.disabled = false;
      }
    }));
    $$('[data-utoggle]').forEach((btn) => btn.addEventListener('click', async () => {
      const nextAktif = btn.dataset.aktif !== '1';
      try { await api(`/api/admin/users/${encodeURIComponent(btn.dataset.utoggle)}`, { method: 'PATCH', body: { aktif: nextAktif } }); renderUsers(); }
      catch (err) { alert(err.message); }
    }));
    $$('[data-udel]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!arm(btn, 'Silinsin mi?')) return;
      try { await api(`/api/admin/users/${encodeURIComponent(btn.dataset.udel)}`, { method: 'DELETE' }); renderUsers(); }
      catch (err) { alert(err.message); }
    }));
  }

  async function bootstrap() {
    if (DEMO) { loadSystem(); render(); return; }
    if (new URLSearchParams(location.search).get('landing') === '1') {
      showAuthGate({ auth_enabled: true, authenticated: false, superadmin: SUPERADMIN_DEFAULT });
      return;
    }
    // Oturum belirteci henüz yoksa boş uygulama kabuğu yerine anında landing + giriş ekranını göster
    if (!getToken()) {
      showAuthGate({ auth_enabled: true, authenticated: false, superadmin: SUPERADMIN_DEFAULT });
    }
    const fb = await waitForFirebase();
    if (fb.enabled) {
      const initial = await fb.ready;
      if (initial && initial.token) setToken(initial.token);
      fb.onToken((tok) => { setToken(tok || ''); });
    }
    try {
      state.auth = await api('/api/auth/me');
    } catch {
      state.auth = null;
      showAuthGate(null, 'Analiz sunucusuna ulaşılamadı. Bağlantınızı kontrol edin.');
      return;
    }
    renderAuthChrome(state.auth);
    if (state.auth.auth_enabled && !state.auth.authenticated) {
      let msg = '';
      if (state.auth.denied_email) {
        msg = `${state.auth.denied_email} hesabı yetkili kullanıcı listesinde bulunmuyor. Erişim için süper yönetici (${state.auth.superadmin}) tarafından tanımlanmanız gerekir.`;
        setToken('');
        if (fb.enabled) await fb.signOut();
      }
      if (msg || $('#auth-gate').hidden) showAuthGate(state.auth, msg);
      return;
    }
    hideAuthGate();
    loadSystem();
    api('/api/isler').then((j) => { state.jobs = j; updateNavCount(); }).catch(() => {});
    render();
  }

  // ------------------------------------------------------------------ başlat
  bootstrap();
})();
