// Markup for town goals, projects and fleet commands, in the style of the other panels. Returns HTML and never touches the page.
import { CHAPTERS } from './data/ladder.js';
import { BUILDINGS, PAINTS } from './data/economy.js';
import { CARS } from './data/cars.js';
import { reserve } from './engine.js';
import { carName, money } from './guide.js';
import { activeGoals, builtProjects, ladder, ladderDone, landmarks, openChapter, paints, progressOf, projectBoard, projectsOpen, rewardOf, titles, waiting } from './goals.js';
import { PROJECTS_FROM, SPECIAL_PAINTS, TITLES } from './data/ladder.js';
import { regionAt, regionById } from './regions.js';

export const esc = text => String(text).replace(/[&<>"']/g,c => `&#${c.charCodeAt(0)};`);
const button = (label,cmd,value='',style='',disabled=false) =>
  `<button data-cmd="${esc(cmd)}" data-value="${esc(value)}" class="${style}" ${disabled?'disabled':''}>${esc(label)}</button>`;
const bar = (part,whole,label) => `<div class="progress" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${whole}" aria-valuenow="${part}"><i style="width:${100*part/whole}%"></i></div>`;
const KINDS = { landmark: 'Landmark', paint: 'Special paint', title: 'Title', choice: 'New choice' };
const site = (town,i) => BUILDINGS[town.lots[i].type].name + ' · ' + (i+1) + (town.districts.length > 1 ? ' · ' + regionAt(town,i).name : '');
const count = (n,word) => n + ' ' + word + (n === 1 ? '' : 's');

export function rewardLine(goal) {
  const r = rewardOf(goal), dot = r.color ? `<i class="swatch" style="background:${r.color}"></i>` : '';
  return `<p class="reward"><b>${KINDS[r.kind]}: ${dot}${esc(r.name)}</b>${r.text ? '<br>' + esc(r.text) : ''}</p>`;
}
export function goalCard(town,goal) {
  const done = progressOf(town,goal);
  return `<div class="card goal"><div class="row"><small>${esc(CHAPTERS[goal.chapter])}</small><b>${done} / ${goal.need}</b></div>
    <h3>${esc(goal.name)}</h3><p>${esc(goal.text)}</p>${bar(done,goal.need,goal.name)}${rewardLine(goal)}
    <div class="actions">${button('Open ' + goal.tab,'tab',goal.tab)}${button('Swap','swapGoal',goal.id,'',!waiting(town).length)}</div></div>`;
}
export function projectCard(town,p) {
  const rest = p.cost - p.paid, spare = Math.max(0,town.cash - reserve(town)), part = Math.min(rest,Math.ceil(p.cost/4));
  return `<div class="card project"><div class="row"><small>${esc(regionById(p.region).name)}</small><b>Stage ${p.stage+1}</b></div>
    <h3>${esc(p.name)}</h3><p>${esc(p.next)}</p>` + (p.left > 0 ? `<p class="green">Under construction. Ready in ${Math.ceil(p.left)}s.</p></div>` :
    `${bar(p.paid,p.cost,p.name)}<p>${money(p.paid)} of ${money(p.cost)}</p>
    <div class="actions">${button('Add ' + money(part),'fund',p.id + '/' + part,'',spare < part)}${rest > part ? button('Pay all · ' + money(rest),'fund',p.id + '/' + rest,'primary',spare < rest) : ''}</div></div>`);
}
export function goalsPanel(town) {
  const active = activeGoals(town), all = ladder(), reached = all.filter(g => town.goals.done.includes(g.id));
  const board = projectBoard(town), marks = landmarks(town), names = titles(town), projects = builtProjects(town).filter(p => p.stage);
  return `<h2>Town goals</h2><p>${reached.length} of ${all.length} reached · ${ladderDone(town) ? 'Every chapter complete' : esc(CHAPTERS[openChapter(town)])}</p>` +
    (active.length ? '<p>Take your time. Goals never run out or fail, and a swapped goal comes back later.</p><div class="stack">' + active.map(g => goalCard(town,g)).join('') + '</div>' :
      '<div class="notice">You reached every town goal. Your projects keep the town growing.</div>') +
    (projectsOpen(town) ? `<h2 class="stackTop">Town projects</h2><p>Pay in parts if you like. Money you add stays with its project.</p><div class="stack">${board.map(p => projectCard(town,p)).join('')}</div>` :
      `<p class="stackTop">Town projects open after ${PROJECTS_FROM} goals.</p>`) +
    (names.length ? `<h2 class="stackTop">Town title</h2><div class="actions titles">${button('No title','title','',town.goals.title ? '' : 'blue')}${names.map(id =>
      button(TITLES[id].name,'title',id,town.goals.title === id ? 'blue' : '')).join('')}</div>` : '') +
    (marks.length || projects.length ? `<h2 class="stackTop">Around town</h2>` + marks.map(l => `<div class="line"><div><b>${esc(l.name)}</b><p>${esc(l.text)}</p></div></div>`).join('') +
      projects.map(p => `<div class="line"><div><b>${esc(p.name)}</b><p>${count(p.stage,'stage')} built${p.stage > p.stages.length ? ' · ' + esc(p.theme) + ' colors' : ''}</p></div></div>`).join('') : '');
}
// Every color the town owns, for one car or for a whole business: cmd 'repaint' or 'livery', id a car or a plot.
export function paintChoices(town,cmd,id) {
  const special = Object.values(SPECIAL_PAINTS), factory = ['Red','Blue','Yellow','Green','Purple','White','Black'];
  return `<div class="actions" role="group" aria-label="Paint">${paints(town).map(p => {
    const name = special.find(s => s.color === p)?.name ?? factory[PAINTS.indexOf(p)];
    return `<button aria-label="${esc(name)}" title="${esc(name)}" data-cmd="${esc(cmd)}" data-value="${esc(id + '/' + p)}" class="dot" style="background:${p}"></button>`;
  }).join('')}</div>`;
}
export const fleetCommands = () => `<div class="actions" role="group" aria-label="Fleet commands">${button('Fill free places','plan','fill')}${button('Repair all','plan','repair')}</div>`;

// The body of a preview window for a result of plan(). Its title is commandTitle.
export const commandTitle = ask => ({ fill: 'Fill free places', repair: 'Repair all', hire: 'Buy and assign' })[ask.type];
const SHOWN = 6; // the button stays in sight, however large the fleet
export function commandPreview(town,p) {
  if (!p.ok) return `<div class="notice">${esc(p.error)}</div>`;
  const n = p.rows.length, car = id => esc(carName(town.cars.find(c => c.id === id)));
  const rate = r => '+' + money(Math.round(r)) + '/min', total = p.rows.reduce((sum,r) => sum + (r.rate || 0),0);
  const { intro, row, go, rest } = {
    fill: () => ({ intro: `${count(n,'parked car')} will start work for about ${rate(total)}. This is free.`, go: 'Send ' + count(n,'car'), rest: p.left === 1 ? 'stays parked, because every place is taken' : 'stay parked, because every place is taken',
      row: r => [car(r.car),esc(site(town,r.plot)),rate(r.rate)] }),
    repair: () => ({ intro: `${count(n,'car')} will be repaired to 100% for ${money(p.cost)}. Working cars keep their routes.`, go: 'Repair · ' + money(p.cost), rest: 'must wait until there is more cash',
      row: r => [car(r.car),Math.ceil(town.cars.find(c => c.id === r.car).cond) + '% condition',money(r.price)] }),
    hire: () => ({ intro: 'The new car goes straight to work.', go: 'Buy and assign · ' + money(p.cost), rest: '',
      row: r => [esc(CARS[r.model].name),esc(site(town,r.plot)),rate(r.rate)] }),
  }[p.ask.type]();
  return `<p>${intro}</p>${p.left ? `<p>${count(p.left,'more car')} ${rest}.</p>` : ''}<div>${p.rows.slice(0,SHOWN).map(r => { const [a,b,c] = row(r);
    return `<div class="line"><div><b>${a}</b><p>${b}</p></div><span class="price">${c}</span></div>`; }).join('')}</div>${n > SHOWN ? `<p>And ${count(n - SHOWN,'more car')}.</p>` : ''}
    <div class="actions">${button('Cancel','close')}${button(go,'confirmPlan','','primary')}</div>`;
}

// One message for the toast. An older town may reach many goals at once.
export function goalNews(news) {
  const goals = news.filter(n => n.type === 'goal').map(n => n.goal), projects = news.filter(n => n.type === 'project').map(n => n.project);
  if (goals.length > 2) return `${goals.length} town goals reached! See what you earned in Goals`;
  return [...goals.map(g => `Goal reached: ${g.name}. ${KINDS[rewardOf(g).kind]}: ${rewardOf(g).name}`),...projects.map(p => `${p.name}: stage ${p.stage} is finished`)].join(' · ');
}
// For the end of guide.js nextStep, when nothing else needs attention.
export function goalStep(town) {
  const g = activeGoals(town)[0];
  if (g) return ['Goals',g.name,g.text,'See goals','tab','Goals'];
  return projectBoard(town).length ? ['Goals','Pick a town project','Turn spare cash into something the whole town can see.','See projects','tab','Goals'] : null;
}
