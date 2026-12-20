// Sahne 12A: Nerelerde kullanılıyor — tipik frekans bantları üzerinde uygulama alanları
import { makePanel, makeCanvas, glow, txt, Placer, COL, MONO, SANS } from '../scope.js';

const ISM24 = [2400, 2483.5];
const ROWS = [
  { name: 'IoT ağlarına erişim kontrolü', sub: 'akıllı kilit, sensör ağları', bands: [[863, 870], ISM24] },
  { name: 'Endüstriyel sensörler', sub: 'kablosuz ölçüm, SCADA', bands: [[433.05, 434.79], [863, 870], ISM24] },
  { name: 'Kablosuz tıbbi cihazlar', sub: 'implant (MICS), giyilebilir', bands: [[402, 405], ISM24] },
  { name: 'Drone tespiti', sub: 'kumanda ve görüntü bağlantısı', bands: [ISM24, [5725, 5875]] },
  { name: 'Sahte baz istasyonu tespiti', sub: 'GSM / LTE', bands: [[791, 821], [925, 960], [1805, 1880], [2110, 2170], [2620, 2690]] },
  { name: 'Savunma · elektronik harp', sub: 'SEI: belirli verici tanıma', bands: [[30, 6000]], wide: true },
];
const SDRS = [
  { name: 'HackRF One', range: [1, 6000], col: COL.amber, note: '1 MHz – 6 GHz' },
  { name: 'KrakenSDR', range: [24, 1766], col: COL.cyan, note: '24 – 1766 MHz' },
];
const FMIN = 10, FMAX = 7000; // MHz (log)

export function createUses(container) {
  const P = makePanel(container, { fig: 'Şekil 12', title: 'Nerelerde kullanılıyor' });
  const cv = makeCanvas(P.body);
  P.ro.innerHTML = '<i>logaritmik eksen · M = MHz, G = GHz</i>';
  let tt = 0;

  function draw(dt) {
    tt += dt;
    const g = cv.begin(), W = cv.w, H = cv.h;
    const small = W < 560;
    const labW = small ? Math.min(150, W * 0.42) : Math.min(260, W * 0.36);
    const R = { x: labW + 10, y: 34, w: W - labW - 18, h: H - 34 - 20 };
    const X = (f) => R.x + (Math.log10(Math.max(FMIN, f) / FMIN) / Math.log10(FMAX / FMIN)) * R.w;
    const nRows = ROWS.length + SDRS.length;
    const gapSdr = 18;
    const rh = (R.h - gapSdr) / nRows;
    // dikey ızgara: on yıllar ve önemli bantlar
    g.lineWidth = 1;
    for (const f of [10, 100, 1000]) {
      g.strokeStyle = COL.grid2; g.beginPath(); g.moveTo(X(f) + 0.5, R.y); g.lineTo(X(f) + 0.5, R.y + R.h); g.stroke();
    }
    const pl = new Placer({ x: R.x - 30, y: 0, w: R.w + 40, h: R.y });
    const ticks = [[10, '10 M'], [100, '100 M'], [433, '433 M'], [868, '868 M'], [1000, '1 G'], [2440, '2,4 G'], [5800, '5,8 G']];
    for (const [f, s] of ticks) {
      const major = f === 10 || f === 100 || f === 1000;
      if (!major) { g.strokeStyle = 'rgba(236,233,228,.07)'; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(X(f) + 0.5, R.y); g.lineTo(X(f) + 0.5, R.y + R.h); g.stroke(); g.setLineDash([]); }
      const p = pl.place(g, s, MONO(10), [{ x: X(f), y: R.y - 16, align: 'center' }, { x: X(f), y: R.y - 30, align: 'center' }], { force: false });
      if (p) txt(g, s, p.x, p.y, { font: MONO(10), color: major ? COL.dim : COL.text, base: 'top' });
    }
    // satırlar
    ROWS.forEach((row, i) => {
      const y = R.y + i * rh, cy = y + rh / 2;
      g.strokeStyle = 'rgba(236,233,228,.07)'; g.beginPath(); g.moveTo(0, y + rh + 0.5); g.lineTo(W, y + rh + 0.5); g.stroke();
      const nf = small ? 11 : Math.min(15, Math.max(12, rh * 0.3));
      txt(g, row.name, 0, cy - (small ? 1 : 2), { font: SANS(nf, 500), color: COL.text });
      if (rh > 34) txt(g, row.sub, 0, cy + nf * 0.95, { font: MONO(small ? 9 : 10), color: COL.mute });
      for (const [a, b] of row.bands) {
        const x1 = X(a), x2 = Math.max(X(b), x1 + 3);
        if (row.wide) {
          const grd = g.createLinearGradient(x1, 0, x2, 0);
          grd.addColorStop(0, 'rgba(236,233,228,0.05)'); grd.addColorStop(0.5, 'rgba(236,233,228,0.35)'); grd.addColorStop(1, 'rgba(236,233,228,0.12)');
          g.fillStyle = grd; g.fillRect(x1, cy - 4, x2 - x1, 8);
          txt(g, '… radar, haberleşme', x2 - 4, cy - 8, { font: MONO(9.5), color: COL.mute, align: 'right' });
        } else {
          g.fillStyle = 'rgba(236,233,228,.9)'; g.fillRect(x1, cy - 7, x2 - x1, 14);
          g.fillStyle = 'rgba(236,233,228,.12)'; g.fillRect(x1 - 3, cy - 10, x2 - x1 + 6, 20);
        }
      }
    });
    // SDR kapsama çubukları
    const sy0 = R.y + ROWS.length * rh + gapSdr;
    g.strokeStyle = 'rgba(236,233,228,.18)'; g.beginPath(); g.moveTo(0, sy0 - gapSdr / 2); g.lineTo(W, sy0 - gapSdr / 2); g.stroke();
    SDRS.forEach((s, i) => {
      const cy = sy0 + i * rh + rh / 2;
      txt(g, s.name, 0, cy + 4, { font: MONO(small ? 10.5 : 12, 500), color: s.col });
      const x1 = X(s.range[0]), x2 = X(s.range[1]);
      glow(g, s.col, 3, (g) => { g.moveTo(x1, cy); g.lineTo(x2, cy); });
      g.strokeStyle = s.col; g.lineWidth = 1; g.beginPath(); g.moveTo(x2, cy - 6); g.lineTo(x2, cy + 6); g.stroke();
      if (s.range[0] >= FMIN) { g.beginPath(); g.moveTo(x1, cy - 6); g.lineTo(x1, cy + 6); g.stroke(); }
      else { g.fillStyle = s.col; g.beginPath(); g.moveTo(x1 - 2, cy); g.lineTo(x1 + 6, cy - 4); g.lineTo(x1 + 6, cy + 4); g.fill(); }
      const tw = (g.font = MONO(10), g.measureText(s.note).width);
      const tx = x2 + 8 + tw < W ? x2 + 8 : x2 - 8 - tw;
      txt(g, s.note, tx, cy - 7, { font: MONO(10), color: COL.dim, base: 'bottom' });
    });
    txt(g, 'frekans (log) →', R.x + R.w, H - 4, { font: MONO(10), color: COL.mute, align: 'right' });
  }

  return { root: P.root, onEnter() {}, update(dt) { draw(dt); } };
}
