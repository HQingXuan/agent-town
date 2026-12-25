import { CARS } from './data/cars.js';
import { fresh } from './progress.js';

// Every district has one street running east to west at z, with plots on both sides of it.
// Cars reach the street from the avenue (z = 0) by turning at each of the `via` corners.
// coords and parking are world positions along x; the z of a plot is measured from its street.
// street: where the drawn road starts and ends. land: ground cleared of ordinary scenery.
// time and pay multiply the terms of a delivery inside Sakuragawa.
function region(id, name, kanji, x, z, cost, description, coords, more) {
  return { id, name, kanji, x, z, cost, description, via:[], land:[], time:1, pay:1, ...more,
    plots: coords.map(([x,dz]) => ({ x, z:z+dz, side:Math.sign(dz), region:id })) };
}
export const factorySpaces=12, districtSpaces=6;
export const center = region('center','Sakuragawa','桜川',0,0,0,'Shopping street',[
  [-109,-38],[-43,-38],[43,-38],[109,-38],[-109,38],[-43,38],[43,38],[109,38],
]);
export const heights = region('heights','Momiji Heights','紅葉台',-332,0,1200,
  'West • A hillside shrine, canal bridges and a station lined with maple trees.',[
    [-445,-39],[-282,-46],[-222,-38],[-448,44],[-389,38],[-242,42],
  ],{ parking:-305, street:[-192,-580], time:1.5, pay:1.65 });
export const port = region('port','Aoba Port','青葉港',332,0,1800,
  'East • A fish market, container cranes and ferries along the breakwater.',[
    [222,-39],[279,-43],[359,-38],[417,-44],[244,41],[396,45],
  ],{ parking:315, street:[192,468], time:1.5, pay:1.65 });
export const valley = region('valley','Inaho Valley','稲穂谷',0,416,25000,
  'South • Rice terraces, greenhouses and a windmill among the fields.',[
    [-108,-40],[45,-38],[110,-38],[-110,38],[-45,42],[110,40],
  ],{ parking:46, street:[-141,141], via:[[0,0],[0,416]], land:[[-141,326,141,506]], time:2, pay:2.35 });
export const bay = region('bay','Akari Bay','灯湾',395,-299,50000,
  'Northeast • Neon towers on new land in the bay, across a short bridge.',[
    [282,-38],[345,-42],[480,-38],[290,38],[420,40],[500,38],
  ],{ parking:355, street:[157,538], via:[[149,0],[149,-299]], land:[[250,-530,545,-210],[157,-345,250,-253]], time:2.25, pay:2.75 });
export const onsen = region('onsen','Yukimori Onsen','雪森温泉',0,-560,90000,
  'North • A snowy hot-spring village in the hills beyond the suburbs.',[
    [-112,-38],[-45,-40],[45,-38],[110,-42],[-106,40],[-44,38],
  ],{ parking:46, street:[-150,143], via:[[0,0],[0,-560]], land:[[-165,-640,150,-480]], time:2.5, pay:3.2 });
export const island = region('island','Nagisa Island','渚島',780,-80,160000,
  'Far east • A beach, a pier and a Ferris wheel at the end of a long sea bridge.',[
    [712,-38],[770,-40],[880,-38],[720,38],[836,40],[888,38],
  ],{ parking:780, street:[656,915], via:[[665,0],[665,-80]], land:[[640,-190,930,205]], time:3.25, pay:4.4 });
// West to east, the order of the district buttons on the map.
export const regions = [heights,onsen,center,valley,port,bay,island];
export const regionById = id => regions.find(r => r.id === id);
export const ownedRegions = town => regions.filter(r => town.districts.includes(r.id));
export function plotAt(town,i) {
  for (const id of town.districts) {
    const region = regionById(id);
    if (i < region.plots.length) return region.plots[i];
    i -= region.plots.length;
  }
}
export const regionAt = (town,i) => regionById(plotAt(town,i).region);
export function loadTown(saved) {
  if (!Array.isArray(saved?.cars) || !Array.isArray(saved.lots)) return null;
  const ids = saved.districts ?? [center.id];
  if (!Array.isArray(ids) || ids[0] !== center.id || new Set(ids).size !== ids.length ||
      !ids.every(regionById) || saved.lots.length !== ids.reduce((n,id)=>n+regionById(id).plots.length,0)) return null;
  const { cup, ...town } = saved; // the season replaced the old three-round cup
  const loaded = { ...fresh(), ...town, districts:ids };
  // Before passenger work a bus carried 1.5 loads. One on an order keeps that until it returns, and the player hears about the change once.
  if (!saved.rules) for (const c of loaded.cars) if (CARS[c.model]?.shape === 'bus') {
    if (c.job) c.load = 1.5;
    if ((c.job ? c.back : c.route) != null) loaded.busNews = true;
  }
  return loaded;
}

// Pan between districts at street scale. Further zooming allows free movement
// inside the current viewport, including at the edges of town.
const nearestTo=(owned,x,z)=>owned.reduce((a,b)=>Math.hypot(x-a.x,z-a.z)<Math.hypot(x-b.x,z-b.z)?a:b);
export function townCamera(horizontal=1) {
  let anchor=0, offset=0, row=0, vertical=0, zoom=1;
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  return (town, scale, dx=0, dy=0, focus) => {
    const owned=ownedRegions(town);
    zoom=clamp(scale,1,2.65);
    const margin=164*(1-1/zoom);
    if (focus) { anchor=focus.x; row=focus.z; offset=vertical=0; }
    offset-=dx*328/zoom;
    const excess=offset-clamp(offset,-margin,margin);
    const reach=key=>{ const all=owned.map(r=>r[key]); return [Math.min(...all),Math.max(...all)]; };
    anchor=clamp(anchor+excess/horizontal,...reach('x'));
    offset-=excess;
    const height=111*(1-1/zoom);
    vertical-=dy*222/zoom;
    const over=vertical-clamp(vertical,-height,height);
    row=clamp(row+over,...reach('z'));
    vertical-=over;
    return { anchor,offset,vertical:row+vertical,zoom,nearest:nearestTo(owned,anchor+offset/horizontal,row+vertical) };
  };
}

// The 3D view orbits a point on the ground. The 2D fallback keeps townCamera above.
export const FOV=35;
const CLOSEST=22, SHOPFRONT=70, DEFAULT={dist:352, yaw:Math.atan2(107,325), tilt:.745};
export function orbitCamera(aspect=328/222) {
  const state={x:0,z:0,...DEFAULT};
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  const tan=Math.tan(FOV*Math.PI/360);
  // A car on open ground can be approached closer than your buildings, so a whole shop stays in view.
  let buildings=[];
  const closest=()=>CLOSEST+(SHOPFRONT-CLOSEST)*Math.max(0,...buildings.map(b=>
    clamp(1-Math.max(Math.abs(state.x-b.x)-24,Math.abs(state.z-b.z)-22)/6,0,1)));
  const distance=()=>Math.max(state.dist,closest());
  // Never flat enough to see the horizon, and steeper up close so the eye stays above the roofs.
  const pitch=()=>clamp(state.tilt,Math.max(.4,Math.asin(Math.min(.9,26/distance()))),1.45);
  // The eye rises over buildings without touching the chosen tilt. The rise ramps in from a
  // distance, so turning, zooming and panning never make it jump.
  let solids=[];
  function eye() {
    const p=pitch(), dist=distance(), flat=dist*Math.cos(p);
    const x=state.x+flat*Math.sin(state.yaw), z=state.z+flat*Math.cos(state.yaw);
    const margin=1+1.2*Math.max(1,dist*.02); // clears the near plane
    let y=dist*Math.sin(p);
    for (const {min,max} of solids) {
      const gap=Math.hypot(Math.max(min.x-x,0,x-max.x), Math.max(min.z-z,0,z-max.z));
      y=Math.max(y, max.y+margin-1.5*Math.max(0,gap-margin));
    }
    return [x,y,z];
  }
  // Ground point under a screen position; nx and ny run from -1 to 1, ny upward.
  function ground(nx,ny) {
    const sin=Math.sin(state.yaw), cos=Math.cos(state.yaw), [x,y,z]=eye();
    const p=Math.atan2(y, Math.hypot(x-state.x, z-state.z)); // the angle actually looked down
    const right=clamp(nx,-1,1)*tan*aspect, up=clamp(ny,-1,1)*tan;
    const forward=Math.cos(p)+up*Math.sin(p), t=y/(Math.sin(p)-up*Math.cos(p));
    return [x+t*(right*cos-forward*sin), z-t*(right*sin+forward*cos)];
  }
  function limits(town) {
    const owned=ownedRegions(town), xs=owned.map(r=>r.x), zs=owned.map(r=>r.z);
    const left=Math.min(...xs), right=Math.max(...xs), top=Math.min(...zs), bottom=Math.max(...zs);
    // Far enough to see every plot from any direction, once the view is centered on them.
    const x=(left+right)/2, z=(top+bottom)/2;
    const radius=Math.max(...owned.flatMap(r=>r.plots).map(p=>Math.hypot(p.x-x,p.z-z)))+35;
    const far=Math.max((right-left+384)*1.15,radius*3.3);
    // The last stretch of zooming out draws the view to that center.
    const pull=clamp((state.dist/far-.8)/.2,0,1), to=(edge,middle)=>edge+(middle-edge)*pull;
    return { owned, far, left:to(left-170,x), right:to(right+170,x), top:to(top-130,z), bottom:to(bottom+130,z) };
  }
  function settle(town) {
    state.dist=clamp(state.dist,CLOSEST,limits(town).far);
    const l=limits(town);
    buildings=town.lots.flatMap((lot,i) => {
      if (!lot) return [];
      const {x,z,side}=plotAt(town,i);
      return [{x,z:z+side*8}];
    });
    state.x=clamp(state.x,l.left,l.right);
    state.z=clamp(state.z,l.top,l.bottom);
    return l;
  }
  return {
    state, distance, pitch, eye, ground,
    set solids(boxes) { solids=boxes; },
    reset(region) { Object.assign(state,DEFAULT,{x:region.x,z:region.z}); },
    // Scaling about the ground point under the pointer keeps that point under the pointer.
    zoom(town,factor,nx=0,ny=0) {
      const {far}=settle(town), from=distance();
      const [x,z]=ground(nx,ny), dist=clamp(from*factor,CLOSEST,far), k=dist/from;
      state.dist=dist; state.x=x+(state.x-x)*k; state.z=z+(state.z-z)*k;
      settle(town);
    },
    drag(town,from,to) {
      const a=ground(...from), b=ground(...to);
      state.x+=a[0]-b[0]; state.z+=a[1]-b[1]; settle(town);
    },
    // Right and forward follow the view, in multiples of the viewing distance.
    move(town,right,forward) {
      const dist=distance();
      const sin=Math.sin(state.yaw), cos=Math.cos(state.yaw);
      state.x+=(right*cos-forward*sin)*dist;
      state.z-=(right*sin+forward*cos)*dist;
      settle(town);
    },
    rotate(yaw,tilt=0) {
      state.yaw=(state.yaw+yaw)%(Math.PI*2);
      if (tilt) state.tilt=clamp(pitch()+tilt,.4,1.45);
    },
    view(town) {
      const {owned,far}=settle(town);
      return {
        nearest:nearestTo(owned,state.x,state.z),
        canIn:distance()>closest()+1e-6, canOut:distance()<far,
        zoomed:distance()<300, far:distance()>560,
      };
    },
  };
}
