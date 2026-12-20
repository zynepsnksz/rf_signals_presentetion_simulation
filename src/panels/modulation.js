// Sahne 6: ASK / FSK / PSK ve dönen fazör: s(t) = I·cos(ωt) − Q·sin(ωt)
import { makePanel, makeCanvas, screen, glow, txt, Placer, COL, MONO, fmtS, smooth, REDUCED } from '../scope.js';

const BITS = [1, 0, 1, 1, 0, 0, 1, 0];
const SYMS = [45, 135, 315, 225, 45, 315]; // QPSK sembol açıları (°)

export function createModulation(container) {
  const P = makePanel(container, { fig: 'Şekil 06', title: 'Veri dalgaya biner' });
  const cv = makeCanvas(P.body);
  P.ro.innerHTML = `bitler: <b>${BITS.join('')}</b>`;
  let t0 = 0, tt = 0;

  function phasorAngle(t) {
    const hold = 1.6, move = 0.6, per = hold + move;
    const k = Math.floor(t / per), u = (t % per) - hold;
    const a0 = SYMS[k % SYMS.length], a1 = SYMS[(k + 1) % SYMS.length];
    let d = ((a1 - a0 + 540) % 360) - 180;
    return (a0 + (u > 0 ? d * smooth(u / move) : 0)) * Math.PI / 180;
  }

  function draw(dt) {
    if (!REDUCED) tt += dt;
    const g = cv.begin(), W = cv.w, H = cv.h;
    const stacked = W < 560;
    const topH = Math.round(H * (stacked ? 0.5 : 0.55));
    const gl = 58;
    // ---- üst: bit dizisi + üç modülasyon
    const bw = (W - gl - 4) / BITS.length;
    const rowY = 4, rowH = 20;
    BITS.forEach((b, i) => {
      const x = gl + i * bw;
      g.strokeStyle = 'rgba(236,233,228,.14)'; g.strokeRect(x + 2.5, rowY + 0.5, bw - 5, rowH);
      txt(g, String(b), x + bw / 2, rowY + 15, { align: 'center', font: MONO(13, 500), color: b ? COL.text : COL.mute });
    });
    txt(g, 'bit', 4, rowY + 15, { font: MONO(10), color: COL.mute });
    const strips = [
      { name: 'ASK', sub: 'genlik', col: COL.amber },
      { name: 'FSK', sub: 'frekans', col: COL.cyan },
      { name: 'PSK', sub: 'faz', col: COL.text },
    ];
    const sy0 = rowY + rowH + 8, sh = (topH - sy0 - 4) / 3;
    const sweep = REDUCED ? -1 : (tt * 0.22) % 1;
    strips.forEach((s, k) => {
      const r = { x: gl, y: sy0 + k * sh + 2, w: W - gl - 4, h: sh - 6 };
      screen(g, r, { nx: BITS.length, ny: 2 });
      txt(g, s.name, 4, r.y + r.h / 2 - 1, { font: MONO(12, 500), color: s.col });
      txt(g, s.sub, 4, r.y + r.h / 2 + 13, { font: MONO(10), color: COL.mute });
      const cy = r.y + r.h / 2, a = r.h * 0.38;
      let ph = 0;
      glow(g, s.col, 1.3, (g) => {
        for (let px = 0; px <= r.w; px++) {
          const u = (px / r.w) * BITS.length;
          const bi = Math.min(BITS.length - 1, Math.floor(u));
          const b = BITS[bi];
          let y;
          if (k === 0) y = (b ? 1 : 0.18) * Math.sin(2 * Math.PI * 3 * u);
          else if (k === 1) { ph += (2 * Math.PI * (b ? 4 : 2) * BITS.length) / r.w; y = Math.sin(ph); }
          else y = Math.sin(2 * Math.PI * 3 * u + (b ? 0 : Math.PI));
          const yy = cy - a * y;
          px === 0 ? g.moveTo(r.x + px, yy) : g.lineTo(r.x + px, yy);
        }
      });
      if (sweep >= 0) {
        g.fillStyle = 'rgba(255,181,71,.06)';
        const bi = Math.floor(sweep * BITS.length);
        g.fillRect(r.x + bi * bw, r.y, bw, r.h);
      }
    });

    // ---- alt: fazör ve s(t)
    const by = topH + 14, bh = H - by - 2;
    const S = stacked ? Math.min(bh * 0.5, W * 0.7) : Math.min(bh, W * 0.36);
    const pr = { x: 0, y: by, w: S, h: stacked ? S : bh };
    const cx = pr.x + S / 2 + 4, cy = pr.y + pr.h / 2;
    const R = S * 0.36;
    const ang = REDUCED ? Math.PI / 4 : phasorAngle(tt);
    const I = Math.cos(ang), Q = Math.sin(ang);
    // eksenler
    g.strokeStyle = COL.grid2; g.lineWidth = 1;
    g.beginPath(); g.moveTo(cx - R * 1.3, cy); g.lineTo(cx + R * 1.3, cy); g.moveTo(cx, cy + R * 1.3); g.lineTo(cx, cy - R * 1.3); g.stroke();
    g.strokeStyle = 'rgba(236,233,228,.1)'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    const pl = new Placer({ x: pr.x, y: pr.y - 4, w: S + 8, h: pr.h + 8 });
    txt(g, 'I', cx + R * 1.3 + 4, cy + 4, { font: MONO(12, 500), color: COL.amber });
    txt(g, 'Q', cx + 5, cy - R * 1.3 + 4, { font: MONO(12, 500), color: COL.cyan });
    pl.block({ x: cx + R * 1.3, y: cy - 8, w: 14, h: 14 }); pl.block({ x: cx, y: cy - R * 1.3 - 8, w: 16, h: 14 });
    // QPSK hedef noktaları
    for (const d of [45, 135, 225, 315]) {
      const a = (d * Math.PI) / 180, px = cx + R * Math.cos(a), py = cy - R * Math.sin(a);
      g.strokeStyle = 'rgba(236,233,228,.35)'; g.beginPath(); g.moveTo(px - 4, py); g.lineTo(px + 4, py); g.moveTo(px, py - 4); g.lineTo(px, py + 4); g.stroke();
    }
    const tx = cx + R * I, ty = cy - R * Q;
    // izdüşümler
    g.setLineDash([3, 3]); g.strokeStyle = 'rgba(236,233,228,.45)';
    g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx, cy); g.moveTo(tx, ty); g.lineTo(cx, ty); g.stroke(); g.setLineDash([]);
    glow(g, COL.amber, 2.4, (g) => { g.moveTo(cx, cy); g.lineTo(tx, cy); });
    glow(g, COL.cyan, 2.4, (g) => { g.moveTo(cx, cy); g.lineTo(cx, ty); });
    glow(g, COL.text, 2, (g) => { g.moveTo(cx, cy); g.lineTo(tx, ty); });
    g.fillStyle = COL.text; g.beginPath(); g.arc(tx, ty, 3.5, 0, Math.PI * 2); g.fill();
    pl.block({ x: tx - 6, y: ty - 6, w: 12, h: 12 });
    pl.block({ x: Math.min(cx, tx), y: cy - 3, w: Math.abs(tx - cx), h: 6 });
    pl.block({ x: cx - 3, y: Math.min(cy, ty), w: 6, h: Math.abs(ty - cy) });
    const sI = `I = ${fmtS(I, 2)}`, sQ = `Q = ${fmtS(Q, 2)}`;
    const below = I >= 0 ? cy + 6 : cy + 6;
    let p = pl.place(g, sI, MONO(11), [{ x: tx, y: Q >= 0 ? below : cy - 20, align: 'center' }, { x: tx + 6, y: below, align: 'left' }, { x: tx - 6, y: below, align: 'right' }, { x: tx, y: cy - 20, align: 'center' }]);
    if (p) txt(g, sI, p.x, p.y, { font: MONO(11), color: COL.amber, base: 'top' });
    p = pl.place(g, sQ, MONO(11), [{ x: I >= 0 ? cx - 8 : cx + 8, y: ty - 7, align: I >= 0 ? 'right' : 'left' }, { x: cx - 8, y: ty - 7, align: 'right' }, { x: cx + 8, y: ty - 7, align: 'left' }]);
    if (p) txt(g, sQ, p.x, p.y, { font: MONO(11), color: COL.cyan, base: 'top' });

    // s(t)
    const sx = stacked ? 0 : S + 26;
    const sr = stacked ? { x: 0, y: pr.y + S + 30, w: W, h: H - (pr.y + S + 30) - 22 } : { x: sx, y: by + 26, w: W - sx - 2, h: bh - 26 - 22 };
    txt(g, 's(t) = I·cos(ωt) − Q·sin(ωt)', sr.x, sr.y - 10, { font: MONO(13, 500), color: COL.text });
    if (sr.h > 30) {
      screen(g, sr, { nx: 8, ny: 4 });
      const cyy = sr.y + sr.h / 2, a = sr.h * 0.3;
      const cyc = 3;
      const curve = (fn, col, lw, al) => glow(g, col, lw, (g) => {
        for (let px = 0; px <= sr.w; px++) {
          const wt = (px / sr.w) * cyc * 2 * Math.PI;
          const y = cyy - a * fn(wt);
          px === 0 ? g.moveTo(sr.x + px, y) : g.lineTo(sr.x + px, y);
        }
      }, al);
      curve((wt) => I * Math.cos(wt), COL.amber, 1, 0.55);
      curve((wt) => -Q * Math.sin(wt), COL.cyan, 1, 0.55);
      curve((wt) => I * Math.cos(wt) - Q * Math.sin(wt), COL.text, 1.8, 1);
      const ly = sr.y + sr.h + 8;
      const items = [['I·cos(ωt)', COL.amber], ['−Q·sin(ωt)', COL.cyan], ['s(t)', COL.text]];
      let lx = sr.x;
      g.font = MONO(10);
      for (const [s, c] of items) {
        g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(lx, ly + 6); g.lineTo(lx + 14, ly + 6); g.stroke();
        txt(g, s, lx + 19, ly + 1, { font: MONO(10), color: COL.dim, base: 'top' });
        lx += 19 + g.measureText(s).width + 16;
      }
    }
  }

  return {
    root: P.root,
    onEnter() { t0 = 0; tt = 0; void t0; },
    update(dt) { draw(dt); },
  };
}
