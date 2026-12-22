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
};
export const PAINTS = ['#ef4e42', '#3589f2', '#ffbd29', '#16bb90', '#915ae8', '#eff4fe', '#26344b'];
export const BOTS = {
  pine: { town: 'Pine Hollow', model: 'rusty-pickup', skill: .36, prize: 60, paint: '#ff9726' },
  coast: { town: 'Coral Bay', model: 'bumble-hatch', skill: .57, prize: 150, paint: '#19b59f' },
  peak: { town: 'Summit City', model: 'comet-gt', skill: .74, prize: 300, paint: '#9772fc' },
  nova: { town: 'Nova Heights', model: 'thunder-x', skill: .88, prize: 600, paint: '#1677df' },
};
export const repairCost = c => Math.ceil((100 - c.cond) * CLASSES[CARS[c.model].class]);
export const upgradeCost = (c, part) => Math.round(PARTS[part].cost * 1.8 ** (c.up[part] || 0));
export const sellPrice = c => Math.round(CARS[c.model].price * (.4 + .35 * c.cond / 100));
export const payload = model => {
  const shape = CARS[model].shape;
  if (shape === 'semi') return 2;
  if (['pickup', 'van', 'bus'].includes(shape)) return 1.5;
  if (['suv', 'monster'].includes(shape)) return 1.25;
  return 1;
};
