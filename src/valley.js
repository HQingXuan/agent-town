// Inaho Valley. Irrigation ditches run downhill from the paddies to the mill and farm lanes.
import * as T from '../vendor/three/three.module.min.js';
import { batch, sign } from './district.js';
import { street } from './neighborhoods.js';
import { regionById } from './regions.js';

const pair=[-1,1], cream='#fff3ce', white='#fffdef', wood='#844831', dark='#53342c', tile='#354e5c';
const red='#cf4127', gold='#ffb530', teal='#28796c', water='#43b0b5', path='#e0c28b';

// Tapered plaster tower, timber gallery, shutters and a tiled cap. The radial panels
// lean in towards the axle. The sails form one separate batch rotating around it.
function windmill(scene,{b,beam,solid},x,z) {
  const built=solid();
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6, dx=Math.cos(a), dz=Math.sin(a);
    function panel(c,r,y,w,h,d,lean=0,offset=0) {
      b(c,x+r*dx-offset*dz,y,z+r*dz+offset*dx,d,h,w,0,-a,lean);
    }
    function course(c,r1,r2,y1,y2,d) {
      const h=y2-y1;
      panel(c,(r1+r2)/2,(y1+y2)/2,r1*.54+d*.31,Math.hypot(h,r1-r2),d,Math.atan2(r1-r2,h));
    }
    course('#96765b',12,11.4,0,4,1.1);
    course('#f5dca6',11.4,10,4,13,1);
    course(cream,10,7.3,13,37,1);
    panel(dark,10,13,6.2,1.5,2);
    panel(wood,12,13.6,8.3,.9,6);
    panel(dark,14.8,17,8.3,.65,.67);
    panel(cream,14.8,15.8,8.3,.38,.44);
    for(const side of pair) panel(wood,14.8,15.6,.51,3.9,.55,0,side*2);
    panel(wood,12.9,11.1,1,6,.88,-.75);
    if(i%2) {
      for(const y of [21,30]) {
        const r=10.65-(y-13)*.112;
        panel(dark,r,y,3.5,4.9,.56,.112);
        panel('#68b4b3',r+.26,y,2.6,3.8,.37,.112);
        panel(white,r+.54,y,.28,4,.3,.112);
        panel(white,r+.54,y,2.8,.29,.3);
        panel(wood,r+.65,y-2.5,4.3,.48,1.4);
        for(const s of pair) panel(teal,r+.18,y,1,4.8,.6,.112,s*2.2);
      }
      if(i===3 || i===9) {
        panel(dark,12.1,4.5,6,9,1.2);
        for(const s of pair) panel(teal,12.8,4,2.39,7.7,.36,0,s*1.27);
        panel(wood,13.4,9.2,8,.7,3);
        panel(cream,13.1,5,4.6,.36,.3);
      } else {
        panel(wood,11.65,6.5,4,4.8,.9,.15);
        panel('#94cccc',12.14,6.5,3,3.6,.24,.15);
        panel(cream,12.32,6.5,.42,4,.22,.15);
      }
    }
    panel(dark,8,36.8,5.1,1.8,3.4);
    course(red,9.5,6.6,37.6,42,1);
    course('#b73924',6.6,3.6,42,44.5,.96);
    course(red,3.6,.8,44.5,46.7,.96);
  }
  b(dark,x,47,z,1.1,4,1.1);
  b(gold,x,49,z,2,2,2);
  b(wood,x,35,z+10,3.2,3.2,12);
  // Tail fan and ladder on the back of the cap.
  beam(wood,x,40,z-6,x,37,z-19,1.1);
  for(const s of pair) {
    beam(dark,x+s*5,37,z-6,x,37,z-16,.58);
    beam(wood,x+s*1.6,37,z-8,x+s*1.6,14,z-13,.55);
  }
  for(let i=0;i<12;i++) b(wood,x,36-i*1.9,z-8.3-i*.41,3.3,.43,.5);
  b(teal,x,37,z-19,.62,5,6);
  b(cream,x,37,z-21.5,.8,5,1);
  built();

  const rotor=new T.Group(), {box,finish}=batch(rotor);
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2;
    function vane(c,r,t,w,h,d) {
      box(c,r*Math.cos(a)-t*Math.sin(a),r*Math.sin(a)+t*Math.cos(a),0,w,h,d,0,0,a);
    }
    vane(dark,14,0,28.5,1.25,1.25);
    vane(wood,18.5,5.8,19.6,.67,.72);
    vane(cream,18.5,2.9,18.9,5.6,.38);
    vane(red,26.5,2.9,2.6,5.65,.48);
    for(let j=0;j<=6;j++) vane(wood,9+j*3.15,2.9,.42,6.6,.82);
    vane(gold,6,0,1.2,1.62,1.62);
    if(i<2) box(dark,0,0,.6,5.6,5.6,2,0,0,a/2);
  }
  box(red,0,0,1.8,4.5,4.5,1.2,0,0,.785);
  box(gold,0,0,2.6,2.5,2.5,1.2);
  finish();
  rotor.position.set(x,35,z+16);
  rotor.rotation.z=.53;
  scene.add(rotor);
  // The eye must clear the whole swept disc, even between frames.
  scene.userData.solids.push(new T.Box3(new T.Vector3(x-30,5,z+15),new T.Vector3(x+30,65,z+20)));
  return dt=>{rotor.rotation.z-=dt*.19;};
}

// A timber home with a deep veranda, and a red storehouse with braced sliding doors.
function farmBuilding({b,ball,beam,solid},x,z,barn) {
  const built=solid(), w=barn?18:26, h=barn?13:10, slope=barn?.59:.43;
  const roof=barn?'#36605e':tile, trim=barn?cream:wood;
  b('#897965',x,.75,z,w+1,1.5,16);
  b(barn?'#ae3925':'#ffe0a4',x,h/2+.6,z,w,h,15);
  for(let i=0;i<8;i++) b(barn?red:cream,x,h+.5+i*slope,z,w,.8,15-i*1.8);
  for(const s of pair) {
    const a=s*Math.atan(slope), len=10*Math.hypot(1,slope);
    b(roof,x,h+3*slope+.7,z+s*5,w+4,1.27,len,a);
    for(let i=-w/2-1;i<=w/2+1;i+=1.8)
      b(barn?'#588282':'#526774',x+i,h+3*slope+1.42,z+s*5,.37,.41,len,a);
    b(dark,x,h-2*slope,z+s*9.9,w+4,.7,.69);
    b(trim,x+s*w/2,h,z,.62,.67,15);
    b(trim,x+s*w/2,h+1.7*slope,z,.5,3.9*slope,.67);
    for(const t of pair) {
      b(trim,x+s*w/2,h/2,z+t*7.4,.87,h,.86);
      b(dark,x+s*w/2,6,z+t*3.5,.52,4.5,5.1);
      b('#85b5b7',x+s*(w/2+.3),6,z+t*3.5,.25,3.5,4.25);
      b(trim,x+s*(w/2+.5),6,z+t*3.5,.33,3.84,.39);
    }
    const f=z+s*7.65;
    if(barn) {
      for(let i=-8;i<=8;i+=2) b(red,x+i,6.8,f,1.67,12,.55);
      b(dark,x,5.3,f+s*.4,12,10,.65);
      for(const t of pair) {
        b('#c73b24',x+t*2.75,5,f+s*.81,5.25,9,.46);
        b(cream,x+t*5.3,5,f+s*1.15,.63,9,.55);
        beam(cream,x,1,f+s*1.2,x+t*5.3,9,f+s*1.2,.61);
        beam(cream,x,9,f+s*1.2,x+t*5.3,1,f+s*1.2,.61);
      }
      b(cream,x,9.87,f+s,13,.74,.8);
      b(tile,x,12,f+s*.31,5,2.7,.72);
      for(let i=-1;i<=1;i++) b(cream,x+i*1.4,12,f+s*.8,.35,2.7,.25);
    } else {
      b(wood,x,1.4,f+s*1.4,w+1,.84,4);
      b(dark,x,5.2,f,w-1,7.6,.6);
      for(let i=-3;i<=3;i++) {
        b(i===0?teal:'#ffc571',x+i*3.5,5.1,f+s*.39,3.06,6.5,.28);
        b(wood,x+i*3.5,5.1,f+s*.58,.24,6.5,.2);
      }
      for(const y of [3.3,6.6,8.6]) b(wood,x,y,f+s*.6,w,.32,.24);
      for(const t of pair) {
        b(wood,x+t*10.6,5,f+s*2.3,.67,9,.67);
        ball('#e95629',x+t*7,7,f+s*2.1,1.09,1.54,1.09);
      }
      for(let i=0;i<3;i++) b('#b4a588',x,1.23-i*.4,f+s*(3.8+i),8,.69,1.2);
    }
  }
  b(roof,x,h+8*slope+1.4,z,w+5,1.27,1.7);
  b(barn?cream:'#788891',x,h+8*slope+2,z,w+5,.36,1.4);
  built();
}

// A single translucent batch for both glasshouses. The crop beds, frames and
// roof highlights belong to the ordinary opaque scenery batch.
function glasshouses(scene,{b,ball,solid},x,z) {
  const glass=new T.MeshStandardMaterial({transparent:true,opacity:.39,depthWrite:false,roughness:.24});
  const {box:pane,finish}=batch(scene,false,glass);
  const frame='#edf6eb';
  for(const cx of [x-12,x+12]) {
    const built=solid();
    b('#977052',cx,.33,z,19,.66,22);
    for(let i=-2;i<=2;i++) {
      const a=cx+i*3.55;
      b('#d1b487',a,.73,z,2.8,.7,20);
      for(let j=-4;j<=4;j++) {
        ball(i%2?'#51964b':'#85bb37',a,2,z+j*2,1.5,1.65,1.61,.5,j);
        if(i%2) ball(red,a+.5,3,z+j*2,.7,.7,.7);
      }
    }
    for(const s of pair) {
      pane('#a4e4ec',cx+s*9,4,z,.12,8,22);
      pane('#a4e4ec',cx+s*4.5,10.25,z,10,.14,22,0,0,-s*.464);
      pane('#a4e4ec',cx,4,z+s*11,18,8,.12);
      b(frame,cx+s*9,8,z,.55,.56,22);
      b(frame,cx+s*9,3,z,.41,.42,22);
      for(let j=0;j<=5;j++) {
        b(frame,cx+s*9,4,z-11+j*4.4,.49,8,.48);
        b(frame,cx+s*4.5,10.25,z-11+j*4.4,10.5,.48,.48,0,0,-s*.464);
      }
      b(frame,cx,8,z+s*11,18,.58,.49);
      for(const t of pair) b(frame,cx+t*2.6,5.4,z+s*11,.47,10.8,.48);
      b(teal,cx,1.2,z+s*11,5.3,2,.4);
    }
    b(frame,cx,12.5,z,.72,.69,23);
    built();
  }
  finish();
}

function produceStand(scene,{b,ball,solid},x,z) {
  const built=solid();
  b(wood,x,1.5,z,17,3,8);
  b(dark,x,5,z-3.9,17,10,.66);
  for(const s of pair) b(wood,x+s*8,4.8,z+3.9,.7,9.6,.7);
  for(let i=-4;i<=4;i++) {
    const c=i%2?cream:'#e04f26';
    b(c,x+i*2,10,z,2,.68,12,.19);
    b(c,x+i*2,8.32,z+5.83,2,1.58,.52);
  }
  for(let i=-2;i<=2;i++) {
    b('#dca359',x+i*3.2,3.4,z+2,3,1.1,4,.19);
    for(const a of pair) for(const t of pair)
      ball([red,gold,'#92c34a'][Math.abs(i)],x+i*3.2+a*.7,4.2,z+2+t*.85,.86,.84,.88);
  }
  b(teal,x,11.75,z+1,14,3.76,.64);
  sign(scene,'稲穂直売所',teal,x,11.75,z+1.36,13.8,3.62);
  built();
}

// Short red tractor parked beside the mill. Box treads around a pair of large rear wheels.
function tractor({b,ball,solid},x,z) {
  const built=solid();
  for(const s of pair) {
    for(const [dx,r] of [[-3.5,3.3],[4.3,2.1]]) {
      const a=x+dx, f=z+s*3.7;
      for(let i=0;i<6;i++) b('#283339',a,r,f,1.67*r,r,1.9,0,0,i*Math.PI/6);
      for(let i=0;i<10;i++) b('#384049',a+r*.9*Math.cos(i*.628),r+r*.9*Math.sin(i*.628),f,.65,r*.42,2.15,0,0,i*.628);
      b(cream,a,r,f+s,r*1.15,r*1.15,.37,0,0,.78);
      ball(red,a,r,f+s*1.27,r*.58,r*.58,.48);
    }
    b(red,x-3.6,7,z+s*3.36,6.3,.66,2.78);
    b(tile,x-5.1,8,z+s*2.6,.49,5.15,.49);
    b(cream,x+6.1,5.7,z+s*1.83,.49,1,1.15);
  }
  b(tile,x,3,z,12,2,5.9);
  b(red,x+3,5.3,z,6,3.6,5.5);
  b(dark,x+6.16,4.6,z,.48,2.6,3);
  for(let i=-1;i<=1;i++) b('#abb6b9',x+6.47,4.6,z+i,.27,2.3,.34);
  b(tile,x+3.1,9,z-1.5,.71,5,.67);
  b(tile,x-3.5,5.7,z,3,1,3);
  b(tile,x-5,7,z,.75,3.43,3.4,0,0,.18);
  b(tile,x-.75,6.4,z,.55,2.8,.52,0,0,-.33);
  b(dark,x-1,7.75,z,1.1,.44,2.8);
  b(cream,x-3,10.7,z,6.7,.63,6.9);
  ball(gold,x-5,11.4,z+2,.65,.8,.65);
  built();
}

function fieldShrine({b,ball,beam,solid},x,z) {
  const built=solid();
  b('#ada994',x,1,z,13,2,11);
  b(wood,x,5,z,8,7,7);
  for(const s of pair) {
    b(red,x+3.6*s,5,z+3.8,.83,7,.82);
    b(tile,x+3*s,9.65,z,7.2,1.4,10,0,0,-.44*s);
    b(dark,x+3*s,8.7,z,7,.7,9,0,0,-.44*s);
    b(gold,x+s*2.7,10.1,z+4.8,.6,.6,.61);
  }
  b(tile,x,11.4,z,1.4,1.1,12);
  b(dark,x,4.5,z+3.67,4.6,5,.55);
  b(gold,x,6,z+4.2,.43,3.7,.45);
  for(let i=0;i<7;i++) b('#d6cdb1',x,.49,z+6+i*1.7,6,.83,1.56);
  for(const s of pair) {
    b(red,x+s*4.6,5.5,z+13,1.15,11,1.3,0,0,-s*.06);
    b(tile,x+s*4.85,1.4,z+13,1.63,2.84,1.66);
    beam(tile,x+s*5,11.5,z+13,x+s*7.4,12.2,z+13,.91);
    b(wood,x+s*3,3,z+5,.49,6,.49);
    ball('#ffbe3e',x+s*3,6,z+5,1,1.5,1);
  }
  b(red,x,8.3,z+13,13,.92,1.1);
  b(red,x,10.8,z+13,14,.92,1.43);
  b(tile,x,11.5,z+13,11,.89,1.8);
  b(gold,x,9.6,z+13.79,1.66,2.6,.44);
  built();
}

export function riceValley(scene) {
  const region=regionById('valley'), [[x0,z0,x1,z1]]=region.land, {x:X,z:Z,parking}=region;
  const kit=street(scene,region), {b,ball,tree,beam,road,finish,solid,random}=kit;
  b('#a5be69',X,-.5,Z,x1-x0,1,z1-z0);
  road(X,Z,z1-z0);
  const mill=region.plots[4].x;
  const turn=windmill(scene,kit,mill,Z-50);

  function lane(x,z,w,d) {
    b(path,x,.05,z,w,.16,d);
    for(let i=0;i<w*d/40;i++) b('#c2a570',x+(random()-.5)*(w-1),.15,z+(random()-.5)*(d-1),.8,.06,.44,0,random()*3);
  }
  function glints(x,y,z,w,d) {
    for(let i=0;i<w*d/16;i++) b(i%3?'#a6e4ce':'#e5f6ca',x+(random()-.5)*(w-2),y,z+(random()-.5)*(d-1),.5+random()*1.5,.08,.28);
  }
  function channel(x,z,w,d) {
    const across=w>d;
    b('#947e54',x,.18,z,w,.42,d);
    b(water,x,.4,z,w-(across?0:1.9),.18,d-(across?1.9:0));
    for(const s of pair) b('#bdb08b',x+(across?0:s*(w-1)/2),.54,z+(across?s*(d-1)/2:0),across?w:.94,.6,across?.94:d);
    glints(x,.54,z,w-2,d-2);
  }
  function bridge(x,z) {
    for(let i=-5;i<=5;i++) {
      const y=1.79-i*i*.054;
      b(i%2?'#ad6335':'#c88647',x+i*1.16,y,z,1.14,.65,6.7,0,0,-i*.08);
      for(const s of pair) {
        b(dark,x+i*1.16,y+2.7,z+s*3.25,1.24,.47,.55,0,0,-i*.08);
        if(i%2) b(red,x+i*1.16,y+1.5,z+s*3.25,.6,3.57,.62);
      }
    }
  }
  // Flooded shelves with a grassy lip, stone toes and lines of ripening grain.
  function paddy(x,z,w,d,h,ripe) {
    const top=ripe?'#ffcf45':'#a8d744', straw=ripe?'#d79220':'#699937';
    b('#a67b4c',x,h/2,z,w,h,d);
    b('#94ac46',x,h,z,w,.62,d);
    b(ripe?'#70b8a3':'#60b5b0',x,h+.34,z,w-2,.16,d-2);
    for(const s of pair) {
      b('#d7b461',x,h+.42,z+s*(d/2-.6),w,.56,1.2);
      for(let i=2;i<w-1;i+=4) ball(i%3?'#a48c64':'#837452',x+i-w/2,h*.38,z+s*(d/2-.2),2.47,h*.58,.86,0,random()*.4);
    }
    for(let i=3;i<w-2;i+=2.95) {
      const a=x+i-w/2, len=d-5-random();
      const k=ripe?1:.72;
      b(straw,a,h+.46+.7*k,z,1.3*k,1.4*k,len);
      b(top,a+.14,h+.46+1.39*k,z,1.68*k,.72*k,len+.19,0,0,-.22);
      for(let j=-len/2+.6;j<len/2;j+=1.88) {
        const color=ripe?(random()<.5?'#ffdf68':'#ffbf31'):'#bfde54';
        ball(color,a+random()*.5,h+.48+1.84*k,z+j,k,.42+random()*.58,1.3,random(),.25,-.48);
        b(top,a-.46,h+.45+1.27*k,z+j,.34,2.35*k,.51,.24,0,.32);
      }
    }
    glints(x,h+.47,z,w-3,d-3);
  }
  const ditch=(region.plots[3].x+mill)/2, east=(region.plots[1].x+region.plots[2].x)/2;
  channel(ditch,Z-41,9,52); channel(ditch,Z+52,9,74);
  channel(east,Z-43,8,56); channel(east,Z+52,9,74);
  channel(mill,Z-67,66,6); channel(43,Z+55,61,6);
  // Timber sluice gates at the culverts under the roads.
  for(const [x,z] of [[ditch,Z-16],[ditch,Z+16],[east,Z-16],[east,Z+16],[ditch,z1-2],[east,z1-2]]) {
    b(tile,x,.78,z,7,1.35,1);
    for(const s of pair) b(wood,x+3.26*s,1.62,z,.62,3.24,.92);
    b(wood,x,2.8,z,8.4,.56,.85);
    b('#837f6b',x,2.39,z,.39,3.4,.38);
    b(red,x,4,z,2.6,.37,.52);
  }
  lane(-47,Z-26,62,6); lane(mill-8,Z-25,38,21);
  lane(-26,Z-27,27,25);
  lane(43,Z+51,60,5); lane(44,Z+71,56,25);
  bridge(ditch+1.5,Z-26); bridge(east,Z+51);
  // Short, offset banks step down towards the village.
  paddy(-107,z0+7,58,11,6,true); paddy(-112,z0+19,51,12,3,false);
  paddy(-54,z0+9,45,15,4,false); paddy(-22,z0+9,18,13,2,true);
  paddy(109,z0+8,55,12,6,false); paddy(113,z0+21,50,13,3,true);
  paddy(-112,z1-20,51,15,3.4,true); paddy(-106,z1-7,54,10,1.6,false);
  paddy(-54,z1-14,36,19,2.3,true); paddy(-24,z1-13,20,17,1.3,false);
  paddy(109,z1-11,52,17,2,true);
  farmBuilding(kit,parking-14,z1-16,false);
  farmBuilding(kit,parking+15,z1-17,true);
  glasshouses(scene,kit,region.plots[1].x,z0+14);
  produceStand(scene,kit,mill+20,Z-21);
  fieldShrine(kit,east,z0+9);
  tractor(kit,mill-14,Z-21);

  // Bound sheaves hang over bamboo rails in pairs.
  function rack(x,z,n) {
    const w=n*2.34;
    b(dark,x,5.2,z,w+1.5,.56,.54);
    for(const s of pair) {
      for(const t of pair) beam(wood,x+s*w/2,0,z+t*1.9,x+s*w/2,5.8,z-t*.19,.42);
      for(let i=0;i<n;i++) {
        const a=x+(i-(n-1)/2)*2.34;
        b(i%2?'#ecac34':'#ffc75c',a,3.4,z+s*.91,2.04,4.4,1,s*.32);
        b('#fce189',a,5.29,z+s*.34,1.54,1.31,1,s*.32);
        b(wood,a,4.7,z+s*.52,1.99,.28,1.2,s*.32);
      }
    }
  }
  rack(-63,Z-36,7); rack(-65,Z-43,5);
  rack(101,z1-24,10); rack(125,z1-24,6);

  function fence(x,z,n,vertical=false) {
    const w=n*4;
    for(let i=0;i<=n;i++) {
      const a=i*4-w/2;
      b(wood,x+(vertical?0:a),1.62,z+(vertical?a:0),.69,3.25,.69);
    }
    for(const y of [1.1,2.6]) b('#c28a4a',x,y,z,vertical?.48:w,.49,vertical?w:.48);
  }
  fence(-62,Z-15,5);
  fence(-72,Z+39,9,true); fence(72,Z-37,9,true);
  fence(84,Z+37,9,true); fence(16,Z+33,8,true);
  fence(-19,Z+41,10,true); fence(30,z0+27,3); fence(57,z0+27,3);
  fence(-111,z0+27,11); fence(-109,z1-29,10);
  fence(113,z0+29,10); fence(111,z1-2,11);

  function crate(x,y,z,c) {
    b('#ad6334',x,y+1.45,z,4,2.86,3.6);
    for(const h of [.61,2.42]) b('#edb86a',x,y+h,z,4.46,.56,3.99);
    for(const s of pair) for(const t of pair) ball(c,x+s*.88,y+2.89,z+t*.81,1.02,.85,.95);
  }
  crate(-36,0,Z-18,red); crate(-36,0,Z-22,gold); crate(-36,3,Z-22,'#96be38');
  crate(65,0,z1-5,gold); crate(69.5,0,z1-5,red); crate(65,3,z1-5,gold);
  for(const [x,z] of [[-26,Z-42],[49,z1-4]]) {
    for(let i=0;i<3;i++) {
      const a=x+(i-1)*3.75, y=i===1?5.63:2;
      b('#e4ad42',a,y,z,7.18,3.86,5.5);
      for(const s of pair) b('#ffdf84',a+s*2.22,y,z,.51,4,5.65);
    }
  }
  // Fruit hangs at the edge of each crown, below the leaves.
  function persimmon(x,z,k) {
    b(wood,x,4*k,z,k,8*k,k);
    for(let j=0;j<7;j++) {
      const a=j*2.4, r=(j?3.7:0)*k, dx=Math.cos(a), dz=Math.sin(a), y=(j?7+random()*3:11)*k;
      const u=x+dx*r, v=z+dz*r;
      if(j) beam(wood,x,4*k,z,u,y,v,k*.58);
      ball(['#588140','#96aa39','#bcc047'][j%3],u,y,v,4*k,3.6*k,4*k,random(),a);
      for(const s of pair) {
        const px=u+(2.41*dx+s*1.41*dz)*k,pz=v+(2.41*dz-s*1.41*dx)*k;
        ball(j%2?'#ff6916':'#ff9923',px,y-1.41*k,pz,1.29*k,1.27*k,1.29*k);
      }
    }
  }
  for(const [x,z,k] of [[-67,360,1.07],[-21,359,1.1],[-16,374,.6],[-136.8,393,.51],
    [-15.7,441,.54],[-15.7,463,.55],[15.7,372,.54],[15.7,393,.54],[17,484,.7],
    [137.7,365,.4],[137.7,393,.4],[137.7,455,.4],[-135,342,.65],[132,483,.64]]) persimmon(x,z,k);
  for(const [x,z,k] of [[-75,340,1.2],[-62,353,.64],[-16,354,.57],[-136.7,374,.47],[-85,346,.71],
    [-137.7,459,.4],[-84,482,.58],[-15.7,476,.55],[-15.7,452,.54],[16,448,.56],[16,466,.53],
    [17,341,.76],[71,333,.82],[85,341,.8],[137.7,379,.4],[137.7,441,.4],[137.5,496,.43]])
    tree(x,z,0,k,true);
  // Low hedgerows and flowers pick up the green of the fields across the lane.
  function verge(x,z,n,vertical=false) {
    for(let i=0;i<n;i++) {
      const a=x+(vertical?0:i*2.1), f=z+(vertical?i*2.1:0), h=1+random()*1.4;
      ball(i%3?'#649647':'#87ad41',a,.86,f,1.8,h,1.6,.16,i);
      if(i%3!==1) ball(i%2?'#ffad22':'#fff2af',a+.2,h+.53,f+.53,.68,.54,.68);
    }
  }
  verge(-138,z0+24,10,true); verge(-137,Z+18,8,true);
  verge(-137,Z+49,13,true); verge(-136,z1-4,10);
  verge(-85,z1-5,3); verge(-69,z1-2,9); verge(-32,z1-2,8);
  verge(-16,Z+17,7,true); verge(-16,Z-28,6,true);
  verge(16,Z+17,6,true); verge(15,Z-56,9,true);
  verge(18,z1-3,5); verge(38,z1-2,2);
  verge(138,Z-55,14,true); verge(138,Z+17,16,true);
  verge(16,z0+3,6); verge(68,z0+5,8,true);
  verge(-68,z0+18,9); verge(-33,z0+18,6);
  finish();
  return turn;
}
