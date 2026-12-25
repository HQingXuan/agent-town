// The town's clock: orders, weekly boosts, barn finds and the season. All dice come from town.seed, so saves replay the same.
import { CARS } from './data/cars.js';
import { big, BUILDINGS, fit, payload, routeTerms } from './data/economy.js';
import { DIVISIONS, ORDERS, orderWork, ORDER_LIMIT, PERKS, RACE_GAP, RUST, SPONSORS, TEAMS, WEEK } from './data/goals.js';
import { center, regionAt } from './regions.js';
import { rng, stats } from './race.js';
import { prizeFor } from './prizes.js';

const FORECASTS = [10, 30, 50, 70, 90], WRECK_LIMIT = 3;
export function newSeason(n, div) {
  return { n, div, round: 0, points: Array(TEAMS.length + 1).fill(0), sponsor: null, paid: false,
    tally: { wins: 0, orders: 0, rain: 0 }, wait: 0, rain: 30 };
}
export const fresh = () => ({
  rules: 2, // 2: cargo and passengers. loadTown brings older saves up to date.
  seed: 1, rp: 0, tech: [], perks: {}, week: 1, weekLeft: WEEK, offer: null,
  orders: [], nextOrder: 12, orderId: 1, wrecks: [], found: 0, dry: 0, season: newSeason(1, 0),
});

export const roll = town => rng(town.seed++)();
const pick = (town, list) => list[Math.floor(roll(town) * list.length)];
export const perk = (town, id) => town.perks[id] || 0;
export const knows = (town, id) => town.tech.includes(id);
export const discount = (town, cost) => Math.ceil(cost * (1 - .2 * perk(town, 'parts')));

// ---------- trips ----------
export const wear = town => knows(town, 'rubber') ? .5 : 1;
const pace = car => .8 + stats(car).power / 400, TOP = 1.6;
export const atTopSpeed = car => pace(car) >= TOP; // more power no longer shortens its trips
export function contract(town, car) {
  const lot = town.lots[car.route];
  const remote = car.route >= center.plots.length;
  const base = routeTerms(BUILDINGS[lot.type], regionAt(town, car.route), lot.level);
  const pay = Math.round(base.pay * payload(car.model, lot.type) * (1 + (remote ? .2 * perk(town, 'remote') : .15 * perk(town, 'local'))));
  const speed = Math.min(TOP, pace(car)) *
    (1 + .1 * perk(town, 'sprint') + .1 * knows(town, 'routing') + (big(car.model) ? .25 * perk(town, 'haulers') : 0));
  const seconds = base.seconds / (speed * (.65 + .0035 * car.cond));
  return { pay, seconds };
}
// A car on an order keeps its regular slot until it returns.
export const regular = c => c.job ? c.back : c.route;
// What the regular routes earn. A car away on an order still counts, because it comes back.
export function income(town) {
  return Math.round(town.cars.reduce((sum, c) => {
    if (regular(c) == null) return sum;
    const { pay, seconds } = contract(town, { ...c, route: regular(c) });
    return sum + 60 * pay / seconds;
  }, 0));
}
// This trip is cut short, by an order or by the player. The finished share pays and wears the car at the usual rate,
// so breaking up trips never beats finishing them.
export function settle(town, c) {
  if (c.route == null) return 0;
  const pay = Math.floor(contract(town, c).pay * c.progress);
  c.cond = Math.max(0, c.cond - wear(town) * c.progress);
  c.progress = 0;
  c.earned += pay;
  town.cash += pay;
  return pay;
}

// ---------- orders ----------
function spawnOrder(town) {
  const sites = town.lots.flatMap((l, i) => l && BUILDINGS[l.type].pay ? [i] : []);
  const plot = pick(town, sites), {work} = BUILDINGS[town.lots[plot].type];
  const kinds = Object.keys(ORDERS).filter(k => orderWork(k) === work), able = kinds.filter(k => town.cars.some(ORDERS[k].fits));
  // One in five may need a car the player does not own yet, as a reason to buy or find it.
  const kind = pick(town, roll(town) < .2 ? kinds : able), {group = 1} = ORDERS[kind];
  const lot = town.lots[plot], base = routeTerms(BUILDINGS[lot.type], regionAt(town, plot), lot.level);
  const loads = 2 + Math.floor(roll(town) * Math.min(5, 1 + town.cars.length));
  const time = Math.round(30 + loads * base.seconds * (.5 + .4 * roll(town)) + 20 * perk(town, 'calm'));
  const order = { id: town.orderId++, kind, goods: pick(town, ORDERS[kind].goods), plot, loads: loads * group, done: 0, time, left: time,
    bonus: Math.round(base.pay * ORDERS[kind].mult * loads * (1 + .25 * perk(town, 'tickets'))) };
  town.orders.push(order);
  return order;
}
export function release(car) {
  car.route = car.back;
  car.progress = 0;
  delete car.back; delete car.job; delete car.load;
}
export function closeOrder(town, order) {
  town.orders.splice(town.orders.indexOf(order), 1);
  order.part = 0;
  for (const c of town.cars) if (c.job === order.id) { order.part += settle(town, c); release(c); }
}
// What one trip adds to an order: passengers, or loads of cargo. car.load: a bus sent out before passenger work existed.
export const carries = (order, car) => orderWork(order.kind) === 'people' ? fit(car.model).seats : car.load ?? fit(car.model).cargo;
// Every load already paid the normal rate. Finishing in time adds the bonus.
export function deliver(town, car) {
  const order = town.orders.find(o => o.id === car.job);
  order.done = +(order.done + carries(order, car)).toFixed(2);
  if (order.done < order.loads) return null;
  closeOrder(town, order);
  town.cash += order.bonus; town.rp++;
  order.deal = sponsor(town, 'orders');
  return order;
}

// ---------- barn finds ----------
const barn = Object.keys(CARS).filter(id => CARS[id].barn);
export function findWreck(town) {
  const model = pick(town, barn.slice(0, 2 + town.found)); // better cars turn up later
  const wreck = { id: ++town.found, model, step: 0, paint: RUST };
  town.wrecks.push(wreck); town.dry = 0;
  return wreck;
}
function search(town) {
  if (town.wrecks.length >= WRECK_LIMIT) return null;
  const luck = knows(town, 'detector') ? 2 : 1;
  town.dry++;
  if (town.dry * luck < 10) return null;
  return !town.found || town.dry * luck >= 90 || roll(town) < .015 * luck ? findWreck(town) : null;
}

// ---------- weekly boosts ----------
const available = town => Object.keys(PERKS).filter(id => {
  if (id === 'map') return town.wrecks.length < WRECK_LIMIT;
  if (id === 'remote' && town.districts.length === 1) return false;
  return !PERKS[id].max || perk(town, id) < PERKS[id].max;
});
function offerPerks(town) {
  const first = pick(town, available(town));
  town.offer = [first, pick(town, available(town).filter(id => id !== first))];
}

// ---------- season ----------
export function sponsor(town, goal) {
  const s = town.season, deal = SPONSORS[s.sponsor];
  s.tally[goal]++;
  if (!deal || s.paid || s.tally[s.sponsor] < deal.goal) return 0;
  s.paid = true;
  const pay = deal.pay * prizeFor(town);
  town.cash += pay;
  return pay;
}
export function rivalAt(town, i = town.season.round) {
  const { n, div } = town.season, d = DIVISIONS[div];
  // The last league never ends: rivals gain a part level every two seasons.
  const level = d.up + (div === DIVISIONS.length - 1 ? Math.floor((n - 1) / 2) : 0);
  return { ...TEAMS[i], model: d.models[i], skill: d.skill, cond: 100, up: { engine: level, turbo: level, tires: level } };
}
// Index 0 is the player, 1 to 5 the visiting teams. Ties go to the player.
export const standings = season => season.points.map((points, i) => ({ i, points })).sort((a, b) => b.points - a.points || a.i - b.i);
export function scoreRound(town, won) {
  const s = town.season, prize = prizeFor(town);
  s.points[0] += won ? 3 : 1;
  s.points[s.round + 1] += won ? 1 : 3;
  const rest = TEAMS.map((_, i) => i).filter(i => i !== s.round);
  for (const [weak, strong] of s.round % 2 ? [[0, 1], [2, 3]] : [[0, 2], [1, 3]]) {
    const upset = roll(town) < .35;
    s.points[rest[weak] + 1] += upset ? 3 : 1;
    s.points[rest[strong] + 1] += upset ? 1 : 3;
  }
  s.round++; s.wait = RACE_GAP; s.rain = pick(town, FORECASTS);
  if (s.round < TEAMS.length) return null;
  const table = standings(s), place = table.findIndex(t => t.i === 0) + 1;
  const cash = prize * [6, 4, 2, 1, 1, 1][place - 1], rp = [6, 4, 3, 2, 2, 2][place - 1];
  const promoted = place <= 2 && s.div < DIVISIONS.length - 1;
  town.cash += cash; town.rp += rp;
  if (place === 1) town.cups++;
  town.season = { ...newSeason(s.n + 1, s.div + promoted), wait: RACE_GAP, rain: s.rain };
  return { place, cash, rp, promoted, table, division: DIVISIONS[s.div].name };
}

// One step of town time after deliveries. Returns news for the player.
export function passTime(town, dt, trips) {
  const news = [];
  for (let i = 0; i < trips; i++) {
    const wreck = search(town);
    if (wreck) news.push({ type: 'wreck', wreck });
  }
  if (town.season.wait > 0 && (town.season.wait = Math.max(0, town.season.wait - dt)) === 0) news.push({ type: 'race' });
  for (const order of [...town.orders]) if ((order.left -= dt) <= 0) {
    closeOrder(town, order);
    news.push({ type: 'late', order });
  }
  if (!town.cars.length || !town.lots.some(l => l && BUILDINGS[l.type].pay)) return news;
  if (town.orders.length < ORDER_LIMIT + knows(town, 'radio') && (town.nextOrder -= dt) <= 0) {
    town.nextOrder = 18 + 22 * roll(town);
    news.push({ type: 'order', order: spawnOrder(town) });
  }
  // The week waits for the player to choose.
  if (!town.offer && (town.weekLeft -= dt) <= 0) {
    town.week++; town.weekLeft = WEEK; offerPerks(town);
    news.push({ type: 'week' });
  }
  return news;
}
