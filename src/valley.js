// Inaho Valley. Ground, streets and a few props; the detailed farmland is drawn here later.
import { street } from './neighborhoods.js';
import { regionById } from './regions.js';

export function riceValley(scene) {
  const region=regionById('valley'), [[x0,z0,x1,z1]]=region.land;
  const {b,ball,tree,road,finish,solid,random}=street(scene,region);
  b('#a9c26a',(x0+x1)/2,-.5,(z0+z1)/2,x1-x0,1,z1-z0);
  road(0,region.z,z1-z0);
  // Paddies along both edges, inside earth banks.
  for(const z of [z0+11,z1-11]) for(let i=0;i<6;i++) {
    const x=-118+i*43+(i>2?21:0);
    b('#b89f68',x,.2,z,40,.8,19);
    b(i%2?'#8fc1a8':'#b7cf62',x,.5,z,37,.4,16);
    for(let j=-3;j<=3;j++) b(i%2?'#74ad62':'#dfd272',x+j*5,.9,z,.8,.7,14);
  }
  // Tool shed beside the open field kept for the windmill.
  const built=solid();
  b('#b98253',-45,5,366,16,10,12);
  for(const s of [-1,1]) b('#6d4a3a',-45,11.4,366+s*3.4,19,1,9,s*.45);
  b('#f1e3c4',-45,3.5,372.2,5,7,.5);
  built();
  for(let i=0;i<5;i++) ball('#e2c25c',-62+i*6,1.6,384,2.4,2,2.4,random());
  for(const [x,z] of [[-75,362],[-20,360],[-137,403],[78,354],[-77,476],[-20,474],[75,474],[137,428]]) tree(x,z,0,.9);
  finish();
}
