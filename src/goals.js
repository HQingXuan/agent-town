// Town goals and projects. Wraps the engine's act and tick, so every goal sees what happened without the engine knowing goals.
import * as engine from './engine.js';
import { BUILDINGS, PAINTS } from './data/economy.js';
import { DIVISIONS, PERKS, SETUPS, WEEK } from './data/goals.js';
import { CHAPTERS, CHOICES, GOALS, LANDMARKS, PROJECTS, PROJECTS_FROM, SPECIAL_PAINTS, THEMES, TITLES } from './data/ladder.js';
import { perk, roll } from './progress.js';
import { regionAt } from './regions.js';

const SLOTS = 3;
const goalById = id => GOALS.find(g => g.id === id);
// Saved under town.goals. An older town starts with what its save still shows.
export function goalState(town) {
  if (town.goals) return town.goals;
  const points = {}, s = town.season, last = DIVISIONS.length - 1;
  for (const c of town.cars) if (c.wins) points[c.model] = (points[c.model] || 0) + 3 * c.wins;
  return town.goals = { done: [], active: [], later: [], title: null, projects: {}, repairs: 0,
    orders: s.tally.orders ? { any: s.tally.orders } : {}, restored: [...new Set(town.cars.filter(c => c.vintage).map(c => c.model))],
    points, rain: 3 * s.tally.rain, legend: s.div === last ? s.points[0] : 0, tires: [], sponsors: [], doors: [], tour: {} };
}
const note = (list,x) => { if (!list.includes(x)) list.push(x); };
const isDone = (town,id) => goalState(town).done.includes(id);
export const available = g => !g.when || g.when();
export const ladder = () => GOALS.filter(available);
const undone = town => ladder().filter(g => !isDone(town,g.id));
export const ladderDone = town => !undone(town).length;
// A chapter opens when at most three goals before it are left, so one slow goal never holds up the rest.
export const openChapter = town => {
  const left = undone(town);
  return CHAPTERS.findLastIndex((_,n) => left.filter(g => g.chapter < n).length <= SLOTS);
};
// Goals that could take a free place: in ladder order, with the ones the player swapped away at the back.
export function waiting(town) {
  const s = goalState(town), chapter = openChapter(town);
  return undone(town).filter(g => g.chapter <= chapter && !s.active.includes(g.id)).sort((a,b) => s.later.indexOf(a.id) - s.later.indexOf(b.id));
}
export const activeGoals = town => goalState(town).active.map(goalById);
// Goals stay out of a newcomer's way until the first trip has paid.
export const goalsShown = town => goalState(town).done.length > 0 || town.cars.some(c => c.earned);
export const progressOf = (town,g) => { goalState(town); return Math.min(g.need,g.count(town)); };

// ---------- rewards, all derived from the goals reached ----------
const won = (town,kind) => goalState(town).done.flatMap(id => goalById(id)?.reward[kind] ?? []);
export const landmarks = town => won(town,'landmark').map(id => ({ id, ...LANDMARKS[id] })).filter(l => town.districts.includes(l.region));
export const paints = town => [...PAINTS,...won(town,'paint').map(id => SPECIAL_PAINTS[id].color)];
export const titles = town => [...won(town,'title'),...(ladderDone(town) || town.goals.legendTitle ? ['legend'] : [])];
export const can = (town,choice) => won(town,'choice').includes(choice);
export function rewardOf(g) {
  const [[kind,id]] = Object.entries(g.reward);
  return { kind, id, ...{ landmark: LANDMARKS, paint: SPECIAL_PAINTS, title: TITLES, choice: CHOICES }[kind][id] };
}

// Hand out what has been reached and fill the free places, until nothing changes. Returns news.
function settleGoals(town) {
  const s = goalState(town), news = [];
  s.active = s.active.filter(id => goalById(id) && available(goalById(id)) && !s.done.includes(id));
  for (;;) {
    while (s.active.length < SLOTS && waiting(town).length) s.active.push(waiting(town)[0].id);
    const reached = activeGoals(town).filter(g => g.count(town) >= g.need);
    if (!reached.length) return news;
    for (const goal of reached) {
      s.done.push(goal.id);
      s.active.splice(s.active.indexOf(goal.id),1);
      news.push({ type: 'goal', goal });
    }
    if (ladderDone(town) && !s.legendTitle) { s.legendTitle = true; news.push({ type: 'ladder' }); } // stays if goals are added later
  }
}

// ---------- town projects ----------
export const projectsOpen = town => goalState(town).done.length >= PROJECTS_FROM;
const built = town => Object.values(goalState(town).projects).reduce((n,p) => n + p.stage,0);
// Six minutes of income, half a minute more for each stage built so far, up to fifteen. The price is fixed by the first payment.
export const projectPrice = town => Math.max(100000,Number((engine.income(town) * Math.min(15,6 + built(town) / 2)).toPrecision(2)));
export function project(town,def) {
  const p = goalState(town).projects[def.id] ?? { stage: 0, paid: 0, cost: 0, left: 0 };
  return { ...def, ...p, cost: p.cost || projectPrice(town), size: Math.min(p.stage,def.stages.length),
    theme: THEMES[Math.max(0,p.stage - def.stages.length) % THEMES.length],
    next: def.stages[p.stage] ?? 'New colors: ' + THEMES[(p.stage - def.stages.length + 1) % THEMES.length] };
}
const ownProjects = town => PROJECTS.filter(p => town.districts.includes(p.region)).map(p => project(town,p));
export const builtProjects = town => ownProjects(town).filter(p => p.stage || p.left);
// Three to choose from: the ones already started, then the least built.
export const projectBoard = town => {
  if (!projectsOpen(town)) return [];
  const all = ownProjects(town), busy = p => p.paid > 0 || p.left > 0;
  return all.sort((a,b) => busy(b) - busy(a) || a.stage - b.stage).filter((p,i) => i < SLOTS || busy(p));
};
function fund(town,a) {
  const p = projectBoard(town).find(p => p.id === a.project);
  if (!p) return no('Project unavailable');
  if (p.left > 0) return no('This stage is being built');
  const amount = Math.floor(Math.min(a.amount,p.cost - p.paid,town.cash - engine.reserve(town)));
  if (!(amount > 0)) return no('Not enough cash');
  town.cash -= amount;
  const paid = p.paid + amount, full = paid >= p.cost;
  town.goals.projects[p.id] = full ? { stage: p.stage, paid: 0, cost: 0, left: WEEK } : { stage: p.stage, paid, cost: p.cost, left: 0 };
  return { ok: true, result: amount };
}

// ---------- the player's commands ----------
const no = error => ({ ok: false, error });
function own(town,a) {
  const s = goalState(town);
  switch (a.type) {
    case 'swapGoal': {
      const at = s.active.indexOf(a.goal), [next] = waiting(town);
      if (at < 0) return no('Goal is not active');
      if (!next) return no('No other goal is waiting');
      s.active[at] = next.id;
      s.later = [...s.later.filter(id => id !== a.goal),a.goal];
      return { ok: true, result: next };
    }
    case 'fund': return fund(town,a);
    case 'title':
      if (a.title && !titles(town).includes(a.title)) return no('Title not earned yet');
      s.title = a.title || null;
      return { ok: true };
    case 'repaint': case 'livery': {
      if (!can(town,a.type === 'repaint' ? 'booth' : 'livery')) return no('Reach the goal for this first');
      if (!paints(town).includes(a.paint)) return no('Unknown paint');
      const cars = a.type === 'repaint' ? town.cars.filter(c => c.id === a.car) : engine.workers(town,a.plot);
      if (!cars.length) return no(a.type === 'repaint' ? 'Select a car you own' : 'No cars work here');
      // A new object, because the 3D town paints a car only when it first sees it.
      for (const c of cars) town.cars[town.cars.indexOf(c)] = { ...c, paint: a.paint };
      return { ok: true };
    }
  }
}
// Use in place of the engine's act. A result may carry news about goals.
export function act(town,a) {
  const s = goalState(town), { div, sponsor } = town.season;
  const r = own(town,a) ?? engine.act(town,a);
  if (!r.ok) return r;
  if (a.type === 'repair') s.repairs++;
  if (a.type === 'race') {
    const { model } = town.cars.find(c => c.id === a.car), points = r.result.won ? 3 : 1;
    s.points[model] = (s.points[model] || 0) + points;
    if (r.result.wet) s.rain += points;
    note(s.tires,(Object.hasOwn(SETUPS,a.setup) ? a.setup : 'balanced') + (r.result.wet ? ' wet' : ' dry'));
    if (r.result.final) note(s.sponsors,sponsor);
    if (div === DIVISIONS.length - 1) s.legend += points;
  }
  if (a.type === 'restore' && r.result) note(s.restored,r.result.model);
  if (a.type === 'sell') delete s.tour[a.car];
  // The engine only knows the factory colors.
  if ((a.type === 'buy' || a.type === 'restore') && r.result && paints(town).includes(a.paint)) r.result.paint = a.paint;
  const news = settleGoals(town);
  return news.length ? { ...r, news } : r;
}

function thirdBoost(town) {
  const left = Object.keys(PERKS).filter(id => !town.offer.includes(id) && !['cash','map'].includes(id) &&
    (id !== 'remote' || town.districts.length > 1) && !(perk(town,id) >= PERKS[id].max));
  if (left.length) town.offer.push(left[Math.floor(roll(town) * left.length)]);
}
// Use in place of the engine's tick.
export function tick(town,dt) {
  const s = goalState(town), { payouts, news } = engine.tick(town,dt);
  for (const { car, lot, order } of payouts) {
    const here = regionAt(town,lot).id;
    if (order) { s.orders[order.kind] = (s.orders[order.kind] || 0) + 1; note(s.doors,here); }
    note(s.tour[car] ??= [],here);
  }
  if (can(town,'council') && news.some(n => n.type === 'week')) thirdBoost(town);
  for (const [id,p] of Object.entries(s.projects)) if (p.left > 0 && (p.left = Math.max(0,p.left - dt)) === 0) {
    p.stage++;
    news.push({ type: 'project', project: project(town,PROJECTS.find(d => d.id === id)) });
  }
  news.push(...settleGoals(town));
  return { payouts, news };
}
