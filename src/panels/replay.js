// Sahne 11A: Replay saldırısı — mesaj geçerli, parmak izi uyuşmuyor
import { makePanel, makeCanvas, el, glow, txt, Placer, COL, MONO, fmt, rng, gauss, smooth, REDUCED } from '../scope.js';
import { impair, PRESETS } from './constellation.js';

const LV = [-1, 1].map((v) => v / Math.SQRT2);
const QPSK = [];
for (const i of LV) for (const q of LV) QPSK.push([i, q]);
const PER = 13;

export function createReplay(container) {
  const P = makePanel(container, { fig: 'Şekil 11', title: 'Replay saldırısı' });
  const cv = makeCanvas(P.body);
  const foot = el('div', 'foot');
  foot.innerHTML = 'Kayıt + tekrar oynatma zinciri, saldırganın kendi alıcı/verici izini sinyalin üzerine ekler.';
  P.body.append(foot);
  let tt = 0;
  // örnek bulutları
  const r = rng(3);
  const mk = (pre, extra) => {
    const st = { pn: 0, cfoPh: 0 }, out = [];
    for (let k = 0; k < 160; k++) {
      const [I, Q] = QPSK[k % 4];
      let [i, q] = impair(I, Q, pre, st, r);
      if (extra) { st.cfoPh += 0.0; [i, q] = impair(i, q, extra, { pn: 0, cfoPh: 0.32 }, r); }
      out.push([i, q]);
    }
    return out;
  };
  const SDR_PRE = { cfo: 0, gdb: -1.4, phi: 9, dc: 0.12, pn: 0.03, pa: 0.35 };
  const genuine = mk(PRESETS.A, null);
  const replayed = mk(PRESETS.A, SDR_PRE);

  function glyphPhone(g, x, y, s, col) {
    g.strokeStyle = col; g.lineWidth = 1.4;
    roundRect(g, x - 0.28 * s, y - 0.5 * s, 0.56 * s, s, 0.07 * s); g.stroke();
    g.beginPath(); g.moveTo(x - 0.06 * s, y - 0.42 * s); g.lineTo(x + 0.06 * s, y - 0.42 * s); g.stroke();
  }
  function glyphLock(g, x, y, s, col, led) {
    g.strokeStyle = col; g.lineWidth = 1.4;
    roundRect(g, x - 0.18 * s, y - 0.55 * s, 0.36 * s, 1.1 * s, 0.05 * s); g.stroke();
    g.fillStyle = 'rgba(236,233,228,.5)';
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(x + (i - 1) * 0.09 * s, y - 0.32 * s + j * 0.09 * s, 1.4, 0, 7); g.fill(); }
    g.fillStyle = led; g.fillRect(x - 0.08 * s, y - 0.48 * s, 0.16 * s, 2.5);
    g.beginPath(); g.moveTo(x, y + 0.28 * s); g.lineTo(x - 0.34 * s, y + 0.28 * s); g.stroke();
  }
  function glyphSdr(g, x, y, s, col, rec) {
    g.strokeStyle = col; g.lineWidth = 1.4;
    roundRect(g, x - 0.45 * s, y - 0.2 * s, 0.9 * s, 0.4 * s, 0.04 * s); g.stroke();
    g.beginPath(); g.moveTo(x + 0.3 * s, y - 0.2 * s); g.lineTo(x + 0.3 * s, y - 0.62 * s); g.stroke();
    g.fillStyle = rec ? COL.mag : 'rgba(255,79,139,.25)'; g.beginPath(); g.arc(x - 0.3 * s, y, 3, 0, 7); g.fill();
    txt(g, 'SDR', x, y + 4, { align: 'center', font: MONO(10, 500), color: col });
  }
  function roundRect(g, x, y, w, h, rr) {
    g.beginPath(); g.moveTo(x + rr, y); g.arcTo(x + w, y, x + w, y + h, rr); g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr); g.arcTo(x, y, x + w, y, rr); g.closePath();
  }
  function pulse(g, x1, y1, x2, y2, u, col) {
    if (u <= 0 || u >= 1) return;
    const x = x1 + (x2 - x1) * u, y = y1 + (y2 - y1) * u;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    glow(g, col, 2.4, (g) => {
      for (let k = 0; k <= 30; k++) {
        const d = (k / 30 - 0.5) * 46;
        const px = x + Math.cos(ang) * d, py = y + Math.sin(ang) * d;
        const off = Math.sin(k * 1.3) * 6 * Math.exp(-((k / 30 - 0.5) ** 2) * 10);
        const qx = px - Math.sin(ang) * off, qy = py + Math.cos(ang) * off;
        k ? g.lineTo(qx, qy) : g.moveTo(qx, qy);
      }
    });
  }
  function cloud(g, cx, cy, sz, pts, col, title, pl) {
    g.strokeStyle = 'rgba(236,233,228,.14)'; g.strokeRect(cx - sz / 2 + 0.5, cy - sz / 2 + 0.5, sz, sz);
    g.beginPath(); g.moveTo(cx - sz / 2, cy); g.lineTo(cx + sz / 2, cy); g.moveTo(cx, cy - sz / 2); g.lineTo(cx, cy + sz / 2); g.stroke();
    g.fillStyle = col;
    for (const [i, q] of pts) g.fillRect(cx + i * sz * 0.34 - 1, cy - q * sz * 0.34 - 1, 2, 2);
    txt(g, title, cx, cy - sz / 2 - 7, { align: 'center', font: MONO(10), color: COL.dim });
    pl && pl.block({ x: cx - sz / 2, y: cy - sz / 2 - 20, w: sz, h: sz + 20 });
  }

  function draw(dt) {
    if (!REDUCED) tt += dt;
    const g = cv.begin(), W = cv.w, H = cv.h;
    const t = REDUCED ? 11 : tt % PER;
    const topH = H * 0.56;
    const s = Math.min(topH * 0.42, W * 0.14);
    const ph = { x: W * 0.1, y: topH * 0.36 }, lk = { x: W * 0.88, y: topH * 0.36 }, sd = { x: W * 0.47, y: topH * 0.84 };
    const pl = new Placer({ x: 0, y: 0, w: W, h: H });
    // bağlantılar
    g.setLineDash([3, 5]); g.strokeStyle = 'rgba(236,233,228,.18)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(ph.x + s * 0.35, ph.y); g.lineTo(lk.x - s * 0.3, lk.y);
    g.moveTo(ph.x + s * 0.3, ph.y + s * 0.2); g.lineTo(sd.x - s * 0.3, sd.y - s * 0.45);
    g.moveTo(sd.x + s * 0.4, sd.y - s * 0.3); g.lineTo(lk.x - s * 0.25, lk.y + s * 0.3); g.stroke(); g.setLineDash([]);
    const phase1 = t < 6.2;
    const rec = t > 0.6 && t < 3.2;
    glyphPhone(g, ph.x, ph.y, s, phase1 ? COL.amber : 'rgba(236,233,228,.4)');
    const ledCol = t > 2.6 && t < 6 ? COL.cyan : t > 9.4 ? COL.mag : COL.mute;
    glyphLock(g, lk.x, lk.y, s, COL.text, ledCol);
    glyphSdr(g, sd.x, sd.y, s, phase1 ? 'rgba(255,79,139,.7)' : COL.mag, rec || (t > 6.6 && t < 9.4));
    pl.block({ x: ph.x - s * 0.3, y: ph.y - s * 0.52, w: s * 0.6, h: s * 1.04 });
    pl.block({ x: lk.x - s * 0.55, y: lk.y - s * 0.57, w: s * 0.75, h: s * 1.14 });
    pl.block({ x: sd.x - s * 0.47, y: sd.y - s * 0.64, w: s * 0.94, h: s * 0.86 });
    const F = MONO(10.5);
    const put = (str, x, y, col, cands) => {
      const p = pl.place(g, str, F, cands.map(([dx, dy, al]) => ({ x: x + dx, y: y + dy, align: al })));
      if (p) txt(g, str, p.x, p.y, { font: F, color: col, base: 'top' });
    };
    put('Kayıtlı telefon', ph.x, ph.y, COL.dim, [[0, s * 0.56, 'center']]);
    put('Akıllı kilit', lk.x, lk.y, COL.dim, [[0, s * 0.62, 'center']]);
    put('Saldırgan', sd.x, sd.y, COL.mag, [[s * 0.52, -6, 'left'], [-s * 0.52, -6, 'right'], [0, s * 0.26, 'center']]);
    // darbeler
    pulse(g, ph.x + s * 0.35, ph.y, lk.x - s * 0.3, lk.y, smooth((t - 0.4) / 2.2), COL.amber);
    pulse(g, ph.x + s * 0.3, ph.y + s * 0.2, sd.x - s * 0.3, sd.y - s * 0.45, smooth((t - 0.4) / 1.6), COL.amber);
    pulse(g, sd.x + s * 0.4, sd.y - s * 0.3, lk.x - s * 0.25, lk.y + s * 0.3, smooth((t - 6.8) / 2.4), COL.mag);
    // durum yazıları (tek satır, sabit bölgede)
    const stY = 6;
    let status = '', col = COL.dim;
    if (t < 2.6) { status = '1 · Telefon “AÇ” gönderir · saldırgan kaydeder'; col = COL.amber; }
    else if (t < 6.2) { status = 'Mesaj ✓ geçerli · parmak izi ✓ eşleşiyor → kapı açılır'; col = COL.cyan; }
    else if (t < 9.4) { status = '2 · Saldırgan kaydı tekrar oynatır'; col = COL.mag; }
    else { status = 'Mesaj ✓ geçerli · parmak izi ✗ uyuşmuyor → şüpheli, ek doğrulama'; col = COL.mag; }
    g.font = MONO(W < 560 ? 10 : 11.5, 500);
    txt(g, status, W / 2, stY + 10, { align: 'center', font: MONO(W < 560 ? 10 : 11.5, 500), color: col });

    // ---- alt: iz karşılaştırması
    const by = topH + 16, bh = H - by - 4;
    g.strokeStyle = 'rgba(236,233,228,.1)'; g.beginPath(); g.moveTo(0, topH + 4); g.lineTo(W, topH + 4); g.stroke();
    const sz = Math.min(bh - 26, W * 0.24);
    const showReplay = t >= 6.2;
    const incoming = showReplay ? replayed : genuine;
    cloud(g, sz / 2 + 6, by + 20 + sz / 2, sz, genuine, COL.amber, 'kayıtlı iz', null);
    if (t > 1.2) cloud(g, sz * 1.5 + 30, by + 20 + sz / 2, sz, incoming, showReplay ? COL.mag : COL.amber, 'gelen sinyal', null);
    // benzerlik skoru
    const sx = sz * 2 + 60, sw = W - sx - 8;
    const sim = showReplay ? 0.27 : 0.91, thr = 0.6;
    const vis = showReplay ? t > 9.4 : t > 2.6;
    txt(g, 'İZ BENZERLİĞİ', sx, by + 26, { font: MONO(10), color: COL.mute });
    const barY = by + 40;
    g.fillStyle = 'rgba(236,233,228,.08)'; g.fillRect(sx, barY, sw, 10);
    if (vis) { g.fillStyle = showReplay ? COL.mag : COL.cyan; g.fillRect(sx, barY, sw * sim, 10); }
    g.strokeStyle = COL.text; g.beginPath(); g.moveTo(sx + sw * thr + 0.5, barY - 6); g.lineTo(sx + sw * thr + 0.5, barY + 16); g.stroke();
    txt(g, `eşik ${fmt(thr, 2)}`, sx + sw * thr, barY + 30, { align: 'center', font: MONO(10), color: COL.dim });
    if (vis) txt(g, `skor ${fmt(sim, 2)} · ${showReplay ? 'reddet' : 'kabul'}`, sx, barY + 52, { font: MONO(12, 500), color: showReplay ? COL.mag : COL.cyan });
    txt(g, 'paket içeriği birebir aynı: “AÇ”', sx, by + bh - 4, { font: MONO(10), color: COL.mute });
  }

  return { root: P.root, onEnter(play) { if (play) tt = 0; }, update(dt) { draw(dt); } };
}
