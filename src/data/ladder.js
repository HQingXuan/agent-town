// Town goals, their rewards and the town projects that follow. A goal is reached once count(town) gets to need.
// No goal may depend on winning: Legend Cup rivals keep improving, so races count season points (3 for a win, 1 for a finish).
// Goals and rewards are saved by id, so an id must never change.
import { CARS } from './cars.js';
import { BUILDINGS } from './economy.js';
import { ORDERS, PERKS, SETUPS, SPONSORS, TECH } from './goals.js';
import { regular } from '../engine.js';
import { regionAt, regions } from '../regions.js';

const shape = c => CARS[c.model].shape;
const distinct = list => new Set(list).size;
const sum = list => list.reduce((a,b) => a + b,0);
const most = list => Math.max(0,...list);
const barn = Object.keys(CARS).filter(id => CARS[id].barn);
// Cars at a business, also while they are away on an order.
const staff = (town,{ type, region } = {}) => town.cars.filter(c => {
  const i = regular(c);
  return i != null && (!type || town.lots[i].type === type) && (!region || regionAt(town,i).id === region);
});
const sites = (town,region) => town.lots.flatMap((l,i) => l && BUILDINGS[l.type].pay && regionAt(town,i).id === region ? [i] : []);
const points = (town,shapes) => sum(Object.entries(town.goals.points).filter(([id]) => shapes.includes(CARS[id].shape)).map(([,n]) => n));
const orders = (town,kind) => town.goals.orders[kind] || 0;
const lasting = Object.keys(PERKS).filter(id => PERKS[id].max);
const people = ['concert','school','flight','wedding'];

export const CHAPTERS = ['Open for business','Making a name','Clever work','Seven neighborhoods','Legends'];

// reward: { landmark }, { paint }, { title } or { choice }, each naming an entry in the tables below.
export const GOALS = [
  { id: 'first-shift', chapter: 0, name: 'Two trades', need: 2, tab: 'Build', reward: { landmark: 'flower-beds' },
    text: 'Put cars to work at two kinds of business, so the town never depends on one trade.',
    count: t => distinct(staff(t).map(c => t.lots[regular(c)].type)) },
  { id: 'good-as-new', chapter: 0, name: 'Good as new', need: 1, tab: 'Fleet', reward: { choice: 'booth' },
    text: 'Repair a car at your maintenance shop, because a fresh car finishes its trips sooner.',
    count: t => t.goals.repairs + t.tech.includes('crew') }, // a pit crew has done it for the player
  { id: 'right-on-time', chapter: 0, name: 'Right on time', need: 3, tab: 'Orders', reward: { paint: 'melon' },
    text: 'Finish three orders of any kind, so people learn they can count on you.',
    count: t => sum(Object.values(t.goals.orders)) },
  { id: 'at-the-strip', chapter: 0, name: 'Regulars at the strip', need: 3, tab: 'Race', reward: { landmark: 'start-gate' },
    text: 'Finish three races, win or lose, to put the town on the racing map.',
    count: t => t.starts },
  { id: 'new-colors', chapter: 0, name: 'A splash of color', need: 4, tab: 'Fleet', reward: { landmark: 'mural' },
    text: 'Own cars in four colors, so the avenue looks lively and you can tell them apart.',
    count: t => distinct(t.cars.map(c => c.paint)) },

  { id: 'good-neighbors', chapter: 1, name: 'Good neighbors', need: 3, tab: 'Build', reward: { landmark: 'signpost' },
    text: 'Run three businesses in one district outside Sakuragawa, so its street comes to life.',
    count: t => most(t.districts.slice(1).map(id => sites(t,id).length)) },
  { id: 'rust-to-road', chapter: 1, name: 'From rust to road', need: 1, tab: 'Fleet', reward: { paint: 'copper' },
    text: 'Restore a barn find, because an old car deserves another drive.',
    count: t => t.goals.restored.length },
  { id: 'heavy-hands', chapter: 1, name: 'Mind the lions', need: 3, tab: 'Orders', reward: { landmark: 'stone-lions' },
    text: 'Finish three heavy hauls. One load of stone lions was made for your own avenue.',
    count: t => orders(t,'heavy') },
  { id: 'still-hot', chapter: 1, name: 'Still ticking', need: 3, tab: 'Orders', reward: { landmark: 'cuckoo-clock' },
    text: 'Finish three express runs, so the clockmaker trusts you with something big.',
    count: t => orders(t,'express') },
  { id: 'rain-dance', chapter: 1, name: 'Rain dance', need: 5, tab: 'Race', reward: { paint: 'rain' },
    text: 'Score five points in rainy races. A win scores 3 and a finish 1, and grip pays off in the wet.',
    count: t => t.goals.rain },
  { id: 'team-colors', chapter: 1, name: 'Team colors', need: 3, tab: 'Fleet', reward: { choice: 'livery' },
    text: 'Give three cars of one color to the same business, so everyone knows who is coming.',
    count: t => most(t.lots.map((_,i) => {
      const paints = t.cars.filter(c => regular(c) === i).map(c => c.paint);
      return most(paints.map(p => paints.filter(q => q === p).length));
    })) },

  { id: 'right-tool', chapter: 2, name: 'The right tool', need: 3, tab: 'Fleet', reward: { landmark: 'weighbridge' },
    text: 'Work a pickup at a depot, a van at a market and a semi at a freight terminal, each where it fits best.',
    count: t => [['depot','pickup'],['market','van'],['freight','semi']].filter(([type,s]) => staff(t,{ type }).some(c => shape(c) === s)).length },
  { id: 'gold-service', chapter: 2, name: 'Gold service', need: 3, tab: 'Orders', reward: { landmark: 'golden-cat' },
    text: 'Finish three prestige jobs. A grateful collector has a lucky cat to spare.',
    count: t => orders(t,'prestige') },
  { id: 'wrong-tool', chapter: 2, name: 'The wrong tool', need: 6, tab: 'Race', reward: { title: 'crowd' },
    text: 'Score six points racing a van, bus, limo or semi, because the crowd loves an underdog.',
    count: t => points(t,['van','bus','limo','semi']) },
  { id: 'tire-test', chapter: 2, name: 'Tire test', need: 2 * Object.keys(SETUPS).length, tab: 'Race', reward: { title: 'weather' },
    text: 'Finish a dry race and a rainy one on each kind of tires, so you can feel what they do.',
    count: t => t.goals.tires.length },
  { id: 'fine-tuned', chapter: 2, name: 'Finely tuned', need: 4, tab: 'Fleet', reward: { landmark: 'giant-spanner' },
    text: 'Bring the engine, turbo, tires and lightweight kit of one car to level 5, to see what your shop can do.',
    count: t => most(t.cars.map(c => ['engine','turbo','tires','weight'].filter(p => c.up[p] >= 5).length)) },
  { id: 'bright-minds', chapter: 2, name: 'Bright minds', need: Object.keys(TECH).length, tab: 'Race', reward: { choice: 'council' },
    text: 'Finish every research project, so the town council starts listening to your ideas.',
    count: t => t.tech.length },
  { id: 'first-fares', chapter: 2, name: 'Room for everyone', need: 3, tab: 'Fleet', reward: { landmark: 'taxi-lantern' }, when: () => !!BUILDINGS.taxi,
    text: 'Work a kei car, a hatchback and a sedan at taxi stands, so every passenger finds a ride that fits.',
    count: t => distinct(staff(t,{ type: 'taxi' }).map(shape).filter(s => ['kei','hatch','sedan'].includes(s))) },
  { id: 'bus-lines', chapter: 2, name: 'Joined up', need: 2, tab: 'Fleet', reward: { landmark: 'route-map' }, when: () => !!BUILDINGS.bus,
    text: 'Run buses from terminals in two districts, so neighbors can visit each other.',
    count: t => distinct(staff(t,{ type: 'bus' }).filter(c => shape(c) === 'bus').map(c => regionAt(t,regular(c)).id)) },
  { id: 'grand-arrival', chapter: 2, name: 'Grand arrival', need: 3, tab: 'Fleet', reward: { landmark: 'hotel-fountain' }, when: () => !!BUILDINGS.hotel,
    text: 'Work a limo and two kinds of sports car at grand hotels, so guests arrive in style.',
    count: t => {
      const kinds = new Set(staff(t,{ type: 'hotel' }).map(shape));
      return kinds.has('limo') + Math.min(2,['coupe','muscle','super'].filter(s => kinds.has(s)).length);
    } },

  { id: 'maple-street', chapter: 3, name: 'A street with everything', need: 4, tab: 'Build', reward: { landmark: 'maple-lanterns' },
    text: 'Run four kinds of business in Momiji Heights, so the hillside never needs to go downtown.',
    count: t => distinct(sites(t,'heights').map(i => t.lots[i].type)) },
  { id: 'harbor-muscle', chapter: 3, name: 'Harbor muscle', need: 8, tab: 'Fleet', reward: { landmark: 'harbor-light' },
    text: 'Keep eight pickups, vans or semis at work in Aoba Port, so no ship waits for its cargo.',
    count: t => staff(t,{ region: 'port' }).filter(c => ['pickup','van','semi'].includes(shape(c))).length },
  { id: 'field-fresh', chapter: 3, name: 'Fresh from the field', need: 3, tab: 'Build', reward: { landmark: 'straw-bull' },
    text: 'Run three fresh markets in Inaho Valley with a van at each, so the harvest is sold the day it is picked.',
    count: t => distinct(staff(t,{ type: 'market', region: 'valley' }).filter(c => shape(c) === 'van').map(regular)) },
  { id: 'neon-nights', chapter: 3, name: 'Neon nights', need: 3, tab: 'Fleet', reward: { landmark: 'neon-car' },
    text: 'Work a coupe, a muscle car and a supercar in Akari Bay, to give the neon something to shine on.',
    count: t => distinct(staff(t,{ region: 'bay' }).map(shape).filter(s => ['coupe','muscle','super'].includes(s))) },
  { id: 'snow-grip', chapter: 3, name: 'Ready for snow', need: 6, tab: 'Fleet', reward: { landmark: 'snow-lanterns' },
    text: 'Work six cars with 8 or more grip in Yukimori Onsen, so the mountain road feels safe. Tires add grip.',
    count: t => staff(t,{ region: 'onsen' }).filter(c => CARS[c.model].grip + (c.up.tires || 0) >= 8).length },
  { id: 'island-parade', chapter: 3, name: 'Island parade', need: 6, tab: 'Fleet', reward: { landmark: 'shell-stage' },
    text: 'Work cars in six colors on Nagisa Island, so every day by the beach looks like a parade.',
    count: t => distinct(staff(t,{ region: 'island' }).map(c => c.paint)) },

  { id: 'grand-tour', chapter: 4, name: 'The grand tour', need: regions.length, tab: 'Fleet', reward: { landmark: 'compass' },
    text: 'Let one car finish a trip in all seven districts, so it knows every street in town.',
    count: t => most(Object.values(t.goals.tour).map(list => list.length)) },
  { id: 'barn-family', chapter: 4, name: 'The whole family', need: barn.length, tab: 'Fleet', reward: { landmark: 'barn-hall' },
    text: 'Restore every model of barn find, to bring the lost cars back together.',
    count: t => barn.filter(id => t.goals.restored.includes(id)).length },
  { id: 'legend-nights', chapter: 4, name: 'Legend nights', need: 120, tab: 'Race', reward: { landmark: 'trophy-fountain' },
    text: 'Score 120 points in the Legend Cup, so the town is remembered there. A win scores 3 and a finish 1.',
    count: t => t.goals.legend },
  { id: 'open-garage', chapter: 4, name: 'Everyone gets a turn', need: Object.keys(CARS).length, tab: 'Race', reward: { landmark: 'motor-museum' },
    text: 'Take every model there is to the strip, because each of them deserves a race day.',
    count: t => Object.keys(t.goals.points).filter(id => CARS[id]).length },
  { id: 'three-logos', chapter: 4, name: 'Room for every logo', need: Object.keys(SPONSORS).length, tab: 'Race', reward: { paint: 'sunset' },
    text: 'Race a full season for each of the three sponsors, so all of them get their day on your doors.',
    count: t => t.goals.sponsors.length },
  { id: 'seven-doorbells', chapter: 4, name: 'Seven doorbells', need: regions.length, tab: 'Orders', reward: { title: 'doorbell' },
    text: 'Finish an order in every one of the seven districts, so the whole town knows your cars.',
    count: t => t.goals.doors.length },
  { id: 'every-boost', chapter: 4, name: 'Good at everything', need: lasting.length, tab: 'Fleet', reward: { paint: 'pearl' },
    text: 'Choose every lasting weekly boost at least once, so no part of the town is left out.',
    count: t => lasting.filter(id => t.perks[id]).length },
  { id: 'every-ride', chapter: 4, name: 'A ride for every day', need: people.length, tab: 'Orders', reward: { title: 'everyone' }, when: () => people.every(k => ORDERS[k]),
    text: 'Finish a concert crowd, a school trip, an airport run and a wedding party, so nobody misses a big day.',
    count: t => people.filter(k => orders(t,k)).length },
];

// Where each landmark suits the town. It is only drawn while its district is owned, which the goal already ensures.
export const LANDMARKS = {
  'flower-beds': { name: 'Avenue flower beds', region: 'center', text: 'Long beds of tulips and lavender along both sides of the avenue.' },
  'start-gate': { name: 'Starting gate', region: 'center', text: 'A checkered arch with five starting lights at the end of the avenue.' },
  mural: { name: 'Painted wall', region: 'center', text: 'A long wall where cars in every color chase each other past the hills.' },
  signpost: { name: 'Crossroads signpost', region: 'center', text: 'A tall wooden signpost with a painted arrow for each district.' },
  'stone-lions': { name: 'Stone lions', region: 'center', text: 'Two mossy guardian lions that sit on either side of the avenue.' },
  'cuckoo-clock': { name: 'Cuckoo clock tower', region: 'center', text: 'A carved clock tower where a little wooden car rolls out on the hour.' },
  weighbridge: { name: 'Old weighbridge', region: 'center', text: 'A brass dial and a steel plate, with a tiny hut beside them.' },
  'golden-cat': { name: 'Golden lucky cat', region: 'center', text: 'A huge golden maneki-neko that waves one slow paw at the traffic.' },
  'giant-spanner': { name: 'The giant spanner', region: 'center', text: 'A steel spanner as tall as a shop, planted upright in a round flower bed.' },
  'taxi-lantern': { name: 'Taxi lantern', region: 'center', text: 'A glowing roof-light lantern on a pole above the taxi rank.' },
  'route-map': { name: 'Big route map', region: 'center', text: 'A town map on a stand, with a colored light for every bus line.' },
  'hotel-fountain': { name: 'Arrival fountain', region: 'center', text: 'A round fountain with a ring of low lights for cars to circle.' },
  'maple-lanterns': { name: 'Maple lantern steps', region: 'heights', text: 'Stone steps lined with red paper lanterns under the maples.' },
  'harbor-light': { name: 'Harbor light', region: 'port', text: 'A striped lighthouse at the end of the breakwater with a turning beam.' },
  'straw-bull': { name: 'Giant straw bull', region: 'valley', text: 'A bull woven from rice straw, twice the height of a van.' },
  'neon-car': { name: 'Neon car', region: 'bay', text: 'A rooftop sign of a sports car whose neon wheels seem to spin.' },
  'snow-lanterns': { name: 'Snow lantern garden', region: 'onsen', text: 'Rows of small snow domes, each with a warm light inside.' },
  'shell-stage': { name: 'Seashell bandstand', region: 'island', text: 'A white stage by the beach under a roof shaped like a scallop shell.' },
  compass: { name: 'Grand tour compass', region: 'center', text: 'A bronze compass set into the ground, its seven points marked with district crests.' },
  'barn-hall': { name: 'Barn find hall', region: 'center', text: 'A restored red barn, doors open, with old number plates on the walls.' },
  'motor-museum': { name: 'Motor museum', region: 'center', text: 'A glass hall where one car turns slowly on a round platform.' },
  'trophy-fountain': { name: 'Trophy fountain', region: 'center', text: 'Water spilling over the rim of a giant silver cup.' },
};
export const SPECIAL_PAINTS = {
  melon: { name: 'Melon soda', color: '#6fd98c' }, copper: { name: 'Old copper', color: '#b86a43' }, rain: { name: 'Rain glass', color: '#8ccfe6' },
  sunset: { name: 'Festival sunset', color: '#ff8657' }, pearl: { name: 'Showroom pearl', color: '#f3dfe8' },
};
export const TITLES = {
  crowd: { name: 'Crowd Favorite', text: 'For racing what nobody else would race' },
  weather: { name: 'Rain or Shine', text: 'For knowing every tire in every weather' },
  doorbell: { name: 'Seven Doorbells', text: 'For an order in every district' },
  everyone: { name: 'Everyone’s Ride', text: 'For never missing a big day' },
  legend: { name: 'Legend of Sakuragawa', text: 'For reaching every town goal' },
};
export const CHOICES = {
  booth: { name: 'Paint booth', text: 'Repaint any car for free. Choose Manage on the car.' },
  livery: { name: 'Team livery', text: 'Repaint every car of one business at once. Click the business on the map.' },
  council: { name: 'Town council', text: 'Choose from three weekly boosts instead of two.' },
};

// Town projects use up late money. Each is built in three stages, then can be done again in the next set of colors.
export const PROJECTS_FROM = 18; // goals reached before the first project
export const THEMES = ['Cherry blossom','Sea breeze','Maple','First snow'];
export const PROJECTS = [
  { id: 'park', name: 'Riverside park', region: 'center', stages: ['Paths and a pond','A tea pavilion','A hundred cherry trees'] },
  { id: 'square', name: 'Festival square', region: 'center', stages: ['A paved square','Rows of food stalls','A drum tower with streamers'] },
  { id: 'balloon', name: 'Balloon field', region: 'center', stages: ['A mooring field','A striped balloon','Three balloons over the town'] },
  { id: 'cable', name: 'Maple cable car', region: 'heights', stages: ['A valley station','Cabins on the line','A lookout at the top'] },
  { id: 'ferry', name: 'Harbor sailing club', region: 'port', stages: ['A wooden jetty','A fleet of sailboats','A tall ship'] },
  { id: 'flowers', name: 'Flower fields', region: 'valley', stages: ['The first rows','A windmill garden','A picture made of flowers'] },
  { id: 'lights', name: 'Bay light show', region: 'bay', stages: ['Colored bridge lights','Laser beams','Fountains that dance'] },
  { id: 'ice', name: 'Ice garden', region: 'onsen', stages: ['A frozen pond','An ice bridge','A castle of ice'] },
  { id: 'lagoon', name: 'Coral lagoon', region: 'island', stages: ['A clear lagoon','Palm islands','A glass-bottom pier'] },
];
