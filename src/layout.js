// Ekranı iki bölgeye ayırır: metin bölgesi ve görsel bölgesi. İkisi asla çakışmaz.
export function computeLayout(W, H) {
  const wide = W >= 860 && W / H >= 1.2;
  if (wide) {
    const pad = Math.round(Math.max(28, W * 0.034));
    const tw = Math.round(Math.min(520, Math.max(300, W * 0.29)));
    const gap = Math.round(Math.max(22, W * 0.024));
    const dots = 60;
    const top = Math.round(Math.max(34, H * 0.05));
    const bot = Math.round(Math.max(26, H * 0.04));
    const vx = pad + tw + gap;
    return {
      W, H, mode: 'wide',
      text: { x: pad, y: top, w: tw, h: H - top - bot },
      visual: { x: vx, y: top, w: W - dots - vx, h: H - top - bot },
    };
  }
  const pad = 14;
  const dots = 24;
  const top = 26;
  const vh = Math.round(H * 0.66);
  const ty = top + vh + 16;
  return {
    W, H, mode: 'narrow',
    visual: { x: pad, y: top, w: W - pad - dots, h: vh },
    text: { x: pad + 4, y: ty, w: W - 2 * pad - dots, h: H - ty - 12 },
  };
}
