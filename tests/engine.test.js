import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, advance, contract, income, newTown, reserve, workers } from '../src/engine.js';
import { BOTS, BUILDINGS } from '../src/data/economy.js';
import { CARS } from '../src/data/cars.js';
import { position } from '../src/map.js';
import { rng, stats } from '../src/race.js';

function doIt(t, a) {
  const r = act(t, a);
  assert.ok(r.ok, r.error);
  return r.result;
}
function deny(t, a) {
  const before = structuredClone(t);
  assert.equal(act(t,a).ok, false);
  assert.deepEqual(t,before);
}
const build = (t,building,plot) => doIt(t,{type:'build',building,plot});
const buy = (t,model='rusty-pickup') => doIt(t,{type:'buy',model});
const assign = (t,car,plot) => doIt(t,{type:'assign',car,plot});
function starter() {
  const t = newTown();
  build(t,'factory',0); build(t,'depot',7); buy(t);
  return t;
}

test('the player starts alone, with land and cash only, indefinitely', () => {
  const t = newTown();
  assert.equal(t.cash,2000); assert.equal(t.cars.length,0);
  assert.deepEqual(t.lots,Array(8).fill(null));
  assert.deepEqual(advance(t,86400),[]); assert.deepEqual(t,newTown());
  deny(t,{type:'buy',model:'mochi-mini'});
  deny(t,{type:'build',building:'shop',plot:1});
});
test('construction uses chosen land and protects the startup budget', () => {
  const t = newTown(); build(t,'factory',5);
  assert.equal(t.lots[5].type,'factory'); assert.equal(t.cash,1400);
  for (const plot of [5,8,-1,.5]) deny(t,{type:'build',building:'shop',plot});
  deny(t,{type:'build',building:'factory',plot:1});
  deny(t,{type:'buy',model:'bumble-hatch'});
  build(t,'shop',0); deny(t,{type:'build',building:'market',plot:3});
  buy(t); build(t,'depot',4); assert.equal(t.cash,350);
});
test('no idle movement, work or earnings without an explicit route', () => {
  const t = starter(), c = t.cars[0], before = structuredClone(t);
  assert.ok(position(t,c,0).parked);
  advance(t,1000); assert.deepEqual(t,before); assert.equal(income(t),0);
  for (const plot of [0,4,8,'7']) deny(t,{type:'assign',car:c.id,plot});
  assign(t,c.id,7);
  const {pay,seconds} = contract(t,c); assert.equal(pay,68);
  advance(t,seconds/4); assert.ok(c.progress>0); assert.equal(c.earned,0);
  assert.equal(advance(t,seconds*2).length,2); assert.equal(c.earned,136); assert.equal(t.cash,936);
  assert.equal(c.cond,98); assert.ok(income(t)>0);
  assign(t,c.id,null); const parked = structuredClone(t);
  advance(t,1000); assert.deepEqual(t,parked);
});
test('routes accept only owned cars, enforce capacity, and allow explicit reassignment', () => {
  const t = starter(); const c = buy(t); assign(t,1,7);
  deny(t,{type:'assign',car:99,plot:7}); deny(t,{type:'assign',car:2,plot:7});
  deny(t,{type:'remove',plot:7}); deny(t,{type:'sell',car:1});
  doIt(t,{type:'expand',plot:7}); assign(t,2,7); assert.equal(workers(t,7).length,2);
  build(t,'depot',1); advance(t,5); assign(t,c.id,1);
  assert.equal(c.progress,0); assert.equal(c.earned,0); assert.equal(c.route,1);
  assert.equal(t.cars[0].route,7);
});
test('maintenance unlocks repairs and capped mechanical upgrades', () => {
  const t=starter(), c=t.cars[0];
  deny(t,{type:'upgrade',car:1,part:'engine'});
  build(t,'shop',3); assign(t,1,7); advance(t,1800);
  assert.equal(c.cond,0); assert.ok(income(t)>0);
  deny(t,{type:'repair',car:1}); assign(t,1,null);
  doIt(t,{type:'repair',car:1}); assert.equal(c.cond,100);
  const power=stats(c).power;
  for(let i=0;i<5;i++) doIt(t,{type:'upgrade',car:1,part:'engine'});
  assert.ok(stats(c).power>power);
  deny(t,{type:'upgrade',car:1,part:'engine'});
  deny(t,{type:'upgrade',car:1,part:'mood'});
});
test('selling and demolition cannot strand the town', () => {
  const t=starter(); t.cash=0;
  deny(t,{type:'sell',car:1}); deny(t,{type:'remove',plot:7});
  deny(t,{type:'remove',plot:0}); t.cash=500; doIt(t,{type:'remove',plot:7});
  assert.equal(t.lots[7],null); assert.equal(t.cash,650);
  doIt(t,{type:'sell',car:1}); assert.equal(t.cars.length,0);
  assert.ok(t.cash>=reserve(t));
});
test('all catalog cars are purchasable without story gates', () => {
  for(const model of Object.keys(CARS)) {
    const t=starter(); t.cash=20000; const c=buy(t,model);
    assert.equal(c.model,model); assert.equal(c.route,null);
  }
});
test('only visiting bots can oppose an idle owned car', () => {
  const t=starter(); buy(t);
  for (const rival of [1,2,'2','player','gus','__proto__','constructor']) deny(t,{type:'race',car:1,rival});
  assign(t,1,7); deny(t,{type:'race',car:1,rival:'pine'});
  for (const rival of Object.keys(BOTS)) {
    const r=doIt(t,{type:'race',car:2,rival});
    assert.equal(r.rival.town,BOTS[rival].town);
    assert.equal(t.cars.length,2); assert.equal(t.cars[0].route,7);
    assert.equal(t.lots[0].type,'factory');
  }
});
test('Grand Prix runs on demand, locks the entrant and rewards wins without changing ownership', () => {
  const t=starter(); t.cash=30000;
  const c=buy(t,'thunder-x'), before=t.cash;
  for(const [round,town] of ['Pine Hollow','Coral Bay','Summit City'].entries()) {
    if(round) {
      deny(t,{type:'cup',car:1}); deny(t,{type:'sell',car:c.id});
      deny(t,{type:'assign',car:c.id,plot:7});
    }
    const r=doIt(t,{type:'cup',car:c.id});
    assert.equal(r.rival.town,town); assert.ok(r.won);
  }
  assert.equal(t.cash-before,1010); assert.equal(t.cups,1);
  assert.equal(t.cup,null); assert.equal(t.cars.length,2);
  assert.ok(!('champion' in t));
});
test('losing a race has no effect on land, other cars or control', () => {
  const t=starter(), before=structuredClone(t);
  const result=doIt(t,{type:'race',car:1,rival:'nova'});
  assert.equal(result.won,false); assert.equal(t.cash,before.cash); assert.deepEqual(t.lots,before.lots);
  assign(t,1,7); advance(t,60); assert.ok(t.cash>before.cash);
});
test('5,000 mixed commands keep the economy, plots and cars valid', () => {
  const t=starter(), r=rng(92), pick=a=>a[Math.floor(r()*a.length)];
  const types=['build','expand','remove','buy','upgrade','assign','assign','repair','race','sell','cup','forfeit'];
  for(let i=0;i<5000;i++) {
    const c=pick(t.cars);
    act(t,{type:pick(types),car:c?.id,model:pick(Object.keys(CARS)),building:pick(Object.keys(BUILDINGS)),
      plot:pick([null,0,1,2,3,4,5,6,7]),part:'engine',rival:'pine'});
    advance(t,5);
    assert.ok(Number.isInteger(t.cash) && t.cash>=reserve(t));
    for(const car of t.cars) {
      assert.ok(car.cond>=0 && car.cond<=100 && car.progress>=0 && car.progress<1);
      if(car.route!==null) assert.ok(workers(t,car.route).length<=t.lots[car.route].level);
    }
  }
});
