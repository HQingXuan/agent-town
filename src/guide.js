// What to do next: one clear step for a newcomer, then only what needs attention. Never touches the page.
import { buildCost, buildError, capacity, carCost, contract, expandCost, fleetLimit, has, regular, workers } from './engine.js';
import { BUILDINGS, fit, routeTerms, WORK } from './data/economy.js';
import { CARS } from './data/cars.js';
import { DIVISIONS, ORDERS, orderWork, ROUNDS, TEAMS } from './data/goals.js';
import { carries } from './progress.js';
import { center, regionAt, regions } from './regions.js';

export const money = n => '$' + n.toLocaleString('en-US');
const compact = new Intl.NumberFormat('en-US',{ notation:'compact', maximumSignificantDigits:3 });
export const compactMoney = n => n < 10000 ? money(n) : '$' + compact.format(n);
export const carName = c => `${CARS[c.model].name} #${c.id}`;
export const orderTitle = o => ORDERS[o.kind].name + ': ' + o.goods;
export const cargoText = o => orderWork(o.kind) === 'people' ? `${o.loads} passengers to ${o.goods}` : `${o.loads} loads of ${o.goods}`;
export const routes = town => town.lots.flatMap((l,i) => l && BUILDINGS[l.type].pay ? [i] : []);
export const hasRoom = (town,i) => workers(town,i).length < capacity(town,i);
export const perMinute = (town,car,plot) => { const {pay,seconds} = contract(town,{...car,route:plot}); return 60 * pay / seconds; };
// Open routes first, best earner on top. A car's own route always counts as open.
export const rankRoutes = (town,car) => routes(town).map(plot => ({ plot, full: !hasRoom(town,plot) && regular(car) !== plot, rate: perMinute(town,car,plot) }))
  .sort((a,b) => a.full - b.full || b.rate - a.rate);
// What a car would earn at the best route with room, or at the best route of all when every one is full.
export const bestRate = (town,car) => rankRoutes(town,{ ...car, route: null })[0];
const workAt = (town,i) => BUILDINGS[town.lots[i].type].work;
// A car on the wrong kind of work, and an open place for the other kind that pays it at least half as much again.
export function misfit(town) {
  for (const car of town.cars) {
    const at = regular(car);
    if (car.job || at == null) continue;
    const here = workAt(town,at), other = here === 'cargo' ? 'people' : 'cargo';
    if (fit(car.model)[other] <= fit(car.model)[here]) continue;
    const best = rankRoutes(town,car).find(r => !r.full && workAt(town,r.plot) === other);
    if (best?.rate >= 1.5 * perMinute(town,car,at)) return { car, plot: best.plot, work: other, gain: best.rate - perMinute(town,car,at) };
  }
  return null;
}
const trip = (town,o,c) => contract(town,{...c,route:o.plot}).seconds;
export const crew = (town,o) => town.cars.filter(c => c.job === o.id);
// Cars that may take an order, parked ones first, then those that finish it soonest.
export const candidates = (town,o) => town.cars.filter(c => !c.job && ORDERS[o.kind].fits(c)).sort((a,b) =>
  (a.route != null) - (b.route != null) || trip(town,o,a)/carries(o,a) - trip(town,o,b)/carries(o,b));
const canFinish = (town,o,left) => candidates(town,o).some(c => Math.floor(left/trip(town,o,c)) * carries(o,c) >= o.loads - o.done);
// The last moment to send a car, with ten seconds to react, or the last half minute.
const urgent = (town,o) => o.left < 30 || canFinish(town,o,o.left) && !canFinish(town,o,o.left-10);

const PAYBACK = 8;
// Places are scarce, so take the biggest gain that pays back within six minutes, or else the quickest payback.
const pays = o => o.cost <= PAYBACK * o.gain;
const byWorth = (a,b) => pays(b) - pays(a) || (pays(a) ? b.gain - a.gain : a.cost/a.gain - b.cost/b.gain);
// The purchase to make next, among those affordable within a minute. "total" includes the car that fills a new place.
export function growth(town) {
  const options = [], used = model => ({ model, cond: 90, up: {} });
  const add = (cost,gain,total,step) => options.push({ price: cost, cost: total, gain, step });
  const soon = town.cash + town.cars.reduce((sum,c) => sum + (c.route == null ? 0 : perMinute(town,c,c.route)),0);
  const models = Object.keys(CARS).filter(m => !CARS[m].barn), idle = town.cars.some(c => c.route == null);
  const cheapest = Math.min(...models.map(m => carCost(town,m)));
  const open = routes(town).filter(i => hasRoom(town,i)), room = town.cars.length < fleetLimit(town);
  const minute = n => '+' + money(Math.round(n)) + '/min';
  // The best car for a new place on this town's routes, with what it costs.
  const filler = (t,plot) => models.map(m => ({ cost: carCost(town,m), gain: perMinute(t,used(m),plot) }))
    .filter(o => o.cost <= Math.max(soon,cheapest)).sort(byWorth)[0];
  const withLot = (i,lot) => { const lots = town.lots.slice(); lots[i] = lot; return { ...town, lots }; };
  if (open.length && !idle && room) {
    for (const m of models) {
      const best = rankRoutes(town,used(m)).find(r => !r.full), gain = best.rate, cost = carCost(town,m), b = BUILDINGS[town.lots[best.plot].type];
      add(cost,gain,cost,['Fleet','Buy another car',`Your ${b.name.toLowerCase()} has a free place. ${CARS[m].name} would earn about ${minute(gain)} with ${WORK[b.work].toLowerCase()}.`,'Buy car','buyMenu']);
    }
  }
  if (!open.length || !room) {
    for (const i of routes(town)) {
      const lot = town.lots[i], cost = expandCost(lot), b = BUILDINGS[lot.type];
      if (lot.level >= 3) continue;
      const bigger = withLot(i,{ ...lot, level: lot.level+1 }), car = filler(bigger,i), fits = town.cars.length < fleetLimit(bigger);
      const uplift = workers(town,i).reduce((sum,c) => sum + perMinute(bigger,c,i) - perMinute(town,c,i),0);
      add(cost,uplift + (fits || idle ? car.gain : 0),cost + (fits && !idle ? car.cost : 0),
        ['Build',`Expand your ${b.name.toLowerCase()}`,(room ? 'Every route is full.' : 'Your fleet is full.') + ' This adds a parking space, room for one more car and 25% more pay.','Expand','plot',i]);
    }
    const plot = town.lots.indexOf(null);
    if (plot >= 0 && (room || idle)) for (const type of Object.keys(BUILDINGS)) if (BUILDINGS[type].pay) {
      const cost = buildCost(town,type), base = routeTerms(BUILDINGS[type],regionAt(town,plot)), car = filler(withLot(plot,{ type, level: 1 }),plot);
      add(cost,car.gain,cost + (idle ? 0 : car.cost),['Build',`Next business: ${BUILDINGS[type].name.toLowerCase()}`,
        `Every route is full. This one is for ${WORK[BUILDINGS[type].work].toLowerCase()} and pays ${money(Math.round(base.pay))} a trip.${BUILDINGS[type].best ? ` Best with ${BUILDINGS[type].best}.` : ''}`,`Build · ${money(cost)}`,'choose',type]);
    }
  }
  const land = regions.filter(r => r !== center).sort((a,b) => a.cost-b.cost)[0];
  if (town.districts.length === 1 && (!options.length || town.cars.length >= 6))
    options.push({ price: land.cost, cost: 0, gain: Infinity, step: ['Build','Expand to a second district',
    `${land.name} adds ${land.plots.length} plots and room for more cars.`,'See districts','land'] });
  if (!options.length) return null;
  const near = options.filter(o => o.price <= soon).sort(byWorth)[0] ?? options.sort((a,b) => a.price-b.price)[0];
  const short = near.price - town.cash;
  if (short > 0) near.step[2] += ` ${money(short)} to go.`;
  return near;
}

// goal: the step to show once nothing else needs attention.
export function nextStep(town, { tab, placing, goal } = {}) {
  const idle = town.cars.find(c => c.route == null), free = routes(town).some(i => hasRoom(town,i));
  const working = town.cars.filter(c => c.route != null).length, learning = town.districts.length === 1 || town.cars.length < 12; // then the player knows the game
  // Trucks earn little with passengers, so a passenger order is only worth sending them if it can be finished.
  const waiting = town.orders.filter(o => !crew(town,o).length && candidates(town,o).length && (orderWork(o.kind) === 'cargo' || canFinish(town,o,o.left)));
  const order = waiting.find(o => urgent(town,o)) ?? waiting[0];
  const orderStep = order && tab !== 'Orders' && ['Orders',orderTitle(order),canFinish(town,order,order.left) ?
    'Finish in time for a ' + money(order.bonus) + ' bonus.' : 'About to end. Each trip still earns normal pay.','See orders','tab','Orders'];
  if (orderStep && urgent(town,order)) return orderStep;
  if (placing) return ['Build','Place your ' + BUILDINGS[placing].name.toLowerCase(),'Choose a + on the map to build for ' + money(buildCost(town,placing)) + '. Roads connect automatically.','Cancel','cancel'];
  if (!has(town,'factory')) return ['Build','Start with a car factory','Your factory sells cars and parks your fleet.','Build factory','choose','factory'];
  if (!town.cars.length) return ['Fleet','Buy your first car','Choose a workhorse for deliveries or a quick car for racing.','Buy car','buyMenu'];
  if (!routes(town).length) return ['Build','Open a delivery route','Build a depot, then assign a car to start earning.','Build depot','choose','depot'];
  if (town.offer) return ['Week','Week ' + town.week + ': choose a boost',`Pick one of ${town.offer.length > 2 ? 'three' : 'two'}. It lasts for the rest of this town.`,'Choose','weekMenu'];
  const race = town.season.wait === 0 && tab !== 'Race' && ['Race','Race day against ' + TEAMS[town.season.round].town,DIVISIONS[town.season.div].name + ' · Round ' + (town.season.round+1) + ' of ' + ROUNDS + '. Any car can go. A working one returns to its route.','Go to race','tab','Race'];
  if (race && working >= 6) return race;
  if (idle && free) return ['Fleet','Put a car to work','Choose a business for ' + carName(idle) + '. Deliveries repeat until you recall it.','Assign route','route',idle.id];
  const delivered = learning && town.cars.some(c => c.earned);
  if (delivered) {
    const worn = town.cars.reduce((a,b) => a.cond < b.cond ? a : b);
    if (worn.cond < 70 && !has(town,'shop') && !buildError(town,'shop')) return ['Build','Open a maintenance shop',carName(worn) + ' is wearing out, and worn cars deliver slower.','Build · ' + money(buildCost(town,'shop')),'choose','shop'];
    if (worn.cond < 50 && has(town,'shop')) return ['Fleet','Repair ' + carName(worn),'Worn cars deliver slower. A repair brings it back to full speed.','Repair','manage',worn.id];
  }
  const grow = delivered && growth(town);
  if (grow && grow.price <= town.cash) return grow.step;
  if (orderStep) return orderStep;
  if (race) return race;
  if (town.wrecks.length && !has(town,'shop') && !buildError(town,'shop')) return ['Build','Restore your barn find','A maintenance shop can bring back the ' + CARS[town.wrecks[0].model].name + '.','Build · ' + money(buildCost(town,'shop')),'choose','shop'];
  if (town.wrecks.length && tab !== 'Fleet') return ['Fleet','A wreck is waiting','Restore the ' + CARS[town.wrecks[0].model].name + ' to add it to your fleet.','View find','tab','Fleet'];
  const wrong = misfit(town);
  if (wrong) return ['Fleet','Move ' + carName(wrong.car),`It would earn about ${money(Math.round(wrong.gain))}/min more with ${WORK[wrong.work].toLowerCase()} at your ${BUILDINGS[town.lots[wrong.plot].type].name.toLowerCase()}.`,'Change route','route',wrong.car.id];
  if (grow) return grow.step;
  if (idle) return ['Build','Add delivery capacity','Select a business on the map to expand it, or build another.','Build','tab','Build'];
  return goal ?? ['Fleet','Your fleet is working','Each completed round trip pays automatically.','View fleet','tab','Fleet'];
}
