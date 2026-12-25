// One command for many cars. plan() only looks and says what it would do; confirm() does exactly that, or nothing.
import { capacity, carCost, fleetLimit, has, reserve, workers } from './engine.js';
import { CARS } from './data/cars.js';
import { repairCost } from './data/economy.js';
import { bestRate, hasRoom, perMinute, routes } from './guide.js';
import { act } from './goals.js';
import { discount } from './progress.js';

const no = error => ({ ok: false, error });
const PLANS = {
  // Best earner first, over every parked car and free place.
  fill(town) {
    const parked = town.cars.filter(c => c.route == null), free = new Map(routes(town).map(i => [i,capacity(town,i) - workers(town,i).length]));
    if (!parked.length) return no('No car is parked');
    const pairs = parked.flatMap(c => [...free].filter(([,n]) => n > 0).map(([plot]) => ({ car: c.id, plot, rate: perMinute(town,c,plot) })));
    if (!pairs.length) return no('Every place is taken');
    const rows = [], sent = new Set();
    for (const p of pairs.sort((a,b) => b.rate - a.rate)) {
      if (sent.has(p.car) || !free.get(p.plot)) continue;
      sent.add(p.car); free.set(p.plot,free.get(p.plot) - 1); rows.push(p);
    }
    return { rows, left: parked.length - rows.length, cost: 0, steps: rows.map(({ car, plot }) => ({ type: 'assign', car, plot })) };
  },
  // Most worn first, as far as the money goes.
  repair(town) {
    if (!has(town,'shop')) return no('Build a maintenance shop');
    const worn = town.cars.filter(c => c.cond < 100).sort((a,b) => a.cond - b.cond), rows = [];
    if (!worn.length) return no('Every car is in top condition');
    let cost = 0;
    for (const c of worn) {
      const price = discount(town,repairCost(c));
      if (cost + price > town.cash - reserve(town)) continue;
      cost += price; rows.push({ car: c.id, price });
    }
    if (!rows.length) return no('Not enough cash');
    return { rows, left: worn.length - rows.length, cost, steps: rows.map(({ car }) => ({ type: 'repair', car })) };
  },
  // Without a plot the new car takes the open route where it earns most.
  hire(town,{ model, paint, plot }) {
    if (!has(town,'factory')) return no('Build a car factory first');
    if (!Object.hasOwn(CARS,model) || CARS[model].barn) return no('Unknown car');
    if (town.cars.length >= fleetLimit(town)) return no('Fleet is full');
    const car = { model, cond: 100, up: {}, route: null }, cost = carCost(town,model);
    const best = plot == null ? bestRate(town,car) : routes(town).includes(plot) && { plot, full: !hasRoom(town,plot), rate: perMinute(town,car,plot) };
    if (!best) return no('Choose a business');
    if (best.full) return no('Every place is taken');
    if (town.cash - cost < reserve(town,'car')) return no('Not enough cash');
    return { rows: [{ model, plot: best.plot, rate: best.rate }], left: 0, cost,
      steps: [{ type: 'buy', model, paint },{ type: 'assign', car: town.nextId, plot: best.plot }] };
  },
};
// What each model would cost and earn at one place, best earner first.
export const hires = (town,plot) => Object.keys(CARS).filter(m => !CARS[m].barn).map(model => ({ ...plan(town,{ type: 'hire', model, plot }), model,
  cost: carCost(town,model), rate: perMinute(town,{ model, cond: 100, up: {} },plot) })).sort((a,b) => b.rate - a.rate || a.cost - b.cost);
// ask: { type: 'fill' }, { type: 'repair' } or { type: 'hire', model, paint, plot }. Changes nothing.
export function plan(town,ask) {
  const p = Object.hasOwn(PLANS,ask.type) ? PLANS[ask.type](town,ask) : no('Unknown command');
  return p.error ? p : { ok: true, ask, ...p };
}
// The clock may have moved on since the preview, so the same plan must still hold.
export function confirm(town,shown) {
  const now = plan(town,shown.ask);
  if (!now.ok) return now;
  if (now.cost !== shown.cost || JSON.stringify(now.steps) !== JSON.stringify(shown.steps)) return no('The town has changed. Check the new preview.');
  const news = [];
  for (const step of now.steps) {
    const r = act(town,step);
    if (!r.ok) return { ...r, news };
    news.push(...(r.news ?? []));
  }
  return { ok: true, result: now, news };
}
