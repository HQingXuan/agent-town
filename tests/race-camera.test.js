import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from '../vendor/three/three.module.min.js';
import { frameRace } from '../src/view3d.js';

test('the near lane stays in shot and out of fog even a full strip apart',()=>{
  const camera=new PerspectiveCamera(32,1120/470,1,900);
  for(let lead=-400;lead<=400;lead++) {
    frameRace(camera,0,lead);
    camera.updateMatrixWorld();
    // Cover the full length of the largest truck and both edges of the lane.
    for(const x of [-24,0]) for(const y of [.24,7.8]) for(const z of [3.5,9.5]) {
      const point=new Vector3(x,y,z);
      assert.ok(point.distanceTo(camera.position)<110);
      point.project(camera);
      assert.ok(Math.abs(point.x)<1 && Math.abs(point.y)<1,JSON.stringify({lead,x,y,z,point}));
    }
  }
});

test('a skipped replay still shows the off-camera lane at the winning instant',async t=>{
  const {showRace}=await import('../src/race-view.js');
  const parts={'#near':{},'#far':{},'#result':{},'#finish':{},canvas:{replaceWith(){}}};
  const modal=Object.assign(new EventTarget(),{showModal(){},querySelector:key=>parts[key]});
  globalThis.requestAnimationFrame=()=>1;
  globalThis.cancelAnimationFrame=()=>{};
  t.after(()=>{delete globalThis.requestAnimationFrame; delete globalThis.cancelAnimationFrame;});
  const car={model:'mochi-mini'}, rival={...car,town:'Rival'};
  const a={time:2,trace:Array.from({length:41},(_,i)=>i*3)}, b={time:1,trace:[0]};
  showRace(modal,car,{a,b,rival,won:false,round:0},{play(){},race:()=>()=>{}},()=>{},
    {startRace:()=>({canvas:{},draw(){}})});
  parts['#finish'].onclick();
  assert.equal(parts['#near'].textContent,'60 m');
  assert.equal(parts['#far'].textContent,'400 m');
});
