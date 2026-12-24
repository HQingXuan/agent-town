// Yukimori Onsen. Ground, streets and a few props; the detailed village is drawn here later.
import { street } from './neighborhoods.js';
import { regionById } from './regions.js';

export function onsenVillage(scene) {
  const region=regionById('onsen'), [[x0,z0,x1,z1]]=region.land;
  const {b,ball,tree,road,finish,solid,random}=street(scene,region);
  b('#e9eff2',(x0+x1)/2,-.5,(z0+z1)/2,x1-x0,1,z1-z0);
  road(0,region.z+3.5,153);
  // Snow banks soften the edge of the clearing.
  for(let i=0;i<70;i++) {
    const t=i/70*2*(x1-x0+z1-z0), w=x1-x0, d=z1-z0;
    const [x,z]=t<w?[x0+t,z0]:t<w+d?[x1,z0+t-w]:t<2*w+d?[x1-(t-w-d),z1]:[x0,z1-(t-2*w-d)];
    if(Math.abs(x)<22) continue;
    ball(i%3?'#f6fafb':'#dde8ee',x,0,z,9+random()*5,3+random()*3,8+random()*4,0,i);
  }
  for(const [x,z] of [[-150,-610],[-148,-575],[-79,-628],[-12,-625],[78,-632],[137,-628],[-150,-525],[-75,-492],[88,-500],[116,-497],[137,-520]]) {
    tree(x,z,0,1.2);
    ball('#ffffff',x,17,z,5,2.4,5);
  }
  // Steaming outdoor bath.
  const built=solid();
  b('#8b8f92',108,.6,-523,40,1.4,26);
  b('#6fc3c8',108,1.2,-523,34,.4,20);
  for(let i=0;i<14;i++) ball('#9a9c9c',108+20*Math.cos(i*.45),1,-523+13*Math.sin(i*.45),3,2.4,3,0,i);
  built();
  finish();
}
