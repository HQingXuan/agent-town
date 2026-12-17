import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, cpSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validate, apply } from '../src/engine.js';
import { storyDay, ARCS } from '../src/storyteller.js';
import { run, parseEvents } from '../src/director.js';

const stateDir = new URL('../state/', import.meta.url).pathname;
const world = () => JSON.parse(readFileSync(stateDir + 'world.json'));

test('storyteller writes 100 valid, eventful days in a row', () => {
  const w = world();
  for (let d = 2; d <= 101; d++) {
    w.day = d;
    w.pending = d % 2 ? [{ chaos: 'meteor' }, { declined: 'challenge', who: 'mina' }] : [];
    const ev = storyDay(w);
    assert.ok(ev.length >= 15 && ev.length <= 60, `day ${d}: ${ev.length} events`);
    assert.equal(validate(ev, w).length, ev.length);
    assert.ok(ev.filter(e => e.type === 'headline').length >= 2, `day ${d} needs news`);
    assert.ok(ev.some(e => e.type === 'race'), `day ${d} needs a race`);
    const cards = ev.filter(e => ['challenge', 'offer', 'sponsor'].includes(e.type));
    assert.ok(cards.length <= 2 && cards.every((c, i) => i === 0 || c.at - cards[i - 1].at >= 0.2), `day ${d} cards`);
    assert.ok(ev.filter(e => e.type === 'chaos').length <= 1);
    if (d % 3 === 0) assert.ok(ev.some(e => e.type === 'grandprix'), `day ${d} is Grand Prix day`);
    ev.forEach(e => apply(w, e));
  }
  assert.ok(w.inventions.includes('thunder-x'), 'the Thunder X gets invented');
  assert.ok(Object.keys(ARCS).every(id => w.arcs[id] === ARCS[id].chapters.length), `every arc finishes: ${JSON.stringify(w.arcs)}`);
  assert.ok(w.couples.length >= 1, 'somebody ends up together');
});

test('the same day replays the same way', () => {
  const a = world(), b = world(); a.day = b.day = 4;
  assert.deepEqual(storyDay(a), storyDay(b));
});

test('parseEvents takes JSON out of chatty replies', () => {
  assert.deepEqual(parseEvents('Sure!\n```json\n{"events":[{"at":0.1}]}\n```'), [{ at: 0.1 }]);
  assert.equal(parseEvents('no json here'), null);
});

const fakeClaude = (dir, body) => { const f = join(dir, 'claude'); writeFileSync(f, `#!/bin/sh\n${body}\n`); chmodSync(f, 0o755); return f; };
const director = body => {
  const dir = mkdtempSync(join(tmpdir(), 'town-')); cpSync(stateDir, dir, { recursive: true });
  writeFileSync(join(dir, 'pending.json'), JSON.stringify([{ declined: 'challenge', who: 'mina' }]));
  process.env.AGENT_TOWN_STATE = dir; process.env.CLAUDE_BIN = fakeClaude(dir, body);
  return { dir, out: run({ log: () => {} }) };
};

test('director uses Claude\'s day when it is valid', async () => {
  const events = Array.from({ length: 12 }, (_, i) => ({ at: i / 12, type: 'say', who: 'pip', text: `scoop ${i}` }));
  const reply = JSON.stringify({ result: JSON.stringify({ events }) }).replace(/'/g, "'\\''");
  const { dir, out } = director(`echo '${reply}'`);
  assert.equal(out.by, 'claude'); assert.equal(out.day, 2);
  const w = JSON.parse(readFileSync(join(dir, 'world.json')));
  assert.equal(w.day, 2); assert.ok(w.residents.find(c => c.id === 'gus').cond < 90, 'day 1 (meteor on George) was applied before writing day 2');
  assert.equal(JSON.parse(readFileSync(join(dir, 'events.json'))).events.length, 12);
});

test('director falls back to the storyteller when Claude fails', () => {
  const { out } = director('echo "rate limited" >&2; exit 1');
  assert.equal(out.by, 'storyteller'); assert.ok(out.events.length >= 8);
});
