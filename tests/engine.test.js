import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validate, apply, act, race, grandPrix, rng } from '../src/engine.js';
import { CARS } from '../src/data/cars.js';
import { ECO } from '../src/data/economy.js';

const read = f => JSON.parse(readFileSync(new URL(`../state/${f}`, import.meta.url)));
const world = () => read('world.json');

test('the shipped day is fully valid', () => {
  const { events } = read('events.json');
  assert.equal(validate(events, world()).length, events.length);
});

test('nobody in town is human: every resident is a car from the catalog', () => {
  for (const c of world().residents) assert.ok(CARS[c.model], `${c.id} drives ${c.model}`);
});

test('drops unknown types, unknown cars, long text, bad coins and bad times', () => {
  const ok = { at: .5, type: 'say', who: 'gus', text: 'hi' };
  const bad = [
    { at: .5, type: 'rm -rf', who: 'gus' },
    { at: .5, type: 'say', who: 'nobody', text: 'hi' },
    { at: .5, type: 'say', who: 'gus', text: 'x'.repeat(141) },
    { at: 2, type: 'say', who: 'gus', text: 'hi' },
    { at: .5, type: 'drive', who: 'gus', to: 'moon' },
    { at: .5, type: 'chaos', name: 'nuke' },
    { at: .5, type: 'challenge', who: 'mina', stake: -100, text: 'free money' },
    { at: .5, type: 'junk', model: 'real-brand-car', cond: 10 },
    { at: .5, type: 'race', a: 'gus', b: 'gus' },
    { at: .5, type: 'toString' },
    { at: .5, type: 'romance', a: 'rosa', b: 'mina', stage: 'couple' },
    null,
  ];
  assert.deepEqual(validate([...bad, ok], world()), [ok]);
  assert.deepEqual(validate('nope', world()), []);
});

test('races: same seed, same winner; a supercar beats a kei car', () => {
  const w = world(), [a, b] = w.residents;
  assert.deepEqual(race(a, b, 77), race(a, b, 77));
  const kei = { model: 'mochi-mini', cond: 100, up: {}, skill: .5 }, sup = { model: 'thunder-x', cond: 100, up: {}, skill: .5 };
  for (let s = 0; s < 50; s++) assert.equal(race(sup, kei, s).winner, 'a');
  const gp = grandPrix(w.residents.slice(0, 8), 3);
  assert.equal(gp.rounds.length, 3); assert.ok(w.residents.some(c => c.id === gp.champion));
});

test('apply: races, chaos, junk, grand prix and romance change the world', () => {
  const w = world(), C = id => w.residents.find(c => c.id === id);
  apply(w, { at: .3, type: 'race', a: 'dex', b: 'gus' });
  assert.equal(C('dex').wins + C('gus').wins, 1);
  apply(w, { at: .5, type: 'chaos', name: 'meteor', target: 'gus' });
  assert.ok(C('gus').cond <= 60);
  apply(w, { at: .6, type: 'junk', model: 'iron-ox', cond: 20 });
  assert.equal(w.junkyard.at(-1).model, 'iron-ox');
  apply(w, { at: .9, type: 'grandprix', entrants: ['gus', 'rosa', 'mina', 'dex'] });
  assert.ok(C(w.champion).trophies === 1);
  apply(w, { type: 'romance', a: 'hank', b: 'betty', stage: 'couple' });
  assert.deepEqual(w.couples[0].slice(0, 2), ['hank', 'betty']);
});

test('player actions: buy, repair, upgrade, race, rescue, sell', () => {
  const w = world(), p = w.player; p.coins = 5000; p.level = 5;
  assert.ok(act(w, { type: 'buy', model: 'boulder-suv' }).ok);
  assert.equal(act(w, { type: 'buy', model: 'thunder-x' }).ok, false, 'locked until invented');
  const car = w.garage[1];
  const rep = act(w, { type: 'repair', car: car.id });
  assert.equal(rep.result.cost, ECO.repair({ ...car, cond: 34 })); assert.equal(car.cond, 100);
  assert.ok(act(w, { type: 'upgrade', car: car.id, part: 'turbo' }).ok); assert.equal(car.up.turbo, 1);
  const r = act(w, { type: 'race', car: car.id, rival: 'pip' }, 9);
  assert.ok(r.ok && typeof r.result.won === 'boolean');
  assert.ok(act(w, { type: 'rescue' }, 3).ok);
  assert.ok(act(w, { type: 'sell', car: car.id }).ok);
  assert.equal(act(w, { type: 'fly' }).ok, false);
});

test('10,000 random actions never break the economy', () => {
  const w = world(), r = rng(5), pick = a => a[Math.floor(r() * a.length)];
  const types = ['dispatch', 'job', 'repair', 'upgrade', 'buy', 'sell', 'rescue', 'paint', 'slot', 'fill', 'race'];
  for (let i = 0; i < 10000; i++) {
    const car = pick(w.garage);
    act(w, { type: pick(types), car: car && car.id, part: pick(['engine', 'turbo', 'tires', 'weight', 'nitro']), model: pick(Object.keys(CARS)), rival: pick(w.residents).id, tier: 1 + (i % 3), paint: '#123456' }, i);
    if (i % 7 === 0) w.player.fuel = Math.min(ECO.fuelMax, w.player.fuel + 1);
    assert.ok(w.player.coins >= 0 && Number.isFinite(w.player.coins));
    assert.ok(w.player.fuel >= 0 && w.player.fuel <= ECO.fuelMax);
    assert.ok(w.garage.length >= 1 && w.garage.length <= w.player.slots);
    assert.ok(w.garage.every(c => c.cond >= 0 && c.cond <= 100 && Object.values(c.up).every(v => v <= ECO.upMax)));
  }
});

test('replaying the same day gives the same world', () => {
  const play = () => { const w = world(); validate(read('events.json').events, w).forEach(e => apply(w, e)); return w; };
  assert.deepEqual(play(), play());
});

test('driving matters: perfect shifts and nitro beat lazy driving, and the engine replays inputs exactly', async () => {
  const { makeSim, runSim } = await import('../src/engine.js');
  const car = { model: 'mochi-mini', cond: 90, up: {} };
  const drive = (rpmAt, useNitro) => {
    const s = makeSim(car), inputs = { launch: 18, shifts: [], nitro: -1 };
    while (s.time == null) {
      if (s.steps === 18) s.launch();
      if (s.launchAt != null && s.gear < 3 && s.rpm() >= rpmAt) { inputs.shifts.push(s.steps); s.shift(); }
      if (useNitro && s.gear === 2 && !s.nitroUsed) { inputs.nitro = s.steps; s.nitro(); }
      s.step();
    }
    assert.equal(runSim(car, .5, null, inputs).time, s.time, 'replay matches live');
    return s.time;
  };
  assert.ok(drive(.9, true) < drive(.6, false) * 0.93);
});

test('Grand Prix gauntlet: three wins in a row crown the player', () => {
  const w = world(); w.day = 3;
  w.garage[0] = { ...w.garage[0], model: 'thunder-x', cond: 100, up: { engine: 5, turbo: 5, tires: 5, weight: 5 } };
  const r = act(w, { type: 'gp-enter', car: 'p1', entrants: ['rosa', 'pip', 'betty', 'hank'] });
  assert.ok(r.ok && r.result.field.length === 3);
  for (const id of r.result.field) assert.ok(act(w, { type: 'race', car: 'p1', rival: id, gp: true }, 5).result.won);
  assert.equal(w.champion, 'player'); assert.equal(w.player.trophies, 4, 'three race wins plus the Grand Prix trophy');
  assert.equal(act(w, { type: 'gp-enter', car: 'p1', entrants: ['rosa', 'pip', 'betty'] }).ok, false, 'once a day');
});
