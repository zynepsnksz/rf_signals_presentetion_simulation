// Her sahnenin ekran görüntüsünü alır ve yerleşim kurallarını otomatik denetler.
// Kullanım: npm run build && npm run shots   (isteğe bağlı: --views=1280x720 --scenes=1,5)
// dist/index.html doğrudan file:// ile açılır: çevrimdışı çalıştığı da böylece sınanır.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1];
const VIEWS = (arg('views') || '1280x720,1366x768,1920x1080,390x844').split(',').map((s) => s.split('x').map(Number));
const ONLY = arg('scenes') ? arg('scenes').split(',').map((n) => parseInt(n, 10) - 1) : null;
const OUT = path.resolve('screenshots');
const file = pathToFileURL(path.resolve('dist/index.html')).href;
// sahne başına bekleme (animasyonların oturması için, sn)
const WAIT = { 0: 4.2, 3: 7.2, 6: 4.8, 9: 2.4, 10: 10.5 };

const launch = async () => {
  const args = ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];
  try { return await chromium.launch({ channel: 'msedge', args }); }
  catch { return await chromium.launch({ args }); }
};

const browser = await launch();
const report = [];
for (const [w, h] of VIEWS) {
  const dir = path.join(OUT, `${w}x${h}`);
  fs.mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(file + '?s=1');
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
  const N = await page.evaluate(() => window.__app.N);
  for (let i = 0; i < N; i++) {
    if (ONLY && !ONLY.includes(i)) continue;
    if (i > 0) await page.evaluate((k) => window.__app.goTo(k, true), i);
    await page.waitForTimeout((WAIT[i] ?? 1.8) * 1000);
    const res = await page.evaluate(() => {
      const A = window.__app, L = A.layout;
      const inter = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
      const issues = [];
      const vis = A.textEls.filter((e) => parseFloat(getComputedStyle(e).opacity) > 0.02);
      if (vis.length > 1) issues.push(`aynı anda ${vis.length} metin görünür`);
      if (vis.length === 0) issues.push('hiç metin görünmüyor');
      const tr = vis[0] && vis[0].getBoundingClientRect();
      if (tr) {
        if (tr.top < 0 || tr.bottom > innerHeight || tr.left < 0 || tr.right > innerWidth) issues.push('metin ekrandan taşıyor');
        const T = L.text;
        if (tr.left < T.x - 1 || tr.right > T.x + T.w + 1 || tr.top < T.y - 1 || tr.bottom > T.y + T.h + 1) issues.push(`metin kendi bölgesinden taşıyor (${Math.round(tr.top)}..${Math.round(tr.bottom)} / ${T.y}..${T.y + T.h})`);
        for (const h of vis[0].querySelectorAll('h1,p,.kicker,.footer')) if (h.scrollWidth > h.clientWidth + 1) issues.push('metin satırı yatay taşıyor');
        const V = L.visual;
        const vr = { left: V.x, right: V.x + V.w, top: V.y, bottom: V.y + V.h };
        if (inter(tr, vr)) issues.push('metin görsel bölgesine giriyor');
      }
      const labs = A.labels.rects();
      for (let a = 0; a < labs.length; a++) {
        const ra = labs[a].r;
        if (tr && inter(ra, tr)) issues.push(`etiket ${labs[a].id} metinle çakışıyor`);
        if (ra.left < 0 || ra.top < 0 || ra.right > innerWidth || ra.bottom > innerHeight) issues.push(`etiket ${labs[a].id} ekrandan taşıyor`);
        for (let b = a + 1; b < labs.length; b++) if (inter(ra, labs[b].r)) issues.push(`etiket ${labs[a].id} ↔ ${labs[b].id} çakışıyor`);
      }
      // panel içi taşma: DOM elemanları panel dışına çıkıyor mu
      const pn = A.panels[A.state.active];
      if (pn) {
        const pr = pn.root.getBoundingClientRect();
        for (const e of pn.root.querySelectorAll('.ctl, .foot, .ph, .cvwrap, ol')) {
          const r = e.getBoundingClientRect();
          if (r.bottom > pr.bottom + 1 || r.right > pr.right + 1) issues.push(`panel içeriği taşıyor (${e.className})`);
        }
        for (const e of pn.root.querySelectorAll('.ph .ro, .sl-h, .foot')) if (e.scrollWidth > e.clientWidth + 2) issues.push(`yazı kırpılıyor (${e.className})`);
      }
      return { issues, labels: labs.length, q: A.world.quality };
    });
    const id = String(i + 1).padStart(2, '0');
    const name = `${id}-${await page.evaluate((k) => ['acilis','konusma','iceri','dalga','lab','mod','imza','sdr','takim','kimlik','replay','sinir','kullanim','proje','kapanis'][k], i)}.png`;
    await page.screenshot({ path: path.join(dir, name) });
    report.push({ view: `${w}x${h}`, scene: name, ...res });
    console.log(`${w}x${h} ${name}  etiket:${res.labels}  ${res.issues.length ? '⚠ ' + res.issues.join(' | ') : 'OK'}`);
  }
  if (errs.length) console.log(`${w}x${h} HATALAR:\n  ` + [...new Set(errs)].join('\n  '));
  await page.close();
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
const bad = report.filter((r) => r.issues.length);
console.log(bad.length ? `\n${bad.length} görüntüde sorun var.` : '\nTüm görüntüler yerleşim denetiminden geçti.');
