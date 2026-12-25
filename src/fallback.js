import { landmarks } from './goals.js';
import { locations } from './landmarks.js';
import { carsHidden, position, BAYS, PARKED_LENGTH } from './map.js';
import { plotAt, heights, port, regionAt, regions, townCamera } from './regions.js';
import { BUILDINGS } from './data/economy.js';
import { CARS } from './data/cars.js';
import { carTop, carSide, SHAPE } from './sprites.js';

// The outer districts are plain: ground, road and parking, straight from the region data.
const grounds={ onsen:'#e9eff2', valley:'#a9c26a', island:'#efd9a0', bay:'#c9ccd0' };
function outskirts(g) {
  const tile=(color,x0,z0,x1,z1)=>{g.fillStyle=color;g.fillRect(Math.min(x0,x1),Math.min(z0,z1),Math.abs(x1-x0),Math.abs(z1-z0));};
  tile('#8da970',-1000,-1000,186,1000); tile('#55bbcb',186,-1000,1400,1000);
  for(const r of regions) if(grounds[r.id]) {
    const xs=r.plots.map(p=>p.x);
    tile(grounds[r.id],Math.min(...xs)-34,r.z-80,Math.max(...xs)+34,r.z+80);
    const corners=r.via;
    corners.slice(1).forEach(([x,z],i)=>tile('#687685',corners[i][0]-8,corners[i][1],x+8,z));
    tile('#687685',corners[0][0]>192?466:corners[0][0],corners[0][1]-9,corners[0][0]+8,corners[0][1]+9);
    tile('#687685',r.street[0],r.z-9,r.street[1],r.z+9);
    for(let x=r.street[0]+2;x<r.street[1];x+=9) tile('#f8c559',x,r.z,x+5,r.z+.5);
    tile('#85909b',r.parking-25,r.z+14,r.parking+25,r.z+48);
    for(let j=-3;j<=3;j++) tile('#fff4db',r.parking+j*8,r.z+31,r.parking+j*8+.5,r.z+45);
  }
}
// Pixel street plan for browsers without WebGL. Keep the same addresses and route coordinates.
function streets() {
  const layer = document.createElement('canvas');
  layer.width=4000; layer.height=888;
  const g=layer.getContext('2d');
  g.scale(4,4); g.translate(500,111);
  const tile=(color,x,z,w,h)=>{g.fillStyle=color;g.fillRect(x,z,w,h);};
  const navy='#394b62',paper='#fff4db',road='#687685';
  tile('#d4cfbf',-500,-111,1000,222);
  tile('#55bbcb',164,-111,336,222);
  for(let j=0;j<270;j++) tile('#b5ece5',164+j*71%333,-110+j*63%221,3+j%4,.7);
  for(const rect of [[164,-111,211,126],[375,-92,90,107],[164,15,134,96],[295,15,62,39],[357,15,78,71],[463,-61,21,76]])
    tile('#dcd8ca',...rect);
  tile('#8da970',-500,-111,336,39);
  for(const x of [-487,-204,198,319]) tile(road,x-7,x===319?-100:-9,14,x===319?110:92);
  const canal=-343;
  tile('#5eb5bb',canal-9,-74,18,180);
  for(const y of [-43,53]) {
    tile('#b06c4b',canal-13,y-4,26,8);
    for(const s of [-1,1]) tile('#d73422',canal-13,y+s*4,26,1.4);
  }
  tile(road,-500,-9,966,18);
  for(let x=-498;x<466;x+=9) tile('#f8c559',x,0,5,.5);
  for(const s of [-1,1]) tile(paper,-500,s*8,966,.4);
  for(const {parking:p} of [heights,port]) {
    tile('#85909b',p-25,14,50,34);
    for(let j=-3;j<=3;j++) tile(paper,p+8*j,31,.5,14);
  }
  for(const z of [-95,0,85]) {
    tile(road,-164,z-9,328,18);
    for(let x=-162;x<164;x+=9) tile('#f8c559',x,z,5,.5);
    for(const s of [-1,1]) tile(paper,-164,z+s*8,328,.4);
  }
  for(const x of [-149,0,149]) {
    tile(road,x-8,-111,16,222);
    for(let y=-111;y<111;y+=8) tile(paper,x,y,.5,4);
    for(const z of [-95,0,85]) for(const s of [-1,1]) for(let i=-3;i<=3;i++) {
      tile(paper,x+10*s-1.5,z+i*2,3,1.1); tile(paper,x+i*2,z+11*s-1.5,1.1,3);
    }
  }
  const colors=['#d05542','#348c83','#4f75a4','#d67585','#b47840'];
  function shop(x,y,w,i) {
    const c=colors[i%5];
    tile('#aea698',x+1,y+1,w,17);
    tile('#fae8c9',x,y,w,17); tile(navy,x+1,y+12,w-2,5);
    tile(i%2?'#6d8293':'#9e7060',x-.5,y,w+1,9);
    for(let j=1;j<w;j+=2) tile('#ffffff35',x+j,y,.5,9);
    for(let j=1;j<w-2;j+=4) tile('#94bccf',x+j,y+13,3,3);
    tile(c,x-.5,y+8.5,w+1,4.5);
    g.fillStyle=paper; g.textAlign='center'; g.font='bold 3.4px sans-serif';
    g.fillText(['食堂','花屋','写真館','喫茶店','パン'][i%5],x+w/2,y+12);
  }
  for(const s of [-1,1]) {
    for(let i=0;i<6;i++) {
      const x=15+20*i;
      shop(x-1,s*70-9,18,i); shop(-x-18,s*70-9,18,i+2);
    }
    for(const x of [-76,76]) shop(x-7,s*40-8,14,x>0?2:3);
  }
  for(const s of [-1,1]) for(const x of [-135,-74,-17,17,74,135]) {
    const pink=s*x>0;
    tile(navy,x-1,13*s-1,2,4);
    for(let i=0;i<3;i++) {
      g.fillStyle=(pink?['#d77e96','#f9aec0','#ffd2d9']:['#387659','#70b16c','#93c779'])[i];
      g.beginPath();g.arc(x+i*.55,s*13-i*.85,4-i*.72,0,Math.PI*2);g.fill();
    }
  }
  for(let j=0;j<12;j++) shop(-481+26*j,-102,22,j);
  for(const x of [-412,-381,-241]) shop(x-8,65,16,3);
  for(const x of [-478,-456,-420,-400,-357,-331,-309,-251,-196]) for(const z of [-72,-14,15]) {
    if(z===15 && x===-309) continue;
    for(let j=0;j<3;j++) {
      g.fillStyle=['#bb4e2c','#f88534','#ffbf47'][j];
      g.beginPath();g.arc(x+j,z-j,6-j,0,Math.PI*2);g.fill();
    }
  }
  for(let i=0;i<3;i++) {
    const d=42-i*9;
    tile('#b9382c',-375-d/2,-65+i*5,d,d*.65);
    tile(navy,-376-d/2,-68+i*5,d+2,d*.55);
    tile('#54746e',-373-d/2,-67+i*5,d-4,4);
  }
  tile('#ffcc54',-377,-61,4,6);
  for(const s of [-1,1]) tile('#ce3c28',-377+s*10,-35,3,16);
  tile('#ce3c28',-392,-34,34,4);tile(navy,-394,-35,38,2);
  for(let j=0;j<4;j++) shop(203+j*26,-85,24,j);
  for(let j=0;j<11;j++) tile(colors[j%5],206+18*j,-105,16,7);
  for(const x of [346,430]) {
    tile('#d85b25',x-8,-95,16,17); tile('#ff8a47',x-17,-97,54,5);
    tile(paper,x-5,-98,10,7); tile(navy,x+31,-92,1,12);
    tile('#ffc039',x+28,-80,7,3);
  }
  for(let i=0;i<5;i++) tile(i%2?'#d63d32':paper,466+i,-30-6*i,16-i*2,6);
  tile(navy,467,-62,14,3); tile('#ffd64a',471,-68,6,6);
  for(const x of [218,255]) shop(x,69,32,2);
  for(const [x,z] of [[304,65],[309,80],[446,35]]) {
    tile(navy,x,z,28,10); tile(paper,x+1,z,26,8);tile('#da5236',x+5,z+1,12,5);
  }
  tile(road,466,-9,34,18); // toward the island bridge
  tile('#948c83',-500,97,1000,14);
  for(let x=-500;x<500;x+=3) tile('#625451',x,98,1,12);
  for(const y of [100,107]) tile('#c9d1d7',-500,y,1000,.8);
  return layer;
}

export function create2D(canvas) {
  canvas.width = 1312; canvas.height = 888;
  const ctx = canvas.getContext('2d'), background=streets();
  ctx.imageSmoothingEnabled=false;
  let zoom=1, cx=0, cz=0;
  const pan=townCamera();
  function setCamera(...args) {
    const state=pan(...args);
    cx=state.anchor+state.offset; cz=state.vertical; zoom=state.zoom;
    return state;
  }
  function preview(town,region) {
    const c=document.createElement('canvas'); c.width=656; c.height=444;
    const g=c.getContext('2d');
    g.scale(2,2); g.translate(164-region.x,111-region.z);
    outskirts(g);
    g.drawImage(background,-500,-111,1000,222);
    for (const {x,z} of region.plots) {
      g.fillStyle='#e8d5b5'; g.fillRect(x-24,z-21,48,42);
      g.strokeStyle='#fff7e7'; g.strokeRect(x-23,z-20,46,40);
    }
    return c.toDataURL();
  }
  // A little enamel star at each earned site. For pairs and rows, pin one
  // member rather than the center of the road between them.
  let markers=[];
  function sync(town) {
    markers=town.goals ? landmarks(town).map(({id,region})=>{
      if(id==='flower-beds') return [58,11];
      if(id==='stone-lions') return [73,-19];
      if(id==='start-gate') return [-159,12];
      const [x,z]=locations[id];
      // The flat map ends at -111 until the northern districts open.
      return [x,region==='center' ? Math.max(-106,z) : z];
    }) : [];
  }
  function draw(town) {
    ctx.setTransform(4*zoom,0,0,4*zoom,656-4*cx*zoom,444-4*cz*zoom);
    outskirts(ctx);
    ctx.drawImage(background,-500,-111,1000,222);
    town.lots.forEach((lot,i) => {
      const {x,z,side}=plotAt(town,i), street=regionAt(town,i).z;
      ctx.fillStyle = lot ? '#bbc5cf' : '#e8d5b5'; ctx.fillRect(x-24,z-21,48,42);
      if (!lot) {
        ctx.strokeStyle = '#fff7e7'; ctx.strokeRect(x-23,z-20,46,40); return;
      }
      ctx.fillStyle = '#64748a'; ctx.fillRect(x-6,Math.min(z,street+side*8),12,Math.abs(z-street)-8);
      if (BUILDINGS[lot.type].pay) for (const bay of BAYS.slice(0,lot.level)) { ctx.fillStyle = '#3fa7b5'; ctx.fillRect(x+bay-3.7,z-side*17-4.3,7.4,8.6); }
      const y=z+side*8;
      ctx.fillStyle = '#fff3db'; ctx.fillRect(x-21,y-11,42,23);
      ctx.fillStyle = '#354a65'; for(const j of [-1,0,1]) ctx.fillRect(x+j*12-5,y+4,10,8);
      ctx.fillStyle = BUILDINGS[lot.type].color; ctx.fillRect(x-22,y-12,44,16);
      ctx.fillStyle = '#ffffff36'; ctx.fillRect(x-22,y-12,44,7);
    });
    for(const [x,z] of markers) {
      ctx.fillStyle='#25344c'; ctx.beginPath(); ctx.arc(x,z,3.57,0,2*Math.PI); ctx.fill();
      ctx.fillStyle='#ffca43'; ctx.beginPath();
      for(let i=0;i<10;i++) {
        const a=i*Math.PI/5, r=i%2?1.43:3.07;
        ctx.lineTo(x+r*Math.sin(a),z-r*Math.cos(a));
      }
      ctx.fill();
    }
    if (!carsHidden(town)) town.cars.forEach((c,i) => {
      const p = position(town,c,i);
      if (!p) return;
      const {shape} = CARS[c.model];
      carTop(ctx,p.x,p.z,p.dir,shape,c.paint,c.cond,p.parked ? Math.min(.6, PARKED_LENGTH / SHAPE[shape].L) : 1.25);
    });
  }
  function thumbnail(type, paint) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 160;
    const g = c.getContext('2d'); g.scale(4,4); g.imageSmoothingEnabled = false;
    if (paint) carSide(g,64,36,CARS[type].shape,paint);
    else {
      g.fillStyle = BUILDINGS[type].color; g.fillRect(9,8,46,27); g.fillRect(5,5,54,6);
      g.fillStyle = '#fdf6e5'; for(let i=0;i<3;i++) g.fillRect(13+i*14,17,10,18);
    }
    return c.toDataURL();
  }
  return { draw, thumbnail, setCamera, preview, sync, project: (x,z) => [50 + (x-cx)*zoom/3.28, 50 + (z-cz)*zoom/2.22] };
}
