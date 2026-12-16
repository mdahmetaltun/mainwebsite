import './style.css';
import { startContours } from './contours';
import { applyStatic, mountControls, t, L } from './i18n';
import { startMolecule } from './molecule';
import { kineticName, roleTicker, velocityMarquee, portraitStage, projectReel, kineticNav } from './kinetic';

interface Project {
  slug: string;
  title: string;
  summary: string;
  description?: string;
  year?: string;
  status?: string;
  tags?: string[];
  url?: string;
  about_url?: string;
  demo_url?: string;
  mobile_url?: string;
  mobile_image?: string;
  repo?: string;
  hidden?: boolean;
  featured?: boolean;
  logo?: string;
  image?: string;
  gallery?: string[];
}

interface Pub {
  title: string;
  journal: string;
  year: number;
  doi: string | null;
  authors: number;
  scope: 'intl' | 'natl';
  cites: number | null;
}

interface SiteData {
  photo?: string;
  areas?: string[];
  awards?: { year: string; title: string; by: string }[];
  roles?: string[];
  roles_short?: string[];
  about?: string;
  facts?: { label: string; value: string }[];
  links?: { label: string; href: string; handle?: string; icon?: string; kind?: string }[];
}

const $ = <T extends Element>(sel: string) => document.querySelector(sel) as T;
const esc = (s = '') =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// The data files live outside the bundle, so they can be edited on the server without a rebuild.
async function getJSON<T>(path: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(path, { cache: 'no-cache' });
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

function withTransition(update: () => void) {
  if (document.startViewTransition) {
    document.startViewTransition(update);
  } else {
    update();
  }
}

/* ---------- Site info ---------- */
function renderSite(site: SiteData) {
  if (site.about) $('[data-bind="about"]').textContent = L(site, 'about');
  const facts = $('[data-bind="facts"]');
  facts.innerHTML = (site.facts ?? [])
    .map((f) => `<div><dt>${esc(L(f, 'label'))}</dt><dd>${esc(L(f, 'value'))}</dd></div>`)
    .join('');
  facts.toggleAttribute('hidden', !site.facts?.length);
  const list = (sel: string, items: string[] = []) =>
    ($(sel).innerHTML = items.map((t) => `<li>${esc(t)}</li>`).join(''));
  list('[data-bind="areas"]', L(site, 'areas'));
  list('[data-bind="roles"]', L(site, 'roles'));
  $('[data-bind="awards"]').innerHTML = (site.awards ?? [])
    .map((a) => `<li><span class="aw-year">${esc(a.year)}</span><span><b>${esc(L(a, 'title'))}</b><br />${esc(L(a, 'by'))}</span></li>`)
    .join('');
  portraitStage($<HTMLElement>('[data-bind="portrait"]'), site.photo ? esc(site.photo) : undefined,
    t('Prof. Dr. Ahmet Altun ~ Tıbbi Farmakoloji ~ Sivas ~ ', 'Prof. Dr. Ahmet Altun ~ Medical Pharmacology ~ Sivas ~ '));
  roleTicker($<HTMLElement>('.hero-role'), L(site, 'roles_short') ?? []);
  velocityMarquee($<HTMLElement>('.band'), ((L(site, 'areas') ?? []) as string[]).map(esc));
  const links = (site.links ?? []).map((l) => ({ ...l, label: L(l, 'label'), handle: L(l, 'handle') }));
  const attrs = (href: string) => (/^https?:/.test(href) ? ' target="_blank" rel="noopener"' : '');
  const footSocial = document.querySelector<HTMLElement>('[data-bind="footsocial"]');
  if (footSocial) {
    footSocial.innerHTML = links
      .filter((l) => l.icon !== 'mail' && !/^mailto:/i.test(l.href))
      .map((l) => `<li><a href="${esc(l.href)}"${attrs(l.href)} aria-label="${esc(l.label)}" title="${esc(l.label)}">${ICONS[l.icon ?? ''] ?? esc(l.label)}</a></li>`)
      .join('');
  }
}

const ICONS: Record<string, string> = {
  linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4v11H3v-11Zm6.5 0h3.8v1.6h.06c.53-.95 1.83-1.95 3.77-1.95 4.03 0 4.77 2.55 4.77 5.86v5.49h-3.97v-4.87c0-1.16-.02-2.66-1.68-2.66-1.68 0-1.94 1.27-1.94 2.58v4.95H9.5v-11Z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>',
  scholar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3 1 9.5l4 2.36V17c0 1.66 3.13 3 7 3s7-1.34 7-3v-5.14l2-1.18V16h2V9.5L12 3Zm0 2.3 7.2 4.2L12 13.7 4.8 9.5 12 5.3Z"/></svg>',
  orcid: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path fill="var(--ink)" d="M8.2 9.8h1.4v6.6H8.2V9.8Zm.7-2.6a.85.85 0 1 1 0 1.7.85.85 0 0 1 0-1.7Zm2.4 2.6h2.4c2.3 0 3.4 1.6 3.4 3.3 0 1.9-1.4 3.3-3.4 3.3h-2.4V9.8Zm1.4 1.2v4.2h1c1.4 0 2-.9 2-2.1 0-1.1-.6-2.1-2-2.1h-1Z"/></svg>',
  scopus: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M17 7.5C16 6 14.3 5 12.2 5 9.6 5 7.6 6.4 7.6 8.6c0 4.8 9 2.6 9 7.2 0 2.1-2 3.2-4.6 3.2-2.3 0-4.1-1-5-2.6"/></svg>',
};

/* ---------- Projects ---------- */
let projects: Project[] = [];
const ALL = t('Tümü', 'All');
let active = ALL;

function renderFilters() {
  const tags = [ALL, ...new Set(projects.flatMap((p) => p.tags ?? []))];
  $('.filters').innerHTML = tags
    .map((t) => `<button type="button" class="chip" aria-pressed="${t === active}" data-tag="${esc(t)}">${esc(t)}</button>`)
    .join('');
}

const PHONE_ICON =
  '<svg class="btn-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="3"/><line x1="10.5" y1="5.5" x2="13.5" y2="5.5"/><circle cx="12" cy="18.2" r="0.8" fill="currentColor" stroke="none"/></svg>';

function renderPreviewStage(p: Project, inDialog = false) {
  const external = /^https?:/.test(p.url ?? '');
  const attrs = external ? ' target="_blank" rel="noopener"' : '';
  if (p.image && p.mobile_image && p.mobile_url) {
    return `
      <div class="dual-preview${inDialog ? ' is-dialog' : ''}">
        <a class="dual-web" href="${esc(p.url ?? '#')}"${attrs} aria-label="${esc(p.title)} ${t('web yönetim panelini aç', 'open web management panel')}">
          <span class="dual-browser-bar" aria-hidden="true">
            <span class="dual-dots"><i></i><i></i><i></i></span>
            <span class="dual-bar-label">${t('Web Paneli', 'Web Panel')}</span>
            <span class="dual-bar-go">↗</span>
          </span>
          <span class="dual-web-img">
            <img src="${esc(p.image)}" alt="${esc(p.title)} ${t('web panel ön izlemesi', 'web panel preview')}" loading="lazy" decoding="async" />
          </span>
          <span class="dual-web-cta">${t('Web Panelini Aç', 'Open Web Panel')} ↗</span>
        </a>
        <a class="dual-phone" href="${esc(p.mobile_url)}" aria-label="${esc(p.title)} ${t('canlı mobil uygulama simülatörünü aç', 'open live mobile app simulator')}">
          <span class="dual-phone-bezel">
            <span class="dual-phone-island" aria-hidden="true"></span>
            <img src="${esc(p.mobile_image)}" alt="${esc(p.title)} ${t('mobil uygulama ön izlemesi', 'mobile app preview')}" loading="lazy" decoding="async" />
          </span>
          <span class="dual-phone-cta"><span class="dual-live-dot" aria-hidden="true"></span>${t('Simülatör', 'Simulator')} ▶</span>
        </a>
      </div>`;
  }
  if (!p.image) return '';
  if (inDialog) {
    return `<img class="dlg-shot" src="${esc(p.image)}" alt="" loading="lazy" />`;
  }
  return `
      <a class="featured-shot" href="${esc(p.url ?? '#')}"${attrs}>
        <img src="${esc(p.image)}" alt="${esc(p.title)} ${t('ön izlemesi', 'preview')}" loading="lazy" decoding="async" />
      </a>`;
}

function renderFeatured() {
  const items = projects.filter((p) => p.featured && p.image);
  const el = $<HTMLElement>('[data-bind="featured"]');
  if (!items.length) return;
  el.hidden = false;
  el.innerHTML = items
    .map((f) => {
      const external = /^https?:/.test(f.url ?? '');
      const attrs = external ? ' target="_blank" rel="noopener"' : '';
      const cta = external
        ? t('Siteyi ziyaret et', 'Visit the site')
        : f.mobile_url
          ? t('Web panelini aç', 'Open web panel')
          : t('Uygulamayı aç', 'Open app');
      return `
    <article class="featured${f.mobile_url ? ' has-mobile' : ''}">
      ${renderPreviewStage(f)}
      <div class="featured-copy">
        <div class="featured-brand">
          ${f.logo ? `<img class="proj-logo" src="${esc(f.logo)}" alt="" loading="lazy" decoding="async" />` : ''}
          <div>
            <p class="project-year">${esc([t('Öne çıkan proje', 'Featured project'), f.year].filter(Boolean).join(' / '))}</p>
            <h3>${esc(f.title)}</h3>
          </div>
        </div>
        <p>${esc(f.description ?? f.summary)}</p>
        <p class="project-meta">${(f.tags ?? []).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</p>
        <div class="dlg-actions">
          ${f.url ? `<a class="btn btn-solid" href="${esc(f.url)}"${attrs}>${cta}</a>` : ''}
          ${f.mobile_url ? `<a class="btn btn-sim" href="${esc(f.mobile_url)}">${PHONE_ICON}${t('Mobil Simülatör', 'Mobile Simulator')}</a>` : ''}
          ${f.demo_url ? `<a class="btn btn-line" href="${esc(f.demo_url)}">${t('Web Demo', 'Web Demo')}</a>` : ''}
          ${f.about_url ? `<a class="btn btn-line" href="${esc(f.about_url)}">${t('Proje detayları', 'Project details')}</a>` : ''}
        </div>
      </div>
    </article>`;
    })
    .join('');
}

function renderList() {
  const shown = active === ALL ? projects : projects.filter((p) => p.tags?.includes(active));
  $('.project-list').innerHTML = shown
    .map(
      (p) => `
      <li class="project" style="view-transition-name: p-${esc(p.slug)}">
        <button type="button" class="project-hit" data-slug="${esc(p.slug)}" aria-haspopup="dialog">
          <span class="project-year">${esc(p.year ?? '')}</span>
          <span class="project-title-row">
            ${p.logo ? `<img class="proj-list-logo" src="${esc(p.logo)}" alt="" loading="lazy" decoding="async" />` : ''}
            <span class="project-title">${esc(p.title)}</span>
          </span>
          <span class="project-summary">${esc(p.summary)}</span>
          <span class="project-meta">
            ${p.status ? `<span class="status" data-status="${esc(p.status)}">${esc(p.status)}</span>` : ''}
            ${(p.tags ?? []).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}
          </span>
        </button>
      </li>`,
    )
    .join('');
  $('.projects-empty').toggleAttribute('hidden', shown.length > 0);
  $('.projects-count').textContent = `${shown.length} ${t('proje', shown.length === 1 ? 'project' : 'projects')}`;
}

function openProject(slug: string) {
  const p = projects.find((x) => x.slug === slug);
  if (!p) return;
  const dlg = $<HTMLDialogElement>('.project-dialog');
  const actions = [
    p.url ? `<a class="btn btn-solid" href="${esc(p.url)}"${/^https?:/.test(p.url) ? ' target="_blank" rel="noopener"' : ''}>${p.mobile_url ? t('Web panelini aç', 'Open web panel') : t('Projeyi aç', 'Open project')}</a>` : '',
    p.mobile_url ? `<a class="btn btn-sim" href="${esc(p.mobile_url)}">${PHONE_ICON}${t('Mobil Simülatör', 'Mobile Simulator')}</a>` : '',
    p.demo_url ? `<a class="btn btn-line" href="${esc(p.demo_url)}">${t('Web Demo', 'Web Demo')}</a>` : '',
    p.about_url ? `<a class="btn btn-line" href="${esc(p.about_url)}">${t('Proje detayları', 'Project details')}</a>` : '',
    p.repo ? `<a class="btn btn-line" href="${esc(p.repo)}" target="_blank" rel="noopener">${t('Kaynak kod', 'Source code')}</a>` : '',
  ].join('');
  $('.dlg-body').innerHTML = `
    <div class="dlg-head">
      ${p.logo ? `<img class="dlg-logo" src="${esc(p.logo)}" alt="" loading="lazy" decoding="async" />` : ''}
      <div>
        <p class="project-year">${esc([p.year, p.status].filter(Boolean).join(' / '))}</p>
        <h3 id="dlg-title">${esc(p.title)}</h3>
      </div>
    </div>
    <p class="dlg-desc">${esc(p.description ?? p.summary)}</p>
    <p class="project-meta">${(p.tags ?? []).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</p>
    ${renderPreviewStage(p, true)}
    ${actions ? `<div class="dlg-actions">${actions}</div>` : ''}`;
  dlg.showModal();
  history.replaceState(null, '', `#proje/${slug}`);
}

function wireProjects() {
  $('.filters').addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('.chip');
    if (!btn || btn.dataset.tag === active) return;
    active = btn.dataset.tag!;
    withTransition(() => {
      renderFilters();
      renderList();
    });
  });
  $('.project-list').addEventListener('click', (e) => {
    const hit = (e.target as Element).closest<HTMLButtonElement>('.project-hit');
    if (hit) openProject(hit.dataset.slug!);
  });
  const dlg = $<HTMLDialogElement>('.project-dialog');
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close(); // backdrop click
  });
  dlg.addEventListener('close', () => {
    if (location.hash.startsWith('#proje/')) history.replaceState(null, '', '#projeler');
  });
}

/* ---------- Publications ---------- */
let pubs: Pub[] = [];
let pubQuery = '';
let pubAll = false;
const doiUrl = (d: string) => `https://doi.org/${d}`;

function pubItem(p: Pub) {
  const tt = esc(p.title);
  const title = p.doi ? `<a href="${doiUrl(p.doi)}" target="_blank" rel="noopener">${tt}</a>` : tt;
  return `<li><span class="pub-year">${p.year}</span><span class="pub-main"><span class="pub-title">${title}</span>
    <span class="pub-venue">${esc(p.journal)}${p.cites ? `<span class="pub-cites">${p.cites} ${t('atıf', 'citations')}</span>` : ''}</span></span></li>`;
}

function renderPubList() {
  const q = pubQuery.trim().toLocaleLowerCase('tr');
  const hit = q ? pubs.filter((p) => `${p.title} ${p.journal} ${p.year}`.toLocaleLowerCase('tr').includes(q)) : pubs;
  const shown = pubAll || q ? hit : hit.slice(0, 12);
  $('[data-bind="publist"]').innerHTML = shown.map(pubItem).join('') ||
    `<li class="pub-none">${t('Bu aramayla eşleşen makale yok. Başka bir kelime deneyin.', 'No papers match this search. Try another word.')}</li>`;
  const more = $<HTMLButtonElement>('[data-bind="pubmore"]');
  more.hidden = !!q || pubAll || hit.length <= 12;
  more.textContent = `${t('Tümünü göster', 'Show all')} (${hit.length})`;
}

function renderStrata() {
  const years = pubs.map((p) => p.year);
  const min = Math.min(...years), max = Math.max(...years);
  const byYear = new Map<number, Pub[]>();
  for (const p of pubs) byYear.set(p.year, [...(byYear.get(p.year) ?? []), p]);
  const cols = max - min + 1;
  const W = 1000, colW = W / cols, cell = Math.min(colW * 0.9, 16);
  const tallest = Math.max(...[...byYear.values()].map((v) => v.length));
  const H = tallest * cell + 40;
  let dots = '', labels = '';
  for (let y = min; y <= max; y++) {
    const x = (y - min) * colW + colW / 2;
    const list = (byYear.get(y) ?? []).sort((a, b) => (a.scope === b.scope ? (b.cites ?? 0) - (a.cites ?? 0) : a.scope === 'intl' ? -1 : 1));
    list.forEach((p, i) => {
      const r = Math.min(cell * 0.48, 2.6 + Math.sqrt(p.cites ?? 0) * 0.75);
      const cy = H - 30 - i * cell - cell / 2;
      const idx = pubs.indexOf(p);
      const delay = (y - min) * 55 + i * 18;
      const phaseMs = (y - min) * 125 + i * 85;
      dots += `<circle class="${p.scope}" cx="${x.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(2)}" style="--d:${delay}ms;--ph:${phaseMs}ms" data-i="${idx}" tabindex="0" role="img" aria-label="${p.year}: ${esc(p.title)}" />`;
    });
    if ((y - min) % (cols > 14 ? 2 : 1) === 0) labels += `<text x="${x.toFixed(1)}" y="${H - 8}">${y}</text>`;
  }
  const plot = $<HTMLElement>('[data-bind="strata"]');
  plot.innerHTML =
    `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax meet">${dots}<g class="axis">${labels}</g></svg>`;

  const fig = $<HTMLElement>('.strata');
  let visible = false;
  const syncPlay = () => {
    fig.classList.toggle('is-playing', visible && !document.hidden);
  };
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) fig.classList.add('in');
    syncPlay();
  }, { rootMargin: '80px 0px' }).observe(fig);
  document.addEventListener('visibilitychange', syncPlay);

  const tip = $<HTMLElement>('.strata-tip');
  const show = (el: Element | null) => {
    if (!(el instanceof SVGCircleElement)) { tip.hidden = true; return; }
    const p = pubs[Number(el.dataset.i)];
    tip.innerHTML = `<b>${esc(p.title)}</b><span>${esc(p.journal)}, ${p.year}${p.cites ? `, ${p.cites} ${t('atıf', 'citations')}` : ''}</span>`;
    tip.hidden = false;
    const r = el.getBoundingClientRect(), host = plot.getBoundingClientRect();
    const left = Math.min(Math.max(r.left - host.left, 120), host.width - 120);
    tip.style.left = `${left}px`;
    tip.style.top = `${r.top - host.top}px`;
  };
  plot.addEventListener('pointerover', (e) => show(e.target as Element));
  plot.addEventListener('pointerleave', () => { tip.hidden = true; });
  plot.addEventListener('focusin', (e) => show(e.target as Element));
  plot.addEventListener('focusout', () => { tip.hidden = true; });
  plot.addEventListener('click', (e) => {
    const el = e.target as Element;
    if (el instanceof SVGCircleElement) { const p = pubs[Number(el.dataset.i)]; if (p.doi) window.open(doiUrl(p.doi), '_blank', 'noopener'); }
  });
}

function renderPubs() {
  if (!pubs.length) return;
  const intl = pubs.filter((p) => p.scope === 'intl').length;
  const span = `${Math.min(...pubs.map((p) => p.year))}–${Math.max(...pubs.map((p) => p.year))}`;
  $('[data-bind="pubsum"]').textContent = t(`${pubs.length} makale, ${intl} uluslararası, ${span}`, `${pubs.length} papers, ${intl} international, ${span}`);
  $('[data-bind="top"]').innerHTML = [...pubs]
    .sort((a, b) => (b.cites ?? 0) - (a.cites ?? 0))
    .slice(0, 5)
    .map((p) => `<li><span class="top-n">${p.cites}</span><span class="pub-main"><span class="pub-title">${
      p.doi ? `<a href="${doiUrl(p.doi)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title)
    }</span><span class="pub-venue">${esc(p.journal)}, ${p.year}</span></span></li>`)
    .join('');
  renderStrata();
  renderPubList();
  $('[data-bind="pubq"]').addEventListener('input', (e) => { pubQuery = (e.target as HTMLInputElement).value; renderPubList(); });
  $('[data-bind="pubmore"]').addEventListener('click', () => { pubAll = true; renderPubList(); });
}

/* ---------- Talks ---------- */
interface Talk {
  slug: string;
  title: string;
  title_en?: string;
  event?: string;
  event_en?: string;
  date?: string;
  lang?: string;
  tags?: string[];
  tags_en?: string[];
  slides?: number;
  kind?: 'deck' | 'web';
  url: string;
  cover: string;
  featured?: boolean;
  _search?: string;
}
let talks: Talk[] = [];
let talkTag = ALL;
let talkQuery = '';
let talkLang: 'all' | 'tr' | 'en' = 'all';

const MONTHS_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function fmtMonth(d?: string) {
  const m = d?.match(/^(\d{4})-(\d{2})/);
  if (!m) return d ?? '';
  return `${t(MONTHS_TR[+m[2] - 1], MONTHS_EN[+m[2] - 1])} ${m[1]}`;
}

function foldSearch(s = ''): string {
  return s
    .replace(/[İI]/g, 'i')
    .replace(/ı/g, 'i')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ğ]/g, 'g')
    .replace(/[ş]/g, 's')
    .replace(/[ö]/g, 'o')
    .replace(/[ü]/g, 'u')
    .replace(/[ç]/g, 'c');
}

function highlightMatch(rawText: string, terms: string[]): string {
  const text = rawText.normalize('NFC');
  if (!terms.length || !text) return esc(text);
  const folded = foldSearch(text);
  const ranges: [number, number][] = [];
  for (const term of terms) {
    if (!term) continue;
    let start = 0;
    while (start < folded.length) {
      const idx = folded.indexOf(term, start);
      if (idx === -1) break;
      ranges.push([idx, idx + term.length]);
      start = idx + term.length;
    }
  }
  if (!ranges.length) return esc(text);
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [s, e] of ranges) {
    const prev = merged[merged.length - 1];
    if (prev && s <= prev[1]) prev[1] = Math.max(prev[1], e);
    else merged.push([s, e]);
  }
  let out = '';
  let pos = 0;
  for (const [s, e] of merged) {
    if (s > pos) out += esc(text.slice(pos, s));
    out += `<mark class="talk-hl">${esc(text.slice(s, e))}</mark>`;
    pos = e;
  }
  if (pos < text.length) out += esc(text.slice(pos));
  return out;
}

function matchesTalkQuery(x: Talk, terms: string[]): boolean {
  if (!terms.length) return true;
  const hay = x._search ?? '';
  return terms.every((term) => hay.includes(term));
}

function renderTalks() {
  const terms = foldSearch(talkQuery).trim().split(/\s+/).filter(Boolean);
  const byQueryAndLang = talks.filter((x) => {
    if (talkLang !== 'all' && (x.lang ?? 'tr') !== talkLang) return false;
    return matchesTalkQuery(x, terms);
  });

  const tags = [ALL, ...new Set(talks.flatMap((x) => x.tags ?? []))];
  $('.talk-filters').innerHTML = tags
    .map((tag) => {
      const n = tag === ALL ? byQueryAndLang.length : byQueryAndLang.filter((x) => x.tags?.includes(tag)).length;
      const dim = n === 0 && tag !== talkTag ? ' is-zero' : '';
      return `<button type="button" class="chip${dim}" aria-pressed="${tag === talkTag}" data-tag="${esc(tag)}"><span>${esc(tag)}</span><span class="chip-count">${n}</span></button>`;
    })
    .join('');

  document.querySelectorAll<HTMLButtonElement>('.talk-lang-filter .lang-pill').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === talkLang));
  });

  const shown = talkTag === ALL ? byQueryAndLang : byQueryAndLang.filter((x) => x.tags?.includes(talkTag));
  const isFiltered = terms.length > 0 || talkTag !== ALL || talkLang !== 'all';

  $('[data-bind="talks"]').innerHTML = shown
    .map((x) => {
      const meta = [fmtMonth(x.date), x.kind === 'web' ? t('Etkileşimli', 'Interactive') : x.slides ? `${x.slides} ${t('slayt', 'slides')}` : '']
        .filter(Boolean).join(' · ');
      return `<li class="talk">
        <a class="talk-hit" href="${esc(x.url)}">
          <span class="talk-media"><img src="${esc(x.cover)}" alt="" loading="lazy" decoding="async" width="1200" height="675" />
            ${x.lang === 'en' ? '<span class="talk-lang" title="English">EN</span>' : ''}</span>
          <span class="talk-body">
            <span class="talk-event">${highlightMatch(x.event ?? '', terms)}</span>
            <span class="talk-title">${highlightMatch(x.title, terms)}</span>
            <span class="talk-meta">${esc(meta)}</span>
          </span>
        </a>
      </li>`;
    })
    .join('');

  const clearBtn = document.querySelector<HTMLButtonElement>('[data-bind="talkq-clear"]');
  if (clearBtn) clearBtn.hidden = talkQuery.length === 0;

  const emptyEl = document.querySelector<HTMLElement>('[data-bind="talks-empty"]');
  if (emptyEl) emptyEl.hidden = shown.length > 0;

  $('.talks-count').textContent = isFiltered
    ? t(`${shown.length} / ${talks.length} sunum`, `${shown.length} of ${talks.length} talks`)
    : `${shown.length} ${t('sunum', shown.length === 1 ? 'talk' : 'talks')}`;
}

function wireTalks() {
  $('.talk-filters').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('.chip');
    if (!b) return;
    talkTag = b.dataset.tag!;
    withTransition(renderTalks);
  });

  const langBox = document.querySelector('.talk-lang-filter');
  langBox?.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('.lang-pill');
    if (!b) return;
    const next = b.dataset.lang as 'all' | 'tr' | 'en';
    if (next === talkLang) return;
    talkLang = next;
    withTransition(renderTalks);
  });

  const input = document.querySelector<HTMLInputElement>('[data-bind="talkq"]');
  if (input) {
    input.addEventListener('input', () => {
      talkQuery = input.value;
      renderTalks();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && talkQuery) {
        e.preventDefault();
        talkQuery = '';
        input.value = '';
        renderTalks();
      }
    });
  }

  document.querySelector('[data-bind="talkq-clear"]')?.addEventListener('click', () => {
    talkQuery = '';
    if (input) {
      input.value = '';
      input.focus();
    }
    renderTalks();
  });

  document.querySelector('[data-bind="talks-reset"]')?.addEventListener('click', () => {
    talkQuery = '';
    talkTag = ALL;
    talkLang = 'all';
    if (input) input.value = '';
    withTransition(renderTalks);
  });
}

/* ---------- Boot ---------- */
async function boot() {
  $('[data-bind="year"]').textContent = String(new Date().getFullYear());
  applyStatic();
  mountControls();
  kineticNav($<HTMLElement>('.masthead'));
  kineticName($<HTMLElement>('.hero-name'));
  startMolecule($<HTMLElement>('.hero-mol'), [
    { key: 'morfin', name: t('Morfin', 'Morphine'), formula: 'C₁₇H₁₉NO₃',
      story: t('Uzmanlık tezimin molekülü: kannabinoid sisteminin morfin analjezisi ve toleransına etkisi.', 'The molecule of my specialty thesis: how the cannabinoid system shapes morphine analgesia and tolerance.') },
    { key: 'imatinib', name: t('İmatinib', 'Imatinib'), formula: 'C₂₉H₃₁N₇O',
      story: t('KIT reseptörünü hedefleyen tirozin kinaz inhibitörü. New York’taki post-doktora araştırmamın ekseni.', 'A tyrosine kinase inhibitor targeting the KIT receptor, at the centre of my postdoctoral research in New York.') },
    { key: 'kapsazepin', name: t('Kapsazepin', 'Capsazepine'), formula: 'C₁₉H₂₁ClN₂O₂S',
      story: t('TRPV1 antagonisti. 2025’te morfin toleransını ve nörotoksisitesini azalttığını gösterdik.', 'A TRPV1 antagonist. In 2025 we showed it reduces morphine tolerance and neurotoxicity.') },
    { key: 'sorafenib', name: t('Sorafenib', 'Sorafenib'), formula: 'C₂₁H₁₆ClF₃N₄O₃',
      story: t('Çoklu kinaz inhibitörü. Kolorektal ve meme kanseri hücrelerindeki antitümör etkilerini inceledik.', 'A multi-kinase inhibitor. We studied its antitumor effects in colorectal and breast cancer cells.') },
    { key: 'levosimendan', name: t('Levosimendan', 'Levosimendan'), formula: 'C₁₄H₁₂N₆O',
      story: t('Kalsiyum duyarlılaştırıcı inodilatör. Koryoallantoik membran modelinde antianjiyojenik etkisini gösterdik.', 'A calcium-sensitising inodilator. We demonstrated its antiangiogenic effect in the CAM assay.') },
  ]);
  const canvas = $<HTMLCanvasElement>('.hero-field');
  if (canvas) startContours(canvas);

  wireProjects();
  wireTalks();
  const [site, list, pubList, talkList] = await Promise.all([
    getJSON<SiteData>('/data/site.json', {}),
    getJSON<Project[]>('/data/projects.json', []),
    getJSON<Pub[]>('/data/publications.json', []),
    getJSON<Talk[]>('/data/presentations.json', []),
  ]);

  const hasHash = location.hash.length > 1;
  const yieldFrame = () =>
    hasHash ? Promise.resolve() : new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  renderSite(site);
  await yieldFrame();

  projects = list.filter((p) => !p.hidden).map((p) => ({
    ...p, title: L(p, 'title'), summary: L(p, 'summary'), description: L(p, 'description'), tags: L(p, 'tags'), status: L(p, 'status'),
  }));
  renderFeatured();
  projectReel(
    $<HTMLElement>('[data-bind="reel"]'),
    projects
      .filter((p) => p.image && p.url)
      .map((p) => ({
        title: p.title,
        tag: p.tags?.[0],
        image: p.image!,
        logo: p.logo,
        href: p.url!,
        mobileImage: p.mobile_image,
        mobileHref: p.mobile_url,
        external: /^https?:/.test(p.url!),
      })),
  );
  renderFilters();
  renderList();
  await yieldFrame();

  pubs = pubList;
  renderPubs();
  await yieldFrame();

  talks = talkList
    .map((x) => {
      const trDate = x.date?.match(/^(\d{4})-(\d{2})/);
      const monthNames = trDate ? `${MONTHS_TR[+trDate[2] - 1]} ${MONTHS_EN[+trDate[2] - 1]} ${trDate[1]}` : '';
      const langWords = (x.lang ?? 'tr') === 'en' ? 'en english ingilizce' : 'tr turkce turkish';
      const searchParts = [
        x.title, x.title_en, x.event, x.event_en, x.slug, x.date, monthNames, langWords,
        ...(x.tags ?? []), ...(x.tags_en ?? []),
      ].filter(Boolean).join(' ');
      return {
        ...x,
        title: L(x, 'title'),
        event: L(x, 'event'),
        tags: L(x, 'tags'),
        _search: foldSearch(searchParts),
      };
    })
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  renderTalks();
  projectReel(
    $<HTMLElement>('[data-bind="reel-talks"]'),
    talks
      .filter((x) => x.featured)
      .map((x) => ({ title: x.title, tag: x.event, image: x.cover, href: x.url })),
    { reverse: true },
  );

  const m = location.hash.match(/^#proje\/(.+)$/);
  if (m) openProject(decodeURIComponent(m[1]));
  else if (location.hash.length > 1) {
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) {
      const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - 84);
      window.scrollTo({ top, behavior: 'auto' });
    }
  }
}

boot();
