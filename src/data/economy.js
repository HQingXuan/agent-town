import { CARS, CLASSES } from './cars.js';

export const BUILDINGS = {
  factory: { name: 'Car factory', cost: 600, color: '#4286e9', info: 'Buy cars and park your fleet' },
  depot: { name: 'Delivery depot', cost: 300, color: '#f89732', pay: 45, seconds: 12, job: 'Parcels' },
  shop: { name: 'Maintenance shop', cost: 450, color: '#ef5754', info: 'Repair and upgrade cars' },
  market: { name: 'Fresh market', cost: 750, color: '#13ac80', pay: 85, seconds: 15, job: 'Groceries' },
  freight: { name: 'Freight terminal', cost: 1500, color: '#8a6cdf', pay: 150, seconds: 18, job: 'Freight' },
  airport: { name: 'Air cargo hub', cost: 3500, color: '#229dbb', pay: 240, seconds: 20, job: 'Air cargo' },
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
export const payload = model => {
  const shape = CARS[model].shape;
  if (shape === 'semi') return 2;
  if (['pickup', 'van', 'bus'].includes(shape)) return 1.5;
  if (['suv', 'monster'].includes(shape)) return 1.25;
  return 1;
};
// Longer trips to other districts pay a premium per minute, set by each region.
export function routeTerms(site, region, level=1) {
  return {
    pay: region.pay * site.pay * (1 + .25 * (level - 1)),
    seconds: region.time * site.seconds,
  };
}
