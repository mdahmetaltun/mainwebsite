/*
 * Kene panelinin sunucusuz (statik) sürümü.
 * FastAPI uç noktalarını tarayıcı içinde karşılar:
 *   POST /api/predict          -> ONNX Runtime Web (ResNet18) + OpenCV.js görüntü işleme
 *   GET  /api/status           -> api/status.json (eğitim sonrası anlık görüntü)
 *   GET  /api/dataset-breakdown-> api/dataset-breakdown.json
 *   GET  /api/stream-logs      -> eğitim geçmişinden üretilen log satırları
 *   POST /api/train, /api/download-others -> sunucu gerektirir, bilgi mesajı döner
 * Karar mantığı image_processor.py ile birebir aynıdır. Görseller hiçbir sunucuya gönderilmez.
 */
(function () {
  const BASE = new URL('.', document.currentScript.src).href; // .../projeler/kene/
  const CLASS_OTHER = 0, CLASS_MITE = 1, CLASS_TICK = 2, CLASS_UNRELATED = 3;
  const MITE_HIGH = 0.60, MITE_LOW = 0.30, MIN_SUSPECT_TICK_PROB = 0.20;
  const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
  const MAX_SIDE = 2048; // görüntü işleme için üst sınır (bellek)
  const SAMPLES = { hyalomma: 'samples/hyalomma-marginatum.jpg', ixodes: 'samples/ixodes-ricinus-disi.jpg', rhipicephalus: 'samples/rhipicephalus-bursa.jpg' };

  ort.env.wasm.numThreads = 1;
  // The server sends .mjs as application/octet-stream, which browsers refuse to import as a module.
  // Re-wrap the ORT loader in a blob with a JavaScript MIME type and point ORT at it.
  const ortPaths = fetch(BASE + 'vendor/ort-wasm-simd-threaded.mjs')
    .then((r) => r.text())
    .then((code) => {
      ort.env.wasm.wasmPaths = {
        mjs: URL.createObjectURL(new Blob([code], { type: 'text/javascript' })),
        wasm: BASE + 'vendor/ort-wasm-simd-threaded.wasm',
      };
    });

  /* ---------- lazy resources ---------- */
  let tickSession, genusSession, thresholds, genusLabels;
  const json = (p) => fetch(BASE + p).then((r) => r.json());
  const tickReady = (async () => {
    await ortPaths;
    thresholds = await json('models/decision_threshold.json?v=20261210');
    tickSession = await ort.InferenceSession.create(BASE + 'models/tick.onnx?v=20261210', { executionProviders: ['wasm'] });
  })();
  tickReady.catch((e) => console.error('Model yüklenemedi', e));
  const cvReady = new Promise((resolve) => {
    const check = () => {
      if (typeof cv === 'undefined') return setTimeout(check, 100);
      if (cv.Mat) return resolve();
      if (typeof cv.then === 'function') return cv.then((m) => { window.cv = m; resolve(); });
      cv.onRuntimeInitialized = resolve;
    };
    check();
  });
  async function getGenus() {
    if (!genusSession) {
      await ortPaths;
      genusLabels = await json('models/genus_labels.json');
      genusSession = await ort.InferenceSession.create(BASE + 'models/genus.onnx', { executionProviders: ['wasm'] });
    }
    return genusSession;
  }

  /* ---------- helpers ---------- */
  const r1 = (x) => Math.round(x * 10) / 10;
  const pct = (x) => (Math.round(x * 1000) / 10).toFixed(1);
  const softmax = (a) => { const m = Math.max(...a); const e = a.map((v) => Math.exp(v - m)); const s = e.reduce((p, c) => p + c, 0); return e.map((v) => v / s); };

  function toTensor(canvas) {
    const c = document.createElement('canvas');
    c.width = c.height = 224;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(canvas, 0, 0, 224, 224);
    const d = g.getImageData(0, 0, 224, 224).data;
    const out = new Float32Array(3 * 224 * 224), n = 224 * 224;
    for (let i = 0; i < n; i++) {
      out[i] = (d[i * 4] / 255 - MEAN[0]) / STD[0];
      out[n + i] = (d[i * 4 + 1] / 255 - MEAN[1]) / STD[1];
      out[2 * n + i] = (d[i * 4 + 2] / 255 - MEAN[2]) / STD[2];
    }
    return new ort.Tensor('float32', out, [1, 3, 224, 224]);
  }
  async function run(session, tensor) {
    const res = await session.run({ input: tensor });
    return softmax(Array.from(res.logits.data));
  }
  function matToDataURL(mat) {
    const c = document.createElement('canvas');
    cv.imshow(c, mat);
    return c.toDataURL('image/jpeg', 0.9);
  }

  /* ---------- HOG visualisation (skimage.feature.hog, visualize=True) ---------- */
  function hogViz(gray128) {
    const S = 128, cell = 8, nb = 9, cells = S / cell;
    const px = gray128.data; // Uint8 128x128
    const hist = new Float32Array(cells * cells * nb);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const gx = x > 0 && x < S - 1 ? px[y * S + x + 1] - px[y * S + x - 1] : 0;
      const gy = y > 0 && y < S - 1 ? px[(y + 1) * S + x] - px[(y - 1) * S + x] : 0;
      const mag = Math.hypot(gx, gy);
      let ang = (Math.atan2(gy, gx) * 180) / Math.PI; if (ang < 0) ang += 180;
      const b = Math.min(nb - 1, Math.floor(ang / (180 / nb)));
      hist[(((y / cell) | 0) * cells + ((x / cell) | 0)) * nb + b] += mag / (cell * cell);
    }
    const img = new Float32Array(S * S);
    const rad = cell / 2;
    for (let cy = 0; cy < cells; cy++) for (let cx = 0; cx < cells; cx++) {
      for (let o = 0; o < nb; o++) {
        const v = hist[(cy * cells + cx) * nb + o];
        if (!v) continue;
        const th = (Math.PI * (o + 0.5)) / nb;
        const dr = rad * Math.sin(th), dc = rad * Math.cos(th);
        const r0 = cy * cell + cell / 2, c0 = cx * cell + cell / 2;
        const steps = cell * 2;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const rr = Math.round(r0 - dr + 2 * dr * t), cc = Math.round(c0 + dc - 2 * dc * t);
          if (rr >= 0 && rr < S && cc >= 0 && cc < S) img[rr * S + cc] += v;
        }
      }
    }
    let mn = Infinity, mx = -Infinity;
    for (const v of img) { if (v < mn) mn = v; if (v > mx) mx = v; }
    const out = new cv.Mat(S, S, cv.CV_8UC4);
    for (let i = 0; i < S * S; i++) {
      const t = (img[i] - mn) / (mx - mn + 1e-8);
      // OpenCV COLORMAP_JET
      const r = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * t - 3)));
      const g = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * t - 2)));
      const b = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * t - 1)));
      out.data[i * 4] = r * 255; out.data[i * 4 + 1] = g * 255; out.data[i * 4 + 2] = b * 255; out.data[i * 4 + 3] = 255;
    }
    const url = matToDataURL(out);
    out.delete();
    return url;
  }

  /* ---------- contour analysis (extract_contour_analysis) ---------- */
  function contourAnalysis(rgba, gray) {
    const otsu = new cv.Mat(), adapt = new cv.Mat(), blur = new cv.Mat(), e1 = new cv.Mat(), e2 = new cv.Mat(), e3 = new cv.Mat(), edges = new cv.Mat();
    cv.threshold(gray, otsu, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
    cv.adaptiveThreshold(gray, adapt, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, 11, 2);
    cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0);
    cv.Canny(blur, e1, 50, 150);
    cv.Canny(otsu, e2, 50, 150);
    cv.Canny(adapt, e3, 50, 150);
    cv.bitwise_or(e2, e3, edges);
    cv.bitwise_or(e1, edges, edges);
    const k = cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(3, 3));
    cv.morphologyEx(edges, edges, cv.MORPH_CLOSE, k);
    cv.morphologyEx(edges, edges, cv.MORPH_OPEN, k);

    const contours = new cv.MatVector(), hier = new cv.Mat();
    cv.findContours(edges.clone(), contours, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
    const drawn = rgba.clone();
    let valid = 0, best = -1, bestArea = 0, aspect = 1.0, circ = 0.0;
    for (let i = 0; i < contours.size(); i++) {
      const a = cv.contourArea(contours.get(i));
      if (a > 100) { valid++; if (a > bestArea) { bestArea = a; best = i; } }
    }
    if (best >= 0) {
      const c = contours.get(best);
      cv.drawContours(drawn, contours, best, new cv.Scalar(0, 255, 0, 255), 2);
      const r = cv.boundingRect(c);
      cv.rectangle(drawn, new cv.Point(r.x, r.y), new cv.Point(r.x + r.width, r.y + r.height), new cv.Scalar(0, 0, 255, 255), 2);
      const per = cv.arcLength(c, true);
      if (per > 0) circ = Math.round(((4 * Math.PI * bestArea) / (per * per)) * 1000) / 1000;
      if (r.height > 0) aspect = Math.round((r.width / r.height) * 100) / 100;
    }
    const res = { contour_b64: matToDataURL(drawn), edges_b64: matToDataURL(edges), contour_count: valid, aspect_ratio: aspect, circularity: circ };
    [otsu, adapt, blur, e1, e2, e3, edges, k, contours, hier, drawn].forEach((m) => m.delete());
    return res;
  }

  function colorHist(rgba) {
    const r = new Array(16).fill(0), g = new Array(16).fill(0), b = new Array(16).fill(0);
    const d = rgba.data;
    for (let i = 0; i < d.length; i += 4) { r[d[i] >> 4]++; g[d[i + 1] >> 4]++; b[d[i + 2] >> 4]++; }
    return { red: r, green: g, blue: b };
  }

  /* ---------- analyze_image ---------- */
  async function analyze(file) {
    let bmp;
    try { bmp = await createImageBitmap(file); } catch { return { status: 'error', error: 'Görsel bozuk veya okunamadı.' }; }
    const origW = bmp.width, origH = bmp.height;
    const scale = Math.min(1, MAX_SIDE / Math.max(origW, origH));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(origW * scale); canvas.height = Math.round(origH * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);

    try { await tickReady; } catch { return { status: 'error', error: 'Kene tespit modeli yüklenemedi; teşhis yapılamıyor. Sayfayı yenileyip tekrar deneyin.' }; }
    const tensor = toTensor(canvas);
    const p = await run(tickSession, tensor);
    const tick = p[CLASS_TICK], other = p[CLASS_OTHER], mite = p[CLASS_MITE], unrel = p[CLASS_UNRELATED];

    const tHigh = Number(thresholds.t_high ?? 0.5), tLow = Number(thresholds.t_low ?? 0.35);
    const notTickType = other >= unrel ? 'böcek' : 'alakasız';
    const tLowEff = Math.max(tLow, MIN_SUSPECT_TICK_PROB);
    const miteTop = mite >= Math.max(other, unrel, tick);
    let label, badge, conf, msg;
    if (tick >= tHigh) {
      label = 'KENE'; badge = 'danger'; conf = r1(tick * 100);
      msg = `⚠️ YÜKSEK RİSK: Bu görsel %${conf.toFixed(1)} olasılıkla bir KENEDİR. Isırık şüphesinde doktora başvurun!`;
    } else if (miteTop && mite >= MITE_HIGH) {
      label = 'MİTE'; badge = 'warning'; conf = r1(mite * 100);
      msg = `🕷️ AKAR (MİTE) TESPİT EDİLDİ: Bu görsel %${conf.toFixed(1)} olasılıkla bir akardır. Kene olasılığı %${pct(tick)}; kene ihtimali tamamen dışlanamaz, emin değilseniz uzmana gösterin. Akarlar cilt rahatsızlığı (akaroz/uyuz) riski taşıyabilir.`;
    } else if (tick >= tLowEff) {
      label = 'ŞÜPHELİ'; badge = 'warning'; conf = r1(tick * 100);
      if (mite >= MITE_LOW) msg = `🤔 ŞÜPHELİ GÖRSEL: %${conf.toFixed(1)} kene, %${pct(mite)} akar olasılığı var. Kene ile akar birbirine karıştı; yakından inceleyin, hekim kontrolü önerilir.`;
      else if (notTickType === 'böcek') msg = `🤔 ŞÜPHELİ GÖRSEL: Görsel %${conf.toFixed(1)} kene olma ihtimali taşıyor (başka bir böceğe de benziyor olabilir). Lütfen yakından inceleyin.`;
      else msg = `🤔 ŞÜPHELİ GÖRSEL: Görsel %${conf.toFixed(1)} kene olma ihtimali taşıyor. Lütfen yakından inceleyin.`;
    } else if (mite >= MITE_LOW) {
      label = 'MİTE ŞÜPHELİ'; badge = 'warning'; conf = r1(mite * 100);
      msg = `🤔 AKAR ŞÜPHELİ: Bu görsel %${conf.toFixed(1)} olasılıkla bir akar olabilir. Kene değildir, ancak hekim kontrolü önerilir.`;
    } else {
      label = 'KENE DEĞİL'; badge = 'success'; conf = r1((1 - tick) * 100);
      msg = notTickType === 'böcek'
        ? `✅ GÜVENLİ: Bu görsel kene veya akar değil, başka bir böcek ya da örümceğe benziyor (%${conf.toFixed(1)} güven).`
        : `✅ GÜVENLİ: Bu görsel kene ile alakalı görünmüyor (%${conf.toFixed(1)} güven) — insan cildi, nesne veya başka bir şey olabilir.`;
    }

    let species;
    if (label === 'KENE') {
      try {
        const gp = await run(await getGenus(), tensor);
        let top = 0; gp.forEach((v, i) => { if (v > gp[top]) top = i; });
        const g = genusLabels[top] ?? 'Belirsiz', gc = r1(gp[top] * 100);
        species = gp[top] < 0.55 || g === 'Diğer' || g === 'Belirsiz'
          ? `Cins belirlenemedi (güven: %${gc.toFixed(1)})`
          : `${g} (cins, güven: %${gc.toFixed(1)})`;
      } catch { species = 'Cins tahmini şu anda desteklenmiyor'; }
    } else if (label === 'ŞÜPHELİ') species = 'Cins tahmini için yetersiz güven — Lütfen net bir fotoğraf çekin';
    else if (label === 'MİTE' || label === 'MİTE ŞÜPHELİ') species = 'Akar (Mite) — kene olmadığı düşünülüyor';
    else if (notTickType === 'böcek') species = 'Kene ve akar değil (başka bir böcek veya örümcek)';
    else species = 'Kene Değil (Alakasız Görsel — Cilt/Nesne/Doğa vb.)';

    await cvReady;
    const rgba = cv.imread(canvas);
    const gray = new cv.Mat(); cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);
    const gray128 = new cv.Mat(); cv.resize(gray, gray128, new cv.Size(128, 128), 0, 0, cv.INTER_LINEAR);
    const viz = {
      original_b64: canvas.toDataURL('image/jpeg', 0.9),
      grayscale_b64: matToDataURL(gray),
      hog_b64: hogViz(gray128),
    };
    const ca = contourAnalysis(rgba, gray);
    viz.edges_b64 = ca.edges_b64; viz.contour_b64 = ca.contour_b64;
    const hist = colorHist(rgba);
    [rgba, gray, gray128].forEach((m) => m.delete());

    return {
      status: 'success',
      diagnosis: {
        label, badge_color: badge, confidence: conf, message: msg, species_guess: species,
        class_probabilities: { diger_bocek: r1(other * 100), mite: r1(mite * 100), kene: r1(tick * 100), alakasiz: r1(unrel * 100) },
      },
      image_meta: { width: origW, height: origH, filename: file.name || 'uploaded.jpg' },
      visualizations: viz,
      morphology: { contour_count: ca.contour_count, aspect_ratio: ca.aspect_ratio, circularity: ca.circularity, color_hist: hist },
    };
  }

  /* ---------- fetch / EventSource shims ---------- */
  const respond = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
  const realFetch = window.fetch.bind(window);
  window.fetch = async function (input, init = {}) {
    const url = typeof input === 'string' ? input : input.url;
    const path = new URL(url, location.href).pathname;
    if (path === '/api/status') return realFetch(BASE + 'api/status.json?v=20261211');
    if (path === '/api/dataset-breakdown') return realFetch(BASE + 'api/dataset-breakdown.json?v=20261211');
    if (path === '/api/predict') {
      const file = init.body instanceof FormData ? init.body.get('file') : null;
      if (!file) return respond({ status: 'error', error: 'Görsel bulunamadı.' });
      try { return respond(await analyze(file)); }
      catch (e) { console.error(e); return respond({ status: 'error', error: 'Analiz sırasında bir hata oluştu: ' + e.message }); }
    }
    if (path === '/api/train' || path === '/api/download-others') {
      return respond({ message: 'Bu çevrimiçi sürüm tamamen tarayıcınızda çalışır; model eğitimi ve veri indirme sunucu gerektirdiği için yalnızca yerel kurulumda kullanılabilir.' });
    }
    if (path.startsWith('/static/samples/')) {
      const name = decodeURIComponent(path.split('/').pop()).toLowerCase();
      const key = Object.keys(SAMPLES).find((k) => name.startsWith(k));
      return realFetch(BASE + (key ? SAMPLES[key] : 'samples/' + name));
    }
    return realFetch(input, init);
  };

  const RealES = window.EventSource;
  window.EventSource = function (url) {
    if (!String(url).includes('/api/stream-logs')) return new RealES(url);
    const es = { onmessage: null, close() {}, addEventListener() {} };
    json('api/status.json?v=20261211').then((s) => {
      const t = s.training_stats || {};
      const lines = ['[SİSTEM] Çevrimiçi sürüm: analiz tamamen tarayıcınızda çalışır, görseller hiçbir sunucuya gönderilmez.',
        `[SİSTEM] Son eğitim kaydı (${t.total_epochs ?? '?'} epok):`];
      (t.history || []).forEach((h) => lines.push(`Epok [${h.epoch}/${t.total_epochs}] eğitim kaybı ${h.train_loss}, eğitim doğruluğu %${h.train_acc}` + (h.dev_acc != null ? `, doğrulama %${h.dev_acc}` : '')));
      lines.push('[SİSTEM] 🧠 Model hazır. Yeni eğitim yalnızca yerel kurulumda yapılabilir.');
      lines.forEach((line, i) => setTimeout(() => es.onmessage && es.onmessage({ data: JSON.stringify({ line }) }), 300 + i * 120));
    });
    return es;
  };
})();
