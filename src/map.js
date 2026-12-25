import { center, plotAt, regionById, factorySpaces, districtSpaces } from './regions.js';
import { BUILDINGS } from './data/economy.js';
import { regular } from './progress.js';
export const plots = center.plots;
export const factoryIndex = town => town.lots.findIndex(l => l?.type === 'factory');

// Parked cars are shrunk to this length, which leaves a gap between the factory's two rows.
export const PARKED_LENGTH = 8.5;
// Where a site's own parking spaces are, from the middle of its plot. One per level, beside the driveway.
export const BAYS = [12,-12,19.5];
// Share of each half of the trip that a car spends in its space at the site. The trip takes no longer.
const REST = .15;

// Sample the center of each lane once. Arc length keeps a car moving at constant
// speed through curved junctions and the semicircles at each loading bay.
const paths = new Map();
// inBay, outBay: the space where the trip ends or starts, if the car has one there.
function route(a,b,inBay,outBay) {
  const key = [a.x,a.z,b.x,b.z,inBay,outBay].join();
  if (paths.has(key)) return paths.get(key);
  const points = [];
  let length = 0;
  function point(x,z,back) {
    const prev = points.at(-1);
    if (prev) length += Math.hypot(x-prev.x,z-prev.z);
    points.push({x,z,length,back});
  }
  const from = regionById(a.region), to = regionById(b.region), sa = a.side, sb = b.side, radius = 6;
  // Corners of the road from street to street. Only trips between the factory and a district have any.
  const corners = [...from.via.toReversed(), ...to.via].map(([x,z]) => ({x,z}));
  const line = [{x:a.x,z:from.z}, ...corners, {x:b.x,z:to.z}];
  const heading = (p,q) => ({ x:Math.sign(q.x-p.x), z:Math.sign(q.z-p.z) });
  if (outBay) {
    // Back out into the driveway until the car faces the street. Nothing swings past the edge of the plot.
    const side=Math.sign(outBay), depth=Math.abs(a.z-from.z)-17, x=a.x-sa*3;
    for (const [middle,turn] of [[a.x+outBay-side*4,0],[x+side*4,1]]) for (let i=0;i<=10;i++) {
      const angle=(i/10+turn)*Math.PI/2;
      point(middle+side*4*Math.cos(angle),from.z+sa*(depth-4*Math.sin(angle)),true);
    }
  }
  else for (let i=0;i<=10;i++) {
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
  if (inBay) {
    const depth=Math.abs(b.z-to.z)-28;
    for(let i=0;i<=40;i++) {
      const t=i/40, across=t*t*(3-2*t); // an S-bend from the driveway into the space
      point(b.x+sb*3+(inBay-sb*3)*across,to.z+sb*(depth+11*(t+2*t*(1-t)*(1-2*t))));
    }
  }
  else for(let i=0;i<=10;i++) {
    const angle=i*Math.PI/20;
    point(b.x+sb*3*Math.cos(angle),to.z+sb*(Math.abs(b.z-to.z)-17+3*Math.sin(angle)));
  }
  const path = {points,length};
  paths.set(key,path);
  return path;
}

// A player with a large fleet can keep it off the map. The lists still show every car and its work.
export const HIDE_FROM = 30;
export const carsHidden = town => !!town.hideCars && town.cars.length > HIDE_FROM;

const staff = (town,i) => town.cars.filter(c => regular(c) === i);
// Later cars than the factory and districts have room for wait at a site with a free space, or else in the place of a car that is out.
function overflow(town,index) {
  const base = factorySpaces + districtSpaces*(town.districts.length-1), taken = {};
  for (const c of town.cars) taken[regular(c)] = (taken[regular(c)] || 0) + 1;
  const nth = town.cars.slice(base,index).filter(c => c.route == null).length;
  const free = town.lots.flatMap((l,i) => l && BUILDINGS[l.type].pay ? BAYS.slice(taken[i] || 0,l.level).map(bay => ({ i, bay })) : []);
  if (nth < free.length) return free[nth];
  const homes = [...Array(base).keys()].filter(i => town.cars[i].route != null).reverse();
  return { home: homes[nth-free.length] };
}

// Null for a parked car that no space is left for. It is only in the lists.
export function position(town, car, index) {
  const home = plots[factoryIndex(town)];
  const sign = home.side;
  if (car.route == null) {
    if (index >= factorySpaces + districtSpaces*(town.districts.length-1)) {
      const spot = overflow(town,index);
      if (spot.bay) {
        const {x,z,side} = plotAt(town,spot.i);
        return { x:x+spot.bay, z:z-side*17, dir:side>0?'N':'S', parked:true };
      }
      if (spot.home == null) return null;
      index = spot.home;
    }
    if (index >= factorySpaces) {
      const district = regionById(town.districts[1+Math.floor((index-factorySpaces)/districtSpaces)]);
      return { x:district.parking + (index%6-2.5)*8, z:district.z+38, dir:'N', parked:true };
    }
    return { x: home.x + (index % 6 - 2.5) * 8, z: sign * (16.5 + Math.floor(index / 6) * 10), dir: sign > 0 ? 'N' : 'S', parked: true };
  }
  const to = plotAt(town,car.route);
  // Only a site's regular cars have a space there. One that is helping with an order turns around as before.
  const bay = BAYS.slice(0,town.lots[car.route]?.level)[staff(town,car.route).indexOf(car)];
  const out = car.progress < .5, half = (car.progress * 2) % 1;
  const {points,length} = out ? route(home,to,bay) : route(to,home,undefined,bay);
  const distance = length * (!bay ? half : out ? Math.min(1,half/(1-REST)) : Math.max(0,(half-REST)/(1-REST)));
  const i = points.findIndex((p,j)=>j>0 && p.length>=distance-1e-9);
  const a=points[i-1], b=points[i], way=b.back?-1:1, dx=(b.x-a.x)*way, dz=(b.z-a.z)*way;
  const t=(distance-a.length)/(b.length-a.length);
  return {
    x:a.x+dx*way*t, z:a.z+dz*way*t, yaw:Math.atan2(-dz,dx),
    dir: Math.abs(dx)>Math.abs(dz) ? (dx>0?'E':'W') : (dz>0?'S':'N'),
  };
}
