// Akari Bay. Reclaimed ground, bridge and a few props; the neon towers are drawn here later.
import { bridgeDeck, street } from './neighborhoods.js';
import { regionById } from './regions.js';

export function neonBay(scene) {
  const region=regionById('bay'), x0=250, x1=545, z0=-385, z1=-213, cx=(x0+x1)/2, cz=(z0+z1)/2;
  const {b,tree,finish,solid}=street(scene,region);
  bridgeDeck(b,186,x0,region.z);
  // The approach across the old coastal bank.
  b('#c9c8bd',171.5,-1,region.z,29,2,40);
  b('#8d9aa6',cx,-2.2,cz,x1-x0,4,z1-z0);
  b('#c9ccd0',cx,-.5,cz,x1-x0-4,1,z1-z0-4);
  // Low sea wall with lights, open where the bridge lands.
  for(const z of [z0+2,z1-2]) b('#e3e6e8',cx,.9,z,x1-x0-4,1.8,1.6);
  b('#e3e6e8',x1-2,.9,cz,1.6,1.8,z1-z0-4);
  for(const s of [-1,1]) b('#e3e6e8',x0+2,.9,region.z+s*50,1.6,1.8,72);
  for(let x=x0+15;x<x1;x+=24) for(const z of [z0+6,z1-6]) {
    b('#30455d',x,3,z,.6,6,.6);
    b(x%48<24?'#4fe0e6':'#ff6fb5',x,6.4,z,1.4,1.2,1.4);
  }
  // Two kiosks mark the corners where towers will stand.
  for(const [x,z,c] of [[411,-345,'#4fe0e6'],[455,-258,'#ff6fb5']]) {
    const built=solid();
    b('#3b4a6b',x,8,z,20,16,16);
    for(let y=4;y<15;y+=4) b(c,x,y,z,20.4,.7,16.4);
    b('#e9edf2',x,16.4,z,21,.8,17);
    built();
  }
  for(const x of [262,314,378,446,516]) tree(x,-283,0,.72);
  for(const x of [264,313,377,414,448,512]) tree(x,-315,0,.72);
  finish();
}
