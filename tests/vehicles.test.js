import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from '../vendor/three/three.module.min.js';
import { CARS } from '../src/data/cars.js';
import { buildCar, LABELS, SPEC } from '../src/vehicles.js';
import { newTown, act } from '../src/engine.js';
import { plots, position } from '../src/map.js';

test('every factory model builds a complete 3D mesh and sits on the road', () => {
  for (const [id, {shape}] of Object.entries(CARS)) {
    const { geometry } = buildCar(shape,'#ef4e42',id);
    const { position, normal, color } = geometry.attributes;
    assert.ok(LABELS[shape]);
    assert.equal(position.count,normal.count);
    assert.equal(position.count,color.count);
    for (const attr of [position,normal,color]) assert.ok(attr.array.every(Number.isFinite),id);
    const {min,max}=geometry.boundingBox;
    assert.ok(Math.abs(min.y)<.15,id);
    assert.ok(max.x-min.x>=SPEC[shape].L && max.y>=SPEC[shape].top,id);
  }
});
test('roof faces point up so shadow bias lifts samples out of the paint', () => {
  for (const shape of ['pickup','kei']) {
    const {cab,top}=SPEC[shape];
    const ray=new Raycaster(new Vector3((cab[1]+cab[2])/2,top+1,0),new Vector3(0,-1,0));
    const [hit]=ray.intersectObject(buildCar(shape,'#ef4e42'));
    assert.ok(hit.point.y>=top && hit.face.normal.y>.99,shape);
  }
});

test('cars travel in the left lane on the main shopping street', () => {
  const town=newTown();
  for(const [building,plot] of [['factory',0],['depot',7]]) act(town,{type:'build',building,plot});
  const {result:car}=act(town,{type:'buy',model:'mochi-mini'});
  act(town,{type:'assign',car:car.id,plot:7});
  for(const [progress,dir,z] of [[.25,'E',-4],[.75,'W',4]]) {
    const p=position(town,{...car,progress},0);
    assert.equal(p.dir,dir); assert.equal(p.z,z);
    assert.ok(p.x>plots[0].x && p.x<plots[7].x);
  }
});

test('every pair of lots has continuous turns and a seamless return trip', () => {
  for (let i=0;i<8;i++) for(let j=0;j<8;j++) {
    if(i===j) continue;
    const t=newTown();
    t.lots[i]={type:'factory'}; t.lots[j]={type:'depot'};
    let prev;
    for(let step=0;step<=1000;step++) {
      const p=position(t,{route:j,progress:(step%1000)/1000},0);
      assert.ok(Number.isFinite(p.yaw));
      if(prev) {
        assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<.7);
        assert.ok(Math.cos(p.yaw-prev.yaw)>.90);
      }
      prev=p;
    }
  }
});
