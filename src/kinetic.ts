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
  const state = chars.map(() => ({ w: 800, d: 82, tw: 800, td: 82, rx: 0, ry: 0, lastW: '800', lastD: '82.0' }));
  let px = -1e4, py = -1e4, raf = 0, active = false, measured = false;
  const hero = h1.closest('section') ?? document.body;

  // Read all character positions in one batch (never interleaved with style writes).
  const measureCenters = () => {
    const hr = h1.getBoundingClientRect();
    if (!hr.width) return;
    for (let k = 0; k < chars.length; k++) {
      const r = chars[k].getBoundingClientRect();
      state[k].rx = r.left + r.width * 0.5 - hr.left;
      state[k].ry = r.top + r.height * 0.5 - hr.top;
    }
    measured = true;
  };
  new ResizeObserver(() => { measured = false; }).observe(h1);
  document.fonts?.ready.then(() => { measured = false; });

  const tick = () => {
    if (!measured) measureCenters();
    const hr = h1.getBoundingClientRect();
    const relPx = px - hr.left;
    const relPy = py - hr.top;
    let moving = false;
    for (let k = 0; k < chars.length; k++) {
      const s = state[k];
      const dx = relPx - s.rx, dy = relPy - s.ry;
      const f = Math.exp(-(dx * dx + dy * dy) / (2 * 190 * 190)); // 0..1 proximity
      s.tw = active ? 280 + (1 - f) * 520 : 800; // close = thin, far = heavy
      s.td = active ? 75 + f * 25 : 82; // close = wide
      s.w += (s.tw - s.w) * 0.14;
      s.d += (s.td - s.d) * 0.14;
      if (Math.abs(s.tw - s.w) > 0.5 || Math.abs(s.td - s.d) > 0.05) moving = true;
      const wStr = s.w.toFixed(0);
      const dStr = s.d.toFixed(1);
      if (wStr !== s.lastW || dStr !== s.lastD) {
        s.lastW = wStr;
        s.lastD = dStr;
        chars[k].style.fontVariationSettings = `'wght' ${wStr}, 'wdth' ${dStr}, 'opsz' 96`;
      }
    }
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
  let x = 0, v = 0, lastY = scrollY, half = 0, raf = 0, visible = false, lastT = 0;
  const updateHalf = () => { half = track.scrollWidth / 2; };
  const kick = () => {
    if (visible && !raf && !document.hidden) { lastT = 0; raf = requestAnimationFrame(step); }
  };
  new ResizeObserver(updateHalf).observe(track);
  document.fonts?.ready.then(updateHalf);
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    band.classList.toggle('is-inview', visible);
    if (visible) {
      if (!half) updateHalf();
      kick();
    }
  }, { rootMargin: '80px 0px' }).observe(band);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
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
    <div class="pr-frame">${photo ? `<img src="${photo}" alt="Prof. Dr. Ahmet Altun kongrede konuşurken" width="720" height="900" loading="lazy" decoding="async" />` : ''}</div>
    <svg class="pr-trace" viewBox="0 0 400 460" aria-hidden="true">
      <path class="pr-outline" pathLength="100" d="M38 198 A162 162 0 0 1 362 198 L362 412 Q362 444 330 444 L70 444 Q38 444 38 412 Z" />
      <path class="pr-comet" pathLength="100" d="M38 198 A162 162 0 0 1 362 198 L362 412 Q362 444 330 444 L70 444 Q38 444 38 412 Z" />
      <path class="pr-comet pr-comet-2" pathLength="100" d="M38 198 A162 162 0 0 1 362 198 L362 412 Q362 444 330 444 L70 444 Q38 444 38 412 Z" />
    </svg>`;
  fig.classList.add('is-paused');
  new IntersectionObserver((entries) => {
    const inView = entries[entries.length - 1].isIntersecting;
    fig.classList.toggle('is-paused', !inView);
  }, { rootMargin: '120px 0px' }).observe(fig);
}

/* ---------- 5. Project showcase strip: gliding cards with center/hover focus ---------- */
export interface ReelItem {
  title: string;
  tag?: string;
  image: string;
  logo?: string;
  href: string;
  mobileImage?: string;
  mobileHref?: string;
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
    if (item.mobileImage && item.mobileHref) {
      return `<div class="reel-card has-mobile" data-idx="${idx}"${clone ? ' aria-hidden="true"' : ''}>
        <a class="reel-web-link" href="${esc(item.href)}"${attrs}${extra} draggable="false">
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
        </a>
        <a class="reel-phone-peek" href="${esc(item.mobileHref)}"${extra} title="${esc(item.title)} — Mobil Simülatör" aria-label="${esc(item.title)} Mobil Simülatör" draggable="false">
          <span class="reel-phone-frame">
            <img src="${esc(item.mobileImage)}" alt="" loading="lazy" decoding="async" draggable="false" />
          </span>
          <span class="reel-phone-tag"><span class="dual-live-dot" aria-hidden="true"></span>Mobil ▶</span>
        </a>
      </div>`;
    }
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

  const cards = [...track.querySelectorAll<HTMLElement>('.reel-card')];
  const state = cards.map(() => ({ scale: 0.9, op: 0.72, lastS: '', lastO: '' }));

  // Build manual navigation controls: header arrows + desktop side edge buttons.
  const isEn = document.documentElement.lang.toLowerCase().startsWith('en');
  const prevLabel = isEn ? 'Previous item' : 'Önceki';
  const nextLabel = isEn ? 'Next item' : 'Sonraki';
  const leftSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  const rightSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  const head = root.querySelector<HTMLElement>('.reel-head');
  const navButtons: { el: HTMLButtonElement; dir: -1 | 1 }[] = [];
  if (head && !head.querySelector('.reel-nav')) {
    const allLink = head.querySelector<HTMLElement>('.reel-all');
    const rightWrap = document.createElement('div');
    rightWrap.className = 'reel-head-right';
    const nav = document.createElement('div');
    nav.className = 'reel-nav';
    nav.setAttribute('role', 'group');
    nav.setAttribute('aria-label', isEn ? 'Carousel controls' : 'Kaydırma kontrolleri');
    nav.innerHTML = `
      <button type="button" class="reel-btn" data-dir="-1" aria-label="${prevLabel}" title="${prevLabel}">${leftSvg}</button>
      <button type="button" class="reel-btn" data-dir="1" aria-label="${nextLabel}" title="${nextLabel}">${rightSvg}</button>`;
    rightWrap.appendChild(nav);
    if (allLink) rightWrap.appendChild(allLink);
    head.appendChild(rightWrap);
    nav.querySelectorAll<HTMLButtonElement>('.reel-btn').forEach((btn) => {
      navButtons.push({ el: btn, dir: Number(btn.dataset.dir) as -1 | 1 });
    });
  }

  // Wrap stage in .reel-shell so edge arrow buttons sit outside the edge fade mask.
  let shell = root.querySelector<HTMLElement>('.reel-shell');
  if (!shell) {
    shell = document.createElement('div');
    shell.className = 'reel-shell';
    stage.parentNode?.insertBefore(shell, stage);
    shell.appendChild(stage);
    const leftEdge = document.createElement('button');
    leftEdge.type = 'button';
    leftEdge.className = 'reel-edge reel-edge-prev';
    leftEdge.setAttribute('aria-label', prevLabel);
    leftEdge.title = prevLabel;
    leftEdge.innerHTML = leftSvg;
    const rightEdge = document.createElement('button');
    rightEdge.type = 'button';
    rightEdge.className = 'reel-edge reel-edge-next';
    rightEdge.setAttribute('aria-label', nextLabel);
    rightEdge.title = nextLabel;
    rightEdge.innerHTML = rightSvg;
    shell.appendChild(leftEdge);
    shell.appendChild(rightEdge);
    navButtons.push({ el: leftEdge, dir: -1 }, { el: rightEdge, dir: 1 });
  }

  stage.tabIndex = 0;

  let stageW = 0;
  let cardHalfW = 220;
  let half = 0;
  let centers: number[] = [];
  let prevActiveIdx = -1;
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
  let dragVel = 0;
  let flingVel = 0;
  let nudgeRemaining = 0;
  let holdDir: -1 | 0 | 1 = 0;
  let manualUntil = 0;
  let raf = 0;
  let lastT = 0;
  let visible = false;

  const cardStride = () =>
    cards.length > 1 ? Math.max(220, cards[1].offsetLeft - cards[0].offsetLeft) : 340;

  function step(direction: -1 | 1) {
    if (!half) measure(true);
    // direction = 1 (next / right arrow) shifts track left (-stride);
    // direction = -1 (prev / left arrow) shifts track right (+stride).
    nudgeRemaining += -direction * cardStride();
    flingVel = 0;
    manualUntil = performance.now() + 1400;
    kick();
  }

  // Wire click + press-and-hold scrubbing on all prev/next buttons.
  navButtons.forEach(({ el, dir: btnDir }) => {
    let holdTimer = 0;
    let didHold = false;
    const clearHold = () => {
      if (holdTimer) {
        window.clearTimeout(holdTimer);
        holdTimer = 0;
      }
      if (holdDir === btnDir) {
        holdDir = 0;
        manualUntil = performance.now() + 1000;
      }
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      didHold = false;
      clearHold();
      holdTimer = window.setTimeout(() => {
        didHold = true;
        holdDir = btnDir;
        nudgeRemaining = 0;
        flingVel = 0;
        kick();
      }, 220);
    });
    el.addEventListener('pointerup', clearHold);
    el.addEventListener('pointerleave', clearHold);
    el.addEventListener('pointercancel', clearHold);
    el.addEventListener('click', () => {
      if (didHold) {
        didHold = false;
        return;
      }
      step(btnDir);
    });
  });

  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1);
    }
  });

  // Prevent browser's native link-drag ghost from interrupting mouse dragging.
  stage.addEventListener('dragstart', (e) => e.preventDefault());

  // Horizontal trackpad swipe or Shift + mouse wheel glides smoothly.
  stage.addEventListener(
    'wheel',
    (e) => {
      const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (!horiz && !e.shiftKey) return;
      e.preventDefault();
      const delta = horiz ? e.deltaX : e.deltaY;
      x -= delta * 1.15;
      wrapX();
      nudgeRemaining = 0;
      flingVel = 0;
      manualUntil = performance.now() + 1200;
      kick();
    },
    { passive: false },
  );

  function measure(force = false) {
    const nextW = stage!.clientWidth;
    if (!force && half > 0 && Math.abs(nextW - stageW) < 2) return;
    stageW = nextW;
    track!.style.transform = 'none';
    const firstHalf = cards.length / 2;
    const first = cards[0];
    const nextCycle = cards[firstHalf];
    if (first) cardHalfW = first.offsetWidth * 0.5 || 220;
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
    card.addEventListener('focusin', () => {
      if (!card.querySelector(':focus-visible') && !card.matches(':focus-visible')) return;
      hovered = i; paused = true; kick();
    });
    card.addEventListener('focusout', () => {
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
    dragVel = 0;
    flingVel = 0;
    nudgeRemaining = 0;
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
    dragVel = dragVel * 0.55 + dx * 0.45;
    if (Math.abs(e.clientX - dragStartX) > 6) dragMoved = true;
    x += dx;
    wrapX();
  });
  const endDrag = () => {
    if (!pointerActive && !dragging) return;
    const moved = dragMoved;
    pointerActive = false;
    dragging = false;
    if (hovered === -1) paused = false;
    if (moved) {
      flingVel = Math.max(-28, Math.min(28, dragVel));
      manualUntil = performance.now() + 900;
    }
    dragVel = 0;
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
    const manualActive =
      dragging ||
      holdDir !== 0 ||
      Math.abs(nudgeRemaining) > 0.4 ||
      Math.abs(flingVel) > 0.25 ||
      now < manualUntil;
    const targetSpeed = paused || manualActive ? 0 : 0.72;
    speed += (targetSpeed - speed) * Math.min(1, 0.08 * dt);
    if (!dragging) {
      if (holdDir !== 0) {
        x += -holdDir * 10.5 * dt;
        wrapX();
      } else if (Math.abs(nudgeRemaining) > 0.4) {
        const move = nudgeRemaining * Math.min(1, 0.17 * dt);
        x += move;
        nudgeRemaining -= move;
        if (Math.abs(nudgeRemaining) <= 0.4) nudgeRemaining = 0;
        wrapX();
      } else if (Math.abs(flingVel) > 0.25) {
        x += flingVel * dt;
        flingVel *= Math.pow(0.92, dt);
        if (Math.abs(flingVel) <= 0.25) flingVel = 0;
        wrapX();
      } else {
        x -= speed * dir * dt;
        wrapX();
      }
    }
    track!.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;

    const mid = stageW * 0.5;
    const spread = Math.max(stageW * 0.42, 220);
    const visMin = -cardHalfW - 80;
    const visMax = stageW + cardHalfW + 80;
    const easeK = Math.min(1, 0.12 * dt);
    let bestIdx = -1;
    let bestFocus = -1;

    for (let i = 0; i < cards.length; i++) {
      const cx = centers[i] + x;
      const inWindow = cx >= visMin && cx <= visMax;
      const d = Math.min(1, Math.abs(cx - mid) / spread);
      const focus = d < 1 ? Math.pow(Math.cos(d * Math.PI * 0.5), 1.6) : 0;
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
      if (!inWindow && i !== hovered) {
        st.scale = targetScale;
        st.op = targetOp;
        continue;
      }
      st.scale += (targetScale - st.scale) * easeK;
      st.op += (targetOp - st.op) * easeK;
      const sStr = st.scale.toFixed(4);
      const oStr = st.op.toFixed(3);
      const el = cards[i];
      if (sStr !== st.lastS) {
        st.lastS = sStr;
        el.style.transform = `scale(${sStr})`;
      }
      if (oStr !== st.lastO) {
        st.lastO = oStr;
        el.style.opacity = oStr;
      }
    }

    const activeIdx = hovered !== -1 ? hovered : bestIdx;
    if (activeIdx !== prevActiveIdx) {
      if (prevActiveIdx >= 0 && cards[prevActiveIdx]) {
        cards[prevActiveIdx].classList.remove('is-active');
        cards[prevActiveIdx].style.zIndex = '1';
      }
      if (activeIdx >= 0 && cards[activeIdx]) {
        cards[activeIdx].classList.add('is-active');
        cards[activeIdx].style.zIndex = '10';
      }
      prevActiveIdx = activeIdx;
    }

    raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0;
  }

  function kick() {
    if (!raf && visible && !document.hidden) {
      lastT = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  new ResizeObserver(() => {
    if (!visible) { stageW = 0; return; }
    measure();
    kick();
  }).observe(stage);
  document.fonts?.ready.then(() => { if (visible) { measure(true); kick(); } });
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    root.classList.toggle('is-inview', visible);
    if (visible) {
      if (!half || !stageW) measure(true);
      kick();
    }
  }, { rootMargin: '120px 0px' }).observe(root);
  window.addEventListener('pageshow', () => { endDrag(); hovered = -1; paused = false; kick(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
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
  let wasScrolled = false;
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
    // Batch all layout reads before any DOM writes to prevent forced reflows.
    const y = window.scrollY;
    const vh = window.innerHeight;
    const docH = document.documentElement.scrollHeight;
    const max = Math.max(1, docH - vh);
    const pct = Math.min(1, Math.max(0, y / max));

    const cutoff = vh * 0.36;
    let next: HTMLAnchorElement | null = null;
    if (y + vh >= docH - 24) {
      next = targets[targets.length - 1]?.a ?? null;
    } else {
      for (const { a, sec } of targets) {
        if (!sec) continue;
        if (sec.getBoundingClientRect().top <= cutoff) next = a;
      }
    }

    const scrolled = y > 36;
    const scrolledChanged = scrolled !== wasScrolled;
    if (scrolledChanged) {
      wasScrolled = scrolled;
      header.classList.toggle('is-scrolled', scrolled);
    }
    progress.style.transform = `scaleX(${pct.toFixed(4)})`;

    const activeChanged = next !== activeLink;
    if (activeChanged) {
      activeLink = next;
      for (const { a } of targets) {
        const isHot = a === activeLink;
        a.classList.toggle('is-active', isHot);
        if (isHot) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      }
    }
    if (!hoverLink && (activeChanged || scrolledChanged)) placePill(activeLink);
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
      let cachedRect: DOMRect | null = null;
      el.addEventListener('pointerenter', () => { cachedRect = el.getBoundingClientRect(); });
      el.addEventListener('pointermove', (e) => {
        const r = cachedRect ?? el.getBoundingClientRect();
        const dx = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 3.5;
        const dy = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * 2.5;
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      el.addEventListener('pointerleave', () => { cachedRect = null; el.style.transform = ''; });
    });
  }

  window.addEventListener('scroll', scheduleSync, { passive: true });
  window.addEventListener('resize', () => { placePill(hoverLink ?? activeLink); scheduleSync(); }, { passive: true });
  header.addEventListener('transitionend', () => placePill(hoverLink ?? activeLink));
  document.fonts?.ready.then(() => placePill(hoverLink ?? activeLink));
  syncScroll();
}
