// Every economy number in one place (docs/car-town-plan.md section 5).
import { CARS, CLASSES } from './cars.js';

export const ECO = {
  fuelMax: 10, refillSec: 8, fill: 30, tow: 40, rescue: 150, paint: 50, losePay: 10, gpPrize: 500,
  startSlots: 4, maxSlots: 8, slotCost: slots => 500 * slots,
  jobPay: tier => 20 * tier, jobXp: tier => 5 * tier, jobSec: tier => 3 + 2 * tier, jobWear: 6,
  winPay: tier => 50 + 30 * tier,
  repair: car => Math.ceil(2 * (100 - car.cond) * CLASSES[CARS[car.model].class]),
  upBase: { engine: 150, turbo: 250, tires: 100, weight: 120 }, upMax: 5,
  upCost: (part, level) => Math.round(ECO.upBase[part] * 1.8 ** level),
  sell: car => Math.round(CARS[car.model].price * (0.4 + 0.6 * car.cond / 100)),
  xpNeed: level => Math.round(100 * level ** 1.5),
};
