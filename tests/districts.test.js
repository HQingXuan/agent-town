// The four outer districts: roads under every trip, saves, purchase order, parking and camera.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){},beginPath(){},ellipse(){},arc(){},fill(){},moveTo(){},lineTo(){},stroke(){},strokeRect(){}})})};
const T=await import('../vendor/three/three.module.min.js');
const {district,rideRails}=await import('../src/district.js');
const {landscape}=await import('../src/landscape.js');
const {hillside,harbor}=await import('../src/neighborhoods.js');
const {onsenVillage}=await import('../src/onsen.js');
const {riceValley}=await import('../src/valley.js');
const {beachIsland}=await import('../src/island.js');
const {neonBay}=await import('../src/bay.js');
const {SPEC}=await import('../src/vehicles.js');
const {position,PARKED_LENGTH}=await import('../src/map.js');
const {center,regions,regionById,loadTown,plotAt,orbitCamera,townCamera}=await import('../src/regions.js');
const {act,advance,contract,fleetLimit,newTown}=await import('../src/engine.js');

const {goalScenery}=await import('../src/landmarks.js');
const {GOALS}=await import('../src/data/ladder.js');

const draw={heights:hillside,port:harbor,onsen:onsenVillage,valley:riceValley,island:beachIsland,bay:neonBay};
const outer=regions.filter(r=>r!==center), fresh=['onsen','valley','bay','island'];
function play(town,action) {
  const r=act(town,action);
  assert.ok(r.ok,r.error);
  return r.result;
}
function rich(plot=1) {
  const town=newTown(); play(town,{type:'build',plot,building:'factory'}); town.cash=1e7;
  return town;
}
const factoryAt=(districts,plot)=>{
  const lots=Array(8+6*(districts.length-1)).fill(null); lots[plot]={type:'factory'};
  return {districts,lots,cars:[]};
};

test('every trip to a new district is continuous, turns smoothly and ends at its loading bay',()=>{
  for (const id of fresh) for (let f=0;f<8;f++) for (let route=8;route<14;route++) {
    const town=factoryAt(['center',id],f), to=plotAt(town,route), street=regionById(id).z;
    const bay=position(town,{route,progress:.5},0);
    assert.equal(bay.x,to.x); assert.equal(bay.z,to.z-to.side*14);
    const steps=6000; let last, size=0;
    for (let j=0;j<=steps;j++) {
      const p=position(town,{route,progress:(j%steps)/steps},0);
      assert.ok(Number.isFinite(p.yaw));
      if (last) {
        const step=Math.hypot(p.x-last.x,p.z-last.z);
        size+=step;
        assert.ok(step<.5,`jump on the way to ${id}`);
        assert.ok(Math.cos(p.yaw-last.yaw)>.95,`sharp turn on the way to ${id}`);
      }
      // On a straight the car keeps 4 to the left of the center line.
      if (Math.abs(Math.cos(p.yaw))>1-1e-9 && Math.abs(p.z-street)<8 && street)
        assert.ok(Math.abs(p.z-street+4*Math.sign(Math.cos(p.yaw)))<1e-6,'left lane');
      last=p;
    }
    // Same range of speeds on screen as the trips players already know.
    const car={model:'rusty-pickup',cond:100,up:{},route};
    const seconds=contract({...newTown(),...town,lots:town.lots.with(route,{type:'depot',level:1})},car).seconds;
    assert.ok(size/seconds>30 && size/seconds<75,`${id} at ${size/seconds}`);
  }
});

// Boxes of the drawn scene as { color, min, max }, plus round shapes.
function shapes(scene) {
  const list=[], m=new T.Matrix4(), c=new T.Color();
  scene.updateMatrixWorld(true);
  scene.traverseVisible(o=>{
    if (!o.isInstancedMesh) return;
    const unit=o.geometry.type==='BoxGeometry'?.5:1;
    for (let i=0;i<o.count;i++) {
      o.getMatrixAt(i,m); o.getColorAt(i,c); m.premultiply(o.matrixWorld);
      const box=new T.Box3(new T.Vector3(-unit,-unit,-unit),new T.Vector3(unit,unit,unit)).applyMatrix4(m);
      list.push({color:c.getHexString(),round:unit===1,...box});
    }
  });
  return list;
}
function world(ids) {
  const scene=new T.Scene(), show=landscape(scene), train=district(scene);
  train.visible=false;
  for (const r of outer) {
    show(r,ids.includes(r.id));
    if (ids.includes(r.id)) { const g=new T.Group(); scene.add(g); draw[r.id](g); }
  }
  return shapes(scene);
}

for (const ids of [...fresh.map(id=>[id]),['port','island'],outer.map(r=>r.id)])
test('drawn road and nothing in the way: '+ids.join(', '),()=>{
  const all=world(ids), roads=all.filter(s=>s.color==='687481' && s.max.y<1), cell=20, grid=new Map();
  // Between the wheels and the roof of the tallest car. Leaves may hang over the road, so of the round
  // shapes only rocks and banks count, by their middle half.
  for (const s of all) {
    if (s.max.y<1.2 || s.min.y>8.8 || s.round && s.max.y+s.min.y>8) continue;
    const k=s.round?.25:0, w=s.max.x-s.min.x, d=s.max.z-s.min.z;
    const box={...s,x0:s.min.x+w*k,x1:s.max.x-w*k,z0:s.min.z+d*k,z1:s.max.z-d*k};
    for (let i=Math.floor(box.x0/cell);i<=Math.floor(box.x1/cell);i++) for (let j=Math.floor(box.z0/cell);j<=Math.floor(box.z1/cell);j++)
      (grid.get(i+','+j) ?? grid.set(i+','+j,[]).get(i+','+j)).push(box);
  }
  const seen=new Set(), districts=['center',...ids];
  for (let f=0;f<8;f++) for (let route=8;route<8+6*ids.length;route++) {
    const town=factoryAt(districts,f), to=plotAt(town,route), region=regionById(to.region), home=center.plots[f];
    if (!fresh.includes(region.id)) continue;
    for (let j=0;j<700;j++) {
      const p=position(town,{route,progress:j/700},0), key=[Math.round(p.x),Math.round(p.z)].join();
      if (seen.has(key)) continue;
      seen.add(key);
      for (const dx of [-2.6,0,2.6]) for (const dz of [-2.6,0,2.6]) {
        const x=p.x+dx,z=p.z+dz;
        const hit=grid.get(Math.floor(x/cell)+','+Math.floor(z/cell))?.find(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1);
        assert.ok(!hit,`${hit?.color} at ${hit?.x0},${hit?.z0} blocks ${key} on the way to ${region.id}`);
      }
      // The apron between street and bay is drawn with the building.
      const apron=(q,s)=>Math.abs(p.x-q.x)<13 && Math.abs(p.z-s)>7 && Math.abs(p.z-q.z)<40;
      if (apron(home,0) || apron(to,region.z)) continue;
      assert.ok(roads.some(r=>p.x>r.min.x-.01&&p.x<r.max.x+.01&&p.z>r.min.z-.01&&p.z<r.max.z+.01),`no road at ${key} on the way to ${region.id}`);
    }
  }
});

test('nothing stands in the way between the street and the parking spaces, with every landmark earned',()=>{
  const scene=new T.Scene(), rewards=goalScenery(scene,true), town=factoryAt(['center',...outer.map(r=>r.id)],0);
  rewards.sync({...town,goals:{done:GOALS.map(g=>g.id)}});
  const solid=[...world(outer.map(r=>r.id)),...shapes(scene)].filter(s=>s.max.y>2.9 && s.min.y<8.8 && !(s.round && s.max.y+s.min.y>8));
  town.lots.forEach((lot,route)=>{
    if (lot) return;
    town.lots[route]={type:'depot',level:3};
    town.cars=[1,2,3].map(id=>({id,route,progress:0}));
    const at=plotAt(town,route), near=solid.filter(s=>s.max.x>at.x-30 && s.min.x<at.x+30 && s.max.z>at.z-40 && s.min.z<at.z+40);
    for (const c of town.cars) for (c.progress=.3;c.progress<.7;c.progress+=.0005) {
      const p=position(town,c,0);
      if (Math.abs(p.z-at.z)>28.1) continue;
      for (const l of [-5.5,-4,-2,0,2,4,5.5]) for (const w of [-2.2,0,2.2]) { // points of a car body, about the size of a small car
        const cos=Math.cos(p.yaw), sin=Math.sin(p.yaw), x=p.x+l*cos+w*sin, z=p.z-l*sin+w*cos;
        const hit=near.find(b=>x>b.min.x && x<b.max.x && z>b.min.z && z<b.max.z);
        assert.ok(!hit,`${hit?.color} at ${hit?.min.x},${hit?.min.z} blocks plot ${route}, space ${c.id}, trip ${c.progress.toFixed(3)} at ${(p.x-at.x).toFixed(1)},${(p.z-at.z).toFixed(1)}`);
      }
    }
    town.lots[route]=null;
  });
});

test('trains cross the southern road on the viaduct, above the tallest car',()=>{
  const scene=new T.Scene(), train=district(scene);
  for (let x=-700;x<776;x+=5) {
    train.position.x=x; rideRails(train);
    scene.updateMatrixWorld(true);
    for (const car of train.children) {
      const box=new T.Box3().setFromObject(car);
      if (box.min.x<10 && box.max.x>-10) assert.ok(box.min.y>9.1);
      assert.ok(box.min.y>-1);
    }
  }
});

test('plots, parking and roads never overlap',()=>{
  for (const r of regions.filter(r=>fresh.includes(r.id))) {
    const pads=r.plots.map(p=>({x:p.x,z:p.z,w:24.5,d:21.5}));
    pads.push({x:r.parking,z:r.z+31,w:25,d:17});
    pads.forEach((a,i)=>{
      for (const b of pads.slice(i+1)) assert.ok(Math.abs(a.x-b.x)>=a.w+b.w || Math.abs(a.z-b.z)>=a.d+b.d,`${r.id} ${a.x} and ${b.x}`);
      assert.ok(Math.abs(a.z-r.z)-a.d>=13,'clear of the street');
      const [x]=r.via.at(-1);
      assert.ok(Math.abs(a.x-x)-a.w>=9,'clear of the road in');
      assert.ok(a.x-a.w>=Math.min(...r.street) && a.x+a.w<=Math.max(...r.street)+7,'on the drawn street');
    });
  }
});

test('any purchase order gives 44 plots, 48 separate parking spaces and working routes, through save and reload',()=>{
  const orders=[[...outer.map(r=>r.id)],['island','bay','onsen','valley','port','heights'],['valley','heights','island','port','bay','onsen'],['bay','onsen','heights','valley','island','port']];
  for (const order of orders) {
    let town=rich();
    for (const [i,id] of order.entries()) {
      const {cost}=regionById(id), cash=town.cash;
      play(town,{type:'purchaseLand',region:id});
      assert.equal(town.cash,cash-cost);
      assert.equal(town.lots.length,8+6*(i+1)); assert.equal(fleetLimit(town),12+6*(i+1));
      assert.equal(act(town,{type:'purchaseLand',region:id}).ok,false);
      const plot=town.lots.length-1;
      play(town,{type:'build',plot,building:'depot'});
      const car=play(town,{type:'buy',model:'rusty-pickup'});
      play(town,{type:'assign',car:car.id,plot}); advance(town,5);
      const before=town.cars.map((c,i)=>position(town,c,i));
      town=loadTown(JSON.parse(JSON.stringify(town)));
      assert.deepEqual(town.cars.map((c,i)=>position(town,c,i)),before);
      assert.equal(plotAt(town,plot).region,id);
    }
    assert.equal(town.lots.length,44); assert.equal(fleetLimit(town),48);
    town.cash=1e8;
    while (town.cars.length<48) play(town,{type:'buy',model:'rusty-pickup'});
    assert.equal(act(town,{type:'buy',model:'rusty-pickup'}).ok,false);
    for (const c of town.cars) c.route=null;
    const k=Math.min(.85,PARKED_LENGTH/SPEC.monster.L), w=SPEC.monster.W*k/2, l=SPEC.monster.L*k/2;
    const spots=town.cars.map((c,i)=>position(town,c,i));
    spots.forEach((a,i)=>spots.slice(i+1).forEach(b=>
      assert.ok(Math.abs(a.x-b.x)-2*w>=1 || Math.abs(a.z-b.z)-2*l>=1)));
  }
});

test('saves with zero, one or both of the first districts load unchanged',()=>{
  for (const districts of [['center'],['center','heights'],['center','port'],['center','port','heights']]) {
    const town={...newTown(),districts,lots:Array(8+6*(districts.length-1)).fill(null),cash:4321};
    assert.deepEqual(loadTown(JSON.parse(JSON.stringify(town))),town);
  }
});

// A stand-in for the page's camera, to see where ground points land on screen.
function onScreen(rig,x,z) {
  const cam=new T.PerspectiveCamera(35,328/222,1,6000), s=rig.state;
  cam.position.set(...rig.eye()); cam.lookAt(s.x,0,s.z); cam.updateMatrixWorld();
  const p=new T.Vector3(x,0,z).project(cam);
  return Math.abs(p.x)<1 && Math.abs(p.y)<1;
}
test('the farthest zoom shows every owned plot from any side, and the camera reaches every district',()=>{
  for (const ids of [[],['heights','port'],['valley'],['onsen','valley'],['island'],outer.map(r=>r.id)]) {
    const town=rich(); for (const region of ids) play(town,{type:'purchaseLand',region});
    const rig=orbitCamera();
    for (const start of ['center',...ids]) for (let yaw=0;yaw<6;yaw+=.7) for (const tilt of [-1,0,1]) {
      rig.reset(regionById(start));
      assert.equal(rig.view(town).nearest.id,start);
      rig.rotate(yaw,tilt); rig.zoom(town,1e6);
      town.lots.forEach((_,i)=>{const {x,z}=plotAt(town,i); for (const dx of [-25,25]) for (const dz of [-22,22])
        assert.ok(onScreen(rig,x+dx,z+dz),`plot ${i} of ${ids} from ${start} ${JSON.stringify(rig.state)}`);});
    }
    // Panning at street level arrives at each district from the center.
    for (const id of ids) {
      const r=regionById(id); rig.reset(center); rig.rotate(-rig.state.yaw);
      for (let i=0;i<60;i++) rig.move(town,(r.x-rig.state.x)/rig.distance()/4,(rig.state.z-r.z)/rig.distance()/4);
      assert.equal(rig.view(town).nearest.id,id);
    }
  }
});

test('2D fallback: dragging reaches districts in every direction',()=>{
  const town=rich(); for (const {id} of outer) play(town,{type:'purchaseLand',region:id});
  const pan=townCamera(.95);
  for (const r of regions) assert.equal(pan(town,1,0,0,r).nearest,r);
  pan(town,1,0,0,center);
  assert.equal(pan(town,1,0,9).vertical,regionById('onsen').z);
  assert.equal(pan(town,1,0,-9).nearest.id,'valley');
});
