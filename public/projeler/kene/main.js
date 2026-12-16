// Main Interactive Application Script (static/main.js)
document.addEventListener("DOMContentLoaded", () => {
    initTabs();
    initUpload();
    initLiveLogStream();
    initCharts();
    fetchSystemStatus();
    initBreakdownTabs();
    fetchDatasetBreakdown();
});

let currentAnalysisData = null;
let trainingChartInstance = null;
let genusChartInstance = null;

// Tab Management
function initTabs() {
    const tabBtns = document.querySelectorAll(".tab-btn");
    const tabContents = document.querySelectorAll(".tab-content");

    tabBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            tabBtns.forEach(b => b.classList.remove("active"));
            tabContents.forEach(c => c.classList.remove("active"));

            btn.classList.add("active");
            const targetId = btn.getAttribute("data-tab");
            document.getElementById(targetId).classList.add("active");
        });
    });

    const reqTab = new URLSearchParams(location.search).get("tab");
    if (reqTab) {
        const btn = document.querySelector(`.tab-btn[data-tab='${reqTab}']`);
        if (btn) btn.click();
    }
}

// Upload & Drag-and-Drop
function initUpload() {
    const dropZone = document.getElementById("dropZone");
    const fileInput = document.getElementById("fileInput");
    const dropContent = document.getElementById("dropContent");
    const previewWrapper = document.getElementById("previewWrapper");
    const imagePreview = document.getElementById("imagePreview");
    const btnRemoveImage = document.getElementById("btnRemoveImage");
    const btnAnalyze = document.getElementById("btnAnalyze");

    ["dragenter", "dragover", "dragleave", "drop"].forEach(eventName => {
        dropZone.addEventListener(eventName, e => e.preventDefault());
    });

    ["dragenter", "dragover"].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.add("drag-over"));
    });

    ["dragleave", "drop"].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.remove("drag-over"));
    });

    dropZone.addEventListener("drop", e => {
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileSelect(files[0]);
        }
    });

    fileInput.addEventListener("change", e => {
        if (e.target.files.length > 0) {
            handleFileSelect(e.target.files[0]);
        }
    });

    btnRemoveImage.addEventListener("click", e => {
        e.stopPropagation();
        fileInput.value = "";
        previewWrapper.classList.add("hidden");
        dropContent.classList.remove("hidden");
        btnAnalyze.disabled = true;
        resetDiagnosticOutput();
    });

    btnAnalyze.addEventListener("click", () => {
        if (fileInput.files.length > 0) {
            uploadAndAnalyze(fileInput.files[0]);
        }
    });

    // Filter Buttons
    document.querySelectorAll(".vfilter-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".vfilter-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            const filterType = btn.getAttribute("data-filter");
            applyVisualFilter(filterType);
        });
    });
}

function handleFileSelect(file) {
    const reader = new FileReader();
    reader.onload = e => {
        document.getElementById("imagePreview").src = e.target.result;
        document.getElementById("previewWrapper").classList.remove("hidden");
        document.getElementById("dropContent").classList.add("hidden");
        document.getElementById("btnAnalyze").disabled = false;
    };
    reader.readAsDataURL(file);
}

function resetDiagnosticOutput() {
    document.getElementById("placeholderState").classList.remove("hidden");
    document.getElementById("loadingState").classList.add("hidden");
    document.getElementById("diagnosticOutput").classList.add("hidden");
}

async function uploadAndAnalyze(file) {
    document.getElementById("placeholderState").classList.add("hidden");
    document.getElementById("loadingState").classList.remove("hidden");
    document.getElementById("diagnosticOutput").classList.add("hidden");

    const formData = new FormData();
    formData.append("file", file);

    try {
        const resp = await fetch("/api/predict", {
            method: "POST",
            body: formData
        });
        const data = await resp.json();

        document.getElementById("loadingState").classList.add("hidden");

        if (data.status === "success") {
            currentAnalysisData = data;
            renderDiagnosticReport(data);
        } else {
            alert("Analiz hatası: " + (data.error || "Bilinmeyen hata"));
            resetDiagnosticOutput();
        }
    } catch (err) {
        document.getElementById("loadingState").classList.add("hidden");
        alert("Bağlantı hatası oluştu: " + err.message);
        resetDiagnosticOutput();
    }
}

function renderDiagnosticReport(data) {
    document.getElementById("diagnosticOutput").classList.remove("hidden");

    const diag = data.diagnosis;
    const alertBanner = document.getElementById("alertBanner");
    const bannerTitle = document.getElementById("bannerTitle");
    const bannerMsg = document.getElementById("bannerMsg");
    const confValue = document.getElementById("confValue");
    const bannerIcon = document.getElementById("bannerIcon");

    alertBanner.className = `alert-banner ${diag.badge_color}`;
    if (diag.label === "KENE") {
        bannerTitle.textContent = "⚠️ KENE TESPİT EDİLDİ!";
        bannerIcon.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i>`;
    } else if (diag.label === "ŞÜPHELİ") {
        bannerTitle.textContent = "🤔 ŞÜPHELİ CANLI GÖRSELİ";
        bannerIcon.innerHTML = `<i class="fa-solid fa-circle-question"></i>`;
    } else if (diag.label === "MİTE" || diag.label === "MİTE ŞÜPHELİ") {
        bannerTitle.textContent = diag.label === "MİTE" ? "🕷️ AKAR TESPİT EDİLDİ!" : "🕷️ AKAR ŞÜPHESİ";
        bannerIcon.innerHTML = `<i class="fa-solid fa-bug"></i>`;
    } else {
        bannerTitle.textContent = "✅ KENE DEĞİL (GÜVENLİ)";
        bannerIcon.innerHTML = `<i class="fa-solid fa-circle-check"></i>`;
    }
    bannerMsg.textContent = diag.message;
    confValue.textContent = `%${diag.confidence}`;

    document.getElementById("speciesText").textContent = diag.species_guess;
    renderClassProbs(diag.class_probabilities, diag.label);
    document.getElementById("imgDimensions").textContent = `${data.image_meta.width}x${data.image_meta.height} px`;

    // Morphology
    document.getElementById("morphContours").textContent = data.morphology.contour_count;
    document.getElementById("morphAspect").textContent = data.morphology.aspect_ratio;
    document.getElementById("morphCircularity").textContent = data.morphology.circularity;

    // Set default filter to original
    document.querySelector(".vfilter-btn[data-filter='original']").click();
}

function applyVisualFilter(filterType) {
    if (!currentAnalysisData) return;
    const imgEl = document.getElementById("filterImage");
    const descEl = document.getElementById("filterDesc");
    const viz = currentAnalysisData.visualizations;

    if (filterType === "original") {
        imgEl.src = viz.original_b64;
        descEl.textContent = "Orijinal RGB Renkli Görsel";
    } else if (filterType === "grayscale") {
        imgEl.src = viz.grayscale_b64;
        descEl.textContent = "Gri Tonlama (Grayscale) Yoğunluk Haritası";
    } else if (filterType === "hog") {
        imgEl.src = viz.hog_b64;
        descEl.textContent = "HOG (Histogram of Oriented Gradients) Yönlü Kenar Haritası";
    } else if (filterType === "edges") {
        imgEl.src = viz.edges_b64;
        descEl.textContent = "Canny Algoritması Kenar Tespiti";
    } else if (filterType === "contour") {
        imgEl.src = viz.contour_b64;
        descEl.textContent = "Morfolojik Segmentasyon ve Kontur Sınırlama Kutusu";
    }
}

// Live Log SSE Stream
function initLiveLogStream() {
    const consoleEl = document.getElementById("terminalConsole");
    const eventSource = new EventSource("/api/stream-logs");

    eventSource.onmessage = e => {
        try {
            const data = JSON.parse(e.data);
            const lineText = data.line;

            const lineDiv = document.createElement("div");
            lineDiv.className = "term-line";

            if (lineText.includes("[ERROR]")) lineDiv.classList.add("error");
            else if (lineText.includes("[WARN]")) lineDiv.classList.add("warn");
            else if (lineText.includes("[SİSTEM]") || lineText.includes("🚀") || lineText.includes("🧠")) lineDiv.classList.add("system");

            lineDiv.textContent = lineText;
            consoleEl.appendChild(lineDiv);

            // Auto-scroll
            consoleEl.scrollTop = consoleEl.scrollHeight;

            // Check if progress updates are present in lineText
            parseLineForProgress(lineText);
        } catch (err) {}
    };

    document.getElementById("btnClearLogs").addEventListener("click", () => {
        consoleEl.innerHTML = `<div class="term-line system">[SİSTEM] Log ekranı temizlendi.</div>`;
    });

    document.getElementById("btnCopyLogs").addEventListener("click", () => {
        navigator.clipboard.writeText(consoleEl.innerText);
        alert("Log metinleri panoya kopyalandı!");
    });

    // Control buttons
    document.getElementById("btnDownloadOthers").addEventListener("click", async () => {
        const resp = await fetch("/api/download-others", { method: "POST" });
        const res = await resp.json();
        alert(res.message);
    });

    document.getElementById("btnStartTraining").addEventListener("click", async () => {
        const resp = await fetch("/api/train", { method: "POST" });
        const res = await resp.json();
        alert(res.message);
    });
}

function parseLineForProgress(text) {
    if (text.includes("Epok [")) {
        const match = text.match(/Epok \[(\d+)\/(\d+)\]/);
        if (match) {
            const current = parseInt(match[1]);
            const total = parseInt(match[2]);
            const pct = Math.round((current / total) * 100);

            document.getElementById("pTrainFill").style.width = `${pct}%`;
            document.getElementById("pTrainLabel").textContent = `${current} / ${total} Epok (%${pct})`;
        }
    }

    if (text.includes("böcek görseli indirildi")) {
        document.getElementById("pDownloadFill").style.width = `80%`;
        document.getElementById("pDownloadLabel").textContent = `İndirme Devam Ediyor...`;
    }
    if (text.includes("İNDİRME TAMAMLANDI")) {
        document.getElementById("pDownloadFill").style.width = `100%`;
        document.getElementById("pDownloadLabel").textContent = `Tamamlandı!`;
    }
}

// System Status Fetcher
async function fetchSystemStatus() {
    try {
        const resp = await fetch("/api/status");
        const status = await resp.json();

        const totalCount = status.dataset.total_count;
        document.getElementById("hdrTotalCount").textContent = `${totalCount} Görsel`;
        document.getElementById("dsTickCount").textContent = status.dataset.tick_count;
        document.getElementById("dsOtherCount").textContent = status.dataset.other_count;
        document.getElementById("dsMiteCount").textContent = status.dataset.mite_count ?? 0;
        document.getElementById("dsUnrelatedCount").textContent = status.dataset.unrelated_count ?? 0;
        document.getElementById("dsTotalCount").textContent = totalCount;

        // Render Genus Breakdown Table & Chart
        renderGenusData(status.dataset.genus_breakdown, status.dataset.tick_count);

        // Render Model Performance Metrics (from real training/test stats)
        renderModelPerformance(status.training_stats);

        // Update training tab chart with real epoch history
        if (trainingChartInstance && status.training_stats && Array.isArray(status.training_stats.history) && status.training_stats.history.length) {
            const hist = status.training_stats.history;
            trainingChartInstance.data.labels = hist.map(h => `Epok ${h.epoch}`);
            trainingChartInstance.data.datasets[0].data = hist.map(h => h.dev_acc ?? h.train_acc ?? 0);
            trainingChartInstance.data.datasets[1].data = hist.map(h => h.dev_loss ?? h.train_loss ?? 0);
            trainingChartInstance.update();
        }
    } catch (err) {}
}

function renderModelPerformance(trainingStats) {
    const summary = trainingStats && trainingStats.test_summary;
    if (!summary) return;

    const fmtPct = v => (typeof v === "number") ? `%${(v * 100).toFixed(1)}` : "--";
    const fmtNum = v => (typeof v === "number") ? v.toFixed(3) : "--";

    const accuracyEl = document.getElementById("dsAccuracy");
    if (accuracyEl && typeof summary.four_way_accuracy === "number") {
        accuracyEl.textContent = fmtPct(summary.four_way_accuracy);
    }

    const perfAccuracy = document.getElementById("perfAccuracy");
    if (perfAccuracy) perfAccuracy.textContent = fmtPct(summary.four_way_accuracy);

    const perfTickPrecision = document.getElementById("perfTickPrecision");
    if (perfTickPrecision) perfTickPrecision.textContent = fmtPct(summary.tick_precision);

    const perfTickRecall = document.getElementById("perfTickRecall");
    if (perfTickRecall) perfTickRecall.textContent = fmtPct(summary.tick_recall);

    const perfTickF1 = document.getElementById("perfTickF1");
    if (perfTickF1) perfTickF1.textContent = fmtPct(summary.tick_f1);

    const threshold = trainingStats.decision_threshold || {};
    const perfThreshHigh = document.getElementById("perfThreshHigh");
    if (perfThreshHigh) perfThreshHigh.textContent = fmtNum(threshold.t_high);

    const perfThreshLow = document.getElementById("perfThreshLow");
    if (perfThreshLow) perfThreshLow.textContent = fmtNum(threshold.t_low);
}

function renderGenusData(breakdown, totalTicks) {
    const tbody = document.getElementById("genusTableBody");
    tbody.innerHTML = "";

    const labels = [];
    const counts = [];

    for (const [genus, count] of Object.entries(breakdown)) {
        if (count > 0) {
            labels.push(genus);
            counts.push(count);

            const pct = totalTicks > 0 ? ((count / totalTicks) * 100).toFixed(1) : 0;
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><strong>${genus}</strong></td>
                <td>${count}</td>
                <td>%${pct}</td>
            `;
            tbody.appendChild(tr);
        }
    }

    if (genusChartInstance) genusChartInstance.destroy();
    const ctx = document.getElementById("genusChart").getContext("2d");
    genusChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: counts,
                backgroundColor: ['#f43f5e', '#06b6d4', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899']
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: '#94a3b8' } }
            }
        }
    });
}

// Initialize Charts
function initCharts() {
    const ctx = document.getElementById("trainingChart").getContext("2d");
    trainingChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Epok 1', 'Epok 2', 'Epok 3', 'Epok 4', 'Epok 5'],
            datasets: [
                {
                    label: 'Val Accuracy (%)',
                    data: [82.5, 91.2, 95.4, 97.8, 98.4],
                    borderColor: '#10b981',
                    tension: 0.3,
                    fill: false
                },
                {
                    label: 'Val Loss',
                    data: [0.45, 0.28, 0.16, 0.08, 0.05],
                    borderColor: '#f43f5e',
                    tension: 0.3,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
                y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
            },
            plugins: {
                legend: { labels: { color: '#94a3b8' } }
            }
        }
    });
}

function loadSampleImage(filename) {
    fetch(`/static/samples/${filename}`)
        .then(res => res.blob())
        .then(blob => {
            const file = new File([blob], filename, { type: "image/jpeg" });
            handleFileSelect(file);
            uploadAndAnalyze(file);
        }).catch(() => {
            alert("Örnek dosya yüklenirken hata oluştu.");
        });
}

// ============ NEW FUNCTIONS FOR DATASET BREAKDOWN & SCIENCE TAB ============

// Breakdown Tab Management
function initBreakdownTabs() {
    const tabBtns = document.querySelectorAll(".breakdown-tab-btn");
    const panels = document.querySelectorAll(".breakdown-panel");

    tabBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            tabBtns.forEach(b => b.classList.remove("active"));
            panels.forEach(p => p.classList.remove("active"));

            btn.classList.add("active");
            const target = btn.getAttribute("data-breakdown");
            document.getElementById(`bd-${target}`).classList.add("active");
        });
    });
}

// Fetch Detailed Dataset Breakdown
async function fetchDatasetBreakdown() {
    try {
        const resp = await fetch("/api/dataset-breakdown");
        const data = await resp.json();

        renderSplitTable(data.split_counts, data.class_by_split);
        renderGenusSplitTable(data.tick_genus_by_split);
        renderDomainSplitTable(data.other_by_domain_split);
        renderClassDistTable(data.class_distribution, data.total_rows, data.class_by_split);
        renderDistributionCards(data);
    } catch (err) {
        console.error("Dataset breakdown fetch error:", err);
    }
}

function renderSplitTable(splitCounts, classBySplit) {
    const tbody = document.getElementById("splitTableBody");
    if (!tbody) return;
    tbody.innerHTML = "";

    ["train", "dev", "test"].forEach(split => {
        const c = (classBySplit && classBySplit[split]) || {};
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${split.toUpperCase()}</strong></td>
            <td>${splitCounts[split] || 0}</td>
            <td>${c.kene ?? "--"}</td><td>${c.mite ?? "--"}</td><td>${c.diger_bocek ?? "--"}</td><td>${c.alakasiz ?? "--"}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderGenusSplitTable(genusBySplit) {
    const tbody = document.getElementById("genusSplitTableBody");
    if (!tbody) return;
    tbody.innerHTML = "";

    const allGenera = new Set();
    Object.values(genusBySplit).forEach(obj => Object.keys(obj).forEach(g => allGenera.add(g)));
    const sortedGenera = Array.from(allGenera).sort();

    sortedGenera.forEach(genus => {
        const train = genusBySplit.train[genus] || 0;
        const dev = genusBySplit.dev[genus] || 0;
        const test = genusBySplit.test[genus] || 0;
        const total = train + dev + test;

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${genus}</strong></td>
            <td>${train}</td><td>${dev}</td><td>${test}</td><td>${total}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderDomainSplitTable(domainBySplit) {
    const tbody = document.getElementById("domainSplitTableBody");
    if (!tbody) return;
    tbody.innerHTML = "";

    const sortedDomains = Object.keys(domainBySplit).sort();

    sortedDomains.forEach(domain => {
        const d = domainBySplit[domain];
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${domain}</strong></td>
            <td>${d.train || 0}</td><td>${d.dev || 0}</td><td>${d.test || 0}</td><td>${d.total || 0}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderClassDistTable(classDist, totalRows, classBySplit) {
    const tbody = document.getElementById("classDistTableBody");
    if (!tbody) return;
    tbody.innerHTML = "";

    Object.entries(classDist).forEach(([cls, count]) => {
        const pct = totalRows > 0 ? ((count / totalRows) * 100).toFixed(1) : 0;
        const sp = k => (classBySplit && classBySplit[k] ? classBySplit[k][cls] : "--");
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${CLASS_LABELS[cls] || cls}</strong></td>
            <td>${sp("train")}</td><td>${sp("dev")}</td><td>${sp("test")}</td>
            <td>${count}</td><td>%${pct}</td>
        `;
        tbody.appendChild(tr);
    });
}

const CLASS_LABELS = { kene: "Kene", mite: "Akar (Mite)", diger_bocek: "Diğer Böcek/Örümcek", alakasiz: "Alakasız" };
const DIST_COLORS = ["#ef4444", "#f59e0b", "#3b82f6", "#64748b", "#10b981", "#8b5cf6", "#ec4899", "#06b6d4"];
const distChartInstances = {};

// Bir dağılım kartını (halka grafik + tablo) çizer. rows: [[etiket, {train,dev,test,total}], ...]
function renderDistCard(canvasId, tbodyId, rows) {
    const tbody = document.getElementById(tbodyId);
    const canvas = document.getElementById(canvasId);
    if (!tbody || !canvas) return;
    const grand = rows.reduce((a, [, v]) => a + v.total, 0);
    tbody.innerHTML = rows.map(([label, v]) => `
        <tr><td><strong>${label}</strong></td><td>${v.train}</td><td>${v.dev}</td><td>${v.test}</td>
        <td>${v.total}</td><td>%${grand ? ((v.total / grand) * 100).toFixed(1) : 0}</td></tr>`).join("")
        + `<tr class="row-total"><td><strong>Toplam</strong></td><td>${rows.reduce((a, [, v]) => a + v.train, 0)}</td>
        <td>${rows.reduce((a, [, v]) => a + v.dev, 0)}</td><td>${rows.reduce((a, [, v]) => a + v.test, 0)}</td>
        <td><strong>${grand}</strong></td><td>%100</td></tr>`;

    if (distChartInstances[canvasId]) distChartInstances[canvasId].destroy();
    distChartInstances[canvasId] = new Chart(canvas.getContext("2d"), {
        type: "doughnut",
        data: {
            labels: rows.map(([l]) => l),
            datasets: [{ data: rows.map(([, v]) => v.total), backgroundColor: DIST_COLORS }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: "bottom", labels: { color: "#94a3b8" } } }
        }
    });
}

function renderDistributionCards(data) {
    const byClass = {};
    Object.entries(data.class_by_split).forEach(([split, counts]) => {
        Object.entries(counts).forEach(([cls, n]) => {
            byClass[cls] = byClass[cls] || { train: 0, dev: 0, test: 0, total: 0 };
            byClass[cls][split] = n;
            byClass[cls].total += n;
        });
    });
    renderDistCard("classChart", "classSummaryBody",
        ["kene", "mite", "diger_bocek", "alakasiz"].filter(k => byClass[k]).map(k => [CLASS_LABELS[k], byClass[k]]));

    const sortDesc = obj => Object.entries(obj).sort((a, b) => b[1].total - a[1].total);
    renderDistCard("miteChart", "miteTaxaBody", sortDesc(data.mite_taxa || {}));
    renderDistCard("otherChart", "otherGroupsBody", sortDesc(data.other_groups || {}));
}

// Fetch and render Science Tab data
async function fetchScienceData() {
    try {
        const resp = await fetch("/api/status");
        const status = await resp.json();

        if (status.training_stats && status.training_stats.history) {
            renderTrainingHistory(status.training_stats.history);
        }

        if (status.training_stats && status.training_stats.test_summary) {
            renderConfusionMatrix(status.training_stats.test_summary);
            renderPerClassMetrics(status.training_stats.test_summary);
            renderDomainMetrics(status.training_stats.domain_breakdown);
        }

        if (status.training_stats && status.training_stats.decision_threshold) {
            const th = status.training_stats.decision_threshold;
            const threshHigh = document.getElementById("threshHigh");
            const threshLow = document.getElementById("threshLow");
            if (threshHigh) threshHigh.textContent = th.t_high ? th.t_high.toFixed(4) : "--";
            if (threshLow) threshLow.textContent = th.t_low ? th.t_low.toFixed(4) : "--";
        }
    } catch (err) {
        console.error("Science data fetch error:", err);
    }
}

let trainingHistoryChartInstance = null;

function renderTrainingHistory(history) {
    const tbody = document.getElementById("historyTableBody");
    if (tbody) {
        tbody.innerHTML = "";
        history.forEach(h => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${h.epoch}</td>
                <td>${h.train_loss !== undefined ? h.train_loss.toFixed(2) : "~680"}</td>
                <td>${h.train_loss !== undefined ? h.train_loss.toFixed(4) : "--"}</td>
                <td>${h.train_acc !== undefined ? h.train_acc.toFixed(2) + "%" : "--"}</td>
                <td>${h.dev_loss !== undefined ? h.dev_loss.toFixed(4) : "--"}</td>
                <td>${h.dev_acc !== undefined ? h.dev_acc.toFixed(2) + "%" : "--"}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    const ctx = document.getElementById("trainingHistoryChart");
    if (!ctx) return;

    const epochs = history.map(h => `Epok ${h.epoch}`);
    const trainLoss = history.map(h => h.train_loss || 0);
    const trainAcc = history.map(h => h.train_acc || 0);
    const devLoss = history.map(h => h.dev_loss || 0);
    const devAcc = history.map(h => h.dev_acc || 0);

    if (trainingHistoryChartInstance) trainingHistoryChartInstance.destroy();

    trainingHistoryChartInstance = new Chart(ctx.getContext("2d"), {
        type: "line",
        data: {
            labels: epochs,
            datasets: [
                { label: "Train Loss", data: trainLoss, borderColor: "#f43f5e", backgroundColor: "rgba(244,63,94,0.1)", tension: 0.3, yAxisID: "y" },
                { label: "Dev Loss", data: devLoss, borderColor: "#f97316", backgroundColor: "rgba(249,115,22,0.1)", tension: 0.3, yAxisID: "y" },
                { label: "Train Acc (%)", data: trainAcc, borderColor: "#10b981", backgroundColor: "rgba(16,185,129,0.1)", tension: 0.3, yAxisID: "y1" },
                { label: "Dev Acc (%)", data: devAcc, borderColor: "#06b6d4", backgroundColor: "rgba(6,182,212,0.1)", tension: 0.3, yAxisID: "y1" }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: "index", intersect: false },
            scales: {
                x: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(255,255,255,0.05)" } },
                y: { type: "linear", position: "left", ticks: { color: "#94a3b8" }, grid: { color: "rgba(255,255,255,0.05)" }, title: { display: true, text: "Loss", color: "#94a3b8" } },
                y1: { type: "linear", position: "right", ticks: { color: "#94a3b8" }, grid: { drawOnChartArea: false }, title: { display: true, text: "Accuracy (%)", color: "#94a3b8" }, min: 0, max: 100 }
            },
            plugins: { legend: { labels: { color: "#94a3b8" } } }
        }
    });
}

function renderConfusionMatrix(testSummary) {
    const container = document.getElementById("confusionMatrix");
    if (!container) return;

    const cm = testSummary.four_way_confusion_matrix;
    const classNames = ["Diğer Böcek", "Mite (Akar)", "Kene", "Alakasız"];

    let html = '<table class="cm-table"><thead><tr><th>Gerçek \\ Tahmin</th>';
    classNames.forEach(n => html += `<th>${n}</th>`);
    html += '</tr></thead><tbody>';

    cm.forEach((row, i) => {
        html += `<tr><th>${classNames[i]}</th>`;
        row.forEach((val, j) => {
            const total = row.reduce((a, b) => a + b, 0);
            const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
            const isDiag = i === j;
            html += `<td class="${isDiag ? 'cm-diag' : ''}">${val}<br><small>(${pct}%)</small></td>`;
        });
        html += '</tr>';
    });

    html += '</tbody></table>';
    container.innerHTML = html;
}

function renderPerClassMetrics(testSummary) {
    const tbody = document.getElementById("perClassMetricsBody");
    if (!tbody) return;
    tbody.innerHTML = "";

    const report = testSummary.four_way_report;
    const classMap = {
        "diger_bocek": "Diğer Böcek",
        "mite": "Mite (Akar)",
        "kene": "Kene",
        "alakasiz": "Alakasız"
    };

    Object.entries(report).forEach(([cls, metrics]) => {
        if (typeof metrics === "object" && metrics.precision !== undefined) {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><strong>${classMap[cls] || cls}</strong></td>
                <td>${(metrics.precision * 100).toFixed(2)}%</td>
                <td>${(metrics.recall * 100).toFixed(2)}%</td>
                <td>${(metrics['f1-score'] * 100).toFixed(2)}%</td>
                <td>${metrics.support}</td>
            `;
            tbody.appendChild(tr);
        }
    });
}

function renderDomainMetrics(domainBreakdown) {
    const tbody = document.getElementById("domainMetricsBody");
    if (!tbody) return;
    tbody.innerHTML = "";

    const domainNames = {
        "mite": "Mite (Akar)",
        "inaturalist_real_world": "iNaturalist Kene",
        "microscope_rig": "Mikroskop Rig",
        "microscope_rig_background": "Mikroskop Arka Plan",
        "other_insect": "Diğer Böcek",
        "generic_negative": "Genel Negatif",
        "dark_field_species_reference": "Karanlık Alan Referans"
    };

    Object.entries(domainBreakdown).forEach(([domain, data]) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${domainNames[domain] || domain}</strong></td>
            <td>${data.n}</td>
            <td>%${(data.accuracy * 100).toFixed(1)}</td>
        `;
        tbody.appendChild(tr);
    });
}

// Call science data fetch when tab is activated
document.addEventListener("click", (e) => {
    if (e.target.matches(".tab-btn[data-tab='tab-science']")) {
        fetchScienceData();
    }
});

// Also call on initial load if science tab is active
setTimeout(() => {
    if (document.getElementById("tab-science")?.classList.contains("active")) {
        fetchScienceData();
    }
}, 1000);


const CLASS_PROB_META = [
    ["kene", "Kene", "#ef4444"],
    ["mite", "Akar (Mite)", "#f59e0b"],
    ["diger_bocek", "Diğer Böcek/Örümcek", "#3b82f6"],
    ["alakasiz", "Alakasız", "#64748b"],
];

function renderClassProbs(probs, label) {
    const box = document.getElementById("classProbs");
    if (!box || !probs) return;
    const top = Object.keys(probs).reduce((a, b) => (probs[a] >= probs[b] ? a : b));
    box.innerHTML = CLASS_PROB_META.map(([key, name, color]) => {
        const v = probs[key] ?? 0;
        return `<div class="cp-row${key === top ? " cp-top" : ""}">
            <span class="cp-name">${name}</span>
            <div class="cp-bar"><div class="cp-fill" style="width:${v}%;background:${color}"></div></div>
            <span class="cp-val">%${v.toFixed(1)}</span>
        </div>`;
    }).join("");
}
