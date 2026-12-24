// Nagisa Island. Ground, sea bridge and a few props; the detailed seaside is drawn here later.
import { seaBridge, street } from './neighborhoods.js';
import { regionById } from './regions.js';

export function beachIsland(scene) {
  const region=regionById('island'), z0=-190, z1=22, x0=640, x1=930, [cx,cz]=[(x0+x1)/2,(z0+z1)/2];
  const {b,ball,tree,road,finish,random}=street(scene,region);
  seaBridge(scene,468,674.5,484,648);
  b('#efd9a0',cx,-2,cz,x1-x0,4,z1-z0);
  b('#a5c878',cx+6,-.45,-80,x1-x0-34,1,136);
  road(665,-44.75,89);
  // Sand and rocks slope into the sea, also around the railway tunnel south of the beach.
  ball('#efcf91',765,-4,103,106,6,86);
  for(let i=0;i<64;i++) {
    const t=i/64*2*(x1-x0+z1-z0), w=x1-x0, d=z1-z0;
    const [x,z]=t<w?[x0+t,z0]:t<w+d?[x1,z0+t-w]:t<2*w+d?[x1-(t-w-d),z1]:[x0,z1-(t-2*w-d)];
    if(x<680 && z>-14) continue;
    ball(i%7===3?'#a6aaa5':'#efcf91',x,-2,z,14+random()*8,2.6+(i%7===3?2:0),12+random()*7,0,i);
  }
  // Woods on the tunnel hill.
  for(let i=0;i<34;i++) {
    const a=i*2.4, r=.25+(i%9)*.07, w=9+random()*5;
    ball(['#397f67','#68aa62','#97c966','#488e72'][i%4],765+Math.cos(a)*r*87,57*Math.sqrt(1-r*r)*.8,103+Math.sin(a)*r*67,w,w*1.1,w,0,a);
  }
  // Beach umbrellas.
  for(let i=0;i<9;i++) {
    const x=690+i*27, z=-172+i%3*5;
    b('#f4ecda',x,2.5,z,.5,5,.5);
    for(let j=0;j<3;j++) b(['#e04932','#fff3d9','#3688a6'][(i+j)%3],x,5+j*.6,z,9-3*j,.7,9-3*j);
    b(['#3688a6','#ffc449','#e04932'][i%3],x+6,.3,z+1,3,.5,6);
  }
  for(const [x,z] of [[690,-134],[742,-142],[803,-125],[824,-120],[848,-124],[912,-133],[752,-26],[807,-30],[862,-55],[646,-70],[646,-110],[650,-30]]) tree(x,z,0,.95);
  finish();
}
