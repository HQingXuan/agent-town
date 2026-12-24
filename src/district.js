// Sakuragawa. Static street furniture is batched by primitive, independent of player lots.
import * as T from '../vendor/three/three.module.min.js';
import { rng } from './race.js';

const ivory = '#fff5da', slate = '#41536a', dark = '#2d3c51', wood = '#a86b45';
const curb = '#dedbd0', asphalt = '#687481', yellow = '#ffbd36';
const signs = new Map();
export function sign(parent, text, bg, x, y, z, w, h, vertical = false) {
  const key = [text,bg,vertical].join();
  if (!signs.has(key)) {
    const c = document.createElement('canvas');
    c.width = vertical ? 96 : 512; c.height = vertical ? 384 : 112;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg; ctx.fillRect(0,0,c.width,c.height);
    ctx.fillStyle = '#fffced'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font = '900 73px "Hiragino Sans","Yu Gothic",sans-serif';
    if (vertical) [...text].forEach((ch,i) => ctx.fillText(ch,48,(i+.5)*384/text.length,84));
    else ctx.fillText(text,256,59,476);
    const map = new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
    signs.set(key,new T.MeshBasicMaterial({map}));
  }
  const mesh = new T.Mesh(new T.PlaneGeometry(w,h),signs.get(key));
  mesh.position.set(x,y,z); parent.add(mesh);
  return mesh;
}

const cube=new T.BoxGeometry(), crown=new T.IcosahedronGeometry(1,0);
const scenery=new T.MeshStandardMaterial({roughness:.92,flatShading:true});
const unit=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5));
// Volumes of everything built in the visible parts of the scene.
export const solidsIn = scene => [scene,...scene.children.filter(o=>o.visible)].flatMap(o=>o.userData.solids ?? []);
export function batch(parent, shadows=true, material=scenery) {
  const boxes=[], crowns=[], matrix = new T.Object3D();
  function put(list,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    matrix.position.set(x,y,z); matrix.scale.set(w,h,d); matrix.rotation.set(rx,ry,rz);
    matrix.updateMatrix(); list.push([matrix.matrix.clone(),new T.Color(color)]);
  }
  function flush(list, geometry) {
    if (!list.length) return;
    const mesh=new T.InstancedMesh(geometry,material,list.length);
    list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
    mesh.castShadow=mesh.receiveShadow=shadows; parent.add(mesh);
  }
  // Call before drawing a building and call the result after it: the camera stays out of that volume.
  function solid() {
    const from=boxes.length;
    return () => {
      const bounds=new T.Box3();
      for (const [m] of boxes.slice(from)) bounds.union(unit.clone().applyMatrix4(m));
      (parent.userData.solids ||= []).push(bounds);
    };
  }
  return { solid, box:(...args)=>put(boxes,...args), ball:(...args)=>put(crowns,...args),
    finish(){ flush(boxes,cube); flush(crowns,crown); } };
}

// Service alley side, also used by the hillside row houses and waterfront shops.
export function rearFacade(b,x,y,z,w,h) {
  const side=w*.26;
  b('#a5b0b2',x+w*.43,y+h/2,z-.37,.56,h,.58);
  b(slate,x-side,y+3.31,z-.24,4.5,6.6,.48);
  b('#90b4bd',x-side,y+4.64,z-.56,3.42,2.6,.2);
  b('#d9d2bc',x-side,y+6.94,z-1,5.8,.5,2.3);
  b('#e1e5df',x+side,y+2.66,z-.85,4.7,3.4,1.8);
  for(let j=0;j<4;j++) b('#708596',x+side,y+1.88+j*.52,z-1.82,3.4,.3,.23);
  for(let k=10;k<h-1;k+=7) for(const s of [-1,1]) {
    b('#608499',x+s*side,y+k,z-.23,w*.28,3.62,.53);
    b(ivory,x+s*side,y+k-1.85,z-.51,w*.32,.41,1.18);
    b('#d8decf',x+s*side,y+k,z-.57,.29,3.6,.19);
  }
}

export function district(scene) {
  const r=rng(427), pick=xs=>xs[Math.floor(r()*xs.length)];
  const {box:b,ball,finish,solid}=batch(scene);
  const ground=(color,x,z,w,d,h=.12)=>b(color,x,h-.05,z,w,.1,d);
  b('#c7c4b9',0,-1,7,384,2,394);
  // A shopping avenue, a north-south boulevard and smaller residential streets.
  const cross=[-149,0,149], rows=[-95,0,85,161];
  for(const z of rows) {
    const width = z===0?19:14;
    ground(asphalt,0,z,384,width);
    for(const s of [-1,1]) {
      ground(curb,0,z+s*(width/2+2.3),384,4.6,.31);
      ground('#f9efdc',0,z+s*(width/2-.85),384,.32,.2);
      for(let x=-189;x<190;x+=6) ground('#c6c4bc',x,z+s*(width/2+2.35),.11,4.6,.34);
    }
    for(let x=-189;x<190;x+=9) if(cross.every(cx=>Math.abs(cx-x)>17))
      ground(z===0?'#f6bc51':ivory,x,z,5,.36,.22);
  }
  for(const x of cross) {
    ground(asphalt,x,0,16,495,.39);
    for(const s of [-1,1]) {
      for(const [z,d] of [[-165,122],[-48,71],[44,61],[123,54],[205,68]]) {
        ground(curb,x+10*s,z,4,d,.46);
        ground(ivory,x+7.1*s,z,.34,d,.45);
        ground('#e7b657',x+9.2*s,z,.58,d,.51);
      }
    }
    for(let z=-190;z<185;z+=9) if(rows.every(z0=>Math.abs(z0-z)>16)) ground(ivory,x,z,.38,4,.47);
    for(const z of rows) {
      if(z===161) continue;
      const half=z===0?9.5:7;
      for(const s of [-1,1]) {
        for(let i=-3;i<=3;i++) {
          ground(ivory,x+i*2,z+s*(half+3.1),1.13,4.3,.54);
          ground(ivory,x+11*s,z+i*2.28,4.4,1.25,.55);
        }
        ground(ivory,x+3.6*s,z+s*(half+6.7),6.8,.67,.55);
        ground(ivory,x+14.5*s,z-3.7*s,.72,7,.55);
        const px=x+10*s, pz=z+s*(half+1.9);
        b(slate,px,5.2,pz,.48,10.4,.48);
        b(slate,px-2.6*s,10,pz,5.5,.36,.35);
        b('#354251',px-4*s,9.7,pz,4.3,1.7,.83);
        for(let k=-1;k<2;k++) ball(k===-1?'#52f8b9':'#586275',px-4*s+k*1.17,9.7,pz+.46,.48,.48,.23);
      }
    }
  }
  // A raised footway, storm drains, tactile strips and street trees.
  for (const side of [-1,1]) {
    for(const x of [-113,-38,38,113]) {
      ground('#efbf54',x,side*12.6,49,.72,.45);
      for(let j=0;j<6;j++) ground('#91989a',x-17+j*.38,side*9.3,.2,1.13,.32);
    }
  }
  function tree(x,z,pink=false,k=1) {
    const colors=pink?['#fcadbc','#ffd0d0','#f39cae','#ffdfda','#ffbdca']:['#59ac78','#89bd60','#71b45f','#469477'];
    b(wood,x,4*k,z,1.1*k,8*k,1.15*k);
    for(const s of [-1,1]) b(wood,x+s*1.3*k,6.8*k,z,.62*k,4*k,.65*k,0,0,-s*.65);
    for(let i=0;i<12;i++) {
      const a=2.4*i, rad=(i%4)*1.24*k, size=(2.8+r()*1.6)*k;
      ball(pick(colors),x+Math.cos(a)*rad,(11.8-i%4*1.13+r())*k,z+Math.sin(a)*rad,
        size,size*.88,size*.94,r(),r(),r());
    }
    if(pink) for(let i=0;i<14;i++) ground('#ffced1',x+r()*12-6,z+r()*7-3.5,.56,.38,.65);
  }
  function planter(x,z,pink=false,k=.82) {
    b('#f4ecda',x,.54,z,4.3,.89,3.9); b('#6e9462',x,1,z,3.9,.4,3.4); tree(x,z,pink,k);
  }
  for(const s of [-1,1]) {
    for(const x of [-135,-70,-18,18,83,135]) planter(x,13*s,(x===-70||x===135||x===18)&&s<0 || x===83&&s>0,.7+r()*.35);
    for(const z of [-72,-35,38,67,135]) planter(11*s,z,z===38,.78);
    for(const x of [-124,-92,-38,43,115]) planter(x,78*s,x===43||x===-124,.94);
  }
  // Slim utility poles and catenary-like cables, kept off the center of the plots.
  for (const z of [-80,77]) {
    for(let x=-180;x<=180;x+=60) {
      b('#73757b',x,10,z,.95,20,.95);
      for(const h of [16,19]) b(slate,x,h,z,.5,.46,5);
      b('#9cabb3',x+.73,14.3,z,1.6,3,1.6);
      for(let i=0;i<6;i++) for(const shift of [-1.8,1.8]) {
        const sag=t=>1.4*Math.sin(t*Math.PI/6), dy=sag(i)-sag(i+1);
        b('#4d565e',x+i*10+5,19-(sag(i)+sag(i+1))/2,z+shift,10.1,.115,.115,0,0,Math.atan2(dy,10));
      }
    }
  }
  function vending(x,z) {
    b('#e44742',x,3.5,z,4.3,7,3.2);
    b('#fdfbe5',x,4.9,z+1.63,3.8,3.3,.16);
    for(let i=0;i<5;i++) for(let j=0;j<2;j++)
      b([slate,yellow,'#e45b49','#6cbcca','#4ea37c'][i],x-1.4+i*.7,4.15+j*1.43,z+1.76,.47,1,.15);
    b(dark,x,1.4,z+1.7,2.7,.64,.16);
  }
  const stores=[['喫茶 つばき','#a9573e'],['花屋','#e77d91'],['らーめん','#df4b38'],['青空書店','#317988'],['パン工房','#c98435'],['自転車','#3371ab'],['小春薬局','#3b907f'],['寿司','#263f68'],['さくら湯','#4d6b9a'],['お弁当','#ce5944']];
  const walls=['#ffe5bc','#f6ebd9','#f8f2e6','#d5e3dc','#ffd2ba','#eddcca','#f6e5c4'];
  const roofs=['#4c6479','#4e7284','#497575','#9d6050','#566279'];
  function house(x,z,w,d,floors,style,shop=false) {
    const built=solid();
    const h=8+floors*7, wall=pick(walls), roof=pick(roofs), f=z+d/2;
    const [label,accent]=stores[style%stores.length];
    b(wall,x,h/2,z,w,h,d);
    rearFacade(b,x,0,z-d/2,w,h);
    b('#b9b9ae',x,1,z,w+.28,2,d+.35);
    const tiled=floors<=2 && style%3!==0;
    if(tiled) {
      for(const s of [-1,1]) {
        b(roof,x,h+1.9,z+s*d*.25,w+2,1,d*.57+1,s*.34);
        for(let t=-w/2;t<w/2+1;t+=1.5) b(roof,x+t,h+2.42,z+s*d*.25,.32,.32,d*.58+1,s*.34);
      }
      b(dark,x,h+2.15+d*.09,z,w+2,.85,1);
    } else {
      b('#b1b6b8',x,h+.18,z,w+.9,.8,d+.9);
      for(const s of [-1,1]) {
        b(wall,x,h+1,z+s*d/2,w+.6,1.7,.6);
        b(wall,x+s*w/2,h+1,z,.65,1.7,d);
      }
      b('#eeeae2',x+w*.18,h+2,z-3,w*.37,4,d*.32);
      b('#c4cccd',x+w*.18,h+4.2,z-3,w*.4,.5,d*.34);
      for(let j=0;j<3;j++) b('#6f808b',x-w*.25,h+1.1,z+1+j*1.2,4,1.45,.64);
      if(floors>3) {
        b('#ddd4c4',x-w*.23,h+4,z-4,6,7,6);
        b('#51768a',x-w*.23,h+7.5,z-4,6.6,1,6.6);
      }
    }
    for(let j=0;j<floors;j++) {
      const wy=11.5+j*7;
      for(let i=0;i<3;i++) {
        const wx=x+(i-1)*w*.287;
        b('#fbf7eb',wx,wy,f+.16,w*.245,5,.5);
        b(pick(['#54768b','#678ca2','#799faf','#f6c680']),wx,wy,f+.48,w*.213,4.35,.22);
        b('#e8e2d9',wx,wy,f+.69,.35,4.4,.2);
      }
      for(const s of [-1,1]) for(let j=0;j<2;j++)
        b('#63829a',x+s*(w/2+.06),wy,z+(j-.5)*d*.48,.27,3.8,d*.28);
      if(floors>2 || style%2===0) {
        b(ivory,x,wy-2.3,f+1.5,w*.95,.5,3.3);
        b('#9baeb6',x,wy-1.3,f+3,w*.94,1.7,.38);
        b(slate,x,wy-.23,f+3,w*.98,.28,.4);
        for(let i=-.42;i<.45;i+=.14) b(ivory,x+w*i,wy-1.3,f+3.25,.28,2,.28);
      }
    }
    if(shop) {
      b(wood,x,4,f+.25,w-.8,8,.62);
      for(let col=-1;col<=1;col++) b(col===0?dark:'#94bcc2',x+col*w*.29,3.55,f+.68,w*.25,6.4,.27);
      b(accent,x,8.2,f+.88,w+.3,3.4,.9);
      sign(scene,label,accent,x,8.25,f+1.36,w*.93,3.2);
      for(let i=0;i<8;i++) b(i%2||style%3===0?accent:ivory,x-w*.5+w/16+i*w/8,6.45,f+2,w/8+.03,.6,3,.25);
      if(style%2 && floors>0) {
        b(accent,x+w*.43,13,f+2.3,3.6,13,1.55);
        sign(scene,label.slice(-4),accent,x+w*.43,13,f+3.11,3.45,12.8,true);
      }
      for(const s of [-1,1]) {
        b('#b87851',x+s*w*.39,.9,f+1.9,1.8,1.8,1.8);
        ball('#579861',x+s*w*.39,2.35,f+1.9,1.6,1.7,1.5);
      }
    } else {
      b(wood,x,3.4,f+.16,4.5,6.8,.4);
      b(roof,x,7.3,f+1,7,.6,2.4);
      for(const side of [-1,1]) b('#80a0ac',x+side*w*.3,4.5,f+.18,w*.24,3.5,.42);
    }
    built();
  }

  // Lived-in perimeter blocks and narrow shops between the developable parcels.
  for(let i=-8;i<=7;i++) {
    const x=i*23+5;
    if(cross.every(q=>Math.abs(x-q)>20)) {
      house(x,-119,21.8,24,1+Math.floor(r()*5),i+10,true);
      house(x,140,21.6,22,1+Math.floor(r()*2),i+14,false);
    }
    if(cross.every(q=>Math.abs(x-q)>20)) house(x,-162,22,30,4+Math.floor(r()*4),i+11);
  }
  for(const x of [-76,76]) for(const s of [-1,1]) {
    house(x,s*41,15,19,1,x<0?3:2,true);
    vending(x-3,s*41+13);
    planter(x+3,s*41+14,true,.63);
  }
  for(const s of [-1,1]) {
    for(let i=0;i<5;i++) {
      const x=s*(24+i*24.2);
      house(x,-70,22,14,1+(i%3===1?1:0),i+(s>0?5:0),true);
      if ((i===1 && s<0) || (i===3 && s>0)) {
        planter(x-6,70,true,1.12); planter(x+5,73,false,.72);
        b(wood,x+2,2,67,8,.7,2);
        for (const dx of [-2,2]) b(dark,x+2+dx,1,67,.54,2,1.65);
      } else house(x,71,22,12,i===2 ? 1 : 0,i+(s>0?0:5),true);
    }
    for(let i=-4;i<=4;i++) if(i && Math.abs(i)!==4) house(s*177,i*22,26,19,1+Math.floor(r()*3),i+8,true);
    for(const x of [33,102,130]) vending(s*x,-59);
    for(const x of [54,115]) planter(s*x,-58,true,.9);
  }
  // Corner stores, lanterns and overhead direction boards give the junctions distinct landmarks.
  for (const [x,z] of [[-76,-41],[76,41]]) {
    const front=z+9.5, built=solid();
    for(const [i,color] of ['#208f76',ivory,'#f69239'].entries())
      b(color,x,7.2+i*.84,front+1.56,15.65,.85,.45);
    b('#2e7661',x-7,10.6,front+2.7,.5,21,.5);
    b(ivory,x-7,19.5,front+2.7,6.4,6,1);
    sign(scene,'24H','#208f76',x-7,19.5,front+3.24,6.1,3);
    b('#f69239',x-7,17.57,front+3.25,6.1,.75,.11);
    built();
  }
  for(const [x,z] of [[76,-41],[-76,41]]) {
    const f=z+9.5;
    for(const j of [-1,0,1]) b('#ad3831',x+j*2.52,5.1,f+2.1,2.36,2.9,.21);
    for(const s of [-1,1]) {
      const a=x+s*5.6;
      ball('#ff5840',a,5.08,f+3,1.14,1.75,1.14);
      for(const y of [3.5,6.65]) b(dark,a,y,f+3,1,.34,1);
    }
  }
  for(const s of [-1,1]) {
    const x=26*s,z=s*10.9;
    b(slate,x,7,z,.5,14,.5);
    b(slate,x-4*s,14,z,8.45,.42,.47);
    b('#24597b',x-4*s,13,z,10,3.6,.45);
    sign(scene,s>0?'桜川駅 →':'← 商店街','#236797',x-4*s,13,z+.26,9.8,3.48);
    for(const i of [-1,1]) {
      const px=i*67,pz=s*4;
      const marking=sign(scene,'30','#687481',px,.32,pz,7.8,3.8);
      marking.rotation.order='YXZ'; marking.rotation.x=-Math.PI/2; marking.rotation.y=s*Math.PI/2;
      ground(ivory,px-10*s,pz,5,.46,.32);
      for(const k of [-1,1]) b(ivory,px-11.75*s,.33,pz+k*.66,2.5,.09,.43,0,-k*s*.59);
    }
  }
  for(let i=-8;i<=7;i++) {
    const x=i*23+2;
    if(cross.every(q=>Math.abs(x-q)>19)) house(x,185,21,22,2+(i+9)%2,i+12,false);
  }
  // Canal, parapets, bridge and the commuter line along the lower edge.
  ground('#62b9c6',0,122,384,17,.25);
  for(const z of [113,131]) for(const [x,w] of [[-174.5,35],[-74.5,133],[74.5,133],[174.5,35]]) b('#bbc3bc',x,.74,z,w,1.5,2);
  for(let i=0;i<130;i++) ground('#96d6d9',r()*376-188,115+r()*14,2+r()*6,.35,.35);
  for(const x of cross) {
    ground(asphalt,x,122,16,20,.63);
    for(const s of [-1,1]) b('#c35439',x+8*s,1.8,122,.65,2.6,20);
  }
  // Low viaduct: cars bound for the south pass under the trains.
  for(let x=-249;x<249;x+=6) {
    const y=railHeight(x+3), slope=Math.atan((railHeight(x+6)-railHeight(x))/6);
    b('#a9aca6',x+3,y+.05,103,6.25,1.3,14,0,0,slope);
    if(y<4) b('#8f9487',x+3,y/2-.3,103,6,y,13);
    for(const i of [0,2,4]) b('#715e55',x+i+1,y+.72,103,.9,.16,11,0,0,slope);
    for(const z of [99,107]) b('#ced6d6',x+3,y+1,z,6.2,.47,.6,0,0,slope);
    for(const z of [96.3,109.7]) b('#bbc3bc',x+3,y+1.1,z,6.2,1,.5,0,0,slope);
    b(slate,x+3,y+15.8,103,6.2,.17,.17,0,0,slope);
  }
  for(const s of [-1,1]) for(const x of [20,52,84,116,133,165,184]) {
    const y=railHeight(x);
    b('#8f9487',s*x,y/2-.3,103,3,y,10);
    b(slate,s*x,y+8,96,.65,16,.65);
    b(slate,s*x,y+16,101,.56,.64,12);
  }
  finish();
  const train = new T.Group(); scene.add(train);
  for(let i=-1;i<=1;i++) {
    const carriage=new T.Group(), {box:car,finish:done}=batch(carriage), x=0;
    carriage.position.x=i*49; train.add(carriage);
    car('#33465a',x,2,0,45,2,8);
    car('#f4ebe0',x,7,0,48,9,10);
    car('#36aa94',x,5,0,48.1,2,10.3);
    car('#eaae47',x,3.6,0,48.15,.48,10.32);
    car('#c2cdd1',x,11.7,0,47,1,9.8);
    for(const s of [-1,1]) {
      car('#9baab2',x+s*11,12.5,0,10,1.2,6);
      car('#30556b',x+s*23.97,8,0,.33,4.7,9.7);
      for(let j=-4;j<=4;j++) {
        const door=Math.abs(j)===3;
        if(door) car('#a8b8c2',x+j*5,6.5,s*5.22,4,7.6,.23);
        car('#36576c',x+j*5,8.1,s*5.4,door?2.8:4,3.6,.27);
      }
    }
    done();
  }
  train.position.set(-54,.85,103); rideRails(train);
  return train;
}
// Rises between the edge of town and the outer boulevards, high enough for the tallest car.
export function railHeight(x) {
  const t=Math.max(0,Math.min(1,(249-Math.abs(x))/91));
  return 9.9*t*t*(3-2*t);
}
export function rideRails(train) {
  for(const carriage of train.children) {
    const x=train.position.x+carriage.position.x, back=railHeight(x-17), front=railHeight(x+17);
    carriage.position.y=(back+front)/2; carriage.rotation.z=Math.atan((front-back)/34);
  }
}

export function emptyPlot(scene,{x,z,side},index) {
  const lot=new T.Group(); scene.add(lot); lot.position.set(x,0,z);
  const {box:b,finish}=batch(lot), r=rng(index+27);
  const surface=['#e7d4b6','#e4d8bf','#e9d6b9','#e1ceb2'][index%4];
  b(surface,0,.16,0,49,.44,43);
  for(let i=0;i<95;i++) b(r()>.5?'#d8c5a9':'#f3e0c0',r()*46-23,.41,r()*40-20,.3+r()*1.4,.08,.28+r()*.48);
  for(const s of [-1,1]) {
    b('#fbf5e4',s*23.5,.5,0,.55,.2,41);
    b('#fbf5e4',0,.5,s*20.3,47,.2,.55);
    for(const t of [-1,1]) {
      b(ivory,22*s,.68,19*t,4,.3,1);
      b(ivory,23.3*s,.68,18*t,1,.3,4);
    }
    for(const i of [-1,0,1]) {
      const xx=s*24,zz=i*17;
      b('#b7b4aa',xx,1,zz,1.1,1.8,1.3);
      b('#faf5e7',xx,2,zz,1.28,.4,1.5);
    }
  }
  for(const s of [-1,1]) {
    b('#ed9143',s*17,1.35,-side*19,.86,2.3,.85);
    b(ivory,s*17,1.55,-side*19,.9,.45,.9);
  }
  finish(); return lot;
}
