// Two-language support. Turkish lives in the HTML and is always the default on open.
// Language: ?lang=en|tr in the URL > explicit button choice (session) > Turkish ('tr').

export type Lang = 'tr' | 'en';

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

const langStore = {
  get: () => { try { return sessionStorage.getItem('lang'); } catch { return null; } },
  set: (v: Lang) => { try { sessionStorage.setItem('lang', v); } catch { /* private mode */ } },
};

export function getLang(): Lang {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'en' || q === 'tr') { langStore.set(q); return q; }
  const saved = langStore.get();
  if (saved === 'en' || saved === 'tr') return saved;
  return 'tr';
}

export const lang: Lang = getLang();
export const isEn = lang === 'en';

/** Pick the English or Turkish variant. */
export const t = (tr: string, en: string) => (isEn ? en : tr);

/** Prefer `obj[key + '_en']` in English when present. */
export function L<T extends object>(obj: T, key: string): any {
  const o = obj as Record<string, unknown>;
  return isEn && o[`${key}_en`] != null ? o[`${key}_en`] : o[key];
}

// Static page text: [selector, property, english]
const STATIC: [string, 'text' | 'html' | 'aria' | 'placeholder' | 'alt' | 'content', string][] = [
  ['.skip', 'text', 'Skip to content'],
  ['.wordmark', 'aria', 'Home'],
  ['.masthead nav', 'aria', 'Sections'],
  ['.masthead nav a[href="#hakkimda"]', 'text', 'About'],
  ['.masthead nav a[href="#yayinlar"]', 'text', 'Publications'],
  ['.masthead nav a[href="#projeler"]', 'text', 'Projects'],
  ['.masthead nav a[href="#sunumlar"]', 'text', 'Talks'],
  ['.hero-place', 'html', 'Prof. Dr., Medical Pharmacology<br />Sivas Cumhuriyet University School of Medicine'],
  ['.hero-lede', 'text', 'My research, publications and projects, from opioid tolerance to cancer pharmacology and AI-assisted medical education.'],
  ['.hero-actions .btn-solid', 'text', 'See publications'],
  ['.hero-actions .btn-line', 'text', 'Projects'],
  ['.hero-mol', 'aria', '3D model of molecules from my research'],
  ['.mol-picker', 'aria', 'Choose a molecule'],
  ['#hakkimda-baslik', 'text', 'About'],
  ['.about-cols > div:first-child h3', 'text', 'Research areas'],
  ['.about-cols > div:last-child h3:first-of-type', 'text', 'Awards'],
  ['.about-cols > div:last-child h3:last-of-type', 'text', 'Roles'],
  ['#reel-baslik', 'text', 'Featured projects'],
  ['[data-bind="reel"] .reel-all', 'text', 'All projects →'],
  ['#reel-sunum-baslik', 'text', 'Featured talks'],
  ['[data-bind="reel-talks"] .reel-all', 'text', 'All talks →'],
  ['#yayinlar-baslik', 'text', 'Publications'],
  ['.strata figcaption', 'html', 'Each dot is a paper. Height shows the year, size shows the citation count. <span class="key"><i class="dot intl"></i>International</span> <span class="key"><i class="dot natl"></i>National</span>'],
  ['.pubs > .pubs-sub', 'text', 'Most cited'],
  ['.pub-tools .pubs-sub', 'text', 'All papers'],
  ['.search .sr', 'text', 'Search papers'],
  ['[data-bind="pubq"]', 'placeholder', 'Search title, journal or year'],
  ['.pub-note', 'html', 'Compiled from my AVESİS CV and Google Scholar profile; citation counts come from OpenAlex. For the latest list, see my <a href="https://scholar.google.com/citations?user=7vHNVaIAAAAJ" target="_blank" rel="noopener">Google Scholar profile</a>.'],
  ['#projeler-baslik', 'text', 'Projects'],
  ['.projects .filters', 'aria', 'Filter projects by tag'],
  ['.projects-empty', 'text', 'No projects with this tag yet. Choose another tag.'],
  ['#sunumlar-baslik', 'text', 'Talks'],
  ['.talks-lede', 'text', 'Talks I have given at conferences, lectures and workshops. Each opens full screen in the browser; use the arrow keys to move through it.'],
  ['.talk-search .sr', 'text', 'Search talks'],
  ['[data-bind="talkq"]', 'placeholder', 'Search title, topic, event or year…'],
  ['[data-bind="talkq-clear"]', 'aria', 'Clear search'],
  ['.talk-lang-filter', 'aria', 'Filter talks by language'],
  ['.talk-lang-filter [data-lang="all"]', 'text', 'All'],
  ['.talk-filters', 'aria', 'Filter talks by tag'],
  ['[data-bind="talks-empty"] p', 'text', 'No talks match this search or filter.'],
  ['[data-bind="talks-reset"]', 'text', 'Clear filters'],
  ['.foot-logo', 'alt', 'Ahmet Altun, Prof. Dr., Medical Pharmacology'],
  ['.dlg-close', 'aria', 'Close'],
  ['meta[name="description"]', 'content', 'Ahmet Altun, Sivas Cumhuriyet University. Research, publications, projects and talks.'],
];

export function applyStatic() {
  document.documentElement.lang = lang;
  if (!isEn) return;
  for (const [sel, prop, en] of STATIC) {
    document.querySelectorAll<HTMLElement>(sel).forEach((el) => {
      if (prop === 'text') el.textContent = en;
      else if (prop === 'html') el.innerHTML = en;
      else if (prop === 'aria') el.setAttribute('aria-label', en);
      else if (prop === 'placeholder') el.setAttribute('placeholder', en);
      else if (prop === 'alt') el.setAttribute('alt', en);
      else if (prop === 'content') el.setAttribute('content', en);
    });
  }
}

/** Header controls: language switch + theme toggle. */
export function mountControls() {
  const nav = document.querySelector('.masthead nav');
  if (!nav) return;
  const box = document.createElement('div');
  box.className = 'controls';
  const other: Lang = isEn ? 'tr' : 'en';
  box.innerHTML = `
    <button type="button" class="ctl ctl-lang" lang="${other}" aria-label="${isEn ? 'Türkçe' : 'English'}">${other.toUpperCase()}</button>
    <button type="button" class="ctl ctl-theme" aria-label="${t('Koyu temayı aç/kapat', 'Toggle dark theme')}">
      <svg viewBox="0 0 24 24" aria-hidden="true" class="i-moon"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/></svg>
      <svg viewBox="0 0 24 24" aria-hidden="true" class="i-sun"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>
    </button>`;
  nav.after(box);
  box.querySelector('.ctl-lang')!.addEventListener('click', () => {
    langStore.set(other);
    const u = new URL(location.href);
    if (langStore.get() === other) {
      u.searchParams.delete('lang');
    } else {
      u.searchParams.set('lang', other);
    }
    const nextUrl = u.toString();
    if (nextUrl === location.href) {
      location.reload();
    } else {
      location.assign(nextUrl);
    }
  });
  box.querySelector('.ctl-theme')!.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme
      ? document.documentElement.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches;
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    store.set('theme', next);
    window.dispatchEvent(new Event('themechange'));
  });
  const syncTheme = () => {
    const saved = store.get('theme');
    if (saved === 'dark' || saved === 'light') {
      if (document.documentElement.dataset.theme !== saved) {
        document.documentElement.dataset.theme = saved;
        window.dispatchEvent(new Event('themechange'));
      }
    }
  };
  window.addEventListener('pageshow', syncTheme);
  window.addEventListener('storage', (e) => { if (e.key === 'theme') syncTheme(); });
}
