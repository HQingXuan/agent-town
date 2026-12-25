import { CARS, CLASSES } from './cars.js';

export const BUILDINGS = {
  factory: { name: 'Car factory', cost: 600, color: '#4286e9', info: 'Buy cars and park your fleet' },
  depot: { name: 'Delivery depot', cost: 300, color: '#f89732', pay: 45, seconds: 12, job: 'Parcels', work: 'cargo' },
  shop: { name: 'Maintenance shop', cost: 450, color: '#ef5754', info: 'Repair and upgrade cars' },
  market: { name: 'Fresh market', cost: 750, color: '#13ac80', pay: 85, seconds: 15, job: 'Groceries', work: 'cargo' },
  freight: { name: 'Freight terminal', cost: 1500, color: '#8a6cdf', pay: 150, seconds: 18, job: 'Freight', work: 'cargo' },
  airport: { name: 'Air cargo hub', cost: 3500, color: '#229dbb', pay: 240, seconds: 20, job: 'Air cargo', work: 'cargo' },
  // Places for passengers. Cars whose shape is in suits earn 25% more there.
  taxi: { name: 'Taxi stand', cost: 350, color: '#f5c542', pay: 40, seconds: 10, job: 'Taxi rides', work: 'people', suits: ['kei', 'hatch', 'sedan'], best: 'small cars' },
  bus: { name: 'Bus terminal', cost: 1500, color: '#e86f9a', pay: 130, seconds: 16, job: 'Bus lines', work: 'people', suits: ['bus'], best: 'buses' },
  hotel: { name: 'Grand hotel', cost: 3800, color: '#7a3b5e', pay: 240, seconds: 20, job: 'Hotel guests', work: 'people', suits: ['limo', 'coupe', 'muscle', 'super'], best: 'limos and sports cars' },
};
export const PARTS = {
  engine: { label: 'Engine', cost: 150, effect: '+8% base power' },
  turbo: { label: 'Turbo', cost: 250, effect: '+12% base power' },
  tires: { label: 'Tires', cost: 100, effect: '+1 grip' },
  weight: { label: 'Lightweight kit', cost: 120, effect: '−4% base weight' },
  nitro: { label: 'Nitro', cost: 400, effect: '+5% race pace', tech: 'nitro' },
  aero: { label: 'Aero', cost: 600, effect: '+6% race pace', tech: 'aero' },
};
export const PAINTS = ['#ef4e42', '#3589f2', '#ffbd29', '#16bb90', '#915ae8', '#eff4fe', '#26344b'];
export const repairCost = c => Math.ceil((100 - c.cond) * CLASSES[CARS[c.model].class]);
export const upgradeCost = (c, part) => Math.round(PARTS[part].cost * 1.8 ** (c.up[part] || 0));
export const sellPrice = c => Math.round(CARS[c.model].price * (.4 + .35 * c.cond / 100) * (c.vintage ? 1.3 : 1));
export const WORK = { cargo: 'Cargo', people: 'Passengers' };
// Pay for each kind of work, as a multiple of the place's base pay, and the passengers on one trip.
const truck = { cargo: 1.5, people: .5, seats: 2 }, small = { cargo: 1, people: 1.3, seats: 4 }, sports = { cargo: 1, people: 1.3, seats: 2 };
const FITS = {
  semi: { ...truck, cargo: 2 }, pickup: truck, van: truck, monster: truck, suv: { ...truck, cargo: 1.4, seats: 4 },
  kei: small, hatch: small, sedan: small, coupe: sports, muscle: sports, super: sports,
  bus: { cargo: .75, people: 1.5, seats: 24 }, limo: { cargo: 1, people: 1.6, seats: 6 },
};
export const fit = model => FITS[CARS[model].shape];
export const suits = (model, type) => !!BUILDINGS[type].suits?.includes(CARS[model].shape);
export const payload = (model, type) => fit(model)[BUILDINGS[type].work] * (suits(model, type) ? 1.25 : 1);
export const big = model => Math.max(fit(model).cargo, fit(model).people) >= 1.5;
// Longer trips to other districts pay a premium per minute, set by each region.
export function routeTerms(site, region, level=1) {
  return {
    pay: region.pay * site.pay * (1 + .25 * (level - 1)),
    seconds: region.time * site.seconds,
  };
}
