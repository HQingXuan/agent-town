import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/engine.js';
import { CARS } from '../src/data/cars.js';
import { PAINTS } from '../src/data/economy.js';
import { DIVISIONS, PERKS, WEEK } from '../src/data/goals.js';
import { CHAPTERS, GOALS, LANDMARKS, PROJECTS, PROJECTS_FROM } from '../src/data/ladder.js';
import { act, activeGoals, can, goalsShown, goalState, ladder, ladderDone, landmarks, paints, progressOf, project, projectBoard, projectPrice, rewardOf, tick, titles, waiting } from '../src/goals.js';
import { goalNews, goalsPanel, goalStep, paintChoices } from '../src/goals-view.js';
import { misfit, nextStep } from '../src/guide.js';
import { prizeFor } from '../src/prizes.js';
import { rng } from '../src/race.js';
import { loadTown, regions } from '../src/regions.js';
import { play } from './player.js';

const start = seed => {
  const t = { ...E.newTown(), seed };
  for (const a of [{ type: 'build', building: 'factory', plot: 0 },{ type: 'buy', model: 'rusty-pickup' },{ type: 'build', building: 'depot', plot: 1 },{ type: 'assign', car: 1, plot: 1 }])
    assert.ok(act(t,a).ok);
  return t;
};
// A town from before goals, late in the game: every plot a full depot, only pickups, and rivals nobody can beat.
function oldTown(seed,order) {
  const lots = regions.flatMap(r => r.plots).map((_,i) => i === 40 ? { type: 'factory', level: 1 } : { type: 'depot', level: 3 });
  const cars = Array.from({ length: 48 },(_,i) => ({ id: i+1, model: 'rusty-pickup', paint: PAINTS[0], cond: 70, up: {}, route: i % 40, progress: 0, earned: 900, wins: 0 }));
  const t = { ...E.newTown(), seed, cash: 5000000, districts: ['center',...order], lots, cars, nextId: 49, starts: 900 };
  t.season = { ...t.season, n: 400, div: 4 };
  return loadTown(JSON.parse(JSON.stringify(t)));
}

test('every goal is written out fully, and its landmark stands in a district the goal needs',() => {
  assert.equal(new Set(GOALS.map(g => g.id)).size,GOALS.length);
  const rewards = GOALS.map(g => rewardOf(g).id);
  assert.equal(new Set(rewards).size,rewards.length);
  for (const g of GOALS) {
    assert.ok(g.name && g.text.endsWith('.') && g.need > 0 && CHAPTERS[g.chapter] && ['Build','Orders','Fleet','Race'].includes(g.tab),g.id);
    assert.ok(rewardOf(g).name && rewardOf(g).kind,g.id);
    const mark = LANDMARKS[g.reward.landmark];
    if (mark && mark.region !== 'center') assert.ok(g.text.includes(regions.find(r => r.id === mark.region).name),g.id);
  }
});
test('three goals are active, a swap brings another one, and the old one comes back later',() => {
  const t = start(5); tick(t,.1);
  const before = activeGoals(t).map(g => g.id), next = waiting(t)[0].id;
  assert.equal(before.length,3);
  assert.equal(act(t,{ type: 'swapGoal', goal: 'no-such-goal' }).ok,false);
  assert.ok(act(t,{ type: 'swapGoal', goal: before[1] }).ok);
  assert.deepEqual(activeGoals(t).map(g => g.id),[before[0],next,before[2]]);
  assert.equal(waiting(t).at(-1).id,before[1]);
  const last = before[1];
  for (let i = 0; i < 20 && !t.goals.active.includes(last); i++) act(t,{ type: 'swapGoal', goal: t.goals.active[0] });
  assert.ok(t.goals.active.includes(last));
});
test('goals see races, orders, repairs and restorations through the wrapped commands',() => {
  const t = start(9); t.cash = 1e6;
  act(t,{ type: 'build', building: 'shop', plot: 2 }); act(t,{ type: 'sponsor', sponsor: 'wins' });
  const r = act(t,{ type: 'race', car: 1, setup: 'wets' }).result, points = r.won ? 3 : 1;
  assert.equal(t.goals.points['rusty-pickup'],points);
  assert.equal(t.goals.rain,r.wet ? points : 0);
  assert.deepEqual(t.goals.tires,[r.wet ? 'wets wet' : 'wets dry']);
  assert.ok(act(t,{ type: 'repair', car: 1 }).ok);
  assert.equal(t.goals.repairs,1);
  t.orders.push({ id: 90, kind: 'heavy', goods: 'stone lions', plot: 1, loads: 1, done: 0, time: 90, left: 90, bonus: 10 });
  act(t,{ type: 'dispatch', car: 1, order: 90 });
  for (let i = 0; i < 60; i++) tick(t,1);
  assert.equal(t.goals.orders.heavy,1);
  assert.deepEqual(t.goals.tour[1],['center']);
  t.wrecks.push({ id: 50, model: 'lantern-kei', step: 2, paint: '#000' });
  assert.ok(act(t,{ type: 'restore', wreck: 50 }).ok);
  assert.ok(t.goals.restored.includes('lantern-kei'));
});
test('an older town gets credit for what its save shows, and keeps every old field',() => {
  const t = start(3); delete t.goals;
  t.cars[0].wins = 2; t.cars[0].vintage = true; t.cars[0].model = 'old-faithful'; t.season.tally.orders = 2;
  const { goals, ...old } = loadTown(JSON.parse(JSON.stringify(t)));
  assert.equal(goals,undefined);
  const s = goalState(old);
  assert.deepEqual([s.points,s.restored,s.orders],[{ 'old-faithful': 6 },['old-faithful'],{ any: 2 }]);
  delete old.goals;
  assert.deepEqual(old,JSON.parse(JSON.stringify((delete t.goals,t))));
});
test('a save made half way continues exactly the same, and unknown goals in it are ignored',() => {
  const t = play(start(11),20), copy = loadTown(JSON.parse(JSON.stringify(t)));
  play(t,3); play(copy,3);
  assert.deepEqual(copy,t);
  copy.goals.active[0] = 'from-the-future'; copy.goals.done.push('also-unknown');
  tick(copy,.1); goalsPanel(copy);
  assert.ok(!copy.goals.active.includes('from-the-future'));
});
test('rewards work: special paints, repainting, team livery, a third boost and titles',() => {
  const t = start(2); t.cash = 1e6; goalState(t);
  assert.equal(act(t,{ type: 'repaint', car: 1, paint: PAINTS[3] }).ok,false);
  const reach = id => t.goals.done.push(id), melon = '#6fd98c';
  reach('good-as-new');
  assert.ok(act(t,{ type: 'repaint', car: 1, paint: PAINTS[3] }).ok);
  assert.equal(act(t,{ type: 'repaint', car: 1, paint: melon }).ok,false);
  reach('right-on-time');
  assert.ok(paints(t).includes(melon));
  assert.equal(act(t,{ type: 'buy', model: 'mochi-mini', paint: melon }).result.paint,melon);
  assert.equal(act(t,{ type: 'livery', plot: 1, paint: melon }).ok,false);
  reach('team-colors');
  assert.ok(act(t,{ type: 'livery', plot: 1, paint: melon }).ok);
  assert.equal(t.cars[0].paint,melon);
  reach('bright-minds'); assert.ok(can(t,'council'));
  for (let i = 0; i < WEEK + 1; i++) tick(t,1);
  assert.equal(new Set(t.offer).size,3);
  assert.ok(act(t,{ type: 'perk', perk: t.offer[2] }).ok);
  // With every lasting boost at its limit, the third one still works or stays away.
  for (const id in PERKS) if (PERKS[id].max) t.perks[id] = PERKS[id].max;
  for (let i = 0; i < WEEK + 1; i++) tick(t,1);
  assert.equal(new Set(t.offer).size,t.offer.length);
  assert.equal(act(t,{ type: 'title', title: 'crowd' }).ok,false);
  reach('wrong-tool');
  assert.ok(titles(t).includes('crowd') && act(t,{ type: 'title', title: 'crowd' }).ok);
  assert.equal(t.goals.title,'crowd');
});
test('projects take money in parts, build for a week, then rotate, and never run out',() => {
  const t = start(4); t.cash = 1e9; goalState(t);
  assert.deepEqual(projectBoard(t),[]);
  assert.equal(act(t,{ type: 'fund', project: 'park', amount: 5 }).ok,false);
  t.goals.done = GOALS.slice(0,PROJECTS_FROM).map(g => g.id);
  assert.equal(projectBoard(t).length,3);
  const price = projectPrice(t), cash = t.cash;
  for (const amount of [NaN,-5,0,undefined]) assert.equal(act(t,{ type: 'fund', project: 'park', amount }).ok,false);
  assert.ok(act(t,{ type: 'fund', project: 'park', amount: 1000 }).ok);
  t.cars.push(...Array.from({ length: 5 },(_,i) => ({ ...t.cars[0], id: 100+i }))); // more income does not move a started price
  assert.equal(act(t,{ type: 'fund', project: 'park', amount: 1e9 }).result,price - 1000);
  assert.equal(t.cash,cash - price);
  assert.equal(act(t,{ type: 'fund', project: 'park', amount: 5 }).ok,false);
  t.cars[0].route = null;
  let news = [];
  for (let i = 0; i < WEEK; i++) news.push(...tick(t,1).news);
  assert.equal(news.filter(n => n.type === 'project').length,1);
  assert.equal(t.goals.projects.park.stage,1);
  assert.notEqual(projectBoard(t)[0].id,'park');
  t.goals.projects.park.stage = 40;
  const p = project(t,PROJECTS[0]);
  assert.ok(p.size === 3 && p.theme && p.next.startsWith('New colors'));
  t.goals.projects = {}; t.cash = 200;
  assert.ok(act(t,{ type: 'fund', project: 'park', amount: 1e9 }).ok);
  assert.equal(t.cash,E.reserve(t));
});
test('prizes keep the first league, follow income later and never fall below the old ones',() => {
  const t = start(1);
  assert.equal(prizeFor(t),100);
  for (let div = 0; div < DIVISIONS.length; div++) assert.equal(prizeFor({ ...t, cars: [] },div),DIVISIONS[div].prize);
  const rich = oldTown(1,['heights','port','valley','bay','onsen','island']);
  for (const l of rich.lots) if (l.type === 'depot') l.type = 'airport';
  assert.equal(prizeFor(rich,0),100);
  assert.equal(prizeFor(rich,4),Number((E.income(rich) * .05).toPrecision(2)));
  for (let div = 1; div < DIVISIONS.length; div++) {
    const best = 15 * prizeFor(rich,div) / (5 * E.income(rich)); // five wins, the title and the sponsor in five minutes
    assert.ok(best > .08 && best < .17,`league ${div}: ${best}`);
  }
});
test('the goals panel, news and guide step are plain text or escaped markup',() => {
  const t = play(start(6),45);
  const html = goalsPanel(t);
  for (const g of activeGoals(t)) assert.ok(html.includes(`data-value="${g.id}"`));
  assert.match(html,/data-cmd="fund"/); assert.match(html,/role="progressbar"/);
  assert.doesNotMatch(html,/undefined|NaN|\[object/);
  assert.ok(!/undefined|NaN/.test(paintChoices(t,'repaint',1)));
  assert.match(goalNews([{ type: 'goal', goal: GOALS[0] }]),/Two trades.*flower beds/);
  assert.match(goalNews(GOALS.map(goal => ({ type: 'goal', goal }))),/town goals reached/);
  assert.equal(goalStep(t).length,6);
  const evil = { ...GOALS[0], id: '"><u>', name: '<img src=x>', text: '<script>' };
  GOALS.push(evil); t.goals.active = [evil.id];
  const bad = goalsPanel(t); GOALS.pop();
  assert.ok(!bad.includes('<img') && !bad.includes('<script') && !bad.includes('"><u>'));
});

test('races, seasons and sponsors pay the prize that follows income',() => {
  const t = oldTown(1,['heights','port','valley','bay','onsen','island']);
  for (const l of t.lots) if (l.type === 'depot') l.type = 'airport';
  Object.assign(t.season,{ n: 1, sponsor: 'orders', wait: 0 });
  t.cars.push({ ...t.cars[0], id: 99, model: 'ghost-racer', cond: 100, route: null, up: { engine: 8, turbo: 8, tires: 8, weight: 8, nitro: 8, aero: 8 } });
  const prize = prizeFor(t), cash = t.cash;
  assert.ok(prize > DIVISIONS[4].prize);
  const r = act(t,{ type: 'race', car: 99 }).result;
  assert.ok(r.won && r.prize === prize && t.cash === cash + prize);
  t.season.tally.orders = 4;
  t.orders.push({ id: 90, kind: 'rush', goods: 'x', plot: 1, loads: 1, done: 0, time: 90, left: 90, bonus: 10 });
  act(t,{ type: 'dispatch', car: 99, order: 90 });
  let deal; for (let i = 0; i < 90 && deal == null; i++) deal = tick(t,1).payouts.find(p => p.order?.id === 90)?.order.deal;
  assert.equal(deal,4 * prizeFor(t));
});
test('goals wait for the first paid trip, and the guide names one only when nothing else needs attention',() => {
  const t = start(7);
  assert.equal(goalsShown(t),false);
  for (let i = 0; i < 20; i++) tick(t,1);
  assert.equal(goalsShown(t),true);
  assert.notDeepEqual(nextStep(t,{ goal: goalStep(t) }),goalStep(t)); // a newcomer still gets the guide's own advice
  const late = play(start(7),50);
  late.orders = []; late.wrecks = []; late.offer = null; late.season.wait = 9; late.cars = late.cars.filter(c => c.route != null);
  assert.equal(misfit(late) ? 'Fleet' : 'Goals',nextStep(late,{ goal: goalStep(late) })[0]);
});
test('a repainted car is a new object, because the 3D town only paints cars it has not seen',() => {
  const t = start(2); goalState(t).done.push('good-as-new');
  const before = t.cars[0];
  act(t,{ type: 'repaint', car: 1, paint: PAINTS[4] });
  assert.notEqual(t.cars[0],before);
  assert.deepEqual(t.cars[0],{ ...before, paint: PAINTS[4] });
});

// The long proofs. A rested, unhurried player who only follows the guide and the goals.
for (const seed of [1,2,3]) test(`goals keep coming from minute 5 to minute 120, town ${seed}`,() => {
  const times = [], t = play({ ...E.newTown(), seed: seed * 7919 },120,{ seen: (n,m) => { if (n.type === 'goal' || n.type === 'project') times.push(m); } });
  assert.ok(ladderDone(t),'left: ' + t.goals.active);
  assert.ok(titles(t).includes('legend') && landmarks(t).length > 15);
  let last = 5;
  for (const m of [...times.filter(m => m > 5),120]) { assert.ok(m - last <= 15,`nothing between ${last} and ${m}`); last = m; }
});
for (const seed of [1,2,3]) test(`no goal is out of reach in an old, badly built town with unbeatable rivals, district order ${seed}`,() => {
  const r = rng(seed), order = regions.filter(x => x.id !== 'center').map(x => [r(),x.id]).sort((a,b) => a[0] - b[0]).map(x => x[1]);
  const t = play(oldTown(seed,order),180);
  assert.ok(ladder().every(g => t.goals.done.includes(g.id)),'left: ' + t.goals.active);
  assert.ok(t.cars.length <= E.fleetLimit(t));
});
test('no goal needs a car, business or district the player cannot buy or find',() => {
  assert.equal(CHAPTERS.length,Math.max(...GOALS.map(g => g.chapter)) + 1);
  assert.equal(Object.keys(CARS).length,GOALS.find(g => g.id === 'open-garage').need);
  const t = start(8);
  for (const g of ladder()) assert.ok(progressOf(t,g) >= 0 && progressOf(t,g) <= g.need,g.id);
});
