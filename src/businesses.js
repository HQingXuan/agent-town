// Local +Z faces the avenue. One model per trade shared by the lots and build menu.
import * as T from '../vendor/three/three.module.min.js';
import { batch, sign, rearFacade } from './district.js';
import { BUILDINGS } from './data/economy.js';
import { buildCar } from './vehicles.js';

const white='#fff7df', ink='#344364', glass='#75cce2', steel='#acbfcb', gold='#ffb829';
const red='#e74a39', wood='#b7743d', rubber='#252f41', sides=[-1,1];
const names={factory:'自動車工場', shop:'整備工場', market:'青果市場', depot:'宅配便', freight:'運輸倉庫', airport:'航空貨物'};
const tire=new T.TorusGeometry(2.4,.86,6,16), tread=new T.MeshStandardMaterial({color:rubber,flatShading:true});

// Puts a business on its site, facing the avenue, and records its volume for the camera.
export function place(site, model, side) {
  const b=model.clone(), sign=Math.sign(side);
  if(sign>0) b.rotation.y=Math.PI;
  b.position.set(0,.3,sign*8); site.add(b);
  site.updateMatrixWorld(true);
  site.userData.solids=[new T.Box3().setFromObject(b)];
}

const passengerSites={taxi:taxiStand, bus:busTerminal, hotel:grandHotel};

export function building(type) {
  const g=new T.Group(), color=BUILDINGS[type].color;
  const {box:b,ball,finish}=batch(g);
  if (passengerSites[type]) {
    passengerSites[type](g,b,ball,color);
    finish();
    return g;
  }
  const factory=type==='factory', market=type==='market', shop=type==='shop';
  const w=factory?44:40, h=factory?16:type==='freight'?17:12;
  // A deep shadow box behind three open bays. Tiled floor, lintel and fluorescent strips.
  b(white,0,h/2,-3.5,w,h,15);
  b(color,0,2,-3.5,w+.4,3,15.4);
  b('#425974',0,4.9,4.3,w-2,9.8,.4);
  b('#8395a1',0,.18,8.5,w,.36,9);
  b(white,0,(h+9)/2,7.5,w,h-9,7);
  b(color,0,h,0,w+2,3,24);
  b(ink,0,h+1.6,0,w-2,.5,20);
  for(const s of sides) {
    b(white,s*(w/2+17)/2,5,7.5,w/2-17,10,7);
    b(color,s*(w/2+17)/2,2,7.5,w/2-16.9,3,7.4);
    b(white,s*6,5,10,2,10,2);
    for(const x of [5,7,17]) b(ink,s*x,4.8,11.24,.45,9.6,.8);
    b(steel,s*(w/2-.6),h*.48,11.38,.68,h-.9,.71);
    for(const z of [-6,0,6]) {
      b(ink,s*w/2,7,z,.4,4.8,4.6);
      b(glass,s*(w/2+.2),7,z,.2,4.2,4);
      b(white,s*(w/2+.32),7,z,.15,4.3,.3);
    }
    // Rear service doors, clerestory windows and external ductwork.
    b(ink,s*11,4.6,-11.25,10,9.2,.6);
    b(steel,s*11,4.4,-11.6,9,8.6,.24);
    for(let j=0;j<4;j++) b('#627991',s*11,1.6+2*j,-11.79,9,.29,.24);
    for(let k=-1;k<=1;k++) b(ink,s*11+k*2.6,6.5,-11.85,2,1.3,.22);
    b(color,s*11,9.5,-12,11,.55,2.6);
    b(steel,s*18,5,-11.4,.6,10,.6);
    b(gold,s*16,1.4,-12.4,.63,2.8,.63);
    b(ink,s*16,1.8,-12.4,.68,.5,.68);
  }
  b(ink,-2.4,3.6,-11.3,4.6,7,.8);
  b(glass,-2.4,5,-11.8,3.4,2.9,.22);
  b('#e4e9de',2.6,5.3,-11.9,4.7,3.7,1.7);
  for(let i=0;i<5;i++) b('#718390',2.6,4.3+i*.5,-12.82,3.7,.25,.22);
  for(const x of [-12,0,12]) {
    b(color,x,9.98,11.74,10,1.3,1.5);
    b('#fff7bc',x,8.85,10.8,7,.22,.87);
    if(h>=16) for(const s of sides) {
      b(glass,x+s*2.3,12.5,11.1,4.3,2,.3);
      b(glass,x+s*2.3,12.5,-11.1,4.3,2,.3);
    }
    if(!market) for(const s of sides) b(gold,x+s*4.1,.42,10,.22,.1,7.7);
  }
  function parcel(x,y,z,k=1) {
    b('#ce8b4c',x,y+1.22*k,z,3.1*k,2.4*k,2.7*k);
    b('#f6d896',x,y+1.24*k,z,.53*k,2.47*k,2.77*k);
    b(white,x+.79*k,y+1.55*k,z+1.38*k,.9*k,.65*k,.09*k);
    b(ink,x+.79*k,y+1.58*k,z+1.45*k,.55*k,.16*k,.08*k);
  }
  function platform(x,y) {
    b(ink,x,y,9,8,.49,8.7);
    for(let i=0;i<10;i++) b(steel,x,y+.31,5.3+i*.82,7.5,.27,.49);
  }
  if(market) {
    for(let i=0;i<14;i++) {
      const x=i*3-19.5, c=i%2?white:color;
      b(c,x,10,13.6,3,1,5,.24);
      b(c,x,9,16,3,1.2,.42);
    }
    // Back shelves and open produce crates under the awning.
    const fruit=['#f54938','#ffc431','#8bcc4a','#ff803c','#ad74c9','#c8de63'];
    for(let i=0;i<3;i++) for(const x of [-12,0,12]) {
      b(wood,x,1+i*2.36,6,9,.35,2.7);
      for(let k=-3;k<=3;k++) b(fruit[(k+3+i)%6],x+k*1.15,2+i*2.36,6,1,1.6,1.25);
    }
    for(const s of sides) {
      b(steel,3.65*s,4.5,10,2.55,8,.52);
      b('#518da3',3.65*s,4.9,10.4,2.19,6,.38);
      b(gold,s*2.68,4,10.8,.28,2.3,.23);
      for(let j=0;j<3;j++) {
        const x=s*(7.9+j*4.35);
        b(wood,x,1.51,13,4.1,2.8,4.3);
        for(const y of [1,2,2.9]) b('#e4ad63',x,y,15.2,4.2,.48,.25);
        for(let k=-1;k<=1;k++) for(let l=-1;l<=1;l++)
          ball(fruit[j+(s>0?3:0)],x+k*1.2,3.2-l*.22,13+l*1.2,.77,.87,.76,.3,k);
        b(white,x,2.22,15.4,1.84,.93,.14);
        b(red,x,2.22,15.5,1.22,.27,.1);
      }
    }
    for(const x of [-12,0,12]) {
      b(wood,x,h+2.3,0,8,1.5,13);
      for(let i=-2;i<=2;i++) for(const s of sides) ball(i%2?'#77bd44':'#aad64e',x+s*1.8,h+3.3,i*2.4,2.16,1.8,1.79);
    }
  } else if(shop || factory) {
    const car=buildCar(shop?'hatch':'sedan',shop?'#ffc13b':'#39bec6');
    car.scale.setScalar(.83); car.rotation.y=-Math.PI/2;
    car.position.set(0,shop?3.13:1.06,9.6); g.add(car);
    if(factory) {
      platform(0,.6);
      for(const x of [-15,-6]) {
        b('#d7e7ec',x,23,-5,5,18,5);
        for(const y of [26,31]) b('#fa6546',x,y,-5,5.3,2.5,5.3);
        b(ink,x,32,-5,4,1,4);
      }
      for(let i=0;i<3;i++) b('#90ccf2',3+i*6,18.5,0,5,1.5,15,0,0,.28);
      // Paired assembly arms with pincers reaching over the belt.
      for(const s of sides) {
        platform(s*12,.6);
        b(ink,s*14,1.7,10,4,1.4,3.6);
        b(gold,s*14,4.1,10,1.8,4,1.9,0,0,-s*.33);
        b(gold,s*12,6.4,10,5.7,1.5,1.6,0,0,-s*.22);
        for(const x of [14.6,9.3]) ball(ink,s*x,x>10?5.9:7,10,1.2,1.2,1.2);
        for(const i of sides) b(steel,9.3*s+i*.71,5.53,10,.38,1.64,.6);
      }
    } else {
      b(color,0,18,2,14,12,5);
      for(const s of sides) {
        const z=2+s*2.7;
        b(white,0,18,z,1.85,9,.5,0,0,-.76);
        for(const [x,y] of [[1,21.6],[3.65,19.2]]) b(white,x,y,z,1.45,3.9,.5,0,0,-.76);
        b(white,-2.8,15.12,z,3,2.95,.5,0,0,-.76);
        b('#2875b5',s*3.5,4.35,10,1.12,8.4,1.5);
        b(gold,s*2.43,2.82,10,2.58,.58,7.6);
        b(steel,s*3.5,5.7,10.8,.37,4.1,.25);
        for(let i=0;i<3;i++) {
          const wheel=new T.Mesh(tire,tread); wheel.rotation.x=Math.PI/2;
          wheel.position.set(15*s,14.6+i*1.6,0); g.add(wheel);
        }
        b(red,s*12,1.98,10,7.6,3.3,3.4);
        b(steel,s*12,3.68,10,8,.3,3.8);
        for(let j=0;j<3;j++) b(ink,s*12,1.45+j*.85,11.78,6.6,.19,.16);
        b('#607a8a',s*12,6,8.4,8,4.5,.5);
        for(let i=-2;i<=2;i++) {
          const x=s*12+i*1.36;
          b(steel,x,6.2,8.9,.32,2.4,.36);
          b(i%2?gold:red,x,5.3,9,.55,1,.42);
          b(steel,x,7.2,8.9,.92,.5,.44);
        }
      }
    }
  } else {
    const air=type==='airport', freight=type==='freight';
    if(air) {
      b(white,-10,19,-4,7,16,7);
      b(ink,-10,26,-4,11,6,10);
      b(glass,-10,27,-4,12,4.8,11);
      for(const x of [-14,-10,-6]) b(ink,x,27,-4,.5,5,11.4);
      b(ink,-10,30,-4,14,1,13);
      b(red,-10,33,-4,1,6,1); ball(gold,-10,36,-4,1,1,1);
      // A swept-wing display plane on a pedestal above the cargo sheds.
      b(steel,7,15,0,2,4,2);
      b(white,7,17,0,3,2.6,15); ball(white,7,17,7.2,1.54,1.32,2);
      b(ink,7,17.75,6.65,3.1,.84,1.85);
      b(red,7,18.8,-6.8,.8,4,3,-.39);
      for(const s of sides) {
        b(white,7+s*5,17,0,10,.67,3,0,s*.36);
        b(red,7+s*3,17,-6,5,.7,1.9,0,s*.34);
        b(ink,7+s*4,15.9,1,1.8,1.8,3.6);
      }
    }
    for(const x of [-12,0,12]) {
      if(freight) {
        b('#9477d8',x,h+4,0,10,5,17);
        for(let i=-4;i<=4;i++) b('#bfa8f0',x+i,h+6.58,0,.38,.27,17);
        b(x===0?'#eda33e':'#37899c',x,3.6,8,8,6.5,6);
        for(let k=-3;k<=3;k++) b(steel,x+k,3.6,11.2,.22,6.2,.34);
        for(const y of [1,6.3]) b(ink,x,y,11.5,8,.42,.38);
      } else {
        if(!air) {
          b('#ffb653',x,h+3.4,0,11,1.2,19,0,0,.28);
          b('#a9ddeb',x+4.8,h+2.95,0,.7,2.8,18.8);
          for(const z of [-8,0,8]) b(white,x+5.1,h+3,z,.6,3.3,.4);
        }
        platform(x,1);
        if(air) {
          // Aluminum airfreight pods with webbing, destination tags and a chamfered top.
          b(steel,x,3.57,9,6,4.2,6);
          b(white,x,6.34,9,4.2,1.5,6);
          for(const s of sides) {
            b(steel,x+s*2.36,6.18,9,1.2,1.7,5.99,0,0,s*.58);
            b(ink,x+s*1.67,4.27,9,.32,5.69,6.16);
            b(gold,x+s*3.6,1.9,9,.37,1.4,8.5);
          }
          b(color,x,4.24,12.1,2.8,1.84,.19);
          b(white,x,4.24,12.23,1.92,.31,.13);
        } else {
          for(let k=0;k<2;k++) parcel(x-1.6+k*3.3,1.48,8+k*2.6);
          if(x!==0) parcel(x-1.6,3.92,8,.81);
        }
      }
    }
    if(freight) {
      // Forklift with a raised mast and twin forks.
      b(gold,9,2,14,5,3.2,4.4);
      for(const s of sides) {
        b(ink,9+s*1.9,4.2,16.36,.53,7.6,.53);
        b(steel,9+s*1.9,.63,16.5,.54,.4,3.6);
        for(const z of [12.8,15.2]) ball(rubber,9+s*2.53,1.4,z,.7,1.27,1.27);
      }
      b(ink,9,2.4,16.4,4,.49,.36);
      b(ink,9,5,12.5,4,.6,.6); b(gold,9,7,13.5,5,.5,4);
      for(const s of sides) b(ink,9+s*1.9,5,12,.44,4,.44);
    } else {
      for(const x of [-17,16]) {
        parcel(x,.24,13.6,1.18); parcel(x,3.12,13.6,.84);
      }
    }
  }
  finish();
  sign(g,names[type],color,0,h,12.14,18,3.1);
  sign(g,names[type],color,0,h,-12.14,18,3.1).rotation.y=Math.PI;
  return g;
}

// Passenger forecourts face the same +Z as the loading bays. The cars here are displays.
function displayCar(g,shape,paint,x,z,scale) {
  const car=buildCar(shape,paint);
  car.scale.setScalar(scale); car.position.set(x,.42,z); g.add(car);
}

function bench(b,x,z) {
  for(const s of sides) {
    b(ink,x+s*3,1.22,z,.43,1.74,2.3);
    b(ink,x+s*3,2.5,z-1,.4,3,.42);
    b(wood,x,1.97,z+s*.57,8,.34,1.03);
    b('#edaa65',x,3.27+s*.45,z-1,8,.78,.32);
  }
}

function taxiStand(g,b,ball,color) {
  const teal='#207771', lemon='#fff18d';
  // Glass dispatch booth, ticket kiosk and sheltered seats.
  b('#cedacb',0,.26,1,38,.3,26);
  b(white,0,5,-7,32,10,8);
  rearFacade(b,0,0,-11,32,10);
  b(teal,0,1.4,-7,32.3,2.3,8.3);
  b(ink,0,6,-2.9,31,6,.46);
  for(let i=-2;i<=2;i++) b(glass,6*i,6,-2.6,5.5,5.2,.24);
  for(const s of sides) {
    b(glass,16*s,6,-7,.4,5.4,6);
    b(teal,s*15.4,5,4,1,10,1);
    b(white,s*15.4,3,4,1.1,4,1.1);
    b(ink,s*15.4,8.6,4,6,.64,.68,0,0,s*-.58);
    b(teal,s*17,1.28,10,3.5,1.8,3.6);
    for(let i=-1;i<=1;i++) ball(i?'#69b951':'#98cf50',s*17+i,2.7,10,1.1,1.32,1.56);
  }
  bench(b,-8,4);
  b(teal,-.6,3.92,2,5,7,3.4);
  b(white,-.6,4.1,3.75,4.4,5.94,.38);
  b(ink,-.6,5.5,4,3.68,2.22,.25);
  b('#7bfdcd',-.6,5.6,4.16,2.74,1.37,.15);
  for(let i=0;i<3;i++) b(i===2?red:gold,i-1.6,3.81,4.08,.78,.5,.31);
  b(ink,-.6,2.48,4.08,2.71,.65,.29);
  b(white,-.6,2.19,4.34,1.4,.12,.92);
  // Double-sided roof lamp and checkerboard fascia.
  b(teal,0,9.75,-2,36,1,19);
  b(color,0,11,-2,37,2,20);
  b('#ffdf76',0,12,-2,34,.32,17);
  b(ink,0,12.66,-2,17,1.2,7);
  b(lemon,0,15,-2,15,4.2,5);
  for(const s of sides) {
    b(lemon,7.53*s,14.74,-2,1.5,3.87,4.96,0,0,s*.31);
    sign(g,'TAXI',ink,0,15,-2+s*2.56,12,3.6).rotation.y=s<0?Math.PI:0;
    sign(g,'タクシー',teal,0,10.73,-2+s*10.1,13,2.8).rotation.y=s<0?Math.PI:0;
    for(const end of sides) for(let i=0;i<10;i++) b(ink,end*(7.4+i*1.12),10.5+i%2,-2+s*10,1.12,1,.23);
  }
  displayCar(g,'sedan',color,7,10.7,1.05);
  b(ink,6.3,5,10.7,3,.41,1.7);
  b(lemon,6.3,5.64,10.7,2.56,.95,1.34);
  for(let i=-6;i<=6;i++) b(i%2?ink:white,7+i*.46,1.99,13.24,.46,.44,.24);
}

function busTerminal(g,b,ball,color) {
  const plum='#71385b', mint='#87e6de';
  b(steel,0,.25,1,42,.32,27);
  b(white,0,5.5,-7,40,11,8);
  rearFacade(b,0,0,-11,40,11);
  b(plum,0,1.7,-7,40.2,2.7,8.26);
  // A covered platform behind two curbside bays.
  b(ink,0,6.5,-2.92,39,6.68,.5);
  for(let i=-3;i<=3;i++) b(glass,i*5.5,6.5,-2.6,5,5.8,.32);
  for(const s of sides) {
    b(ink,s*20,6.5,-7,.33,6.68,6.6);
    b(glass,s*20.2,6.5,-7,.23,5.8,6);
    b(color,s*20.25,3,-7,.3,.95,8.27);
    bench(b,s<0?-3.6:12,1.2);
    b(ink,s*19,5.6,5,1,11,1);
    b(color,s*19,3,5,1.1,4,1.1);
    b(ink,s*19,9.73,5,1,.71,10,-.38);
    b(white,s*10.5,.46,6.3,19,.1,.38);
    b(gold,s*10.5,.46,5.54,19,.1,.57);
    b(white,s*20,.47,10.3,.36,.12,8);
  }
  b(white,0,.47,10.3,.36,.12,8);
  // Two rows of departure times, line colours and platform numbers.
  b(ink,-12,4.95,2,11.3,6.8,1);
  for(const s of sides) {
    b(ink,-12+s*4.5,1.2,2,.5,1.9,.6);
    b(s===1?mint:color,-16.7,4.95+s*1.51,2.56,.74,2.2,.28);
    sign(g,s===1?'08:15   01':'08:40   02','#202c42',-11.32,4.95+s*1.51,2.57,9.44,2.7);
  }
  // Three folds in one pink roof. Clerestory strips fill the valleys between them.
  for(let i=-1;i<=1;i++) {
    const x=i*14;
    b(ink,x,11,-1,14,.96,21);
    b(mint,x,11.84,-1,13.7,1.9,20.4);
    b(white,x,10.43,5,9,.25,1);
    for(const s of sides) {
      b(color,x+s*3.5,13.23,-1,7.99,1.52,22,0,0,-s*.4);
      b(white,x+s*3.5,12.74,10.03,7.85,.49,.43,0,0,-s*.4);
    }
  }
  for(const s of sides) sign(g,'バスターミナル',plum,-3,11.48,-1+11.32*s,22,3.36).rotation.y=s<0?Math.PI:0;
  // A double-faced station clock above the roof, built with the same batched boxes.
  b(plum,12,16,3,2,8,1.55);
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/8;
    b(plum,12,19.8,3,9,1.8,2,0,0,a);
    b(white,12,19.8,3,7.85,1.58,2.22,0,0,a);
  }
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    b(plum,12+3.27*Math.sin(a),19.8+3.27*Math.cos(a),3,.32,.74,2.39,0,0,-a);
  }
  b(ink,11.17,20.32,3,2.38,.56,2.48,0,0,-.55);
  b(ink,13.07,20.74,3,3,.46,2.51,0,0,.72);
  ball(red,12,19.8,4.34,.53,.53,.26);
  displayCar(g,'bus',color,8.8,10.63,.96);
}

function grandHotel(g,b,ball,color) {
  const brass='#efb653', cream='#ffe4b5', wine='#492e4c', light='#ffdc74';
  const glow=batch(g,false,new T.MeshBasicMaterial());
  function windowPane(lit,...args) {
    if(lit) glow.box('#ffe38a',...args);
    else b('#5684a1',...args);
  }
  // Setback guest floors with a narrow stepped crown, lit rooms and corner pilasters.
  b(cream,0,.25,1,42,.32,27);
  b(color,0,5.5,-8,40,11,6);
  rearFacade(b,0,0,-11,40,10);
  for(let i=0;i<4;i++) {
    const y=13.5+i*5, n=i<2?3:i===2?2:1, w=n*10+6;
    b(color,0,y,-3,w,5,16);
    b(wine,0,y+2.26,-3,w+1,.61,17);
    b(brass,0,y+2.56,-3,w+1.12,.24,17.12);
    b(color,0,y+2.72,-3,w-.26,.18,15.74);
    for(const s of sides) {
      for(let j=-n;j<=n;j++) {
        const x=j*5,z=-3+s*8;
        b(wine,x,y,z,3.69,3.84,.34);
        windowPane((j+i*2+s)%3,x,y,z+s*.23,3.1,3.17,.24);
        b(cream,x,y-1.78,z+s*.42,3.95,.35,.79);
      }
      for(let k=-1;k<=1;k++) {
        b(wine,s*w/2,y,-3+4.5*k,.32,3.84,3.42);
        windowPane((k+i)%2,s*(w/2+.21),y,-3+4.5*k,.21,3.18,2.88);
      }
      for(const t of sides) b(cream,s*(w/2-.7),y,-3+t*7.67,1.17,5,1.44);
    }
  }
  for(let i=0;i<3;i++) {
    b(wine,0,32+i*2,-3,14-4*i,2,12-3*i);
    b(brass,0,33+i*2,-3,14.25-4*i,.39,12.25-3*i);
  }
  for(const s of sides) {
    // Paired deco fins frame a gold lozenge on both sides of the penthouse.
    b(brass,s*2.85,33,-3,.76,5.5,12.38);
    b(light,0,33,-3+s*6.29,2.65,2.65,.5,0,0,.785);
    b(color,0,33,-3+s*6.58,1.42,1.42,.2,0,0,.785);
  }
  glow.finish();
  b(brass,0,38,-3,.74,3,.74);
  ball(light,0,39.52,-3,.79,.9,.79);
  // Open lobby with a desk and bell, glass doors slid apart and a carpeted porte-cochère.
  b(wine,0,5,-4.88,39,10,.41);
  b(wood,0,2,-1,10,3.6,2.27);
  b(cream,0,3.82,-1,11,.4,2.56);
  b(wine,0,4.17,-1,1.7,.23,1.42);
  ball(brass,0,4.51,-1,.74,.66,.65);
  b(brass,0,5.1,-1,.31,.44,.31);
  b(color,0,10.5,-2.5,42,2.97,19);
  b(brass,0,12,-2.5,42.31,.43,19.34);
  b(red,0,.51,8.44,7,.17,12.23);
  b(wine,0,8.22,9,18,1.32,10);
  b(brass,0,8.8,9,18.34,.44,10.33);
  b(color,0,9.05,9,17,.19,9);
  for(let i=-2;i<=2;i++) b(light,i*2.48,8.07,14.08,.82,.82,.21,0,0,.785);
  for(const s of sides) {
    sign(g,'グランドホテル',color,0,10.44,s>0?7.1:-12.1,22,2.99).rotation.y=s<0?Math.PI:0;
    b(brass,3.08*s,.61,8.44,.28,.07,12.24);
    b(cream,19*s,5,-.05,2,9.8,10);
    b(ink,20*s,5,-.5,.3,6,7.5);
    b(glass,20.22*s,5,-.5,.29,5.48,6.95);
    for(let j=0;j<3;j++) {
      const x=s*(6+j*5.05);
      b(ink,x,4.8,5,5,9,.55);
      b(glass,x,4.9,5.33,4.42,8.37,.29);
      b('#b1eced',x,7.77,5.52,4.43,1.57,.14);
      b(brass,x,2,5.54,4.54,.43,.19);
    }
    b(brass,4.29*s,4.52,5.73,.34,2.39,.48);
    for(const x of [8.6,18.9]) {
      b(color,s*x,4.87,5.5,1.44,9,1.66);
      b(brass,s*x,4.85,6.37,.44,8.61,.26);
      b(light,s*x,6.4,6.69,1.04,2.56,.64);
    }
    b(brass,s*7.82,4.1,12.47,.73,7.6,.73);
    b(wine,s*7.82,.98,12.47,1.3,1.15,1.3);
    for(const z of [7.2,11.9]) {
      b(brass,s*4.19,1.63,z,.29,2.41,.29);
      ball(light,s*4.19,2.93,z,.45,.45,.45);
    }
  }
  // Brass bell cart and two strapped suitcases.
  b(wine,-13,1.53,10.66,6,.5,3.21);
  for(const s of sides) {
    for(const z of [9.65,11.7]) ball(rubber,-13+s*2,.98,z,.65,.66,.38);
    b(brass,-13+s*2.76,3.7,10.66,.36,4.5,.36);
    b(brass,-13+s*2.14,6.45,10.66,1.95,.37,.37,0,0,-s*.77);
  }
  b(brass,-13,7.06,10.66,3.02,.37,.37);
  ball(brass,-13,7.57,10.66,.56,.59,.56);
  for(const [y,c,w] of [[2.55,red,4.88],[4.07,'#339ea3',3.5]]) {
    b(c,-13,y,10.66,w,1.46,2.53);
    for(const s of sides) b(cream,-13+s*w*.3,y,10.66,.31,1.5,2.61);
  }
  displayCar(g,'limo','#20223c',12.33,9.41,.89);
}
