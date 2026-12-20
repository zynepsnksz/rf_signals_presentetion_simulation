// Sahne 5: Dalga laboratuvarı — c = f·λ canlı hesap
import { makePanel, makeCanvas, el, slider, screen, glow, txt, Placer, COL, MONO, fmt, REDUCED } from '../scope.js';

const C0 = 299792458;
const BANDS = [
  { f: 433e6, name: '433 MHz', use: 'Uzaktan kumanda · sensörler' },
  { f: 868e6, name: '868 MHz', use: 'LoRa · akıllı sayaçlar' },
  { f: 2.4e9, name: '2,4 GHz', use: 'Bluetooth · Wi-Fi' },
  { f: 5e9, name: '5 GHz', use: 'Wi-Fi' },
];
const FMIN = 300e6, FMAX = 6e9;
const toV = (f) => (Math.log(f / FMIN) / Math.log(FMAX / FMIN)) * 1000;
const toF = (v) => FMIN * Math.pow(FMAX / FMIN, v / 1000);
export const fmtF = (f) => (f >= 1e9 ? `${fmt(f / 1e9, 3)} GHz` : `${fmt(f / 1e6, 1)} MHz`);
const fmtCm = (cm) => (cm >= 10 ? fmt(cm, 1) : fmt(cm, 2)) + ' cm';

export function createWave(container) {
  const P = makePanel(container, { fig: 'Şekil 05', title: 'Dalga laboratuvarı' });
  const cv = makeCanvas(P.body);
  const ctl = el('div', 'ctl'); ctl.style.gridTemplateColumns = 'auto minmax(140px,1fr) minmax(110px,.7fr)';
  P.body.append(ctl);
  const bandBox = el('div'); bandBox.style.display = 'flex'; bandBox.style.flexDirection = 'column'; bandBox.style.gap = '6px';
  const seg = el('div', 'seg');
  const cap = el('div', 'seg-cap');
  bandBox.append(seg, cap); ctl.append(bandBox);
  const btns = BANDS.map((b) => { const x = el('button', '', b.name); x.type = 'button'; seg.append(x); x.onclick = () => setF(b.f); return x; });
  let f = 2.4e9;
  const sF = slider(ctl, { label: 'Frekans f', min: 0, max: 1000, step: 1, value: toV(2.4e9), format: () => fmtF(f) });
  const sA = slider(ctl, { label: 'Genlik', min: 0.1, max: 1, step: 0.01, value: 0.8, format: (v) => fmt(v, 2), cls: 'c' });
  function setF(nf) { f = nf; sF.set(toV(nf)); refresh(); }
  sF.onInput = (v) => { f = toF(v); for (const b of BANDS) if (Math.abs(toV(b.f) - v) < 6) f = b.f; refresh(); };
  function refresh() {
    const band = BANDS.find((b) => Math.abs(b.f - f) < 1);
    btns.forEach((b, i) => b.classList.toggle('on', BANDS[i] === band));
    cap.textContent = band ? band.use : ' ';
    sF.refresh();
    const lam = (C0 / f) * 100;
    P.ro.innerHTML = `f = <b>${fmtF(f)}</b>  <i>→</i>  λ = c / f = <b>${fmtCm(lam)}</b>`;
  }
  refresh();
  let phase = 0;

  function draw(t, dt) {
    const g = cv.begin(), W = cv.w, H = cv.h;
    const lam = (C0 / f) * 100; // cm
    const A = sA.get();
    const narrow = W < 520;
    const xmax = narrow ? 80 : 140;
    const padL = 34, padR = 12;
    const rulerH = Math.min(96, Math.max(70, H * 0.22));
    const R1 = { x: padL, y: 30, w: W - padL - padR, h: Math.max(80, H - rulerH - 30 - 30) };
    const R2 = { x: padL, y: R1.y + R1.h + 30, w: R1.w, h: H - (R1.y + R1.h + 30) - 2 };
    const X = (cm) => R1.x + (cm / xmax) * R1.w;
    screen(g, R1, { nx: xmax / 10, ny: 4 });
    // eksenler
    const step = narrow ? 20 : 20;
    for (let cm = 0; cm <= xmax; cm += step) txt(g, String(cm), X(cm), R1.y + R1.h + 14, { align: 'center', font: MONO(10), color: COL.mute });
    txt(g, '+1', R1.x - 6, R1.y + R1.h * 0.1 + 4, { align: 'right', font: MONO(10), color: COL.mute });
    txt(g, '0', R1.x - 6, R1.y + R1.h / 2 + 4, { align: 'right', font: MONO(10), color: COL.mute });
    txt(g, '−1', R1.x - 6, R1.y + R1.h * 0.9 + 4, { align: 'right', font: MONO(10), color: COL.mute });
    txt(g, 'E alanı (bağıl)', R1.x, R1.y - 9, { font: MONO(10), color: COL.mute });
    txt(g, 'mesafe (cm)', R1.x + R1.w, R1.y - 9, { align: 'right', font: MONO(10), color: COL.mute });

    // ilerleyen dalga (zaman yavaşlatılmış)
    if (!REDUCED) phase += dt * 2 * Math.PI * 0.4;
    const amp = A * R1.h * 0.4, cy = R1.y + R1.h / 2;
    g.save(); g.beginPath(); g.rect(R1.x, R1.y, R1.w, R1.h); g.clip();
    glow(g, COL.amber, 1.6, (g) => {
      for (let px = 0; px <= R1.w; px += 1) {
        const cm = (px / R1.w) * xmax;
        const y = cy - amp * Math.sin((2 * Math.PI * cm) / lam - phase);
        px === 0 ? g.moveTo(R1.x + px, y) : g.lineTo(R1.x + px, y);
      }
    });
    g.restore();

    // λ ölçüsü: tepeden tepeye
    const x0cm = 0.25 * lam + lam * Math.ceil((4 - 0.25 * lam) / lam) + (phase / (2 * Math.PI)) * lam;
    let c0 = x0cm % lam; while (c0 < 3) c0 += lam;
    if (c0 + lam > xmax) c0 = 2; // sığmazsa sabit ölçü çubuğu
    const by = R1.y + 12;
    const bx1 = X(c0), bx2 = X(c0 + lam);
    const pl = new Placer({ x: R1.x, y: R1.y, w: R1.w, h: R1.h });
    if (bx2 <= R1.x + R1.w) {
      g.strokeStyle = COL.text; g.lineWidth = 1; g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(bx1, by); g.lineTo(bx2, by);
      g.moveTo(bx1, by - 4); g.lineTo(bx1, by + 4); g.moveTo(bx2, by - 4); g.lineTo(bx2, by + 4); g.stroke();
      g.setLineDash([2, 3]); g.globalAlpha = 0.35;
      g.beginPath(); g.moveTo(bx1, by + 4); g.lineTo(bx1, cy - amp); g.moveTo(bx2, by + 4); g.lineTo(bx2, cy - amp); g.stroke();
      g.setLineDash([]); g.globalAlpha = 1;
      const lab = `λ = ${fmtCm(lam)}`;
      const p = pl.place(g, lab, MONO(11, 500), [
        { x: (bx1 + bx2) / 2, y: by + 6, align: 'center' },
        { x: bx2 + 8, y: by - 6, align: 'left' },
        { x: bx1 - 8, y: by - 6, align: 'right' },
      ]);
      if (p) txt(g, lab, p.x, p.y, { font: MONO(11, 500), color: COL.text, base: 'top' });
    } else {
      txt(g, `λ = ${fmtCm(lam)} (pencereden uzun)`, R1.x + 8, by + 2, { font: MONO(11, 500), color: COL.text, base: 'top' });
    }

    // anten boyları — aynı ölçek
    if (R2.h > 40) {
      txt(g, 'ANTEN BOYU · aynı ölçek', R2.x, R2.y + 2, { font: MONO(10), color: COL.mute, base: 'top' });
      const rows = [
        { k: 0.25, label: 'λ/4', note: 'monopol', col: COL.amber },
        { k: 0.5, label: 'λ/2', note: 'dipol', col: COL.cyan },
      ];
      const pl2 = new Placer({ x: R2.x, y: R2.y + 14, w: R2.w, h: R2.h - 14 });
      const rowH = Math.min(30, (R2.h - 20) / 2);
      rows.forEach((r, i) => {
        const y = R2.y + 24 + i * rowH + rowH * 0.35;
        const len = Math.min(R2.w, (r.k * lam / xmax) * R2.w);
        glow(g, r.col, 2.4, (g) => { g.moveTo(R2.x, y); g.lineTo(R2.x + len, y); });
        g.strokeStyle = r.col; g.lineWidth = 1;
        g.beginPath(); g.moveTo(R2.x, y - 5); g.lineTo(R2.x, y + 5); g.moveTo(R2.x + len, y - 5); g.lineTo(R2.x + len, y + 5); g.stroke();
        pl2.block({ x: R2.x, y: y - 6, w: len, h: 12 });
        const s = `${r.label} = ${fmtCm(r.k * lam)} · ${r.note}`;
        const p = pl2.place(g, s, MONO(11), [
          { x: R2.x + len + 10, y: y - 7, align: 'left' },
          { x: R2.x + 4, y: y - 21, align: 'left' },
          { x: R2.x + 4, y: y + 7, align: 'left' },
        ]);
        if (p) txt(g, s, p.x, p.y, { font: MONO(11), color: r.col, base: 'top' });
      });
    }
  }

  return {
    root: P.root,
    onEnter() {},
    update(dt, t) { draw(t, dt); },
  };
}
