// Prosedürel dokular: harici görsel dosyası yok, her şey çevrimdışı üretilir.
import * as THREE from 'three';

function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function woodTexture() {
  const [c, g] = cnv(512, 1024); const r = rng(7);
  const grd = g.createLinearGradient(0, 0, 512, 0);
  grd.addColorStop(0, '#3a291e'); grd.addColorStop(0.5, '#43301f'); grd.addColorStop(1, '#382619');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 320; i++) {
    const x = r() * 512; const dark = r() < 0.6;
    g.strokeStyle = dark ? `rgba(18,10,6,${0.06 + r() * 0.2})` : `rgba(110,78,50,${0.05 + r() * 0.14})`;
    g.lineWidth = 0.6 + r() * 2.4;
    g.beginPath(); let xx = x; g.moveTo(xx, 0);
    const ph = r() * 10;
    for (let y = 0; y <= 1024; y += 24) { xx += (r() - 0.5) * 1.6; g.lineTo(xx + Math.sin(y * 0.006 + ph) * 3, y); }
    g.stroke();
  }
  return tex(c);
}

export function plankTexture() {
  const [c, g] = cnv(1024, 1024); const r = rng(11);
  const ph = 1024 / 8;
  for (let i = 0; i < 8; i++) {
    const l = 20 + r() * 8;
    g.fillStyle = `hsl(24, 22%, ${l * 0.5}%)`;
    g.fillRect(0, i * ph, 1024, ph);
    for (let k = 0; k < 40; k++) {
      g.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.12})`; g.lineWidth = 0.5 + r() * 1.5;
      g.beginPath(); const y0 = i * ph + r() * ph; g.moveTo(0, y0);
      for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y0 + Math.sin(x * 0.004 + k) * 2);
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, i * ph, 1024, 2);
    const off = r() * 1024; g.fillRect(off, i * ph, 2, ph);
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3);
  return t;
}

export function plasterTexture() {
  const [c, g] = cnv(512, 512); const r = rng(3);
  g.fillStyle = '#7a756e'; g.fillRect(0, 0, 512, 512);
  const img = g.getImageData(0, 0, 512, 512);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * 26;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 2);
  return t;
}

// PCB: 62 × 160 mm kart → 310 × 800 px
export function pcbTexture() {
  const [c, g] = cnv(620, 1600); const r = rng(5);
  const S = 2; g.scale(S, S);
  g.fillStyle = '#0b2a20'; g.fillRect(0, 0, 310, 800);
  // toprak dökümü (antenin altı boş: keep-out alanı)
  g.fillStyle = '#0f3527'; g.fillRect(8, 110, 294, 682);
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1;
  g.strokeRect(8, 110, 294, 682);
  // izler
  g.strokeStyle = '#1e5e45'; g.lineCap = 'round';
  const cx = 155, cy = 300;
  for (let i = 0; i < 26; i++) {
    g.lineWidth = 1.2 + r() * 1.6;
    const a = (i / 26) * Math.PI * 2;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34);
    const mx = cx + Math.cos(a) * (60 + r() * 50), my = cy + Math.sin(a) * (60 + r() * 50);
    g.lineTo(mx, cy + Math.sin(a) * 34); g.lineTo(mx, my);
    g.lineTo(mx + (r() - 0.5) * 80, my + (r() - 0.2) * 160);
    g.stroke();
  }
  // RF hattı: çipten antene (50 Ω mikroşerit)
  g.strokeStyle = '#2c7a5a'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(cx - 20, cy - 32); g.lineTo(cx - 20, 150); g.lineTo(55, 120); g.lineTo(55, 100); g.stroke();
  // pedler ve viyalar
  g.fillStyle = '#c9ab62';
  for (let i = 0; i < 80; i++) { const x = 20 + r() * 270, y = 130 + r() * 640; g.fillRect(x, y, 3 + r() * 4, 2 + r() * 3); }
  for (let i = 0; i < 120; i++) {
    const x = 20 + r() * 270, y = 125 + r() * 650;
    g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fillStyle = '#b8984f'; g.fill();
    g.beginPath(); g.arc(x, y, 0.9, 0, Math.PI * 2); g.fillStyle = '#061510'; g.fill();
  }
  // çip ayak izi
  g.fillStyle = '#d4b56a';
  for (let k = 0; k < 12; k++) {
    g.fillRect(cx - 27 + k * 4.6, cy - 36, 2, 6); g.fillRect(cx - 27 + k * 4.6, cy + 30, 2, 6);
    g.fillRect(cx - 36, cy - 27 + k * 4.6, 6, 2); g.fillRect(cx + 30, cy - 27 + k * 4.6, 6, 2);
  }
  // kristal pedleri
  g.fillRect(208, 290, 10, 20); g.fillRect(252, 290, 10, 20);
  // pil konnektörü
  g.fillRect(60, 760, 40, 18); g.fillRect(210, 760, 40, 18);
  // serigrafi
  g.fillStyle = 'rgba(236,233,228,.82)'; g.font = '500 13px monospace';
  g.fillText('U1', cx - 10, cy + 56); g.fillText('Y1', 226, 280); g.fillText('ANT1', 14, 92);
  g.fillText('BT+', 64, 752); g.fillText('BT−', 214, 752); g.fillText('J2', 270, 640);
  g.font = '500 9px monospace'; g.fillText('SMARTLOCK-RF  REV C', 70, 700);
  g.strokeStyle = 'rgba(236,233,228,.7)'; g.lineWidth = 1;
  g.strokeRect(200, 284, 70, 32);
  return tex(c);
}

export function keypadTexture() {
  const [c, g] = cnv(256, 600);
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 600);
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
  for (let i = 0; i < 12; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 50 + col * 78, y = 120 + row * 108;
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, 30, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.95)'; g.font = '400 34px "Inter", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(keys[i], x, y + 1);
  }
  g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '500 16px "JetBrains Mono", monospace'; g.textAlign = 'center';
  g.fillText('· · ·', 128, 46);
  return tex(c);
}

export function phoneScreen(unlocked) {
  const [c, g] = cnv(288, 600);
  const grd = g.createLinearGradient(0, 0, 0, 600);
  grd.addColorStop(0, '#101826'); grd.addColorStop(0.6, '#1a1712'); grd.addColorStop(1, '#2a1c10');
  g.fillStyle = grd; g.fillRect(0, 0, 288, 600);
  const rg = g.createRadialGradient(200, 420, 10, 200, 420, 260);
  rg.addColorStop(0, unlocked ? 'rgba(63,208,224,.30)' : 'rgba(255,181,71,.22)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 288, 600);
  g.fillStyle = '#ece9e4'; g.textAlign = 'center';
  g.font = '600 76px "Space Grotesk", sans-serif'; g.fillText('21:47', 144, 160);
  g.font = '400 18px "Inter", sans-serif'; g.fillStyle = 'rgba(236,233,228,.7)'; g.fillText('Perşembe, 3 Aralık', 144, 196);
  // kilit simgesi: ince çizgi
  const lx = 144, ly = 430;
  g.strokeStyle = unlocked ? '#3fd0e0' : '#ffb547'; g.lineWidth = 4;
  g.strokeRect(lx - 26, ly - 6, 52, 40);
  g.beginPath();
  if (unlocked) g.arc(lx + 20, ly - 6, 18, Math.PI, Math.PI * 1.95);
  else g.arc(lx, ly - 6, 18, Math.PI, Math.PI * 2);
  g.stroke();
  g.font = '500 17px "JetBrains Mono", monospace'; g.fillStyle = unlocked ? '#3fd0e0' : '#ffb547';
  g.fillText(unlocked ? 'KAPI AÇILDI' : 'KAPI · BAĞLANIYOR', 144, 510);
  return tex(c);
}

export function watchFace() {
  const [c, g] = cnv(160, 180);
  g.fillStyle = '#000'; g.fillRect(0, 0, 160, 180);
  g.lineWidth = 7; g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,181,71,.9)'; g.beginPath(); g.arc(80, 90, 62, -Math.PI / 2, Math.PI * 0.9); g.stroke();
  g.strokeStyle = 'rgba(63,208,224,.9)'; g.beginPath(); g.arc(80, 90, 50, -Math.PI / 2, Math.PI * 0.3); g.stroke();
  g.fillStyle = '#ece9e4'; g.font = '600 30px "Space Grotesk", sans-serif'; g.textAlign = 'center';
  g.fillText('21:47', 80, 101);
  return tex(c);
}
