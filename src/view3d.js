import * as THREE from '../vendor/three/three.module.min.js';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .75, metalness: .05, flatShading: true, ...o });
const box = (w, h, d, m) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.castShadow = g.receiveShadow = true; return g; };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

import { buildCar, SPEC } from './vehicles.js';
import { district, emptyPlot, sign } from './district.js';
import { CARS } from './data/cars.js';
import { BUILDINGS } from './data/economy.js';
import { position } from './map.js';
import { center, heights, port, plotAt, ownedRegions, orbitCamera, FOV } from './regions.js';
import { landscape } from './landscape.js';
import { harbor, hillside } from './neighborhoods.js';
import { rng } from './race.js';

const materials = new Map();
function block(group, color, x, y, z, w, h, d) {
  if (!materials.has(color)) materials.set(color, mat(color));
  const mesh = at(box(w, h, d, materials.get(color)), x, y, z);
  group.add(mesh);
  return mesh;
}
const white = '#fff7df', ink = '#344364', glass = '#75cce2';

function building(type) {
  const g = new THREE.Group(), color = BUILDINGS[type].color;
  const add = (...args) => block(g, ...args);
  const factory = type === 'factory', market = type === 'market';
  const w = factory ? 44 : 40, h = factory ? 16 : type === 'freight' ? 17 : 12;
  add(white, 0, h / 2, 0, w, h, 22);
  add(color, 0, 2, 0, w + .4, 3, 22.4);
  add(color, 0, h, 0, w + 2, 3, 24);
  add(ink, 0, h + 1.6, 0, w - 2, .5, 20);
  for (let i = -1; i <= 1; i++) {
    const x = i * 12;
    add(ink, x, 5, 11.3, 10, 10, .8);
    add(market ? glass : '#abbeca', x, 4.6, 11.8, 8.6, 9, .3);
    for (let j = 0; j < 3; j++) add(market ? white : '#69809c', x, 3 + j * 2, 12, 8.6, .45, .3);
    add(color, x, 10, 12, 10, 1.5, 1.5);
    if (h >= 16) add(glass, x, 12.5, 11.1, 9, 2, .3);
  }
  for (const s of [-1, 1]) for (const z of [-6, 0, 6]) add(glass, s * w / 2, 7, z, .4, 5, 4);
  if (factory) {
    for (const x of [-15, -6]) {
      add('#d7e7ec', x, 23, -5, 5, 18, 5);
      for (const y of [26, 31]) add('#fa6546', x, y, -5, 5.3, 2.5, 5.3);
      add(ink, x, 32, -5, 4, 1, 4);
    }
    for (let i = 0; i < 3; i++) add('#90ccf2', 3 + i * 6, 18.5, 0, 5, 1.5, 15).rotation.z = .28;
  } else if (market) {
    for (let i = 0; i < 14; i++) add(i % 2 ? white : color, i * 3 - 19.5, 10, 14, 3, 1, 6).rotation.x = .24;
    for (const x of [-10, 2, 10]) add('#8ed54d', x, h + 3, 0, 6, 3, 10);
  } else if (type === 'shop') {
    add(color, 0, 18, 2, 14, 12, 5);
    // A diagonal open-ended wrench on the service sign.
    add(white,0,18,4.7,1.85,9,.5).rotation.z=-.76;
    for(const [x,y] of [[1,21.6],[3.65,19.2]]) add(white,x,y,4.7,1.45,3.9,.5).rotation.z=-.76;
    add(white,-2.8,15.12,4.7,3,2.95,.5).rotation.z=-.76;
    for(const x of [-15,15]) for(let i=0;i<3;i++) {
      const tire=new THREE.Mesh(new THREE.TorusGeometry(2.4,.86,6,16),materials.get(ink));
      tire.rotation.x=Math.PI/2; g.add(at(tire,x,14.6+i*1.6,0));
    }
  } else if (type === 'airport') {
    add(white, -10, 19, -4, 7, 16, 7);
    add(glass, -10, 27, -4, 12, 6, 11);
    add(ink, -10, 30, -4, 14, 1, 13);
    add('#f35843', -10, 33, -4, 1, 6, 1);
    add(white, 7, 14, 0, 4, 1, 16);
    add(white, 7, 14, 0, 16, 1, 4);
  } else {
    for (const x of [-12, 0, 12]) {
      if (type === 'depot') {
        add('#ffb653',x,h+3.4,0,11,1.2,19).rotation.z=.28;
        add('#a9ddeb',x+4.8,h+2.95,0,.7,2.8,18.8);
        for(const z of [-8,0,8]) add(white,x+5.1,h+3,z,.6,3.3,.4);
      } else {
        add('#9477d8',x,h+4,0,10,5,17);
        for(let i=-4;i<=4;i++) add('#bfa8f0',x+i,h+6.58,0,.38,.27,17);
      }
    }
    for(const x of [-17,16]) {
      add('#b57b43',x,2,14,4,4,4);
      add('#f4d294',x,2.04,14,.9,4.27,4.14);
    }
  }
  // Window mullions, downpipes and rear loading doors face the opposite block.
  for(const s of [-1,1]) {
    add('#b0bcc3',s*(w/2-.6),h*.48,11.38,.68,h-.9,.71);
    for(const z of [-6,0,6]) add(white,s*(w/2+.25),7,z,.18,5,.33);
    add(ink,s*11,5,-11.25,10,10,.6);
    add('#9caec0',s*11,4.6,-11.6,9,9,.24);
    for(let j=0;j<4;j++) add('#627991',s*11,2+2*j,-11.79,9,.34,.24);
  }
  const name = {factory:'自動車工場', shop:'整備工場', market:'青果市場', depot:'宅配便', freight:'運輸倉庫', airport:'航空貨物'}[type];
  sign(g,name,color,0,h,12.14,18,3.1);
  return g;
}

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
  let ferry;
  function prepare(region) {
    if (areas.has(region)) return;
    const group = new THREE.Group(); scene.add(group);
    if (region === heights) hillside(group);
    if (region === port) ferry = harbor(group);
    region.plots.forEach((p,i)=>pads.set(p,emptyPlot(group,p,i)));
    areas.set(region,group);
  }
  prepare(center);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function animate(dt) {
    if (reducedMotion) return;
    train.position.x += dt * 26;
    if (train.position.x > 776) train.position.x -= 1506;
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
      if (old?.name === lot?.type) return;
      if (old) { scene.remove(old); sites.delete(i); }
      if (!lot) return;
      const {x,z} = address, sign = Math.sign(z);
      const g = new THREE.Group(); g.name = lot.type; sites.set(i, g); scene.add(at(g,x,0,z));
      block(g, '#c6c9ba', 0, .16, 0, 49, .48, 43);
      block(g, '#78859a', 0, .3, -sign*20, 48, .37, 15);
      const drive = Math.abs(z)-24;
      block(g, '#78859a', 0, .28, -sign*(18+drive/2), 13, .5, drive);
      for(let i=-3;i<=3;i++) {
        block(g,white,8*i,.55,-sign*17, .24,.06,8.7);
      }
      const b = models.get(lot.type).clone();
      g.add(at(b, 0, .3, sign*8));
      for (const side of [-1,1]) block(g, '#49a463', side*23, 1.4, sign*8, 2, 2.8, 24);
    });
    for (const [c,m] of cars) if (!town.cars.includes(c)) { scene.remove(m); cars.delete(c); }
    for (const c of town.cars) if (!cars.has(c)) {
      const m = buildCar(CARS[c.model].shape, c.paint, c.model); cars.set(c,m); scene.add(m);
    }
  }
  const yaw = { E: 0, W: Math.PI, N: Math.PI/2, S: -Math.PI/2 };
  function draw(town) {
    town.cars.forEach((c, i) => {
      const p = position(town,c,i), m = cars.get(c);
      at(m, p.x, .59, p.z); m.rotation.y = p.yaw ?? yaw[p.dir];
      m.scale.setScalar(p.parked ? Math.min(.85, 10 / SPEC[CARS[c.model].shape].L) : Math.min(1.13, 16 / SPEC[CARS[c.model].shape].L));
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
    const width = paint ? Math.max(spec.L*1.21 + .6, spec.top*2.43) : 61;
    const cam = new THREE.OrthographicCamera(-width/2,width/2,width*.32,-width*.32,1,500);
    const y = paint ? spec.top*.52 : 10;
    cam.position.set(64, y + (paint ? 31 : 66), 110); cam.lookAt(0,y,0);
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
  function preview(town,region) {
    prepare(region);
    const group=areas.get(region);
    group.visible=true; showDistrict(region,true);
    if (!town.districts.includes(region.id)) for(const p of region.plots) pads.get(p).visible=true;
    const saved={...rig.state};
    rig.reset(region); frame();
    renderer.setSize(656,444,false); renderer.render(scene,camera);
    const image=canvas.toDataURL('image/jpeg',.92);
    renderer.setSize(1476,999,false);
    Object.assign(rig.state,saved); frame();
    sync(town); draw(town);
    return image;
  }
  function startRace(car, rival) {
    strip ||= createStrip();
    return strip(car,rival);
  }
  return { sync, draw, project, thumbnail, startRace, animate: reducedMotion ? null : animate, inspect, setCamera, preview, rig };
}

// The intertown strip has its own stage. A visiting car never joins the town scene.
function createStrip() {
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
      const focus=(x1+x2)*.5, spread=Math.abs(x1-x2);
      camera.position.set(focus+12,19+spread*.28,35+spread*.76);
      camera.lookAt(focus-2,2,0);
      renderer.render(track,camera);
    }};
  };
}
