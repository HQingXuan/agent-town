// Goal rewards. Coordinates are in town space. Each model is built once, in local
// coordinates with its front facing +Z. The flat map uses the same addresses.
import * as T from '../vendor/three/three.module.min.js';
import { batch, sign } from './district.js';
import { landmarks } from './goals.js';
import { regions } from './regions.js';

const cream='#fff4d9', ink='#25344c', red='#e94336', gold='#ffb52a', teal='#188b87';
const wood='#a35834', brass='#bf782e', steel='#b9d0df', pair=[-1,1], tau=2*Math.PI;
const colors=['#d4462b','#3f86b9','#d95282','#71a032','#199a9c','#8456ba','#e9881e'];
const luminous=new T.MeshBasicMaterial();

export const locations={
  'flower-beds':[0,0], 'start-gate':[-161.5,0,Math.PI/2], mural:[-64,-85.8],
  signpost:[-14,-24.5], 'stone-lions':[73,0],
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
function panel(group,w,h,y,z,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=768; canvas.height=Math.round(768*h/w);
  const ctx=canvas.getContext('2d');
  paint(ctx,canvas.width,canvas.height);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
  const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
  for(const s of pair) {
    const m=face.clone(); m.position.set(0,y,s*z); m.rotation.y=s<0?Math.PI:0; group.add(m);
  }
}

function mural({group,b}) {
  b(ink,0,6.3,0,34,12.6,1.24);
  for(const y of [1,12.6]) b('#e4bb81',0,y,0,34.56,.66,2.1);
  for(const x of [-16.8,16.8]) b(wood,x,6.41,0,.79,12.8,1.97);
  panel(group,32.6,10.8,6.8,.65,(g,w,h)=>{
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
    for(const t of pair) sign(group,r.kanji,c,.37*s,y,.7*t,5.7,1.92).rotation.y=t<0?Math.PI:0;
  }
}

function lions({group}) {
  for(const side of pair) {
    const lion=child(group,0,0,19*side,({b,ball})=>{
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

const models={'flower-beds':flowerBeds,'start-gate':gate,mural,signpost,'stone-lions':lions};

export function makeLandmark(id) {
  const [x,z,yaw=0,y=0]=locations[id], group=new T.Group();
  group.position.set(x,y,z); group.rotation.y=yaw; group.name=id;
  const move=draw(group,models[id]);
  const bounds=new T.Box3().setFromObject(group);
  if(bounds.max.y>22) group.userData.solids=[bounds];
  return {group,move};
}

export function goalScenery(scene,reduced) {
  const cache=new Map();
  let current;
  function sync(town) {
    const earned=new Set(town.goals ? landmarks(town).map(l=>l.id) : []);
    for(const id of earned) if(models[id] && !cache.has(id)) {
      const model=makeLandmark(id);
      model.group.visible=false; scene.add(model.group); cache.set(id,model);
    }
    for(const [id,m] of cache) {
      const show=earned.has(id);
      if(town!==current || show!==m.group.visible) {
        m.age=show && town===current && !reduced ? 0 : 1;
        m.group.scale.y=m.age ? 1 : .85;
        m.group.visible=show;
      }
    }
    current=town;
  }
  function animate(dt) {
    for(const m of cache.values()) if(m.group.visible) {
      if(m.age<1) {
        const t=m.age=Math.min(1,m.age+dt/.66);
        m.group.scale.y=1-.15*(1-t)**2*Math.cos(5*t);
      }
      m.move?.(dt);
    }
  }
  return {sync,animate};
}
