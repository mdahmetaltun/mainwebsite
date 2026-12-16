// Sesli dinleme: tarayıcının kendi konuşma sentezi (speechSynthesis). Sunucuya hiçbir şey gönderilmez.
(() => {
  const synth = window.speechSynthesis;
  const root = document.querySelector('[data-tts-root]');
  if (!synth || !root || typeof SpeechSynthesisUtterance === 'undefined') return;

  const store = {
    get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* özel pencere */ } },
  };
  const SKIP = '[aria-hidden="true"], svg, script, style, button, .tts-bar, details:not([open]) > :not(summary), [data-tts-skip], .game-nojs, .game-again';
  const PICK = 'h1, h2, h3, h4, p, li, figcaption, caption, tr, summary, blockquote';

  // Okunacak öğeleri sırayla topla: başlıklar, paragraflar, listeler, alt yazılar, tablo satırları, kontrol listesi
  function collect() {
    const items = [];
    const picked = [...root.querySelectorAll(PICK)].filter((el) => !el.closest(SKIP) && !el.closest('.tts-bar'));
    for (const el of picked) {
      if (picked.some((o) => o !== el && el.contains(o) && o.tagName !== 'TR')) continue; // iç içe öğeyi iki kez okuma
      if (el.closest('tr') && el.tagName !== 'TR') continue;
      let text;
      if (el.tagName === 'TR') text = [...el.children].map((c) => c.textContent.trim()).filter(Boolean).join('. ');
      else text = el.textContent;
      text = text.replace(/\s+/g, ' ').trim();
      if (text.length > 1) items.push({ el, text });
    }
    return items;
  }

  // Uzun metni cümlelere böl (bazı tarayıcılar uzun konuşmayı ortada keser)
  function chunks(text) {
    const parts = text.match(/[^.!?…]+[.!?…]*\s*/g) || [text];
    const out = [];
    for (const p of parts) {
      let rest = p.trim();
      while (rest.length > 170) {
        let cut = rest.lastIndexOf(',', 170); if (cut < 60) cut = rest.lastIndexOf(' ', 170); if (cut < 1) cut = 170;
        out.push(rest.slice(0, cut + 1).trim()); rest = rest.slice(cut + 1).trim();
      }
      if (rest) out.push(rest);
    }
    return out;
  }

  const bar = document.createElement('div');
  bar.className = 'tts-bar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Sesli dinleme');
  bar.innerHTML = `
    <button type="button" class="chip tts-play" aria-label="Dinle"><span class="tts-ic">▶</span><span class="tts-label">Dinle</span></button>
    <button type="button" class="chip tts-stop" aria-label="Durdur" hidden>■ Durdur</button>
    <label class="tts-f">Hız <select class="tts-rate" aria-label="Konuşma hızı"><option value="0.8">Yavaş</option><option value="1">Normal</option><option value="1.2">Hızlı</option></select></label>
    <label class="tts-f">Ses <select class="tts-voice" aria-label="Ses"></select></label>`;
  const anchor = root.querySelector('.meta') || root.querySelector('h1') || root.firstElementChild;
  if (anchor && anchor.parentNode) anchor.after(bar); else root.prepend(bar);

  const playBtn = bar.querySelector('.tts-play'), stopBtn = bar.querySelector('.tts-stop');
  const rateSel = bar.querySelector('.tts-rate'), voiceSel = bar.querySelector('.tts-voice');
  rateSel.value = store.get('tts:rate', '1');

  const isEn = document.documentElement.lang === 'en';
  function fillVoices() {
    const all = synth.getVoices();
    const re = isEn ? /^en/i : /^tr/i;
    const pref = all.filter((v) => re.test(v.lang)), rest = all.filter((v) => !re.test(v.lang));
    const list = pref.length ? pref : rest;
    voiceSel.replaceChildren(...list.map((v) => { const o = document.createElement('option'); o.value = v.voiceURI; o.textContent = `${v.name} (${v.lang})`; return o; }));
    const saved = store.get(isEn ? 'tts:voice:en' : 'tts:voice', '');
    if (saved && list.some((v) => v.voiceURI === saved)) voiceSel.value = saved;
    if (!list.length) voiceSel.closest('label').hidden = true;
  }
  fillVoices();
  synth.addEventListener?.('voiceschanged', fillVoices);
  rateSel.addEventListener('change', () => { store.set('tts:rate', rateSel.value); if (state === 'playing') restartHere(); });
  voiceSel.addEventListener('change', () => { store.set(isEn ? 'tts:voice:en' : 'tts:voice', voiceSel.value); if (state === 'playing') restartHere(); });

  let items = [], idx = 0, state = 'idle', token = 0, current = null;
  const setUi = () => {
    playBtn.querySelector('.tts-ic').textContent = state === 'playing' ? '❚❚' : '▶';
    playBtn.querySelector('.tts-label').textContent = state === 'playing' ? 'Duraklat' : state === 'paused' ? 'Devam et' : 'Dinle';
    stopBtn.hidden = state === 'idle';
  };
  const mark = (el) => { current?.classList.remove('tts-on'); current = el; if (el) { el.classList.add('tts-on'); const r = el.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight - 80) el.scrollIntoView({ block: 'center', behavior: root.closest('[data-calm="1"]') || document.documentElement.dataset.calm === '1' ? 'auto' : 'smooth' }); } };

  function speakItem(i, my) {
    if (my !== token) return;
    if (i >= items.length) { finish(); return; }
    idx = i; mark(items[i].el);
    const parts = chunks(items[i].text);
    const voice = synth.getVoices().find((v) => v.voiceURI === voiceSel.value);
    const next = (k) => {
      if (my !== token) return;
      if (k >= parts.length) { speakItem(i + 1, my); return; }
      const u = new SpeechSynthesisUtterance(parts[k]);
      u.lang = voice?.lang || (isEn ? 'en-US' : 'tr-TR'); if (voice) u.voice = voice; u.rate = Number(rateSel.value) || 1;
      u.onend = () => next(k + 1); u.onerror = (e) => { if (e.error !== 'interrupted' && e.error !== 'canceled') finish(); };
      synth.speak(u);
    };
    next(0);
  }
  function start(from) { synth.cancel(); token += 1; items = collect(); if (!items.length) return; state = 'playing'; setUi(); speakItem(from, token); }
  function restartHere() { start(idx); }
  function finish() { token += 1; synth.cancel(); state = 'idle'; mark(null); setUi(); }

  playBtn.addEventListener('click', () => {
    if (state === 'idle') start(0);
    else if (state === 'playing') { synth.pause(); state = 'paused'; setUi(); }
    else { synth.resume(); state = 'playing'; setUi(); }
  });
  stopBtn.addEventListener('click', finish);
  // bir öğeye tıklayınca oradan okumaya başla (okuma sürerken)
  root.addEventListener('click', (ev) => {
    if (state === 'idle') return;
    const hit = items.findIndex((it) => it.el.contains(ev.target) && !ev.target.closest('a, button, input, label, select'));
    if (hit >= 0) start(hit);
  });
  addEventListener('pagehide', () => synth.cancel());
})();
