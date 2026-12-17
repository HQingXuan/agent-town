// Validates and applies town events. No DOM, so Node (Director) and the browser (renderer) share it.

export const POWERS = ['flood', 'lightning', 'rumor', 'swap', 'aliens', 'stranger', 'glitch', 'meteor', 'dinosaur', 'tornado', 'frogs', 'party', 'zombies'];
const MAX_TEXT = 140, MAX_EVENTS = 60;
export const STAGES = ['crush', 'date', 'couple', 'breakup', 'wedding'];

// Field kinds; a trailing '?' means optional.
const TYPES = {
  say:      { who: 'id', text: 'text' },
  move:     { who: 'id', to: 'place' },
  mood:     { who: 'id', delta: 'num', why: 'text?' },
  rel:      { a: 'id', b: 'id', delta: 'num' },
  rumor:    { about: 'id', chain: 'ids' },
  power:    { name: 'power', target: 'name?' },
  prayer:   { who: 'id', text: 'text', grant: 'power', target: 'name?', no: 'text?' },
  invent:   { who: 'id', id: 'slug', spec: 'text' },
  headline: { head: 'text', sub: 'text?' },
  elect:    { who: 'id' },
  faith:    { delta: 'num', why: 'text?' },
  romance:  { a: 'id', b: 'id', stage: 'stage' },
  chapter:  { arc: 'slug', n: 'num' },
};
export const EVENT_TYPES = TYPES;

const fieldOk = (kind, v, ids, places) => ({
  id: () => ids.has(v),
  ids: () => Array.isArray(v) && v.length > 0 && v.every(x => ids.has(x)),
  text: () => typeof v === 'string' && v.length > 0 && v.length <= MAX_TEXT,
  num: () => Number.isFinite(v),
  place: () => places.has(v),
  power: () => POWERS.includes(v),
  name: () => typeof v === 'string' && v.length <= 40,
  slug: () => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v),
  stage: () => STAGES.includes(v),
})[kind]();

export function validOne(e, world) {
  const spec = e && TYPES[e.type];
  if (!spec || !(Number.isFinite(e.at) && e.at >= 0 && e.at <= 1)) return false;
  const ids = new Set(world.citizens.map(c => c.id)), places = new Set(world.places);
  // Romance in this town is between a man and a woman (Alex's call for now).
  if (e.type === 'romance') { const g = id => (world.citizens.find(c => c.id === id) || {}).gender; if (!g(e.a) || g(e.a) === g(e.b)) return false; }
  return Object.entries(spec).every(([k, kind]) =>
    kind.endsWith('?') ? e[k] == null || fieldOk(kind.slice(0, -1), e[k], ids, places) : fieldOk(kind, e[k], ids, places));
}

// Drops anything unknown or malformed, sorts by time, caps the day.
export function validate(events, world) {
  if (!Array.isArray(events)) return [];
  return events.filter(e => validOne(e, world)).sort((a, b) => a.at - b.at).slice(0, MAX_EVENTS);
}

// Applies an event's lasting effect on the world. Visual-only events (say, headline, power, …) change nothing here.
export function apply(world, e) {
  const C = id => world.citizens.find(c => c.id === id);
  switch (e.type) {
    case 'move': C(e.who).location = e.to; break;
    case 'mood': { const c = C(e.who); c.mood = Math.max(0, Math.min(100, c.mood + e.delta)); break; }
    case 'rel': { const a = C(e.a); a.rel = a.rel || {}; a.rel[e.b] = Math.max(-100, Math.min(100, (a.rel[e.b] || 0) + e.delta)); break; }
    case 'faith': world.faith = Math.max(0, Math.min(100, (world.faith ?? 50) + e.delta)); break;
    case 'romance': {
      const a = C(e.a), b = C(e.b), bump = (x, y, d) => { x.rel = x.rel || {}; x.rel[y.id] = Math.max(-100, Math.min(100, (x.rel[y.id] || 0) + d)); };
      const couples = world.couples = (world.couples || []).filter(([x, y]) => e.stage === 'wedding' || e.stage === 'date' || e.stage === 'crush' ? true : ![x, y].some(id => id === a.id || id === b.id));
      if (e.stage === 'crush') a.crush = b.id;
      if (e.stage === 'date') { bump(a, b, 10); bump(b, a, 10); }
      if (e.stage === 'couple') { couples.push([a.id, b.id, 'dating', world.day]); bump(a, b, 15); bump(b, a, 15); }
      if (e.stage === 'breakup') { bump(a, b, -30); bump(b, a, -30); }
      if (e.stage === 'wedding') { const c = couples.find(([x, y]) => [x, y].includes(a.id) && [x, y].includes(b.id)); if (c) c[2] = 'married'; else couples.push([a.id, b.id, 'married']); bump(a, b, 10); bump(b, a, 10); }
      break;
    }
    case 'chapter': world.arcs = { ...world.arcs, [e.arc]: e.n }; break;
    case 'invent': if (!world.inventions.includes(e.id)) world.inventions.push(e.id); break;
    case 'elect': {
      const old = C(world.mayor);
      if (old && old.id !== e.who) old.role = 'Ex-mayor';
      C(e.who).role = 'Mayor'; world.mayor = e.who; break;
    }
  }
  return world;
}
