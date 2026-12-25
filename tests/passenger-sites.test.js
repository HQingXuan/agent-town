import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Ray, Vector3 } from '../vendor/three/three.module.min.js';
import { building, place } from '../src/businesses.js';
import { BUILDINGS } from '../src/data/economy.js';
import { orbitCamera, regions } from '../src/regions.js';

globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};

test('passenger models fit the plot and leave a clear view of adjacent plots',()=>{
  for(const [type,color] of Object.entries({taxi:'#f5c542',bus:'#e86f9a',hotel:'#7a3b5e'})) {
    // The models can be previewed independently of the route catalog.
    BUILDINGS[type] ??= {color};
    const model=building(type), bounds=new Box3().setFromObject(model);
    assert.ok(bounds.min.x>=-22 && bounds.max.x<=22, type+' clears the hedges');
    assert.ok(bounds.min.z>=-13.5 && bounds.max.z<=15, type+' leaves the parking bays free');
    assert.ok(model.children.some(m=>m.isInstancedMesh) && model.children.length<=10);
    for(const region of regions) {
      const camera=orbitCamera();
      camera.reset(region);
      const eye=new Vector3(...camera.eye());
      for(const plot of region.plots) {
        const site=new Group();
        site.position.set(plot.x,0,plot.z);
        place(site,model,plot.side);
        const [box]=site.userData.solids;
        for(const other of region.plots) if(other!==plot) {
          const target=new Vector3(other.x,0,other.z);
          const ray=new Ray(eye,target.clone().sub(eye).normalize());
          const hit=ray.intersectBox(box,new Vector3());
          assert.ok(!hit || hit.distanceTo(eye)>target.distanceTo(eye),type+' hides a plot in '+region.name);
        }
      }
    }
  }
});
