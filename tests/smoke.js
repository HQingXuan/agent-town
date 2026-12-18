// Runs the Car Town renderer headless with a stubbed DOM and canvas, plays three days and pokes the UI; fails on any runtime error.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const noop = () => {};
const ctx = () => new Proxy({}, {
  get: (o, k) => k in o ? o[k]
    : k === 'measureText' ? s => ({ width: String(s).length * 7 })
    : String(k).startsWith('create') ? () => ({ addColorStop: noop })
    : noop,
  set: (o, k, v) => { o[k] = v; return true; },
});
const made = [];
const el = () => {
  const e = { style: {}, classList: { add: noop, remove: noop }, dataset: {}, textContent: '', disabled: false, listeners: {},
    appendChild: noop, append: noop, addEventListener: (k, f) => { e.listeners[k] = f; }, getContext: ctx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 200 }), offsetWidth: 1 };
  made.push(e); return e;
};
const els = {};
global.document = { getElementById: id => els[id] || (els[id] = el()), createElement: el };
global.matchMedia = () => ({ matches: false });
global.addEventListener = noop;
const store = {};
global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
let frame = null, now = 0;
const timers = [];
global.requestAnimationFrame = f => { frame = f; };
global.setTimeout = f => timers.push(f);
global.performance = { now: () => now };
global.Image = class { set src(v) { queueMicrotask(() => this.onerror()); } };
global.fetch = async url => ({ json: async () => JSON.parse(readFileSync(fileURLToPath(url))) });

await import('../src/render.js');

const $ = id => document.getElementById(id);
const click = (x, y) => $('town').listeners.click({ clientX: x, clientY: y });
const headlines = new Set();
const save = () => JSON.parse(store['car-town-save-v1']).world;
for (let i = 0; i < 60 * 480; i++) {
  now += 1000 / 60;
  frame(now);
  if (i % 60 === 0 && $('cYes').onclick) $('cYes').onclick();                       // accept every card
  if (i === 60 * 10) { click(300, 40); assert.equal(save().garage.length, 3, 'the junkyard rescue added a car'); }
  if (i === 60 * 30) { // repair + upgrade
    const before = save().player.coins;
    made.filter(b => /^(🔧|⚙|🛞|🪶)/.test(b.textContent) && !b.disabled).reverse().forEach(b => b.onclick());
    assert(save().player.coins < before && save().garage.some(c => c.cond === 100 || Object.values(c.up).some(v => v > 0)), 'repair or upgrade went through');
  }
  if (i === 60 * 40) { made.find(b => b.textContent === '💼 Job' && !b.disabled).onclick(); click(24, 50); } // send a car to the diner
  if ($('raceClose').onclick && !$('raceClose').disabled && i % 120 === 0) $('raceClose').onclick();
  if (i % 600 === 0) while (timers.length) timers.shift()();
  headlines.add($('pHead').textContent);
}
for (const h of ['JAKE VS GEORGE AT THE STRIP', "METEOR HITS BIG GEORGE'S LIMO", 'WHO IS THE GHOST RACER?'])
  assert(headlines.has(h), `missing headline from events.json: ${h}`);
assert(headlines.size >= 12, `expected the story to move, saw ${headlines.size} headlines`);
assert(save().day >= 4, `new days keep coming after events.json ends (day ${save().day})`);
assert(save().gp && save().gp.day === 3, 'entered the Grand Prix on day 3');
assert([...headlines].some(h => /NEW GARAGE|NEW KID/.test(h)), 'the player raced');
console.log(`ok: 480s simulated, ${headlines.size} headlines, ${save().garage.length} cars, ${save().player.coins} coins`);
