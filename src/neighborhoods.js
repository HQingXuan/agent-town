// Scenery beyond the old shopping street. The road, canal and railway meet at x = ±192.
import * as T from '../vendor/three/three.module.min.js';
import { batch, rearFacade, sign } from './district.js';
import { rng } from './race.js';
import { port, heights } from './regions.js';

const cream='#fff3d9', ink='#30455d', tile='#485d71', red='#e04932', gold='#ffc449';
const asphalt='#687481', stone='#c9c8bd', wood='#995331', white='#fffdf2', steel='#939fa5';
const pair=[-1,1];

// Deck, railings and piers below and beside a road over water.
export function bridgeDeck(b,x0,x1,z) {
  const x=(x0+x1)/2, w=x1-x0;
  b(stone,x,-.75,z,w,1.5,25);
  for(const s of pair) {
    b(white,x,2.2,z+s*12.6,w,.6,.6);
    for(let i=x0+3;i<x1;i+=6) b(white,i,1,z+s*12.6,.6,2,.6);
    b(steel,x,-1.2,z+s*12.6,w,2,1);
  }
  for(let i=x0+15;i<x1-6;i+=30) b(stone,i,-3,z,5,5,17);
}

// The street, lamps and parking of any district, plus drawing helpers for the rest of its scenery.
export function street(scene,region) {
  const {box:b,ball,finish,solid}=batch(scene), Z=region.z;
  const [start,end]=region.street, side=Math.sign(end-start), length=Math.abs(end-start);
  const random=rng(71+side);
  function tree(x,z,y=0,k=1,autumn=false) {
    const colors=autumn ? (random()<.55?['#c84129','#fa6930','#ff994b']:['#e38b25','#ffc139','#ffe68c']) :
      ['#397f67','#68aa62','#97c966'];
    b('#72503c',x,y+4*k,z,1.2*k,8*k,1.2*k);
    for(let j=0;j<10;j++) {
      const a=j*2.4, r=(j%4)*1.45*k, w=(2.7+random()*2)*k;
      ball(colors[(j+1)%3],x+Math.cos(a)*r,y+(12-j%4*1.4)*k,z+Math.sin(a)*r,w,w*.93,w,random(),a);
    }
  }
  function beam(c,x,y,z,x2,y2,z2,w) {
    const dx=x2-x,dy=y2-y,dz=z2-z;
    b(c,(x+x2)/2,(y+y2)/2,(z+z2)/2,Math.hypot(dx,dy,dz),w,w,0,-Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz)));
  }
  function road(x,z,d) {
    b(asphalt,x,.18,z,15,.43,d);
    for(let j=z-d/2+5;j<z+d/2;j+=9) if(Math.abs(j-Z)>15) b(cream,x,.43,j,.5,.06,4);
    for(const s of pair) {
      b(cream,x+6.5*s,.44,z,.4,.06,d);
      for(let j=-3;j<=3;j++) {
        b(cream,x+s*11,.52,Z+j*2.3,4,.08,1.2);
        b(cream,x+j*2,.54,Z+s*13,1.15,.08,4);
      }
      b(ink,x+s*10,6,Z+s*11,.65,12,.65);
      b(ink,x+s*6,11,Z+s*11,8,.5,.5);
      b(ink,x+s*3,10.6,Z+s*11,5,2,1);
      for(let i=-1;i<=1;i++) ball(i===-1?'#36edba':'#5e6e7d',x+s*3+i*1.4,10.6,Z+s*11+.6,.58,.58,.27);
    }
  }
  const mid=(start+end)/2;
  b(asphalt,mid,.07,Z,length,.1,19);
  for(const s of pair) {
    b(cream,mid,.18,Z+s*8.65,length,.08,.32);
    b('#dedbd0',mid,.19,Z+s*11.8,length,.24,4.6);
    b('#f5be58',mid,.36,Z+s*12.5,length,.09,.63);
  }
  for(let i=2;i<length;i+=9) b('#f6bc51',start+i*side,.2,Z,5,.08,.36);
  for(let i=14;i<length;i+=36) {
    const x=start+i*side, z=(i%72<36?-1:1)*10.8;
    if(region.plots.some(p=>p.side*z>0 && Math.abs(p.x-x)<14)) continue; // clear of the driveways
    b(tile,x,5,Z+z,.48,10,.48);
    b(tile,x,10,Z+z*.79,.58,.59,5.1);
    b(white,x,9.5,Z+z*.6,1,.6,2.7);
  }
  // Six additional parking bays on the near side of the street.
  const p=region.parking;
  b('#838d97',p,.27,Z+31,50,.4,34);
  for(let i=-3;i<=3;i++) b(cream,p+i*8,.52,Z+38,.34,.07,13);
  for(let i=0;i<6;i++) b(gold,p+(i-2.5)*8,.72,Z+44,4,.55,.8);
  b(ink,p-23,5,Z+23,.69,10,.69);
  b('#2873a5',p-23,9,Z+23,5,5,.7);
  sign(scene,'P','#2873a5',p-23,9,Z+23.4,6,4.9);
  return {b,ball,tree,beam,road,finish,solid,random};
}

export function hillside(scene) {
  const {b,ball,tree,beam,road,finish,solid,random}=street(scene,heights);
  b('#d5c6ad',-340,-.5,0,296,1,340);
  road(-487,0,400); road(-204,41,82);
  b(asphalt,-339.5,.08,169,295,.15,9);
  b(asphalt,-198,.09,165,12,.16,17);
  b(asphalt,-188,.09,-151,9,.16,122);
  b(asphalt,-169,.13,-208,40,.16,12);
  b(asphalt,-339,.1,81,295,.18,12);
  for(let x=-476;x<-192;x+=9) b(cream,x,.24,81,5,.1,.36);
  // Stepped stone embankments and narrow streets climbing the slope.
  for(let j=0;j<4;j++) {
    const z=-91-36*j,y=6+j*9;
    const built=solid();
    b('#8f9487',-340,y/2,z,294,y,36);
    b('#9fb673',-340,y,z,294,.6,35);
    built();
    for(let i=0;i<42;i++) b(i%3?'#a2a295':'#b6b3a3',-483+i*7,y-3,z+18,6.8,5.7,.52);
    b('#ded2bc',-340,y+.2,z+18,294,.8,1.7);
    for(let x=-476;x<-201;x+=18) {
      if (j===0 && x<-313 && x>-420) continue;
      tree(x,z+12,y,.7+random()*.56,random()>.28);
    }
  }
  // The top street overlooks a wooded bank on the reverse side of the terrace.
  for(let i=0;i<21;i++) {
    const x=-479+i*13.8;
    b('#9ca490',x,16,-217.5,13.3,32,1.4);
    ball(i%3?'#77a45f':'#628e58',x,8,-224,15,21+i%4*2,18,0,i);
    ball(i%2?'#417e59':'#59955e',x,27,-218,9,10+i%5,9,0,i);
  }
  for(let i=0;i<65;i++) {
    const x=-600+random()*72,z=random()*380-200;
    if (Math.abs(z)<45 || Math.abs(z-111)<49) continue;
    ball('#7d9d65',x,0,z,30,12+random()*28,30);
    tree(x,z,20,1+random(),true);
  }
  // Timber facades, tiled ridges and shop curtains.
  function townhouse(x,y,z,w,h,accent,label) {
    const built=solid();
    b('#f3dfbd',x,y+h/2,z,w,h,15);
    rearFacade(b,x,y,z-7.5,w,h);
    for(const s of pair) {
      b(tile,x,y+h+1.8,z+s*4,w+2,1,9.8,s*.39);
      for(let i=-w/2;i<=w/2;i+=2) b('#5a7080',x+i,y+h+2.32,z+s*4,.37,.32,9.6,s*.39);
      b(wood,x+s*(w/2-.65),y+h/2,z+7.55,1.1,h,1);
    }
    b(ink,x,y+h+3.8,z,w+2,1.2,1.3);
    b(wood,x,y+4,z+7.6,w,8,.56);
    for(let i=0;i<7;i++) b(i===3?ink:'#ffcf84',x+(i-3)*w*.13,y+3.8,z+8,w*.1,5.8,.32);
    b(tile,x,y+8.5,z+9.1,w+1,.75,4,.26);
    for(let i=-1;i<=1;i++) b(accent,x+i*3,y+6.4,z+9.5,2.71,3.1,.3);
    if(h>11) {
      b('#566270',x,y+12,z+7.9,w*.82,4,.5);
      for(let i=-3;i<=3;i++) b(wood,x+i*w*.12,y+12,z+8.4,.5,4,.4);
    }
    if(label) sign(scene,label,accent,x,y+9.7,z+10.5,w*.86,3.3);
    built();
  }
  for(let j=0;j<3;j++) for(let i=0;i<11;i++) {
    if(!j && i>=2 && i<=6) continue;
    townhouse(-468+i*25,6.3+9*j,-94-j*36,22,12+Math.floor(random()*2)*6,[red,ink,wood][i%3]);
  }
  for(const [x,z,text,c] of [[-419,68,'そば',ink],[-385,67,'茶房', '#4b825c'],[-257,68,'和菓子',red],[-411,-40,'旅館',wood]])
    townhouse(x,0,z,16,14,c,text);
  // Three-storey pagoda with swept eaves, gold finial and a stone approach.
  const cx=-375,cz=-66;
  b('#ada395',cx,3,cz,60,6,54);
  for(let j=0;j<10;j++) b('#e1d8bf',cx,3-j*.29,-39+j*2,21,6-j*.58,2.1);
  const pagoda=solid();
  for(let level=0;level<3;level++) {
    const y=6+level*13,w=27-4*level;
    b('#a92d23',cx,y+5,cz,w,11,w);
    b('#ffe1ae',cx,y+5.6,cz,w+.2,6,w+.2);
    for(const s of pair) for(let i=-2;i<=2;i++) {
      b(red,cx+i*w/4,y+5,cz+s*w/2,1.4,10,1.3);
      b(red,cx+s*w/2,y+5,cz+i*w/4,1.3,10,1.4);
    }
    b(wood,cx,y+9,cz,w+8,1.8,w+8);
    for(let j=0;j<7;j++) {
      const d=(w+16)*(1-j*.105);
      b(j===0?'#213d49':'#3e6267',cx,y+10+j*.86,cz,d,1.1,d);
    }
    for(const s of pair) for(const t of pair) {
      const x=cx+s*(w/2+8),z=cz+t*(w/2+8);
      beam('#244955',x,y+13,z,x-6*s,y+10,z-6*t,1.7);
      ball(gold,x,y+9,z,.8,1.1,.8);
    }
  }
  b(ink,cx,53,cz,.8,15,.8);
  for(let i=0;i<6;i++) b(gold,cx,49+i*1.7,cz,4-i*.48,.77,4-i*.48);
  pagoda();
  for(const s of pair) {
    b(red,cx+10*s,10,-23,2.5,20,2.6,0,0,-s*.055);
    b(ink,cx+9.5*s,1.55,-23,3.3,3.1,3.3);
    beam(ink,cx+13*s,20,-23,cx+19*s,21.5,-23,1.9);
    for(let j=0;j<4;j++) {
      const x=cx+s*13,z=-30-j*5,y=2+j*1.2;
      b(steel,x,y,z,1.4,5,1.4); b('#ffdc80',x,y+2.9,z,2.6,2.3,2.6);
      b(tile,x,y+4.2,z,3.9,.68,3.9); ball(tile,x,y+4.8,z,1.3,1.2,1.3);
    }
  }
  b(red,cx,14,-23,32,2,2); b(red,cx,18.5,-23,35,2.3,3);
  b(ink,cx,20,-23,30,1.6,3.7); b(gold,cx,16,-21.8,3,5,.7);
  for(const [x,z] of [[-415,-60],[-356,-47],[-401,-25],[-354,-20],[-319,-31],[-307,-67],[-197,-50],[-475,28],[-267,62],[-358,22],[-280,56],[-475,-55],[-365,62]]) tree(x,z,0,1.25,true);
  for(const x of [-473,-429,-409,-395,-361,-331,-306,-258,-196]) {
    // Not in front of a parking space.
    if(x!==-429) tree(x,-15,0,.79,true);
    if(x!==-196 && x!==-395) tree(x,14,0,.67,true);
  }
  for(const x of [-392,-363,-334,-310]) tree(x,-84,6,1.2,true);
  // Tea garden by the station with a hedge, umbrellas and benches.
  for(const x of [-321,-300,-282]) {
    b(wood,x,1,64,11,1,2);
    b(wood,x,4.6,60,.6,9,.6);
    for(let j=0;j<3;j++) b(x===-300?cream:red,x,8+j*.7,60,10-3*j,.9,10-3*j);
    for(const side of pair) b('#629456',x+side*6,1.15,70,7,2.3,3);
  }
  // Side channel joins the Sakuragawa canal under two vermilion footbridges.
  for(const [x,z,w,d] of [[-396,122,408,17],[-343,63,17,100],[-343,-43,17,60]]) {
    b('#4aabb2',x,.22,z,w,.22,d);
    for(const s of pair) b('#9a9e96',x+(d>w?9*s:0),.57,z+(d>w?0:9*s),d>w?1.6:w,1.3,d>w?d:1.6);
    for(let i=0;i<80;i++) b('#a0dad3',x+(random()-.5)*(w-5),.37,z+(random()-.5)*d,3,.07,.47);
  }
  for(const [x,z] of [[-343,53],[-343,-40]]) for(let j=-6;j<=6;j++) {
    const y=3.5-j*j*.08;
    b('#b96739',x+j*2,y,z,2.1,1,8,0,0,-j*.08);
    for(const s of pair) {
      b(red,x+j*2,y+3,z+4*s,2.28,.58,.64,0,0,-j*.08);
      if(!(j%2)) b(red,x+j*2,y+1.8,z+4*s,.65,4,.65);
    }
  }
  for(const z of [-11,11,75,87]) {
    b(red,-343,2,z,22,.72,.72);
    for(const x of [-353,-348,-343,-338,-333]) b(red,x,1,z,.65,2.5,.65);
  }
  b(asphalt,-343,.47,81,20,.24,12);
  // Local station and paired platforms.
  b('#c4bdad',-304,1.3,114,112,3,10);
  for(const z of [91,114]) {
    b('#ddd7c7',-304,1.5,z,105,2.7,8);
    b(gold,-304,3,z+(z===91?3:-3),105,.3,.7);
    for(let x=-352;x<-249;x+=12) b(tile,x,7,z,.83,11,.9);
    b('#57877f',-304,13,z,108,1.4,13,z===91?-.15:.15);
    b(cream,-304,12,z+6,108,1.4,.74);
  }
  sign(scene,'紅葉台駅','#266356',-304,11.7,98,24,5);
  for(let i=0;i<14;i++) {
    townhouse(-481+i*21,0,151,19,13+i%3*3,ink);
    if(i%2===0) tree(-476+i*21,136,0,1.2,true);
  }
  finish();
}

export function harbor(scene) {
  const {b,ball,tree,beam,road,finish,solid,random}=street(scene,port);

  for(let j=0;j<800;j++) b(j%3?'#8ed6db':'#cfefdf',194+random()*420,-1.39,random()*410-205,1+random()*8,.08,.35+random()*.52);
  function quay(x,z,w,d) {
    b('#85969b',x,-1.65,z,w,3.1,d);
    b('#d4d3c6',x,-.16,z,w,.32,d);
    if (z===-39 || z===-130) return;
    for(let j=x-w/2+4;j<x+w/2;j+=10) {
      b(ink,j,-.3,z+d/2,2.5,2.6,1.23);
      b(gold,j,.52,z+d/2-1,1.4,1.2,1.4);
    }
  }
  quay(330,-39,276,108);
  quay(245,64,106,98);
  quay(326,34,62,41);
  quay(396,49,78,72);
  quay(282,-130,180,75);
  quay(231,178,78,94);
  // The canal opens into the harbor between two quays.
  road(319,-38,107);
  b(asphalt,255,.1,-95,126,.18,12);
  b(asphalt,228,.1,161,72,.18,9);
  b(asphalt,198,.11,84,12,.2,13);
  road(204,39,78);
  // Ferry terminal entrance and the covered fish market, facing the street.
  function market(x,z,w,accent,text) {
    const built=solid();
    b('#fff1d1',x,6,z,w,12,15);
    rearFacade(b,x,0,z-7.5,w,12);
    b(ink,x,5,z+7.7,w-2,9,.5);
    for(const s of pair) {
      b('#547991',x,14,z+s*4,w+2,1,9.8,s*.46);
      for(let j=-w/2;j<=w/2;j+=2) b('#709bb0',x+j,14.6,z+s*4,.32,.38,9.5,s*.46);
    }
    for(let j=0;j<10;j++) b(j%2?cream:accent,x+w*((j+.5)/10-.5),8,z+10,w/10,.73,5,.27);
    for(let j=-2;j<=2;j++) {
      b('#b58854',x+w*.18*j,1.4,z+9,w*.15,3,3);
      ball(j%2?'#8ec4cd':'#f39e74',x+w*.18*j,3.1,z+9,w*.07,.8,1);
    }
    sign(scene,text,accent,x,11,z+8,w*.91,4.3);
    built();
  }
  market(214,-79,36,'#207591','青葉水産');
  market(253,-79,37,red,'海鮮食堂');
  market(291,-79,33,'#218474','朝 市');
  market(236,76,37,'#1e6b98','青葉港 桟橋');
  market(274,76,30,'#bb583f','港カフェ');
  for(const x of [198,252,303,333,388,445]) tree(x,-13,0,.79);
  for(const x of [216,276,353,367,427]) tree(x,14,0,.85);
  const colors=['#cf513f','#3c789c','#efad40','#338a80','#f1ece2'];
  // Striped dock aprons, cargo stock and a waterfront promenade.
  for(const x of [207,228,249]) {
    market(x,150,19,x===228?red:'#27718c','港町');
    tree(x+3,133,0,.82);
    for(let j=0;j<3;j++) container(x,0,174+j*9,colors[j]);
  }
  for(const x of [284,349,429]) {
    b(steel,x,5.8,24,.72,12,.72);
    b(x===349?red:'#3688a6',x+2,10,24,4.4,4.8,.4);
    b(cream,x+2,10,24,4.6,.76,.52);
  }
  for(let j=0;j<17;j++) b(j%2?gold:ink,431,.2,35+2.7*j,1.5,.3,2.7);
  for(let j=0;j<4;j++) {
    b('#aa774a',361+j*6,1.7,76,5.3,3.5,6);
    b(cream,361+j*6,1.82,76,.74,3.62,6.2);
  }
  // Corrugated freight containers below twin ship-to-shore cranes.
  function container(x,y,z,c) {
    const built=solid();
    b(c,x,y+3.5,z,17.4,7,7.6);
    for(let i=-7;i<=7;i+=2) {
      b(c,x+i,y+3.5,z+3.9,.6,6.6,.44);
      b(c,x+i,y+7,z,.6,.4,7.4);
    }
    for(const s of pair) b(cream,x+8.8,y+3.3,z+1.7*s,.23,6,.3);
    built();
  }
  for(let j=0;j<4;j++) for(let i=0;i<8;i++) {
    const x=211+i*19,z=-151+j*11;
    for(let k=0;k<1+(i+j)%3;k++) container(x,k*7.3,z,colors[(i+j+k*3)%5]);
  }
  for(let i=0;i<4;i++) container(350+i*19,0,-77,colors[i%5]);
  function crane(x,z,k) {
    const built=solid();
    const orange='#f26b35';
    for(const s of pair) {
      const a=z+7*s;
      for(const t of pair) {
        b(ink,x+11*t,2,a,6,4,3);
        beam(orange,x+t*11,4,a,x+t*5,27*k,a,2.3);
        beam(white,x+t*5,27*k,a,x,46*k,a,1.6);
      }
      beam(ink,x,46*k,a,x+39,29*k,a,.49);
      beam(ink,x,46*k,a,x-17,29*k,a,.49);
      b(orange,x+11,28*k,a,61,2.4,2);
    }
    b(orange,x,46*k,z,2,2,17);
    b(orange,x,27*k,z,18,3,17);
    b(cream,x-14,31*k,z,11,5,13);
    b(ink,x+11,26*k,z,6,5,7);
    b('#8cd6e9',x+11,27*k,z,6.1,2,7.2);
    for(const j of [-3,3]) b(tile,x+31,21*k,z+j,.46,14*k,.46);
    b(gold,x+31,14*k,z,4,2,10);
    built();
  }
  crane(346,-101,1.12); crane(431,-87,.92);
  // The end of the avenue turns onto a narrow breakwater with a striped beacon.
  quay(475,-42,18,113);
  b(asphalt,459,.23,-22,14,.18,60);
  // The first rocks are left out where the island bridge can leave the avenue.
  for(let i=9;i<40;i++) ball(i%2?'#899698':'#a6aaa5',486+random()*4,0,9-i*2.8,3,2+random()*2,3,random(),random());
  function tower(y,top,base,h,c) {
    const m=new T.Mesh(new T.CylinderGeometry(top,base,h,12),new T.MeshStandardMaterial({color:c,flatShading:true}));
    m.position.set(474,y,-40); m.castShadow=m.receiveShadow=true; scene.add(m);
    (scene.userData.solids ||= []).push(new T.Box3().setFromObject(m));
  }
  for(let j=0;j<5;j++) tower(3.4+j*6.8,7-j*.68,7.68-j*.68,6.8,j%2?red:cream);
  tower(34,7,7,1.7,ink); tower(37.5,3.9,3.9,6,gold); tower(42,.2,6,4.2,red);
  b(ink,474,45,-40,.67,4,.67);
  for(let j=0;j<8;j++) b(ink,474+4*Math.sin(j*.785),37,-40+4*Math.cos(j*.785),.53,6,.53);
  // A steel truss carries the tracks over the harbor mouth.
  for(const z of [95,111]) for(let j=0;j<6;j++) {
    const x=310+j*27;
    b('#538b9c',x,15,z,27.4,1.35,1.3);
    b('#426979',x,1,z,27.4,2,1.5);
    for(const s of pair) beam('#639fae',x,15,z,x+s*13.5,1,z,1.2);
    b('#638896',x-13.5,8,z,1,15,1);
  }
  function boat(group,x,z,k,hull) {
    const {box:q,finish:done}=batch(group);
    q(hull,x,1*k,z,29*k,4*k,10*k);
    q(cream,x,3.2*k,z,30*k,1*k,10.7*k);
    for(let j=0;j<5;j++) q(hull,x+(15+j)*k,1*k,z,1.55*k,4*k,(10-j*1.9)*k);
    q(white,x-2*k,6*k,z,16*k,5.4*k,8.2*k);
    q(ink,x-2*k,7*k,z,16.2*k,2.3*k,8.5*k);
    for(let j=-3;j<=3;j++) q(white,x+(-2+j*2.5)*k,7*k,z,.42*k,2.6*k,8.7*k);
    q(cream,x-2*k,9*k,z,17*k,1*k,9.2*k);
    q(red,x-7*k,11*k,z,3.4*k,4*k,4*k);
    q(ink,x+1*k,13*k,z,.53*k,9*k,.53*k);
    q(gold,x+3*k,16*k,z,4.4*k,2*k,.62*k);
    for(let j=-2;j<=2;j++) q(ink,x+j*5*k,1.2*k,z,1.8*k,1.8*k,10.4*k);
    done();
  }
  boat(scene,321,69,.78,'#166888'); boat(scene,317,83,.62,red); boat(scene,462,36,.85,'#317599');
  const ferry=new T.Group(); scene.add(ferry);
  boat(ferry,0,0,1.48,'#146899'); ferry.position.set(366,0,145);
  finish();
  return ferry;
}

// The sea bridge continues the avenue. landscape.js closes the gap when the port is not owned.
export function seaBridge(scene,from,to,deckFrom=from,deckTo=to) {
  const {box:b,finish}=batch(scene), x=(from+to)/2, w=to-from;
  b(asphalt,x,.07,0,w,.1,19);
  for(const s of pair) b(cream,x,.18,s*8.65,w,.08,.32);
  for(let i=from+2;i<to;i+=9) b('#f6bc51',i,.2,0,5,.08,.36);
  bridgeDeck(b,deckFrom,deckTo,0);
  finish();
}
export function roadEnd(scene) {
  const {box:b,finish}=batch(scene);
  for(let i=0;i<9;i++) b(i%2?gold:ink,466,1.2,-9+2*i,1.2,2.3,2);
  finish();
}
