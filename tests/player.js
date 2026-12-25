// Simulated players that work toward their active goals. Shared by the goal tests and the pacing runs.
import * as E from '../src/engine.js';
import { act, activeGoals, can, projectBoard, tick } from '../src/goals.js';
import { confirm, plan } from '../src/commands.js';
import { CARS } from '../src/data/cars.js';
import { BUILDINGS, PAINTS } from '../src/data/economy.js';
import { ORDERS, PERKS, TECH } from '../src/data/goals.js';
import { candidates, crew, growth, hasRoom, perMinute, routes } from '../src/guide.js';
import { hpPerTonne } from '../src/race.js';
import { regionAt, regions } from '../src/regions.js';

const shape = c => CARS[c.model].shape;
const place = (t,o,test = () => false) => { // a site of this type and district with a free place, made if needed
  const fits = i => t.lots[i] && BUILDINGS[t.lots[i].type].pay && (!o.type || t.lots[i].type === o.type) && (!o.region || regionAt(t,i).id === o.region);
  const mine = [...t.lots.keys()].filter(fits), open = !o.another && mine.find(i => hasRoom(t,i));
  if (open != null && open !== false) return open;
  const small = mine.find(i => t.lots[i].level < 3);
  if (!o.another && small != null && act(t,{ type: 'expand', plot: small }).ok) return small;
  const empty = t.lots.findIndex((l,i) => !l && (!o.region || regionAt(t,i).id === o.region));
  if (empty >= 0) return act(t,{ type: 'build', building: o.type ?? 'market', plot: empty }).ok ? empty : null;
  // No land left: clear one of the most common other sites there.
  const twins = i => t.lots.filter((l,j) => l?.type === t.lots[i].type && regionAt(t,j) === regionAt(t,i)).length;
  const spare = o.type && [...t.lots.keys()].filter(i => t.lots[i] && t.lots[i].type !== 'factory' && t.lots[i].type !== 'shop' && !fits(i) && (!o.region || regionAt(t,i).id === o.region))
    .sort((a,b) => twins(b) - twins(a) || E.workers(t,a).length - E.workers(t,b).length)[0];
  if (spare != null) {
    for (const c of t.cars.filter(c => E.regular(c) === spare)) { act(t,{ type: 'assign', car: c.id, plot: null }); if (c.route != null) act(t,{ type: 'assign', car: c.id, plot: null }); }
    if (act(t,{ type: 'remove', plot: spare }).ok) return act(t,{ type: 'build', building: o.type, plot: spare }).ok ? spare : null;
  }
  const out = t.cars.find(c => !c.job && mine.includes(c.route) && !test(c)), at = out?.route; // swap out a car that doesn't help
  if (out) { act(t,{ type: 'assign', car: out.id, plot: null }); return at; }
  return null;
};
export function makeRoom(t) { // sells the most common ordinary car
  if (t.cars.length < E.fleetLimit(t)) return true;
  const n = c => t.cars.filter(o => o.model === c.model).length;
  const c = t.cars.filter(c => !c.job && !c.vintage).sort((a,b) => n(b) - n(a))[0];
  if (!c) return false;
  if (c.route != null) act(t,{ type: 'assign', car: c.id, plot: null });
  return act(t,{ type: 'sell', car: c.id }).ok;
}
// Cars already helping another active goal are the last to be moved.
const HOME = { 'maple-street': 'heights', 'harbor-muscle': 'port', 'field-fresh': 'valley', 'neon-nights': 'bay', 'snow-grip': 'onsen', 'island-parade': 'island' };
const helping = (t,c) => c.route != null && activeGoals(t).some(g => HOME[g.id] === regionAt(t,c.route).id);
const get = (t,test) => { // an owned car that passes, or a new one
  const mine = t.cars.filter(c => !c.job && test(c));
  if (mine.length) return mine.sort((a,b) => (a.route != null) - (b.route != null) || helping(t,a) - helping(t,b))[0];
  const m = Object.keys(CARS).filter(m => !CARS[m].barn && test({ model: m, cond: 100, up: {} })).sort((a,b) => CARS[a].price - CARS[b].price)[0];
  return m && t.cash > E.carCost(t,m) * 1.2 && makeRoom(t) ? act(t,{ type: 'buy', model: m, paint: PAINTS[t.nextId % 7] }).result : null;
};
const send = (t,o,test,keep) => {
  if (o.region && !t.districts.includes(o.region)) return act(t,{ type: 'purchaseLand', region: o.region });
  if (t.cars.some(c => c.job && test(c)) && !t.cars.some(c => !c.job && test(c))) return; // wait until it is back
  const c = get(t,test), plot = c && place(t,o,keep);
  if (plot != null) act(t,{ type: 'assign', car: c.id, plot });
};
const missing = (t,o,shapes) => shapes.find(s => !t.cars.some(c => shape(c) === s && E.regular(c) != null &&
  (!o.type || t.lots[E.regular(c)].type === o.type) && (!o.region || regionAt(t,E.regular(c)).id === o.region)));
const fitOut = (t,o,shapes) => { const s = missing(t,o,shapes); if (s) send(t,o,c => shape(c) === s && !(E.regular(c) != null && o.type === t.lots[E.regular(c)].type)); };
const paintAll = (t,cars) => cars.forEach((c,i) => act(t,{ type: 'repaint', car: c.id, paint: PAINTS[i % 7] }));
const staffIn = (t,region) => t.cars.filter(c => E.regular(c) != null && regionAt(t,E.regular(c)).id === region);

// What a player who has read the goal would do next. One small step at a time.
export const HOW = {
  'first-shift': t => routes(t).every(i => t.lots[i].type === 'depot') ? send(t,{ type: 'market' },() => true) : 0,
  'good-as-new': t => act(t,{ type: 'repair', car: [...t.cars].sort((a,b) => a.cond - b.cond)[0]?.id }),
  'new-colors': t => can(t,'booth') ? paintAll(t,t.cars) : get(t,c => !c.up || !t.cars.includes(c)),
  'good-neighbors': t => t.districts[1] ? place(t,{ region: t.districts[1], type: ['depot','market','freight'][t.lots.filter(Boolean).length % 3] }) : act(t,{ type: 'purchaseLand', region: 'heights' }),
  'team-colors': t => { const i = routes(t).find(i => E.workers(t,i).length >= 3); if (i != null) for (const c of E.workers(t,i)) act(t,{ type: 'repaint', car: c.id, paint: PAINTS[0] }); },
  'right-tool': t => { for (const [type,s] of [['depot','pickup'],['market','van'],['freight','semi']]) fitOut(t,{ type },[s]); },
  'fine-tuned': t => { for (const part of ['engine','turbo','tires','weight']) act(t,{ type: 'upgrade', car: [...t.cars].sort((a,b) => Object.keys(b.up).length - Object.keys(a.up).length || a.id - b.id)[0].id, part }); },
  'first-fares': t => fitOut(t,{ type: 'taxi' },['kei','hatch','sedan']),
  'bus-lines': t => { const d = t.districts.slice(0,2); if (!d[1]) act(t,{ type: 'purchaseLand', region: 'heights' }); for (const region of d) if (!staffIn(t,region).some(c => shape(c) === 'bus' && t.lots[E.regular(c)].type === 'bus')) send(t,{ type: 'bus', region },c => shape(c) === 'bus' && !(E.regular(c) != null && t.lots[E.regular(c)].type === 'bus')); },
  'grand-arrival': t => fitOut(t,{ type: 'hotel' },['limo','muscle','coupe']),
  'maple-street': t => { const has = new Set(t.lots.flatMap((l,i) => l && BUILDINGS[l.type].pay && regionAt(t,i).id === 'heights' ? [l.type] : [])); const type = ['depot','market','freight','airport'].find(b => !has.has(b)); if (!t.districts.includes('heights')) act(t,{ type: 'purchaseLand', region: 'heights' }); else if (type) place(t,{ region: 'heights', type }); },
  'harbor-muscle': t => { const here = new Set(staffIn(t,'port')); send(t,{ region: 'port' },c => ['pickup','van','semi'].includes(shape(c)) && !here.has(c),c => ['pickup','van','semi'].includes(shape(c))); },
  'field-fresh': t => {
    if (!t.districts.includes('valley')) return act(t,{ type: 'purchaseLand', region: 'valley' });
    const shops = routes(t).filter(i => t.lots[i].type === 'market' && regionAt(t,i).id === 'valley'), vans = i => E.workers(t,i).some(c => shape(c) === 'van');
    const at = shops.find(i => !vans(i)), taken = new Set(shops.flatMap(i => E.workers(t,i)));
    if (at == null) return place(t,{ type: 'market', region: 'valley', another: true });
    const van = get(t,c => shape(c) === 'van' && !taken.has(c));
    if (!hasRoom(t,at)) act(t,{ type: 'assign', car: E.workers(t,at).find(c => !c.job)?.id, plot: null });
    if (van) act(t,{ type: 'assign', car: van.id, plot: at });
  },
  'neon-nights': t => { const s = ['coupe','muscle','super'].find(s => !staffIn(t,'bay').some(c => shape(c) === s)); send(t,{ region: 'bay' },c => shape(c) === s); },
  'snow-grip': t => { const here = staffIn(t,'onsen'); if (here.length < 6) send(t,{ region: 'onsen' },c => !here.includes(c)); for (const c of here.slice(0,6)) if (CARS[c.model].grip + (c.up.tires || 0) < 8) act(t,{ type: 'upgrade', car: c.id, part: 'tires' }); },
  'island-parade': t => { const here = staffIn(t,'island'); if (here.length < 6) send(t,{ region: 'island' },c => !here.includes(c)); paintAll(t,here); },
  'grand-tour': t => {
    const next = regions.find(r => !t.districts.includes(r.id));
    if (next) return t.cash > next.cost * 1.5 && act(t,{ type: 'purchaseLand', region: next.id });
    const [id,seen] = Object.entries(t.goals.tour).sort((a,b) => b[1].length - a[1].length || a[0] - b[0])[0] ?? [], c = t.cars.find(c => c.id === +id);
    const go = regions.find(r => !seen?.includes(r.id));
    if (!c || c.job || go && c.route != null && regionAt(t,c.route).id === go.id) return;
    const plot = go && place(t,{ region: go.id }); if (plot != null) act(t,{ type: 'assign', car: c.id, plot });
  },
  'seven-doorbells': t => { const r = regions.find(r => !t.districts.includes(r.id)); if (r) return t.cash > r.cost * 1.5 && act(t,{ type: 'purchaseLand', region: r.id });
    const quiet = regions.find(r => !t.goals.doors.includes(r.id)); if (quiet && !staffIn(t,quiet.id).length) place(t,{ region: quiet.id }); },
  'open-garage': t => { get(t,c => !t.goals.points[c.model]); },
  'every-ride': t => { for (const [k,o] of Object.entries(ORDERS)) if (o.work === 'people') get(t,o.fits); if (!routes(t).some(i => BUILDINGS[t.lots[i].type].work === 'people')) place(t,{ type: 'taxi' }); },
};
for (const [id,kind] of [['heavy-hands','heavy'],['still-hot','express'],['gold-service','prestige']]) HOW[id] = t => get(t,ORDERS[kind].fits);
const RACERS = { 'wrong-tool': ['van','bus','limo','semi'] };
export const pursue = t => { for (const g of activeGoals(t)) if (E.has(t,'shop') || g.id === 'first-shift') HOW[g.id]?.(t); };

export function raceDay(t) {
  if (!t.season.sponsor) act(t,{ type: 'sponsor', sponsor: ['orders','wins','rain'].find(id => !t.goals.sponsors.includes(id)) ?? 'orders' });
  if (t.season.wait > 0 || !t.cars.length) return;
  const goals = activeGoals(t).map(g => g.id), shapes = goals.map(id => RACERS[id]).find(Boolean);
  const best = list => list.sort((a,b) => hpPerTonne(b) - hpPerTonne(a))[0];
  const c = shapes && best(t.cars.filter(c => shapes.includes(shape(c)))) || goals.includes('open-garage') && best(t.cars.filter(c => !t.goals.points[c.model])) || best([...t.cars]);
  if (shapes && !shapes.includes(shape(c))) get(t,c => shapes.includes(shape(c)));
  for (const part of ['weight','engine','turbo','tires','nitro','aero']) if (150 * 1.8 ** (c.up[part] || 0) < t.cash * .05) act(t,{ type: 'upgrade', car: c.id, part });
  const untried = goals.includes('tire-test') && ['slicks','balanced','wets'].find(id => !t.goals.tires.includes(id + (t.season.rain >= 50 ? ' wet' : ' dry')));
  return act(t,{ type: 'race', car: c.id, setup: untried ? untried : t.season.rain <= 30 ? 'slicks' : t.season.rain >= 70 ? 'wets' : 'balanced' });
}
// Pays the first project that isn't being built. With every district bought, a third of the cash goes there each time.
export function invest(t) {
  const p = projectBoard(t).find(p => !p.left), rest = p && p.cost - p.paid;
  if (p && (t.cash > rest || t.districts.length === regions.length)) act(t,{ type: 'fund', project: p.id, amount: t.cash > rest ? rest : t.cash * .3 });
}

export const chooseBoost = t => { if (t.offer) act(t,{ type: 'perk', perk: t.offer.find(id => PERKS[id].max && !t.perks[id]) ?? t.offer[0] }); };
// Restores each model once and sells the rest.
export function restoreFinds(t) {
  for (const w of [...t.wrecks]) {
    if (!E.has(t,'shop') || t.cash < E.wreckCost(w) * 2) continue;
    if (w.step === 2) makeRoom(t);
    act(t,t.goals.restored.includes(w.model) ? { type: 'scrap', wreck: w.id } : { type: 'restore', wreck: w.id });
  }
}

// A plain regular player: looks every few seconds, follows the guide for growth and the goals for everything else.
export function play(t,minutes,{ every = 12, goals = true, seen = () => {} } = {}) {
  let told = 0;
  for (let clock = 0; clock < minutes * 60; clock += every) {
    for (let s = 0; s < every; s++) for (const n of tick(t,1).news) if (n.type !== 'goal') seen(n,(clock + s) / 60);
    for (; told < t.goals.done.length; told++) seen({ type: 'goal', id: t.goals.done[told] },clock / 60);
    chooseBoost(t);
    for (const tech of Object.keys(TECH)) act(t,{ type: 'research', tech });
    raceDay(t);
    restoreFinds(t);
    for (const o of [...t.orders]) if (!crew(t,o).length) { const c = candidates(t,o)[0]; if (c) act(t,{ type: 'dispatch', car: c.id, order: o.id }); }
    if (!E.has(t,'factory')) act(t,{ type: 'build', building: 'factory', plot: t.lots.indexOf(null) });
    if (!t.cars.length) act(t,{ type: 'buy', model: 'rusty-pickup' });
    if (!routes(t).length) act(t,{ type: 'build', building: 'depot', plot: t.lots.indexOf(null) });
    if (!E.has(t,'shop') && t.cars.length > 3) place(t,{ type: 'shop' });
    if (t.cars.some(c => c.cond < 50)) { const p = plan(t,{ type: 'repair' }); if (p.ok) confirm(t,p); }
    if (goals) pursue(t);
    const fill = plan(t,{ type: 'fill' }); if (fill.ok) confirm(t,fill);
    grow(t);
    if (goals) invest(t);
  }
  return t;
}
function grow(t) {
  const land = regions.filter(r => !t.districts.includes(r.id)).sort((a,b) => a.cost - b.cost)[0];
  if (land && t.cars.length > 6 && t.cash > land.cost * 1.5) act(t,{ type: 'purchaseLand', region: land.id });
  const next = growth(t);
  if (!next || next.price > t.cash) return;
  const [,,hint,,cmd,value] = next.step;
  if (cmd === 'plot') act(t,{ type: 'expand', plot: value });
  if (cmd === 'choose') act(t,{ type: 'build', building: value, plot: t.lots.indexOf(null) });
  if (cmd === 'buyMenu') { const p = plan(t,{ type: 'hire', model: Object.keys(CARS).find(m => hint.includes(CARS[m].name)), paint: PAINTS[0] }); if (p.ok) confirm(t,p); }
}
