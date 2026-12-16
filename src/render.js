import { validate, apply } from './engine.js';
import { storyDay } from './storyteller.js';

const load = f => fetch(new URL(`../state/${f}`, import.meta.url), { cache: 'no-store' }).then(r => r.json());
const SAVE = 'agent-town-save';
const saved = (() => { try { return JSON.parse(globalThis.localStorage.getItem(SAVE)); } catch { return null; } })();
const [fileWorld, today] = await Promise.all([load('world.json'), load('events.json')]);
// Keep playing your own town, unless the server (Director) is further along.
const world = saved && saved.day >= fileWorld.day ? saved : fileWorld;
world.faith = world.faith ?? 50; world.pending = world.pending || [];
const firstDay = world.day;
let events = today.day === world.day ? validate(today.events, world) : storyDay(world);
if (today.day === world.day && events.length < today.events.length) console.warn(`engine dropped ${today.events.length - events.length} invalid events`);
const KEEP = ['id', 'name', 'role', 'mood', 'location', 'rel', 'body', 'hair', 'skin', 'acc', 'tag', 'work', 'home', 'goal', 'secret', 'lines'];
function save() {
  const citizens = world.citizens.map(c => Object.fromEntries(KEEP.filter(k => k in c).map(k => [k, c[k]])));
  try { globalThis.localStorage.setItem(SAVE, JSON.stringify({ ...world, citizens })); } catch { /* private mode or Node: play without saving */ }
}

const W = 320, H = 200, S = 3;
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
// Town text will come from an AI later, so never insert it as raw HTML.
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const cv = $('town'); cv.width = W * S; cv.height = H * S;
const ctx = cv.getContext('2d');
const low = document.createElement('canvas'); low.width = W; low.height = H;
const g = low.getContext('2d');
const bgc = document.createElement('canvas'); bgc.width = W; bgc.height = H;
const b = bgc.getContext('2d');

// ---------- map ----------
const ROAD_X = [48, 160, 264], ROAD_Y = [64, 136];
const WALK_X = [56, 168, 272];
const inV = x => ROAD_X.some(r => x >= r - 1 && x < r + 17);
const inH = y => ROAD_Y.some(r => y >= r - 1 && y < r + 17);

const B = [
  { id:'diner',  name:"Rosa's Diner",  x:4,   y:30, w:40, h:33, wall:'#ecd2a8', roof:'#c0392b', door:24 },
  { id:'hall',   name:'City Hall',     x:78,  y:14, w:70, h:49, wall:'#e3e7ee', roof:'#55678f', door:112, hall:true },
  { id:'news',   name:'Daily Byte',    x:180, y:26, w:44, h:37, wall:'#f4e7c5', roof:'#3f3f46', door:202 },
  { id:'bar',    name:'The Glitch',    x:228, y:34, w:32, h:29, wall:'#5a3f6b', roof:'#2d1f38', door:244 },
  { id:'church', name:'Church',        x:284, y:22, w:32, h:41, wall:'#f0ede4', roof:'#7a5c3e', door:300, steeple:true },
  { id:'apart',  name:'Apartments',    x:4,   y:88, w:40, h:46, wall:'#b9775a', roof:'#6b3e2e', door:24 },
  { id:'inc',    name:'Agents Inc.',   x:68,  y:90, w:52, h:45, wall:'#2b3040', roof:'#d97757', door:94, inc:true },
  { id:'lab',    name:"Ada's Lab",     x:124, y:98, w:34, h:37, wall:'#cfe9e4', roof:'#2a7f75', door:141 },
  { id:'house',  name:'House',         x:284, y:96, w:32, h:38, wall:'#a8c3e0', roof:'#3d5a80', door:300 },
];
const BB = Object.fromEntries(B.map(x => [x.id, x]));
const P = {
  diner:{x:24,y:70}, hall:{x:112,y:70}, news:{x:202,y:70}, bar:{x:244,y:70}, church:{x:300,y:70},
  apart:{x:24,y:142}, house:{x:300,y:142}, inc:{x:94,y:142}, lab:{x:141,y:142},
  park:{x:186,y:70,ix:186,iy:110}, market:{x:220,y:142,ix:220,iy:180},
};
const WIN = [];
const LAMPS = [[45,62],[66,62],[158,62],[178,62],[262,62],[282,62],[45,134],[178,134],[262,134],[282,154],[66,154],[158,154]];

function tree(x, y) {
  b.fillStyle = '#6b4a2b'; b.fillRect(x - 1, y - 3, 2, 3);
  b.fillStyle = '#2f7d3a'; b.fillRect(x - 4, y - 9, 9, 6); b.fillRect(x - 3, y - 11, 7, 9);
  b.fillStyle = '#3f9b4a'; b.fillRect(x - 3, y - 10, 4, 3); b.fillRect(x - 2, y - 11, 3, 1);
}
function building(d) {
  const { x, y, w, h } = d, rh = Math.min(12, (h * .33) | 0);
  b.fillStyle = 'rgba(0,0,0,.25)'; b.fillRect(x + 2, y + h, w, 2);
  b.fillStyle = d.wall; b.fillRect(x, y + rh, w, h - rh);
  b.fillStyle = d.roof; b.fillRect(x - 2, y, w + 4, rh);
  b.fillStyle = 'rgba(0,0,0,.14)'; for (let i = y + 3; i < y + rh - 1; i += 3) b.fillRect(x - 2, i, w + 4, 1);
  b.fillStyle = 'rgba(0,0,0,.3)'; b.fillRect(x - 2, y + rh - 1, w + 4, 1);
  if (d.hall) {
    b.fillStyle = '#c4cbd8'; for (let cx = x + 4; cx < x + w - 3; cx += 9) b.fillRect(cx, y + rh + 2, 3, h - rh - 3);
    b.fillStyle = '#9aa3b5'; b.fillRect(x, y + h - 2, w, 2);
    b.fillStyle = '#333'; b.fillRect(x + w / 2, y - 12, 1, 12);
    b.fillStyle = '#e74c3c'; b.fillRect(x + w / 2 + 1, y - 12, 7, 2); b.fillStyle = '#2e86de'; b.fillRect(x + w / 2 + 1, y - 10, 7, 2);
  }
  if (d.steeple) {
    b.fillStyle = d.wall; b.fillRect(x + 12, y - 10, 8, 10);
    b.fillStyle = d.roof; for (let i = 0; i < 5; i++) b.fillRect(x + 12 + i, y - 10 - i, 8 - i * 2, 1);
    b.fillStyle = '#d4af37'; b.fillRect(x + 15, y - 21, 2, 7); b.fillRect(x + 13, y - 19, 6, 2);
    b.fillStyle = '#e056fd'; b.fillRect(x + 14, y - 7, 4, 4); b.fillStyle = '#48dbfb'; b.fillRect(x + 15, y - 6, 2, 2);
  }
  if (d.inc) {
    b.fillStyle = '#d97757'; b.fillRect(x + 6, y + rh + 3, w - 12, 3);
    b.fillStyle = '#596075'; b.fillRect(x + 14, y + h - 14, 24, 14);
    b.fillStyle = '#6c748b'; for (let i = y + h - 13; i < y + h; i += 3) b.fillRect(x + 14, i, 24, 1);
  } else {
    b.fillStyle = '#4a2f1d'; b.fillRect(d.door - 3, y + h - 9, 6, 9);
    b.fillStyle = '#d4af37'; b.fillRect(d.door + 1, y + h - 5, 1, 1);
  }
  if (!d.hall) {
    for (let wy = y + rh + 4; wy + 5 < y + h - (d.inc ? 15 : 10); wy += 9)
      for (let wx = x + 4; wx + 5 < x + w - 2; wx += 9) {
        if (!d.inc && Math.abs(wx + 2 - d.door) < 6 && wy > y + h - 16) continue;
        b.fillStyle = '#2c3e50'; b.fillRect(wx - 1, wy - 1, 7, 7);
        b.fillStyle = '#9cc7e6'; b.fillRect(wx, wy, 5, 5);
        b.fillStyle = '#c9e2f3'; b.fillRect(wx, wy, 2, 2);
        WIN.push({ x: wx, y: wy, s: Math.random(), inc: !!d.inc });
      }
  } else {
    for (let wx = x + 8; wx < x + w - 6; wx += 9) { b.fillStyle = '#9cc7e6'; b.fillRect(wx, y + rh + 5, 3, 6); WIN.push({ x: wx, y: y + rh + 5, s: Math.random(), w: 3, h: 6 }); }
  }
}
function drawBG() {
  b.fillStyle = '#6db35a'; b.fillRect(0, 0, W, H);
  for (let i = 0; i < 1600; i++) { b.fillStyle = Math.random() < .5 ? '#62a851' : '#7cc266'; b.fillRect(rand(0, W) | 0, rand(0, H) | 0, 1, 1); }
  // park
  b.fillStyle = '#5ea54d'; b.fillRect(177, 81, 86, 54);
  for (let dy = -10; dy <= 10; dy++) for (let dx = -22; dx <= 22; dx++) {
    const e = (dx / 22) ** 2 + (dy / 10) ** 2;
    if (e <= 1) { b.fillStyle = e > .8 ? '#7fb8e8' : '#3f86d3'; b.fillRect(220 + dx, 108 + dy, 1, 1); }
  }
  b.fillStyle = '#4caf50'; b.fillRect(212, 104, 3, 2); b.fillRect(228, 111, 3, 2);
  b.fillStyle = '#d9c18f'; b.fillRect(185, 81, 3, 48); b.fillRect(185, 126, 30, 3);
  b.fillStyle = '#8b5a2b'; b.fillRect(192, 88, 8, 2); b.fillRect(193, 90, 1, 2); b.fillRect(198, 90, 1, 2);
  // fields + market + river
  b.fillStyle = '#7a5230'; for (const [x0, x1] of [[2, 46], [66, 158]]) for (let y = 158; y < 182; y += 4) b.fillRect(x0, y, x1 - x0, 2);
  b.fillStyle = '#9ccc65'; for (let i = 0; i < 160; i++) { const x = pick([rand(3, 45), rand(67, 157)]) | 0; b.fillRect(x, (158 + 4 * ((rand(0, 6)) | 0)), 1, 1); }
  const aw = ['#e74c3c', '#f1c40f', '#3498db'];
  [184, 206, 228].forEach((x, i) => { b.fillStyle = '#8b6b4a'; b.fillRect(x, 166, 18, 10); b.fillStyle = aw[i]; b.fillRect(x - 1, 160, 20, 6);
    b.fillStyle = '#fff'; for (let k = 0; k < 20; k += 4) b.fillRect(x - 1 + k, 160, 2, 6); b.fillStyle = pick(['#ff7675', '#fdcb6e', '#55efc4']); b.fillRect(x + 3, 168, 12, 2); });
  b.fillStyle = '#d8c58e'; b.fillRect(0, 184, W, 2);
  b.fillStyle = '#3d7fd1'; b.fillRect(0, 186, W, 14);
  b.fillStyle = '#6aa7ec'; for (let x = 0; x < W; x += 7) { b.fillRect(x, 190, 3, 1); b.fillRect(x + 3, 195, 3, 1); }
  // roads
  const road = '#575e6c';
  b.fillStyle = road; for (const ry of ROAD_Y) b.fillRect(0, ry, W, 16); for (const rx of ROAD_X) b.fillRect(rx, 0, 16, 184);
  b.fillStyle = '#9aa0ab'; for (const ry of ROAD_Y) { b.fillRect(0, ry - 1, W, 1); b.fillRect(0, ry + 16, W, 1); }
  for (const rx of ROAD_X) { b.fillRect(rx - 1, 0, 1, 184); b.fillRect(rx + 16, 0, 1, 184); }
  b.fillStyle = road; for (const rx of ROAD_X) for (const ry of ROAD_Y) b.fillRect(rx - 1, ry - 1, 18, 18);
  b.fillStyle = '#e8d36a';
  for (let x = 0; x < W; x += 8) if (!inV(x) && !inV(x + 4)) for (const ry of ROAD_Y) b.fillRect(x, ry + 7, 4, 1);
  for (const rx of ROAD_X) for (let y = 0; y < 184; y += 8) if (!inH(y) && !inH(y + 4)) b.fillRect(rx + 7, y, 1, 4);
  for (const rx of ROAD_X) { b.fillStyle = '#8b6b4a'; b.fillRect(rx, 184, 16, 16); b.fillStyle = '#6e5238'; for (let y = 185; y < 200; y += 3) b.fillRect(rx, y, 16, 1);
    b.fillStyle = '#4e3a28'; b.fillRect(rx - 1, 184, 1, 16); b.fillRect(rx + 16, 184, 1, 16); }
  // trees
  [[12,22],[36,20],[154,58],[192,22],[256,28],[300,92],[252,96],[258,130],[205,132],[240,132],[30,84],[150,90],[275,180],[300,180],[310,160]].forEach(([x, y]) => tree(x, y));
  // decorative house bottom-right
  building({ x:284, y:156, w:22, h:22, wall:'#e0c3a0', roof:'#8e5b3a', door:295 });
  B.forEach(building);
  for (const [x, y] of LAMPS) { b.fillStyle = '#2d2d33'; b.fillRect(x, y - 7, 1, 7); b.fillRect(x - 1, y - 8, 3, 1); }
}
drawBG();

// ---------- citizens ----------
const cits = [];
const C = {};
function addCitizen(p, x, y) {
  // Mutates p so the engine's world.citizens and the sprites stay one object.
  const c = Object.assign(p, { x, y, path: [], wait: rand(.5, 3), road: null, bubble: null, frame: 0, moving: false, alt: 0, locked: false });
  if (c.mood == null) c.mood = 70;
  cits.push(c); C[c.id] = c; renderPeople(); return c;
}
function nearestX(x) { return WALK_X.reduce((a, v) => Math.abs(v - x) < Math.abs(a - x) ? v : a); }
function pathTo(c, d) {
  const p = []; let cx = c.x, cy = c.y;
  if (c.road) { p.push({ x: c.road.x, y: c.road.y }); cx = c.road.x; cy = c.road.y; }
  if (cy !== d.y) { const vx = nearestX(cx); p.push({ x: vx, y: cy }, { x: vx, y: d.y }); }
  const tx = (d.jx != null ? d.x : d.x + rand(-6, 6)) | 0;
  p.push({ x: tx, y: d.y }); c.road = { x: tx, y: d.y };
  if (d.ix != null) p.push({ x: d.ix + rand(-6, 6), y: d.iy + rand(-4, 4) });
  else p.push({ x: tx, y: d.y + (d.dy != null ? d.dy : rand(-4, 5)) });
  return p;
}
function go(c, place) { c.path = pathTo(c, typeof place === 'string' ? P[place] : place); c.dest = place; }
function say(c, text, dur = 3.6) { if (c) c.bubble = { text, t: dur }; }
function hour() { return (7 + (t / DAY) * 24) % 24; }
function chooseDest(c) {
  const h = hour(); let o;
  if (h >= 23 || h < 6) o = [c.home, c.home, 'bar'];
  else if (h < 11) o = [c.work, c.work, 'diner', 'park'];
  else if (h < 14) o = ['diner', 'diner', c.work, 'park', 'market'];
  else if (h < 18) o = [c.work, 'park', 'market', 'hall', 'news'];
  else o = ['bar', 'bar', 'diner', 'park', c.home, 'church'];
  go(c, pick(o)); c.wait = rand(3, 7);
}

// ---------- state ----------
const DAY = 90;
let t = 0, speed = 1, paused = reduce, day = world.day;
let godStatue = world.inventions.includes('god-statue');
let particles = [], flood = null, fire = null, bolt = null, flash = 0, glitch = 0, ufo = null, rumorS = null, build = null, statue = world.inventions.includes('statue');
let selected = null, hover = null, prayerOn = null;
const clouds = [{ x: 20, y: 40, r: 26 }, { x: 170, y: 120, r: 34 }, { x: 290, y: 20, r: 22 }];

function burst(x, y, n, colors, sp = 40, life = 1, grav = 30, size = 1) {
  for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), v = rand(sp * .3, sp);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(life * .6, life), grav, c: pick(colors), s: size }); }
}

// ---------- newspaper + people panel ----------
const old = [];
function news(head, sub) {
  const ph = $('pHead');
  if (ph.textContent) { old.unshift(ph.textContent); if (old.length > 5) old.pop(); }
  ph.textContent = head; $('pSub').textContent = sub || '';
  ph.classList.remove('flash'); void ph.offsetWidth; ph.classList.add('flash');
  $('pOld').innerHTML = old.map(h => `<li>${esc(h)}</li>`).join('');
}
function renderPeople() {
  const box = $('people'); box.innerHTML = '';
  cits.forEach(c => {
    const d = document.createElement('div'); d.className = 'pc' + (selected === c ? ' sel' : ''); d.tabIndex = 0;
    const pc = document.createElement('canvas'); pc.width = 16; pc.height = 20; const x2 = pc.getContext('2d');
    person(x2, 8, 18, c, 0, false);
    d.appendChild(pc);
    d.insertAdjacentHTML('beforeend', `<div class="n">${esc(c.name)}</div><div class="mood"><i id="m-${esc(c.id)}"></i></div>`);
    d.onclick = d.onkeydown = e => { if (e.type === 'keydown' && e.key !== 'Enter') return; select(c); };
    box.appendChild(d);
  });
  updateMoods();
}
function updateMoods() {
  cits.forEach(c => { const el = $('m-' + c.id); if (!el) return; c.mood = Math.max(0, Math.min(100, c.mood));
    el.style.width = c.mood + '%'; el.style.background = c.mood > 60 ? '#3ecf8e' : c.mood > 30 ? '#f5a524' : '#e5484d'; });
}
function select(c) {
  selected = c; renderPeople();
  const place = c.dest ? (typeof c.dest === 'string' ? (BB[c.dest] ? BB[c.dest].name : c.dest) : 'somewhere') : 'nowhere';
  $('detail').innerHTML = `<h3>${esc(c.name)}</h3><div class="r">${esc(c.role)}</div>
    <div class="k">Goal</div><div>${esc(c.goal)}</div>
    <div class="k">Mood</div><div>${c.mood > 60 ? '😊 Happy' : c.mood > 30 ? '😐 Uneasy' : '😡 Furious'} (${c.mood | 0}/100)</div>
    <div class="k">Heading to</div><div>${esc(place)}</div>
    <div class="k">Secret · click to reveal</div><div class="secret" id="sec">${esc(c.secret[0].toUpperCase() + c.secret.slice(1))}</div>`;
  $('sec').onclick = e => e.target.classList.add('open');
}

// ---------- god powers ----------
const humans = () => cits.filter(c => c.id !== 'zorp' && c.id !== 'stranger');
const POW = {
  flood() {
    if (flood) return; flood = { level: H, phase: 'rise', t: 0 };
    news('FLASH FLOOD SWALLOWS SOUTH SIDE', 'Residents flee to the church. Father Lou: "I asked for more people, not this."');
    say(C.lou, 'Everyone inside! Free pie!');
  },
  lightning(target) {
    const tg = target || pick(B.filter(x => x.id !== 'church'));
    flash = 1; fire = { b: tg, t: 9 };
    bolt = { x: tg.x + tg.w / 2, y: tg.y + 4, t: .45, pts: Array.from({ length: 7 }, (_, i) => rand(-10, 10)) };
    const owner = cits.find(c => c.work === tg.id);
    if (owner) { owner.mood -= 30; say(owner, `My ${tg.name}!!`); }
    cits.filter(c => c !== owner && !c.locked).slice(0, 3).forEach(c => { go(c, tg.id); say(c, pick(['FIRE!!', 'Call someone!', 'Not again!'])); });
    news(`LIGHTNING STRIKES ${tg.name.toUpperCase()}`, 'Pip, at the scene: "Finally, a story."');
  },
  rumor(subject, chain) {
    if (rumorS) return;
    const s = subject || pick(humans());
    chain = chain || humans().filter(c => c !== s).sort(() => Math.random() - .5).slice(0, 4);
    rumorS = { s, chain, i: 0, x: chain[0].x, y: chain[0].y - 8 };
    say(chain[0], `Psst… ${s.name} ${s.secret}!`);
  },
  swap() {
    const [a, c] = humans().sort(() => Math.random() - .5);
    for (const k of ['name', 'role', 'goal', 'secret', 'lines', 'work', 'tag']) [a[k], c[k]] = [c[k], a[k]];
    burst(a.x, a.y - 8, 24, ['#f7d6ff', '#c56cf0', '#fff'], 30, 1.2, 0); burst(c.x, c.y - 8, 24, ['#f7d6ff', '#c56cf0', '#fff'], 30, 1.2, 0);
    say(a, 'Why am I in THIS body?!'); say(c, 'These are not my hands.');
    news(`${a.name.toUpperCase()} AND ${c.name.toUpperCase()} SWAP MINDS`, 'Both deny it. Both are lying. Both are confused.');
    renderPeople(); if (selected) select(selected);
  },
  aliens() {
    if (ufo || C.zorp) return; ufo = { x: -24, y: 30, phase: 'in', t: 0 };
    news('UFO SPOTTED OVER AI TOWN', 'Dr. Ada: "I told you so." Gus: "Can it vote?"');
    say(C.ada, 'I KNEW IT!');
  },
  stranger() {
    if (C.stranger) return;
    const s = addCitizen({ id:'stranger', name:'???', role:'Unknown', body:'#1b1b24', hair:'#1b1b24', skin:'#6b6b78', acc:'hood', work:'bar', home:'bar', tag:'#555',
      goal:'Unknown', secret:'was sent here by you', lines:['I\'ve seen how this ends.', 'Don\'t trust the mayor.', 'Who sent me? You did.'] }, -6, 142);
    go(s, 'bar'); say(s, '…');
    news('MYSTERIOUS STRANGER ARRIVES', 'Wears a hood. Pays in old coins. Asks about the mayor.');
  },
  glitch() { glitch = 1.3; },
};
// Miracles cost faith; answering prayers earns it back.
const COST = { flood: 15, lightning: 10, rumor: 5, swap: 10, aliens: 20, stranger: 10 };
document.querySelectorAll('[data-p]').forEach(btn => btn.onclick = () => {
  const p = btn.dataset.p; if (world.faith < COST[p]) return;
  world.pending.push({ power: p }); play({ type: 'faith', delta: -COST[p] }); POW[p]();
});
function syncButtons() {
  const busy = { flood: !!flood, aliens: !!(ufo || C.zorp), stranger: !!C.stranger, rumor: !!rumorS };
  document.querySelectorAll('[data-p]').forEach(b => { b.disabled = busy[b.dataset.p] || world.faith < COST[b.dataset.p]; });
}

// ---------- prayers ----------
function prayer(c, text, yes, no) {
  if (prayerOn || !c) return;
  prayerOn = { yes, no, t: 14 };
  $('prFrom').textContent = `🙏 ${c.name} prays to you`; $('prTxt').textContent = `"${text}"`;
  $('prayer').classList.add('show'); say(c, '🙏 …', 3);
}
function endPrayer(granted) {
  if (!prayerOn) return; const p = prayerOn; prayerOn = null; $('prayer').classList.remove('show');
  (granted ? p.yes : p.no)(); syncButtons();
}
$('prYes').onclick = () => endPrayer(true); $('prNo').onclick = () => endPrayer(false);

// ---------- Codex build overlay ----------
// shortcut: known inventions get canned code and an effect; real modules arrive in M4.
const CODE = {
  jetpack: ['function ignite(dex) {', '  dex.fuel = 100;', '  thrust(dex, UP * 9.8);', '}', 'if (!mayor.permit) warn("lol");', 'tests: 12 passed ✓'],
  'pie-cannon': ['class PieCannon {', '  fire(target) { aim(target, "face"); }', '}', 'cannon.load(rosa.pies);', 'tests: 7 passed ✓'],
  teleporter: ['function teleport(who, to) {', '  who.atoms.scatter();', '  who.atoms.gather(to); // usually', '}', 'tests: 3 passed, 1 "fine" ✓'],
  'weather-machine': ['weather.set("rain", 0.2);', 'weather.set("rain", 1.0); // oops', 'button.rain.stuck = true;', 'tests: skipped (raining)'],
  'truth-serum': ['const serum = mix(honesty, pie);', 'clawd.drink(serum);', 'clawd.say(clawd.secret);', 'tests: 1 passed, 1 regret'],
  'god-statue': ['const god = imagine();', 'god.hat = "top";', 'statue.of(god).place(park);', 'tests: faith passed ✓'],
  statue: ['const statue = new Statue(mayor);', 'statue.size = "HUGE";', 'statue.material = "gold-ish";', 'place(statue, cityHall.lawn);', 'tests: 4 passed ✓'],
};
const BUILT = {
  jetpack: c => { c.flying = { t: 0 }; say(c, 'WHEEEEE!', 4); },
  statue: () => { statue = true; burst(70, 50, 30, ['#ffd54f', '#fff'], 30, 1, 10); },
  'pie-cannon': () => {
    for (let i = 0; i < 8; i++) setTimeout(() => burst(rand(20, 300), rand(20, 130), 25, ['#f6c177', '#e8a85d', '#fff3d6', '#c0392b'], 50, 1.4, 60, 2), i * 250);
    cits.slice(0, 4).forEach(x => say(x, pick(['PIE!!', 'My hair!', 'Delicious violence.'])));
  },
  teleporter: c => {
    burst(c.x, c.y - 6, 30, ['#a29bfe', '#fff'], 40, 1, 0);
    const p = P[pick(Object.keys(P))]; Object.assign(c, { x: p.x, y: p.y, road: null, path: [], wait: 3 });
    burst(c.x, c.y - 6, 30, ['#a29bfe', '#fff'], 40, 1, 0); say(c, 'Wrong place. Science!');
  },
  'weather-machine': () => POW.flood(),
  'truth-serum': c => { say(c, 'I have to say something…'); POW.rumor(c); },
  'god-statue': () => { godStatue = true; burst(250, 116, 40, ['#ffd54f', '#fff'], 40, 1.2, 10); },
};
function startBuild(e) {
  const c = C[e.who];
  build = { code: CODE[e.id] || [`// ${e.spec}`, 'tests: passed ✓'], done: () => BUILT[e.id] && BUILT[e.id](c), p: 0, shown: 0 };
  $('bdTitle').textContent = `⚙ Codex is building ${e.id}.js`; $('bdCode').textContent = ''; $('build').classList.add('show');
}

// ---------- event player ----------
function elected(w) {
  for (let i = 0; i < 6; i++) setTimeout(() => burst(rand(80, 150), rand(4, 30), 40, ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#fff'], 45, 1.4, 25), i * 350);
  cits.forEach(c => { if (c.acc === 'tophat') c.acc = ''; }); w.acc = 'tophat';
}
const target = e => C[e.target] || BB[e.target];
function play(e) {
  apply(world, e);
  const c = C[e.who];
  switch (e.type) {
    case 'say': say(c, e.text); break;
    case 'move': if (!c.flying) { go(c, e.to); c.wait = 10; } break; // linger so crowds hold together
    case 'rumor': POW.rumor(C[e.about], e.chain.map(id => C[id])); break;
    case 'power': POW[e.name](target(e)); break;
    case 'prayer': prayer(c, e.text, () => { answered(c, true); POW[e.grant](target(e)); }, () => { answered(c, false); if (e.no) say(c, e.no); }); break;
    case 'invent': startBuild(e); break;
    case 'headline': news(e.head, e.sub); break;
    case 'elect': elected(c); break;
  }
  if (e.type !== 'say' && e.type !== 'headline') { renderPeople(); syncButtons(); if (selected) select(selected); }
}
let evI = 0;
function answered(c, granted) {
  world.pending.push({ prayer: true, who: c.id, granted });
  play({ type: 'faith', delta: granted ? 10 : -6 }); play({ type: 'mood', who: c.id, delta: granted ? 15 : -10 });
}
// Tomorrow: the Director's day if the server has one, else the storyteller writes it from what happened today.
function newDay() {
  world.day++; evI = 0;
  events = storyDay(world); world.pending = []; save();
  load('events.json').then(d => { if (d.day === world.day && evI === 0) events = validate(d.events, world); }).catch(() => {});
}

// ---------- update ----------
function update(dt) {
  t += dt;
  if (t >= (world.day - firstDay + 1) * DAY) newDay();
  if (world.day !== day) { day = world.day; $('pDay').textContent = 'Day ' + day; }
  const dayT = t - (world.day - firstDay) * DAY;
  while (evI < events.length && dayT >= events[evI].at * DAY) play(events[evI++]);

  for (const c of cits) {
    if (c.bubble && (c.bubble.t -= dt) <= 0) c.bubble = null;
    if (c.flying) { fly(c, dt); continue; }
    if (c.path.length) {
      const p = c.path[0], dx = p.x - c.x, dy = p.y - c.y, dist = Math.hypot(dx, dy), sp = (c.panic ? 44 : 22) * dt;
      if (dist <= sp) { c.x = p.x; c.y = p.y; c.path.shift(); } else { c.x += dx / dist * sp; c.y += dy / dist * sp; }
      c.moving = true; c.frame = Math.floor(t * 7) % 2;
    } else {
      c.moving = false;
      if (!c.locked && (c.wait -= dt) <= 0) { c.panic = false; chooseDest(c); }
    }
  }
  // idle chatter
  if (Math.random() < dt * .55) { const c = pick(cits.filter(x => !x.bubble)); if (c) say(c, pick(c.lines)); }

  // flood
  if (flood) {
    flood.t += dt;
    if (flood.phase === 'rise') { flood.level -= 14 * dt; if (flood.level <= 126) { flood.phase = 'hold'; flood.t = 0; } }
    else if (flood.phase === 'hold') { if (flood.t > 7) flood.phase = 'fall'; }
    else { flood.level += 16 * dt; if (flood.level >= H) { flood = null; syncButtons(); } }
    if (flood) for (const c of cits) if (!c.panic && !c.flying && c.y > flood.level - 6) {
      c.panic = true; c.mood -= 15; say(c, pick(['HELP!', 'My shoes!!', 'Not the pies!', 'SWIM!']), 2.5); go(c, 'church'); c.wait = 6;
    }
  }
  if (fire) { fire.t -= dt; const f = fire.b;
    for (let i = 0; i < 3; i++) particles.push({ x: rand(f.x, f.x + f.w), y: f.y + rand(0, 8), vx: rand(-4, 4), vy: rand(-30, -14), life: rand(.4, .9), grav: 0, c: pick(['#ff5a1f', '#ffb01f', '#ffe066']), s: 2 });
    if (Math.random() < .3) particles.push({ x: rand(f.x, f.x + f.w), y: f.y, vx: rand(-3, 3), vy: -12, life: 2, grav: 0, c: 'rgba(70,70,70,.5)', s: 3 });
    if (fire.t <= 0) fire = null; }
  if (bolt && (bolt.t -= dt) <= 0) bolt = null;
  flash = Math.max(0, flash - dt * 2.5); glitch = Math.max(0, glitch - dt);

  if (ufo) {
    ufo.t += dt;
    if (ufo.phase === 'in') { ufo.x += (190 - ufo.x) * dt * 1.3; ufo.y = 30 + Math.sin(t * 3) * 2 + (ufo.x / 190) * 20; if (Math.abs(ufo.x - 190) < 1) { ufo.phase = 'beam'; ufo.t = 0; } }
    else if (ufo.phase === 'beam') {
      if (ufo.t > 2.2 && !C.zorp) {
        const z = addCitizen({ id:'zorp', name:'Zorp', role:'Visitor', body:'#6ab04c', hair:'#6ab04c', skin:'#badc58', acc:'antenna', work:'park', home:'park', tag:'#4a8a2c',
          goal:'Find "the manager"', secret:'is here to buy the town', lines:['Take me to your prompt.', 'Your planet has 8 people?', 'I come in peace. And for pie.'] }, 190, 110);
        z.road = { x: 186, y: 70 }; burst(190, 104, 30, ['#c7ecee', '#7bed9f', '#fff'], 30, 1, 0);
        say(z, 'Take me to your manager.'); news('ALIEN LANDS IN PARK', 'Says its name is Zorp. Asks for "the manager". Gus volunteers.');
        say(C.gus, 'I\'m the manager!');
      }
      if (ufo.t > 3.6) ufo.phase = 'out';
    } else { ufo.x += 90 * dt; ufo.y -= 30 * dt; if (ufo.x > W + 30) { ufo = null; syncButtons(); } }
  }
  if (rumorS) {
    const r = rumorS, tgt = r.chain[r.i];
    const tx = tgt.x, ty = tgt.y - 8 - tgt.alt, dx = tx - r.x, dy = ty - r.y, dist = Math.hypot(dx, dy);
    if (dist < 3) {
      r.s.mood -= 12;
      if (++r.i >= r.chain.length) { say(r.s, 'WHO TOLD?!', 4); r.s.mood -= 10;
        news(`RUMOR: ${r.s.name.toUpperCase()} ${r.s.secret.toUpperCase()}`, 'Everyone heard it from "a friend". Nobody will say who.'); rumorS = null; syncButtons(); }
      else say(r.chain[r.i], pick([`Did you hear? ${r.s.name} ${r.s.secret}!`, `Don't tell anyone, but ${r.s.name} ${r.s.secret}.`, `${r.s.name}?! No way!`]));
    } else { const sp = 70 * dt; r.x += dx / dist * Math.min(sp, dist); r.y += dy / dist * Math.min(sp, dist); }
    if (rumorS) particles.push({ x: r.x, y: r.y, vx: rand(-6, 6), vy: rand(-6, 6), life: .5, grav: 0, c: pick(['#c56cf0', '#e0a3ff']), s: 1 });
  }
  if (build) {
    build.p += dt / 6;
    const want = Math.floor(build.p * build.code.length);
    if (want > build.shown && build.shown < build.code.length) { build.shown++; $('bdCode').textContent = build.code.slice(Math.max(0, build.shown - 5), build.shown).join('\n'); }
    $('bdBar').style.width = Math.min(100, build.p * 100) + '%'; $('bdPct').textContent = Math.min(100, build.p * 100 | 0) + '%';
    if (Math.random() < .5) particles.push({ x: 94 + rand(-12, 12), y: 120, vx: rand(-20, 20), vy: rand(-30, -10), life: .5, grav: 40, c: pick(['#7fe3c4', '#10a37f', '#fff']), s: 1 });
    if (build.p >= 1) { const done = build.done; build = null; setTimeout(() => $('build').classList.remove('show'), 700); done(); }
  }
  if (prayerOn && (prayerOn.t -= dt) <= 0) endPrayer(false);
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; p.life -= dt; }
  particles = particles.filter(p => p.life > 0);
  for (const cl of clouds) { cl.x += 5 * dt; if (cl.x - cl.r > W) cl.x = -cl.r; }
}
function fly(c, dt) {
  const f = c.flying; f.t += dt; c.moving = false;
  let tx, ty;
  if (f.t < 12) { tx = 160 + 120 * Math.sin(f.t * .55); ty = 105 + 45 * Math.sin(f.t * 1.1); c.alt = Math.min(16, c.alt + dt * 20); }
  else { tx = 94; ty = 142; c.alt = Math.max(0, c.alt - dt * 10); }
  c.x += (tx - c.x) * Math.min(1, dt * 2.2); c.y += (ty - c.y) * Math.min(1, dt * 2.2);
  particles.push({ x: c.x + rand(-1, 1), y: c.y - c.alt - 2, vx: rand(-5, 5), vy: rand(15, 30), life: .35, grav: 0, c: pick(['#ff7b00', '#ffd000', '#ff3d00']), s: 1 });
  if (f.t >= 12 && c.alt <= 0) { c.flying = null; c.x = 94; c.y = 142; c.road = null; c.path = []; c.wait = 2; say(c, 'Nailed the landing.'); }
}

// ---------- drawing ----------
function person(c2, x, y, p, frame, moving) {
  x = Math.round(x); y = Math.round(y);
  const l = moving && frame ? 2 : 3, r = moving && !frame ? 2 : 3;
  c2.fillStyle = '#2f3542'; c2.fillRect(x - 2, y - l, 2, l); c2.fillRect(x + 1, y - r, 2, r);
  c2.fillStyle = p.body; if (p.acc === 'hood') c2.fillRect(x - 3, y - 10, 7, 8); else c2.fillRect(x - 3, y - 8, 7, 5);
  c2.fillStyle = p.skin; c2.fillRect(x - 4, y - 8 + (moving && frame ? 1 : 0), 1, 3); c2.fillRect(x + 4, y - 8 + (moving && !frame ? 1 : 0), 1, 3);
  if (p.acc === 'apron') { c2.fillStyle = '#fff'; c2.fillRect(x - 2, y - 7, 5, 4); }
  if (p.acc === 'coat') { c2.fillStyle = '#bdc3c7'; c2.fillRect(x, y - 8, 1, 5); c2.fillStyle = '#3498db'; c2.fillRect(x - 2, y - 7, 1, 1); }
  if (p.acc === 'tie') { c2.fillStyle = '#1a1a2e'; c2.fillRect(x, y - 8, 1, 4); }
  if (p.acc === 'collar') { c2.fillStyle = '#fff'; c2.fillRect(x, y - 8, 1, 1); }
  if (p.acc === 'press') { c2.fillStyle = '#fff'; c2.fillRect(x - 5, y - 14, 3, 2); }
  c2.fillStyle = p.skin; c2.fillRect(x - 2, y - 12, 5, 4);
  c2.fillStyle = p.hair; c2.fillRect(x - 2, y - 13, 5, 2);
  c2.fillStyle = '#1b1b1b';
  if (p.acc === 'antenna') { c2.fillRect(x - 2, y - 11, 2, 1); c2.fillRect(x + 1, y - 11, 2, 1); c2.fillStyle = p.skin; c2.fillRect(x, y - 16, 1, 3); c2.fillStyle = '#ff4757'; c2.fillRect(x, y - 17, 1, 1); }
  else { c2.fillRect(x - 1, y - 11, 1, 1); c2.fillRect(x + 1, y - 11, 1, 1); }
  if (p.acc === 'hood') { c2.fillStyle = p.body; c2.fillRect(x - 3, y - 14, 7, 3); c2.fillRect(x - 3, y - 12, 1, 4); c2.fillRect(x + 3, y - 12, 1, 4);
    c2.fillStyle = '#ff2e2e'; c2.fillRect(x - 1, y - 11, 1, 1); c2.fillRect(x + 1, y - 11, 1, 1); }
  if (p.acc === 'tophat') { c2.fillStyle = '#111'; c2.fillRect(x - 3, y - 14, 7, 1); c2.fillRect(x - 2, y - 18, 5, 4); c2.fillStyle = '#c0392b'; c2.fillRect(x - 2, y - 15, 5, 1); }
}
function darkness() {
  const h = hour();
  if (h >= 7 && h < 18) return 0;
  if (h >= 18 && h < 21) return (h - 18) / 3 * .6;
  if (h >= 21 || h < 5) return .6;
  return (7 - h) / 2 * .6;
}
function rr(c2, x, y, w, h, r) { c2.beginPath(); c2.moveTo(x + r, y); c2.arcTo(x + w, y, x + w, y + h, r); c2.arcTo(x + w, y + h, x, y + h, r); c2.arcTo(x, y + h, x, y, r); c2.arcTo(x, y, x + w, y, r); c2.closePath(); }
function wrap(text, max) {
  const out = []; let line = '';
  for (const w of text.split(' ')) { const tst = line ? line + ' ' + w : w; if (ctx.measureText(tst).width > max && line) { out.push(line); line = w; } else line = tst; }
  if (line) out.push(line); return out;
}
function bubble(c) {
  ctx.font = '600 13px system-ui, -apple-system, sans-serif';
  const lines = wrap(c.bubble.text, 170);
  const w = Math.max(...lines.map(l => ctx.measureText(l).width), ctx.measureText(c.name).width * .85) + 18, h = lines.length * 16 + 24;
  const ax = c.x * S, ay = (c.y - 17 - c.alt - (c.acc === 'tophat' ? 4 : 0)) * S;
  let x = Math.max(4, Math.min(cv.width - w - 4, ax - w / 2)), y = Math.max(4, ay - h - 8);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, x + 2, y + 3, w, h, 10); ctx.fill();
  ctx.fillStyle = '#fffdf6'; rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.beginPath(); ctx.moveTo(Math.max(x + 10, Math.min(x + w - 10, ax)) - 6, y + h - 1); ctx.lineTo(ax, y + h + 8); ctx.lineTo(Math.max(x + 10, Math.min(x + w - 10, ax)) + 6, y + h - 1); ctx.fill();
  ctx.fillStyle = c.tag || c.body; ctx.font = '800 11px system-ui, sans-serif'; ctx.fillText(c.name.toUpperCase(), x + 9, y + 15);
  ctx.fillStyle = '#1d1d24'; ctx.font = '600 13px system-ui, -apple-system, sans-serif';
  lines.forEach((l, i) => ctx.fillText(l, x + 9, y + 31 + i * 16));
}
function render() {
  g.drawImage(bgc, 0, 0);
  if (godStatue) { g.fillStyle = '#8d8d8d'; g.fillRect(244, 124, 13, 4); g.fillStyle = 'rgba(255,240,150,.5)'; g.fillRect(246, 100, 9, 2);
    person(g, 250, 124, { body:'#fff4c2', skin:'#ffe7a0', hair:'#fff4c2', acc:'tophat' }, 0, false); }
  if (statue) { g.fillStyle = '#8d8d8d'; g.fillRect(66, 57, 8, 4); person(g, 70, 57, { body:'#e1b12c', skin:'#fbc531', hair:'#e1b12c', acc:'tophat' }, 0, false); }
  if (fire) { const f = fire.b; g.fillStyle = 'rgba(255,90,0,.25)'; g.fillRect(f.x - 2, f.y, f.w + 4, f.h); }
  if (C.clawd && WIN.length) for (const w of WIN) if (w.inc && Math.sin(t * 6 + w.s * 20) > .3) { g.fillStyle = '#7fe3c4'; g.fillRect(w.x + 1, w.y + 3, 1, 1); g.fillRect(w.x + 3, w.y + 1, 1, 1); }
  if (darkness() === 0) for (const cl of clouds) { g.fillStyle = 'rgba(20,30,40,.08)'; g.beginPath(); g.ellipse(cl.x, cl.y, cl.r, cl.r * .5, 0, 0, 7); g.fill(); }
  if (flood) {
    g.fillStyle = 'rgba(46,112,206,.72)'; g.fillRect(0, flood.level, W, H - flood.level);
    g.fillStyle = 'rgba(190,225,255,.8)'; for (let x = 0; x < W; x += 6) g.fillRect(x, flood.level + Math.round(Math.sin(x * .3 + t * 4) * 1.5), 3, 1);
  }
  const order = [...cits].sort((a, c) => a.y - c.y);
  for (const c of order) {
    if (c.alt > 0) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(Math.round(c.x) - 3, Math.round(c.y), 7, 1); }
    person(g, c.x, c.y - c.alt, c, c.frame, c.moving);
  }
  if (ufo) {
    if (ufo.phase === 'beam') { g.fillStyle = 'rgba(180,255,220,.28)'; g.beginPath(); g.moveTo(ufo.x - 4, ufo.y + 3); g.lineTo(ufo.x + 4, ufo.y + 3); g.lineTo(ufo.x + 14, 116); g.lineTo(ufo.x - 14, 116); g.fill(); }
    g.fillStyle = '#a4b0be'; g.fillRect(ufo.x - 10, ufo.y, 21, 3); g.fillStyle = '#747d8c'; g.fillRect(ufo.x - 7, ufo.y + 3, 15, 2);
    g.fillStyle = '#7bed9f'; g.fillRect(ufo.x - 4, ufo.y - 4, 9, 4);
    for (let i = 0; i < 4; i++) { g.fillStyle = Math.sin(t * 10 + i) > 0 ? '#feca57' : '#ff6b6b'; g.fillRect(ufo.x - 8 + i * 5, ufo.y + 1, 1, 1); }
  }
  for (const p of particles) { g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
  const dk = darkness();
  if (dk > 0) {
    g.fillStyle = `rgba(12,16,52,${dk})`; g.fillRect(0, 0, W, H);
    for (const w of WIN) if (w.s > .25) { g.fillStyle = w.s > .85 && Math.sin(t * 3 + w.s * 9) > .7 ? '#ffd27a' : '#ffe08a'; g.fillRect(w.x, w.y, w.w || 5, w.h || 5); }
    for (const [x, y] of LAMPS) { g.fillStyle = '#fff2b0'; g.fillRect(x - 1, y - 8, 3, 1); }
    if (Math.sin(t * 8) > -.6) { g.fillStyle = '#ff4fd8'; g.fillRect(232, 46, 24, 1); }
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(low, 0, 0, W * S, H * S);

  if (dk > 0) {
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y] of LAMPS) { const gr = ctx.createRadialGradient(x * S, (y - 8) * S, 2, x * S, (y - 8) * S, 46);
      gr.addColorStop(0, `rgba(255,220,140,${dk * .55})`); gr.addColorStop(1, 'rgba(255,220,140,0)'); ctx.fillStyle = gr; ctx.fillRect(x * S - 46, (y - 8) * S - 46, 92, 92); }
    if (fire) { const f = fire.b, cx = (f.x + f.w / 2) * S, cy = (f.y + 8) * S; const gr = ctx.createRadialGradient(cx, cy, 4, cx, cy, 120);
      gr.addColorStop(0, 'rgba(255,120,30,.5)'); gr.addColorStop(1, 'rgba(255,120,30,0)'); ctx.fillStyle = gr; ctx.fillRect(cx - 120, cy - 120, 240, 240); }
    ctx.globalCompositeOperation = 'source-over';
  }
  // building labels
  ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const d of B) { const x = (d.x + d.w / 2) * S, y = (d.y + 8) * S; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(d.name.toUpperCase(), x, y); ctx.fillStyle = '#fff'; ctx.fillText(d.name.toUpperCase(), x, y); }
  // name tags
  ctx.font = '700 10px system-ui, sans-serif';
  for (const c of order) if (!c.bubble) { const x = c.x * S, y = (c.y + 5) * S; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.lineWidth = 3; ctx.strokeText(c.name, x, y); ctx.fillStyle = '#fff'; ctx.fillText(c.name, x, y); }
  ctx.textAlign = 'left';
  // selection
  for (const c of [hover, selected]) if (c) { ctx.strokeStyle = c === selected ? '#ffcc4d' : 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(c.x * S, (c.y + 1) * S, 16, 6, 0, 0, 7); ctx.stroke(); }
  if (rumorS) { const gr = ctx.createRadialGradient(rumorS.x * S, rumorS.y * S, 1, rumorS.x * S, rumorS.y * S, 18); gr.addColorStop(0, 'rgba(230,160,255,.95)'); gr.addColorStop(1, 'rgba(197,108,240,0)'); ctx.fillStyle = gr; ctx.fillRect(rumorS.x * S - 18, rumorS.y * S - 18, 36, 36); }
  for (const c of order) if (c.bubble) bubble(c);
  if (bolt) { ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 4; ctx.shadowColor = '#b3e5ff'; ctx.shadowBlur = 20; ctx.beginPath(); ctx.moveTo(bolt.x * S, 0);
    bolt.pts.forEach((o, i) => ctx.lineTo((bolt.x + o) * S, (bolt.y * (i + 1) / 8) * S)); ctx.lineTo(bolt.x * S, bolt.y * S); ctx.stroke(); ctx.shadowBlur = 0; }
  if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * .7})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  if (glitch > 0) {
    for (let i = 0; i < 9; i++) { const y = rand(0, cv.height) | 0, h = rand(6, 40) | 0; ctx.drawImage(cv, 0, y, cv.width, h, rand(-30, 30), y, cv.width, h); }
    ctx.fillStyle = `rgba(255,0,180,${glitch * .12})`; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = `rgba(0,255,230,${glitch * .5})`; for (let i = 0; i < 6; i++) ctx.fillRect(0, rand(0, cv.height), cv.width, 2);
  }
  // HUD
  const h = hour(), hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 10) * 10;
  const hud = `DAY ${day}  ·  ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}  ${dk > .3 ? '🌙' : '☀️'}  ·  🙏 FAITH ${world.faith | 0}${paused ? '  ·  PAUSED' : ''}`;
  ctx.font = '800 14px system-ui, sans-serif'; const hw = ctx.measureText(hud).width + 24;
  ctx.fillStyle = 'rgba(10,12,20,.72)'; rr(ctx, 12, 12, hw, 30, 15); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(hud, 24, 32);
}

// ---------- input + loop ----------
function citizenAt(e) {
  const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  let best = null, bd = 9; for (const c of cits) { const d = Math.hypot(c.x - x, c.y - c.alt - 6 - y); if (d < bd) { bd = d; best = c; } } return best;
}
cv.addEventListener('mousemove', e => { hover = citizenAt(e); cv.style.cursor = hover ? 'pointer' : 'default'; });
cv.addEventListener('mouseleave', () => hover = null);
cv.addEventListener('click', e => { const c = citizenAt(e); if (c) select(c); });
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '▶ Play' : '⏸ Pause'; };
$('speed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; $('speed').textContent = `⏩ ${speed}×`; };
if (paused) $('pause').textContent = '▶ Play';
$('reset').onclick = () => { try { globalThis.localStorage.removeItem(SAVE); } catch {} location.reload(); };
syncButtons();
$('pDay').textContent = 'Day ' + day;

world.citizens.forEach(p => { const pl = P[p.work]; addCitizen(p, pl.x + rand(-6, 6) | 0, pl.y); });
let last = performance.now(), moodTick = 0;
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000) * speed; last = now;
  if (!paused) { update(dt); if ((moodTick += dt) > .5) { moodTick = 0; updateMoods(); } }
  render(); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
