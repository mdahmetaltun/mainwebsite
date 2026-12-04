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
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (x: number, y: number, z: number) => P[P[P[x & 255] + (y & 255)] + (z & 255)] / 255;

function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = fade(xf), v = fade(yf), w = fade(zf);
  const c000 = hash(xi, yi, zi), c100 = hash(xi + 1, yi, zi);
  const c010 = hash(xi, yi + 1, zi), c110 = hash(xi + 1, yi + 1, zi);
  const c001 = hash(xi, yi, zi + 1), c101 = hash(xi + 1, yi, zi + 1);
  const c011 = hash(xi, yi + 1, zi + 1), c111 = hash(xi + 1, yi + 1, zi + 1);
  return lerp(
    lerp(lerp(c000, c100, u), lerp(c010, c110, u), v),
    lerp(lerp(c001, c101, u), lerp(c011, c111, u), v),
    w,
  );
}

interface Palette { line: string; accent: string; }

export function startContours(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let CELL = window.innerWidth < 768 ? 16 : 12;
  const LEVELS = 14;
  let w = 0, h = 0, cols = 0, rows = 0, dpr = 1;
  let field = new Float32Array(0);
  let palette: Palette = readPalette();
  const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, strength: 0, target: 0 };
  let t = Math.random() * 100;
  let running = false;
  let visible = true;
  let raf = 0;

  function readPalette(): Palette {
    const cs = getComputedStyle(document.documentElement);
    return {
      line: cs.getPropertyValue('--contour').trim() || 'rgba(19,35,58,.22)',
      accent: cs.getPropertyValue('--cobalt').trim() || '#2B50E8',
    };
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    CELL = window.innerWidth < 768 ? 16 : 12;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = rect.width; h = rect.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(w / CELL) + 1;
    rows = Math.ceil(h / CELL) + 1;
    field = new Float32Array(cols * rows);
    draw();
  }

  function sample() {
    const sc = 0.0042;
    const r2 = 170 * 170;
    for (let j = 0; j < rows; j++) {
      const y = j * CELL;
      for (let i = 0; i < cols; i++) {
        const x = i * CELL;
        let v = noise3(x * sc, y * sc, t) * 0.72 + noise3(x * sc * 2.3, y * sc * 2.3, t * 1.6 + 9) * 0.28;
        if (pointer.strength > 0.001) {
          const dx = x - pointer.x, dy = y - pointer.y;
          v += Math.exp(-(dx * dx + dy * dy) / r2) * 0.3 * pointer.strength;
        }
        field[j * cols + i] = v;
      }
    }
  }

  function draw() {
    if (!w || !h) return;
    sample();
    ctx!.clearRect(0, 0, w, h);
    ctx!.lineCap = 'round';
    for (let l = 1; l < LEVELS; l++) {
      const iso = 0.18 + (l / LEVELS) * 0.78;
      const isAccent = l === 9;
      ctx!.beginPath();
      ctx!.strokeStyle = isAccent ? palette.accent : palette.line;
      ctx!.lineWidth = isAccent ? 1.6 : l % 4 === 0 ? 1.15 : 0.7;
      for (let j = 0; j < rows - 1; j++) {
        for (let i = 0; i < cols - 1; i++) {
          const a = field[j * cols + i], b = field[j * cols + i + 1];
          const c = field[(j + 1) * cols + i + 1], d = field[(j + 1) * cols + i];
          const idx = (a > iso ? 8 : 0) | (b > iso ? 4 : 0) | (c > iso ? 2 : 0) | (d > iso ? 1 : 0);
          if (idx === 0 || idx === 15) continue;
          const x = i * CELL, y = j * CELL;
          const top = x + CELL * ((iso - a) / (b - a));
          const right = y + CELL * ((iso - b) / (c - b));
          const bottom = x + CELL * ((iso - d) / (c - d));
          const left = y + CELL * ((iso - a) / (d - a));
          const seg = (x1: number, y1: number, x2: number, y2: number) => { ctx!.moveTo(x1, y1); ctx!.lineTo(x2, y2); };
          switch (idx) {
            case 1: case 14: seg(x, left, bottom, y + CELL); break;
            case 2: case 13: seg(bottom, y + CELL, x + CELL, right); break;
            case 3: case 12: seg(x, left, x + CELL, right); break;
            case 4: case 11: seg(top, y, x + CELL, right); break;
            case 5: seg(x, left, top, y); seg(bottom, y + CELL, x + CELL, right); break;
            case 6: case 9: seg(top, y, bottom, y + CELL); break;
            case 7: case 8: seg(x, left, top, y); break;
            case 10: seg(top, y, x + CELL, right); seg(x, left, bottom, y + CELL); break;
          }
        }
      }
      ctx!.stroke();
    }
  }

  function frame() {
    if (!running) return;
    t += 0.0026;
    pointer.x += (pointer.tx - pointer.x) * 0.12;
    pointer.y += (pointer.ty - pointer.y) * 0.12;
    pointer.strength += (pointer.target - pointer.strength) * 0.06;
    draw();
    raf = requestAnimationFrame(frame);
  }

  function update() {
    const shouldRun = visible && !document.hidden;
    if (shouldRun && !running) { running = true; raf = requestAnimationFrame(frame); }
    if (!shouldRun && running) { running = false; cancelAnimationFrame(raf); }
  }

  const host = canvas.parentElement ?? canvas;
  const setPointer = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    pointer.tx = e.clientX - r.left;
    pointer.ty = e.clientY - r.top;
    if (pointer.x < -999) { pointer.x = pointer.tx; pointer.y = pointer.ty; }
    pointer.target = 1;
  };
  host.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' && pointer.target === 0) return;
    setPointer(e);
  });
  host.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') setPointer(e);
  });
  const clearPointer = () => { pointer.target = 0; };
  host.addEventListener('pointerleave', clearPointer);
  host.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') clearPointer(); });
  host.addEventListener('pointercancel', clearPointer);

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  const repaint = () => { palette = readPalette(); draw(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
  window.addEventListener('themechange', repaint);

  resize();
  update();
}
