import { act, advance, buildError, contract, expandCost, fleetLimit, landError, has, income, newTown, reserve, routeTerms, workers } from './engine.js';
import { BUILDINGS, BOTS, PAINTS, PARTS, payload, repairCost, sellPrice, upgradeCost } from './data/economy.js';
import { CARS } from './data/cars.js';
import { stats } from './race.js';
import { center, regions, districtSpaces, ownedRegions, regionById, loadTown, plotAt } from './regions.js';
import { LABELS } from './vehicles.js';
import { loadArt, carSide } from './sprites.js';
import { showRace } from './race-view.js';

const $ = id => document.getElementById(id);
const money = n => '$' + n.toLocaleString('en-US');
const SAVE = 'car-town-owner-v1';
let town = newTown(), view, speed = 1, paused = false, tab = 'Build', paint = PAINTS[0];
let placing = 'factory', selectedCar, selectedPlot, racing = false, sound = true;
try {
  const saved = loadTown(JSON.parse(localStorage.getItem(SAVE)));
  if (saved) {
    town = saved;
    placing = has(town,'factory') ? null : 'factory';
  }
  sound = localStorage.getItem('car-town-sound') !== 'off';
} catch { /* Local saves are optional. */ }
function save() {
  try { localStorage.setItem(SAVE, JSON.stringify(town)); }
  catch { toast('Storage unavailable. This session is temporary.'); }
}
const base = new URL('../assets/',import.meta.url);
const art = fetch(new URL('manifest.json',base)).then(r => r.json()).then(m => loadArt(base.href,m)).catch(() => {});
try {
  const { create3D } = await import('./view3d.js');
  view = create3D($('town'));
} catch {
  const { create2D } = await import('./fallback.js');
  const canvas = $('town').cloneNode();
  $('town').replaceWith(canvas); view = create2D(canvas);
}
await art;
const paths = {
  Build: 'M3 21V10l9-7 9 7v11H3Zm6 0v-8h6v8',
  Fleet: 'M3 17v-6l3-6h12l3 6v6H3Zm0-6h18M6 14h2m8 0h2M5 17v3m14-3v3',
  Race: 'M5 22V3m0 1c5-5 9 5 16 0v10c-7 5-11-5-16 0',
  on: 'M3 9v6h4l5 4V5L7 9H3Zm13-1q4 4 0 8m3-11q7 7 0 14',
  off: 'M3 9v6h4l5 4V5L7 9H3Zm13 0 6 6m0-6-6 6',
};
const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
let audio;
function beep(freq = 730) {
  if (!sound || !window.AudioContext) return;
  audio ||= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  const osc = audio.createOscillator(), gain = audio.createGain();
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(.06,audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.18);
  osc.connect(gain).connect(audio.destination); osc.start(); osc.stop(audio.currentTime+.19);
}
function toast(message) {
  $('toast').textContent = message;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $('toast').textContent = '',3000);
}
const image = (type,color) => `<div class="art" style="background:${color ? '#eaf2fa' : BUILDINGS[type].color+'20'}"><img alt="" src="${view.thumbnail(type,color)}"></div>`;
const carArt = c => image(c.model,c.paint);
const modelName = c => CARS[c.model].name;
const name = c => `${modelName(c)} #${c.id}`;
const districtAt = i => regionById(plotAt(town,i).region);
const siteName = i => BUILDINGS[town.lots[i].type].name + ' · ' + (i+1) +
  (town.districts.length>1 ? ' · '+districtAt(i).name : '');
const routes = () => town.lots.flatMap((l,i) => l && BUILDINGS[l.type].pay ? [i] : []);
const button = (label,cmd,value='',style='',disabled=false) => `<button data-cmd="${cmd}" data-value="${value}" class="${style}" ${disabled?'disabled':''}>${label}</button>`;
const modal = $('modal');
function previewButton(model,color) {
  return `<button class="preview" data-cmd="inspect" data-value="${model}" data-paint="${color}" aria-label="Inspect ${CARS[model].name}">${image(model,color)}<span>${view.inspect?'360°':'Profile'}</span></button>`;
}
function inspectCar(id,color) {
  const m=CARS[id], fromShop=modal.classList.contains('catalog');
  const scroll=modal.scrollTop;
  popup(m.name, `<p>${LABELS[m.shape]} · ${m.power} hp · ${m.weight} kg</p>
    <div class="studio" id="studio"></div>
    <div class="row"><div><small>Side profile</small><canvas id="profile" width="128" height="64"></canvas></div>
      <p>${view.inspect?'Drag to rotate and tilt':''}</p></div>
    <div class="actions">${button(fromShop?'Back to factory':'Back to fleet','returnPreview')}</div>`, 'inspection');
  modal.scrollTop=0;
  const profile=$('profile');
  const g=profile.getContext('2d'); g.scale(2,2); g.imageSmoothingEnabled=false;
  carSide(g,64,32,m.shape,color);
  if (view.inspect) view.inspect($('studio'),id,color);
  else $('studio').innerHTML=image(id,color);
  modal.querySelector('[data-cmd="returnPreview"]').onclick=()=>{
    if(fromShop) { buyMenu(); modal.scrollTop=scroll; } else manage(town.cars.find(c=>c.id===selectedCar));
  };
}
function popup(title,body,cls='') {
  modal.className = cls;
  modal.innerHTML = `<div class="row"><h2>${title}</h2>${button('Close','close')}</div>${body}`;
  if (!modal.open) modal.showModal();
}
function command(a) {
  const result = act(town,a);
  if (!result.ok) {
    if (modal.open) {
      const message = document.createElement('p');
      message.className = 'notice'; message.textContent = result.error; modal.append(message);
    } else toast(result.error);
    return false;
  }
  save(); beep(); return result;
}
function statsBar() {
  $('cash').textContent = money(town.cash);
  $('income').textContent = '+' + money(income(town));
  $('working').textContent = town.cars.filter(c => c.route != null).length + ' / ' + town.cars.length;
  $('wins').textContent = town.wins;
  $('count').textContent = town.lots.filter(Boolean).length + ' / ' + town.lots.length + ' plots';
  $('sound').innerHTML = icon(sound ? 'on' : 'off');
}
function guide() {
  const free = routes().find(i => workers(town,i).length < town.lots[i].level);
  const idle = town.cars.find(c => c.route == null && town.cup?.car !== c.id);
  let step;
  if (placing) step = ['Build', 'Place your ' + BUILDINGS[placing].name.toLowerCase(), 'Choose a + on the map to build for ' + money(BUILDINGS[placing].cost) + '. Roads connect automatically.', 'Cancel','cancel'];
  else if (!has(town,'factory')) step = ['Build','Start with a car factory','Your factory sells cars and parks your fleet.','Build factory','choose','factory'];
  else if (!town.cars.length) step = ['Fleet','Buy your first car','Choose a workhorse for deliveries or a quick car for racing.','Buy car','buyMenu'];
  else if (!routes().length) step = ['Build','Open a delivery route','Build a depot, then assign a car to start earning.','Build depot','choose','depot'];
  else if (idle && free != null) step = ['Fleet','Put a car to work','Choose a business for ' + name(idle) + '. Deliveries repeat until you recall it.','Assign route','route',idle.id];
  else if (town.cup) step = ['Race','Grand Prix in progress','Round ' + (town.cup.round+1) + ' of 3. Your car is reserved for the cup.','Continue','tab','Race'];
  else if (idle) step = ['Build','Add delivery capacity','Select a business on the map to expand it, or build another.','Build','tab','Build'];
  else step = ['Fleet','Your fleet is working','Each completed round trip pays automatically. Recall a car to upgrade or race it.','View fleet','tab','Fleet'];
  const [section,title,hint,label,cmd,value] = step;
  $('guideIcon').innerHTML = icon(section);
  $('next').textContent = title; $('hint').textContent = hint;
  const b = $('guideAction'); b.textContent = label; b.dataset.cmd = cmd; b.dataset.value = value ?? ''; b.className = placing ? '' : 'primary';
}
let area=center, zoom=1;
function mapButtons() {
  $('areaName').textContent=area.kanji+'  '+area.name;
  const owned=ownedRegions(town);
  $('land').hidden=owned.length===regions.length;
  $('districts').innerHTML=owned.length===1?'':owned.map(r=>
    button(r.name,'visit',r.id,r===area?'here':'')).join('');
  $('plots').innerHTML = town.lots.map((lot,i) => {
    const {x,z}=plotAt(town,i);
    const [left,top] = view.project(x,z+(lot?Math.sign(z)*8:0),lot ? 16 : 0);
    if (left<0 || left>100 || top<0 || top>100) return '';
    const label = lot ? BUILDINGS[lot.type].name : 'Empty plot';
    return `<button class="plot ${lot?'built':placing?'ready':''}" style="left:${left}%;top:${top}%" aria-label="${label} ${i+1}" data-cmd="plot" data-value="${i}"><span>${lot?label:'+'}</span></button>`;
  }).join('');
}
function camera(scale,dx,dy,focus) {
  $('map').querySelectorAll('.float').forEach(el=>el.remove());
  const previous=area;
  const state=view.setCamera(town,scale,dx,dy,focus);
  area=state.nearest; zoom=state.zoom;
  $('map').classList.toggle('zoomed',zoom>1);
  $('map').classList.toggle('expanded',town.districts.length>1);
  $('zoomOut').disabled=zoom<=1; $('zoomIn').disabled=zoom>=2.65;
  if (previous!==area && tab==='Build' && selectedPlot==null) $('panel').innerHTML=buildPanel();
  mapButtons(); view.draw(town);
}
function landMenu() {
  const options=regions.filter(r=>r!==center);
  const cards=options.map(r=>{
    const owned=town.districts.includes(r.id);
    return `<section class="card"><img class="landscape" alt="${r.name} from above" src="${view.preview(town,r)}">
      <h3>${r.name} <span lang="ja">${r.kanji}</span></h3><p>${r.description}</p>
      <p class="green">${r.plots.length} plots · ${districtSpaces} fleet spaces</p>
      ${owned?button('Visit district','visit',r.id,'wide'):button('Buy land · '+money(r.cost),'purchaseLand',r.id,'primary wide')}
      <p id="reason-${r.id}"></p></section>`;
  }).join('');
  popup('Expand town',`<p id="balance"></p><div class="landCards">${cards}</div>
    <p>Cars on routes outside Sakuragawa take 50% longer and earn 65% more per trip.</p>`,'landMenu');
  updateLand();
}
function updateLand() {
  $('balance').textContent='Cash '+money(town.cash) + (town.districts.length===1?' · Buy either district first.':'') + ' Your existing plots stay in place.';
  for(const b of modal.querySelectorAll('[data-cmd="purchaseLand"]')) {
    const id=b.dataset.value,reason=landError(town,id);
    b.disabled=!!reason;
    $('reason-'+id).textContent=reason==='Not enough cash'?money(regionById(id).cost-town.cash)+' more needed':reason;
  }
}
function buildPanel() {
  const district=selectedPlot==null?area:districtAt(selectedPlot);
  return `<h2>Construction</h2><p>${selectedPlot != null ? 'Choose a building for plot '+(selectedPlot+1)+'.' : 'Select a building, then choose an empty plot.'}</p><div class="stack">` +
    Object.entries(BUILDINGS).map(([type,b]) => {
      const reason = buildError(town,type), built = !b.pay && has(town,type);
      const base=b.pay && routeTerms(b,district!==center);
      return `<button data-cmd="choose" data-value="${type}" class="entry ${placing===type?'selected':''}" title="${reason || b.name}" ${reason?'disabled':''}>
        ${image(type)}<div class="copy"><h3>${b.name}</h3><p>${b.info || money(Math.round(base.pay))+' / trip · '+base.seconds+'s base'}</p></div><span class="price">${built?'Built':money(b.cost)}</span></button>`;
    }).join('') + '</div>' + (reserve(town) ? `<div class="notice">Keep ${money(reserve(town))} for ${!town.cars.length && !routes().length ? 'a starter car and a depot' : town.cars.length ? 'your first depot' : 'your first car'}.</div>` : '');
}
function fleetPanel() {
  const factory = has(town,'factory');
  return `<div class="row"><h2>My fleet</h2>${button('+ Buy car','buyMenu','','primary',!factory || town.cars.length>=fleetLimit(town))}</div>
  <p>${town.cars.length} / ${fleetLimit(town)} cars owned</p>` + (!town.cars.length ? `<div class="notice">${factory?'Buy a car at your factory. It stays parked until you give it a job.':'Build a car factory to buy your first car.'}</div>` : '') +
  '<div class="stack">' + town.cars.map(c => {
    const busy = c.route != null, cup = town.cup?.car === c.id;
    return `<div class="card"><div class="row">${carArt(c)}<div class="copy"><h3>${name(c)}</h3><p>${cup?'Grand Prix':busy?siteName(c.route):'Parked'} · ${c.cond}% condition</p></div></div>
      ${busy?`<div class="progress"><i id="bar${c.id}"></i></div><p class="green" id="pay${c.id}"></p>`:''}
      <div class="actions">${cup?button('Continue cup','tab','Race'):button(busy?'Recall':'Assign route',busy?'recall':'route',c.id,busy?'':'blue')+button('Manage','manage',c.id)+(!busy?button('Race','enter',c.id):'')}</div></div>`;
  }).join('') + '</div>';
}
function progress() {
  if (tab !== 'Fleet') return;
  for (const c of town.cars) if (c.route != null && $('bar'+c.id)) {
    const job = contract(town,c);
    $('bar'+c.id).style.width = c.progress*100 + '%';
    $('pay'+c.id).textContent = '+' + money(job.pay) + ' in ' + Math.ceil(job.seconds*(1-c.progress)) + 's · ' + money(c.earned) + ' earned';
  }
}
function racePanel() {
  const idle = town.cars.filter(c => c.route == null);
  if (!idle.length) return '<h2>Intertown racing</h2><p>Compete against computer drivers from other towns.</p><div class="notice">' +
    (town.cars.length?'Recall a working car before you race.':'Buy a car at your factory to enter a race.')+'</div><div class="actions">'+button('View fleet','tab','Fleet')+'</div>';
  selectedCar = town.cup?.car ?? idle.find(c => c.id === selectedCar)?.id ?? idle[0].id;
  const c = idle.find(c => c.id === selectedCar);
  return `<h2>Intertown racing</h2><p>400 m · Computer rivals · Free entry</p>
  <select aria-label="Your race car" id="driver" ${town.cup?'disabled':''}>${idle.map(car => `<option value="${car.id}" ${car===c?'selected':''}>${name(car)} · ${car.cond}% condition</option>`).join('')}</select>
  <div class="notice">Each race costs 3 condition. Your town stays yours, win or lose.</div>
  <div class="stack">${town.cup?'':Object.entries(BOTS).map(([id,b]) => `<button class="entry" data-cmd="race" data-value="${id}">${carArt(b)}<div class="copy"><h3>${b.town}</h3><p>${modelName(b)} · Class ${CARS[b.model].class}</p></div><span class="price">+${money(b.prize)}</span></button>`).join('')}
  <div class="card"><h3>Grand Prix · ${town.cups} cups won</h3><p>Pine Hollow, Coral Bay, then Summit City. Win all three for a $500 bonus.</p>
  <div class="actions">${button(town.cup?'Race round '+(town.cup.round+1):'Enter Grand Prix','cup','','primary')}${town.cup?button('Leave cup','forfeit'):''}</div></div></div>`;
}
function render() {
  statsBar(); guide(); view.sync(town); mapButtons();
  $('tabs').innerHTML = ['Build','Fleet','Race'].map(t => button(icon(t)+t,'tab',t,'tab '+(tab===t?'active':''))).join('');
  $('panel').innerHTML = tab === 'Build' ? buildPanel() : tab === 'Fleet' ? fleetPanel() : racePanel();
  progress(); view.draw(town);
}
function buyMenu() {
  const scroll = modal.open ? modal.scrollTop : 0;
  if (!has(town,'factory')) return;
  popup('Car factory', `<p>Cash ${money(town.cash)} · ${reserve(town,'car') ? 'Keep $300 for a depot' : 'Choose paint and a model'}</p>
    <div class="actions">${PAINTS.map((p,i) => `<button aria-label="${['Red','Blue','Yellow','Green','Purple','White','Black'][i]} paint" data-cmd="paint" data-value="${p}" class="dot ${paint===p?'chosen':''}" style="background:${p}"></button>`).join('')}</div><div class="grid">` +
    Object.entries(CARS).sort((a,b) => a[1].price-b[1].price).map(([id,m]) =>
      `<div class="card">${previewButton(id,paint)}<h3>${m.name}</h3><p class="bodyType">${LABELS[m.shape]}</p><p>Class ${m.class} · ${m.power} hp · ${m.grip} grip · ${m.weight} kg</p><p>${payload(id)}× delivery pay</p>
      ${button('Buy · '+money(m.price),'buy',id,'primary wide',town.cash < m.price + reserve(town,'car') || town.cars.length>=fleetLimit(town))}</div>`).join('')+'</div>','catalog');
  modal.scrollTop = scroll;
  view.draw(town);
}
function routeMenu(c) {
  selectedCar = c.id;
  popup('Assign ' + name(c), '<p>Choose a repeating route from your factory. Switching or recalling cancels the current trip.</p><div class="stack">' +
    routes().map(i => {
      const l = town.lots[i], job = contract(town,{...c,route:i}), full = workers(town,i).length >= l.level;
      return `<button class="entry" data-cmd="assign" data-value="${i}" ${full || i===c.route?'disabled':''}>${image(l.type)}<div class="copy"><h3>${siteName(i)}</h3><p>${money(job.pay)} every ${job.seconds.toFixed(1)}s</p></div>${i===c.route?'Current':full?'Full':'Assign'}</button>`;
    }).join('') + button('Build another business','tab','Build')+'</div>');
  view.draw(town);
}
function manage(c) {
  selectedCar = c.id;
  const s = stats(c), shop = has(town,'shop'), busy = c.route != null;
  popup(name(c), `<div class="line">${previewButton(c.model,c.paint)}<div class="copy"><h3>${Math.round(s.power)} hp · ${s.grip} grip · ${Math.round(s.weight)} kg</h3><p>${c.cond}% condition · ${c.wins} wins · ${money(c.earned)} deliveries</p></div></div>` +
    (busy ? '<p>Recall before servicing, selling or racing. Unfinished trips do not pay.</p><div class="actions">'+button('Recall','recall',c.id)+button('Change route','route',c.id)+'</div>' :
    (shop ? `<div class="line"><b>Repair to 100%</b>${button(money(repairCost(c)),'repair',c.id,'',c.cond===100 || town.cash<repairCost(c)+reserve(town))}</div>` +
      Object.entries(PARTS).map(([id,p]) => {
        const cost = upgradeCost(c,id), level = c.up[id] || 0;
        return `<div class="line"><div><b>${p.label} · ${level}/5</b><p>${p.effect}</p></div>${button(level===5?'Max':money(cost),'upgrade',id,'',level===5 || town.cash<cost+reserve(town))}</div>`;
      }).join('') : '<div class="notice">Build a maintenance shop for repairs and upgrades.</div>') +
    '<div class="actions">'+button('Sell · '+money(sellPrice(c)),'sellAsk',c.id,'danger')+button('Race','enter',c.id,'primary')+'</div>'));
  view.draw(town);
}
function siteMenu(i) {
  const l = town.lots[i], b = BUILDINGS[l.type], staff = workers(town,i);
  if (l.type === 'factory') return buyMenu();
  let body = '';
  if (b.pay) {
    body = `<p>Level ${l.level} · ${staff.length}/${l.level} cars · ${money(Math.round(routeTerms(b,districtAt(i)!==center,l.level).pay))} base pay</p>`;
    if (l.level < 3) body += `<div class="line"><div><b>Expand site</b><p>+1 car and +25% base pay</p></div>${button(money(expandCost(l)),'expand',i,'primary',town.cash < expandCost(l)+reserve(town))}</div>`;
  }
  body += '<div class="stack">'+town.cars.map(c => {
    const here = c.route === i;
    const action = !b.pay ? button('Manage','manage',c.id,'',town.cup?.car===c.id) : here ? button('Recall','recall',c.id) :
      button('Assign','send',c.id,'blue',c.route != null || staff.length>=l.level || town.cup?.car===c.id);
    return `<div class="row">${carArt(c)}<div class="copy"><h3>${name(c)}</h3><p>${c.route!=null?siteName(c.route):c.cond+'% condition'}</p></div>${action}</div>`;
  }).join('') + (!town.cars.length?button('Buy a car','buyMenu'):'')+button('Remove · refund '+money(Math.floor(b.cost/2)),'removeAsk',i,'danger',staff.length>0)+'</div>';
  selectedPlot = i; popup(siteName(i),body); view.draw(town);
}
function switchTab(t) {
  tab = t; selectedPlot = null; placing = null;
  if (modal.open) modal.close();
  render(); $('panel').scrollTop = 0;
}
function build(type,plot) {
  if (!command({type:'build',building:type,plot})) return;
  toast(BUILDINGS[type].name + ' built on plot ' + (plot+1));
  switchTab(type==='factory' || (town.cars.length && routes().length) ? 'Fleet' : 'Build');
}
function runRace(cup,rival) {
  const car = town.cars.find(c => c.id === selectedCar);
  const r = command({type:cup?'cup':'race',car:selectedCar,rival});
  if (!r) return;
  racing = true;
  showRace(modal,car,r.result,beep,() => { racing=false; modal.close(); render(); }, view);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-cmd]');
  if (!b || racing) return;
  const {cmd, value:v} = b.dataset, n = Number(v);
  const car = id => town.cars.find(c => c.id === id);
  switch (cmd) {
    case 'land': return landMenu();
    case 'purchaseLand': {
      if (!command({type:cmd,region:v})) return;
      switchTab('Build');
      camera(1,0,0,regionById(v));
      toast(area.name+' · '+area.plots.length+' new plots. Drag to explore.');
      return;
    }
    case 'visit':
      if (!town.districts.includes(v)) return;
      if (modal.open) modal.close();
      selectedPlot=null; camera(1,0,0,regionById(v)); render(); return;
    case 'inspect': return inspectCar(v,b.dataset.paint);
    case 'close': modal.close(); return;
    case 'tab': switchTab(v); return;
    case 'cancel': placing = selectedPlot = null; render(); return;
    case 'choose':
      if (buildError(town,v)) return toast(buildError(town,v));
      if (selectedPlot != null && !town.lots[selectedPlot]) return build(v,selectedPlot);
      tab = 'Build'; placing = v; selectedPlot = null;
      if (!$('plots').querySelector('.plot:not(.built)')) {
        const local=town.lots.findIndex((l,i)=>!l && districtAt(i)===area);
        camera(1,0,0,local>=0?area:districtAt(town.lots.indexOf(null)));
      }
      render();
      if (matchMedia('(max-width:810px)').matches) $('map').scrollIntoView({block:'nearest'});
      return;
    case 'plot':
      if (town.lots[n]) { placing = null; render(); return siteMenu(n); }
      if (placing) return build(placing,n);
      switchTab('Build'); selectedPlot = n; render(); toast('Plot '+(n+1)+' selected. Choose a building.');
      if (matchMedia('(max-width:810px)').matches) $('tabs').scrollIntoView({block:'nearest'});
      return;
    case 'buyMenu': return buyMenu();
    case 'paint': paint = v; return buyMenu();
    case 'buy': {
      const r = command({type:'buy',model:v,paint});
      if (r) { selectedCar = r.result.id; switchTab('Fleet'); toast(name(r.result)+' added to your fleet'); }
      return;
    }
    case 'route': return routeMenu(car(n));
    case 'manage': return manage(car(n));
    case 'assign': case 'recall': case 'send': {
      const id = cmd==='assign'?selectedCar:n, plot = cmd==='recall'?null:cmd==='send'?selectedPlot:n;
      if (command({type:'assign',car:id,plot})) switchTab('Fleet');
      return;
    }
    case 'expand':
      if (command({type:cmd,plot:n})) { render(); siteMenu(n); }
      return;
    case 'repair': case 'upgrade':
      if (command({type:cmd,car:selectedCar,part:v})) { render(); manage(car(selectedCar)); }
      return;
    case 'sellAsk': return popup('Sell '+name(car(n))+'?', '<p>All upgrades go with the car.</p><div class="actions">'+button('Sell for '+money(sellPrice(car(n))),'sell',n,'danger')+'</div>');
    case 'removeAsk': return popup('Remove '+siteName(n)+'?', '<p>The plot will be empty. Site upgrades are lost.</p><div class="actions">'+button('Remove building','remove',n,'danger')+'</div>');
    case 'sell': case 'remove':
      modal.close();
      if (command({type:cmd,car:n,plot:n})) switchTab(cmd==='sell'?'Fleet':'Build');
      return;
    case 'enter': selectedCar=n; switchTab('Race'); return;
    case 'race': case 'cup': return runRace(cmd==='cup',v);
    case 'forfeit': if (command({type:cmd})) render(); return;
    case 'reset':
      town = newTown(); speed = 1; paused = false; $('speed').textContent = '1×'; updatePause();
      selectedCar = null; paint = PAINTS[0]; save(); switchTab('Build'); camera(1,0,0,center); placing = 'factory'; render(); return;
  }
});
$('panel').onchange = e => { if (e.target.id === 'driver') selectedCar = Number(e.target.value); };
modal.addEventListener('cancel', e => { if (racing) e.preventDefault(); });
modal.addEventListener('close', () => { if (!modal.open) { selectedPlot = null; view.draw(town); progress(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !modal.open) { placing = selectedPlot = null; render(); }
});
function updatePause() {
  $('pause').textContent = paused ? '▶' : 'Ⅱ';
  $('pause').title = paused ? 'Resume' : 'Pause';
  $('pause').setAttribute('aria-label',$('pause').title);
}
$('pause').onclick = () => { paused = !paused; updatePause(); toast(paused?'Simulation paused':'Simulation running'); };
$('speed').onclick = () => { speed = speed===4?1:speed*2; $('speed').textContent = speed+'×'; };
$('sound').onclick = () => {
  sound=!sound; statsBar(); beep();
  try { localStorage.setItem('car-town-sound',sound?'on':'off'); } catch {}
};
$('reset').onclick = () => popup('Start a new town?', '<p>This replaces your current town, cars and cash with eight empty plots and $2,000.</p><div class="actions">'+button('Keep playing','close')+button('Start over','reset','','danger')+'</div>');

function payout({lot,pay}) {
  const el = document.createElement('div'), {x,z} = plotAt(town,lot), [left,top] = view.project(x,z,18);
  if(left<0 || left>100 || top<0 || top>100) return;
  el.className = 'float'; el.textContent = '+'+money(pay);
  el.style.left = left+'%'; el.style.top = top+'%';
  $('map').append(el); setTimeout(()=>el.remove(),1600);
}
let last = performance.now(), savedAt = last;
function loop(now) {
  // The map is mostly static. Limit redraws while the train and cars are moving.
  if (now-last < 1000/32) { requestAnimationFrame(loop); return; }
  const dt = Math.max(0,Math.min(.25,(now-last)/1000))*speed; last = now;
  const working=town.cars.some(c=>c.route!=null);
  if (!paused && !document.hidden && (view.animate || working)) {
    if (!modal.open) view.animate?.(dt);
    const payouts = advance(town,dt);
    if (payouts.length) {
      payouts.forEach(payout);
      if (!modal.open) beep(1050);
      render();
      if (modal.open && modal.className === 'catalog') buyMenu();
      if (modal.open && modal.className === 'landMenu') updateLand();
    }
    else if (!modal.open) { view.draw(town); progress(); }
    if (payouts.length || working && now-savedAt>2000) { save(); savedAt = now; }
  }
  requestAnimationFrame(loop);
}
window.addEventListener('pagehide',save);
document.addEventListener('visibilitychange',() => { if (document.hidden) save(); last = performance.now(); });
if (view.setCamera) {
  const map=$('map'), controls=$('camera');
  controls.hidden=false;
  let drag, moved=false;
  $('zoomIn').onclick=()=>camera(zoom+.55);
  $('zoomOut').onclick=()=>camera(zoom-.55);
  $('overview').onclick=()=>camera(1,0,0,area);
  map.addEventListener('pointerdown',e=>{
    moved=false;
    if((zoom===1 && town.districts.length===1) || e.target.closest('#camera,#land,#districts')) return;
    drag=[e.clientX,e.clientY];
  });
  map.addEventListener('pointermove',e=>{
    if(!drag || !e.buttons) return;
    const dx=e.clientX-drag[0],dy=e.clientY-drag[1];
    if(!moved && Math.hypot(dx,dy)<5) return;
    moved=true; map.setPointerCapture(e.pointerId); drag=[e.clientX,e.clientY];
    camera(zoom,dx/map.clientWidth,dy/map.clientHeight);
  });
  map.onpointerup=map.onpointercancel=()=>{drag=null;};
  map.addEventListener('click',e=>{if(moved){moved=false;e.stopPropagation();}},true);
}
render(); camera(1,0,0,center); requestAnimationFrame(loop);
