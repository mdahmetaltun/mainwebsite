/* AUTI-LEARN Standalone Client-Side Runtime
 * Intercepts all /api/* calls locally in the browser using:
 *  - Real ONNX ResNet-18 models (asd_binary.onnx & emotion.onnx via /projeler/kene/vendor/ort.min.js)
 *  - Exact 197-tree HistGradientBoostingClassifier (models/tabular_trees.json)
 *  - Optional 478-point MediaPipe FaceLandmarker (CDN)
 *  - Persistent localStorage store for family profiles, progress, expert contributions, share codes, and admin center.
 * Zero server required — no photo ever leaves the user's device.
 */
(function () {
  "use strict";

  const BASE = "/projeler/autilearn";
  const ASSET_VER = "20261208b";
  const STORAGE_KEY = "autilearn_standalone_v2";
  const LANG_KEY = "autilearn_lang";

  // Resolve language synchronously (Turkish default; ?lang=en|tr overrides & persists)
  function resolveLang() {
    try {
      const qp = new URLSearchParams(location.search).get("lang");
      if (qp === "en" || qp === "tr") {
        localStorage.setItem(LANG_KEY, qp);
        return qp;
      }
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === "en" || saved === "tr") return saved;
    } catch {}
    return "tr";
  }
  const ACTIVE_LANG = resolveLang();
  document.documentElement.lang = ACTIVE_LANG;
  document.documentElement.dataset.lang = ACTIVE_LANG;
  window.__AL_LANG = ACTIVE_LANG;

  // Lazy-load English translation layer only when EN is active (zero overhead for default TR)
  if (ACTIVE_LANG === "en") {
    const i18nScript = document.createElement("script");
    i18nScript.src = `${BASE}/static/i18n.js?v=${ASSET_VER}`;
    i18nScript.async = false;
    (document.head || document.documentElement).appendChild(i18nScript);
  }

  // Apply theme synchronously before first paint (synced with main site's localStorage 'theme').
  function resolveTheme() {
    try {
      const saved = localStorage.getItem("theme");
      if (saved === "dark" || saved === "light") return saved;
    } catch {}
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function applyTheme(theme, persist) {
    const t = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = t;
    if (persist) {
      try { localStorage.setItem("theme", t); } catch {}
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t === "dark" ? "#0f1716" : "#1d5a55");
    const btn = document.getElementById("alThemeToggle");
    if (btn) {
      const isEn = document.documentElement.lang === "en";
      btn.setAttribute("aria-pressed", String(t === "dark"));
      btn.setAttribute("aria-label", t === "dark" ? (isEn ? "Switch to light theme" : "Aydınlık temaya geç") : (isEn ? "Switch to dark theme" : "Koyu temaya geç"));
      btn.title = t === "dark" ? (isEn ? "Light theme" : "Aydınlık tema") : (isEn ? "Dark theme" : "Koyu tema");
    }
  }
  applyTheme(resolveTheme(), false);
  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
      try { if (localStorage.getItem("theme")) return; } catch {}
      applyTheme(e.matches ? "dark" : "light", false);
    });
  }
  // Keep theme in lockstep across bfcache Back/Forward and across browser tabs
  window.addEventListener("pageshow", () => {
    applyTheme(resolveTheme(), false);
  });
  window.addEventListener("storage", (e) => {
    if (e.key === "theme") applyTheme(resolveTheme(), false);
  });
  const MODEL_CACHE = "autilearn-models-v1";
  const DEMO_CODE = "AUTILEARN";
  const ORT_VENDOR = BASE + "/vendor/";
  const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  const trLower = (s) => String(s || "").replace(/I/g, "ı").replace(/İ/g, "i").toLowerCase();
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nowSec = () => Date.now() / 1000;
  const nowIso = () => new Date().toISOString();
  const randCode = (n) => Array.from({ length: n }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join("");
  const normCode = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const uid = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "").slice(0, 12) : Math.random().toString(16).slice(2, 14));

  window.__AUTILEARN_BASE = BASE;
  window.__AUTILEARN_URL = function (p) {
    if (!p) return BASE + "/";
    if (/^https?:\/\//.test(p) || p.startsWith(BASE)) return p;
    if (p === "/") return BASE + "/";
    if (p.startsWith("/static/")) return BASE + p;
    const [pathPart, hashPart] = p.split("#");
    const clean = pathPart.endsWith("/") ? pathPart : pathPart + "/";
    return BASE + clean + (hashPart ? "#" + hashPart : "");
  };

  const FIREBASE_PUBLIC_CONFIG = {
    apiKey: "AIzaSyCJTnF7aZ211bcpE344gXNfEW2vs9TuUPU",
    authDomain: "auti-learn-29bb7.firebaseapp.com",
    projectId: "auti-learn-29bb7",
    appId: "1:462902204869:web:44b976ffec6bbc1d8693ac",
  };
  let _cloudModPromise = null;
  function resolveLocalRole(st, email, currentRole) {
    const clean = String(email || "").trim().toLowerCase();
    if (!clean) return currentRole || "parent";
    if (clean === "md.ahmetaltun.38@gmail.com" || clean === "md.ahmetaltun@gmail.com") return "admin";
    let role = currentRole || "parent";
    const inv = (st.invites || []).find((i) => String(i.email || "").trim().toLowerCase() === clean);
    if (inv && (inv.role === "expert" || inv.role === "admin") && role !== "admin" && role !== "revoked") {
      role = inv.role;
    }
    const existing = (st.users || []).find((u) => String(u.email || "").trim().toLowerCase() === clean);
    if (existing && (existing.role === "expert" || existing.role === "admin") && role === "parent") {
      role = existing.role;
    }
    return role;
  }

  function loadCloud() {
    if (!_cloudModPromise) _cloudModPromise = import(`${BASE}/static/cloud-backend.js?v=${ASSET_VER}`);
    return _cloudModPromise;
  }

  // Preserve original fetch BEFORE patching
  const origFetch = window.fetch.bind(window);

  // ---------------- Persistent Local Store ----------------
  function defaultState() {
    const t = nowSec();
    return {
      families: {},
      session: {
        active_family_id: null,
        family_ids: [],
        staff: null,
      },
      expert_profiles: {},
      expert_contributions: [],
      share_codes: [],
      users: [
        { uid: "demo-admin", email: "admin@autilearn.demo", name: "Yönetici (Demo)", role: "admin", requested_role: "", created_at: t - 86400 * 7, last_login: t - 3600 },
        { uid: "demo-expert", email: "uzman@autilearn.demo", name: "Klinik Uzman (Demo)", role: "expert", requested_role: "", created_at: t - 86400 * 5, last_login: t - 7200 },
      ],
      invites: [],
      audit_log: [
        { id: 1, created_at: t - 3600, actor: "Yönetici (Demo)", action: "preview.publish", target: "105 ders", details: "Başlangıç müfredatı önizleme olarak yayınlandı (yerel tarayıcı oturumu)" },
      ],
      module_active: {},
      lesson_status: {},
      custom_modules: [],
      module_overrides: {},
      deleted_modules: [],
      custom_lessons: [],
      lesson_overrides: {},
      deleted_lessons: [],
      lesson_reviews: [],
      module_proposals: [],
      forum_threads: [],
      forum_replies: [],
      assets: [],
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed);
    } catch {
      return defaultState();
    }
  }

  function saveState(st) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch { /* private mode */ }
  }

  function logAudit(st, actor, action, target, details) {
    const nextId = (st.audit_log[0]?.id || 0) + 1;
    st.audit_log.unshift({ id: nextId, created_at: nowSec(), actor: actor || "Yönetici", action, target: target || "", details: details || "" });
    if (st.audit_log.length > 200) st.audit_log.length = 200;
  }

  // ---------------- Lazy Curriculum Metadata ----------------
  let _metaPromise = null;
  async function getMeta() {
    if (!_metaPromise) {
      _metaPromise = origFetch(`${BASE}/data/curriculum.json`).then((r) => r.json());
    }
    return _metaPromise;
  }

  function effectiveModules(meta, st) {
    const delMods = new Set(st.deleted_modules || []);
    const delLessons = new Set(st.deleted_lessons || []);
    const modOv = st.module_overrides || {};
    const lesOv = st.lesson_overrides || {};
    const customLessons = st.custom_lessons || [];

    // Combine base modules + custom modules
    const baseMods = [
      ...meta.modules.map((m) => ({ ...m, lessons: [...m.lessons] })),
      ...(st.custom_modules || []).map((m) => ({ ...m, lessons: [] })),
    ].filter((m) => !delMods.has(m.id));

    // Apply module overrides and collect all lessons by target module
    const byMod = new Map();
    for (const m of baseMods) {
      const ov = modOv[m.id] || {};
      const active = m.id in st.module_active ? st.module_active[m.id] : (ov.active !== undefined ? ov.active : m.active);
      byMod.set(m.id, { ...m, ...ov, active, lessons: [] });
    }

    const allRawLessons = [
      ...meta.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, _base_mod: m.id }))),
      ...customLessons.map((l) => ({ ...l, _base_mod: l.module_id })),
    ];
    for (const l of allRawLessons) {
      if (delLessons.has(l.id)) continue;
      const ov = lesOv[l.id] || {};
      const stOv = st.lesson_status?.[l.id];
      const targetModId = ov.module_id || l.module_id || l._base_mod;
      const mod = byMod.get(targetModId);
      if (!mod) continue;
      const merged = {
        ...l,
        ...ov,
        ...(stOv ? { status: stOv.status, reviewed_by: stOv.reviewed_by } : {}),
        module_id: targetModId,
      };
      delete merged._base_mod;
      mod.lessons.push(merged);
    }

    const out = [...byMod.values()].sort((a, b) => (a.phase - b.phase) || ((a.position ?? 0) - (b.position ?? 0)));
    for (const m of out) {
      m.lessons.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    }
    return out;
  }

  // ---------------- Exact Profile Scoring & Roadmap (matches education_store.py) ----------------
  const PROFILE_DOMAINS = [
    "iletisim", "iletisim", "iletisim",
    "sosyal", "sosyal", "sosyal",
    "duyusal", "duyusal", "duyusal",
    "davranis", "davranis", "davranis",
    "gunluk", "gunluk", "gunluk",
  ];
  const DOMAIN_NAMES = {
    iletisim: "İletişim",
    sosyal: "Sosyal etkileşim",
    duyusal: "Duyusal işleme",
    davranis: "Davranış ve duygu düzenleme",
    gunluk: "Günlük yaşam becerileri",
  };
  const AGE_BAND_NAMES = { early: "2-5 yaş", child: "6-11 yaş", teen: "12 yaş ve üzeri" };
  const LEVEL_NAMES = { 1: "Temel destek", 2: "Orta düzey destek", 3: "Yoğun destek" };
  const BAND_TEXT = {
    "düşük": "Cevaplarınız belirgin bir işaret göstermiyor.",
    "orta": "Bazı işaretler var; bir çocuk doktoru veya gelişim uzmanıyla görüşmeniz iyi olur.",
    "yüksek": "Uzman değerlendirmesi önerilir.",
  };

  function domainLevel(total) { return total <= 2 ? 1 : total <= 5 ? 2 : 3; }

  function scoreProfile(answers) {
    if (!Array.isArray(answers) || answers.length !== 15 || answers.some((a) => typeof a !== "number" || a < 0 || a > 3)) {
      throw new Error("Profil yanıtları eksik veya geçersiz.");
    }
    const totals = { iletisim: 0, sosyal: 0, duyusal: 0, davranis: 0, gunluk: 0 };
    answers.forEach((a, i) => { totals[PROFILE_DOMAINS[i]] += a; });
    const levels = {};
    let sum = 0;
    for (const k of Object.keys(totals)) { levels[k] = domainLevel(totals[k]); sum += levels[k]; }
    const suggested_level = Math.max(1, Math.min(3, Math.round(sum / 5)));
    return { domain_totals: totals, domain_levels: levels, suggested_level };
  }

  function ageBandFor(age) {
    const n = Number(age);
    if (!Number.isFinite(n) || n <= 0) return null;
    return n < 6 ? "early" : n < 12 ? "child" : "teen";
  }

  function buildRoadmap(meta, st, family) {
    const level = family.overall_level || 1;
    const age = family.age_band || "child";
    const dLevels = family.domain_levels || { iletisim: 1, sosyal: 1, duyusal: 1, davranis: 1, gunluk: 1 };
    const ans = Array.isArray(family.answers) && family.answers.length === 15 ? family.answers : null;
    const q = (idx) => (ans ? Number(ans[idx] || 0) : (level - 1));
    const doneSet = new Set(Object.keys(family.progress || {}));
    const mods = effectiveModules(meta, st);

    // Compute raw domain totals for tie-breaking when all 5 domains are Level 1
    const dTotals = { iletisim: 0, sosyal: 0, duyusal: 0, davranis: 0, gunluk: 0 };
    if (ans) ans.forEach((v, i) => { dTotals[PROFILE_DOMAINS[i]] += Number(v || 0); });
    const allDomainsLow = Object.values(dLevels).every((v) => v <= 1);
    const fallbackDomains = new Set(
      allDomainsLow
        ? Object.entries(dTotals).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k)
        : []
    );

    const priorityDomains = Object.entries(dLevels).filter(([, v]) => v === 3).map(([k]) => k);
    const supportDomains = Object.entries(dLevels).filter(([, v]) => v === 2).map(([k]) => k);
    const strengthDomains = Object.entries(dLevels).filter(([, v]) => v <= 1).map(([k]) => k);

    const isExpertOrHighScreen =
      family.level_source === "expert_confirmed" ||
      family.level_source === "parent_reported_clinical" ||
      family.screening?.band === "yüksek";

    // Evaluate module inclusion, lesson cap, priority badge, and clinical reason
    function stratifyModule(m) {
      const t = trLower(m.title);
      const dl = dLevels[m.domain] || level;

      // Phase 1: Foundation & Family Wellbeing
      if (m.phase === 1) {
        if (t.includes("otizmi bilimle")) {
          return { include: true, cap: level === 1 ? 2 : level === 2 ? 3 : 4, tag: "Temel başlangıç", reason: "Tüm profiller için temel çerçeve" };
        }
        if (t.includes("tanı sonrası")) {
          if (level >= 2 || isExpertOrHighScreen) {
            return { include: true, cap: level === 3 || isExpertOrHighScreen ? 4 : 2, tag: "Aile rehberi", reason: "Düzey 2–3 / uzman değerlendirmesi" };
          }
          return { include: false, reason: "Düzey 1 profil önerisinde öncelik doğrudan beceri modüllerine verildi" };
        }
        if (t.includes("aile iyiliği")) {
          return { include: true, cap: level === 1 ? 2 : level === 2 ? 4 : 7, tag: level === 3 ? "Yüksek bakım desteği" : "Aile desteği", reason: `Destek düzeyi ${level} bakım yüküne göre ölçeklendi` };
        }
      }

      // Phase 2: Environment & Routines (item-level + domain-level triggers)
      if (m.phase === 2) {
        if (t.includes("duyusal")) {
          if (dLevels.duyusal >= 2) {
            return { include: true, cap: dLevels.duyusal === 3 ? 6 : 3, priority: dLevels.duyusal === 3, tag: dLevels.duyusal === 3 ? "Öncelikli odak · Duyusal 3" : "Duyusal destek · Düzey 2", reason: `Duyusal işleme Düzey ${dLevels.duyusal}` };
          }
          return { include: false, reason: "Duyusal işleme Düzey 1 (belirgin duyusal güçlük bildirilmedi)" };
        }
        if (t.includes("uyku")) {
          if (q(13) >= 2 || dLevels.gunluk === 3) {
            return { include: true, cap: q(13) >= 3 ? 4 : 2, priority: q(13) >= 3, tag: q(13) >= 3 ? "Öncelikli odak · Uyku" : "Uyku desteği", reason: "Uyku düzeni ve günlük akış maddesinde güçlük bildirildi (Soru 14)" };
          }
          return { include: false, reason: "Uyku düzeninde belirgin güçlük bildirilmedi (Soru 14)" };
        }
        if (t.includes("güvenli")) {
          if (q(14) >= 2 || level === 3) {
            return { include: true, cap: (q(14) >= 3 || level === 3) ? 4 : 2, priority: q(14) >= 3 || level === 3, tag: "Güvenlik önceliği", reason: "Güvenlik farkındalığı sınırlı / yoğun destek düzeyi (Soru 15)" };
          }
          return { include: false, reason: "Güvenlik farkındalığında yüksek risk bildirilmedi (Soru 15)" };
        }
        if (t.includes("öngörülebilirlik")) {
          if (dLevels.davranis >= 2 || q(9) >= 2) {
            return { include: true, cap: dLevels.davranis === 3 || q(9) >= 3 ? 3 : 2, priority: q(9) >= 3, tag: "Geçiş & rutin desteği", reason: "Rutin değişikliklerinde hassasiyet bildirildi (Soru 10)" };
          }
          return { include: false, reason: "Rutin geçişlerinde belirgin güçlük bildirilmedi (Soru 10)" };
        }
        if (t.includes("görsel destek")) {
          if (dLevels.gunluk >= 2 || dLevels.davranis >= 2 || level >= 2) {
            const hi = Math.max(dLevels.gunluk || 1, dLevels.davranis || 1);
            return { include: true, cap: hi >= 3 ? 6 : 3, priority: hi >= 3, tag: "Görsel yapılandırma", reason: "Günlük akış ve öngörülebilirlik desteği" };
          }
          return { include: false, reason: "Günlük rutin ve davranış alanları Düzey 1" };
        }
        if (t.includes("ekran")) {
          if ((age === "child" || age === "teen") && (dLevels.gunluk >= 2 || dLevels.davranis >= 2)) {
            return { include: true, cap: 2, tag: "Dijital denge", reason: `${AGE_BAND_NAMES[age]} rutin yönetimi` };
          }
          return { include: false, reason: age === "early" ? "2-5 yaş grubunda öncelik doğrudan oyun ve etkileşimdir" : "Rutin ve ekran yönetimi düşük öncelikli" };
        }
      }

      // Phase 3: Core Skill Modules (strictly stratified by domain_level 1 / 2 / 3)
      if (m.phase === 3) {
        if (dl <= 1 && !fallbackDomains.has(m.domain)) {
          return { include: false, reason: `${DOMAIN_NAMES[m.domain] || m.domain} alanı Düzey 1 (düşük destek ihtiyacı — havuzda bırakıldı)` };
        }
        if (dl <= 1 && fallbackDomains.has(m.domain)) {
          return { include: true, cap: 2, tag: "Gelişim destekleyici · Düzey 1", reason: "Tüm alanlar Düzey 1 olduğu için en yüksek puanlı alandan 2 temel ders seçildi" };
        }
        if (dl === 2) {
          const cap2 = m.domain === "iletisim" ? 5 : m.domain === "davranis" ? 5 : 4;
          return { include: true, cap: cap2, priority: false, tag: `Destek alanı · Düzey 2`, reason: `${DOMAIN_NAMES[m.domain]} Düzey 2 için hedefli alt küme` };
        }
        // dl === 3 -> intensive priority subset
        const cap3 = m.domain === "davranis" ? 10 : m.domain === "iletisim" ? 9 : m.domain === "gunluk" ? 8 : 7;
        return { include: true, cap: cap3, priority: true, tag: `Öncelikli odak · Düzey 3`, reason: `${DOMAIN_NAMES[m.domain]} Düzey 3 yoğun destek programı` };
      }

      // Phase 4: Generalization, School & Monitoring (age + level stratified)
      if (m.phase === 4) {
        if (t.includes("okul")) {
          return { include: true, cap: age === "early" ? 3 : age === "child" ? 5 : 6, tag: `${AGE_BAND_NAMES[age]} geçişi`, reason: `${AGE_BAND_NAMES[age]} dönemine özel okul/yaşam geçişi` };
        }
        if (t.includes("genelle")) {
          return { include: true, cap: level === 1 ? 2 : 3, tag: "Pekiştirme", reason: "Öğrenilen becerileri günlük ortama taşıma" };
        }
        if (t.includes("ilerlemeyi")) {
          return { include: true, cap: level === 1 ? 1 : level === 2 ? 2 : 3, tag: "İzlem", reason: `Düzey ${level} izlem planı` };
        }
      }

      return { include: true, cap: 4, tag: "Önerilen", reason: "Profil eşleşmesi" };
    }

    // Score each eligible lesson so age-specific and level-specific lessons always rank FIRST
    function lessonSpecificity(l, targetLevel) {
      let score = 0;
      // More specific age_bands (e.g. ['teen'] > ['child','teen'] > ['early','child','teen'])
      score += (4 - (l.age_bands?.length || 3)) * 20;
      // More specific levels (e.g. [1] or [2,3] > [1,2,3])
      score += (4 - (l.levels?.length || 3)) * 15;
      // For Level 3 / high crisis, boost crisis/AAC/safety lessons
      const lt = trLower(l.title);
      if (targetLevel >= 3 && /(aac|resimle|kriz|meltdown|aşırı yüklenme|sakin köşe|kaçma|güvenlik|kendine zarar|önce-sonra)/.test(lt)) {
        score += 25;
      }
      if (targetLevel === 1 && /(bağımsız|akran|arkadaş|özgüven|ergenlik|yetişkin|meslek|kaygı|ödev)/.test(lt)) {
        score += 20;
      }
      return score;
    }

    const phases = [];
    const excluded_modules = [];
    const pool_modules = mods.filter((m) => m.active).length;
    const pool_lessons = mods.filter((m) => m.active).reduce((s, m) => s + m.lessons.filter((l) => l.status === "published").length, 0);

    for (const [numStr, name] of Object.entries(meta.phases)) {
      const num = Number(numStr);
      const pMods = [];
      for (const m of mods) {
        if (m.phase !== num || !m.active) continue;
        const rule = stratifyModule(m);
        const publishedInMod = m.lessons.filter((l) => l.status === "published");
        if (!rule.include) {
          excluded_modules.push({
            id: m.id, title: m.title, domain: m.domain, phase: m.phase,
            lesson_count: publishedInMod.length, reason: rule.reason,
          });
          continue;
        }
        // Use the domain's own level for domain modules in Phase 2/3, overall level for general modules
        const targetLv = (m.domain && dLevels[m.domain]) ? dLevels[m.domain] : level;
        let eligible = publishedInMod.filter((l) => l.age_bands.includes(age) && (l.levels.includes(targetLv) || l.levels.includes(level)));
        if (!eligible.length) {
          eligible = publishedInMod.filter((l) => l.age_bands.includes(age));
        }
        if (!eligible.length) {
          excluded_modules.push({
            id: m.id, title: m.title, domain: m.domain, phase: m.phase,
            lesson_count: publishedInMod.length, reason: `${AGE_BAND_NAMES[age]} yaş grubuna uygun ders bulunmuyor`,
          });
          continue;
        }
        // Rank by specificity, take top `cap`, then restore curriculum pedagogical order (`position`)
        const ranked = [...eligible]
          .sort((a, b) => lessonSpecificity(b, targetLv) - lessonSpecificity(a, targetLv) || a.position - b.position)
          .slice(0, rule.cap || eligible.length)
          .sort((a, b) => a.position - b.position)
          .map((l) => ({ ...l, done: doneSet.has(l.id) }));

        pMods.push({
          ...m,
          lessons: ranked,
          pool_count: publishedInMod.length,
          priority: Boolean(rule.priority),
          strat_tag: rule.tag || "",
          strat_reason: rule.reason || "",
        });
      }
      pMods.sort((a, b) => (b.priority ? 1 : 0) - (a.priority ? 1 : 0) || (dLevels[b.domain] || 0) - (dLevels[a.domain] || 0) || a.position - b.position);
      const total = pMods.reduce((s, m) => s + m.lessons.length, 0);
      const done = pMods.reduce((s, m) => s + m.lessons.filter((l) => l.done).length, 0);
      phases.push({ number: num, name, modules: pMods, total, done });
    }

    const total = phases.reduce((s, p) => s + p.total, 0);
    const done = phases.reduce((s, p) => s + p.done, 0);
    const selected_modules = phases.reduce((s, p) => s + p.modules.length, 0);
    let next = null;
    for (const p of phases) {
      for (const m of p.modules) {
        for (const l of m.lessons) {
          if (!l.done) { next = l; break; }
        }
        if (next) break;
      }
      if (next) break;
    }

    return {
      phases, total, done, next,
      stratification: {
        pool_modules,
        pool_lessons,
        selected_modules,
        selected_lessons: total,
        excluded_modules,
        priority_domains: priorityDomains,
        support_domains: supportDomains,
        strength_domains: strengthDomains,
        age_band: age,
        overall_level: level,
      },
    };
  }

  // ---------------- Real Browser AI Models (Tabular + ONNX ResNet-18 + MediaPipe) ----------------
  let _tabularPromise = null;
  async function loadTabular() {
    if (!_tabularPromise) {
      _tabularPromise = origFetch(`${BASE}/models/tabular_trees.json`).then((r) => r.json());
    }
    return _tabularPromise;
  }

  async function predictTabular(answers, age, sex, jaundice, familyAsd) {
    const model = await loadTabular();
    const ageNorm = Math.max(0, Math.min(100, Number.isFinite(Number(age)) ? Number(age) : 12)) / 100.0;
    const s = ["m", "f", "unknown"].includes(sex) ? sex : "unknown";
    const j = ["no", "yes", "unknown"].includes(jaundice) ? jaundice : "unknown";
    const f = ["no", "yes", "unknown"].includes(familyAsd) ? familyAsd : "unknown";
    const row = [
      ...answers.map((v) => Number(v)),
      ageNorm,
      s === "m" ? 1 : 0, s === "f" ? 1 : 0, s === "unknown" ? 1 : 0,
      j === "no" ? 1 : 0, j === "yes" ? 1 : 0, j === "unknown" ? 1 : 0,
      f === "no" ? 1 : 0, f === "yes" ? 1 : 0, f === "unknown" ? 1 : 0,
    ];
    let raw = model.baseline;
    for (const tree of model.trees) {
      let idx = 0;
      while (true) {
        const [val, feat, thresh, left, right, isLeaf, missLeft] = tree[idx];
        if (isLeaf) { raw += val; break; }
        const fv = row[feat];
        if (Number.isNaN(fv)) idx = missLeft ? left : right;
        else idx = fv <= thresh ? left : right;
      }
    }
    const prob = 1.0 / (1.0 + Math.exp(-raw));
    return { prob, fusion: model.fusion };
  }

  let _ortReady = null;
  const _sessions = {};
  const MODEL_CLASSES = {
    asd_binary: ["autistic", "non_autistic"],
    emotion: ["anger", "fear", "joy", "neutral", "sadness", "surprise"],
  };

  function loadOrt() {
    if (!_ortReady) {
      _ortReady = new Promise((resolve, reject) => {
        if (window.ort) { resolve(window.ort); return; }
        const s = document.createElement("script");
        s.src = ORT_VENDOR + "ort.min.js";
        s.onload = () => {
          window.ort.env.wasm.wasmPaths = {
            mjs: ORT_VENDOR + "ort-wasm-simd-threaded.js",
            wasm: ORT_VENDOR + "ort-wasm-simd-threaded.wasm",
          };
          window.ort.env.wasm.numThreads = 1;
          resolve(window.ort);
        };
        s.onerror = () => reject(new Error("ONNX Runtime yüklenemedi."));
        document.head.appendChild(s);
      });
    }
    return _ortReady;
  }

  function reportExtractProgress(msg) {
    try { if (typeof window.__AUTILEARN_EXTRACT_PROGRESS === "function") window.__AUTILEARN_EXTRACT_PROGRESS(msg); } catch {}
  }

  async function fetchModelBytesWithProgress(url, label) {
    // 1. Check browser Cache Storage first (avoids re-downloading 43 MB models across sessions)
    if (typeof caches !== "undefined") {
      try {
        const cache = await caches.open(MODEL_CACHE);
        const hit = await cache.match(url);
        if (hit && hit.ok) {
          reportExtractProgress(`${label} önbellekten yükleniyor…`);
          return new Uint8Array(await hit.arrayBuffer());
        }
      } catch { /* private mode / quota */ }
    }

    reportExtractProgress(`${label} indiriliyor…`);
    const res = await origFetch(url);
    if (!res.ok) throw new Error(`${label} indirilemedi (HTTP ${res.status}).`);

    const total = Number(res.headers.get("Content-Length") || 0);
    let bytes;
    if (res.body && typeof res.body.getReader === "function") {
      const reader = res.body.getReader();
      const chunks = [];
      let received = 0;
      let lastPct = -1;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.byteLength;
        if (total > 0) {
          const pct = Math.min(99, Math.round((received / total) * 100));
          if (pct !== lastPct) {
            lastPct = pct;
            const mb = (received / 1048576).toFixed(1);
            const totMb = (total / 1048576).toFixed(0);
            reportExtractProgress(`${label} indiriliyor (%${pct} · ${mb}/${totMb} MB)…`);
          }
        } else {
          const mb = (received / 1048576).toFixed(1);
          reportExtractProgress(`${label} indiriliyor (${mb} MB)…`);
        }
      }
      bytes = new Uint8Array(received);
      let off = 0;
      for (const c of chunks) { bytes.set(c, off); off += c.byteLength; }
    } else {
      bytes = new Uint8Array(await res.arrayBuffer());
    }

    // Store in Cache Storage for instant subsequent runs
    if (typeof caches !== "undefined") {
      try {
        const cache = await caches.open(MODEL_CACHE);
        await cache.put(url, new Response(bytes, { headers: { "Content-Type": "application/octet-stream" } }));
      } catch { /* ignore quota errors */ }
    }
    return bytes;
  }

  async function getOnnxSession(task) {
    if (!_sessions[task]) {
      const label = task === "asd_binary" ? "Görsel ASD modeli" : "Duygu modeli";
      reportExtractProgress("ONNX motoru hazırlanıyor…");
      const ort = await loadOrt();
      const bytes = await fetchModelBytesWithProgress(`${BASE}/models/${task}.onnx`, label);
      reportExtractProgress(`${label} başlatılıyor…`);
      _sessions[task] = await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
    }
    return _sessions[task];
  }

  let _faceDetector = null;
  let _mpLandmarker = null;
  let _mpLandmarkerPromise = null;

  async function ensureMediaPipeLandmarker() {
    if (_mpLandmarker) return _mpLandmarker;
    if (!_mpLandmarkerPromise) {
      _mpLandmarkerPromise = (async () => {
        reportExtractProgress("Yüz tespiti hazırlanıyor…");
        const vision = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm");
        const fileset = await vision.FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
        _mpLandmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
            delegate: "CPU",
          },
          runningMode: "IMAGE",
          numFaces: 1,
        });
        return _mpLandmarker;
      })().catch((err) => {
        _mpLandmarkerPromise = null;
        throw err;
      });
    }
    return _mpLandmarkerPromise;
  }

  async function detectFaceBox(source, w, h) {
    // 1. Primary: MediaPipe FaceLandmarker (loaded on FIRST run too so 1st & 2nd runs are 100% deterministic across all browsers/pages!)
    if (source instanceof HTMLImageElement) {
      try {
        const landmarker = await ensureMediaPipeLandmarker();
        const res = landmarker.detect(source);
        if (res.faceLandmarks && res.faceLandmarks.length) {
          const pts = res.faceLandmarks[0];
          let minX = 1, maxX = 0, minY = 1, maxY = 0;
          for (const pt of pts) {
            if (pt.x < minX) minX = pt.x;
            if (pt.x > maxX) maxX = pt.x;
            if (pt.y < minY) minY = pt.y;
            if (pt.y > maxY) maxY = pt.y;
          }
          const bw = (maxX - minX) * w, bh = (maxY - minY) * h;
          const side = Math.min(Math.max(w, h), Math.max(bw, bh) * 1.35);
          const cx = ((minX + maxX) * 0.5) * w, cy = ((minY + maxY) * 0.5) * h;
          const sx = Math.max(0, Math.min(w - side, cx - side * 0.5));
          const sy = Math.max(0, Math.min(h - side, cy - side * 0.5));
          return { sx, sy, sw: Math.min(side, w - sx), sh: Math.min(side, h - sy), detected: true };
        }
      } catch { /* fall back to native FaceDetector below if offline */ }
    }
    // 2. Offline fallback: native Chrome/Edge FaceDetector API
    if (typeof window.FaceDetector === "function") {
      try {
        if (!_faceDetector) _faceDetector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
        const faces = await _faceDetector.detect(source);
        if (faces && faces.length && faces[0].boundingBox) {
          const bb = faces[0].boundingBox;
          const pad = Math.max(bb.width, bb.height) * 0.25;
          const side = Math.min(Math.max(w, h), Math.max(bb.width, bb.height) + pad * 2);
          const cx = bb.x + bb.width * 0.5;
          const cy = bb.y + bb.height * 0.5;
          const sx = Math.max(0, Math.min(w - side, cx - side * 0.5));
          const sy = Math.max(0, Math.min(h - side, cy - side * 0.5));
          return { sx, sy, sw: Math.min(side, w - sx), sh: Math.min(side, h - sy), detected: true };
        }
        return null;
      } catch { /* fall through */ }
    }
    return null;
  }

  function canvasToTensor(c) {
    const ctx = c.getContext("2d");
    const { data } = ctx.getImageData(0, 0, 224, 224);
    const out = new Float32Array(3 * 224 * 224);
    const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
    const plane = 224 * 224;
    for (let i = 0; i < plane; i++) {
      out[i] = (data[i * 4] / 255 - mean[0]) / std[0];
      out[plane + i] = (data[i * 4 + 1] / 255 - mean[1]) / std[1];
      out[2 * plane + i] = (data[i * 4 + 2] / 255 - mean[2]) / std[2];
    }
    return out;
  }

  function drawCroppedToCanvas(source, w, h, faceCrop, box = null) {
    let sx = 0, sy = 0, sw = w, sh = h;
    if (box && box.sw > 10 && box.sh > 10) {
      sx = box.sx; sy = box.sy; sw = box.sw; sh = box.sh;
    } else if (faceCrop) {
      const side = Math.min(w, h) * 0.82;
      sx = (w - side) / 2;
      sy = Math.max(0, (h - side) * 0.35);
      sw = side; sh = side;
    } else {
      const side = Math.min(w, h);
      sx = (w - side) / 2;
      sy = (h - side) / 2;
      sw = side; sh = side;
    }
    const c = document.createElement("canvas");
    c.width = 224; c.height = 224;
    c.getContext("2d").drawImage(source, sx, sy, sw, sh, 0, 0, 224, 224);
    return c;
  }

  async function imageToTensor(file, faceCrop) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const box = faceCrop ? await detectFaceBox(img, img.naturalWidth, img.naturalHeight) : null;
      return {
        tensor: canvasToTensor(drawCroppedToCanvas(img, img.naturalWidth, img.naturalHeight, faceCrop, box)),
        face_found: Boolean(box && box.detected),
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function runVisionTensor(task, tensorData) {
    const ort = await loadOrt();
    const session = await getOnnxSession(task);
    const inputName = session.inputNames[0];
    const feeds = { [inputName]: new ort.Tensor("float32", tensorData, [1, 3, 224, 224]) };
    const results = await session.run(feeds);
    const logitsKey = session.outputNames.includes("logits") ? "logits" : session.outputNames[0];
    const probs = softmax(results[logitsKey].data);
    const classes = MODEL_CLASSES[task];
    const ranked = classes
      .map((label, i) => ({ label, probability: Number(probs[i].toFixed(4)) }))
      .sort((a, b) => b.probability - a.probability);
    const top = ranked[0].probability;
    const second = ranked[1]?.probability || 0;
    const embedding = results.embedding ? Array.from(results.embedding.data) : null;
    return {
      success: true,
      task,
      predictions: ranked,
      probsByClass: Object.fromEntries(classes.map((c, i) => [c, probs[i]])),
      embedding,
      uncertain: (top - second) < 0.15 || top < 0.6,
      confidence: Number(top.toFixed(4)),
      margin: Number((top - second).toFixed(4)),
    };
  }

  async function extractVideoFeatures(videoFile, onProgress) {
    const progress = (msg) => { try { if (onProgress) onProgress(msg); } catch {} };
    const url = URL.createObjectURL(videoFile);
    const vid = document.createElement("video");
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = "auto";
    vid.src = url;
    try {
      progress("Video yükleniyor…");
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Video meta verisi okunamadı (desteklenmeyen kodek olabilir).")), 15000);
        vid.onloadeddata = () => { clearTimeout(timer); resolve(); };
        vid.onerror = () => { clearTimeout(timer); reject(new Error("Video dosyası tarayıcıda açılamadı (MP4/WebM/MOV deneyin).")); };
      });
      const dur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 1;
      const vw = vid.videoWidth || 224, vh = vid.videoHeight || 224;
      const numFrames = dur < 1.2 ? 2 : Math.min(8, Math.max(4, Math.round(dur)));
      const timestamps = Array.from({ length: numFrames }, (_, i) => {
        const frac = numFrames === 1 ? 0.5 : (0.1 + (0.8 * i) / (numFrames - 1));
        return Math.min(Math.max(0.05, dur * frac), Math.max(0.05, dur - 0.05));
      });

      const frameEmbeddings = [];
      const emotionSum = Object.fromEntries(MODEL_CLASSES.emotion.map((c) => [c, 0]));
      let asdProbSum = 0;

      for (let i = 0; i < timestamps.length; i++) {
        progress(`Video kareleri analiz ediliyor (${i + 1}/${timestamps.length})…`);
        await new Promise((resolve) => {
          const tmr = setTimeout(resolve, 2500);
          vid.onseeked = () => { clearTimeout(tmr); resolve(); };
          try { vid.currentTime = timestamps[i]; } catch { clearTimeout(tmr); resolve(); }
        });
        const faceTensor = canvasToTensor(drawCroppedToCanvas(vid, vw, vh, true));
        const fullTensor = canvasToTensor(drawCroppedToCanvas(vid, vw, vh, false));
        const asdRes = await runVisionTensor("asd_binary", faceTensor);
        const emoRes = await runVisionTensor("emotion", fullTensor);
        if (asdRes.embedding) frameEmbeddings.push(asdRes.embedding);
        asdProbSum += asdRes.probsByClass.autistic || 0;
        for (const c of MODEL_CLASSES.emotion) {
          emotionSum[c] += emoRes.probsByClass[c] || 0;
        }
      }

      const n = Math.max(1, frameEmbeddings.length);
      const dim = frameEmbeddings[0]?.length || 512;
      const meanEmb = new Array(dim).fill(0);
      for (const emb of frameEmbeddings) {
        for (let d = 0; d < dim; d++) meanEmb[d] += emb[d] / n;
      }
      // Mean temporal std across embedding dimensions (captures facial dynamics over clip)
      let varAcc = 0;
      if (frameEmbeddings.length > 1) {
        for (let d = 0; d < dim; d++) {
          let s2 = 0;
          for (const emb of frameEmbeddings) { const diff = emb[d] - meanEmb[d]; s2 += diff * diff; }
          varAcc += Math.sqrt(s2 / frameEmbeddings.length);
        }
      }
      const temporalStd = Number((varAcc / dim).toFixed(4));
      const emoDist = {};
      let dominant = "neutral", maxE = -1;
      for (const c of MODEL_CLASSES.emotion) {
        const avg = Number((emotionSum[c] / timestamps.length).toFixed(4));
        emoDist[c] = avg;
        if (avg > maxE) { maxE = avg; dominant = c; }
      }
      return {
        embedding: meanEmb.map((x) => Number(x.toFixed(5))),
        summary: {
          media_type: "video",
          duration_sec: Number(dur.toFixed(1)),
          frames_sampled: timestamps.length,
          embedding_dim: dim,
          temporal_std: temporalStd,
          mean_asd_prob: Number((asdProbSum / timestamps.length).toFixed(4)),
          dominant_emotion: dominant,
          emotion_distribution: emoDist,
        },
      };
    } finally {
      vid.pause();
      vid.removeAttribute("src");
      vid.load();
      URL.revokeObjectURL(url);
    }
  }

  function softmax(logits) {
    const arr = Array.from(logits);
    const max = Math.max(...arr);
    const exps = arr.map((v) => Math.exp(v - max));
    const sum = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => e / sum);
  }

  async function runVisionModel(task, file) {
    const { tensor, face_found } = await imageToTensor(file, task === "asd_binary");
    reportExtractProgress(task === "asd_binary" ? "Görsel analiz ediliyor…" : "Duygu analizi yapılıyor…");
    const res = await runVisionTensor(task, tensor);
    res.face_found = face_found;
    return res;
  }

  // Browser-side MediaPipe FaceLandmarker (478 landmarks — shares cached singleton with detectFaceBox)
  async function runBrowserLandmarks(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const landmarker = await ensureMediaPipeLandmarker();
      const res = landmarker.detect(img);
      if (!res.faceLandmarks || !res.faceLandmarks.length) {
        return { success: false, error: "Görselde yüz bulunamadı." };
      }
      const pts = res.faceLandmarks[0];
      const idxGroups = {
        face_oval: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109],
        left_eye: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246],
        right_eye: [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398],
        left_eyebrow: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],
        right_eyebrow: [300, 293, 334, 296, 336, 285, 295, 282, 283, 276],
        nose: [1, 2, 98, 327, 168, 6, 197, 195, 5, 4, 19, 94],
        lips: [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 78, 191, 80, 81, 82, 13, 312, 311, 310, 415],
      };
      const regions = {};
      for (const [k, ids] of Object.entries(idxGroups)) {
        regions[k] = ids.map((i) => [pts[i].x, pts[i].y]);
      }
      const d2 = (a, b) => Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y);
      const d3 = (a, b) => Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y, (pts[a].z - pts[b].z));
      const faceW = Math.max(1e-5, d2(234, 454));
      const faceW3 = Math.max(1e-5, d3(234, 454));
      const measures = {
        inter_ocular_ratio: Number((d2(33, 263) / faceW).toFixed(3)),
        mouth_width_ratio: Number((d2(61, 291) / faceW).toFixed(3)),
        eye_aspect_left: Number((d2(159, 145) / Math.max(1e-5, d2(33, 133))).toFixed(3)),
        eye_aspect_right: Number((d2(386, 374) / Math.max(1e-5, d2(362, 263))).toFixed(3)),
        eyebrow_height_ratio: Number((((d2(105, 159) + d2(334, 386)) / 2) / faceW).toFixed(3)),
        face_symmetry: Number(Math.max(0, 1 - Math.abs(d2(1, 234) - d2(1, 454)) / faceW).toFixed(3)),
        jaw_width_ratio: Number((d2(172, 397) / faceW).toFixed(3)),
      };
      const pose_invariant_measures = {
        inter_ocular_3d: Number((d3(33, 263) / faceW3).toFixed(3)),
        mouth_width_3d: Number((d3(61, 291) / faceW3).toFixed(3)),
        nose_length_3d: Number((d3(168, 1) / faceW3).toFixed(3)),
        face_height_3d: Number((d3(10, 152) / faceW3).toFixed(3)),
        jaw_width_3d: Number((d3(172, 397) / faceW3).toFixed(3)),
      };
      const yaw = Number((((pts[1].x - (pts[234].x + pts[454].x) / 2) / faceW) * 90).toFixed(1));
      const pitch = Number((((pts[1].y - (pts[10].y + pts[152].y) / 2) / Math.max(1e-5, d2(10, 152))) * 60).toFixed(1));
      const roll = Number((Math.atan2(pts[263].y - pts[33].y, pts[263].x - pts[33].x) * 180 / Math.PI).toFixed(1));
      return {
        success: true,
        face_found: true,
        method: "MediaPipe FaceLandmarker (tarayıcı içi 478 nokta)",
        regions,
        measures,
        pose_invariant_measures,
        head_pose_deg: { yaw, pitch, roll },
        reconstruction: null,
        reconstruction_status: { configured: false, reason: "Statik tarayıcı modunda MediaPipe 478 noktalı yüz geometrisi cihaz içinde çalışır (DECA 3B ağı yerel Python sunucusu gerektirir)." },
      };
    } catch (err) {
      return { success: false, error: "Tarayıcı içi MediaPipe yüklenemedi: " + (err.message || err) };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // ---------------- PII Filter (matches expert_store.py) ----------------
  const PII_RULES = [
    [/[\w.+-]+@[\w-]+\.[\w.-]+/, "e-posta adresi"],
    [/https?:\/\/|www\./i, "web adresi"],
    [/(?:\+?\d[\s().-]?){10,}/, "telefon / kimlik numarası"],
    [/\b\d{11}\b/, "T.C. kimlik numarası"],
  ];
  function checkPII(text) {
    for (const [rx, label] of PII_RULES) {
      if (rx.test(text || "")) return `Metinde kişisel bilgi (${label}) tespit edildi; lütfen kaldırıp tekrar deneyin.`;
    }
    return null;
  }

  // ---------------- Response Builders ----------------
  function jsonRes(obj, status = 200) {
    return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
  }
  function csvRes(csvText, filename) {
    return new Response("\uFEFF" + csvText, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }
  function csvCell(v) {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function expertStatsFromList(list, meta) {
    const by_diagnosis = {};
    const experts = new Set();
    let withImg = 0, recent7 = 0;
    const weekAgo = nowSec() - 7 * 86400;
    for (const r of list) {
      by_diagnosis[r.diagnosis] = (by_diagnosis[r.diagnosis] || 0) + 1;
      if (r.expert_code || r.owner_email) experts.add(r.expert_code || r.owner_email);
      if (r.has_features) withImg++;
      if ((r.created_ts || 0) >= weekAgo) recent7++;
    }
    return {
      total: list.length,
      with_image_features: withImg,
      experts: experts.size,
      recent_7d: recent7,
      by_diagnosis,
      labels: meta ? { diagnoses: meta.diagnoses, instruments: meta.instruments, severities: meta.severities, sexes: meta.sexes } : undefined,
    };
  }
  function expertStats(st, meta) {
    return expertStatsFromList(st.expert_contributions, meta);
  }

  async function fetchAllContributions(st) {
    try {
      const cloud = await loadCloud();
      const cloudList = await cloud.listContributions();
      const seen = new Set(cloudList.map((r) => r.id));
      return [...cloudList, ...st.expert_contributions.filter((r) => !seen.has(r.id))];
    } catch {
      return st.expert_contributions;
    }
  }

  function buildContributionsCsv(list, meta) {
    const findingKeys = Object.keys(meta.findings || {});
    const hasEmb = list.some((r) => Array.isArray(r.embedding_512) && r.embedding_512.length === 512);
    const cols = [
      "id", "created_at", "owner_email", "expert_code", "age_years", "sex",
      "diagnosis", "instrument", "severity", "aq10_score",
      ...Array.from({ length: 10 }, (_, i) => `a${i + 1}`),
      ...findingKeys.map((k) => `f_${k}`),
      "findings_yes", "history", "media_type", "has_features", "face_found", "embedding_dim",
      "video_duration_sec", "video_frames_sampled", "video_dominant_emotion", "video_temporal_std",
      ...(hasEmb ? Array.from({ length: 512 }, (_, i) => `emb_${i}`) : []),
    ];
    const lines = [cols.join(",")];
    for (const r of list) {
      const fMap = Object.fromEntries((r.findings || []).map((f) => [f.key, f.state]));
      const vs = r.video_summary || {};
      const vals = [
        r.id, r.created_at, r.owner_email || "", r.expert_code || "", r.age_years, r.sex,
        r.diagnosis, r.instrument, r.severity || "", r.aq10_score ?? "",
        ...Array.from({ length: 10 }, (_, i) => (Array.isArray(r.aq10) ? r.aq10[i] : "")),
        ...findingKeys.map((k) => fMap[k] || "unknown"),
        r.findings_yes ?? 0, r.history || "", r.media_type || (r.has_features ? "photo" : "none"),
        r.has_features ? 1 : 0, r.face_found ? 1 : 0, r.embedding_dim || 0,
        vs.duration_sec ?? "", vs.frames_sampled ?? "", vs.dominant_emotion || "", vs.temporal_std ?? "",
        ...(hasEmb ? Array.from({ length: 512 }, (_, i) => (Array.isArray(r.embedding_512) ? (r.embedding_512[i] ?? "") : "")) : []),
      ];
      lines.push(vals.map(csvCell).join(","));
    }
    return lines.join("\n");
  }

  function isExpertAuthed(st, headers) {
    const role = st.session.staff?.role;
    if (role === "expert" || role === "admin") return true;
    const code = (headers.get("X-Access-Code") || "").trim().toUpperCase();
    return code === DEMO_CODE;
  }

  function isAdminAuthed(st, headers) {
    if (st.session.staff?.role === "admin") return true;
    const code = (headers.get("X-Admin-Code") || "").trim().toUpperCase();
    return code === DEMO_CODE;
  }

  // ---------------- Main /api/* Router ----------------
  async function handleApi(rawUrl, init = {}) {
    const u = new URL(rawUrl, location.origin);
    let path = u.pathname;
    if (path.startsWith(BASE)) path = path.slice(BASE.length);
    const method = (init.method || "GET").toUpperCase();
    const headers = new Headers(init.headers || {});
    const st = loadState();

    const readJson = () => {
      if (!init.body) return {};
      if (typeof init.body === "string") { try { return JSON.parse(init.body); } catch { return {}; } }
      return {};
    };

    // ----- FAMILY CLOUD SYNC HELPERS -----
    const decodeHandoff = (tok) => {
      if (!tok) return null;
      try { return JSON.parse(decodeURIComponent(escape(atob(tok)))); } catch { return null; }
    };

    async function syncFamiliesToCloud(stateObj) {
      const staff = stateObj.session.staff;
      if (!staff || !staff.uid || !staff.cloud) return;
      try {
        const linked = {};
        for (const [fid, f] of Object.entries(stateObj.families || {})) {
          if (f.google_linked && (!f.google_uid || f.google_uid === staff.uid)) {
            linked[fid] = f;
          }
        }
        const cloud = await loadCloud();
        await cloud.saveCloudFamilies(staff.uid, {
          active_family_id: stateObj.session.active_family_id || null,
          families: linked,
        });
      } catch { /* non-fatal if offline or rules pending */ }
    }

    async function resolveGoogleProfileFromBody(body) {
      let prof = null;
      try { prof = JSON.parse(body.id_token || "null"); } catch {}
      if (!prof || !prof.uid) {
        const cloud = await loadCloud();
        prof = await cloud.getCloudProfile(true);
      }
      return prof;
    }

    async function attachGoogleFamilySession(stateObj, prof, handoffToken) {
      const scr = decodeHandoff(handoffToken);
      const staffUid = prof.uid;
      const emailClean = String(prof.email || "").trim().toLowerCase();

      // Merge cloud-saved families if available
      try {
        const cloud = await loadCloud();
        const remote = await cloud.loadCloudFamilies(staffUid);
        if (remote && remote.families && typeof remote.families === "object") {
          for (const [fid, rf] of Object.entries(remote.families)) {
            if (!stateObj.families[fid] || (rf.updated_at || 0) > (stateObj.families[fid].updated_at || 0)) {
              stateObj.families[fid] = { ...rf, google_linked: true, google_uid: staffUid, account_email: emailClean, account_name: prof.name || emailClean };
            }
          }
        }
      } catch { /* non-fatal */ }

      const myFamilies = Object.values(stateObj.families).filter((f) => f.google_linked && (!f.google_uid || f.google_uid === staffUid));
      let activeFam = myFamilies.find((f) => f.id === stateObj.session.active_family_id) || myFamilies[0] || null;
      let newCode = null;

      if (!activeFam) {
        const fid = uid();
        const code = randCode(5) + "-" + randCode(5);
        activeFam = {
          id: fid, code, created_at: nowSec(), updated_at: nowSec(),
          age_band: scr?.age ? ageBandFor(scr.age) : null,
          answers: null, domain_levels: null, overall_level: null, declared_level: null, level_source: null,
          screening: scr, research_consent: false,
          google_linked: true, google_uid: staffUid, account_email: emailClean, account_name: prof.name || emailClean,
          expert_level: null, expert_assessed_on: null, progress: {},
        };
        stateObj.families[fid] = activeFam;
        newCode = code;
      } else if (scr) {
        activeFam.screening = scr;
        if (!activeFam.age_band && scr.age) activeFam.age_band = ageBandFor(scr.age);
        activeFam.updated_at = nowSec();
      }

      const linkedIds = Object.values(stateObj.families)
        .filter((f) => f.google_linked && (!f.google_uid || f.google_uid === staffUid))
        .map((f) => f.id);
      stateObj.session.active_family_id = activeFam.id;
      stateObj.session.family_ids = [...new Set([...(stateObj.session.family_ids || []), ...linkedIds])].slice(-8);
      saveState(stateObj);
      await syncFamiliesToCloud(stateObj);
      return { fam: activeFam, newCode };
    }

    // ----- AUTH -----
    if (path === "/api/auth/config") {
      return jsonRes({ success: true, firebase: FIREBASE_PUBLIC_CONFIG, legacy: true });
    }
    if (path === "/api/auth/me") {
      const forceFresh = u.searchParams.get("fresh") === "1";
      const hasWarmStaff = Boolean(st.session.staff?.uid && st.session.staff?._synced_ms && (Date.now() - st.session.staff._synced_ms) < 120000);
      const syncAuthBg = async () => {
        try {
          const cloud = await loadCloud();
          const cp = await cloud.getCloudProfile();
          if (cp) {
            const stNow = loadState();
            const effectiveRole = resolveLocalRole(stNow, cp.email, cp.role);
            stNow.session.staff = {
              uid: cp.uid, email: cp.email, name: cp.name, role: effectiveRole,
              requested_role: effectiveRole === "parent" ? (cp.requested_role || "") : "",
              cloud: true, _synced_ms: Date.now(),
            };
            saveState(stNow);
            return stNow.session.staff;
          }
        } catch { /* fallback to local session */ }
        return null;
      };
      if (hasWarmStaff && !forceFresh) {
        syncAuthBg(); // non-blocking background refresh
      } else {
        const updated = await syncAuthBg();
        if (updated) st.session.staff = updated;
      }
      const fam = st.session.active_family_id ? st.families[st.session.active_family_id] : null;
      return jsonRes({
        success: true,
        firebase: FIREBASE_PUBLIC_CONFIG,
        legacy: true,
        staff: st.session.staff,
        family: fam ? { google_linked: Boolean(fam.google_linked), has_profile: Boolean(fam.answers) } : null,
      });
    }
    if ((path === "/api/auth/google" || path === "/api/auth/staff-login") && method === "POST") {
      const body = readJson();
      let prof = null;
      try { prof = await resolveGoogleProfileFromBody(body); } catch (e) {
        return jsonRes({ success: false, error: e.message || "Google oturumu doğrulanamadı." }, 401);
      }
      if (!prof || !prof.uid) return jsonRes({ success: false, error: "Google girişi tamamlanamadı." }, 401);
      const emailClean = String(prof.email || "").trim().toLowerCase();
      const effectiveRole = resolveLocalRole(st, emailClean, prof.role);
      st.session.staff = {
        uid: prof.uid, email: emailClean, name: prof.name || emailClean,
        role: effectiveRole, requested_role: effectiveRole === "parent" ? (prof.requested_role || "") : "",
        cloud: true, firestoreError: prof._firestoreError || "", _synced_ms: Date.now(),
      };
      // Consume local invite if applied and sync user record locally
      if (effectiveRole !== "parent") {
        st.invites = (st.invites || []).filter((i) => String(i.email || "").trim().toLowerCase() !== emailClean);
      }
      const idx = st.users.findIndex((x) => x.uid === prof.uid || (emailClean && String(x.email || "").toLowerCase() === emailClean));
      const uRow = { uid: prof.uid, email: emailClean, name: prof.name || emailClean, role: effectiveRole, requested_role: effectiveRole === "parent" ? (prof.requested_role || "") : "", created_at: prof.created_at || nowSec(), last_login: nowSec() };
      if (idx >= 0) st.users[idx] = uRow; else st.users.unshift(uRow);
      saveState(st);

      let newCode = null;
      if (effectiveRole === "parent" && path === "/api/auth/google") {
        const resFam = await attachGoogleFamilySession(st, prof, body.handoff);
        newCode = resFam.newCode;
      }
      const redirect = effectiveRole === "admin" ? "/yonetim" : (effectiveRole === "expert" ? "/expert" : "/learn");
      try { hydrateHeader(); if (window.__AL_I18N_APPLY) window.__AL_I18N_APPLY(); } catch {}
      return jsonRes({ success: true, role: effectiveRole, name: prof.name, email: emailClean, requested_role: st.session.staff.requested_role, new_code: newCode, redirect });
    }
    if (path === "/api/auth/demo-login" && method === "POST") {
      const { role } = readJson();
      if (role === "admin") {
        st.session.staff = { uid: "demo-admin", email: "admin@autilearn.demo", name: "Yönetici (Demo)", role: "admin", requested_role: "", _synced_ms: Date.now() };
        saveState(st);
        try { hydrateHeader(); if (window.__AL_I18N_APPLY) window.__AL_I18N_APPLY(); } catch {}
        return jsonRes({ success: true, role: "admin", redirect: "/yonetim" });
      }
      if (role === "expert") {
        st.session.staff = { uid: "demo-expert", email: "uzman@autilearn.demo", name: "Klinik Uzman (Demo)", role: "expert", requested_role: "", _synced_ms: Date.now() };
        saveState(st);
        try { hydrateHeader(); if (window.__AL_I18N_APPLY) window.__AL_I18N_APPLY(); } catch {}
        return jsonRes({ success: true, role: "expert", redirect: "/expert" });
      }
      // parent demo
      st.session.staff = { uid: "demo-parent", email: "aile@autilearn.demo", name: "Aile (Demo)", role: "parent", requested_role: "", _synced_ms: Date.now() };
      if (!st.session.active_family_id) {
        const fid = uid();
        const code = randCode(5) + "-" + randCode(5);
        st.families[fid] = { id: fid, code, created_at: nowSec(), age_band: null, answers: null, domain_levels: null, overall_level: null, declared_level: null, level_source: null, screening: null, research_consent: false, google_linked: true, progress: {} };
        st.session.active_family_id = fid;
        st.session.family_ids = [fid];
      }
      saveState(st);
      try { hydrateHeader(); if (window.__AL_I18N_APPLY) window.__AL_I18N_APPLY(); } catch {}
      return jsonRes({ success: true, role: "parent", redirect: "/learn" });
    }
    if ((path === "/api/auth/logout" || path === "/api/auth/staff-logout") && method === "POST") {
      try { const cloud = await loadCloud(); await cloud.signOutGoogle(); } catch {}
      st.session = { active_family_id: null, family_ids: [], staff: null };
      saveState(st);
      try { sessionStorage.removeItem("expertCode"); sessionStorage.removeItem("adminCode"); } catch {}
      return jsonRes({ success: true });
    }
    if (path === "/api/auth/request-expert" && method === "POST") {
      if (!st.session.staff) return jsonRes({ success: false, error: "Önce Google ile giriş yapın." }, 401);
      try { const cloud = await loadCloud(); await cloud.requestExpertRole(); } catch {}
      st.session.staff.requested_role = "expert";
      const u = st.users.find((x) => x.uid === st.session.staff.uid);
      if (u) u.requested_role = "expert";
      saveState(st);
      return jsonRes({ success: true });
    }

    // ----- PUBLIC SPECIALIST DIRECTORY (/api/public/experts*) -----
    if (path === "/api/public/experts" && method === "GET") {
      const cachedOnly = u.searchParams.get("cached") === "1";
      const localList = Object.values(st.expert_profiles || {}).filter((lp) => lp.published);
      if (cachedOnly) {
        const cached = Array.isArray(st.public_experts_cache) ? st.public_experts_cache : [];
        const seenC = new Set(cached.map((p) => p.uid));
        const mergedC = [...cached, ...localList.filter((lp) => !seenC.has(lp.uid))];
        return jsonRes({ success: true, profiles: mergedC, cached: true });
      }
      window.__alProgress?.start();
      let profiles = [];
      try {
        const cloud = await loadCloud();
        profiles = await cloud.listPublishedExpertProfiles();
        st.public_experts_cache = profiles;
        saveState(st);
      } catch {
        profiles = Array.isArray(st.public_experts_cache) ? [...st.public_experts_cache] : [];
      } finally {
        window.__alProgress?.done();
      }
      const seen = new Set(profiles.map((p) => p.uid));
      for (const lp of localList) {
        if (!seen.has(lp.uid)) profiles.push(lp);
      }
      return jsonRes({ success: true, profiles, cached: false });
    }
    const pubExpMatch = path.match(/^\/api\/public\/experts\/([^/]+)$/);
    if (pubExpMatch && method === "GET") {
      const targetUid = decodeURIComponent(pubExpMatch[1]);
      let profile = null;
      try {
        const cloud = await loadCloud();
        profile = await cloud.getPublicExpertProfile(targetUid);
      } catch {}
      if (!profile && st.expert_profiles?.[targetUid]?.published) {
        profile = st.expert_profiles[targetUid];
      }
      return profile ? jsonRes({ success: true, profile }) : jsonRes({ success: false, error: "Uzman profili bulunamadı." }, 404);
    }

    // ----- AI / SCREENING / RESEARCH -----
    if (path === "/api/screen-demo" && method === "POST") {
      const fd = init.body instanceof FormData ? init.body : new FormData();
      const answers = [];
      for (let i = 1; i <= 10; i++) {
        const v = fd.get(`a${i}`);
        if (v !== "0" && v !== "1") return jsonRes({ success: false, error: `Soru ${i} yanıtsız.` }, 400);
        answers.push(Number(v));
      }
      const age = Number(fd.get("age") || 8);
      const sex = String(fd.get("sex") || "unknown");
      const jaundice = String(fd.get("jaundice") || "unknown");
      const familyAsd = String(fd.get("family_asd") || "unknown");
      const { prob: qProb, fusion } = await predictTabular(answers, age, sex, jaundice, familyAsd);

      let faceProb = null;
      const img = fd.get("image");
      if (img && typeof img === "object" && img.size > 0) {
        const vis = await runVisionModel("asd_binary", img);
        faceProb = vis.probsByClass.autistic;
      }
      const fused = faceProb !== null ? (fusion.face_weight * faceProb + fusion.questionnaire_weight * qProb) : qProb;
      const band = fused < 0.35 ? "düşük" : fused < 0.65 ? "orta" : "yüksek";
      const aq10 = answers.reduce((a, b) => a + b, 0);
      const handoff = btoa(unescape(encodeURIComponent(JSON.stringify({ aq10_score: aq10, band, age: Number.isFinite(age) ? Math.round(age) : null, sex, at: Math.floor(nowSec()) }))));
      return jsonRes({
        success: true,
        handoff,
        aq10_score: aq10,
        aq10_cutoff: 6,
        questionnaire_prob: Number(qProb.toFixed(4)),
        face_prob: faceProb !== null ? Number(faceProb.toFixed(4)) : null,
        fused_prob: Number(fused.toFixed(4)),
        risk_band: band,
        fusion_weights: fusion,
        disclaimer: "Tarama destek skorudur; tanı değildir. Tüm hesaplama tarayıcınızda cihaz içinde yapıldı; yüksek skor uzman değerlendirmesi önerisi anlamına gelir.",
      });
    }

    if ((path === "/api/asd-demo" || path === "/api/emotion-demo") && method === "POST") {
      const fd = init.body instanceof FormData ? init.body : new FormData();
      const img = fd.get("image");
      if (!img || !img.size) return jsonRes({ success: false, error: "Görsel dosyası gerekli." }, 400);
      try {
        const task = path === "/api/asd-demo" ? "asd_binary" : "emotion";
        return jsonRes(await runVisionModel(task, img));
      } catch (e) {
        return jsonRes({ success: false, error: e.message || "Model çalıştırılamadı." }, 500);
      }
    }

    if (path === "/api/landmarks" && method === "POST") {
      const fd = init.body instanceof FormData ? init.body : new FormData();
      const img = fd.get("image");
      if (!img || !img.size) return jsonRes({ success: false, error: "Görsel dosyası gerekli." }, 400);
      const out = await runBrowserLandmarks(img);
      return jsonRes(out, out.success ? 200 : 422);
    }

    // ----- FAMILY PORTAL (/api/learn/*) -----
    if (path === "/api/learn/login-google" && method === "POST") {
      const body = readJson();
      let prof = null;
      try { prof = await resolveGoogleProfileFromBody(body); } catch (e) {
        return jsonRes({ success: false, error: e.message || "Google oturumu doğrulanamadı." }, 401);
      }
      if (!prof || !prof.uid) return jsonRes({ success: false, error: "Google girişi tamamlanamadı." }, 401);
      const emailClean = String(prof.email || "").trim().toLowerCase();
      const effectiveRole = resolveLocalRole(st, emailClean, prof.role);
      st.session.staff = {
        uid: prof.uid, email: emailClean, name: prof.name || emailClean,
        role: effectiveRole, requested_role: effectiveRole === "parent" ? (prof.requested_role || "") : "",
        cloud: true,
      };
      const resFam = await attachGoogleFamilySession(st, prof, body.handoff);
      return jsonRes({ success: true, code: resFam.fam.code, new_code: resFam.newCode });
    }

    if (path === "/api/learn/link-google" && method === "POST") {
      const body = readJson();
      let prof = null;
      try { prof = await resolveGoogleProfileFromBody(body); } catch (e) {
        return jsonRes({ success: false, error: e.message || "Google oturumu doğrulanamadı." }, 401);
      }
      if (!prof || !prof.uid) return jsonRes({ success: false, error: "Google girişi tamamlanamadı." }, 401);
      const emailClean = String(prof.email || "").trim().toLowerCase();
      const effectiveRole = resolveLocalRole(st, emailClean, prof.role);
      st.session.staff = {
        uid: prof.uid, email: emailClean, name: prof.name || emailClean,
        role: effectiveRole, requested_role: effectiveRole === "parent" ? (prof.requested_role || "") : "",
        cloud: true,
      };
      let fam = st.families[st.session.active_family_id];
      if (!fam) {
        const resFam = await attachGoogleFamilySession(st, prof, body.handoff);
        fam = resFam.fam;
      } else {
        fam.google_linked = true;
        fam.google_uid = prof.uid;
        fam.account_email = emailClean;
        fam.account_name = prof.name || emailClean;
        fam.updated_at = nowSec();
        saveState(st);
        await syncFamiliesToCloud(st);
      }
      return jsonRes({ success: true, email: emailClean, code: fam.code });
    }

    if (path === "/api/learn/unlink-google" && method === "POST") {
      const fam = st.families[st.session.active_family_id];
      if (fam) {
        fam.google_linked = false;
        delete fam.google_uid;
        delete fam.account_email;
        delete fam.account_name;
        fam.updated_at = nowSec();
        saveState(st);
        await syncFamiliesToCloud(st);
      }
      return jsonRes({ success: true });
    }

    if (path === "/api/learn/family" && method === "POST") {
      const body = readJson();
      const fid = uid();
      const code = randCode(5) + "-" + randCode(5);
      const scr = decodeHandoff(body.handoff);
      st.families[fid] = {
        id: fid, code, created_at: nowSec(),
        age_band: scr?.age ? ageBandFor(scr.age) : null,
        answers: null, domain_levels: null, overall_level: null, declared_level: null, level_source: null,
        screening: scr, research_consent: false, google_linked: false,
        expert_level: null, expert_assessed_on: null, progress: {},
      };
      st.session.active_family_id = fid;
      st.session.family_ids = [...(st.session.family_ids || []).filter((x) => x !== fid), fid].slice(-8);
      saveState(st);
      return jsonRes({ success: true, code, screening: Boolean(scr) }, 200);
    }

    if (path === "/api/learn/family" && method === "DELETE") {
      const fid = st.session.active_family_id;
      if (fid && st.families[fid]) delete st.families[fid];
      st.session.family_ids = (st.session.family_ids || []).filter((x) => x !== fid);
      st.session.active_family_id = st.session.family_ids[0] || null;
      saveState(st);
      await syncFamiliesToCloud(st);
      return jsonRes({ success: true });
    }

    if (path === "/api/learn/login" && method === "POST") {
      const body = readJson();
      const target = normCode(body.code);
      const found = Object.values(st.families).find((f) => normCode(f.code) === target);
      if (!found) return jsonRes({ success: false, error: "Bu tarayıcıda bu aile koduna ait kayıt bulunamadı. Yeni aile kodu oluşturabilirsiniz." }, 404);
      const scr = decodeHandoff(body.handoff);
      if (scr) {
        found.screening = scr;
        if (!found.age_band && scr.age) found.age_band = ageBandFor(scr.age);
      }
      st.session.active_family_id = found.id;
      st.session.family_ids = [...(st.session.family_ids || []).filter((x) => x !== found.id), found.id].slice(-8);
      saveState(st);
      return jsonRes({ success: true });
    }

    if (path === "/api/learn/logout" && method === "POST") {
      st.session.active_family_id = null;
      saveState(st);
      return jsonRes({ success: true });
    }

    if (path === "/api/learn/children" && method === "POST") {
      const body = readJson();
      const fid = uid();
      const code = randCode(5) + "-" + randCode(5);
      const scr = decodeHandoff(body.handoff);
      const isLinked = Boolean(st.session.staff?.cloud);
      st.families[fid] = {
        id: fid, code, created_at: nowSec(), updated_at: nowSec(),
        age_band: scr?.age ? ageBandFor(scr.age) : null,
        answers: null, domain_levels: null, overall_level: null, declared_level: null, level_source: null,
        screening: scr, research_consent: false,
        google_linked: isLinked,
        google_uid: isLinked ? st.session.staff.uid : undefined,
        account_email: isLinked ? st.session.staff.email : undefined,
        account_name: isLinked ? st.session.staff.name : undefined,
        expert_level: null, expert_assessed_on: null, progress: {},
      };
      st.session.active_family_id = fid;
      st.session.family_ids = [...(st.session.family_ids || []).filter((x) => x !== fid), fid].slice(-8);
      saveState(st);
      if (isLinked) syncFamiliesToCloud(st);
      return jsonRes({ success: true, code, family_id: fid });
    }

    if (path === "/api/learn/switch" && method === "POST") {
      const { family_id } = readJson();
      if (!st.families[family_id]) return jsonRes({ success: false, error: "Çocuk kaydı bulunamadı." }, 404);
      st.session.active_family_id = family_id;
      saveState(st);
      return jsonRes({ success: true });
    }

    if (path === "/api/learn/screening" && method === "POST") {
      const fam = st.families[st.session.active_family_id];
      if (!fam) return jsonRes({ success: false, error: "Önce aile kodu oluşturun." }, 401);
      const scr = decodeHandoff(readJson().token);
      if (!scr) return jsonRes({ success: false, error: "Tarama sonucu okunamadı." }, 400);
      fam.screening = scr;
      if (!fam.age_band && scr.age) fam.age_band = ageBandFor(scr.age);
      saveState(st);
      return jsonRes({ success: true });
    }

    if (path === "/api/learn/profile" && method === "POST") {
      let fam = st.families[st.session.active_family_id];
      if (!fam) {
        const fid = uid();
        const code = randCode(5) + "-" + randCode(5);
        fam = { id: fid, code, created_at: nowSec(), age_band: null, answers: null, domain_levels: null, overall_level: null, declared_level: null, level_source: null, screening: null, research_consent: false, google_linked: false, expert_level: null, expert_assessed_on: null, progress: {} };
        st.families[fid] = fam;
        st.session.active_family_id = fid;
        st.session.family_ids = [...(st.session.family_ids || []), fid].slice(-8);
      }
      const body = readJson();
      try {
        const scored = scoreProfile(body.answers);
        const declared = body.declared_level ? Number(body.declared_level) : null;
        const overall = fam.expert_level || declared || scored.suggested_level;
        const source = fam.expert_level ? "expert_confirmed" : (declared ? "parent_reported_clinical" : "profile_suggestion");
        fam.age_band = body.age_band;
        fam.answers = body.answers;
        fam.domain_levels = scored.domain_levels;
        fam.declared_level = declared;
        fam.overall_level = overall;
        fam.level_source = source;
        fam.updated_at = nowSec();
        saveState(st);
        if (fam.google_linked) syncFamiliesToCloud(st);
        return jsonRes({ success: true, ...scored, overall_level: overall, level_source: source });
      } catch (e) {
        return jsonRes({ success: false, error: e.message }, 400);
      }
    }

    if (path === "/api/learn/progress" && method === "POST") {
      let fam = st.families[st.session.active_family_id];
      if (!fam) {
        const fid = uid();
        fam = { id: fid, code: randCode(5) + "-" + randCode(5), created_at: nowSec(), age_band: "child", answers: Array(15).fill(1), domain_levels: { iletisim: 2, sosyal: 2, duyusal: 2, davranis: 2, gunluk: 2 }, overall_level: 2, declared_level: null, level_source: "profile_suggestion", screening: null, research_consent: false, google_linked: false, expert_level: null, expert_assessed_on: null, progress: {} };
        st.families[fid] = fam;
        st.session.active_family_id = fid;
        st.session.family_ids = [fid];
      }
      const { lesson_id, done } = readJson();
      fam.progress = fam.progress || {};
      if (done) fam.progress[lesson_id] = nowSec();
      else delete fam.progress[lesson_id];
      fam.updated_at = nowSec();
      saveState(st);
      if (fam.google_linked) syncFamiliesToCloud(st);
      const meta = await getMeta();
      const plan = buildRoadmap(meta, st, fam);
      return jsonRes({ success: true, done: plan.done, total: plan.total });
    }

    if (path === "/api/learn/claim" && method === "POST") {
      const fam = st.families[st.session.active_family_id];
      if (!fam) return jsonRes({ success: false, error: "Önce aile oturumu açın." }, 401);
      const { code, consent } = readJson();
      if (!consent) return jsonRes({ success: false, error: "Devam etmek için onay kutusunu işaretleyin." }, 400);
      const target = normCode(code);
      let item = null;
      try {
        const cloud = await loadCloud();
        const res = await cloud.claimShareCodeCloud(target);
        if (res && res.error) return jsonRes({ success: false, error: res.error }, 400);
        if (res) item = res;
      } catch {}
      if (!item) {
        item = st.share_codes.find((s) => normCode(s.code) === target && s.status === "open");
        if (item) {
          item.status = "claimed";
          item.claimed_family_id = fam.id;
          item.claimed_at = nowSec();
        }
      }
      if (!item) return jsonRes({ success: false, error: "Geçersiz veya kullanılmış paylaşım kodu. (Uzman alanında yeni kod üretebilirsiniz.)" }, 404);
      fam.expert_level = item.level;
      fam.overall_level = item.level;
      fam.level_source = "expert_confirmed";
      fam.expert_assessed_on = item.assessed_on || null;
      fam.expert_profile_uid = item.owner_uid || null;
      fam.expert_name = item.created_by || null;
      if (item.age_band) fam.age_band = item.age_band;
      fam.updated_at = nowSec();
      saveState(st);
      if (fam.google_linked) syncFamiliesToCloud(st);
      return jsonRes({ success: true, level: item.level });
    }

    if (path === "/api/learn/consent" && method === "POST") {
      const fam = st.families[st.session.active_family_id];
      if (!fam) return jsonRes({ success: false, error: "Aktif aile oturumu yok." }, 401);
      fam.research_consent = Boolean(readJson().research);
      fam.updated_at = nowSec();
      saveState(st);
      if (fam.google_linked) syncFamiliesToCloud(st);
      return jsonRes({ success: true });
    }

    // ----- EXPERT AREA (/api/expert/*) -----
    if (path === "/api/expert/verify" && method === "POST") {
      if (!isExpertAuthed(st, headers)) return jsonRes({ success: false, error: "Erişim kodu geçersiz." }, 401);
      const meta = await getMeta();
      const allContribs = await fetchAllContributions(st);
      return jsonRes({ success: true, stats: expertStatsFromList(allContribs, meta) });
    }

    if (path === "/api/expert/profile") {
      if (!isExpertAuthed(st, headers)) return jsonRes({ success: false, error: "Yetkisiz." }, 401);
      const myUid = st.session.staff?.uid || "demo-expert";
      if (method === "GET") {
        let profile = null;
        try {
          const cloud = await loadCloud();
          profile = await cloud.getMyExpertProfile(myUid);
        } catch {}
        if (!profile) profile = st.expert_profiles?.[myUid] || null;
        if (!profile && st.session.staff) {
          profile = { uid: myUid, full_name: st.session.staff.name || "", contact_email: st.session.staff.email || "", published: true };
        }
        return jsonRes({ success: true, profile });
      }
      if (method === "POST") {
        const body = readJson();
        if (!String(body.full_name || "").trim()) return jsonRes({ success: false, error: "Ad ve soyad zorunludur." }, 400);
        if (!String(body.specialty || "").trim()) return jsonRes({ success: false, error: "Uzmanlık alanı zorunludur." }, 400);
        const rawPhoto = String(body.photo_url || "").trim();
        const safePhoto = (/^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/.test(rawPhoto) && rawPhoto.length <= 220000) || /^https:\/\/[^\s"'<>]{4,500}$/i.test(rawPhoto) ? rawPhoto : "";
        let saved = {
          uid: myUid,
          full_name: String(body.full_name || "").trim(),
          title: String(body.title || "").trim(),
          specialty: String(body.specialty || "").trim(),
          institution: String(body.institution || "").trim(),
          city: String(body.city || "").trim(),
          bio: String(body.bio || "").trim(),
          expertise_areas: Array.isArray(body.expertise_areas) ? body.expertise_areas : [],
          appointment_info: String(body.appointment_info || "").trim(),
          contact_email: String(body.contact_email || "").trim(),
          website: String(body.website || "").trim(),
          photo_url: safePhoto,
          published: Boolean(body.published),
          owner_email: st.session.staff?.email || "",
          updated_at: nowSec(),
        };
        let cloudOk = false;
        try {
          const cloud = await loadCloud();
          saved = await cloud.saveExpertProfile(myUid, saved);
          cloudOk = true;
        } catch {}
        st.expert_profiles = st.expert_profiles || {};
        st.expert_profiles[myUid] = saved;
        saveState(st);
        return jsonRes({ success: true, profile: saved, cloud: cloudOk });
      }
    }

    if (path === "/api/expert/share-codes") {
      if (!isExpertAuthed(st, headers)) return jsonRes({ success: false, error: "Yetkisiz." }, 401);
      const myUid = st.session.staff?.uid || "demo-expert";
      if (method === "GET") {
        let codes = st.share_codes;
        try {
          const cloud = await loadCloud();
          const cList = await cloud.listShareCodes(myUid);
          const seen = new Set(cList.map((c) => c.code));
          codes = [...cList, ...st.share_codes.filter((c) => !seen.has(c.code))];
        } catch {}
        return jsonRes({ success: true, codes });
      }
      if (method === "POST") {
        const body = readJson();
        const code = randCode(4) + "-" + randCode(4);
        const now = nowSec();
        const item = {
          code, code_prefix: code.slice(0, 4) + "…",
          owner_uid: myUid,
          owner_email: st.session.staff?.email || "",
          level: Number(body.level) || 1,
          age_band: body.age_band || "",
          assessed_on: body.assessed_on || "",
          created_by: st.session.staff?.name || "Uzman (Demo)",
          created_at: now, expires_at: now + 14 * 86400,
          status: "open", claimed_family_id: null, claimed_at: null,
        };
        try { const cloud = await loadCloud(); await cloud.saveShareCode(item); } catch {}
        st.share_codes.unshift(item);
        saveState(st);
        return jsonRes({ success: true, code, valid_days: 14 });
      }
    }

    if (path === "/api/expert/contribute" && method === "POST") {
      if (!isExpertAuthed(st, headers)) return jsonRes({ success: false, error: "Yetkisiz." }, 401);
      const meta = await getMeta();
      const fd = init.body instanceof FormData ? init.body : new FormData();
      const history = String(fd.get("history") || "");
      const expertCode = String(fd.get("expert_code") || "");
      const piiErr = checkPII(history) || checkPII(expertCode);
      if (piiErr) return jsonRes({ success: false, error: piiErr }, 400);

      const findings = [];
      let findingsYes = 0;
      for (const [fk, flabel] of Object.entries(meta.findings)) {
        const val = String(fd.get("f_" + fk) || "unknown");
        if (val === "yes") findingsYes++;
        findings.push({ key: fk, label: flabel, state: val });
      }
      const aq = [];
      for (let i = 1; i <= 10; i++) {
        const v = fd.get("a" + i);
        if (v === "0" || v === "1") aq.push(Number(v));
      }
      let image_summary = null;
      let video_summary = null;
      let imgEmbedding = null;
      let vidEmbedding = null;
      const reportProgress = (m) => { if (typeof window.__AUTILEARN_EXTRACT_PROGRESS === "function") window.__AUTILEARN_EXTRACT_PROGRESS(m); };

      const img = fd.get("image");
      if (img && typeof img === "object" && img.size > 0) {
        reportProgress("Fotoğraf analiz ediliyor…");
        try {
          const vis = await runVisionModel("asd_binary", img);
          imgEmbedding = vis.embedding ? vis.embedding.map((x) => Number(x.toFixed(5))) : null;
          if (!imgEmbedding) throw new Error("Görüntüden özellik vektörü çıkarılamadı.");
          image_summary = { face_found: Boolean(vis.face_found), embedding_dim: imgEmbedding.length, deca_reconstruction: false };
        } catch (e) {
          return jsonRes({ success: false, error: "Fotoğraf analiz edilemedi: " + (e?.message || e) }, 500);
        }
      }

      const vid = fd.get("video");
      if (vid && typeof vid === "object" && vid.size > 0) {
        try {
          const vRes = await extractVideoFeatures(vid, reportProgress);
          vidEmbedding = vRes.embedding;
          video_summary = vRes.summary;
        } catch (e) {
          return jsonRes({ success: false, error: e.message || "Video işlenemedi." }, 400);
        }
      }
      reportProgress("Kaydediliyor…");

      // Combine photo + video embeddings if both supplied
      let embedding = imgEmbedding || vidEmbedding || null;
      if (imgEmbedding && vidEmbedding && imgEmbedding.length === vidEmbedding.length) {
        embedding = imgEmbedding.map((v, i) => Number(((v + vidEmbedding[i]) / 2).toFixed(5)));
      }
      const media_type = (image_summary && video_summary) ? "photo+video" : (video_summary ? "video" : (image_summary ? "photo" : "none"));

      const ageYears = Number(fd.get("age_years") || 0);
      const sex = String(fd.get("sex") || "unknown");
      const diagnosis = String(fd.get("diagnosis") || "uncertain");
      const instrument = String(fd.get("instrument") || "clinical");
      const severity = String(fd.get("severity") || "");
      const recId = "REC-" + randCode(8);
      const rec = {
        id: recId,
        owner_uid: st.session.staff?.uid || "demo-expert",
        owner_email: st.session.staff?.email || "",
        created_at: nowIso(),
        created_ts: nowSec(),
        expert_code: expertCode || (st.session.staff?.name || "klinik-demo"),
        age_years: ageYears,
        age_months: Math.round(ageYears * 12),
        sex, sex_label: meta.sexes[sex] || sex,
        diagnosis, diagnosis_label: meta.diagnoses[diagnosis] || diagnosis,
        instrument, instrument_label: meta.instruments[instrument] || instrument,
        severity, severity_label: meta.severities[severity] || "Belirtilmedi",
        findings, findings_yes: findingsYes, findings_total: findings.length,
        history,
        aq10: aq.length === 10 ? aq : null,
        aq10_score: aq.length === 10 ? aq.reduce((a, b) => a + b, 0) : null,
        media_type,
        has_features: Boolean(image_summary || video_summary),
        has_video: Boolean(video_summary),
        video_summary: video_summary || null,
        face_found: Boolean(image_summary?.face_found || video_summary),
        has_deca: false,
        extractor: media_type === "photo+video"
          ? "ResNet-18 ONNX Fotoğraf + Video (tarayıcı içi)"
          : (media_type === "video" ? "ResNet-18 + Duygu ONNX Video (tarayıcı içi)" : (image_summary ? "ResNet-18 ONNX (tarayıcı içi)" : "")),
        embedding_dim: embedding ? embedding.length : 0,
        embedding_512: embedding || null,
      };
      try { const cloud = await loadCloud(); await cloud.saveContribution(rec); } catch {}
      st.expert_contributions.unshift(rec);
      saveState(st);
      const allContribs = await fetchAllContributions(st);
      return jsonRes({ success: true, id: recId, stats: expertStatsFromList(allContribs, meta), image_summary, video_summary });
    }

    if (path === "/api/expert/delete" && method === "POST") {
      if (!isExpertAuthed(st, headers)) return jsonRes({ success: false, error: "Yetkisiz." }, 401);
      const fd = init.body instanceof FormData ? init.body : new FormData();
      const id = String(fd.get("id") || "");
      try { const cloud = await loadCloud(); await cloud.deleteContribution(id, st.session.staff?.name || "Uzman"); } catch {}
      st.expert_contributions = st.expert_contributions.filter((r) => r.id !== id);
      saveState(st);
      const meta = await getMeta();
      const allContribs = await fetchAllContributions(st);
      return jsonRes({ success: true, stats: expertStatsFromList(allContribs, meta) });
    }

    if ((path === "/api/expert/export.csv" || path === "/api/admin/contributions.csv")) {
      const ok = path.startsWith("/api/admin") ? isAdminAuthed(st, headers) : isExpertAuthed(st, headers);
      if (!ok) return jsonRes({ success: false, error: "Yetkisiz." }, 401);
      const meta = await getMeta();
      const allContribs = await fetchAllContributions(st);
      return csvRes(buildContributionsCsv(allContribs, meta), "expert_contributions.csv");
    }

    // ----- EXPERT CURRICULUM REVIEW & MODULE PROPOSALS (/api/expert/curriculum, /reviews, /module-proposals) -----
    if (path === "/api/expert/curriculum" && method === "GET") {
      if (!isExpertAuthed(st, headers)) return jsonRes({ success: false, error: "Yetkisiz." }, 401);
      const meta = await getMeta();
      const mods = effectiveModules(meta, st);
      return jsonRes({
        success: true,
        modules: mods,
        phases: meta.phases,
        domains: meta.domains,
        levels: meta.levels,
        age_bands: meta.age_bands,
      });
    }

    if (path === "/api/expert/reviews") {
      if (!isExpertAuthed(st, headers)) return jsonRes({ success: false, error: "Yetkisiz." }, 401);
      const myUid = st.session.staff?.uid || "demo-expert";
      if (method === "GET") {
        let myReviews = (st.lesson_reviews || []).filter((r) => r.owner_uid === myUid);
        let myProposals = (st.module_proposals || []).filter((p) => p.owner_uid === myUid);
        try {
          const cloud = await loadCloud();
          const [cRev, cProp] = await Promise.all([
            cloud.listExpertReviews(myUid).catch(() => null),
            cloud.listModuleProposals(myUid).catch(() => null),
          ]);
          if (cRev) {
            const byId = new Map(myReviews.map((x) => [x.id, x]));
            for (const r of cRev) byId.set(r.id, r);
            myReviews = [...byId.values()].sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
          }
          if (cProp) {
            const byId = new Map(myProposals.map((x) => [x.id, x]));
            for (const p of cProp) byId.set(p.id, p);
            myProposals = [...byId.values()].sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
          }
        } catch {}
        return jsonRes({ success: true, reviews: myReviews, proposals: myProposals });
      }
      if (method === "POST") {
        const b = readJson();
        const targetType = b.target_type === "module" ? "module" : "lesson";
        const targetId = String(b.target_id || "").trim();
        const targetTitle = String(b.target_title || "").trim().slice(0, 200);
        const comment = String(b.comment || "").trim();
        const excerpt = String(b.excerpt || "").trim().slice(0, 800);
        const suggestedText = String(b.suggested_text || "").trim().slice(0, 2000);
        const section = String(b.section || "all").trim().slice(0, 80);
        const reference = String(b.reference || "").trim().slice(0, 500);
        const allowedKinds = new Set(["approve", "revision", "citation", "concern"]);
        const kind = allowedKinds.has(b.kind) ? b.kind : "revision";
        const clamp5 = (v) => Math.max(0, Math.min(5, Math.round(Number(v || 0))));
        const rubric = {
          accuracy: clamp5(b.rubric?.accuracy),
          clarity: clamp5(b.rubric?.clarity),
          practical: clamp5(b.rubric?.practical),
        };
        const scoredAxes = [rubric.accuracy, rubric.clarity, rubric.practical].filter((x) => x > 0);
        const avgRating = scoredAxes.length
          ? Number((scoredAxes.reduce((a, c) => a + c, 0) / scoredAxes.length).toFixed(1))
          : clamp5(b.rating);
        if (!targetId || !targetTitle) return jsonRes({ success: false, error: "Lütfen bir modül veya ders seçin." }, 400);
        if (kind !== "approve" && comment.length < 5 && suggestedText.length < 5) {
          return jsonRes({ success: false, error: "Lütfen en az 5 karakterlik değerlendirme yorumu veya önerilen metin yazın." }, 400);
        }
        const piiErr = checkPII(comment) || checkPII(excerpt) || checkPII(suggestedText);
        if (piiErr) return jsonRes({ success: false, error: piiErr }, 400);
        const item = {
          id: "rev-" + uid(),
          owner_uid: myUid,
          author_name: st.session.staff?.name || "Uzman (Demo)",
          author_email: st.session.staff?.email || "",
          target_type: targetType,
          target_id: targetId,
          target_title: targetTitle,
          module_id: String(b.module_id || "").trim(),
          module_title: String(b.module_title || "").trim().slice(0, 200),
          section,
          kind,
          rating: avgRating,
          rubric,
          excerpt,
          suggested_text: suggestedText,
          comment: (comment || (kind === "approve" ? "Klinik olarak uygun ve anlaşılır bulundu." : "")).slice(0, 2500),
          reference,
          status: "pending",
          admin_note: "",
          decided_by: "",
          decided_at: null,
          created_at: nowSec(),
        };
        let cloudSaved = false;
        try { const cloud = await loadCloud(); await cloud.saveExpertReview(item); cloudSaved = true; } catch {}
        st.lesson_reviews = st.lesson_reviews || [];
        st.lesson_reviews.unshift(item);
        saveState(st);
        return jsonRes({ success: true, review: item, cloud: cloudSaved });
      }
    }

    const delRevMatch = path.match(/^\/api\/expert\/reviews\/([^/]+)$/);
    if (delRevMatch && method === "DELETE") {
      if (!isExpertAuthed(st, headers)) return jsonRes({ success: false, error: "Yetkisiz." }, 401);
      const myUid = st.session.staff?.uid || "demo-expert";
      const rid = delRevMatch[1];
      const existing = (st.lesson_reviews || []).find((r) => r.id === rid);
      if (existing && existing.owner_uid !== myUid && st.session.staff?.role !== "admin") {
        return jsonRes({ success: false, error: "Yalnızca kendi değerlendirmenizi geri çekebilirsiniz." }, 403);
      }
      if (existing && existing.status !== "pending") {
        return jsonRes({ success: false, error: "Yalnızca yönetici onayı bekleyen değerlendirmeler geri çekilebilir." }, 400);
      }
      try { const cloud = await loadCloud(); await cloud.deleteExpertReview(rid); } catch {}
      st.lesson_reviews = (st.lesson_reviews || []).filter((r) => r.id !== rid);
      saveState(st);
      return jsonRes({ success: true });
    }

    if (path === "/api/expert/module-proposals" && method === "POST") {
      if (!isExpertAuthed(st, headers)) return jsonRes({ success: false, error: "Yetkisiz." }, 401);
      const myUid = st.session.staff?.uid || "demo-expert";
      const b = readJson();
      const title = String(b.title || "").trim().slice(0, 180);
      const summary = String(b.summary || "").trim().slice(0, 500);
      const rationale = String(b.rationale || "").trim().slice(0, 1500);
      const phase = Math.max(1, Math.min(4, Number(b.phase || 1)));
      const domain = String(b.domain || "genel").trim();
      const levels = Array.isArray(b.levels) && b.levels.length ? b.levels.map(Number).filter((x) => [1, 2, 3].includes(x)) : [1, 2, 3];
      const age_bands = Array.isArray(b.age_bands) && b.age_bands.length ? b.age_bands.filter((x) => ["early", "child", "teen"].includes(x)) : ["early", "child", "teen"];
      const rawLessons = Array.isArray(b.lessons) ? b.lessons : [];
      const lessons = rawLessons
        .map((l) => ({
          title: String(l.title || "").trim().slice(0, 180),
          minutes: Math.max(2, Math.min(60, Number(l.minutes || 6))),
          type: ["text", "activity", "video", "document"].includes(l.type) ? l.type : "text",
          body_md: String(l.body_md || "").trim().slice(0, 6000),
          checklist: Array.isArray(l.checklist)
            ? l.checklist.map((s) => String(s || "").trim()).filter(Boolean).slice(0, 12)
            : String(l.checklist || "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 12),
        }))
        .filter((l) => l.title);
      if (!title) return jsonRes({ success: false, error: "Modül başlığı zorunludur." }, 400);
      if (!summary) return jsonRes({ success: false, error: "Kısa modül açıklaması zorunludur." }, 400);
      if (!lessons.length) return jsonRes({ success: false, error: "Önerilen modüle en az 1 ders ekleyin." }, 400);
      const piiErr = checkPII(summary) || checkPII(rationale) || lessons.map((l) => checkPII(l.body_md)).find(Boolean);
      if (piiErr) return jsonRes({ success: false, error: piiErr }, 400);
      const proposal = {
        id: "prop-" + uid(),
        owner_uid: myUid,
        author_name: st.session.staff?.name || "Uzman (Demo)",
        author_email: st.session.staff?.email || "",
        title,
        phase,
        domain,
        summary,
        rationale,
        levels,
        age_bands,
        lessons,
        status: "pending",
        admin_note: "",
        decided_by: "",
        decided_at: null,
        created_module_id: null,
        created_at: nowSec(),
      };
      let cloudSaved = false;
      try { const cloud = await loadCloud(); await cloud.saveModuleProposal(proposal); cloudSaved = true; } catch {}
      st.module_proposals = st.module_proposals || [];
      st.module_proposals.unshift(proposal);
      saveState(st);
      return jsonRes({ success: true, proposal, cloud: cloudSaved });
    }

    const delPropMatch = path.match(/^\/api\/expert\/module-proposals\/([^/]+)$/);
    if (delPropMatch && method === "DELETE") {
      if (!isExpertAuthed(st, headers)) return jsonRes({ success: false, error: "Yetkisiz." }, 401);
      const myUid = st.session.staff?.uid || "demo-expert";
      const pid = delPropMatch[1];
      const existing = (st.module_proposals || []).find((p) => p.id === pid);
      if (existing && existing.owner_uid !== myUid && st.session.staff?.role !== "admin") {
        return jsonRes({ success: false, error: "Yalnızca kendi önerinizi geri çekebilirsiniz." }, 403);
      }
      if (existing && existing.status !== "pending") {
        return jsonRes({ success: false, error: "Yalnızca onay bekleyen öneriler geri çekilebilir." }, 400);
      }
      try { const cloud = await loadCloud(); await cloud.deleteModuleProposal(pid); } catch {}
      st.module_proposals = (st.module_proposals || []).filter((p) => p.id !== pid);
      saveState(st);
      return jsonRes({ success: true });
    }

    // ----- SPECIALIST TECHNICAL FORUM (/api/forum/*) -----
    if (path.startsWith("/api/forum/")) {
      const staff = st.session.staff;
      if (!staff || !staff.uid) {
        return jsonRes({ success: false, error: "Uzman forumuna erişmek için onaylı uzman hesabınızla giriş yapın." }, 401);
      }
      const myUid = staff.uid;
      const myRole = staff.role || "parent";
      const isExp = myRole === "expert" || myRole === "admin";
      const isAdm = myRole === "admin";
      if (!isExp) {
        return jsonRes({ success: false, error: "Uzman Teknik Forumu yalnızca yönetici onaylı uzmanlara açıktır." }, 403);
      }

      const resolveAuthor = async () => {
        let ep = null;
        try { const cloud = await loadCloud(); ep = await cloud.getMyExpertProfile(myUid); } catch {}
        if (!ep) ep = st.expert_profiles?.[myUid] || null;
        const display = ep?.full_name
          ? ((ep.title ? ep.title + " " : "") + ep.full_name).trim()
          : (staff.name || staff.email || "Uzman");
        return {
          author_uid: myUid,
          author_name: display.slice(0, 120),
          author_role: myRole,
          author_specialty: String(ep?.specialty || "").slice(0, 100),
          author_photo: String(ep?.photo_url || ""),
          author_profile_uid: ep?.published ? myUid : "",
          author_is_alias: false,
        };
      };

      const mergeThreads = (cloudList, localList) => {
        const byId = new Map();
        for (const t of (localList || [])) {
          if (t.scope === "expert") byId.set(t.id, t);
        }
        for (const t of (cloudList || [])) {
          if (t.scope === "expert") byId.set(t.id, t);
        }
        return [...byId.values()].sort(
          (a, b) => (Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))) || ((b.last_reply_at || b.created_at || 0) - (a.last_reply_at || a.created_at || 0))
        );
      };

      const mergeReplies = (cloudList, localList, threadId) => {
        const byId = new Map();
        for (const r of (localList || [])) { if (r.thread_id === threadId) byId.set(r.id, r); }
        for (const r of (cloudList || [])) { if (r.thread_id === threadId) byId.set(r.id, r); }
        return [...byId.values()].sort((a, b) => (a.created_at || 0) - (b.created_at || 0));
      };

      if (path === "/api/forum/threads" && method === "GET") {
        const cachedOnly = u.searchParams.get("cached") === "1";
        if (cachedOnly) {
          const cachedThreads = mergeThreads([], st.forum_threads || []);
          const epLocal = st.expert_profiles?.[myUid] || null;
          const displayLocal = epLocal?.full_name
            ? ((epLocal.title ? epLocal.title + " " : "") + epLocal.full_name).trim()
            : (staff.name || staff.email || "Uzman");
          return jsonRes({
            success: true, scope: "expert", cloud: false, cached: true, threads: cachedThreads,
            me: {
              author_uid: myUid, author_name: displayLocal, author_role: myRole,
              author_specialty: epLocal?.specialty || "", author_photo: epLocal?.photo_url || "",
              author_profile_uid: epLocal?.published ? myUid : "", author_is_alias: false,
              is_expert: true, is_admin: isAdm,
            },
          });
        }
        window.__alProgress?.start();
        let cloudThreads = [];
        let cloudOk = false;
        try {
          const cloud = await loadCloud();
          cloudThreads = await cloud.listForumThreads("expert");
          cloudOk = true;
          st.forum_threads = cloudThreads.slice(0, 150);
          saveState(st);
        } catch {} finally {
          window.__alProgress?.done();
        }
        const threads = mergeThreads(cloudThreads, st.forum_threads || []);
        const me = await resolveAuthor();
        return jsonRes({
          success: true,
          scope: "expert",
          cloud: cloudOk,
          cached: false,
          threads,
          me: { ...me, is_expert: true, is_admin: isAdm },
        });
      }

      if (path === "/api/forum/threads" && method === "POST") {
        const body = readJson();
        const title = String(body.title || "").trim().slice(0, 160);
        const content = String(body.body || "").trim().slice(0, 6000);
        const category = String(body.category || "").trim().slice(0, 80) || "Klinik Değerlendirme & Ölçekler";
        const tags = Array.isArray(body.tags)
          ? body.tags.map((x) => String(x || "").trim().slice(0, 32)).filter(Boolean).slice(0, 5)
          : String(body.tags || "").split(",").map((x) => x.trim().slice(0, 32)).filter(Boolean).slice(0, 5);
        if (title.length < 4) return jsonRes({ success: false, error: "Başlık en az 4 karakter olmalıdır." }, 400);
        if (content.length < 10) return jsonRes({ success: false, error: "Mesaj içeriği en az 10 karakter olmalıdır." }, 400);
        const author = await resolveAuthor();
        const ts = nowSec();
        const thread = {
          id: "ft_" + uid(),
          scope: "expert",
          category,
          title,
          body: content,
          tags,
          ...author,
          pinned: false,
          locked: false,
          resolved: false,
          reply_count: 0,
          helpful_uids: [],
          created_at: ts,
          last_reply_at: ts,
        };
        let cloudOk = false;
        try { const cloud = await loadCloud(); await cloud.saveForumThread(thread); cloudOk = true; } catch {}
        st.forum_threads = st.forum_threads || [];
        st.forum_threads.unshift(thread);
        saveState(st);
        return jsonRes({ success: true, thread, cloud: cloudOk });
      }

      const thDetailMatch = path.match(/^\/api\/forum\/threads\/([^/]+)$/);
      if (thDetailMatch && method === "GET") {
        const tid = thDetailMatch[1];
        let thread = null;
        let cloudReplies = [];
        try {
          const cloud = await loadCloud();
          thread = await cloud.getForumThread(tid);
          if (thread) cloudReplies = await cloud.listForumReplies(tid);
        } catch {}
        if (!thread) thread = (st.forum_threads || []).find((x) => x.id === tid) || null;
        if (!thread || thread.scope !== "expert") return jsonRes({ success: false, error: "Forum başlığı bulunamadı." }, 404);
        const replies = mergeReplies(cloudReplies, st.forum_replies || [], tid);
        return jsonRes({ success: true, thread, replies });
      }

      if (thDetailMatch && method === "DELETE") {
        const tid = thDetailMatch[1];
        let thread = (st.forum_threads || []).find((x) => x.id === tid) || null;
        if (!thread) {
          try { const cloud = await loadCloud(); thread = await cloud.getForumThread(tid); } catch {}
        }
        if (!thread) return jsonRes({ success: false, error: "Başlık bulunamadı." }, 404);
        if (!isAdm && thread.author_uid !== myUid) {
          return jsonRes({ success: false, error: "Yalnızca kendi başlığınızı veya yönetici olarak silebilirsiniz." }, 403);
        }
        try { const cloud = await loadCloud(); await cloud.deleteForumThread(tid, isAdm ? (staff.name || "Yönetici") : null); } catch {}
        st.forum_threads = (st.forum_threads || []).filter((x) => x.id !== tid);
        st.forum_replies = (st.forum_replies || []).filter((r) => r.thread_id !== tid);
        saveState(st);
        return jsonRes({ success: true });
      }

      const thReplyMatch = path.match(/^\/api\/forum\/threads\/([^/]+)\/replies$/);
      if (thReplyMatch && method === "POST") {
        const tid = thReplyMatch[1];
        const body = readJson();
        let thread = null;
        try { const cloud = await loadCloud(); thread = await cloud.getForumThread(tid); } catch {}
        if (!thread) thread = (st.forum_threads || []).find((x) => x.id === tid) || null;
        if (!thread || thread.scope !== "expert") return jsonRes({ success: false, error: "Başlık bulunamadı." }, 404);
        if (thread.locked && !isAdm) {
          return jsonRes({ success: false, error: "Bu başlık yönetici tarafından kilitlenmiştir; yeni yanıt yazılamaz." }, 400);
        }
        const content = String(body.body || "").trim().slice(0, 4000);
        if (content.length < 2) return jsonRes({ success: false, error: "Yanıt en az 2 karakter olmalıdır." }, 400);
        const author = await resolveAuthor();
        const ts = nowSec();
        const reply = {
          id: "fr_" + uid(),
          thread_id: tid,
          scope: "expert",
          body: content,
          ...author,
          helpful_uids: [],
          created_at: ts,
        };
        const nextCount = Number(thread.reply_count || 0) + 1;
        let cloudOk = false;
        try {
          const cloud = await loadCloud();
          await cloud.saveForumReply(reply);
          await cloud.updateForumThread(tid, { reply_count: nextCount, last_reply_at: ts });
          cloudOk = true;
        } catch {}
        st.forum_replies = st.forum_replies || [];
        st.forum_replies.push(reply);
        const lt = (st.forum_threads || []).find((x) => x.id === tid);
        if (lt) { lt.reply_count = nextCount; lt.last_reply_at = ts; }
        saveState(st);
        return jsonRes({ success: true, reply, reply_count: nextCount, cloud: cloudOk });
      }

      const thActMatch = path.match(/^\/api\/forum\/threads\/([^/]+)\/action$/);
      if (thActMatch && method === "POST") {
        const tid = thActMatch[1];
        const { action } = readJson();
        let thread = null;
        try { const cloud = await loadCloud(); thread = await cloud.getForumThread(tid); } catch {}
        if (!thread) thread = (st.forum_threads || []).find((x) => x.id === tid) || null;
        if (!thread || thread.scope !== "expert") return jsonRes({ success: false, error: "Başlık bulunamadı." }, 404);

        let patch = {};
        let auditAction = "";
        if (action === "pin" || action === "unpin" || action === "lock" || action === "unlock") {
          if (!isAdm) return jsonRes({ success: false, error: "Bu işlem için yönetici yetkisi gerekir." }, 403);
          if (action === "pin" || action === "unpin") { patch = { pinned: action === "pin" }; auditAction = "forum.thread." + action; }
          if (action === "lock" || action === "unlock") { patch = { locked: action === "lock" }; auditAction = "forum.thread." + action; }
        } else if (action === "resolve" || action === "unresolve") {
          patch = { resolved: action === "resolve" };
        } else if (action === "helpful") {
          const cur = new Set(Array.isArray(thread.helpful_uids) ? thread.helpful_uids : []);
          if (cur.has(myUid)) cur.delete(myUid); else cur.add(myUid);
          patch = { helpful_uids: [...cur] };
        } else {
          return jsonRes({ success: false, error: "Geçersiz işlem." }, 400);
        }
        try {
          const cloud = await loadCloud();
          await cloud.updateForumThread(tid, patch, auditAction ? (staff.name || "Yönetici") : null, auditAction);
        } catch {}
        const updated = { ...thread, ...patch };
        st.forum_threads = st.forum_threads || [];
        const idx = st.forum_threads.findIndex((x) => x.id === tid);
        if (idx >= 0) st.forum_threads[idx] = updated; else st.forum_threads.unshift(updated);
        saveState(st);
        return jsonRes({ success: true, thread: updated });
      }

      const repHelpMatch = path.match(/^\/api\/forum\/replies\/([^/]+)\/helpful$/);
      if (repHelpMatch && method === "POST") {
        const rid = repHelpMatch[1];
        const body = readJson();
        const curList = Array.isArray(body.helpful_uids) ? body.helpful_uids : [];
        const lr = (st.forum_replies || []).find((r) => r.id === rid);
        const set = new Set(lr ? (lr.helpful_uids || []) : curList);
        if (set.has(myUid)) set.delete(myUid); else set.add(myUid);
        const helpful_uids = [...set];
        try { const cloud = await loadCloud(); await cloud.updateForumReply(rid, { helpful_uids }); } catch {}
        if (lr) { lr.helpful_uids = helpful_uids; saveState(st); }
        return jsonRes({ success: true, helpful_uids });
      }

      const repDelMatch = path.match(/^\/api\/forum\/replies\/([^/]+)$/);
      if (repDelMatch && method === "DELETE") {
        const rid = repDelMatch[1];
        const tid = u.searchParams.get("thread_id") || "";
        const lr = (st.forum_replies || []).find((r) => r.id === rid);
        if (lr && !isAdm && lr.author_uid !== myUid) {
          return jsonRes({ success: false, error: "Yalnızca kendi yanıtınızı veya yönetici olarak silebilirsiniz." }, 403);
        }
        try { const cloud = await loadCloud(); await cloud.deleteForumReply(rid, isAdm ? (staff.name || "Yönetici") : null); } catch {}
        st.forum_replies = (st.forum_replies || []).filter((r) => r.id !== rid);
        const targetTid = tid || lr?.thread_id;
        if (targetTid) {
          const lt = (st.forum_threads || []).find((x) => x.id === targetTid);
          if (lt) {
            lt.reply_count = Math.max(0, Number(lt.reply_count || 1) - 1);
            try { const cloud = await loadCloud(); await cloud.updateForumThread(targetTid, { reply_count: lt.reply_count }); } catch {}
          }
        }
        saveState(st);
        return jsonRes({ success: true });
      }
    }

    // ----- ADMIN CENTER (/api/admin/*) -----
    if (path.startsWith("/api/admin/")) {
      if (!isAdminAuthed(st, headers)) {
        return jsonRes({ success: false, error: "Yönetim erişim kodu geçersiz (Demo kodu: AUTILEARN)." }, 401);
      }
      const meta = await getMeta();
      const mods = effectiveModules(meta, st);
      const allLessons = mods.flatMap((m) => m.lessons);
      const actor = st.session.staff?.name || "Yönetici (Demo)";

      if (path === "/api/admin/overview") {
        let allContribs = st.expert_contributions;
        let usersList = st.users, invitesList = st.invites, shares = st.share_codes, auditList = st.audit_log;
        let revList = st.lesson_reviews || [], propList = st.module_proposals || [];
        try {
          const cloud = await loadCloud();
          const [cList, ui, sList, aList, cRev, cProp] = await Promise.all([
            cloud.listContributions().catch(() => null),
            cloud.listUsersAndInvites().catch(() => null),
            cloud.listShareCodes(null).catch(() => null),
            cloud.listAuditLogs().catch(() => null),
            cloud.listExpertReviews(null).catch(() => null),
            cloud.listModuleProposals(null).catch(() => null),
          ]);
          if (cList) allContribs = cList;
          if (ui) { usersList = ui.users; invitesList = ui.invites; }
          if (sList) shares = sList;
          if (aList && aList.length) auditList = aList;
          if (cRev) {
            const byId = new Map(revList.map((x) => [x.id, x]));
            for (const r of cRev) byId.set(r.id, r);
            revList = [...byId.values()];
          }
          if (cProp) {
            const byId = new Map(propList.map((x) => [x.id, x]));
            for (const p of cProp) byId.set(p.id, p);
            propList = [...byId.values()];
          }
        } catch {}
        const fams = Object.values(st.families);
        const by_level = {}, by_age_band = {};
        let totalComp = 0, activeFams = 0;
        const lessonCounts = {};
        for (const f of fams) {
          if (f.overall_level) by_level[f.overall_level] = (by_level[f.overall_level] || 0) + 1;
          const ab = f.age_band || "unknown";
          by_age_band[ab] = (by_age_band[ab] || 0) + 1;
          const doneKeys = Object.keys(f.progress || {});
          if (doneKeys.length) activeFams++;
          totalComp += doneKeys.length;
          for (const lid of doneKeys) lessonCounts[lid] = (lessonCounts[lid] || 0) + 1;
        }
        const top_lessons = Object.entries(lessonCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([lid, completions]) => ({ id: lid, title: allLessons.find((l) => l.id === lid)?.title || lid, completions }));
        return jsonRes({
          success: true,
          users: {
            total: usersList.length,
            active_7d: usersList.length,
            pending_experts: usersList.filter((u) => u.requested_role === "expert" && u.role === "parent").length,
            pending_invites: invitesList.length,
          },
          families: {
            total: fams.length,
            google_linked: fams.filter((f) => f.google_linked).length,
            profiled: fams.filter((f) => Boolean(f.answers)).length,
            research_consented: fams.filter((f) => f.research_consent).length,
            by_level, by_age_band,
          },
          expert_data: expertStatsFromList(allContribs, meta),
          progress: { total_completions: totalComp, active_families: activeFams, recent_7d: totalComp, top_lessons },
          content: {
            modules_total: mods.length,
            modules_active: mods.filter((m) => m.active).length,
            lessons_total: allLessons.length,
            published: allLessons.filter((l) => l.status === "published").length,
            draft: allLessons.filter((l) => l.status === "draft").length,
          },
          share_codes: {
            total: shares.length,
            open: shares.filter((s) => s.status === "open").length,
            claimed: shares.filter((s) => s.status === "claimed").length,
            expired: shares.filter((s) => s.status === "expired").length,
          },
          reviews: {
            total_reviews: revList.length,
            pending_reviews: revList.filter((r) => r.status === "pending").length,
            approved_for_edit: revList.filter((r) => r.status === "approved_for_edit").length,
            total_proposals: propList.length,
            pending_proposals: propList.filter((p) => p.status === "pending").length,
          },
          labels: { levels: meta.levels, age_bands: meta.age_bands },
          recent_audit: auditList.slice(0, 8),
        });
      }

      // ----- ADMIN-ONLY SPECIALIST REVIEWS & MODULE PROPOSALS QUEUE -----
      if (path === "/api/admin/reviews" && method === "GET") {
        let revList = [...(st.lesson_reviews || [])];
        let propList = [...(st.module_proposals || [])];
        try {
          const cloud = await loadCloud();
          const [cRev, cProp] = await Promise.all([
            cloud.listExpertReviews(null).catch(() => null),
            cloud.listModuleProposals(null).catch(() => null),
          ]);
          if (cRev) {
            const byId = new Map(revList.map((x) => [x.id, x]));
            for (const r of cRev) byId.set(r.id, r);
            revList = [...byId.values()].sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
          }
          if (cProp) {
            const byId = new Map(propList.map((x) => [x.id, x]));
            for (const p of cProp) byId.set(p.id, p);
            propList = [...byId.values()].sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
          }
        } catch {}
        return jsonRes({
          success: true,
          reviews: revList,
          proposals: propList,
          counts: {
            pending_reviews: revList.filter((r) => r.status === "pending").length,
            pending_proposals: propList.filter((p) => p.status === "pending").length,
          },
        });
      }

      const revDecMatch = path.match(/^\/api\/admin\/reviews\/([^/]+)$/);
      if (revDecMatch && method === "PATCH") {
        const rid = revDecMatch[1];
        const b = readJson();
        const allowed = new Set(["pending", "approved_for_edit", "applied", "rejected"]);
        const nextStatus = allowed.has(b.status) ? b.status : "approved_for_edit";
        const adminNote = String(b.admin_note || "").trim().slice(0, 1000);
        st.lesson_reviews = st.lesson_reviews || [];
        let target = st.lesson_reviews.find((r) => r.id === rid);
        if (!target) {
          try {
            const cloud = await loadCloud();
            const cRev = await cloud.listExpertReviews(null).catch(() => []);
            const found = cRev.find((r) => r.id === rid);
            if (found) { st.lesson_reviews.unshift(found); target = found; }
          } catch {}
        }
        if (!target) return jsonRes({ success: false, error: "Değerlendirme kaydı bulunamadı." }, 404);
        const patch = {
          status: nextStatus,
          admin_note: adminNote,
          decided_by: actor,
          decided_at: nowSec(),
        };
        Object.assign(target, patch);
        // When Admin approves feedback for editing, automatically send that lesson into 'in_review' (Düzenleme/İnceleme)
        if (nextStatus === "approved_for_edit" && target.target_type === "lesson" && target.target_id) {
          st.lesson_status = st.lesson_status || {};
          st.lesson_status[target.target_id] = { status: "in_review", reviewed_by: actor };
        }
        try { const cloud = await loadCloud(); await cloud.updateExpertReview(rid, patch, actor); } catch {}
        logAudit(st, actor, "review.decision", target.target_title || rid, `${nextStatus}${adminNote ? " · " + adminNote : ""}`);
        saveState(st);
        return jsonRes({ success: true, review: target });
      }

      const propDecMatch = path.match(/^\/api\/admin\/module-proposals\/([^/]+)\/decision$/);
      if (propDecMatch && method === "POST") {
        const pid = propDecMatch[1];
        const b = readJson();
        const decision = String(b.decision || "");
        const adminNote = String(b.admin_note || "").trim().slice(0, 1000);
        if (!["approve_publish", "approve_draft", "needs_revision", "rejected"].includes(decision)) {
          return jsonRes({ success: false, error: "Geçersiz karar türü." }, 400);
        }
        st.module_proposals = st.module_proposals || [];
        let prop = st.module_proposals.find((p) => p.id === pid);
        if (!prop) {
          try {
            const cloud = await loadCloud();
            const cProps = await cloud.listModuleProposals(null).catch(() => []);
            const found = cProps.find((p) => p.id === pid);
            if (found) { st.module_proposals.unshift(found); prop = found; }
          } catch {}
        }
        if (!prop) return jsonRes({ success: false, error: "Modül önerisi bulunamadı." }, 404);

        let createdModuleId = prop.created_module_id || null;
        const publishNow = decision === "approve_publish";
        if ((decision === "approve_publish" || decision === "approve_draft") && !createdModuleId) {
          const newModId = "mod-" + uid();
          const phaseMods = mods.filter((m) => m.phase === Number(prop.phase || 1));
          const modObj = {
            id: newModId,
            title: prop.title,
            phase: Number(prop.phase || 1),
            domain: prop.domain || "genel",
            summary: prop.summary || "",
            active: publishNow,
            position: phaseMods.length + 1,
            proposed_by: prop.author_name || "",
          };
          st.custom_modules = st.custom_modules || [];
          st.custom_modules.push(modObj);
          st.custom_lessons = st.custom_lessons || [];
          (prop.lessons || []).forEach((l, idx) => {
            const lid = "les-" + uid();
            st.custom_lessons.push({
              id: lid,
              module_id: newModId,
              title: l.title,
              type: l.type || "text",
              minutes: Number(l.minutes || 6),
              levels: prop.levels?.length ? prop.levels : [1, 2, 3],
              age_bands: prop.age_bands?.length ? prop.age_bands : ["early", "child", "teen"],
              body_md: l.body_md || "",
              checklist: Array.isArray(l.checklist) ? l.checklist : [],
              status: publishNow ? "published" : "draft",
              reviewed_by: publishNow ? actor : "",
              position: idx + 1,
            });
          });
          createdModuleId = newModId;
        }

        const nextStatus =
          decision === "approve_publish" ? "published"
            : decision === "approve_draft" ? "approved_draft"
            : decision;
        const patch = {
          status: nextStatus,
          admin_note: adminNote,
          decided_by: actor,
          decided_at: nowSec(),
          created_module_id: createdModuleId,
        };
        Object.assign(prop, patch);
        try { const cloud = await loadCloud(); await cloud.updateModuleProposal(pid, patch, actor); } catch {}
        logAudit(st, actor, "proposal.decision", prop.title, `${nextStatus} (${(prop.lessons || []).length} ders)${adminNote ? " · " + adminNote : ""}`);
        saveState(st);
        return jsonRes({ success: true, proposal: prop, created_module_id: createdModuleId });
      }

      if (path === "/api/admin/content") {
        return jsonRes({
          success: true,
          modules: mods,
          assets: st.assets || [],
          domains: meta.domains,
          phases: meta.phases,
          levels: meta.levels,
          age_bands: meta.age_bands,
          preview_label: meta.preview_label,
        });
      }

      if (path === "/api/admin/assets" && method === "POST") {
        const fd = init.body instanceof FormData ? init.body : new FormData();
        const file = fd.get("file");
        if (!file || typeof file !== "object") return jsonRes({ success: false, error: "Dosya seçilmedi." }, 400);
        const asset = { id: "asset-" + uid(), filename: file.name || "dosya", size: file.size || 0, created_at: nowSec() };
        st.assets = st.assets || [];
        st.assets.unshift(asset);
        logAudit(st, actor, "asset.upload", asset.filename, `${Math.max(1, Math.round(asset.size / 1024))} KB (yerel)`);
        saveState(st);
        return jsonRes({ success: true, asset });
      }

      if (path === "/api/admin/modules" && method === "POST") {
        const b = readJson();
        if (!String(b.title || "").trim()) return jsonRes({ success: false, error: "Modül başlığı zorunludur." }, 400);
        const id = "mod-" + uid();
        const phaseMods = mods.filter((m) => m.phase === Number(b.phase || 1));
        const modObj = {
          id,
          title: String(b.title).trim(),
          phase: Number(b.phase || 1),
          domain: b.domain || "genel",
          summary: String(b.summary || "").trim(),
          active: true,
          position: phaseMods.length + 1,
        };
        st.custom_modules = st.custom_modules || [];
        st.custom_modules.push(modObj);
        logAudit(st, actor, "module.create", modObj.title, `Aşama ${modObj.phase}`);
        saveState(st);
        return jsonRes({ success: true, module: modObj });
      }

      const modMove = path.match(/^\/api\/admin\/modules\/([^/]+)\/move$/);
      if (modMove && method === "POST") {
        const id = decodeURIComponent(modMove[1]);
        const { direction } = readJson();
        const target = mods.find((m) => m.id === id);
        if (!target) return jsonRes({ success: false, error: "Modül bulunamadı." }, 404);
        const samePhase = mods.filter((m) => m.phase === target.phase);
        const idx = samePhase.findIndex((m) => m.id === id);
        const swapIdx = direction === "up" ? idx - 1 : idx + 1;
        if (swapIdx >= 0 && swapIdx < samePhase.length) {
          st.module_overrides = st.module_overrides || {};
          samePhase.forEach((m, i) => {
            st.module_overrides[m.id] = { ...(st.module_overrides[m.id] || {}), position: i + 1 };
          });
          const a = samePhase[idx], b = samePhase[swapIdx];
          st.module_overrides[a.id].position = swapIdx + 1;
          st.module_overrides[b.id].position = idx + 1;
          logAudit(st, actor, "module.update", target.title, direction === "up" ? "Yukarı taşındı" : "Aşağı taşındı");
          saveState(st);
        }
        return jsonRes({ success: true });
      }

      const modLessonsCreate = path.match(/^\/api\/admin\/modules\/([^/]+)\/lessons$/);
      if (modLessonsCreate && method === "POST") {
        const modId = decodeURIComponent(modLessonsCreate[1]);
        const targetMod = mods.find((m) => m.id === modId);
        if (!targetMod) return jsonRes({ success: false, error: "Modül bulunamadı." }, 404);
        const b = readJson();
        if (!String(b.title || "").trim()) return jsonRes({ success: false, error: "Ders başlığı zorunludur." }, 400);
        let blocksParsed = [];
        if (typeof b.blocks === "string" && b.blocks.trim()) {
          try { blocksParsed = JSON.parse(b.blocks); } catch { return jsonRes({ success: false, error: "Blok JSON formatı geçersiz." }, 400); }
        } else if (Array.isArray(b.blocks)) blocksParsed = b.blocks;
        const lessonObj = {
          id: "les-" + uid(),
          module_id: modId,
          title: String(b.title).trim(),
          type: b.type || "text",
          minutes: Number(b.minutes) || 6,
          levels: (b.levels || ["1", "2", "3"]).map(Number),
          age_bands: b.age_bands || ["early", "child", "teen"],
          video_url: String(b.video_url || "").trim(),
          body_md: String(b.body_md || ""),
          blocks: blocksParsed,
          asset_id: b.asset_id || "",
          checklist: Array.isArray(b.checklist) ? b.checklist : [],
          status: "draft",
          reviewed_by: "",
          position: targetMod.lessons.length + 1,
        };
        st.custom_lessons = st.custom_lessons || [];
        st.custom_lessons.push(lessonObj);
        logAudit(st, actor, "lesson.create", lessonObj.title, targetMod.title);
        saveState(st);
        return jsonRes({ success: true, lesson: lessonObj });
      }

      const modOne = path.match(/^\/api\/admin\/modules\/([^/]+)$/);
      if (modOne && method === "PUT") {
        const id = decodeURIComponent(modOne[1]);
        const b = readJson();
        if (!String(b.title || "").trim()) return jsonRes({ success: false, error: "Modül başlığı zorunludur." }, 400);
        st.module_overrides = st.module_overrides || {};
        st.module_overrides[id] = {
          ...(st.module_overrides[id] || {}),
          title: String(b.title).trim(),
          phase: Number(b.phase || 1),
          domain: b.domain || "genel",
          summary: String(b.summary || "").trim(),
        };
        logAudit(st, actor, "module.update", String(b.title).trim(), "");
        saveState(st);
        return jsonRes({ success: true });
      }
      if (modOne && method === "DELETE") {
        const id = decodeURIComponent(modOne[1]);
        st.deleted_modules = [...new Set([...(st.deleted_modules || []), id])];
        st.custom_modules = (st.custom_modules || []).filter((m) => m.id !== id);
        logAudit(st, actor, "module.delete", id, "");
        saveState(st);
        return jsonRes({ success: true });
      }

      const lesMove = path.match(/^\/api\/admin\/lessons\/([^/]+)\/move$/);
      if (lesMove && method === "POST") {
        const id = decodeURIComponent(lesMove[1]);
        const b = readJson();
        const parentMod = mods.find((m) => m.lessons.some((l) => l.id === id));
        if (!parentMod) return jsonRes({ success: false, error: "Ders bulunamadı." }, 404);
        st.lesson_overrides = st.lesson_overrides || {};
        if (b.module_id) {
          const destMod = mods.find((m) => m.id === b.module_id);
          if (!destMod) return jsonRes({ success: false, error: "Hedef modül bulunamadı." }, 404);
          st.lesson_overrides[id] = { ...(st.lesson_overrides[id] || {}), module_id: b.module_id, position: destMod.lessons.length + 1 };
          logAudit(st, actor, "lesson.update", id, `Taşındı: ${destMod.title}`);
        } else if (b.direction) {
          const idx = parentMod.lessons.findIndex((l) => l.id === id);
          const swapIdx = b.direction === "up" ? idx - 1 : idx + 1;
          if (swapIdx >= 0 && swapIdx < parentMod.lessons.length) {
            parentMod.lessons.forEach((l, i) => {
              st.lesson_overrides[l.id] = { ...(st.lesson_overrides[l.id] || {}), position: i + 1 };
            });
            const a = parentMod.lessons[idx], other = parentMod.lessons[swapIdx];
            st.lesson_overrides[a.id].position = swapIdx + 1;
            st.lesson_overrides[other.id].position = idx + 1;
            logAudit(st, actor, "lesson.update", a.title, b.direction === "up" ? "Yukarı taşındı" : "Aşağı taşındı");
          }
        }
        saveState(st);
        return jsonRes({ success: true });
      }

      const lesDup = path.match(/^\/api\/admin\/lessons\/([^/]+)\/duplicate$/);
      if (lesDup && method === "POST") {
        const id = decodeURIComponent(lesDup[1]);
        const parentMod = mods.find((m) => m.lessons.some((l) => l.id === id));
        const orig = parentMod?.lessons.find((l) => l.id === id);
        if (!orig) return jsonRes({ success: false, error: "Ders bulunamadı." }, 404);
        const copy = {
          ...orig,
          id: "les-" + uid(),
          module_id: parentMod.id,
          title: orig.title + " (Kopya)",
          status: "draft",
          reviewed_by: "",
          position: parentMod.lessons.length + 1,
        };
        st.custom_lessons = st.custom_lessons || [];
        st.custom_lessons.push(copy);
        logAudit(st, actor, "lesson.duplicate", copy.title, "");
        saveState(st);
        return jsonRes({ success: true, lesson: copy });
      }

      const lesOne = path.match(/^\/api\/admin\/lessons\/([^/]+)$/);
      if (lesOne && method === "PUT") {
        const id = decodeURIComponent(lesOne[1]);
        const b = readJson();
        if (!String(b.title || "").trim()) return jsonRes({ success: false, error: "Ders başlığı zorunludur." }, 400);
        let blocksParsed = [];
        if (typeof b.blocks === "string" && b.blocks.trim()) {
          try { blocksParsed = JSON.parse(b.blocks); } catch { return jsonRes({ success: false, error: "Blok JSON formatı geçersiz." }, 400); }
        } else if (Array.isArray(b.blocks)) blocksParsed = b.blocks;
        st.lesson_overrides = st.lesson_overrides || {};
        st.lesson_overrides[id] = {
          ...(st.lesson_overrides[id] || {}),
          title: String(b.title).trim(),
          type: b.type || "text",
          minutes: Number(b.minutes) || 6,
          levels: (b.levels || ["1", "2", "3"]).map(Number),
          age_bands: b.age_bands || ["early", "child", "teen"],
          video_url: String(b.video_url || "").trim(),
          body_md: String(b.body_md || ""),
          blocks: blocksParsed,
          asset_id: b.asset_id || "",
          checklist: Array.isArray(b.checklist) ? b.checklist : [],
        };
        logAudit(st, actor, "lesson.update", String(b.title).trim(), "");
        saveState(st);
        return jsonRes({ success: true });
      }
      if (lesOne && method === "DELETE") {
        const id = decodeURIComponent(lesOne[1]);
        st.deleted_lessons = [...new Set([...(st.deleted_lessons || []), id])];
        st.custom_lessons = (st.custom_lessons || []).filter((l) => l.id !== id);
        logAudit(st, actor, "lesson.delete", id, "");
        saveState(st);
        return jsonRes({ success: true });
      }

      if (path === "/api/admin/modules-active" && method === "POST") {
        const { active } = readJson();
        for (const m of meta.modules) st.module_active[m.id] = Boolean(active);
        logAudit(st, actor, "module.active_all", "tüm modüller", active ? "Aktif" : "Pasif");
        saveState(st);
        return jsonRes({ success: true, published: active ? allLessons.length : 0 });
      }

      const modAct = path.match(/^\/api\/admin\/modules\/([^/]+)\/active$/);
      if (modAct && method === "POST") {
        const { active } = readJson();
        st.module_active[modAct[1]] = Boolean(active);
        logAudit(st, actor, "module.active", modAct[1], active ? "Aktif" : "Pasif");
        saveState(st);
        return jsonRes({ success: true, published: 0 });
      }

      const lesSt = path.match(/^\/api\/admin\/lessons\/([^/]+)\/status$/);
      if (lesSt && method === "POST") {
        const { status } = readJson();
        st.lesson_status[lesSt[1]] = { status, reviewed_by: status === "published" ? actor : "" };
        logAudit(st, actor, "lesson.status", lesSt[1], status);
        saveState(st);
        return jsonRes({ success: true });
      }

      if (path === "/api/admin/preview-publish" && method === "POST") {
        const b = readJson();
        const revert = b.action === "revert" || Boolean(b.revert);
        for (const l of allLessons) {
          st.lesson_status[l.id] = revert
            ? { status: "draft", reviewed_by: "" }
            : { status: "published", reviewed_by: meta.preview_label };
        }
        logAudit(st, actor, revert ? "preview.revert" : "preview.publish", `${allLessons.length} ders`, "");
        saveState(st);
        return jsonRes({ success: true, changed: allLessons.length, count: allLessons.length });
      }

      if (path === "/api/admin/contributions") {
        const q = trLower(u.searchParams.get("q") || "");
        const diag = u.searchParams.get("diagnosis") || "";
        const inst = u.searchParams.get("instrument") || "";
        const allContribs = await fetchAllContributions(st);
        const list = allContribs.filter((r) => {
          if (diag && r.diagnosis !== diag) return false;
          if (inst && r.instrument !== inst) return false;
          if (q && !trLower(`${r.id} ${r.expert_code} ${r.owner_email || ""} ${r.history}`).includes(q)) return false;
          return true;
        });
        return jsonRes({ success: true, records: list, has_more: false, stats: expertStatsFromList(allContribs, meta) });
      }

      const contribOne = path.match(/^\/api\/admin\/contributions\/([^/]+)$/);
      if (contribOne) {
        const cid = decodeURIComponent(contribOne[1]);
        if (method === "GET") {
          let rec = null;
          try { const cloud = await loadCloud(); rec = await cloud.getContribution(cid); } catch {}
          if (!rec) rec = st.expert_contributions.find((r) => r.id === cid);
          return rec ? jsonRes({ success: true, record: rec }) : jsonRes({ success: false, error: "Bulunamadı." }, 404);
        }
        if (method === "DELETE") {
          try { const cloud = await loadCloud(); await cloud.deleteContribution(cid, actor); } catch {}
          st.expert_contributions = st.expert_contributions.filter((r) => r.id !== cid);
          logAudit(st, actor, "contribution.delete", cid, "");
          saveState(st);
          return jsonRes({ success: true });
        }
      }

      if (path === "/api/admin/families") {
        let shares = st.share_codes;
        try { const cloud = await loadCloud(); const sList = await cloud.listShareCodes(null); if (sList) shares = sList; } catch {}
        const fams = Object.values(st.families).map((f) => ({
          id: f.id,
          google_linked: Boolean(f.google_linked),
          age_band: f.age_band,
          age_band_label: AGE_BAND_NAMES[f.age_band] || "—",
          overall_level: f.overall_level,
          level_source: f.level_source || "",
          screened: Boolean(f.screening),
          aq10_score: f.screening?.aq10_score ?? null,
          screening_band: f.screening?.band || "",
          completed_count: Object.keys(f.progress || {}).length,
          research_consent: Boolean(f.research_consent),
          created_at: f.created_at,
        }));
        const share_codes = shares.map((s) => ({
          ...s,
          id: s.code_prefix || (s.code ? s.code.slice(0, 4) + "…" : "—"),
          age_band_label: AGE_BAND_NAMES[s.age_band] || "—",
        }));
        return jsonRes({
          success: true,
          families: fams,
          share_codes,
          age_bands: meta.age_bands,
          levels: meta.levels,
          has_more: false,
        });
      }

      const famDel = path.match(/^\/api\/admin\/families\/([^/]+)$/);
      if (famDel && method === "DELETE") {
        delete st.families[famDel[1]];
        logAudit(st, actor, "family.delete", famDel[1], "");
        saveState(st);
        return jsonRes({ success: true });
      }

      if (path === "/api/admin/users") {
        const q = trLower(u.searchParams.get("q") || "");
        const role = u.searchParams.get("role") || "";
        let usersList = [...st.users], invitesList = [...st.invites];
        try {
          const cloud = await loadCloud();
          const ui = await cloud.listUsersAndInvites();
          const seenU = new Set(ui.users.map((x) => String(x.email || x.uid).toLowerCase()));
          const seenI = new Set(ui.invites.map((x) => String(x.email).toLowerCase()));
          usersList = [...ui.users, ...st.users.filter((x) => !seenU.has(String(x.email || x.uid).toLowerCase()))];
          invitesList = [...ui.invites, ...st.invites.filter((x) => !seenI.has(String(x.email).toLowerCase()))];
        } catch {}
        const users = usersList.filter((x) => {
          if (role === "pending_expert" && !(x.role === "parent" && x.requested_role === "expert")) return false;
          else if (role && role !== "pending_expert" && x.role !== role) return false;
          if (q && !trLower(`${x.name} ${x.email} ${x.uid}`).includes(q)) return false;
          return true;
        });
        return jsonRes({ success: true, users, invites: invitesList, roles: ["parent", "expert", "admin", "revoked"] });
      }

      const uRole = path.match(/^\/api\/admin\/users\/([^/]+)\/role$/);
      if (uRole && method === "POST") {
        const newRole = readJson().role;
        try { const cloud = await loadCloud(); await cloud.updateUserRole(uRole[1], newRole, actor); } catch {}
        const usr = st.users.find((x) => x.uid === uRole[1]);
        if (usr) {
          usr.role = newRole;
          usr.requested_role = "";
          logAudit(st, actor, "user.role", usr.email, usr.role);
          saveState(st);
        }
        return jsonRes({ success: true });
      }

      const uOne = path.match(/^\/api\/admin\/users\/([^/]+)$/);
      if (uOne && method === "PUT") {
        const targetUid = decodeURIComponent(uOne[1]);
        const b = readJson();
        try { const cloud = await loadCloud(); await cloud.updateUserDetails(targetUid, b, actor); } catch {}
        const usr = st.users.find((x) => x.uid === targetUid);
        if (usr) {
          if (b.name !== undefined) usr.name = String(b.name || "").trim();
          if (b.role) { usr.role = b.role; usr.requested_role = ""; }
          logAudit(st, actor, "user.role", usr.email, `${usr.name} · ${usr.role}`);
          saveState(st);
        }
        return jsonRes({ success: true });
      }
      if (uOne && method === "DELETE") {
        const targetUid = decodeURIComponent(uOne[1]);
        try { const cloud = await loadCloud(); await cloud.deleteUserAccount(targetUid, actor); } catch {}
        st.users = st.users.filter((x) => x.uid !== targetUid);
        if (st.expert_profiles && st.expert_profiles[targetUid]) delete st.expert_profiles[targetUid];
        logAudit(st, actor, "user.delete", targetUid, "Kullanıcı silindi");
        saveState(st);
        return jsonRes({ success: true });
      }

      if (path === "/api/admin/invites" && method === "POST") {
        const b = readJson();
        const emailClean = String(b.email || "").trim().toLowerCase();
        const targetRole = b.role === "admin" ? "admin" : "expert";
        if (!emailClean || !emailClean.includes("@")) return jsonRes({ success: false, error: "Geçerli bir Gmail adresi girin." }, 400);
        let applied = false;
        let cloudErr = null;
        try {
          const cloud = await loadCloud();
          const fbUser = await cloud.currentAuthUser();
          if (!fbUser) {
            cloudErr = "not-google-signed-in";
          } else {
            const resInv = await cloud.upsertInvite(emailClean, targetRole, b.note || "", actor);
            applied = Boolean(resInv?.applied_immediately);
          }
        } catch (e) {
          cloudErr = e?.code || e?.message || "firestore-error";
        }
        const localUser = st.users.find((x) => (x.email || "").toLowerCase() === emailClean);
        if (localUser) {
          localUser.role = targetRole;
          localUser.requested_role = "";
          applied = true;
        } else {
          st.invites = st.invites.filter((i) => i.email !== emailClean);
          st.invites.unshift({ email: emailClean, role: targetRole, note: b.note || "", created_by: actor, created_at: nowSec() });
        }
        logAudit(st, actor, "invite.create", emailClean, targetRole);
        saveState(st);
        return jsonRes({
          success: true,
          invite: { email: emailClean, role: targetRole, note: b.note || "", applied_immediately: applied },
          cloud_warning: cloudErr,
        });
      }

      const invDel = path.match(/^\/api\/admin\/invites\/(.+)$/);
      if (invDel && method === "DELETE") {
        const em = decodeURIComponent(invDel[1]).trim().toLowerCase();
        try { const cloud = await loadCloud(); await cloud.removeInvite(em, actor); } catch {}
        st.invites = st.invites.filter((i) => i.email !== em);
        logAudit(st, actor, "invite.delete", em, "");
        saveState(st);
        return jsonRes({ success: true });
      }

      if (path === "/api/admin/users.csv") {
        let usersList = st.users;
        try { const cloud = await loadCloud(); usersList = (await cloud.listUsersAndInvites()).users; } catch {}
        const lines = ["uid,email,name,role,created_at", ...usersList.map((x) => [x.uid, x.email, x.name, x.role, x.created_at].map(csvCell).join(","))];
        return csvRes(lines.join("\n"), "users.csv");
      }
      if (path === "/api/admin/audit") {
        let logs = st.audit_log;
        try { const cloud = await loadCloud(); const cl = await cloud.listAuditLogs(); if (cl.length) logs = cl; } catch {}
        return jsonRes({ success: true, logs, has_more: false });
      }
      if (path === "/api/admin/audit.csv") {
        let logs = st.audit_log;
        try { const cloud = await loadCloud(); const cl = await cloud.listAuditLogs(); if (cl.length) logs = cl; } catch {}
        const lines = ["id,created_at,actor,action,target,details", ...logs.map((a) => [a.id, a.created_at, a.actor, a.action, a.target, a.details].map(csvCell).join(","))];
        return csvRes(lines.join("\n"), "audit_log.csv");
      }
      if (path === "/api/admin/research-export.csv") {
        const rows = Object.values(st.families).filter((f) => f.research_consent);
        const lines = ["age_band,overall_level,level_source,completed_lessons", ...rows.map((f) => [f.age_band, f.overall_level, f.level_source, Object.keys(f.progress || {}).length].map(csvCell).join(","))];
        return csvRes(lines.join("\n"), "research_export.csv");
      }
      if (path === "/api/admin/backup") {
        if (method === "POST") {
          const { action } = readJson();
          try {
            const cloud = await loadCloud();
            const fbUser = await cloud.currentAuthUser();
            if (!fbUser) return jsonRes({ success: false, error: "Bulut senkronizasyonu için Yönetim paneline Google yönetici hesabınızla giriş yapın." }, 401);
            if (action === "push") {
              let pushed = 0;
              for (const inv of st.invites || []) {
                await cloud.upsertInvite(inv.email, inv.role, inv.note || "", actor);
                pushed++;
              }
              for (const rec of st.expert_contributions || []) {
                await cloud.saveContribution(rec);
                pushed++;
              }
              for (const sc of st.share_codes || []) {
                await cloud.saveShareCode(sc);
                pushed++;
              }
              await cloud.addAudit(actor, "backup.push", `${pushed} kayıt`, "Yerel kayıtlar Firestore ile eşitlendi");
              logAudit(st, actor, "backup.push", `${pushed} kayıt`, "Firestore'a gönderildi");
              saveState(st);
              return jsonRes({ success: true, pushed });
            }
            if (action === "restore") {
              const [ui, cList, sList, aList] = await Promise.all([
                cloud.listUsersAndInvites(),
                cloud.listContributions(),
                cloud.listShareCodes(null),
                cloud.listAuditLogs(),
              ]);
              st.users = ui.users;
              st.invites = ui.invites;
              st.expert_contributions = cList;
              st.share_codes = sList;
              if (aList.length) st.audit_log = aList;
              await cloud.addAudit(actor, "backup.restore", `${cList.length} vaka, ${ui.users.length} kullanıcı`, "Firestore'dan yerel önbellek yenilendi");
              saveState(st);
              return jsonRes({ success: true, users: ui.users.length, contributions: cList.length });
            }
            return jsonRes({ success: false, error: "Bilinmeyen yedek işlemi." }, 400);
          } catch (e) {
            return jsonRes({ success: false, error: "Bulut işlemi başarısız: " + (e?.code || e?.message || e) }, 500);
          }
        }
        let cloudOk = false, errMsg = "";
        try {
          const cloud = await loadCloud();
          await cloud.listUsersAndInvites();
          cloudOk = true;
        } catch (e) {
          errMsg = e?.code || e?.message || "Firestore erişimi beklemede";
        }
        return jsonRes({
          success: true,
          enabled: cloudOk,
          last_ok: cloudOk ? nowSec() : null,
          pending: 0,
          last_error: cloudOk
            ? "Cloud Firestore (auti-learn-29bb7) bağlı — uzman davetleri, profiller ve 512 boyutlu vaka katkıları gerçek zamanlı buluta kaydediliyor."
            : `Cloud Firestore kuralları henüz etkinleştirilmedi veya Google yönetici oturumu açık değil (${errMsg}).`,
        });
      }
      if (path === "/api/admin/preview" && method === "POST") {
        const b = readJson();
        return jsonRes({ success: true, html: `<p>${esc(b.body_md || "")}</p>`, blocks_html: "", embed: "" });
      }

      return jsonRes({ success: false, error: "Bu yönetim işlemi statik demo modunda salt okunurdur." }, 400);
    }

    return jsonRes({ success: false, error: "Bilinmeyen uç nokta: " + path }, 404);
  }

  // Patch window.fetch globally BEFORE page scripts execute
  window.fetch = function (input, init) {
    const urlStr = typeof input === "string" ? input : (input && input.url) || "";
    if (urlStr.startsWith("/api/") || urlStr.startsWith(BASE + "/api/")) {
      return handleApi(urlStr, init);
    }
    return origFetch(input, init);
  };

  // ---------------- Dynamic DOM Hydration ----------------
  const ANIMATED_LOGO_SVG = `<svg class="logo-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="42" height="42" aria-hidden="true">
    <style>
      .logo-svg .al-bg { transform-origin: 32px 32px; animation: al-breathe 6.5s ease-in-out infinite; }
      .logo-svg .al-flow { stroke-dasharray: 20 80; stroke-dashoffset: 0; animation: al-glide 4.8s linear infinite; }
      .logo-svg .al-flow2 { stroke-dasharray: 10 90; stroke-dashoffset: -50; animation: al-glide2 4.8s linear infinite; }
      .logo-svg .al-orb { transform-origin: 44px 32px; animation: al-orb 3.8s ease-in-out infinite; }
      .logo-svg .al-halo { transform-origin: 44px 32px; animation: al-halo 3.8s ease-out infinite; }
      .logo-svg .al-spark { transform-origin: 32px 12.5px; animation: al-spark 3.4s ease-in-out infinite; }
      @keyframes al-breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.022); } }
      @keyframes al-glide { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -100; } }
      @keyframes al-glide2 { from { stroke-dashoffset: -50; } to { stroke-dashoffset: -150; } }
      @keyframes al-orb { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.13); } }
      @keyframes al-halo { 0% { transform: scale(1); opacity: .55; } 70%, 100% { transform: scale(1.95); opacity: 0; } }
      @keyframes al-spark { 0%, 100% { transform: translateY(0) scale(.92); opacity: .72; } 50% { transform: translateY(-2px) scale(1.18); opacity: 1; } }
    </style>
    <path class="al-bg" d="M32 3c14 0 29 8 29 28 0 21-14 30-29 30S3 52 3 32C3 12 18 3 32 3z" fill="#1d5a55"/>
    <path d="M32 32c-4-6-8-9-12-9a9 9 0 1 0 0 18c4 0 8-3 12-9zm0 0c4 6 8 9 12 9a9 9 0 1 0 0-18c-4 0-8 3-12 9z" fill="none" stroke="#fffaf0" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" opacity=".92"/>
    <path class="al-flow" pathLength="100" d="M32 32c-4-6-8-9-12-9a9 9 0 1 0 0 18c4 0 8-3 12-9zm0 0c4 6 8 9 12 9a9 9 0 1 0 0-18c-4 0-8 3-12 9z" fill="none" stroke="#f6b279" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path class="al-flow2" pathLength="100" d="M32 32c-4-6-8-9-12-9a9 9 0 1 0 0 18c4 0 8-3 12-9zm0 0c4 6 8 9 12 9a9 9 0 1 0 0-18c-4 0-8 3-12 9z" fill="none" stroke="#d3e3cf" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>
    <circle class="al-halo" cx="44" cy="32" r="4.6" fill="none" stroke="#e8894a" stroke-width="1.6"/>
    <circle class="al-orb" cx="44" cy="32" r="4.6" fill="#e8894a"/>
    <circle class="al-spark" cx="32" cy="12.5" r="2.6" fill="#d3e3cf"/>
  </svg>`;

  function hydrateHeader() {
    const nav = document.getElementById("siteNav");
    const menu = document.getElementById("siteMenu");
    if (!nav || !menu) return;

    const isEn = ACTIVE_LANG === "en";
    const T = isEn
      ? {
          back: "Ahmet Altun Main Website",
          home: "Home",
          screen: "Screen",
          learn: "Learn",
          modules: "Modules",
          experts: "Experts",
          research: "Research",
          staffGroup: "Specialist Tools",
          expertArea: "Specialist Area",
          forum: "Forum",
          admin: "Admin Center",
          login: "Sign in",
          account: "My Account",
          roadmap: "My Roadmap",
          forumMenu: "Specialist Forum",
          signout: "Sign out",
          backLong: "← Ahmet Altun Main Website",
          roles: { admin: "Admin", expert: "Expert", parent: "Parent", family: "Family" },
        }
      : {
          back: "Ahmet Altun Ana Sitesi",
          home: "Ana sayfa",
          screen: "Tarama",
          learn: "Eğitim",
          modules: "Modüller",
          experts: "Uzmanlar",
          research: "Araştırma",
          staffGroup: "Uzman Araçları",
          expertArea: "Uzman alanı",
          forum: "Forum",
          admin: "Yönetim",
          login: "Giriş",
          account: "Hesabım",
          roadmap: "Yol haritam",
          forumMenu: "Uzman forumu",
          signout: "Çıkış yap",
          backLong: "← Ahmet Altun Ana Sitesi",
          roles: { admin: "Yönetici", expert: "Uzman", parent: "Ebeveyn", family: "Aile" },
        };

    // Keep header immune to delayed i18n text-replacement reflows!
    nav.setAttribute("data-no-i18n", "1");

    // 1. Upgrade header logo <img> to inline animated SVG & wrap with subtle back-to-main-site button
    const logoEl = nav.querySelector(".logo");
    if (logoEl) {
      const logoImg = logoEl.querySelector("img");
      if (logoImg && !logoEl.querySelector("svg.logo-svg")) {
        const tmp = document.createElement("span");
        tmp.innerHTML = ANIMATED_LOGO_SVG;
        if (tmp.firstElementChild) logoImg.replaceWith(tmp.firstElementChild);
      }
      // Guarantee brand label reads "Spektra" across every page
      for (const n of [...logoEl.childNodes]) {
        if (n.nodeType === 3 && n.textContent && n.textContent.includes("AUTI-LEARN")) {
          n.textContent = n.textContent.replace(/AUTI-LEARN/g, "Spektra");
        }
      }
      if (!nav.querySelector(".nav-brand")) {
        const brand = document.createElement("div");
        brand.className = "nav-brand";
        const back = document.createElement("a");
        back.className = "nav-back-site";
        back.href = "/";
        back.title = T.back;
        back.setAttribute("aria-label", T.back);
        back.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>`;
        logoEl.parentNode.insertBefore(brand, logoEl);
        brand.appendChild(back);
        brand.appendChild(logoEl);
      }
    }

    const st = loadState();
    const staff = st.session.staff;
    const fam = st.session.active_family_id ? st.families[st.session.active_family_id] : null;
    const role = staff ? staff.role : (fam ? "family" : null);
    const isStaff = role === "expert" || role === "admin";
    const cur = location.pathname;

    nav.classList.toggle("site-nav--staff", isStaff);
    nav.classList.add("nav-js");

    // 2. Rock-solid single-row navigation: always 5 compact links (+ Forum only when logged in as specialist/admin)
    // Specialist Area & Admin Center live cleanly inside the right Account dropdown (and mobile drawer) so the bar NEVER overflows in TR or EN!
    const isActive = (matchPrefix, exact = false) => {
      if (!matchPrefix) return false;
      if (exact) return cur === matchPrefix || cur === matchPrefix.replace(/\/$/, "");
      return cur.startsWith(matchPrefix);
    };

    menu.innerHTML = "";
    const makeLink = (href, label, matchPrefix, opts = {}) => {
      const a = document.createElement("a");
      a.href = href;
      if (opts.cls) a.className = opts.cls;
      if (opts.liveDot) {
        const dot = document.createElement("i");
        dot.className = "nav-live-dot";
        dot.setAttribute("aria-hidden", "true");
        a.appendChild(dot);
      }
      const txt = document.createElement("span");
      txt.textContent = label;
      a.appendChild(txt);
      if (isActive(matchPrefix, opts.exact)) {
        a.classList.add("on");
        a.setAttribute("aria-current", "page");
      }
      menu.appendChild(a);
      return a;
    };

    makeLink(`${BASE}/`, T.home, `${BASE}/`, { exact: true, cls: "nav-mobile-only" });
    makeLink(`${BASE}/screen/`, T.screen, `${BASE}/screen`);
    makeLink(`${BASE}/learn/`, T.learn, `${BASE}/learn`);
    makeLink(`${BASE}/moduller/`, T.modules, `${BASE}/moduller`);
    makeLink(`${BASE}/uzmanlar/`, T.experts, `${BASE}/uzmanlar`);
    makeLink(`${BASE}/research/`, T.research, `${BASE}/research`);

    if (isStaff) {
      const sep = document.createElement("span");
      sep.className = "nav-sep";
      sep.setAttribute("aria-hidden", "true");
      menu.appendChild(sep);

      const lbl = document.createElement("span");
      lbl.className = "nav-drawer-label";
      lbl.textContent = T.staffGroup;
      menu.appendChild(lbl);

      makeLink(`${BASE}/forum/`, T.forum, `${BASE}/forum`, { cls: "nav-staff-link nav-forum-link", liveDot: true });
      makeLink(`${BASE}/expert/`, T.expertArea, `${BASE}/expert`, { cls: "nav-staff-link nav-mobile-only" });
      if (role === "admin") {
        makeLink(`${BASE}/yonetim/`, T.admin, `${BASE}/yonetim`, { cls: "nav-staff-link nav-admin-link nav-mobile-only" });
      }
    }

    const mSep = document.createElement("span");
    mSep.className = "nav-sep nav-mobile-only";
    mSep.setAttribute("aria-hidden", "true");
    menu.appendChild(mSep);
    makeLink("/", T.backLong, null, { cls: "nav-mobile-only" });

    const ink = document.createElement("span");
    ink.className = "nav-ink";
    ink.setAttribute("aria-hidden", "true");
    menu.appendChild(ink);

    const allLinks = [...menu.querySelectorAll("a")];
    allLinks.forEach((a, i) => a.style.setProperty("--i", String(i)));

    // 3. Liquid spring sliding indicator: glides smoothly across pages and on hover, ZERO width jitter
    const GLIDE_KEY = "spektra_nav_glide";
    const calmMode = document.documentElement.dataset.calm === "1" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const narrow = window.matchMedia("(max-width: 920px)");
    const getActiveLink = () => menu.querySelector("a.on:not(.nav-mobile-only)");
    const placeInk = (a, isHover = false, instant = false) => {
      if (!a || narrow.matches || a.classList.contains("nav-mobile-only")) {
        ink.classList.remove("is-on", "is-hover", "is-gliding");
        return;
      }
      if (instant || !ink.classList.contains("is-on")) {
        ink.style.transition = "none";
      }
      ink.style.width = a.offsetWidth + "px";
      ink.style.height = a.offsetHeight + "px";
      ink.style.transform = `translate3d(${a.offsetLeft}px, ${a.offsetTop}px, 0)`;
      ink.classList.toggle("is-hover", isHover && !a.classList.contains("on"));
      if (instant || !ink.classList.contains("is-on")) {
        void ink.offsetWidth;
        ink.style.transition = "";
        ink.classList.add("is-on");
      }
    };

    allLinks.forEach((a) => {
      a.addEventListener("pointerenter", () => { ink.classList.remove("is-gliding"); placeInk(a, true, false); });
      a.addEventListener("focus", () => { ink.classList.remove("is-gliding"); placeInk(a, true, false); });
      a.addEventListener("click", () => {
        if (narrow.matches || a.classList.contains("nav-mobile-only")) return;
        const from = getActiveLink() || a;
        try {
          sessionStorage.setItem(GLIDE_KEY, JSON.stringify({
            left: from.offsetLeft, top: from.offsetTop, width: from.offsetWidth, height: from.offsetHeight, ts: Date.now(),
          }));
        } catch {}
      });
    });
    const resetInk = () => {
      ink.classList.remove("is-gliding");
      const act = getActiveLink();
      if (act && !narrow.matches) placeInk(act, false, false);
      else ink.classList.remove("is-on", "is-hover");
    };
    menu.addEventListener("pointerleave", resetInk);
    menu.addEventListener("focusout", (e) => { if (!menu.contains(e.relatedTarget)) resetInk(); });

    let didCrossPageGlide = false;
    const syncActiveInk = (allowGlide = false) => {
      const act = getActiveLink();
      if (!act || narrow.matches) {
        ink.classList.remove("is-on", "is-hover", "is-gliding");
        return;
      }
      if (allowGlide && !didCrossPageGlide && !calmMode) {
        didCrossPageGlide = true;
        let prev = null;
        try {
          const raw = sessionStorage.getItem(GLIDE_KEY);
          sessionStorage.removeItem(GLIDE_KEY);
          if (raw) prev = JSON.parse(raw);
        } catch {}
        if (prev && (Date.now() - prev.ts) < 2800 && Math.abs((prev.left || 0) - act.offsetLeft) > 4) {
          ink.style.transition = "none";
          ink.style.width = prev.width + "px";
          ink.style.height = (prev.height || act.offsetHeight) + "px";
          ink.style.transform = `translate3d(${prev.left}px, ${prev.top ?? act.offsetTop}px, 0)`;
          ink.classList.add("is-on");
          ink.classList.remove("is-hover");
          void ink.offsetWidth;
          ink.style.transition = "";
          ink.classList.add("is-gliding");
          requestAnimationFrame(() => {
            placeInk(act, false, false);
            setTimeout(() => ink.classList.remove("is-gliding"), 540);
          });
          return;
        }
      }
      placeInk(act, false, true);
    };
    requestAnimationFrame(() => syncActiveInk(true));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => syncActiveInk(false));
    window.addEventListener("load", () => syncActiveInk(false), { once: true });
    window.addEventListener("resize", () => syncActiveInk(false), { passive: true });

    // 4. Unified mobile drawer + glass backdrop + sticky floating scroll observer + scroll progress bar
    if (!nav.querySelector(".nav-progress")) {
      const prog = document.createElement("span");
      prog.className = "nav-progress";
      prog.setAttribute("aria-hidden", "true");
      nav.appendChild(prog);
    }
    let backdrop = document.querySelector(".nav-backdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.className = "nav-backdrop";
      backdrop.setAttribute("aria-hidden", "true");
      const barHost = nav.closest(".site-bar") || nav;
      barHost.parentNode.insertBefore(backdrop, barHost);
    }
    const oldToggle = nav.querySelector(".nav-toggle");
    let toggle = oldToggle;
    if (oldToggle) {
      toggle = oldToggle.cloneNode(true);
      oldToggle.replaceWith(toggle);
    }
    const setOpen = (on, focusBack) => {
      nav.classList.toggle("is-open", on);
      backdrop.classList.toggle("is-on", on);
      if (toggle) {
        toggle.setAttribute("aria-expanded", String(on));
        toggle.setAttribute("aria-label", on ? "Menüyü kapat" : "Menüyü aç");
      }
      if (on && allLinks[0]) allLinks[0].focus({ preventScroll: true });
      if (!on && focusBack && toggle) toggle.focus();
    };
    if (toggle) toggle.addEventListener("click", (e) => { e.stopPropagation(); setOpen(!nav.classList.contains("is-open")); });
    backdrop.addEventListener("click", () => setOpen(false));
    narrow.addEventListener("change", () => { setOpen(false); syncActiveInk(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("is-open")) setOpen(false, true); });
    document.addEventListener("click", (e) => { if (nav.classList.contains("is-open") && !nav.contains(e.target)) setOpen(false); });

    if (!nav.dataset.alScrollBound) {
      nav.dataset.alScrollBound = "1";
      let stuck = false;
      let rafTick = false;
      const updateScroll = () => {
        rafTick = false;
        const y = window.scrollY;
        const s = y > 14;
        if (s !== stuck) {
          stuck = s;
          if (s) nav.setAttribute("data-stuck", "");
          else nav.removeAttribute("data-stuck");
        }
        const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const pct = Math.max(0, Math.min(1, y / docH));
        nav.style.setProperty("--nav-p", pct.toFixed(4));
      };
      const onScroll = () => {
        if (!rafTick) { rafTick = true; requestAnimationFrame(updateScroll); }
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      updateScroll();
    }

    // 5. Update login pill vs account chip (compact badge on bar; full name + Specialist/Admin links inside dropdown)
    const oldChip = document.getElementById("acctChip");
    const oldLogin = nav.querySelector(".login-pill");
    if (oldLogin && !role) {
      oldLogin.textContent = T.login;
    }
    if (role) {
      const who = staff ? (staff.name || staff.email) : (fam ? fam.code : T.roles.family);
      const label = T.roles[role] || role;
      const onStaffPage = cur.startsWith(`${BASE}/expert`) || cur.startsWith(`${BASE}/yonetim`);
      const chip = document.createElement("details");
      chip.className = "acct-chip" + (onStaffPage ? " is-staff-active" : "");
      chip.id = "acctChip";
      const subline = staff?.email ? `<span>${esc(staff.email)}</span>` : "";
      chip.innerHTML = `
        <summary aria-label="${esc(T.account)}"><span class="av" aria-hidden="true">${esc(who.slice(0, 1).toUpperCase())}</span><span class="who">${esc(who)}</span><span class="role role-${esc(role)}">${esc(label)}</span></summary>
        <div class="acct-menu">
          <div class="acct-menu-head"><b>${esc(who)}</b>${subline}</div>
          ${isStaff ? `<a href="${BASE}/expert/">${esc(T.expertArea)}</a>` : ""}
          ${isStaff ? `<a href="${BASE}/forum/">${esc(T.forumMenu)}</a>` : ""}
          ${role === "admin" ? `<a href="${BASE}/yonetim/">${esc(T.admin)}</a>` : ""}
          ${(role === "parent" || role === "family") ? `<a href="${BASE}/learn/path/">${esc(T.roadmap)}</a>` : ""}
          <a href="${BASE}/account/">${esc(T.account)}</a>
          <button type="button" data-signout>${esc(T.signout)}</button>
        </div>`;
      chip.querySelector("[data-signout]").addEventListener("click", () => {
        fetch("/api/auth/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
          .finally(() => { location.href = `${BASE}/`; });
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && chip.open) { chip.open = false; chip.querySelector("summary")?.focus(); }
      });
      document.addEventListener("click", (e) => {
        if (chip.open && !chip.contains(e.target)) chip.open = false;
      });
      if (oldChip) oldChip.replaceWith(chip);
      else if (oldLogin) oldLogin.replaceWith(chip);
    }

    // 6. Group compact Lang + Theme inside a unified .nav-utils pill next to login/account chip
    let actions = nav.querySelector(".nav-actions");
    const authEl = nav.querySelector("#acctChip, .login-pill");
    if (!actions) {
      actions = document.createElement("div");
      actions.className = "nav-actions";
      if (authEl) {
        authEl.parentNode.insertBefore(actions, authEl);
        actions.appendChild(authEl);
      } else {
        const toggleBtn = nav.querySelector(".nav-toggle");
        nav.insertBefore(actions, toggleBtn || null);
      }
    }
    let utils = actions.querySelector(".nav-utils");
    if (!utils) {
      utils = document.createElement("div");
      utils.className = "nav-utils";
      actions.insertBefore(utils, actions.firstChild);
    }
    if (!document.getElementById("alLangToggle")) {
      const lBtn = document.createElement("button");
      lBtn.type = "button";
      lBtn.id = "alLangToggle";
      lBtn.className = "nav-lang-btn";
      lBtn.setAttribute("data-no-i18n", "1");
      const isEn = ACTIVE_LANG === "en";
      lBtn.textContent = isEn ? "TR" : "EN";
      lBtn.setAttribute("aria-label", isEn ? "Türkçeye geç" : "Switch to English");
      lBtn.title = isEn ? "Türkçe" : "English";
      lBtn.addEventListener("click", () => {
        const next = ACTIVE_LANG === "en" ? "tr" : "en";
        try { localStorage.setItem(LANG_KEY, next); } catch {}
        const url = new URL(location.href);
        url.searchParams.delete("lang");
        if (url.href !== location.href) location.href = url.href;
        else location.reload();
      });
      utils.appendChild(lBtn);
      const uSep = document.createElement("span");
      uSep.className = "nav-util-sep";
      uSep.setAttribute("aria-hidden", "true");
      utils.appendChild(uSep);
    }
    if (!document.getElementById("alThemeToggle")) {
      const tBtn = document.createElement("button");
      tBtn.type = "button";
      tBtn.id = "alThemeToggle";
      tBtn.className = "nav-theme-btn";
      tBtn.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true" class="i-moon"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/></svg>
        <svg viewBox="0 0 24 24" aria-hidden="true" class="i-sun"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>`;
      tBtn.addEventListener("click", () => {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        applyTheme(next, true);
      });
      utils.appendChild(tBtn);
      applyTheme(document.documentElement.dataset.theme || resolveTheme(), false);
    }
  }

  function hydrateCatalogSearch() {
    const form = document.querySelector(".catalog-search");
    const input = document.getElementById("catalog-query");
    if (!form || !input) return;

    const filter = () => {
      const q = trLower(input.value.trim());
      let visibleMods = 0, visibleLessons = 0;
      document.querySelectorAll(".catalog-phase").forEach((phase) => {
        let phaseMods = 0;
        phase.querySelectorAll(".catalog-module").forEach((mod) => {
          const titleText = trLower(mod.querySelector(".catalog-module-title")?.textContent || "");
          const modMatch = !q || titleText.includes(q);
          let modVis = 0;
          mod.querySelectorAll(".catalog-lessons li").forEach((li) => {
            const match = modMatch || trLower(li.textContent).includes(q);
            li.hidden = !match;
            if (match) { modVis++; visibleLessons++; }
          });
          mod.hidden = modVis === 0;
          if (modVis > 0) {
            phaseMods++; visibleMods++;
            if (q) mod.open = true;
          }
        });
        phase.hidden = phaseMods === 0;
      });
      const totals = document.querySelectorAll(".catalog-totals b");
      if (totals.length >= 2) {
        totals[0].textContent = String(visibleMods);
        totals[1].textContent = String(visibleLessons);
      }
    };

    form.addEventListener("submit", (e) => { e.preventDefault(); filter(); });
    input.addEventListener("input", filter);
    const qp = new URLSearchParams(location.search).get("q");
    if (qp) { input.value = qp; filter(); }
  }

  function hydrateLoginPage() {
    if (!location.pathname.includes("/giris")) return;
    const grid = document.querySelector(".login-page .acct-grid");
    if (!grid) return;
    const card = grid.querySelector(".acct-card");
    if (!card) return;
    // Keep the REAL Google (Gmail) Sign-In button (`[data-google-all]`) active via portal.js + auth.js!
    // Add a compact local-demo helper strip right below for quick offline testing
    if (!card.querySelector(".demo-strip")) {
      const strip = document.createElement("div");
      strip.className = "demo-strip";
      strip.style.cssText = "margin-top:16px;padding-top:14px;border-top:1px solid var(--line)";
      strip.innerHTML = `
        <div class="fine" style="margin-bottom:8px">Hızlı tarayıcı içi demo (hesapsız önizleme):</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="chip" type="button" data-demo-role="parent">Demo Ebeveyn</button>
          <button class="chip" type="button" data-demo-role="expert">Demo Uzman</button>
          <button class="chip" type="button" data-demo-role="admin">Demo Yönetici</button>
        </div>`;
      card.appendChild(strip);
      strip.querySelectorAll("[data-demo-role]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const res = await fetch("/api/auth/demo-login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ role: btn.dataset.demoRole }),
          });
          const data = await res.json();
          if (data.success) location.href = window.__AUTILEARN_URL(data.redirect);
        });
      });
    }
    // Hide the local ".env.example" dev setup card
    const cards = document.querySelectorAll(".login-page > .acct-card");
    cards.forEach((c) => { if (c.textContent.includes(".env.example")) c.hidden = true; });
  }

  function hydrateGateHelpers() {
    // Keep REAL Google (Gmail) login buttons active on /expert/ and /yonetim/!
    // Only clarify the fallback demo code inside the legacy box
    if (location.pathname.includes("/expert")) {
      const box = document.getElementById("legacy-box");
      if (box) {
        const hint = box.querySelector(".hint");
        if (hint) hint.innerHTML = `Geliştirme / demo erişim kodu (<code>${DEMO_CODE}</code>):`;
      }
      const gHint = document.getElementById("gate-hint");
      if (gHint) gHint.textContent = "Yönetici tarafından yetkilendirilen Gmail hesabınızla giriş yapın; uzman profilinizi oluşturup etiketli veri katkısı verebilirsiniz.";
    }
    if (location.pathname.includes("/yonetim")) {
      const hint = document.getElementById("loginHint");
      if (hint) hint.innerHTML = `Yetkili yönetici Gmail hesabınızla giriş yapıp uzman Gmail adreslerini yetkilendirebilirsiniz. Yerel demo erişim kodu: <code>${DEMO_CODE}</code>.`;
    }
  }

  function hydrateLearnHome() {
    if (!location.pathname.endsWith("/learn/") && !location.pathname.endsWith("/learn")) return;
    const st = loadState();
    const fam = st.session.active_family_id ? st.families[st.session.active_family_id] : null;
    if (!fam) return;
    const paths = document.getElementById("paths");
    if (paths) paths.hidden = true;
    const heroLeft = document.querySelector(".p-hero > div");
    if (!heroLeft || heroLeft.querySelector(".active-fam-box")) return;
    const hasProf = Boolean(fam.answers);
    const box = document.createElement("div");
    box.className = "active-fam-box";
    box.style.marginTop = "20px";
    box.innerHTML = `
      <div class="panel-card" style="margin:0 0 18px;padding:18px 22px">
        <div class="fine">Aktif aile kodu: <b style="font-family:monospace;font-size:15px;color:var(--teal)">${esc(fam.code)}</b>${fam.age_band ? " · " + esc(AGE_BAND_NAMES[fam.age_band]) : ""}${fam.overall_level ? " · " + esc(LEVEL_NAMES[fam.overall_level]) : ""}</div>
        <div class="cta-row" style="margin-top:14px">
          <a class="btn btn-primary" href="${hasProf ? `${BASE}/learn/path/` : `${BASE}/learn/profile/`}"><span>${hasProf ? "Yol haritama devam et" : "Gelişim profilime başla"}</span></a>
          <a class="btn btn-ghost" href="${BASE}/learn/profile/"><span>Profili güncelle</span></a>
          <button class="btn btn-ghost" id="localFamLogout" type="button"><span>Çıkış</span></button>
        </div>
      </div>`;
    heroLeft.appendChild(box);
    box.querySelector("#localFamLogout").addEventListener("click", async () => {
      await fetch("/api/learn/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      location.reload();
    });
  }

  function hydrateLearnProfile() {
    if (!location.pathname.includes("/learn/profile")) return;
    const st = loadState();
    const fam = st.session.active_family_id ? st.families[st.session.active_family_id] : null;
    if (!fam) return;
    if (fam.age_band) {
      const r = document.querySelector(`input[name="age"][value="${fam.age_band}"]`);
      if (r) r.checked = true;
    }
    if (Array.isArray(fam.answers)) {
      fam.answers.forEach((v, i) => {
        const r = document.querySelector(`input[name="q${i}"][value="${v}"]`);
        if (r) r.checked = true;
      });
    }
    if (fam.declared_level) {
      const r = document.querySelector(`input[name="declared"][value="${fam.declared_level}"]`);
      if (r) r.checked = true;
    }
  }

  async function hydrateLearnPath() {
    if (!location.pathname.includes("/learn/path")) return;
    const st = loadState();
    let fam = st.session.active_family_id ? st.families[st.session.active_family_id] : null;
    if (!fam || !fam.answers) {
      // Create a smooth starter preview family so /learn/path is immediately interactive
      fam = {
        id: "preview", code: "ONIZLEME", age_band: fam?.age_band || "child",
        answers: Array(15).fill(1),
        domain_levels: { iletisim: 2, sosyal: 2, duyusal: 2, davranis: 2, gunluk: 2 },
        overall_level: 2, declared_level: null, level_source: "profile_suggestion",
        screening: fam?.screening || null, research_consent: false, google_linked: false,
        expert_level: null, expert_assessed_on: null, progress: fam?.progress || {},
      };
    }

    const meta = await getMeta();
    const plan = buildRoadmap(meta, st, fam);
    const pct = plan.total ? Math.round((plan.done / plan.total) * 100) : 0;
    const circ = 2 * Math.PI * 62;

    // 1. Heading & badges
    const h1 = document.querySelector(".path-head h1");
    if (h1) h1.innerHTML = `${esc(AGE_BAND_NAMES[fam.age_band] || "6-11 yaş")} için <span class="grad">${esc(LEVEL_NAMES[fam.overall_level] || "Orta düzey destek")}</span> yolu`;

    const badges = document.querySelector(".path-head .badges");
    if (badges) {
      let srcBadge = `<span class="badge warm">Yanıtlarınızdan öneri · tanı değildir</span>`;
      if (fam.level_source === "expert_confirmed") srcBadge = `<span class="badge">Uzman değerlendirmesi${fam.expert_assessed_on ? " · " + esc(fam.expert_assessed_on) : ""}</span>`;
      else if (fam.level_source === "parent_reported_clinical") srcBadge = `<span class="badge">Uzman raporu (ebeveyn beyanı)</span>`;
      const domBadges = Object.entries(DOMAIN_NAMES).map(([k, name]) => {
        const lv = (fam.domain_levels && fam.domain_levels[k]) || 2;
        return `<span class="badge ${lv === 3 ? "warm" : ""}">${esc(name)} · ${lv}</span>`;
      }).join("");
      badges.innerHTML = srcBadge + domBadges;
    }

    // 2. Progress ring
    const ringFg = document.querySelector(".ring .fg");
    const ringB = document.querySelector(".ring b");
    const ringCount = document.querySelector(".ring-wrap .fine b");
    if (ringFg) {
      const offset = (circ * (1 - (plan.total ? plan.done / plan.total : 0))).toFixed(2);
      ringFg.setAttribute("stroke-dashoffset", offset);
      ringFg.dataset.ring = offset;
    }
    if (ringB) { ringB.textContent = pct + "%"; ringB.dataset.count = String(pct); }
    if (ringCount) ringCount.textContent = `${plan.done} / ${plan.total}`;

    // 3. Next lesson card
    const nextCard = document.querySelector(".next-card");
    if (nextCard && plan.next) {
      nextCard.href = `${BASE}/learn/lesson/${plan.next.id}/`;
      const nb = nextCard.querySelector("b");
      if (nb) nb.textContent = plan.next.title;
    }

    // 3b. Dynamic 5-domain SVG Radar Chart matching family.domain_levels
    const radarSvg = document.querySelector(".profile-viz svg.radar");
    if (radarSvg) {
      const domOrder = ["iletisim", "sosyal", "duyusal", "davranis", "gunluk"];
      const cx = 270, cy = 175;
      const pts = domOrder.map((k, i) => {
        const lv = Math.max(1, Math.min(3, Number(fam.domain_levels?.[k] || 1)));
        const r = lv * 36;
        const angle = (-90 + i * 72) * (Math.PI / 180);
        return [cx + r * Math.cos(angle), cy + r * Math.sin(angle), lv];
      });
      const poly = radarSvg.querySelector("polygon.shape");
      if (poly) poly.setAttribute("points", pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "));
      const circles = radarSvg.querySelectorAll("circle");
      pts.forEach(([x, y, lv], i) => {
        if (circles[i]) {
          circles[i].setAttribute("cx", x.toFixed(1));
          circles[i].setAttribute("cy", y.toFixed(1));
          circles[i].setAttribute("fill", lv === 3 ? "#c2564b" : lv === 2 ? "#e8894a" : "#2f7d75");
        }
      });
      const fig = document.querySelector(".profile-viz figure");
      if (fig) fig.classList.add("in");
    }

    // 3c. Transparent Stratification Summary Card (Selected vs Excluded from pool)
    const stInfo = plan.stratification;
    const timeline = document.querySelector(".timeline");
    if (timeline && stInfo) {
      let stratBox = document.getElementById("stratificationSummary");
      if (!stratBox) {
        stratBox = document.createElement("section");
        stratBox.id = "stratificationSummary";
        stratBox.className = "strat-card";
        timeline.parentNode.insertBefore(stratBox, timeline);
      }
      const sharePct = stInfo.pool_lessons ? Math.round((stInfo.selected_lessons / stInfo.pool_lessons) * 100) : 0;
      const pillGroup = (arr, cls, emptyText) =>
        arr.length
          ? arr.map((k) => `<span class="badge ${cls}">${esc(DOMAIN_NAMES[k] || k)}</span>`).join(" ")
          : `<span class="fine">${emptyText}</span>`;

      const excludedHtml = stInfo.excluded_modules.length
        ? `<details class="strat-excluded">
            <summary>Yol haritanızdan çıkarılan modülleri gör (${stInfo.excluded_modules.length} modül · havuzda bekletildi)</summary>
            <ul>
              ${stInfo.excluded_modules.map((ex) => `
                <li>
                  <span><b>${esc(ex.title)}</b> <span class="fine">(${ex.lesson_count} ders)</span></span>
                  <span class="fine">${esc(ex.reason)}</span>
                </li>`).join("")}
            </ul>
            <p class="fine" style="margin-top:10px">İsterseniz bu modüllere de <a href="${BASE}/moduller/" style="color:var(--teal);font-weight:700">Eğitim modülleri kataloğundan</a> dilediğiniz zaman ulaşabilirsiniz.</p>
          </details>`
        : `<p class="fine" style="margin-top:12px">Tüm gelişim alanlarında yoğun destek gerektiği için havuzdaki tüm modüller programa dahil edildi.</p>`;

      stratBox.innerHTML = `
        <div class="strat-head">
          <div class="strat-head-copy">
            <span class="eyebrow" style="margin-bottom:6px;display:inline-block">Kişiselleştirilmiş Tabakalama</span>
            <h2>Havuzdan çocuğunuza özel seçilen program</h2>
            <p class="fine" style="margin:6px 0 0;max-width:640px">
              <b>${stInfo.pool_modules} modül / ${stInfo.pool_lessons} derslik</b> eğitim havuzundan çocuğunuzun yaş grubu (<b>${esc(AGE_BAND_NAMES[stInfo.age_band])}</b>), destek düzeyi (<b>Düzey ${stInfo.overall_level}</b>) ve 5 gelişim alanı profiline göre <b>${stInfo.selected_modules} modül / ${stInfo.selected_lessons} öncelikli ders</b> (%${sharePct}) seçildi.
            </p>
          </div>
          <div class="strat-counters">
            <div class="strat-counter">
              <b>${stInfo.selected_modules}/${stInfo.pool_modules}</b>
              <span>Modül</span>
            </div>
            <div class="strat-counter warm">
              <b>${stInfo.selected_lessons}/${stInfo.pool_lessons}</b>
              <span>Ders</span>
            </div>
          </div>
        </div>
        <div class="strat-domains">
          <div><div class="fine" style="font-weight:700;margin-bottom:6px">Öncelikli odak (Düzey 3)</div><div style="display:flex;gap:6px;flex-wrap:wrap">${pillGroup(stInfo.priority_domains, "warm", "Yok")}</div></div>
          <div><div class="fine" style="font-weight:700;margin-bottom:6px">Destek alanları (Düzey 2)</div><div style="display:flex;gap:6px;flex-wrap:wrap">${pillGroup(stInfo.support_domains, "", "Yok")}</div></div>
          <div><div class="fine" style="font-weight:700;margin-bottom:6px">Düşük ihtiyaç · Havuzda (Düzey 1)</div><div style="display:flex;gap:6px;flex-wrap:wrap">${pillGroup(stInfo.strength_domains, "", "Yok")}</div></div>
        </div>
        ${excludedHtml}`;
    }

    // 4. Timeline modules & lessons (preserve the existing .rail element so Motion scroll stays attached!)
    if (timeline) {
      const iconMap = { video: "video", document: "file-text", activity: "list-checks" };
      const phasesHtml = plan.phases.filter((p) => p.total > 0).map((phase) => `
        <article class="t-phase ${phase.done === phase.total ? "complete" : ""}">
          <span class="dot">${phase.number}</span>
          <h2>${esc(phase.name)}</h2>
          <p class="count">${phase.done} / ${phase.total} ders</p>
          <div>
            ${phase.modules.map((m) => `
              <div class="mod-card"${m.priority ? ' style="border-color:var(--apricot)"' : ""}>
                <header>
                  <div>
                    <h3>${esc(m.title)}</h3>
                    ${m.strat_reason ? `<div class="fine" style="margin-top:2px">${esc(m.strat_reason)} · <b>${m.lessons.length}/${m.pool_count} ders seçildi</b></div>` : ""}
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                    ${m.strat_tag ? `<span class="badge ${m.priority ? "warm" : ""}">${esc(m.strat_tag)}</span>` : ""}
                    <span class="badge">${esc(DOMAIN_NAMES[m.domain] || "Genel")}</span>
                  </div>
                </header>
                ${m.summary ? `<p class="sum">${esc(m.summary)}</p>` : ""}
                ${m.lessons.map((l) => `
                  <a class="lesson-link ${l.done ? "done" : ""}" href="${BASE}/learn/lesson/${l.id}/">
                    <span class="chk"><i data-lucide="check"></i></span>
                    <span class="t">${esc(l.title)}</span>
                    <span class="m"><i data-lucide="${iconMap[l.type] || "book-open"}"></i>${l.minutes} dk</span>
                  </a>`).join("")}
              </div>`).join("")}
          </div>
        </article>`).join("");
      timeline.querySelectorAll(".t-phase").forEach((n) => n.remove());
      timeline.insertAdjacentHTML("beforeend", phasesHtml);
    }

    // 5. Screening, specialist profile link, Google link & consent cards
    const rc = document.getElementById("researchConsent");
    if (rc) rc.checked = Boolean(fam.research_consent);
    const dataCards = document.querySelectorAll("#data .acct-card");
    if (fam.screening && dataCards[0]) {
      const s = fam.screening;
      dataCards[0].innerHTML = `
        <h3><i data-lucide="clipboard-check"></i> Taramanız</h3>
        <p><span class="badge ${s.band !== "düşük" ? "warm" : ""}">${s.aq10_score} / 10 işaret · ${esc(s.band)} düzey</span></p>
        <p class="fine">${esc(BAND_TEXT[s.band] || "")} Bu bir tanı değildir; yol haritanız taramaya değil gelişim profilinize göre hazırlanır.</p>`;
    }
    if (dataCards[1]) {
      if (fam.level_source === "expert_confirmed" && fam.expert_profile_uid) {
        dataCards[1].innerHTML = `
          <h3><i data-lucide="stethoscope"></i> Uzman değerlendirmesi</h3>
          <p><span class="badge"><i data-lucide="badge-check"></i>${esc(LEVEL_NAMES[fam.expert_level] || "")}</span></p>
          <p class="fine">Yol haritanız ${fam.expert_name ? `<b>${esc(fam.expert_name)}</b> tarafından değerlendirilen` : "uzmanınızın değerlendirdiği"} düzeye göre hazırlandı${fam.expert_assessed_on ? ` (${esc(fam.expert_assessed_on)})` : ""}.</p>
          <div class="cta-row"><a class="btn btn-primary btn-sm" href="${BASE}/uzmanlar/?id=${encodeURIComponent(fam.expert_profile_uid)}"><span>Uzman profilini gör →</span></a><a class="btn btn-ghost btn-sm" href="${BASE}/uzmanlar/"><span>Tüm uzmanlar</span></a></div>`;
      } else if (!dataCards[1].querySelector('a[href*="uzmanlar"]')) {
        const p = document.createElement("p");
        p.className = "fine";
        p.style.marginTop = "12px";
        p.innerHTML = `<a href="${BASE}/uzmanlar/" style="color:var(--teal);font-weight:700">Onaylı Spektra uzman profillerini incele →</a>`;
        dataCards[1].appendChild(p);
      }
    }
    if (dataCards[2] && fam.google_linked) {
      const linkBtn = dataCards[2].querySelector("[data-google-link]");
      if (linkBtn) {
        const wrap = document.createElement("div");
        wrap.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0";
        wrap.innerHTML = `<span class="badge">Google bağlı ✓${fam.account_email ? " · " + esc(fam.account_email) : ""}</span><button class="chip" data-google-unlink type="button">Bağlantıyı kaldır</button>`;
        linkBtn.replaceWith(wrap);
      }
    }
    if (window.lucide) window.lucide.createIcons({ attrs: { class: "i", "aria-hidden": "true" } });
    if (window.__AL_I18N_APPLY) window.__AL_I18N_APPLY();
  }

  async function hydrateLearnLesson() {
    if (!location.pathname.includes("/learn/lesson/")) return;
    const btn = document.getElementById("doneBtn");
    if (!btn) return;
    const lid = btn.dataset.lesson;
    const st = loadState();
    const fam = st.session.active_family_id ? st.families[st.session.active_family_id] : null;
    if (!fam) return;
    const isDone = Boolean(fam.progress && fam.progress[lid]);
    btn.dataset.done = isDone ? "1" : "0";
    const span = btn.querySelector("span");
    if (span) span.textContent = isDone ? "Tamamlandı — geri al" : "Dersi tamamladım";
    btn.className = "btn " + (isDone ? "btn-ghost" : "btn-primary");

    const meta = await getMeta();
    const plan = buildRoadmap(meta, st, fam);
    const sideP = document.getElementById("sideProgress");
    const sideB = document.getElementById("sideBar");
    if (sideP) sideP.textContent = `${plan.done} / ${plan.total} ders`;
    if (sideB) sideB.style.width = (plan.total ? Math.round((plan.done / plan.total) * 100) : 0) + "%";
  }

  function hydrateAccountPage() {
    if (!location.pathname.includes("/account")) return;
    const st = loadState();
    const staff = st.session.staff;
    const fam = st.session.active_family_id ? st.families[st.session.active_family_id] : null;
    const roleLabels = { admin: "Yönetici", expert: "Uzman", parent: "Ebeveyn", revoked: "Erişim kapalı" };

    const lead = document.querySelector(".acct-page .lead");
    if (lead && (staff || fam)) {
      lead.innerHTML = staff
        ? `<b>${esc(staff.name)}</b> · <span class="role-badge">${esc(roleLabels[staff.role] || staff.role)}</span><br><span class="fine">${esc(staff.email)}</span>`
        : `<b>Aile oturumu</b> · <span class="role-badge">${esc(fam.code)}</span>`;
    }

    const cards = document.querySelectorAll(".acct-page .acct-grid .acct-card");
    const famCard = cards[0];
    const roleCard = cards[1];

    if (famCard) {
      const fams = Object.values(st.families || {});
      const listHtml = fams.length
        ? `<div style="display:grid;gap:8px;margin:12px 0">${fams.map((f) => {
            const active = f.id === st.session.active_family_id;
            const info = [f.age_band ? AGE_BAND_NAMES[f.age_band] : "Profil bekleniyor", f.overall_level ? LEVEL_NAMES[f.overall_level] : "", `${Object.keys(f.progress || {}).length} ders`].filter(Boolean).join(" · ");
            return `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:14px;background:var(--glass);border:1px solid ${active ? "var(--teal)" : "var(--line)"}">
              <div><b style="font-family:monospace">${esc(f.code)}</b> ${active ? '<span class="badge">Aktif</span>' : ""} ${f.google_linked ? '<span class="badge">Google</span>' : ""}<div class="fine">${esc(info)}</div></div>
              ${active ? `<a class="chip" href="${BASE}/learn/path/">Aç</a>` : `<button class="chip" type="button" data-switch="${esc(f.id)}">Seç</button>`}
            </div>`;
          }).join("")}</div>`
        : `<p class="fine">Henüz bir çocuk kaydı yok. Aile eğitim portalından başlayabilir veya yeni kayıt ekleyebilirsiniz.</p>`;
      const googleAction = fam
        ? (fam.google_linked
            ? `<button class="btn btn-ghost btn-sm" data-google-unlink type="button"><span>Google bağlantısını kaldır</span></button>`
            : `<button class="btn btn-ghost btn-sm" data-google-link type="button"><i data-lucide="link"></i><span>Google ile bağla</span></button>`)
        : "";
      famCard.innerHTML = `
        <h3><i data-lucide="users"></i> Çocuklarım</h3>
        ${listHtml}
        <div class="cta-row">
          <a class="btn btn-primary btn-sm" href="${BASE}/learn/path/"><span>Yol haritam</span></a>
          <button class="btn btn-ghost btn-sm" data-add-child type="button"><span>+ Yeni çocuk ekle</span></button>
          ${googleAction}
        </div>
        <p class="msg" id="accountMsg" data-msg="family" role="alert"></p>`;

      if (!document.getElementById("childDialog")) {
        document.body.insertAdjacentHTML("beforeend", `
          <dialog class="sheet" id="childDialog">
            <h3>Yeni çocuk kaydı oluşturuldu</h3>
            <p class="fine">Yedek aile kodu: <output id="childCode" style="font-family:monospace;font-weight:700"></output></p>
            <p class="msg" id="childMsg"></p>
            <div class="cta-row">
              <button class="btn btn-primary btn-sm" id="childGo" type="button"><span>Gelişim profiline geç</span></button>
              <button class="chip" id="childCopy" type="button"><span>Kopyala</span></button>
              <button class="chip" id="childPrint" type="button"><span>Yazdır</span></button>
            </div>
          </dialog>`);
      }
    }

    if (roleCard) {
      if (!staff) {
        roleCard.innerHTML = `
          <h3><i data-lucide="stethoscope"></i> Rolüm</h3>
          <p class="fine">Roller Google ile giriş yapınca görünür. Uzmanlık başvurusu için önce Google hesabınızla giriş yapın.</p>
          <div class="cta-row">
            <button class="btn btn-primary btn-sm" data-google-staff type="button"><i data-lucide="log-in"></i><span>Google ile giriş yap</span></button>
          </div>
          <p class="msg" data-msg="staff" role="alert"></p>`;
      } else if (staff.role === "parent") {
        const pending = staff.requested_role === "expert";
        roleCard.innerHTML = `
          <h3><i data-lucide="stethoscope"></i> Rolüm</h3>
          <p>Mevcut rolünüz: <span class="badge">Ebeveyn</span></p>
          ${pending
            ? `<p class="fine" style="margin-top:8px"><span class="badge warm">Uzman başvurunuz yönetici onayı bekliyor</span></p>`
            : `<p class="fine" style="margin-top:8px">Klinisyen veya eğitim uzmanıysanız Uzman Veri Alanı ve Uzman Rehberi için başvurabilirsiniz.</p>
               <div class="cta-row"><button class="btn btn-primary btn-sm" data-request-expert type="button"><span>Uzman erişimine başvur</span></button></div>`}
          <div class="cta-row" style="margin-top:10px"><button class="btn btn-ghost btn-sm" data-staff-logout type="button"><span>Çıkış yap</span></button></div>
          <p class="msg" data-msg="staff" role="alert"></p>`;
      } else {
        roleCard.innerHTML = `
          <h3><i data-lucide="stethoscope"></i> Rolüm</h3>
          <p>Mevcut rolünüz: <span class="badge">${esc(roleLabels[staff.role] || staff.role)}</span></p>
          <div class="cta-row" style="margin-top:12px">
            ${(staff.role === "expert" || staff.role === "admin") ? `<a class="btn btn-primary btn-sm" href="${BASE}/expert/"><span>Uzman alanı</span></a>` : ""}
            ${staff.role === "admin" ? `<a class="btn btn-ghost btn-sm" href="${BASE}/yonetim/"><span>Yönetim merkezi</span></a>` : ""}
            <button class="btn btn-ghost btn-sm" data-staff-logout type="button"><span>Çıkış yap</span></button>
          </div>
          <p class="msg" data-msg="staff" role="alert"></p>`;
      }
    }

    // Hide dev Firebase setup card
    document.querySelectorAll(".acct-page > .acct-card").forEach((c) => {
      if (c.textContent.includes("FIREBASE_ADMIN_EMAILS")) c.hidden = true;
    });
    if (window.lucide) window.lucide.createIcons({ attrs: { class: "i", "aria-hidden": "true" } });
    if (window.__AL_I18N_APPLY) window.__AL_I18N_APPLY();
  }

  // Hydrate header the INSTANT #siteNav enters the DOM (BEFORE first paint / View Transition snapshot!)
  let headerHydratedOnce = false;
  const tryEarlyHeaderHydrate = () => {
    if (headerHydratedOnce) return true;
    const nav = document.getElementById("siteNav");
    if (nav && nav.querySelector("#siteMenu") && nav.querySelector(".nav-toggle")) {
      headerHydratedOnce = true;
      try { hydrateHeader(); } catch {}
      return true;
    }
    return false;
  };
  if (!tryEarlyHeaderHydrate() && typeof MutationObserver !== "undefined") {
    const navObs = new MutationObserver(() => {
      if (tryEarlyHeaderHydrate()) navObs.disconnect();
    });
    navObs.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener("DOMContentLoaded", () => navObs.disconnect(), { once: true });
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (!headerHydratedOnce) { headerHydratedOnce = true; hydrateHeader(); }
    hydrateCatalogSearch();
    hydrateLoginPage();
    hydrateGateHelpers();
    hydrateLearnHome();
    hydrateLearnProfile();
    hydrateLearnPath();
    hydrateLearnLesson();
    hydrateAccountPage();

    // Register & immediately update Service Worker scoped to /projeler/autilearn/static/
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register(`${BASE}/static/sw.js`, { scope: `${BASE}/static/` })
        .then((reg) => { try { reg.update(); } catch {} })
        .catch(() => {});
    }
  });
})();
