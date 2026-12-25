import { test } from 'node:test';
import assert from 'node:assert/strict';

test('driving matters: perfect shifts and nitro beat lazy driving, and the engine replays inputs exactly', async () => {
  const { makeSim, runSim } = await import('../src/race.js');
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

test('hp per tonne ranks stock cars the way races do', async () => {
  const { hpPerTonne, race } = await import('../src/race.js');
  const car = model => ({ model, cond: 100, up: {}, skill: .7 });
  assert.ok(hpPerTonne(car('mochi-mini')) > hpPerTonne(car('iron-ox')));
  assert.ok(hpPerTonne({ ...car('mochi-mini'), cond: 0 }) < hpPerTonne(car('mochi-mini')));
  let wins = 0; for (let i = 0; i < 40; i++) wins += race(car('mochi-mini'),car('iron-ox'),i).winner === 'a';
  assert.ok(wins > 30,`${wins} of 40`);
});
test('closing the race window at any moment finishes the race exactly once', async () => {
  const { showRace } = await import('../src/race-view.js');
  const parts = { '#finish': {}, '#result': {}, canvas: { replaceWith() {} } };
  const modal = Object.assign(new EventTarget(), { showModal() {}, close() { this.dispatchEvent(new Event('close')); }, querySelector: q => parts[q] });
  const lane = { time: 1, trace: [] };
  const result = { rival: { model: 'mochi-mini', town: 'Rival' }, a: lane, b: { ...lane, time: 2 }, won: true, prize: 5, round: 0 };
  let done = 0, pending = 0;
  globalThis.requestAnimationFrame = () => ++pending;
  globalThis.cancelAnimationFrame = () => { pending = 0; };
  const start = () => showRace(modal, { model: 'mochi-mini' }, result, () => {}, () => done++, { startRace: () => ({ canvas: {}, draw() {} }) });
  start(); modal.close();
  assert.deepEqual([done, pending], [1, 0], 'Esc mid-race');
  start(); parts['#finish'].onclick(); parts['#finish'].onclick();
  assert.equal(done, 2, 'Skip race, then Continue');
});
