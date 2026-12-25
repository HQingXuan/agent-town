import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fleetLimit, act, advance, capacity, contract, income, newTown, reserve, tick, workers } from '../src/engine.js';
import { BUILDINGS } from '../src/data/economy.js';
import { CARS } from '../src/data/cars.js';
import { DIVISIONS, PERKS, SPONSORS, TECH } from '../src/data/goals.js';
import { atTopSpeed, findWreck } from '../src/progress.js';
import { loadTown } from '../src/regions.js';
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
  const t = starter(); t.cash = 5000; const c = buy(t); assign(t,1,7);
  deny(t,{type:'assign',car:99,plot:7}); deny(t,{type:'assign',car:2,plot:7});
  deny(t,{type:'remove',plot:7}); deny(t,{type:'sell',car:1});
  doIt(t,{type:'expand',plot:7}); assign(t,2,7); assert.equal(workers(t,7).length,2);
  build(t,'depot',1); advance(t,5); const share=Math.floor(contract(t,c).pay*c.progress); assert.ok(share>0); assign(t,c.id,1);
  assert.equal(c.progress,0); assert.equal(c.earned,share); assert.equal(c.route,1);
  assert.equal(t.cars[0].route,7);
});
test('maintenance unlocks repairs and capped mechanical upgrades', () => {
  const t=starter(), c=t.cars[0];
  deny(t,{type:'upgrade',car:1,part:'engine'});
  build(t,'shop',3); assign(t,1,7); advance(t,1800);
  assert.equal(c.cond,0); assert.ok(income(t)>0);
  const {progress}=c, cash=t.cash; assert.ok(progress>0); // a working car is serviced without leaving its route
  doIt(t,{type:'repair',car:1}); assert.equal(c.cond,100); assert.equal(cash-t.cash,100);
  doIt(t,{type:'upgrade',car:1,part:'tires'}); assert.deepEqual([c.route,c.progress],[7,progress]);
  deny(t,{type:'sell',car:1}); assign(t,1,null);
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
test('catalog cars are for sale, barn finds are not', () => {
  for(const model of Object.keys(CARS)) {
    const t=starter(); t.cash=20000;
    if(CARS[model].barn) { deny(t,{type:'buy',model}); continue; }
    const c=buy(t,model);
    assert.equal(c.model,model); assert.equal(c.route,null);
  }
});
function order(t,over={}) {
  const o={id:t.orderId++,kind:'rush',goods:'fireworks',plot:7,loads:2,done:0,time:60,left:60,bonus:500,...over};
  t.orders.push(o); return o;
}
test('an order borrows a car, pays its bonus and returns the car to its route', () => {
  const t=starter(); t.cash=5000; build(t,'market',1); assign(t,1,1);
  const o=order(t); doIt(t,{type:'dispatch',car:1,order:o.id});
  assert.equal(t.cars[0].route,7); assert.equal(workers(t,1).length,1);
  deny(t,{type:'dispatch',car:1,order:o.id}); deny(t,{type:'remove',plot:1}); deny(t,{type:'sell',car:1});
  const cash=t.cash, {pay,seconds}=contract(t,t.cars[0]);
  t.nextOrder=1e9;
  const {payouts}=tick(t,seconds*2+1); // 1.5 loads a trip: two trips
  assert.equal(t.cash-cash,2*pay+500); assert.equal(payouts.at(-1).order,o);
  assert.equal(t.cars[0].route,1); assert.ok(!('job' in t.cars[0])); assert.equal(t.rp,1);
});
test('a missed order costs nothing, and orders check the car', () => {
  const t=starter(); t.nextOrder=1e9;
  deny(t,{type:'dispatch',car:1,order:order(t,{kind:'prestige'}).id});
  const o=order(t,{loads:6,left:5}); doIt(t,{type:'dispatch',car:1,order:o.id});
  const cash=t.cash, {pay,seconds}=contract(t,t.cars[0]), {news}=tick(t,6);
  assert.ok(news.some(n=>n.type==='late')); assert.equal(t.cash,cash+Math.floor(pay*6/seconds)); assert.equal(t.cars[0].route,null);
  const p=order(t); doIt(t,{type:'dispatch',car:1,order:p.id}); assign(t,1,null); // recall mid-order
  assert.equal(t.cars[0].route,null); assert.ok(!('back' in t.cars[0]));
  doIt(t,{type:'dispatch',car:1,order:p.id}); assign(t,1,7);
  assert.equal(t.cars[0].route,7); assert.ok(!t.cars[0].job);
});
test('orders pay the finished share of every trip they cut short', () => {
  const t=starter(); t.nextOrder=1e9; t.cash=9000; doIt(t,{type:'buy',model:'mochi-mini'});
  assign(t,1,7); const pay=contract(t,t.cars[0]).pay;
  t.cars[0].progress=.98; const o=order(t,{loads:1}); let cash=t.cash, cond=t.cars[0].cond;
  assert.equal(doIt(t,{type:'dispatch',car:1,order:o.id}),Math.floor(pay*.98));
  assert.equal(t.cash-cash,Math.floor(pay*.98)); assert.ok(Math.abs(cond-t.cars[0].cond-.98)<1e-9);
  o.loads=9; doIt(t,{type:'dispatch',car:2,order:o.id}); o.loads=1; // two helpers, one load left
  t.cars[0].progress=.999; t.cars[1].progress=.5; cash=t.cash;
  const pays=t.cars.map(c=>contract(t,c).pay), {payouts}=tick(t,.05);
  assert.ok(payouts[0].order); assert.ok(o.part>=Math.floor(pays[1]*.5)); assert.equal(t.cash-cash,pays[0]+o.bonus+o.part);
  assert.ok(t.cars.every(c=>!c.job));
});
test('a Recall pays the finished share, and recalling over and over earns nothing extra', () => {
  for (const step of [.05,.5,3]) {
    const make=()=>{ const t=starter(); t.nextOrder=1e9; assign(t,1,7); return t; }, calm=make(), busy=make();
    for (let s=0;s<120;s+=step) { tick(calm,step); tick(busy,step); assign(busy,1,null); assign(busy,1,7); }
    assert.ok(busy.cash<=calm.cash+contract(calm,calm.cars[0]).pay*calm.cars[0].progress+1);
    if (step===3) assert.ok(busy.cars[0].earned>calm.cars[0].earned*.8,'the finished shares are paid');
    assert.ok(busy.cars[0].cond<=calm.cars[0].cond+1e-9);
  }
});
test('sending and recalling a car over and over never beats leaving it on its route', () => {
  for (const step of [.05,.5,3]) {
    const make=()=>{ const t=starter(); t.nextOrder=1e9; assign(t,1,7); return t; }, calm=make(), busy=make();
    const o=order(busy,{loads:99,time:1e9,left:1e9}), found=busy.dry;
    for (let s=0;s<120;s+=step) {
      tick(calm,step); tick(busy,step);
      doIt(busy,{type:'dispatch',car:1,order:o.id}); assign(busy,1,null); if(busy.cars[0].route==null) assign(busy,1,7);
    }
    const whole=calm.cash+contract(calm,calm.cars[0]).pay*calm.cars[0].progress;
    assert.ok(busy.cash<=whole+1,`step ${step}: ${busy.cash} against ${whole}`);
    assert.ok(busy.cars[0].cond<=calm.cars[0].cond+1e-9,'trips cut short still wear the car');
    assert.ok(busy.dry-found<=calm.dry,'cut trips are not deliveries for barn finds');
  }
});
test('engine and turbo stop helping deliveries exactly when the game says so', () => {
  const t=starter();
  for (const [model,top] of [['iron-ox',true],['rusty-pickup',false],['stallion-v8',false],['crusher-4x4',true]]) {
    const car={model,cond:100,up:{},route:7}, faster=contract(t,{...car,up:{engine:1}}).seconds<contract(t,car).seconds;
    assert.equal(atTopSpeed(car),top); assert.equal(faster,!top);
  }
});
test('income counts a car on an order at its regular route', () => {
  const t=starter(); t.cash=5000; build(t,'market',1); assign(t,1,1);
  const before=income(t); assert.ok(before>0);
  const o=order(t); doIt(t,{type:'dispatch',car:1,order:o.id}); assert.equal(income(t),before);
  assign(t,1,null); assign(t,1,null); assert.equal(income(t),0);
  doIt(t,{type:'dispatch',car:1,order:o.id}); assert.equal(income(t),0,'a parked car has no regular route');
});
test('a working car races and carries on with the same trip, also during an order', () => {
  const t=starter(); t.nextOrder=1e9; assign(t,1,7); doIt(t,{type:'sponsor',sponsor:'wins'});
  const c=t.cars[0]; tick(t,2); const {progress}=c;
  doIt(t,{type:'race',car:1}); assert.equal(c.route,7); assert.equal(c.progress,progress);
  t.season.wait=0; const o=order(t); doIt(t,{type:'dispatch',car:1,order:o.id}); tick(t,2);
  doIt(t,{type:'race',car:1}); assert.equal(c.job,o.id); assert.ok(c.progress>0);
});
test('recall from an order returns the car to its regular route, and a second recall parks it', () => {
  const t=starter(); t.cash=5000; build(t,'market',1); assign(t,1,1);
  doIt(t,{type:'dispatch',car:1,order:order(t).id}); assign(t,1,null);
  assert.equal(t.cars[0].route,1); assert.ok(!('job' in t.cars[0]) && !('back' in t.cars[0]));
  assign(t,1,null); assert.equal(t.cars[0].route,null);
});
test('wrecks are restored in three steps into a car that sells for more than it cost', () => {
  const t=starter(); t.cash=9000; const w=findWreck(t), before=t.cash;
  deny(t,{type:'restore',wreck:w.id}); build(t,'shop',3);
  let car; for(let i=0;i<3;i++) car=doIt(t,{type:'restore',wreck:w.id,paint:'#3589f2'});
  const spent=before-t.cash-BUILDINGS.shop.cost;
  assert.ok(car.vintage && Object.keys(car.up).length); assert.equal(t.wrecks.length,0);
  const cash=t.cash; doIt(t,{type:'sell',car:car.id}); assert.ok(t.cash-cash>spent);
});
test('each week offers two different boosts and waits for a choice', () => {
  const t=starter(); t.nextOrder=1e9; tick(t,150);
  assert.equal(t.week,2); assert.equal(new Set(t.offer).size,2);
  const left=t.weekLeft; tick(t,50); assert.equal(t.weekLeft,left);
  deny(t,{type:'perk',perk:Object.keys(PERKS).find(p=>!t.offer.includes(p))});
  t.offer=['dock','cash']; doIt(t,{type:'perk',perk:'dock'}); assert.equal(capacity(t,7),2); assert.equal(t.offer,null);
});
test('a season needs a sponsor, spaces out races, and promotes the winner', () => {
  const t=starter(); t.cash=30000; const c=buy(t,'thunder-x');
  deny(t,{type:'race',car:c.id}); doIt(t,{type:'sponsor',sponsor:'wins'}); deny(t,{type:'sponsor',sponsor:'rain'});
  assert.equal(c.route,null);
  const before=t.cash; let r;
  for(let i=0;i<5;i++) {
    r=doIt(t,{type:'race',car:c.id,setup:'balanced'}); assert.ok(r.won);
    deny(t,{type:'race',car:c.id}); t.season.wait=0;
  }
  const {prize}=DIVISIONS[0];
  assert.equal(r.final.place,1); assert.equal(t.cash-before,prize*(5+6+SPONSORS.wins.pay));
  assert.equal(t.season.div,1); assert.equal(t.season.n,2); assert.equal(t.season.round,0); assert.equal(t.cups,1);
});
test('research is paid once and unlocks its part', () => {
  const t=starter(); t.cash=9000; build(t,'shop',3);
  deny(t,{type:'upgrade',car:1,part:'nitro'}); deny(t,{type:'research',tech:'nitro'});
  t.rp=TECH.nitro.cost; doIt(t,{type:'research',tech:'nitro'}); assert.equal(t.rp,0);
  deny(t,{type:'research',tech:'nitro'}); doIt(t,{type:'upgrade',car:1,part:'nitro'});
});
test('a save from before seasons loads with its town intact', () => {
  const t=starter(); const {cash,lots,cars,nextId,districts}=t;
  const old=loadTown({cash,lots,cars,nextId,districts,wins:3,starts:4,cups:1,cup:{car:1,round:1}});
  assert.ok(!('cup' in old)); assert.equal(old.wins,3); assign(old,1,7); tick(old,200); assert.ok(old.cash>cash);
});
test('5,000 mixed commands keep the economy, plots and cars valid', () => {
  const t=starter(), r=rng(92), pick=a=>a[Math.floor(r()*a.length)];
  const types=['build','expand','remove','buy','upgrade','assign','assign','repair','race','sell','dispatch','dispatch','restore','scrap','perk','research','sponsor'];
  for(let i=0;i<5000;i++) {
    const c=pick(t.cars);
    act(t,{type:pick(types),car:c?.id,model:pick(Object.keys(CARS)),building:pick(Object.keys(BUILDINGS)),
      plot:pick([null,0,1,2,3,4,5,6,7]),part:'engine',order:pick(t.orders)?.id,
      wreck:t.wrecks[0]?.id,perk:t.offer?.[0],tech:pick(Object.keys(TECH)),sponsor:pick(Object.keys(SPONSORS))});
    tick(t,5);
    assert.ok(Number.isInteger(t.cash) && t.cash>=reserve(t));
    for(const car of t.cars) {
      assert.ok(car.cond>=0 && car.cond<=100 && car.progress>=0 && car.progress<1);
      if(car.route!==null) assert.ok(t.lots[car.route] && workers(t,car.route).length<=capacity(t,car.route));
      assert.equal(!!car.job, t.orders.some(o=>o.id===car.job));
    }
  }
});

test('only the newest tab may save', async () => {
  const { claimSave } = await import('../src/tab.js');
  const kept = new Map(), storage = { setItem: (k, v) => kept.set(k, v), getItem: k => kept.get(k) ?? null };
  const first = claimSave(storage);
  assert.equal(first(), false);
  const second = claimSave(storage);
  assert.deepEqual([first(), second()], [true, false]);
  const reloaded = claimSave(storage);
  assert.deepEqual([second(), reloaded()], [true, false], 'reloading a tab takes the save back');
  kept.clear();
  assert.equal(reloaded(), false, 'cleared storage is not another tab');
});
test('the fleet limit covers every place a town can ever have, and only districts raise it', () => {
  const t=starter(); t.cash=1e12;
  for(const [i,id] of [null,'heights','port','valley','bay','onsen','island'].entries()) {
    if(id) doIt(t,{type:'purchaseLand',region:id});
    assert.equal(fleetLimit(t),36+30*i);
    t.perks.dock=PERKS.dock.max;
    for(let p=0;p<t.lots.length;p++) { t.lots[p]??={type:'depot',level:3}; if(t.lots[p].type!=='factory') t.lots[p].level=3; }
    assert.ok(t.lots.reduce((n,l,p)=>n+(l.type==='factory'?0:capacity(t,p)),0)<=fleetLimit(t));
  }
  const u=starter(); u.cash=1e12;
  while(u.cars.length<36) buy(u);
  deny(u,{type:'buy',model:'rusty-pickup'}); doIt(u,{type:'expand',plot:7}); deny(u,{type:'buy',model:'rusty-pickup'});
});
