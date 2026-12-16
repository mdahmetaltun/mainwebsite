// Rotating 3D molecule (heavy atoms from PubChem conformers) that morphs between
// the molecules of the owner's own research. Drag to turn, buttons to switch.

type Atom = [string, number, number, number];
interface Mol { atoms: Atom[]; bonds: [number, number, number][] }

export interface MolInfo { key: string; name: string; formula: string; story: string }

const RADIUS: Record<string, number> = { C: 0.38, N: 0.45, O: 0.47, F: 0.44, S: 0.55, Cl: 0.55 };

export async function startMolecule(root: HTMLElement, list: MolInfo[]) {
  const canvas = root.querySelector('canvas')!;
  const ctx = canvas.getContext('2d')!;
  const caption = root.querySelector<HTMLElement>('.mol-caption')!;
  const picker = root.querySelector<HTMLElement>('.mol-picker')!;

  const v = list.map((m) => m.key).join(',');
  let data: Record<string, Mol>;
  try {
    const res = await fetch(`/data/molecules.json?v=${encodeURIComponent(v)}`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(String(res.status));
    data = await res.json();
  } catch { root.hidden = true; return; }
  list = list.filter((m) => data[m.key]);
  if (!list.length) { root.hidden = true; return; }

  const css = () => {
    const cs = getComputedStyle(document.documentElement);
    const v = (n: string) => cs.getPropertyValue(n).trim();
    return { ink: v('--ink'), paper: v('--paper'), accent: v('--cobalt'), yellow: v('--saffron'), green: v('--lichen') };
  };
  let pal = css();
  const color = (el: string) => (el === 'O' ? pal.accent : el === 'N' ? pal.yellow : el === 'S' ? pal.yellow : el === 'Cl' || el === 'F' ? pal.green : pal.ink);

  // Morph state: every slot interpolates from its old to its new position.
  let cur = 0;
  let from: Atom[] = [], to: Atom[] = data[list[0].key].atoms, bonds = data[list[0].key].bonds;
  let t = 1; // morph progress 0..1
  let rotY = 0.6, rotX = -0.35, velY = 0.004, dragging = false, lx = 0, ly = 0, idle = 0;
  let w = 0, h = 0, scale = 1, fit = 1, raf = 0, lastT = 0, visible = true;

  interface ProjAtom { el: string; i: number; x: number; y: number; z: number; p: number }
  const morphBuf: Atom[] = [];
  const projPool: ProjAtom[] = [];
  const projSorted: ProjAtom[] = [];

  const calcFit = (atoms: Atom[]) => {
    let rXZ = 0, rY = 0, r3 = 0;
    for (const [, x, y, z] of atoms) {
      rXZ = Math.max(rXZ, Math.hypot(x, z));
      rY = Math.max(rY, Math.abs(y));
      r3 = Math.max(r3, Math.hypot(x, y, z));
    }
    const eXZ = rXZ + 0.45;
    const eY = Math.max(rY, r3 * 0.72) + 0.45;
    const e3 = (r3 + 0.45) * 0.9;
    return Math.min((w * 0.455) / eXZ, (h * 0.465) / eY, (Math.min(w, h) * 0.51) / e3);
  };

  picker.innerHTML = list.map((m, i) => `<button type="button" class="mol-btn" aria-pressed="${i === 0}" data-i="${i}">${m.name}</button>`).join('');
  const setCaption = (m: MolInfo) => { caption.innerHTML = `<b>${m.name}</b> <span class="mol-formula">${m.formula}</span><br />${m.story}`; };
  setCaption(list[0]);

  function select(i: number) {
    if (i === cur) return;
    const m = data[list[i].key];
    if (!m) return;
    from = currentAtoms().map((a) => [a[0], a[1], a[2], a[3]] as Atom);
    cur = i;
    to = m.atoms; bonds = m.bonds;
    fit = calcFit(to);
    t = 0;
    picker.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    setCaption(list[i]);
    kick();
  }
  picker.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('.mol-btn');
    if (b) { idle = 0; select(Number(b.dataset.i)); }
  });

  const ease = (x: number) => 1 - Math.pow(1 - x, 3);
  function currentAtoms(): Atom[] {
    if (t >= 1) return to;
    const k = ease(t), n = Math.max(from.length, to.length);
    morphBuf.length = n;
    for (let i = 0; i < n; i++) {
      const a = from[i], b = to[i];
      const ax = a ? a[1] : 0, ay = a ? a[2] : 0, az = a ? a[3] : 0;
      const bx = b ? b[1] : 0, by = b ? b[2] : 0, bz = b ? b[3] : 0;
      const el = k < 0.5 ? (a ? a[0] : 'C') : (b ? b[0] : 'C');
      let slot = morphBuf[i];
      if (!slot) slot = morphBuf[i] = [el, 0, 0, 0];
      else slot[0] = el;
      slot[1] = ax + (bx - ax) * k;
      slot[2] = ay + (by - ay) * k;
      slot[3] = az + (bz - az) * k;
    }
    return morphBuf;
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fit = calcFit(to);
    if (scale === 1) scale = fit;
    draw();
  }

  function draw() {
    if (!w) return;
    const pts = currentAtoms();
    const n = pts.length;
    const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
    const hw = w * 0.5, hh = h * 0.5;
    projSorted.length = n;
    for (let i = 0; i < n; i++) {
      const [el, x, y, z] = pts[i];
      const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
      const y2 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
      const p = 9 / (9 + z2 * 0.35);
      let slot = projPool[i];
      if (!slot) slot = projPool[i] = { el, i, x: 0, y: 0, z: 0, p: 0 };
      slot.el = el; slot.i = i;
      slot.x = hw + x1 * scale * p;
      slot.y = hh + y2 * scale * p;
      slot.z = z2; slot.p = p;
      projSorted[i] = slot;
    }
    ctx.clearRect(0, 0, w, h);
    // bonds only once the morph is mostly done, so they never connect the wrong atoms
    const bondAlpha = t >= 1 ? 1 : Math.max(0, (ease(t) - 0.6) / 0.4);
    if (bondAlpha > 0) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = pal.ink;
      for (let bi = 0; bi < bonds.length; bi++) {
        const [a, b, order] = bonds[bi];
        if (a >= n || b >= n) continue;
        const A = projPool[a], B = projPool[b];
        const depth = (A.z + B.z) * 0.5;
        ctx.globalAlpha = bondAlpha * (0.35 + 0.65 * Math.min(1, Math.max(0, (6 - depth) / 10)));
        ctx.lineWidth = 2.6 * ((A.p + B.p) * 0.5);
        const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * 3.6, ny = (dx / len) * 3.6;
        ctx.beginPath();
        if (order === 2) {
          ctx.moveTo(A.x - nx, A.y - ny); ctx.lineTo(B.x - nx, B.y - ny);
          ctx.moveTo(A.x + nx, A.y + ny); ctx.lineTo(B.x + nx, B.y + ny);
        } else if (order === 3) {
          ctx.moveTo(A.x - nx * 1.6, A.y - ny * 1.6); ctx.lineTo(B.x - nx * 1.6, B.y - ny * 1.6);
          ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y);
          ctx.moveTo(A.x + nx * 1.6, A.y + ny * 1.6); ctx.lineTo(B.x + nx * 1.6, B.y + ny * 1.6);
        } else {
          ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y);
        }
        ctx.stroke();
      }
    }
    // atoms, back to front
    projSorted.sort((a, b) => b.z - a.z);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let lastFontSize = -1;
    for (let i = 0; i < n; i++) {
      const q = projSorted[i];
      const hetero = q.el !== 'C';
      const r = (RADIUS[q.el] ?? 0.36) * scale * q.p * (hetero ? 1 : 0.62);
      const fade = 0.45 + 0.55 * Math.min(1, Math.max(0, (6 - q.z) / 10));
      ctx.globalAlpha = fade;
      ctx.fillStyle = color(q.el);
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill();
      if (hetero) {
        ctx.lineWidth = 2.8; ctx.strokeStyle = pal.paper; ctx.stroke();
        if (r > 9) {
          const fs = Math.round(r * 0.95);
          if (fs !== lastFontSize) {
            ctx.font = `700 ${fs}px "Bricolage Grotesque", sans-serif`;
            lastFontSize = fs;
          }
          ctx.fillStyle = q.el === 'O' ? '#fff' : pal.ink;
          ctx.fillText(q.el, q.x, q.y + 1);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function frame(now: number) {
    if (!visible || document.hidden) { raf = 0; return; }
    if (lastT && now - lastT < 15.5) {
      raf = requestAnimationFrame(frame);
      return;
    }
    const dt = lastT ? Math.min(48, now - lastT) / 16.667 : 1;
    lastT = now;
    if (t < 1) t = Math.min(1, t + 0.018 * dt);
    scale += (fit - scale) * Math.min(1, 0.06 * dt);
    if (!dragging) {
      rotY += velY * dt;
      velY += (0.004 - velY) * Math.min(1, 0.02 * dt); // ease back to the idle spin after a flick
      rotX += (-0.35 - rotX) * Math.min(1, 0.01 * dt);
    }
    draw();
    idle += dt;
    if (idle > 60 * 9) { idle = 0; select((cur + 1) % list.length); } // tour the molecules
    raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0;
  }
  function kick() {
    if (!raf && visible && !document.hidden) {
      lastT = 0;
      raf = requestAnimationFrame(frame);
    } else if (!raf) {
      draw();
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; lx = e.clientX; ly = e.clientY; idle = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    kick();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    rotY += dx * 0.01; rotX += dy * 0.01; velY = dx * 0.002;
  });
  const end = () => { dragging = false; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  const repaint = () => { pal = css(); draw(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
  window.addEventListener('themechange', repaint);
  resize();
  kick();
}
