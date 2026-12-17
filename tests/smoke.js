// Runs the renderer headless with stubbed DOM and canvas, playing state/events.json; fails on any runtime error.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const noop = () => {};
const ctx = () => new Proxy({}, {
  get: (o, k) => k in o ? o[k]
    : k === 'measureText' ? s => ({ width: String(s).length * 7 })
    : String(k).startsWith('create') ? () => ({ addColorStop: noop })
    : noop,
  set: (o, k, v) => { o[k] = v; return true; },
});
const el = () => ({
  style: {}, classList: { add: noop, remove: noop }, dataset: {}, textContent: '', innerHTML: '',
  appendChild: noop, insertAdjacentHTML: noop, addEventListener: noop, getContext: ctx,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 }), offsetWidth: 1,
});
const els = {};
const powers = ['flood', 'lightning', 'rumor', 'swap', 'aliens', 'stranger', 'meteor', 'dinosaur', 'tornado', 'frogs', 'party', 'zombies'].map(p => Object.assign(el(), { dataset: { p } }));
global.document = {
  getElementById: id => els[id] || (els[id] = el()),
  createElement: el,
  querySelectorAll: q => q.includes('data-p') ? powers : [],
  querySelector: q => powers.find(p => q.includes(p.dataset.p)) || el(),
};
global.matchMedia = () => ({ matches: false });
let frame = null, now = 0;
const timers = [];
global.requestAnimationFrame = f => { frame = f; };
global.setTimeout = f => timers.push(f);
global.performance = { now: () => now };
global.Image = class { set src(v) { this.width = 16; this.height = 32; queueMicrotask(() => this.onload()); } };
global.fetch = async url => ({ json: async () => JSON.parse(readFileSync(url)) });

await import('../src/render.js');

const headlines = new Set();
for (let i = 0; i < 60 * 400; i++) {
  now += 1000 / 60;
  frame(now);
  if (i === 60 * 20 || i === 60 * 120) powers.forEach(p => p.onclick());
  if (i === 60 * 33) document.getElementById("prYes").onclick();
  if (i % 600 === 0) while (timers.length) timers.shift()();
  headlines.add(document.getElementById("pHead").textContent);
}
assert(headlines.size >= 8, `expected the story to move, saw ${headlines.size} headlines`);
for (const h of ['BARTENDER LISA RUNS FOR MAYOR', 'ENGINEER FLIES OVER TOWN', 'LISA WINS! GEORGE DEMANDS RECOUNT', 'MAYOR UNVEILS STATUE OF SELF'])
  assert(headlines.has(h), `missing headline from events.json: ${h}`);
assert.equal(document.getElementById('pDay').textContent, 'Day 5', 'new days keep coming after events.json ends');
console.log(`ok: 400s simulated, ${headlines.size} headlines`);
