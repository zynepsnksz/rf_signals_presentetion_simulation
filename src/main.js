import '@fontsource/space-grotesk/latin-500.css';
import '@fontsource/space-grotesk/latin-ext-500.css';
import '@fontsource/space-grotesk/latin-600.css';
import '@fontsource/space-grotesk/latin-ext-600.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-ext-500.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-ext-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-ext-500.css';
import './style.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { SECTIONS } from './content.js';
import NOTES from './notes.json';
import { computeLayout } from './layout.js';
import { World, setSectionCount } from './world.js';
import { Labels } from './labels.js';
import { PANELS } from './panels/index.js';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const N = SECTIONS.length;
setSectionCount(N);
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const state = { p: 0, active: -1, prev: -1, activeSince: 0, play: true, shown: -2, notes: false, navigated: false };
let layout;

async function boot() {
  await Promise.all([
    document.fonts.load('400 12px "JetBrains Mono"'), document.fonts.load('500 12px "JetBrains Mono"'),
    document.fonts.load('600 40px "Space Grotesk"'), document.fonts.load('500 40px "Space Grotesk"'),
    document.fonts.load('400 16px "Inter"'), document.fonts.load('500 16px "Inter"'),
  ]).catch(() => {});
  await document.fonts.ready;

  // ---- DOM: kaydırma bölümleri, metinler, noktalar
  const scroller = $('#scroller');
  const textRoot = $('#text');
  const dots = $('#dots');
  const textEls = SECTIONS.map((s, i) => {
    const sec = document.createElement('div'); sec.className = 'sec'; scroller.append(sec);
    const el = document.createElement('section');
    el.className = 't' + (s.big ? ' big' : '');
    el.innerHTML =
      `<div class="num">${s.num}${s.sub ? ` · ${s.sub}` : ''}<span class="of"> / 13</span></div>` +
      (s.kicker ? `<div class="kicker">${s.kicker}</div>` : '') +
      `<h1>${s.title}</h1>` + (s.text ? `<p>${s.text}</p>` : '') +
      (s.footer ? `<div class="footer">${s.footer.replace('Sorular?', '<b>Sorular?</b>')}</div>` : '');
    textRoot.append(el);
    const d = document.createElement('button');
    d.type = 'button';
    d.dataset.label = `${s.num}${s.sub ? '·' + s.sub : ''}  ${s.id === 'acilis' ? 'Açılış' : s.title}`;
    d.setAttribute('aria-label', d.dataset.label);
    if (s.sub === 'B') d.classList.add('sub');
    d.addEventListener('click', () => goTo(i));
    dots.append(d);
    return el;
  });
  const dotEls = [...dots.children];

  // ---- 3D dünya, etiketler, paneller
  const world = new World($('#gl'), { reduced: REDUCED });
  world.onUnlock = playClick;
  const labels = new Labels($('#labels'));
  const visual = $('#visual');
  const panels = SECTIONS.map((s) => (PANELS[s.id] ? PANELS[s.id](visual) : null));

  function applyLayout() {
    layout = computeLayout(window.innerWidth, window.innerHeight);
    const r = document.documentElement.style;
    const { text: T, visual: Vv } = layout;
    r.setProperty('--tx', T.x + 'px'); r.setProperty('--ty', T.y + 'px'); r.setProperty('--tw', T.w + 'px'); r.setProperty('--th', T.h + 'px');
    r.setProperty('--vx', Vv.x + 'px'); r.setProperty('--vy', Vv.y + 'px'); r.setProperty('--vw', Vv.w + 'px'); r.setProperty('--vh', Vv.h + 'px');
    // paneller tasarım boyutuna (≈760×650) göre ölçeklenir: büyük ekranda yazılar da büyür
    const z = layout.mode === 'wide' ? clamp(Math.min(Vv.w / 760, Vv.h / 650), 1, 1.6) : 1;
    r.setProperty('--z', z.toFixed(3));
    layout.z = z;
    document.body.classList.toggle('wide', layout.mode === 'wide');
    document.body.classList.toggle('narrow', layout.mode === 'narrow');
    for (const sec of scroller.children) sec.style.height = window.innerHeight + 'px';
    world.resize(layout);
    ScrollTrigger.refresh();
  }
  applyLayout();
  let rz;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => { const a = Math.max(0, state.active); applyLayout(); window.scrollTo(0, a * window.innerHeight); }, 120);
  });

  // ---- kaydırma: ScrollTrigger ile sahne başına snap
  ScrollTrigger.create({
    trigger: scroller, start: 'top top', end: 'bottom bottom',
    snap: { snapTo: 1 / (N - 1), duration: REDUCED ? 0 : { min: 0.25, max: 0.7 }, delay: 0.08, ease: 'power2.inOut' },
  });

  let target = 0, tween = null;
  function goTo(i, instant = false) {
    i = clamp(i, 0, N - 1);
    target = i;
    state.navigated = true; $('#hint').classList.add('off');
    tween && tween.kill();
    const y = i * window.innerHeight;
    if (instant || REDUCED) { window.scrollTo(0, y); tween = null; return; }
    const dist = Math.abs(window.scrollY - y) / window.innerHeight;
    tween = gsap.to(window, {
      scrollTo: { y, autoKill: false }, duration: Math.min(1.8, 1.05 + 0.18 * Math.max(0, dist - 1)),
      ease: 'power2.inOut', onComplete: () => { tween = null; },
    });
  }
  function step(d) {
    const base = tween ? target : Math.round(window.scrollY / window.innerHeight);
    goTo(base + d);
  }

  // tekerlek: her hareket bir sahne
  let wheelAcc = 0, wheelLock = 0;
  window.addEventListener('wheel', (e) => {
    e.preventDefault();
    const now = performance.now();
    wheelAcc += e.deltaY;
    if (now < wheelLock) return;
    if (Math.abs(wheelAcc) > 35) { step(Math.sign(wheelAcc)); wheelAcc = 0; wheelLock = now + 750; }
  }, { passive: false });
  // dokunmatik kaydırma
  let ty0 = null;
  window.addEventListener('touchstart', (e) => { ty0 = e.target.closest('input,button') ? null : e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchmove', (e) => { if (ty0 !== null) e.preventDefault(); }, { passive: false });
  window.addEventListener('touchend', (e) => {
    if (ty0 === null) return;
    const dy = ty0 - e.changedTouches[0].clientY; ty0 = null;
    if (Math.abs(dy) > 40) step(Math.sign(dy));
  });

  // klavye
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Spacebar') { e.preventDefault(); step(1); }
    else if (k === 'ArrowUp' || k === 'PageUp') { e.preventDefault(); step(-1); }
    else if (k === 'Home') { e.preventDefault(); goTo(0); }
    else if (k === 'End') { e.preventDefault(); goTo(N - 1); }
    else if (k === 'n' || k === 'N') { toggleNotes(); }
    else if (k === 'f' || k === 'F') { toggleFullscreen(); }
    else if (k === 'Enter' || k === 'r' || k === 'R') { if (!e.target.closest('button')) replay(); }
    unlockAudio();
  }, true);
  window.addEventListener('pointerdown', unlockAudio);

  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.();
  }

  // ---- konuşmacı notları
  const notesEl = $('#notes');
  function renderNotes(i) {
    const s = SECTIONS[i], n = NOTES[s.id] || {};
    notesEl.innerHTML =
      `<div class="nh"><span>Konuşmacı notu · ${s.num}${s.sub ? '·' + s.sub : ''} ${s.id === 'acilis' ? 'Açılış' : s.title}</span><span>N: kapat</span></div>` +
      `<p>${n.not || ''}</p>` + (n.soru ? `<div class="q">Seyirciye soru: ${n.soru}</div>` : '');
  }
  function toggleNotes() { state.notes = !state.notes; notesEl.hidden = !state.notes; if (state.notes) renderNotes(Math.max(0, state.active)); }

  // ---- metin geçişi: eski metin tamamen kaybolmadan yenisi gelmez
  let textTl = null;
  function showText(idx) {
    textTl && textTl.kill();
    const visible = textEls.filter((el) => parseFloat(getComputedStyle(el).opacity) > 0.001);
    textTl = gsap.timeline();
    if (visible.length) textTl.to(visible, { autoAlpha: 0, y: -8, duration: REDUCED ? 0.01 : 0.24, ease: 'power1.in' });
    if (idx >= 0) {
      textTl.fromTo(textEls[idx], { autoAlpha: 0, y: REDUCED ? 0 : 12 }, { autoAlpha: 1, y: 0, duration: REDUCED ? 0.01 : 0.55, ease: 'power2.out' }, visible.length ? '>+0.05' : 0);
    }
  }

  function replay() {
    if (state.active < 0) return;
    onEnter(state.active, true);
  }
  function onEnter(i, isReplay = false) {
    const prev = isReplay ? -1 : state.active;
    state.prev = prev;
    state.active = i;
    state.activeSince = performance.now();
    state.play = isReplay || prev === -1 || prev < i;
    world.onEnter(i, prev, isReplay);
    panels[i] && panels[i].onEnter && panels[i].onEnter(state.play);
    dotEls.forEach((d, k) => d.classList.toggle('on', k === i));
    if (state.notes) renderNotes(i);
    if (isReplay) { state.shown = -2; }
    history.replaceState(null, '', `#${i + 1}`);
  }

  // ---- başlangıç sahnesi (?s=5 ya da #5)
  const qs = new URLSearchParams(location.search);
  let start = parseInt(qs.get('s') || location.hash.slice(1) || '1', 10) - 1;
  if (!(start >= 0 && start < N)) start = 0;
  if (start > 0) goTo(start, true);
  if (qs.has('notes')) toggleNotes();

  // ---- kare döngüsü
  let last = performance.now(), frames = 0, slow = 0;
  // Sunum sırasında tek bir hatanın her şeyi dondurmaması için: döngü önce yeniden planlanır,
  // her bileşen ayrı ayrı korunur.
  const safe = (fn, tag) => { try { fn(); } catch (err) { if (!safe.seen[tag]) { safe.seen[tag] = 1; console.error(tag, err); } } };
  safe.seen = {};
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const p = clamp(window.scrollY / window.innerHeight, 0, N - 1);
    state.p = p;
    const r = Math.round(p);
    const near = Math.abs(p - r) < 0.08 ? r : -1;
    if (near >= 0 && near !== state.active) onEnter(near);

    // metin: yalnızca yerleşmiş sahnenin metni (ve varsa giriş gecikmesinden sonra)
    let want = near;
    if (want >= 0 && SECTIONS[want].textDelay && state.play && !REDUCED && (now - state.activeSince) / 1000 < SECTIONS[want].textDelay) want = -1;
    if (want !== state.shown) { state.shown = want; showText(want); }

    const t = now / 1000;
    safe(() => { world.update(p, dt, t, state.active); world.render(); }, 'world');

    // 3D etiketleri (metin kutusundan ve çizgilerden uzak dursun)
    safe(() => {
      let tr = null;
      if (state.shown >= 0) { const b = textEls[state.shown].getBoundingClientRect(); tr = { x: b.left, y: b.top, w: b.width, h: b.height }; }
      labels.update(world.labelItems, layout, tr, world.labelObstacles);
    }, 'labels');

    for (let i = 0; i < N; i++) {
      const pn = panels[i];
      if (!pn) continue;
      const o = clamp(1 - Math.abs(p - i) * 2.6, 0, 1);
      if (o !== pn._o) {
        pn.root.style.opacity = o.toFixed(3);
        pn.root.style.visibility = o > 0 ? 'visible' : 'hidden';
        pn.root.classList.toggle('on', o > 0.85);
        pn._o = o;
      }
      if (o > 0) safe(() => pn.update(dt, t, o), 'panel-' + i);
    }
    $('#progress-bar').style.width = ((p / (N - 1)) * 100).toFixed(2) + '%';

    // uyarlanır kalite: zayıf makinede derinlik alanını kapat
    frames++;
    if (frames > 30 && frames < 200) { if (dt > 1 / 40) slow++; if (slow > 60 && world.quality === 1) world.setQuality(0); }
  }
  requestAnimationFrame(frame);
  setTimeout(() => $('#hint').classList.add('off'), 7000);

  // test ve ekran görüntüsü için
  window.__app = { goTo, state, get layout() { return layout; }, labels, world, panels, textEls, N };
  window.__ready = true;
}

// ---- "tık" sesi: WebAudio ile sentezlenir (dosya yok)
let audio = null;
function unlockAudio() {
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; } }
  if (audio && audio.state === 'suspended') audio.resume();
}
function playClick() {
  if (!audio || audio.state !== 'running') return;
  const t0 = audio.currentTime;
  const mk = (time, freq, gain) => {
    const len = 0.05;
    const buf = audio.createBuffer(1, Math.floor(audio.sampleRate * len), audio.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audio.sampleRate * 0.004));
    const src = audio.createBufferSource(); src.buffer = buf;
    const bp = audio.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 6;
    const g = audio.createGain(); g.gain.value = gain;
    src.connect(bp).connect(g).connect(audio.destination);
    src.start(time);
  };
  mk(t0, 2600, 0.9);
  mk(t0 + 0.07, 1500, 0.6);
}

boot();
