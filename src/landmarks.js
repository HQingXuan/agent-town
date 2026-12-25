// Goal rewards. Coordinates are in town space. Each model is built once, in local
// coordinates with its front facing +Z. The flat map uses the same addresses.
import * as T from '../vendor/three/three.module.min.js';
import { batch, sign } from './district.js';
import { landmarks } from './goals.js';
import { buildCar } from './vehicles.js';
import { regions } from './regions.js';

const cream='#fff4d9', ink='#25344c', red='#e94336', gold='#ffb52a', teal='#188b87';
const wood='#a35834', brass='#bf782e', steel='#b9d0df', pair=[-1,1], tau=2*Math.PI;
const colors=['#d4462b','#3f86b9','#d95282','#71a032','#199a9c','#8456ba','#e9881e'];
const luminous=new T.MeshBasicMaterial();

// [x, z, optional yaw, ground height, scale]
export const locations={
  'flower-beds':[0,0], 'start-gate':[-161.5,0,Math.PI/2], mural:[82,-86],
  signpost:[-14,-24.5], 'stone-lions':[73,0],
  'cuckoo-clock':[137.15,-38,Math.PI/2], weighbridge:[137.2,38,Math.PI/2],
  'golden-cat':[14,-24,0,0,.91], 'giant-spanner':[13.5,-51],
  'taxi-lantern':[-137.25,39,-Math.PI/2], 'route-map':[-137.25,-37,-Math.PI/2],
  'hotel-fountain':[-13.5,52], compass:[14,24.5],
  'maple-lanterns':[-322,-60], 'harbor-light':[475,-89], 'straw-bull':[-26,385.8],
  'neon-car':[441,-339,0,18.45,.7], 'snow-lanterns':[-147,-493], 'shell-stage':[816,18],
  'barn-hall':[-131,-115], 'motor-museum':[-17,-116], 'trophy-fountain':[136.25,-111],
};

// The glow batch is unlit. Only moving pieces get another transform.
function draw(group,paint,material) {
  const {box:b,ball,finish}=batch(group,!material,material);
  const line=(color,x,y,z,u,v,w,r,d=r)=>{
    const dx=u-x,dy=v-y,dz=w-z;
    b(color,(x+u)/2,(y+v)/2,(z+w)/2,Math.hypot(dx,dy,dz),r,d,0,
      -Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz)));
  };
  const animate=paint({group,b,ball,line});
  finish();
  return animate;
}

function child(group,x,y,z,paint,material) {
  const part=new T.Group();
  part.position.set(x,y,z); group.add(part);
  draw(part,paint,material);
  return part;
}

// Paired ribbons on the curbs. Even a monster truck uses almost the entire
// half-width of the road, so leave the center stripe and all turns clear.
function flowerBeds({b,ball}) {
  for(const side of pair) for(const x of [-94,-57,58,95]) {
    const z=side*10.03;
    b(cream,x,.61,z,13,.63,.82);
    b('#4a824b',x,.96,z,12.67,.2,.7);
    for(let i=-6;i<=6;i++) {
      const a=x+i,h=1.8+.18*Math.sin(i*5+x);
      b('#408040',a,1.34,z,.15,.83,.13);
      for(const s of pair) ball('#85be43',a+s*.19,1.32,z,.15,.44,.21,0,0,-s*.53);
      if(Math.abs(i)<3) {
        for(let j=0;j<3;j++) ball(j?'#ac77ff':'#7044cc',a,h+.27*j,z,.38-.06*j,.36,.32);
      } else {
        const c=i<0?'#ff3956':'#ffbf16';
        ball(c,a,h,z,.43,.47,.4);
        for(const s of pair) ball(c,a+s*.23,h+.2,z,.21,.34,.29,0,0,-s*.2);
      }
    }
  }
}

function gate({group,b,ball,line}) {
  for(const s of pair) {
    const x=s*11.96;
    b(ink,x,1.4,0,3.8,2.8,3.15);
    b(red,x,10,0,2.5,17,2.43);
    for(const y of [2.7,4,16.5,18]) b(cream,x,y,0,2.73,.69,2.66);
    line(ink,x,10,0,s*7,15,0,1.22,1.75);
    ball(gold,x,19.5,0,1.22,1.24,1.2);
  }
  b(ink,0,16,0,26,4.87,2.28);
  for(const y of [13.67,18.38]) b(red,0,y,0,27,.62,2.68);
  for(let j=0;j<3;j++) for(let i=-9;i<=9;i++)
    if((i+j)%2) b(cream,i*1.33,14.68+j*1.33,0,1.33,1.33,2.48);
  b(ink,0,12.8,0,13.47,3.27,2.19);
  draw(group,({ball})=>{
    for(let i=-2;i<=2;i++) for(const s of pair) {
      ball('#ff3847',i*2.57,12.72,1.09*s,1.1,1.1,.57);
      ball('#ffb07c',i*2.57-.21,13.01,1.57*s,.37,.32,.13);
    }
  },luminous);
}

// Hand-painted panels are shared between the two faces of a wall.
function panel(group,w,h,y,z,paint,resolution=768) {
  const canvas=document.createElement('canvas');
  canvas.width=resolution; canvas.height=Math.round(resolution*h/w);
  const ctx=canvas.getContext('2d');
  paint(ctx,canvas.width,canvas.height);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
  const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,alphaTest:.45}));
  for(const s of pair) {
    const m=face.clone(); m.position.set(0,y,s*z); m.rotation.y=s<0?Math.PI:0; group.add(m);
  }
}

function mural({group,b}) {
  // Lift the painting above the eaves of the shops south of this wall.
  b(wood,0,6,0,34,12,1.22);
  for(let i=-8;i<=8;i++) b(ink,2*i,6,0,.23,12,1.39);
  const wall=new T.Group();
  wall.position.y=11.9; group.add(wall);
  draw(wall,({b})=>{
    b(ink,0,6.3,0,34,12.6,1.24);
    for(const y of [1,12.6]) b('#e4bb81',0,y,0,34.56,.66,2.1);
    for(const x of [-16.8,16.8]) b(wood,x,6.41,0,.79,12.8,1.97);
  });
  panel(wall,32.6,10.8,6.8,.65,(g,w,h)=>{
    function oval(c,x,y,rx,ry) {
      g.fillStyle=c; g.beginPath(); g.ellipse(x,y,rx,ry,0,0,tau); g.fill();
    }
    g.fillStyle='#82d8ee'; g.fillRect(0,0,w,h);
    oval('#ffdc5a',598,62,46,46);
    for(const x of [75,355,680]) for(let i=0;i<3;i++) oval(cream,x+i*19,40,27,i===1?20:11);
    for(let i=0;i<6;i++) oval(i%2?'#488b91':'#536898',146*i,188,144,100+i%3*24);
    for(let i=0;i<7;i++) oval(i%2?'#9ece56':'#64b56a',139*i,197,131,57+i%3*17);
    g.fillStyle=ink; g.fillRect(0,h-78,w,78);
    for(let x=0;x<w;x+=44) { g.fillStyle=cream; g.fillRect(x,h-15,27,4); }
    for(const [i,c] of ['#ff5c50','#ff9e37','#ffe241','#38cf9d','#5695ff','#b88cff','#ff70ac'].entries()) {
      const x=53+110*i,y=h-48-i%2*23;
      oval(c,x,y-20,27,25); oval(ink,x,y-19,20,19);
      g.fillStyle=c; g.fillRect(x-42,y-14,88,29); g.fillRect(x+31,y-7,20,21);
      g.fillRect(x-2,y-39,4,28);
      g.fillStyle=cream; g.fillRect(x+39,y-3,11,7); g.fillRect(x-52,y-9,17,3);
      for(const s of pair) { oval(ink,x+25*s,y+13,13,13); oval(cream,x+25*s,y+13,7,7); }
    }
  });
}

function signpost({group,b,ball}) {
  b(ink,0,1,0,3,2,2.89); b(wood,0,10.7,0,1.12,21.4,1.1);
  ball(gold,0,21.6,0,1.03,1.24,1.03);
  for(const [i,r] of regions.entries()) {
    const s=r.x<0||r.id==='onsen'?-1:1, y=5+i*2.39, c=colors[i];
    b(c,.37*s,y,0,6.2,2.05,1.34);
    b(c,3.45*s,y,0,1.44,1.44,1.32,0,0,.785);
  }
  // All seven labels share a transparent layer on each side of the post.
  panel(group,5.3,16.73,12.17,.69,(g,w,h)=>{
    g.fillStyle=cream; g.textAlign='center'; g.textBaseline='middle';
    g.font='900 72px "Hiragino Sans",sans-serif';
    regions.forEach((r,i)=>g.fillText(r.kanji,w/2,h*(6.5-i)/7,w-8));
  },288);
}

function lions({group,b}) {
  for(const side of pair) {
    const z=19*side;
    b('#697e81',0,1.08,z,5.83,2.16,5.78);
    for(const y of [.24,1.74]) b('#bcc3b7',0,y,z,5.96,.34,5.93);
    const lion=child(group,0,2,z,({b,ball})=>{
      const stone='#a7b4af', shadow='#697e81', moss='#699447';
      b(shadow,0,.56,0,5.93,1.12,5.89);
      b(stone,0,1.75,0,5.3,1.45,5.29);
      b(shadow,0,2.5,0,5.87,.48,5.8);
      b(brass,0,1.65,2.69,2.5,1.07,.13);
      ball(stone,0,4.49,-.69,2.55,2.69,2.41);
      ball(shadow,0,6.92,.07,2.82,2.81,2.55);
      for(let i=0;i<11;i++) {
        const a=tau*i/11;
        ball(i%3?shadow:moss,2.17*Math.cos(a),7+2.19*Math.sin(a),.61,.77,.84,.77);
      }
      ball(stone,0,7,.97,2.38,2.26,1.69);
      for(const s of pair) {
        ball(stone,s*1.23,4.47,1,.77,1.92,.69);
        ball(stone,s*1.24,3.15,1.68,.98,.65,1.04);
        ball(ink,s*.97,7.32,2.27,.35,.35,.33);
        b(shadow,s*1.01,7.82,2.19,1.25,.35,.46,0,0,s*.35);
        ball(cream,s*.48,6.43,2.3,.74,.55,.54);
        ball(stone,s*1.56,8.75,.78,.68,.82,.61);
        ball(moss,s*1.94,3.04,-1.48,1,.59,1.11);
      }
      ball(ink,0,6.93,2.66,.46,.36,.32);
      ball(shadow,0,5.93,2.03,1.04,side<0?.44:.15,.53);
      ball(moss,0,9.3,-.42,1.51,.67,1.27);
    });
    lion.rotation.y=side>0?Math.PI:0;
  }
}

// Faceted round masonry, dials and hoops, built out of the same instanced parts.
function disc(b,c,x,y,z,r,h,vertical=false) {
  for(let i=0;i<10;i++) {
    const a=i*Math.PI/10;
    if(vertical) b(c,x,y,z,2*r,.32*r,h,0,0,a);
    else b(c,x,y,z,2*r,h,.32*r,0,a);
  }
}

function dial(b,x,y,z,r) {
  disc(b,brass,x,y,z,r,.68,true);
  disc(b,cream,x,y,z,r*.89,.77,true);
  for(let i=0;i<12;i++) {
    const a=i*tau/12;
    b(ink,x+.71*r*Math.sin(a),y+.71*r*Math.cos(a),z,.064*r,.18*r,.85,0,0,-a);
  }
}

function clock({group,b,line,ball}) {
  const roof='#267472';
  b(wood,0,10.5,0,8,21,4.25);
  for(let i=0;i<7;i++) b(wood,0,21.36+i*.61,0,8-i,1,4.25);
  for(const y of [1,3,11,20.8]) b(brass,0,y,0,9,.74,5.03);
  for(const s of pair) {
    b(ink,3.54*s,10.56,0,.68,20.7,4.46);
    for(let i=0;i<6;i++) b(i%2?cream:gold,4.1*s,4.39+i,0,.27,.69,.69,.785);
    line(roof,0,26,0,s*5.42,20.6,0,1.11,6.27);
    line(gold,0,25.43,0,s*5.25,20.19,0,.26,6.37);
    b(ink,0,7.75,s*2.17,5.61,5.81,.24);
    for(const t of pair) {
      b(roof,t*2.14,7.77,s*2.37,1.28,4.92,.28);
      for(let i=0;i<5;i++) b(teal,t*2.14,6+i*.87,s*2.57,1.14,.32,.16);
    }
    b(ink,0,21.4,s*2.21,2.44,2.44,.2,0,0,.785);
    b(gold,0,21.4,s*2.37,1.56,1.56,.29,0,0,.785);
  }
  ball(gold,0,26.76,0,.71,.97,.71);
  dial(b,0,16,-2.15,3.74); dial(b,0,16,2.15,3.74);
  b(ink,0,5.27,2.86,6.54,.48,1.62);
  const hand=child(group,0,16,0,({b})=>{
    b(ink,0,1,0,.34,2.69,5.38); b(red,0,0,0,.57,.57,5.53);
  });
  b(ink,-.71,16.35,0,1.86,.43,5.25,0,0,-.46);
  const car=child(group,0,5.68,2.91,({b,ball})=>{
    b(red,0,.58,0,2.78,.73,.96);
    b(cream,-.21,1.1,0,1.51,.68,.87);
    b(ink,-.21,1.09,0,1.32,.46,.91);
    for(const s of pair) ball(ink,.86*s,.24,0,.37,.37,.71);
  });
  let time=0;
  return dt=>{
    time=(time+dt)%30;
    hand.rotation.z=-time*tau/30;
    // One dial revolution is an hour here. Roll forward through the shutters.
    car.position.z=1.36+1.53*Math.max(0,Math.min(1,3-Math.min(time,30-time)));
  };
}

function weighbridge({b,line}) {
  b(ink,0,.48,0,20,.96,6.1);
  b(steel,3,1.02,0,13.1,.21,5.66);
  for(let i=0;i<16;i++) b('#8399a4',-3+i*.8,1.15,0,.17,.09,5.25);
  for(const s of pair) for(let i=0;i<9;i++) b(i%2?gold:ink,-3+i*1.46,1.27,2.73*s,1.46,.42,.44);
  b(teal,-6.82,4.32,0,5.62,7,4.78);
  b(ink,-6.82,8,0,6.54,.68,5.8);
  for(const s of pair) {
    b('#86d7dd',-6.82,5.38,s*2.42,4.69,2.69,.21);
    b(cream,-6.82,5.38,s*2.55,.23,2.7,.21);
    b(cream,-6.82,3.94,s*2.56,5,.28,.59);
    b(ink,-6.82+2.81*s,3.52,0,.24,5.45,2.56);
    b(steel,-6.82+2.98*s,4.8,0,.11,2.06,2.12);
  }
  dial(b,-6.8,10.2,0,2.86);
  line(red,-6.8,10.2,0,-5.5,11.34,0,.23,.99);
}

function cat({group,b,ball,line}) {
  const yellow='#ffba21', face='#ffe07a';
  b(ink,0,.61,0,8.81,1.22,8.32);
  b(red,0,1.36,0,8.13,.81,7.91);
  ball(yellow,0,5.65,0,4.13,5.3,3.56);
  ball(face,0,5.16,1.1,3.42,4.45,2.83);
  ball(red,0,8.67,0,3.97,1.07,3.56);
  ball(yellow,0,11.5,0,4.76,4.02,3.93);
  for(const s of pair) {
    ball(yellow,s*2,2.48,1.49,1.91,1.21,2);
    ball(yellow,s*2.73,14.21,0,1.56,2.9,1.26,0,0,-s*.28);
    ball('#ff7969',s*2.8,14.49,.67,1,1.91,.83,0,0,-s*.28);
    ball(face,s*.64,10.7,3.17,1.38,.89,.66);
    for(const k of pair) {
      line(ink,1.51*s,12.64,3.31,1.51*s+k*.6,12.12,3.23-k*s*.24,.23);
      line(ink,s*2.29,10.91+k*.31,2.86,s*3.59,10.96+k*.57,2.48,.13);
    }
    ball('#f06c45',s*2.51,11.39,2.68,.56,.38,.27);
  }
  ball(red,0,11.31,3.78,.47,.32,.25);
  ball(brass,0,8.27,3.22,.92,.98,.9);
  b(ink,0,8.15,4.03,.84,.13,.12);
  ball(yellow,-2.52,6.1,2.4,1.4,2.09,1.54,0,0,-.53);
  ball(brass,-.67,5.38,3.52,1.74,2.42,.48,0,0,-.36);
  b(gold,-.66,5.27,4.01,1.34,1.34,.18,0,0,.78);
  for(let i=0;i<3;i++) ball(yellow,-2.4+i*.5,6.76,3.68,.42,.67,.49);
  for(let i=0;i<5;i++) ball(i%2?brass:yellow,-2+i*.86,3.85+i*.82,-2.86,.86,.95,.93);
  const paw=child(group,3.18,6.09,1.75,({b,ball})=>{
    ball(yellow,0,1.09,0,1.34,2.67,1.29);
    ball(face,0,3.3,0,1.38,1.66,1.45);
    b(red,0,2,0,2.28,.5,2.21);
    for(let i=-1;i<=1;i++) ball(yellow,i*.69,3.29,.88,.47,.83,.54);
  });
  let time=0;
  return dt=>{ time+=dt; paw.rotation.x=.05+.2*Math.sin(time*1.7); };
}

function spanner({b,ball,line}) {
  disc(b,cream,0,.82,0,4.14,1.64);
  disc(b,'#578447',0,1.71,0,3.81,.27);
  for(let i=0;i<21;i++) {
    const a=i*tau/21;
    ball(i%2?red:gold,3.21*Math.sin(a),2.18,3.21*Math.cos(a),.54,.63,.53);
  }
  b(steel,0,9,0,2.58,15,1.53);
  b('#667f99',0,10,0,1.14,10,1.64);
  for(const s of pair) {
    line(steel,0,16,0,s*2.92,18.62,0,1.89,1.65);
    line(steel,s*2.77,18.17,0,s*2.77,22.44,0,1.83,1.65);
    line(cream,s*3.58,19,0,s*3.58,22.41,0,.23,1.7);
  }
  disc(b,steel,0,4,0,2.42,1.56,true); disc(b,ink,0,4,0,1.23,1.64,true);
}

function taxi({group,b,ball}) {
  b(ink,0,1,0,3,2,2.92); b(teal,0,9,0,1.1,18,1.1);
  for(const y of [3,4,13.34,14.28]) b(gold,0,y,0,1.26,.48,1.26);
  b(ink,0,15,0,10.81,1.14,4.5);
  draw(group,({b})=>{
    b('#ffca39',0,17.74,0,8.89,4.4,3.66);
    for(const s of pair) b('#ffca39',4.54*s,17.47,0,1.4,3.88,3.58,0,0,s*.3);
  },luminous);
  for(const s of pair) {
    sign(group,'TAXI',teal,0,18,s*1.87,7.85,2.69).rotation.y=s<0?Math.PI:0;
    ball(gold,4.57*s,14.71,0,.71,.86,.72);
  }
  for(let i=-5;i<=5;i++) b(i%2?ink:cream,i*.81,15.96,0,.81,.78,3.81);
}

function routeMap({group,b}) {
  for(const s of pair) {
    b(teal,5.21*s,5.48,0,.83,10.96,.9);
    b(ink,5.21*s,.93,0,2,1.86,2.26);
  }
  b(ink,0,8,0,14.75,9,1.35); b(teal,0,12.76,0,15.8,.63,2.19);
  panel(group,13.85,8.14,8,.71,(g,w,h)=>{
    g.fillStyle='#fff0cc'; g.fillRect(0,0,w,h);
    g.fillStyle='#8ed6ed'; g.fillRect(544,0,w,156); g.fillRect(616,0,w,h);
    g.lineWidth=7; g.strokeStyle='#e1cfad';
    for(let x=0;x<616;x+=54) for(let y=0;y<h;y+=54) g.strokeRect(x,y,54,54);
    for(const [i,[x,y]] of [[72,186],[325,40],[331,231],[345,410],[555,276],[511,80],[711,155]].entries()) {
      g.strokeStyle=colors[i]; g.lineWidth=17; g.beginPath(); g.moveTo(331,231);
      g.lineTo(x,(y+231)/2); g.lineTo(x,y); g.stroke();
      g.fillStyle=cream; g.beginPath(); g.arc(x,y,18,0,tau); g.fill(); g.stroke();
    }
  });
  b(ink,0,3.09,0,11.13,1.52,1.3);
  draw(group,({ball})=>{
    for(let i=-3;i<=3;i++) for(const s of pair) {
      ball(colors[i+3],i*1.59,3.09,s*.69,.57,.57,.36);
      ball(cream,i*1.59-.1,3.22,s*.96,.18,.16,.12);
    }
  },luminous);
}

function fountain({group,b,ball,line},cup) {
  const water='#3ec1df', spray='#abf6ff', base=cup?ink:teal;
  disc(b,base,0,.64,0,4.15,1.28);
  disc(b,cream,0,1.36,0,4.21,.54);
  disc(b,water,0,1.68,0,3.8,.23);
  for(let i=0;i<12;i++) {
    const a=i*tau/12,x=3.97*Math.cos(a),z=3.97*Math.sin(a);
    ball(gold,x,1.75,z,.38,.4,.38);
  }
  if(cup) {
    disc(b,brass,0,2.46,0,1.99,1.76);
    disc(b,steel,0,5.32,0,.69,4.73);
    for(let i=0;i<8;i++) disc(b,i===7?cream:steel,0,7+i*.74,0,1.49+Math.sqrt(i)*.56,.81);
    for(const s of pair) {
      line(steel,s*2.56,11.65,0,s*4.12,11.65,0,.69);
      line(steel,s*4.12,11.99,0,s*3.99,9.21,0,.69);
      line(steel,s*3.99,9.21,0,s*2.19,8.02,0,.69);
      b(brass,0,10.14,s*2.71,1.67,1.67,.37,0,0,.785);
    }
    disc(b,water,0,12.61,0,2.79,.21);
  } else {
    disc(b,cream,0,3,0,.88,3);
    disc(b,brass,0,4.47,0,2.31,.59);
    disc(b,water,0,4.79,0,2.06,.22);
  }
  const high=cup?12.8:4.97;
  for(let i=0;i<8;i++) {
    const a=(i+.5)*tau/8, x=Math.cos(a),z=Math.sin(a);
    line(spray,x*(cup?2.67:1.83),high,z*(cup?2.67:1.83),x*3.34,high-.35,z*3.34,.26);
    line(water,x*3.34,high-.35,z*3.34,x*3.49,1.8,z*3.49,.39);
  }
  const jets=child(group,0,high,0,({ball})=>{
    for(let i=0;i<12;i++) {
      const a=i*tau/12, h=i%2?1.36:2.25;
      ball(spray,.58*Math.cos(a),h/2,.58*Math.sin(a),.29,h,.29);
      ball(cream,.76*Math.cos(a),h*1.83,.76*Math.sin(a),.17,.27,.17);
    }
  });
  const drops=child(group,0,0,0,({ball})=>{
    for(let i=0;i<8;i++) {
      const a=(i+.5)*tau/8;
      ball(spray,3.45*Math.cos(a),i%3*.45,3.45*Math.sin(a),.29,.51,.29);
    }
  });
  let time=0;
  return dt=>{
    time+=dt; jets.scale.y=.86+.2*Math.sin(time*3);
    drops.position.y=high-1-(high-2)*((time*.83)%1)**2;
  };
}

function compass({b,ball}) {
  disc(b,brass,0,.32,0,3.93,.64); disc(b,ink,0,.68,0,3.62,.13);
  for(let i=0;i<7;i++) {
    const a=i*tau/7,x=Math.sin(a),z=Math.cos(a);
    b(gold,1.53*x,.79,1.53*z,.39,.13,2.76,0,a);
    b(cream,2.49*x,.81,2.49*z,.57,.15,.57,0,a+.785);
    b(colors[i],3.15*x,.85,3.15*z,1.13,.26,.83,0,a);
    // Seven little floral crests match the colors of the direction boards.
    const petals=3+i;
    for(let j=0;j<petals;j++) {
      const angle=j*tau/petals;
      ball(cream,3.15*x+.21*Math.sin(angle),1,3.15*z+.21*Math.cos(angle),
        .108,.07,.19,0,angle);
    }
    ball(gold,3.15*x,1,3.15*z,.11,.11,.11);
  }
  ball(gold,0,.87,0,.74,.4,.74);
}

function barn({group,b,line}) {
  b(ink,0,.36,0,16,.72,15);
  b(wood,0,5,-6.9,15,10,.89);
  for(const z of [-6.13,7.71]) {
    const plates=new T.Group();
    plates.position.z=z; group.add(plates);
    panel(plates,13.24,1.07,z<0?6.86:9.98,.01,(g,w,h)=>{
      g.fillStyle=cream; g.textAlign='center'; g.textBaseline='middle';
      g.font='bold 54px sans-serif';
      for(let i=0;i<3;i++) for(const s of pair)
        g.fillText(String(27+i*8+s),w*(.5+s*(2.31+i*2)/13.24),h*.54);
    });
  }
  for(const s of pair) {
    b(red,s*7.16,5,0,.71,10,14);
    for(let i=-6;i<=6;i++) {
      b('#b32d2e',s*7.59,5,i,.28,10,.18);
      b(red,i*1.14,5,-7.35,1.04,10,.25);
    }
    for(const z of [-6.9,6.9]) {
      b(cream,s*7.32,5,z,.79,10,.8);
      b(cream,0,9.81,z,15.29,.69,1);
      for(let i=0;i<8;i++) b(red,0,10.52+i*.67,z,14-i*1.8,.74,.57);
      b(cream,0,12.03,z,3.19,3.19,.79); b(ink,0,12.03,z,2.41,2.41,.94);
      line(cream,0,15.74,z,s*8.33,9.73,z,.72,1.29);
    }
    line(ink,0,16.28,0,s*8.65,10.06,0,.95,16.12);
    for(let i=-3;i<=3;i++) line('#536178',0,16.78,i*2.4,s*8.65,10.54,i*2.4,.22);
    b(red,5.57*s,4.98,6.96,3.34,8.88,.48);
    b('#bd292c',5.58*s,4.98,7.42,4.49,8.9,.55);
    for(const t of pair) {
      b(cream,5.58*s+t*2.11,4.98,7.78,.26,8.94,.27);
      line(cream,s*5.58-2*t,1.02,7.78,s*5.58+2*t,8.91,7.78,.33);
    }
    for(let i=0;i<3;i++) {
      const x=(2.31+2*i)*s,c=[teal,brass,ink][i];
      b(c,x,6.86,-6.32,1.94,1.32,.3);
      b(c,x,9.98,7.49,1.97,1.18,.4);
      b(cream,x,7.35,-7.57,1.44,1.27,.29);
      b(ink,x,7.35,-7.75,1.03,.38,.12);
    }
  }
  const car=buildCar('pickup','#ef9135');
  car.rotation.y=-Math.PI/2; car.scale.setScalar(.82); car.position.y=.74; group.add(car);
}

const glass=new T.MeshStandardMaterial({transparent:true,opacity:.19,color:'#55e7fc',depthWrite:false});
function museum({group,b,ball}) {
  b(ink,0,.57,0,16,1.14,17);
  disc(b,teal,0,1.49,0,7.12,.81); disc(b,cream,0,1.97,0,6.73,.36);
  for(const s of pair) {
    for(const x of [-7.52,7.52]) b(steel,x,6.27,7.7*s,.54,12.54,.54);
    b(ink,0,11.9,7.68*s,15.79,1.41,.69);
    b(teal,7.56*s,11.9,0,.7,1.41,15.98);
    for(const k of pair) b(steel,7.43*s,6.11,k*2.86,.28,10.91,.32);
    for(let j=-2;j<3;j++) ball(gold,j*2.37,11.78,s*8.1,.42,.41,.24);
    for(const y of [12.82,13.49]) b(cream,0,y,7.69*s,16.38,.38,1.28);
  }
  for(let i=-2;i<=2;i++) b(ink,i*3.78,12.44,0,.27,.43,15.64);
  draw(group,({b})=>{
    for(const s of pair) {
      b('#8cffff',0,6.22,s*7.63,15,10.7,.18);
      b('#8cffff',7.51*s,6.22,0,.18,10.7,15);
    }
    b('#8cffff',0,12.34,0,15,.21,15);
  },glass);
  const car=buildCar('super','#ff4732');
  car.position.y=2.17; car.scale.setScalar(.89); group.add(car);
  return dt=>{car.rotation.y+=dt*.36;};
}

function mapleSteps({group,b,ball}) {
  for(let i=0;i<11;i++) {
    const h=(i+1)*.58, z=10-i*2;
    b('#858480',0,h/2,z,11,h,2);
    for(const k of [-1,0,1]) b('#cbc5b8',k*3.57,h,z,3.47,.29,1.93);
    for(const s of pair) {
      const x=s*4.92;
      b('#6c777d',x,h+.39,z,1.2,.78,2);
      if(i%3===1) {
        b(wood,x,h+2.9,z,.42,5.8,.42);
        b(ink,x,h+5.62,z,1.55,.34,1.55);
        ball(red,x,h+4.31,z,1.36,1.7,1.36);
        for(const y of [3,5.62]) b(ink,x,h+y,z,1.56,.32,1.58);
        for(let j=-1;j<=1;j++) b('#ff8454',x,h+4.31+j*.6,z,2.03,.13,1.97);
      }
    }
    for(const s of pair) ball(i%3?'#e43d25':gold,s*(1+i%3),h+.21,z+s*.38,.53,.06,.4,0,i);
  }
  draw(group,({ball})=>{
    for(const s of pair) for(const i of [1,4,7,10])
      ball('#ffac54',4.92*s,(i+1)*.58+4.3,10-i*2,1.13,1.53,1.47);
  },luminous);
}

const beamMaterial=new T.MeshBasicMaterial({color:'#fff59e',transparent:true,opacity:.19,depthWrite:false});
function harborLight({group,b,line,ball}) {
  // A square daymark with a copper roof, shorter than the red conical beacon.
  b(ink,0,1.1,0,12,2.2,12);
  for(let j=0;j<5;j++) b(j%2?cream:teal,0,3.61+j*3.02,0,8-j*.68,3.05,8-j*.68);
  for(const s of pair) {
    b(ink,0,4.27,4.05*s,2.64,4.39,.39);
    b(gold,.77,4.01,4.32*s,.34,.34,.34);
    for(const t of pair) {
      b(ink,4.52*s,18.51,4.52*t,.29,2.89,.29);
      b(ink,s*2.24,20.1,t*2.24,.48,5.91,.48);
      b(ink,0,19.7,t*4.52,9.34,.32,.31);
      b(ink,t*4.52,19.7,0,.31,.32,9.34);
      line(ink,0,12,2.48*t,4.31*s,17,2.48*t,.47);
    }
    for(let i=0;i<3;i++) b(ink,(3.71-i*.34)*s,6.47+i*3.02,0,.29,1.44,1.19);
  }
  b(ink,0,17.26,0,10,.86,10);
  for(let j=0;j<4;j++) b(j===0?ink:teal,0,22.8+j*.68,0,7.9-1.7*j,.74,7.9-1.7*j);
  ball(gold,0,25.58,0,.68,.77,.68);
  draw(group,({b})=>b('#ffdc59',0,20.12,0,4.41,4.32,4.41),luminous);
  const rotor=new T.Group(); group.add(rotor);
  const ray=new T.Mesh(new T.CylinderGeometry(6,.98,36,12,1,true),beamMaterial);
  ray.rotation.z=-Math.PI/2; ray.position.set(20,20.5,0); rotor.add(ray);
  draw(rotor,({ball})=>ball('#fffdd1',2.41,20.5,0,.9,1.56,1.54),luminous);
  return dt=>{rotor.rotation.y+=dt*.57;};
}

function bull({b,ball,line}) {
  const straw='#edae42', rope='#9d5523', sun='#ffda76';
  b(wood,0,.5,0,15.3,1,5.83);
  for(const s of pair) for(const t of pair) {
    const x=3.11*s-1.23,z=1.56*t;
    b(straw,x,3.2,z,1.54,4.81,1.59);
    for(const y of [1.43,2.64,4.13]) b(rope,x,y,z,1.62,.4,1.67);
  }
  ball(straw,-1.38,7,0,6.38,4.13,3.32);
  // Woven courses wrap the belly and are cinched by two dark rope hoops.
  for(let i=0;i<16;i++) {
    const a=i*tau/16, z=2.41*Math.cos(a),y=7+3.26*Math.sin(a);
    b(i%2?sun:straw,-1.35,y,z,8.6,1.39,.84,a);
    for(const x of [-4.14,1.23]) b(rope,x,y,z,.47,1.49,.96,a);
  }
  line(rope,-5.46,8.14,0,-7.21,4.83,0,.43);
  ball(straw,-7.14,4.43,0,.56,1.22,.67);
  ball(straw,3.77,8.14,0,3.67,3.63,2.75);
  ball('#c57931',5.88,6.74,0,2.11,1.7,2.26);
  b(red,2.48,6.8,0,.76,6.33,5.15,0,0,-.21);
  for(const s of pair) {
    ball(ink,5.22,8.78,2.01*s,.47,.55,.4);
    ball(ink,7.39,6.96,.89*s,.29,.39,.34);
    ball(rope,3.24,9.75,2.33*s,1.43,.7,.83);
    line(cream,4.2,10.22,1.42*s,4.42,11.67,2.41*s,.96);
    line(cream,4.42,11.55,2.41*s,4.01,13.22,2.55*s,.6);
    for(let i=-3;i<=3;i++) b(sun,i*.91-1.36,10.58,.35*s,.47,1.31,.66,0,0,.43);
  }
  ball(gold,3.36,3.8,0,1.16,1.14,1.21);
}

function neonCar({group,b,line}) {
  const pink='#ff3e99', ice='#53ffff';
  for(const s of pair) {
    b(ink,10*s,1.8,0,1.34,3.6,4.8);
    line(ink,10*s,.39,1.96,7*s,4,0,.79);
  }
  b(ink,0,8.61,0,30.42,12.77,1.21);
  draw(group,({b,line})=>{
    const trace=(c,points,r)=>{
      for(let j=1;j<points.length;j++) line(c,...points[j-1],0,...points[j],0,r,1.64);
    };
    trace(pink,[[-13,6],[-13.5,10],[-9,10.5],[-5,12.8],[2,12.8],[7,10],[12,9],[14,6],[11,6]],.69);
    trace(pink,[[-13,6],[-10.6,6]],.67); trace(pink,[[-5.2,6],[5.2,6]],.67);
    trace(ice,[[-6.4,10],[-4.4,11.59],[1.78,11.59],[4.35,10],[-6.4,10]],.42);
    b(cream,11.68,8.1,0,2,.66,1.69); b(gold,-12.13,8.67,0,1.9,.79,1.69);
    for(const y of [2.59,14.65]) b(pink,0,y,0,30.52,.4,1.47);
    for(const x of [-8,8]) for(let j=0;j<16;j++) {
      const a=j*tau/16;
      b(ice,x+2.19*Math.sin(a),6.21+2.19*Math.cos(a),0,.93,.51,1.78,0,0,-a);
    }
  },luminous);
  const wheels=pair.map(s=>child(group,8*s,6.21,0,({b})=>{
    for(let j=0;j<5;j++) {
      const a=j*tau/5;
      b(j?cream:gold,.92*Math.sin(a),.92*Math.cos(a),0,.43,1.64,1.76,0,0,-a);
    }
  },luminous));
  return dt=>{for(const wheel of wheels) wheel.rotation.z-=dt*1.46;};
}

function snowGarden({group,b,ball}) {
  const snow='#f0faff', frost='#9cbad6';
  b(frost,0,.13,0,15.77,.39,12.82);
  for(let i=-1;i<=1;i++) for(const s of pair) {
    const x=i*5.09,z=3.22*s;
    ball(snow,x,.55,z,2.84,3.44,2.82);
    for(const k of pair) {
      ball('#637aa0',x,1.22,z+2.11*k,1.35,1.98,.64);
      for(const t of pair) ball(snow,x+1.25*t,.96,z+2*k,.57,1.64,.73);
    }
  }
  draw(group,({ball})=>{
    for(let i=-1;i<=1;i++) for(const s of pair) for(const t of pair) {
      const z=3.22*s+2.36*t;
      ball('#ff963d',i*5.09,1.21,z,1.09,1.67,.54);
      ball('#fff694',i*5.09,1,z+.3*t,.62,1.16,.37);
    }
  },luminous);
}

function shellStage({group,b,line,ball}) {
  const white='#fffdf4', coral='#fc8775';
  disc(b,teal,0,.7,0,8.82,1.69);
  disc(b,cream,0,1.64,0,8.92,.49);
  disc(b,'#de975d',0,1.93,0,8.34,.31);
  for(const s of pair) {
    b(ink,s*5.73,3.66,2.19,2.22,3.17,2.2);
    for(const y of [3.2,4.52]) disc(b,steel,s*5.73,y,3.34,.52,.2,true);
    for(let i=0;i<4;i++) ball(gold,7*s,2.33,3-i*2,.34,.33,.35);
  }
  // Two curved halves of each fluted rib meet at a raised seam. The high
  // scalloped lip bends out over the deck from a common hinge at the back.
  const vertices=[],tints=[];
  const point=(i,j)=>{
    const a=(i-9)*.139, t=j/8, fold=i%2?.83:0;
    return [9.62*Math.sin(a)*t,2+Math.sin(t*1.61)*(8+5.77*Math.cos(a)+fold),
      -6.8+(8.97+fold)*t*t+.79*t*Math.cos(a)];
  };
  for(const s of pair) line(white,s*6.19,2.07,-1.69,...point(s<0?0:18,7),.4);
  for(let i=0;i<18;i++) for(let j=0;j<8;j++) {
    const a=point(i,j),d=point(i,j+1),c=point(i+1,j+1),v=point(i+1,j);
    const shade=new T.Color(i%2?white:'#ffdcd0');
    for(const p of [a,d,c,a,c,v]) { vertices.push(...p); tints.push(...shade.toArray()); }
    if(i%2===0) line(white,...a,...d,.25);
    if(j===7) line(coral,...d,...c,.31);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  geo.computeVertexNormals();
  const shell=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}));
  shell.castShadow=shell.receiveShadow=true; group.add(shell);
  ball(white,0,3.56,-4.35,1.79,1.89,1.77);
}

const models={
  'flower-beds':flowerBeds,'start-gate':gate,mural,signpost,'stone-lions':lions,
  'cuckoo-clock':clock,weighbridge,'golden-cat':cat,'giant-spanner':spanner,
  'taxi-lantern':taxi,'route-map':routeMap,'hotel-fountain':kit=>fountain(kit,false),
  'maple-lanterns':mapleSteps,'harbor-light':harborLight,'straw-bull':bull,
  'neon-car':neonCar,'snow-lanterns':snowGarden,'shell-stage':shellStage,
  compass,'barn-hall':barn,'motor-museum':museum,'trophy-fountain':kit=>fountain(kit,true),
};

export function makeLandmark(id) {
  const [x,z,yaw=0,y=0,scale=1]=locations[id], group=new T.Group();
  group.position.set(x,y,z); group.rotation.y=yaw; group.name=id;
  const model=new T.Group(); model.scale.setScalar(scale); group.add(model);
  const move=draw(model,models[id]);
  move?.(0);
  // Measure the physical structure for the orbit camera, excluding the light beam.
  const bounds=new T.Box3();
  group.updateMatrixWorld(true);
  group.traverse(m=>{
    if(m.isMesh && m.material!==beamMaterial) bounds.expandByObject(m);
  });
  if(bounds.max.y>17) group.userData.solids=[bounds];
  return {group,move,height:bounds.max.y-y};
}

// A brief fan of glints marks the site even when the reward is small.
// Loaded rewards never need this batch.
function glints(id,{group,height}) {
  const dots=new T.Group();
  draw(dots,({b})=>{
    const spots=id==='flower-beds' ? [-94,-57,58,95].flatMap(x=>[[x,-10],[x,10]]) :
      id==='stone-lions' ? [[0,-19],[0,19]] : [[0,0]];
    for(const [x,z] of spots) for(let i=0;i<6;i++) {
      const a=i*tau/6, k=i%2?.7:1;
      b(i%2?cream:gold,x+Math.cos(a)*4,1+1.6*(i%3),z+Math.sin(a)*3,k,1.7*k,k,0,.78,.48);
    }
  },luminous);
  dots.position.y=height;
  group.add(dots);
  return dots;
}

export function goalScenery(scene,reduced) {
  const cache=new Map();
  let current;
  function sync(town) {
    const earned=new Set(town.goals ? landmarks(town).map(l=>l.id) : []);
    for(const id of earned) if(!cache.has(id)) {
      const model=makeLandmark(id);
      model.group.visible=false; scene.add(model.group); cache.set(id,model);
    }
    for(const [id,m] of cache) {
      const show=earned.has(id);
      if(town!==current || show!==m.group.visible) {
        m.age=show && town===current && !reduced ? 0 : 1;
        if(!m.age) m.glints ??= glints(id,m);
        if(m.glints) {
          m.glints.visible=!m.age;
          m.glints.position.y=m.height;
          m.glints.scale.y=1;
        }
        m.group.scale.y=m.age ? 1 : .85;
        m.group.visible=show;
      }
    }
    current=town;
  }
  function animate(dt) {
    if(reduced) return;
    for(const m of cache.values()) if(m.group.visible) {
      if(m.age<1) {
        const t=m.age=Math.min(1,m.age+dt/.66);
        m.group.scale.y=1-.15*(1-t)**2*Math.cos(5*t);
        m.glints.position.y=m.height+6*t;
        m.glints.scale.y=1-t*t;
        m.glints.visible=t<1;
      }
      m.move?.(dt);
    }
  }
  return {sync,animate};
}
