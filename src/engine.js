// Car Town rules. No DOM, so Node (Director) and the browser share it.
// The engine is the only authority: the Director proposes events, the engine validates them and decides races and coins.
import { CARS, CLASSES } from './data/cars.js';
import { ECO } from './data/economy.js';

export const CHAOS = ['meteor', 'dinosaur', 'tornado', 'frogs', 'flood', 'ufo', 'party'];
export const STAGES = ['crush', 'date', 'couple', 'breakup', 'wedding'];
export const PARTS = ['engine', 'turbo', 'tires', 'weight'];
const MAX_TEXT = 140, MAX_EVENTS = 60;

// Field kinds; a trailing '?' means optional. id = a resident car of the town.
const TYPES = {
  say:       { who: 'id', text: 'text' },
  drive:     { who: 'id', to: 'place' },
  mood:      { who: 'id', delta: 'num', why: 'text?' },
  rel:       { a: 'id', b: 'id', delta: 'num' },
  headline:  { head: 'text', sub: 'text?' },
  rumor:     { about: 'id', chain: 'ids' },
  race:      { a: 'id', b: 'id' },
  challenge: { who: 'id', stake: 'coins', text: 'text' },
  offer:     { who: 'id', price: 'coins', text: 'text' },
  sponsor:   { who: 'id', coins: 'coins', text: 'text' },
  breakdown: { who: 'id' },
  junk:      { model: 'model', cond: 'num' },
  chaos:     { name: 'chaos', target: 'id?' },
  grandprix: { entrants: 'ids' },
  invent:    { who: 'id', id: 'slug', spec: 'text' },
  romance:   { a: 'id', b: 'id', stage: 'stage' },
  chapter:   { arc: 'slug', n: 'num' },
};
export const EVENT_TYPES = TYPES;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fieldOk = (kind, v, ids, places) => ({
  id: () => ids.has(v),
  ids: () => Array.isArray(v) && v.length > 0 && v.length <= 8 && v.every(x => ids.has(x)),
  text: () => typeof v === 'string' && v.length > 0 && v.length <= MAX_TEXT,
  num: () => Number.isFinite(v),
  coins: () => Number.isInteger(v) && v > 0 && v <= 5000,
  place: () => places.has(v),
  model: () => Object.hasOwn(CARS, v),
  chaos: () => CHAOS.includes(v),
  slug: () => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v),
  stage: () => STAGES.includes(v),
})[kind]();

export function validOne(e, world) {
  const spec = e && Object.hasOwn(TYPES, e.type) && TYPES[e.type];
  if (!spec || !(Number.isFinite(e.at) && e.at >= 0 && e.at <= 1)) return false;
  const ids = new Set(world.residents.map(c => c.id)), places = new Set(world.places);
  // Romance in this town is between a he-car and a she-car (Alex's call for now).
  if (e.type === 'romance') { const g = id => (world.residents.find(c => c.id === id) || {}).gender; if (!g(e.a) || g(e.a) === g(e.b)) return false; }
  if ((e.type === 'race' || e.type === 'rel') && e.a === e.b) return false;
  return Object.entries(spec).every(([k, kind]) =>
    kind.endsWith('?') ? e[k] == null || fieldOk(kind.slice(0, -1), e[k], ids, places) : fieldOk(kind, e[k], ids, places));
}

// Drops anything unknown or malformed, sorts by time, caps the day.
export function validate(events, world) {
  if (!Array.isArray(events)) return [];
  return events.filter(e => validOne(e, world)).sort((a, b) => a.at - b.at).slice(0, MAX_EVENTS);
}

// ---------- races ----------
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

// ---------- drag race sim ----------
// A 400 m run in fixed steps. Same inputs (as step numbers) always give the same time, so the browser can play it live
// and the engine can replay it to decide the winner. Four gears; shift in the green zone for a perfect shift, one nitro shot.
export const DT = 1 / 120, STRIP = 400;
const SPLIT = [0.3, 0.55, 0.8, 1], PULL = [1.35, 1.1, 0.95, 0.8];
export const SHIFT_ZONE = [0.86, 0.98];
export function makeSim(car) {
  const s = stats(car), cf = 0.6 + 0.4 * car.cond / 100;
  const A = s.power * cf * (1 + 0.03 * s.grip) / s.weight * 40, vmax = Math.sqrt(2 * A * STRIP) * 1.25;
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

// Single elimination. Returns the rounds and the champion's id.
export function grandPrix(cars, seed) {
  let field = [...cars], n = 0;
  const rounds = [];
  while (field.length > 1) {
    const next = [], round = [];
    for (let i = 0; i < field.length; i += 2) {
      if (!field[i + 1]) { next.push(field[i]); continue; }
      const r = race(field[i], field[i + 1], seed * 10 + n++), w = r.winner === 'a' ? field[i] : field[i + 1];
      round.push([field[i].id, field[i + 1].id, w.id]); next.push(w);
    }
    rounds.push(round); field = next;
  }
  return { rounds, champion: field[0] && field[0].id };
}

const raceSeed = (world, e) => world.day * 1000 + Math.round(e.at * 999);

// ---------- events ----------
// Applies an event's lasting effect. Cards (challenge, offer, sponsor) wait for the player and change nothing here.
export function apply(world, e) {
  const C = id => world.residents.find(c => c.id === id);
  const bump = (x, y, d) => { x.rel = x.rel || {}; x.rel[y] = clamp((x.rel[y] || 0) + d, -100, 100); };
  switch (e.type) {
    case 'drive': C(e.who).location = e.to; break;
    case 'mood': { const c = C(e.who); c.mood = clamp(c.mood + e.delta, 0, 100); break; }
    case 'rel': bump(C(e.a), e.b, e.delta); break;
    case 'race': {
      const a = C(e.a), b = C(e.b), r = race(a, b, raceSeed(world, e)), [w, l] = r.winner === 'a' ? [a, b] : [b, a];
      w.wins = (w.wins || 0) + 1; l.losses = (l.losses || 0) + 1; w.cond = clamp(w.cond - 5, 0, 100); l.cond = clamp(l.cond - 8, 0, 100);
      w.mood = clamp(w.mood + 8, 0, 100); l.mood = clamp(l.mood - 8, 0, 100); bump(l, w.id, -5); break;
    }
    case 'breakdown': { const c = C(e.who); c.cond = Math.min(c.cond, 15); break; }
    case 'junk': world.junkyard = [...(world.junkyard || []), { model: e.model, cond: clamp(Math.round(e.cond), 5, 60) }].slice(-6); break;
    case 'chaos': {
      const t = e.target && C(e.target);
      if (e.name === 'meteor' && t) t.cond = clamp(t.cond - 30, 0, 100);
      if (e.name === 'party') { world.player.rep += 5; world.residents.forEach(c => { c.mood = clamp(c.mood + 10, 0, 100); }); }
      break;
    }
    case 'grandprix': {
      const r = grandPrix(e.entrants.map(C), world.day * 7);
      world.champion = r.champion; const c = C(r.champion); c.trophies = (c.trophies || 0) + 1; break;
    }
    case 'invent': world.inventions = world.inventions || []; if (!world.inventions.includes(e.id)) world.inventions.push(e.id); break;
    case 'romance': {
      const a = C(e.a), b = C(e.b);
      const couples = world.couples = (world.couples || []).filter(([x, y]) => ['wedding', 'date', 'crush'].includes(e.stage) || ![x, y].some(id => id === a.id || id === b.id));
      if (e.stage === 'crush') a.crush = b.id;
      if (e.stage === 'date') { bump(a, b.id, 10); bump(b, a.id, 10); }
      if (e.stage === 'couple') { couples.push([a.id, b.id, 'dating', world.day]); bump(a, b.id, 15); bump(b, a.id, 15); }
      if (e.stage === 'breakup') { bump(a, b.id, -30); bump(b, a.id, -30); }
      if (e.stage === 'wedding') { const c = couples.find(([x, y]) => [x, y].includes(a.id) && [x, y].includes(b.id)); if (c) c[2] = 'married'; else couples.push([a.id, b.id, 'married']); bump(a, b.id, 10); bump(b, a.id, 10); }
      break;
    }
    case 'chapter': world.arcs = { ...world.arcs, [e.arc]: e.n }; break;
  }
  return world;
}

// ---------- player actions ----------
// act(world, action, seed) mutates world.player / world.garage and returns { ok, result, reason }.
// It never throws, and coins, fuel and condition never leave their range.
const no = reason => ({ ok: false, reason });
const nextId = w => 'p' + (Math.max(0, ...w.garage.map(c => +String(c.id).slice(1) || 0)) + 1);

export function levelUp(p) {
  const got = [];
  while (p.xp >= ECO.xpNeed(p.level)) { p.xp -= ECO.xpNeed(p.level); p.level++; got.push(p.level); }
  return got;
}

export function act(world, a, seed = 1) {
  const p = world.player, car = a && world.garage.find(c => c.id === a.car);
  const pay = n => { if (!(n <= p.coins)) return false; p.coins -= n; return true; };
  const earn = (coins, xp = 0) => { p.coins = Math.max(0, p.coins + Math.round(coins)); p.xp += xp; return levelUp(p); };
  switch (a && a.type) {
    case 'dispatch': // a car leaves for a job: 1 fuel
      if (!car) return no('no such car');
      if (p.fuel < 1) return no('out of fuel');
      p.fuel--; return { ok: true };
    case 'job': { // the job is done: pay and wear
      const tier = clamp(a.tier | 0, 1, 3), mult = a.double ? 2 : 1;
      if (!car) return no('no such car');
      car.cond = clamp(car.cond - ECO.jobWear, 0, 100);
      const coins = ECO.jobPay(tier) * mult;
      return { ok: true, result: { coins, levels: earn(coins, ECO.jobXp(tier)) } };
    }
    case 'repair': {
      if (!car) return no('no such car');
      const cost = ECO.repair(car);
      if (cost <= 0) return no('already perfect');
      if (!pay(cost)) return no('not enough coins');
      car.cond = 100; return { ok: true, result: { cost } };
    }
    case 'upgrade': {
      if (!car || !PARTS.includes(a.part)) return no('bad upgrade');
      const lvl = car.up[a.part] || 0;
      if (lvl >= ECO.upMax) return no('maxed out');
      const cost = ECO.upCost(a.part, lvl);
      if (!pay(cost)) return no('not enough coins');
      car.up[a.part] = lvl + 1; return { ok: true, result: { cost, level: lvl + 1 } };
    }
    case 'buy': {
      const m = CARS[a.model];
      if (!m || !Object.hasOwn(CARS, a.model) || !m.price) return no('not for sale');
      if (m.unlock > p.level) return no(`needs level ${m.unlock}`);
      if (a.model === 'thunder-x' && !(world.inventions || []).includes('thunder-x')) return no('not invented yet');
      if (world.garage.length >= p.slots) return no('garage is full');
      if (!pay(m.price)) return no('not enough coins');
      const c = { id: nextId(world), model: a.model, paint: a.paint || '#e74c3c', cond: 100, up: { engine: 0, turbo: 0, tires: 0, weight: 0 }, wins: 0 };
      world.garage.push(c); return { ok: true, result: { car: c } };
    }
    case 'sell': {
      if (!car) return no('no such car');
      if (world.garage.length <= 1) return no('keep at least one car');
      const coins = Number.isInteger(a.price) && a.price > 0 && a.price <= 5000 ? a.price : ECO.sell(car) || 50; // a.price: a resident's offer
      world.garage.splice(world.garage.indexOf(car), 1); earn(coins);
      return { ok: true, result: { coins } };
    }
    case 'rescue': { // a.free: the tornado brought it
      if (world.garage.length >= p.slots) return no('garage is full');
      if (!a.free && !pay(ECO.rescue)) return no('not enough coins');
      const r = rng(seed), roll = r(), tier = roll < 0.05 ? 'legendary' : roll < 0.3 ? 'rare' : 'common';
      const pool = Object.keys(CARS).filter(id => id !== 'thunder-x' && CARS[id].rarity === tier);
      const wreck = (world.junkyard || []).shift();
      const model = wreck ? wreck.model : pool[Math.floor(r() * pool.length)];
      const c = { id: nextId(world), model, paint: a.paint || '#7f8c8d', cond: wreck ? wreck.cond : 15 + Math.floor(r() * 21), up: { engine: 0, turbo: 0, tires: 0, weight: 0 }, wins: 0 };
      world.garage.push(c); return { ok: true, result: { car: c } };
    }
    case 'paint':
      if (!car || !/^#[0-9a-f]{6}$/i.test(a.paint || '')) return no('bad paint');
      if (!pay(ECO.paint)) return no('not enough coins');
      car.paint = a.paint; return { ok: true };
    case 'slot':
      if (p.slots >= ECO.maxSlots) return no('no room for more bays');
      if (!pay(ECO.slotCost(p.slots))) return no('not enough coins');
      p.slots++; return { ok: true };
    case 'fill':
      if (p.fuel >= ECO.fuelMax) return no('tank is full');
      if (!pay(ECO.fill)) return no('not enough coins');
      p.fuel = ECO.fuelMax; return { ok: true };
    case 'gp-enter': { // field = the three entrants from the day's grandprix event, weakest first
      const ids = (a.entrants || []).filter(id => world.residents.some(c => c.id === id));
      if (world.day % 3 !== 0) return no('the Grand Prix is every third day');
      if (world.gp && world.gp.day === world.day) return no('already entered today');
      if (!car || ids.length < 3) return no('no field');
      const score = id => { const c = world.residents.find(x => x.id === id); return -race(c, c, 1).a.time; };
      world.gp = { day: world.day, round: 0, car: car.id, field: [...ids].sort((x, y) => score(x) - score(y)).slice(-3) };
      return { ok: true, result: { field: world.gp.field } };
    }
    case 'race': { // vs a resident car; a.stake replaces the normal prize, a.inputs is the player's live driving
      const rival = world.residents.find(c => c.id === a.rival);
      if (!car || !rival) return no('no such car');
      const gp = world.gp;
      if (a.gp && !(gp && gp.day === world.day && !gp.out && gp.field[gp.round] === rival.id)) return no('not your Grand Prix race');
      if (!a.gp && p.fuel < 1) return no('out of fuel');
      if (!a.gp) p.fuel--;
      const r = race({ ...car, skill: Math.min(.85, .45 + .03 * (p.level || 1)) }, rival, seed, a.inputs), won = r.winner === 'a';
      let coins, levels;
      if (won) {
        coins = (a.stake || ECO.winPay(rival.tier || 1)) + (p.sponsor || 0);
        levels = earn(coins, 20); p.trophies++; p.rep += 3; car.wins = (car.wins || 0) + 1; car.cond = clamp(car.cond - 5, 0, 100);
        rival.losses = (rival.losses || 0) + 1;
      } else {
        coins = ECO.losePay; levels = earn(coins, 5); car.cond = clamp(car.cond - 8, 0, 100); rival.wins = (rival.wins || 0) + 1;
      }
      if (a.gp) { // Grand Prix gauntlet: three races in a row, win them all to run the town
        if (!won) { gp.out = true; world.champion = rival.id; rival.trophies = (rival.trophies || 0) + 1; }
        else if (++gp.round >= gp.field.length) { gp.won = true; world.champion = 'player'; p.trophies++; p.rep += 20; levels.push(...earn(ECO.gpPrize, 100)); coins += ECO.gpPrize; }
      }
      return { ok: true, result: { won, coins, levels, me: r.a, them: r.b, gp: a.gp ? { ...gp } : undefined } };
    }
  }
  return no('unknown action');
}

export { CARS, CLASSES, ECO };
