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
