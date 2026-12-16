(() => {
  const $ = (s) => document.querySelector(s);
  const PHASE = { 1: 'Anlama ve aile iyiliği', 2: 'Ortam ve rutin', 3: 'Beceri geliştirme', 4: 'Pekiştirme ve genelleme' };
  const ST = { draft: 'Taslak', in_review: 'İncelemede', published: 'Yayında' };
  const ROLE_LABEL = { parent: 'Ebeveyn', expert: 'Uzman', admin: 'Yönetici', revoked: 'Erişim kapalı' };
  const SHARE_LABEL = { open: 'Açık', claimed: 'Kullanıldı', expired: 'Süresi doldu' };
  const SRC_LABEL = {
    expert_confirmed: 'Uzman onaylı',
    parent_reported_clinical: 'Aile beyanı (klinik)',
    profile_suggestion: 'Profil önerisi',
    '': '—',
  };
  const ACTION_LABEL = {
    'user.role': 'Rol değişikliği',
    'invite.create': 'Rol daveti',
    'invite.delete': 'Davet iptali',
    'contribution.delete': 'Vaka silme',
    'contribution.export_csv': 'Uzman CSV',
    'family.delete': 'Aile kaydı silme',
    'research.export_csv': 'Araştırma CSV',
    'module.create': 'Modül eklendi',
    'module.update': 'Modül güncellendi',
    'module.delete': 'Modül silindi',
    'module.active': 'Modül durumu',
    'module.active_all': 'Toplu modül durumu',
    'lesson.create': 'Ders eklendi',
    'lesson.update': 'Ders güncellendi',
    'lesson.delete': 'Ders silindi',
    'lesson.status': 'Ders yayını',
    'lesson.duplicate': 'Ders kopyalandı',
    'asset.upload': 'Dosya yüklendi',
    'preview.publish': 'Önizleme yayını',
    'preview.revert': 'Önizleme geri alındı',
    'review.decision': 'Uzman inceleme kararı',
    'proposal.decision': 'Modül önerisi kararı',
    'backup.push': 'Bulut yedek',
    'backup.restore': 'Bulut geri yükleme',
  };
  const REV_KIND = { approve: 'Klinik onay', revision: 'Düzeltme önerisi', citation: 'Kaynak önerisi', concern: 'Klinik uyarı' };
  const REV_SEC = {
    all: 'Tüm ders', kisaca: 'Kısaca özeti', body: 'Ana metin', science: 'Bilimsel not',
    evde: 'Evde uygulama', hata: 'Sık yapılan hatalar', uzman: 'Uzmana danışın',
    games: 'Oyunlar', checklist: 'Kontrol listesi', refs: 'Kaynaklar',
  };
  const REV_ST = { pending: 'Onay bekliyor', approved_for_edit: 'Düzenlemeye alındı', applied: 'Uygulandı', rejected: 'Reddedildi' };
  const PROP_ST = { pending: 'Onay bekliyor', approved_draft: 'Onaylandı (Taslak)', published: 'Yayında', needs_revision: 'Düzenleme istendi', rejected: 'Reddedildi' };
  let activeReviewForEditor = null;

  let code = sessionStorage.getItem('adminCode') || '';
  let data = null;
  let editing = null;
  let editingModule = null;
  let tmr = null;
  let activeContribId = null;
  let filtersInitialized = false;
  const PAGE_SIZE = 50;
  const paging = { c: 0, f: 0, a: 0 };
  let contentLoaded = false;

  const call = async (url, method = 'GET', body) => {
    const opt = { method, credentials: 'same-origin', headers: code ? { 'X-Admin-Code': code } : {} };
    if (body instanceof FormData) opt.body = body;
    else if (body) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    const r = await fetch(url, opt);
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.success === false) throw new Error(j.error || 'Hata');
    return j;
  };

  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null) continue;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    kids.flat().forEach((c) => { if (c !== undefined && c !== null && c !== false) e.append(c); });
    return e;
  };

  const icons = () => window.lucide && window.lucide.createIcons({ attrs: { class: 'i', 'aria-hidden': 'true' } });
  const when = (t) => (t ? new Date(t * 1000).toLocaleString('tr-TR') : '—');
  const whenIso = (iso) => (iso ? new Date(iso).toLocaleString('tr-TR') : '—');
  const debounce = (fn, ms = 250) => { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; };

  async function downloadCsv(url, filename, msgEl) {
    try {
      const r = await fetch(url, { credentials: 'same-origin', headers: code ? { 'X-Admin-Code': code } : {} });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'İndirilemedi');
      const blobUrl = URL.createObjectURL(await r.blob());
      const a = h('a', { href: blobUrl, download: filename });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      loadAudit();
    } catch (e) {
      if (msgEl) msgEl.textContent = e.message; else alert(e.message);
    }
  }

  // ---------- tabs & sub-tabs
  const tabs = [...document.querySelectorAll('[data-tab]')];
  const subPanels = [...document.querySelectorAll('[data-sub]')];

  const showSub = (name) => {
    subPanels.forEach((p) => { p.hidden = p.dataset.sub !== name; });
    document.querySelectorAll('[data-sub-btn]').forEach((b) => b.classList.toggle('on', b.dataset.subBtn === name));
    if (name === 'contributions') loadContributions();
    else if (name === 'families' || name === 'shares') loadFamilies();
  };

  const showTab = (name) => {
    tabs.forEach((t) => { t.hidden = t.dataset.tab !== name; });
    document.querySelectorAll('[data-tab-btn]').forEach((b) => b.classList.toggle('on', b.dataset.tabBtn === name));
    try { history.replaceState(null, '', '#' + name); } catch (e) { /* ignore */ }
    if (name === 'overview') loadOverview();
    else if (name === 'content') loadContent();
    else if (name === 'data') {
      const activeSub = document.querySelector('[data-sub-btn].on')?.dataset.subBtn || 'contributions';
      showSub(activeSub);
    } else if (name === 'users') loadUsers();
    else if (name === 'reviews') loadReviewsQueue();
    else if (name === 'forum') loadForumMod();
    else if (name === 'audit') loadAudit();
    else if (name === 'backup') loadBackup();
  };

  document.querySelectorAll('[data-rsub-btn]').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('[data-rsub-btn]').forEach((x) => x.classList.toggle('on', x === b));
      document.querySelectorAll('[data-rsub]').forEach((p) => { p.hidden = p.dataset.rsub !== b.dataset.rsubBtn; });
    };
  });

  document.querySelectorAll('[data-tab-btn]').forEach((b) => { b.onclick = () => showTab(b.dataset.tabBtn); });
  document.querySelectorAll('[data-sub-btn]').forEach((b) => { b.onclick = () => showSub(b.dataset.subBtn); });
  document.querySelectorAll('[data-jump]').forEach((b) => {
    b.onclick = () => {
      const [tab, sub] = b.dataset.jump.split(':');
      showTab(tab);
      if (sub) showSub(sub);
    };
  });

  // ---------- initial load (lazy per active tab for fast startup)
  async function loadContent(force = false) {
    if (contentLoaded && !force && data) return;
    data = await call('/api/admin/content');
    contentLoaded = true;
    renderContent();
  }

  async function load() {
    await call('/api/admin/overview');
    $('#login').hidden = true;
    $('#app').hidden = false;
    const current = document.querySelector('[data-tab-btn].on')?.dataset.tabBtn || 'overview';
    if (current === 'content') await loadContent(true);
    else showTab(current);
    icons();
  }

  $('#refreshAll').onclick = () => load().catch((e) => alert(e.message));

  // ---------- 1. OVERVIEW
  function renderBars(el, entries, warm = false) {
    el.replaceChildren();
    if (!entries.length) { el.append(h('p', { class: 'fine' }, 'Henüz veri yok.')); return; }
    const max = Math.max(1, ...entries.map((x) => x.value));
    for (const item of entries) {
      const pct = Math.round((item.value / max) * 100);
      el.append(h('div', { class: 'bar-item' },
        h('div', { class: 'bar-head' }, h('span', {}, item.label), h('span', { class: 'mono' }, String(item.value))),
        h('div', { class: 'bar-track' }, h('div', { class: 'bar-fill' + (warm ? ' warm' : ''), style: `width:${pct}%` })),
      ));
    }
  }

  async function loadOverview() {
    try {
      const ov = await call('/api/admin/overview');
      const badge = $('#pendingBadge');
      const pend = ov.users.pending_experts || 0;
      badge.hidden = pend === 0;
      badge.textContent = String(pend);

      const revBadge = $('#reviewsBadge');
      const revInfo = ov.reviews || { pending_reviews: 0, total_reviews: 0, pending_proposals: 0, total_proposals: 0 };
      const pendRevTotal = (revInfo.pending_reviews || 0) + (revInfo.pending_proposals || 0);
      if (revBadge) {
        revBadge.hidden = pendRevTotal === 0;
        revBadge.textContent = String(pendRevTotal);
      }

      const grid = $('#kpiGrid');
      grid.replaceChildren(
        h('div', { class: 'kpi accent' },
          h('span', { class: 'lbl' }, 'Kullanıcılar'),
          h('span', { class: 'val' }, String(ov.users.total)),
          h('span', { class: 'sub' }, `Son 7 gün aktif: ${ov.users.active_7d} · Uzman başvurusu: ${pend}${ov.users.pending_invites ? ` · Davet: ${ov.users.pending_invites}` : ''}`),
        ),
        h('div', { class: 'kpi' },
          h('span', { class: 'lbl' }, 'Aile / Çocuk profilleri'),
          h('span', { class: 'val' }, String(ov.families.total)),
          h('span', { class: 'sub' }, `Google bağlı: ${ov.families.google_linked} · Profilli: ${ov.families.profiled} · İzinli: ${ov.families.research_consented}`),
        ),
        h('div', { class: 'kpi' },
          h('span', { class: 'lbl' }, 'Uzman vaka kayıtları'),
          h('span', { class: 'val' }, String(ov.expert_data.total)),
          h('span', { class: 'sub' }, `Yüz özellikli: ${ov.expert_data.with_image_features} · Son 7 gün: ${ov.expert_data.recent_7d}`),
        ),
        h('div', { class: 'kpi' },
          h('span', { class: 'lbl' }, 'Tamamlanan dersler'),
          h('span', { class: 'val' }, String(ov.progress.total_completions)),
          h('span', { class: 'sub' }, `Aktif aile: ${ov.progress.active_families} · Son 7 gün: ${ov.progress.recent_7d}`),
        ),
        h('div', { class: 'kpi' },
          h('span', { class: 'lbl' }, 'Müfredat durumu'),
          h('span', { class: 'val' }, `${ov.content.published}/${ov.content.lessons_total}`),
          h('span', { class: 'sub' }, `Aktif modül: ${ov.content.modules_active}/${ov.content.modules_total} · Taslak: ${ov.content.draft}`),
        ),
        h('div', { class: 'kpi' },
          h('span', { class: 'lbl' }, 'Paylaşım kodları'),
          h('span', { class: 'val' }, String(ov.share_codes.total)),
          h('span', { class: 'sub' }, `Açık: ${ov.share_codes.open} · Kullanıldı: ${ov.share_codes.claimed} · Süresi doldu: ${ov.share_codes.expired}`),
        ),
        h('div', { class: 'kpi' + (pendRevTotal ? ' accent' : ''), style: 'cursor:pointer', onclick: () => showTab('reviews') },
          h('span', { class: 'lbl' }, 'Uzman inceleme & önerileri'),
          h('span', { class: 'val' }, String(pendRevTotal)),
          h('span', { class: 'sub' }, `Bekleyen değerlendirme: ${revInfo.pending_reviews || 0} · Yeni modül önerisi: ${revInfo.pending_proposals || 0}`),
        ),
      );

      const dLabels = ov.expert_data.labels?.diagnoses || {};
      const expEntries = Object.entries(ov.expert_data.by_diagnosis || {}).map(([k, v]) => ({ label: dLabels[k] || k, value: v }));
      renderBars($('#ovExpertBars'), expEntries, false);

      const lvlLabels = ov.labels?.levels || {};
      const ageLabels = ov.labels?.age_bands || {};
      const famEntries = [
        ...Object.entries(ov.families.by_level || {}).map(([k, v]) => ({ label: `Düzey ${k} · ${lvlLabels[k] || ''}`, value: v })),
        ...Object.entries(ov.families.by_age_band || {}).filter(([k]) => k !== 'unknown').map(([k, v]) => ({ label: `Yaş · ${ageLabels[k] || k}`, value: v })),
      ];
      renderBars($('#ovFamilyBars'), famEntries, true);

      const topEntries = (ov.progress.top_lessons || []).map((l) => ({ label: l.title, value: l.completions }));
      renderBars($('#ovTopLessons'), topEntries, false);

      const aud = $('#ovAudit');
      aud.replaceChildren();
      if (!ov.recent_audit?.length) aud.append(h('p', { class: 'fine' }, 'Henüz yönetici işlemi kaydedilmedi.'));
      else {
        for (const a of ov.recent_audit) {
          aud.append(h('div', { class: 'adm-row' },
            h('span', { class: 'pill ok' }, ACTION_LABEL[a.action] || a.action),
            h('span', { class: 't' }, a.actor, h('span', { class: 'fine' }, a.target ? ` → ${a.target}` : ''), a.details ? h('div', { class: 'fine' }, a.details) : ''),
            h('span', { class: 'fine' }, when(a.created_at)),
          ));
        }
      }
    } catch (e) {
      $('#kpiGrid').textContent = e.message;
    }
  }

  // ---------- 2A. EXPERT CONTRIBUTIONS
  async function loadContributions() {
    try {
      const qs = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(paging.c * PAGE_SIZE) });
      if ($('#cSearch').value.trim()) qs.set('q', $('#cSearch').value.trim());
      if ($('#cDiag').value) qs.set('diagnosis', $('#cDiag').value);
      if ($('#cInst').value) qs.set('instrument', $('#cInst').value);
      const j = await call('/api/admin/contributions?' + qs.toString());
      $('#cPrev').disabled = paging.c === 0;
      $('#cNext').disabled = !j.has_more;
      $('#cPage').textContent = `Sayfa ${paging.c + 1}`;

      if (!filtersInitialized && j.stats?.labels) {
        const dSel = $('#cDiag');
        Object.entries(j.stats.labels.diagnoses).forEach(([k, v]) => dSel.append(h('option', { value: k }, v)));
        const iSel = $('#cInst');
        Object.entries(j.stats.labels.instruments).forEach(([k, v]) => iSel.append(h('option', { value: k }, v)));
        filtersInitialized = true;
      }

      $('#cSummary').textContent = `Gösterilen: ${j.records.length} kayıt (Toplam: ${j.stats.total}, yüz özellikli: ${j.stats.with_image_features}, benzersiz uzman kodu: ${j.stats.experts}).`;
      const tbody = $('#cRows');
      tbody.replaceChildren();
      if (!j.records.length) {
        tbody.append(h('tr', {}, h('td', { colspan: '9', class: 'fine' }, 'Eşleşen uzman vaka kaydı bulunamadı.')));
        return;
      }
      for (const r of j.records) {
        tbody.append(h('tr', {},
          h('td', { class: 'fine' }, whenIso(r.created_at)),
          h('td', { class: 'mono' }, r.id),
          h('td', {}, r.expert_code || '—'),
          h('td', {}, `${r.age_years} yaş · ${r.sex_label}`),
          h('td', {}, h('span', { class: 'pill ' + (r.diagnosis === 'asd' ? 'warn' : 'ok') }, r.diagnosis_label)),
          h('td', {}, `${r.instrument_label}${r.severity ? ' · ' + r.severity_label : ''}`),
          h('td', {}, `${r.aq10_score !== null ? `AQ-10: ${r.aq10_score}/10 · ` : ''}${r.findings_yes}/${r.findings_total} bulgu`),
          h('td', {}, r.has_features ? h('span', { class: 'pill ok' }, r.media_type === 'photo+video' ? `Foto + Video (${r.video_summary?.frames_sampled || 8}k)` : (r.media_type === 'video' || r.has_video ? `Video (${r.video_summary?.frames_sampled || 8} kare)` : (r.has_deca ? 'Mesh + DECA' : (r.face_found ? 'Fotoğraf + 512d' : 'Embedding')))) : h('span', { class: 'pill off' }, 'Yok')),
          h('td', {}, h('div', { class: 'row-btns' },
            h('button', { class: 'chip', type: 'button', onclick: () => openContribution(r.id) }, 'İncele'),
            h('button', { class: 'chip btn-danger', type: 'button', onclick: () => deleteContribution(r.id) }, 'Sil'),
          )),
        ));
      }
    } catch (e) {
      $('#cSummary').textContent = e.message;
    }
  }

  async function openContribution(id) {
    try {
      const j = await call('/api/admin/contributions/' + encodeURIComponent(id));
      const r = j.record;
      activeContribId = r.id;
      $('#cdTitle').textContent = `Vaka kaydı #${r.id} · ${r.diagnosis_label}`;
      const body = $('#cdBody');
      body.replaceChildren(
        h('div', { class: 'detail-grid' },
          h('div', { class: 'detail-box' }, h('b', {}, 'Temel bilgiler'), h('div', { class: 'fine' }, `Tarih: ${whenIso(r.created_at)}`), h('div', { class: 'fine' }, `Uzman: ${r.expert_code || '—'}`), h('div', { class: 'fine' }, `Yaş: ${r.age_years} yaş (${r.age_months} ay) · ${r.sex_label}`)),
          h('div', { class: 'detail-box' }, h('b', {}, 'Klinik etiket'), h('div', { class: 'fine' }, `Tanı: ${r.diagnosis_label}`), h('div', { class: 'fine' }, `Araç: ${r.instrument_label}`), h('div', { class: 'fine' }, `Şiddet: ${r.severity_label}`), h('div', { class: 'fine' }, `AQ-10: ${r.aq10_score !== null ? `${r.aq10_score}/10` : 'Girilmedi'}`)),
          h('div', { class: 'detail-box' }, h('b', {}, 'Yüz & video özeti'), h('div', { class: 'fine' }, r.has_features ? `Çıkarıcı: ${r.extractor}` : 'Fotoğraf/video özelliği eklenmemiş.'), r.embedding_dim ? h('div', { class: 'fine' }, `Embedding boyutu: ${r.embedding_dim} · Medya: ${r.media_type || 'photo'}`) : '', r.video_summary ? h('div', { class: 'fine' }, `Video: ${r.video_summary.duration_sec} sn · ${r.video_summary.frames_sampled} kare · Baskın duygu: ${r.video_summary.dominant_emotion} · Zamansal std: ${r.video_summary.temporal_std}`) : '', r.deca_summary ? h('div', { class: 'fine' }, `DECA: ${r.deca_summary.model} (${r.deca_summary.vertices || '?'} köşe)`) : ''),
        ),
        h('h4', { style: 'margin:14px 0 6px' }, 'Klinik bulgular'),
        h('div', { class: 'findings-grid' }, ...(r.findings || []).map((f) => h('div', { class: 'finding-chip' },
          h('span', {}, f.label),
          h('span', { class: 'pill ' + (f.state === 'yes' ? 'warn' : f.state === 'no' ? 'ok' : 'off') }, f.state === 'yes' ? 'Var' : f.state === 'no' ? 'Yok' : 'Bilinmiyor'),
        ))),
        h('h4', { style: 'margin:14px 0 6px' }, 'Klinik öykü (kimliksizleştirilmiş)'),
        h('div', { class: 'detail-box', style: 'white-space:pre-wrap' }, r.history || 'Öykü girilmemiş.'),
      );
      $('#contribDlg').showModal();
    } catch (e) { alert(e.message); }
  }

  async function deleteContribution(id) {
    if (!confirm(`#${id} numaralı uzman vaka kaydı kalıcı olarak silinsin mi?`)) return;
    try {
      await call('/api/admin/contributions/' + encodeURIComponent(id), 'DELETE');
      if ($('#contribDlg').open) $('#contribDlg').close();
      await Promise.all([loadContributions(), loadOverview(), loadAudit()]);
    } catch (e) { alert(e.message); }
  }

  $('#cdClose').onclick = () => $('#contribDlg').close();
  $('#cdDelete').onclick = () => activeContribId && deleteContribution(activeContribId);
  $('#cSearch').oninput = debounce(() => { paging.c = 0; loadContributions(); }, 250);
  $('#cDiag').onchange = () => { paging.c = 0; loadContributions(); };
  $('#cInst').onchange = () => { paging.c = 0; loadContributions(); };
  $('#cPrev').onclick = () => { if (paging.c > 0) { paging.c--; loadContributions(); } };
  $('#cNext').onclick = () => { paging.c++; loadContributions(); };
  $('#cExport').onclick = () => downloadCsv('/api/admin/contributions.csv', 'expert_contributions.csv', $('#cSummary'));

  // ---------- 2B. FAMILIES & SHARE CODES
  let famFiltersInit = false;
  async function loadFamilies() {
    try {
      const qs = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(paging.f * PAGE_SIZE) });
      if ($('#fAge').value) qs.set('age_band', $('#fAge').value);
      if ($('#fLevel').value) qs.set('level', $('#fLevel').value);
      if ($('#fLinked').value) qs.set('linked', $('#fLinked').value);
      if ($('#fConsent').value) qs.set('consent', $('#fConsent').value);
      if ($('#sStatus').value) qs.set('share_status', $('#sStatus').value);
      const j = await call('/api/admin/families?' + qs.toString());
      $('#fPrev').disabled = paging.f === 0;
      $('#fNext').disabled = !j.has_more;
      $('#fPage').textContent = `Sayfa ${paging.f + 1}`;

      if (!famFiltersInit) {
        Object.entries(j.age_bands || {}).forEach(([k, v]) => $('#fAge').append(h('option', { value: k }, v)));
        Object.entries(j.levels || {}).forEach(([k, v]) => $('#fLevel').append(h('option', { value: k }, `Düzey ${k} · ${v}`)));
        famFiltersInit = true;
      }

      $('#fSummary').textContent = `Gösterilen: ${j.families.length} aile/çocuk kaydı. Aile kodları gizlilik gereği asla saklanmaz ve gösterilmez.`;
      const fRows = $('#fRows');
      fRows.replaceChildren();
      if (!j.families.length) {
        fRows.append(h('tr', {}, h('td', { colspan: '9', class: 'fine' }, 'Kayıt bulunamadı.')));
      } else {
        for (const f of j.families) {
          fRows.append(h('tr', {},
            h('td', { class: 'mono' }, f.id),
            h('td', {}, f.google_linked ? h('div', {}, h('span', { class: 'pill ok' }, 'Google'), h('div', { class: 'fine' }, f.account_email || f.account_name)) : h('span', { class: 'pill off' }, 'Anonim (kod)')),
            h('td', {}, f.age_band_label),
            h('td', {}, f.overall_level ? h('div', {}, h('b', {}, `Düzey ${f.overall_level}`), h('div', { class: 'fine' }, SRC_LABEL[f.level_source] || f.level_source)) : h('span', { class: 'fine' }, 'Profil yok')),
            h('td', {}, f.screened ? `${f.aq10_score}/10 (${f.screening_band})` : '—'),
            h('td', {}, `${f.completed_count} ders`),
            h('td', {}, f.research_consent ? h('span', { class: 'pill ok' }, 'İzinli') : h('span', { class: 'pill off' }, 'Hayır')),
            h('td', { class: 'fine' }, when(f.created_at)),
            h('td', {}, h('button', { class: 'chip btn-danger', type: 'button', onclick: () => deleteFamily(f.id) }, 'Sil')),
          ));
        }
      }

      $('#sSummary').textContent = `Gösterilen: ${j.share_codes.length} paylaşım kodu.`;
      const sRows = $('#sRows');
      sRows.replaceChildren();
      if (!j.share_codes.length) {
        sRows.append(h('tr', {}, h('td', { colspan: '8', class: 'fine' }, 'Henüz paylaşım kodu oluşturulmamış.')));
      } else {
        for (const s of j.share_codes) {
          sRows.append(h('tr', {},
            h('td', { class: 'mono' }, s.id),
            h('td', {}, h('span', { class: 'pill ' + s.status }, SHARE_LABEL[s.status] || s.status)),
            h('td', {}, s.created_by || '—'),
            h('td', {}, `Düzey ${s.level}`),
            h('td', {}, s.age_band_label),
            h('td', {}, s.assessed_on || '—'),
            h('td', { class: 'fine' }, when(s.created_at)),
            h('td', { class: 'fine' }, s.claimed_at ? `Kullanım: ${when(s.claimed_at)}` : `Son: ${when(s.expires_at)}`),
          ));
        }
      }
    } catch (e) {
      $('#fSummary').textContent = e.message;
    }
  }

  async function deleteFamily(id) {
    if (!confirm(`#${id} aile/çocuk kaydı ve ders ilerlemesi silinsin mi?`)) return;
    try {
      await call('/api/admin/families/' + encodeURIComponent(id), 'DELETE');
      await Promise.all([loadFamilies(), loadOverview(), loadUsers(), loadAudit()]);
    } catch (e) { alert(e.message); }
  }

  ['#fAge', '#fLevel', '#fLinked', '#fConsent', '#sStatus'].forEach((sel) => { $(sel).onchange = () => { paging.f = 0; loadFamilies(); }; });
  $('#fPrev').onclick = () => { if (paging.f > 0) { paging.f--; loadFamilies(); } };
  $('#fNext').onclick = () => { paging.f++; loadFamilies(); };

  // ---------- 3. USERS & INVITES
  async function loadUsers() {
    const box = $('#users');
    const invBox = $('#invitesList');
    try {
      const qs = new URLSearchParams();
      if ($('#uSearch').value.trim()) qs.set('q', $('#uSearch').value.trim());
      if ($('#uRole').value) qs.set('role', $('#uRole').value);
      const j = await call('/api/admin/users?' + qs.toString());

      invBox.replaceChildren();
      if (j.invites?.length) {
        invBox.append(h('div', { class: 'fine', style: 'margin-bottom:6px;font-weight:700' }, `Tanımlı uzman / yönetici davetleri (${j.invites.length}):`));
        for (const inv of j.invites) {
          invBox.append(h('div', { class: 'adm-row' },
            h('span', { class: 'pill ' + inv.role }, ROLE_LABEL[inv.role] || inv.role),
            h('span', { class: 't' }, inv.email, inv.note ? h('span', { class: 'fine' }, ' · ' + inv.note) : ''),
            h('span', { class: 'fine' }, when(inv.created_at)),
            h('button', {
              class: 'chip', type: 'button',
              onclick: () => {
                $('#invEmail').value = inv.email;
                $('#invRole').value = inv.role;
                $('#invNote').value = inv.note || '';
                $('#invMsg').textContent = `${inv.email} düzenleniyor — değiştirip "Davet ekle"ye basın.`;
                $('#invEmail').focus();
              },
            }, 'Düzenle'),
            h('button', {
              class: 'chip btn-danger', type: 'button',
              onclick: async () => {
                if (!confirm(`${inv.email} daveti silinsin mi?`)) return;
                await call('/api/admin/invites/' + encodeURIComponent(inv.email), 'DELETE');
                await Promise.all([loadUsers(), loadOverview(), loadAudit()]);
              },
            }, 'Sil'),
          ));
        }
      }

      box.replaceChildren();
      if (!j.users.length) {
        box.append(h('p', { class: 'fine' }, 'Eşleşen kullanıcı yok.'));
        return;
      }
      for (const u of j.users) {
        const sel = h('select', { 'aria-label': 'Rol' }, ...(j.roles || ['parent', 'expert', 'admin', 'revoked']).map((r) => h('option', { value: r, ...(r === u.role ? { selected: '' } : {}) }, ROLE_LABEL[r])));
        const msg = h('span', { class: 'fine' });
        sel.onchange = async () => {
          try {
            await call(`/api/admin/users/${u.uid}/role`, 'POST', { role: sel.value });
            msg.textContent = 'Kaydedildi';
            loadOverview();
            loadAudit();
          } catch (e) { msg.textContent = e.message; }
        };
        const editBtn = h('button', {
          class: 'chip', type: 'button',
          onclick: async () => {
            const newName = prompt('Kullanıcı adı:', u.name || u.email);
            if (newName === null) return;
            try {
              await call('/api/admin/users/' + encodeURIComponent(u.uid), 'PUT', { name: newName.trim(), role: sel.value });
              await Promise.all([loadUsers(), loadOverview(), loadAudit()]);
            } catch (e) { alert(e.message); }
          },
        }, 'Düzenle');
        const delBtn = h('button', {
          class: 'chip btn-danger', type: 'button',
          onclick: async () => {
            if (!confirm(`${u.name || u.email} (${u.email}) kullanıcısı ve varsa uzman profili silinsin mi?`)) return;
            try {
              await call('/api/admin/users/' + encodeURIComponent(u.uid), 'DELETE');
              await Promise.all([loadUsers(), loadOverview(), loadAudit()]);
            } catch (e) { alert(e.message); }
          },
        }, 'Sil');
        box.append(h('div', { class: 'adm-row' },
          h('span', { class: 't' },
            h('span', {}, `${u.name || u.email} `),
            h('span', { class: 'pill ' + u.role }, ROLE_LABEL[u.role] || u.role),
            u.requested_role && u.role === 'parent' ? h('span', { class: 'pill in_review', style: 'margin-left:6px' }, 'Uzman başvurusu') : '',
            h('div', { class: 'meta-line' },
              h('span', {}, u.email),
              h('span', {}, `Kayıt: ${when(u.created_at)}`),
              h('span', {}, `Son giriş: ${when(u.last_login)}`),
              h('span', {}, `Çocuk: ${u.children_count || 0}`),
              h('span', {}, `Ders: ${u.completed_lessons || 0}`),
              u.contributions_count ? h('span', {}, `Vaka: ${u.contributions_count}`) : '',
              u.approved_by ? h('span', {}, `Onay: ${u.approved_by}`) : '',
            ),
          ),
          sel,
          editBtn,
          delBtn,
          msg,
        ));
      }
    } catch (e) {
      box.replaceChildren(h('p', { class: 'fine' }, e.message));
    }
  }

  $('#uSearch').oninput = debounce(loadUsers, 220);
  $('#uRole').onchange = loadUsers;
  $('#uExport').onclick = () => {
    const qs = new URLSearchParams();
    if ($('#uSearch').value.trim()) qs.set('q', $('#uSearch').value.trim());
    if ($('#uRole').value) qs.set('role', $('#uRole').value);
    downloadCsv('/api/admin/users.csv?' + qs.toString(), 'users.csv');
  };

  $('#inviteForm').onsubmit = async (ev) => {
    ev.preventDefault();
    const out = $('#invMsg');
    out.textContent = ''; out.className = 'msg';
    const emailVal = $('#invEmail').value.trim().toLowerCase();
    const roleVal = $('#invRole').value;
    try {
      const res = await call('/api/admin/invites', 'POST', {
        email: emailVal,
        role: roleVal,
        note: $('#invNote').value,
      });
      const inv = res.invite || { email: emailVal, role: roleVal, applied_immediately: false };
      $('#invEmail').value = ''; $('#invNote').value = '';
      const baseMsg = inv.applied_immediately
        ? `${inv.email} zaten kayıtlıydı; rolü anında ${ROLE_LABEL[inv.role] || inv.role} yapıldı.`
        : `${inv.email} için ${ROLE_LABEL[inv.role] || inv.role} daveti kaydedildi.`;
      const warnText = res.cloud_warning === 'not-google-signed-in'
        ? ' (Not: Yönetim paneline Google yönetici hesabınızla değil demo koduyla girdiğiniz için yalnızca bu tarayıcıya kaydedildi — başka cihazlardaki uzmanlar için Yönetim\'e Google ile girin.)'
        : (res.cloud_warning ? ` (Not: Bu tarayıcıya kaydedildi; buluta yazılamadı [${res.cloud_warning}] — Firebase Firestore Rules kurallarını yayınlayın.)` : ' (Buluta kaydedildi ✓)');
      out.textContent = baseMsg + warnText;
      await Promise.all([loadUsers(), loadOverview(), loadAudit()]);
    } catch (e) {
      out.textContent = e.message; out.className = 'msg err';
    }
  };

  // ---------- 3B. SPECIALIST REVIEWS & MODULE PROPOSALS (ADMIN-ONLY)
  let reviewsCache = { reviews: [], proposals: [] };

  async function loadReviewsQueue() {
    try {
      const j = await call('/api/admin/reviews');
      reviewsCache = j;
      const pc = j.counts?.pending_reviews || 0;
      const pp = j.counts?.pending_proposals || 0;
      const rp = $('#revCountPill'), prp = $('#propCountPill'), rb = $('#reviewsBadge');
      if (rp) rp.textContent = String(pc);
      if (prp) prp.textContent = String(pp);
      if (rb) { rb.hidden = (pc + pp) === 0; rb.textContent = String(pc + pp); }
      renderReviewsQueue();
      renderProposalsQueue();
    } catch (e) {
      $('#rvList').replaceChildren(h('p', { class: 'msg err' }, e.message));
    }
  }

  function pillClassForReview(st) {
    if (st === 'pending') return 'warn';
    if (st === 'approved_for_edit' || st === 'approved_draft') return 'in_review';
    if (st === 'applied' || st === 'published') return 'published';
    if (st === 'needs_revision') return 'draft';
    return 'off';
  }

  async function openTargetInEditor(rev, approveFirst = false, adminNote = '') {
    if (approveFirst && rev.status !== 'approved_for_edit') {
      await call(`/api/admin/reviews/${encodeURIComponent(rev.id)}`, 'PATCH', { status: 'approved_for_edit', admin_note: adminNote });
      contentLoaded = false;
      loadReviewsQueue();
      loadOverview();
    }
    await loadContent(true);
    showTab('content');
    const mod = data.modules.find((m) => m.id === (rev.target_type === 'module' ? rev.target_id : rev.module_id))
      || data.modules.find((m) => (m.lessons || []).some((l) => l.id === rev.target_id));
    if (!mod) { alert('İlgili modül içerik listesinde bulunamadı.'); return; }
    if (rev.target_type === 'module') {
      activeReviewForEditor = null;
      openModule(mod);
    } else {
      const les = (mod.lessons || []).find((l) => l.id === rev.target_id);
      if (les) {
        activeReviewForEditor = rev;
        await openLesson(les, mod);
      } else {
        openModule(mod);
      }
    }
  }

  function renderReviewsQueue() {
    const box = $('#rvList');
    if (!box) return;
    const q = ($('#rvSearch')?.value || '').trim().toLocaleLowerCase('tr');
    const stFilter = $('#rvStatus')?.value || '';
    const list = (reviewsCache.reviews || []).filter((r) => {
      if (stFilter && r.status !== stFilter) return false;
      if (!q) return true;
      const hay = `${r.target_title} ${r.module_title} ${r.author_name} ${r.author_email} ${r.comment} ${r.excerpt || ''} ${r.suggested_text || ''} ${r.reference}`.toLocaleLowerCase('tr');
      return hay.includes(q);
    });
    box.replaceChildren();
    if (!list.length) {
      box.append(h('div', { class: 'adm-mod' }, h('p', { class: 'fine', style: 'margin:0' }, 'Bu filtrede uzman değerlendirmesi bulunmuyor.')));
      return;
    }
    for (const r of list) {
      const noteIn = h('input', { type: 'text', value: r.admin_note || '', placeholder: 'Uzmana / düzenleme notu (isteğe bağlı)…', style: 'flex:1;min-width:220px;padding:8px 12px;border-radius:12px;border:1.5px solid var(--line)' });
      const act = (status) => async () => {
        try {
          await call(`/api/admin/reviews/${encodeURIComponent(r.id)}`, 'PATCH', { status, admin_note: noteIn.value });
          await Promise.all([loadReviewsQueue(), loadOverview()]);
          if (status === 'approved_for_edit') contentLoaded = false;
        } catch (e) { alert(e.message); }
      };
      const rubPills = [];
      if (r.rubric?.accuracy) rubPills.push(h('span', { class: 'pill ok' }, `Bilimsel ${r.rubric.accuracy}/5`));
      if (r.rubric?.clarity) rubPills.push(h('span', { class: 'pill ok' }, `Anlaşılırlık ${r.rubric.clarity}/5`));
      if (r.rubric?.practical) rubPills.push(h('span', { class: 'pill ok' }, `Uygulanabilirlik ${r.rubric.practical}/5`));
      if (!rubPills.length && r.rating) rubPills.push(h('span', { class: 'pill ok' }, `${r.rating} / 5`));

      box.append(h('div', { class: 'adm-mod' },
        h('header', {},
          h('div', {},
            h('div', { class: 'row-btns', style: 'margin-bottom:4px' },
              h('span', { class: 'pill ' + pillClassForReview(r.status) }, REV_ST[r.status] || r.status),
              h('span', { class: 'pill expert' }, REV_KIND[r.kind] || r.kind),
              r.section && r.section !== 'all' ? h('span', { class: 'pill draft' }, REV_SEC[r.section] || r.section) : false,
              ...rubPills,
              h('span', { class: 'fine' }, `${r.target_type === 'module' ? 'Modül' : 'Ders'}`),
            ),
            h('h3', {}, r.target_title),
            h('div', { class: 'meta-line' },
              h('span', {}, `Uzman: ${r.author_name}${r.author_email ? ' (' + r.author_email + ')' : ''}`),
              r.module_title && r.target_type === 'lesson' ? h('span', {}, `Modül: ${r.module_title}`) : false,
              h('span', {}, when(r.created_at)),
            ),
          ),
          h('div', { class: 'row-btns' },
            h('button', { class: 'chip', type: 'button', onclick: () => openTargetInEditor(r, false) }, 'Düzenleyiciyi aç'),
          ),
        ),
        (r.excerpt || r.suggested_text) ? h('div', { class: 'detail-grid', style: 'margin:10px 0 4px' },
          r.excerpt ? h('div', { class: 'detail-box' }, h('b', { class: 'fine', style: 'display:block;margin-bottom:4px' }, 'Mevcut ifade (Alıntı)'), h('div', { style: 'font-size:14px;font-style:italic' }, `“${r.excerpt}”`)) : false,
          r.suggested_text ? h('div', { class: 'detail-box', style: 'border-color:var(--teal)' }, h('b', { class: 'fine', style: 'display:block;margin-bottom:4px;color:var(--teal)' }, 'Önerilen yeni ifade'), h('div', { style: 'font-size:14px;white-space:pre-wrap' }, r.suggested_text)) : false,
        ) : false,
        h('div', { class: 'detail-box', style: 'margin:8px 0' },
          h('p', { style: 'margin:0;white-space:pre-wrap' }, r.comment),
          r.reference ? h('div', { class: 'fine', style: 'margin-top:8px' }, h('b', {}, 'Kaynak: '), r.reference) : false,
        ),
        h('div', { class: 'row-btns', style: 'margin-top:10px' },
          noteIn,
          r.status !== 'approved_for_edit' ? h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => openTargetInEditor(r, true, noteIn.value) }, 'Onayla → Düzenlemeye al & Aç') : false,
          r.status !== 'applied' ? h('button', { class: 'chip', type: 'button', onclick: act('applied') }, 'Uygulandı ✓') : false,
          r.status !== 'rejected' ? h('button', { class: 'chip btn-danger', type: 'button', onclick: act('rejected') }, 'Reddet') : false,
        ),
      ));
    }
  }

  function renderProposalsQueue() {
    const box = $('#prList');
    if (!box) return;
    const q = ($('#prSearch')?.value || '').trim().toLocaleLowerCase('tr');
    const stFilter = $('#prStatus')?.value || '';
    const list = (reviewsCache.proposals || []).filter((p) => {
      if (stFilter && p.status !== stFilter) return false;
      if (!q) return true;
      const hay = `${p.title} ${p.summary} ${p.author_name} ${p.author_email} ${p.rationale}`.toLocaleLowerCase('tr');
      return hay.includes(q);
    });
    box.replaceChildren();
    if (!list.length) {
      box.append(h('div', { class: 'adm-mod' }, h('p', { class: 'fine', style: 'margin:0' }, 'Bu filtrede yeni modül önerisi bulunmuyor.')));
      return;
    }
    for (const p of list) {
      const noteIn = h('input', { type: 'text', value: p.admin_note || '', placeholder: 'Uzmana geri bildirim / onay notu…', style: 'flex:1;min-width:220px;padding:8px 12px;border-radius:12px;border:1.5px solid var(--line)' });
      const decide = (decision, confirmMsg) => async () => {
        if (confirmMsg && !confirm(confirmMsg)) return;
        try {
          await call(`/api/admin/module-proposals/${encodeURIComponent(p.id)}/decision`, 'POST', { decision, admin_note: noteIn.value });
          contentLoaded = false;
          await Promise.all([loadReviewsQueue(), loadOverview()]);
        } catch (e) { alert(e.message); }
      };
      const lessonsPreview = (p.lessons || []).map((l, idx) => h('div', { class: 'detail-box', style: 'margin-top:8px' },
        h('div', { class: 'row-btns', style: 'justify-content:space-between' },
          h('b', {}, `${idx + 1}. ${l.title}`),
          h('span', { class: 'fine' }, `${l.minutes} dk · ${l.type}`),
        ),
        l.body_md ? h('p', { class: 'fine', style: 'margin:6px 0 0;white-space:pre-wrap;color:var(--ink)' }, l.body_md) : false,
        l.checklist?.length ? h('div', { class: 'fine', style: 'margin-top:6px' }, h('b', {}, 'Kontrol listesi: '), l.checklist.join(' · ')) : false,
      ));
      const canApprove = p.status === 'pending' || p.status === 'needs_revision';
      box.append(h('div', { class: 'adm-mod' },
        h('header', {},
          h('div', {},
            h('div', { class: 'row-btns', style: 'margin-bottom:4px' },
              h('span', { class: 'pill ' + pillClassForReview(p.status) }, PROP_ST[p.status] || p.status),
              h('span', { class: 'pill expert' }, `Aşama ${p.phase} · ${PHASE[p.phase] || ''}`),
              h('span', { class: 'pill ok' }, `${(p.lessons || []).length} ders`),
            ),
            h('h3', {}, p.title),
            h('div', { class: 'meta-line' },
              h('span', {}, `Öneren: ${p.author_name}${p.author_email ? ' (' + p.author_email + ')' : ''}`),
              h('span', {}, `Alan: ${p.domain}`),
              h('span', {}, `Düzey: ${(p.levels || []).join(', ')}`),
              h('span', {}, when(p.created_at)),
            ),
          ),
        ),
        h('p', { style: 'margin:8px 0 4px' }, p.summary),
        p.rationale ? h('p', { class: 'fine', style: 'margin:4px 0 10px' }, h('b', {}, 'Klinik gerekçe: '), p.rationale) : false,
        h('details', { style: 'margin:10px 0' },
          h('summary', {}, `Önerilen ders taslaklarını incele (${(p.lessons || []).length} ders)`),
          ...lessonsPreview,
        ),
        h('div', { class: 'row-btns', style: 'margin-top:12px' },
          noteIn,
          canApprove ? h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: decide('approve_publish', 'Bu yeni modül ve tüm dersleri onaylanıp doğrudan yayına alınacak. Devam edilsin mi?') }, 'Onayla ve Yayınla ✓') : false,
          canApprove ? h('button', { class: 'chip', type: 'button', onclick: decide('approve_draft') }, 'Taslak olarak onayla') : false,
          p.status !== 'needs_revision' && p.status !== 'published' ? h('button', { class: 'chip', type: 'button', onclick: decide('needs_revision') }, 'Düzenleme iste') : false,
          p.status !== 'rejected' && p.status !== 'published' ? h('button', { class: 'chip btn-danger', type: 'button', onclick: decide('rejected') }, 'Reddet') : false,
        ),
      ));
    }
  }

  if ($('#rvSearch')) $('#rvSearch').oninput = debounce(renderReviewsQueue, 200);
  if ($('#rvStatus')) $('#rvStatus').onchange = renderReviewsQueue;
  if ($('#prSearch')) $('#prSearch').oninput = debounce(renderProposalsQueue, 200);
  if ($('#prStatus')) $('#prStatus').onchange = renderProposalsQueue;

  // ---------- 4. CONTENT (existing preserved)
  const previewAction = (action, confirmText) => async () => {
    if (!confirm(confirmText)) return;
    try { const j = await call('/api/admin/preview-publish', 'POST', { action }); $('#previewMsg').textContent = `${j.changed} ders güncellendi.`; await load(); }
    catch (e) { $('#previewMsg').textContent = e.message; }
  };
  $('#previewPublish').onclick = previewAction('publish', 'Tüm taslak dersler ailelere "uzman onayı yok" etiketiyle gösterilecek. Devam edilsin mi?');
  $('#previewRevert').onclick = previewAction('revert', 'Önizleme olarak yayınlanan dersler taslağa dönecek (uzmanın yayınladıkları değişmez). Devam edilsin mi?');

  function renderContent() {
    const list = $('#list'); list.replaceChildren();
    for (const phase of [1, 2, 3, 4]) {
      const mods = data.modules.filter((m) => m.phase === phase);
      list.append(h('h2', { class: 'adm-phase' }, `${phase}. ${PHASE[phase]}`));
      if (!mods.length) list.append(h('p', { class: 'fine' }, 'Bu aşamada modül yok.'));
      for (const m of mods) {
        const sw = h('input', { type: 'checkbox', 'aria-label': 'Modül aktif', ...(m.active ? { checked: '' } : {}) });
        sw.onchange = async () => { try { const j = await call(`/api/admin/modules/${m.id}/active`, 'POST', { active: sw.checked }); await load(); if (j.published) $('#allMsg').textContent = `${j.published} ders sizin adınızla yayınlandı.`; } catch (e) { sw.checked = !sw.checked; alert(e.message); } };
        const mv = (id, dir, kind) => async () => { try { await call(`/api/admin/${kind}/${id}/move`, 'POST', { direction: dir }); await load(); } catch (e) { alert(e.message); } };
        const card = h('div', { class: 'adm-mod' }, h('header', {},
          h('div', {}, h('h3', {}, m.title), h('span', { class: 'fine' }, (data.domains[m.domain] || 'Genel') + (m.summary ? ' · ' + m.summary : ''))),
          h('span', { class: 'row-btns' },
            h('label', { class: 'sw' }, sw, m.active ? 'Aktif' : 'Pasif'),
            h('button', { class: 'chip', type: 'button', title: 'Yukarı', onclick: mv(m.id, 'up', 'modules') }, '↑'),
            h('button', { class: 'chip', type: 'button', title: 'Aşağı', onclick: mv(m.id, 'down', 'modules') }, '↓'),
            h('button', { class: 'chip', type: 'button', onclick: () => openLesson(null, m) }, '+ Ders'),
            h('button', { class: 'chip', type: 'button', onclick: () => openModule(m) }, 'Düzenle'),
            h('button', { class: 'chip', type: 'button', onclick: async () => { if (confirm('Modül ve tüm dersleri silinsin mi?')) { try { await call('/api/admin/modules/' + m.id, 'DELETE'); await load(); } catch (e) { alert(e.message); } } } }, 'Sil'))));
        for (const l of m.lessons) card.append(h('div', { class: 'adm-row' }, h('span', { class: 'pill ' + l.status }, ST[l.status]),
          h('span', { class: 't' }, l.title), h('span', { class: 'fine' }, `${l.minutes} dk · düzey ${l.levels.join(',')}${l.reviewed_by ? ' · ' + l.reviewed_by : ''}`),
          h('button', { class: 'chip', type: 'button', title: 'Yukarı', onclick: mv(l.id, 'up', 'lessons') }, '↑'),
          h('button', { class: 'chip', type: 'button', title: 'Aşağı', onclick: mv(l.id, 'down', 'lessons') }, '↓'),
          (() => {
            const sel = h('select', { 'aria-label': 'Başka modüle taşı' }, h('option', { value: '' }, 'Taşı…'), ...data.modules.filter((x) => x.id !== m.id).map((x) => h('option', { value: x.id }, x.title)));
            sel.onchange = async () => { if (sel.value) { try { await call(`/api/admin/lessons/${l.id}/move`, 'POST', { module_id: sel.value }); await load(); } catch (e) { alert(e.message); } } }; return sel;
          })(),
          h('button', { class: 'chip', type: 'button', onclick: async () => { try { await call(`/api/admin/lessons/${l.id}/duplicate`, 'POST', {}); await load(); } catch (e) { alert(e.message); } } }, 'Kopyala'),
          h('button', { class: 'chip', type: 'button', onclick: () => openLesson(l, m) }, 'Düzenle')));
        list.append(card);
      }
    }
    icons();
  }

  function openModule(m) {
    editingModule = m; $('#modTitle').textContent = m ? 'Modülü düzenle' : 'Yeni modül';
    $('#mPhase').replaceChildren(...Object.entries(PHASE).map(([k, v]) => h('option', { value: k }, v)));
    $('#mDomain').replaceChildren(h('option', { value: 'genel' }, 'Genel'), ...['iletisim', 'sosyal', 'duyusal', 'davranis', 'gunluk'].map((k) => h('option', { value: k }, data.domains[k])));
    $('#mTitle').value = m?.title || ''; $('#mPhase').value = m?.phase || 1; $('#mDomain').value = m?.domain || 'genel'; $('#mSummary').value = m?.summary || '';
    $('#mMsg').textContent = ''; $('#modDlg').showModal();
  }
  $('#newModule').onclick = async () => { await loadContent(); openModule(null); };
  $('#mCancel').onclick = () => $('#modDlg').close();
  $('#mSave').onclick = async () => {
    const body = { title: $('#mTitle').value, phase: Number($('#mPhase').value), domain: $('#mDomain').value, summary: $('#mSummary').value };
    try { editingModule ? await call('/api/admin/modules/' + editingModule.id, 'PUT', body) : await call('/api/admin/modules', 'POST', body); $('#modDlg').close(); await load(); }
    catch (e) { $('#mMsg').textContent = e.message; }
  };

  const checks = (el, name, options, selected) => el.replaceChildren(...options.map(([v, label]) => h('label', {}, h('input', { type: 'checkbox', name, value: v, ...(selected.includes(v) ? { checked: '' } : {}) }), label)));
  const picked = (name) => [...document.querySelectorAll(`input[name=${name}]:checked`)].map((i) => i.value);
  async function loadBaseLessonMarkdown(lessonId) {
    if (!/^[a-f0-9]{12}$/i.test(lessonId || '')) return { md: '', checklist: [] };
    try {
      const html = await fetch(`/projeler/autilearn/moduller/ders/${encodeURIComponent(lessonId)}/`).then((r) => (r.ok ? r.text() : ''));
      if (!html) return { md: '', checklist: [] };
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const art = doc.querySelector('article.l-main');
      if (!art) return { md: '', checklist: [] };
      const parts = [];
      const kisaca = [...art.querySelectorAll('section.kisaca li')].map((li) => `- ${li.textContent.trim()}`);
      if (kisaca.length) parts.push('### Kısaca\n' + kisaca.join('\n'));
      const intro = [...art.querySelectorAll('.lesson-intro p')].map((p) => p.textContent.trim()).filter(Boolean);
      if (intro.length) parts.push(intro.join('\n\n'));
      art.querySelectorAll('.lesson-secs .sec').forEach((s) => {
        const h3 = s.querySelector('h3')?.textContent.trim();
        const ps = [...s.querySelectorAll('p, li')].map((x) => x.textContent.trim()).filter(Boolean);
        if (ps.length) parts.push((h3 ? `### ${h3}\n` : '') + ps.join('\n\n'));
      });
      const checklist = [...art.querySelectorAll('.checklist label span')].map((x) => x.textContent.trim()).filter(Boolean);
      return { md: parts.join('\n\n'), checklist };
    } catch { return { md: '', checklist: [] }; }
  }

  async function openLesson(l, m) {
    editing = { lesson: l, module: m }; $('#lesHead').textContent = (l ? 'Dersi düzenle' : 'Yeni ders') + ' · ' + m.title;
    checks($('#lLevels'), 'lv', ['1', '2', '3'].map((k) => [k, k + '. ' + data.levels[k]]), (l?.levels || [1, 2, 3]).map(String));
    checks($('#lAges'), 'ag', ['early', 'child', 'teen'].map((k) => [k, data.age_bands[k]]), l?.age_bands || ['early', 'child', 'teen']);
    $('#lTitle').value = l?.title || ''; $('#lType').value = l?.type || 'text'; $('#lMin').value = l?.minutes || 6;
    $('#lVideo').value = l?.video_url || ''; $('#lBlocks').value = l?.blocks?.length ? JSON.stringify(l.blocks, null, 1) : '';
    let bodyMd = l?.body_md || '';
    let chkArr = l?.checklist || [];
    if (l && !bodyMd && /^[a-f0-9]{12}$/i.test(l.id)) {
      const loaded = await loadBaseLessonMarkdown(l.id);
      if (loaded.md) bodyMd = loaded.md;
      if (!chkArr.length && loaded.checklist.length) chkArr = loaded.checklist;
    }
    $('#lBody').value = bodyMd; $('#lCheck').value = chkArr.join('\n');
    fillAssets(l?.asset_id || ''); $('#lMsg').textContent = '';

    const banner = $('#lReviewBanner');
    if (banner) {
      if (activeReviewForEditor && l && activeReviewForEditor.target_id === l.id) {
        const rv = activeReviewForEditor;
        banner.hidden = false;
        banner.replaceChildren(
          h('div', { class: 'row-btns', style: 'justify-content:space-between;margin-bottom:6px' },
            h('b', { style: 'color:var(--teal)' }, `Uzman geri bildirimi · ${rv.author_name}${rv.section && rv.section !== 'all' ? ' · ' + (REV_SEC[rv.section] || rv.section) : ''}`),
            h('span', { class: 'row-btns' },
              rv.suggested_text ? h('button', {
                class: 'chip', type: 'button',
                onclick: () => {
                  const cur = $('#lBody').value;
                  if (rv.excerpt && cur.includes(rv.excerpt)) $('#lBody').value = cur.replace(rv.excerpt, rv.suggested_text);
                  else $('#lBody').value = (cur ? cur + '\n\n' : '') + rv.suggested_text;
                  preview();
                },
              }, 'Öneriyi metne uygula') : false,
              h('button', {
                class: 'btn btn-primary btn-sm', type: 'button',
                onclick: async () => {
                  try {
                    await call('/api/admin/lessons/' + l.id, 'PUT', payload());
                    await call(`/api/admin/reviews/${encodeURIComponent(rv.id)}`, 'PATCH', { status: 'applied', admin_note: rv.admin_note || 'Ders içeriğine uygulandı.' });
                    activeReviewForEditor = null;
                    $('#lesDlg').close();
                    await Promise.all([load(), loadReviewsQueue()]);
                  } catch (e) { $('#lMsg').textContent = e.message; }
                },
              }, 'Kaydet & Uygulandı ✓'),
            ),
          ),
          h('p', { class: 'fine', style: 'margin:0;color:var(--ink)' }, rv.comment),
          rv.suggested_text ? h('p', { class: 'fine', style: 'margin:6px 0 0' }, h('b', {}, 'Önerilen ifade: '), rv.suggested_text) : false,
        );
      } else {
        banner.hidden = true;
        banner.replaceChildren();
      }
    }

    preview(); status();
    $('#lesDlg').showModal();
  }
  function fillAssets(sel) { $('#lAsset').replaceChildren(h('option', { value: '' }, '— yok —'), ...data.assets.map((a) => h('option', { value: a.id }, a.filename))); $('#lAsset').value = sel; }
  function payload() { return { title: $('#lTitle').value, type: $('#lType').value, minutes: Number($('#lMin').value), levels: picked('lv'), age_bands: picked('ag'), video_url: $('#lVideo').value, body_md: $('#lBody').value, blocks: $('#lBlocks').value, asset_id: $('#lAsset').value, checklist: $('#lCheck').value.split('\n').map((s) => s.trim()).filter(Boolean) }; }
  async function preview() {
    try {
      const j = await call('/api/admin/preview', 'POST', { body_md: $('#lBody').value, video_url: $('#lVideo').value, blocks: $('#lBlocks').value });
      $('#lPrev').innerHTML = j.html || '<p class="fine">Önizleme burada görünür.</p>';
      $('#lBlocksPrev').innerHTML = j.blocks_html || '<p class="fine">Blok yok.</p>';
      document.querySelectorAll('#lBlocksPrev [data-viz]').forEach((e) => e.classList.add('in'));
      $('#lPrevVideo').replaceChildren(...(j.embed ? [h('div', { class: 'video', style: 'margin-top:10px' }, h('iframe', { src: j.embed, title: 'Önizleme', loading: 'lazy' }))] : []));
      $('#lMsg').textContent = '';
    } catch (e) { $('#lMsg').textContent = e.message; $('#lMsg').className = 'msg err'; }
  }
  const later = () => { clearTimeout(tmr); tmr = setTimeout(preview, 450); };
  $('#lBody').oninput = later; $('#lVideo').oninput = later; $('#lBlocks').oninput = later;
  $('#lFile').onchange = async () => {
    const f = $('#lFile').files[0]; if (!f) return; const fd = new FormData(); fd.append('file', f);
    try { const j = await call('/api/admin/assets', 'POST', fd); data.assets.unshift(j.asset); fillAssets(j.asset.id); $('#lMsg').textContent = 'Yüklendi: ' + j.asset.filename; $('#lMsg').className = 'msg'; }
    catch (e) { $('#lMsg').textContent = e.message; $('#lMsg').className = 'msg err'; } $('#lFile').value = '';
  };
  function status() {
    const box = $('#lStatus'); box.replaceChildren(); const l = editing.lesson; if (!l) return;
    const set = async (s) => {
      try { await call(`/api/admin/lessons/${l.id}/status`, 'POST', { status: s }); $('#lesDlg').close(); await load(); }
      catch (e) { $('#lMsg').textContent = e.message; $('#lMsg').className = 'msg err'; }
    };
    box.append(h('span', { class: 'pill ' + l.status }, ST[l.status]));
    if (l.status !== 'in_review') box.append(h('button', { class: 'chip', type: 'button', onclick: () => set('in_review') }, 'İncelemeye gönder'));
    if (l.status !== 'published') box.append(h('button', { class: 'chip', type: 'button', onclick: () => set('published') }, 'Yayınla'));
    if (l.status !== 'draft') box.append(h('button', { class: 'chip', type: 'button', onclick: () => set('draft') }, 'Taslağa al'));
    box.append(h('button', { class: 'chip', type: 'button', onclick: async () => { if (confirm('Ders silinsin mi?')) { try { await call('/api/admin/lessons/' + l.id, 'DELETE'); $('#lesDlg').close(); await load(); } catch (e) { alert(e.message); } } } }, 'Sil'));
  }
  $('#lCancel').onclick = () => { activeReviewForEditor = null; $('#lesDlg').close(); };
  $('#lSave').onclick = async () => {
    try { editing.lesson ? await call('/api/admin/lessons/' + editing.lesson.id, 'PUT', payload()) : await call(`/api/admin/modules/${editing.module.id}/lessons`, 'POST', payload()); $('#lesDlg').close(); await load(); }
    catch (e) { $('#lMsg').textContent = e.message; $('#lMsg').className = 'msg err'; }
  };

  const bulk = (active) => async () => {
    try { const j = await call('/api/admin/modules-active', 'POST', { active }); $('#allMsg').textContent = active ? `Tüm modüller aktif${j.published ? ` · ${j.published} ders yayınlandı` : ''}.` : 'Tüm modüller pasif.'; await load(); }
    catch (e) { $('#allMsg').textContent = e.message; }
  };
  $('#allOn').onclick = bulk(true); $('#allOff').onclick = bulk(false);

  // ---------- 5. AUDIT LOG
  async function loadAudit() {
    try {
      const qs = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(paging.a * PAGE_SIZE) });
      if ($('#aSearch').value.trim()) qs.set('q', $('#aSearch').value.trim());
      if ($('#aAction').value) qs.set('action', $('#aAction').value);
      const j = await call('/api/admin/audit?' + qs.toString());
      $('#aPrev').disabled = paging.a === 0;
      $('#aNext').disabled = !j.has_more;
      $('#aPage').textContent = `Sayfa ${paging.a + 1}`;
      const rows = $('#aRows');
      rows.replaceChildren();
      if (!j.logs.length) {
        rows.append(h('tr', {}, h('td', { colspan: '5', class: 'fine' }, 'Henüz işlem kaydı yok.')));
        return;
      }
      for (const a of j.logs) {
        rows.append(h('tr', {},
          h('td', { class: 'fine' }, when(a.created_at)),
          h('td', {}, a.actor),
          h('td', {}, h('span', { class: 'pill ok' }, ACTION_LABEL[a.action] || a.action)),
          h('td', { class: 'mono' }, a.target || '—'),
          h('td', {}, a.details || '—'),
        ));
      }
    } catch (e) {
      $('#aRows').replaceChildren(h('tr', {}, h('td', { colspan: '5', class: 'fine' }, e.message)));
    }
  }
  $('#aSearch').oninput = debounce(() => { paging.a = 0; loadAudit(); }, 220);
  $('#aAction').onchange = () => { paging.a = 0; loadAudit(); };
  $('#aPrev').onclick = () => { if (paging.a > 0) { paging.a--; loadAudit(); } };
  $('#aNext').onclick = () => { paging.a++; loadAudit(); };
  $('#aExport').onclick = () => {
    const qs = new URLSearchParams();
    if ($('#aSearch').value.trim()) qs.set('q', $('#aSearch').value.trim());
    if ($('#aAction').value) qs.set('action', $('#aAction').value);
    downloadCsv('/api/admin/audit.csv?' + qs.toString(), 'audit_log.csv');
  };

  // ---------- 6. BACKUP & 7. RESEARCH
  async function loadBackup() {
    const info = $('#backupInfo');
    try {
      const j = await call('/api/admin/backup');
      $('#backupNow').disabled = $('#backupRestore').disabled = !j.enabled;
      info.textContent = j.enabled
        ? `Açık · son yedek: ${when(j.last_ok)} · bekleyen değişiklik: ${j.pending}${j.last_error ? ' · Uyarı: ' + j.last_error : ''}`
        : `Kapalı. .env dosyasına FIREBASE_PROJECT_ID ve FIREBASE_SERVICE_ACCOUNT_FILE (hizmet hesabı anahtar dosyasının yolu) ekleyin${j.last_error ? ' · ' + j.last_error : ''}.`;
    } catch (e) { info.textContent = e.message; }
  }
  const backupAction = (action, confirmText) => async () => {
    if (confirmText && !confirm(confirmText)) return;
    try { await call('/api/admin/backup', 'POST', { action }); await loadBackup(); loadAudit(); if (action === 'restore') await load(); }
    catch (e) { $('#backupInfo').textContent = e.message; }
  };
  $('#backupNow').onclick = backupAction('push');
  $('#backupRestore').onclick = backupAction('restore', 'Bu bilgisayardaki veri, buluttaki kopyayla DEĞİŞTİRİLECEK. Devam edilsin mi?');

  $('#researchExport').onclick = (ev) => { ev.preventDefault(); downloadCsv('/api/admin/research-export.csv', 'research_export.csv', $('#researchMsg')); };
  $('#researchExpertExport').onclick = (ev) => { ev.preventDefault(); downloadCsv('/api/admin/contributions.csv', 'expert_contributions.csv', $('#researchMsg')); };

  // ---------- 3C. SPECIALIST FORUM MODERATION
  let forumModThreads = [];
  function renderForumMod() {
    const q = ($('#fmModSearch')?.value || '').trim().toLowerCase();
    const rows = forumModThreads.filter((t) => {
      if (q && !`${t.title || ''} ${t.category || ''} ${t.author_name || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const sum = $('#fmModSummary');
    if (sum) sum.textContent = `${rows.length} uzman forum başlığı gösteriliyor (toplam ${forumModThreads.length}).`;
    const tb = $('#fmModRows');
    if (!tb) return;
    tb.replaceChildren();
    if (!rows.length) {
      tb.append(h('tr', {}, h('td', { colspan: '6', class: 'fine' }, 'Henüz uzman forumu başlığı bulunmuyor.')));
      return;
    }
    for (const t of rows) {
      const act = async (action) => {
        try {
          await call(`/api/forum/threads/${encodeURIComponent(t.id)}/action`, 'POST', { action });
          loadForumMod();
        } catch (e) { alert(e.message); }
      };
      const del = async () => {
        if (!confirm(`"${t.title}" başlığı ve tüm yanıtları silinsin mi?`)) return;
        try {
          await call(`/api/forum/threads/${encodeURIComponent(t.id)}`, 'DELETE');
          loadForumMod();
        } catch (e) { alert(e.message); }
      };
      const statusBits = [];
      if (t.pinned) statusBits.push(h('span', { class: 'pill warn' }, 'Sabit'));
      if (t.locked) statusBits.push(h('span', { class: 'pill off' }, 'Kilitli'));
      if (t.resolved) statusBits.push(h('span', { class: 'pill ok' }, 'Çözüldü'));
      if (!statusBits.length) statusBits.push(h('span', { class: 'pill' }, 'Açık'));
      tb.append(h('tr', {},
        h('td', { class: 'mono' }, when(t.last_reply_at || t.created_at)),
        h('td', {},
          h('div', { style: 'font-weight:700' }, t.title || '—'),
          h('div', { class: 'fine' }, t.category || ''),
        ),
        h('td', {}, t.author_name || '—'),
        h('td', { class: 'mono' }, String(t.reply_count || 0)),
        h('td', {}, h('div', { class: 'row-btns' }, ...statusBits)),
        h('td', {}, h('div', { class: 'row-btns' },
          h('a', { class: 'chip', href: `/projeler/autilearn/forum/?thread=${encodeURIComponent(t.id)}`, target: '_blank', rel: 'noopener' }, 'Aç ↗'),
          h('button', { class: 'chip', type: 'button', onclick: () => act(t.pinned ? 'unpin' : 'pin') }, t.pinned ? 'Sabiti kaldır' : 'Sabitle'),
          h('button', { class: 'chip', type: 'button', onclick: () => act(t.locked ? 'unlock' : 'lock') }, t.locked ? 'Kilidi aç' : 'Kilitle'),
          h('button', { class: 'chip btn-danger', type: 'button', onclick: del }, 'Sil'),
        )),
      ));
    }
  }
  async function loadForumMod() {
    try {
      const res = await call('/api/forum/threads?scope=expert');
      forumModThreads = res.threads || [];
      renderForumMod();
    } catch (e) {
      if ($('#fmModSummary')) $('#fmModSummary').textContent = e.message;
    }
  }
  if ($('#fmModSearch')) $('#fmModSearch').oninput = debounce(renderForumMod, 150);

  // ---------- AUTH & BOOT
  $('#loginForm').onsubmit = async (ev) => { ev.preventDefault(); code = $('#code').value; try { await load(); sessionStorage.setItem('adminCode', code); } catch (e) { $('#loginMsg').textContent = e.message; $('#loginMsg').className = 'msg err'; } };
  $('#exit').onclick = () => { sessionStorage.removeItem('adminCode'); location.reload(); };
  $('#googleAdmin').onclick = async () => {
    $('#googleMsg').textContent = '';
    try {
      const lib = await import('/projeler/autilearn/static/auth.js?v=20261207d');
      const out = await lib.postJSON('/api/auth/google', { id_token: await lib.googleIdToken() });
      if (out.role === 'admin') await load();
      else $('#googleMsg').textContent = 'Bu hesap yönetici değil. Rolünüz: ' + (out.role === 'expert' ? 'uzman' : 'ebeveyn') + '.';
    } catch (e) { $('#googleMsg').textContent = e.message; }
  };

  const initialHash = location.hash.slice(1);
  (async () => {
    const cfg = await fetch('/api/auth/config', { credentials: 'same-origin' }).then((r) => r.json()).catch(() => ({ firebase: null, legacy: true }));
    $('#loginForm').hidden = !cfg.legacy;
    if (!cfg.firebase && !cfg.legacy) $('#loginHint').textContent = 'Giriş yöntemi yapılandırılmamış.';
    // Sync Firebase session first so signed-in Google admins are auto-recognized on load.
    await fetch('/api/auth/me', { credentials: 'same-origin' }).catch(() => null);
    try {
      await load();
      if (tabs.some((t) => t.dataset.tab === initialHash)) showTab(initialHash);
      return;
    } catch (e) { /* açık oturum yok */ }
    if (code && cfg.legacy) {
      load()
        .then(() => { if (tabs.some((t) => t.dataset.tab === initialHash)) showTab(initialHash); })
        .catch(() => sessionStorage.removeItem('adminCode'));
    }
  })();
  window.addEventListener('load', icons);
})();
