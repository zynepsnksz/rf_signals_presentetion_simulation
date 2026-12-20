// Klavye ile gerçek geçiş testi: ↓ / boşluk / ↑, geçiş sırasında metin çakışması ve takılma kontrolü.
import { chromium } from 'playwright';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const file = pathToFileURL(path.resolve('dist/index.html')).href;
const browser = await chromium.launch({ channel: 'msedge', args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }).catch(() => chromium.launch());
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(file);
await page.waitForFunction(() => window.__ready === true);
await page.waitForTimeout(3500);
const sample = () => page.evaluate(() => {
  const A = window.__app;
  const vis = A.textEls.filter((e) => parseFloat(getComputedStyle(e).opacity) > 0.02).length;
  return { active: A.state.active, p: +A.state.p.toFixed(2), vis };
});
let maxVis = 0; const bad = [];
async function press(key, expect) {
  await page.keyboard.press(key);
  for (let k = 0; k < 12; k++) { await page.waitForTimeout(150); const s = await sample(); maxVis = Math.max(maxVis, s.vis); }
  await page.waitForTimeout(400);
  const s = await sample();
  if (s.active !== expect || Math.abs(s.p - expect) > 0.01 || s.vis !== 1) bad.push({ key, expect, ...s });
  console.log(key.padEnd(9), '→ beklenen', expect, 'aktif', s.active, 'p', s.p, 'görünür metin', s.vis);
}
for (let i = 1; i < 15; i++) await press(i % 2 ? 'ArrowDown' : 'Space', i);
for (let i = 13; i >= 10; i--) await press('ArrowUp', i);
// hızlı art arda basma
await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
await page.waitForTimeout(2500);
const s = await sample();
console.log('hızlı 3× ↓ →', s);
if (s.active !== 13) bad.push({ hizli: s });
// N notlar
await page.keyboard.press('n'); await page.waitForTimeout(300);
const notes = await page.evaluate(() => !document.querySelector('#notes').hidden && document.querySelector('#notes').textContent.length);
console.log('notlar açık, karakter:', notes);
await page.screenshot({ path: 'screenshots/1280x720/notlar-acik.png' });
await page.keyboard.press('n');
console.log('geçişte aynı anda en fazla görünen metin:', maxVis);
console.log(bad.length ? 'SORUNLAR: ' + JSON.stringify(bad) : 'Geçişler sorunsuz.');
console.log(errs.length ? 'HATALAR: ' + errs.join(' | ') : 'Konsol hatası yok.');
await browser.close();
