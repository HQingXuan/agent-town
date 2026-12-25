// The sound rules, without a browser. A small stand-in for Web Audio counts nodes and moves the clock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOODS, NEWS, PHRASES, PLACES, SOUNDS, COMMANDS, WAVES } from '../src/data/sounds.js';
import { bar, chief, closing, conductor, nearestPlace, PIECE, pitch, placeMix, revs, soundFor, triad } from '../src/score.js';
import { createMixer, createSound } from '../src/sound.js';
import { CARS } from '../src/data/cars.js';
import { regions } from '../src/regions.js';
import { runSim, rng } from '../src/race.js';

const all = regions.map(r => r.id);
const above = (id, height = 200) => { const { x, z } = regions.find(r => r.id === id); return { x, z, height, districts: all }; };

function fakeContext() {
  const pending = [], ctx = { currentTime: 0, sampleRate: 100, state: 'suspended', destination: {}, live: 0,
    resume() { ctx.state = 'running'; }, suspend() { ctx.state = 'suspended'; }, createPeriodicWave: () => ({}),
    createBuffer: (_, n) => ({ getChannelData: () => new Float32Array(n) }),
    run(seconds) {
      ctx.currentTime += seconds;
      for (const s of pending.splice(0)) if (s.until <= ctx.currentTime) { ctx.live--; s.onended?.(); } else pending.push(s);
    } };
  const param = () => new Proxy({ value: 0 }, { get: (t, k) => k in t ? t[k] : (...a) => {
    for (const x of k === 'setValueCurveAtTime' ? [...a[0], ...a.slice(1)] : a) assert.ok(Number.isFinite(x), `${String(k)} got ${x}`);
    if (k === 'exponentialRampToValueAtTime') assert.ok(a[0] > 0, 'an exponential ramp cannot reach zero');
    assert.ok((k === 'setTargetAtTime' || k === 'setValueCurveAtTime' ? a[1] : a.at(-1)) >= ctx.currentTime - 1e-9, 'nothing is scheduled in the past');
  } });
  for (const type of ['Gain', 'DynamicsCompressor', 'WaveShaper', 'BiquadFilter', 'Delay', 'StereoPanner', 'Oscillator', 'BufferSource'])
    ctx['create' + type] = () => {
      const node = { connect: to => to, disconnect() {}, setPeriodicWave() {},
        start() { ctx.live++; node.until = Infinity; pending.push(node); }, stop(t = ctx.currentTime) { node.until = t; } };
      for (const p of ['gain', 'frequency', 'Q', 'pan', 'delayTime', 'threshold', 'knee', 'ratio', 'attack', 'release']) node[p] = param();
      return node;
    };
  return ctx;
}
const volumes = () => ({ sounds: .7, places: .7, music: .7 });

test('every sound is short, soft at both ends and known to the mixer', () => {
  const groups = [...Object.values(SOUNDS), ...Object.values(PLACES).flatMap(p => p.events)];
  for (const { notes } of groups) for (const n of notes) {
    assert.ok(n.vol > 0 && n.len > 0 && n.hz > 20 && n.hz < 12000 && (n.to === undefined || n.to > 20));
    assert.ok(n.wave in WAVES || ['noise', 'sine'].includes(n.wave), n.wave);
  }
  for (const [id, s] of Object.entries(SOUNDS)) assert.ok(Math.max(...s.notes.map(n => n.at + n.len)) <= 2.6, id + ' is too long');
  for (const name of Object.values(COMMANDS)) assert.ok(SOUNDS[name], name);
  assert.equal(soundFor({ type: 'assign', plot: null }), 'recall');
  assert.equal(soundFor({ type: 'assign', plot: 0 }), 'assign');
  assert.equal(soundFor({ type: 'race' }), undefined);
});

test('places follow the camera, meet halfway and give way to the wind', () => {
  for (const id of all) {
    const mix = placeMix(above(id));
    assert.equal(nearestPlace(mix), id);
    assert.ok(mix[id] > .9 && mix.sky === 0);
    const high = placeMix(above(id, 700));
    assert.equal(high[id], 0); assert.equal(high.sky, 1);
  }
  let before = placeMix({ ...above('center'), x: -600 });
  for (let x = -590; x < 600; x += 10) { // no jumps on the way across town, and never louder than one place
    const mix = placeMix({ ...above('center'), x });
    assert.ok(Object.values(mix).reduce((a, b) => a + b) <= 1.0001);
    for (const id in mix) assert.ok(Math.abs(mix[id] - before[id]) < .12);
    before = mix;
  }
  assert.ok(!('port' in placeMix({ ...above('port'), districts: ['center'] })), 'land you do not own is silent');
});

test('held melody notes sit well with their chord in every mood', () => {
  for (const [id, mood] of Object.entries(MOODS)) {
    assert.equal(mood.bass.length, mood.comp.length);
    for (const name of mood.phrases) PHRASES[name].tune.forEach((line, i) => {
      const chord = triad(mood, PHRASES[name].chords[i]);
      assert.equal(line.length, mood.comp.length, `${id} ${name} has the wrong meter`);
      assert.equal(chord[2] - chord[0], 7, `${id} ${name} bar ${i + 1} has a sour chord`);
      for (const [held] of line.matchAll(/\d-+/g)) for (const c of chord)
        assert.notEqual(((pitch(mood, Number(held[0])) - c) % 12 + 12) % 12, 1, `${id} ${name} bar ${i + 1} clashes`);
    });
  }
});

test('music repeats from its seed, changes from piece to piece and leaves silence', () => {
  for (const id in MOODS) {
    const piece = n => JSON.stringify(Array.from({ length: PIECE }, (_, i) => bar(id, n * PIECE + i, 7).notes));
    assert.equal(piece(0), piece(0));
    assert.equal(new Set([0, 1, 2, 3, 4].map(piece)).size, 5);
    const rests = Array.from({ length: PIECE }, (_, i) => bar(id, i, 7).notes.length).filter(n => !n).length;
    assert.equal(rests, 8);
    const calm = bar(id, 4, 7), lively = bar(id, 4, 7, true);
    assert.ok(lively.seconds < calm.seconds && lively.notes.length > calm.notes.length);
  }
});

test('music waits for the camera to settle, and race day lasts one piece', () => {
  const next = conductor(3);
  assert.equal(next({ place: 'center' }).id, 'center');
  assert.equal(next({ place: 'port' }).id, 'center');
  assert.equal(next({ place: 'center' }).id, 'center');
  assert.equal(next({ place: 'port' }).id, 'center');
  assert.equal(next({ place: 'port' }).id, 'port');
  assert.equal(next({ place: undefined }).id, 'port', 'high up the last music stays');
  const waiting = Array.from({ length: PIECE * 3 }, () => next({ place: 'port', raceDay: true }).lively);
  assert.equal(waiting.filter(Boolean).length, PIECE);
  assert.ok(waiting.slice(0, PIECE).every(Boolean));
  assert.equal(next({ place: 'port' }).lively, false);
  assert.equal(next({ place: 'port', raceDay: true }).lively, true, 'the next race day is lively again');
  assert.equal(next({ mood: null }).notes.length, 0);
});

test('every command has a sound, and news and fleet commands reuse them', () => {
  const read = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
  const cases = [...(read('engine.js') + read('goals.js')).matchAll(/case '(\w+)'/g)].map(m => m[1]).filter(c => c !== 'race');
  assert.ok(cases.includes('livery') && cases.includes('build'));
  for (const type of [...cases, 'dispatch', 'assign', 'fill', 'hire']) assert.ok(SOUNDS[soundFor({ type, plot: 1 })], type + ' is silent');
  for (const name of Object.values(NEWS)) assert.ok(SOUNDS[name]);
});

test('several things at once make one sound, the most important', async () => {
  assert.equal(chief(['payout', 'order', undefined, 'goal', 'build']), 'goal');
  assert.equal(chief(['notice', 'payout', 'build']), 'build');
  assert.equal(chief([undefined]), undefined);
  const { page, heard } = browser(), sound = createSound({ page }), played = [];
  heard.click();
  sound.play = name => { played.push(name); };
  for (let i = 0; i < 30; i++) sound.ring(i % 2 ? 'payout' : 'goal');
  await null;
  sound.ring('order'); await null;
  assert.deepEqual(played, ['goal', 'order']);
  sound.toggle();
});

test('a key the browser does not accept as a first touch opens nothing', () => {
  const { page, made, heard } = browser();
  page.navigator = { userActivation: { hasBeenActive: false } };
  createSound({ page }); heard.keydown();
  assert.equal(made.length, 0);
});

test('an order warns once, and only while your car is on it', () => {
  const town = { orders: [{ id: 1, left: 30 }, { id: 2, left: 5 }], cars: [{ job: 1 }] }, warned = new Set();
  assert.equal(closing(town, warned).length, 0);
  town.orders[0].left = 11;
  assert.deepEqual(closing(town, warned).map(o => o.id), [1]);
  assert.equal(closing(town, warned).length, 0);
  town.orders = [];
  closing(town, warned);
  assert.equal(warned.size, 0);
});

test('the engine climbs through four gears and stays in range', () => {
  for (const model of Object.keys(CARS)) {
    const pull = revs(runSim({ model, cond: 100, up: {} }, .7, rng(5)).trace);
    assert.ok(pull.every(v => v >= 0 && v <= 1));
    assert.equal(pull.filter((v, i) => i && v < pull[i - 1] - .1).length, 3, model);
  }
  assert.ok(revs([0, 0]).every(Number.isFinite));
});

test('payouts sound at most every five seconds and a pile of events stays small', () => {
  const ctx = fakeContext(), mixer = createMixer(ctx, { volumes: volumes() });
  let heard = 0;
  for (let i = 0; i < 600; i++) { heard += mixer.play('payout'); ctx.run(.1); }
  assert.ok(heard >= 11 && heard <= 12, `${heard} in a minute`);
  for (let i = 0; i < 50; i++) for (const name in SOUNDS) mixer.play(name);
  assert.ok(mixer.voices < 115, `${mixer.voices} notes at once`);
  assert.equal(mixer.play('nothing'), false);
});

test('an hour of flying over the whole town does not pile up nodes', () => {
  const ctx = fakeContext(), mixer = createMixer(ctx, { seed: 9, volumes: volumes() });
  let most = 0, late = 0;
  for (let i = 0; i < 3600 * 4; i++) {
    const place = all[Math.floor(i / 400) % all.length];
    mixer.scene = { mix: placeMix(above(place, 150 + 500 * Math.abs(Math.sin(i / 900)))), raceDay: i % 2000 > 1500 };
    mixer.beat(); if (i % 9 === 0) mixer.play('payout');
    ctx.run(.25); most = Math.max(most, ctx.live); if (i > 3500 * 4) late = Math.max(late, ctx.live);
    assert.ok(mixer.beds <= 4);
  }
  assert.ok(most < 90, `${most} sources at once`);
  assert.ok(late <= most);
  mixer.scene = { mix: {}, mood: null };
  for (let i = 0; i < 80; i++) { mixer.beat(); ctx.run(.25); }
  assert.equal(ctx.live, 0, 'everything stops when nothing is wanted');
});

function browser(saved = {}) {
  const made = [], heard = {}, page = {
    AudioContext: function () { const c = fakeContext(); made.push(c); return c; },
    addEventListener: (type, f) => { heard[type] = f; },
    document: { hidden: false, addEventListener: (type, f) => { heard[type] = f; } },
    localStorage: { getItem: k => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } },
  };
  return { page, made, heard, saved };
}
const settle = () => new Promise(done => setTimeout(done, 220));

test('nothing starts before the first click, and pause, mute and a hidden tab stop everything', async () => {
  const { page, made, heard, saved } = browser();
  const sound = createSound({ seed: 1, page });
  sound.follow(above('center'));
  assert.equal(sound.play('build'), false);
  assert.equal(made.length, 0);
  heard.click();
  assert.equal(made.length, 1);
  assert.equal(made[0].state, 'running');
  assert.equal(sound.play('build'), true);
  sound.pause(true); await settle();
  assert.equal(made[0].state, 'suspended');
  assert.equal(sound.play('buy'), false);
  heard.click();
  assert.equal(made[0].state, 'suspended', 'a click while paused stays silent');
  sound.pause(false);
  assert.equal(made[0].state, 'running');
  page.document.hidden = true; heard.visibilitychange(); await settle();
  assert.equal(made[0].state, 'suspended');
  page.document.hidden = false; heard.visibilitychange();
  assert.equal(sound.toggle(), false); await settle();
  assert.equal(made[0].state, 'suspended');
  assert.equal(saved['car-town-sound'], 'off');
});

test('settings are remembered and bad ones are ignored', () => {
  const { page, made, heard, saved } = browser({ 'car-town-sound': 'off', 'car-town-volumes': '{"music":0.2,"places":7,"sounds":"x"}' });
  const sound = createSound({ page });
  assert.equal(sound.on, false);
  assert.deepEqual(sound.volumes, { sounds: .7, places: .7, music: .2 });
  heard.click();
  assert.equal(made.length, 0, 'a muted game never opens the audio device');
  sound.setVolume('places', 0);
  assert.equal(JSON.parse(saved['car-town-volumes']).places, 0);
  assert.deepEqual(createSound({ page: browser({ 'car-town-volumes': 'nonsense' }).page }).volumes, volumes());
  const bare = browser().page; delete bare.AudioContext;
  assert.equal(createSound({ page: bare }).play('build'), false);
});
