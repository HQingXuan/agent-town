// Race, season and sponsor money. The first league keeps its fixed prize; later leagues also follow the town's income.
import { DIVISIONS } from './data/goals.js';
import { income } from './progress.js'; // not engine.js: progress.js pays these prizes, and that circle would not load

// Prize for one win, as minutes of the town's regular income. A perfect season is worth 15 such prizes in five minutes.
const SHARE = [0, .035, .04, .045, .05];
// Two leading digits, so a prize reads as a prize and does not flicker.
export const prizeFor = (town, div = town.season.div) =>
  Math.max(DIVISIONS[div].prize, Number((income(town) * SHARE[div]).toPrecision(2)));
