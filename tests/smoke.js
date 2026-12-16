// Runs demo/ai-town.html headless with stubbed DOM and canvas; fails on any runtime error.
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'demo', 'ai-town.html'), 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];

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
const powers = ['flood', 'lightning', 'rumor', 'swap', 'aliens', 'stranger'].map(p => Object.assign(el(), { dataset: { p } }));
global.document = {
  getElementById: id => els[id] || (els[id] = el()),
  createElement: el,
  querySelectorAll: () => powers,
  querySelector: q => powers.find(p => q.includes(p.dataset.p)) || el(),
};
global.matchMedia = () => ({ matches: false });
let frame = null, now = 0;
const timers = [];
global.requestAnimationFrame = f => { frame = f; };
global.setTimeout = f => timers.push(f);
global.performance = { now: () => now };

eval(script);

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
console.log(`ok: 400s simulated, ${headlines.size} headlines`);
