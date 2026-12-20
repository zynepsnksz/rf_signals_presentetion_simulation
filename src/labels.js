// 3D sahne etiketleri: ekrana izdüşür, çarpışma kontrolüyle yerleştir, ince çizgiyle bağla.
const ANG = [-38, 38, -142, 142, -90, 90, -14, 14, -166, 166];
const DIST = [46, 78, 116, 160, 210];
const CANDS = [];
for (const d of DIST) for (const a of ANG) CANDS.push({ dx: Math.cos((a * Math.PI) / 180) * d, dy: Math.sin((a * Math.PI) / 180) * d });

const inter = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function segRect(x1, y1, x2, y2, r) {
  // segment-dikdörtgen kesişimi (örnekleme ile; birkaç etiket için yeterli)
  for (let i = 1; i < 12; i++) {
    const t = i / 12, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
    if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) return true;
  }
  return false;
}

export class Labels {
  constructor(root) {
    this.root = root;
    this.svg = root.querySelector('svg');
    this.map = new Map();
  }

  rectFor(e, ax, ay, c) {
    const qx = ax + c.dx, qy = ay + c.dy;
    const cx = c.dx / Math.hypot(c.dx, c.dy), cy = c.dy / Math.hypot(c.dx, c.dy);
    let x, y;
    if (cx > 0.25) x = qx; else if (cx < -0.25) x = qx - e.w; else x = qx - e.w / 2;
    if (cy < -0.3) y = qy - e.h; else if (cy > 0.3) y = qy; else y = qy - e.h / 2;
    return { x, y, w: e.w, h: e.h, qx, qy };
  }

  update(items, layout, textRect, obstacles = []) {
    const V = layout.visual;
    if (layout.z !== this._z) { this._z = layout.z; for (const e of this.map.values()) e.key = ''; } // ölçek değişti: yeniden ölç
    const area = { x: V.x + 6, y: V.y + 6, w: V.w - 12, h: V.h - 12 };
    const placed = [];
    if (textRect) placed.push({ x: textRect.x - 12, y: textRect.y - 12, w: textRect.w + 24, h: textRect.h + 24 });
    // çizgiler/izler: etiket kutusu üstlerine binmesin (bağlantı çizgisi geçebilir)
    const blocks = obstacles;
    const live = items.filter((i) => i.a > 0.01 && i.vis !== false);
    // çapa noktalarını da engel say (etiket başka bir nesnenin üstüne binmesin)
    const anchors = live.map((i) => ({ x: i.x - 7, y: i.y - 7, w: 14, h: 14 }));
    let svg = '';
    const seen = new Set();
    live.sort((a, b) => (a.prio || 0) - (b.prio || 0));
    for (const it of live) {
      seen.add(it.id);
      let e = this.map.get(it.id);
      if (!e) {
        const div = document.createElement('div');
        div.className = 'lbl';
        this.root.append(div);
        e = { div, key: '', w: 0, h: 0, last: -1 };
        this.map.set(it.id, e);
      }
      const key = it.text + '|' + (it.sub || '');
      if (e.key !== key) {
        e.div.innerHTML = `${it.text}${it.sub ? `<span class="s">${it.sub}</span>` : ''}`;
        e.div.style.setProperty('--c', it.color || '#ece9e4');
        e.key = key;
        e.w = e.div.offsetWidth; e.h = e.div.offsetHeight;
      }
      const ok = (r) => {
        if (r.x < area.x || r.y < area.y || r.x + r.w > area.x + area.w || r.y + r.h > area.y + area.h) return false;
        const rp = { x: r.x - 6, y: r.y - 6, w: r.w + 12, h: r.h + 12 };
        for (const p of placed) if (inter(rp, p)) return false;
        for (const a of anchors) if (inter(r, a)) return false;
        for (const b of blocks) if (inter(r, b)) return false;
        for (const p of placed) if (segRect(it.x, it.y, r.qx, r.qy, p)) return false;
        return true;
      };
      let pick = -1;
      if (e.last >= 0 && ok(this.rectFor(e, it.x, it.y, CANDS[e.last]))) pick = e.last;
      else for (let k = 0; k < CANDS.length; k++) if (ok(this.rectFor(e, it.x, it.y, CANDS[k]))) { pick = k; break; }
      if (pick < 0) { e.div.style.opacity = 0; e.last = -1; continue; } // yer yoksa göstermemek, üst üste bindirmekten iyidir
      e.last = pick;
      const r = this.rectFor(e, it.x, it.y, CANDS[pick]);
      placed.push(r);
      e.div.style.opacity = it.a.toFixed(3);
      e.div.style.transform = `translate3d(${Math.round(r.x)}px, ${Math.round(r.y)}px, 0)`;
      const col = it.color || '#ece9e4';
      // çizgi kutunun kenarında bitsin
      const ex = Math.min(Math.max(it.x, r.x), r.x + r.w);
      const ey = Math.min(Math.max(it.y, r.y), r.y + r.h);
      svg += `<line x1="${it.x.toFixed(1)}" y1="${it.y.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${col}" stroke-opacity="${(0.55 * it.a).toFixed(3)}" stroke-width="1"/>`;
      svg += `<circle cx="${it.x.toFixed(1)}" cy="${it.y.toFixed(1)}" r="3" fill="none" stroke="${col}" stroke-opacity="${it.a.toFixed(3)}" stroke-width="1.2"/>`;
      svg += `<circle cx="${it.x.toFixed(1)}" cy="${it.y.toFixed(1)}" r="1.2" fill="${col}" fill-opacity="${it.a.toFixed(3)}"/>`;
    }
    for (const [id, e] of this.map) if (!seen.has(id)) { e.div.style.opacity = 0; e.last = -1; }
    if (svg !== this._svg) { this.svg.innerHTML = svg; this._svg = svg; }
  }

  rects() {
    const out = [];
    for (const [id, e] of this.map) if (parseFloat(e.div.style.opacity || 0) > 0.05) out.push({ id, r: e.div.getBoundingClientRect() });
    return out;
  }
}
