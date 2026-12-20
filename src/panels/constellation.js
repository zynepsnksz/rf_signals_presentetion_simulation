// Sahne 9: 16-QAM takımyıldızı ve beş donanım bozulması
// Zincir (fiziksel sıra): sembol → I/Q modülatör (dengesizlik + DC kaçağı) → güç yükselteci (AM/AM)
//                        → yerel osilatör farkı (CFO dönmesi + faz gürültüsü) → gürültü
import { makePanel, makeCanvas, el, slider, button, screen, glow, txt, COL, MONO, fmt, fmtS, rng, gauss, REDUCED } from '../scope.js';

const LV = [-3, -1, 1, 3].map((v) => v / Math.sqrt(10)); // ortalama güç = 1
const IDEAL = [];
for (const i of LV) for (const q of LV) IDEAL.push([i, q]);

export const PRESETS = {
  ideal: { cfo: 0, gdb: 0, phi: 0, dc: 0, pn: 0, pa: 0 },
  A: { cfo: 4.8, gdb: 0.9, phi: 4, dc: 0.06, pn: 0.012, pa: 0.25 },
  B: { cfo: -3.6, gdb: -0.6, phi: -7, dc: 0.11, pn: 0.025, pa: 0.5 },
};

export function impair(I, Q, s, st, r) {
  // I/Q dengesizliği: kazanç farkı g ve Q kolunda faz hatası φ
  const g = Math.pow(10, s.gdb / 20), ph = (s.phi * Math.PI) / 180;
  let i = I * Math.sqrt(g);
  let q = (Q * Math.cos(ph) - I * Math.sin(ph)) / Math.sqrt(g);
  // DC ofset (LO kaçağı)
  i += s.dc * 0.8; q += s.dc * 0.6;
  // AM/AM sıkışması (Rapp modeli, p = 2)
  if (s.pa > 0.001) {
    const asat = 1.9 - 1.05 * s.pa, p = 2;
    const a = Math.hypot(i, q);
    const k = 1 / Math.pow(1 + Math.pow(a / asat, 2 * p), 1 / (2 * p));
    i *= k; q *= k;
  }
  // faz gürültüsü (Wiener süreci) + CFO dönmesi
  st.pn = st.pn * 0.995 + gauss(r) * s.pn;
  const th = st.cfoPh + st.pn;
  const c = Math.cos(th), sn = Math.sin(th);
  const ii = i * c - q * sn, qq = i * sn + q * c;
  return [ii + gauss(r) * 0.022, qq + gauss(r) * 0.022];
}

export function createConstellation(container) {
  const P = makePanel(container, { fig: 'Şekil 09', title: 'Takımyıldız laboratuvarı · 16-QAM' });
  const cv = makeCanvas(P.body);
  const fp = el('div', 'foot'); fp.style.cssText = 'font-size:12px;padding:8px 10px;border:1px solid rgba(236,233,228,.1);background:rgba(8,9,11,.6)';
  P.body.append(fp);
  const ctl = el('div', 'ctl'); P.body.append(ctl);
  ctl.style.gridTemplateColumns = 'repeat(3, minmax(0,1fr))';
  const S = {
    cfo: slider(ctl, { label: 'CFO (frekans kayması)', min: -10, max: 10, step: 0.1, value: 0, format: (v) => `${fmtS(v, 1)} ppm` }),
    gdb: slider(ctl, { label: 'I/Q kazanç farkı', min: -2, max: 2, step: 0.05, value: 0, format: (v) => `${fmtS(v, 2)} dB` }),
    phi: slider(ctl, { label: 'I/Q faz hatası', min: -15, max: 15, step: 0.5, value: 0, format: (v) => `${fmtS(v, 1)}°` }),
    dc: slider(ctl, { label: 'DC ofset', min: 0, max: 0.3, step: 0.005, value: 0, format: (v) => fmt(v, 3), cls: 'c' }),
    pn: slider(ctl, { label: 'Faz gürültüsü', min: 0, max: 0.06, step: 0.001, value: 0, format: (v) => `σ ${fmt(v * 180 / Math.PI, 2)}°`, cls: 'c' }),
    pa: slider(ctl, { label: 'Yükselteç sıkışması', min: 0, max: 1, step: 0.01, value: 0, format: (v) => fmt(v, 2), cls: 'c' }),
  };
  const btnRow = el('div'); btnRow.style.cssText = 'display:flex;gap:8px;grid-column:1/-1;align-items:center;flex-wrap:wrap';
  ctl.append(btnRow);
  const bI = button(btnRow, 'İdeal'), bA = button(btnRow, 'Cihaz A', 'primary'), bB = button(btnRow, 'Cihaz B');
  const note = el('span', 'seg-cap', 'Dönme hızı gösterim için yavaşlatıldı.'); note.style.marginLeft = 'auto'; btnRow.append(note);
  const apply = (pr) => { for (const k in pr) S[k].set(pr[k]); };
  bI.onclick = () => apply(PRESETS.ideal); bA.onclick = () => apply(PRESETS.A); bB.onclick = () => apply(PRESETS.B);

  const r = rng(42);
  const st = { pn: 0, cfoPh: 0 };
  const pts = []; // {i, q, age}
  const series = []; // son semboller (zaman görünümü)
  let acc = 0;
  const RATE = 260;

  function vals() { const o = {}; for (const k in S) o[k] = S[k].get(); return o; }

  function readout(s) {
    const g = Math.pow(10, s.gdb / 20), ph = (s.phi * Math.PI) / 180;
    const num = 1 + 2 * g * Math.cos(ph) + g * g, den = 1 - 2 * g * Math.cos(ph) + g * g;
    const irr = den < 1e-9 ? Infinity : 10 * Math.log10(num / den);
    const ro = `CFO <b>${fmtS(s.cfo * 2.4, 1)} kHz</b> <i>@2,4 GHz · ${fmt(s.cfo * 0.035 * 360 / RATE, 2)}°/sembol (görsel)</i> · IRR <b>${irr > 80 ? '∞' : fmt(irr, 1) + ' dB'}</b>`;
    if (ro !== P.ro._v) { P.ro.innerHTML = ro; P.ro._v = ro; }
    const v = `PARMAK İZİ = [ CFO <b>${fmtS(s.cfo, 1)} ppm</b> · kazanç <b>${fmtS(s.gdb, 2)} dB</b> · faz <b>${fmtS(s.phi, 1)}°</b> · DC <b>${fmt(s.dc, 3)}</b> · faz gür. <b>${fmt(s.pn * 180 / Math.PI, 2)}°</b> · sıkışma <b>${fmt(s.pa, 2)}</b> ]`;
    if (v !== fp._v) { fp.innerHTML = v; fp._v = v; }
  }

  function step(dt) {
    const s = vals();
    readout(s);
    if (REDUCED) dt = Math.min(dt, 1 / 60);
    acc += dt * RATE;
    const rot = s.cfo * 0.035 * 2 * Math.PI; // rad/s (görsel)
    while (acc >= 1) {
      acc -= 1;
      st.cfoPh += rot / RATE;
      const [I, Q] = IDEAL[Math.floor(r() * 16)];
      const [i, q] = impair(I, Q, s, st, r);
      pts.push({ i, q, age: 0 });
      series.push({ i, q });
    }
    for (const p of pts) p.age += dt;
    while (pts.length && pts[0].age > 0.9) pts.shift();
    while (series.length > 60) series.shift();
  }

  function draw() {
    const g = cv.begin(), W = cv.w, H = cv.h;
    const side = W > H * 1.25;
    const csz = side ? Math.min(H - 22, W * 0.48) : Math.min(W, H * 0.58);
    const C = { x: 22, y: 4, w: csz - 22, h: csz - 22 };
    // takımyıldız
    screen(g, C, { nx: 8, ny: 8, center: false });
    const cx = C.x + C.w / 2, cy = C.y + C.h / 2, sc = C.w / 2 / 1.75;
    g.strokeStyle = COL.grid2; g.beginPath(); g.moveTo(C.x, cy); g.lineTo(C.x + C.w, cy); g.moveTo(cx, C.y); g.lineTo(cx, C.y + C.h); g.stroke();
    txt(g, 'I (faz içi) →', C.x + C.w, C.y + C.h + 14, { align: 'right', font: MONO(10), color: COL.amber });
    g.save(); g.translate(C.x - 8, C.y); g.rotate(-Math.PI / 2);
    txt(g, '← Q (dik faz)', 0, 0, { align: 'right', font: MONO(10), color: COL.cyan }); g.restore();
    for (const [i, q] of IDEAL) {
      const x = cx + i * sc, y = cy - q * sc;
      g.strokeStyle = 'rgba(236,233,228,.32)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.moveTo(x, y - 4); g.lineTo(x, y + 4); g.stroke();
    }
    g.save(); g.beginPath(); g.rect(C.x, C.y, C.w, C.h); g.clip();
    g.globalCompositeOperation = 'lighter';
    for (const p of pts) {
      const a = Math.max(0, 1 - p.age / 0.9);
      g.fillStyle = `rgba(255,181,71,${(0.75 * a).toFixed(3)})`;
      g.fillRect(cx + p.i * sc - 1.2, cy - p.q * sc - 1.2, 2.4, 2.4);
    }
    g.restore();

    // zaman görünümü (osiloskop): I(t) ve Q(t)
    const R = side
      ? { x: C.x + C.w + 26, y: 4, w: W - (C.x + C.w + 26), h: C.h }
      : { x: 0, y: C.y + C.h + 26, w: W, h: H - (C.y + C.h + 26) - 2 };
    if (R.h > 50 && R.w > 80) {
      screen(g, R, { nx: 10, ny: 8, center: false });
      const hh = R.h / 4;
      const rows = [[R.y + hh, 'I(t)', COL.amber, 'i'], [R.y + 3 * hh, 'Q(t)', COL.cyan, 'q']];
      for (const [yc, name, col, key] of rows) {
        g.strokeStyle = COL.grid2; g.beginPath(); g.moveTo(R.x, yc); g.lineTo(R.x + R.w, yc); g.stroke();
        txt(g, name, R.x + 6, yc - hh + 14, { font: MONO(10), color: col });
        const n = series.length;
        if (n > 3) {
          glow(g, col, 1.3, (g) => {
            const seg = 8;
            for (let k = 0; k < n - 1; k++) {
              const a = series[Math.max(0, k - 1)][key], b = series[k][key], c = series[k + 1][key], d = series[Math.min(n - 1, k + 2)][key];
              for (let u = 0; u < seg; u++) {
                const t = u / seg;
                // Catmull-Rom: semboller arası yumuşak geçiş
                const v = 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
                const x = R.x + ((k + t) / (n - 1)) * R.w, y = yc - v * hh * 0.62;
                k === 0 && u === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
              }
            }
          });
        }
      }
      txt(g, 'zaman →', R.x + R.w, R.y + R.h + 14, { align: 'right', font: MONO(10), color: COL.mute });
    }
  }

  return {
    root: P.root,
    onEnter() {},
    update(dt) { step(dt); draw(); },
    apply,
  };
}
