// Original profiles from the fleet sheets, modeled nose-forward along +X.
// Each cabin lists the four X positions along the sill, C-pillar, roof and windshield.
import * as T from '../vendor/three/three.module.min.js';
import { royale, royaleMaterial } from './royale.js';
export const LABELS = {
  kei:'Kei car', hatch:'Hatchback', sedan:'Four-door sedan', suv:'SUV', pickup:'Pickup',
  van:'Delivery van', coupe:'Sports coupe', muscle:'Muscle car', super:'Supercar',
  limo:'Stretch limousine', bus:'City bus', semi:'Semi truck', monster:'Monster truck',
};
export const SPEC = {
  kei:    {L:8.3, W:4.65, H:2.42, r:.92, top:4.79, cab:[-3.92,-3.49,1.49,2.57], wheels:[-2.68,2.68]},
  hatch:  {L:10, W:4.78, H:2.45, r:1, top:4.3, cab:[-4.65,-3.9,.74,2.64], wheels:[-3.14,3.24]},
  sedan:  {L:12.6,W:4.86, H:2.4, r:1.04, top:4.12, cab:[-4.66,-2.51,1.11,3.24], wheels:[-3.94,3.92]},
  suv:    {L:12.7,W:5.3, H:2.96, r:1.29, top:5.16, cab:[-5.94,-5.04,1.25,3.37], wheels:[-4.1,4.06]},
  pickup: {L:13.3,W:5.14, H:2.89, r:1.25, top:5.04, cab:[-.98,-.78,1.88,3.66], wheels:[-4.35,4.19]},
  van:    {L:12.4,W:5.12, H:2.64, r:1.1, top:5.95, cab:[-5.97,-5.78,3.16,4.85], wheels:[-4.06,4.22]},
  coupe:  {L:12.3,W:5.23, H:2.35, r:1.02, top:3.81, cab:[-4.91,-2.07,.67,3.04], wheels:[-4.08,3.94]},
  muscle: {L:13.9,W:5.5, H:2.58, r:1.19, top:4.03, cab:[-5.64,-2.84,-.21,1.98], wheels:[-4.36,4.36]},
  super:  {L:13.2,W:5.65, H:2.12, r:.96, top:3.29, cab:[-3.71,-1.68,.81,4.38], wheels:[-4.31,4.23]},
  limo:   {L:18.6,W:5, H:2.48, r:1.07, top:4.26, cab:[-7.22,-5.37,4.41,6.47], wheels:[-6.85,6.85]},
  bus:    {L:22,W:5.7,H:3.24,r:1.26,top:7.22,cab:[-10.96,-10.83,10.45,10.97],wheels:[-7,7.74]},
  semi:   {L:24,W:5.9,H:3.28,r:1.32,top:7.17,cab:[5.33,5.48,10.16,11.94],wheels:[-9.9,-7.03,3.21,5.95,9.8]},
  monster:{L:13.5,W:6.5,H:5.46,r:2.68,top:7.47,cab:[-3.9,-2.68,1.04,3.13],wheels:[-4.54,4.54]},
};
const black='#172031', tire='#202434', rim='#cedce3', glass='#1c3c58', sky='#427999';
const white='#fffaf0', red='#ff3436', silver='#9eafbf', amber='#ffad32';
const material = new T.MeshStandardMaterial({vertexColors:true, roughness:.49, metalness:.09, side:T.DoubleSide, flatShading:true});
const cache = new Map();

// Build a single colored mesh per model and paint. Even a fully loaded town only needs one draw per car.
export function buildCar(shape, paint, model='') {
  const key=shape+paint+model;
  const lux=model==='sakura-royale';
  if (!cache.has(key)) cache.set(key, lux?royale(paint):body(shape,paint,model));
  const m=new T.Mesh(cache.get(key),lux?royaleMaterial:material);
  m.castShadow=m.receiveShadow=true;
  return m;
}

function body(shape,paint,model) {
  const points=[], colors=[], rgb=new T.Color();
  function face(color,...vertices) {
    rgb.set(color);
    for(let j=1;j<vertices.length-1;j++) {
      for(const v of [vertices[0],vertices[j],vertices[j+1]]) {
        points.push(...v); colors.push(rgb.r,rgb.g,rgb.b);
      }
    }
  }
  function box(c,x,y,z,w,h,d) {
    const v=(sx,sy,sz)=>[x+sx*w/2,y+sy*h/2,z+sz*d/2];
    // Double-sided paint hides reversed faces, but shadow normal bias still follows the winding.
    for(const s of [-1,1]) {
      face(c,v(s,-s,-1),v(s,s,-1),v(s,s,1),v(s,-s,1));
      face(c,v(s,s,-1),v(-s,s,-1),v(-s,s,1),v(s,s,1));
      face(c,v(s,-1,s),v(s,1,s),v(-s,1,s),v(-s,-1,s));
    }
  }
  function disk(color,x,y,z,r,depth,axis='z',segments=24) {
    const pt=(i,d)=> {
      const a=i*Math.PI*2/segments, dx=Math.cos(a)*r, dy=Math.sin(a)*r;
      return axis==='z'?[x+dx,y+dy,z+d]:[x+d,y+dy,z+dx];
    };
    for(let i=0;i<segments;i++) {
      const d=depth/2;
      face(color,pt(i,-d),pt(i+1,-d),pt(i+1,d),pt(i,d));
      for(const sign of [-1,1]) face(color,pt(i,sign*d),pt(i+1,sign*d),axis==='z'?[x,y,z+sign*d]:[x+sign*d,y,z]);
    }
  }
  const {L,W,H,r,top,cab,wheels}=SPEC[shape];
  const front=L/2, side=W/2;
  const sport=shape==='coupe'||shape==='super', muscle=shape==='muscle', big=shape==='monster';
  const boxy=['kei','suv','van','semi','bus','pickup'].includes(shape);
  const commercial=['van','bus','semi'].includes(shape);
  const miniTruck=model==='canyon-hauler', pie=model==='pie-truck';
  const lower=big?3.34:sport?.38:r*.64, nose=sport?H*.73:H-(boxy?.09:.29);
  const shadow=new T.Color(paint).multiplyScalar(.53);
  const stripe=paint==='#eff4fe'?black:white;
  const sides=[-1,1];
  // Chamfered sills and shoulders, with separate front and rear overhangs.
  const sections=[[-front,H-.19,.88],[-front+.52,H,.99],[wheels[0],H+.05,1],[-.25,H,.97],
    [wheels.at(-1),H-.04,1],[front-.56,nose+.15,.97],[front,nose,.84]];
  function ring([x,y,f]) {
    const z=side*f;
    return [[x,lower,-z*.91],[x,lower+.31,-z],[x,y-.28,-z],[x,y,-z*.86],
      [x,y,z*.86],[x,y-.28,z],[x,lower+.31,z],[x,lower,z*.91]];
  }
  for(let j=1;j<sections.length;j++) {
    const a=ring(sections[j-1]), b=ring(sections[j]);
    for(let i=0;i<8;i++) {
      const k=(i+1)%8;
      face([0,6,7].includes(i)?shadow:paint,a[i],a[k],b[k],b[i]);
    }
    if (muscle) for(const s of sides) {
      const y0=sections[j-1][1]+.022, y1=sections[j][1]+.022;
      face(stripe,[a[0][0],y0,s*.2],[a[0][0],y0,s*.83],[b[0][0],y1,s*.83],[b[0][0],y1,s*.2]);
    }
  }
  face(paint,...ring(sections[0])); face(paint,...ring(sections.at(-1)).reverse());
  box(black,0,lower-.02,0,L-.64,.23,W*.89);
  // Trapezoidal greenhouse, raked windshields and recessed individual side windows.
  const [back,roofBack,roofFront,wind]=cab, sill=H-.09, baseW=side*.86, roofW=side*(boxy?.795:sport?.65:.706);
  const at=(x,t,s)=>[x,sill+t*(top-sill),s*(baseW+t*(roofW-baseW))];
  for(const s of sides) {
    const sideFace=(color,...v)=>face(color,...(s>0?v.reverse():v));
    sideFace(paint,at(back,0,s),at(roofBack,1,s),at(roofFront,1,s),at(wind,0,s));
    const bp=back+.17, fp=wind-.17;
    const cuts=shape==='bus'?9:shape==='limo'?4:shape==='suv'||shape==='van'?3:
      ['pickup','monster','semi','super'].includes(shape)?1:2;
    const split=shape==='coupe'||muscle?.32:shape==='pickup'?.4:.5;
    const frac=i=>cuts===2&&i===1?split:i/cuts;
    function windowPoint(t,i,margin) {
      const min=bp+(roofBack+.03-bp)*t, max=fp+(roofFront-.03-fp)*t;
      const p=at(min+(max-min)*frac(i)+margin,t,s);
      p[2]+=s*.035; return p;
    }
    for(let i=0;i<cuts;i++) {
      const a=windowPoint(.08,i,.07), b=windowPoint(.89,i,.07), c=windowPoint(.89,i+1,-.07), d=windowPoint(.08,i+1,-.07);
      sideFace(glass,a,b,c,d);
      const p=windowPoint(.62,i,.07), q=windowPoint(.88,i,.07), u=windowPoint(.88,i+1,-.07);
      for (const v of [p,q,u]) v[2]+=s*.012;
      sideFace(sky,p,q,u);
    }
    const four=['sedan','suv','hatch','limo'].includes(shape);
    if(four) box(shadow,(back+wind)*.5,(H+lower)/2,s*(side*.99),.055,H-lower,.07);
    for (const x of four?[back*.57,(wind+back)*.5+.47]:[Math.max(-2,back+.6)]) {
      box(black,x,H-.52,s*(side*.99),.58,.13,.12);
      box(rim,x,H-.47,s*(side*1.015),.5,.075,.07);
    }
    box(black,wind-.69,H+.14,s*(side-.08),.26,.14,.85);
    box(paint,wind-.68,H+.31,s*(side+.24),.62,.36,.45);
    box(silver,wind-.99,H+.33,s*(side+.24),.045,.23,.31);
    box(sport?black:shadow,0,lower+.13,s*side,L*.48,.24,.16);
    if(four) box(silver,(back+wind)/2,H+.015,s*baseW,wind-back,.085,.1);
  }
  const roofColor=shape==='super'?black:commercial||model==='bento-box'?white:paint;
  for(const [lo,hi] of [[back,roofBack],[wind,roofFront]]) {
    const pane=(t,s)=>at(lo+(hi-lo)*t,t,s*.96);
    const paneFace=(color,...v)=>face(color,...(lo===wind?v.reverse():v));
    paneFace(glass,pane(0,-1),pane(0,1),pane(1,1),pane(1,-1));
    const trim=lo===wind?1:-1;
    const a=pane(.64,-1), b=pane(.97,-1), c=pane(.97,1), d=pane(.87,1);
    for(const q of [a,b,c,d]) q[0]+=.018*trim;
    paneFace(sky,a,b,c,d);
    // Edge seals, twin wipers and a high brake lamp on the rear glass.
    function strip(t,u,left,right,color) {
      const v=[pane(t,left),pane(t,right),pane(u,right),pane(u,left)];
      for(const p of v) p[0]+=.036*trim;
      paneFace(color,...v);
    }
    strip(.04,.105,-1,1,black);
    if(trim>0) for(const i of [-.81,.03]) strip(.15,.19,i,i+.72,black);
    else {
      strip(.81,.88,-.32,.32,red);
      if(shape==='van') {
        strip(.02,.97,-.034,.034,roofColor);
        strip(.12,.17,-.29,-.06,black);
      }
    }
    for(const s of sides) face(paint,pane(0,s),at(lo,0,s),at(hi,1,s),pane(1,s));
  }
  box(roofColor,(roofFront+roofBack)/2,top,0,roofFront-roofBack+.22,.2,roofW*2+.13);
  const roofX=(roofFront+roofBack)/2, span=roofFront-roofBack;
  if(['sedan','hatch','coupe','limo','kei'].includes(shape)) {
    box(black,roofX,top+.12,0,span*.61,.055,roofW*1.44);
    box(glass,roofX,top+.158,0,span*.54,.03,roofW*1.29);
    box(sky,roofX+span*.19,top+.18,0,span*.1,.025,roofW*1.26);
    if(shape==='limo') box(silver,roofX,top+.2,0,.11,.06,roofW*1.43);
  }
  for(const s of sides) {
    box(shadow,roofX,top+.102,s*roofW*.91,span,.036,.078);
    if(shape==='van'||shape==='pickup'||shape==='semi')
      box(roofColor,roofX,top+.14,s*roofW*.6,span*.84,.12,.14);
    // The shut line follows the sloping hood on either side of the grille.
    if(!commercial) for(let i=4;i<sections.length;i++) {
      const start=sections[i-1], end=sections[i], a=Math.max(wind,start[0]);
      if(end[0]<=a) continue;
      const line=(x,offset)=>[x,start[1]+(end[1]-start[1])*(x-start[0])/(end[0]-start[0])+.022,s*side*.67+offset];
      face(shadow,line(a,0),line(a,.052),line(end[0],.052),line(end[0],0));
    }
  }
  if(muscle) for(const s of sides) box(stripe,(roofFront+roofBack)/2,top+.113,s*.51,roofFront-roofBack+.2,.03,.6);
  if(shape==='pickup') {
    box(black,-3.72,H+.08,0,5.34,.15,W*.81);
    for(let i=-3;i<=3;i++) box('#3a4554',-3.72,H+.18,i*.52,5.05,.1,.19);
    for(const s of sides) box(paint,-3.68,H+.23,s*side*.87,5.5,.5,.38);
    box(paint,-front+.22,H+.18,0,.39,.59,W*.9);
    box(black,-front-.056,H-.24,0,.12,.24,.82);
    box(silver,-front-.13,H-.2,0,.07,.11,.59);
    for(const s of sides) {
      box(black,-3.68,H+.51,s*side*.87,5.5,.1,.39);
      for(const x of [-5.6,-1.7]) box(silver,x,H+.58,s*side*.87,.31,.09,.22);
    }
    if(miniTruck) for(const s of sides) box(black,-1.57,H+.94,s*1.79,.27,2,.3);
  }
  if(shape==='suv'||big||miniTruck) for(const s of sides) {
    box(black,(roofFront+roofBack)/2,top+.27,s*roofW*.82,roofFront-roofBack,.24,.23);
    box(silver,0,lower-.04,s*side,L*.49,.19,.32);
  }
  if(shape==='semi') {
    box('#e6e9e9',-3.65,5.29,0,16.4,6.74,W*.99);
    for(const s of sides) {
      for(let i=-11.6;i<4.4;i+=.7) box('#b6c2cb',i,5.28,s*side,.13,6.34,.08);
      box(paint,-3.65,4.3,s*(side+.08),16.42,1.17,.15);
      box(rim,4.91,5,s*side,.48,7,.48);
    }
  }
  if (shape==='bus'||shape==='van') {
    for(const s of sides) {
      box(white,0,H-.36,s*(side-.03),L-.84,.38,.18);
      if (shape==='bus') for(const x of [-2,4.7]) {
        box(black,x,3.6,s*(side+.015),2.4,5.78,.15);
        for(const o of [-.55,.55]) box(sky,x+o,4.05,s*(side+.12),.94,4.56,.08);
      }
      if (pie) for(let i=0;i<9;i++) box(i%2?white:red,-5.14+i*.82,top-.04,s*roofW,.83,.57,.42);
    }
    if (shape==='bus') for(const x of [-5,4]) {
      box(silver,x,top+.32,0,5,.42,3);
      for(let i=-4;i<=4;i++) box(black,x+i*.44,top+.55,0,.22,.1,2.4);
    }
  }
  if(shape==='semi') {
    const door=-front+.1;
    for(const s of sides) {
      box(silver,door,H+1.15,s*.32,.14,5.2,.1);
      box(black,door-.08,H+.27,s*.45,.09,.13,.46);
    }
  }
  if(sport || shape==='hatch') {
    const y=shape==='hatch'?top+.08:H+(shape==='super'?.59:1);
    const x=shape==='hatch'?roofBack-.24:-front+.51;
    if(sport) for(const s of sides) {
      box(black,x,y-.51,s*1.6,.21,1,.19);
      box(black,x,y,s*(side-.04),1.06,.59,.12);
      const outer=s*(side+.02);
      if(shape==='super') face(black,[-2.79,lower+.48,outer],[-1.74,H-.41,outer],[.29,H-.42,outer],[-1.52,lower+.42,outer]);
    }
    box(shape==='super'?black:paint,x,y,0,1.04,.19,W);
    box(black,front-.38,lower,0,1.22,.14,W*.93);
  }
  if (shape==='super') {
    for (let i=0;i<5;i++) box(black,-5.88+i*.45,H+.1,0,.29,.14,3.44);
    for (const s of sides) {
      const z=s*(side+.09);
      face(shadow,[-3.04,lower+.15,z],[.42,lower+.18,z],[2.65,H-.45,z],[-1.43,lower+.46,z]);
      box(black,front+.1,lower+.32,s*1.39,.28,.46,.88);
    }
  }
  if(muscle) {
    box(black,3.94,H+.2,0,2.68,.49,1.51);
    box(silver,5.29,H+.22,0,.08,.24,1.15);
    box(black,-front+.36,H+.15,0,.68,.45,W*.94);
  }
  // Fascias: twin round lamps on the muscle car, swept lights on the coupes.
  const fy=(lower+nose)/2+.11;
  box(black,front+.035,fy,0,.12,(nose-lower)*.6,W*(muscle?.82:.39));
  for(let j=-1;j<=1;j++) box('#60717d',front+.115,fy+j*.17,0,.063,.058,W*.32);
  box(commercial||muscle?rim:black,front+.035,lower+.08,0,.28,.21,W*.86);
  for(const s of sides) {
    if (muscle||shape==='kei'||big) {
      for (const z of muscle?[1.24,1.99]:[side*.62]) {
        disk(black,front+.12,fy,s*z,.39,.19,'x');
        disk('#fff6c8',front+.23,fy,s*z,.287,.06,'x');
      }
    } else {
      box(black,front+.05,fy+.19,s*side*.61,.16,sport?.39:.62,side*.47);
      box('#fffad2',front+.15,fy+.22,s*side*.61,.085,sport?.22:.39,side*.42);
      box(amber,front+.16,fy+.19,s*side*.81,.075,.25,.14);
      if(sport) face(white,[front+.05,fy+.41,s*side*.77],[front-.97,nose+.28,s*side*.83],[front-.26,nose+.1,s*side*.54]);
    }
    box('#761f32',-front-.035,H-.62,s*side*.59,.16,.62,side*.56);
    box(red,-front-.13,H-.58,s*side*.57,.08,.28,side*.48);
    box(amber,-front-.18,H-.59,s*side*.77,.05,.22,.24);
    box(white,-front-.18,H-.78,s*side*.49,.05,.11,side*.25);
    if(!muscle && !big && shape!=='kei') {
      box(silver,front+.16,fy-.28,s*side*.57,.08,.09,side*.38);
      box(white,front+.202,fy+.29,s*side*.61,.035,.065,side*.38);
    }
    disk(silver,-front-.01,lower+.03,s*side*.64,.18,.44,'x',12);
    disk(black,-front-.24,lower+.03,s*side*.64,.12,.035,'x',12);
  }
  for(const s of sides) {
    box(black,s*(front+.143),lower+.31,0,.08,.47,1.22);
    box(shape==='kei'?amber:white,s*(front+.19),lower+.31,0,.06,.37,1.09);
    for(let k=0;k<4;k++) box(black,s*(front+.23),lower+.29,(k-1.5)*.19,.025,.16,.083);
  }
  // Wrap the tires in curved fender lips and blend the crown into the hood.
  for (const x of wheels) for (const s of sides) {
    if (big || shape==='semi' && x<6) continue;
    const outer=s*(side+.15), c=shape==='suv'?black:paint;
    for (let j=0;j<14;j++) {
      const pt=(i,rad,z)=>[x+Math.cos(i*Math.PI/14)*rad,r+Math.sin(i*Math.PI/14)*rad,z];
      const a=pt(j,r*1.045,outer), d=pt(j+1,r*1.045,outer);
      const b=pt(j,r*1.145,outer), e=pt(j+1,r*1.145,outer);
      face(c,a,b,e,d);
      const inset=i=>{
        const p=pt(i,r*1.145,s*side*.76);
        p[1]=Math.min(p[1],H-.08);
        return p;
      };
      face(c,b,inset(j),inset(j+1),e);
    }
  }
  // Tire shoulders, inset alloys, five split spokes, hubs and brake discs.
  for(const x of wheels) for(const s of sides) {
    const edge=side+(big?.94:.13), depth=big?1.98:.88;
    if(!big) disk(black,x,r*1.06,s*(edge-depth*.56),r*1.06,depth*.89);
    disk(tire,x,r,s*(edge-depth*.5),r,depth);
    const rr=r*(big?.48:sport?.765:.65);
    disk(rim,x,r,s*(edge+.014),rr,.056);
    disk('#394455',x,r,s*(edge+.056),rr*.87,.05);
    const spokes=big?6:commercial?8:sport?7:5;
    for(let i=0;i<spokes;i++) {
      const a=i*2*Math.PI/spokes, pt=(a,k)=>[x+Math.cos(a)*rr*k,r+Math.sin(a)*rr*k,s*(edge+.096)];
      face(muscle?'#ebd19b':rim,pt(a-.38,.22),pt(a-.112,.96),pt(a+.15,.96),pt(a+.27,.22));
    }
    disk(sport?red:silver,x,r,s*(edge+.11),rr*.29,.072,'z',12);
    for(let i=0;i<spokes;i++) {
      const a=i*2*Math.PI/spokes, px=x+Math.cos(a)*rr*.18, py=r+Math.sin(a)*rr*.18;
      const lug=(dx,dy)=>[px+dx*.03,py+dy*.03,s*(edge+.154)];
      face(black,lug(-s,-1),lug(s,-1),lug(s,1),lug(-s,1));
    }
    if(big) for(let i=0;i<24;i++) {
      const tread=(a,z)=>[x+Math.cos(a)*r*1.015,r+Math.sin(a)*r*1.015,s*(edge-z)];
      const a=i*Math.PI/12;
      face('#353c4c',tread(a,.04),tread(a+.12,.04),tread(a+.2,depth),tread(a+.08,depth));
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals(); geometry.computeBoundingBox();
  return geometry;
}
