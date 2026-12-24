// Akari Bay. A loop of elevated road divides the tower district from the waterfront.
import * as T from '../vendor/three/three.module.min.js';
import { batch, sign } from './district.js';
import { bridgeDeck, street } from './neighborhoods.js';
import { regionById } from './regions.js';

const pair=[-1,1], ink='#202747', slate='#39496b', blue='#29608a', steel='#8595ad';
const white='#eef3ff', stone='#c6ced9', pink='#ff3288', aqua='#25f5ff', honey='#ffbe45';
const glass='#427eac', asphalt='#52627a', mint='#48bf9c';

// A twelve-sided observation lantern. The decks flare out beyond the braced core.
function lantern({b,beam,solid,lit},x,z) {
  const built=solid();
  function disc(box,c,y,r,h) {
    for(let j=0;j<6;j++) box(c,x,y,z,r*2,h,r*.536,0,j*Math.PI/6);
  }
  disc(b,slate,3,17,6);
  disc(lit,aqua,5.52,17.3,1.24);
  disc(b,ink,8,14,4);
  disc(b,ink,30,8,44);
  // The plaza entrance and its two doors sit below the luminous rim.
  b(ink,x,3.3,z+17.4,10,6.58,1.21);
  for(const s of pair) {
    b(glass,x+s*2,3.12,z+18.1,3.71,5.76,.38);
    b(white,x+s*.61,2.84,z+18.4,.23,1.85,.31);
    b(ink,x+s*17.1,3,z,1.21,5.2,7.8);
    b(glass,x+s*17.75,3,z,.43,4.4,6.6);
    lit(honey,x+s*18.01,4,z,.28,.57,6.4);
  }
  b(ink,x,6.5,z+18,12,1,4);
  lit(honey,x,6.54,z+20.1,11.7,.51,.31);
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3, dx=Math.sin(a), dz=Math.cos(a);
    const u=x+dx*8.1, v=z+dz*8.1;
    beam(white,x+dx*13,6,z+dz*13,u,41,v,2.3);
    beam(white,u,41,v,x+dx*16,53,z+dz*16,2.6);
    lit(aqua,u,30,v,1.4,39,1.45,0,a);
    for(let j=0;j<6;j++) b(glass,u,12+j*5,v,5.6,3.3,.68,0,a);
  }
  for(const [y,r,h,c] of [[50,13,4,slate],[53,17,3,ink],[57,15.6,6,blue],[61,17.2,2,ink],
    [63,14,2,slate],[65,10,3,ink],[68,6,5,slate],[71,4,2,ink]]) disc(b,c,y,r,h);
  for(const [y,r,h,c] of [[51,15,1,pink],[54,17.4,1.36,pink],[60,16.2,1,aqua],
    [62,17.4,.78,aqua],[66,10.2,1.4,pink],[70,6.2,1.1,aqua]]) disc(lit,c,y,r,h);
  for(let j=0;j<24;j++) {
    const a=j*Math.PI/12;
    b(ink,x+16*Math.sin(a),57,z+16*Math.cos(a),.57,5.3,1.52,0,a);
  }
  b(ink,x,77,z,1.7,13,1.7);
  b(ink,x,83.6,z,.88,5.8,.88);
  lit(pink,x,81,z,1.87,6,1.87);
  lit(white,x,85,z,1.2,3,1.2);
  built();
}

// A sunrise over the water, repeated on the two faces of the boulevard towers.
function billboard({b,lit},x,y,z,s) {
  b(ink,x,y,z,19,15,1.42);
  const f=z+s*.83;
  for(const t of pair) {
    lit(pink,x+t*9.17,y,f,.58,15,.31);
    lit(pink,x,y+7.18*t,f,18.62,.61,.31);
  }
  for(let i=0;i<5;i++) {
    lit(i<2?pink:honey,x,y+i*1.16,f,Math.sqrt(25-i*i)*2,1.05,.36);
    lit(aqua,x+Math.sin(i*3)*2,y-1.25-i*1.04,f,14-i*1.7,.49,.36);
  }
}

// Setback offices, stepped roof gardens and mechanical floors. Facades wrap all four sides.
function tower(kit,x,z,w,d,h,style) {
  const {b,lit,solid,random,tree}=kit;
  const built=solid(), edge=[aqua,pink,honey,aqua][style], wall=[ink,'#3a365f',slate,'#1f4966'][style];
  b(wall,x,h/2,z,w,h,d);
  for(let y=12;y<h-2;y+=5) {
    const c=y%15===2?'#72a0c2':glass;
    b(c,x,y,z,w+.41,3.16,d+.41);
    for(const s of pair) {
      const offset=(random()-.5)*(w-6);
      if(random()<.68) lit(random()<.67?'#a7daee':honey,x+offset,y,z+s*(d/2+.31),3.5,2,.31);
    }
  }
  for(const s of pair) {
    for(const t of pair) {
      b(wall,x+s*(w/2-.78),h/2,z+t*(d/2-.78),2.2,h,2.2);
      if(style!==2) lit(edge,x+s*(w/2+.38),h*.53,z+t*(d/2+.38),.87,h*.93,.87);
    }
    for(let i=-1;i<=1;i++) {
      b(wall,x+s*w/2,h*.52,z+i*d*.23,.85,h*.92,1.1);
      if(style!==3) b(wall,x+i*w*.23,h*.52,z+s*d/2,1.1,h*.92,.86);
    }
    b('#79b5c7',x,4.2,z+s*d/2,w-4,7,.86);
    b(ink,x,3.6,z+s*(d/2+.53),6.3,7,.42);
    b(slate,x,8.6,z+s*(d/2+1),w+2,1.65,4);
    lit(edge,x,8.6,z+s*(d/2+3.1),w+2,.65,.33);
  }
  for(let y=style===2?16:h-6;y<h;y+=15) {
    b(wall,x,y,z,w+1.5,2.86,d+1.5);
    lit(edge,x,y+.7,z,w+1.65,.76,d+1.65);
  }
  if(style===1) for(const s of pair) billboard(kit,x,33,z+s*(d/2+1.4),s);
  if(style===3) for(const s of pair) {
    const y=h*.5;
    b(white,x+s*(w/2+.64),y,z,1.24,h*.79,d*.58);
    b(blue,x+s*(w/2+1.31),y,z,.38,h*.79,d*.48);
    lit(aqua,x+s*(w/2+1.59),y,z,.22,h*.79,1.1);
  }
  b(wall,x,h,z,w+1,2,d+1);
  if(style===0) {
    for(let i=0;i<3;i++) {
      b(blue,x,h+3+i*4,z,w-3-i*4,4,d-3-i*4);
      lit(aqua,x,h+5+i*4,z,w-2.5-i*4,.8,d-2.5-i*4);
    }
    b(ink,x,h+18,z,.85,15,.85);
    lit(pink,x,h+25,z,1.43,2,1.43);
  } else if(style===1) {
    for(const s of pair) {
      b(wall,x+s*(w/2-2),h+4,z,4,9,d);
      lit(pink,x+s*(w/2-2),h+8.6,z,4.2,.8,d+.3);
    }
    b(glass,x,h+2,z,w-5,4,d-5);
    for(let j=-2;j<=2;j++) {
      b(ink,x,h+4.17,z+j*3.5,w-9,.54,3.1);
      b(blue,x,h+4.51,z+j*3.5,w-10,.24,2.47);
    }
  } else {
    b('#6eab72',x,h+1,z,w-2,.74,d-2);
    for(const s of pair) {
      tree(x+s*w*.25,z+4,h+1,.51);
      b(white,x+s*(w/2-.5),h+1.52,z,.54,1.49,d);
      b(white,x,h+1.52,z+s*(d/2-.5),w,1.49,.54);
    }
    b('#d5b288',x,h+1.52,z+3,3,.41,11);
    for(let j=-1;j<=1;j++) b(ink,x+4*j,h+1.96,z+8,3.8,.91,1.41);
    b(stone,x,h+3,z-5,w*.59,4,6);
    for(let j=-1;j<=1;j++) b(steel,x+j*w*.16,h+5.3,z-5,w*.13,.9,4);
  }
  built();
}

// A continuous viaduct with bank-side ramps. Its lanes never join a delivery route.
function expressway({b,beam,lit,solid},west,east,z) {
  const r=27, h=16, left=west+45, right=east-45;
  function span(x,y,z,x2,y2,z2,extra=0) {
    const dx=x2-x, dz=z2-z, len=Math.hypot(dx,dz), a=-Math.atan2(dz,dx);
    const built=solid();
    function strip(c,offset,up,width,height,box=b) {
      box(c,(x+x2)/2-offset*dz/len,(y+y2)/2+up,(z+z2)/2+offset*dx/len,
        Math.hypot(len,y2-y)+extra,height,width,0,a,Math.atan2(y2-y,len));
    }
    strip(steel,0,-1.3,17,2.46);
    strip(asphalt,0,0,15,.35);
    for(const s of pair) {
      strip(stone,s*8,.73,1,2.16);
      strip(aqua,s*8.55,.93,.17,.42,lit);
      strip(white,s*6.63,.23,.26,.1);
    }
    built();
  }
  function pier(x,z) {
    b(slate,x,6.6,z,3,13.2,3.6);
    for(const s of pair) beam(slate,x,8,z,x,14,z+s*6,1.88);
    b(stone,x,1,z,5.1,2,5);
  }
  span(left,h,z,right,h,z);
  for(let x=left;x<=right;x+=25) pier(x,z);
  for(let x=left+3;x<right;x+=8) b(white,x,h+.26,z,4.3,.11,.42);
  for(const s of pair) {
    const base=s<0?left:right;
    let x=base, f=z;
    for(let j=1;j<=10;j++) {
      const a=j*Math.PI/20, u=base+s*r*Math.sin(a), v=z-r+r*Math.cos(a);
      span(x,h,f,u,h,v,1.46);
      if(j%2) b(white,u,h+.27,v,3.71,.12,.44,0,s*a);
      if(j%5===0) pier(u,v);
      x=u; f=v;
    }
    span(x,h,f,x,.31,f-72);
    for(let j=1;j<9;j++) b(white,x,h+.28-j*1.74,f-j*8,.4,.11,4.5,-.215);
    for(const t of [18,40,56]) b(slate,x,(h-t*.218)/2,f-t,4,h-t*.218,3);
  }
  // Tiny boxy taxis and coupes, with contrasting roofs, hubs and tail lamps.
  for(const [x,s,c,taxi] of [[305,-1,pink,false],[337,1,white,true],[383,-1,honey,true],[449,1,aqua,false],[476,-1,white,false]]) {
    const f=z+3.6*s;
    b(c,x,h+1.94,f,11.6,2.4,5);
    b(ink,x-s*.56,h+3.63,f,6.9,2.15,4.53);
    b(c,x-s*.56,h+4.83,f,6.7,.52,4.8);
    if(taxi) lit(honey,x,h+5.62,f,2,.98,2);
    for(const t of pair) {
      b(c,x,h+3.6,f+t*2.29,.61,2.5,.24);
      lit(white,x+s*5.87,h+2,f+t*1.6,.36,.74,1.22);
      lit(pink,x-s*5.87,h+2,f+t*1.6,.34,.8,1.25);
      for(const a of pair) {
        b(ink,x+a*3.6,h+1.25,f+t*2.29,1.9,1.9,.89,0,0,.78);
        b(stone,x+a*3.6,h+1.25,f+t*2.75,1,1,.24);
      }
    }
  }
}

// A fan of stays frames the mainland approach. The lowest crossbeam is above the trucks.
function gateway({b,beam,solid,lit},x,z) {
  const built=solid();
  for(const s of pair) {
    const f=z+s*15.8;
    b(slate,x,1,f,7,7,3);
    beam(white,x,2,f,x,34,f+s*3,2.6);
    beam(blue,x+4,2,f,x,34,f+s*3,2);
    for(let i=0;i<4;i++) {
      const y=30-i*4.3;
      beam(white,x,y,f+s*2,x-29+i*6,1.4,f,.58);
      beam(white,x+1,y,f+s*2,x+26-i*5.7,1.4,f,.58);
    }
    lit(pink,x,34.4,f+s*3,2.72,1.72,2.77);
    b(ink,x-1,0,f,61,2,1.3);
    lit(aqua,x-1,1.2,f,61,.47,.76);
  }
  b(blue,x,24,z,3.1,3,36);
  for(const s of pair) {
    beam(blue,x,17,z+16*s,x,24,z+8*s,2.17);
    lit(aqua,x+s*1.66,24,z,.44,1.51,35);
    for(let i=-1;i<=1;i++) b(white,x+s*1.88,24,z+5*i,.22,2.5,.9,.43);
  }
  built();
}

// A counter with stools, a projecting sign and either a steaming bowl or a pixel star.
function shop(scene,{b,ball,lit,solid},x,z,w,h,c,label,arcade=false) {
  const built=solid(), face=z+7;
  b(ink,x,h/2,z,w,h,14);
  for(const s of pair) {
    b(slate,x+s*(w/2-.53),h/2,z,1.3,h-.25,14.5);
    b(glass,x+s*w/2,h-5,z,.54,4,10);
    lit(c,x+s*(w/2-.76),h/2,face+.51,.57,h,.41);
    b(steel,x+s*(w/2+.24),h-7,z,.53,.41,10.41);
    b(blue,x+s*(w/2+.21),5,z,.52,5,8.7);
    for(let i=-1;i<=1;i++) b(slate,x+s*(w/2+.53),5,z+i*2.6,.29,5.1,.38);
    lit(c,x+s*(w/2+.49),8.4,z,.3,.48,12);
    if(h>=17) {
      b(glass,x+s*w*.22,12.5,z-7.22,w*.34,4,.53);
      b(steel,x+s*w*.22,12.5,z-7.61,.41,4,.44);
    }
    b(slate,x+s*w*.26,5,z-7.2,w*.38,7,.56);
    b(blue,x+s*w*.26,6,z-7.56,w*.29,4,.31);
    b(steel,x+s*w*.26,8.7,z-7.92,w*.38,.45,2.2);
  }
  b(slate,x,h,z,w+1,.9,15);
  b(steel,x-2,h+1.6,z-2,8,3,5);
  for(let i=-1;i<=1;i++) b(ink,x-2+i*2.32,h+3.2,z-2,1.56,.33,3.52);
  if(arcade) {
    for(const a of [0,Math.PI/4]) {
      b(steel,x+6,h+3.6,z,4,6.1,4,0,a);
      for(const y of [1.5,5.4]) b(slate,x+6,h+y,z,4.3,.7,4.3,0,a);
    }
  }
  b(arcade?blue:'#ffad52',x,4.6,face,w-3,7.4,.43);
  b(ink,x,4,face+.42,4.3,8,.41);
  b(glass,x,4.9,face+.68,3.2,4.8,.24);
  for(const s of pair) {
    b(ink,x+s*(w*.25+1),3,face+1,w*.37,.72,2);
    for(let i=0;i<3;i++) {
      const u=x+s*(3.7+i*(w*.16-.42));
      if(arcade) {
        b(ink,u,3,face+1,2.17,5.4,1.67);
        lit(i%2?pink:aqua,u,4,face+1.94,1.62,1.9,.24);
        b(slate,u,2.77,face+2.33,2.1,.49,1.12);
      } else {
        b(slate,u,1,face+2.83,.54,2,.54);
        b('#d93f48',u,2.12,face+2.83,1.9,.46,1.86);
        ball('#ff5b33',u,7.13,face+1.1,.9,1.36,.91);
      }
    }
  }
  b(slate,x,9.1,face+1.4,w+1,1.4,4);
  lit(c,x,9.18,face+3.51,w+1,.81,.31);
  const y=h-3.63;
  b(ink,x,y,face+.61,w-1,6.1,1);
  for(const s of pair) lit(c,x,y+s*2.87,face+1.21,w-1,.46,.45);
  if(label==='音楽館') {
    for(let j=-5;j<=5;j++) {
      const height=1.68+2.61*Math.cos(j*1.3)**2;
      lit(j%2?pink:aqua,x+j*1.36,y,face+1.37,.85,height,.61);
      lit(j%2?pink:aqua,x+j*1.36,y,z-7.64,.85,height,.65);
    }
  } else if(arcade) {
    for(const s of pair) for(let i=0;i<3;i++) {
      lit(i%2?pink:aqua,x+s*(3.51+i*2),y,face+1.34,1.01,3.4,.53,0,0,-.46);
    }
    lit(honey,x,y,face+1.47,3.08,3.08,.47,0,0,.785);
  } else {
    for(let i=0;i<3;i++) lit(white,x,y-i*.72,face+1.37,8-i*2,.64,.58);
    for(const dx of [-2,0,2]) lit(honey,x+dx,y+1.39,face+1.38,.66,1.6,.56,0,0,-.32);
  }
  if(label) {
    const u=x-w/2+1;
    b(ink,u,h-1,face+2.32,5.7,16,1.54);
    lit(c,u,h-1,face+3.12,5.1,15.55,.29);
    for(let j=-1;j<=1;j++) lit(c,u,h-1+j*3.56,face+1.47,2.55,.68,.24,0,0,.56);
    sign(scene,label,ink,u,h-1,face+3.33,4.16,14.7,true);
  }
  built();
}

function vending({b,lit},x,z) {
  for(const s of pair) {
    const a=x+s*1.98;
    b(s<0?'#e34660':blue,a,3.4,z,3.76,6.8,2.7);
    lit(white,a,4.92,z+1.4,3.36,2.86,.16);
    for(let i=0;i<4;i++) for(let j=0;j<2;j++)
      b([pink,blue,honey,mint][(i+j)%4],a+i*.77-1.16,4.31+j*1.22,z+1.57,.52,.86,.24);
    b(ink,a,1.22,z+1.41,2.88,.8,.16);
    lit(aqua,a+1,2.94,z+1.46,.65,.5,.26);
  }
}

// Floating diamond in a shallow reflecting pool. Only the sculpture turns.
function fountain(scene,{b,ball,lit,random},material,x,z) {
  for(let j=0;j<4;j++) {
    const a=j*Math.PI/4;
    b(white,x,.7,z,24,1.4,9.95,0,a);
    b('#4bbfd9',x,1.42,z,21,.35,8.72,0,a);
    b(ink,x,2,z,6,2.4,2.51,0,a);
    lit(aqua,x,3.5,z,6.4,.78,2.7,0,a);
  }
  for(let i=0;i<16;i++) {
    const a=i*Math.PI/8;
    const h=1+random()*2;
    ball('#a5f4ff',x+8.7*Math.cos(a),1.6+h/2,z+8.7*Math.sin(a),.48,h,.48);
  }
  const jewel=new T.Group(), {box,finish}=batch(jewel,false,material);
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2;
    for(const s of pair) box(s===1?pink:aqua,4*Math.cos(a),s*4,4*Math.sin(a),11.97,1.36,1.38,0,-a,-s*Math.PI/4);
  }
  box(honey,0,0,0,5.7,5.7,5.7,.76,.21,.78);
  finish();
  jewel.position.set(x,12.4,z); scene.add(jewel);
  // Include the rotating frame above the stationary plinth in the camera bounds.
  scene.userData.solids.push(new T.Box3(new T.Vector3(x-9,0,z-9),new T.Vector3(x+9,21.5,z+9)));
  return dt=>{jewel.rotation.y+=dt*.32;};
}

// A low, twin-hulled water bus moored in the inlet behind the parking bays.
function landing(scene,{b,lit,solid,beam},x,z) {
  const built=solid();
  for(const s of pair) {
    b(ink,x+s*17,4,z,1,8,1);
    b(white,x+s*17,4,z+6,1,8,1);
    b(slate,x+s*12,2,z,8,1.2,2.3);
    for(const t of pair) b(steel,x+s*12+t*3,1,z,.62,2,.61);
  }
  for(let j=0;j<5;j++) {
    const f=z-1.5+j*2, h=10.41-(j-2)**2*.29;
    b(j%2?'#67bcca':blue,x,h,f,40,.76,2.16,(j-2)*.24);
  }
  for(let i=-2;i<=2;i++) {
    b(slate,x+i*9,5,z,1,10,1);
    beam(white,x+i*9,6,z,x+i*9,9,z+6,.72);
  }
  b(ink,x,8.5,z+7.98,29,4.7,.62);
  sign(scene,'灯湾  水上バス',blue,x,8.5,z+8.36,28,4.12);
  for(const s of pair) lit(aqua,x+s*17,8.5,z+7.99,5,.81,.67);
  built();

  for(const s of pair) {
    b(steel,x+s*12,.67,z+13,6,.93,5,-.19);
    for(const t of pair) b(white,x+s*12+t*2.68,1.4,z+13,.48,1.84,5,-.19);
  }
  const f=z+20;
  for(const s of pair) {
    b(blue,x,-.19,f+s*4.6,40,3.1,2.36);
    b(white,x,1.1,f+s*4.61,42,1.4,2.45);
    b(ink,x,4.3,f+s*4.92,32,4,.59);
    for(const t of pair) {
      b(ink,x+t*16.13,4.2,f+s*2.25,.55,2.71,4.23);
      lit(aqua,x+t*16.47,5.41,f+s*2.25,.24,.42,4.08);
    }
    for(let i=-5;i<=5;i++) b(white,x+i*2.92,4.21,f+s*5.21,.41,4,.61);
    lit(honey,x,2.77,f+s*5.31,35,.89,.56);
    for(const t of pair) b(white,x+t*16,4.11,f+s*5.29,1.3,4.14,.65,0,0,t*.44);
  }
  b(white,x,2,f,40,1.78,11.25);
  b(glass,x,4.38,f,32,3.66,9.8);
  b(white,x,6.36,f,32,1.02,11);
  b(blue,x,7.11,f,25,.6,9);
  for(let j=-2;j<=2;j++) b('#4588a9',x+j*4.7,7.52,f,4.3,.3,8);
  b(ink,x+8,9,f,.53,4,.59);
  b(white,x+8,11,f,3.9,.65,.82);
  for(const s of pair) {
    for(let i=0;i<5;i++) b(slate,x+s*28,.42,z+12+i*3,4.4,2.1,3.2);
    for(let i=0;i<3;i++) b(honey,x+s*28,1.83,z+13+i*4,1.66,.98,1.72);
  }
}

function waterfront(scene,kit,region) {
  const {b,ball,lit,tree,random}=kit, [[west,north,east,south]]=region.land, {z:Z,parking}=region;
  function rail(x,z,n,alongZ=false) {
    const w=n*5;
    for(let j=0;j<=n;j++) {
      const u=x+(alongZ?0:j*5),f=z+(alongZ?j*5:0);
      b(slate,u,1.23,f,.62,2.46,.62);
      if(j%4===0) {
        b(ink,u,3.6,f,.71,7.2,.71);
        lit(aqua,u,7.56,f,1.4,2.22,1.4);
        b(ink,u,8.9,f,1.63,.51,1.63);
      }
    }
    for(const y of [1,2.3]) b(white,x+(alongZ?0:w/2),y,z+(alongZ?w/2:0),alongZ?.41:w,.41,alongZ?w:.41);
  }
  function planter(x,z,k) {
    b(white,x,.61,z,6.32*k,1.28,6.32*k);
    b('#5ca379',x,1.22,z,5.8*k,.51,5.8*k);
    tree(x,z,1,k);
  }
  rail(west+1,north+31,31,true); rail(west+1,Z+16,9,true);
  rail(east-1,north+31,31,true); rail(east-1,Z+16,9,true);
  rail(west+2,north+30,7); rail(east-48,north+30,9);
  rail(west+41,north+11,40);
  rail(west+40,north+11,3,true); rail(east-51,north+11,3,true);
  rail(west+6,south-6,13); rail(parking+37,south-13,28);
  rail(east-10,Z+64,2,true); rail(west+5,Z+64,3,true);
  // Timber viewing decks and a tiled promenade with a continuous inset stripe.
  for(const [a,f,n] of [[west+5,south-15,33],[parking+37,south-19,71]]) {
    for(let i=0;i<n;i++) b(i%2?'#cb926c':'#dba87c',a+1+i*2,.14,f,1.98,.29,10);
    b(white,a+n,.33,f-5,n*2,.15,1.55);
    for(let j=0;j<n-5;j+=11) {
      const x=a+5+j*2;
      b(ink,x,1.38,f,8.64,.75,2.2);
      b('#e2af79',x,2,f,9,.61,2.7);
      b('#e2af79',x,3,f-1.22,9,2,.4);
    }
  }
  landing(scene,kit,parking,south-31);
  for(const x of [271,312,406,450,494,527]) planter(x,Z+68,.65);
  for(const [x,dz,k] of [[254,-23,.4],[314,-22,.79],[314,-48,.66],[376,-20,.58],[450,-20,.58],
    [517,-24,.85],[520,-53,.91],[533,-41,.65],[534,22,.78],[533,45,.74],[258,34,.69],
    [322,21,.7],[322,47,.73],[388,22,.76],[388,48,.72],[457,57,.74]]) planter(x,Z+dz,k);
  for(let i=0;i<9;i++) {
    const x=west+52+i*22;
    planter(x,north+19,.95);
    b(mint,x+8,1.36,north+19,9,2.72,3.48);
  }
  for(const x of [286,325,367,410,471,509]) {
    planter(x,Z-109,.75);
    b(mint,x+7,1.1,Z-109,7.4,2.2,3);
  }
  // A pair of planted forecourts beneath the viaduct.
  for(const x of [382,442]) {
    b(white,x,.65,Z-76,15,1.3,7);
    b('#5ca379',x,1.51,Z-76,14,.71,6);
    for(const s of pair) tree(x+s*3.84,Z-76,1.85,.62);
  }
  // Low hedges mark the alleys and leave each driveway open.
  for(const [x,z,n] of [[314,Z-41,3],[322,Z+35,3],[388,Z+35,3],[532,Z-28,3],
    [258,Z+50,3],[377,Z-62,3],[448,Z-63,3],[532,Z+33,2]]) {
    b(white,x,.67,z,3.55,1.34,n*4+.54);
    for(let j=0;j<n;j++) b('#369a71',x,1.91,z+4*(j-(n-1)/2),3.17,2.37,3.85);
  }
  for(let i=0;i<150;i++) {
    const x=west+8+random()*(east-west-17), z=north+random()*8;
    b(i%3?'#8ad7dc':'#cbf2ed',x,-1.37,z,1+random()*5,.08,.39);
  }
  for(let i=0;i<54;i++) {
    const x=parking+39+i*2.58;
    ball(i%2?'#73879d':'#8e9ba9',x,-1,south-10+random(),1.72,1.42,1.91,random(),i);
  }
}

export function neonBay(scene) {
  const region=regionById('bay'), [[west,north,east,south]]=region.land, {z:Z,parking,plots}=region;
  const kit=street(scene,region), {b,finish}=kit;
  // One unlit batch keeps the strips bright in sun and shadow, without point lights.
  const material=new T.MeshBasicMaterial(), neon=batch(scene,false,material), lit=neon.box;
  kit.lit=lit;
  const mid=(west+east)/2, plaza=(plots[1].x+plots[2].x)/2;
  bridgeDeck(b,186,west,Z);
  gateway(kit,west-32,Z);
  const [start,end]=region.street;
  for(let j=-4;j<=4;j++) b(j%2?honey:ink,end+1.41,1.15,Z+j*2,1.46,2.3,2);
  b('#c9c8bd',(start+186)/2,-1,Z,186-start,2,40);
  function quay(x0,z0,x1,z1,c=stone) {
    const x=(x0+x1)/2, z=(z0+z1)/2;
    b('#78889c',x,-2.2,z,x1-x0,4,z1-z0);
    b(c,x,-.38,z,x1-x0,.76,z1-z0);
  }
  quay(west,north+29,east,Z+63);
  quay(west+39,north+10,east-50,north+29);
  quay(west+4,Z+63,parking-33,south-5);
  quay(parking-33,Z+63,parking+36,south-19);
  quay(parking+36,Z+63,east-9,south-12);
  // Rear boulevard at the foot of both ramps, then a lane between the two tower rows.
  const deck=Z-94;
  b(asphalt,mid,.08,north+38,east-west-19,.15,15);
  b(asphalt,mid,.08,deck-53,east-west-53,.16,11);
  for(let x=west+28;x<east-19;x+=9) for(const z of [north+38,deck-53]) b(white,x,.21,z,4.5,.08,.33);
  expressway(kit,west,east,deck);
  lantern(kit,plaza,Z-65);
  for(const [x,dz,w,d,h,style] of [
    [305,-27,27,26,42,2],[345,-29,24,24,67,1],[386,-28,30,26,39,3],
    [450,-29,25,25,57,0],[492,-28,26,24,42,2],
    [315,-75,31,24,60,3],[363,-74,26,23,87,0],[405,-74,24,23,51,2],
    [456,-75,32,25,76,1],[497,-74,24,24,55,3]
  ]) tower(kit,x,deck+dz,w,d,h,style);
  // A glazed skywalk between the two western offices.
  const walk=kit.solid();
  b(ink,339,36,deck-75,22,8,7);
  b(glass,339,36,deck-75,22,5,7.4);
  for(const s of pair) lit(aqua,339,39,deck-75+s*3.73,22,.68,.18);
  for(let j=-3;j<=3;j++) b(white,339+j*3,36,deck-75,.46,6,7.66);
  walk();
  // Counters along the viaduct and the plaza face the avenue.
  const front=Z-76;
  for(const [x,c,label,arcade] of [[276,pink,'ラーメン'],[301,honey],[333,aqua,'ゲーム',true],[357,pink,null,true],
    [470,honey],[495,pink,'夜食堂'],[519,aqua,null,true]])
    shop(scene,kit,x,front,22,arcade?18:16,c,label,arcade);
  shop(scene,kit,384,Z-43,21,22,pink,'遊技場',true);
  shop(scene,kit,441,Z-43,21,18,honey,'中華そば');
  shop(scene,kit,460,Z+30,22,17,aqua,'音楽館',true);
  vending(kit,384,Z-24); vending(kit,441,Z-25); vending(kit,460,Z+44);
  b('#a0afc0',plaza,.06,Z-32,79,.12,37);
  for(const s of pair) for(let j=0;j<3;j++) b(white,plaza+s*(15+j*2.5),.18,Z-28,.9,.12,22);
  waterfront(scene,kit,region);
  const turn=fountain(scene,kit,material,plaza,Z-31);
  finish();
  neon.finish();
  return turn;
}
