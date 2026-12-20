// Sahne 7: Aynı model iki kilit, aynı mesaj — yakınlaştırınca izler ayrışır
import { makePanel, makeCanvas, el, screen, glow, txt, COL, MONO, ease, fmt, REDUCED } from '../scope.js';

const BITS = [1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0];
const FC = 46; // görsel taşıyıcı (çevrim / burst)
const DEV = 3; // FSK sapması (görsel)
const TC = 0.62; // yakınlaştırma merkezi
const ZMAX = 24;

// Fiziksel fark kaynakları: kristal sapması (Δf), analog yükselme cevabı, genlik ve harmonik bozulma.
const DEVS = [
  { name: 'Kilit A', col: COL.amber, df: 0.11, amp: 1.0, zeta: 0.55, wn: 95, h2: 0.0, ppm: +4.8 },
  { name: 'Kilit B', col: COL.cyan, df: -0.07, amp: 0.93, zeta: 0.38, wn: 78, h2: 0.05, ppm: -3.6 },
];

function bitsInt(t) {
  const nb = BITS.length, tb = 1 / nb;
  const j = Math.min(nb - 1, Math.max(0, Math.floor(t / tb)));
  let s = 0;
  for (let k = 0; k < j; k++) s += (BITS[k] ? 1 : -1) * tb;
  return s + (BITS[j] ? 1 : -1) * (t - j * tb);
}
function env(d, t) {
  const t1 = 0.02, t2 = 0.985;
  const step = (u) => {
    if (u <= 0) return 0;
    const z = d.zeta, w = d.wn, wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * u) * (Math.cos(wd * u) + (z / Math.sqrt(1 - z * z)) * Math.sin(wd * u));
  };
  return d.amp * (step(t - t1) - step(t - t2));
}
function sig(d, t) {
  const th = 2 * Math.PI * ((FC + d.df) * t + DEV * bitsInt(t));
  return env(d, t) * (Math.cos(th) + d.h2 * Math.cos(2 * th));
}

export function createSignature(container) {
  const P = makePanel(container, { fig: 'Şekil 07', title: 'Aynı model, farklı imza' });
  const cv = makeCanvas(P.body);
  const foot = el('div', 'foot');
  const msg = BITS.join('').replace(/(.{4})/g, '$1 ').trim();
  foot.innerHTML = `Çözülen mesaj · <span class="a">A: ${msg}</span> · <span class="c">B: ${msg}</span> · <b>aynı</b><br>Fark nedenleri: üretim toleransları · kristalde ppm düzeyinde sapma · analog bileşen farkları`;
  P.body.append(foot);
  P.ro.innerHTML = `<i>BLE 1M · 16 bit · aynı paket</i>`;
  let tt = 0;

  function trace(g, r, t0, t1, d, lw) {
    const cy = r.y + r.h / 2, a = r.h * 0.4;
    glow(g, d.col, lw, (g) => {
      const n = Math.max(2, Math.floor(r.w * 1.5));
      for (let i = 0; i <= n; i++) {
        const t = t0 + ((t1 - t0) * i) / n;
        const y = cy - a * sig(d, t);
        i === 0 ? g.moveTo(r.x + (r.w * i) / n, y) : g.lineTo(r.x + (r.w * i) / n, y);
      }
    }, 0.85);
  }

  function draw(dt) {
    tt += dt;
    const g = cv.begin(), W = cv.w, H = cv.h;
    const z = REDUCED ? ZMAX : 1 + (ZMAX - 1) * ease((tt - 0.8) / 3.2);
    const R1 = { x: 0, y: 18, w: W, h: Math.round(H * 0.4) };
    const R2 = { x: 0, y: R1.y + R1.h + 46, w: W, h: H - (R1.y + R1.h + 46) - (W < 560 ? 38 : 24) };
    // üst: tam görünüm
    txt(g, 'TAM GÖRÜNÜM · iki iz üst üste', 0, 10, { font: MONO(10), color: COL.mute });
    txt(g, 't: 0 – 16 µs', W, 10, { font: MONO(10), color: COL.mute, align: 'right' });
    screen(g, R1, { nx: 16, ny: 4 });
    for (const d of DEVS) trace(g, R1, 0, 1, d, 1);
    // yakınlaştırma penceresi
    const w = 1 / z;
    const t0 = TC - w / 2, t1 = TC + w / 2;
    const x0 = R1.x + t0 * R1.w, x1 = R1.x + t1 * R1.w;
    g.strokeStyle = COL.text; g.lineWidth = 1; g.setLineDash([3, 3]);
    g.strokeRect(x0, R1.y + 1, Math.max(2, x1 - x0), R1.h - 2);
    g.globalAlpha = 0.3;
    const yc = R2.y - 24; // bağlantı çizgileri etiket satırının üstünde biter
    g.beginPath(); g.moveTo(x0, R1.y + R1.h); g.lineTo(R2.x + 1, yc); g.moveTo(x1, R1.y + R1.h); g.lineTo(R2.x + R2.w - 1, yc); g.stroke();
    g.setLineDash([]); g.globalAlpha = 1;
    // alt: yakınlaştırılmış
    txt(g, `YAKINLAŞTIRMA ×${fmt(z, 0)}`, 0, R2.y - 8, { font: MONO(10, 500), color: COL.text });
    const us = w * 16 * 1000;
    txt(g, `pencere: ${us >= 1000 ? fmt(us / 1000, 1) + ' µs' : fmt(us, 0) + ' ns'}`, W, R2.y - 8, { font: MONO(10), color: COL.mute, align: 'right' });
    screen(g, R2, { nx: 10, ny: 6 });
    g.save(); g.beginPath(); g.rect(R2.x, R2.y, R2.w, R2.h); g.clip();
    for (const d of DEVS) trace(g, R2, t0, t1, d, 1.8);
    g.restore();
    // açıklama: grafiğin altında, izlerle çakışmaz
    const two = W < 560;
    let lx = 0, ly = R2.y + R2.h + 8;
    g.font = MONO(10.5);
    DEVS.forEach((d) => {
      const s = `${d.name} · Δf ${d.ppm > 0 ? '+' : '−'}${fmt(Math.abs(d.ppm) * 2.4, 1)} kHz (${d.ppm > 0 ? '+' : '−'}${fmt(Math.abs(d.ppm), 1)} ppm @ 2,4 GHz)`;
      g.strokeStyle = d.col; g.lineWidth = 2; g.beginPath(); g.moveTo(lx, ly + 6); g.lineTo(lx + 14, ly + 6); g.stroke();
      txt(g, s, lx + 20, ly, { font: MONO(10.5), color: d.col, base: 'top' });
      if (two) { ly += 15; lx = 0; } else lx += 20 + g.measureText(s).width + 22;
    });
  }

  return { root: P.root, onEnter(play) { tt = play ? 0 : 10; }, update(dt) { draw(dt); } };
}
