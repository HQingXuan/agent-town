// Car drawing: top-down (town) and side view (race screen). Every vehicle is drawn with code rectangles,
// unless assets/manifest.json lists real sprites for its shape (see docs/art-brief.md), which are recolored to the car's paint.

export const GLASS = '#a8dcf5';
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), ch = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1)))));
  return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join('');
}

// Top-down footprint in town pixels: L = length, w = width.
export const SHAPE = {
  kei: { L: 7, w: 5 }, hatch: { L: 9, w: 5 }, sedan: { L: 11, w: 5 }, suv: { L: 11, w: 6 }, pickup: { L: 11, w: 5 }, van: { L: 11, w: 6 },
  coupe: { L: 11, w: 5 }, muscle: { L: 12, w: 5 }, super: { L: 11, w: 5 }, limo: { L: 14, w: 5 }, bus: { L: 18, w: 6 }, semi: { L: 20, w: 6 }, monster: { L: 12, w: 7 },
};
// Side-view length (race screen pixels) and wheel positions.
export const SIDE_L = { kei: 24, hatch: 30, sedan: 34, suv: 36, pickup: 36, van: 34, coupe: 36, muscle: 38, super: 36, limo: 46, bus: 60, semi: 64, monster: 38 };
const WHEELS = { bus: L => [9, L - 10], semi: L => [7, 15, 34, L - 8], limo: L => [8, L - 9] };

// ---------- optional sprite art ----------
const art = {}; // shape -> { top: Image, side: Image }
const tinted = new Map();
export async function loadArt(base, manifest) {
  const cars = (manifest && manifest.cars) || {};
  await Promise.all(Object.entries(cars).map(([shape, f]) => Promise.all(['top', 'side'].map(k => f[k] && new Promise(ok => {
    const img = new Image(); img.onload = () => { (art[shape] = art[shape] || {})[k] = img; ok(); }; img.onerror = ok; img.src = base + f[k];
  })))));
}
// Paint keys in the art: #ff00ff body, #b000b0 body shadow, #ff80ff body highlight.
function tint(img, paint) {
  const key = img.src + paint;
  if (tinted.has(key)) return tinted.get(key);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  try {
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const map = { 'ff00ff': hex(paint), 'b000b0': hex(shade(paint, 0.6)), 'ff80ff': hex(shade(paint, 1.35)) };
    for (let i = 0; i < p.length; i += 4) {
      const k = [p[i], p[i + 1], p[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('');
      if (map[k]) [p[i], p[i + 1], p[i + 2]] = map[k];
    }
    x.putImageData(d, 0, 0);
  } catch { /* file:// or tainted canvas: draw untinted */ }
  tinted.set(key, c); return c;
}

// ---------- top-down ----------
// Art is drawn at 1.5x in town so the little cars read well (1 art px = 1 town px).
export const TOP_ZOOM = 1.5;
export function carTop(c2, cx, cy, dir, shape, paint, cond = 100, zoom = TOP_ZOOM) {
  const a = art[shape] && art[shape].top;
  if (a) { // 4 frames N E S W, each 48x48 art px = 24x24 town px
    const f = 'NESW'.indexOf(dir); c2.drawImage(tint(a, paint), f * 48, 0, 48, 48, Math.round(cx) - 12 * zoom, Math.round(cy) - 12 * zoom, 24 * zoom, 24 * zoom); return;
  }
  const { L, w } = SHAPE[shape] || SHAPE.sedan, hw = Math.floor(w / 2), f0 = -Math.floor(L / 2); cx = Math.round(cx); cy = Math.round(cy);
  const R = (f, s, fl, sl, col) => { c2.fillStyle = col;
    if (dir === 'E') c2.fillRect(cx + f, cy + s, fl, sl); else if (dir === 'W') c2.fillRect(cx - f - fl, cy + s, fl, sl);
    else if (dir === 'S') c2.fillRect(cx + s, cy + f, sl, fl); else c2.fillRect(cx + s, cy - f - fl, sl, fl); };
  const dark = shade(paint, .6), light = shade(paint, 1.35), s0 = -hw, s1 = -hw + w, mid = w - 2;
  R(f0 + 1, s0 + 1, L, w, 'rgba(0,0,0,.28)');
  const tyre = shape === 'monster' ? 3 : 2, wf = shape === 'semi' ? [f0 + 1, f0 + 5, f0 + L - 8, f0 + L - 3] : shape === 'bus' ? [f0 + 2, f0 + L - 4] : [f0 + 1, f0 + L - 3];
  for (const f of wf) { R(f, s0 - (shape === 'monster' ? 2 : 1), tyre, shape === 'monster' ? 2 : 1, '#18181e'); R(f, s1, tyre, shape === 'monster' ? 2 : 1, '#18181e'); }
  R(f0, s0, L, w, paint); R(f0, s1 - 1, L, 1, dark);
  R(f0 + L - 1, s0, 1, 1, '#fff3b0'); R(f0 + L - 1, s1 - 1, 1, 1, '#fff3b0'); R(f0, s0, 1, 1, '#d63031'); R(f0, s1 - 1, 1, 1, '#d63031');
  ({
    kei: () => { R(f0 + 1, s0 + 1, 4, mid, light); R(f0 + 5, s0 + 1, 1, mid, GLASS); },
    hatch: () => { R(f0 + 2, s0 + 1, 4, mid, light); R(f0 + 6, s0 + 1, 1, mid, GLASS); R(f0 + 1, s0 + 1, 1, mid, '#7fb3d5'); },
    sedan: () => { R(f0 + 2, s0 + 1, 1, mid, '#7fb3d5'); R(f0 + 3, s0 + 1, 4, mid, light); R(f0 + 7, s0 + 1, 1, mid, GLASS); },
    suv: () => { R(f0 + 1, s0 + 1, 7, mid, light); for (let i = 2; i < 8; i += 2) R(f0 + i, s0 + 1, 1, mid, dark); R(f0 + 8, s0 + 1, 1, mid, GLASS); },
    pickup: () => { R(f0 + 1, s0 + 1, 4, mid, dark); R(f0 + 5, s0 + 1, 3, mid, light); R(f0 + 8, s0 + 1, 1, mid, GLASS); },
    van: () => { R(f0 + 1, s0 + 1, L - 4, mid, light); R(f0 + L - 3, s0 + 1, 1, mid, GLASS); },
    coupe: () => { R(f0, s0, 1, w, '#1e1e24'); R(f0 + 3, s0 + 1, 1, mid, '#7fb3d5'); R(f0 + 4, s0 + 1, 3, mid, light); R(f0 + 7, s0 + 1, 1, mid, GLASS); },
    muscle: () => { R(f0, s0 + hw, L, 1, '#ffffff'); R(f0 + 3, s0 + 1, 1, mid, '#7fb3d5'); R(f0 + 4, s0 + 1, 3, mid, light); R(f0 + 7, s0 + 1, 1, mid, GLASS); R(f0 + 9, s0 + hw, 2, 1, '#1e1e24'); },
    super: () => { R(f0, s0, 1, w, '#1e1e24'); R(f0, s0 + hw, L, 1, '#ffffff'); R(f0 + 5, s0 + 1, 2, mid, GLASS); },
    limo: () => { R(f0 + 2, s0 + 1, 9, mid, '#3c4252'); R(f0 + 11, s0 + 1, 1, mid, GLASS); R(f0 + 5, s0, 1, w, '#c9a227'); },
    bus: () => { R(f0 + 1, s0 + 1, L - 3, mid, light); for (let i = 3; i < L - 3; i += 4) R(f0 + i, s0 + 2, 2, mid - 2, dark); R(f0 + L - 2, s0 + 1, 1, mid, GLASS); },
    semi: () => { R(f0, s0, L - 7, w, '#dfe4ea'); R(f0, s0 + hw, L - 7, 1, paint); R(f0 + L - 7, s0 + 1, 1, mid, '#2d3436'); R(f0 + L - 2, s0 + 1, 1, mid, GLASS); },
    monster: () => { R(f0 + 3, s0 + 1, 5, mid, light); R(f0 + 8, s0 + 1, 1, mid, GLASS); R(f0 + 1, s0 + hw, 2, 1, '#1e1e24'); },
  }[shape] || (() => {}))();
  if (cond < 40) { R(f0 + 2, s0, 1, 1, '#8a5a2b'); R(f0 + L - 4, s1 - 1, 1, 1, '#8a5a2b'); R(f0 + 4, s1 - 1, 1, 1, '#6e4520'); }
}

// ---------- side view ----------
// fx = front bumper x, gy = ground y. spin turns the wheel spokes.
export function carSide(c2, fx, gy, shape, paint, spin = 0) {
  const a = art[shape] && art[shape].side;
  if (a) { // 2 frames, each 128x64 art px = 64x32 race px; front bumper on the right edge, wheels on the bottom row
    const f = Math.floor(Math.abs(spin) / 2) % 2; c2.drawImage(tint(a, paint), f * 128, 0, 128, 64, Math.round(fx) - 64, Math.round(gy) - 32, 64, 32); return;
  }
  const L = SIDE_L[shape] || 34, x = Math.round(fx - L), y = Math.round(gy), dark = shade(paint, .6), light = shade(paint, 1.3);
  const R = (a2, b, w, h, col) => { c2.fillStyle = col; c2.fillRect(x + a2, y + b, w, h); };
  R(2, 0, L - 2, 2, 'rgba(0,0,0,.3)');
  const low = shape === 'super' || shape === 'coupe' || shape === 'muscle';
  let big = false;
  R(0, low ? -9 : -11, L, low ? 6 : 8, paint); R(0, -4, L, 2, dark);
  ({
    kei: () => { R(2, -21, L - 5, 10, light); R(4, -20, 7, 6, GLASS); R(13, -20, 6, 6, GLASS); },
    hatch: () => { R(7, -18, 15, 7, light); R(9, -17, 5, 5, GLASS); R(15, -17, 5, 5, GLASS); },
    sedan: () => { R(9, -17, 18, 6, light); R(11, -16, 6, 4, GLASS); R(19, -16, 6, 4, GLASS); },
    suv: () => { R(0, -14, L, 11, paint); R(3, -22, 27, 8, light); R(5, -21, 7, 6, GLASS); R(14, -21, 7, 6, GLASS); R(23, -21, 5, 6, GLASS); R(5, -23, 22, 1, '#1e1e24'); },
    pickup: () => { R(18, -19, 11, 8, light); R(21, -18, 6, 5, GLASS); R(2, -13, 14, 2, dark); },
    van: () => { R(2, -21, L - 9, 10, light); for (let i = 5; i < L - 10; i += 8) R(i, -19, 6, 5, GLASS); R(L - 7, -16, 3, 4, GLASS); },
    coupe: () => { R(11, -14, 15, 5, light); R(13, -13, 10, 4, GLASS); R(0, -12, 4, 2, '#1e1e24'); },
    muscle: () => { R(12, -14, 14, 5, light); R(14, -13, 10, 4, GLASS); R(0, -7, L, 1, '#ffffff'); R(27, -11, 4, 2, '#1e1e24'); },
    super: () => { R(12, -12, 13, 3, light); R(14, -12, 9, 2, GLASS); R(0, -13, 5, 2, '#1e1e24'); R(0, -8, L, 1, '#fff'); },
    limo: () => { R(9, -17, 28, 6, '#3c4252'); for (let i = 11; i < 35; i += 7) R(i, -16, 5, 4, GLASS); R(18, -9, 1, 4, '#c9a227'); },
    bus: () => { R(0, -27, L, 24, paint); R(0, -27, L, 2, light); for (let i = 3; i < L - 9; i += 8) R(i, -23, 6, 7, GLASS); R(L - 6, -23, 5, 10, GLASS); R(L - 12, -14, 4, 11, dark); },
    semi: () => { R(0, -29, 42, 23, '#dfe4ea'); R(0, -16, 42, 3, paint); R(0, -29, 42, 1, '#b2bec3'); R(43, -22, L - 43, 19, paint); R(43, -24, L - 48, 2, light); R(L - 9, -20, 6, 7, GLASS); R(44, -31, 2, 9, '#9aa0ab'); },
    monster: () => { R(0, -21, L, 9, paint); R(0, -13, L, 2, dark); R(10, -28, 16, 7, light); R(12, -27, 5, 5, GLASS); R(19, -27, 5, 5, GLASS); big = true; },
  }[shape] || (() => {}))();
  const top = shape === 'bus' ? -26 : shape === 'semi' ? -21 : shape === 'monster' ? -20 : low ? -8 : -9;
  R(L - 1, top, 1, 2, '#fff3b0'); R(0, top, 1, 2, '#d63031');
  for (const wx of (WHEELS[shape] || (L2 => [7, L2 - 8]))(L)) {
    const r = big ? 6 : 3;
    R(wx - r, -2 * r + 1, 2 * r + 1, 2 * r - 1, '#18181e'); R(wx - r + 1, -2 * r, 2 * r - 1, 2 * r + 1, '#18181e'); R(wx - 1, -r - 1, 3, 3, '#9aa0ab');
    const px = Math.round(Math.cos(spin) * (r - 1.6)), py = Math.round(Math.sin(spin) * (r - 1.6)); R(wx + px, -r + py, 1, 1, '#18181e');
  }
}
