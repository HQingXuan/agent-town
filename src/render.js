// Car Town in the browser: draws the town, drives the cars, plays the day's events and runs the player's garage.
// Rules and money live in engine.js (act, race, apply); this file only animates what the engine decides.
import { CARS } from './data/cars.js';
import { ECO } from './data/economy.js';
import { validate, apply, act, race, grandPrix, stats, makeSim, autoDriver, DT, STRIP, SHIFT_ZONE } from './engine.js';
import { storyDay, rng } from './storyteller.js';
import { carTop, carSide, SIDE_L, GLASS, loadArt } from './sprites.js';

const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SAVE = 'car-town-save-v1';
const RUNTIME = new Set(['x', 'y', 'dir', 'path', 'st', 'wait', 'bubble', 'task', 'brokenT', 'goneT', 'prev']);
const PAINTS = ['#e74c3c', '#3498db', '#f1c40f', '#1abc9c', '#9b59b6', '#e67e22', '#ecf0f1', '#2d3436'];

// ---------- state ----------
const base = new URL('../', import.meta.url).href;
const load = f => fetch(base + f).then(r => r.json());
let world, today;
{
  const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } })();
  const [w, ev, manifest] = await Promise.all([load('state/world.json'), load('state/events.json'), load('assets/manifest.json').catch(() => ({}))]);
  await loadArt(base + 'assets/', manifest);
  world = saved && saved.world && saved.world.residents ? saved.world : w;
  today = saved ? storyDay(world) : validate(ev.events, world);
}
const P = world.player;
const R = () => world.residents;
const C = id => R().find(c => c.id === id);
const mine = () => world.garage;
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ world }, (k, v) => RUNTIME.has(k) ? undefined : v)); } catch { /* private mode */ } };
let seedN = 0;
const seed = () => world.day * 1000 + 500 + (++seedN);
// Town traffic: cars with no story, so every kind of vehicle is on the road.
const traffic = ['maple-sedan', 'boulder-suv', 'canyon-hauler', 'stallion-v8', 'bento-box', 'crusher-4x4']
  .map((model, i) => ({ id: 't' + i, model, paint: PAINTS[i + 1], cond: 90, up: {}, traffic: true }));
const townCars = () => [...R(), ...traffic];

// ---------- canvas ----------
const W = 320, H = 200, S = 4, K = 2; // logic grid, screen scale, art detail
const cv = $('town'); cv.width = W * S; cv.height = H * S; const ctx = cv.getContext('2d');
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w * K; c.height = h * K; const x = c.getContext('2d'); x.scale(K, K); x.imageSmoothingEnabled = false; return [c, x]; };
const [low, g] = mkCanvas(W, H), [bgc, b] = mkCanvas(W, H);

// ---------- map + road graph ----------
const RV = [48, 160, 264], RH = [64, 136], CX = RV.map(x => x + 8), CY = RH.map(y => y + 8);
const B = [
  { id: 'diner', name: "Rose's Diner", x: 4, y: 30, w: 40, h: 33, wall: '#ecd2a8', roof: '#c0392b', door: 24, biz: 1 },
  { id: 'hall', name: 'City Hall', x: 78, y: 14, w: 70, h: 49, wall: '#e3e7ee', roof: '#55678f', door: 112 },
  { id: 'news', name: 'Pit Stop Press', x: 180, y: 26, w: 44, h: 37, wall: '#f4e7c5', roof: '#3f3f46', door: 202, biz: 2 },
  { id: 'gas', name: 'Gas', x: 228, y: 34, w: 32, h: 29, wall: '#f5f6fa', roof: '#e1b12c', door: 244 },
  { id: 'junkyard', name: 'Junkyard', x: 284, y: 22, w: 32, h: 41, door: 300 },
  { id: 'garage', name: 'Your Garage', x: 4, y: 88, w: 40, h: 46, wall: '#8e98ab', roof: '#2f3640', door: 24 },
  { id: 'showroom', name: 'Showroom', x: 68, y: 90, w: 52, h: 45, wall: '#dfe6ee', roof: '#2e86de', door: 94 },
  { id: 'parts', name: 'Parts', x: 124, y: 98, w: 34, h: 37, wall: '#f0c27b', roof: '#6d4c41', door: 141 },
  { id: 'pizza', name: 'Pizza Palace', x: 284, y: 96, w: 32, h: 38, wall: '#ffe0b2', roof: '#2e7d32', door: 300, biz: 3 },
];
const BB = Object.fromEntries(B.map(x => [x.id, x]));
B.forEach(x => { x.dy = x.y + x.h <= 64 ? CY[0] : CY[1]; if (x.biz) x.job = { st: 'ready', t: 0 }; });
const nodes = [], adj = [];
const node = (x, y) => { let i = nodes.findIndex(n => n.x === x && n.y === y); if (i < 0) { i = nodes.length; nodes.push({ x, y }); adj.push([]); } return i; };
const link = (a, c) => { const d = Math.hypot(nodes[a].x - nodes[c].x, nodes[a].y - nodes[c].y); adj[a].push([c, d]); adj[c].push([a, d]); };
for (const y of CY) { const xs = [...new Set([4, 316, ...CX, ...B.filter(x => x.dy === y).map(x => x.door)])].sort((p, q) => p - q); for (let i = 1; i < xs.length; i++) link(node(xs[i - 1], y), node(xs[i], y)); }
for (const x of CX) { const ys = [4, ...CY]; for (let i = 1; i < ys.length; i++) link(node(x, ys[i - 1]), node(x, ys[i])); }
const doorNode = bd => node(bd.door, bd.dy);
// Places that aren't buildings: the drag strip and the park.
const placeNode = id => BB[id] ? doorNode(BB[id]) : id === 'track' ? node(4, CY[1]) : node(CX[1], CY[1]);
function route(from, to) {
  const dist = nodes.map(() => Infinity), prev = nodes.map(() => -1), done = new Set(); dist[from] = 0;
  while (done.size < nodes.length) {
    let u = -1; for (let i = 0; i < nodes.length; i++) if (!done.has(i) && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] === Infinity) break; done.add(u); if (u === to) break;
    for (const [v, d] of adj[u]) if (dist[u] + d < dist[v]) { dist[v] = dist[u] + d; prev[v] = u; }
  }
  const p = []; for (let u = to; u >= 0; u = prev[u]) { p.unshift({ ...nodes[u], n: u }); if (u === from) break; }
  return p;
}
const nearest = (x, y) => nodes.reduce((best, n, i) => Math.hypot(n.x - x, n.y - y) < Math.hypot(nodes[best].x - x, nodes[best].y - y) ? i : best, 0);
const busy = c => ['race', 'gone', 'broken'].includes(c.st);
function goTo(c, n) { if (busy(c)) return; c.path = route(nearest(c.x, c.y), n).slice(1); c.st = 'drive'; }

// ---------- background ----------
function tree(x, y) { b.fillStyle = '#6b4a2b'; b.fillRect(x - 1, y - 3, 2, 3); b.fillStyle = '#2f7d3a'; b.fillRect(x - 4, y - 9, 9, 6); b.fillRect(x - 3, y - 11, 7, 9); b.fillStyle = '#3f9b4a'; b.fillRect(x - 3, y - 10, 4, 3); }
function wall(d) {
  const { x, y, w, h } = d, rh = Math.min(10, (h * .3) | 0);
  b.fillStyle = 'rgba(0,0,0,.25)'; b.fillRect(x + 2, y + h, w, 2);
  b.fillStyle = d.wall; b.fillRect(x, y + rh, w, h - rh);
  b.fillStyle = d.roof; b.fillRect(x - 2, y, w + 4, rh); b.fillStyle = 'rgba(0,0,0,.15)'; for (let i = y + 3; i < y + rh - 1; i += 3) b.fillRect(x - 2, i, w + 4, 1);
  b.fillStyle = 'rgba(0,0,0,.3)'; b.fillRect(x - 2, y + rh - 1, w + 4, 1);
  return rh;
}
function win(x, y, w = 5, h = 5) { b.fillStyle = '#2c3e50'; b.fillRect(x - 1, y - 1, w + 2, h + 2); b.fillStyle = GLASS; b.fillRect(x, y, w, h); b.fillStyle = '#d4ecf7'; b.fillRect(x, y, 2, 2); }
function drawBG() {
  const r = rng(42);
  b.fillStyle = '#6db35a'; b.fillRect(0, 0, W, H);
  for (let i = 0; i < 1500; i++) { b.fillStyle = r() < .5 ? '#62a851' : '#7cc266'; b.fillRect(r() * W | 0, r() * H | 0, 1, 1); }
  b.fillStyle = '#5ea54d'; b.fillRect(177, 81, 86, 54);
  for (let dy = -10; dy <= 10; dy++) for (let dx = -22; dx <= 22; dx++) { const e = (dx / 22) ** 2 + (dy / 10) ** 2; if (e <= 1) { b.fillStyle = e > .8 ? '#7fb8e8' : '#3f86d3'; b.fillRect(220 + dx, 108 + dy, 1, 1); } }
  b.fillStyle = '#575e6c'; for (const ry of RH) b.fillRect(0, ry, W, 16); for (const rx of RV) b.fillRect(rx, 0, 16, 152);
  b.fillStyle = '#9aa0ab'; for (const ry of RH) { b.fillRect(0, ry - 1, W, 1); b.fillRect(0, ry + 16, W, 1); } for (const rx of RV) { b.fillRect(rx - 1, 0, 1, 152); b.fillRect(rx + 16, 0, 1, 152); }
  b.fillStyle = '#575e6c'; for (const rx of RV) for (const ry of RH) b.fillRect(rx - 1, ry - 1, 18, 18);
  const inV = x => RV.some(q => x >= q - 1 && x < q + 17), inH = y => RH.some(q => y >= q - 1 && y < q + 17);
  b.fillStyle = '#e8d36a';
  for (let x = 0; x < W; x += 8) if (!inV(x) && !inV(x + 4)) for (const ry of RH) b.fillRect(x, ry + 7, 4, 1);
  for (const rx of RV) for (let y = 0; y < 152; y += 8) if (!inH(y) && !inH(y + 4)) b.fillRect(rx + 7, y, 1, 4);
  // drag strip, fence, river
  b.fillStyle = '#4a4f5c'; b.fillRect(0, 158, W, 26); b.fillStyle = '#fff'; for (let x = 0; x < W; x += 10) b.fillRect(x, 170, 6, 1);
  b.fillStyle = '#e9e9e9'; b.fillRect(0, 158, W, 1); b.fillRect(0, 183, W, 1);
  for (let i = 0; i < 13; i++) { b.fillStyle = (i % 2) ? '#111' : '#fff'; b.fillRect(306, 159 + i * 2, 2, 2); b.fillStyle = (i % 2) ? '#fff' : '#111'; b.fillRect(308, 159 + i * 2, 2, 2); }
  b.fillStyle = '#fff'; b.fillRect(14, 159, 1, 24);
  b.fillStyle = '#8b6b4a'; for (let x = 0; x < W; x += 6) b.fillRect(x, 154, 1, 4); b.fillRect(0, 155, W, 1);
  b.fillStyle = '#d8c58e'; b.fillRect(0, 184, W, 2); b.fillStyle = '#3d7fd1'; b.fillRect(0, 186, W, 14);
  b.fillStyle = '#6aa7ec'; for (let x = 0; x < W; x += 7) { b.fillRect(x, 190, 3, 1); b.fillRect(x + 3, 195, 3, 1); }
  b.fillStyle = '#2d2d33'; b.fillRect(6, 150, 1, 8); b.fillRect(5, 150, 3, 6);
  [[12, 22], [36, 20], [154, 58], [192, 22], [262, 28], [252, 96], [258, 130], [205, 132], [240, 132], [30, 84], [150, 90]].forEach(([x, y]) => tree(x, y));
  for (const d of B) {
    if (d.id === 'junkyard') {
      b.fillStyle = '#a58c6a'; b.fillRect(d.x, d.y + 6, d.w, d.h - 6); b.fillStyle = '#6e5a42'; for (let x = d.x; x < d.x + d.w; x += 3) b.fillRect(x, d.y + d.h - 3, 1, 3);
      b.fillRect(d.x, d.y + 6, d.w, 1); b.fillRect(d.x, d.y + 6, 1, d.h - 6); b.fillRect(d.x + d.w - 1, d.y + 6, 1, d.h - 6);
      const wr = ['#7f8c8d', '#8a5a2b', '#5d6d7e', '#a04000', '#6c5b7b'];
      for (let i = 0; i < 9; i++) { const wx = d.x + 3 + (i % 3) * 9, wy = d.y + 26 - Math.floor(i / 3) * 5; b.fillStyle = wr[i % 5]; b.fillRect(wx, wy, 8, 4); b.fillStyle = '#2b2b2b'; b.fillRect(wx + 1, wy + 4, 2, 1); b.fillRect(wx + 5, wy + 4, 2, 1); }
      b.fillStyle = '#e1b12c'; b.fillRect(d.x + 25, d.y + 2, 2, 34); b.fillRect(d.x + 8, d.y + 2, 19, 2);
      continue;
    }
    const rh = wall(d), by = d.y + d.h;
    if (d.id === 'garage') { b.fillStyle = '#5d6577'; b.fillRect(d.x + 1, d.y + rh + 1, d.w - 2, 4); b.fillStyle = '#ffc83d'; b.fillRect(d.x + 8, d.y + rh + 2, 24, 2); }
    else if (d.id === 'showroom') { b.fillStyle = '#9fd3f0'; b.fillRect(d.x + 3, d.y + rh + 3, d.w - 6, d.h - rh - 6); b.fillStyle = '#d4ecf7'; for (let i = 0; i < 4; i++) b.fillRect(d.x + 8 + i * 11, d.y + rh + 4, 2, d.h - rh - 9); b.fillStyle = '#c8ced8'; b.fillRect(d.x + 14, by - 12, 24, 6); }
    else if (d.id === 'gas') { b.fillStyle = '#d63031'; b.fillRect(d.x + 6, by - 9, 4, 7); b.fillRect(d.x + 20, by - 9, 4, 7); b.fillStyle = '#fff'; b.fillRect(d.x + 7, by - 8, 2, 2); b.fillRect(d.x + 21, by - 8, 2, 2); b.fillStyle = '#2d3436'; b.fillRect(d.x + 12, d.y + rh + 2, 8, 5); }
    else if (d.id === 'parts') { win(d.x + 4, d.y + rh + 4, 8, 6); win(d.x + 21, d.y + rh + 4, 8, 6); b.fillStyle = '#2d3436'; b.fillRect(d.x + 2, by - 6, 4, 6); b.fillRect(d.x + 28, by - 9, 4, 9); b.fillStyle = '#636e72'; b.fillRect(d.x + 3, by - 5, 2, 1); b.fillRect(d.x + 29, by - 8, 2, 1); b.fillStyle = '#4a2f1d'; b.fillRect(d.door - 3, by - 9, 6, 9); }
    else if (d.id === 'hall') { b.fillStyle = '#c4cbd8'; for (let cx2 = d.x + 4; cx2 < d.x + d.w - 3; cx2 += 9) b.fillRect(cx2, d.y + rh + 2, 3, d.h - rh - 3); b.fillStyle = '#d63031'; b.fillRect(d.x + 10, d.y + rh + 8, d.w - 20, 7); b.fillStyle = '#fff'; for (let i = 0; i < 9; i++) b.fillRect(d.x + 13 + i * 5, d.y + rh + 10, 3, 3); }
    else {
      for (let wy = d.y + rh + 4; wy + 5 < by - 10; wy += 9) for (let wx = d.x + 4; wx + 5 < d.x + d.w - 2; wx += 9) win(wx, wy);
      b.fillStyle = '#4a2f1d'; b.fillRect(d.door - 3, by - 9, 6, 9);
      if (d.id === 'diner') { for (let i = 0; i < d.w; i += 4) { b.fillStyle = i % 8 ? '#fff' : '#c0392b'; b.fillRect(d.x + i, d.y + rh, 4, 3); } }
      if (d.id === 'pizza') { b.fillStyle = '#f39c12'; b.fillRect(d.x + 12, d.y - 6, 9, 6); b.fillStyle = '#c0392b'; b.fillRect(d.x + 14, d.y - 5, 2, 2); b.fillRect(d.x + 17, d.y - 3, 2, 2); }
      if (d.id === 'news') { b.fillStyle = '#fff'; b.fillRect(d.x + 30, by - 8, 8, 6); b.fillStyle = '#555'; for (let i = 0; i < 3; i++) b.fillRect(d.x + 31, by - 7 + i * 2, 6, 1); }
    }
  }
}
drawBG();
const BAYS = [9, 19, 29, 39].map(x => ({ x, y: 122 }));

// ---------- ui: hud, paper, toast, card, build ----------
const old = [];
function news(head, sub) {
  const ph = $('pHead'); if (ph.textContent === head) return; if (ph.textContent) old.unshift(ph.textContent); if (old.length > 5) old.pop();
  ph.textContent = head; $('pSub').textContent = sub || '';
  ph.classList.remove('flash'); void ph.offsetWidth; ph.classList.add('flash');
  const ul = $('pOld'); ul.textContent = ''; old.forEach(h => { const li = document.createElement('li'); li.textContent = h; ul.appendChild(li); });
}
let toastT = 0;
function toast(t) { $('toast').textContent = t; $('toast').classList.add('show'); toastT = 2.6; }
let card = null;
const cards = [];
function showCard(from, text, yes, onYes, onNo = () => {}) {
  if (card) { if (cards.length < 3) cards.push([from, text, yes, onYes, onNo]); return; }
  card = { onYes, onNo, t: 18 }; $('cFrom').textContent = from; $('cTxt').textContent = text; $('cYes').textContent = yes || 'Accept';
  $('card').classList.add('show');
}
function endCard(ok) {
  if (!card) return; const c = card; card = null; $('card').classList.remove('show'); (ok ? c.onYes : c.onNo)(); hud(); renderGarage(); save();
  if (cards.length) setTimeout(() => showCard(...cards.shift()), 600);
}
$('cYes').onclick = () => endCard(true); $('cNo').onclick = () => endCard(false);
let build = null;
function startBuild(file, code, done) { build = { code, done, p: 0, shown: 0 }; $('bTitle').textContent = '⚙ Codex is building ' + file; $('bCode').textContent = ''; $('build').classList.add('show'); }
let frogs = 0;
function hud() {
  $('hCoins').textContent = Math.floor(P.coins).toLocaleString(); $('hFuelN').textContent = P.fuel;
  $('hFuel').style.width = P.fuel / ECO.fuelMax * 100 + '%';
  $('hFuelT').textContent = P.fuel < ECO.fuelMax ? ` +1 in ${Math.ceil(ECO.refillSec - fuelT)}s` : '';
  $('hLvl').textContent = P.level; $('hXp').style.width = Math.min(100, P.xp / ECO.xpNeed(P.level) * 100) + '%';
  $('hTro').textContent = P.trophies; $('hRep').textContent = P.rep;
  const bf = []; if (frogs > 0) bf.push(`🐸 Jobs ×2 (${Math.ceil(frogs)}s)`); if (P.sponsor) bf.push(`🤝 Sponsor +${P.sponsor}/win`);
  $('hBuff').hidden = !bf.length; $('hBuff').textContent = bf.join(' · ');
}
// Runs a player action through the engine and reports it.
function doAct(a, ok) {
  const r = act(world, a, seed());
  if (!r.ok) { toast(r.reason[0].toUpperCase() + r.reason.slice(1)); return null; }
  for (const lvl of (r.result && r.result.levels) || []) { const un = Object.values(CARS).find(m => m.unlock === lvl); toast(`⭐ Level ${lvl}!` + (un ? ` ${un.name} unlocked` : '')); }
  if (ok) ok(r.result || {});
  hud(); renderGarage(); save(); return r;
}

// ---------- garage panel ----------
function miniCar(c) { // side view, cropped to the car: the art reads best this way
  const sh = CARS[c.model].shape, w = SIDE_L[sh] + 4, h = ['bus', 'semi'].includes(sh) ? 27 : 19;
  const [m, mc] = mkCanvas(w, h); carSide(mc, w - 2, h - 1, sh, c.paint, .6); return m;
}
const STATUS = { drive: 'Driving', job: 'Working a job', race: 'Racing', back: 'Heading home', broken: 'Broken down, towing' };
function bar(label, v, max, col, txt) {
  const r = document.createElement('div'); r.className = 'stat';
  const l = document.createElement('span'); l.textContent = label; const bb = document.createElement('span'); bb.className = 'bar';
  const i = document.createElement('i'); i.style.width = Math.min(100, v / max * 100) + '%'; i.style.background = col; bb.appendChild(i);
  const t = document.createElement('span'); t.textContent = txt; r.append(l, bb, t); return r;
}
function btn(text, on, dis, title) { const x = document.createElement('button'); x.textContent = text; x.disabled = !!dis; x.onclick = on; if (title) x.title = title; return x; }
const home = c => !c.st || c.st === 'home';
const bay = c => BAYS[mine().indexOf(c)] || BAYS[0];
function renderGarage() {
  const box = $('cards'); box.textContent = '';
  $('slots').textContent = `${mine().length}/${P.slots} bays`;
  const sc = ECO.slotCost(P.slots); $('slotBtn').textContent = `+ Bay 🪙${sc}`; $('slotBtn').disabled = P.slots >= ECO.maxSlots || P.coins < sc;
  for (const c of mine()) {
    const m = CARS[c.model], s = stats(c), h = home(c);
    const el = document.createElement('div'); el.className = 'car';
    el.appendChild(miniCar(c));
    const r = document.createElement('div');
    const n = document.createElement('div'); n.className = 'n'; n.textContent = m.name; const sm = document.createElement('small'); sm.textContent = `Class ${m.class} · ${m.shape}`; n.appendChild(sm);
    const st = document.createElement('div'); st.className = 'st'; st.textContent = h ? 'In the garage' : STATUS[c.st] || c.st;
    r.append(n, st, bar('Power', s.power, 700, '#ff9f43', Math.round(s.power)), bar('Grip', s.grip, 14, '#48dbfb', s.grip),
      bar('Condition', c.cond, 100, c.cond > 60 ? '#3ecf8e' : c.cond > 30 ? '#f5a524' : '#ff6b6b', c.cond + '%'));
    const a = document.createElement('div'); a.className = 'acts';
    const rc = ECO.repair(c), up = (part, icon) => { const lv = c.up[part] || 0, cost = ECO.upCost(part, lv);
      return btn(`${icon} ${lv >= ECO.upMax ? 'MAX' : '🪙' + cost}`, () => doAct({ type: 'upgrade', car: c.id, part }, () => { sparks(bay(c)); toast(`${part[0].toUpperCase() + part.slice(1)} level ${lv + 1}`); }), !h || lv >= ECO.upMax || P.coins < cost, `Upgrade ${part}`); };
    a.append(
      btn('💼 Job', () => { picking = c; $('hint').textContent = `Pick a shop with a $ sign for your ${m.name}. (Esc cancels)`; }, !h || P.fuel < 1),
      btn('🏁 Race', () => startRace(c, bestRival(c)), !h || P.fuel < 1),
      btn(`🔧 🪙${rc}`, () => doAct({ type: 'repair', car: c.id }, () => { sparks(bay(c)); toast(`${m.name} fixed!`); }), !h || c.cond >= 100 || P.coins < rc, 'Repair'),
      up('engine', '⚙'), up('turbo', '💨'), up('tires', '🛞'), up('weight', '🪶'),
      btn('💰 Sell', () => doAct({ type: 'sell', car: c.id }, r2 => toast(`Sold for ${r2.coins} coins`)), !h || mine().length <= 1, `Sell for ${ECO.sell(c) || 50}`));
    r.appendChild(a); el.appendChild(r); box.appendChild(el);
  }
}
$('slotBtn').onclick = () => doAct({ type: 'slot' }, () => toast('New garage bay built!'));

// ---------- actions ----------
let picking = null;
function leaveGarage(c) { const by = bay(c), dn = doorNode(BB.garage); c.x = by.x; c.y = by.y; c.dir = 'S'; c.path = [{ x: by.x, y: nodes[dn].y, n: -1 }]; }
function dispatch(c, bd) {
  if (!doAct({ type: 'dispatch', car: c.id })) return;
  leaveGarage(c); c.path.push(...route(doorNode(BB.garage), doorNode(bd)).slice(1)); c.st = 'drive'; c.task = { kind: 'job', bd };
  bd.job = { st: 'busy', t: 0, dur: ECO.jobSec(bd.biz), car: c }; picking = null; $('hint').textContent = `${CARS[c.model].name} is on its way to ${bd.name}.`;
  renderGarage();
}
function sendHome(c) { c.path = route(nearest(c.x, c.y), doorNode(BB.garage)).slice(1); c.st = 'back'; c.task = { kind: 'home' }; }
function arrive(c) {
  if (!mine().includes(c)) { c.st = 'idle'; c.wait = rand(1, 4); return; }
  if (c.task && c.task.kind === 'job') { c.st = 'job'; return; }
  c.st = 'home'; c.task = null; renderGarage();
}
function collect(bd) {
  const j = bd.job; if (!j || j.st !== 'done') return;
  doAct({ type: 'job', car: j.car.id, tier: bd.biz, double: j.double }, r => { coinBurst(bd.door, bd.y + bd.h - 10); ding(); toast(`+${r.coins} coins from ${bd.name}`); });
  bd.job = { st: 'cool', t: 4 };
}
function reveal(c, title) {
  const rv = $('revCv'), rc = rv.getContext('2d'); rc.setTransform(1, 0, 0, 1, 0, 0); rc.clearRect(0, 0, rv.width, rv.height);
  const m = CARS[c.model]; rc.fillStyle = { common: '#2a3147', rare: '#1f3b63', legendary: '#5a3f0a' }[m.rarity]; rc.fillRect(0, 0, rv.width, rv.height);
  rc.imageSmoothingEnabled = false; const mm = miniCar(c), k = Math.min(rv.width * .9 / mm.width, rv.height * .8 / mm.height);
  rc.drawImage(mm, (rv.width - mm.width * k) / 2, (rv.height - mm.height * k) / 2, mm.width * k, mm.height * k);
  $('revH').textContent = title; $('revR').textContent = m.rarity; $('revR').style.color = { common: '#c8d0e0', rare: '#5dade2', legendary: '#ffc83d' }[m.rarity];
  $('revT').textContent = `${m.name} · Class ${m.class} · condition ${c.cond}%`; $('revM').classList.add('show');
}
function rescue(free) {
  const r = doAct({ type: 'rescue', free, paint: pick(['#7f8c8d', '#c46b2d', '#2980b9', '#16a085', '#d35400', '#f1c40f']) });
  if (!r) return; crane = 2.2; const c = r.result.car; c.st = 'home';
  setTimeout(() => reveal(c, free ? 'The tornado dropped off a car!' : 'Junkyard rescue'), reduce ? 0 : 1800);
}
$('revClose').onclick = () => $('revM').classList.remove('show');
function openShop() {
  const box = $('shop'); box.textContent = '';
  for (const [id, m] of Object.entries(CARS)) {
    if (!m.price) continue;
    const it = document.createElement('div'); it.className = 'item';
    it.appendChild(miniCar({ model: id, paint: '#e74c3c', cond: 100 }));
    const n = document.createElement('div'); n.style.fontWeight = '800'; n.textContent = m.name;
    const s = document.createElement('small'); s.textContent = `Class ${m.class} · ${m.shape} · ${m.power} hp · ${m.weight} kg`;
    const p = document.createElement('div'); p.className = 'p'; p.textContent = `🪙 ${m.price.toLocaleString()}`;
    const lock = id === 'thunder-x' && !(world.inventions || []).includes(id) ? 'Not invented yet' : P.level < m.unlock ? `🔒 Level ${m.unlock}` : null;
    const bt = btn(lock || 'Buy', () => doAct({ type: 'buy', model: id, paint: pick(PAINTS) }, () => { toast(`You bought a ${m.name}!`); openShop(); }),
      !!lock || P.coins < m.price || mine().length >= P.slots);
    it.append(n, s, p, bt); box.appendChild(it);
  }
  $('shopM').classList.add('show');
}
$('shopClose').onclick = () => $('shopM').classList.remove('show');

// ---------- sound (tiny synth, no files) ----------
const audio = { ctx: null, on: (() => { try { return localStorage.getItem('car-town-sound') !== 'off'; } catch { return true; } })(), hum: null };
function snd() {
  if (!audio.on || typeof AudioContext === 'undefined') return null;
  try { audio.ctx = audio.ctx || new AudioContext(); if (audio.ctx.state === 'suspended') audio.ctx.resume(); } catch { return null; }
  return audio.ctx;
}
function beep(freq, dur = .1, type = 'square', vol = .06, at = 0) {
  const a = snd(); if (!a) return;
  const o = a.createOscillator(), gn = a.createGain(), t0 = a.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t0); gn.gain.setValueAtTime(vol, t0); gn.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  o.connect(gn).connect(a.destination); o.start(t0); o.stop(t0 + dur + .02);
}
const ding = () => { beep(1320, .08, 'triangle', .08); beep(1760, .14, 'triangle', .08, .07); };
function hum(rpm, gear, on) {
  const a = snd();
  if (!a || !on) { if (audio.hum) { try { audio.hum.o.stop(); } catch { /* already stopped */ } audio.hum = null; } return; }
  if (!audio.hum) { const o = a.createOscillator(), f = a.createBiquadFilter(), gn = a.createGain(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 900; gn.gain.value = .045; o.connect(f).connect(gn).connect(a.destination); o.start(); audio.hum = { o }; }
  audio.hum.o.frequency.setTargetAtTime(45 + rpm * 190 + gear * 14, a.currentTime, .03);
}
$('mute').textContent = audio.on ? '🔊' : '🔇';
$('mute').onclick = () => { audio.on = !audio.on; $('mute').textContent = audio.on ? '🔊' : '🔇'; try { localStorage.setItem('car-town-sound', audio.on ? 'on' : 'off'); } catch { /* private mode */ } if (!audio.on) hum(0, 0, false); };

// ---------- player race (big screen, you drive) ----------
// Space / tap = launch on green, then shift in the green zone. N = nitro. The engine replays your inputs to decide the winner.
const rcv = $('raceCv'); rcv.width = 1280; rcv.height = 560; const rx = rcv.getContext('2d');
const [rlow, rg] = mkCanvas(320, 140); // track on top, dashboard below y = 110
const PLAY = 2.2, GREEN = 2.4;
let RC = null;
// For tests and bots: a read-only peek at the live race.
globalThis.__race = () => RC && { green: RC.t >= GREEN, launched: RC.me.launchAt != null, gear: RC.me.gear, rpm: RC.me.rpm(), nitroUsed: RC.me.nitroUsed, nitroLeft: RC.me.nitroLeft };
function bestRival(c) {
  const mineT = race(c, c, 1).a.time;
  return R().filter(x => !busy(x)).sort((p, q) => Math.abs(race(p, p, 1).a.time - mineT) - Math.abs(race(q, q, 1).a.time - mineT))[0];
}
function startRace(c, rv, stake, gp = false) {
  if (!c || !home(c)) return toast('No car free in the garage');
  if (!rv || busy(rv)) return toast('No rival free right now');
  if (!gp && P.fuel < 1) return toast('Out of fuel');
  const sd = seed(), me = makeSim(c), them = makeSim(rv), drive = autoDriver(them, rv.skill ?? .5, rng(sd));
  c.st = 'race'; rv.prev = rv.st; rv.st = 'race';
  RC = { c, rv, stake, gp, seed: sd, me, them, drive, inputs: { launch: -1, shifts: [], nitro: -1 }, t: 0, acc: 0, done: false, pops: [], flames: [], shake: 0,
    crowd: Array.from({ length: 70 }, () => [rand(0, 320) | 0, rand(31, 50) | 0, pick(['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#fff', '#1dd1a1'])]) };
  const round = gp && world.gp ? `🏆 GRAND PRIX · ROUND ${world.gp.round + 1} OF 3 · ` : '';
  $('rres').textContent = `${round}Your ${CARS[c.model].name} vs ${rv.name} the ${CARS[rv.model].name}`; $('raceClose').disabled = true;
  $('race').classList.add('show'); $('rShift').disabled = false; $('rNitro').disabled = false; $('rShift').textContent = '🚦 LAUNCH';
  renderGarage(); [0, .6, 1.2].forEach(d => beep(440, .12, 'square', .05, d)); beep(880, .3, 'square', .06, 1.8);
  if (reduce) { RC.inputs.launch = 18; }
}
function pop(text, col = '#fff') { if (RC) RC.pops.push({ text, col, t: 1.1 }); }
function pedal() { // launch, then shift
  const r = RC; if (!r || r.done) return;
  if (r.t < GREEN) { if (r.inputs.launch < 0) { r.inputs.launch = Math.round(.45 / DT); pop('JUMP START!', '#ff6b6b'); beep(180, .2, 'sawtooth', .06); } return; }
  if (r.me.launchAt == null) { r.inputs.launch = r.me.steps; r.me.launch(); const rt = (r.me.steps * DT).toFixed(2); pop(rt < .25 ? `LIGHTNING LAUNCH ${rt}s!` : `Launch ${rt}s`, rt < .25 ? '#ffe066' : '#fff'); $('rShift').textContent = '⬆ SHIFT'; return; }
  const step = r.me.steps; if (r.inputs.shifts.at(-1) === step) return;
  const q = r.me.shift(); if (q == null) return;
  r.inputs.shifts.push(step); beep(q === 1 ? 980 : 260, .08, 'square', .05);
  pop(q === 1 ? 'PERFECT SHIFT!' : q >= .7 ? 'Late shift' : q >= .5 ? 'Good shift' : 'Too early!', q === 1 ? '#2ecc71' : q >= .5 ? '#feca57' : '#ff6b6b');
}
function nitro() {
  const r = RC; if (!r || r.done || r.me.launchAt == null) return;
  const step = r.me.steps; if (!r.me.nitro()) return;
  r.inputs.nitro = step; r.shake = 1.4; pop('NITRO!!!', '#48dbfb'); beep(120, .5, 'sawtooth', .07); $('rNitro').disabled = true;
}
$('rShift').onclick = pedal; $('rNitro').onclick = nitro;
addEventListener('keydown', e => { if (!RC) return; if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); if (!e.repeat) pedal(); } if (e.code === 'KeyN' && !e.repeat) nitro(); });
function finishRace() {
  const r = RC; r.done = true; hum(0, 0, false); $('rShift').disabled = $('rNitro').disabled = true;
  const res = act(world, { type: 'race', car: r.c.id, rival: r.rv.id, stake: r.stake, inputs: r.inputs, gp: r.gp }, r.seed);
  if (!res.ok) { $('rres').textContent = res.reason; $('raceClose').disabled = false; return; }
  const { won, coins, me, them, gp } = res.result, rv = r.rv;
  for (const lvl of res.result.levels || []) toast(`⭐ Level ${lvl}!`);
  r.result = res.result; r.gpAfter = gp;
  if (won) { beep(660, .12, 'triangle', .08); beep(880, .12, 'triangle', .08, .12); beep(1320, .3, 'triangle', .08, .24); }
  else beep(220, .4, 'triangle', .07);
  $('rres').textContent = won ? `🏆 You win! +${coins} coins · ${me.time.toFixed(2)}s vs ${them.time.toFixed(2)}s`
    : `${rv.name} wins · ${them.time.toFixed(2)}s vs ${me.time.toFixed(2)}s · +${coins} coins for trying`;
  if (gp && gp.won) news('THE NEW GARAGE WINS THE GRAND PRIX!', `Founding rule: you run Car Town now. ${rv.name} demands a recount.`);
  else if (gp && gp.out) news(`${rv.name.toUpperCase()} KNOCKS YOU OUT OF THE GRAND PRIX`, `${rv.name} wins the crown and runs the town. For now.`);
  else if (won) news(`${rv.name.toUpperCase()} LOSES TO THE NEW GARAGE`, `Your ${CARS[r.c.model].name} ran ${me.time.toFixed(2)} seconds. ${rv.name} demands a rematch.`);
  else news(`${rv.name.toUpperCase()} SMOKES THE NEW KID`, 'Tip from the pits: launch on green, shift in the green zone, save nitro for top gear.');
  say(rv, won ? pick(['Rematch. Tomorrow.', 'My engine was… tired.', 'Lucky.', 'How did you SHIFT like that?']) : pick(rv.lines));
  world.pending.push({ raced: rv.id, won, gp: !!gp });
  $('raceClose').disabled = false; hud(); renderGarage(); save();
}
$('raceClose').onclick = () => {
  if (!RC || !RC.done) return; const r = RC;
  $('race').classList.remove('show'); r.c.st = 'home'; r.rv.st = 'idle'; r.rv.wait = 1; RC = null; renderGarage(); hud();
  const gp = r.gpAfter;
  if (gp && gp.won) { party = 10; flash = 1; toast('👑 You run Car Town now!'); R().forEach(c => say(c, pick(['All hail the new garage!', 'Rigged. Probably.', 'Long live the boss!', 'HONK HONK HONK!']), 5)); }
  else if (gp && !gp.out) setTimeout(() => { const g2 = world.gp; toast(`Grand Prix round ${g2.round + 1} of 3!`); startRace(mine().find(c => c.id === g2.car), C(g2.field[g2.round]), null, true); }, reduce ? 0 : 900);
};
function drawRace(dt) {
  const r = RC; r.t += dt;
  if (r.t >= GREEN && !r.done) {
    r.acc += dt * (r.me.time != null ? 7 : PLAY);
    while (r.acc >= DT && (r.me.time == null || r.them.time == null)) {
      r.acc -= DT;
      if (r.me.steps === r.inputs.launch) r.me.launch();
      r.drive(); r.me.step(); r.them.step();
    }
    if (r.me.launchAt == null && r.me.steps > 1 / DT && r.inputs.launch < 0) { r.inputs.launch = r.me.steps; r.me.launch(); pop('Sleepy launch…'); }
    hum(r.me.rpm(), r.me.gear, r.me.time == null);
    if (r.me.time != null && r.them.time != null) finishRace();
  }
  // background
  rg.fillStyle = '#7ec8f2'; rg.fillRect(0, 0, 320, 30); rg.fillStyle = '#a8dcf5'; rg.fillRect(0, 18, 320, 12);
  rg.fillStyle = '#6e8fa8'; for (let x = 0; x < 320; x += 40) { rg.fillRect(x, 22, 30, 8); rg.fillRect(x + 8, 18, 14, 4); }
  rg.fillStyle = '#5d6577'; rg.fillRect(0, 30, 320, 22); rg.fillStyle = '#4b5263'; for (let y = 33; y < 52; y += 4) rg.fillRect(0, y, 320, 1);
  for (const [x, y, col] of r.crowd) { rg.fillStyle = col; rg.fillRect(x, y - (Math.sin(r.t * 9 + x) > .6 && r.t > GREEN ? 1 : 0), 2, 2); }
  rg.fillStyle = '#3f9b4a'; rg.fillRect(0, 52, 320, 4); rg.fillStyle = '#4a4f5c'; rg.fillRect(0, 56, 320, 50); rg.fillStyle = '#3f9b4a'; rg.fillRect(0, 106, 320, 4);
  rg.fillStyle = '#fff'; for (let x = 0; x < 320; x += 14) rg.fillRect(x, 81, 8, 1); rg.fillRect(20, 56, 1, 50);
  for (let i = 0; i < 25; i++) { rg.fillStyle = (i % 2) ? '#111' : '#fff'; rg.fillRect(300, 56 + i * 2, 2, 2); rg.fillStyle = (i % 2) ? '#fff' : '#111'; rg.fillRect(302, 56 + i * 2, 2, 2); }
  rg.fillStyle = '#2d3436'; rg.fillRect(6, 34, 6, 22); const lit = Math.floor(r.t / .6);
  for (let i = 0; i < 3; i++) { rg.fillStyle = r.t < GREEN && lit > i ? '#ffb300' : '#4a3a00'; rg.fillRect(7, 35 + i * 5, 4, 4); }
  rg.fillStyle = r.t >= GREEN ? '#2ecc71' : '#0d3b20'; rg.fillRect(7, 50, 4, 4);
  // cars
  for (const [car, sim, gy] of [[r.rv, r.them, 80], [r.c, r.me, 102]]) {
    const L = SIDE_L[CARS[car.model].shape], front = 21 + L + Math.min(STRIP, sim.pos) / STRIP * (281 - L);
    if (sim.v > 3 && sim.time == null) { rg.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 4; i++) rg.fillRect(front - L - 8 - i * 9 - (r.t * 80 % 9), gy - 6 - i * 2, 6, 1); }
    if (sim.nitroLeft > 0) for (let i = 0; i < 3; i++) r.flames.push({ x: front - L - 1, y: gy - 5 + rand(-1, 1), vx: -rand(40, 90), life: .25, c: pick(['#48dbfb', '#ffffff', '#ff9f43']) });
    carSide(rg, Math.min(front, 318), gy, CARS[car.model].shape, car.paint, sim.pos / 3);
  }
  for (const f of r.flames) { f.x += f.vx * dt; f.life -= dt; rg.fillStyle = f.c; rg.fillRect(f.x, f.y, 2, 2); } r.flames = r.flames.filter(f => f.life > 0);
  rx.imageSmoothingEnabled = false;
  const sh = (r.shake = Math.max(0, r.shake - dt)) > 0 ? 6 : 0;
  rg.fillStyle = '#10131c'; rg.fillRect(0, 110, 320, 30);
  rx.fillStyle = '#000'; rx.fillRect(0, 0, rcv.width, rcv.height); rx.drawImage(rlow, rand(-sh, sh), rand(-sh, sh), rcv.width, rcv.height);
  rx.font = '800 20px system-ui, sans-serif'; rx.fillStyle = '#fff'; rx.strokeStyle = 'rgba(0,0,0,.7)'; rx.lineWidth = 5;
  const label = (t, x, y) => { rx.strokeText(t, x, y); rx.fillText(t, x, y); };
  rx.textAlign = 'left'; label(`${r.rv.name} · ${CARS[r.rv.model].name}`, 90, 236); label(`You · ${CARS[r.c.model].name}`, 90, 324);
  // tachometer: green zone = perfect shift
  const m = r.me, tx = 440, ty = 520, tw = 560, rpm = m.rpm();
  rx.fillStyle = '#2a3147'; rx.fillRect(tx, ty - 14, tw, 22);
  rx.fillStyle = '#1f7a45'; rx.fillRect(tx + tw * SHIFT_ZONE[0], ty - 14, tw * (SHIFT_ZONE[1] - SHIFT_ZONE[0]), 22);
  rx.fillStyle = '#7a1f1f'; rx.fillRect(tx + tw * SHIFT_ZONE[1], ty - 14, tw * (1 - SHIFT_ZONE[1]), 22);
  const zone = rpm >= SHIFT_ZONE[0] && rpm <= SHIFT_ZONE[1] && m.gear < 3;
  rx.fillStyle = zone ? '#2ecc71' : rpm > SHIFT_ZONE[1] ? '#ff6b6b' : '#ffc83d'; rx.fillRect(tx, ty - 10, tw * rpm, 14);
  rx.font = '900 22px system-ui'; rx.fillStyle = zone ? '#2ecc71' : '#fff';
  label(m.launchAt == null ? (r.t < GREEN ? 'WAIT FOR GREEN…' : 'GO! PRESS SPACE') : m.gear < 3 && zone ? `GEAR ${m.gear + 1} · SHIFT NOW!` : `GEAR ${m.gear + 1}`, tx, ty - 26);
  rx.textAlign = 'right'; rx.fillStyle = '#fff'; label(`${Math.round(m.v * 3.6)} km/h`, tx + tw, ty - 26);
  rx.textAlign = 'left'; rx.font = '700 16px system-ui'; rx.fillStyle = m.nitroUsed ? '#6b7280' : '#48dbfb';
  label(m.nitroUsed ? (m.nitroLeft > 0 ? '🔥 NITRO BURNING' : 'nitro used') : '🔥 NITRO READY (N)', 1040, 520);
  rx.fillStyle = '#9aa2b4'; label(`Shifts: ${m.shifts.map(q => q === 1 ? '★' : q >= .5 ? '●' : '○').join(' ') || '–'}`, 40, 520);
  if (r.t < GREEN) { rx.textAlign = 'center'; rx.font = '700 20px system-ui'; rx.fillStyle = '#ffe08a'; label('SPACE or tap LAUNCH on green · SHIFT in the green zone · N for nitro', 640, 140); }
  if (r.t >= GREEN && r.t < GREEN + .8) { rx.font = '900 84px system-ui, sans-serif'; rx.fillStyle = '#2ecc71'; rx.textAlign = 'center'; label('GO!', 640, 190); }
  rx.textAlign = 'center';
  r.pops = r.pops.filter(p => (p.t -= dt) > 0);
  r.pops.slice(-1).forEach(p => { rx.font = `900 ${Math.round(40 + (1.1 - p.t) * 24)}px system-ui`; rx.fillStyle = p.col; rx.globalAlpha = Math.min(1, p.t * 2); label(p.text, 640, 120); rx.globalAlpha = 1; });
}

// ---------- town fx + NPC strip races ----------
let particles = [], craters = [], meteor = null, tornado = null, dino = null, ufo = null, flood = 0, crane = 0, strip = null, frogsArr = [], party = 0;
const burst = (x, y, n, cols, sp, life, grav, sz) => { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(sp * .3, sp); particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(life * .6, life), grav, c: pick(cols), s: sz || 1 }); } };
const coinBurst = (x, y) => burst(x, y, 18, ['#ffd54f', '#ffb300', '#fff3b0'], 40, .9, 60);
const sparks = by => by && burst(by.x, by.y, 22, ['#ffe066', '#fff', '#ff9f43'], 35, .6, 40);
const hearts = c => c && burst(c.x, c.y - 6, 14, ['#ff6b9d', '#ff4d6d', '#ffc2d1'], 18, 1.4, -12, 2);
function say(c, text, d = 3.6) { if (c && c.st !== 'gone') c.bubble = { text, t: d }; }
// NPC race: the engine already picked the winner (same seed as apply), the strip just replays its trace.
function stripRace(a, c2, res) {
  if (strip || busy(a) || busy(c2)) return false;
  strip = { a, b: c2, ra: res.a, rb: res.b, t: 0 }; a.st = c2.st = 'race';
  return true;
}
const tracePos = (run, tau) => { if (tau <= 0) return 0; const i = tau * 20, k = Math.floor(i); return k + 1 >= run.trace.length ? STRIP : run.trace[k] + (run.trace[k + 1] - run.trace[k]) * (i - k); };
function endStrip() {
  const { a, b: c2, ra, rb } = strip, [w, l] = ra.time <= rb.time ? [a, c2] : [c2, a];
  say(w, 'TOO EASY!', 4); say(l, 'Rigged!', 4);
  news(`${w.name.toUpperCase()} BEATS ${l.name.toUpperCase()} BY ${Math.abs(ra.time - rb.time).toFixed(2)}s`, `${l.name} blames the tires. And the weather. And you.`);
  for (const c of [a, c2]) { const n = nearest(rand(40, 280), 144); c.x = nodes[n].x; c.y = nodes[n].y; c.path = []; c.st = 'idle'; c.wait = rand(1, 3); }
  strip = null;
}

// ---------- the day's events ----------
const DAY = 120;
let t = 0, speed = 1, paused = false, hover = null, hudT = 0, fuelT = 0, evI = 0, saveT = 0;
const who = id => C(id);
function play(e) {
  const c = e.who && who(e.who);
  switch (e.type) {
    case 'say': say(c, e.text); break;
    case 'drive': goTo(c, placeNode(e.to)); break;
    case 'headline': news(e.head, e.sub); break;
    case 'rumor': say(who(e.chain[0]), `Did you hear about ${who(e.about).name}?`); break;
    case 'race': { const a = who(e.a), b2 = who(e.b), res = race(a, b2, world.day * 1000 + Math.round(e.at * 999)); if (!dinoDay) stripRace(a, b2, res); break; }
    case 'challenge': if (!dinoDay && !RC) showCard(`🏁 ${c.name} challenges you`, e.text.includes(String(e.stake)) ? e.text : `${e.text} Stake: ${e.stake} coins.`, 'Race',
      () => startRace(mine().filter(home).sort((p, q) => stats(q).power - stats(p).power)[0], c, e.stake), () => { say(c, 'Chicken. 🐔'); world.pending.push({ declined: 'challenge', who: c.id }); }); break;
    case 'offer': { const car = mine().filter(home).sort((p, q) => CARS[q.model].price - CARS[p.model].price)[0];
      if (car && mine().length > 1) showCard(`💰 ${c.name} makes an offer`, `${e.text} ${e.price} coins for your ${CARS[car.model].name}.`, 'Sell it',
        () => doAct({ type: 'sell', car: car.id, price: e.price }, () => { toast(`Sold for ${e.price} coins`); news(`${c.name.toUpperCase()} BUYS A CAR FROM THE NEW GARAGE`, `"It was a steal," says ${c.name}. Nobody agrees who stole from whom.`); })); break; }
    case 'sponsor': showCard(`🤝 ${c.name} wants to sponsor you`, e.text, 'Deal', () => { P.sponsor = e.coins; say(c, 'Make me proud!'); }, () => say(c, 'Your loss. Literally.')); break;
    case 'breakdown': if (c) { burst(c.x, c.y - 2, 20, ['#555', '#777', '#999'], 14, 1.5, -10, 2); c.path = []; c.st = 'idle'; c.wait = 6; } break;
    case 'junk': toast(`New wreck at the Junkyard: ${CARS[e.model].name}`); crane = 2.2; break;
    case 'chaos': chaos(e); break;
    case 'grandprix': {
      const car = mine().filter(home).sort((p, q) => race(p, p, 1).a.time - race(q, q, 1).a.time)[0];
      const npcGP = () => {
        const field = e.entrants.map(who), gp = grandPrix(field, world.day * 7), champ = who(gp.champion);
        news(`${champ.name.toUpperCase()} WINS THE GRAND PRIX!`, `${champ.name} the ${CARS[champ.model].name} runs Car Town now. Founding rule.`);
        say(champ, 'I RUN THIS TOWN NOW!', 5); party = 6; apply(world, e); renderGarage(); save();
      };
      if (!car || e.entrants.length < 3) { npcGP(); return; }
      showCard('🏆 Grand Prix tonight!', `Enter your ${CARS[car.model].name}? Three races in a row against the town's best. Win all three and YOU run Car Town.`, 'Enter',
        () => doAct({ type: 'gp-enter', car: car.id, entrants: e.entrants }, r => { news('THE NEW GARAGE ENTERS THE GRAND PRIX', `First up: ${who(r.field[0]).name}. Then ${who(r.field[1]).name}. Then ${who(r.field[2]).name}.`); startRace(car, who(r.field[0]), null, true); }) || npcGP(),
        npcGP);
      return;
    }
    case 'invent': startBuild(`${e.id}.js`, [`// ${e.spec.slice(0, 60)}`, `export const ${e.id.replace(/-./g, m => m[1].toUpperCase())} = {`, `  by: '${e.who}',`, '  balance: price/hp ok ✓', '};', 'tests: passed ✓'],
      () => { toast(e.id === 'thunder-x' ? 'New car in the Showroom: Thunder X' : `Invented: ${e.id}`); }); break;
    case 'romance': hearts(who(e.a)); hearts(who(e.b)); break;
  }
  apply(world, e);
  if (['race', 'breakdown', 'chaos', 'grandprix'].includes(e.type)) renderGarage();
}
let dinoDay = false;
function chaos(e) {
  const target = e.target ? who(e.target) : pick(R().filter(x => !busy(x)));
  switch (e.name) {
    case 'meteor': if (target) meteor = { x: target.x + 60, y: -10, tx: target.x, ty: target.y, t: 0, car: target }; break;
    case 'dinosaur': dino = { x: -30, t: 0 }; dinoDay = true; break;
    case 'tornado': tornado = { x: 300, y: 50, t: 0 }; break;
    case 'frogs': frogs = 30; break;
    case 'flood': flood = 20; break;
    case 'ufo': if (target) ufo = { car: target, t: 0 }; break;
    case 'party': party = 8; break;
  }
}
function newDay() {
  world.day++; P.sponsor = 0; dinoDay = false; evI = 0; seedN = 0;
  today = storyDay(world); world.pending = [];
  $('pDay').textContent = `Day ${world.day} · 1 coin`; save();
}

// ---------- update ----------
function moveCar(c, dt) {
  const sp = (26 + stats(c).power / 14) * (c.cond < 20 ? .6 : 1) * (flood > 0 && c.y > 130 ? .5 : 1) * dt;
  const p = c.path[0]; if (!p) return true;
  const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
  if (Math.abs(dx) > Math.abs(dy)) c.dir = dx > 0 ? 'E' : 'W'; else if (d > 0) c.dir = dy > 0 ? 'S' : 'N';
  if (d <= sp) { c.x = p.x; c.y = p.y; c.path.shift(); } else { c.x += dx / d * sp; c.y += dy / d * sp; }
  if (Math.random() < dt * 8) particles.push({ x: c.x - (c.dir === 'E' ? 6 : c.dir === 'W' ? -6 : 0), y: c.y - (c.dir === 'S' ? 6 : c.dir === 'N' ? -6 : 0), vx: rand(-4, 4), vy: rand(-8, -3), life: .6, grav: 0, c: 'rgba(200,200,210,.7)', s: 1 });
  return c.path.length === 0;
}
function update(dt) {
  t += dt;
  const lt = t - (world.day - 1) * DAY;
  while (evI < today.length && today[evI].at * DAY <= lt) play(today[evI++]);
  if (lt >= DAY) newDay();
  fuelT += dt; if (P.fuel >= ECO.fuelMax) fuelT = 0; else if (fuelT >= ECO.refillSec) { fuelT = 0; P.fuel++; renderGarage(); }
  if (frogs > 0) { frogs -= dt; if (Math.random() < dt * 25) frogsArr.push({ x: rand(0, W), y: -4, vy: rand(50, 80), life: 3 }); }
  for (const c of [...townCars(), ...mine()]) {
    if (c.bubble && (c.bubble.t -= dt) <= 0) c.bubble = null;
    if (c.st === 'drive' || c.st === 'back') {
      if (mine().includes(c) && c.cond < 20 && Math.random() < dt * .05) {
        c.st = 'broken'; c.brokenT = 3; P.coins = Math.max(0, P.coins - ECO.tow); toast(`Your ${CARS[c.model].name} broke down! Tow: ${ECO.tow} coins`);
        if (c.task && c.task.bd) c.task.bd.job = { st: 'ready', t: 0 }; renderGarage(); continue;
      }
      if (moveCar(c, dt)) arrive(c);
    } else if (c.st === 'broken') { burst(c.x, c.y - 2, 1, ['#555', '#777'], 8, 1, -10, 2); if ((c.brokenT -= dt) <= 0) { c.st = 'home'; c.task = null; renderGarage(); } }
    else if (c.st === 'idle') { if ((c.wait -= dt) <= 0) goTo(c, pick([...B.map(doorNode), nearest(rand(0, W), pick(CY))])); }
    else if (c.st === 'gone') { if ((c.goneT -= dt) <= 0) { c.st = 'idle'; c.wait = 1; say(c, 'I have seen things. Beautiful, beautiful things.', 4); } }
    if (!mine().includes(c) && c.cond < 40 && c.st !== 'gone' && Math.random() < dt * 2) burst(c.x, c.y - 2, 1, ['#666', '#888'], 6, 1, -8, 1);
  }
  for (const bd of B) if (bd.job) {
    const j = bd.job;
    if (j.st === 'busy' && j.car.st === 'job') { j.t += dt; if (j.t >= j.dur) { j.st = 'done'; j.auto = 8; j.double = frogs > 0; j.pay = ECO.jobPay(bd.biz) * (j.double ? 2 : 1); sendHome(j.car); renderGarage(); } }
    else if (j.st === 'busy' && !mine().includes(j.car)) bd.job = { st: 'ready', t: 0 };
    else if (j.st === 'done' && (j.auto -= dt) <= 0) collect(bd);
    else if (j.st === 'cool' && (j.t -= dt) <= 0) bd.job = { st: 'ready', t: 0 };
  }
  if (Math.random() < dt * .25) { const c = pick(R()); if (c && !c.bubble && !busy(c)) say(c, pick(c.lines)); }
  if (strip) { strip.t += dt; const tau = (strip.t - 1.2) * PLAY; if (tau > Math.max(strip.ra.time, strip.rb.time) + 2) endStrip(); }
  if (meteor) { meteor.t += dt; if (meteor.t >= 1) { const m = meteor; meteor = null; burst(m.tx, m.ty, 40, ['#ff5a1f', '#ffb01f', '#fff3b0', '#555'], 50, 1, 20, 2); craters.push({ x: m.tx, y: m.ty }); say(m.car, 'MY PAINT JOB!!'); flash = 1; } }
  if (tornado) { tornado.t += dt; const k = Math.min(1, tornado.t / 4); tornado.x = 300 - 276 * k; tornado.y = 50 + 70 * k + Math.sin(tornado.t * 3) * 6;
    if (tornado.t >= 4) { tornado = null; if (mine().length < P.slots) rescue(true); } }
  if (dino) { dino.t += dt; dino.x += dt * 30; if (dino.x > W + 30) dino = null; }
  if (ufo) { ufo.t += dt; if (ufo.t > 2 && ufo.car.st !== 'gone') { ufo.car.st = 'gone'; ufo.car.goneT = 15; ufo.car.path = []; } if (ufo.t > 4) ufo = null; }
  if (flood > 0) flood -= dt;
  if (party > 0) { party -= dt; if (Math.random() < dt * 20) burst(rand(0, W), rand(0, 150), 6, ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#1dd1a1'], 20, 1.2, 20, 1); }
  if (crane > 0) crane -= dt;
  if (card && (card.t -= dt) <= 0) endCard(false);
  if (build) { build.p += dt / 6; const want = Math.floor(build.p * build.code.length);
    if (want > build.shown && build.shown < build.code.length) { build.shown++; $('bCode').textContent = build.code.slice(Math.max(0, build.shown - 5), build.shown).join('\n'); }
    $('bBar').style.width = Math.min(100, build.p * 100) + '%'; $('bPct').textContent = Math.min(100, build.p * 100 | 0) + '%';
    if (build.p >= 1) { const done = build.done; build = null; setTimeout(() => $('build').classList.remove('show'), 700); done(); } }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('show');
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; p.life -= dt; } particles = particles.filter(p => p.life > 0);
  for (const f of frogsArr) { f.y += f.vy * dt; f.life -= dt; if (f.y > 150) { f.vy = -f.vy * .4; f.y = 150; } } frogsArr = frogsArr.filter(f => f.life > 0);
  flash = Math.max(0, flash - dt * 2.5);
  if ((hudT += dt) > .5) { hudT = 0; hud(); }
  if ((saveT += dt) > 10) { saveT = 0; save(); }
}
let flash = 0;

// ---------- render ----------
const laneOff = c => c.dir === 'E' ? [0, 3] : c.dir === 'W' ? [0, -3] : c.dir === 'S' ? [-3, 0] : [3, 0];
function rr(c2, x, y, w, h, r) { c2.beginPath(); c2.moveTo(x + r, y); c2.arcTo(x + w, y, x + w, y + h, r); c2.arcTo(x + w, y + h, x, y + h, r); c2.arcTo(x, y + h, x, y, r); c2.arcTo(x, y, x + w, y, r); c2.closePath(); }
function wrap(text, max) { const out = []; let line = ''; for (const w of text.split(' ')) { const tt = line ? line + ' ' + w : w; if (ctx.measureText(tt).width > max && line) { out.push(line); line = w; } else line = tt; } if (line) out.push(line); return out; }
function drawDino(x) {
  const y = 150; g.fillStyle = '#3e8e41'; g.fillRect(x, y - 14, 16, 9); g.fillRect(x + 12, y - 20, 9, 7); g.fillRect(x - 8, y - 12, 9, 3);
  g.fillStyle = '#2e6b31'; g.fillRect(x + 2, y - 5, 3, 5 + (Math.floor(t * 6) % 2)); g.fillRect(x + 10, y - 5, 3, 5 + (Math.floor(t * 6 + 1) % 2));
  g.fillStyle = '#fff'; g.fillRect(x + 18, y - 19, 2, 2); g.fillStyle = '#111'; g.fillRect(x + 19, y - 18, 1, 1);
}
function render() {
  g.drawImage(bgc, 0, 0, W, H);
  if (flood > 0) { g.fillStyle = `rgba(61,127,209,${Math.min(.55, flood / 10)})`; g.fillRect(0, 128, W, 26); }
  for (const c2 of craters) { g.fillStyle = '#3b3b3b'; g.fillRect(c2.x - 4, c2.y - 2, 9, 5); g.fillStyle = '#222'; g.fillRect(c2.x - 2, c2.y - 1, 5, 3); }
  const mc = mine();
  BAYS.forEach((by, i) => { const c = mc[i];
    g.fillStyle = c && home(c) ? '#1f232c' : '#aab2c0'; g.fillRect(by.x - 4, 104, 9, 29);
    if (!(c && home(c))) { g.fillStyle = '#8e98ab'; for (let y = 105; y < 133; y += 3) g.fillRect(by.x - 4, y, 9, 1); }
    else carTop(g, by.x, by.y, 'S', CARS[c.model].shape, c.paint, c.cond, 1); });
  if (world.champion === 'player') { const cy = 80 + Math.round(Math.sin(t * 3)); g.fillStyle = '#ffc83d'; g.fillRect(18, cy, 13, 4); [18, 24, 30].forEach(x => g.fillRect(x, cy - 3, 1, 3)); g.fillStyle = '#e84a7f'; g.fillRect(24, cy + 1, 1, 1); }
  const sdir = ['E', 'S', 'W', 'N'][Math.floor(t / .8) % 4], showcase = Object.values(CARS)[Math.floor(t / 6) % Object.keys(CARS).length];
  carTop(g, 94, 117, sdir, showcase.shape, '#ffc83d', 100, 2);
  const jb = BB.junkyard, jx = jb.x + 10, hy = jb.y + 4 + (crane > 0 ? Math.sin((2.2 - crane) / 2.2 * Math.PI) * 18 : 2);
  g.fillStyle = '#333'; g.fillRect(jx, jb.y + 4, 1, hy - jb.y - 4); g.fillStyle = '#e1b12c'; g.fillRect(jx - 2, hy, 5, 2);
  if (crane > 0 && crane < 1.1) { g.fillStyle = '#8a5a2b'; g.fillRect(jx - 4, hy + 2, 9, 4); }
  for (const bd of B) if (bd.job && bd.job.st === 'busy' && bd.job.car.st === 'job') { const k = bd.job.t / bd.job.dur, cx = bd.x + bd.w / 2, cy = bd.y + 14;
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(cx - 9, cy, 18, 3); g.fillStyle = '#3ecf8e'; g.fillRect(cx - 9, cy, Math.round(18 * k), 3); }
  const order = [...townCars(), ...mc.filter(c => c.x != null && !home(c))].filter(c => c.x != null && !['race', 'gone', 'home'].includes(c.st)).sort((p, q) => p.y - q.y);
  for (const c of order) { const [ox, oy] = laneOff(c); carTop(g, c.x + ox, c.y + oy, c.dir, CARS[c.model].shape, c.paint, c.cond); }
  if (strip) { const tau = (strip.t - 1.2) * PLAY;
    const pos = run => tracePos(run, tau);
    g.fillStyle = strip.t < 1.2 ? (Math.floor(strip.t / .4) % 2 ? '#ffb300' : '#4a3a00') : '#2ecc71'; g.fillRect(5, 151, 3, 3);
    [[strip.a, strip.ra, 165], [strip.b, strip.rb, 177]].forEach(([c, run, y]) => { const m = pos(run); carTop(g, 26 + m / 400 * 270, y, 'E', CARS[c.model].shape, c.paint, c.cond);
      if (m > 0 && m < 400) particles.push({ x: 16 + m / 400 * 270, y: y + rand(-1, 1), vx: -20, vy: 0, life: .3, grav: 0, c: 'rgba(255,255,255,.6)', s: 1 }); }); }
  if (dino) drawDino(dino.x);
  if (ufo) { const c = ufo.car, y = 20 + Math.min(1, ufo.t) * (c.y - 40); g.fillStyle = 'rgba(180,255,180,.35)'; if (ufo.t > 1) g.fillRect(c.x - 5, y + 3, 11, c.y - y); g.fillStyle = '#9aa0ab'; g.fillRect(c.x - 9, y, 19, 4); g.fillStyle = '#7fe3c4'; g.fillRect(c.x - 4, y - 3, 9, 3); }
  if (tornado) for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(160,165,175,${.75 - i * .07})`; const w = 3 + i * 2; g.fillRect(Math.round(tornado.x + Math.sin(t * 9 + i) * 2 - w / 2), Math.round(tornado.y - i * 3), w, 3); }
  if (meteor) { const k = meteor.t, x = meteor.x + (meteor.tx - meteor.x) * k, y = meteor.y + (meteor.ty - meteor.y) * k; g.fillStyle = '#ff7b00'; g.fillRect(x - 2, y - 2, 4, 4); g.fillStyle = '#ffe066'; g.fillRect(x - 1, y - 1, 2, 2);
    for (let i = 1; i < 6; i++) { g.fillStyle = `rgba(255,140,0,${.6 - i * .1})`; g.fillRect(x + i * 3, y - i * 4, 2, 2); } }
  for (const f of frogsArr) { g.fillStyle = '#4cd137'; g.fillRect(f.x, f.y, 2, 2); g.fillStyle = '#1e5b14'; g.fillRect(f.x, f.y, 1, 1); }
  for (const p of particles) { g.fillStyle = p.c; g.fillRect(p.x, p.y, p.s, p.s); }
  ctx.imageSmoothingEnabled = false; ctx.drawImage(low, 0, 0, W * S, H * S);

  ctx.textAlign = 'center'; ctx.font = '800 14px system-ui, sans-serif';
  for (const d of B) { const x = (d.x + d.w / 2) * S, y = (d.y + 8) * S; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(d.name.toUpperCase(), x, y); ctx.fillStyle = '#fff'; ctx.fillText(d.name.toUpperCase(), x, y); }
  ctx.font = '800 13px system-ui, sans-serif'; ctx.strokeText('DRAG STRIP', 160 * S, 162 * S); ctx.fillStyle = '#ffe08a'; ctx.fillText('DRAG STRIP', 160 * S, 162 * S);
  for (const bd of B) {
    if (picking && bd.biz && bd.job.st === 'ready') { ctx.strokeStyle = '#ffc83d'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 40; ctx.strokeRect(bd.x * S - 5, bd.y * S - 5, bd.w * S + 10, bd.h * S + 10); ctx.setLineDash([]); }
    if (hover === bd && !picking) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 3; ctx.strokeRect(bd.x * S - 4, bd.y * S - 4, bd.w * S + 8, bd.h * S + 8); }
    if (!bd.biz) continue; const j = bd.job, x = (bd.x + bd.w / 2) * S, y = (bd.y - 2) * S + Math.sin(t * 4 + bd.x) * 5;
    if (j.st === 'ready') { ctx.fillStyle = '#2ecc71'; ctx.beginPath(); ctx.arc(x, y - 10, 16, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '900 20px system-ui'; ctx.fillText('$', x, y - 3); }
    if (j.st === 'done') { ctx.fillStyle = '#ffc83d'; ctx.beginPath(); ctx.arc(x, y - 12, 21, 0, 7); ctx.fill(); ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#5a3a00'; ctx.font = '900 16px system-ui'; ctx.fillText('+' + j.pay, x, y - 7); }
  }
  ctx.textAlign = 'left';
  for (const c of R()) if (c.bubble && c.x != null && !['race', 'gone'].includes(c.st)) {
    const tag = `${c.name.toUpperCase()} · ${CARS[c.model].name.toUpperCase()}`; ctx.font = '800 14px system-ui'; const tw = ctx.measureText(tag).width;
    ctx.font = '600 17px system-ui, sans-serif'; const lines = wrap(c.bubble.text, 230);
    const w = Math.max(...lines.map(l => ctx.measureText(l).width), tw, 70) + 24, h = lines.length * 21 + 32, ax = c.x * S, ay = (c.y - 6) * S;
    const x = Math.max(4, Math.min(cv.width - w - 4, ax - w / 2)), y = Math.max(4, ay - h - 10);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, x + 3, y + 4, w, h, 13); ctx.fill(); ctx.fillStyle = '#fffdf6'; rr(ctx, x, y, w, h, 13); ctx.fill();
    const tx = Math.max(x + 13, Math.min(x + w - 13, ax)); ctx.beginPath(); ctx.moveTo(tx - 8, y + h - 1); ctx.lineTo(ax, y + h + 10); ctx.lineTo(tx + 8, y + h - 1); ctx.fill();
    ctx.fillStyle = c.tag || '#333'; ctx.font = '800 14px system-ui'; ctx.fillText(tag, x + 12, y + 20);
    ctx.fillStyle = '#1d1d24'; ctx.font = '600 17px system-ui, sans-serif'; lines.forEach((l, i) => ctx.fillText(l, x + 12, y + 41 + i * 21));
  }
  if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * .6})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  const hr = (7 + (t % DAY) / DAY * 24) % 24, hh = Math.floor(hr), mm = Math.floor((hr - hh) * 6) * 10;
  $('hDay').textContent = `Day ${world.day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${paused ? ' · paused' : ''}`;
}

// ---------- input + loop ----------
const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
const bAt = (x, y) => B.find(d => x >= d.x && x < d.x + d.w && y >= d.y - 12 && y < d.y + d.h);
cv.addEventListener('mousemove', e => { const [x, y] = at(e); hover = bAt(x, y) || null; cv.style.cursor = hover ? 'pointer' : 'default'; });
cv.addEventListener('click', e => {
  const [x, y] = at(e), bd = bAt(x, y); if (!bd) return;
  if (bd.biz && bd.job.st === 'done') return collect(bd);
  if (picking) { if (bd.biz && bd.job.st === 'ready') dispatch(picking, bd); else toast('Pick a shop with a $ sign'); return; }
  if (bd.id === 'showroom') return openShop();
  if (bd.id === 'junkyard') return rescue(false);
  if (bd.id === 'gas') return doAct({ type: 'fill' }, () => toast('⛽ Filled up'));
  if (bd.id === 'parts') return toast('Upgrade engine, turbo, tires and weight from a car card →');
  if (bd.biz) return toast('Press Job on a car first');
});
addEventListener('keydown', e => { if (e.key === 'Escape') { picking = null; $('hint').textContent = 'Tip: press Job on a car, then click a shop with a $ sign.'; } });
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '▶ Play' : '⏸ Pause'; };
$('speed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; $('speed').textContent = `⏩ ${speed}×`; };
$('reset').onclick = () => { localStorage.removeItem(SAVE); location.reload(); };

t = (world.day - 1) * DAY;
for (const c of townCars()) { const n = c.location && placeNode(c.location) != null ? placeNode(c.location) : nearest(rand(0, W), pick(CY)); c.x = nodes[n].x; c.y = nodes[n].y; c.dir = 'E'; c.st = 'idle'; c.wait = rand(0, 3); }
$('pDay').textContent = `Day ${world.day} · 1 coin`;
renderGarage(); hud();
let last = performance.now();
function loop(now) {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)) * speed; last = now;
  if (!paused && !RC) update(dt);
  render(); if (RC) drawRace(paused ? 0 : dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
