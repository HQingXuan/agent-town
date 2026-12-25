import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, newTown, tick } from '../src/engine.js';
import { CARS } from '../src/data/cars.js';
import { candidates, crew, growth, hasRoom, nextStep, perMinute, rankRoutes, routes, bestRate, compactMoney, money } from '../src/guide.js';

test('header amounts use three significant digits while purchase amounts stay exact', () => {
  assert.equal(compactMoney(9999),'$9,999');
  assert.equal(compactMoney(10000),'$10K');
  assert.equal(compactMoney(552030),'$552K');
  assert.equal(compactMoney(13926825),'$13.9M');
  assert.equal(compactMoney(999999),'$1M');
  assert.equal(money(13926825),'$13,926,825');
});

// Click exactly what the guide says, one step every ten seconds.
function follow(town, seconds, seen = []) {
  const best = car => routes(town).filter(i => hasRoom(town,i)).sort((a,b) => perMinute(town,car,b) - perMinute(town,car,a))[0];
  for (let s = 0; s < seconds; s++) {
    tick(town,1);
    if (s % 10) continue;
    const [,title,hint,,cmd,value] = nextStep(town);
    assert.ok(title && hint && cmd);
    seen.push(title);
    if (cmd === 'choose') act(town,{ type:'build', building:value, plot:town.lots.indexOf(null) });
    if (cmd === 'buyMenu') act(town,{ type:'buy', model:Object.keys(CARS).find(m => hint.includes(CARS[m].name)) ?? 'rusty-pickup' });
    if (cmd === 'plot') act(town,{ type:'expand', plot:value });
    if (cmd === 'route') act(town,{ type:'assign', car:value, plot:best(town.cars.find(c => c.id === value)) });
    if (cmd === 'weekMenu') act(town,{ type:'perk', perk:town.offer[0] });
    if (cmd === 'land') act(town,{ type:'purchaseLand', region:'heights' });
    if (value === 'Race') { act(town,{ type:'sponsor', sponsor:'orders' }); act(town,{ type:'race', car:town.cars[0].id }); }
    if (value === 'Orders') {
      const o = town.orders.filter(o => !crew(town,o).length && candidates(town,o).length).sort((a,b) => a.left - b.left)[0];
      act(town,{ type:'dispatch', car:candidates(town,o)[0].id, order:o.id });
    }
  }
  return seen;
}
test('following only the guide leads from an empty town to a second district in ten minutes', () => {
  for (const seed of [1,2,3]) {
    const town = { ...newTown(), seed }, seen = follow(town,600);
    assert.ok(town.cars.length >= 6,`${town.cars.length} cars`);
    assert.equal(town.districts.length,2);
    assert.ok(seen.includes('Buy another car') && seen.some(s => s.startsWith('Expand your')));
  }
});
test('the route list puts the best earner first and full routes last', () => {
  const town = { ...newTown(), cash: 1e6 };
  [['factory',0],['depot',1],['airport',2],['market',3]].forEach(([building,plot]) => act(town,{ type:'build', building, plot }));
  for (let i = 0; i < 2; i++) act(town,{ type:'buy', model:'tofu-van' });
  assert.deepEqual(rankRoutes(town,town.cars[0]).map(r => r.plot),[2,3,1]);
  act(town,{ type:'assign', car:1, plot:2 });
  assert.deepEqual(rankRoutes(town,town.cars[1]).map(r => [r.plot,r.full]),[[3,false],[1,false],[2,true]]);
  assert.equal(bestRate(town,{ model:'iron-ox', cond:100, up:{} }).plot,3,'the best route with room');
  assert.equal(rankRoutes(town,town.cars[0])[0].full,false,'its own route is not full to itself');
});
test('the guide never hides an order that is about to end, and stops teaching a big town', () => {
  const town = { ...newTown(), seed: 1 }; follow(town,600); town.offer = null;
  const rush = { id: 999, kind: 'rush', goods: 'tea', plot: routes(town)[0], loads: 2, done: 0, time: 60, left: 20, bonus: 5 };
  town.orders = [rush];
  assert.equal(nextStep(town)[5],'Orders');
  assert.equal(nextStep(town,{ placing: 'depot' })[5],'Orders','even while placing a building');
  town.orders = []; town.season.wait = 60; town.wrecks = []; town.cash = 1e6;
  while (town.cars.length < 12) town.cars.push({ ...town.cars[0], id: 500 + town.cars.length });
  // All trucks on cargo: a bus there would get a suggestion to move.
  for (const c of town.cars) c.model = 'rusty-pickup', c.route = routes(town)[0], c.cond = 20, delete c.job;
  assert.equal(nextStep(town)[1],'Your fleet is working');
});
test('with a full fleet the guide suggests an expansion, which makes room for the next car', () => {
  const town = { ...newTown(), cash: 1e6 };
  act(town,{ type:'build', building:'factory', plot:0 }); act(town,{ type:'purchaseLand', region:'heights' });
  [['shop',1],['depot',2]].forEach(([building,plot]) => act(town,{ type:'build', building, plot }));
  while (act(town,{ type:'buy', model:'rusty-pickup' }).ok);
  for (const c of town.cars) c.route = 2;
  town.perks.dock = 20; // free places, but no room for a car to fill them
  const { step } = growth(town);
  assert.deepEqual(step.slice(4),['plot',2]); assert.match(step[2],/^Your fleet is full/);
  act(town,{ type:'expand', plot:2 });
  assert.equal(growth(town).step[4],'buyMenu');
});
