import { center, plotAt, regionById, factorySpaces, districtSpaces } from './regions.js';
export const plots = center.plots;
export const factoryIndex = town => town.lots.findIndex(l => l?.type === 'factory');

// Parked cars are shrunk to this length, which leaves a gap between the factory's two rows.
export const PARKED_LENGTH = 8.5;

// Sample the center of each lane once. Arc length keeps a car moving at constant
// speed through curved junctions and the semicircles at each loading bay.
const paths = new Map();
function route(a,b) {
  const key = [a.x,a.z,b.x,b.z].join();
  if (paths.has(key)) return paths.get(key);
  const points = [];
  let length = 0;
  function point(x,z) {
    const prev = points.at(-1);
    if (prev) length += Math.hypot(x-prev.x,z-prev.z);
    points.push({x,z,length});
  }
  const sa = Math.sign(a.z), sb = Math.sign(b.z), dx = Math.sign(b.x-a.x);
  for (let i=0;i<=10;i++) {
    const angle = i*Math.PI/20;
    point(a.x-sa*3*Math.sin(angle),sa*(Math.abs(a.z)-17+3*Math.cos(angle)));
  }
  if (dx) {
    const lane=-dx*4, x0=a.x-sa*3, x1=b.x+sb*3, radius=6;
    for(let i=0;i<=12;i++) {
      const angle=i*Math.PI/24;
      point(x0+dx*radius*(1-Math.cos(angle)),lane+sa*radius*(1-Math.sin(angle)));
    }
    for(let i=0;i<=12;i++) {
      const angle=i*Math.PI/24;
      point(x1-dx*radius*(1-Math.sin(angle)),lane+sb*radius*(1-Math.cos(angle)));
    }
  }
  for(let i=0;i<=10;i++) {
    const angle=i*Math.PI/20;
    point(b.x+sb*3*Math.cos(angle),sb*(Math.abs(b.z)-17+3*Math.sin(angle)));
  }
  const path = {points,length};
  paths.set(key,path);
  return path;
}

export function position(town, car, index) {
  const home = plots[factoryIndex(town)];
  const sign = Math.sign(home.z);
  if (car.route == null) {
    if (index >= factorySpaces) {
      const district = regionById(town.districts[1+Math.floor((index-factorySpaces)/districtSpaces)]);
      return { x:district.parking + (index%6-2.5)*8, z:38, dir:'N', parked:true };
    }
    return { x: home.x + (index % 6 - 2.5) * 8, z: sign * (16.5 + Math.floor(index / 6) * 10), dir: sign > 0 ? 'N' : 'S', parked: true };
  }
  const to = plotAt(town,car.route);
  const {points,length} = car.progress < .5 ? route(home,to) : route(to,home);
  const distance = ((car.progress * 2) % 1) * length;
  const i = points.findIndex((p,j)=>j>0 && p.length>=distance);
  const a=points[i-1], b=points[i], dx=b.x-a.x, dz=b.z-a.z;
  const t=(distance-a.length)/(b.length-a.length);
  return {
    x:a.x+dx*t, z:a.z+dz*t, yaw:Math.atan2(-dz,dx),
    dir: Math.abs(dx)>Math.abs(dz) ? (dx>0?'E':'W') : (dz>0?'S':'N'),
  };
}
