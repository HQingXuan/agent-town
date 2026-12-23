// Everything that gives the player a new decision: orders, boosts, research, barn finds and the race season.
import { CARS } from './cars.js';
import { payload } from './economy.js';
import { stats } from '../race.js';

// mult: completion bonus per load, as a multiple of the destination's base pay.
export const ORDERS = {
  rush: { name: 'Rush order', needs: 'Any car', mult: 3, fits: () => true,
    goods: ['bento boxes', 'birthday cakes', 'fresh tuna', 'festival lanterns', 'warm melon bread', 'fireworks'] },
  heavy: { name: 'Heavy haul', needs: 'Pickup, van, bus or semi', mult: 4, fits: c => payload(c.model) >= 1.5,
    goods: ['grand pianos', 'giant daruma dolls', 'arcade machines', 'stone lions', 'hot tubs', 'bouncy castles'] },
  express: { name: 'Express run', needs: '120+ hp per tonne', mult: 5, fits: c => { const s = stats(c); return s.power / s.weight >= .12; },
    goods: ['melting ice cream', 'live lobsters', 'ticking cuckoo clocks', 'wedding rings', 'hot ramen'] },
  prestige: { name: 'Prestige job', needs: 'Class A or S, 60%+ condition', mult: 6, fits: c => 'AS'.includes(CARS[c.model].class) && c.cond >= 60,
    goods: ['championship trophies', 'golden maneki-neko', 'crown jewels', 'museum teapots'] },
};
export const ORDER_LIMIT = 3;

export const WEEK = 150; // simulated seconds between boosts
// Boosts stack up to max. Those without max are one-off gifts and never run out.
export const PERKS = {
  haulers: { name: 'Big rig week', text: 'Heavy vehicles deliver 25% faster', max: 3 },
  sprint: { name: 'Green wave', text: 'All deliveries are 10% faster', max: 3 },
  dock: { name: 'Extra dock', text: '+1 car at every business', max: 2 },
  tickets: { name: 'Golden tickets', text: 'Order bonuses pay 25% more', max: 3 },
  calm: { name: 'Patient customers', text: 'New orders last 20 seconds longer', max: 2 },
  local: { name: 'Sakura festival', text: 'Sakuragawa routes pay 15% more', max: 3 },
  remote: { name: 'Open horizons', text: 'Routes to other districts pay 20% more', max: 3 },
  parts: { name: 'Parts discount', text: 'Repairs and upgrades cost 20% less', max: 2 },
  crowd: { name: 'Home crowd', text: 'Your race cars gain 3% pace', max: 3 },
  cash: { name: 'Windfall', text: 'Three minutes of income right now, $500 or more' },
  lab: { name: 'Bright ideas', text: '+6 research points' },
  map: { name: 'Treasure map', text: 'Find an abandoned car right now' },
};

export const TECH = {
  routing: { name: 'Route planning', cost: 5, text: 'All deliveries are 10% faster' },
  nitro: { name: 'Nitro kits', cost: 8, text: 'Unlocks the nitro part for races' },
  radio: { name: 'Dispatch radio', cost: 10, text: 'Keep 4 orders open instead of 3' },
  rubber: { name: 'Tough rubber', cost: 12, text: 'Deliveries wear cars half as fast' },
  crew: { name: 'Pit crew', cost: 14, text: 'Cars under 50% are repaired at the usual price. Needs a maintenance shop' },
  detector: { name: 'Metal detector', cost: 16, text: 'Find abandoned cars twice as often' },
  aero: { name: 'Aero kits', cost: 20, text: 'Unlocks the aero part for races' },
  works: { name: 'Works team', cost: 30, text: 'Every part can reach level 8' },
};

export const RUST = '#96684a';
// Share of the car's value each restoration step costs, and what the wreck sells for before that step.
export const RESTORE = [
  { name: 'Rebuild engine', cost: .12, worth: .12 },
  { name: 'Repair bodywork', cost: .12, worth: .28 },
  { name: 'Paint and finish', cost: .08, worth: .45 },
];

// Weakest first. The player meets them in this order each season.
export const TEAMS = [
  { town: 'Pine Hollow', paint: '#ff9726' }, { town: 'Coral Bay', paint: '#19b59f' }, { town: 'Stone Creek', paint: '#8b98a8' },
  { town: 'Summit City', paint: '#9772fc' }, { town: 'Nova Heights', paint: '#1677df' },
];
export const ROUNDS = TEAMS.length, RACE_GAP = 60;
export const DIVISIONS = [
  { name: 'Rookie League', prize: 100, skill: .35, up: 0, models: ['rusty-pickup', 'tofu-van', 'maple-sedan', 'bento-box', 'mochi-mini'] },
  { name: 'City League', prize: 250, skill: .5, up: 0, models: ['pie-truck', 'canyon-hauler', 'boulder-suv', 'bumble-hatch', 'lantern-kei'] },
  { name: 'National League', prize: 600, skill: .6, up: 0, models: ['big-limo', 'crusher-4x4', 'stallion-v8', 'stallion-v8', 'comet-gt'] },
  { name: 'Masters', prize: 1200, skill: .7, up: 1, models: ['stallion-v8', 'comet-gt', 'moon-cruiser', 'silver-heron', 'thunder-x'] },
  { name: 'Legend Cup', prize: 2500, skill: .8, up: 2, models: ['silver-heron', 'silver-heron', 'thunder-x', 'thunder-x', 'ghost-racer'] },
];
export const SETUPS = {
  slicks: { name: 'Slicks', text: '+12% dry, −8% rain', dry: 1.12, wet: .92 },
  balanced: { name: 'All-round', text: '+3% always', dry: 1.03, wet: 1.03 },
  wets: { name: 'Rain tires', text: '+12% rain, −8% dry', dry: .92, wet: 1.12 },
};
export const SPONSORS = { // pay is a multiple of the division's race prize
  wins: { name: 'Redline Oil', text: 'Win 3 races this season', goal: 3, pay: 4 },
  orders: { name: 'Swift Parcel', text: 'Complete 5 orders this season', goal: 5, pay: 4 },
  rain: { name: 'Umbrella Tires', text: 'Win a race in the rain', goal: 1, pay: 3 },
};
