// Aile eğitim portalı: hareket (Motion), ikonlar (Lucide), sakin mod ve sayfa akışları.
const root = document.documentElement;
const $ = (sel, scope = document) => [...scope.querySelectorAll(sel)];
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* özel pencere */ } },
};
const api = async (url, method = 'POST', body = {}) => {
  const res = await fetch(url, {
    method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(data.error || 'Bir sorun oluştu.');
  return data;
};

// ---------- ikonlar
const icons = () => window.lucide && window.lucide.createIcons({ attrs: { class: 'i', 'aria-hidden': 'true' } });
icons();

// ---------- sakin mod (animasyonları kapatır)
const calmBtn = $('#calmToggle')[0];
const setCalm = (on, persist) => {
  root.dataset.calm = on ? '1' : '0';
  if (calmBtn) { calmBtn.setAttribute('aria-pressed', String(on)); calmBtn.querySelector('span').textContent = on ? 'Sakin mod açık' : 'Sakin mod'; }
  if (persist) store.set('calm', on ? '1' : '0');
};
setCalm(root.dataset.calm === '1', false);
calmBtn?.addEventListener('click', () => { const on = root.dataset.calm !== '1'; setCalm(on, true); location.reload(); });

// ---------- hareket
let motion = null;
async function initMotion() {
  if (root.dataset.calm === '1') return;
  try { motion = await import('https://cdn.jsdelivr.net/npm/motion@11.11.17/+esm'); } catch { return; }
  const { animate, inView, scroll } = motion;
  root.classList.add('motion-ready');
  const ease = [0.22, 1, 0.36, 1];

  $('[data-stagger]').forEach((group) => $('.reveal', group).forEach((el, i) => { el.dataset.delay = String(i * 0.09); }));
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      revealIO.unobserve(el);
      el.classList.add('is-revealed');
      el.style.opacity = '1';
    });
  }, { rootMargin: '0px 0px 80px 0px' });
  $('.reveal').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight) {
      el.classList.add('is-revealed');
      el.style.opacity = '1';
    } else {
      revealIO.observe(el);
    }
  });

  const bar = $('.scroll-bar')[0];
  if (bar) scroll(animate(bar, { scaleX: [0, 1] }, { ease: 'linear' }));

  // grafikler, illüstrasyonlar, hareketli grafikler ve adım listeleri sahneye girince oynar
  const vizIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      vizIO.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px 40px 0px' });
  $('[data-viz]').forEach((el) => vizIO.observe(el));

  $('[data-parallax]').forEach((el) => scroll(animate(el, { y: [0, Number(el.dataset.parallax)] }, { ease: 'linear' }), { target: el.parentElement, offset: ['start end', 'end start'] }));

  $('[data-road]').forEach((p) => { p.style.strokeDasharray = '1'; animate(p, { strokeDashoffset: [1, 0] }, { duration: 2.2, delay: 0.3, ease }); });

  $('[data-rail]').forEach((rail) => {
    const draw = $('.draw', rail)[0];
    scroll(animate(draw, { scaleY: [0, 1] }, { ease: 'linear' }), { target: rail.parentElement, offset: ['start 70%', 'end 60%'] });
  });

  $('[data-ring]').forEach((c) => {
    const full = Number(c.getAttribute('stroke-dasharray'));
    const target = Number(c.dataset.ring);
    inView(c, () => { animate(c, { strokeDashoffset: [full, target] }, { duration: 1.3, ease }); });
  });
  $('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count);
    inView(el, () => { animate(0, end, { duration: 1.3, ease, onUpdate: (v) => { el.textContent = Math.round(v) + (el.dataset.suffix || ''); } }); });
  });
}
initMotion();

// ---------- kutlama
function celebrate() {
  if (!motion || root.dataset.calm === '1') return;
  const layer = document.createElement('div');
  layer.className = 'celebrate';
  document.body.appendChild(layer);
  const colors = ['#e8894a', '#1d5a55', '#2f7d75', '#d3e3cf', '#fbe3cd', '#c2564b'];
  for (let i = 0; i < 36; i++) {
    const bit = document.createElement('i');
    bit.style.background = colors[i % colors.length];
    bit.style.left = 40 + Math.random() * 20 + '%';
    bit.style.top = '60%';
    layer.appendChild(bit);
    motion.animate(bit, {
      x: [0, (Math.random() - 0.5) * 520], y: [0, -180 - Math.random() * 220, 420],
      rotate: [0, Math.random() * 720], opacity: [1, 1, 0],
    }, { duration: 1.6 + Math.random() * 0.6, ease: 'easeOut' });
  }
  setTimeout(() => layer.remove(), 2600);
}

// ---------- tarama sonucu devri, giriş, aile kodu, Google
const authLib = () => import('/projeler/autilearn/static/auth.js?v=20261207d');
const readScreen = () => { try { return JSON.parse(sessionStorage.getItem('screenResult') || 'null'); } catch { return null; } };
const clearScreen = () => { try { sessionStorage.removeItem('screenResult'); } catch { /* özel pencere */ } };
const BAND_LABEL = { 'düşük': 'Düşük', 'orta': 'Orta', 'yüksek': 'Yüksek' };
const pending = readScreen();
const say = (el, text, bad) => { if (el) { el.textContent = text; el.className = 'msg' + (bad ? ' err' : ''); } };

$('#logout')[0]?.addEventListener('click', async () => { await api('/api/learn/logout'); location.href = '/projeler/autilearn/learn/'; });
$('#familyLogout')[0]?.addEventListener('click', async () => { await api('/api/learn/logout'); location.href = '/projeler/autilearn/learn/'; });

// Google düğmeleri her zaman görünür; yapılandırma yoksa tıklayınca nasıl açılacağını söyler (bkz. /account)
async function withGoogle(button, msgEl, work) {
  button.disabled = true; say(msgEl, '');
  try { const { googleIdToken } = await authLib(); await work(await googleIdToken()); }
  catch (e) { say(msgEl, e.message, true); button.disabled = false; }
}
const msgOf = (name) => $(`[data-msg="${name}"]`)[0];

// Delegated click handlers so buttons hydrated by standalone-runtime.js (e.g. /account/, /learn/path/) always work.
document.addEventListener('click', (ev) => {
  const bLink = ev.target.closest?.('[data-google-link]');
  if (bLink) {
    withGoogle(bLink, msgOf('family') || $('#accountMsg')[0], async (id_token) => {
      const { postJSON } = await authLib(); await postJSON('/api/learn/link-google', { id_token }); location.reload();
    });
    return;
  }
  const bUnlink = ev.target.closest?.('[data-google-unlink]');
  if (bUnlink) {
    (async () => {
      const { postJSON } = await authLib();
      try { await postJSON('/api/learn/unlink-google'); location.reload(); } catch (e) { say($('#accountMsg')[0], e.message, true); }
    })();
    return;
  }
  const bFam = ev.target.closest?.('[data-google-family]');
  if (bFam) {
    withGoogle(bFam, msgOf('family'), async (id_token) => {
      const { postJSON } = await authLib(); await postJSON('/api/learn/login-google', { id_token, handoff: pending?.handoff }); clearScreen(); location.href = '/projeler/autilearn/learn/';
    });
    return;
  }
  const bAll = ev.target.closest?.('[data-google-all]');
  if (bAll) {
    withGoogle(bAll, msgOf('google'), async (id_token) => {
      const { postJSON } = await authLib(); const out = await postJSON('/api/auth/google', { id_token, handoff: pending?.handoff });
      clearScreen();
      if (out.new_code) { try { sessionStorage.setItem('newCode', out.new_code); } catch { /* özel pencere */ } }
      location.href = (window.__AUTILEARN_URL ? window.__AUTILEARN_URL(out.redirect || '/learn') : '/projeler/autilearn/learn/');
    });
    return;
  }
  const bReq = ev.target.closest?.('[data-request-expert]');
  if (bReq) {
    (async () => {
      try { await api('/api/auth/request-expert', 'POST', {}); location.reload(); } catch (e) { say($('[data-msg="staff"]')[0], e.message, true); }
    })();
    return;
  }
  const bStaff = ev.target.closest?.('[data-google-staff]');
  if (bStaff) {
    withGoogle(bStaff, msgOf('staff'), async (id_token) => {
      const { postJSON } = await authLib(); await postJSON('/api/auth/staff-login', { id_token }); location.reload();
    });
    return;
  }
  const bStaffOut = ev.target.closest?.('[data-staff-logout]');
  if (bStaffOut) {
    (async () => {
      const { postJSON } = await authLib(); await postJSON('/api/auth/staff-logout'); location.reload();
    })();
    return;
  }
  const bSw = ev.target.closest?.('[data-switch]');
  if (bSw) {
    (async () => {
      try { await api('/api/learn/switch', 'POST', { family_id: bSw.dataset.switch }); location.href = '/projeler/autilearn/learn/'; }
      catch (e) { alert(e.message); }
    })();
    return;
  }
  const bAdd = ev.target.closest?.('[data-add-child]');
  if (bAdd) {
    (async () => {
      try { await addChild(null); } catch (e) { alert(e.message); }
    })();
    return;
  }
  const bChildGo = ev.target.closest?.('#childGo');
  if (bChildGo) { location.href = '/projeler/autilearn/learn/profile/'; return; }
  const bChildPrint = ev.target.closest?.('#childPrint');
  if (bChildPrint) { window.print(); return; }
  const bChildCopy = ev.target.closest?.('#childCopy');
  if (bChildCopy) {
    navigator.clipboard.writeText($('#childCode')[0]?.textContent || '').then(() => {
      const sp = bChildCopy.querySelector('span'); if (sp) sp.textContent = 'Kopyalandı';
    }).catch(() => {});
  }
});

$('#codeForm')[0]?.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  try { await api('/api/learn/login', 'POST', { code: $('#codeIn')[0].value, handoff: pending?.handoff }); clearScreen(); location.href = '/projeler/autilearn/learn/'; }
  catch (e) { say($('#codeMsg')[0], e.message, true); }
});
// ilk Google girişinde otomatik açılan çocuğun yedek kodu (bir kez gösterilir)
{
  const banner = $('#newCodeBanner')[0]; let code = null;
  try { code = sessionStorage.getItem('newCode'); } catch { /* özel pencere */ }
  if (banner && code) {
    $('#newCodeValue')[0].textContent = code; banner.hidden = false;
    $('#newCodeClose')[0].addEventListener('click', () => { banner.hidden = true; try { sessionStorage.removeItem('newCode'); } catch { /* yoksay */ } });
  }
}

async function addChild(handoff) {
  const out = await api('/api/learn/children', 'POST', handoff ? { handoff } : {});
  if (handoff) clearScreen();
  const dlg = $('#childDialog')[0];
  if ($('#childCode')[0]) $('#childCode')[0].textContent = out.code;
  if ($('#childMsg')[0]) $('#childMsg')[0].textContent = '';
  const sw = $('#kidSwitcher')[0]; if (sw) sw.open = false;
  if (dlg) {
    dlg.showModal();
    dlg.addEventListener('cancel', () => { location.href = '/projeler/autilearn/learn/profile/'; }, { once: true });
  } else {
    location.href = '/projeler/autilearn/learn/profile/';
  }
  return out;
}

// uzman paylaşım kodu ve araştırma izni (yol haritası sayfası)
$('#claimForm')[0]?.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const out = $('#claimMsg')[0];
  try { await api('/api/learn/claim', 'POST', { code: $('#claimCode')[0].value, consent: $('#claimConsent')[0].checked }); location.reload(); }
  catch (e) { say(out, e.message, true); }
});
$('#researchConsent')[0]?.addEventListener('change', async (ev) => {
  const out = $('#researchMsg')[0];
  try { await api('/api/learn/consent', 'POST', { research: ev.target.checked }); say(out, ev.target.checked ? 'Teşekkürler. İznizi istediğiniz an kapatabilirsiniz.' : 'İzniniz kapatıldı.'); }
  catch (e) { ev.target.checked = !ev.target.checked; say(out, e.message, true); }
});

const createBtn = $('#createFamily')[0];
const result = $('#codeResult')[0], loginCard = $('#loginCard')[0], hubMsg = $('#createMsg')[0];
if (result) {
  const showCode = (code) => {
    $('#codeValue')[0].textContent = code; result.hidden = false; if (loginCard) loginCard.hidden = true;
    result.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  async function createFamily() {
    const { code } = await api('/api/learn/family', 'POST', pending?.handoff ? { handoff: pending.handoff } : {});
    if (pending?.handoff) clearScreen();
    showCode(code);
  }
  createBtn?.addEventListener('click', async () => {
    createBtn.disabled = true;
    try { await createFamily(); } catch (e) { say(hubMsg, e.message, true); createBtn.disabled = false; }
  });
  const box = $('#handoff')[0];
  if (box && pending?.handoff) {
    $('#handoffText')[0].textContent = ` · ${pending.aq10_score}/10 işaret · ${BAND_LABEL[pending.band] || ''} düzey`;
    box.hidden = false;
    const add = $('#handoffAdd')[0], signedIn = Boolean($('.journey')[0]);
    const addNew = $('#handoffNew')[0];
    addNew?.addEventListener('click', async () => {
      addNew.disabled = true;
      try { await addChild(pending.handoff); } catch (e) { say(hubMsg, e.message, true); addNew.disabled = false; }
    });
    add.addEventListener('click', async () => {
      add.disabled = true;
      try {
        if (signedIn) { await api('/api/learn/screening', 'POST', { token: pending.handoff }); clearScreen(); location.reload(); }
        else await createFamily();
      } catch (e) { say(hubMsg, e.message, true); add.disabled = false; }
    });
  }
  $('#copyCode')[0]?.addEventListener('click', async (ev) => {
    try { await navigator.clipboard.writeText($('#codeValue')[0].textContent); ev.currentTarget.querySelector('span').textContent = 'Kopyalandı'; } catch { /* panoya erişilemedi */ }
  });
  $('#printCode')[0]?.addEventListener('click', () => window.print());
  const saved = $('#savedCode')[0], go = $('#goProfile')[0];
  saved?.addEventListener('change', () => { go.disabled = !saved.checked; });
  go?.addEventListener('click', () => { location.href = '/projeler/autilearn/learn/profile/'; });
  $('#showLogin')[0]?.addEventListener('click', () => { loginCard.hidden = false; $('#loginCode')[0].focus(); loginCard.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  $('#loginForm')[0]?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = $('#loginMsg')[0];
    try { await api('/api/learn/login', 'POST', { code: $('#loginCode')[0].value, handoff: pending?.handoff }); clearScreen(); location.href = '/projeler/autilearn/learn/'; }
    catch (e) { say(err, e.message, true); }
  });
  $('#googleLogin')[0]?.addEventListener('click', () => withGoogle($('#googleLogin')[0], $('#loginMsg')[0], async (id_token) => {
    const { postJSON } = await authLib(); await postJSON('/api/learn/login-google', { id_token, handoff: pending?.handoff }); clearScreen(); location.href = '/projeler/autilearn/learn/';
  }));
}

// ---------- gelişim profili sihirbazı
const wiz = $('#wizard')[0];
if (wiz) {
  const steps = $('.wiz-step', wiz), bar = $('#wizBar')[0], label = $('#wizLabel')[0], err = $('#wizMsg')[0];
  let at = 0;
  const show = (i) => {
    at = i; steps.forEach((s, k) => s.classList.toggle('on', k === i));
    bar.style.width = ((i + 1) / steps.length) * 100 + '%';
    label.textContent = `${i + 1} / ${steps.length}`;
    $('#wizBack')[0].style.visibility = i === 0 ? 'hidden' : 'visible';
    $('#wizNext')[0].hidden = i === steps.length - 1; $('#wizSend')[0].hidden = i !== steps.length - 1;
    err.textContent = ''; steps[i].scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (motion && root.dataset.calm !== '1') motion.animate(steps[i], { opacity: [0, 1], transform: ['translateY(18px)', 'translateY(0px)'] }, { duration: 0.5 });
  };
  const complete = (step) => $('.q', step).every((q) => $('input:checked', q).length) && (step.dataset.step !== 'age' || $('input[name=age]:checked', step).length);
  $('#wizNext')[0].addEventListener('click', () => { if (!complete(steps[at])) { err.textContent = 'Devam etmeden önce tüm soruları yanıtlayın.'; err.className = 'msg err'; return; } show(at + 1); });
  $('#wizBack')[0].addEventListener('click', () => show(at - 1));
  $('#wizSend')[0].addEventListener('click', async () => {
    const answers = Array.from({ length: Number(wiz.dataset.items) }, (_, i) => Number($(`input[name=q${i}]:checked`, wiz)[0]?.value));
    const age = $('input[name=age]:checked', wiz)[0]?.value;
    const declared = $('input[name=declared]:checked', wiz)[0]?.value;
    if (!age || answers.some(Number.isNaN)) { err.textContent = 'Eksik yanıt var.'; err.className = 'msg err'; return; }
    try { await api('/api/learn/profile', 'POST', { age_band: age, answers, declared_level: declared || null }); location.href = '/projeler/autilearn/learn/path/'; }
    catch (e) { err.textContent = e.message; err.className = 'msg err'; }
  });
  show(0);
}

// ---------- ders: tamamla + kontrol listesi
const doneBtn = $('#doneBtn')[0];
if (doneBtn) {
  const id = doneBtn.dataset.lesson;
  const paint = (done) => { doneBtn.dataset.done = done ? '1' : '0'; doneBtn.querySelector('span').textContent = done ? 'Tamamlandı — geri al' : 'Dersi tamamladım'; doneBtn.className = 'btn ' + (done ? 'btn-ghost' : 'btn-primary'); };
  paint(doneBtn.dataset.done === '1');
  doneBtn.addEventListener('click', async () => {
    const next = doneBtn.dataset.done !== '1';
    try {
      const out = await api('/api/learn/progress', 'POST', { lesson_id: id, done: next });
      paint(next); if (next) celebrate();
      const side = $('#sideProgress')[0]; if (side) { side.textContent = `${out.done} / ${out.total} ders`; $('#sideBar')[0].style.width = (out.total ? (out.done / out.total) * 100 : 0) + '%'; }
    } catch (e) { alert(e.message); }
  });
  $('.checklist input').forEach((box, i) => {
    const key = `chk:${id}:${i}`; box.checked = store.get(key) === '1';
    box.addEventListener('change', () => store.set(key, box.checked ? '1' : '0'));
  });
}

// ---------- verilerimi sil
const dlg = $('#deleteDialog')[0];
if (dlg) {
  $('#openDelete')[0].addEventListener('click', () => dlg.showModal());
  $('#cancelDelete')[0].addEventListener('click', () => dlg.close());
  $('#confirmDelete')[0].addEventListener('click', async () => { await api('/api/learn/family', 'DELETE'); location.href = '/projeler/autilearn/learn/'; });
}
