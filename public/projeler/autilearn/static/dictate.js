// Sesle yazdırma: tarayıcının konuşma tanıması (SpeechRecognition). Ses, tarayıcı sağlayıcısının
// (Chrome için Google, Safari için Apple) sunucularında yazıya çevrilir; bu yüzden açık onay şarttır.
(() => {
  const field = document.getElementById('history');
  if (!field) return;
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const max = Number(field.getAttribute('maxlength')) || 2000;

  const box = document.createElement('div');
  box.className = 'dictate';
  box.innerHTML = Recognition ? `
    <label class="dict-consent"><input type="checkbox" id="dictConsent"> <span><b>Sesle yazdırmayı kullanmak istiyorum.</b> Konuşmam, tarayıcımın sağlayıcısının sunucularında yazıya çevrilir. Çocuğun adını, kimlik, telefon ya da e-posta bilgisini <b>söylemeyeceğim</b>.</span></label>
    <div class="dict-row"><button type="button" id="dictBtn" class="dict-btn" disabled aria-pressed="false">🎤 Konuşarak yaz</button>
    <span id="dictState" class="hint" role="status" aria-live="polite"></span><span id="dictCount" class="hint dict-count"></span></div>
    <p class="hint dict-tip">Noktalama için “nokta”, “virgül”, “soru işareti”, “yeni satır” diyebilirsiniz. Kişisel veri içeren bölümler metne eklenmez.</p>` :
    `<p class="hint">Bu tarayıcı sesle yazdırmayı desteklemiyor (Chrome, Edge veya Safari deneyin). Metni elle yazabilirsiniz.</p>`;
  field.insertAdjacentElement('afterend', box);

  const count = box.querySelector('#dictCount');
  const updateCount = () => { if (count) count.textContent = `${field.value.length} / ${max}`; };
  field.addEventListener('input', updateCount); updateCount();
  if (!Recognition) return;

  const isEn = document.documentElement.lang === 'en';
  const consent = box.querySelector('#dictConsent'), btn = box.querySelector('#dictBtn'), state = box.querySelector('#dictState');
  const PII = [/[\w.+-]+@[\w-]+\.[\w.-]+/, /https?:\/\/|www\./i, /(?:\+?\d[\s().-]?){10,}/, /\b\d{11}\b/];
  const SPOKEN = isEn
    ? [[/\s*\b(new line|next line)\b\s*/gi, '\n'], [/\s*\bquestion mark\b/gi, '?'], [/\s*\bexclamation mark\b/gi, '!'],
       [/\s*\bcolon\b/gi, ':'], [/\s*\bcomma\b/gi, ','], [/\s*\bperiod\b/gi, '.']]
    : [[/\s*\b(yeni satır|alt satır)\b\s*/gi, '\n'], [/\s*\bsoru işareti\b/gi, '?'], [/\s*\bünlem işareti\b/gi, '!'],
       [/\s*\biki nokta\b/gi, ':'], [/\s*\bvirgül\b/gi, ','], [/\s*\bnokta\b/gi, '.']];
  const clean = (t) => SPOKEN.reduce((s, [re, to]) => s.replace(re, to), t).replace(/\s+([.,!?:])/g, '$1');

  let rec = null, listening = false;
  const say = (t) => { state.textContent = t; };
  consent.addEventListener('change', () => { btn.disabled = !consent.checked; if (!consent.checked && listening) stop(); });

  function append(text) {
    text = clean(text.trim());
    if (!text) return;
    if (PII.some((re) => re.test(text))) { say('Kişisel veri içeren bir bölüm eklenmedi. Lütfen bilgi vermeden anlatın.'); return; }
    const sep = !field.value || /[\s\n]$/.test(field.value) || /^[.,!?:\n]/.test(text) ? '' : ' ';
    const next = field.value + sep + text;
    field.value = next.slice(0, max);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    if (next.length >= max) { say(`${max} karakter sınırına ulaşıldı.`); stop(); }
  }

  function start() {
    rec = new Recognition();
    rec.lang = isEn ? 'en-US' : 'tr-TR'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) append(r[0].transcript); else interim += r[0].transcript;
      }
      if (listening && interim) say('Dinleniyor… ' + interim);
    };
    rec.onerror = (e) => {
      const map = { 'not-allowed': 'Mikrofon izni verilmedi.', 'service-not-allowed': 'Konuşma tanıma bu tarayıcıda kapalı.', 'no-speech': 'Ses algılanmadı.', 'network': 'Ağ hatası: konuşma tanıma servisine ulaşılamadı.' };
      say(map[e.error] || 'Konuşma tanıma durdu.'); if (e.error !== 'no-speech') stop();
    };
    rec.onend = () => { if (listening) { try { rec.start(); } catch { stop(); } } };  // tarayıcılar sessizlikte kendiliğinden durdurur
    try { rec.start(); } catch { return; }
    listening = true; btn.setAttribute('aria-pressed', 'true'); btn.textContent = '■ Durdur'; btn.classList.add('on'); say('Dinleniyor…');
  }
  function stop() {
    listening = false; try { rec && rec.stop(); } catch { /* yoksay */ }
    btn.setAttribute('aria-pressed', 'false'); btn.textContent = isEn ? '🎤 Dictate' : '🎤 Konuşarak yaz'; btn.classList.remove('on'); if (/Dinleniyor|Listening/.test(state.textContent)) say('');
  }
  btn.addEventListener('click', () => (listening ? stop() : start()));
  addEventListener('pagehide', stop);
})();
