// Yukimori Onsen. The hot stream comes down from the icefall behind the inn.
import * as T from '../vendor/three/three.module.min.js';
import { batch, sign } from './district.js';
import { street } from './neighborhoods.js';
import { rng } from './race.js';
import { regionById } from './regions.js';

const pair=[-1,1], snow='#e4f0ff', frost='#b1cce4', ice='#a1d9eb', slate='#45516a';
const wood='#934827', cedar='#65332c', dark='#412d34', red='#ce3320', gold='#ffb13d';
const rocks=['#627184','#84919d','#505f70','#76828d'];

// Ploughed fields give way to patchy snow and then drifts under the trees.
// This ground belongs to the landscape, including before purchase.
export function snowCountry({box,ball}) {
  const [[west,north,east,south]]=regionById('onsen').land, random=rng(184);
  box('#c5d9eb',(west+east)/2,-.55,(north+south)/2-21,east-west,1.08,south-north+42);
  for(const s of pair) {
    for(let i=0;i<62;i++) {
      const x=s*(23+random()*103), t=random()**1.7;
      const z=south+1+t*58, w=Math.min(2.8+(1-t)*random()*15,Math.abs(x)-11,140-Math.abs(x));
      ball(i%3?snow:frost,x,.07,z,w,.51+(1-t)*1.05,w*(.5+random()*.43),0,i);
      if(i%6===0) {
        const h=1.7+random()*2.8;
        ball('#51837a',x,h*.39,z,h,h,h,0,i);
        ball(frost,x,h*1.17,z,h*.91,h*.52,h*.91,0,i);
      }
    }
    for(let j=0;j<28;j++) {
      const z=south+6+j*2.15, r=(1-j/31)*(2+random()*4);
      ball(j%3?snow:frost,s*(8.7+r),.1,z,r,Math.max(.68,r*.48),3+random()*5);
    }
    for(let i=0;i<54;i++) {
      const z=south-25-random()*179, w=6+random()*(s<0?14:9);
      const x=s<0?west-w-random()*36:east+w+random()*7;
      const h=4+random()*(s<0?21:11);
      ball(rocks[i%4],x,-2,z,w,h,w*.83,0,i);
      if(i%4) ball(i%3?snow:frost,x,h*.45,z,w*.95,h*.64,w*.77,0,i);
      if(i%2) ball(i%3?'#4f907f':'#87afa1',x+s*w*.93,h*.22,z+6,w*.94,h*.83,w);
    }
  }
  for(const x of [west,east+3]) {
    for(let j=0;j<18;j++) ball(j%3?frost:snow,x,-.75,south-12-j*11,9,2.5,10);
  }
  for(let i=0;i<78;i++) {
    const x=west+random()*(east-west), z=north-53-random()*30, h=9+random()*25;
    ball(rocks[i%4],x,-4,z,29,h,24,0,i);
    ball(i%3?frost:snow,x,h*.31,z,28,h*.67,23,0,i);
  }
  for(let i=0;i<44;i++) ball(i%3?snow:frost,west+random()*(east-west),-1,north-30,26,2+random()*2,24,0,i);
}

// One draw for all the tiers of the firs and the little icicles under the eaves.
function cones(scene) {
  const shapes=[], matrix=new T.Matrix4();
  return {
    cone(c,x,y,z,r,h) {
      matrix.makeScale(r,h,Math.sign(h)*r);
      shapes.push([matrix.setPosition(x,y+h/2,z).clone(),new T.Color(c)]);
    },
    flush() {
      const mesh=new T.InstancedMesh(new T.ConeGeometry(1,1,8),new T.MeshLambertMaterial({flatShading:true}),shapes.length);
      shapes.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
      mesh.castShadow=mesh.receiveShadow=true;
      scene.add(mesh);
    }
  };
}

// Soft camera-facing wisps share one feathered texture and fade before each new rise.
function steam(scene,sources) {
  const random=rng(201), size=48, data=new Uint8Array(size*size*4).fill(255);
  for(let i=0;i<size*size;i++) {
    const r=Math.hypot(i%size+.5-size/2,Math.floor(i/size)+.5-size/2)*2/size;
    data[i*4+3]=255*Math.max(0,1-r*r)**3;
  }
  const map=new T.DataTexture(data,size,size);
  map.magFilter=T.LinearFilter; map.needsUpdate=true;
  const geometry=new T.BufferGeometry(), count=sources.length;
  const pos=new T.BufferAttribute(new Float32Array(count*3),3);
  const tint=new T.BufferAttribute(new Float32Array(count*4).fill(1),4);
  geometry.setAttribute('position',pos); geometry.setAttribute('color',tint);
  const mist=new T.Points(geometry,new T.PointsMaterial({map,size:32,vertexColors:true,transparent:true,depthWrite:false}));
  scene.add(mist);
  const phases=sources.map(()=>random());
  function drift(dt) {
    sources.forEach(([x,y,z,height],i)=>{
      const t=phases[i]=(phases[i]+dt*(.087+.012*(i%5)))%1;
      pos.setXYZ(i,x+t*(1.6+Math.sin(i+5*t)),y+t*height,z+Math.cos(i+t*4)*.77);
      tint.setW(i,.43*Math.sin(t*Math.PI));
    });
    pos.needsUpdate=tint.needsUpdate=true;
  }
  drift(0);
  return drift;
}

export function onsenVillage(scene) {
  const region=regionById('onsen'), [[west,north,east,south]]=region.land;
  const {b,ball,road,finish,solid,beam,random}=street(scene,region);
  const {cone,flush}=cones(scene), sources=[], powder=rng(91);
  const warm=batch(scene,false,new T.MeshBasicMaterial());
  function path(x,z,w,d) {
    b('#aaa7a5',x,.05,z,w,.13,d);
    const along=w>d;
    for(let i=3;i<Math.max(w,d);i+=4.78) {
      b('#8a8f96',along?x-w/2+i:x,.127,along?z:z-d/2+i,along?.14:w,.026,along?d:.14);
    }
  }
  road(region.x,region.z+3.5,south-north-7);
  function pine(x,z,k=1,y=0) {
    b(cedar,x,y+4*k,z,1.55*k,8*k,1.55*k);
    for(let j=0;j<3;j++) {
      const r=(6.6-j*1.35)*k, h=(11-j)*k;
      cone(j?'#27645b':'#205654',x,y+(3+j*4.7)*k,z,r,h);
      cone(j===0?frost:snow,x,y+(4.6+j*4.7)*k,z,r*.91,h*.94);
      for(let i=0;i<3;i++) {
        const a=x+2.1*i+j;
        ball(j?snow:frost,x+r*.61*Math.cos(a),y+(4.8+j*4.7)*k,z+r*.61*Math.sin(a),r*.39,r*.21,r*.39,0,a);
      }
    }
    ball(frost,x,y+.14,z,5*k,1.4*k,4*k);
  }
  function lantern(x,y,z,k=1) {
    warm.ball('#ff592d',x,y,z,1.22*k,1.62*k,1.22*k);
    for(const s of pair) b(dark,x,y+s*1.36*k,z,1.45*k,.41*k,1.45*k);
    warm.box('#ffbb50',x,y,z+.97*k,.5*k,1.55*k,.28*k);
  }
  function stoneLamp(x,y,z) {
    b(slate,x,y+1.7,z,1.34,3.4,1.34);
    b(slate,x,y+3.4,z,2.8,.67,2.8);
    warm.box('#ffcb60',x,y+4.55,z,1.85,2,1.85);
    b(dark,x,y+5.7,z,3,.44,3);
    ball(snow,x,y+6,z,2.1,1.23,2.1);
  }
  function roof(x,y,z,w,d,pitch=.34) {
    const rise=d/2*Math.tan(pitch), run=d/2/Math.cos(pitch);
    for(const s of pair) {
      b(dark,x,y+rise/2,z+s*d/4,w,1.38,run+.36,s*pitch);
      b(snow,x,y+rise/2+1.2,z+s*d/4,w+.52,1.56,run+1.25,s*pitch);
      for(let i=0;i<w/9;i++) {
        const a=x+(powder()-.5)*(w-5);
        ball(snow,a,y+1.42,z+s*(d/2-.7),1.41+powder()*1.38,.81,1.86);
      }
      for(let i=0;i<w*.36;i++) cone(ice,x+(random()-.5)*w,y+.51,z+s*(d/2+.31),.18+random()*.26,-.9-random()*2.3);
    }
    b(frost,x,y+rise+1.7,z,w+.75,1.1,1.5);
    for(const s of pair) {
      b(slate,x+s*w/2,y+rise+1.62,z,1.2,2.44,2.1);
      ball(snow,x+s*w/2,y+rise+2.8,z,1.16,.6,1.26);
    }
  }
  function curtain(x,y,z,c) {
    b(cedar,x,y+6.7,z,10,.45,.56);
    for(let j=-1;j<=1;j++) {
      b(c,x+j*2.74,y+5,z,2.54,3.5,.27);
      b(snow,x+j*2.74,y+5,z+.15,1,.98,.1,0,0,.78);
    }
  }

  // A timber ryokan with a receding gallery on each floor and a projecting entrance.
  function inn(x,z) {
    const built=solid();
    b(slate,x,1.4,z,92,2.8,26);
    for(let level=0;level<4;level++) {
      const w=[88,80,64,39][level], d=[23,20,17,14][level], y=2+level*10;
      const bays=Math.round(w/7);
      b(cedar,x,y+5,z,w,10,d);
      for(const s of pair) {
        const edge=z+s*d/2;
        b(dark,x,y+.46,edge+s*1.5,w+3,1,4.5);
        if(level) b(wood,x,y+1.67,edge+s*1.49,w+2,.59,4.13);
        b(wood,x,y+8.16,edge,w+.8,1.2,1.3);
        for(let i=0;i<bays;i++) {
          const a=x+w*((i+.5)/bays-.5);
          const c=random()<.15?'#b2a39a':random()<.52?'#ffb145':'#ffe392';
          warm.box(c,a,y+4.72,edge,w/bays-.85,5.73,.54);
          b(cedar,a,y+3.94,edge+s*.35,w/bays,.22,.28);
          b(wood,a,y+4.65,edge+s*.34,.34,5.9,.32);
          b(cedar,a,y+5.89,edge+s*.35,w/bays,.36,.28);
          b(wood,a-w/bays/2,y+4.44,edge+s*2.85,.58,8.6,.6);
        }
        for(const h of [1.5,3.14]) b(red,x,y+h,edge+s*3.28,w+1,.47,.44);
        for(let i=0;i<=bays*3;i++) b(cedar,x+w*(i/(bays*3)-.5),y+2.04,edge+s*3.28,.32,2.36,.33);
        warm.box('#ffbf59',x+s*w/2,y+4.8,z,.52,5.5,d-4);
        for(let j=-2;j<=2;j++) b(cedar,x+s*(w/2+.32),y+4.8,z+j*(d-4)/5,.41,6,.52);
        b(wood,x+s*(w/2+.35),y+5.8,z,.44,.38,d);
      }
      roof(x,y+8.82,z,w+8,d+9,level===3?.48:.24);
    }
    for(let j=0;j<4;j++) b('#797d85',x,.36+j*.61,z+18-j,19,.72+j*.62,6);
    b(cedar,x,6.5,z+15,16,10,6);
    b(dark,x,5.6,z+18.1,10,7,.45);
    curtain(x,2.1,z+18.6,'#304267');
    for(const s of pair) {
      b(red,x+s*7.9,6,z+18.7,.8,10,.88);
      lantern(x+s*6.14,7.2,z+19.1,1.45);
      b(dark,x+s*5.2,13.2,z+15.5,12.4,1.1,10,0,0,-s*.48);
      b(snow,x+s*5.2,14.3,z+15.5,12.8,1.26,10.8,0,0,-s*.48);
      for(let i=0;i<4;i++) lantern(x+s*(13+i*7.3),8,z+15.5,.97);
    }
    b(dark,x+29,21,z+16.83,5.31,19.6,1.39);
    for(const y of [12.3,29.3]) b(wood,x+29,y,z+14,1.2,.85,6);
    sign(scene,'雪森の宿','#a22a21',x+29,21,z+17.55,4.76,19,true);
    b(dark,x,11.94,z+19.4,12,3.35,.54);
    sign(scene,'雪森温泉','#742d29',x,11.94,z+19.69,11.6,3.01);
    built();
  }

  function rock(x,y,z,r,h,cap=true) {
    const a=random()*6;
    ball(rocks[Math.floor(random()*4)],x,y,z,r,h,r*.89,0,a);
    if(cap) ball(snow,x,y+h*.53,z,r*.95,h*.63,r*.85,0,a);
  }
  function pool(x,z,w,d,count) {
    ball('#258c9a',x,.47,z,w+1,1.05,d+1);
    ball('#50ced1',x,.89,z,w,.78,d);
    for(let i=0;i<count;i++) {
      const a=i/count*Math.PI*2, f=.92+random()*.1;
      rock(x+Math.cos(a)*w*f,.21,z+Math.sin(a)*d*f,2.45+random()*2,2.6+random()*2.16,i%4!==1);
    }
    for(let i=0;i<count*2;i++) {
      const a=i*2.4, r=random()*.69;
      sources.push([x+Math.cos(a)*r*w,1.33,z+Math.sin(a)*r*d,7+random()*6]);
    }
  }
  function bridge(x,z) {
    const arch=i=>2.64-.056*i*i;
    for(let i=-6;i<=6;i++) {
      b(wood,x+i,arch(i),z,1.08,.54,5.92,0,0,-.1*i);
      for(const s of pair) {
        const a=z+2.96*s;
        if(i%2===0) {
          b(red,x+i,arch(i)+1.33,a,.49,3.56,.5);
          ball(gold,x+i,arch(i)+3.24,a,.39,.42,.39);
        }
        if(i<6) for(const h of [1.1,2.58]) beam(red,x+i,arch(i)+h,a,x+i+1,arch(i+1)+h,a,.47);
      }
    }
  }
  function stream(x) {
    for(const [from,to] of [[-637,region.z-14.25],[region.z+14.25,-490]]) {
      b('#348ea3',x,.21,(from+to)/2,8,.46,to-from);
      b('#5ac9cf',x,.47,(from+to)/2,5.1,.15,to-from);
      const curb=from<region.z?to-.59:from+.59;
      b(cedar,x,2.42,curb,11,.46,.65);
      for(let i=-2;i<=2;i++) b(wood,x+i*2.5,1.34,curb,.49,2.67,.61);
      for(let z=from+2.6;z<to-2.6;z+=3.1) {
        for(const s of pair) rock(x+s*(3.38+random()*.7),.14,z,1.21+random()*.53,1.34+random()*.99,random()>.34);
        const a=x+random()*4.4-2.2;
        ball('#b4eae3',a,.55,z,.45+powder()*1.1,.12,.24,0,powder()-.5);
        if(Math.abs(z+597)>5) sources.push([x,.38,z,5+random()*3]);
      }
    }
    bridge(x,-597); bridge(x,-509);
    // A frozen cascade in three shelves, with a narrow open run of water below.
    for(let j=0;j<3;j++) {
      const y=j*7.6, z=-649-j*8;
      for(const s of pair) for(let k=0;k<3;k++) rock(x+s*(12+7*k),y,z,9+random()*4,9+random()*5);
      b('#4d919d',x,y+4,z,21,9,10);
      b(ice,x,y+8.4,z,21,1,11);
      for(let k=-5;k<=5;k++) {
        b(k%2?ice:'#72bbc9',x+k*1.86,y+4,z+5.2,1.96,9.56,1.33,.14);
        cone('#daf5ff',x+k*1.86,y+8.89,z+6,.97,-3-random()*5.6);
        ball(snow,x+k*1.86,y+8.63,z+5.4,1.93,1.1,1.77);
      }
    }
    pool(x,-637,14,9,17);
    pool(x,-491,9,6,11);
  }
  function bath(x,z) {
    const built=solid();
    b(wood,x,6,z,23,12,23);
    for(let i=-5;i<=5;i++) b(cedar,x+i*2,6,z,1,12.3,23.4);
    for(const s of pair) {
      warm.box('#ffcb69',x+11.55*s,7,z,.45,5.2,16);
      for(let i=-3;i<=3;i++) b(dark,x+11.87*s,7,z+i*2.6,.37,5.7,.54);
      b(cedar,x+12*s,7.93,z,.6,.48,17);
      b(dark,x,4,z+s*11.75,9,8,.59);
      for(const dx of [-8,8]) lantern(x+dx,7,z+s*12.24,1.28);
    }
    roof(x,11.28,z,27,29,.42);
    b(cedar,x+7,15,z-6,4.4,30,4.4);
    for(const y of [19,22,25,29]) b(dark,x+7,y,z-6,4.86,.91,4.86);
    b(snow,x+7,30.38,z-6,5.12,.84,5.12);
    for(let i=0;i<10;i++) sources.push([x+7,30,z-6,11]);
    curtain(x,.51,z+12.38,'#2b4877');
    b(dark,x,9.18,z+14.84,12.45,3.27,.55);
    for(const s of pair) b(wood,x+4*s,10.6,z+13,1,.7,3.82);
    sign(scene,'露天風呂','#af2c24',x,9.18,z+15.15,12.09,2.9);
    built();
    b(wood,x-6,.42,z+15.88,37,.83,7);
    for(let j=0;j<12;j++) b('#bf8051',x-22.5+j*3,.89,z+15.88,2.86,.28,7);
    // A gravity-fed cedar flume from the boiler room to the open-air bath.
    for(let j=0;j<15;j++) {
      const a=x-12-j*1.2, y=7.4-j*.19;
      b(cedar,a,y,z-8,1.25,.74,2);
      for(const s of pair) b(wood,a,y+.57,z-8+s*.94,1.28,1,.33);
      b('#69cacc',a,y+.48,z-8,1.26,.39,1.64);
      if(j%6===1) b(cedar,a,y/2,z-8,.9,y,.89);
    }
    b('#8bdedf',x-29.55,3.38,z-8,.61,4.13,1.35);
    for(let i=0;i<6;i++) ball('#d9f9ff',x-30+Math.cos(i)*1.3,1.48,z-8+Math.sin(i)*1.3,1,.38,.53,0,i);
  }

  function shrine(x,z) {
    const built=solid();
    b(slate,x,5,z,30,10,21);
    b(snow,x,10,z,31,1.55,22);
    b(red,x,16,z,16,11,12);
    for(const s of pair) {
      b(cedar,x,15,z+s*6,7,9,.48);
      lantern(x-5.6,17,z+s*6.42); lantern(x+5.6,17,z+s*6.42);
      b(dark,x+6.95*s,16,z,1,12,15);
    }
    roof(x,20.1,z,24,18,.52);
    built();
    for(let i=0;i<14;i++) {
      b('#808e99',x,5.37-.38*i,z+11+i*1.69,11,10.72-.76*i,1.73);
      if(i%4===1) for(const s of pair) stoneLamp(x+4.2*s,10.72-.76*i,z+11+i*1.69);
    }
    for(const s of pair) {
      b(red,x+s*6.73,6,z+35,1.3,12,1.38);
      b(dark,x+s*6.73,1.45,z+35,1.67,3,1.68);
    }
    for(const y of [9.3,12]) b(red,x,y,z+35,18,.92,1.1);
    b(dark,x,12.82,z+35,20,1,1.85);
    b(snow,x,13.62,z+35,20.54,.89,2.03);
  }

  // The lane along the southern farms has a bun stand and a covered foot bath.
  function stall(x,z) {
    const built=solid();
    b(wood,x,3.7,z,23,7.4,9);
    for(const s of pair) {
      warm.box('#ffd575',x,5,z+s*4.58,21,4,.35);
      for(let j=-3;j<=3;j++) b(cedar,x+j*3.33,5,z+s*4.83,.48,5,.51);
      b(cedar,x,3.3,z+s*5.3,22,.58,2.5);
      for(const dx of [-10,10]) lantern(x+dx,6.6,z+s*5.81);
    }
    roof(x,8.8,z,26,13,.4);
    b(cedar,x,7.26,z+6.77,14.5,2.88,.78);
    sign(scene,'温泉まんじゅう','#9d3424',x,7.26,z+7.18,14.22,2.72);
    for(let j=-2;j<=2;j++) {
      b('#d28e49',x+j*3.29,3.86,z+5.67,3.11,.56,1.76);
      for(const s of pair) ball('#fff4d6',x+j*3.29+s*.67,4.42,z+5.81,.75,.61,.74);
      sources.push([x+j*3.29,4.3,z+6,3.3]);
    }
    built();
  }
  function footbath(x,z) {
    const built=solid();
    b(cedar,x,.76,z,27,1.53,12);
    b('#64cace',x,1.52,z,24,.3,8);
    for(const s of pair) {
      b('#be8152',x,2,z+5*s,26,.76,2.93);
      for(const k of pair) {
        b(wood,x+11*k,6,z+5*s,1.1,12,1.1);
        lantern(x+9*k,8,z+5*s);
      }
    }
    roof(x,10.65,z,31,16,.37);
    for(let i=0;i<13;i++) sources.push([x+random()*20-10,1.51,z,5]);
    built();
  }
  function snowman(x,z) {
    ball(snow,x,2.31,z,3,3.3,3);
    ball(snow,x,6.21,z,2.43,2.38,2.43);
    b(red,x,4.63,z,4,.73,3.78);
    b(red,x+1,3.71,z+2.19,.88,2,.52);
    for(const s of pair) {
      ball(dark,x+s*.79,6.55,z+1.84,.34,.34,.34);
      beam(wood,x+s*2,3,z,x+s*4.38,5.2,z,.38);
    }
    b('#fa6e1e',x,6,z+2.53,.58,.59,1.7,.12);
    b('#284b6c',x,8.59,z,3.2,1.83,3.2,0,0,.21);
  }

  function teaHouse(x,z) {
    const built=solid();
    b(cedar,x,9,z,18,18,22);
    for(const s of pair) {
      for(const y of [5.1,14]) {
        warm.box('#ffb654',x,y,z+s*11,15,5.8,.3);
        warm.box('#ffdc8a',x+s*9,y,z,.3,5.8,19);
        for(let j=-3;j<=3;j++) {
          b(wood,x+j*2.33,y,z+s*11.34,.42,6.3,.48);
          b(wood,x+s*9.25,y,z+j*2.71,.44,6.3,.53);
        }
        b(wood,x,y+1,z+s*11.3,17,.48,.46);
        b(wood,x+s*9.26,y+1,z,.46,.48,20);
      }
      lantern(x+s*6.91,6,z+12.36);
    }
    roof(x,17.5,z,23,27,.41);
    roof(x,8.31,z,22,26,.15);
    b(dark,x,4,z+11.62,9,8,.33);
    curtain(x,0,z+12,'#277667');
    b(cedar,x+8.1,14,z+12,3.8,10,.52);
    sign(scene,'茶屋','#35766a',x+8.1,14,z+12.29,3.5,9.47,true);
    built();
  }
  function logs(x,z) {
    for(let i=0;i<7;i++) for(let j=0;j<3;j++) {
      const a=x+(i-3)*1.31, y=.72+1.22*j;
      b(cedar,a,y,z,1.21,1.16,3.89);
      for(const s of pair) ball('#dc9e62',a,y,z+s*1.96,.64,.59,.17);
    }
    b(wood,x,3.92,z,10,.51,4.51);
    b(snow,x,4.55,z,10.21,.91,4.85);
  }
  function plough(x,z) {
    const orange='#f26b20';
    for(const s of pair) {
      b('#77858e',x+3*s,.16,z-9,1.61,.056,14);
      b(slate,x+3.77*s,6.56,z+3.47,1.29,.71,.65);
    }
    b(dark,x,1.8,z,6.3,1.6,10.4);
    b(orange,x,3.41,z,6.77,2.36,10.83);
    b('#28506a',x,6.32,z+.83,6.13,3.8,5.61);
    b(orange,x,8.27,z+.83,7,.68,6.25);
    b(snow,x,8.74,z+.83,6.86,.4,6.07);
    b(orange,x,9.33,z+.83,1.25,1.19,1.25);
    for(const s of pair) {
      warm.box('#fff4bc',x+s*2.24,3.68,z+5.53,1.38,.81,.28);
      b(dark,x+s*2,.92,z+6.21,.69,.69,3.49);
      for(const k of pair) {
        b(orange,x+s*3.11,6.22,z+.83+k*2.67,.47,3.95,.42);
        ball(dark,x+s*3.25,1.78,z+k*3.44,1.18,2.05,2.05);
        ball('#99aab4',x+s*4.07,1.78,z+k*3.44,.52,1.13,1.13);
      }
    }
    b(orange,x,1.83,z+7.58,11.51,3.35,.86,-.21,.15);
    b(slate,x,.49,z+7.96,11.59,.58,.73,0,.15);
    for(let i=-2;i<=2;i++) b(snow,x+i*2.05,2.21,z+8.04-i*.31,.56,2.23,.22,-.21,.15,-.52);
  }
  inn(-69,north-7);
  teaHouse(-150,-594);
  logs(-146,-615); logs(-119,-492); logs(108,-505);
  plough(-144,-527);
  path(-144,-526,14,33);
  shrine(26,north-28);
  stream(77.5);
  pool(104,-525,18,13,22);
  bath(136,-524);
  stall(-103,-490); footbath(region.parking,-495);
  snowman(-76,-511); snowman(21,-501);

  path(-78,-601,8,52);
  path(-72,-625,96,5);
  path(41,-627,59,6);
  path(115,-629,62,6);
  path(16,-528,7,33);
  path(43,-506,52,5);
  path(-75,-525,6,40);
  path(-63,-496,98,4);
  for(const z of [-615,-600,-589]) for(const s of pair) stoneLamp(-78+s*5.95,0,z);
  for(const [x,z] of [[-88,-495],[-66,-493],[16,-484],[66,-505],[88,-505],[119,-504],[142,-541],[-139,-578]]) stoneLamp(x,0,z);
  // The road stops short of the slope. A bank of snow marks the end.
  for(let i=-3;i<=3;i++) ball(i%2?snow:frost,i*3.56,1.12,north-5,4.86,2.31+powder()*3.5,4.68);
  for(const s of pair) {
    for(let i=0;i<21;i++) {
      const z=region.z+(i%2?-1:1)*(19+6*Math.floor(i/2));
      ball(i%3?snow:frost,region.x+s*13.26,0,z,2.16,1.12+random()*1.3,4.7);
    }
    for(let j=0;j<8;j++) pine(-163+j*40+s*10+random()*8,north-44+random()*9,.87+random()*.86,2);
    for(let i=0;i<20;i++) {
      const z=south-11-i*8.2;
      const x=s<0?west-8+random()*11:east+4+random()*10;
      pine(x,z,.57+random()*.92);
    }
  }
  for(const [x,z,k] of [[-146,-631,1.3],[-128,-635,.84],[-16,-627,.68],[16,-599,.6],[-15.9,-592,.62],
    [54,-637,1.2],[111,-642,1.3],[128,-641,.84],[142,-611,.98],[140,-580,.78],[-137,-540,.78],
    [-135,-506,.65],[-129,-488,1.06],[-61,-486,.78],[-49,-490,.96],[-26,-486,.82],[17,-524,.46],
    [94,-488,.72],[106,-496,1.17],[117,-493,.85],[136,-493,1.18],[88,-541,.62]]) pine(x,z,k);
  // Short lengths of snow fence, with gaps for the footpaths and driveways.
  for(const [x,z,w] of [[-53,-482,50],[-116,-623,36],[40,-484,43],[119,-625,29],[-140,-545,12],[-75,-545,11]]) {
    for(const y of [1.31,2.73]) b(cedar,x,y,z,w,.58,.6);
    for(let j=0;j<=w;j+=5) b(wood,x-w/2+j,1.78,z,.86,3.59,.8);
    b(snow,x,3.26,z,w+.27,.57,1);
  }
  for(const [x,z] of [[-85,-581],[-73,-581],[-79,-539],[-72,-539],[92,-542],[72,-575.3],[136,-578],[17,-578],[16,-541]]) {
    b(cedar,x,4.1,z,.55,8.21,.54);
    b(dark,x,8.26,z,3.82,.52,.63);
    b(snow,x,8.83,z,3.98,.64,.79);
    lantern(x+1.32,6.5,z,.95);
  }
  flush(); warm.finish(); finish();
  return steam(scene,sources);
}
