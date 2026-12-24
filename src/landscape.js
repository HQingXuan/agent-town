// The railway and shoreline stay in place when an expansion replaces the local streets.
import * as T from '../vendor/three/three.module.min.js';
import { batch } from './district.js';
import { rng } from './race.js';
import { heights, port, regions, regionById } from './regions.js';
import { snowCountry } from './onsen.js';
import { roadEnd, seaBridge } from './neighborhoods.js';

const road='#687481', stone='#bac0b6', cream='#fff2d4', slate='#455972';
const leaves=['#368364','#579d62','#72af62','#95be59','#488e72'];
const firs=['#387968','#54967b','#6ca78e'];
const roofs=['#557487','#a55f49','#536379','#447d77','#697591'];
const plaster=['#e1d6bd','#f7e7cc','#e1e4dd','#f3cfab','#cfddda'];

export function landscape(scene) {
  const random=rng(359), pick=list=>list[Math.floor(random()*list.length)];
  const {box:b,ball,finish,solid}=batch(scene,false);
  // Scenery that comes and goes with the districts. shown(has) decides from the ones on display.
  const pieces=[];
  function piece(shown) {
    const group=new T.Group(); scene.add(group); pieces.push([group,shown]);
    return group;
  }
  // Whatever stands on land that can be bought belongs to that district and leaves with the purchase.
  const permanent={box:b,ball,solid};
  const wild=regions.filter(r=>r.land.length).map(r=>({ land:r.land,
    draw:batch(piece(has=>!has(r)),false) }));
  const owner=(x,z)=>wild.find(w=>w.land.some(([x0,z0,x1,z1])=>x>x0&&x<x1&&z>z0&&z<z1))?.draw ?? permanent;
  const layer=(c,x,z,w,d,y=.08,box=b)=>box(c,x,y-.1,z,w,.2,d);
  // Below the furthest ground ray, with extra room for the corners of the viewport.
  b('#50b9ca',0,-3,0,12000,3,12000);
  b('#95bb76',-2904,-2.05,0,6192,4,12000);
  for(let i=0;i<1900;i++) {
    const x=196+random()*1420,z=random()*2700-1350;
    if(x>640 || Math.abs(z)>205) layer(i%4?'#80d2d2':'#c8efdc',x,z,3+random()*16,.8,-1.36);
  }
  function grove(x,z,size=1,y=0,winter=false) {
    const {box:b,ball}=owner(x,z);
    b('#75523c',x,y+5*size,z,1.6*size,10*size,1.6*size);
    const color=pick(winter?firs:leaves), h=(7+random()*6)*size, angle=random()*4;
    ball(color,x,y+10*size,z,7*size,h,7*size,0,angle);
    if(winter) ball('#d7e9f0',x,y+10*size+h*.62,z,6.67*size,h*.55,6.67*size,0,angle);
  }
  // Sand, tidal rocks and little wooded islands interrupt the seawall beyond the docks.
  for(const [cx,cz,r] of [[365,-421,186],[344,561,146],[420,963,250],[400,-900,220],
    [812,120,150],[641,-552,83],[529,474,56],[1080,-248,126],[960,800,340]]) {
    const {ball}=owner(cx,cz);
    for(let i=0;i<16;i++) {
      const z=cz+(random()-.5)*r,w=(.21+random()*.39)*r;
      const x=Math.max(166+w,cx+(random()-.5)*r);
      ball('#efcf91',x,-4,z,w,7,w*.81);
      ball('#609963',x,-5,z,w*.87,w*.44,w*.71);
      for(let k=0;k<4;k++) ball(pick(leaves),x+(random()-.5)*w*.64,w*.29,z+(random()-.5)*w*.5,11,16,11);
    }
  }
  for(const s of [-1,1]) for(let j=0;j<144;j++) {
    const z=s*(j*6+230), size=11+8*Math.sin(j*.18)+random()*9;
    const {ball}=owner(189,z);
    ball('#e6cc92',191,-1,z,size,3,size,0,j);
    ball('#83b56b',187,-1,z,size*.88,5,size*.88,0,j);
    if(j%3===0) grove(179,z,.6+random(),2);
  }
  // A faceted ridge runs down the west side and wraps round the northern suburbs.
  const points=[], colors=[], rgb=new T.Color(), grid=[];
  for(let j=0;j<=90;j++) {
    const row=[]; grid.push(row);
    for(let i=0;i<=55;i++) {
      const x=186-38*i-random()*20,z=(j-45)*38+random()*20;
      const rise=Math.max(-x-606, -z-(x<-230?310:470), z-1090);
      // Flat ground around any district in the hills. 58 is the largest step between two points.
      const gap=Math.min(...regions.flatMap(r=>r.land).map(([x0,z0,x1,z1])=>
        Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1))))-58;
      const peak=115+54*Math.sin(z*.012+x*.017)+random()*78;
      // Lower the saddle immediately behind Yukimori so the reverse view clears the treetops.
      const saddle=Math.max(0,1-Math.max(0,Math.abs(x)-155,Math.abs(z+839)-115)/160);
      const y=Math.min(1,Math.max(0,Math.min(rise,gap*2)/245))*peak*(1-.48*saddle)-2;
      const wooded=y>0?ball:()=>{};
      const p=[x,y,z]; row.push(p);
      if(rise>0) for(let k=0;k<(rise<340?4:1);k++)
        wooded(pick(saddle>.7?firs:leaves),x+random()*24-12,y+6,z+random()*24-12,13+random()*10,15+random()*16,16);
      if(!i || !j) continue;
      const prev=grid[j-1];
      for(const tri of [[row[i-1],p,prev[i]],[prev[i],prev[i-1],row[i-1]]]) {
        rgb.set(pick(['#61965e','#72a25f','#68a86d','#588f69']));
        for(const v of tri) {points.push(...v);colors.push(rgb.r,rgb.g,rgb.b);}
      }
    }
  }
  const hills=new T.BufferGeometry();
  hills.setAttribute('position',new T.Float32BufferAttribute(points,3));
  hills.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  hills.computeVertexNormals();
  scene.add(new T.Mesh(hills,new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})));

  function block(draw,x,z,w,d,high=false) {
    const built=draw.solid(), {box,ball}=draw, roof=pick(roofs),h=high?23+Math.floor(random()*4)*7:10+Math.floor(random()*2)*6;
    box(pick(plaster),x,h/2-.1,z,w,h,d);
    if(high) {
      box('#bbbdb5',x,h,z,w+1,1,d+1);
      box(cream,x+w*.21,h+2,z,6,5,7);
    } else for(const s of [-1,1]) box(roof,x,h+1.6,z+s*d*.24,w+2,1.3,d*.6+1,s*.34);
    for(const s of [-1,1]) {
      for(let y=h-4;y>=4;y-=7) {
        box('#628496',x,y,z+s*d/2,w*.8,3,.6);
        box(cream,x,y,z+s*(d/2+.33),.69,3,.38);
        if(high) box('#eadfc8',x,y-2,z+s*(d/2+.7),w,1.6,2);
      }
      box('#6f8a97',x+s*w/2,h-4,z,d*.03,3,d*.52);
    }
    box(slate,x-w*.27,3,z+d/2,4,6,.8);
    built();
    if(random()<.45) ball(pick(leaves),x+w*.55,5,z+d*.5,4,7,4);
  }
  function street(x,z,w,d,box=b) {
    const vertical=w<d;
    layer(road,x,z,w,d,vertical?.18:.11,box);
    const len=Math.max(w,d);
    for(let j=6-len/2;j<len/2;j+=12)
      layer(cream,x+(vertical?0:j),z+(vertical?j:0),vertical?.45:5,vertical?5:.45,vertical?.26:.16,box);
  }
  // Blocks give way to irrigated strips and farm lanes south of the canal.
  function field(x,z,w,d,box) {
    layer('#d6ca8a',x,z,w,d,.02,box);
    for(let j=0;j<3;j++) {
      const a=x+w*(j-1)/3;
      layer(pick(['#b3c957','#7bb062','#e7c655','#a7cb75','#92beb0']),a,z,w/3-2,d-3,.12,box);
      for(let i=-2;i<=2;i++) layer('#d2dc84',a+i*w/17,z,.48,d-6,.2,box);
    }
  }
  for(const x of [-149,0,149]) {
    street(x,-365,16,235);
    street(x,693,16,891);
  }
  street(-487,670,15,940);
  street(-328,671,11,904);
  for(const z of [-391,-299,-208,224,320,416,512,608,704,800,896,992]) {
    const left=z===-299?-487:z<0?-149:-487;
    // The district street replaces the middle of the lane it is built on.
    const cut=regions.find(r=>r.z===z && r.land[0]?.[0]>left && r.land[0][2]<149)?.land[0];
    if(cut) for(const [from,to] of [[left,cut[0]],[cut[0],cut[2]],[cut[2],149]])
      street((from+to)/2,z,to-from,12,owner((from+to)/2,z).box);
    else street((left+149)/2,z,149-left,12);
    for(const x of [-410,-245,-75,75]) {
      if(x<left || (z<0 && x<-190)) continue;
      const mid=z+(z<0?-45:48), draw=owner(x,mid);
      if((z>300 && random()<.53) || z>600 || z===-391) {
        field(x,mid,122,73,draw.box);
        for(let i=0;i<4;i++) grove(x-57+i*31,mid+38,.7+random()*.48);
      } else {
        layer('#cbc9b3',x,mid,125,74,.01,draw.box);
        for(let j=-1;j<=1;j+=2) for(let i=-2;i<=2;i++) {
          const a=x+i*24, c=mid+j*19;
          if(random()<.19) grove(a,c,1.3);
          else block(draw,a,c,18+random()*4,18+random()*6,random()<.29);
        }
        street(x,mid,x<-190?162:149,6,draw.box);
      }
    }
  }
  for(let i=0;i<13;i++) block(permanent,-470+i*22,193,19,19,i%4===2);
  for(let i=0;i<220;i++) {
    const x=-570+random()*365,z=-233-random()*88;
    if(Math.abs(x+487)>21 && Math.abs(z+299)>18) grove(x,z,.75+random()*1.65);
  }
  for(let i=0;i<160;i++) {
    const z=random()*1120-150;
    if(Math.abs(z)>29 && Math.abs(z-112)>28) grove(-580+random()*61,z,1+random()*1.5);
  }
  street(-616,0,72,18);
  street(-487,-249.5,15,99);
  layer(road,-487,122,15,22,.62);
  for(const x of [-495,-479]) b('#ac5039',x,1.6,122,.8,2.4,20);
  for(let i=0;i<9;i++) grove(-171,-224-19*i,.72+random()*.45);
  // The canal runs up to the foothills. The elevated track crosses the bay into a tunnel.
  layer('#55b3be',-659,122,118,17,.25);
  for(const z of [113,131]) b(stone,-659,.7,z,118,1.5,2);
  for(const s of [-1,1]) {
    // The viaduct through town reaches x = 249.
    b('#898d91',s*544.5,-.8,103,591,3,16);
    for(let x=250.6;x<840;x+=2.4) b('#776054',x*s,.75,103,.9,.1,11);
    for(const z of [99,107]) b('#ced6d6',s*544.5,1,z,591,.47,.6);
    for(let x=276;x<840;x+=34) {
      b(slate,x*s,8,96,.65,16,.65);
      b(slate,x*s,16,101,.56,.64,12);
      if(s===1 && x>290) b(stone,x,-2,103,5,5,19);
    }
    b(slate,s*544.5,15.8,103,591,.17,.17);
    const x=s>0?690:-644;
    ball('#598f5e',x+s*75,0,103,87,57,67);
    b(stone,x,9,103,10,23,25);
    b('#243447',x-s*5,8,103,1,17,15);
  }
  // The snow line stays in place when the village replaces the forest.
  snowCountry(permanent);
  const [[west,north,east,south]]=regionById('onsen').land;
  for(let i=0;i<150;i++) {
    const x=west+12+random()*(east-west-24), z=north+12+random()*(south-north-24), k=.9+random()*1.3;
    grove(x,z,k,0,i%3!==0);
  }
  finish(); wild.forEach(w=>w.draw.finish());

  // No empty expansion pads until purchase. Preview and ownership switch the whole group.
  for(const region of [heights,port]) {
    const draw=batch(piece(has=>!has(region))), west=region===heights;
    const length=west?388:159, x=(192+length/2)*(west?-1:1);
    draw.box('#c8c5ac',x,-1,0,length,2,west?342:236);
    for(const z of [-95,0,85,161]) {
      if(!west && z===161) continue;
      const span=west?(z===0?388:295):143;
      draw.box(road,(192+span/2)*(west?-1:1),.07,z,span,.1,z===0?19:13);
      for(let i=6;i<span;i+=9) draw.box(cream,(192+i)*(west?-1:1),.23,z,5,.08,.38);
    }
    if(west) {
      draw.box('#4aabb2',-396,.22,122,408,.22,17);
      for(const z of [113,131]) draw.box(stone,-396,.57,z,408,1.3,1.6);
      draw.box(road,-487,.21,0,15,.33,400);
    } else {
      // A tree-lined seawall beside the old coastal road.
      draw.box(road,335,.19,-5,12,.2,180);
      for(const [z,d] of [[-66,104],[56,84]]) draw.box(stone,350,.8,z,2,2,d);
      draw.box(stone,271,.8,-117,159,2,2);
      for(let i=0;i<10;i++) {
        const z=-104+i*21;
        if(Math.abs(z)<16) continue; // room for the island bridge
        draw.box('#785745',346,4,z,1,8,1);
        draw.ball(leaves[i%5],346,9,z,5,7,5,0,i);
        draw.ball('#a1aba2',352,0,z,3,2,6,0,i);
      }
      draw.box('#ccc9b4',229,-1,170,74,2,78);
      draw.box(road,228,.1,161,72,.18,10);
      draw.box(stone,265,.7,170,2,1.8,78);
      for(let x=198;x<266;x+=9) draw.box(slate,x,.37,208,1.6,2,1.6);
      for(const a of [210,242]) for(const z of [143,187]) block(draw,a,z,22,17);
    }
    for(let i=0;i<(west?10:5);i++) {
      const a=(208+i*27)*(west?-1:1);

      for(const z of west?[-141,-67,-34,39,66,145]:[-63,-34,37,66])
        block(draw,a,z,22,19,random()<.2);
    }
    draw.finish();
  }
  // The avenue ends at a wall until the island bridge continues it.
  const island=regionById('island');
  const wall=batch(piece(has=>!has(port)&&!has(island)));
  wall.box(stone,350,.8,0,2,2,28); wall.finish();
  roadEnd(piece(has=>has(port)&&!has(island)));
  seaBridge(piece(has=>!has(port)&&has(island)),335,484,351);
  const shown=new Set(), update=()=>{for(const [group,rule] of pieces) group.visible=rule(r=>shown.has(r));};
  update();
  return (region,visible)=>{shown[visible?'add':'delete'](region); update();};
}
