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
  let w = 0, h = 0, scale = 1, fit = 1, raf = 0, visible = true;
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
    const now = positions();
    from = now;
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
  function positions(): Atom[] {
    if (t >= 1) return to.map((a) => [...a] as Atom);
    const k = ease(t), n = Math.max(from.length, to.length);
    const out: Atom[] = [];
    for (let i = 0; i < n; i++) {
      const a = from[i] ?? ['C', 0, 0, 0], b = to[i] ?? ['C', 0, 0, 0];
      out.push([k < 0.5 ? a[0] : b[0], a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]);
    }
    return out;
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
    const pts = positions();
    const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
    const proj = pts.map(([el, x, y, z], i) => {
      const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
      const y2 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
      const p = 9 / (9 + z2 * 0.35);
      return { el, i, x: w / 2 + x1 * scale * p, y: h / 2 + y2 * scale * p, z: z2, p };
    });
    ctx.clearRect(0, 0, w, h);
    // bonds only once the morph is mostly done, so they never connect the wrong atoms
    const bondAlpha = t >= 1 ? 1 : Math.max(0, (ease(t) - 0.6) / 0.4);
    if (bondAlpha > 0) {
      ctx.lineCap = 'round';
      for (const [a, b, order] of bonds) {
        const A = proj[a], B = proj[b];
        if (!A || !B) continue;
        const depth = (A.z + B.z) / 2;
        ctx.strokeStyle = pal.ink;
        ctx.globalAlpha = bondAlpha * (0.35 + 0.65 * Math.min(1, Math.max(0, (6 - depth) / 10)));
        ctx.lineWidth = 2.6 * ((A.p + B.p) / 2);
        const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * 3.6, ny = (dx / len) * 3.6;
        const offs = order === 2 ? [-1, 1] : order === 3 ? [-1.6, 0, 1.6] : [0];
        ctx.beginPath();
        for (const o of offs) { ctx.moveTo(A.x + nx * o, A.y + ny * o); ctx.lineTo(B.x + nx * o, B.y + ny * o); }
        ctx.stroke();
      }
    }
    // atoms, back to front
    proj.sort((a, b) => b.z - a.z);
    for (const q of proj) {
      const hetero = q.el !== 'C';
      const r = (RADIUS[q.el] ?? 0.36) * scale * q.p * (hetero ? 1 : 0.62);
      const fade = 0.45 + 0.55 * Math.min(1, Math.max(0, (6 - q.z) / 10));
      ctx.globalAlpha = fade;
      ctx.fillStyle = color(q.el);
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill();
      if (hetero) {
        ctx.lineWidth = 2.8; ctx.strokeStyle = pal.paper; ctx.stroke();
        if (r > 9) {
          ctx.fillStyle = q.el === 'O' ? '#fff' : pal.ink;
          ctx.font = `700 ${Math.round(r * 0.95)}px "Bricolage Grotesque", sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(q.el, q.x, q.y + 1);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function frame() {
    if (t < 1) t = Math.min(1, t + 0.018);
    scale += (fit - scale) * 0.06;
    if (!dragging) {
      rotY += velY;
      velY += (0.004 - velY) * 0.02; // ease back to the idle spin after a flick
      rotX += (-0.35 - rotX) * 0.01;
    }
    draw();
    idle++;
    if (idle > 60 * 9) { idle = 0; select((cur + 1) % list.length); } // tour the molecules
    raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0;
  }
  function kick() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); else if (!raf) draw(); }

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
