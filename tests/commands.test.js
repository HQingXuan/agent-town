import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/engine.js';
import { act } from '../src/goals.js';
import { confirm, hires, plan } from '../src/commands.js';
import { commandPreview, commandTitle, fleetCommands, hireChoices } from '../src/goals-view.js';
import { perMinute } from '../src/guide.js';

function town() {
  const t = { ...E.newTown(), cash: 100000 };
  for (const a of [{ type: 'build', building: 'factory', plot: 0 },{ type: 'build', building: 'depot', plot: 1 },{ type: 'build', building: 'airport', plot: 2 },
    { type: 'expand', plot: 2 },...['mochi-mini','rusty-pickup','iron-ox','tofu-van'].map(model => ({ type: 'buy', model }))]) assert.ok(act(t,a).ok);
  return t;
}
const same = (t,f) => { const before = JSON.stringify(t); const r = f(); assert.equal(JSON.stringify(t),before); return r; };

test('filling free places previews first, then sends the best parked cars to the best routes',() => {
  const t = town(), p = same(t,() => plan(t,{ type: 'fill' }));
  assert.deepEqual([p.rows.length,p.left,p.cost],[3,1,0]);
  assert.equal(p.rows[0].car,3); // the semi, at the air cargo hub
  assert.equal(p.rows[0].plot,2);
  assert.equal(p.rows[0].rate,perMinute(t,t.cars[2],2));
  const cash = t.cash;
  assert.ok(confirm(t,p).ok);
  assert.equal(t.cash,cash);
  assert.equal(t.cars.find(c => c.id === 1).route,null); // the mini earns least and stays parked
  assert.equal(plan(t,{ type: 'fill' }).ok,false);
  for (const [i,l] of t.lots.entries()) if (l && i) assert.ok(E.workers(t,i).length <= E.capacity(t,i));
});
test('repair all takes the most worn cars the money covers, at exactly the previewed price',() => {
  const t = town();
  assert.equal(plan(t,{ type: 'repair' }).ok,false);
  act(t,{ type: 'build', building: 'shop', plot: 3 });
  assert.equal(plan(t,{ type: 'repair' }).ok,false);
  t.cars.forEach((c,i) => { c.cond = 20 + i * 10; });
  act(t,{ type: 'assign', car: 1, plot: 1 });
  const p = same(t,() => plan(t,{ type: 'repair' })), cash = t.cash;
  assert.equal(p.rows.length,4);
  assert.ok(confirm(t,p).ok);
  assert.equal(t.cash,cash - p.cost);
  assert.ok(t.cars.every(c => c.cond === 100) && t.cars[0].route === 1);
  t.cars.forEach(c => { c.cond = 20; }); t.cash = 100;
  const poor = plan(t,{ type: 'repair' });
  assert.ok(poor.rows.length === 1 && poor.left === 3 && poor.cost <= 100);
  t.cash = 0;
  assert.equal(plan(t,{ type: 'repair' }).ok,false);
});
test('buy and assign does both or neither',() => {
  const t = town(), n = t.cars.length, p = same(t,() => plan(t,{ type: 'hire', model: 'canyon-hauler', paint: '#3589f2' }));
  assert.deepEqual([p.cost,p.rows[0].plot],[E.carCost(t,'canyon-hauler'),2]);
  const cash = t.cash;
  assert.ok(confirm(t,p).ok);
  assert.deepEqual([t.cars.length,t.cars.at(-1).route,t.cars.at(-1).paint,cash - t.cash],[n + 1,2,'#3589f2',p.cost]);
  assert.equal(plan(t,{ type: 'hire', model: 'mochi-mini', plot: 1 }).rows[0].plot,1);
  for (const ask of [{ model: 'ghost-racer' },{ model: 'toString' },{ model: 'mochi-mini', plot: 0 },{ model: 'mochi-mini', plot: 99 }]) assert.equal(plan(t,{ type: 'hire', ...ask }).ok,false);
  confirm(t,plan(t,{ type: 'fill' }));
  assert.equal(same(t,() => plan(t,{ type: 'hire', model: 'mochi-mini' })).ok,false);
  const broke = town(); broke.cash = 10;
  assert.equal(plan(broke,{ type: 'hire', model: 'mochi-mini' }).ok,false);
});
test('the list for one place shows every model, best earner first, and says why one cannot be bought',() => {
  const t = town(); act(t,{ type: 'build', building: 'bus', plot: 4 }); t.cash = 5000;
  const list = same(t,() => hires(t,4));
  assert.equal(list[0].model,'lumbus');
  assert.ok(list.every((h,i) => !i || h.rate <= list[i-1].rate) && list.some(h => h.error === 'Not enough cash'));
  const html = hireChoices(t,4);
  assert.match(html,/data-value="lumbus\/4"/);
  assert.match(commandPreview(t,plan(t,{ type: 'hire', model: 'lumbus', plot: 4 })),/Bus terminal · 5 · Passengers/);
});
test('a preview that no longer holds changes nothing',() => {
  const t = town(), p = plan(t,{ type: 'fill' });
  act(t,{ type: 'sell', car: 3 });
  assert.match(same(t,() => confirm(t,p)).error,/changed/);
  const h = plan(t,{ type: 'hire', model: 'tofu-van' });
  act(t,{ type: 'buy', model: 'mochi-mini' });
  assert.match(same(t,() => confirm(t,h)).error,/changed/);
  assert.equal(plan(t,{ type: 'constructor' }).ok,false);
});
test('previews say what happens and what it costs',() => {
  const t = town();
  assert.match(commandPreview(t,plan(t,{ type: 'fill' })),/3 parked cars.*free.*1 more car stay|3 parked cars[^]*free[^]*1 more car/);
  assert.match(commandPreview(t,plan(t,{ type: 'hire', model: 'tofu-van' })),/Buy and assign · \$/);
  act(t,{ type: 'build', building: 'shop', plot: 3 });
  assert.match(commandPreview(t,plan(t,{ type: 'repair' })),/top condition/);
  t.cars[0].cond = 40.5;
  const html = commandPreview(t,plan(t,{ type: 'repair' }));
  assert.match(html,/41% condition/);
  assert.ok(html.includes('data-cmd="confirmPlan"') && !/undefined|NaN/.test(html + fleetCommands()));
  assert.equal(commandTitle({ type: 'repair' }),'Repair all');
});
