import { buildCost, buildError, capacity, carCost, contract, DISTRICT_FLEET, expandCost, fleetLimit, landError, has, income, newTown, partLimit, regular, reserve, staffed, workers, wreckCost, wreckWorth } from './engine.js';
import { BUILDINGS, fit, PAINTS, PARTS, payload, repairCost, routeTerms, sellPrice, suits, upgradeCost, WORK } from './data/economy.js';
import { DIVISIONS, ORDERS, orderWork, PERKS, RESTORE, ROUNDS, SETUPS, SPONSORS, TEAMS, TECH } from './data/goals.js';
import { atTopSpeed, carries, discount, knows, perk, rivalAt, standings } from './progress.js';
import { CARS } from './data/cars.js';
import { hpPerTonne, stats } from './race.js';
import { center, regions, ownedRegions, regionAt, regionById, loadTown, plotAt } from './regions.js';
import { LABELS } from './vehicles.js';
import { loadArt, carSide } from './sprites.js';
import { showRace } from './race-view.js';
import { carsHidden, HIDE_FROM } from './map.js';
import { claimSave } from './tab.js';
import { createSound } from './sound.js';
import { soundFor } from './score.js';
import { NEWS } from './data/sounds.js';
import { bestRate, candidates as candidatesOf, cargoText, carName as name, compactMoney, crew as crewOf, money, nextStep, orderTitle, perMinute, rankRoutes, routes as routesOf } from './guide.js';
import { act, can, goalsShown, paints, projectBoard, tick } from './goals.js';
import { confirm, plan } from './commands.js';
import { commandPreview, commandTitle, fleetCommands, goalNews, goalsPanel, goalStep, hireChoices, paintChoices, paintName } from './goals-view.js';
import { TITLES } from './data/ladder.js';
import { prizeFor } from './prizes.js';

const $ = id => document.getElementById(id);
const SAVE = 'car-town-owner-v1';
const freshTown = () => ({ ...newTown(), seed: Date.now() % 1e9 }); // every new town rolls its own luck
let town = freshTown(), view, speed = 1, paused = false, tab = 'Build', paint = PAINTS[0];
let placing = 'factory', selectedCar, racer, selectedPlot, racing = false, setup = 'balanced', held = false, stale = false;
let outdated = () => false, retired = false;
try { outdated = claimSave(localStorage); } catch { /* Local saves are optional. */ }
try {
  const saved = loadTown(JSON.parse(localStorage.getItem(SAVE)));
  if (saved) {
    town = saved;
    placing = has(town,'factory') ? null : 'factory';
  }
} catch { /* Local saves are optional. */ }
const sound = createSound({ seed: town.seed + town.week });
function save() {
  if (retire()) return;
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
  Orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6',
  Week: 'M4 5h16v16H4V5Zm0 5h16M8 2v5m8-5v5',
  Fleet: 'M3 17v-6l3-6h12l3 6v6H3Zm0-6h18M6 14h2m8 0h2M5 17v3m14-3v3',
  Race: 'M5 22V3m0 1c5-5 9 5 16 0v10c-7 5-11-5-16 0',
  Goals: 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3-5.6-3.1-5.6 3.1 1.2-6.3L3 9.6l6.3-.8Z',
  cargo: 'M3 7l9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10',
  people: 'M3 8h18v12H3V8Zm6 0V4h6v4M7 8v12m10-12v12', // a suitcase
  on: 'M3 9v6h4l5 4V5L7 9H3Zm13-1q4 4 0 8m3-11q7 7 0 14',
  off: 'M3 9v6h4l5 4V5L7 9H3Zm13 0 6 6m0-6-6 6',
};
const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
// Which kind of work this is: always an icon and a word.
const workTag = (work,more='') => `<span class="work ${work}">${icon(work)}${WORK[work]}${more}</span>`;
const siteWork = i => BUILDINGS[town.lots[i].type].work;
const times = n => +n.toFixed(2) + '×';
// What a model earns with each kind of work, and the place made for it.
const earnsWith = model => {
  const home = Object.keys(BUILDINGS).find(type => suits(model,type)), {cargo,people} = fit(model);
  return `<p class="works">${workTag('cargo',' '+times(cargo))}${workTag('people',' '+times(people))}</p>` +
    (home ? `<p>${times(payload(model,home))} at a ${BUILDINGS[home].name.toLowerCase()}</p>` : '');
};
function toast(message,hold) {
  if (toast.held && !hold) { toast.next = message; return; } // a reached goal stays readable; the newest other message follows
  $('toast').textContent = message; toast.held = hold;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    const {next} = toast;
    $('toast').textContent = ''; toast.held = toast.next = null;
    if (next) toast(next);
  },hold ? 5000 : 3000);
}
// Reached goals and finished projects wait until no window or race hides the message. The tab counts them until it is opened.
let cheers = [], unseen = 0;
function hear(news = []) {
  const mine = news.filter(n => ['goal','project'].includes(n.type));
  cheers.push(...mine);
  if (tab !== 'Goals') unseen += mine.length;
}
function cheer() {
  if (!cheers.length || modal.open || racing || toast.held) return;
  toast(goalNews(cheers),true); sound.ring('goal'); cheers = [];
}
const image = (type,color) => `<div class="art" style="background:${color ? '#eaf2fa' : BUILDINGS[type].color+'20'}"><img alt="" src="${view.thumbnail(type,color)}"></div>`;
const carArt = c => image(c.model,c.paint);
const modelName = c => CARS[c.model].name;
const districtAt = i => regionAt(town,i);
const siteName = i => BUILDINGS[town.lots[i].type].name + ' · ' + (i+1) +
  (town.districts.length>1 ? ' · '+districtAt(i).name : '');
const routes = () => routesOf(town);
const button = (label,cmd,value='',style='',disabled=false) => `<button data-cmd="${cmd}" data-value="${value}" class="${style}" ${disabled?'disabled':''}>${label}</button>`;
const modal = $('modal');
const clock = s => Math.floor(Math.ceil(s)/60) + ':' + String(Math.ceil(s)%60).padStart(2,'0');
const cond = c => Math.ceil(c.cond) + '%';
const teamName = i => i ? TEAMS[i-1].town : 'You';
const candidates = o => candidatesOf(town,o);
const trip = (o,c) => contract(town,{...c,route:o.plot}).seconds;
const crew = o => crewOf(town,o);
const needsCars = o => !staffed(town,o);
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
// Rebuilding a list or window replaces its buttons. Put keyboard focus back on the same one, or its neighbour.
const focusables = box => [...box.querySelectorAll('button:not(:disabled),select')];
function focusIn(box) {
  const el = document.activeElement;
  return el !== box && box.contains(el) && { box, id: el.id, cmd: el.dataset.cmd, value: el.dataset.value, at: focusables(box).indexOf(el) };
}
function refocus(was) {
  if (!was || was.box.contains(document.activeElement) && document.activeElement !== was.box) return;
  const all = focusables(was.box), same = all.filter(b => b.dataset.value === was.value);
  (all.find(b => was.id ? b.id === was.id : b.dataset.cmd === was.cmd && b.dataset.value === was.value) ??
    (was.value ? same[0] : null) ?? all[Math.min(was.at,all.length-1)])?.focus({ preventScroll: true });
}
function fill(box,html) { const was = focusIn(box); box.innerHTML = html; refocus(was); }
let live, opener; // live: draws the open window again with fresh numbers
function popup(title,body,cls='',again) {
  modal.className = cls; live = again;
  if (!modal.open) opener = focusIn($('panel')) || focusIn($('tabs'));
  fill(modal,`<div class="row"><h2>${title}</h2>${button('Close','close')}</div>${body}`);
  if (!modal.open) modal.showModal();
}
function refreshWindow() {
  if (!modal.open || !live) return;
  const error = modal.querySelector('.error'), scroll = modal.scrollTop;
  live();
  if (!modal.open) return;
  if (error) modal.append(error);
  modal.scrollTop = scroll;
}
// A newer tab owns the save: this one stops the clock, never saves again and offers to reload.
function retire() {
  if (!retired && !outdated()) return false;
  retired = true; racing = false; sound.pause(true);
  popup('Car Town is open in another tab','<p>Your newest progress is there, so this tab has stopped saving. Reload to carry on here.</p><div class="actions">'+button('Reload','reload','','primary')+'</div>');
  return true;
}
const command = a => finish(act(town,a),a);
function finish(result,a) {
  if (!result.ok) {
    if (modal.open) {
      const message = modal.querySelector('.error') ?? document.createElement('p');
      message.className = 'notice error'; message.setAttribute('role','alert'); message.textContent = result.error; modal.append(message);
    } else toast(result.error);
    return false;
  }
  hear(result.news); save(); sound.ring(soundFor(a)); cheer(); return result;
}
function statsBar() {
  const rate = income(town);
  $('cash').textContent = compactMoney(town.cash);
  $('cash').title = money(town.cash);
  $('income').textContent = '+' + compactMoney(rate);
  $('income').title = '+' + money(rate);
  $('working').textContent = town.cars.filter(c => c.route != null).length + ' / ' + town.cars.length;
  $('rp').textContent = town.rp;
  $('week').textContent = town.week;
  $('weekLeft').textContent = town.offer ? 'Boost!' : clock(town.weekLeft);
  $('title').textContent = TITLES[town.goals?.title]?.name ?? '';
  $('count').textContent = town.lots.filter(Boolean).length + ' / ' + town.lots.length + ' plots';
  $('sound').innerHTML = icon(sound.on ? 'on' : 'off');
  $('silent').hidden = sound.on;
  const {x,z} = view.rig?.state ?? area;
  sound.follow({ x, z, height: view.rig?.distance() ?? 352/zoom, districts: town.districts, raceDay: !!town.season.sponsor && town.season.wait === 0 });
}
function guide() {
  const [section,title,hint,label,cmd,value] = nextStep(town,{ tab, placing, goal: tab !== 'Goals' && goalStep(town) || undefined });
  $('guideIcon').innerHTML = icon(section);
  $('next').textContent = title; $('hint').textContent = hint;
  const b = $('guideAction'); b.textContent = label; b.dataset.cmd = cmd; b.dataset.value = value ?? ''; b.className = placing ? '' : 'primary';
}
let area=center, zoom=1;
const plotNames = { factory:'Factory', depot:'Depot', shop:'Workshop', market:'Market', freight:'Freight', airport:'Cargo hub', taxi:'Taxi stand', bus:'Bus terminal', hotel:'Hotel' };
const scenicDistricts = new Set(['valley','bay','onsen','island']);
function mapButtons() {
  $('areaName').textContent=area.kanji+'  '+area.name;
  const owned=ownedRegions(town);
  $('land').hidden=owned.length===regions.length;
  const districts=owned.length===1?'':owned.map(r=>
    button(r.name,'visit',r.id,r===area?'here':'')).join('');
  if ($('districts').dataset.html!==districts) {
    $('districts').dataset.html=districts;
    fill($('districts'),districts);
    // On a phone the row scrolls sideways; keep the current district in view.
    const here=$('districts').querySelector('.here');
    if (here) $('districts').scrollLeft=here.offsetLeft-($('districts').clientWidth-here.offsetWidth)/2;
  }
  // Buttons are updated in place so a camera move never drops keyboard focus or an active touch.
  const plots=$('plots');
  while (plots.children.length>town.lots.length) plots.lastChild.remove();
  town.lots.forEach((lot,i) => {
    const {x,z,side,region}=plotAt(town,i);
    // On the outer streets, pin the markers to the plot frontage to leave the scenery behind it visible.
    const frontage = view.rig && scenicDistricts.has(region);
    const b=plots.children[i] || plots.appendChild(document.createElement('button'));
    const label = lot ? BUILDINGS[lot.type].name : 'Empty plot';
    const due = town.orders.some(o => o.plot === i);
    const cls = `plot ${lot?'built':placing?'ready':''} ${due?'due':''}${frontage?' frontage':''}`;
    const work = lot && BUILDINGS[lot.type].work;
    const used = work ? workers(town,i).length : 0;
    const places = work ? capacity(town,i) : 0;
    const available = Math.max(0,places-used);
    const aria = `${label} ${i+1}${work?`, ${WORK[work].toLowerCase()}, ${used} of ${places} places, ${available} free`:''}${due?', order waiting':''}`;
    if (b.className!==cls || b.getAttribute('aria-label')!==aria) {
      b.className=cls; b.setAttribute('aria-label',aria);
      b.dataset.cmd='plot'; b.dataset.value=i;
      const seats = work ? `<b class="places${available?' open':''}">${used}/${places}</b>` : '';
      b.innerHTML=`<span>${lot?(work?icon(work):'')+`<b class="plotName">${label}</b><b class="plotShort">${plotNames[lot.type]}</b>`+seats:'+'}</span>`;
    }
    const top = frontage ? place(b,x,z-side*14,0) : place(b,x,z+(lot?side*8:0),lot ? 16 : 0);
    b.style.setProperty('--depth',Math.max(0,Math.round(top*10))); // nearer on top
  });
  pointAtPlot();
  for (const el of $('map').querySelectorAll('.float')) place(el,...el.spot);
}
function place(el,x,z,y) {
  const [left,top] = view.project(x,z,y);
  el.hidden = left<0 || left>100 || top<0 || top>100;
  el.style.left=left+'%'; el.style.top=top+'%';
  return top;
}
function camera(scale,dx,dy,focus) {
  if (!view.rig) $('map').querySelectorAll('.float').forEach(el=>el.remove());
  const previous=area;
  const state=view.setCamera(town,scale,dx,dy,focus);
  area=state.nearest; zoom=state.zoom;
  $('map').classList.toggle('zoomed',state.zoomed ?? zoom>1);
  $('map').classList.toggle('far',!!state.far);
  $('map').classList.toggle('expanded',town.districts.length>1);
  $('zoomOut').disabled=!(state.canOut ?? zoom>1); $('zoomIn').disabled=!(state.canIn ?? zoom<2.65);
  if (previous!==area && tab==='Build' && selectedPlot==null) fill($('panel'),buildPanel());
  mapButtons(); view.draw(town);
}
function landMenu() {
  const options=regions.filter(r=>r!==center).sort((a,b)=>a.cost-b.cost);
  const cards=options.map(r=>{
    const owned=town.districts.includes(r.id);
    return `<section class="card"><img class="landscape" alt="${r.name} from above" src="${view.preview(town,r)}">
      <h3>${r.name} <span lang="ja">${r.kanji}</span></h3><p>${r.description}</p>
      <p>Trips take ${r.time}× as long and pay ${r.pay}×.</p>
      <p class="green">${r.plots.length} plots · room for ${DISTRICT_FLEET} more cars</p>
      <p id="reason-${r.id}"></p>
      ${owned?button('Visit district','visit',r.id,'wide'):button('Buy land · '+money(r.cost),'purchaseLand',r.id,'primary wide')}</section>`;
  }).join('');
  popup('Expand town',`<p id="balance"></p><div class="landCards">${cards}</div>`,'landMenu',updateLand);
  updateLand();
}
function updateLand() {
  $('balance').textContent='Cash '+money(town.cash) + ' · Buy districts in any order. Your existing plots stay in place.';
  for(const b of modal.querySelectorAll('[data-cmd="purchaseLand"]')) {
    const id=b.dataset.value,reason=landError(town,id);
    b.disabled=!!reason;
    $('reason-'+id).textContent=reason==='Not enough cash'?money(regionById(id).cost-town.cash)+' more needed':reason;
  }
}
function buildPanel() {
  const district=selectedPlot==null?area:districtAt(selectedPlot);
  const cash = money(town.cash);
  return `<h2>Construction</h2>${compactMoney(town.cash) !== cash ? `<p>Cash ${cash}</p>` : ''}<p>${selectedPlot != null ? 'Choose a building for plot '+(selectedPlot+1)+'.' : 'Select a building, then choose an empty plot.'} Each business you own adds the list price again to the next one.</p><div class="stack">` +
    Object.entries(BUILDINGS).map(([type,b]) => {
      const reason = buildError(town,type), built = !b.pay && has(town,type);
      const base=b.pay && routeTerms(b,district);
      return `<button data-cmd="choose" data-value="${type}" class="entry ${placing===type?'selected':''}" title="${reason || b.name}" ${reason?'disabled':''}>
        ${image(type)}<div class="copy"><h3>${b.name}</h3>${b.work?workTag(b.work,b.best?' · best with '+b.best:''):''}<p>${b.info || money(Math.round(base.pay))+' / trip · '+base.seconds+'s base'}</p></div><span class="price">${built?'Built':money(buildCost(town,type))}</span></button>`;
    }).join('') + '</div>' + (reserve(town) ? `<div class="notice">Keep ${money(reserve(town))} for ${!town.cars.length && !routes().length ? 'a starter car and a depot' : town.cars.length ? 'your first depot' : 'your first car'}.</div>` : '');
}
function fleetPanel() {
  const factory = has(town,'factory');
  return `<div class="row"><h2>My fleet</h2>${button('+ Buy car','buyMenu','','primary',!factory || town.cars.length>=fleetLimit(town))}</div>
  <p>${town.cars.length} / ${fleetLimit(town)} cars owned${town.cars.length>=fleetLimit(town)?town.districts.length<regions.length?`. A new district makes room for ${DISTRICT_FLEET} more.`:'. This is the most a town can have.':''}</p>` + (town.cars.length > 2 ? fleetCommands() : '') +
  (town.cars.length > HIDE_FROM ? `<div class="line"><div><b>Cars on the map</b><p>${town.hideCars?'Hidden. They keep working, and this list shows what they do.':'Hide them for a calmer map that runs lighter. They keep working.'}</p></div>${button(town.hideCars?'Show cars':'Hide cars','hideCars')}</div>` : '') + (!town.cars.length ? `<div class="notice">${factory?'Buy a car at your factory. It stays parked until you give it a job.':'Build a car factory to buy your first car.'}</div>` : '') +
  '<div class="stack">' + town.wrecks.map(w => `<div class="card found"><div class="row">${image(w.model,w.paint)}<div class="copy"><small>Barn find</small><h3>${CARS[w.model].name}</h3><p>${w.step} / ${RESTORE.length} steps restored</p></div></div>
      <div class="actions">${button('Restore','wreck',w.id,'primary')}</div></div>`).join('') + town.cars.map(c => {
    const busy = c.route != null;
    return `<div class="card"><div class="row">${carArt(c)}<div class="copy"><h3>${name(c)}</h3><p>${c.job?'On an order · ':''}${busy?siteName(c.route):'Parked'} · ${cond(c)} condition</p>${earnsWith(c.model)}</div></div>
      ${busy?`<div class="progress"><i id="bar${c.id}"></i></div><p class="green" id="pay${c.id}"></p>`:''}
      <div class="actions">${button(busy?'Recall':'Assign route',busy?'recall':'route',c.id,busy?'':'blue')+button('Manage','manage',c.id)+button('Race','enter',c.id)}</div></div>`;
  }).join('') + '</div>';
}
function ordersPanel() {
  const limit = 'Send a car that qualifies, even from a route. It returns to its route afterwards.';
  if (!town.orders.length) return `<h2>Orders</h2><p>${limit}</p><div class="notice">${routes().length && town.cars.length ?
    'No open orders. A new one arrives soon.' : 'Open a delivery route first. Orders start coming in once a car is ready.'}</div>`;
  return `<h2>Orders</h2><p>${limit}</p><div class="stack">` + town.orders.map(o => {
    const team = crew(o), list = needsCars(o) ? candidates(o) : [];
    return `<div class="card order ${o.kind}"><div class="row"><small>${ORDERS[o.kind].name}</small>${workTag(orderWork(o.kind))}<b class="time" id="time${o.id}"></b></div>
      <h3>${cargoText(o)}</h3><p>To ${siteName(o.plot)} · ${ORDERS[o.kind].needs}</p>
      <div class="progress clock"><i id="clock${o.id}"></i></div>
      <div class="row"><p>${Math.min(o.loads,o.done)} / ${o.loads} delivered${team.length?' · '+team.map(name).join(', '):''}</p><span class="price">+${money(o.bonus)}</span></div>
      ${list.length?`<div class="actions">${list.slice(0,2).map(c => sendButton(o,c)).join('')}${list.length>2?button('More…','orderMenu',o.id):''}</div>`:
        needsCars(o)&&!team.length?'<p class="warn">No free car qualifies. Try the factory, upgrades or a barn find.</p>':''}</div>`;
  }).join('') + '</div><p>Every trip earns normal pay. The bonus needs the whole order done before the clock runs out.</p>';
}
const sendButton = (o,c) => button(`${name(c)}<small>${Math.ceil(trip(o,c))}s · ${carries(o,c)} ${orderWork(o.kind)==='people'?'seats':'loads'} · ${money(contract(town,{...c,route:o.plot}).pay)}</small>`,'dispatch',c.id+'/'+o.id,'send '+(c.route==null?'blue':''));
function orderMenu(o) {
  popup(orderTitle(o),`<p>${ORDERS[o.kind].needs} · ${+(o.loads-o.done).toFixed(2)} ${orderWork(o.kind)==='people'?'passengers':'loads'} left</p><div class="stack">${candidates(o).map(c => sendButton(o,c)).join('')}</div>`,'',
    () => town.orders.includes(o) && needsCars(o) && candidates(o).length ? orderMenu(o) : modal.close());
}
function weekMenu() {
  if (!town.offer) return;
  popup('Week ' + town.week,`<p>Choose one boost. The rest are gone for this week.</p><div class="landCards boosts">${town.offer.map(id => {
    const p = PERKS[id];
    return `<div class="card"><h3>${p.name}</h3><p>${p.text}</p><p class="green">${p.max?'Level '+(perk(town,id)+1)+' of '+p.max:'One-time gift'}</p>${button('Choose','perk',id,'primary wide')}</div>`;
  }).join('')}</div>`,town.offer.length > 2 ? 'three' : '');
}
function wreckMenu(w) {
  const m = CARS[w.model], step = RESTORE[w.step], last = w.step === RESTORE.length-1, shop = has(town,'shop');
  const full = last && town.cars.length >= fleetLimit(town);
  popup(m.name,`<div class="line">${image(w.model,last?paint:w.paint)}<div class="copy"><h3>${LABELS[m.shape]} · Class ${m.class}</h3><p>${m.power} hp · ${m.grip} grip · ${m.weight} kg</p><p>Worth about ${money(Math.round(m.price*.975))} restored, with surprise upgrades inside.</p></div></div>
    ${RESTORE.map((r,i) => `<div class="line"><b>${i<w.step?'✓ ':''}${r.name}</b><span>${i<w.step?'Done':money(Math.round(m.price*r.cost))}</span></div>`).join('')}
    ${last?`<div class="actions">${paintDots('wreckPaint',w.id)}</div>`:''}
    ${!shop?'<div class="notice">Build a maintenance shop to restore cars.</div>':full?`<div class="notice">Your fleet is full. Sell a car first${town.districts.length<regions.length?', or expand town':''}.</div>`:''}
    <div class="actions">${button('Sell as is · '+money(wreckWorth(w)),'scrap',w.id)}${button(step.name+' · '+money(wreckCost(w)),'restore',w.id,'primary',!shop || full || town.cash<wreckCost(w)+reserve(town))}</div>`,'',() => wreckMenu(w));
}
const paintDots = (cmd,extra='') => paints(town).map(p => `<button aria-label="${paintName(p)} paint" title="${paintName(p)}" data-cmd="${cmd}" data-value="${p}" data-id="${extra}" class="dot ${paint===p?'chosen':''}" style="background:${p}"></button>`).join('');
function labMenu() {
  popup('Research',`<p>Points: ${town.rp}. Earn them from races, orders and restorations.</p>` + Object.entries(TECH).map(([id,t]) =>
    `<div class="line"><div><b>${t.name}</b><p>${t.text}</p></div>${knows(town,id)?'<span class="green">Done</span>':button(t.cost+' pts','research',id,'primary',town.rp<t.cost)}</div>`).join(''),'',labMenu);
}
function progress() {
  if (tab === 'Fleet') for (const c of town.cars) if (c.route != null && $('bar'+c.id)) {
    const job = contract(town,c);
    $('bar'+c.id).style.width = c.progress*100 + '%';
    $('pay'+c.id).textContent = '+' + money(job.pay) + ' in ' + Math.ceil(job.seconds*(1-c.progress)) + 's · ' + money(c.earned) + ' earned';
  }
  if (tab === 'Orders') for (const o of town.orders) if ($('time'+o.id)) {
    $('time'+o.id).textContent = clock(o.left);
    $('clock'+o.id).style.width = 100*o.left/o.time + '%';
    $('time'+o.id).classList.toggle('late',o.left<20);
  }
  if (tab === 'Goals') for (const p of projectBoard(town)) if (p.left && $('ready-'+p.id)) $('ready-'+p.id).textContent = Math.ceil(p.left);
  if (tab === 'Race' && $('wait')) $('wait').textContent = 'Race day in ' + clock(town.season.wait);
}
function table(rows) {
  return `<ol class="table">${rows.map(t => `<li class="${t.i?'':'me'}"><span>${teamName(t.i)}</span><b>${t.points}</b></li>`).join('')}</ol>`;
}
function racePanel() {
  const s = town.season, d = DIVISIONS[s.div], prize = prizeFor(town), rival = rivalAt(town), m = CARS[rival.model], ready = s.wait === 0;
  const lab = button('Research · '+town.rp+' pts','labMenu','',Object.entries(TECH).some(([id,t]) => !knows(town,id) && town.rp>=t.cost)?'blue':'');
  const top = `<div class="row"><h2>${d.name}</h2>${lab}</div><p>Season ${s.n} · Round ${s.round+1} of ${ROUNDS}${s.div<DIVISIONS.length-1?' · Top 2 move up':''}${s.div?' · Prizes grow with your town':''}</p>`;
  const deal = SPONSORS[s.sponsor];
  if (!deal) return top + '<div class="notice">Choose a sponsor for this season.</div><div class="stack">' + Object.entries(SPONSORS).map(([id,p]) =>
    `<button class="entry" data-cmd="sponsor" data-value="${id}"><div class="copy"><h3>${p.name}</h3><p>${p.text}</p></div><span class="price">+${money(p.pay*prize)}</span></button>`).join('') + '</div>';
  const cars = [...town.cars].sort((a,b) => hpPerTonne(b)-hpPerTonne(a)), chosen = (cars.find(c => c.id === racer) ?? cars[0])?.id;
  return top + `<div class="card stackTop"><div class="row">${image(rival.model,rival.paint)}<div class="copy"><small>Next rival</small><h3>${rival.town}</h3><p>${m.name} · <b>${hpPerTonne(rival)} hp per tonne</b> · ${stats(rival).grip} grip</p></div><span class="price">+${money(prize)}</span></div>
      <p class="forecast">More power for its weight wins. Rain chance <b>${s.rain}%</b>: grip helps in the rain.</p></div>` +
    (cars.length ? `<select aria-label="Your race car" id="driver">${cars.map(c => `<option value="${c.id}" ${c.id===chosen?'selected':''}>${name(c)} · ${hpPerTonne(c)} hp per tonne · ${stats(c).grip} grip</option>`).join('')}</select>
      <div class="setups" role="group" aria-label="Tires">${Object.entries(SETUPS).map(([id,p]) => `<button data-cmd="setup" data-value="${id}" aria-pressed="${setup===id}" class="${setup===id?'chosen':''}">${p.name}<small>${p.text}</small></button>`).join('')}</div>
      ${button(ready?'Race':'<span id="wait"></span>','race','','primary wide',!ready)}` :
      '<div class="notice">Buy a car to race it.</div><div class="actions">'+button('View fleet','tab','Fleet')+'</div>') +
    (cars.some(c => c.route!=null) ? '<p>A working car goes straight back to its route after the race.</p>' : '') +
    `<p class="${s.paid?'green':''}">${deal.name}: ${deal.text}. ${s.paid?'Paid':Math.min(deal.goal,s.tally[s.sponsor])+' / '+deal.goal+' for '+money(deal.pay*prize)}</p>
    ${table(standings(s))}<p>${town.wins} race wins · ${town.cups} season titles</p>`;
}
// Background news must not rebuild a button between press and release, or the click is lost.
function refresh() {
  if (held || document.activeElement?.id === 'driver') { stale = true; statsBar(); return; }
  stale = false; render(); refreshWindow();
}
function render() {
  statsBar(); guide(); view.sync(town); mapButtons();
  const badges = { Orders: town.orders.length, Goals: unseen };
  fill($('tabs'),['Build','Orders','Fleet','Race',...goalsShown(town)?['Goals']:[]].map(t => button(icon(t)+t+(badges[t]?`<i class="badge ${t==='Goals'?'new':''}">${badges[t]}</i>`:''),'tab',t,'tab '+(tab===t?'active':''))).join(''));
  fill($('panel'),tab === 'Build' ? buildPanel() : tab === 'Orders' ? ordersPanel() : tab === 'Fleet' ? fleetPanel() : tab === 'Goals' ? goalsPanel(town) : racePanel());
  progress(); view.draw(town);
}
function earns(model) {
  const best = bestRate(town,{ model, cond: 100, up: {} });
  return best ? `<p class="green">${money(Math.round(best.rate))}/min with ${WORK[siteWork(best.plot)].toLowerCase()} at ${siteName(best.plot)}${best.full?' (full now)':''}</p>` : '';
}
function buyMenu() {
  const scroll = modal.open ? modal.scrollTop : 0;
  if (!has(town,'factory')) return;
  popup('Car factory', `<p>Cash ${money(town.cash)} · ${reserve(town,'car') ? 'Keep $300 for a depot' : 'Choose paint and a model'}</p>
    <p>Each car you own adds 15% to the next one's price.</p>
    <div class="actions">${paintDots('paint')}</div><div class="grid">` +
    Object.entries(CARS).filter(([,m]) => !m.barn).sort((a,b) => a[1].price-b[1].price).map(([id,m]) =>
      `<div class="card">${previewButton(id,paint)}<h3>${m.name}</h3><p class="bodyType">${LABELS[m.shape]}</p><p>Class ${m.class} · ${m.power} hp · ${m.grip} grip · ${m.weight} kg</p>${earnsWith(id)}${earns(id)}
      ${button('Buy · '+money(carCost(town,id)),'buy',id,'primary wide',town.cash < carCost(town,id) + reserve(town,'car') || town.cars.length>=fleetLimit(town))}
      ${plan(town,{type:'hire',model:id}).ok?button('Buy and assign…','hire',id,'wide'):''}</div>`).join('')+'</div>','catalog',buyMenu);
  modal.scrollTop = scroll;
  view.draw(town);
}
function routeMenu(c) {
  selectedCar = c.id;
  popup('Assign ' + name(c), '<p>Choose a repeating route from your factory. Switching ends the current trip and pays for the part it has done.</p><div class="stack">' +
    rankRoutes(town,c).map(({plot:i,full,rate}) => {
      const l = town.lots[i], job = contract(town,{...c,route:i});
      return `<button class="entry" data-cmd="assign" data-value="${i}" ${full || i===c.route?'disabled':''}>${image(l.type)}<div class="copy"><h3>${siteName(i)}</h3>${workTag(siteWork(i),siteWork(i)==='people'?' · '+fit(c.model).seats+' a trip':'')}<p><b>${money(Math.round(rate))}/min</b> · ${money(job.pay)} every ${job.seconds.toFixed(1)}s</p></div>${i===c.route?'Current':full?'Full':'Assign'}</button>`;
    }).join('') + button('Build another business','tab','Build')+'</div>','',() => routeMenu(c));
  view.draw(town);
}
function manage(c) {
  selectedCar = c.id;
  const s = stats(c), shop = has(town,'shop'), busy = c.route != null, max = partLimit(town), repair = discount(town,repairCost(c));
  popup(name(c), `<div class="line">${previewButton(c.model,c.paint)}<div class="copy"><h3>${Math.round(s.power)} hp · ${s.grip} grip · ${Math.round(s.weight)} kg</h3><p>${cond(c)} condition${c.vintage?' · Restored classic':''} · ${c.wins} wins · ${money(c.earned)} earned</p>${earnsWith(c.model)}${regular(c)!=null?`<p class="green">${money(Math.round(perMinute(town,c,regular(c))))}/min with ${WORK[siteWork(regular(c))].toLowerCase()} at ${siteName(regular(c))}</p>`:''}</div></div>` +
    (shop ? `<div class="line"><b>Repair to 100%</b>${button(money(repair),'repair',c.id,'',c.cond===100 || town.cash<repair+reserve(town))}</div>` +
      Object.entries(PARTS).filter(([,p]) => !p.tech || knows(town,p.tech)).map(([id,p]) => {
        const cost = discount(town,upgradeCost(c,id)), level = c.up[id] || 0;
        return `<div class="line"><div><b>${p.label} · ${level}/${max}</b><p>${p.effect}${id==='engine'||id==='turbo'?atTopSpeed(c)?' · for races, trips already at top speed':' · faster trips and races':' · for races'}</p></div>${button(level>=max?'Max':money(cost),'upgrade',id,'',level>=max || town.cash<cost+reserve(town))}</div>`;
      }).join('') : '<div class="notice">Build a maintenance shop for repairs and upgrades.</div>') +
    (can(town,'booth') ? `<div class="line"><div><b>Paint booth</b><p>Pick a color. It is free.</p>${paintChoices(town,'repaint',c.id)}</div></div>` : '') +
    (busy ? '<p>'+(c.job && c.back!=null?'Recall sends it back to '+siteName(c.back)+'.':'Servicing and racing do not interrupt its route. Recall it to sell it.')+' An unfinished trip pays for the part it has done.</p>' : '') +
    '<div class="actions">'+(busy ? button('Recall','recall',c.id)+button('Change route','route',c.id) : button('Sell · '+money(sellPrice(c)),'sellAsk',c.id,'danger'))+button('Race','enter',c.id,'primary')+'</div>','',() => manage(c));
  view.draw(town);
}
function siteMenu(i) {
  const l = town.lots[i], b = BUILDINGS[l.type], staff = workers(town,i);
  if (l.type === 'factory') return buyMenu();
  let body = '';
  if (b.pay) {
    body = `<p>${workTag(b.work,b.best?' · '+b.best+' earn 25% more':'')}</p><p>Level ${l.level} · ${staff.length}/${capacity(town,i)} cars · ${money(Math.round(routeTerms(b,districtAt(i),l.level).pay))} base pay</p>`;
    if (l.level < 3) body += `<div class="line"><div><b>Expand site</b><p>+1 car can work here, +1 parking space and +25% base pay</p></div>${button(money(expandCost(l)),'expand',i,'primary',town.cash < expandCost(l)+reserve(town))}</div>`;
    if (staff.length < capacity(town,i) && town.cars.length < fleetLimit(town)) body += `<div class="line"><div><b>Buy a car for this place</b><p>It starts work here at once.</p></div>${button('Choose car','hireMenu',i,'blue')}</div>`;
    if (staff.length && can(town,'livery')) body += `<div class="line"><div><b>Team livery</b><p>Paint every car that works here. It is free.</p>${paintChoices(town,'livery',i)}</div></div>`;
  }
  body += '<div class="stack">'+town.cars.map(c => {
    const here = regular(c) === i;
    const action = !b.pay ? button('Manage','manage',c.id) : here ? button('Recall','recall',c.id) :
      button('Assign','send',c.id,'blue',c.route != null || staff.length>=capacity(town,i));
    return `<div class="row">${carArt(c)}<div class="copy"><h3>${name(c)}</h3><p>${b.pay?money(Math.round(perMinute(town,c,i)))+'/min here · ':''}${c.route!=null?siteName(c.route):cond(c)+' condition'}</p></div>${action}</div>`;
  }).join('') + (!town.cars.length?button('Buy a car','buyMenu'):'')+button('Remove · refund '+money(Math.floor(b.cost/2)),'removeAsk',i,'danger',town.cars.some(c => c.route===i || c.back===i))+'</div>';
  selectedPlot = i; popup(siteName(i),body,'',() => siteMenu(i)); view.draw(town);
}
// The preview shown is the only thing Confirm may do. It is drawn again whenever the town changes.
let shown;
function planMenu(ask) {
  shown = plan(town,ask);
  popup(commandTitle(ask),commandPreview(town,shown),'fleetPlan',() => planMenu(ask));
}
function switchTab(t) {
  const top = t === tab ? $('panel').scrollTop : 0;
  tab = t; selectedPlot = null; placing = null;
  if (t === 'Goals') unseen = 0;
  if (modal.open) modal.close();
  render(); $('panel').scrollTop = top;
}
function build(type,plot) {
  if (!command({type:'build',building:type,plot})) return;
  toast(BUILDINGS[type].name + ' built on plot ' + (plot+1));
  switchTab(type==='factory' || (town.cars.length && routes().length) ? 'Fleet' : 'Build');
}
function runRace() {
  const car = town.cars.find(c => c.id === Number($('driver').value));
  racing = true; // before the command, so no message gives the result away
  const r = command({type:'race',car:car.id,setup});
  if (!r) { racing = false; return; }
  showRace(modal,car,r.result,sound,() => { racing=false; render(); if (r.result.final) seasonEnd(r.result.final); cheer(); }, view);
}
function seasonEnd(f) {
  if (f.promoted || f.place === 1) sound.ring('goal');
  const rank = ['1st','2nd','3rd','4th','5th','6th'][f.place-1];
  popup(f.place===1?'Season champions!':'Season over: '+rank,`<p>${f.division} · +${money(f.cash)} and ${f.rp} research points</p>
    ${f.promoted?`<div class="notice">Promoted to the ${DIVISIONS[town.season.div].name}. Bigger prizes, faster rivals.</div>`:''}
    ${table(f.table)}<div class="actions">${button('Next season','tab','Race','primary')}</div>`);
}
// Dots have overlapping touch targets. Highlight and open the same nearest plot.
function nearestPlot(x,y) {
  let nearest, distance = Infinity;
  for (const b of $('plots').children) {
    if (b.hidden) continue;
    const r = b.getBoundingClientRect(), gap = Math.hypot(r.x+r.width/2-x,r.y+r.height/2-y);
    if (gap < distance) { nearest = b; distance = gap; }
  }
  return nearest;
}
let pointer, pointed;
function pointAtPlot() {
  const onDot = pointer && $('map').classList.contains('far') && document.elementFromPoint(...pointer)?.closest('.plot');
  const b = onDot ? nearestPlot(...pointer) : undefined;
  if (pointed === b) return;
  pointed?.removeAttribute('data-pointed');
  pointed = b;
  pointed?.setAttribute('data-pointed','');
}
$('plots').addEventListener('pointermove',e=>{
  if (e.pointerType === 'touch') return;
  pointer = [e.clientX,e.clientY]; pointAtPlot();
});
$('plots').addEventListener('pointerleave',()=>{ pointer = undefined; pointAtPlot(); });
document.addEventListener('click', e => {
  let b = e.target.closest('[data-cmd]');
  if (b && e.detail && b.closest('#map.far #plots')) b = nearestPlot(e.clientX,e.clientY);
  if (!b || racing) return;
  if (b.dataset.cmd === 'reload') return location.reload();
  if (b.dataset.cmd !== 'close' && retire()) return;
  const {cmd, value:v} = b.dataset, n = Number(v);
  const car = id => town.cars.find(c => c.id === id);
  switch (cmd) {
    case 'weekMenu': return weekMenu();
    case 'labMenu': return labMenu();
    case 'perk': {
      const r = command({type:cmd,perk:v});
      if (!r) return;
      modal.close(); render();
      return toast(PERKS[v].name + (r.result ? ': found a ' + CARS[r.result.model].name + '!' : ' is active'));
    }
    case 'research': if (command({type:cmd,tech:v})) { render(); labMenu(); } return;
    case 'sponsor': if (command({type:cmd,sponsor:v})) render(); return;
    case 'setup': setup = v; return render();
    case 'orderMenu': { const o = town.orders.find(o => o.id === n); return o && orderMenu(o); }
    case 'dispatch': {
      const [id,order] = v.split('/').map(Number);
      const r = command({type:cmd,car:id,order});
      if (!r) return;
      if (modal.open) modal.close();
      render(); return toast(name(car(id))+' is on the way'+(r.result?' · '+money(r.result)+' for the unfinished trip':''));
    }
    case 'wreck': return wreckMenu(town.wrecks.find(w => w.id === n));
    case 'wreckPaint': paint = v; return wreckMenu(town.wrecks.find(w => w.id === Number(b.dataset.id)));
    case 'scrap': if (command({type:cmd,wreck:n})) { modal.close(); render(); } return;
    case 'restore': {
      const r = command({type:cmd,wreck:n,paint});
      if (!r) return;
      render();
      if (!r.result) return wreckMenu(town.wrecks.find(w => w.id === n));
      selectedCar = r.result.id;
      return popup(modelName(r.result)+' is back!',`${carArt(r.result)}<p>Hidden under the rust: ${Object.entries(r.result.up).map(([id,l]) => PARTS[id].label+' level '+l).join(', ')}.</p>
        <div class="actions">${button('Assign route','route',r.result.id)}${button('Take it racing','enter',r.result.id,'primary')}</div>`,'reveal');
    }
    case 'swapGoal': {
      const r = command({type:cmd,goal:v});
      if (!r) return;
      render(); return toast('New goal: '+r.result.name+'. The other one comes back later');
    }
    case 'title': if (command({type:cmd,title:v})) render(); return;
    case 'fund': {
      const [id,amount] = v.split('/'), r = command({type:cmd,project:id,amount:Number(amount)});
      if (!r) return;
      render(); return toast(money(r.result)+' added'+(town.goals.projects[id].left?'. Building has started':''));
    }
    case 'repaint': case 'livery': {
      const [id,color] = v.split('/');
      if (!command({type:cmd,car:Number(id),plot:Number(id),paint:color})) return;
      render(); return cmd === 'repaint' ? manage(car(Number(id))) : siteMenu(Number(id));
    }
    case 'plan': return planMenu({type:v});
    case 'hireMenu': { const again = () => popup('Buy a car for '+siteName(n),hireChoices(town,n),'',again); return again(); }
    case 'hire': { const [model,plot] = v.split('/'); return planMenu({type:cmd,model,paint,plot:plot?Number(plot):undefined}); }
    case 'confirmPlan': {
      const r = finish(confirm(town,shown),shown.ask);
      if (!r) return;
      const {ask,rows,cost} = r.result, many = rows.length+' car'+(rows.length===1?'':'s');
      switchTab('Fleet');
      return toast(ask.type==='fill'?many+' sent to work':ask.type==='repair'?many+' repaired for '+money(cost):CARS[ask.model].name+' bought and sent to '+siteName(rows[0].plot));
    }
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
      if (modal.open) modal.close();
      tab = 'Build'; placing = v; selectedPlot = null;
      if (!$('plots').querySelector('.plot:not(.built):not([hidden])')) {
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
      const r = command({type:'assign',car:id,plot});
      if (!r) return;
      switchTab('Fleet');
      if (r.result) toast(name(car(id))+' · '+money(r.result)+' for the unfinished trip');
      return;
    }
    case 'hideCars': town.hideCars = !town.hideCars; save(); return render();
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
    case 'enter': racer=n; switchTab('Race'); return;
    case 'race': return runRace();
    case 'reset':
      town = freshTown(); cheers = []; unseen = 0; speed = 1; paused = false; $('speed').textContent = '1×'; updatePause();
      selectedCar = racer = null; paint = PAINTS[0]; save(); switchTab('Build'); camera(1,0,0,center); placing = 'factory'; render(); return;
  }
});
$('panel').onchange = e => { if (e.target.id === 'driver') { racer = Number(e.target.value); if (!e.target.matches(':focus-visible')) e.target.blur(); } };
// The click event lands after pointerup, so catch up one task later.
const catchUp = () => setTimeout(() => { if (stale) refresh(); });
const letGo = () => { held = false; catchUp(); };
addEventListener('pointerdown',() => { held = true; },true);
for (const type of ['pointerup','pointercancel','blur']) addEventListener(type,letGo);
$('panel').addEventListener('focusout',catchUp);
modal.addEventListener('cancel', e => { if (racing) e.preventDefault(); });
modal.addEventListener('close', () => { if (!modal.open) { selectedPlot = null; refocus(opener); if (stale) refresh(); view.draw(town); progress(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !modal.open) { placing = selectedPlot = null; render(); }
});
function updatePause() {
  sound.pause(paused || retired);
  $('pause').textContent = paused ? '▶' : 'Ⅱ';
  $('pause').title = paused ? 'Resume' : 'Pause';
  $('pause').setAttribute('aria-label',$('pause').title);
}
$('pause').onclick = () => { paused = !paused; updatePause(); toast(paused?'Simulation paused':'Simulation running'); };
$('speed').onclick = () => { speed = speed===4?1:speed*2; $('speed').textContent = speed+'×'; };
$('sound').onclick = () => {
  sound.toggle(); statsBar(); sound.play('assign');
};
for (const slider of $('volumes').querySelectorAll('input')) {
  slider.value = sound.volumes[slider.name];
  slider.oninput = () => sound.setVolume(slider.name,Number(slider.value));
  if (slider.name === 'sounds') slider.onchange = () => sound.play('assign'); // the other two are already playing
}
$('reset').onclick = () => popup('Start a new town?', '<p>This replaces your current town, cars and cash with eight empty plots and $2,000.</p><div class="actions">'+button('Keep playing','close')+button('Start over','reset','','danger')+'</div>');

function announce(news) {
  hear(news);
  for (const n of news) {
    if (n.type === 'order') toast('New order: '+cargoText(n.order)+' · +'+money(n.order.bonus));
    if (n.type === 'late') toast(orderTitle(n.order)+' ran out of time. '+(n.order.part?'Unfinished trips paid '+money(n.order.part)+'.':'Another one will come.'));
    if (n.type === 'wreck') toast('Barn find! A rusty '+CARS[n.wreck.model].name+' is waiting in Fleet');
    if (n.type === 'week') toast('Week '+town.week+': choose a boost');
    if (n.type === 'race') toast('Race day against '+teamName(town.season.round+1));
    if (!modal.open) sound.ring(NEWS[n.type]);
  }
}
function payout({lot,pay,order}) {
  if (order) toast(orderTitle(order)+' done! Bonus '+money(order.bonus)+(order.deal?' · Sponsor pays '+money(order.deal):'')+(order.part?' · Unfinished trips '+money(order.part):''));
  if (carsHidden(town)) return;
  const el = document.createElement('div'), {x,z} = plotAt(town,lot);
  el.spot = [x,z,18]; place(el,...el.spot);
  el.className = order ? 'float big' : 'float'; el.textContent = '+'+money(pay);
  $('map').append(el); setTimeout(()=>el.remove(),1600);
}
let last = performance.now(), savedAt = last;
function loop(now) {
  // The map is mostly static. Limit redraws while the train and cars are moving.
  if (now-last < 1000/32) { requestAnimationFrame(loop); return; }
  const dt = Math.max(0,Math.min(.25,(now-last)/1000))*speed; last = now;
  const working=town.cars.some(c=>c.route!=null);
  if (!paused && !racing && !retired && !document.hidden) {
    if (!modal.open) view.animate?.(dt);
    const {payouts,news} = tick(town,dt);
    if (payouts.length || news.length) {
      announce(news); payouts.forEach(payout);
      if (!modal.open) for (const {order} of payouts) sound.ring(order?.deal ? 'goal' : order ? 'order' : 'payout');
      refresh();
    }
    else if (!modal.open) {
      if (view.animate || working) view.draw(town);
      progress(); statsBar();
    }
    if (!modal.open) sound.orders(town);
    cheer();
    if (payouts.length || working && now-savedAt>2000) { save(); savedAt = now; }
  }
  requestAnimationFrame(loop);
}
// An older save may have a bus on cargo, which now pays it less. Say so once, with what to do.
if (town.busNews) {
  delete town.busNews; save();
  const terminal = !buildError(town,'bus');
  popup('Your buses can carry passengers now',`<p>Trucks earn most with cargo, and buses and limos with passengers. A bus on a cargo route now earns less than before. It keeps its route until you move it.</p>
    <p>For better pay, build a <b>Bus terminal</b> on any plot, then choose <b>Change route</b> on the bus.</p>
    <div class="actions">${button('Later','close')}${terminal?button('Build one · '+money(buildCost(town,'bus')),'choose','bus','primary'):''}</div>`);
}
window.addEventListener('pagehide',save);
window.addEventListener('storage',retire);
document.addEventListener('visibilitychange',() => { if (document.hidden) save(); last = performance.now(); });
if (view.rig) freeCamera();
else if (view.setCamera) {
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
function freeCamera() {
  const map=$('map'), rig=view.rig, points=new Map(), keys=new Set();
  const HUD='#camera,#land,#districts';
  const MOVES={KeyW:[0,1],KeyS:[0,-1],KeyA:[-1,0],KeyD:[1,0]}, TURNS={KeyQ:-1,KeyE:1};
  let moved=false, zoomLeft=0, zoomAt=[0,0], frame=0, last=0, pinch=1;
  const screen=(x,y) => {
    const r=map.getBoundingClientRect();
    return [(x-r.left)/r.width*2-1, 1-(y-r.top)/r.height*2];
  };
  // Inputs change the rig at once; the page is redrawn at most once per frame.
  const redraw=() => { frame ||= requestAnimationFrame(step); };
  function step(now) {
    const dt=last ? Math.min(.05,(now-last)/1000) : 1/60;
    frame=0;
    if (modal.open) keys.clear();
    for (const key of keys) {
      if (MOVES[key]) rig.move(town,...MOVES[key].map(v=>v*dt*.8));
      else rig.rotate(TURNS[key]*dt*1.8);
    }
    if (zoomLeft) { // eased, so notched wheels glide
      const part=Math.abs(zoomLeft)<.005 ? zoomLeft : zoomLeft*(1-Math.exp(-dt*18));
      zoomLeft-=part; rig.zoom(town,Math.exp(part),...zoomAt);
    }
    camera();
    last = keys.size || zoomLeft ? now : 0;
    if (last) redraw();
  }
  function zoomBy(amount,at=[0,0]) {
    zoomLeft=Math.max(-1.5,Math.min(1.5,zoomLeft+amount)); zoomAt=at; redraw();
  }
  $('map').classList.add('free');
  $('camera').hidden=false;
  $('zoomIn').onclick=()=>zoomBy(-.47);
  $('zoomOut').onclick=()=>zoomBy(.47);
  $('overview').onclick=()=>{ zoomLeft=0; camera(1,0,0,area); };
  map.addEventListener('wheel',e=>{
    e.preventDefault(); // no page scroll or browser zoom over the map
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?400:1);
    zoomBy(Math.max(-.3,Math.min(.3,delta*(e.ctrlKey?.01:.0018))),screen(e.clientX,e.clientY));
  },{passive:false});
  // Safari reports a trackpad pinch as gesture events. Touch screens are handled by the pointers below.
  map.addEventListener('gesturestart',e=>{e.preventDefault(); pinch=1;});
  map.addEventListener('gesturechange',e=>{
    e.preventDefault();
    if (points.size) return;
    rig.zoom(town,pinch/e.scale,...screen(e.clientX,e.clientY)); pinch=e.scale; redraw();
  });
  map.addEventListener('contextmenu',e=>e.preventDefault());
  map.addEventListener('pointerdown',e=>{
    if ((e.button!==0 && e.button!==2) || e.target.closest(HUD)) return;
    moved=points.size>0; // a second finger is never a click
    points.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button});
  });
  const pair=() => {
    const [a,b]=points.values();
    return { mid:screen((a.x+b.x)/2,(a.y+b.y)/2), gap:Math.hypot(b.x-a.x,b.y-a.y)||1, angle:Math.atan2(b.y-a.y,b.x-a.x) };
  };
  map.addEventListener('pointermove',e=>{
    const p=points.get(e.pointerId);
    if (!p) return;
    if (!e.buttons) return points.delete(e.pointerId);
    const dx=e.clientX-p.x, dy=e.clientY-p.y;
    if (!moved && Math.hypot(dx,dy)<5) return;
    moved=true; map.setPointerCapture(e.pointerId);
    const before=points.size===2 && pair(), from=screen(p.x,p.y);
    p.x=e.clientX; p.y=e.clientY;
    if (before) {
      const after=pair(), turn=after.angle-before.angle;
      rig.drag(town,before.mid,after.mid);
      rig.zoom(town,before.gap/after.gap,...after.mid);
      rig.rotate(Math.atan2(Math.sin(turn),Math.cos(turn)));
    } else if (points.size===1) {
      if (p.button===2) rig.rotate(-dx*.008,dy*.006);
      else rig.drag(town,from,screen(p.x,p.y));
    }
    redraw();
  });
  for (const type of ['pointerup','pointercancel']) addEventListener(type,e=>points.delete(e.pointerId));
  map.addEventListener('click',e=>{
    if (moved && e.detail && !e.target.closest(HUD)) e.stopPropagation();
    moved=false;
  },true);
  addEventListener('keydown',e=>{
    if (e.metaKey || e.ctrlKey || e.altKey) return keys.clear();
    if (!(e.code in MOVES || e.code in TURNS) || modal.open || e.target.closest?.('input,select,textarea,[contenteditable]')) return;
    e.preventDefault(); keys.add(e.code); redraw();
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',()=>{ keys.clear(); points.clear(); });
}
render(); camera(1,0,0,center); requestAnimationFrame(loop);
