// The parking spaces at each site, one per level.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from '../vendor/three/three.module.min.js';
import { building } from '../src/businesses.js';
import { BUILDINGS } from '../src/data/economy.js';
import { act, fleetLimit, newTown } from '../src/engine.js';
import { BAYS, carsHidden, position } from '../src/map.js';
import { plotAt, regionAt, regions } from '../src/regions.js';

globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
const sites = Object.keys(BUILDINGS).filter(t => BUILDINGS[t].pay);
function town(level, home = 0) {
  const t = newTown();
  t.districts = ['center',...regions.map(r => r.id).filter(id => id !== 'center')];
  t.lots = regions.flatMap(r => r.plots).map((_,i) => ({ type: sites[i % sites.length], level }));
  t.lots[home] = { type: 'factory', level: 1 };
  return t;
}
const add = (t,route) => { const c = { id: t.nextId++, model: 'rusty-pickup', cond: 100, up: {}, route, progress: 0 }; t.cars.push(c); return c; };
const spot = (t,c) => position(t,c,t.cars.indexOf(c));

test('regular cars drive smoothly into their own space, stop there and drive out again',() => {
  for (const home of [0,5]) for (const plot of town(3,home).lots.keys()) {
    if (plot === home) continue;
    const t = town(3,home), at = plotAt(t,plot), street = regionAt(t,plot).z;
    [0,1,2].map(() => add(t,plot)).forEach((c,n) => {
      let last, still = 0;
      const steps = 6000;
      for (let j = 0; j <= steps; j++) {
        c.progress = (j % steps) / steps;
        const p = spot(t,c), moved = last && Math.hypot(p.x-last.x,p.z-last.z);
        assert.ok(Number.isFinite(p.yaw));
        if (last) {
          assert.ok(moved < .6,`jump at plot ${plot}`);
          assert.ok(Math.cos(p.yaw-last.yaw) > .9,`sharp turn at plot ${plot}, space ${n}`);
          if (moved < 1e-9) still++;
        }
        if (Math.abs(p.z-street) > 10.1 && Math.abs(p.x-at.x) < 24.5 && Math.abs(p.z-at.z) < 30) assert.ok(Math.abs(p.z-at.z) > 16.9,'clear of the building');
        last = p;
      }
      assert.ok(still > steps * .14 && still < steps * .16,'rests for a moment');
      c.progress = .5;
      const p = spot(t,c);
      assert.ok(Math.hypot(p.x-at.x-BAYS[n],p.z-at.z+at.side*17) < 1e-6);
    });
  }
});

test('a car without a space there, such as one on an order or at an extra dock, turns around as before',() => {
  const t = town(1), cars = [add(t,3),add(t,3)], guest = Object.assign(add(t,3),{ job: 1, back: 4 }), at = plotAt(t,3);
  for (const c of t.cars) c.progress = .5;
  assert.equal(spot(t,cars[0]).x,at.x+BAYS[0]);
  for (const c of [cars[1],guest]) assert.equal(spot(t,c).x,at.x);
});

test('spaces are clear of every building',() => {
  for (const type of sites) assert.ok(new Box3().setFromObject(building(type)).max.z - 8 < 12.5,type);
});

test('parked cars never share a space, and those without one stay off the map',() => {
  for (const level of [1,2,3]) for (const away of [0,5,23,60,100]) {
    const t = town(level), open = t.lots.flatMap((l,i) => i ? Array(l.level).fill(i) : []);
    while (t.cars.length < fleetLimit(t)) add(t,null);
    // The first cars work, so the last ones need other places.
    for (const c of t.cars.slice(0,Math.min(away,open.length))) { c.route = open.shift(); c.progress = .5; }
    const spots = t.cars.map(c => spot(t,c)), working = t.cars.filter(c => c.route != null).length, seen = spots.filter(Boolean);
    t.cars.forEach((c,i) => assert.ok(c.route == null || spots[i],'a working car is on the map'));
    // Every home space and every space at a site is used before a car is left out.
    assert.equal(seen.length - working,Math.min(t.cars.length - working,48 + open.length));
    seen.forEach((a,i) => { for (const b of seen.slice(i+1)) assert.ok(Math.abs(a.x-b.x) >= 7.5 || Math.abs(a.z-b.z) >= 9,`${a.x},${a.z}`); });
  }
});

test('cars can be hidden only in a fleet of more than 30',() => {
  const t = town(1);
  while (t.cars.length < 30) add(t,null);
  t.hideCars = true; assert.equal(carsHidden(t),false);
  add(t,null); assert.equal(carsHidden(t),true);
  t.hideCars = false; assert.equal(carsHidden(t),false);
  assert.equal(carsHidden({ cars: t.cars }),false,'an older save');
});
