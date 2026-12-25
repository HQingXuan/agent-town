// Cargo and passengers: pay, places, orders, guidance and old saves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, contract, newTown, staffed, tick } from '../src/engine.js';
import { CARS } from '../src/data/cars.js';
import { BUILDINGS, fit, payload, suits } from '../src/data/economy.js';
import { ORDERS, orderWork } from '../src/data/goals.js';
import { carries } from '../src/progress.js';
import { loadTown } from '../src/regions.js';
import { stats } from '../src/race.js';
import { cargoText, misfit, nextStep, perMinute } from '../src/guide.js';

const places = Object.keys(BUILDINGS).filter(t => BUILDINGS[t].pay), work = t => BUILDINGS[t].work;
const forSale = Object.keys(CARS).filter(m => !CARS[m].barn);
// Plot 0 is the factory, then one site of each type, with one car of each model parked.
function town(types, models=[]) {
  const t = { ...newTown(), cash:1e6, nextOrder:1e9, weekLeft:1e9 };
  for (const [plot,building] of ['factory',...types].entries()) assert.ok(act(t,{type:'build',building,plot}).ok);
  for (const model of models) assert.ok(act(t,{type:'buy',model}).ok);
  t.season.wait = 1e9;
  return t;
}
const rate = (t,model,plot) => perMinute(t,{model,cond:100,up:{}},plot);
const send = (t,car,order) => act(t,{type:'dispatch',car,order:order.id});
const order = (t,kind,plot,loads,over={}) => {
  const o = {id:t.orderId++,kind,goods:'x',plot,loads,done:0,time:900,left:900,bonus:500,...over};
  t.orders.push(o); return o;
};

test('three places take passengers, are open to every car, and suit a beginner, buses and limos', () => {
  assert.deepEqual(places.filter(t => work(t) === 'people'),['taxi','bus','hotel']);
  assert.deepEqual(['taxi','bus','hotel'].map(t => [BUILDINGS[t].name,BUILDINGS[t].color]),
    [['Taxi stand','#f5c542'],['Bus terminal','#e86f9a'],['Grand hotel','#7a3b5e']]);
  const t = newTown();
  assert.ok(act(t,{type:'build',building:'factory',plot:0}).ok); assert.ok(act(t,{type:'build',building:'taxi',plot:1}).ok);
  assert.ok(act(t,{type:'buy',model:'bento-box'}).ok); assert.ok(act(t,{type:'assign',car:1,plot:1}).ok);
  const {cash} = t; tick(t,11); assert.ok(t.cash > cash,'a first town can live on passengers alone');
});
test('trucks earn most with cargo, buses and limos with passengers, and small cars do both', () => {
  const by = shape => fit(Object.keys(CARS).find(m => CARS[m].shape === shape)), shapes = [...new Set(Object.values(CARS).map(c => c.shape))];
  for (const s of ['semi','pickup','van','suv','monster']) assert.ok(by(s).cargo > 2*by(s).people,s);
  for (const s of ['bus','limo']) assert.ok(by(s).people >= 1.5*by(s).cargo,s);
  for (const s of ['kei','hatch','sedan','coupe','muscle','super']) assert.ok(by(s).cargo === 1 && by(s).people > 1 && by(s).people < by('bus').people,s);
  assert.equal(Math.max(...shapes.map(s => by(s).cargo)),by('semi').cargo);
  assert.ok(by('bus').seats > 3*by('limo').seats,'a bus carries many');
  for (const m of forSale) for (const p of places) assert.equal(payload(m,p) > fit(m)[work(p)],suits(m,p),'25% more at the place made for it');
});
test('each passenger place pays its own kind of car best, and the limo earns most of all at the hotel', () => {
  const t = town(['taxi','bus','hotel']), upTo = price => forSale.filter(m => CARS[m].price <= price);
  const best = (plot,price) => upTo(price).sort((a,b) => rate(t,b,plot)-rate(t,a,plot))[0];
  assert.equal(CARS[best(1,1400)].shape,'hatch'); assert.equal(best(2,1e9),'lumbus'); assert.equal(best(3,1e9),'big-limo');
  assert.ok(rate(t,'big-limo',3) > rate(t,'big-limo',2) && rate(t,'big-limo',3) > rate(t,'lumbus',3));
});
test('neither kind of work dominates: the best car at the best place earns about the same', () => {
  const t = town(['airport','hotel']);
  for (const up of [{},{engine:2}]) {
    const top = plot => Math.max(...forSale.map(model => perMinute(t,{model,cond:100,up},plot)));
    assert.ok(top(2)/top(1) > .9 && top(2)/top(1) <= 1.001,`${top(2)/top(1)}`);
  }
});
test('every body style is the best choice for something a player meets', () => {
  const t = town(places), found = new Map(), note = (m,why) => found.set(CARS[m].shape,[...found.get(CARS[m].shape) ?? [],why]);
  for (const {price} of Object.values(CARS)) {
    const models = forSale.filter(m => CARS[m].price <= price); if (!models.length) continue;
    const top = f => models.reduce((a,b) => f(b) > f(a) ? b : a);
    places.forEach((p,i) => note(top(m => rate(t,m,i+1)),`${p} for ${price}`));
    note(top(m => stats({model:m}).power/stats({model:m}).weight),`racing for ${price}`);
    note(top(m => Object.keys(ORDERS).filter(k => orderWork(k) === 'cargo' && ORDERS[k].fits({model:m,cond:100})).length),`cargo orders for ${price}`);
  }
  assert.deepEqual(new Set(Object.values(CARS).map(c => c.shape)),new Set(found.keys()));
});
test('orders match the place, and passenger orders are counted in passengers', () => {
  for (const [types,kind] of [[['depot','market'],'cargo'],[['taxi','hotel'],'people'],[['depot','bus'],null]]) {
    const t = town(types,['rusty-pickup','lumbus','big-limo','mochi-mini']), seen = new Set();
    for (let i = 0; i < 150; i++) {
      t.orders = []; t.nextOrder = 0; tick(t,1);
      const [o] = t.orders, w = orderWork(o.kind); seen.add(o.kind);
      assert.equal(w,work(t.lots[o.plot].type)); if (kind) assert.equal(w,kind);
      assert.equal(o.loads % (ORDERS[o.kind].group ?? 1),0); assert.ok(o.loads >= 2 && o.bonus > 0);
      assert.match(cargoText(o),w === 'people' ? /^\d+ passengers to / : /^\d+ loads of /);
    }
    assert.equal(seen.size,Object.keys(ORDERS).filter(k => !kind || orderWork(k) === kind).length,'every order turns up');
  }
});
test('passenger orders ask for suitable cars, and heavy hauls no longer take a bus', () => {
  const who = kind => forSale.filter(model => ORDERS[kind].fits({model,cond:100,up:{}}));
  assert.deepEqual(who('school'),['lumbus']);
  assert.deepEqual(new Set(who('wedding').map(m => CARS[m].shape)),new Set(['muscle','coupe','limo','super']));
  assert.ok(!ORDERS.wedding.fits({model:'big-limo',cond:50}));
  assert.equal(who('concert').length,forSale.length);
  assert.ok(who('flight').includes('comet-gt') && !who('flight').includes('lumbus'));
  assert.deepEqual(new Set(who('heavy').map(m => CARS[m].shape)),new Set(['pickup','van','semi','monster']));
});
test('a bus fills a school trip in few runs, and enough seats means enough cars', () => {
  const t = town(['bus'],['lumbus','lumbus','lumbus']), o = order(t,'school',1,48);
  assert.ok(send(t,1,o).ok); assert.ok(!staffed(t,o)); assert.ok(send(t,2,o).ok); assert.ok(staffed(t,o));
  assert.equal(send(t,3,o).error,'Enough cars on this order');
  const {seconds,pay} = contract(t,t.cars[0]), {cash} = t; tick(t,seconds+.1);
  assert.equal(o.done,48); assert.equal(t.orders.length,0); assert.ok(t.cash >= cash + 2*pay-1 + o.bonus);
  const small = order(t,'concert',1,8); t.cars[0].model = 'mochi-mini'; assert.ok(send(t,1,small).ok);
  tick(t,contract(t,t.cars[0]).seconds+.1); assert.equal(small.done,4);
});
test('loads that are not whole numbers stay readable', () => {
  const t = town(['depot'],['boulder-suv']), o = order(t,'rush',1,6); send(t,1,o);
  for (let i = 0; i < 3; i++) tick(t,contract(t,t.cars[0]).seconds);
  assert.ok([2.8,4.2].includes(o.done),`${o.done}`);
});
test('the guide suggests a suitable car for a free place and names the work', () => {
  const t = town(['bus']); t.cars = []; act(t,{type:'buy',model:'rusty-pickup'}); act(t,{type:'assign',car:1,plot:1});
  t.lots[1].level = 2; t.cars[0].earned = 1; t.cash = 6000;
  const [,title,hint] = nextStep(t);
  assert.equal(title,'Buy another car'); assert.match(hint,/bus terminal.*Lumbus.*passengers/);
});
test('the guide suggests moving a badly matched car once, only to a much better place with room', () => {
  const t = town(['depot','bus'],['lumbus']); act(t,{type:'assign',car:1,plot:1});
  assert.equal(misfit(t).plot,2); assert.match(nextStep({...t,cash:0})[1],/^Move Lumbus/);
  act(t,{type:'assign',car:1,plot:2}); assert.equal(misfit(t),null,'done once it moved');
  const full = town(['depot','bus'],['lumbus','lumbus']); act(full,{type:'assign',car:1,plot:2}); act(full,{type:'assign',car:2,plot:1});
  assert.equal(misfit(full),null,'no room, no suggestion');
  const mini = town(['airport','taxi'],['mochi-mini']); act(mini,{type:'assign',car:1,plot:1});
  assert.equal(misfit(mini),null,'a well-paid car is left alone');
  const o = order(t,'concert',2,400); act(t,{type:'assign',car:1,plot:1}); send(t,1,o); assert.equal(misfit(t),null,'not during an order');
});

// ---------- old saves ----------
const before = t => { const {rules,...old} = structuredClone(t); return JSON.parse(JSON.stringify(old)); };
test('an old save keeps its cars, routes and money, and hears about a bus on cargo once', () => {
  const t = town(['depot','airport'],['lumbus','iron-ox','big-limo']); act(t,{type:'assign',car:1,plot:1}); act(t,{type:'assign',car:2,plot:2});
  const old = before(t), {busNews,rules,...loaded} = loadTown(structuredClone(old));
  assert.equal(busNews,true); assert.equal(rules,2); assert.deepEqual(loaded,old);
  const again = loadTown(JSON.parse(JSON.stringify({...loaded,rules}))); assert.ok(!again.busNews,'only once');
  assert.ok(!loadTown(before(town(['depot'],['iron-ox']))).busNews,'no bus on a route, no message');
  assert.ok(!newTown().busNews && newTown().rules === 2);
});
test('a bus on an order from an old save still finishes it in the promised number of trips', () => {
  const t = town(['depot','airport'],['lumbus','iron-ox']); act(t,{type:'assign',car:1,plot:2});
  const o = order(t,'heavy',1,3); t.cars[0].back = 2; t.cars[0].route = 1; t.cars[0].job = o.id; t.cars[0].progress = .5;
  const old = loadTown(before(t)), bus = old.cars[0]; assert.equal(bus.job,o.id); assert.equal(bus.progress,.5); assert.ok(old.busNews);
  assert.equal(carries(old.orders[0],bus),1.5);
  old.nextOrder = 1e9; const {seconds} = contract(old,bus); tick(old,seconds*.5+.01); assert.equal(old.orders[0].done,1.5);
  tick(old,seconds*1.1); assert.equal(old.orders.length,0);
  assert.equal(bus.route,2); assert.ok(!('load' in bus) && !('job' in bus),'back on its route, under the new rules');
});
test('only a bus earns less on cargo than before', () => {
  const was = { semi:2, pickup:1.5, van:1.5, bus:1.5, suv:1.25, monster:1.25 };
  for (const m of Object.keys(CARS)) {
    const {shape} = CARS[m], now = fit(m).cargo, then = was[shape] ?? 1;
    if (shape === 'bus') assert.ok(now < then); else assert.ok(now >= then,shape);
  }
});
