// Living topographic field: animated 3D value-noise, contoured with marching squares.
// The pointer raises a soft hill in the field, so the lines bend around it.

const P = new Uint8Array(512);
{
  const p = Array.from({ length: 256 }, (_, i) => i);
  let s = 1337;
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const INV255 = 1 / 255;

interface Palette { line: string; accent: string; }

export function startContours(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let CELL = window.innerWidth < 768 ? 16 : 12;
  const LEVELS = 14;
  const ISO_BASE = 0.18;
  const ISO_SPAN = 0.78;
  const INV_STEP = LEVELS / ISO_SPAN;
  const ISOS = new Float32Array(LEVELS);
  for (let l = 1; l < LEVELS; l++) ISOS[l] = ISO_BASE + (l / LEVELS) * ISO_SPAN;

  let w = 0, h = 0, cols = 0, rows = 0, dpr = 1;
  let field = new Float32Array(0);

  // Precomputed grid noise tables (only z changes per frame; x/y hashes and fades stay constant).
  let o1h00 = new Uint8Array(0), o1h10 = new Uint8Array(0), o1h01 = new Uint8Array(0), o1h11 = new Uint8Array(0);
  let o2h00 = new Uint8Array(0), o2h10 = new Uint8Array(0), o2h01 = new Uint8Array(0), o2h11 = new Uint8Array(0);
  let o1u = new Float32Array(0), o1v = new Float32Array(0);
  let o2u = new Float32Array(0), o2v = new Float32Array(0);

  // Per-level segment buffers: [x1, y1, x2, y2, ...] reused across frames (zero allocations).
  let segBufs: Float32Array[] = Array.from({ length: LEVELS }, () => new Float32Array(1024));
  const segLens = new Int32Array(LEVELS);

  let palette: Palette = readPalette();
  const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, strength: 0, target: 0 };
  let t = Math.random() * 100;
  let running = false;
  let visible = true;
  let raf = 0;
  let lastT = 0;
  let bootTimer = 0;
  let bootReady = false;
  let rectCache = canvas.getBoundingClientRect();
  let rectDirty = false;

  function readPalette(): Palette {
    const cs = getComputedStyle(document.documentElement);
    return {
      line: cs.getPropertyValue('--contour').trim() || 'rgba(19,35,58,.22)',
      accent: cs.getPropertyValue('--cobalt').trim() || '#2B50E8',
    };
  }

  function buildGridTables() {
    const sc1 = 0.0042;
    const sc2 = sc1 * 2.3;
    const total = cols * rows;
    o1h00 = new Uint8Array(total); o1h10 = new Uint8Array(total);
    o1h01 = new Uint8Array(total); o1h11 = new Uint8Array(total);
    o2h00 = new Uint8Array(total); o2h10 = new Uint8Array(total);
    o2h01 = new Uint8Array(total); o2h11 = new Uint8Array(total);
    o1u = new Float32Array(cols); o1v = new Float32Array(rows);
    o2u = new Float32Array(cols); o2v = new Float32Array(rows);

    const xi1 = new Int32Array(cols), xi2 = new Int32Array(cols);
    for (let i = 0; i < cols; i++) {
      const x = i * CELL;
      const fx1 = x * sc1; const ix1 = Math.floor(fx1); xi1[i] = ix1 & 255; o1u[i] = fade(fx1 - ix1);
      const fx2 = x * sc2; const ix2 = Math.floor(fx2); xi2[i] = ix2 & 255; o2u[i] = fade(fx2 - ix2);
    }
    for (let j = 0; j < rows; j++) {
      const y = j * CELL;
      const fy1 = y * sc1; const iy1 = Math.floor(fy1); const y1a = iy1 & 255; const y1b = (iy1 + 1) & 255; o1v[j] = fade(fy1 - iy1);
      const fy2 = y * sc2; const iy2 = Math.floor(fy2); const y2a = iy2 & 255; const y2b = (iy2 + 1) & 255; o2v[j] = fade(fy2 - iy2);
      const rowOff = j * cols;
      for (let i = 0; i < cols; i++) {
        const idx = rowOff + i;
        const p1a = P[xi1[i]], p1b = P[(xi1[i] + 1) & 255];
        o1h00[idx] = P[p1a + y1a]; o1h10[idx] = P[p1b + y1a];
        o1h01[idx] = P[p1a + y1b]; o1h11[idx] = P[p1b + y1b];

        const p2a = P[xi2[i]], p2b = P[(xi2[i] + 1) & 255];
        o2h00[idx] = P[p2a + y2a]; o2h10[idx] = P[p2b + y2a];
        o2h01[idx] = P[p2a + y2b]; o2h11[idx] = P[p2b + y2b];
      }
    }
  }

  function resize() {
    rectCache = canvas.getBoundingClientRect();
    rectDirty = false;
    CELL = window.innerWidth < 768 ? 16 : 12;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = rectCache.width; h = rectCache.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(w / CELL) + 1;
    rows = Math.ceil(h / CELL) + 1;
    field = new Float32Array(cols * rows);
    buildGridTables();
    draw();
  }

  function sample() {
    const z1f = t;
    const z1i = Math.floor(z1f);
    const z1a = z1i & 255, z1b = (z1i + 1) & 255;
    const w1 = fade(z1f - z1i);

    const z2f = t * 1.6 + 9;
    const z2i = Math.floor(z2f);
    const z2a = z2i & 255, z2b = (z2i + 1) & 255;
    const w2 = fade(z2f - z2i);

    const hasPtr = pointer.strength > 0.001;
    const ptrX = pointer.x, ptrY = pointer.y;
    const ptrAmp = 0.3 * pointer.strength;
    const invR2 = 1 / (170 * 170);
    const maxD2 = 12 * 170 * 170;

    for (let j = 0; j < rows; j++) {
      const y = j * CELL;
      const dy = y - ptrY;
      const dy2 = dy * dy;
      const v1 = o1v[j];
      const v2 = o2v[j];
      const rowOff = j * cols;
      const rowNearPtr = hasPtr && dy2 < maxD2;

      for (let i = 0; i < cols; i++) {
        const k = rowOff + i;
        const u1 = o1u[i];
        const h1_00 = o1h00[k], h1_10 = o1h10[k], h1_01 = o1h01[k], h1_11 = o1h11[k];
        const a00 = P[h1_00 + z1a], a10 = P[h1_10 + z1a], a01 = P[h1_01 + z1a], a11 = P[h1_11 + z1a];
        const b00 = P[h1_00 + z1b], b10 = P[h1_10 + z1b], b01 = P[h1_01 + z1b], b11 = P[h1_11 + z1b];
        const x10 = a00 + (a10 - a00) * u1;
        const x11 = a01 + (a11 - a01) * u1;
        const y10 = x10 + (x11 - x10) * v1;
        const x20 = b00 + (b10 - b00) * u1;
        const x21 = b01 + (b11 - b01) * u1;
        const y11 = x20 + (x21 - x20) * v1;
        const n1 = (y10 + (y11 - y10) * w1) * INV255;

        const u2 = o2u[i];
        const h2_00 = o2h00[k], h2_10 = o2h10[k], h2_01 = o2h01[k], h2_11 = o2h11[k];
        const c00 = P[h2_00 + z2a], c10 = P[h2_10 + z2a], c01 = P[h2_01 + z2a], c11 = P[h2_11 + z2a];
        const d00 = P[h2_00 + z2b], d10 = P[h2_10 + z2b], d01 = P[h2_01 + z2b], d11 = P[h2_11 + z2b];
        const p10 = c00 + (c10 - c00) * u2;
        const p11 = c01 + (c11 - c01) * u2;
        const q10 = p10 + (p11 - p10) * v2;
        const p20 = d00 + (d10 - d00) * u2;
        const p21 = d01 + (d11 - d01) * u2;
        const q11 = p20 + (p21 - p20) * v2;
        const n2 = (q10 + (q11 - q10) * w2) * INV255;

        let val = n1 * 0.72 + n2 * 0.28;
        if (rowNearPtr) {
          const dx = i * CELL - ptrX;
          const d2 = dx * dx + dy2;
          if (d2 < maxD2) val += Math.exp(-d2 * invR2) * ptrAmp;
        }
        field[k] = val;
      }
    }
  }

  function pushSeg(l: number, x1: number, y1: number, x2: number, y2: number) {
    let buf = segBufs[l];
    const pos = segLens[l];
    if (pos + 4 > buf.length) {
      const next = new Float32Array(buf.length * 2);
      next.set(buf);
      buf = segBufs[l] = next;
    }
    buf[pos] = x1;
    buf[pos + 1] = y1;
    buf[pos + 2] = x2;
    buf[pos + 3] = y2;
    segLens[l] = pos + 4;
  }

  function draw() {
    if (!w || !h) return;
    sample();
    segLens.fill(0);

    // Single pass over cells: compute min/max once and only test levels that cross the cell.
    const colsM1 = cols - 1;
    const rowsM1 = rows - 1;
    for (let j = 0; j < rowsM1; j++) {
      const y = j * CELL;
      const y1 = y + CELL;
      const rowA = j * cols;
      const rowB = rowA + cols;
      for (let i = 0; i < colsM1; i++) {
        const a = field[rowA + i], b = field[rowA + i + 1];
        const c = field[rowB + i + 1], d = field[rowB + i];
        let lo = a < b ? a : b;
        if (c < lo) lo = c;
        if (d < lo) lo = d;
        let hi = a > b ? a : b;
        if (c > hi) hi = c;
        if (d > hi) hi = d;

        let lMin = Math.floor((lo - ISO_BASE) * INV_STEP);
        if (lMin < 1) lMin = 1;
        let lMax = Math.floor((hi - ISO_BASE) * INV_STEP);
        if (lMax >= LEVELS) lMax = LEVELS - 1;
        if (lMin > lMax) continue;

        const x = i * CELL;
        const x1 = x + CELL;
        for (let l = lMin; l <= lMax; l++) {
          const iso = ISOS[l];
          const idx = (a > iso ? 8 : 0) | (b > iso ? 4 : 0) | (c > iso ? 2 : 0) | (d > iso ? 1 : 0);
          if (idx === 0 || idx === 15) continue;
          switch (idx) {
            case 1: case 14:
              pushSeg(l, x, y + CELL * ((iso - a) / (d - a)), x + CELL * ((iso - d) / (c - d)), y1);
              break;
            case 2: case 13:
              pushSeg(l, x + CELL * ((iso - d) / (c - d)), y1, x1, y + CELL * ((iso - b) / (c - b)));
              break;
            case 3: case 12:
              pushSeg(l, x, y + CELL * ((iso - a) / (d - a)), x1, y + CELL * ((iso - b) / (c - b)));
              break;
            case 4: case 11:
              pushSeg(l, x + CELL * ((iso - a) / (b - a)), y, x1, y + CELL * ((iso - b) / (c - b)));
              break;
            case 5: {
              const top = x + CELL * ((iso - a) / (b - a));
              const right = y + CELL * ((iso - b) / (c - b));
              const bottom = x + CELL * ((iso - d) / (c - d));
              const left = y + CELL * ((iso - a) / (d - a));
              pushSeg(l, x, left, top, y);
              pushSeg(l, bottom, y1, x1, right);
              break;
            }
            case 6: case 9:
              pushSeg(l, x + CELL * ((iso - a) / (b - a)), y, x + CELL * ((iso - d) / (c - d)), y1);
              break;
            case 7: case 8:
              pushSeg(l, x, y + CELL * ((iso - a) / (d - a)), x + CELL * ((iso - a) / (b - a)), y);
              break;
            case 10: {
              const top = x + CELL * ((iso - a) / (b - a));
              const right = y + CELL * ((iso - b) / (c - b));
              const bottom = x + CELL * ((iso - d) / (c - d));
              const left = y + CELL * ((iso - a) / (d - a));
              pushSeg(l, top, y, x1, right);
              pushSeg(l, x, left, bottom, y1);
              break;
            }
          }
        }
      }
    }

    ctx!.clearRect(0, 0, w, h);
    ctx!.lineCap = 'round';
    for (let l = 1; l < LEVELS; l++) {
      const len = segLens[l];
      if (!len) continue;
      const buf = segBufs[l];
      const isAccent = l === 9;
      ctx!.beginPath();
      ctx!.strokeStyle = isAccent ? palette.accent : palette.line;
      ctx!.lineWidth = isAccent ? 1.6 : l % 4 === 0 ? 1.15 : 0.7;
      for (let p = 0; p < len; p += 4) {
        ctx!.moveTo(buf[p], buf[p + 1]);
        ctx!.lineTo(buf[p + 2], buf[p + 3]);
      }
      ctx!.stroke();
    }
  }

  function frame(now: number) {
    if (!running) return;
    // Cap at ~60fps so 120Hz displays don't double CPU work or run at 2x speed.
    if (lastT && now - lastT < 15.5) {
      raf = requestAnimationFrame(frame);
      return;
    }
    const dt = lastT ? Math.min(48, now - lastT) / 16.667 : 1;
    lastT = now;
    t += 0.0026 * dt;
    const pk = Math.min(1, 0.12 * dt);
    const sk = Math.min(1, 0.06 * dt);
    pointer.x += (pointer.tx - pointer.x) * pk;
    pointer.y += (pointer.ty - pointer.y) * pk;
    pointer.strength += (pointer.target - pointer.strength) * sk;
    draw();
    raf = requestAnimationFrame(frame);
  }

  function update() {
    const shouldRun = bootReady && visible && !document.hidden;
    if (shouldRun && !running) {
      running = true;
      lastT = 0;
      raf = requestAnimationFrame(frame);
    }
    if (!shouldRun && running) {
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  const host = canvas.parentElement ?? canvas;
  const setPointer = (e: PointerEvent) => {
    if (rectDirty) { rectCache = canvas.getBoundingClientRect(); rectDirty = false; }
    pointer.tx = e.clientX - rectCache.left;
    pointer.ty = e.clientY - rectCache.top;
    if (pointer.x < -999) { pointer.x = pointer.tx; pointer.y = pointer.ty; }
    pointer.target = 1;
    if (!bootReady) {
      window.clearTimeout(bootTimer);
      bootReady = true;
      update();
    }
  };
  host.addEventListener('pointerenter', () => { rectDirty = true; });
  host.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' && pointer.target === 0) return;
    setPointer(e);
  });
  host.addEventListener('pointerdown', (e) => {
    rectDirty = true;
    if (e.pointerType !== 'mouse') setPointer(e);
  });
  const clearPointer = () => { pointer.target = 0; };
  host.addEventListener('pointerleave', clearPointer);
  host.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') clearPointer(); });
  host.addEventListener('pointercancel', clearPointer);
  window.addEventListener('scroll', () => { if (visible) rectDirty = true; }, { passive: true });

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  const repaint = () => { palette = readPalette(); draw(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
  window.addEventListener('themechange', repaint);

  resize();
  // Draw one crisp static frame immediately, then begin motion after initial paint settles.
  bootTimer = window.setTimeout(() => {
    bootReady = true;
    update();
  }, 260);
}
