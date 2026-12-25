// Only player commands change construction, fleet ownership or assignments.
import { CARS } from './data/cars.js';
import { BUILDINGS, PAINTS, PARTS, repairCost, sellPrice, upgradeCost } from './data/economy.js';
import { DIVISIONS, ORDERS, orderWork, PERKS, RESTORE, SETUPS, SPONSORS, TECH } from './data/goals.js';
import { race } from './race.js';
import { carries, closeOrder, contract, deliver, discount, findWreck, fresh, knows, passTime, perk, release, rivalAt, roll, scoreRound, settle, sponsor, wear } from './progress.js';
export { contract };
import { center, factorySpaces, districtSpaces, regionById } from './regions.js';

export const LOTS = center.plots.length, FLEET_LIMIT = factorySpaces;
export const fleetLimit = town => FLEET_LIMIT + districtSpaces * (town.districts.length - 1);
export function newTown() {
  return { cash: 2000, districts: [center.id], lots: Array(LOTS).fill(null), cars: [], nextId: 1, wins: 0, starts: 0, cups: 0, ...fresh() };
}
export const has = (town, type) => town.lots.some(lot => lot?.type === type);
// A car on an order keeps its regular slot until it returns.
export const regular = c => c.job ? c.back : c.route;
export const workers = (town, index) => town.cars.filter(c => regular(c) === index);
export const capacity = (town, index) => town.lots[index].level + perk(town, 'dock');
export const partLimit = town => knows(town, 'works') ? 8 : 5;
export const wreckCost = w => Math.round(CARS[w.model].price * RESTORE[w.step].cost);
export const wreckWorth = w => Math.round(CARS[w.model].price * RESTORE[w.step].worth);
export const expandCost = lot => Math.round(BUILDINGS[lot.type].cost * lot.level * .6);

// What the regular routes earn. A car away on an order still counts, because it comes back.
export function income(town) {
  return Math.round(town.cars.reduce((sum, c) => {
    if (regular(c) == null) return sum;
    const { pay, seconds } = contract(town, { ...c, route: regular(c) });
    return sum + 60 * pay / seconds;
  }, 0));
}

// A passenger order needs no more cars once the seats on the way are enough.
export function staffed(town, order) {
  const crew = town.cars.filter(c => c.job === order.id), left = order.loads - order.done;
  return orderWork(order.kind) === 'people' ? crew.reduce((sum, c) => sum + carries(order, c), 0) >= left : crew.length >= left;
}

// Work repeats only for assigned cars. Wear slows a route but never strands the player.
export function advance(town, dt) {
  const payouts = [];
  for (const c of town.cars) {
    let left = dt;
    while (left > 0 && c.route != null) {
      const { pay, seconds } = contract(town, c);
      const remaining = (1 - c.progress) * seconds;
      if (left < remaining) { c.progress += left / seconds; break; }
      left -= remaining;
      c.progress = 0;
      c.cond = Math.max(0, c.cond - wear(town));
      c.earned += pay;
      town.cash += pay;
      const lot = c.route, order = c.job && deliver(town, c);
      payouts.push(order ? { car: c.id, lot, pay: pay + order.bonus, order } : { car: c.id, lot, pay });
    }
  }
  return payouts;
}

// Growth gets dearer, so a rich town still has to choose. The first business and car stay at list price.
export const buildCost = (town, type) => {
  const b = BUILDINGS[type], open = town.lots.filter(l => l && BUILDINGS[l.type].pay).length;
  return Math.round(b.cost * (b.pay ? 1 + open : 1));
};
export const carCost = (town, model) => Math.round(CARS[model].price * (1 + .15 * town.cars.length));

// The whole simulation step: deliveries first, then orders, boosts, finds and the race calendar.
export function tick(town, dt) {
  const payouts = advance(town, dt), news = passTime(town, dt, payouts.length);
  if (knows(town, 'crew') && has(town, 'shop')) for (const c of town.cars) {
    const cost = discount(town, repairCost(c));
    if (c.cond < 50 && town.cash - cost >= reserve(town)) { town.cash -= cost; c.cond = 100; }
  }
  return { payouts, news };
}

const cheapest = Math.min(...Object.values(CARS).filter(m => !m.barn).map(m => m.price));
// Keep enough money and land to establish at least one paying route.
export function reserve(town, adding) {
  const needsCar = !town.cars.length && adding !== 'car';
  const needsRoute = !town.lots.some(l => l && BUILDINGS[l.type].pay) && !BUILDINGS[adding]?.pay;
  return (needsCar ? cheapest : 0) + (needsRoute ? BUILDINGS.depot.cost : 0);
}
export function buildError(town, type) {
  if (!Object.hasOwn(BUILDINGS, type)) return 'Unknown building';
  const b = BUILDINGS[type];
  if (type !== 'factory' && !has(town, 'factory')) return 'Build a car factory first';
  if (!b.pay && has(town, type)) return 'Already built';
  if (!town.lots.includes(null)) return 'All plots are full';
  const cost = buildCost(town, type);
  if (town.cash < cost) return 'Not enough cash';
  if (town.cash - cost < reserve(town, type)) return 'Keep enough for a car and delivery route';
  return '';
}

export function landError(town, id) {
  const region = regionById(id);
  if (!region || town.districts.includes(id)) return 'District unavailable';
  if (!has(town,'factory')) return 'Build a car factory first';
  if (town.cash < region.cost) return 'Not enough cash';
  if (town.cash - region.cost < reserve(town)) return 'Keep enough for a car and delivery route';
  return '';
}

function addCar(town, model, paint) {
  const car = { id: town.nextId++, model, paint: PAINTS.includes(paint) ? paint : PAINTS[0],
    cond: 100, up: {}, route: null, progress: 0, earned: 0, wins: 0 };
  town.cars.push(car);
  return car;
}

const no = error => ({ ok: false, error });
const ok = result => ({ ok: true, result });
export function act(town, a) {
  const c = town.cars.find(car => car.id === a.car);
  const validPlot = Number.isInteger(a.plot) && a.plot >= 0 && a.plot < town.lots.length;
  const lot = validPlot && town.lots[a.plot];
  const spend = (amount, adding) => {
    if (town.cash - amount < reserve(town, adding)) return false;
    town.cash -= amount;
    return true;
  };
  switch (a.type) {
    case 'purchaseLand': {
      const error = landError(town,a.region);
      if (error) return no(error);
      const region = regionById(a.region);
      town.cash -= region.cost;
      town.districts.push(region.id);
      town.lots.push(...region.plots.map(() => null));
      return ok();
    }
    case 'build': {
      if (!validPlot || lot) return no('Choose an empty plot');
      const error = buildError(town, a.building);
      if (error) return no(error);
      town.cash -= buildCost(town, a.building);
      town.lots[a.plot] = { type: a.building, level: 1 };
      return ok();
    }
    case 'expand':
      if (!lot || !BUILDINGS[lot.type].pay || lot.level >= 3) return no('Cannot expand this site');
      if (!spend(expandCost(lot))) return no('Not enough cash');
      lot.level++;
      return ok();
    case 'remove': {
      if (!lot || lot.type === 'factory') return no('Keep your factory');
      if (town.cars.some(c => c.route === a.plot || c.back === a.plot)) return no('Recall assigned cars first');
      const refund = Math.floor(BUILDINGS[lot.type].cost / 2);
      const after = town.lots.slice(); after[a.plot] = null;
      if (town.cash + refund < reserve({ ...town, lots: after })) return no('Keep enough cash to replace your last route');
      town.cash += refund;
      for (const o of town.orders.filter(o => o.plot === a.plot)) closeOrder(town, o);
      town.lots[a.plot] = null;
      return ok();
    }
    case 'buy': {
      if (!has(town, 'factory')) return no('Build a car factory first');
      if (town.cars.length >= fleetLimit(town)) return no('Fleet is full');
      if (!Object.hasOwn(CARS, a.model) || CARS[a.model].barn) return no('Unknown car');
      if (!spend(carCost(town, a.model), 'car')) return no('Keep enough cash for a delivery route');
      return ok(addCar(town, a.model, a.paint));
    }
    case 'restore': {
      const w = town.wrecks.find(w => w.id === a.wreck);
      if (!w) return no('Wreck not found');
      if (!has(town, 'shop')) return no('Build a maintenance shop first');
      const last = w.step === RESTORE.length - 1;
      if (last && town.cars.length >= fleetLimit(town)) return no('Fleet is full');
      if (!spend(wreckCost(w))) return no('Not enough cash');
      if (!last) { w.step++; return ok(); }
      town.wrecks.splice(town.wrecks.indexOf(w), 1);
      const car = addCar(town, w.model, a.paint);
      car.vintage = true;
      // The surprise: the previous owner left upgrades under the rust.
      for (let i = 2 + Math.floor(roll(town) * 4); i > 0; i--) {
        const part = ['engine', 'turbo', 'tires', 'weight'][Math.floor(roll(town) * 4)];
        car.up[part] = (car.up[part] || 0) + 1;
      }
      town.rp += 2;
      return ok(car);
    }
    case 'scrap': {
      const w = town.wrecks.find(w => w.id === a.wreck);
      if (!w) return no('Wreck not found');
      town.cash += wreckWorth(w);
      town.wrecks.splice(town.wrecks.indexOf(w), 1);
      return ok();
    }
    case 'perk': {
      if (!town.offer?.includes(a.perk)) return no('Choose one of this week\'s boosts');
      town.offer = null;
      if (PERKS[a.perk].max) town.perks[a.perk] = perk(town, a.perk) + 1;
      if (a.perk === 'cash') town.cash += Math.max(500, 3 * income(town));
      if (a.perk === 'lab') town.rp += 6;
      return ok(a.perk === 'map' ? findWreck(town) : undefined);
    }
    case 'research':
      if (!Object.hasOwn(TECH, a.tech) || knows(town, a.tech)) return no('Already researched');
      if (town.rp < TECH[a.tech].cost) return no('Not enough research points');
      town.rp -= TECH[a.tech].cost;
      town.tech.push(a.tech);
      return ok();
    case 'sponsor':
      if (town.season.sponsor || !Object.hasOwn(SPONSORS, a.sponsor)) return no('Sponsor unavailable');
      town.season.sponsor = a.sponsor;
      return ok();
  }
  if (!c) return no('Select a car you own');
  if (a.type === 'dispatch') {
    const order = town.orders.find(o => o.id === a.order);
    if (!order) return no('Order is gone');
    if (c.job) return no('Already on an order');
    if (!ORDERS[order.kind].fits(c)) return no('Needs: ' + ORDERS[order.kind].needs);
    if (staffed(town, order)) return no('Enough cars on this order');
    const part = settle(town, c);
    c.back = c.route; c.job = order.id;
    c.route = order.plot; c.progress = 0;
    return ok(part);
  }
  if (a.type === 'assign') {
    if (a.plot !== null) {
      if (!lot || !BUILDINGS[lot.type].pay) return no('Choose a business');
      if (!c.job && c.route === a.plot) return no('Already assigned');
      if (workers(town, a.plot).filter(w => w !== c).length >= capacity(town, a.plot)) return no('Route is full');
    }
    const part = settle(town, c);
    if (c.job) {
      release(c);
      if (a.plot === null) return ok(part); // back to its regular route, if it has one
    }
    c.route = a.plot;
    return ok(part);
  }
  // Races and servicing take no town time, so a working car keeps its trip. Only a sale ends it.
  if (c.route !== null && a.type === 'sell') return no('Recall this car before selling it');
  switch (a.type) {
    case 'sell':
      if (town.cars.length === 1 && town.cash + sellPrice(c) < reserve(town) + cheapest) return no('Keep a car for deliveries');
      town.cash += sellPrice(c);
      town.cars.splice(town.cars.indexOf(c), 1);
      return ok();
    case 'repair':
      if (!has(town, 'shop')) return no('Build a maintenance shop');
      if (c.cond === 100 || !spend(discount(town, repairCost(c)))) return no('Repair unavailable');
      c.cond = 100;
      return ok();
    case 'upgrade':
      if (!has(town, 'shop')) return no('Build a maintenance shop');
      if (!Object.hasOwn(PARTS, a.part) || c.up[a.part] >= partLimit(town)) return no('Upgrade unavailable');
      if (PARTS[a.part].tech && !knows(town, PARTS[a.part].tech)) return no('Research this part first');
      if (!spend(discount(town, upgradeCost(c, a.part)))) return no('Not enough cash');
      c.up[a.part] = (c.up[a.part] || 0) + 1;
      return ok();
    case 'race': {
      const season = town.season, setup = SETUPS[Object.hasOwn(SETUPS, a.setup) ? a.setup : 'balanced'];
      if (!season.sponsor) return no('Choose a sponsor first');
      if (season.wait > 0) return no('The next race is not ready');
      const wet = roll(town) * 100 < season.rain, rival = { ...rivalAt(town), wet }, round = season.round;
      const pace = setup[wet ? 'wet' : 'dry'] * (1 + .03 * perk(town, 'crowd'));
      const run = race({ ...c, skill: .7, pace, wet }, rival, ++town.starts);
      const won = run.winner === 'a', prize = won ? DIVISIONS[season.div].prize : 0;
      let deal = 0;
      if (won) {
        c.wins++; town.wins++;
        deal = sponsor(town, 'wins') + (wet ? sponsor(town, 'rain') : 0);
      }
      c.cond = Math.max(0, c.cond - 3);
      town.cash += prize; town.rp += won ? 3 : 1;
      const final = scoreRound(town, won);
      return ok({ ...run, won, prize, rival, wet, round, deal, final });
    }
    default: return no('Unknown command');
  }
}
