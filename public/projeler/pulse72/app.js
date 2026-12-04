(function () {
  'use strict';

  const STORAGE_KEY = 'pulse72_web_panel_v1';
  const THEME_KEY = 'pulse72_web_theme';

  const DISEASES = {
    diyaliz: { id: 'diyaliz', label: 'Diyaliz', short: 'Diyaliz' },
    diyabet: { id: 'diyabet', label: 'Diyabet', short: 'Diyabet' },
    koah: { id: 'koah', label: 'KOAH', short: 'KOAH' },
    epilepsi: { id: 'epilepsi', label: 'Epilepsi', short: 'Epilepsi' },
    kalpYetmezligi: { id: 'kalpYetmezligi', label: 'Kalp yetmezliği', short: 'Kalp yet.' },
    hipertansiyon: { id: 'hipertansiyon', label: 'Hipertansiyon', short: 'Hipertansiyon' },
  };

  const URGENCY = {
    acilTriyaj: { id: 'acilTriyaj', label: 'ACİL TRİYAJ', window: 'Standart Acil Bakım', short: 'ACİL', order: 0 },
    kirmizi: { id: 'kirmizi', label: 'KIRMIZI', window: '≤24 saat', short: '≤24 s', order: 1 },
    sari: { id: 'sari', label: 'SARI', window: '24–72 saat', short: '24–72 s', order: 2 },
    yesil: { id: 'yesil', label: 'YEŞİL', window: '72 saat–7 gün', short: '≤7 g', order: 3 },
  };

  const MODIFIERS = {
    yas65Ustu: 'Yaş ≥65',
    besVeUstuIlac: '≥5 ilaç kullanımı',
    bakimBagimliligi: 'Bakım bağımlılığı',
    ilacRaporKaybi: 'İlaç listesi / rapor kaybı',
    isinmaBarinmaSorunu: 'Isınma ve barınma sorunu',
  };

  const REF_LABELS = {
    none: 'Kayıt yok',
    planned: 'Sevk Planlandı',
    inTransit: 'Yolda',
    completed: 'Teslim Edildi',
  };

  const SYNC_LABELS = {
    localOnly: 'Bekliyor',
    synced: 'Eşitlendi',
    conflict: 'Çakışma',
  };

  const esc = (s = '') =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Exact Pulse72 Deterministic Rule Engine (Step 0–6) ---------- */
  function calculateCompleteness({ code, age, location, diseases, medications, assessment }) {
    const missing = [];
    if (!code || !code.trim()) missing.push('Hasta kimlik kodu');
    if (!age || age <= 0) missing.push('Yaş');
    if (!location || !location.trim()) missing.push('Konum / çadır bilgisi');
    if (!diseases || !diseases.length) missing.push('Kronik hastalık grubu');
    if (!medications || !medications.length) missing.push('Kullandığı ilaçlar');
    if (!medications || !medications.some((m) => (m.lastDoseText || '').trim().length > 0)) {
      missing.push('Son doz zamanı');
    }
    if (!assessment.hasEnoughMedication && assessment.remainingMedicationDays == null) {
      missing.push('Elde kalan ilaç süresi (gün)');
    }
    if (diseases.includes('diyaliz') && assessment.isHemodialysis && assessment.hoursSinceLastDialysis == null) {
      missing.push('Son diyaliz seansı (saat)');
    }
    const percent = Math.max(0, Math.min(100, Math.round(((10 - missing.length) / 10) * 100)));
    return { percent, missingFields: missing };
  }

  function evaluateDisease(disease, a, symptoms) {
    const reasons = [];
    const hasAnySymptom = (symptoms || []).length > 0;
    switch (disease) {
      case 'diyaliz':
        if (a.isHemodialysis) {
          const hours = a.hoursSinceLastDialysis ?? 0;
          const nextHours = a.hoursUntilNextPlannedDialysis;
          if (hours >= 72 && !a.hasDialysisCenterAccess) {
            reasons.push(`Hemodiyaliz hastasında son seanstan ${hours} saat (≥72 saat) geçmiş ve çalışan diyaliz merkezine erişim yok.`);
            return { level: 'kirmizi', reasons, referral: 'Çalışan diyaliz merkezi / hastane (acil sevk)' };
          }
          if ((nextHours != null && nextHours <= 48 && !a.hasDialysisCenterAccess) || (hours >= 48 && !a.hasDialysisCenterAccess)) {
            reasons.push('Planlı hemodiyaliz seansı ≤48 saat içinde ve çalışan merkeze erişim yok.');
            return { level: 'sari', reasons, referral: 'Çalışan diyaliz merkezi / hastane' };
          }
          reasons.push('Hemodiyaliz hastası; merkez erişimi mevcut veya seans süresi stabil.');
          return { level: 'yesil', reasons, referral: 'Çalışan diyaliz merkezi / planlı takip' };
        }
        if (!a.hasPdSupplies) {
          reasons.push('Periton diyalizi malzemeleri yetersiz veya erişim yok.');
          return { level: 'sari', reasons, referral: 'Çalışan diyaliz merkezi / malzeme temini' };
        }
        reasons.push('Periton diyalizi; malzemeleri elde ve yeterli.');
        return { level: 'yesil', reasons, referral: 'Diyaliz birimi / rutin takip' };

      case 'diyabet':
        if (a.isInsulinDependent) {
          const noInsulin = !a.hasEnoughMedication && (a.remainingMedicationDays == null || a.remainingMedicationDays === 0);
          if (noInsulin && !a.hasMedicationAccess) {
            reasons.push('İnsüline bağımlı hastada elde insülin yok ve yeniden ilaç erişimi bulunmuyor.');
            return { level: 'kirmizi', reasons, referral: 'Acil servis / soğuk zincirli insülin temini' };
          }
          const coldMissing = a.needsColdChain && !a.hasColdChainAccess;
          const lt3 = !a.hasEnoughMedication || (a.remainingMedicationDays != null && a.remainingMedicationDays < 3);
          if (coldMissing || lt3) {
            reasons.push('İnsülin kullanıyor; elde ilaç yetersiz veya <3 gün yetecek.');
            if (coldMissing) reasons.push('Soğuk zincir gerekiyor, ancak soğuk zincir imkânı yok.');
            return {
              level: 'sari',
              reasons,
              referral: hasAnySymptom
                ? 'Acil servis / soğuk zincirli insülin temini'
                : 'Eczane / ilaç dağıtım noktası · soğuk zincirli insülin temini',
            };
          }
          reasons.push('İnsülin elde, soğuk zincir imkânı mevcut.');
          return { level: 'yesil', reasons, referral: 'Eczane / ilaç dağıtım noktası' };
        }
        if (!a.hasEnoughMedication && !a.hasMedicationAccess) {
          reasons.push('Oral antidiyabetik ilaç tükendi ve erişim yok.');
          return { level: 'sari', reasons, referral: hasAnySymptom ? 'Acil servis' : 'Eczane / ilaç dağıtım noktası' };
        }
        reasons.push('Oral diyabet ilacı kullanıyor; belirti yok, ilaç ≤7 gün yetecek.');
        return { level: 'yesil', reasons, referral: 'Eczane / ilaç dağıtım noktası' };

      case 'koah':
        if ((a.usesOxygenOrNiv || a.hasDeviceOrPowerDependency) && !a.hasPowerOrDeviceAccess) {
          reasons.push('Oksijen konsantratörü veya NIV bağımlılığı mevcut ancak elektrik/cihaz erişimi yok.');
          return { level: 'kirmizi', reasons, referral: 'Enerji sağlanan sağlık birimi / hastane' };
        }
        if (a.inhalerDepleted || !a.hasEnoughMedication) {
          if (a.hasIncreasedDyspnea) {
            reasons.push('İnhaler tükenmiş ve dispne artışı mevcut.');
            return { level: 'kirmizi', reasons, referral: 'Enerji sağlanan sağlık birimi / acil servis' };
          }
          reasons.push('KOAH inhaleri tükenmiş, dispne artışı yok.');
          return { level: 'sari', reasons, referral: 'Enerji sağlanan sağlık birimi / eczane' };
        }
        reasons.push('KOAH inhaleri elde, klinik stabil.');
        return { level: 'yesil', reasons, referral: 'Mobil sağlık birimi / eczane' };

      case 'epilepsi':
        if (a.antiepilepticStopped && !a.hasMedicationAccess) {
          reasons.push('Antiepileptik ilaç kesilmiş ve yeniden ilaç erişimi bulunmuyor.');
          return { level: 'kirmizi', reasons, referral: 'Hastane acil servisi / acil antiepileptik temini' };
        }
        if (a.antiepilepticStopped || !a.hasEnoughMedication || (a.remainingMedicationDays != null && a.remainingMedicationDays <= 3)) {
          reasons.push(`Antiepileptik ilaç ≤3 günlük kalmış${a.hasRecentSeizure ? ', nöbet öyküsü var' : ', nöbet yok'}.`);
          return {
            level: a.hasRecentSeizure ? 'kirmizi' : 'sari',
            reasons,
            referral: a.hasRecentSeizure ? 'Hastane acil servisi / nöroloji' : 'Mobil sağlık birimi / eczane',
          };
        }
        reasons.push('Antiepileptik ilaç ≥7 gün yetecek, nöbet yok.');
        return { level: 'yesil', reasons, referral: 'Mobil sağlık birimi / eczane' };

      case 'kalpYetmezligi':
        if ((a.heartFailureMedInterrupted || !a.hasEnoughMedication) && !a.hasCloseMonitoringAccess && !a.hasMedicationAccess) {
          reasons.push('Kalp yetmezliğinde diüretik/temel ilaçlara erişim yok; yakın izlem ve yeniden temin olanaksız.');
          return { level: 'kirmizi', reasons, referral: 'Hastane acil servisi / kardiyoloji' };
        }
        if (a.heartFailureMedInterrupted || !a.hasEnoughMedication) {
          reasons.push('Diüretik veya temel kalp yetmezliği ilaçlarında kesinti, belirti yok.');
          return { level: 'sari', reasons, referral: 'Hastane acil servisi / kardiyoloji' };
        }
        reasons.push('Kalp yetmezliği ilaçları elde, stabil.');
        return { level: 'yesil', reasons, referral: 'Mobil sağlık birimi / poliklinik' };

      case 'hipertansiyon':
      default:
        if (a.isMultiDrugHypertension && (a.hypertensionMedInterrupted || !a.hasEnoughMedication) && !a.hasMedicationAccess && !a.hasCloseMonitoringAccess) {
          reasons.push('Çoklu antihipertansif tedavi kesintisi; ilaç ve izlem erişimi yok.');
          return { level: 'kirmizi', reasons, referral: 'Acil servis / dahiliye izlemi' };
        }
        if ((a.isMultiDrugHypertension && (a.hypertensionMedInterrupted || !a.hasEnoughMedication)) || a.hypertensionMedInterrupted) {
          reasons.push('Antihipertansif tedavi kesintisi / çok ilaçlı tedavi, belirti yok.');
          return { level: 'sari', reasons, referral: hasAnySymptom ? 'Acil servis (belirtili)' : 'Eczane / ilaç dağıtım noktası' };
        }
        reasons.push('Hipertansiyon · tek ilaç, belirti yok.');
        return { level: 'yesil', reasons, referral: 'Eczane / ilaç dağıtım noktası' };
    }
  }

  function evaluatePulse72(input) {
    const assessment = Object.assign({
      hasEnoughMedication: true,
      remainingMedicationDays: null,
      hasMedicationAccess: true,
      needsColdChain: false,
      hasColdChainAccess: true,
      hasDeviceOrPowerDependency: false,
      hasPowerOrDeviceAccess: true,
      isHemodialysis: true,
      hoursSinceLastDialysis: null,
      hoursUntilNextPlannedDialysis: null,
      hasDialysisCenterAccess: true,
      hasPdSupplies: true,
      isInsulinDependent: false,
      usesOxygenOrNiv: false,
      inhalerDepleted: false,
      hasIncreasedDyspnea: false,
      antiepilepticStopped: false,
      hasRecentSeizure: false,
      heartFailureMedInterrupted: false,
      hasCloseMonitoringAccess: true,
      isMultiDrugHypertension: false,
      hypertensionMedInterrupted: false,
      allergyInfo: 'Bilinmiyor',
    }, input.assessment || {});

    const comp = calculateCompleteness({
      code: input.code,
      age: input.age,
      location: input.location,
      diseases: input.diseases,
      medications: input.medications,
      assessment,
    });

    if (input.isAcuteInstability || (input.instabilityFindings && input.instabilityFindings.length > 0)) {
      const bullets = [
        'Ön güvenlik kapısı tetiklendi: mevcut akut vital/klinik instabilite bulgusu mevcut.',
      ];
      if (input.instabilityFindings && input.instabilityFindings.length) {
        bullets.push(`Bulgular: ${input.instabilityFindings.join(', ')}`);
      }
      bullets.push('Pulse72 yalnızca klinik olarak stabil kronik hastalarda tedavi sürekliliği aciliyetini sınıflar; bu hasta için Pulse72 sınıfı üretilmedi.');
      return {
        urgencyLevel: 'acilTriyaj',
        isAcuteInstability: true,
        summaryHeadline: 'Standart acil triyaj ve bakım yoluna yönlendirin',
        rationaleBullets: bullets,
        recommendedReferral: 'Standart Acil Triyaj / Acil Servis (Resüsitasyon / Akut Bakım)',
        reassessmentWindow: 'Derhal (anlık izlem)',
        modifierEscalated: false,
        completenessPercent: comp.percent,
        missingFields: comp.missingFields,
      };
    }

    const levels = {};
    const rationale = [];
    const referrals = [];
    for (const d of input.diseases) {
      const ev = evaluateDisease(d, assessment, input.symptoms);
      levels[d] = ev.level;
      rationale.push(...ev.reasons);
      referrals.push(ev.referral);
    }
    if (!input.diseases.length) rationale.push('Kronik hastalık grubu seçilmedi; genel izlem önerilir.');

    let highest = 'yesil';
    for (const lv of Object.values(levels)) {
      if (URGENCY[lv].order < URGENCY[highest].order) highest = lv;
    }
    const yellowCount = Object.values(levels).filter((l) => l === 'sari').length;
    const redCount = Object.values(levels).filter((l) => l === 'kirmizi').length;
    const multiGroupTrigger = Object.values(levels).filter((l) => l !== 'yesil').length >= 2;

    const effMods = new Set((input.modifiers || []).map((k) => MODIFIERS[k] || k));
    if (input.age >= 65) effMods.add(MODIFIERS.yas65Ustu);
    if ((input.medications || []).length >= 5) effMods.add(MODIFIERS.besVeUstuIlac);
    if (multiGroupTrigger) effMods.add('Birden çok hastalık grubunda tetikleyici');

    let escalated = false;
    const baseLevel = highest;
    if (highest !== 'kirmizi' && effMods.size >= 2) {
      if (highest === 'sari') { highest = 'kirmizi'; escalated = true; }
      else if (highest === 'yesil') { highest = 'sari'; escalated = true; }
    }
    if (escalated) {
      rationale.push(`Değiştiriciler nedeniyle sınıf yükseltildi (${URGENCY[baseLevel].label} → ${URGENCY[highest].label}): ${[...effMods].join(', ')}.`);
    } else if (effMods.size === 0 && highest !== 'kirmizi') {
      rationale.push('Kırmızı tetikleyici yok; sınıf yükselten değiştirici yok.');
    }

    let headline = 'Kritik kesinti tetikleyicisi yok · rutin takip';
    if (escalated) headline = `Değiştiriciler (${effMods.size} faktör) nedeniyle üst sınıfa yükseltildi`;
    else if (highest === 'kirmizi') headline = redCount > 1 ? `${redCount} hastalık grubunda kırmızı tetikleyici` : 'Kırmızı tedavi sürekliliği tetikleyicisi saptandı';
    else if (highest === 'sari') {
      const mTxt = effMods.size === 0 ? 'değiştirici yok' : `${effMods.size} değiştirici (yükseltme eşiği altında)`;
      headline = yellowCount > 1 ? `${yellowCount} hastalık grubunda sarı tetikleyici · ${mTxt}` : `Sarı tedavi sürekliliği tetikleyicisi · ${mTxt}`;
    }

    let primaryReferral = 'Mobil sağlık birimi / eczane';
    if (referrals.length) {
      const top = input.diseases.map((d, i) => (levels[d] === baseLevel ? referrals[i] : null)).filter(Boolean);
      primaryReferral = [...new Set(top.length ? top : referrals)].join(' · ');
    }

    const reassessmentWindow =
      highest === 'kirmizi' ? '6 saat içinde / sevk tamamlanana kadar'
        : highest === 'sari' ? '24 saat içinde' : '72 saat içinde';

    return {
      urgencyLevel: highest,
      isAcuteInstability: false,
      summaryHeadline: headline,
      rationaleBullets: rationale,
      recommendedReferral: primaryReferral,
      reassessmentWindow,
      modifierEscalated: escalated,
      completenessPercent: comp.percent,
      missingFields: comp.missingFields,
    };
  }

  /* ---------- 20 Fictional Seed Cases (from seed_data.dart) ---------- */
  function buildSeedState() {
    const now = Date.now();
    const mk = (cfg) => {
      const base = Object.assign({
        location: 'Çadır Kent 3',
        teamId: '112-T04',
        isAcuteInstability: false,
        instabilityFindings: [],
        modifiers: [],
        symptoms: [],
        syncStatus: 'localOnly',
        referralStatus: 'none',
        wristbandCode: null,
        activeHandoffCode: null,
        minutesAgo: 30,
      }, cfg);
      const res = evaluatePulse72(base);
      return {
        ...base,
        id: 'seed_' + base.code,
        updatedAt: now - base.minutesAgo * 60_000,
        pulse72Result: res,
      };
    };

    const patients = [
      mk({ code: 'H-014', age: 67, sex: 'E', diseases: ['diyaliz'], medications: [{ name: 'Kalsiyum asetat', schedule: '3x1 yemekle', lastDoseText: 'Dün akşam' }, { name: 'Ramipril 5 mg', schedule: '1x1 sabah', lastDoseText: '2 gün önce' }], assessment: { isHemodialysis: true, hoursSinceLastDialysis: 96, hasDialysisCenterAccess: false, hasEnoughMedication: false, remainingMedicationDays: 1 }, subtitle: 'Diyaliz (HD) · son seans 4 gün önce', teamNote: 'Oğlu ile çadır 14-B\'de, yürüyebiliyor ancak diyaliz merkezi kapalı.', minutesAgo: 9, referralStatus: 'planned', wristbandCode: 'PULSE72-BLK-1014' }),
      mk({ code: 'H-009', age: 34, sex: 'K', diseases: ['diyabet'], medications: [{ name: 'İnsülin aspart', schedule: '3x1 öğün öncesi', lastDoseText: '26 saat önce' }, { name: 'İnsülin glarjin', schedule: '1x1 gece', lastDoseText: '26 saat önce' }], assessment: { isInsulinDependent: true, hasEnoughMedication: false, remainingMedicationDays: 0, hasMedicationAccess: false, needsColdChain: true, hasColdChainAccess: false }, subtitle: 'Tip 1 diyabet · insülin yok, son doz 26 s', teamNote: 'İnsülin kalemleri enkazda kaldı, soğuk zincirli temin gerekli.', minutesAgo: 18, syncStatus: 'conflict', referralStatus: 'planned', wristbandCode: 'PULSE72-BLK-1009' }),
      mk({ code: 'H-017', age: 72, sex: 'E', diseases: ['koah'], medications: [{ name: 'Tiotropium inhaler', schedule: '1x1 sabah', lastDoseText: 'Bugün 08:00' }], assessment: { usesOxygenOrNiv: true, hasDeviceOrPowerDependency: true, hasPowerOrDeviceAccess: false, hasEnoughMedication: true }, subtitle: 'KOAH · O₂ konsantratörü, elektrik yok', teamNote: 'Evde 2 L/dk oksijen kullanıyor; jeneratörlü sahra birimine sevk edilmeli.', minutesAgo: 25, referralStatus: 'inTransit', wristbandCode: 'PULSE72-BLK-1017' }),
      mk({ code: 'H-019', age: 29, sex: 'E', diseases: ['epilepsi'], medications: [{ name: 'Levetirasetam 500 mg', schedule: '2x1', lastDoseText: '36 saat önce' }], assessment: { antiepilepticStopped: true, hasEnoughMedication: false, remainingMedicationDays: 0, hasMedicationAccess: false }, subtitle: 'Epilepsi · antiepileptik kesilmiş, erişim yok', teamNote: 'Son 2 dozu alamadı; nöbet riski yüksek.', minutesAgo: 40 }),
      mk({ code: 'H-020', age: 74, sex: 'K', diseases: ['kalpYetmezligi'], medications: [{ name: 'Furosemid 40 mg', schedule: '1x1 sabah', lastDoseText: '3 gün önce' }, { name: 'Karvedilol 6.25 mg', schedule: '2x1', lastDoseText: '3 gün önce' }], assessment: { heartFailureMedInterrupted: true, hasEnoughMedication: false, remainingMedicationDays: 0, hasMedicationAccess: false, hasCloseMonitoringAccess: false }, modifiers: ['yas65Ustu', 'bakimBagimliligi'], subtitle: 'Kalp yetmezliği · diüretik kesintisi, izlem yok', teamNote: 'Ayak bileklerinde hafif ödem başlangıcı, yakın izlem erişimi yok.', minutesAgo: 55 }),
      mk({ code: 'H-018', age: 69, sex: 'E', diseases: ['hipertansiyon'], medications: [{ name: 'Valsartan 160 mg + HCTZ', schedule: '1x1', lastDoseText: '3 gün önce' }, { name: 'Amlodipin 10 mg', schedule: '1x1', lastDoseText: '3 gün önce' }], assessment: { isMultiDrugHypertension: true, hypertensionMedInterrupted: true, hasEnoughMedication: false, remainingMedicationDays: 0, hasMedicationAccess: false, hasCloseMonitoringAccess: false }, subtitle: 'Hipertansiyon · çoklu ilaç kesintisi, izlem yok', teamNote: '3 gündür tansiyon ilaçlarını alamıyor, ölçüm cihazı yok.', minutesAgo: 62 }),
      mk({ code: 'H-021', age: 58, sex: 'K', diseases: ['diyabet', 'hipertansiyon'], medications: [{ name: 'İnsülin glarjin · gece 1 doz', schedule: 'Gece 1 doz', lastDoseText: 'dün 22:00 (≈12 saat)' }, { name: 'Amlodipin 5 mg · sabah', schedule: 'Sabah 1x1', lastDoseText: '2 gün önce' }], assessment: { isInsulinDependent: true, hasEnoughMedication: false, remainingMedicationDays: 2, hasMedicationAccess: true, needsColdChain: true, hasColdChainAccess: false, isMultiDrugHypertension: false, hypertensionMedInterrupted: true }, symptoms: ['Halsizlik'], subtitle: 'Diyabet + Hipertansiyon · soğuk zincir yok', teamNote: 'Kızı ile çadırda, telefonu çalışıyor.', minutesAgo: 12 }),
      mk({ code: 'H-003', age: 58, sex: 'K', diseases: ['epilepsi'], medications: [{ name: 'Karbamazepin 200 mg', schedule: '2x1', lastDoseText: 'Bugün 08:00' }], assessment: { antiepilepticStopped: false, hasEnoughMedication: false, remainingMedicationDays: 2, hasMedicationAccess: true, hasRecentSeizure: false }, subtitle: 'Epilepsi · ilaç 2 günlük kaldı', teamNote: 'Nöbet yok, 48 saat içinde ilaç yenilenmeli.', minutesAgo: 31, syncStatus: 'synced' }),
      mk({ code: 'H-005', age: 61, sex: 'E', diseases: ['diyaliz'], medications: [{ name: 'Sevelamer 800 mg', schedule: '3x1', lastDoseText: 'Bugün sabah' }], assessment: { isHemodialysis: true, hoursSinceLastDialysis: 36, hoursUntilNextPlannedDialysis: 36, hasDialysisCenterAccess: false, hasEnoughMedication: true }, subtitle: 'Diyaliz (HD) · planlı seans 36 saat içinde', teamNote: 'Randevulu merkez hasarlı, alternatif merkez planlanmalı.', minutesAgo: 44, syncStatus: 'synced' }),
      mk({ code: 'H-006', age: 63, sex: 'E', diseases: ['koah'], medications: [{ name: 'Budesonid/Formoterol inhaler', schedule: '2x1', lastDoseText: 'Dün akşam' }], assessment: { usesOxygenOrNiv: false, inhalerDepleted: true, hasIncreasedDyspnea: false, hasEnoughMedication: false, remainingMedicationDays: 0 }, subtitle: 'KOAH · inhaler tükenmiş, dispne artışı yok', teamNote: 'Şu an rahat nefes alıyor ancak yedek inhaler gerekli.', minutesAgo: 50, syncStatus: 'synced' }),
      mk({ code: 'H-007', age: 60, sex: 'K', diseases: ['kalpYetmezligi'], medications: [{ name: 'Spironolakton 25 mg', schedule: '1x1', lastDoseText: 'Dün sabah' }], assessment: { heartFailureMedInterrupted: true, hasEnoughMedication: false, remainingMedicationDays: 1, hasMedicationAccess: true, hasCloseMonitoringAccess: true }, subtitle: 'Kalp yetmezliği · diüretik kesintisi, belirti yok', teamNote: 'Stabil, yakın sağlık biriminden ilaç temini planlandı.', minutesAgo: 68, syncStatus: 'synced' }),
      mk({ code: 'H-008', age: 55, sex: 'E', diseases: ['hipertansiyon'], medications: [{ name: 'Perindopril 5 mg + İndapamid', schedule: '1x1', lastDoseText: 'Dün sabah' }], assessment: { isMultiDrugHypertension: true, hypertensionMedInterrupted: true, hasEnoughMedication: false, remainingMedicationDays: 1, hasMedicationAccess: true, hasCloseMonitoringAccess: true }, subtitle: 'Hipertansiyon · çoklu ilaç kesintisi, belirti yok', teamNote: 'Baş ağrısı yok, eczaneden temin edilebilir.', minutesAgo: 74, syncStatus: 'synced' }),
      mk({ code: 'H-010', age: 46, sex: 'K', diseases: ['diyabet'], medications: [{ name: 'İnsülin detemir', schedule: '1x1 gece', lastDoseText: 'Dün 22:00' }], assessment: { isInsulinDependent: true, hasEnoughMedication: true, remainingMedicationDays: 2, hasMedicationAccess: true, needsColdChain: true, hasColdChainAccess: false }, subtitle: 'Diyabet · insülin elde, soğuk zincir yok', teamNote: 'Soğutucu çanta veya buz aküsü desteği gerekiyor.', minutesAgo: 80, syncStatus: 'synced' }),
      mk({ code: 'H-011', age: 49, sex: 'E', diseases: ['hipertansiyon'], medications: [{ name: 'Amlodipin 5 mg', schedule: '1x1 sabah', lastDoseText: 'Bugün 08:00' }], assessment: { hasEnoughMedication: true, remainingMedicationDays: 10 }, subtitle: 'Hipertansiyon · tek ilaç, belirti yok', teamNote: '10 günlük ilacı yanında.', minutesAgo: 35, syncStatus: 'synced' }),
      mk({ code: 'H-001', age: 52, sex: 'K', diseases: ['diyabet'], medications: [{ name: 'Metformin 1000 mg', schedule: '2x1', lastDoseText: 'Bugün sabah' }], assessment: { isInsulinDependent: false, hasEnoughMedication: true, remainingMedicationDays: 7 }, subtitle: 'Diyabet · oral ilaç, belirti yok (7 gün)', teamNote: 'Stabil, düzenli yemek yiyebiliyor.', minutesAgo: 90, syncStatus: 'synced' }),
      mk({ code: 'H-002', age: 44, sex: 'E', diseases: ['diyaliz'], medications: [{ name: 'Periton diyaliz solüsyonu', schedule: '4x1 değişim', lastDoseText: 'Bugün 07:00' }], assessment: { isHemodialysis: false, hasPdSupplies: true, hasEnoughMedication: true, remainingMedicationDays: 8 }, subtitle: 'Periton diyalizi · malzemeler elde ve yeterli', teamNote: 'Hijyenik değişim alanı sağlandı.', minutesAgo: 95, syncStatus: 'synced' }),
      mk({ code: 'H-004', age: 57, sex: 'E', diseases: ['koah'], medications: [{ name: 'Salbutamol + İpratropium', schedule: 'Gerektiğinde', lastDoseText: 'Bugün 09:00' }], assessment: { usesOxygenOrNiv: false, inhalerDepleted: false, hasEnoughMedication: true, remainingMedicationDays: 14 }, subtitle: 'KOAH · inhaler elde, stabil', teamNote: 'Nefes darlığı yok.', minutesAgo: 105, syncStatus: 'synced' }),
      mk({ code: 'H-012', age: 31, sex: 'K', diseases: ['epilepsi'], medications: [{ name: 'Valproat 500 mg', schedule: '2x1', lastDoseText: 'Bugün 08:30' }], assessment: { antiepilepticStopped: false, hasEnoughMedication: true, remainingMedicationDays: 12 }, subtitle: 'Epilepsi · ilaç ≥7 gün yetecek, stabil', teamNote: 'İlaçları yanında, düzenli kullanıyor.', minutesAgo: 112, syncStatus: 'synced' }),
      mk({ code: 'H-013', age: 62, sex: 'E', diseases: ['kalpYetmezligi'], medications: [{ name: 'Bisoprolol 5 mg', schedule: '1x1', lastDoseText: 'Bugün 08:00' }], assessment: { heartFailureMedInterrupted: false, hasEnoughMedication: true, remainingMedicationDays: 10 }, subtitle: 'Kalp yetmezliği · ilaçlar elde, stabil', teamNote: 'Dispne veya ödem yok.', minutesAgo: 120, syncStatus: 'synced' }),
      mk({ code: 'H-015', age: 41, sex: 'K', diseases: ['hipertansiyon'], medications: [{ name: 'Losartan 50 mg', schedule: '1x1', lastDoseText: 'Bugün 07:30' }], assessment: { hasEnoughMedication: true, remainingMedicationDays: 14 }, subtitle: 'Hipertansiyon · tek ilaç, belirti yok', teamNote: 'Genel durumu iyi.', minutesAgo: 130, syncStatus: 'synced' }),
    ];

    const conflicts = [
      {
        id: 'conf_H009',
        patientCode: 'H-009',
        localTeam: '112-T04',
        localSummary: 'İnsülin teslim edildi (13:05)',
        remoteTeam: 'Sağlık çadırı 2',
        remoteSummary: 'İlk kayıt — insülin yok (09:38)',
        resolved: false,
      },
    ];
    return { patients, conflicts, isOnline: false, lastSyncAt: null };
  }

  /* ---------- App State ---------- */
  let state;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state = raw ? JSON.parse(raw) : buildSeedState();
  } catch {
    state = buildSeedState();
  }
  const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {} };

  let activeTab = 'list';
  let filterUrgency = 'all';
  let searchQuery = '';
  let selectedId = null;
  let qrPatientId = state.patients[0]?.id || null;
  let simSeconds = 0;
  let simTimer = null;

  // Draft for Live Decision Engine calculator
  const draft = {
    code: 'H-022',
    age: 66,
    sex: 'K',
    location: 'Çadır Kent 3',
    isAcuteInstability: false,
    instabilityText: '',
    diseases: ['diyabet'],
    medName: 'İnsülin glarjin 1x1',
    lastDoseText: '24 saat önce',
    assessment: {
      isHemodialysis: true,
      hoursSinceLastDialysis: 78,
      hasDialysisCenterAccess: false,
      hasPdSupplies: true,
      isInsulinDependent: true,
      hasEnoughMedication: false,
      remainingMedicationDays: 1,
      hasMedicationAccess: false,
      needsColdChain: true,
      hasColdChainAccess: false,
      usesOxygenOrNiv: false,
      hasDeviceOrPowerDependency: false,
      hasPowerOrDeviceAccess: true,
      inhalerDepleted: false,
      hasIncreasedDyspnea: false,
      antiepilepticStopped: false,
      hasRecentSeizure: false,
      heartFailureMedInterrupted: false,
      hasCloseMonitoringAccess: true,
      isMultiDrugHypertension: false,
      hypertensionMedInterrupted: false,
    },
    modifiers: ['ilacRaporKaybi'],
    teamNote: '',
  };

  /* ---------- Deterministic SVG QR Visual Matrix ---------- */
  function makeQrSvg(text) {
    const size = 21;
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const finder = (r, c) =>
      (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
    const finderOn = (r, c) => {
      const lr = r >= size - 7 ? r - (size - 7) : r;
      const lc = c >= size - 7 ? c - (size - 7) : c;
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
      return false;
    };
    let rects = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        let on = false;
        if (finder(r, c)) on = finderOn(r, c);
        else {
          h = Math.imul(h ^ (r * 31 + c * 17), 16777619);
          on = (h >>> 0) % 10 < 5;
        }
        if (on) rects += `<rect x="${c + 2}" y="${r + 2}" width="1" height="1" rx="0.15"/>`;
      }
    }
    return `<svg viewBox="0 0 ${size + 4} ${size + 4}" width="176" height="176" fill="#0f172a" aria-label="Pulse72 QR Kodu"><rect width="${size + 4}" height="${size + 4}" fill="#fff"/>${rects}</svg>`;
  }

  /* ---------- Theme & Header Controls ---------- */
  const qTheme = new URLSearchParams(location.search).get('theme');
  let dark = qTheme === 'dark' ? true : qTheme === 'light' ? false : localStorage.getItem(THEME_KEY) === 'dark';
  function applyTheme() {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch {}
    document.getElementById('themeBtn').textContent = dark ? '☀' : '☾';
  }
  applyTheme();

  document.getElementById('themeBtn').addEventListener('click', () => { dark = !dark; applyTheme(); });
  document.getElementById('menuBtn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });

  function updateNetworkUI() {
    const pill = document.getElementById('netPill');
    const txt = document.getElementById('netToggleText');
    pill.className = 'net-pill ' + (state.isOnline ? 'online' : 'offline');
    pill.textContent = state.isOnline ? '● 4G Açık' : '● Çevrimdışı';
    txt.textContent = state.isOnline ? '4G Açık' : 'Çevrimdışı';
  }
  document.getElementById('netToggleBtn').addEventListener('click', () => {
    state.isOnline = !state.isOnline;
    save();
    updateNetworkUI();
    render();
  });

  document.getElementById('timerBtn').addEventListener('click', () => {
    const btn = document.getElementById('timerBtn');
    if (simTimer) {
      clearInterval(simTimer); simTimer = null; btn.classList.remove('running');
    } else {
      btn.classList.add('running');
      simTimer = setInterval(() => {
        simSeconds++;
        const m = String(Math.floor(simSeconds / 60)).padStart(2, '0');
        const s = String(simSeconds % 60).padStart(2, '0');
        document.getElementById('timerText').textContent = `${m}:${s}`;
      }, 1000);
    }
  });

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      document.getElementById('sidebar').classList.remove('open');
      render();
    });
  });

  function sortedPatients() {
    return [...state.patients].sort((a, b) => {
      const oa = URGENCY[a.pulse72Result.urgencyLevel].order;
      const ob = URGENCY[b.pulse72Result.urgencyLevel].order;
      if (oa !== ob) return oa - ob;
      return b.updatedAt - a.updatedAt;
    });
  }

  function updateBadges() {
    const red = state.patients.filter((p) => p.pulse72Result.urgencyLevel === 'kirmizi' || p.pulse72Result.urgencyLevel === 'acilTriyaj').length;
    const refs = state.patients.filter((p) => p.referralStatus !== 'none').length;
    const conf = state.conflicts.filter((c) => !c.resolved).length;
    const pend = state.patients.filter((p) => p.syncStatus === 'localOnly').length;
    document.getElementById('navRedBadge').textContent = String(red);
    document.getElementById('navRefBadge').textContent = String(refs);
    document.getElementById('navSyncBadge').textContent = String(conf || pend);
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === activeTab));
  }

  /* ---------- Views ---------- */
  function renderListView() {
    const all = sortedPatients();
    const counts = {
      all: all.length,
      kirmizi: all.filter((p) => p.pulse72Result.urgencyLevel === 'kirmizi').length,
      sari: all.filter((p) => p.pulse72Result.urgencyLevel === 'sari').length,
      yesil: all.filter((p) => p.pulse72Result.urgencyLevel === 'yesil').length,
      acilTriyaj: all.filter((p) => p.pulse72Result.urgencyLevel === 'acilTriyaj').length,
    };
    const avgComp = Math.round(all.reduce((acc, p) => acc + p.pulse72Result.completenessPercent, 0) / Math.max(1, all.length));
    const urgentTop = all.filter((p) => p.pulse72Result.urgencyLevel === 'kirmizi' || p.pulse72Result.urgencyLevel === 'acilTriyaj').slice(0, 4);

    // Disease breakdown
    const diseaseRows = Object.values(DISEASES).map((d) => {
      const matching = all.filter((p) => p.diseases.includes(d.id));
      const r = matching.filter((p) => p.pulse72Result.urgencyLevel === 'kirmizi' || p.pulse72Result.urgencyLevel === 'acilTriyaj').length;
      const y = matching.filter((p) => p.pulse72Result.urgencyLevel === 'sari').length;
      const g = matching.filter((p) => p.pulse72Result.urgencyLevel === 'yesil').length;
      const maxTot = 6;
      return `<div class="dist-row">
        <span class="dist-name">${d.label}</span>
        <span class="dist-track">
          <span class="dist-seg red" style="width:${(r / maxTot) * 100}%"></span>
          <span class="dist-seg yellow" style="width:${(y / maxTot) * 100}%"></span>
          <span class="dist-seg green" style="width:${(g / maxTot) * 100}%"></span>
        </span>
        <span class="dist-count">${matching.length} vaka</span>
      </div>`;
    }).join('');

    const q = searchQuery.trim().toLowerCase();
    const filtered = all.filter((p) => {
      if (filterUrgency !== 'all' && p.pulse72Result.urgencyLevel !== filterUrgency) return false;
      if (!q) return true;
      return [p.code, p.wristbandCode, p.subtitle, p.pulse72Result.recommendedReferral, ...p.diseases.map((d) => DISEASES[d]?.label)]
        .filter(Boolean).join(' ').toLowerCase().includes(q);
    });

    const rows = filtered.map((p) => {
      const u = URGENCY[p.pulse72Result.urgencyLevel];
      const dLabel = p.diseases.map((d) => DISEASES[d]?.short || d).join(' + ');
      return `<tr data-open="${esc(p.id)}">
        <td><span class="urg-pill ${u.id}">${u.label} · ${u.short}</span></td>
        <td><b class="mono">${esc(p.code)}</b> · ${p.age}${esc(p.sex)}<br><small style="color:var(--muted)">${esc(p.subtitle || dLabel)}</small></td>
        <td>${esc(dLabel)}</td>
        <td style="max-width:240px">${esc(p.pulse72Result.recommendedReferral)}</td>
        <td><span class="meter"><i style="width:${p.pulse72Result.completenessPercent}%"></i></span><span class="tabular">%${p.pulse72Result.completenessPercent}</span></td>
        <td><span class="sub-pill ${p.syncStatus}">${REF_LABELS[p.referralStatus]} · ${SYNC_LABELS[p.syncStatus]}</span></td>
      </tr>`;
    }).join('');

    return `
      <div class="page-head">
        <div>
          <h1>Afet Kronik Hasta Saha Listesi</h1>
          <p class="page-sub">İlk 72 saatte tedavi sürekliliği aciliyetine göre sıralı ${counts.all} kurgusal vaka · deterministik çevrimdışı kural motoru</p>
        </div>
        <button type="button" class="btn primary" id="btnGoNew">＋ Yeni Hasta Değerlendir</button>
      </div>

      <div class="tray">
        <div class="kpi-grid">
          <button type="button" class="kpi ${filterUrgency === 'all' ? 'active' : ''}" data-filter="all">
            <div class="kpi-label">Toplam Saha Vakası</div>
            <div class="kpi-val tabular">${counts.all}</div>
            <div class="kpi-note">Ort. veri tamlığı %${avgComp}</div>
          </button>
          <button type="button" class="kpi ${filterUrgency === 'kirmizi' ? 'active' : ''}" data-filter="kirmizi">
            <div class="kpi-label">KIRMIZI · ≤24 saat</div>
            <div class="kpi-val red tabular">${counts.kirmizi}</div>
            <div class="kpi-note">Acil tedavi sürekliliği</div>
          </button>
          <button type="button" class="kpi ${filterUrgency === 'sari' ? 'active' : ''}" data-filter="sari">
            <div class="kpi-label">SARI · 24–72 saat</div>
            <div class="kpi-val yellow tabular">${counts.sari}</div>
            <div class="kpi-note">Öncelikli temin / sevk</div>
          </button>
          <button type="button" class="kpi ${filterUrgency === 'yesil' ? 'active' : ''}" data-filter="yesil">
            <div class="kpi-label">YEŞİL · 72 s–7 gün</div>
            <div class="kpi-val green tabular">${counts.yesil}</div>
            <div class="kpi-note">Stabil, rutin takip</div>
          </button>
          <button type="button" class="kpi" id="kpiSyncJump">
            <div class="kpi-label">Bekleyen / Çakışma</div>
            <div class="kpi-val tabular">${state.patients.filter((p) => p.syncStatus !== 'synced').length}</div>
            <div class="kpi-note">${state.conflicts.filter((c) => !c.resolved).length} aktif kayıt çakışması</div>
          </button>
        </div>

        <div class="overview-split">
          <div class="panel-card">
            <div class="card-head">
              <h3>Kronik Hastalık Gruplarına Göre Dağılım</h3>
              <span>6 ana grup · aciliyet kırılımı</span>
            </div>
            <div class="dist-bars">${diseaseRows}</div>
            <div class="legend-row">
              <span><i style="background:var(--red)"></i>Kırmızı (≤24 s)</span>
              <span><i style="background:#e6a800"></i>Sarı (24–72 s)</span>
              <span><i style="background:var(--green)"></i>Yeşil (≤7 g)</span>
            </div>
          </div>

          <div class="panel-card">
            <div class="card-head">
              <h3>Öncelikli Kırmızı Vakalar</h3>
              <span>İlk 24 saat aksiyon</span>
            </div>
            <div class="urgent-list">
              ${urgentTop.map((p) => `
                <button type="button" class="urgent-item" data-open="${esc(p.id)}">
                  <div>
                    <b><span class="mono">${esc(p.code)}</span> · ${p.age}${esc(p.sex)}</b>
                    <small>${esc(p.subtitle)}</small>
                  </div>
                  <span class="urg-pill ${p.pulse72Result.urgencyLevel}">${URGENCY[p.pulse72Result.urgencyLevel].short}</span>
                </button>`).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="toolbar">
        <div class="chips">
          ${[
            ['all', `Tümü (${counts.all})`],
            ['kirmizi', `Kırmızı (${counts.kirmizi})`],
            ['sari', `Sarı (${counts.sari})`],
            ['yesil', `Yeşil (${counts.yesil})`],
            ...(counts.acilTriyaj ? [['acilTriyaj', `Acil Triyaj (${counts.acilTriyaj})`]] : []),
          ].map(([k, lbl]) => `<button type="button" class="chip ${filterUrgency === k ? 'active' : ''}" data-filter="${k}">${lbl}</button>`).join('')}
        </div>
        <input type="search" class="search-input" id="searchInput" value="${esc(searchQuery)}" placeholder="Kod, hastalık, bileklik veya sevk ara…" />
      </div>

      <div class="table-wrap">
        <table class="pt-table">
          <thead>
            <tr>
              <th>Pulse72 Sınıfı</th>
              <th>Hasta &amp; Özet</th>
              <th>Hastalık Grubu</th>
              <th>Önerilen Sevk / Birim</th>
              <th>10-Alan Tamlığı</th>
              <th>Durum</th>
            </tr>
          </thead>
          <tbody>${rows || '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:24px">Eşleşen hasta kaydı bulunamadı.</td></tr>'}</tbody>
        </table>
      </div>`;
  }

  function renderCalculatorView() {
    const evalInput = {
      code: draft.code,
      age: Number(draft.age) || 0,
      sex: draft.sex,
      location: draft.location,
      isAcuteInstability: draft.isAcuteInstability,
      instabilityFindings: draft.instabilityText.trim() ? [draft.instabilityText.trim()] : [],
      diseases: draft.diseases,
      medications: draft.medName.trim() ? [{ name: draft.medName.trim(), schedule: 'Günlük', lastDoseText: draft.lastDoseText.trim() }] : [],
      assessment: draft.assessment,
      modifiers: draft.modifiers,
      symptoms: [],
    };
    const res = evaluatePulse72(evalInput);
    const u = URGENCY[res.urgencyLevel];

    return `
      <div class="page-head">
        <div>
          <h1>Pulse72 Canlı Karar Motoru</h1>
          <p class="page-sub">Adım 0 güvenlik kapısı, 6 kronik hastalık algoritması, değiştirici yükseltmesi ve 10 alan tamlık skoru</p>
        </div>
      </div>

      <div class="calc-grid">
        <div class="form-section">
          <div class="form-row">
            <div class="field"><label>Hasta Kodu</label><input id="fCode" value="${esc(draft.code)}" /></div>
            <div class="field"><label>Yaş</label><input id="fAge" type="number" min="1" max="110" value="${draft.age}" /></div>
            <div class="field"><label>Cinsiyet</label><select id="fSex"><option value="K" ${draft.sex === 'K' ? 'selected' : ''}>Kadın (K)</option><option value="E" ${draft.sex === 'E' ? 'selected' : ''}>Erkek (E)</option></select></div>
          </div>

          <div>
            <label style="display:block;font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px">Adım 0 · Ön Güvenlik Kapısı</label>
            <label class="toggle-chip warn">
              <input type="checkbox" id="fInstability" ${draft.isAcuteInstability ? 'checked' : ''} />
              Akut vital / klinik instabilite mevcut (Standart acil triyaja yönlendir)
            </label>
          </div>

          <div>
            <label style="display:block;font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px">Kronik Hastalık Grupları</label>
            <div class="check-grid">
              ${Object.values(DISEASES).map((d) => `
                <label class="toggle-chip">
                  <input type="checkbox" data-dis="${d.id}" ${draft.diseases.includes(d.id) ? 'checked' : ''} />
                  ${d.label}
                </label>`).join('')}
            </div>
          </div>

          <div class="form-row">
            <div class="field"><label>Temel İlaç</label><input id="fMed" value="${esc(draft.medName)}" /></div>
            <div class="field"><label>Son Doz</label><input id="fLastDose" value="${esc(draft.lastDoseText)}" /></div>
            <div class="field"><label>Kalan İlaç (Gün)</label><input id="fDays" type="number" min="0" max="30" value="${draft.assessment.remainingMedicationDays ?? 0}" /></div>
          </div>

          <div>
            <label style="display:block;font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px">Tedavi Sürekliliği &amp; Erişim Durumu</label>
            <div class="check-grid">
              <label class="toggle-chip"><input type="checkbox" data-ass="hasEnoughMedication" ${draft.assessment.hasEnoughMedication ? 'checked' : ''} /> Yeterli ilaç elde</label>
              <label class="toggle-chip"><input type="checkbox" data-ass="hasMedicationAccess" ${draft.assessment.hasMedicationAccess ? 'checked' : ''} /> İlaç erişimi var</label>
              <label class="toggle-chip"><input type="checkbox" data-ass="isInsulinDependent" ${draft.assessment.isInsulinDependent ? 'checked' : ''} /> İnsüline bağımlı</label>
              <label class="toggle-chip"><input type="checkbox" data-ass="needsColdChain" ${draft.assessment.needsColdChain ? 'checked' : ''} /> Soğuk zincir gerekir</label>
              <label class="toggle-chip"><input type="checkbox" data-ass="hasColdChainAccess" ${draft.assessment.hasColdChainAccess ? 'checked' : ''} /> Soğuk zincir mevcut</label>
              <label class="toggle-chip"><input type="checkbox" data-ass="usesOxygenOrNiv" ${draft.assessment.usesOxygenOrNiv ? 'checked' : ''} /> O₂ / NIV bağımlı</label>
              <label class="toggle-chip"><input type="checkbox" data-ass="hasPowerOrDeviceAccess" ${draft.assessment.hasPowerOrDeviceAccess ? 'checked' : ''} /> Enerji/cihaz erişimi var</label>
              <label class="toggle-chip"><input type="checkbox" data-ass="antiepilepticStopped" ${draft.assessment.antiepilepticStopped ? 'checked' : ''} /> Antiepileptik kesildi</label>
              <label class="toggle-chip"><input type="checkbox" data-ass="hasDialysisCenterAccess" ${draft.assessment.hasDialysisCenterAccess ? 'checked' : ''} /> Diyaliz merkezine erişim var</label>
            </div>
          </div>

          ${draft.diseases.includes('diyaliz') ? `
            <div class="form-row">
              <div class="field"><label>Son Diyalizden Geçen Süre (saat)</label><input id="fDialHours" type="number" min="0" max="240" value="${draft.assessment.hoursSinceLastDialysis ?? 78}" /></div>
            </div>` : ''}

          <div>
            <label style="display:block;font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px">Adım 5 · Sınıf Yükselten Değiştiriciler (≥2 faktör → +1 sınıf)</label>
            <div class="check-grid">
              ${Object.entries(MODIFIERS).map(([k, lbl]) => `
                <label class="toggle-chip">
                  <input type="checkbox" data-mod="${k}" ${draft.modifiers.includes(k) ? 'checked' : ''} />
                  ${lbl}
                </label>`).join('')}
            </div>
          </div>

          <div class="action-row">
            <button type="button" class="btn primary" id="btnSaveCase">Saha Listesine Kaydet</button>
          </div>
        </div>

        <div class="form-section">
          <div class="hero-banner ${u.id}">
            <span class="urg-pill ${u.id}">${u.label} · ${u.window}</span>
            <h2>${esc(res.summaryHeadline)}</h2>
            <p>Yeniden değerlendirme: <b>${esc(res.reassessmentWindow)}</b> · Veri tamlığı: <b>%${res.completenessPercent}</b></p>
          </div>
          <div class="detail-block">
            <h4>Madde Madde Klinik Gerekçe</h4>
            <ul>${res.rationaleBullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
          </div>
          <div class="detail-block">
            <h4>Önerilen Sevk / Temin Yolu</h4>
            <p style="margin:0;font-weight:700;font-size:14px">${esc(res.recommendedReferral)}</p>
          </div>
          ${res.missingFields.length ? `<div class="detail-block"><h4>Eksik Kritik Alanlar</h4><ul>${res.missingFields.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></div>` : ''}
        </div>
      </div>`;
  }

  function renderReferralsView() {
    const all = sortedPatients();
    const awaiting = all.filter((p) => (p.pulse72Result.urgencyLevel === 'kirmizi' || p.pulse72Result.urgencyLevel === 'acilTriyaj') && p.referralStatus === 'none');
    const active = all.filter((p) => p.referralStatus !== 'none');

    const card = (p, actLabel, nextStatus) => `
      <div class="ref-card">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span class="urg-pill ${p.pulse72Result.urgencyLevel}">${URGENCY[p.pulse72Result.urgencyLevel].label}</span>
            <b class="mono">${esc(p.code)}</b> · ${p.age}${esc(p.sex)}
            <span class="sub-pill">${REF_LABELS[p.referralStatus]}</span>
          </div>
          <div style="font-size:13px;margin-top:5px">${esc(p.subtitle)}</div>
          <div style="font-size:12px;color:var(--muted);margin-top:2px">Hedef: ${esc(p.pulse72Result.recommendedReferral)}</div>
        </div>
        <div class="action-row">
          <button type="button" class="btn" data-open="${esc(p.id)}">Detay</button>
          ${actLabel ? `<button type="button" class="btn primary" data-ref-id="${esc(p.id)}" data-ref-next="${nextStatus}">${actLabel}</button>` : ''}
        </div>
      </div>`;

    return `
      <div class="page-head">
        <div>
          <h1>Sevk Yönetimi</h1>
          <p class="page-sub">${active.length} aktif sevk · ${awaiting.length} kırmızı hasta sevk planlaması bekliyor</p>
        </div>
      </div>
      ${awaiting.length ? `<h3 style="margin:0 0 10px;font-size:14px;color:var(--red)">Öncelikli Sevk Bekleyenler (KIRMIZI ≤24 s)</h3><div class="card-stack" style="margin-bottom:22px">${awaiting.map((p) => card(p, 'Sevk Planla', 'planned')).join('')}</div>` : ''}
      <h3 style="margin:0 0 10px;font-size:14px">Aktif ve Tamamlanan Sevkler</h3>
      <div class="card-stack">
        ${active.map((p) => card(p, p.referralStatus === 'planned' ? 'Yola Çıktı' : p.referralStatus === 'inTransit' ? 'Teslim Edildi' : null, p.referralStatus === 'planned' ? 'inTransit' : 'completed')).join('') || '<p style="color:var(--muted)">Henüz sevk kaydı yok.</p>'}
      </div>`;
  }

  function renderQrView() {
    const all = sortedPatients();
    const cur = all.find((p) => p.id === qrPatientId) || all[0];
    const payload = {
      v: 'p72.1',
      code: cur.code,
      wb: cur.wristbandCode || `PULSE72-BLK-${cur.code.replace(/\D/g, '')}`,
      age: cur.age,
      sex: cur.sex,
      urg: cur.pulse72Result.urgencyLevel,
      dis: cur.diseases,
      ref: cur.pulse72Result.recommendedReferral,
      comp: cur.pulse72Result.completenessPercent,
      pin: cur.activeHandoffCode || '724109',
    };
    const jsonStr = JSON.stringify(payload, null, 2);

    return `
      <div class="page-head">
        <div>
          <h1>QR Bileklik &amp; Çevrimdışı Devir Paketi</h1>
          <p class="page-sub">İnternetsiz sahada 112 ve kabul eden hastane arasında şifreli/kompakt QR &amp; 6 haneli PIN hasta devri</p>
        </div>
      </div>
      <div class="qr-grid">
        <div class="form-section">
          <div class="field">
            <label>Hasta Seçin</label>
            <select id="qrSelect">
              ${all.map((p) => `<option value="${esc(p.id)}" ${p.id === cur.id ? 'selected' : ''}>${esc(p.code)} · ${URGENCY[p.pulse72Result.urgencyLevel].label} · ${esc(p.subtitle)}</option>`).join('')}
            </select>
          </div>
          <div class="qr-box">
            ${makeQrSvg(jsonStr)}
            <div style="text-align:center">
              <div class="mono" style="font-weight:800;font-size:15px">${esc(payload.wb)}</div>
              <div style="font-size:12px;color:#475569;margin-top:2px">${esc(cur.code)} · ${URGENCY[cur.pulse72Result.urgencyLevel].label} · PIN: <b class="mono">${esc(payload.pin)}</b></div>
            </div>
          </div>
        </div>
        <div class="form-section">
          <div class="detail-block" style="border:0;padding:0">
            <h4>Kompakt QR Devir Yükü (${jsonStr.length} bayt)</h4>
            <pre class="code-pre mono">${esc(jsonStr)}</pre>
          </div>
          <div class="action-row">
            <button type="button" class="btn primary" id="btnNewPin">Yeni 6 Haneli PIN Üret</button>
            <button type="button" class="btn" id="btnCopyPayload">JSON Yükünü Kopyala</button>
          </div>
        </div>
      </div>`;
  }

  function renderSyncView() {
    const total = state.patients.length;
    const synced = state.patients.filter((p) => p.syncStatus === 'synced').length;
    const pct = Math.round((synced / Math.max(1, total)) * 100);
    const activeConflicts = state.conflicts.filter((c) => !c.resolved);

    return `
      <div class="page-head">
        <div>
          <h1>Gecikmeli Senkronizasyon &amp; Çakışma Çözümü</h1>
          <p class="page-sub">${state.isOnline ? '4G bağlantısı aktif · TLS şifreli aktarım hazır' : 'Çevrimdışı mod · Kuyruk yerel şifreli bellekte bekliyor'}</p>
        </div>
        <div class="action-row">
          <button type="button" class="btn primary" id="btnSyncNow">↻ Şimdi Eşitle</button>
          <button type="button" class="btn" id="btnResetDemo">Örnek Veriyi Sıfırla</button>
        </div>
      </div>

      <div class="panel-card" style="margin-bottom:16px">
        <div class="card-head">
          <h3>Yerel Kuyruk Durumu</h3>
          <span class="mono">%${pct}</span>
        </div>
        <p style="margin:0 0 10px;font-size:13.5px;color:var(--muted)">${total} kayıttan ${synced} kayıt merkeze eşitlendi · ${total - synced} kayıt yerel kuyrukta</p>
        <div style="height:10px;background:var(--tray);border-radius:999px;overflow:hidden">
          <div style="height:100%;width:${pct}%;background:var(--navy);transition:width 0.3s"></div>
        </div>
      </div>

      ${activeConflicts.length ? activeConflicts.map((c) => `
        <div class="conflict-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <b>Kayıt Çakışması · <span class="mono">${esc(c.patientCode)}</span></b>
            <span class="urg-pill kirmizi">İki ekip farklı güncelleme yaptı</span>
          </div>
          <div class="conflict-cols">
            <div class="conflict-side">
              <div style="font-size:11.5px;color:var(--muted);font-weight:700">YEREL EKİP · ${esc(c.localTeam)}</div>
              <div style="font-weight:700;margin-top:4px">${esc(c.localSummary)}</div>
            </div>
            <div class="conflict-side">
              <div style="font-size:11.5px;color:var(--muted);font-weight:700">UZAK EKİP · ${esc(c.remoteTeam)}</div>
              <div style="font-weight:700;margin-top:4px">${esc(c.remoteSummary)}</div>
            </div>
          </div>
          <div class="action-row">
            <button type="button" class="btn primary" data-resolve="${esc(c.id)}" data-choice="local">Yerel Kaydı Koru (112-T04)</button>
            <button type="button" class="btn" data-resolve="${esc(c.id)}" data-choice="merge">İki Kaydı Birleştir</button>
          </div>
        </div>`).join('') : '<div class="panel-card"><p style="margin:0;color:var(--green);font-weight:700">✓ Aktif kayıt çakışması yok; tüm kayıtlar tutarlı.</p></div>'}`;
  }

  /* ---------- Detail Drawer ---------- */
  function openDrawer(id) {
    selectedId = id;
    const p = state.patients.find((x) => x.id === id);
    const drawer = document.getElementById('detailDrawer');
    const back = document.getElementById('drawerBackdrop');
    if (!p) { drawer.hidden = true; back.hidden = true; return; }
    const r = p.pulse72Result;
    const u = URGENCY[r.urgencyLevel];
    drawer.innerHTML = `
      <div class="drawer-head">
        <div>
          <div class="mono" style="font-size:12.5px;color:var(--muted)">${esc(p.code)} · ${esc(p.location)} · ${esc(p.teamId)}</div>
          <h3 style="margin:4px 0 0;font-size:19px">${esc(p.code)} · ${p.age} ${esc(p.sex)} — ${esc(p.diseases.map((d) => DISEASES[d]?.label).join(' + '))}</h3>
        </div>
        <button type="button" class="icon-btn" id="closeDrawerBtn" aria-label="Kapat">✕</button>
      </div>
      <div class="drawer-body">
        <div class="hero-banner ${u.id}">
          <span class="urg-pill ${u.id}">${u.label} · ${u.window}</span>
          <h2>${esc(r.summaryHeadline)}</h2>
          <p>Yeniden değerlendirme: <b>${esc(r.reassessmentWindow)}</b> · Veri tamlığı: <b>%${r.completenessPercent}</b></p>
        </div>
        <div class="detail-block">
          <h4>Madde Madde Karar Gerekçesi</h4>
          <ul>${r.rationaleBullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
        </div>
        <div class="detail-block">
          <h4>Önerilen Sevk ve İlaçlar</h4>
          <p style="margin:0 0 10px;font-weight:700">${esc(r.recommendedReferral)}</p>
          <ul>${p.medications.map((m) => `<li><b>${esc(m.name)}</b> — ${esc(m.schedule)} (Son doz: ${esc(m.lastDoseText)})</li>`).join('')}</ul>
        </div>
        ${p.teamNote ? `<div class="detail-block"><h4>Saha Ekibi Notu</h4><p style="margin:0;font-size:13.5px">${esc(p.teamNote)}</p></div>` : ''}
        <div class="detail-block">
          <h4>Hızlı Aksiyonlar</h4>
          <div class="action-row">
            <button type="button" class="btn primary" id="drPlanRef">${p.referralStatus === 'none' ? 'Sevk Planla' : p.referralStatus === 'planned' ? 'Yola Çıktı İşaretle' : 'Teslim Edildi'}</button>
            <button type="button" class="btn" id="drOpenQr">QR &amp; Devir Kodu</button>
          </div>
        </div>
      </div>`;
    drawer.hidden = false;
    back.hidden = false;
    document.getElementById('closeDrawerBtn').addEventListener('click', closeDrawer);
    document.getElementById('drPlanRef').addEventListener('click', () => {
      p.referralStatus = p.referralStatus === 'none' ? 'planned' : p.referralStatus === 'planned' ? 'inTransit' : 'completed';
      save();
      openDrawer(p.id);
      render();
    });
    document.getElementById('drOpenQr').addEventListener('click', () => {
      qrPatientId = p.id;
      closeDrawer();
      activeTab = 'qr';
      render();
    });
  }

  function closeDrawer() {
    selectedId = null;
    document.getElementById('detailDrawer').hidden = true;
    document.getElementById('drawerBackdrop').hidden = true;
  }
  document.getElementById('drawerBackdrop').addEventListener('click', closeDrawer);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });

  /* ---------- Main Render ---------- */
  function render() {
    updateNetworkUI();
    updateBadges();
    const titles = {
      list: 'Saha Listesi · Çadır Kent 3',
      new: 'Canlı Karar Motoru',
      referrals: 'Sevk Yönetimi',
      qr: 'QR Bileklik & Devir',
      sync: 'Senkronizasyon',
    };
    document.getElementById('pageTitle').textContent = titles[activeTab];
    const root = document.getElementById('viewRoot');
    if (activeTab === 'list') root.innerHTML = renderListView();
    else if (activeTab === 'new') root.innerHTML = renderCalculatorView();
    else if (activeTab === 'referrals') root.innerHTML = renderReferralsView();
    else if (activeTab === 'qr') root.innerHTML = renderQrView();
    else root.innerHTML = renderSyncView();

    wireViewEvents(root);
  }

  function wireViewEvents(root) {
    root.querySelectorAll('[data-open]').forEach((el) => {
      el.addEventListener('click', () => openDrawer(el.dataset.open));
    });
    root.querySelectorAll('[data-filter]').forEach((el) => {
      el.addEventListener('click', () => { filterUrgency = el.dataset.filter; render(); });
    });
    const kpiSync = root.querySelector('#kpiSyncJump');
    if (kpiSync) kpiSync.addEventListener('click', () => { activeTab = 'sync'; render(); });
    const goNew = root.querySelector('#btnGoNew');
    if (goNew) goNew.addEventListener('click', () => { activeTab = 'new'; render(); });
    const sIn = root.querySelector('#searchInput');
    if (sIn) {
      sIn.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('searchInput');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }

    // Calculator bindings
    if (activeTab === 'new') {
      const bind = (id, fn) => { const el = root.querySelector(id); if (el) el.addEventListener('input', fn); };
      bind('#fCode', (e) => { draft.code = e.target.value; render(); });
      bind('#fAge', (e) => { draft.age = Number(e.target.value) || 0; render(); });
      bind('#fSex', (e) => { draft.sex = e.target.value; render(); });
      bind('#fMed', (e) => { draft.medName = e.target.value; render(); });
      bind('#fLastDose', (e) => { draft.lastDoseText = e.target.value; render(); });
      bind('#fDays', (e) => { draft.assessment.remainingMedicationDays = Number(e.target.value); render(); });
      bind('#fDialHours', (e) => { draft.assessment.hoursSinceLastDialysis = Number(e.target.value); render(); });
      const inst = root.querySelector('#fInstability');
      if (inst) inst.addEventListener('change', (e) => { draft.isAcuteInstability = e.target.checked; render(); });
      root.querySelectorAll('[data-dis]').forEach((cb) => {
        cb.addEventListener('change', () => {
          const d = cb.dataset.dis;
          draft.diseases = cb.checked ? [...new Set([...draft.diseases, d])] : draft.diseases.filter((x) => x !== d);
          render();
        });
      });
      root.querySelectorAll('[data-ass]').forEach((cb) => {
        cb.addEventListener('change', () => { draft.assessment[cb.dataset.ass] = cb.checked; render(); });
      });
      root.querySelectorAll('[data-mod]').forEach((cb) => {
        cb.addEventListener('change', () => {
          const m = cb.dataset.mod;
          draft.modifiers = cb.checked ? [...new Set([...draft.modifiers, m])] : draft.modifiers.filter((x) => x !== m);
          render();
        });
      });
      const saveBtn = root.querySelector('#btnSaveCase');
      if (saveBtn) saveBtn.addEventListener('click', () => {
        const meds = draft.medName.trim() ? [{ name: draft.medName.trim(), schedule: 'Günlük', lastDoseText: draft.lastDoseText.trim() }] : [];
        const input = {
          code: draft.code.trim() || `H-0${state.patients.length + 1}`,
          age: Number(draft.age) || 50,
          sex: draft.sex,
          location: draft.location,
          teamId: '112-T04',
          isAcuteInstability: draft.isAcuteInstability,
          instabilityFindings: [],
          diseases: [...draft.diseases],
          medications: meds,
          assessment: { ...draft.assessment },
          modifiers: [...draft.modifiers],
          symptoms: [],
          subtitle: `${draft.diseases.map((d) => DISEASES[d]?.label).join(' + ') || 'Genel'} · canlı değerlendirme`,
          teamNote: 'Web karar motoru ile kaydedildi.',
          syncStatus: 'localOnly',
          referralStatus: 'none',
        };
        input.pulse72Result = evaluatePulse72(input);
        input.id = 'web_' + Date.now();
        input.updatedAt = Date.now();
        state.patients.unshift(input);
        draft.code = `H-0${state.patients.length + 2}`;
        save();
        activeTab = 'list';
        render();
        openDrawer(input.id);
      });
    }

    // Referrals bindings
    root.querySelectorAll('[data-ref-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = state.patients.find((x) => x.id === btn.dataset.refId);
        if (p) { p.referralStatus = btn.dataset.refNext; save(); render(); }
      });
    });

    // QR bindings
    const qrSel = root.querySelector('#qrSelect');
    if (qrSel) qrSel.addEventListener('change', (e) => { qrPatientId = e.target.value; render(); });
    const pinBtn = root.querySelector('#btnNewPin');
    if (pinBtn) pinBtn.addEventListener('click', () => {
      const p = state.patients.find((x) => x.id === qrPatientId);
      if (p) { p.activeHandoffCode = String(100000 + Math.floor(Math.random() * 900000)); save(); render(); }
    });
    const copyBtn = root.querySelector('#btnCopyPayload');
    if (copyBtn) copyBtn.addEventListener('click', () => {
      const pre = root.querySelector('.code-pre');
      if (pre && navigator.clipboard) navigator.clipboard.writeText(pre.textContent || '');
      copyBtn.textContent = '✓ Kopyalandı';
      setTimeout(() => { copyBtn.textContent = 'JSON Yükünü Kopyala'; }, 1500);
    });

    // Sync bindings
    const syncBtn = root.querySelector('#btnSyncNow');
    if (syncBtn) syncBtn.addEventListener('click', () => {
      state.isOnline = true;
      state.patients.forEach((p) => { if (p.syncStatus === 'localOnly') p.syncStatus = 'synced'; });
      state.lastSyncAt = Date.now();
      save();
      render();
    });
    const resetBtn = root.querySelector('#btnResetDemo');
    if (resetBtn) resetBtn.addEventListener('click', () => {
      state = buildSeedState();
      save();
      render();
    });
    root.querySelectorAll('[data-resolve]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = state.conflicts.find((x) => x.id === btn.dataset.resolve);
        if (c) {
          c.resolved = true;
          const p = state.patients.find((x) => x.code === c.patientCode);
          if (p) p.syncStatus = 'synced';
          save();
          render();
        }
      });
    });
  }

  render();
})();
