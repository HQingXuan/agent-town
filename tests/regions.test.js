import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, advance, contract, fleetLimit, newTown } from '../src/engine.js';
import { center, heights, loadTown, plotAt, port, townCamera } from '../src/regions.js';
import { position } from '../src/map.js';

function play(town,action) {
  const response=act(town,action);
  assert.ok(response.ok,response.error);
  return response.result;
}
function start(plot=0) {
  const town=newTown();
  play(town,{type:'build',plot,building:'factory'});
  return town;
}
const unlock=(town,region)=>play(town,{type:'purchaseLand',region:region.id});
const buy=town=>play(town,{type:'buy',model:'rusty-pickup'});

test('old saves retain their cash, cars, buildings and the eight original addresses',()=>{
  const town=start(5);
  buy(town);
  play(town,{type:'build',plot:3,building:'depot'});
  play(town,{type:'assign',car:1,plot:3});
  advance(town,4);
  const legacy=structuredClone(town);
  delete legacy.districts;
  assert.deepEqual(loadTown(legacy),town);
  assert.equal(loadTown({...legacy,lots:Array(14).fill(null)}),null);
  for(const districts of [['bad'],['center','center'],['port','center'],['center','unknown']])
    assert.equal(loadTown({...town,districts}),null);
});

test('land purchases protect the starter budget, reject invalid districts and never double charge',()=>{
  const town=newTown();
  const deny=region=>{
    const before=structuredClone(town);
    assert.equal(act(town,{type:'purchaseLand',region}).ok,false);
    assert.deepEqual(town,before);
  };
  deny('port');
  play(town,{type:'build',plot:4,building:'factory'});
  deny('heights'); // Enough for land alone, but no funds left for the first route.
  deny('port'); deny('center'); deny('__proto__'); deny(null);
  town.cash=1800;
  unlock(town,heights);
  assert.equal(town.cash,600);
  buy(town);
  play(town,{type:'build',plot:13,building:'depot'});
  town.cash=10000;
  deny('heights');
  assert.equal(act(town,{type:'build',plot:14,building:'depot'}).ok,false);
});

for (const [first,second] of [[heights,port],[port,heights]]) {
  test(first.name+' first keeps existing deliveries running through the second purchase and reload',()=>{
    const town=start(1);
    town.cash=20000;
    unlock(town,first);
    assert.equal(town.cash,20000-first.cost);
    assert.equal(town.lots.length,14);
    const car=buy(town);
    for (const plot of [0,8]) play(town,{type:'build',plot,building:'depot'});
    play(town,{type:'assign',car:car.id,plot:8});
    const job=contract(town,car);
    assert.equal(job.pay,111);
    assert.ok(Math.abs(job.seconds/contract(town,{...car,route:0}).seconds-1.5)<1e-10);
    advance(town,job.seconds*.35);
    const before=position(town,car,0);
    unlock(town,second);
    assert.equal(town.lots.length,20);
    const saved=loadTown(JSON.parse(JSON.stringify(town)));
    assert.deepEqual(position(saved,saved.cars[0],0),before);
    assert.deepEqual(saved.lots.map((_,i)=>plotAt(saved,i)),[...center.plots,...first.plots,...second.plots]);
    assert.deepEqual(advance(saved,job.seconds*.66),[{car:car.id,lot:8,pay:job.pay}]);
    play(saved,{type:'build',plot:19,building:'market'});
    play(saved,{type:'assign',car:car.id,plot:19});
    assert.equal(advance(saved,contract(saved,saved.cars[0]).seconds+.1)[0].lot,19);
  });
}

test('all factory locations connect to every new loading bay and return in the left lane',()=>{
  for(let i=0;i<8;i++) {
    const town=start(i);
    town.cash=20000;
    unlock(town,heights); unlock(town,port);
    for(let route=8;route<20;route++) {
      const to=plotAt(town,route), dir=Math.sign(to.x);
      for(const progress of [.25,.75]) {
        const p=position(town,{route,progress},0);
        assert.equal(p.z,(progress===.25?-4:4)*dir);
      }
      const bay=position(town,{route,progress:.5},0);
      assert.equal(bay.x,to.x);
      assert.equal(bay.z,to.z-Math.sign(to.z)*14);
      let last;
      for(let j=0;j<=2000;j++) {
        const p=position(town,{route,progress:(j%2000)/2000},0);
        if(last) assert.ok(Math.hypot(p.x-last.x,p.z-last.z)<.7);
        last=p;
      }
    }
  }
});

test('new parking bays accommodate a full fleet without stacking cars',()=>{
  const town=start();
  town.cash=40000;
  for (const district of [center,port,heights]) {
    if(district!==center) unlock(town,district);
    assert.equal(fleetLimit(town),6+town.districts.length*6);
    while(town.cars.length<fleetLimit(town)) buy(town);
    assert.equal(act(town,{type:'buy',model:'rusty-pickup'}).ok,false);
    const locations=town.cars.map((c,i)=>position(town,c,i));
    assert.equal(new Set(locations.map(p=>[p.x,p.z].join())).size,town.cars.length);
    if (district!==center) assert.equal(locations.at(-1).x,district.parking+20);
  }
});

test('dragging and zooming respect purchased land and reset to the starting map',()=>{
  const town=start(), pan=townCamera(.95);
  town.cash=8000;
  assert.equal(pan(town,1,1).anchor,0);
  unlock(town,port);
  assert.equal(pan(town,1,-.25).nearest,center);
  assert.equal(pan(town,1,-1).anchor,port.x);
  assert.equal(pan(town,1,4).anchor,0);
  unlock(town,heights);
  assert.equal(pan(town,1,1).nearest,heights);
  assert.equal(pan(town,3,0,-1).zoom,2.65);
  assert.deepEqual(pan(newTown(),1,0,0,center),{anchor:0,offset:0,vertical:0,zoom:1,nearest:center});
});
