// Sahne 8: SDR blok şeması (anten → LNA → karıştırıcı/LO → ADC → bilgisayar) ve canlı I/Q örnekleme
import { makePanel, makeCanvas, screen, glow, txt, Placer, COL, MONO, REDUCED } from '../scope.js';

export function createSdr(container) {
  const P = makePanel(container, { fig: 'Şekil 08', title: 'Yazılım tanımlı radyo' });
  const cv = makeCanvas(P.body);
  P.ro.innerHTML = `örnekleme <b>f<sub>s</sub> = 20 MS/s</b> <i>(yavaşlatılmış)</i> · 8 bit`;
  let tt = 0;
  const samples = []; // {i, q}
  let nextS = 0;
  const bb = (t) => ({ // taban bant sinyali (QPSK benzeri, yumuşatılmış)
    i: 0.75 * Math.cos(2 * Math.PI * 0.23 * t) + 0.15 * Math.cos(2 * Math.PI * 0.71 * t + 1),
    q: 0.7 * Math.sin(2 * Math.PI * 0.23 * t + 0.4) + 0.18 * Math.sin(2 * Math.PI * 0.53 * t),
  });

  function block(g, x, y, w, h, label, col = COL.text) {
    g.fillStyle = 'rgba(10,11,13,.95)'; g.fillRect(x - w / 2, y - h / 2, w, h);
    g.strokeStyle = col; g.globalAlpha = 0.8; g.lineWidth = 1.2; g.strokeRect(x - w / 2 + 0.5, y - h / 2 + 0.5, w - 1, h - 1); g.globalAlpha = 1;
    if (label) txt(g, label, x, y + 4, { align: 'center', font: MONO(11, 500), color: col });
  }

  function draw(dt) {
    if (!REDUCED) tt += dt;
    const g = cv.begin(), W = cv.w, H = cv.h;
    const small = W < 560;
    const dH = Math.round(H * 0.5);
    const yM = dH * 0.5, yU = dH * 0.22, yL = dH * 0.78;
    const X = (f) => 10 + f * (W - 20);
    const xA = X(0.03), xLna = X(0.13), xSp = X(0.22), xMix = X(0.32), xLpf = X(0.5), xAdc = X(0.66), xPc = X(0.89);
    const bh = Math.max(22, Math.min(30, dH * 0.16));
    const pl = new Placer({ x: 0, y: 0, w: W, h: dH });

    // kablolar
    const wire = (pts, col, off) => {
      g.strokeStyle = 'rgba(236,233,228,.22)'; g.lineWidth = 1.2; g.setLineDash([]);
      g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      if (!REDUCED) {
        g.strokeStyle = col; g.lineWidth = 2; g.setLineDash([2, 12]); g.lineDashOffset = -tt * 40 + off;
        g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
      }
    };
    wire([[xA, yM], [xSp, yM]], COL.amber, 0);
    wire([[xSp, yM], [xSp, yU], [xPc - 34, yU], [xPc - 34, yM - 8]], COL.amber, 0);
    wire([[xSp, yM], [xSp, yL], [xPc - 34, yL], [xPc - 34, yM + 8]], COL.cyan, 0);
    g.fillStyle = COL.text; g.beginPath(); g.arc(xSp, yM, 2.5, 0, 7); g.fill();
    // LO
    const xLo = xMix, yLo = yM;
    g.strokeStyle = 'rgba(236,233,228,.3)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(xLo, yLo - bh / 2); g.lineTo(xLo, yU + 13); g.moveTo(xLo, yLo + bh / 2); g.lineTo(xLo, yL - 13); g.stroke();
    block(g, xLo, yLo, small ? 36 : 44, bh, 'LO', COL.text);
    pl.block({ x: xLo - 24, y: yLo - bh / 2, w: 48, h: bh });
    txt(g, '0°', xLo + 6, (yLo - bh / 2 + yU + 13) / 2 + 4, { font: MONO(9.5), color: COL.mute });
    txt(g, '90°', xLo + 6, (yLo + bh / 2 + yL - 13) / 2 + 4, { font: MONO(9.5), color: COL.mute });
    // anten
    g.strokeStyle = COL.text; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(xA, yM); g.lineTo(xA, yM - 26); g.moveTo(xA - 9, yM - 36); g.lineTo(xA, yM - 26); g.lineTo(xA + 9, yM - 36); g.stroke();
    pl.block({ x: xA - 10, y: yM - 38, w: 20, h: 40 });
    // LNA (üçgen)
    g.fillStyle = 'rgba(10,11,13,.95)'; g.strokeStyle = COL.amber; g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(xLna - 14, yM - 15); g.lineTo(xLna + 16, yM); g.lineTo(xLna - 14, yM + 15); g.closePath(); g.fill(); g.stroke();
    pl.block({ x: xLna - 15, y: yM - 16, w: 32, h: 32 });
    // karıştırıcılar
    for (const [y, c] of [[yU, COL.amber], [yL, COL.cyan]]) {
      g.fillStyle = 'rgba(10,11,13,.95)'; g.beginPath(); g.arc(xMix, y, 12, 0, 7); g.fill();
      g.strokeStyle = c; g.lineWidth = 1.3; g.stroke();
      g.beginPath(); g.moveTo(xMix - 6, y - 6); g.lineTo(xMix + 6, y + 6); g.moveTo(xMix + 6, y - 6); g.lineTo(xMix - 6, y + 6); g.stroke();
      pl.block({ x: xMix - 13, y: y - 13, w: 26, h: 26 });
      const lw = small ? 34 : 44;
      block(g, xLpf, y, lw, bh, '', c);
      g.strokeStyle = c; g.beginPath(); g.moveTo(xLpf - lw / 2 + 8, y - 4); g.lineTo(xLpf, y - 4); g.quadraticCurveTo(xLpf + 8, y - 4, xLpf + lw / 2 - 8, y + 6); g.stroke();
      pl.block({ x: xLpf - lw / 2, y: y - bh / 2, w: lw, h: bh });
      block(g, xAdc, y, small ? 38 : 46, bh, 'ADC', c);
      pl.block({ x: xAdc - 23, y: y - bh / 2, w: 46, h: bh });
    }
    // bilgisayar
    const pw = small ? 64 : 84, ph = Math.min(dH * 0.42, 62);
    g.fillStyle = 'rgba(10,11,13,.95)'; g.fillRect(xPc - pw / 2, yM - ph / 2, pw, ph);
    g.strokeStyle = COL.text; g.lineWidth = 1.2; g.strokeRect(xPc - pw / 2 + 0.5, yM - ph / 2 + 0.5, pw - 1, ph - 1);
    g.strokeStyle = 'rgba(236,233,228,.4)'; g.lineWidth = 1;
    for (let k = 0; k < 4; k++) { const yy = yM - ph / 2 + 12 + k * 9; g.beginPath(); g.moveTo(xPc - pw / 2 + 10, yy); g.lineTo(xPc - pw / 2 + 10 + (pw - 20) * (0.4 + 0.5 * ((k * 37) % 10) / 10), yy); g.stroke(); }
    pl.block({ x: xPc - pw / 2, y: yM - ph / 2, w: pw, h: ph });
    txt(g, 'I', xAdc + 30, yU - 6, { font: MONO(11, 500), color: COL.amber });
    txt(g, 'Q', xAdc + 30, yL - 6, { font: MONO(11, 500), color: COL.cyan });

    // etiketler (çarpışma kontrollü)
    const F = MONO(small ? 9.5 : 10.5);
    const lab = (s, x, y, cands, col = COL.dim) => {
      const p = pl.place(g, s, F, cands.map(([dx, dy, al]) => ({ x: x + dx, y: y + dy, align: al })));
      if (p) txt(g, s, p.x, p.y, { font: F, color: col, base: 'top' });
    };
    lab('Anten', xA, yM, [[0, 6, 'center'], [12, 6, 'left']]);
    lab('LNA', xLna, yM, [[0, 20, 'center'], [0, -32, 'center']]);
    lab(small ? 'Karışt.' : 'Karıştırıcı', xMix, yU, [[0, -30, 'center'], [16, -26, 'left']]);
    lab(small ? 'Yerel osil.' : 'Yerel osilatör', xLo, yLo, [[30, -6, 'left'], [-30, -6, 'right']]);
    lab(small ? 'AGF' : 'Alçak geçiren', xLpf, yU, [[0, -30, 'center'], [0, -bh / 2 - 16, 'center']]);
    lab(small ? 'A/D' : 'analog → dijital', xAdc, yL, [[0, bh / 2 + 6, 'center']]);
    lab('Bilgisayar', xPc, yM, [[0, ph / 2 + 6, 'center'], [0, -ph / 2 - 18, 'center']], COL.text);
    // donanım / yazılım ayrımı: alt kenarda ince parantezler
    const brY = dH - 6;
    const bracket = (x1, x2, s, col) => {
      g.strokeStyle = col; g.globalAlpha = 0.55; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x1, brY - 5); g.lineTo(x1, brY); g.lineTo(x2, brY); g.lineTo(x2, brY - 5); g.stroke(); g.globalAlpha = 1;
      g.font = MONO(10); const w = g.measureText(s).width;
      g.fillStyle = 'rgb(17,18,21)'; g.fillRect((x1 + x2) / 2 - w / 2 - 6, brY - 6, w + 12, 12);
      txt(g, s, (x1 + x2) / 2, brY + 4, { align: 'center', font: MONO(10), color: col });
    };
    bracket(xA - 12, xAdc + 26, 'DONANIM', COL.mute);
    bracket(xPc - pw / 2, xPc + pw / 2, 'YAZILIM', COL.amber);

    // ---- alt: örnekleme ve I/Q dizileri
    const sy = dH + 14, sh = H - sy - 4;
    const numW = small ? 110 : 150;
    const R = { x: 0, y: sy + 16, w: W - numW - 14, h: sh - 16 };
    txt(g, 'ÖRNEKLEME · analog → sayı', 0, sy + 6, { font: MONO(10), color: COL.mute });
    screen(g, R, { nx: 12, ny: 4 });
    const span = 6, now = tt;
    const tx = (t) => R.x + R.w * (1 - (now - t) / span);
    const half = R.h / 4;
    const cI = R.y + half, cQ = R.y + 3 * half;
    g.save(); g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip();
    glow(g, COL.amber, 1.3, (g) => { for (let px = 0; px <= R.w; px += 2) { const t = now - span + (px / R.w) * span; const y = cI - half * 0.8 * bb(t).i; px ? g.lineTo(R.x + px, y) : g.moveTo(R.x + px, y); } }, 0.7);
    glow(g, COL.cyan, 1.3, (g) => { for (let px = 0; px <= R.w; px += 2) { const t = now - span + (px / R.w) * span; const y = cQ - half * 0.8 * bb(t).q; px ? g.lineTo(R.x + px, y) : g.moveTo(R.x + px, y); } }, 0.7);
    // örnekler
    const Ts = 0.25;
    while (nextS <= now) { const v = bb(nextS); samples.unshift({ t: nextS, i: Math.round(127 * v.i), q: Math.round(127 * v.q) }); nextS += Ts; }
    while (samples.length > 40) samples.pop();
    for (const s of samples) {
      const x = tx(s.t);
      if (x < R.x) continue;
      g.strokeStyle = 'rgba(236,233,228,.25)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, cI); g.lineTo(x, cI - half * 0.8 * (s.i / 127)); g.moveTo(x, cQ); g.lineTo(x, cQ - half * 0.8 * (s.q / 127)); g.stroke();
      g.fillStyle = COL.amber; g.beginPath(); g.arc(x, cI - half * 0.8 * (s.i / 127), 2.2, 0, 7); g.fill();
      g.fillStyle = COL.cyan; g.beginPath(); g.arc(x, cQ - half * 0.8 * (s.q / 127), 2.2, 0, 7); g.fill();
    }
    g.restore();
    txt(g, 'I(t)', R.x + 6, R.y + 13, { font: MONO(10), color: COL.amber });
    txt(g, 'Q(t)', R.x + 6, cQ - half + 13, { font: MONO(10), color: COL.cyan });
    // sayı sütunları
    const nx = W - numW;
    txt(g, 'I[n]', nx + 8, sy + 6, { font: MONO(10, 500), color: COL.amber });
    txt(g, 'Q[n]', nx + numW / 2 + 4, sy + 6, { font: MONO(10, 500), color: COL.cyan });
    const rowH = 15, rows = Math.max(1, Math.floor((R.h - 4) / rowH));
    for (let k = 0; k < Math.min(rows, samples.length); k++) {
      const s = samples[k];
      const a = k === 0 ? 1 : Math.max(0.25, 0.8 - k * 0.06);
      g.globalAlpha = a;
      const f = (v) => ((v < 0 ? '−' : '') + Math.abs(v)).padStart(4, ' ');
      txt(g, f(s.i), nx + 8, R.y + 12 + k * rowH, { font: MONO(11), color: k === 0 ? COL.amber : COL.text });
      txt(g, f(s.q), nx + numW / 2 + 4, R.y + 12 + k * rowH, { font: MONO(11), color: k === 0 ? COL.cyan : COL.text });
    }
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(236,233,228,.12)'; g.beginPath(); g.moveTo(nx - 6.5, sy); g.lineTo(nx - 6.5, H - 4); g.stroke();
  }

  return { root: P.root, onEnter() {}, update(dt) { draw(dt); } };
}
