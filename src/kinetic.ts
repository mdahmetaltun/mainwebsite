// Kinetic typography and motion graphics.
// Everything here is decorative and GPU-friendly; offscreen loops pause automatically.

const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- 1. Name letters that respond to the cursor ---------- */
export function kineticName(h1: HTMLElement) {
  const text = h1.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  h1.setAttribute('aria-label', text);
  const chars: HTMLElement[] = [];
  h1.querySelectorAll<HTMLElement>(':scope > span').forEach((line, li) => {
    const word = line.textContent ?? '';
    line.textContent = '';
    line.setAttribute('aria-hidden', 'true');
    [...word].forEach((c, i) => {
      const s = document.createElement('span');
      s.className = 'ch';
      s.textContent = c;
      s.style.setProperty('--i', String(li * 6 + i));
      line.append(s);
      chars.push(s);
    });
  });
  h1.classList.add('is-split');

  // Each letter eases towards a weight/width set by its distance to the pointer.
  const state = chars.map(() => ({ w: 800, d: 82, tw: 800, td: 82 }));
  let px = -1e4, py = -1e4, raf = 0, active = false;
  const hero = h1.closest('section') ?? document.body;

  const tick = () => {
    let moving = false;
    chars.forEach((el, k) => {
      const r = el.getBoundingClientRect();
      const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2);
      const f = Math.exp(-(dx * dx + dy * dy) / (2 * 190 * 190)); // 0..1 proximity
      const s = state[k];
      s.tw = active ? 280 + (1 - f) * 520 : 800; // close = thin, far = heavy
      s.td = active ? 75 + f * 25 : 82; // close = wide
      s.w += (s.tw - s.w) * 0.14;
      s.d += (s.td - s.d) * 0.14;
      if (Math.abs(s.tw - s.w) > 0.5 || Math.abs(s.td - s.d) > 0.05) moving = true;
      el.style.fontVariationSettings = `'wght' ${s.w.toFixed(0)}, 'wdth' ${s.d.toFixed(1)}, 'opsz' 96`;
    });
    raf = moving || active ? requestAnimationFrame(tick) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  if (finePointer()) {
    hero.addEventListener('pointermove', (e) => { px = (e as PointerEvent).clientX; py = (e as PointerEvent).clientY; active = true; kick(); });
    hero.addEventListener('pointerleave', () => { active = false; kick(); });
  } else {
    let touchTimer = 0;
    const pulseAt = (x: number, y: number) => {
      px = x; py = y; active = true; kick();
      clearTimeout(touchTimer);
      touchTimer = window.setTimeout(() => { active = false; kick(); }, 650);
    };
    h1.addEventListener('pointerdown', (e) => pulseAt(e.clientX, e.clientY));
    h1.addEventListener('pointermove', (e) => { if (active) pulseAt(e.clientX, e.clientY); });
  }
}

/* ---------- 2. Role ticker: letters roll from one word to the next ---------- */
export function roleTicker(el: HTMLElement, words: string[]) {
  if (!words.length) return;
  const label = el.querySelector<HTMLElement>('.role-word')!;
  const sr = el.querySelector<HTMLElement>('.sr')!;
  sr.textContent = words.join(', ');
  const render = (w: string) => {
    label.innerHTML = [...w].map((c, i) => `<span class="rc" style="--d:${i * 28}ms">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  };
  render(words[0]);
  if (words.length < 2) return;
  let n = 0;
  setInterval(() => {
    if (document.hidden) return;
    label.classList.add('out');
    setTimeout(() => {
      n = (n + 1) % words.length;
      render(words[n]);
      label.classList.remove('out');
    }, 420);
  }, 2600);
}

/* ---------- 3. Marquee whose speed follows the scroll ---------- */
export function velocityMarquee(band: HTMLElement, items: string[]) {
  const track = band.querySelector<HTMLElement>('.band-track')!;
  const run = items.map((t, i) => `<span class="${i % 2 ? 'b-alt' : ''}">${t}</span><svg viewBox="0 0 40 24" aria-hidden="true"><path d="M2 20 C10 2, 30 2, 38 20 M10 20 C14 10, 26 10, 30 20"/></svg>`).join('');
  track.innerHTML = run + run; // two copies for a seamless loop
  let x = 0, v = 0, lastY = scrollY, half = track.scrollWidth / 2, raf = 0, visible = false, lastT = 0;
  const updateHalf = () => { half = track.scrollWidth / 2; };
  const startIfVisible = () => {
    const r = band.getBoundingClientRect();
    const inView = r.bottom > -80 && r.top < window.innerHeight + 80;
    visible = inView;
    if (visible && !raf && !document.hidden) { lastT = 0; raf = requestAnimationFrame(step); }
  };
  new ResizeObserver(updateHalf).observe(track);
  document.fonts?.ready.then(updateHalf);
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible && !raf && !document.hidden) { lastT = 0; raf = requestAnimationFrame(step); }
  }, { rootMargin: '80px 0px' }).observe(band);
  window.addEventListener('scroll', startIfVisible, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) startIfVisible(); });
  startIfVisible();
  function step(now: number) {
    if (!half) updateHalf();
    const dt = lastT ? Math.min(48, now - lastT) / 16.667 : 1;
    lastT = now;
    const dy = scrollY - lastY;
    lastY = scrollY;
    v += (dy * 0.6 - v) * 0.1; // scroll velocity, smoothed
    x -= (0.6 + Math.abs(v) * 0.9) * dt;
    if (half > 0) {
      while (-x >= half) x += half;
    }
    const skew = Math.max(-10, Math.min(10, v * 0.4));
    track.style.transform = `translate3d(${x}px,0,0) skewX(${-skew}deg)`;
    raf = visible && !document.hidden ? requestAnimationFrame(step) : 0;
  }
}

/* ---------- 4. Portrait stage: rings, rotating caption, drifting photo ---------- */
export function portraitStage(fig: HTMLElement, photo: string | undefined, _caption?: string) {
  const rings = Array.from({ length: 7 }, (_, i) => {
    const rx = 70 + i * 26, ry = 84 + i * 30;
    return `<ellipse cx="200" cy="230" rx="${rx}" ry="${ry}" style="--k:${i}" />`;
  }).join('');
  fig.innerHTML = `
    <svg class="pr-rings" viewBox="0 0 400 460" aria-hidden="true">${rings}</svg>
    <div class="pr-frame">${photo ? `<img src="${photo}" alt="Prof. Dr. Ahmet Altun kongrede konuşurken" width="720" height="900" decoding="async" />` : ''}</div>
    <svg class="pr-trace" viewBox="0 0 400 460" aria-hidden="true">
      <path class="pr-outline" pathLength="100" d="M38 198 A162 162 0 0 1 362 198 L362 412 Q362 444 330 444 L70 444 Q38 444 38 412 Z" />
      <path class="pr-comet" pathLength="100" d="M38 198 A162 162 0 0 1 362 198 L362 412 Q362 444 330 444 L70 444 Q38 444 38 412 Z" />
      <path class="pr-comet pr-comet-2" pathLength="100" d="M38 198 A162 162 0 0 1 362 198 L362 412 Q362 444 330 444 L70 444 Q38 444 38 412 Z" />
    </svg>`;
}

/* ---------- 5. Project showcase strip: gliding cards with center/hover focus ---------- */
export interface ReelItem {
  title: string;
  tag?: string;
  image: string;
  logo?: string;
  href: string;
  external?: boolean;
}

export function projectReel(root: HTMLElement, items: ReelItem[], opts: { reverse?: boolean } = {}) {
  const dir = opts.reverse ? -1 : 1;
  if (!items.length) return;
  const stage = root.querySelector<HTMLElement>('.reel-stage');
  const track = root.querySelector<HTMLElement>('.reel-track');
  if (!stage || !track) return;

  root.hidden = false;
  const esc = (s = '') =>
    s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

  const renderCard = (item: ReelItem, idx: number, clone: boolean) => {
    const attrs = item.external ? ' target="_blank" rel="noopener"' : '';
    const extra = clone ? ' tabindex="-1" aria-hidden="true"' : '';
    return `<a class="reel-card" href="${esc(item.href)}"${attrs}${extra} data-idx="${idx}" draggable="false">
      <div class="reel-media">
        <img src="${esc(item.image)}" alt="${clone ? '' : esc(item.title)}" loading="lazy" decoding="async" draggable="false" />
      </div>
      <div class="reel-cap">
        ${item.logo ? `<img class="reel-logo" src="${esc(item.logo)}" alt="" loading="lazy" decoding="async" draggable="false" />` : ''}
        <span class="reel-meta">
          ${item.tag ? `<span class="reel-tag">${esc(item.tag)}</span>` : ''}
          <span class="reel-title">${esc(item.title)}</span>
        </span>
        <span class="reel-go" aria-hidden="true">↗</span>
      </div>
    </a>`;
  };

  // Repeat enough times so half the track always spans wider than large viewports.
  const baseRepeats = Math.max(2, Math.ceil(6 / items.length));
  const unit: { item: ReelItem; clone: boolean }[] = [];
  for (let r = 0; r < baseRepeats; r++) {
    items.forEach((item) => unit.push({ item, clone: r > 0 }));
  }
  const all = [...unit, ...unit.map(({ item }) => ({ item, clone: true }))];
  track.innerHTML = all.map((entry, idx) => renderCard(entry.item, idx, entry.clone)).join('');

  const cards = [...track.querySelectorAll<HTMLAnchorElement>('.reel-card')];
  const state = cards.map(() => ({ scale: 0.9, op: 0.72 }));

  let stageW = 0;
  let half = 0;
  let centers: number[] = [];
  let x = 0;
  let speed = 0.7;
  let paused = false;
  let hovered = -1;
  let pointerActive = false;
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragMoved = false;
  let lastX = 0;
  let raf = 0;
  let lastT = 0;
  let visible = false;

  function measure(force = false) {
    const nextW = stage!.clientWidth;
    if (!force && half > 0 && Math.abs(nextW - stageW) < 2) return;
    stageW = nextW;
    track!.style.transform = 'none';
    const firstHalf = cards.length / 2;
    const first = cards[0];
    const nextCycle = cards[firstHalf];
    half = nextCycle ? nextCycle.offsetLeft - first.offsetLeft : track!.scrollWidth / 2;
    centers = cards.map((c) => c.offsetLeft + c.offsetWidth / 2);
    if (half > 0 && x === 0) {
      // Start with a card centered nicely in the viewport.
      const targetIdx = Math.min(1, firstHalf - 1);
      x = stageW / 2 - centers[targetIdx];
      while (x > 0) x -= half;
      while (-x >= half) x += half;
    }
    track!.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
  }

  function wrapX() {
    if (half <= 0) return;
    const firstHalf = cards.length / 2;
    while (-x >= half) {
      x += half;
      for (let i = 0; i < firstHalf; i++) {
        state[i].scale = state[i + firstHalf].scale;
        state[i].op = state[i + firstHalf].op;
      }
    }
    while (x > 0) {
      x -= half;
      for (let i = 0; i < firstHalf; i++) {
        state[i + firstHalf].scale = state[i].scale;
        state[i + firstHalf].op = state[i].op;
      }
    }
  }

  cards.forEach((card, i) => {
    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      hovered = i; paused = true; kick();
    });
    card.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (hovered === i) hovered = -1;
      paused = false; kick();
    });
    card.addEventListener('focus', () => {
      if (!card.matches(':focus-visible')) return;
      hovered = i; paused = true; kick();
    });
    card.addEventListener('blur', () => {
      if (hovered === i) hovered = -1;
      paused = false; kick();
    });
    card.addEventListener('click', (e) => { if (dragMoved) e.preventDefault(); });
  });

  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointerActive = true;
    dragging = e.pointerType === 'mouse';
    dragMoved = false;
    dragStartX = lastX = e.clientX;
    dragStartY = e.clientY;
    if (dragging) paused = true;
    kick();
  });
  window.addEventListener('pointermove', (e) => {
    if (!pointerActive) return;
    if (!dragging) {
      const adx = Math.abs(e.clientX - dragStartX);
      const ady = Math.abs(e.clientY - dragStartY);
      if (adx < 8 && ady < 8) return;
      if (ady >= adx) {
        // Vertical scroll gesture on touch — immediately release without pausing.
        pointerActive = false;
        dragging = false;
        if (hovered === -1) paused = false;
        return;
      }
      dragging = true;
      paused = true;
      lastX = e.clientX;
    }
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    if (Math.abs(e.clientX - dragStartX) > 6) dragMoved = true;
    x += dx;
    wrapX();
  });
  const endDrag = () => {
    if (!pointerActive && !dragging) return;
    pointerActive = false;
    dragging = false;
    if (hovered === -1) paused = false;
    setTimeout(() => { dragMoved = false; }, 0);
    kick();
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('touchend', endDrag, { passive: true });
  window.addEventListener('touchcancel', endDrag, { passive: true });
  window.addEventListener('blur', endDrag);

  function frame(now: number) {
    if (!half) measure(true);
    const dt = lastT ? Math.min(48, now - lastT) / 16.667 : 1;
    lastT = now;
    const targetSpeed = paused || dragging ? 0 : 0.72;
    speed += (targetSpeed - speed) * Math.min(1, 0.08 * dt);
    if (!dragging) {
      x -= speed * dir * dt;
      wrapX();
    }
    track!.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;

    const mid = stageW / 2;
    const spread = Math.max(stageW * 0.42, 220);
    let bestIdx = -1;
    let bestFocus = -1;

    for (let i = 0; i < cards.length; i++) {
      const cx = centers[i] + x;
      const d = Math.min(1, Math.abs(cx - mid) / spread);
      const focus = Math.pow(Math.cos(d * Math.PI * 0.5), 1.6);
      if (focus > bestFocus) { bestFocus = focus; bestIdx = i; }

      let targetScale: number;
      let targetOp: number;
      if (hovered !== -1) {
        targetScale = i === hovered ? 1.12 : 0.85;
        targetOp = i === hovered ? 1 : 0.56;
      } else {
        targetScale = 0.84 + focus * 0.26; // 0.84 edges -> 1.10 center
        targetOp = 0.6 + focus * 0.4;
      }
      const st = state[i];
      const easeK = Math.min(1, 0.12 * dt);
      st.scale += (targetScale - st.scale) * easeK;
      st.op += (targetOp - st.op) * easeK;
      const el = cards[i];
      el.style.transform = `scale(${st.scale.toFixed(4)})`;
      el.style.opacity = st.op.toFixed(3);
    }

    const activeIdx = hovered !== -1 ? hovered : bestIdx;
    for (let i = 0; i < cards.length; i++) {
      const isHot = i === activeIdx;
      cards[i].classList.toggle('is-active', isHot);
      cards[i].style.zIndex = isHot ? '10' : '1';
    }

    raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0;
  }

  function kick() {
    if (!raf && visible && !document.hidden) {
      lastT = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  const checkVisible = () => {
    const r = root.getBoundingClientRect();
    const inView = r.bottom > -120 && r.top < window.innerHeight + 120;
    if (inView !== visible) {
      visible = inView;
      if (visible) {
        if (!half) measure(true);
        kick();
      }
    } else if (visible && !raf && !document.hidden) {
      kick();
    }
  };

  new ResizeObserver(() => { measure(); kick(); }).observe(stage);
  document.fonts?.ready.then(() => { measure(true); kick(); });
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) {
      if (!half) measure(true);
      kick();
    }
  }, { rootMargin: '120px 0px' }).observe(root);
  window.addEventListener('scroll', checkVisible, { passive: true });
  window.addEventListener('pageshow', () => { endDrag(); hovered = -1; paused = false; checkVisible(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVisible(); });
  measure(true);
  checkVisible();
}

/* ---------- 6. Morphing floating navbar with sliding pill & scrollspy ---------- */
export function kineticNav(header: HTMLElement | null) {
  if (!header) return;
  const nav = header.querySelector<HTMLElement>('nav');
  if (!nav) return;
  const links = [...nav.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
  if (!links.length) return;

  const pill = document.createElement('span');
  pill.className = 'nav-pill';
  pill.setAttribute('aria-hidden', 'true');
  nav.prepend(pill);

  const progress = document.createElement('span');
  progress.className = 'nav-progress';
  progress.setAttribute('aria-hidden', 'true');
  header.append(progress);

  const targets = links.map((a) => ({
    a,
    sec: document.getElementById(a.getAttribute('href')!.slice(1)),
  }));

  let activeLink: HTMLAnchorElement | null = null;
  let hoverLink: HTMLAnchorElement | null = null;
  let raf = 0;

  const placePill = (el: HTMLAnchorElement | null) => {
    if (!el || el.offsetWidth === 0) {
      pill.style.opacity = '0';
      return;
    }
    pill.style.opacity = '1';
    pill.style.width = `${el.offsetWidth}px`;
    pill.style.transform = `translate3d(${el.offsetLeft}px, 0, 0)`;
  };

  const syncScroll = () => {
    raf = 0;
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 36);

    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(1, Math.max(0, y / max));
    progress.style.transform = `scaleX(${pct.toFixed(4)})`;

    const cutoff = window.innerHeight * 0.36;
    let next: HTMLAnchorElement | null = null;
    if (y + window.innerHeight >= document.documentElement.scrollHeight - 24) {
      next = targets[targets.length - 1]?.a ?? null;
    } else {
      for (const { a, sec } of targets) {
        if (!sec) continue;
        if (sec.getBoundingClientRect().top <= cutoff) next = a;
      }
    }

    if (next !== activeLink) {
      activeLink = next;
      for (const { a } of targets) {
        const isHot = a === activeLink;
        a.classList.toggle('is-active', isHot);
        if (isHot) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      }
    }
    if (!hoverLink) placePill(activeLink);
  };

  const scheduleSync = () => { if (!raf) raf = requestAnimationFrame(syncScroll); };

  const wireSmoothAnchor = (a: HTMLAnchorElement) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href')?.slice(1);
      const sec = id ? document.getElementById(id) : null;
      if (!sec) return;
      e.preventDefault();
      const behavior: ScrollBehavior = 'smooth';
      const scrollToTarget = (b: ScrollBehavior) => {
        const offset = Math.max(76, header.getBoundingClientRect().height + 16);
        const top = Math.max(0, sec.getBoundingClientRect().top + window.scrollY - offset);
        window.scrollTo({ top, behavior: b });
      };
      scrollToTarget(behavior);
      history.replaceState(null, '', `#${id}`);
      setTimeout(() => {
        const rect = sec.getBoundingClientRect();
        const nearBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 8;
        if (!nearBottom && Math.abs(rect.top - 92) > 48) {
          scrollToTarget('smooth');
        }
      }, 420);
    });
  };

  for (const a of links) {
    a.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      hoverLink = a; placePill(a);
    });
    a.addEventListener('focus', () => { hoverLink = a; placePill(a); });
    wireSmoothAnchor(a);
  }
  document.querySelectorAll<HTMLAnchorElement>('.hero a[href^="#"]').forEach(wireSmoothAnchor);
  nav.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    hoverLink = null; placePill(activeLink);
  });
  nav.addEventListener('focusout', (e) => {
    if (!nav.contains(e.relatedTarget as Node | null)) {
      hoverLink = null;
      placePill(activeLink);
    }
  });

  if (finePointer()) {
    header.querySelectorAll<HTMLElement>('.wordmark, .ctl').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const dx = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 3.5;
        const dy = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * 2.5;
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  window.addEventListener('scroll', scheduleSync, { passive: true });
  window.addEventListener('resize', () => { placePill(hoverLink ?? activeLink); scheduleSync(); }, { passive: true });
  header.addEventListener('transitionend', () => placePill(hoverLink ?? activeLink));
  document.fonts?.ready.then(() => placePill(hoverLink ?? activeLink));
  syncScroll();
}
