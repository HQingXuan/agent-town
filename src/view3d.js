import * as THREE from '../vendor/three/three.module.min.js';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .75, metalness: .05, flatShading: true, ...o });
const box = (w, h, d, m) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.castShadow = g.receiveShadow = true; return g; };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

import { buildCar, SPEC } from './vehicles.js';
import { building, place } from './businesses.js';
import { batch, district, emptyPlot, rideRails, sign, solidsIn } from './district.js';
import { CARS } from './data/cars.js';
import { BUILDINGS } from './data/economy.js';
import { carsHidden, position, BAYS, PARKED_LENGTH } from './map.js';
import { center, plotAt, ownedRegions, regionAt, orbitCamera, FOV } from './regions.js';
import { landscape } from './landscape.js';
import { harbor, hillside } from './neighborhoods.js';
import { onsenVillage } from './onsen.js';
import { riceValley } from './valley.js';
import { beachIsland } from './island.js';
import { neonBay } from './bay.js';
import { goalScenery } from './landmarks.js';
import { rng } from './race.js';

// Each draws one district into its own group, the first time that district is shown.
const scenery = { heights:hillside, port:harbor, onsen:onsenVillage, valley:riceValley, island:beachIsland, bay:neonBay };

const materials = new Map();
function block(group, color, x, y, z, w, h, d) {
  if (!materials.has(color)) materials.set(color, mat(color));
  const mesh = at(box(w, h, d, materials.get(color)), x, y, z);
  group.add(mesh);
  return mesh;
}
const white = '#fff7df', ink = '#344364';

function light(scene) {
  scene.add(new THREE.HemisphereLight('#fffcf6', '#b2caff', 1.9));
  const sun = at(new THREE.DirectionalLight('#fff5da', 2.25), -120, 220, 100);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -220, right: 220, top: 220, bottom: -220, near: 1, far: 550 });
  sun.shadow.bias = -.00035;
  sun.shadow.normalBias = .15;
  scene.add(sun, sun.target);
  return sun;
}

export function create3D(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 328/222, 1, 6000);
  const rig = orbitCamera();
  const sun = light(scene);
  scene.fog = new THREE.Fog('#c6e6e8');
  scene.background = scene.fog.color;
  const showDistrict = landscape(scene);
  const train = district(scene);
  const areas = new Map(), pads = new Map();
  const animations = new Map();
  let ferry;
  function prepare(region) {
    if (areas.has(region)) return;
    const group = new THREE.Group(); scene.add(group);
    const motion = scenery[region.id]?.(group);
    if (region.id === 'port') ferry = motion;
    else if (motion) animations.set(group,motion);
    region.plots.forEach((p,i)=>pads.set(p,emptyPlot(group,p,i)));
    areas.set(region,group);
  }
  prepare(center);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const rewards = goalScenery(scene,reducedMotion);
  function animate(dt) {
    if (reducedMotion) return;
    rewards.animate(dt);
    for (const [group,move] of animations) if (group.visible) move(dt);
    train.position.x += dt * 26;
    if (train.position.x > 776) train.position.x -= 1506;
    rideRails(train);
    if (ferry) {
      ferry.position.x += dt*8;
      if (ferry.position.x>610) ferry.position.x-=300;
      ferry.position.y=.48*Math.sin(ferry.position.x*.32);
    }
  }
  const sites = new Map(), cars = new Map(), models = new Map();
  for (const type of Object.keys(BUILDINGS)) models.set(type, building(type));
  function sync(town) {
    const owned=ownedRegions(town);
    for (const region of owned) prepare(region);
    for (const [region,group] of areas) {
      group.visible=owned.includes(region);
      showDistrict(region,group.visible);
    }
    for (const [i,site] of sites) if (i>=town.lots.length) { scene.remove(site); sites.delete(i); }

    town.lots.forEach((lot, i) => {
      const address=plotAt(town,i);
      pads.get(address).visible=!lot;
      const old = sites.get(i);
      const key = lot && lot.type+lot.level;
      if (old?.name === (key ?? undefined)) return;
      if (old) { scene.remove(old); sites.delete(i); }
      if (!lot) return;
      const {x,z,side:sign} = address;
      const g = new THREE.Group(); g.name = key; sites.set(i, g); scene.add(at(g,x,0,z));
      const {box:slab,finish}=batch(g);
      slab('#c6c9ba', 0, .16, 0, 49, .48, 43);
      slab('#78859a', 0, .3, -sign*20, 48, .37, 15);
      const drive = Math.abs(z-regionAt(town,i).z)-24;
      slab('#78859a', 0, .28, -sign*(18+drive/2), 13, .5, drive);
      // The factory's two rows of parked cars need deeper bays.
      const factory = lot.type === 'factory';
      if (factory) slab('#78859a', 0, .3, -sign*11.5, 48, .37, 10);
      for(let i=-3;i<=3;i++) {
        slab(white,8*i,.55,-sign*(factory?16.5:17), .24,.06,factory?20:8.7);
      }
      if (BUILDINGS[lot.type].pay) for (const x of BAYS.slice(0,lot.level)) slab('#3fa7b5', x, .53, -sign*17, 7.5, .06, 8.7);
      place(g, models.get(lot.type), sign);
      for (const side of [-1,1]) slab('#49a463', side*23, 1.4, sign*8, 2, 2.8, 24);
      finish();
    });
    for (const [c,m] of cars) if (!town.cars.includes(c)) { scene.remove(m); cars.delete(c); }
    for (const c of town.cars) if (!cars.has(c)) {
      const m = buildCar(CARS[c.model].shape, c.paint, c.model); cars.set(c,m); scene.add(m);
    }
    rewards.sync(town);
    avoidBuildings();
  }
  function avoidBuildings() { rig.solids = solidsIn(scene); frame(); }
  const yaw = { E: 0, W: Math.PI, N: Math.PI/2, S: -Math.PI/2 };
  // Parking can be in another district. Crossfade at the two actual positions instead
  // of interpolating through parked cars and buildings. Also finish while paused.
  const transfers=new Map();
  let transferFrame;
  function finishTransfer(m) {
    const {old,paint}=transfers.get(m);
    scene.remove(old); transfers.delete(m);
    old.material.dispose(); m.material.dispose();
    m.material=paint; m.castShadow=true;
  }
  function fade(now) {
    for(const [m,{old,start}] of transfers) {
      const t=Math.max(0,(now-start)/320);
      if(t>=1 || !m.parent) finishTransfer(m);
      else {
        m.material.opacity=t;
        old.material.opacity=1-t;
      }
    }
    renderer.render(scene,camera);
    transferFrame=transfers.size ? requestAnimationFrame(fade) : null;
  }
  function transfer(m) {
    if(transfers.has(m)) finishTransfer(m);
    const old=m.clone(), paint=m.material;
    for(const car of [old,m]) {
      car.material=paint.clone();
      car.material.transparent=true;
      car.castShadow=false;
    }
    scene.add(old);
    m.material.opacity=0;
    transfers.set(m,{old,paint,start:performance.now()});
    transferFrame ??= requestAnimationFrame(fade);
  }
  function draw(town) {
    const hidden = carsHidden(town);
    town.cars.forEach((c, i) => {
      const p = hidden ? null : position(town,c,i), m = cars.get(c);
      m.visible = !!p;
      if (!p) { m.userData.parked = null; return; }
      const parked=!!p.parked;
      if(!reducedMotion && m.userData.parked!=null && parked!==m.userData.parked) transfer(m);
      m.userData.parked=parked;
      at(m, p.x, .59, p.z); m.rotation.y = p.yaw ?? yaw[p.dir];
      m.scale.setScalar(p.parked ? Math.min(.85, PARKED_LENGTH / SPEC[CARS[c.model].shape].L) : Math.min(1.13, 16 / SPEC[CARS[c.model].shape].L));
    });
    renderer.render(scene, camera);
  }
  function project(x, z, y = 0) {
    const v = new THREE.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);
    if (v.z > -camera.near) return [-999,-999]; // behind the camera
    v.applyMatrix4(camera.projectionMatrix);
    return [(v.x + 1)*50, (1-v.y)*50];
  }
  // Use the same renderer for static catalog images, before drawing the next frame.
  const thumbs = new Map(), studio = new THREE.Scene();
  light(studio);
  // Project soft shadows on the showroom floor so they follow the car as it turns.
  const shade=document.createElement('canvas'); shade.width=shade.height=128;
  const g=shade.getContext('2d'), grad=g.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'rgba(13,32,55,.69)'); grad.addColorStop(.64,'rgba(22,40,61,.39)'); grad.addColorStop(1,'rgba(33,51,68,0)');
  g.fillStyle=grad; g.fillRect(0,0,128,128);
  const shadowMaterial=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shade),transparent:true,depthWrite:false});
  const shadowPlane=new THREE.PlaneGeometry(1,1);
  const floor=new THREE.Group(); studio.add(floor);
  function floorShadow(spec) {
    floor.clear();
    if (!spec) return;
    function patch(x,z,w,d) {
      const m=new THREE.Mesh(shadowPlane,shadowMaterial);
      m.rotation.x=-Math.PI/2; m.scale.set(w,d,1); floor.add(at(m,x,-.018,z));
    }
    patch(0,0,spec.L*1.27,spec.W*1.52);
    for(const x of spec.wheels) for(const s of [-1,1]) patch(x,s*(spec.W/2-.26),spec.r*3.15,spec.r*1.66);
  }
  function thumbnail(type, paint) {
    const key = type + paint;
    if (thumbs.has(key)) return thumbs.get(key);
    const model = paint ? buildCar(CARS[type].shape, paint, type) : models.get(type);
    const spec = paint && SPEC[CARS[type].shape];
    // Keep the vehicle and entrance visible under the canopies, with room for the hotel crown.
    const passenger = !paint && ['taxi','bus','hotel'].includes(type);
    const width = paint ? Math.max(spec.L*1.21 + .6, spec.top*2.43) : type==='hotel' ? 74 : 61;
    const cam = new THREE.OrthographicCamera(-width/2,width/2,width*.32,-width*.32,1,500);
    const y = paint ? spec.top*.52 : type==='hotel' ? 17 : type==='taxi' ? 8 : 10;
    cam.position.set(passenger ? 47 : 64, y + (paint ? 31 : passenger ? 36 : 66), 110); cam.lookAt(0,y,0);
    floorShadow(spec); studio.add(model);
    renderer.setSize(420,269,false); renderer.render(studio,cam);
    const uri = canvas.toDataURL(); studio.remove(model);
    renderer.setSize(1476,999,false);
    thumbs.set(key,uri);
    return uri;
  }
  renderer.setSize(1476,999,false);
  let strip, turntable;
  function inspect(el, type, paint) {
    turntable ||= new THREE.WebGLRenderer({alpha:true,antialias:true});
    const model = buildCar(CARS[type].shape,paint,type), spec=SPEC[CARS[type].shape];
    const width = Math.max(spec.L*1.31, spec.top*2.94);
    floorShadow(spec);
    const cam=new THREE.OrthographicCamera(-width/2,width/2,width*.25,-width*.25,.1,400);
    turntable.setSize(1080,540,false);
    const target=turntable.domElement; el.append(target);
    let angle=.58, elevation=.25, origin;
    function display() {
      const y = spec.top*.5;
      const length = Math.abs(Math.sin(angle))*spec.L + Math.abs(Math.cos(angle))*spec.W;
      cam.zoom=Math.min(1, width*.47*Math.hypot(1,elevation)/(spec.top+length*elevation));
      cam.updateProjectionMatrix();
      cam.position.set(80*Math.sin(angle),y+80*elevation,80*Math.cos(angle));
      cam.lookAt(0,y,0); studio.add(model); turntable.render(studio,cam); studio.remove(model);
    }
    target.onpointerdown=e=>{target.setPointerCapture(e.pointerId); origin=[e.clientX,e.clientY,angle,elevation];};
    target.onpointermove=e=>{
      if (!origin || !target.hasPointerCapture(e.pointerId)) return;
      angle=origin[2]-(e.clientX-origin[0])*.017;
      elevation=Math.max(.03,Math.min(.95,origin[3]+(e.clientY-origin[1])*.005)); display();
    };
    target.onlostpointercapture=()=>{origin=null;};
    target.tabIndex=0;
    target.setAttribute('aria-label','Rotate car with left and right arrow keys');
    target.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();angle+=e.key==='ArrowLeft'?-.24:.24;display();}};
    display();
  }
  function frame() {
    const {x,z} = rig.state, dist = rig.distance();
    scene.fog.near=dist*.87+45; scene.fog.far=dist+1000;
    camera.position.set(...rig.eye()); camera.lookAt(x,0,z);
    camera.near = Math.max(1,dist*.02); // keeps road markings from flickering far out
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    // The shadow box follows the view and grows with it.
    const half = Math.max(100,Math.min(800,dist*1.2)), far = Math.max(1,half/220);
    sun.position.set(x-120*far,220*far,z+100*far); sun.target.position.set(x,0,z);
    Object.assign(sun.shadow.camera, { left:-half, right:half, top:half, bottom:-half, far:600*far });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = .15*far;
  }
  frame();
  function setCamera(town,scale,dx,dy,focus) {
    if (focus) rig.reset(focus);
    const state = rig.view(town);
    frame();
    return state;
  }
  // Frame the landmarks behind the avenue as well as the plots. The menu crops to 2:1.
  const postcards = {
    heights:{dist:371,z:-11,yaw:.21},
    port:{dist:368,z:-21,yaw:.22},
    valley:{dist:350,z:-9,yaw:.24},
    bay:{dist:490,z:-113,yaw:-.19,tilt:.47},
    onsen:{dist:340,z:-22,yaw:.19},
    island:{dist:353,z:-14,yaw:.22},
  };
  function preview(town,region) {
    prepare(region);
    const group=areas.get(region);
    group.visible=true; showDistrict(region,true);
    if (!town.districts.includes(region.id)) for(const p of region.plots) pads.get(p).visible=true;
    const saved={...rig.state}, aspect=camera.aspect;
    rig.reset(region);
    const {z=0,...shot}=postcards[region.id] ?? {};
    Object.assign(rig.state,shot,{z:region.z+z});
    camera.aspect=2;
    avoidBuildings();
    renderer.setSize(656,328,false); renderer.render(scene,camera);
    const image=canvas.toDataURL('image/jpeg',.92);
    renderer.setSize(1476,999,false);
    camera.aspect=aspect;
    Object.assign(rig.state,saved); frame();
    sync(town); draw(town);
    return image;
  }
  function startRace(car, rival) {
    strip ||= createStrip(reducedMotion);
    return strip(car,rival);
  }
  return { sync, draw, project, thumbnail, startRace, animate: reducedMotion ? null : animate, inspect, setCamera, preview, rig };
}

// Pull back for a close race. As the rival leaves the frame, ease back to the near lane.
export function frameRace(camera,player,rival) {
  const lead=rival-player, shared=1/(1+(lead/36)**4);
  const focus=player+lead*.5*shared, spread=Math.abs(lead)*shared;
  camera.position.set(focus+10,19+spread*.28,35+spread*.76);
  camera.lookAt(focus-3,2,5*(1-shared));
}

// The intertown strip has its own stage. A visiting car never joins the town scene.
function createStrip(reducedMotion) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(1120,470,false);
  renderer.shadowMap.enabled = true;
  const track = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32,1120/470,1,900);
  track.background = new THREE.Color('#99dff7');
  track.fog = new THREE.Fog('#b9e4ee',110,350);
  light(track);
  const add = (...args) => block(track,...args);
  add('#8ecf63',200,-1.1,0,1050,2,700);
  add('#455269',200,0,0,850,.25,29);
  for (let x=-80;x<500;x+=10) {
    add(white,x,.17,0,5,.1,.38);
    for (const s of [-1,1]) {
      add(white,x,.2,14*s,5,.2,1.5);
      add('#f45245',x+5,.2,14*s,5,.2,1.5);
    }
  }
  for (let z=-13;z<=13;z++) for(const x of [0,1,2]) add((x+z)%2?white:'#1e293d',400+x,.22,z,1,.1,1);
  add(white,0,.18,0,.6,.1,27);
  const random=rng(195);
  for (let x=-140;x<=560;x+=14) {
    const h=10+random()*40;
    add(random()>.5?'#48a478':'#629bb4',x,h/2,-88-random()*30,17,h,20);
    add(white,x,2,-17,13.8,4,1);
    const color=x%3?'#3182cf':'#e97249';
    add(color,x,2,-16.4,12,3,.3);
    sign(track,['桜川モータース','S A K U R A','自動車工場','CAR TOWN'][Math.abs(x/14)%4],color,x,2,-16.2,11.8,2.8);
    add(ink,x,6,-27,1,12,1);
    add(x%3?'#ffc445':'#f25e45',x+3,11,-27,6,3,.4);
  }
  for (const x of [0,100,200,300,400]) {
    for(let i=0;i<5;i++) add(i%2?'#4b6584':'#a0bdd2',x,1+i*1.4,-35-i*3,58,2,3);
    for (const side of [-1,1]) add(ink,x+side*26,9,-43,1,18,1);
    add('#337fc6',x,18,-40,62,1.3,23);
    add('#fff5d3',x,17,-29,60,1.2,1);
  }
  add(ink,400,6.4,-17,16,4.8,1.2);
  sign(track,'FINISH',ink,400,6.4,-16.29,15.9,4.6);
  const entries = new Map();
  function vehicle(c) {
    const key = c.model+c.paint;
    if (!entries.has(key)) entries.set(key,buildCar(CARS[c.model].shape,c.paint,c.model));
    return entries.get(key);
  }
  return function start(car, rival) {
    const mine = vehicle(car), bot = vehicle({ ...rival, paint: rival.paint === car.paint ? '#ffaf2c' : rival.paint });
    for (const m of entries.values()) m.removeFromParent();
    track.add(mine,bot);
    return { canvas:renderer.domElement, draw(x1,x2) {
      at(mine,x1-SPEC[CARS[car.model].shape].L/2,.24,6.5);
      at(bot,x2-SPEC[CARS[rival.model].shape].L/2,.24,-6.5);
      frameRace(camera,x1,reducedMotion ? x1 : x2);
      renderer.render(track,camera);
    }};
  };
}
