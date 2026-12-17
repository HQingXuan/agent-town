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

// One run down the 400 m strip. skill 0..1 only changes the reaction time.
export function run(car, skill, r) {
  const s = stats(car), cf = 0.6 + 0.4 * car.cond / 100;
  const accel = s.power * cf * (1 + 0.03 * s.grip) / s.weight * 40, reaction = 0.15 + 0.35 * (1 - skill) * r;
  return { accel, reaction, time: Math.sqrt(800 / accel) + reaction };
}

// Same seed, same result. Returns both runs; the lower time wins.
export function race(a, b, seed) {
  const r = rng(seed), ra = run(a, a.skill ?? 0.5, r()), rb = run(b, b.skill ?? 0.5, r());
  return { a: ra, b: rb, winner: ra.time <= rb.time ? 'a' : 'b' };
}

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
    case 'race': { // vs a resident car; a.stake replaces the normal prize
      const rival = world.residents.find(c => c.id === a.rival);
      if (!car || !rival) return no('no such car');
      if (p.fuel < 1) return no('out of fuel');
      p.fuel--;
      const r = race({ ...car, skill: 0.5 }, rival, seed), won = r.winner === 'a';
      let coins, levels;
      if (won) {
        coins = (a.stake || ECO.winPay(rival.tier || 1)) + (p.sponsor || 0);
        levels = earn(coins, 20); p.trophies++; p.rep += 3; car.wins = (car.wins || 0) + 1; car.cond = clamp(car.cond - 5, 0, 100);
        rival.losses = (rival.losses || 0) + 1;
      } else {
        coins = ECO.losePay; levels = earn(coins, 5); car.cond = clamp(car.cond - 8, 0, 100); rival.wins = (rival.wins || 0) + 1;
      }
      return { ok: true, result: { won, coins, levels, me: r.a, them: r.b } };
    }
  }
  return no('unknown action');
}

export { CARS, CLASSES, ECO };
