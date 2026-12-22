// Only player commands change construction, fleet ownership or assignments.
import { CARS } from './data/cars.js';
import { BUILDINGS, BOTS, PAINTS, PARTS, payload, repairCost, sellPrice, upgradeCost } from './data/economy.js';
import { race, stats } from './race.js';
import { center, factorySpaces, districtSpaces, regionById } from './regions.js';

export const LOTS = center.plots.length, FLEET_LIMIT = factorySpaces;
export const fleetLimit = town => FLEET_LIMIT + districtSpaces * (town.districts.length - 1);
export function newTown() {
  return { cash: 2000, districts: [center.id], lots: Array(LOTS).fill(null), cars: [], nextId: 1, wins: 0, starts: 0, cups: 0, cup: null };
}
export const has = (town, type) => town.lots.some(lot => lot?.type === type);
export const workers = (town, index) => town.cars.filter(c => c.route === index);
export const expandCost = lot => Math.round(BUILDINGS[lot.type].cost * lot.level * .6);

// Longer trips across town pay a modest premium per minute.
export function routeTerms(site, remote, level=1) {
  return {
    pay: (remote ? 1.65 : 1) * site.pay * (1 + .25 * (level - 1)),
    seconds: (remote ? 1.5 : 1) * site.seconds,
  };
}
export function contract(town, car) {
  const lot = town.lots[car.route];
  const base = routeTerms(BUILDINGS[lot.type], car.route >= LOTS, lot.level);
  const pay = Math.round(base.pay * payload(car.model));
  const speed = Math.min(1.6, .8 + stats(car).power / 400);
  const seconds = base.seconds / (speed * (.65 + .0035 * car.cond));
  return { pay, seconds };
}
export function income(town) {
  return Math.round(town.cars.reduce((sum, c) => {
    if (c.route == null) return sum;
    const { pay, seconds } = contract(town, c);
    return sum + 60 * pay / seconds;
  }, 0));
}

// Work repeats only for assigned cars. Wear slows a route but never strands the player.
export function advance(town, dt) {
  const payouts = [];
  for (const c of town.cars) {
    if (c.route == null) continue;
    let left = dt;
    while (left > 0) {
      const { pay, seconds } = contract(town, c);
      const remaining = (1 - c.progress) * seconds;
      if (left < remaining) { c.progress += left / seconds; break; }
      left -= remaining;
      c.progress = 0;
      c.cond = Math.max(0, c.cond - 1);
      c.earned += pay;
      town.cash += pay;
      payouts.push({ car: c.id, lot: c.route, pay });
    }
  }
  return payouts;
}

const cheapest = Math.min(...Object.values(CARS).map(m => m.price));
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
  if (town.cash < b.cost) return 'Not enough cash';
  if (town.cash - b.cost < reserve(town, type)) return 'Keep enough for a car and delivery route';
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
      town.cash -= BUILDINGS[a.building].cost;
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
      if (workers(town, a.plot).length) return no('Recall assigned cars first');
      const refund = Math.floor(BUILDINGS[lot.type].cost / 2);
      const after = town.lots.slice(); after[a.plot] = null;
      if (town.cash + refund < reserve({ ...town, lots: after })) return no('Keep enough cash to replace your last route');
      town.cash += refund;
      town.lots[a.plot] = null;
      return ok();
    }
    case 'buy': {
      if (!has(town, 'factory')) return no('Build a car factory first');
      if (town.cars.length >= fleetLimit(town)) return no('Fleet is full');
      if (!Object.hasOwn(CARS, a.model)) return no('Unknown car');
      if (!spend(CARS[a.model].price, 'car')) return no('Keep enough cash for a delivery route');
      const car = { id: town.nextId++, model: a.model, paint: PAINTS.includes(a.paint) ? a.paint : PAINTS[0],
        cond: 100, up: {}, route: null, progress: 0, earned: 0, wins: 0 };
      town.cars.push(car);
      return ok(car);
    }
    case 'forfeit':
      town.cup = null;
      return ok();
  }
  if (!c) return no('Select a car you own');
  if (town.cup?.car === c.id && a.type !== 'cup') return no('Finish or leave the cup first');
  if (a.type === 'assign') {
    if (a.plot !== null) {
      if (!lot || !BUILDINGS[lot.type].pay) return no('Choose a delivery business');
      if (c.route === a.plot) return no('Already assigned');
      if (workers(town, a.plot).length >= lot.level) return no('Route is full');
    }
    c.route = a.plot;
    c.progress = 0;
    return ok();
  }
  if (c.route !== null) return no('Recall this car before using it');
  switch (a.type) {
    case 'sell':
      if (town.cars.length === 1 && town.cash + sellPrice(c) < reserve(town) + cheapest) return no('Keep a car for deliveries');
      town.cash += sellPrice(c);
      town.cars.splice(town.cars.indexOf(c), 1);
      return ok();
    case 'repair':
      if (!has(town, 'shop')) return no('Build a maintenance shop');
      if (c.cond === 100 || !spend(repairCost(c))) return no('Repair unavailable');
      c.cond = 100;
      return ok();
    case 'upgrade':
      if (!has(town, 'shop')) return no('Build a maintenance shop');
      if (!Object.hasOwn(PARTS, a.part) || c.up[a.part] >= 5) return no('Upgrade unavailable');
      if (!spend(upgradeCost(c, a.part))) return no('Not enough cash');
      c.up[a.part] = (c.up[a.part] || 0) + 1;
      return ok();
    case 'cup':
    case 'race': {
      // Only fixed visiting teams may enter the opposing lane. No car from town can be a rival.
      const cup = a.type === 'cup';
      if (town.cup && (!cup || town.cup.car !== c.id)) return no('Finish or leave the cup first');
      const field = ['pine', 'coast', 'peak'], round = town.cup?.round || 0;
      const id = cup ? field[round] : a.rival;
      if (!Object.hasOwn(BOTS, id)) return no('Choose a visiting team');
      const rival = { ...BOTS[id], cond: 100, up: {} };
      const run = race({ ...c, skill: .7 }, rival, ++town.starts);
      const won = run.winner === 'a', champion = cup && won && round === field.length - 1;
      const prize = (won ? rival.prize : 0) + (champion ? 500 : 0);
      if (won) { c.wins++; town.wins++; }
      if (champion) town.cups++;
      town.cup = cup && won && !champion ? { car: c.id, round: round + 1 } : null;
      c.cond = Math.max(0, c.cond - 3);
      town.cash += prize;
      return ok({ ...run, won, prize, rival, champion, cup, round });
    }
    default: return no('Unknown command');
  }
}
