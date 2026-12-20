// Sahne 10: Özellik çıkarımı → 2B özellik uzayı → açık küme (open-set) sınıflandırma
import { makePanel, makeCanvas, el, slider, button, screen, txt, Placer, COL, MONO, fmt, fmtS, rng, gauss, ease, REDUCED } from '../scope.js';

// Özellikler: x = CFO (ppm), y = I/Q faz hatası (°)
const CL = [
  { name: 'Kayıtlı telefon', col: COL.amber, mx: 4.8, my: 1.9, sx: 0.45, sy: 0.38, gdb: 0.4 },
  { name: 'Akıllı saat', col: COL.cyan, mx: -3.6, my: 3.6, sx: 0.5, sy: 0.4, gdb: -0.3 },
  { name: 'Kulaklık', col: COL.text, mx: 1.4, my: -2.4, sx: 0.42, sy: 0.45, gdb: 0.7 },
  { name: 'Modem', col: COL.steel, mx: -6.0, my: -1.2, sx: 0.55, sy: 0.35, gdb: -0.6 },
];
const XR = [-10, 10], YR = [-5.5, 6.5];

export function createIdentity(container) {
  const P = makePanel(container, { fig: 'Şekil 10', title: 'İzden kimliğe · açık küme tanıma' });
  const row = el('div', 'cvwrap split'); P.body.append(row);
  const left = el('div'); left.style.cssText = 'display:flex;flex-direction:column;gap:8px;flex:0 0 34%;min-width:0';
  row.append(left);
  const specC = makeCanvas(left);
  specC.wrap.style.flex = '0 0 55%';
  const fh = el('div', 'foot', 'ÇIKARILAN ÖZELLİKLER'); fh.style.cssText = 'letter-spacing:.08em;margin-top:6px';
  const feats = el('div', 'foot'); feats.style.cssText = 'min-height:60px;font-size:12px;line-height:1.7';
  left.append(fh, feats);
  const right = el('div'); right.style.cssText = 'position:relative;flex:1;min-width:0;display:flex;flex-direction:column';
  row.append(right);
  const sc = makeCanvas(right);
  const ctl = el('div', 'ctl'); ctl.style.gridTemplateColumns = 'auto auto minmax(150px,1fr)'; P.body.append(ctl);
  const bNew = button(ctl, 'Yeni sinyal', 'primary');
  const bUnk = button(ctl, 'Yabancı cihaz dene');
  const sThr = slider(ctl, { label: 'Karar eşiği (güven)', min: 0.02, max: 0.6, step: 0.01, value: 0.1, format: (v) => fmt(v, 2) });
  const decision = el('div', 'foot'); decision.style.cssText = 'grid-column:1/-1;font-size:12.5px;min-height:18px'; ctl.append(decision);

  const r = rng(7);
  const train = CL.map((c) => Array.from({ length: 36 }, () => ({ x: c.mx + gauss(r) * c.sx, y: c.my + gauss(r) * c.sy })));
  let cur = null, tt = 0, t0 = 0;
  const rr = rng(1234);

  function classify(x, y) {
    let best = -1, bs = 0, bd = 0;
    CL.forEach((c, k) => {
      const d2 = ((x - c.mx) / c.sx) ** 2 + ((y - c.my) / c.sy) ** 2;
      // güven = exp(−d²/2): gerçek bir örneğin bu kadar uzak düşme olasılığı (2B Gauss)
      const s = Math.exp(-d2 / 2);
      if (s > bs) { bs = s; best = k; bd = Math.sqrt(d2); }
    });
    return { k: best, score: bs, d: bd };
  }

  function newSignal(forceUnknown) {
    let x, y, truth;
    if (forceUnknown || rr() < 0.25) {
      let tries = 0;
      do { x = XR[0] + 1 + rr() * 18; y = YR[0] + 1 + rr() * 10; tries++; } while (classify(x, y).score > 0.01 && tries < 50);
      truth = -1;
    } else {
      truth = Math.floor(rr() * CL.length);
      const c = CL[truth];
      x = c.mx + gauss(rr) * c.sx * 1.1; y = c.my + gauss(rr) * c.sy * 1.1;
    }
    const gdb = truth >= 0 ? CL[truth].gdb + gauss(rr) * 0.08 : (rr() - 0.5) * 2.4;
    cur = { x, y, gdb, truth, t: 0 };
    t0 = tt;
  }
  bNew.onclick = () => newSignal(false);
  bUnk.onclick = () => newSignal(true);

  function drawSpec() {
    const g = specC.begin(), W = specC.w, H = specC.h;
    if (W < 60 || H < 60) return;
    const R = { x: 16, y: 16, w: W - 18, h: H - 34 };
    txt(g, 'SPEKTROGRAM · kayma abartılı', 0, 9, { font: MONO(10), color: COL.mute });
    screen(g, R, { nx: 6, ny: 6, center: false });
    g.save(); g.translate(10, R.y + R.h / 2); g.rotate(-Math.PI / 2); txt(g, 'frekans', 0, 0, { font: MONO(9), color: COL.mute, align: 'center' }); g.restore();
    txt(g, 't →', R.x + R.w, R.y + R.h + 12, { font: MONO(9), color: COL.mute, align: 'right' });
    if (!cur) { txt(g, 'sinyal bekleniyor', R.x + R.w / 2, R.y + R.h / 2 + 4, { align: 'center', font: MONO(10), color: COL.mute }); return; }
    const reveal = REDUCED ? 1 : Math.min(1, (tt - t0) / 0.9);
    const bits = [1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1];
    const fy = (khz) => R.y + R.h / 2 - (khz / 600) * R.h; // ±300 kHz ekran
    const off = cur.x * 2.4; // kHz
    g.save(); g.beginPath(); g.rect(R.x, R.y, R.w * reveal, R.h); g.clip();
    g.globalCompositeOperation = 'lighter';
    const bw = R.w / bits.length;
    bits.forEach((b, i) => {
      const fk = off * 6 + (b ? 125 : -125); // GFSK ±250 kHz sapma (CFO ölçeği gösterim için büyütüldü)
      const y = fy(fk);
      const grd = g.createLinearGradient(0, y - 9, 0, y + 9);
      grd.addColorStop(0, 'rgba(255,181,71,0)'); grd.addColorStop(0.5, 'rgba(255,214,150,.95)'); grd.addColorStop(1, 'rgba(255,181,71,0)');
      g.fillStyle = grd; g.fillRect(R.x + i * bw + 1, y - 9, bw - 2, 18);
    });
    g.restore();
    g.setLineDash([3, 3]); g.strokeStyle = 'rgba(63,208,224,.7)';
    g.beginPath(); g.moveTo(R.x, fy(0)); g.lineTo(R.x + R.w, fy(0)); g.stroke(); g.setLineDash([]);
  }

  function draw(dt) {
    tt += dt;
    drawSpec();
    const g = sc.begin(), W = sc.w, H = sc.h;
    if (W < 120 || H < 80) return;
    const R = { x: 34, y: 8, w: W - 38, h: H - 34 };
    const X = (v) => R.x + ((v - XR[0]) / (XR[1] - XR[0])) * R.w;
    const Y = (v) => R.y + R.h - ((v - YR[0]) / (YR[1] - YR[0])) * R.h;
    screen(g, R, { nx: 10, ny: 6, center: false });
    // eksenler
    for (let v = -10; v <= 10; v += 5) txt(g, v === 0 ? '0' : fmtS(v, 0), X(v), R.y + R.h + 13, { align: v === -10 ? 'left' : v === 10 ? 'right' : 'center', font: MONO(9.5), color: COL.mute });
    for (let v = -4; v <= 6; v += 2) txt(g, fmtS(v, 0).replace('±', ''), R.x - 5, Y(v) + 3, { align: 'right', font: MONO(9.5), color: COL.mute });
    txt(g, 'CFO (ppm) →', R.x + R.w, R.y + R.h + 26, { align: 'right', font: MONO(10), color: COL.amber });
    g.save(); g.translate(10, R.y); g.rotate(-Math.PI / 2); txt(g, '← I/Q faz hatası (°)', 0, 0, { align: 'right', font: MONO(10), color: COL.cyan }); g.restore();

    const thr = sThr.get();
    const rad = Math.sqrt(-2 * Math.log(thr)); // eşiğe karşılık gelen Mahalanobis yarıçapı
    const pl = new Placer({ x: R.x + 2, y: R.y + 2, w: R.w - 4, h: R.h - 4 });
    CL.forEach((c, k) => {
      for (const p of train[k]) { g.fillStyle = c.col; g.globalAlpha = 0.55; g.fillRect(X(p.x) - 1.5, Y(p.y) - 1.5, 3, 3); }
      g.globalAlpha = 1;
      const rx = (rad * c.sx / (XR[1] - XR[0])) * R.w, ry = (rad * c.sy / (YR[1] - YR[0])) * R.h;
      g.strokeStyle = c.col; g.lineWidth = 1; g.globalAlpha = 0.7; g.setLineDash([4, 3]);
      g.beginPath(); g.ellipse(X(c.mx), Y(c.my), rx, ry, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      pl.block({ x: X(c.mx) - rx, y: Y(c.my) - ry, w: 2 * rx, h: 2 * ry });
    });
    if (cur) pl.block({ x: X(cur.x) - 8, y: Y(cur.y) - 8, w: 16, h: 16 });
    CL.forEach((c) => {
      const rx = (rad * c.sx / (XR[1] - XR[0])) * R.w, ry = (rad * c.sy / (YR[1] - YR[0])) * R.h;
      const x = X(c.mx), y = Y(c.my);
      const p = pl.place(g, c.name, MONO(10.5, 500), [
        { x, y: y - ry - 18, align: 'center' }, { x, y: y + ry + 5, align: 'center' },
        { x: x + rx + 6, y: y - 7, align: 'left' }, { x: x - rx - 6, y: y - 7, align: 'right' },
      ]);
      if (p) txt(g, c.name, p.x, p.y, { font: MONO(10.5, 500), color: c.col, base: 'top' });
    });

    // yeni sinyal düşer
    if (cur) {
      const u = REDUCED ? 1 : ease((tt - t0 - 0.5) / 0.7);
      const res = classify(cur.x, cur.y);
      const unknown = res.score < thr;
      const px = X(cur.x), py = lerpN(R.y - 10, Y(cur.y), u);
      if (u >= 1) {
        const c = CL[res.k];
        g.setLineDash([2, 3]); g.strokeStyle = unknown ? COL.mag : c.col; g.globalAlpha = 0.6;
        g.beginPath(); g.moveTo(px, py); g.lineTo(X(c.mx), Y(c.my)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      }
      const col = u < 1 ? COL.text : unknown ? COL.mag : CL[res.k].col;
      g.fillStyle = col; g.beginPath(); g.arc(px, py, 5, 0, 7); g.fill();
      g.strokeStyle = col; g.globalAlpha = 0.5; g.beginPath(); g.arc(px, py, 10 + 3 * Math.sin(tt * 5), 0, 7); g.stroke(); g.globalAlpha = 1;
      if (u >= 1) {
        const s = unknown ? 'bilinmeyen cihaz' : `kabul · ${fmt(res.score, 2)}`;
        const p = pl.place(g, s, MONO(11, 500), [
          { x: px + 14, y: py - 20, align: 'left' }, { x: px - 14, y: py - 20, align: 'right' },
          { x: px + 14, y: py + 6, align: 'left' }, { x: px - 14, y: py + 6, align: 'right' },
        ]);
        if (p) {
          g.fillStyle = 'rgba(8,9,11,.85)'; g.fillRect(p.x - 4, p.y - 3, p.w + 8, p.h + 6);
          txt(g, s, p.x, p.y, { font: MONO(11, 500), color: col, base: 'top' });
        }
        const near = CL[res.k];
        decision.innerHTML = unknown
          ? `<span class="m">Karar: bilinmeyen cihaz</span> · en yakın küme ${near.name}, güven <b>${fmt(res.score, 2)}</b> &lt; eşik <b>${fmt(thr, 2)}</b> → reddet`
          : `<span style="color:${near.col}">Karar: ${near.name}</span> · güven <b>${fmt(res.score, 2)}</b> ≥ eşik <b>${fmt(thr, 2)}</b> → kabul`;
        feats.innerHTML = `CFO ≈ <b>${fmtS(cur.x * 2.4, 1)} kHz</b> (${fmtS(cur.x, 1)} ppm)<br>I/Q faz ≈ <b>${fmtS(cur.y, 1)}°</b><br>I/Q kazanç ≈ <b>${fmtS(cur.gdb, 2)} dB</b>`;
      } else {
        decision.innerHTML = '<span style="color:var(--mute)">özellikler çıkarılıyor…</span>';
      }
    } else {
      decision.innerHTML = '<span style="color:var(--mute)">“Yeni sinyal” ile bir ölçüm ekleyin.</span>';
      feats.innerHTML = 'CFO ≈ —<br>I/Q faz ≈ —<br>I/Q kazanç ≈ —';
    }
  }
  const lerpN = (a, b, t) => a + (b - a) * t;

  return {
    root: P.root,
    onEnter(play) { if (play || !cur) { cur = null; tt = 0; setTimeout(() => { if (!cur) newSignal(false); }, 700); } },
    update(dt) { draw(dt); },
    newSignal,
  };
}
