// Nagisa Island. A pleasure pier on the north shore and a bathing beach below the avenue.
import * as T from '../vendor/three/three.module.min.js';
import { batch, sign } from './district.js';
import { seaBridge, street } from './neighborhoods.js';
import { regionById } from './regions.js';

const pair=[-1,1], tau=2*Math.PI, white='#fffbed', cream='#ffe4ae', ink='#25466a';
const wood='#ac6542', deck='#de9c5f', coral='#f34b3b', pink='#ff7294', blue='#2388c6';
const turquoise='#12b7ac', gold='#ffb726', glass='#4087a2', colors=[coral,gold,turquoise,blue,pink];

// One flat-shaded mesh for the shoreline, palm leaves, fabric and sails.
function facets(scene) {
  const positions=[], colors=[], tint=new T.Color();
  function tri(c,a,b,d) {
    // Consistent upward normals keep the shadow bias above the sand.
    if((b[2]-a[2])*(d[0]-a[0]) < (b[0]-a[0])*(d[2]-a[2])) [b,d]=[d,b];
    positions.push(...a,...b,...d);
    tint.set(c);
    for(let i=0;i<3;i++) colors.push(tint.r,tint.g,tint.b);
  }
  function quad(c,a,b,d,e) { tri(c,a,b,d); tri(c,d,e,a); }
  function finish() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}));
    mesh.castShadow=mesh.receiveShadow=true; scene.add(mesh);
  }
  return {tri,quad,finish};
}

// Follow the beach out into the bay. Each cross-section runs from dry sand
// through a darker tide mark and broken foam to the level of the open sea.
function islandShore({tri,quad},random) {
  const edge=new T.CatmullRomCurve3([
    [628,3],[645,-46],[633,-105],[642,-147],[661,-182],[697,-195],[750,-188],
    [785,-177],[810,-149],[842,-138],[864,-158],[902,-169],[930,-153],[947,-123],
    [931,-93],[930,-63],[954,-28],[935,7],[892,18],[857,31],[846,76],[863,119],
    [829,168],[786,187],[743,176],[703,151],[673,108],[694,70],[713,42],[687,29],[651,27]
  ].map(([x,z])=>new T.Vector3(x,0,z)),true);
  const n=190, sections=[];
  for(let i=0;i<n;i++) {
    const p=edge.getPointAt(i/n), t=edge.getTangentAt(i/n);
    const at=(r,y)=>[p.x+t.z*r,y,p.z-t.x*r];
    const wave=3+Math.sin(i*.72)+random(), shelf=12+3*Math.sin(i*.27)+random()*3;
    sections.push([at(0,-.06),at(2,-.47),at(wave+1,-.72),at(wave+1.72,-.82),
      at(wave+4,-.97),at(shelf,-1.22),at(shelf+5,-1.51)]);
  }
  const sand='#ffdc95';
  const coast=sections.map(([p])=>new T.Vector2(p[0],p[2]));
  for(const face of T.ShapeUtils.triangulateShape(coast,[])) tri(sand,...face.map(i=>sections[i][0]));
  sections.forEach((a,i)=>{
    const b=sections[(i+1)%n];
    const bands=['#f0c17b','#e7bc85',i%7<5?'#fffadd':'#a8e9ce','#91e2c5','#65d5c6','#52c6c8'];
    bands.forEach((c,j)=>quad(c,a[j],a[j+1],b[j+1],b[j]));
  });
}

// The rim turns on a horizontal axle. Each gondola follows its hanger by
// translation alone so its floor is always parallel to the boarding platform.
function ferrisWheel(scene,{b,beam,ball,solid},x,z) {
  const built=solid(), radius=30.5, y=41.75, count=14, yaw=.29;
  const structure=new T.Group(), rim=new T.Group(), cars=new T.Group();
  structure.position.set(x,y,z); structure.rotation.y=yaw; scene.add(structure);
  structure.add(rim,cars);
  const wheel=batch(rim), cabin=batch(cars);
  const offset=(a,h,d)=>[x+a*Math.cos(yaw)+d*Math.sin(yaw),h,z+d*Math.cos(yaw)-a*Math.sin(yaw)];
  b(ink,x,1.6,z,42,2.9,27,0,yaw);
  b(white,x,3.25,z,42.4,.7,27.3,0,yaw);
  for(const s of pair) {
    for(const k of pair) {
      const foot=offset(16*k,3.4,9*s);
      b(coral,...foot,4.6,2.8,4.6,0,yaw);
      beam(white,...foot,...offset(0,y,6*s),2.55);
      beam(blue,...offset(15*k,3.5,9*s),...offset(0,y,6*s),1.34);
    }
    beam(ink,...offset(-11,16,8*s),...offset(11,16,8*s),1.31);
    ball(coral,...offset(0,y,s*7.2),5.31,5.31,1.24,0,yaw);
    ball(gold,...offset(0,y,s*8.2),3.72,3.72,1,0,yaw);
    ball(white,...offset(0,y,s*9.06),1.76,1.76,.8,0,yaw);
  }
  b(ink,x,y,z,5,5,15,0,yaw);
  built();
  scene.userData.solids.at(-1).expandByPoint(new T.Vector3(x+34,y+radius+2,z+14))
    .expandByPoint(new T.Vector3(x-34,1,z-14));
  for(let i=0;i<count;i++) {
    const a=tau*i/count, half=Math.PI/count, c=colors[i%colors.length];
    const radial=(color,r,d,w,h,depth,angle=a)=>wheel.box(color,r*Math.cos(angle),r*Math.sin(angle),d,w,h,depth,0,0,angle);
    for(const s of pair) {
      radial(white,radius/2,4*s,radius,.81,.79);
      radial(c,radius-1.47,4*s,3.73,1.2,1.18);
      radial(gold,9,4*s,9,.99,.8,a+half);
      for(const j of [0,1]) {
        const theta=a+(j+.5)*half;
        for(const [r,color] of [[radius-4,coral],[radius-6.55,white],[12,blue]]) {
          radial(color,r*Math.cos(half/2),4*s,1.03,2*r*Math.sin(half/2)+.3,.86,theta);
        }
        const r=radius-5.25;
        wheel.box(white,r*Math.cos(theta),r*Math.sin(theta),4*s,.61,6.52,.63,0,0,theta+(j?.41:-.41));
      }
    }
    radial(ink,radius,0,1,1,8.91);
    cabin.box(ink,0,-1,0,.74,2,.79);
    for(const s of pair) cabin.box(white,0,-4.19,s*2.59,.35,2.83,.26);
    cabin.box(c,0,-2.35,0,6.6,1.24,5.91);
    cabin.box('#275473',0,-4.26,0,5.84,3.22,5.16);
    cabin.box(c,0,-6.14,0,6.16,1.82,5.54);
    cabin.box(white,0,-5.42,0,6.21,.51,5.62);
    for(const k of pair) for(const s of pair) cabin.box(white,2.8*k,-4.16,s*2.53,.45,2.94,.45);
  }
  wheel.finish(); cabin.finish();
  const cabins=cars.children[0], parts=cabins.count/count;
  const matrices=cabins.instanceMatrix.array, local=matrices.slice();
  // Bound the full orbit, independent of the positions on the first rendered frame.
  cabins.boundingSphere=new T.Sphere(new T.Vector3(),radius+8);
  cabins.instanceMatrix.setUsage(T.DynamicDrawUsage);
  function turn(dt) {
    rim.rotation.z=(rim.rotation.z+dt*.077)%tau;
    for(let i=0;i<count;i++) {
      const a=rim.rotation.z+tau*i/count, dx=radius*Math.cos(a), dy=radius*Math.sin(a);
      for(let j=0;j<parts;j++) {
        const k=(i*parts+j)*16+12;
        matrices[k]=local[k]+dx;
        matrices[k+1]=local[k+1]+dy;
      }
    }
    cabins.instanceMatrix.needsUpdate=true;
  }
  turn(0);
  return turn;
}

export function beachIsland(scene) {
  const region=regionById('island'), [[west,north,east]]=region.land;
  const [[turnX,bridgeZ]]=region.via;
  const kit=street(scene,region), {b,ball,beam,road,random,solid,finish}=kit;
  const mesh=facets(scene), {tri,quad}=mesh;
  seaBridge(scene,468,turnX+9.5,484,west+8);
  road(turnX,(region.z+bridgeZ-9.5)/2,bridgeZ-region.z+9);
  islandShore(mesh,random);
  const path=(x,z,w,d)=>b('#f2c084',x,.019,z,w,.13,d);
  const turf=(x,z,w,d)=>b('#aaca71',x,-.025,z,w,.104,d);
  const paint=i=>colors[i%colors.length];
  function palm(x,z,k=1,y=0) {
    const lean=random()*tau, dx=k*2*Math.cos(lean), dz=k*2*Math.sin(lean);
    const base=[x,y,z], bend=[x+dx*.39,y+7*k,z+dz*.39];
    x+=dx; z+=dz; y+=13*k;
    beam('#915639',...base,...bend,1.41*k); beam(wood,...bend,x,y,z,1.14*k);
    for(let i=0;i<9;i++) {
      const a=i*tau/9+lean, high=i%2?1:0;
      const leaf=(r,h,w=0)=>[x+(r*Math.cos(a)-w*Math.sin(a))*k,y+h*k,z+(r*Math.sin(a)+w*Math.cos(a))*k];
      const c=['#2b8762','#61a945','#449c59','#7bb939'][i%4];
      const tip=leaf(7.2-high,-2+4*high), mid=leaf(4,1.93+high*1.9), root=[x,y,z];
      for(const s of pair) {
        const edge=leaf(3.8,1.26+high*1.9,s*1.45);
        tri(c,root,mid,edge); tri(c,edge,mid,tip);
      }
      if(i%3===0) ball(wood,...leaf(.88,-.47),.8*k,1.04*k,.81*k);
    }
  }
  function garden(x,z,w,d) {
    b(white,x,.57,z,w,1.16,d);
    b('#569d54',x,1.26,z,w-.38,.72,d-.41);
    for(let i=0;i<w*.72;i++) {
      const a=x+(random()-.5)*(w-1);
      ball(i%3?pink:gold,a,1.89,z+(random()-.5)*(d-1),.67,.66,.62);
    }
  }
  function pennants(x,z,to,end,h=9) {
    const n=Math.ceil(Math.hypot(to-x,end-z)/3);
    const p=t=>[x+t*(to-x),h-1.7*Math.sin(Math.PI*t),z+t*(end-z)];
    for(const t of [0,1]) {
      const [a,,c]=p(t);
      b(wood,a,h/2,c,.49,h,.49); ball(gold,a,h+.31,c,.58,.61,.58);
    }
    for(let i=0;i<n;i++) {
      const a=p(i/n), d=p((i+1)/n), foot=p((i+.5)/n);
      beam(ink,...a,...d,.16); foot[1]-=2.32;
      tri(i%2?paint(i):white,a,d,foot);
    }
  }
  function canopy(x,y,z,r,h,c,n=12) {
    const point=(i,rise)=>[x+r*Math.cos(tau*i/n),y+rise,z+r*Math.sin(tau*i/n)];
    for(let i=0;i<n;i++) {
      const shade=i%2?c:white;
      tri(shade,point(i,0),point(i+1,0),[x,y+h,z]);
      quad(shade,point(i,0),point(i+1,0),point(i+1,-r*.112),point(i,-r*.112));
    }
    ball(gold,x,y+h,z,r*.081,r*.09,r*.081);
  }
  function boardwalk(x,z,w,d) {
    b(wood,x,.44,z,w,1.07,d);
    const n=Math.ceil(d/2);
    for(let i=0;i<n;i++) b(i%3?deck:'#d38a52',x,1.08,z-d/2+(i+.5)*d/n,w,.39,d/n-.12);
    for(let a=x-w/2+1;a<x+w/2;a+=9) for(const s of pair) {
      b(wood,a,-.99,z+s*(d/2-1),1.47,5,1.47);
      b(white,a,1.69,z+s*(d/2-1),1.51,.48,1.51);
    }
  }
  function booth(x,z,c,name) {
    const built=solid();
    b(white,x,5.2,z,13,8,9);
    for(const s of pair) {
      b(ink,x,6.16,z+s*4.57,11,4.85,.35);
      b(c,x,3.26,z+s*4.68,12.99,3,.48);
      b(wood,x,4.62,z+s*5.11,13,.58,1.85);
      for(let j=-3;j<=3;j++) {
        b(j%2?white:c,x+j*2,9.18,z+s*4.11,2,.77,5.1,s*.28);
        b(j%2?white:c,x+j*2,8.18,z+s*6.47,2,1.12,.48);
        ball(paint(j+4),x+j*1.41,5.11,z+s*5.11,.68,.71,.66);
      }
    }
    b(c,x,9.64,z,14,1.1,7);
    b(ink,x,11.89,z,12,3.91,.97);
    sign(scene,name,c,x,11.89,z+.51,11.76,3.71);
    built();
  }
  function carousel(x,z) {
    const built=solid();
    b(gold,x,10.7,z,3.38,18.8,3.38);
    canopy(x,16,z,17,8.6,coral,20);
    b(ink,x,24.5,z,.47,8,.46);
    tri(coral,[x,28,z],[x+6,26,z],[x,25,z]);
    for(let i=0;i<16;i++) {
      const a=i*tau/16;
      const part=(c,r,y,w,h,d)=>b(c,x+r*Math.sin(a),y,z+r*Math.cos(a),w,h,d,0,a);
      const point=t=>[x+15*Math.sin(t),2.79,z+15*Math.cos(t)];
      tri(i%2?'#e15436':coral,[x,2.79,z],point(a),point(a+tau/16));
      part(coral,14.72,2,6,1.59,.85); part(gold,14.94,2.68,6.2,.47,.56);
      part(white,14.85,14.6,6,1.42,.92);
      ball(gold,x+15.44*Math.sin(a),14.6,z+15.44*Math.cos(a),.71,.7,.71);
      if(i%2===0) {
        const y=i%4?6.83:5.45;
        part(gold,10,9,.45,12.7,.45);
        part(paint(i),10,y,5.68,1.97,3.4);
        part(white,10,y+.97,3.8,.74,3.1);
        part(blue,10,y+1.64,1.73,.89,2.85);
        for(const k of pair) for(const s of pair) ball(ink,x+Math.sin(a)*(10+1.52*k)+Math.cos(a)*s*1.66,
          y-.82,z+Math.cos(a)*(10+1.52*k)-Math.sin(a)*s*1.66,.75,.75,.75);
      }
    }
    built();
  }

  // A broad T-shaped pier with a fairground at the end and shops facing the avenue.
  const wheelX=(region.plots[1].x+region.plots[2].x)/2;
  boardwalk(wheelX,-131.75,51,66.5);
  boardwalk(850,north+4,105,42);
  const turn=ferrisWheel(scene,kit,wheelX,-139);
  carousel(879,-182);
  booth(810,-109,blue,'かき氷'); booth(840,-109,coral,'アイス');
  pennants(802,-100,848,-100,12);
  pennants(801,-202,850,-202,13); pennants(850,-202,898,-202,13);
  for(const x of [804,846]) {
    b(white,x,2.35,-168,.5,1.1,22);
    for(let j=0;j<6;j++) b(blue,x,2.17,-158-j*4,.58,2.1,.59);
  }

  // Steps to the boarding gates and a little midway behind the wheel.
  for(let j=0;j<4;j++) b(cream,wheelX,.22+j*.34,-95-j,13,.45,1.2);
  for(const x of [818,832]) for(const z of [-114,-106]) {
    b(blue,x,2.79,z,.68,3.32,.69);
    ball(gold,x,4.57,z,.66,.69,.66);
    b(white,x,3.69,z-4,.44,.39,8);
  }
  for(let i=0;i<3;i++) {
    const x=812+i*18, z=-188+i%2*6;
    b(wood,x,3,z,1,3.4,1);
    b(cream,x,4.36,z,6,.6,5);
    for(const s of pair) {
      b(wood,x+s*4,2.19,z,1.52,1.9,5);
      b(turquoise,x+s*4,3.19,z,1.78,.51,5.3);
    }
    b(ink,x,7,z,.45,5.46,.45);
    canopy(x,9.65,z,6.66,2.53,paint(i+1));
  }

  // A row of sea-view guesthouses. Front and back balconies look over the gardens and lagoon.
  function villa(x,z,c,h) {
    const built=solid();
    b(c,x,h/2,z,21,h,17);
    for(const s of pair) {
      for(let y=4.53;y<h;y+=7.33) {
        b(glass,x,y,z+s*8.51,18,4.46,.61);
        b(glass,x+10.52*s,y,z,.63,4.46,11.8);
        for(let j=-2;j<=2;j++) {
          b(white,x+j*3.97,y,z+s*8.85,.42,5,.44);
          b(white,x+s*10.83,y,z+j*2.59,.39,4.59,.37);
        }
        b(c,x,y-2.13,z+s*9.53,22,1.25,3.72);
        b(white,x,y+.21,z+s*11.1,22,.48,.49);
        for(let j=-5;j<=5;j++) b(white,x+j*2.11,y-1.06,z+s*11.11,.32,2.65,.32);
      }
      b(white,x+10.19*s,h/2,z,1.11,h,17.71);
      for(let j=-4;j<=4;j++) {
        b(j%2?c:white,x+j*2.21,7.53,z+s*10.36,2.24,.58,4.36,s*.26);
        b(j%2?c:white,x+j*2.21,6.73,z+s*12.44,2.24,.88,.4);
      }
      tri(c,[x+10.48*s,h,z-10],[x+10.48*s,h,z+10],[x+10.48*s,h+4,z]);
      b(c,x+8*s,h+3.65,z+1,2.95,5,3.36);
      b(white,x+8*s,h+6.08,z+1,3.45,.73,3.82);
      b('#de6045',x,h+2,z+5.1*s,23,1.56,11.56,s*.37);
      b(white,x,h-.31,z+s*10.71,23.41,.92,.82);
    }
    b(coral,x,h+4.41,z,23.4,1.13,1.3);
    built();
  }
  for(const [x,c,h] of [[682,'#f99770',16],[708,'#63caba',23],[734,'#ffc859',16]]) villa(x,-163,c,h);
  path(724,-147,116,6); path(741,-119,6,48);
  b(white,767,.34,-164,34,.86,23);
  b('#2eb4cc',767,.79,-164,30,.29,19);
  for(let i=0;i<7;i++) b('#90e8e2',754+i*3.6,.96,-168+i%4*3,3.6,.08,.43);
  for(const s of pair) {
    b(ink,767+s*1.91,1.37,-154,.47,2.31,.53);
    b(ink,767+s*1.91,2.5,-154,.47,.38,4);
  }

  function parasol(x,z,c,k=1) {
    b(wood,x,3.66*k,z,.45,7.32*k,.46);
    canopy(x,6.82*k,z,5.91*k,2.2*k,c);
    for(const s of pair) {
      const a=x+2.87*s*k;
      b(white,a,.61*k,z+4*k,3.88*k,.72*k,7.42*k);
      b(c,a,1.04*k,z+4.42*k,3.03*k,.33*k,6.11*k);
      b(white,a,1.95*k,z+.3*k,3.84*k,.65*k,3.59*k,.71);
      b(c,a,2.12*k,z+.53*k,3.16*k,.65*k,3.49*k,.71);
    }
  }
  function hut(x,z,c) {
    const built=solid();
    b(c,x,4.6,z,10,9.27,10);
    for(const s of pair) {
      b(white,x+s*4.67,4.6,z,.67,9.56,10.31);
      b(white,x,4,z+s*5,4.8,8.1,.46);
      b(blue,x,4,z+s*5.27,3.98,7.42,.28);
      b(glass,x+s*4.99,5,z,.4,3.17,4.21);
      tri(c,[x-5,9,z+5*s],[x+5,9,z+5*s],[x,12,z+5*s]);
      b(white,x+2.88*s,10.56,z,7.2,1,12,0,0,-s*.46);
    }
    built();
  }
  function lookout(x,z) {
    const built=solid();
    for(const s of pair) for(const k of pair) {
      beam(white,x+s*5,0,z+k*4.6,x+s*3.71,12,z+k*3.51,.87);
      beam(wood,x+s*4.5,3,z+k*4.1,x-s*4.13,8,z+k*3.85,.57);
    }
    b(wood,x,9,z,14,.97,13);
    b(white,x,12.6,z-1,9,6.4,8);
    b(glass,x,13.68,z-1,9.32,3.13,8.33);
    b(coral,x,16.4,z-1,12.31,1.37,11.4);
    for(const s of pair) {
      b(white,x+s*4.22,13.76,z-1,.61,3.94,8.6);
      b(coral,x,11.59,z+s*6,13,.45,.51);
      for(let j=-2;j<=2;j++) b(white,x+j*3.14,10.32,z+s*6,.4,2.68,.42);
      beam(white,x+s*1.94,9,z+6,x+s*1.94,.2,z+10,.64);
    }
    for(let i=0;i<8;i++) b(wood,x,1.2+i,z+9.55-i*.46,4,.5,.98);
    b(ink,x+4,19,z,.38,8,.38);
    tri(gold,[x+4,23,z],[x+10,21,z],[x+4,20,z]);
    built();
  }
  for(const [i,x] of [710,724,738].entries()) hut(x,-8,paint(i));
  const rows=[[695,4],[713,19],[728,8],[750,12],[773,16],[786,8],[800,17],
    [831,8],[849,8],[865,2],[880,9],[898,-1],[919,3]];
  rows.forEach(([x,z],i)=>parasol(x,z,paint(i),.76+random()*.31));
  for(const [i,x] of [695,713,730,751,769].entries()) parasol(x,-182,paint(i+2),.74);
  lookout(817,-7);
  for(const [x,z] of [[683,-120],[655,-151],[669,-176],[693,-146],[744,-144],[784,-150],[849,-105],
    [918,-127],[914,-105],[917,-44],[679,-26],[689,8],[743,11],[762,-7],[800,-10],[839,-9],
    [879,-12],[905,-12],[651,-56],[651,-28],[688,-61]]) palm(x,z,.74+random()*.53);
  for(let i=0;i<5;i++) {
    const a=i*.14+.08, x=751+i*2.21;
    ball(paint(i),x,4,-6,1.12,4.97,.59,.19,0,a);
    b(white,x-.47,5.49,-5.27,1.83,.48,.19,0,0,a);
  }
  for(const x of [741,778,866]) garden(x,-12,15,3.7);
  for(const x of [737,771]) garden(x,-145,15,2.75);

  turf(800,-80,240,126);
  turf(682,-102,16,94);
  path(808,-15,236,5);
  path(808,-45,5,53);
  path(749,-43,6,56);
  path(852,-123,5,52);

  // Life rings hang on the rescue hut and float at the edge of the guest pool.
  function ring(x,y,z,r,flat=false) {
    const p=a=>[x+Math.cos(a)*r,y+(flat?0:Math.sin(a)*r),z+(flat?Math.sin(a)*r:0)];
    for(let i=0;i<12;i++) beam(i%3?coral:white,...p(i*tau/12),...p((i+1)*tau/12),r*.59);
  }
  ring(821,10.94,-.83,1.47);
  ring(759,1.46,-161,2.12,true);
  ring(776,1.46,-168,1.88,true);
  ring(919,5,-53.56,1.55);
  // A sandcastle and footprints below the palm walk.
  function sandcastle(x,z) {
    b('#dfa85e',x,1.47,z,8.72,3.12,7.41);
    for(const s of pair) for(const k of pair) {
      const a=x+s*3.66, d=z+k*3.25;
      b('#e6b264',a,2.53,d,3,5.25,2.95);
      for(const i of pair) for(const j of pair) b(cream,a+i,5.48,d+j,.91,.94,.96);
    }
    b('#9e6739',x,1.31,z+3.78,1.86,2.64,.35);
    b(wood,x,5.51,z,.33,6,.33);
    tri(coral,[x,8.51,z],[x+4,7.38,z],[x,6.61,z]);
    b(coral,x-5.3,.96,z+5,1.82,1.96,1.86);
    b(blue,x-6.8,.44,z+3,1.13,.61,1.43);
    b(white,x-6.8,1.22,z+2.21,.39,2.23,.45,-.62);
  }
  sandcastle(764,3);
  for(let i=0;i<22;i++) {
    ball('#e7b375',779+i*1.44,.02,21+Math.sin(i*.39)*3+(i%2)*1.2,.74,.12,.41,.02,i*.25);
  }
  // A tide pool in the cove below the hill.
  ball('#39b8bc',846,.07,28,11,.47,7);
  for(let j=0;j<16;j++) {
    const a=j*tau/16;
    ball(j%3?'#ac9682':'#827573',846+10*Math.cos(a),.14,28+6*Math.sin(a),2.55,1.14+random()*1.76,2.52,0,a);
  }
  for(let j=0;j<6;j++) ball(white,842+j*1.41,.51,29+Math.sin(j*1.41)*1.9,1.17,.08,.33);
  for(const [x,z] of [[839,26],[849,33],[738,19],[870,14],[696,15]]) {
    for(let i=0;i<5;i++) {
      const a=tau*i/5;
      ball(coral,x+.65*Math.cos(a),.27,z+.65*Math.sin(a),1,.36,.31,0,-a);
    }
  }
  // A timber path through the dunes from the parking bays to the beach.
  for(let i=0;i<21;i++) b(i%3?deck:'#cf894b',790,.16,-30+i*1.49,6.61,.22,1.34);
  for(const s of pair) for(let j=0;j<5;j++) {
    b(wood,790+s*3.75,1.41,-30+j*6,.61,2.86,.64);
    if(j<4) b(cream,790+s*3.75,2.51,-27+j*6,.31,.3,6);
  }
  for(const [x,z] of [[764,-25],[876,-145],[679,-105],[684,-50],[684,-29]]) {
    garden(x,z,11.61,4.34);
    for(const s of pair) {
      b(wood,x+s*3.55,1.02,z+3.33,.75,2,.71);
      b(wood,x+s*3.55,2.27,z+2.57,.61,2.53,.61);
    }
    b('#b66636',x,2.13,z+3.52,9.6,.58,2.18);
    b('#b66636',x,3.26,z+2.61,9.6,1.09,.68);
  }

  for(const [x,z] of [[743,-101],[743,-135],[799,-102],[853,-101],[750,-27],[914,-48],[682,-57],[687,-17]]) {
    b(blue,x,4.41,z,.57,8.81,.57);
    b(ink,x,8.1,z,1.71,.62,1.71);
    ball(cream,x,9.26,z,1.25,1.41,1.25);
    b(blue,x,10.38,z,1.43,.47,1.43);
  }

  // A small sailing club on the lee side of the island.
  function sailboat(x,z,c,k) {
    b(ink,x,-.4,z,9*k,2.64*k,19*k);
    b(white,x,.93,z,9.61*k,.98*k,19.5*k);
    tri(white,[x+4.8*k,1.36,z-9.75*k],[x,1.38,z-15*k],[x-4.8*k,1.36,z-9.75*k]);
    for(const s of pair) {
      quad(ink,[x+s*4.5*k,-1.5,z-9.5*k],[x,-1.5,z-13*k],[x,1.38,z-15*k],[x+s*4.8*k,1.36,z-9.5*k]);
      b(c,x+s*4.43*k,.43,z,.69*k,.67,19*k);
    }
    b(wood,x,1.55,z,7*k,.5,17*k);
    b(white,x,3*k,z+3*k,6*k,3.47*k,7*k);
    b(glass,x,3.51*k,z+3*k,6.29*k,1.27*k,7.26*k);
    b(ink,x,14*k,z,.42,27*k,.42);
    tri(white,[x,26*k,z],[x,5*k,z],[x+3*k,5*k,z+10*k]);
    beam(ink,x,5*k,z,x+3*k,5*k,z+10*k,.46);
    for(const s of pair) {
      beam(cream,x,22*k,z,x+s*4.17*k,1.53,z+8*k,.14);
      for(const a of [-5,0,5]) ball(white,x+s*4.85*k,.61,z+a*k,.53,1,.58);
    }
    tri(c,[x,24*k,z-k],[x,4*k,z-k],[x-3*k,4*k,z-12*k]);
    tri(c,[x,27*k,z],[x,25*k,z],[x+4*k,26*k,z]);
  }
  boardwalk(east+10,-84,45,9); boardwalk(966,-83,7,81);
  sailboat(953,-108,coral,.91); sailboat(979,-61,blue,1.21);
  sailboat(954,-64,gold,.8); sailboat(980,-102,turquoise,1.02);
  hut(922,-59,blue);
  for(let i=0;i<9;i++) {
    const a=i*.57;
    ball(i%3?white:coral,980+17*Math.cos(a),-.93,-81+50*Math.sin(a),1.66,1.62,1.66);
  }

  // Green headlands around the rail tunnel, with the track clear to its portal.
  const stones=['#967e75','#726e70','#baa28b','#857976'];
  function headland(x,z,w,d,h) {
    ball(stones[1],x,-2,z,w,h,d);
    ball('#71a956',x,h*.39,z,w*.92,h*.54,d*.91);
    for(let i=0;i<21;i++) {
      const a=i*2.4, r=3+random()*4;
      ball(stones[i%4],x+Math.cos(a)*w*.92,-1,z+Math.sin(a)*d*.91,r,r*.81,r*.85,0,i);
    }
    for(let i=0;i<9;i++) {
      const a=i*2.4;
      palm(x+Math.cos(a)*w*.55,z+Math.sin(a)*d*.55,.66+random()*.7,h*.54);
    }
  }
  headland(655,-124,19,22,12); headland(924,-150,17,12,12);
  headland(935,-25,16,16,10);
  headland(726,52,31,19,18); headland(813,109,36,39,24);
  for(let i=0;i<70;i++) {
    const a=i*2.4, r=.23+(i%9)*.081, w=7+random()*5;
    const x=765+Math.cos(a)*r*86,z=103+Math.sin(a)*r*66;
    if(x<702 && Math.abs(z-103)<16) continue;
    ball(['#337960','#61a647','#90be4e','#448f66'][i%4],x,45*Math.sqrt(1-r*r),z,w,w*1.14,w,0,a);
  }
  // Stepped bounds keep the eye above the trees on the tunnel hill.
  for(const [w,h,d] of [[80,37,61],[58,58,47]]) {
    scene.userData.solids.push(new T.Box3(new T.Vector3(765-w,0,103-d),new T.Vector3(765+w,h,103+d)));
  }
  b(cream,684,18.5,103,5,3.6,27);
  for(const s of pair) {
    b('#928c80',685,8,103+s*10.75,5,19,4);
    for(let j=0;j<9;j++) ball(stones[j%4],687+random()*8,3,103+s*(17+j*2.4),6,6+random()*8,7,0,j);
  }

  // Tidal rocks frame a sea arch beyond the west cove.
  for(const s of pair) {
    ball(stones[1],602+s*14,1,-119,8.51,18,12,0,s*.4);
    ball(stones[2],602+s*15,2,-113,6.53,12,9,0,s);
    ball(stones[3],602+s*10.4,14,-118,9,6.82,9,0,s);
    ball('#77a750',602+s*8,18,-118,8.7,4,7);
  }
  ball(stones[0],602,16,-119,13.61,4.2,8.1);
  ball('#88b554',602,19,-119,11,2.59,6);
  for(let i=0;i<32;i++) {
    const z=17+random()*36;
    ball(i%2?'#b9eee0':'#70d5ce',601+(random()-.5)*57,-1.31,-95-z,3+random()*7,.17,.61);
  }
  for(let i=0;i<40;i++) {
    const a=i*tau/40;
    if(Math.abs(a-Math.PI)<.32) continue;
    const x=765+77*Math.cos(a), z=103+59*Math.sin(a);
    ball(stones[i%4],x,1,z,10,5+random()*9,10,0,i);
    ball('#72ad54',x,5,z,9,3+random()*8,9,0,i);
  }

  // A pair of bowstring arches over the existing bridge deck.
  const bridge=solid();
  for(const s of pair) {
    const z=bridgeZ+s*14.7;
    const arch=i=>[492+i*9.6,1+32*Math.sin(i*Math.PI/14),z];
    for(let i=0;i<14;i++) {
      beam(turquoise,...arch(i),...arch(i+1),2.28);
      if(i>0) beam(white,...arch(i),492+i*9.6,1,z,.58);
      if(s===1 && i%2 && i>2 && i<12) beam(white,...arch(i),492+i*9.6,arch(i)[1],-z,.93);
    }
    b(blue,559,-.27,z,138,2.61,2.91);
    for(const x of [492,627]) b(ink,x,-.34,z,7,6.41,3.25);
    b(white,635,9,z,2.33,19,2.36);
    b(coral,635,17,z,2.91,2,2.91);
    ball(gold,635,19,z,2.1,2.1,2.1);
  }
  b(ink,635,15,0,2.4,5.8,31);
  sign(scene,'渚島  NAGISA',blue,633.76,15,0,27,5.54).rotation.y=-Math.PI/2;
  bridge();
  mesh.finish(); finish();
  return turn;
}
