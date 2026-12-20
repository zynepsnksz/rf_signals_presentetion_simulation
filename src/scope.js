// Osiloskop estetiğinde çizim yardımcıları ve panel iskeleti.
export const COL = {
  amber: '#ffb547', cyan: '#3fd0e0', mag: '#ff4f8b', text: '#ece9e4',
  dim: 'rgba(236,233,228,0.62)', mute: 'rgba(236,233,228,0.36)',
  grid: 'rgba(236,233,228,0.055)', grid2: 'rgba(236,233,228,0.13)',
  bg: 'rgba(8,9,11,0.78)', steel: '#8fa3a8',
};
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const MONO = (s, w = 400) => `${w} ${s}px "JetBrains Mono", ui-monospace, monospace`;
export const SANS = (s, w = 500) => `${w} ${s}px "Inter", system-ui, sans-serif`;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const ease = (x) => { x = clamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
// Türkçe ondalık virgül, gerçek eksi işareti
export const fmt = (v, d = 1) => (v < 0 && Math.abs(v) >= 0.5 * 10 ** -d ? '−' : '') + Math.abs(v).toFixed(d).replace('.', ',');
export const fmtS = (v, d = 1) => (Math.abs(v) < 0.5 * 10 ** -d ? '±' : v > 0 ? '+' : '−') + Math.abs(v).toFixed(d).replace('.', ',');

export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function gauss(r) {
  const u = Math.max(1e-9, r()), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

export function makePanel(container, { fig, title }) {
  const root = el('div', 'panel');
  const head = el('div', 'ph', `<span class="fig">${fig} · ${title}</span><span class="ro"></span>`);
  const body = el('div', 'pb');
  root.append(head, body);
  container.append(root);
  return { root, head, ro: head.querySelector('.ro'), body };
}

export function makeCanvas(parent) {
  const wrap = el('div', 'cvwrap');
  const c = el('canvas', 'cv');
  wrap.append(c);
  parent.append(wrap);
  const o = { wrap, c, ctx: c.getContext('2d'), w: 0, h: 0, dpr: 1, dirty: true };
  const ro = new ResizeObserver(() => {
    // Panel CSS zoom ile ölçeklenebilir: çizim CSS birimlerinde, çözünürlük ekrandaki gerçek boyutta.
    const r = wrap.getBoundingClientRect();
    const cw = wrap.clientWidth || r.width, ch = wrap.clientHeight || r.height;
    const zs = cw > 0 ? r.width / cw : 1;
    o.dpr = Math.min(3, (window.devicePixelRatio || 1) * (zs || 1));
    o.w = Math.max(1, cw); o.h = Math.max(1, ch);
    c.width = Math.round(o.w * o.dpr); c.height = Math.round(o.h * o.dpr);
    o.dirty = true;
  });
  ro.observe(wrap);
  o.begin = () => {
    const g = o.ctx;
    g.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
    g.clearRect(0, 0, o.w, o.h);
    g.lineJoin = 'round'; g.lineCap = 'round';
    return g;
  };
  return o;
}

// Ekran (ızgaralı osiloskop alanı)
export function screen(g, r, { nx = 10, ny = 8, center = true, bg = true } = {}) {
  g.save();
  if (bg) { g.fillStyle = COL.bg; g.fillRect(r.x, r.y, r.w, r.h); }
  g.lineWidth = 1;
  g.strokeStyle = COL.grid;
  g.beginPath();
  for (let i = 1; i < nx; i++) { const x = Math.round(r.x + (r.w * i) / nx) + 0.5; g.moveTo(x, r.y); g.lineTo(x, r.y + r.h); }
  for (let j = 1; j < ny; j++) { const y = Math.round(r.y + (r.h * j) / ny) + 0.5; g.moveTo(r.x, y); g.lineTo(r.x + r.w, y); }
  g.stroke();
  if (center) {
    g.strokeStyle = COL.grid2;
    g.beginPath();
    const cy = Math.round(r.y + r.h / 2) + 0.5;
    g.moveTo(r.x, cy); g.lineTo(r.x + r.w, cy);
    // küçük ölçek çentikleri
    for (let i = 0; i <= nx * 5; i++) { const x = Math.round(r.x + (r.w * i) / (nx * 5)) + 0.5; g.moveTo(x, cy - 2); g.lineTo(x, cy + 2); }
    g.stroke();
  }
  g.strokeStyle = 'rgba(236,233,228,0.16)';
  g.strokeRect(Math.round(r.x) + 0.5, Math.round(r.y) + 0.5, Math.round(r.w) - 1, Math.round(r.h) - 1);
  g.restore();
}

// Parlak iz: önce geniş ve soluk, sonra ince ve parlak
export function glow(g, color, lw, path, alpha = 1) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = color;
  g.beginPath(); path(g);
  g.globalAlpha = 0.16 * alpha; g.lineWidth = lw * 4.5; g.stroke();
  g.globalAlpha = 0.95 * alpha; g.lineWidth = lw; g.stroke();
  g.restore();
}

export function txt(g, s, x, y, { font = MONO(11), color = COL.dim, align = 'left', base = 'alphabetic' } = {}) {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = base;
  g.fillText(s, x, y);
}

// Kanvas etiketleri için çarpışma kontrollü yerleştirici
export class Placer {
  constructor(bounds) { this.bounds = bounds; this.rects = []; }
  block(r, pad = 0) { this.rects.push({ x: r.x - pad, y: r.y - pad, w: r.w + 2 * pad, h: r.h + 2 * pad }); }
  hit(r) {
    const b = this.bounds;
    if (b && (r.x < b.x || r.y < b.y || r.x + r.w > b.x + b.w || r.y + r.h > b.y + b.h)) return true;
    return this.rects.some((q) => r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y);
  }
  // candidates: [{x, y, align}] (y = metin kutusunun üst kenarı)
  place(g, s, font, cands, { pad = 3, force = true } = {}) {
    g.font = font;
    const w = g.measureText(s).width;
    const h = parseFloat(font.match(/(\d+(\.\d+)?)px/)[1]) * 1.15;
    let pick = null;
    for (const c of cands) {
      const x = c.align === 'right' ? c.x - w : c.align === 'center' ? c.x - w / 2 : c.x;
      const r = { x: x - pad, y: c.y - pad, w: w + 2 * pad, h: h + 2 * pad };
      if (!this.hit(r)) { pick = { r, x, y: c.y }; break; }
    }
    if (!pick && force) {
      const c = cands[0];
      const x = c.align === 'right' ? c.x - w : c.align === 'center' ? c.x - w / 2 : c.x;
      pick = { r: { x: x - pad, y: c.y - pad, w: w + 2 * pad, h: h + 2 * pad }, x, y: c.y, forced: true };
    }
    if (pick) this.rects.push(pick.r);
    return pick ? { ...pick, w, h } : null;
  }
}
export function drawPlaced(g, p, s, font, color) {
  if (!p) return;
  txt(g, s, p.x, p.y, { font, color, base: 'top' });
}

export function slider(parent, { label, min, max, step = 1, value, format, cls = '' }) {
  const wrap = el('label', 'sl');
  wrap.innerHTML = `<span class="sl-h"><span>${label}</span><b></b></span>`;
  const input = el('input');
  input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = value;
  if (cls) input.className = cls;
  wrap.append(input);
  parent.append(wrap);
  const b = wrap.querySelector('b');
  const o = {
    wrap, input,
    get: () => parseFloat(input.value),
    set: (v) => { input.value = v; o.refresh(); },
    refresh: () => {
      const v = parseFloat(input.value);
      b.textContent = format ? format(v) : String(v);
      input.style.setProperty('--fill', `${((v - min) / (max - min)) * 100}%`);
    },
    onInput: null,
  };
  input.addEventListener('input', () => { o.refresh(); o.onInput && o.onInput(o.get()); });
  o.refresh();
  return o;
}

export function button(parent, label, cls = '') {
  const b = el('button', 'btn ' + cls, label);
  b.type = 'button';
  parent.append(b);
  return b;
}

// Basit hata fonksiyonu (FAR/FRR için)
export function erf(x) {
  const s = Math.sign(x); x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return s * y;
}
export const normCdf = (x, m, s) => 0.5 * (1 + erf((x - m) / (s * Math.SQRT2)));
