import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three/three.module.min.js';
import { GOALS, LANDMARKS } from '../src/data/ladder.js';
import { regions, orbitCamera } from '../src/regions.js';
import { locations, makeLandmark, goalScenery } from '../src/landmarks.js';
import { district } from '../src/district.js';
import { harbor, hillside } from '../src/neighborhoods.js';
import { riceValley } from '../src/valley.js';
import { onsenVillage } from '../src/onsen.js';
import { beachIsland } from '../src/island.js';
import { neonBay } from '../src/bay.js';

// Only the geometry matters here, not the painted canvas labels.
globalThis.document={createElement:()=>({getContext:()=>({
  fillRect(){},fillText(){},beginPath(){},ellipse(){},arc(){},fill(){},
  moveTo(){},lineTo(){},stroke(){},strokeRect(){},
})})};

// Check each instance. A single bounding box for a pair of lions or for the
// gate would include the empty roadway between its two sides.
function parts(group,scenery=false) {
  group.updateMatrixWorld(true);
  const boxes=[], matrix=new T.Matrix4(), color=new T.Color();
  group.traverseVisible(m=>{
    if(!m.isMesh) return;
    if(!m.isInstancedMesh) {
      // A single bounding box for the island shore would fill the district.
      // The harbor beam is translucent and has no physical footprint.
      if(scenery ? m.geometry.type!=='BufferGeometry' : m.geometry.type!=='CylinderGeometry')
        boxes.push({box:new T.Box3().setFromObject(m)});
      return;
    }
    m.geometry.computeBoundingBox();
    for(let i=0;i<m.count;i++) {
      m.getMatrixAt(i,matrix); m.getColorAt(i,color);
      const box=m.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(m.matrixWorld));
      const road=color.getHexString()==='687481';
      if(road) box.max.y=9; // room over every truck
      boxes.push({box,road});
    }
  });
  return boxes;
}

const models=Object.keys(LANDMARKS).map(id=>{
  const {group,move}=makeLandmark(id);
  const boxes=parts(group).map(p=>p.box);
  // Include the fully extended paw, then the other end of its swing.
  if(id==='golden-cat') for(const dt of [Math.PI/3.4,Math.PI/1.7]) {
    move(dt); boxes.push(...parts(group).map(p=>p.box));
  }
  const bounds=new T.Box3();
  for(const box of boxes) bounds.union(box);
  return {id,boxes,bounds};
});

test('all earned landmarks fit off the roads, lots, forecourts, parking and other landmarks',()=>{
  assert.deepEqual(Object.keys(locations).sort(),Object.keys(LANDMARKS).sort());
  const scene=new T.Group();
  district(scene);
  for(const build of [hillside,harbor,riceValley,onsenVillage,beachIsland,neonBay]) {
    const group=new T.Group(); scene.add(group); build(group);
  }
  const occupied=parts(scene,true).filter(p=>p.road||p.box.max.y>.59);
  function reserve(x,z,w,d) {
    occupied.push({box:new T.Box3(new T.Vector3(x-w/2,0,z-d/2),new T.Vector3(x+w/2,50,z+d/2))});
  }
  for(const r of regions) {
    if(r.parking) reserve(r.parking,r.z+31,50,34);
    for(const {x,z,side} of r.plots) {
      reserve(x,z,49,43);
      reserve(x,z-side*20,48,15);
      reserve(x,(r.z+z)/2,13,Math.abs(z-r.z));
    }
  }
  for(const {id,boxes,bounds} of models) {
    const nearby=occupied.filter(p=>p.box.intersectsBox(bounds));
    for(const part of boxes) {
      for(const {box} of nearby) {
        const hit=part.clone().intersect(box);
        if(!hit.expandByScalar(-.001).isEmpty()) assert.fail(id+' intersects '+JSON.stringify(box));
      }
    }
    for(const box of boxes) occupied.push({box});
  }
});

test('the opening camera sees the center of every plot, plus button and business label past the rewards',()=>{
  const rig=orbitCamera();
  for(const r of regions) {
    rig.reset(r);
    const eye=new T.Vector3(...rig.eye());
    for(const {x,z,side} of r.plots) for(const [dx,y,dz] of [[0,0,0],[0,16,8],[-8,11,-4],[0,11,-4],[8,11,-4]]) {
      const aim=new T.Vector3(x+dx,y,z+side*dz);
      const ray=new T.Ray(eye,aim.clone().sub(eye).normalize());
      for(const {id,boxes,bounds} of models) if(ray.intersectsBox(bounds)) {
        for(const box of boxes) {
          const hit=ray.intersectBox(box,new T.Vector3());
          assert.ok(!hit||hit.distanceTo(eye)>aim.distanceTo(eye),id+' hides '+[x,z]+' in '+r.id);
        }
      }
    }
  }
});

test('new rewards settle once, loaded rewards stand still, and a fresh town hides them',()=>{
  const town={districts:['center'],goals:{done:[]}}, scene=new T.Scene();
  const world=goalScenery(scene,false);
  world.sync(town); assert.equal(scene.children.length,0);
  town.goals.done.push('at-the-strip');
  world.sync(town);
  const gate=scene.getObjectByName('start-gate');
  assert.ok(gate.visible && gate.scale.y<1);
  world.animate(.25); const y=gate.scale.y;
  world.sync(town); assert.equal(gate.scale.y,y);
  world.animate(.5); assert.equal(gate.scale.y,1);
  world.sync({districts:['center']}); assert.ok(!gate.visible);
  world.sync(town); assert.equal(gate.scale.y,1);
  assert.equal(scene.children.length,1);
});

test('reduced motion leaves all landmarks stationary and district rewards require ownership',()=>{
  const town={districts:['center'],goals:{done:GOALS.map(g=>g.id)}}, scene=new T.Scene();
  const world=goalScenery(scene,true);
  world.sync(town);
  assert.equal(scene.children.length,16);
  town.districts=regions.map(r=>r.id); world.sync(town);
  assert.equal(scene.children.length,22);
  const transforms=()=>{
    const matrices=[]; scene.updateMatrixWorld(true);
    scene.traverse(m=>matrices.push(m.matrixWorld.toArray()));
    return matrices;
  };
  const before=transforms(); world.animate(1);
  assert.deepEqual(transforms(),before);
  assert.ok(scene.children.every(m=>m.scale.y===1));
});
