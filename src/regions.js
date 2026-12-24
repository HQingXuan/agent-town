import { fresh } from './progress.js';

// Districts are appended in purchase order so plot numbers and car routes never move.
function region(id, name, kanji, x, cost, description, coords, parking) {
  return { id, name, kanji, x, cost, description, parking,
    plots: coords.map(([x,z]) => ({ x, z, region:id })) };
}
export const factorySpaces=12, districtSpaces=6;
export const center = region('center','Sakuragawa','桜川',0,0,'Shopping street',[
  [-109,-38],[-43,-38],[43,-38],[109,-38],[-109,38],[-43,38],[43,38],[109,38],
]);
export const heights = region('heights','Momiji Heights','紅葉台',-332,1200,
  'West • A hillside shrine, canal bridges and a station lined with maple trees.',[
    [-445,-39],[-282,-46],[-222,-38],[-448,44],[-389,38],[-242,42],
  ],-305);
export const port = region('port','Aoba Port','青葉港',332,1800,
  'East • A fish market, container cranes and ferries along the breakwater.',[
    [222,-39],[279,-43],[359,-38],[417,-44],[244,41],[396,45],
  ],315);
export const regions = [heights,center,port];
export const regionById = id => regions.find(r => r.id === id);
export const ownedRegions = town => regions.filter(r => town.districts.includes(r.id));
export function plotAt(town,i) {
  for (const id of town.districts) {
    const region = regionById(id);
    if (i < region.plots.length) return region.plots[i];
    i -= region.plots.length;
  }
}
export function loadTown(saved) {
  if (!Array.isArray(saved?.cars) || !Array.isArray(saved.lots)) return null;
  const ids = saved.districts ?? [center.id];
  if (!Array.isArray(ids) || ids[0] !== center.id || new Set(ids).size !== ids.length ||
      !ids.every(regionById) || saved.lots.length !== ids.reduce((n,id)=>n+regionById(id).plots.length,0)) return null;
  const { cup, ...town } = saved; // the season replaced the old three-round cup
  return { ...fresh(), ...town, districts:ids };
}

// Pan along the avenue at street scale. Further zooming allows free movement
// inside the current viewport, including at the two ends of town.
export function townCamera(horizontal=1) {
  let anchor=0, offset=0, vertical=0, zoom=1;
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  return (town, scale, dx=0, dy=0, focus) => {
    const owned=ownedRegions(town);
    zoom=clamp(scale,1,2.65);
    const margin=164*(1-1/zoom);
    if (focus) { anchor=focus.x; offset=vertical=0; }
    offset-=dx*328/zoom;
    const excess=offset-clamp(offset,-margin,margin);
    anchor=clamp(anchor+excess/horizontal,owned[0].x,owned.at(-1).x);
    offset-=excess;
    const height=111*(1-1/zoom);
    vertical=clamp(vertical-dy*222/zoom,-height,height);
    const x=anchor+offset/horizontal;
    const nearest=owned.reduce((a,b)=>Math.abs(x-a.x)<Math.abs(x-b.x)?a:b);
    return { anchor,offset,vertical,zoom,nearest };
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
    const owned=ownedRegions(town), first=owned[0].x, last=owned.at(-1).x;
    return { owned, far:(last-first+384)*1.15, left:first-170, right:last+170 };
  }
  function settle(town) {
    const l=limits(town);
    buildings=town.lots.flatMap((lot,i) => {
      if (!lot) return [];
      const {x,z}=plotAt(town,i);
      return [{x,z:z+Math.sign(z)*8}];
    });
    state.dist=clamp(state.dist,CLOSEST,l.far);
    state.x=clamp(state.x,l.left,l.right);
    state.z=clamp(state.z,-130,130);
    return l;
  }
  return {
    state, distance, pitch, eye, ground,
    set solids(boxes) { solids=boxes; },
    reset(region) { Object.assign(state,DEFAULT,{x:region.x,z:0}); },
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
        nearest:owned.reduce((a,b)=>Math.abs(state.x-a.x)<Math.abs(state.x-b.x)?a:b),
        canIn:distance()>closest()+1e-6, canOut:distance()<far,
        zoomed:distance()<300, far:distance()>560,
      };
    },
  };
}
