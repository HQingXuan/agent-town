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
  const from = regionById(a.region), to = regionById(b.region), sa = a.side, sb = b.side, radius = 6;
  // Corners of the road from street to street. Only trips between the factory and a district have any.
  const corners = [...from.via.toReversed(), ...to.via].map(([x,z]) => ({x,z}));
  const line = [{x:a.x,z:from.z}, ...corners, {x:b.x,z:to.z}];
  const heading = (p,q) => ({ x:Math.sign(q.x-p.x), z:Math.sign(q.z-p.z) });
  for (let i=0;i<=10;i++) {
    const angle = i*Math.PI/20;
    point(a.x-sa*3*Math.sin(angle),from.z+sa*(Math.abs(a.z-from.z)-17+3*Math.cos(angle)));
  }
  const dx = heading(...line).x, dx2 = heading(...line.slice(-2)).x;
  if (dx) {
    const x0=a.x-sa*3, x1=b.x+sb*3;
    for(let i=0;i<=12;i++) {
      const angle=i*Math.PI/24;
      point(x0+dx*radius*(1-Math.cos(angle)),from.z-dx*4+sa*radius*(1-Math.sin(angle)));
    }
    corners.forEach((c,i) => {
      // The two left lanes meet 4 to the left of both directions of travel.
      const p=heading(line[i],c), q=heading(c,line[i+2]);
      const x=c.x+4*(p.z+q.z), z=c.z-4*(p.x+q.x);
      for(let j=0;j<=12;j++) {
        const angle=j*Math.PI/24, back=radius*(1-Math.sin(angle)), on=radius*(1-Math.cos(angle));
        point(x-p.x*back+q.x*on,z-p.z*back+q.z*on);
      }
    });
    for(let i=0;i<=12;i++) {
      const angle=i*Math.PI/24;
      point(x1-dx2*radius*(1-Math.sin(angle)),to.z-dx2*4+sb*radius*(1-Math.cos(angle)));
    }
  }
  for(let i=0;i<=10;i++) {
    const angle=i*Math.PI/20;
    point(b.x+sb*3*Math.cos(angle),to.z+sb*(Math.abs(b.z-to.z)-17+3*Math.sin(angle)));
  }
  const path = {points,length};
  paths.set(key,path);
  return path;
}

export function position(town, car, index) {
  const home = plots[factoryIndex(town)];
  const sign = home.side;
  if (car.route == null) {
    if (index >= factorySpaces) {
      const district = regionById(town.districts[1+Math.floor((index-factorySpaces)/districtSpaces)]);
      return { x:district.parking + (index%6-2.5)*8, z:district.z+38, dir:'N', parked:true };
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
