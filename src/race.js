import { CARS } from './data/cars.js';

export const rng = seed => () => {
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

export function stats(car) {
  const b = CARS[car.model], u = car.up || {};
  return { power: b.power * (1 + 0.08 * (u.engine || 0) + 0.12 * (u.turbo || 0)), grip: b.grip + (u.tires || 0), weight: b.weight * (1 - 0.04 * (u.weight || 0)) };
}

// Power for its weight, after wear and race parts. This decides most races; grip adds a little, and more in the rain.
export function hpPerTonne(car) {
  const s = stats(car), up = car.up || {};
  return Math.round(s.power * (.6 + .4 * car.cond / 100) * (1 + .05 * (up.nitro || 0) + .06 * (up.aero || 0)) / s.weight * 1000);
}

// ---------- drag race sim ----------
// A 400 m run in fixed steps. Same inputs (as step numbers) always give the same time, so the browser can play it live
// and the engine can replay it to decide the winner. Four gears; shift in the green zone for a perfect shift, one nitro shot.
export const DT = 1 / 120, STRIP = 400;
const SPLIT = [0.3, 0.55, 0.8, 1], PULL = [1.35, 1.1, 0.95, 0.8];
export const SHIFT_ZONE = [0.86, 0.98];
export function makeSim(car) {
  const s = stats(car), cf = 0.6 + 0.4 * car.cond / 100;
  const A = s.power * cf * (1 + 0.03 * s.grip) / s.weight * 40
    * (1 + .05 * (car.up?.nitro || 0) + .06 * (car.up?.aero || 0)) * (car.pace || 1) * (car.wet ? .7 + .04 * s.grip : 1), vmax = Math.sqrt(2 * A * STRIP) * 1.25;
  const sim = {
    A, vmax, boost: 0, steps: 0, t: 0, pos: 0, v: 0, gear: 0, gap: 0, nitroLeft: 0, nitroUsed: false, launchAt: null, limiter: 0,
    time: null, shifts: [], trace: [0],
    rpm() { const lo = sim.gear ? SPLIT[sim.gear - 1] * vmax * 0.7 : 0, hi = SPLIT[sim.gear] * vmax; return Math.max(0, Math.min(1, (sim.v - lo) / (hi - lo) * 0.85 + 0.15)); },
    launch() { if (sim.launchAt == null) sim.launchAt = sim.steps; },
    shift() { // returns the shift quality 0..1, or null if there was nothing to shift
      if (sim.launchAt == null || sim.gear >= 3 || sim.time != null) return null;
      const r = sim.rpm(), q = r >= SHIFT_ZONE[0] && r <= SHIFT_ZONE[1] ? 1 : r > SHIFT_ZONE[1] ? 0.7 : r >= 0.7 ? 0.5 : 0.15;
      sim.gap = 0.7 - 0.65 * q; sim.boost = q === 1 ? 1 : 0; sim.gear++; sim.limiter = 0; sim.shifts.push(q); return q;
    },
    nitro() { if (sim.nitroUsed || sim.launchAt == null || sim.time != null) return false; sim.nitroUsed = true; sim.nitroLeft = 1.4; return true; },
    step() {
      sim.steps++; sim.t = sim.steps * DT;
      if (sim.launchAt == null || sim.time != null) return;
      let a = 0;
      if (sim.gap > 0) sim.gap -= DT;
      else {
        a = A * PULL[sim.gear];
        if (sim.rpm() >= 1) { if (sim.gear < 3) { a *= 0.05; if ((sim.limiter += DT) > 0.5) { sim.shift(); sim.shifts[sim.shifts.length - 1] = 0.1; sim.gap = 0.4; } } else a = 0; }
      }
      if (sim.boost > 0 && sim.gap <= 0) { sim.boost -= DT; a *= 1.45; }
      if (sim.nitroLeft > 0) { sim.nitroLeft -= DT; a = Math.max(a, A * 0.6) * 1.7; }
      sim.v += a * DT; sim.pos += sim.v * DT;
      if (sim.steps % 6 === 0) sim.trace.push(+sim.pos.toFixed(2));
      if (sim.pos >= STRIP) { sim.time = +(sim.t - (sim.pos - STRIP) / Math.max(sim.v, 1)).toFixed(3); sim.trace.push(STRIP); }
    },
  };
  return sim;
}
// A computer driver: reacts and shifts as well as its skill (0..1) allows, and fires nitro at some point.
export function autoDriver(sim, skill, r) {
  const react = Math.round((0.15 + 0.35 * (1 - skill) * r()) / DT);
  const want = [0, 1, 2].map(() => 0.95 - (1 - skill) * 0.8 * r());
  const nitroAt = Math.round((1.5 + r() * 4) / DT);
  return () => {
    if (sim.steps === react) sim.launch();
    if (sim.launchAt != null && sim.gear < 3 && sim.rpm() >= want[sim.gear]) sim.shift();
    if (sim.steps === nitroAt) sim.nitro();
  };
}
// Plays one car to the line. inputs = { launch, shifts: [], nitro } as step numbers; without inputs a computer drives.
export function runSim(car, skill, r, inputs) {
  const sim = makeSim(car);
  const drive = inputs ? () => {
    if (sim.steps === Math.max(0, inputs.launch | 0)) sim.launch();
    if ((inputs.shifts || []).includes(sim.steps)) sim.shift();
    if (sim.steps === inputs.nitro) sim.nitro();
  } : autoDriver(sim, skill, r);
  while (sim.time == null && sim.steps < 60 / DT) { drive(); sim.step(); }
  if (sim.time == null) sim.time = 60;
  return { time: sim.time, trace: sim.trace, shifts: sim.shifts, reaction: (sim.launchAt ?? 0) * DT };
}

// Same seed, same result. The lower time wins. aInputs: the player's recorded driving, if a plays live.
export function race(a, b, seed, aInputs) {
  const r = rng(seed), rb = makeRunner(b, r), ra = runSim(a, a.skill ?? 0.5, r, aInputs);
  return { a: ra, b: rb, winner: ra.time <= rb.time ? 'a' : 'b' };
}
const makeRunner = (car, r) => runSim(car, car.skill ?? 0.5, r);
