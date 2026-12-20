// Sahne 11B: Zorunlu bilimsel uyarı + yanlış kabul / yanlış ret dağılımları
import { makePanel, makeCanvas, el, slider, screen, glow, txt, COL, MONO, fmt, normCdf } from '../scope.js';

const GEN = { m: 0.8, s: 0.08 }, IMP = { m: 0.36, s: 0.11 };
const pdf = (x, d) => Math.exp(-0.5 * ((x - d.m) / d.s) ** 2) / (d.s * Math.sqrt(2 * Math.PI));

export function createLimits(container) {
  const P = makePanel(container, { fig: 'Şekil 11B', title: 'Bilimsel uyarı' });
  const row = el('div', 'cvwrap split'); P.body.append(row);
  const left = el('div'); left.style.cssText = 'display:flex;flex-direction:column;gap:10px;flex:1.15;min-width:0';
  row.append(left);
  const cv = makeCanvas(left);
  const ctl = el('div', 'ctl'); ctl.style.gridTemplateColumns = '1fr'; left.append(ctl);
  const sT = slider(ctl, { label: 'Karar eşiği', min: 0.35, max: 0.85, step: 0.005, value: 0.6, format: (v) => fmt(v, 2) });
  const list = el('ol', 'limits');
  list.innerHTML = [
    ['Kopyalanamaz değildir', 'Saldırgan sinyali kaydedebilir ya da izi taklit etmeye çalışabilir.'],
    ['Karar olasılıksaldır', 'Yanlış kabul ve yanlış alarm oranları her zaman vardır.'],
    ['İz değişebilir', 'Sıcaklık, cihazın yaşlanması, mesafe ve çok yollu yayılım izi etkiler.'],
    ['Yerine değil, yanına', 'Şifreleme ve kimlik doğrulamanın yerine geçmez; onları destekleyen ek bir katmandır.'],
  ].map(([h, p], i) => `<li><span class="n">0${i + 1}</span><div><b>${h}</b><span>${p}</span></div></li>`).join('');
  row.append(list);
  // yerel stil
  const st = document.createElement('style');
  st.textContent = `
  .limits{list-style:none;margin:0;padding:0 0 0 4px;flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:clamp(8px,2.2vh,22px)}
  .limits li{display:flex;gap:14px;align-items:flex-start;padding-top:clamp(6px,1.4vh,14px);border-top:1px solid rgba(236,233,228,.1)}
  .limits .n{font:500 11px/1.6 var(--f-mono);color:var(--amber);letter-spacing:.08em}
  .limits b{display:block;font:600 clamp(14px,1.15vw,19px)/1.25 var(--f-head);color:var(--text);margin-bottom:3px}
  .limits span:not(.n){display:block;font:400 clamp(12px,.9vw,15px)/1.45 var(--f-body);color:var(--dim)}
  body.narrow .limits b{font-size:13px} body.narrow .limits span:not(.n){font-size:11.5px}`;
  document.head.append(st);

  function draw() {
    const g = cv.begin(), W = cv.w, H = cv.h;
    const R = { x: 4, y: 26, w: W - 8, h: H - 26 - 30 };
    const thr = sT.get();
    const far = 1 - normCdf(thr, IMP.m, IMP.s), frr = normCdf(thr, GEN.m, GEN.s);
    P.ro.innerHTML = `yanlış kabul <b>${fmt(far * 100, 1)} %</b> · yanlış ret <b>${fmt(frr * 100, 1)} %</b>`;
    txt(g, 'BENZERLİK SKORU DAĞILIMI', 4, 12, { font: MONO(10), color: COL.mute });
    screen(g, R, { nx: 10, ny: 5, center: false });
    const X = (v) => R.x + v * R.w;
    const ymax = Math.max(pdf(GEN.m, GEN), pdf(IMP.m, IMP)) * 1.12;
    const Y = (v) => R.y + R.h - (v / ymax) * R.h;
    const area = (d, a, b, col) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(X(a), Y(0));
      for (let v = a; v <= b + 1e-9; v += 0.004) g.lineTo(X(v), Y(pdf(v, d)));
      g.lineTo(X(b), Y(0)); g.closePath(); g.fill();
    };
    area(IMP, thr, 1, 'rgba(255,79,139,.35)');
    area(GEN, 0, thr, 'rgba(255,181,71,.35)');
    for (const [d, col] of [[IMP, COL.mag], [GEN, COL.amber]]) {
      glow(g, col, 1.6, (g) => { for (let px = 0; px <= R.w; px++) { const v = px / R.w; const y = Y(pdf(v, d)); px ? g.lineTo(R.x + px, y) : g.moveTo(R.x + px, y); } });
    }
    g.strokeStyle = COL.text; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X(thr), R.y); g.lineTo(X(thr), R.y + R.h); g.stroke();
    for (let k = 0; k <= 5; k++) { const v = k / 5; txt(g, fmt(v, 1), X(v), R.y + R.h + 13, { align: k === 0 ? 'left' : k === 5 ? 'right' : 'center', font: MONO(9.5), color: COL.mute }); }
    // açıklama: grafiğin altında tek satır
    const ly = R.y + R.h + 22;
    const items = [['sahte cihaz', COL.mag], ['gerçek cihaz', COL.amber], ['eşik', COL.text]];
    let lx = 4; g.font = MONO(10);
    for (const [s, c] of items) {
      g.fillStyle = c; g.fillRect(lx, ly + 3, 10, 3);
      txt(g, s, lx + 15, ly + 8, { font: MONO(10), color: COL.dim });
      lx += 15 + g.measureText(s).width + 16;
    }
    txt(g, 'skor →', R.x + R.w, ly + 8, { align: 'right', font: MONO(10), color: COL.mute });
  }

  return { root: P.root, onEnter() {}, update() { draw(); } };
}
