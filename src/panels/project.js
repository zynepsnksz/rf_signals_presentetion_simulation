// Sahne 12B: Kendi projem — HackRF One ile "kim?", KrakenSDR (5 kanallı dairesel dizi) ile "nereden?"
import { makePanel, makeCanvas, glow, txt, COL, MONO, SANS, fmt, REDUCED } from '../scope.js';

const NA = 5;
const R_LAMBDA = 0.42; // dizi yarıçapı / dalga boyu (5 eleman, komşu aralık ≈ λ/2)

export function createProject(container) {
  const P = makePanel(container, { fig: 'Şekil 12B', title: 'Kendi projem' });
  const cv = makeCanvas(P.body);
  P.ro.innerHTML = 'kim? <b>+</b> nereden?';
  let tt = 0;

  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  function draw(dt) {
    if (!REDUCED) tt += dt;
    const g = cv.begin(), W = cv.w, H = cv.h;
    const stacked = W < 620;
    const LW = stacked ? W : W * 0.4;
    const LH = stacked ? H * 0.42 : H;
    // ---- sol: HackRF One → kim?
    txt(g, 'KİM?', 0, 18, { font: SANS(20, 600), color: COL.amber });
    txt(g, 'HackRF One · RF parmak izi', 0, 38, { font: MONO(10.5), color: COL.dim });
    const steps = ['HackRF One', 'I/Q kaydı', 'Özellik çıkarımı', 'Sınıflandırıcı', 'Kimlik + güven'];
    const subs = ['alıcı', '8 bit örnekler', 'CFO · I/Q · spektrogram', 'açık küme', 'Kayıtlı telefon · 0,91'];
    const top = 54, bottom = LH - (stacked ? 8 : 42);
    const sh = (bottom - top) / steps.length;
    const bw = Math.min(LW - 16, 250);
    steps.forEach((s, i) => {
      const y = top + i * sh, h = Math.min(sh - 12, 44);
      const active = Math.floor((tt * 0.8) % (steps.length + 1)) === i;
      g.fillStyle = 'rgba(10,11,13,.9)'; roundRect(g, 0.5, y + 0.5, bw, h, 3); g.fill();
      g.strokeStyle = active ? COL.amber : 'rgba(236,233,228,.2)'; g.lineWidth = 1; g.stroke();
      txt(g, s, 12, y + h / 2 - (h > 34 ? 2 : -4), { font: MONO(11.5, 500), color: i === steps.length - 1 ? COL.amber : COL.text });
      if (h > 34) txt(g, subs[i], 12, y + h / 2 + 13, { font: MONO(9.5), color: COL.mute });
      if (i < steps.length - 1) {
        g.strokeStyle = 'rgba(236,233,228,.3)'; g.beginPath(); g.moveTo(bw / 2, y + h + 1); g.lineTo(bw / 2, y + sh - 1); g.stroke();
        g.fillStyle = 'rgba(236,233,228,.5)'; g.beginPath(); g.moveTo(bw / 2 - 3, y + sh - 5); g.lineTo(bw / 2 + 3, y + sh - 5); g.lineTo(bw / 2, y + sh - 1); g.fill();
      }
    });
    if (!stacked) txt(g, '1 MHz – 6 GHz · half-duplex · ≤ 20 MS/s · 8 bit', 0, H - 14, { font: MONO(9.5), color: COL.mute });

    // ---- sağ: KrakenSDR → nereden?
    const rx = stacked ? 0 : LW + 30, ry = stacked ? LH + 14 : 0, rw = W - rx, rh = H - ry;
    g.strokeStyle = 'rgba(236,233,228,.1)';
    g.beginPath(); stacked ? (g.moveTo(0, LH + 4), g.lineTo(W, LH + 4)) : (g.moveTo(LW + 14.5, 0), g.lineTo(LW + 14.5, H)); g.stroke();
    txt(g, 'NEREDEN?', rx, ry + 18, { font: SANS(20, 600), color: COL.cyan });
    txt(g, 'KrakenSDR · geliş açısı (DoA)', rx, ry + 38, { font: MONO(10.5), color: COL.dim });
    const cx = rx + rw * 0.5, cy = ry + 54 + (rh - 54 - 34) / 2;
    const Rpx = Math.min(rw, rh - 90) * 0.42;
    const ra = Rpx * 0.36; // dizi yarıçapı (piksel)
    const lam = ra / R_LAMBDA;
    // geliş açısı yavaşça değişir
    const theta = REDUCED ? 0.82 : 0.8 + 0.55 * Math.sin(tt * 0.18);
    const ux = Math.cos(theta), uy = -Math.sin(theta); // kaynak yönü (ekran)
    // Bartlett ışın biçimlendirici: P(φ) = |a(φ)ᴴ a(θ)|² / N²
    const ant = [];
    for (let k = 0; k < NA; k++) { const a = -Math.PI / 2 + (2 * Math.PI * k) / NA; ant.push([Math.cos(a), Math.sin(a)]); }
    const kk = (2 * Math.PI) / lam;
    const resp = (phi) => {
      let re = 0, im = 0;
      const px = Math.cos(phi), py = -Math.sin(phi);
      for (const [axn, ayn] of ant) {
        const d = kk * ra * (axn * (ux - px) + ayn * (uy - py));
        re += Math.cos(d); im += Math.sin(d);
      }
      return (re * re + im * im) / (NA * NA);
    };
    // kutupsal örüntü
    g.strokeStyle = 'rgba(236,233,228,.08)';
    for (const f of [0.5, 1]) { g.beginPath(); g.arc(cx, cy, Rpx * f, 0, Math.PI * 2); g.stroke(); }
    for (let d = 0; d < 360; d += 30) { const a = (d * Math.PI) / 180; g.beginPath(); g.moveTo(cx + Math.cos(a) * ra * 1.25, cy - Math.sin(a) * ra * 1.25); g.lineTo(cx + Math.cos(a) * Rpx, cy - Math.sin(a) * Rpx); g.stroke(); }
    g.save(); g.globalAlpha = 0.9;
    g.beginPath();
    for (let d = 0; d <= 360; d += 2) {
      const a = (d * Math.PI) / 180, v = resp(a);
      const rr = ra * 1.25 + (Rpx - ra * 1.25) * v;
      const x = cx + Math.cos(a) * rr, y = cy - Math.sin(a) * rr;
      d ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath(); g.fillStyle = 'rgba(63,208,224,.08)'; g.fill();
    g.restore();
    glow(g, COL.cyan, 1.3, (g) => {
      for (let d = 0; d <= 360; d += 2) {
        const a = (d * Math.PI) / 180, v = resp(a);
        const rr = ra * 1.25 + (Rpx - ra * 1.25) * v;
        const x = cx + Math.cos(a) * rr, y = cy - Math.sin(a) * rr;
        d ? g.lineTo(x, y) : g.moveTo(x, y);
      }
    }, 0.8);
    // gelen düzlem dalga cepheleri
    g.save(); g.beginPath(); g.arc(cx, cy, Rpx, 0, Math.PI * 2); g.clip();
    const wspd = REDUCED ? 0 : tt * lam * 0.45;
    for (let n = -6; n <= 6; n++) {
      const d = ((n * lam - (wspd % lam)) + lam * 6) % (lam * 12) - lam * 6; // kaynağa doğru uzaklık
      const px = cx + ux * d, py = cy + uy * d;
      const al = 0.45 * (1 - Math.abs(d) / (lam * 6));
      g.strokeStyle = `rgba(255,181,71,${al.toFixed(3)})`; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(px - uy * Rpx * 1.2, py + ux * Rpx * 1.2); g.lineTo(px + uy * Rpx * 1.2, py - ux * Rpx * 1.2); g.stroke();
    }
    g.restore();
    // antenler: dalga tepesi geçerken parlar
    ant.forEach(([axn, ayn], k) => {
      const x = cx + axn * ra, y = cy + ayn * ra;
      const proj = axn * ra * ux + ayn * ra * uy; // kaynağa doğru izdüşüm
      const phase = ((proj + wspd) / lam) % 1;
      const ph1 = (phase + 1) % 1;
      const hit = Math.exp(-(ph1 ** 2) * 60) + Math.exp(-((ph1 - 1) ** 2) * 60);
      g.fillStyle = `rgba(255,181,71,${(0.25 + 0.75 * Math.min(1, hit)).toFixed(3)})`;
      g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill();
      g.strokeStyle = COL.text; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 7, 0, 7); g.stroke();
      txt(g, `A${k + 1}`, x + (axn >= 0 ? 10 : -10), y + (ayn > 0.3 ? 14 : ayn < -0.3 ? -8 : 4), { font: MONO(9), color: COL.mute, align: axn >= 0 ? 'left' : 'right' });
    });
    // tahmin oku
    glow(g, COL.cyan, 2, (g) => { g.moveTo(cx, cy); g.lineTo(cx + ux * (Rpx + 6), cy + uy * (Rpx + 6)); });
    const deg = (theta * 180) / Math.PI;
    const lx = cx + ux * (Rpx + 14), ly = cy + uy * (Rpx + 14);
    txt(g, `θ ≈ ${fmt(deg, 0)}°`, lx, ly, { font: MONO(12, 500), color: COL.cyan, align: ux >= 0 ? 'left' : 'right', base: 'middle' });
    txt(g, '5 faz uyumlu RX · 24 – 1766 MHz · 8 bit', rx, H - 14, { font: MONO(9.5), color: COL.mute });
  }

  return { root: P.root, onEnter() {}, update(dt) { draw(dt); } };
}
