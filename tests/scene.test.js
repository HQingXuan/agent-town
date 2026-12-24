// Geometry that only shows on screen: parked cars and the camera around buildings.
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Shop signs are painted on a canvas; the geometry doesn't care what is on it.
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
const T=await import('../vendor/three/three.module.min.js');
const {district,solidsIn}=await import('../src/district.js');
const {landscape}=await import('../src/landscape.js');
const {hillside,harbor}=await import('../src/neighborhoods.js');
const {building,place}=await import('../src/businesses.js');
const {SPEC}=await import('../src/vehicles.js');
const {position,PARKED_LENGTH}=await import('../src/map.js');
const {onsenVillage}=await import('../src/onsen.js');
const {riceValley}=await import('../src/valley.js');
const {beachIsland}=await import('../src/island.js');
const {neonBay}=await import('../src/bay.js');
const {center,heights,port,regions,regionById,plotAt,orbitCamera}=await import('../src/regions.js');
const {BUILDINGS}=await import('../src/data/economy.js');

test('a full fleet of the longest and widest models parks with gaps, clear of road and factory',()=>{
  for (const shape of ['semi','monster']) for (const plot of center.plots.keys()) {
    const lots=Array(20).fill(null); lots[plot]={type:'factory'};
    const town={districts:['center','heights','port'],lots};
    const k=Math.min(.85,PARKED_LENGTH/SPEC[shape].L), w=SPEC[shape].W*k/2, l=SPEC[shape].L*k/2;
    const spots=Array.from({length:24},(_,i)=>position(town,{route:null},i));
    spots.forEach((a,i)=>{
      for (const b of spots.slice(i+1))
        assert.ok(Math.abs(a.x-b.x)-2*w>=1 || Math.abs(a.z-b.z)-2*l>=1,`${shape} cars touch at ${a.x},${a.z}`);
      if (i<12) assert.ok(Math.abs(a.z)-l>=12 && Math.abs(a.z)+l<31,'between the road and the factory');
    });
  }
});

const types=Object.keys(BUILDINGS), models=new Map(types.map(t=>[t,building(t)]));
// Every combination of owned districts, with every plot built on.
function world(districts,shift) {
  const scene=new T.Scene(), show=landscape(scene);
  district(scene);
  const outer=[[heights,hillside],[port,harbor],[regionById('onsen'),onsenVillage],[regionById('valley'),riceValley],
    [regionById('island'),beachIsland],[regionById('bay'),neonBay]];
  for (const [region,draw] of outer) {
    const owned=districts.includes(region.id);
    show(region,owned);
    if (owned) { const g=new T.Group(); scene.add(g); draw(g); }
  }
  const town={districts,lots:[]};
  const count=districts.length===1?8:8+6*(districts.length-1);
  for (let i=0;i<count;i++) town.lots.push({type:types[(i+shift)%types.length]});
  town.lots.forEach((lot,i)=>{
    const {x,z}=plotAt(town,i), g=new T.Group(); g.position.set(x,0,z); scene.add(g);
    place(g,models.get(lot.type),z);
  });
  return {town,solids:solidsIn(scene)};
}
const inside=(solids,[x,y,z],m)=>solids.find(({min,max})=>
  x>min.x-m && x<max.x+m && y<max.y+m && z>min.z-m && z<max.z+m);

test('the camera eye stays outside every building, and moves smoothly',()=>{
  for (const districts of [['center'],['center','heights'],['center','port'],['center','port','heights']])
  for (const shift of [0,3]) {
    const {town,solids}=world(districts,shift), rig=orbitCamera(), s=rig.state;
    rig.solids=solids;
    const west=districts.includes('heights')?-502:-170, east=districts.includes('port')?502:170;
    for (let x=west;x<=east;x+=23) for (let z=-130;z<=130;z+=26)
    for (const dist of [22,45,85,150,300]) for (const tilt of [.4,.56,.9]) for (let yaw=0;yaw<6.28;yaw+=.45) {
      Object.assign(s,{x,z,dist,yaw,tilt}); rig.view(town);
      const eye=rig.eye(), hit=inside(solids,eye,Math.max(1,rig.distance()*.02));
      if (hit) assert.fail(`eye ${eye} is in a building: ${JSON.stringify({x,z,dist,yaw,tilt,hit})}`);
      assert.equal(s.tilt,tilt);
    }
  }
});

test('the known camera case lifts out of the apartment; shop fronts keep their low view',()=>{
  const {town,solids}=world(['center','heights','port'],0), rig=orbitCamera(), s=rig.state;
  const look=state=>{Object.assign(s,state); rig.view(town); return rig.eye();};
  const known={x:43,z:-53,dist:85,yaw:3.44,tilt:.56};
  assert.ok(inside(solids,look(known),0),'the case is real without the correction');
  rig.solids=solids;
  assert.ok(!inside(solids,look(known),1.7));

  // Sweeping each control in small steps never jumps.
  for (const [key,from,to,step] of [['yaw',0,6.28,.01],['dist',22,300,.5],['x',-200,200,.5],['z',-130,130,.5]]) {
    let last;
    for (let v=from;v<=to;v+=step) {
      const eye=look({...known,[key]:v});
      if (last) assert.ok(Math.hypot(...eye.map((n,i)=>n-last[i]))<5,`${key} jumps at ${v}`);
      last=eye;
    }
  }

  // Ground under the pointer is still found from the lifted eye.
  look(known);
  const [gx,gz]=rig.ground(0,0);
  assert.ok(Math.hypot(gx-s.x,gz-s.z)<1e-6);

  const alone=orbitCamera();
  for (const i of [0,1,2,3]) {
    const {x,z}=plotAt(town,i);
    const front={x,z:z+8*Math.sign(z),dist:70,yaw:z<0?0:Math.PI,tilt:.4};
    Object.assign(alone.state,front); alone.view({...town,lots:town.lots.map(()=>null)});
    const open={...town,lots:town.lots.map((l,j)=>j===i?l:null)};
    const only=orbitCamera(); Object.assign(only.state,front); only.view(open);
    only.solids=[...solids.slice(0,-town.lots.length),solids.at(i-town.lots.length)];
    assert.ok(only.eye()[1]<30,`front view of plot ${i} stays low`);
  }
});

test('the camera eye stays outside every building in the four outer districts, alone and all together',()=>{
  const all=regions.filter(r=>r!==center).map(r=>r.id);
  for (const ids of [['onsen'],['valley'],['bay'],['island'],all]) {
    const {town,solids}=world(['center',...ids],1), rig=orbitCamera(), s=rig.state;
    rig.solids=solids;
    for (const id of ids) {
      const r=regionById(id);
      for (let x=r.x-170;x<=r.x+170;x+=34) for (let z=r.z-130;z<=r.z+130;z+=26)
      for (const dist of [22,45,85,150,300]) for (const tilt of [.4,.9]) for (let yaw=0;yaw<6.28;yaw+=.7) {
        Object.assign(s,{x,z,dist,yaw,tilt}); rig.view(town);
        const eye=rig.eye(), hit=inside(solids,eye,Math.max(1,rig.distance()*.02));
        if (hit) assert.fail(`eye ${eye} is in a building: ${JSON.stringify({id,x,z,dist,yaw,tilt,hit})}`);
      }
    }
  }
});
