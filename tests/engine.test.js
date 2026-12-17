import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validate, apply } from '../src/engine.js';

const read = f => JSON.parse(readFileSync(new URL(`../state/${f}`, import.meta.url)));
const world = () => read('world.json');

test('the shipped day is fully valid', () => {
  const { events } = read('events.json');
  assert.equal(validate(events, world()).length, events.length);
});

test('drops unknown types, unknown citizens, long text and bad times', () => {
  const ok = { at: .5, type: 'say', who: 'gus', text: 'hi' };
  const bad = [
    { at: .5, type: 'rm -rf', who: 'gus' },
    { at: .5, type: 'say', who: 'nobody', text: 'hi' },
    { at: .5, type: 'say', who: 'gus', text: 'x'.repeat(141) },
    { at: 2, type: 'say', who: 'gus', text: 'hi' },
    { at: .5, type: 'move', who: 'gus', to: 'moon' },
    { at: .5, type: 'power', name: 'nuke' },
    { at: .5, type: 'invent', who: 'dex', id: '../../etc', spec: 'x' },
    null,
  ];
  assert.deepEqual(validate([...bad, ok], world()), [ok]);
  assert.deepEqual(validate('nope', world()), []);
});

test('romance is only between a man and a woman', () => {
  const ev = [{ at: .1, type: 'romance', a: 'rosa', b: 'mina', stage: 'couple' }, { at: .2, type: 'romance', a: 'rosa', b: 'gus', stage: 'couple' }];
  assert.deepEqual(validate(ev, world()).map(e => e.b), ['gus']);
});

test('sorts by time and caps a day at 60 events', () => {
  const evs = Array.from({ length: 70 }, (_, i) => ({ at: 1 - i / 100, type: 'say', who: 'rosa', text: 'pie' }));
  const out = validate(evs, world());
  assert.equal(out.length, 60);
  assert.ok(out.every((e, i) => i === 0 || out[i - 1].at <= e.at));
});

test('apply changes mood, friendship, place, inventions and mayor', () => {
  const w = world(), C = id => w.citizens.find(c => c.id === id);
  apply(w, { type: 'mood', who: 'gus', delta: -500 });
  apply(w, { type: 'rel', a: 'rosa', b: 'mina', delta: -20 });
  apply(w, { type: 'move', who: 'pip', to: 'bar' });
  apply(w, { type: 'invent', who: 'dex', id: 'jetpack', spec: 'x' });
  apply(w, { type: 'invent', who: 'dex', id: 'jetpack', spec: 'x' });
  apply(w, { type: 'elect', who: 'mina' });
  assert.equal(C('gus').mood, 0);
  assert.equal(C('rosa').rel.mina, -60);
  assert.equal(C('pip').location, 'bar');
  assert.deepEqual(w.inventions, ['jetpack']);
  assert.equal(w.mayor, 'mina');
  assert.equal(C('mina').role, 'Mayor');
  assert.equal(C('gus').role, 'Ex-mayor');
});

test('replaying the same day gives the same world', () => {
  const play = () => { const w = world(); validate(read('events.json').events, w).forEach(e => apply(w, e)); return w; };
  assert.deepEqual(play(), play());
});
