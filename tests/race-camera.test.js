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
