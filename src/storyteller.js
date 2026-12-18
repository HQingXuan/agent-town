// Writes a Car Town day from the world's state, with no AI: storylets (small scenes with a condition and a weight).
// Used for every day the Claude Director hasn't written, so the town never runs out of story.
import { validate, rng, race, CHAOS } from './engine.js';
import { CARS } from './data/cars.js';
import { ECO } from './data/economy.js';
export { rng };

const S = (who, text) => ({ type: 'say', who, text });
const H = (head, sub) => ({ type: 'headline', head, sub });
const D = (who, to) => ({ type: 'drive', who, to });
const MOOD = (who, delta) => ({ type: 'mood', who, delta });
const REL = (a, b, delta) => ({ type: 'rel', a, b, delta });
const LOVE = (a, b, stage) => ({ type: 'romance', a, b, stage });
const RACE = (a, b) => ({ type: 'race', a, b });
const CHAOS_ = (name, target) => ({ type: 'chaos', name, ...(target ? { target } : {}) });

// ---------- story arcs (docs/story-bible.md) ----------
// Each arc is a list of chapters; at most one chapter of an arc plays per day. A chapter is a list of beats; a beat is a list of events.
export const ARCS = {
  'nitro-scandal': { start: 2, chapters: [
    [[D('pip', 'hall'), S('pip', 'Why does George\'s trunk hiss?'), H('WHAT IS IN THE MAYOR\'S TRUNK?', 'Sarah snapped a photo. It is blurry. It is hissing.')]],
    [[S('dex', 'I know nothing about any tank.'), S('pip', 'Jake. You are sweating oil.'), REL('pip', 'dex', -10), H('TUNER JAKE "KNOWS NOTHING"', 'Witnesses say his radiator boiled over.')]],
    [[S('gus', 'Nitro? In MY limo? Never.'), { type: 'rumor', about: 'gus', chain: ['pip', 'betty', 'rosa', 'mina'] }, MOOD('gus', -15), H('NITRO RUMOR REACHES EVERY GARAGE', 'Betty told everyone on her bus route.')]],
    [[S('dex', 'Fine! I built it! I\'m sorry!'), REL('gus', 'dex', -40), REL('mina', 'dex', 20), H('JAKE CONFESSES: "I BUILT THE NITRO"', 'George calls it "a performance enhancer for democracy".')], [RACE('gus', 'mina')]],
  ] },
  'pie-glory': { start: 2, chapters: [
    [[S('rosa', 'Starting today, I train to beat George.'), D('rosa', 'track'), H('PIE TRUCK SEEN DOING DONUTS', 'Rose: "They\'re pie-shaped. It counts."')]],
    [[S('rosa', 'I need a sponsor. Or a miracle.'), { type: 'sponsor', who: 'rosa', coins: 40, text: 'Rose\'s Diner pays you 40 coins for every race you win today. Win one for the pies!' }]],
    [[RACE('rosa', 'clawd'), S('rosa', 'PIE POWER!'), H('PIE TRUCK HITS THE STRIP', 'She smelled like cherries the whole way.')]],
    [[S('rosa', 'George. The strip. Now.'), S('gus', 'You can\'t be serious.'), RACE('rosa', 'gus'), H('ROSE VS GEORGE: THE PIE-NAL SHOWDOWN', 'Whatever happens, the diner is giving out free slices.')]],
  ] },
  'ghost-racer': { start: 3, chapters: [
    [[S('betty', 'Something zoomed past me at 3 AM. NO LIGHTS.'), H('GHOST RACER ON THE RIVER ROAD', 'Betty swears it was purple.')]],
    [[D('pip', 'track'), S('pip', 'Stakeout tonight. Bring snacks.'), S('mina', 'Ghosts? How spooky.'), H('PRESS STAKES OUT THE STRIP', 'Sarah fell asleep at 1 AM.')]],
    [[S('dex', 'Lisa. I saw you. Your lights were off.'), S('mina', 'Want to ride with me tonight?'), LOVE('dex', 'mina', 'date'), H('GHOST RACER UNMASKED: IT WAS LISA', 'Jake was in the passenger seat. Somehow.')]],
    [[LOVE('dex', 'mina', 'couple'), S('mina', 'Okay. You can turn MY lights on.'), H('JAKE AND LISA: TOWN\'S FASTEST COUPLE', 'Their first date was a 400-metre sprint.')]],
  ] },
  'vroom-ipo': { start: 3, chapters: [
    [[S('clawd', 'Vroom Inc. is going public!'), H('DELIVERY VAN PLANS IPO', 'Product: "vibes". Valuation: "huge".')]],
    [[D('clawd', 'junkyard'), S('clawd', 'Why am I at the junkyard again?!'), S('lou', 'Your autopilot likes it here.'), H('IPO VAN DRIVES ITSELF TO THE JUNKYARD. TWICE.', 'Investors are "monitoring the situation".')]],
    [[S('ada', 'Mike, your autopilot is the smartest car in town.'), LOVE('clawd', 'ada', 'crush'), H('SCIENTIST STUDIES MIKE\'S AUTOPILOT', 'Mike asks her to dinner. The autopilot books the table.')]],
    [[LOVE('clawd', 'ada', 'date'), S('clawd', 'IPO cancelled. I\'m in love.'), H('VROOM INC. GOES PUBLIC, THEN PRIVATE, THEN ON A DATE', 'Shareholders received pie.')]],
  ] },
  'edge-of-map': { start: 4, chapters: [
    [[D('ada', 'park'), S('ada', 'Tonight I drive to the edge of the map.'), H('SCIENTIST VOWS TO FIND THE EDGE', 'She packed snacks and a tape measure.')]],
    [[S('ada', '480 horsepower. Still not fast enough.'), { type: 'invent', who: 'ada', id: 'thunder-x', spec: 'Thunder X: class S supercar, 480 hp, grip 9, 1150 kg, shape super. Sold in the Showroom for 15,000 coins.' }, H('THE THUNDER X IS REAL', 'Dr. Emily\'s prototype goes on sale in the Showroom.')]],
    [[CHAOS_('ufo'), S('ada', 'I TOLD YOU. The sky is a texture!'), H('UFO SEEN OVER CAR TOWN', 'Dr. Emily: "That was a loading screen."')]],
    [[S('ada', 'The edge is just more road. I\'m strangely okay.'), MOOD('ada', 25), H('SCIENTIST RETURNS FROM EDGE OF MAP', '"It goes on forever. Bring a spare tire."')]],
  ] },
  'junkyard-legend': { start: 5, chapters: [
    [[S('lou', 'Something big is buried under the scrap.'), H('HEARSE DIGS ALL NIGHT AT THE JUNKYARD', 'Tom: "Rest in pieces? Not this one."')]],
    [[{ type: 'junk', model: 'crusher-4x4', cond: 20 }, S('lou', 'A Crusher 4x4! A legend!'), H('LEGENDARY MONSTER TRUCK FOUND IN SCRAP', 'Everyone in town wants it. Rescue costs 150 coins.')]],
    [[S('hank', 'Betty, ride with me to see the legend?'), LOVE('hank', 'betty', 'date'), S('betty', 'Next stop: romance.'), H('SEMI AND BUS SPOTTED PARKED TOGETHER', 'They took up the whole lot. Nobody minded.')]],
    [[LOVE('hank', 'betty', 'couple'), LOVE('hank', 'betty', 'wedding'), CHAOS_('party'), H('HANK AND BETTY GET MARRIED AT THE JUNKYARD', 'Tom did the ceremony. Honks were heard for miles.')]],
  ] },
};

// New cars and parts the town dreams up (each becomes a Codex task). Only on quiet days.
const INVENTIONS = [
  { id: 'hover-kit', by: 'dex', spec: 'Hover Kit: a part. Removes tires, adds +2 grip on wet roads. Costs 800 coins.', say: 'Who needs wheels?', head: 'TUNER BOLTS HOVER KIT TO A HATCHBACK', sub: 'It hovered for nine seconds. A record.' },
  { id: 'pie-launcher', by: 'rosa', spec: 'Pie Launcher: a roof part for vans. Cosmetic. Fires pies at the finish line.', say: 'Pies. At 90 miles an hour.', head: 'PIES RAIN ON THE DRAG STRIP', sub: 'Rose: "Celebratory pies. Mostly."' },
  { id: 'nano-kei', by: 'clawd', spec: 'Nano Kei: class C kei car, 60 hp, grip 5, 600 kg, shape kei. Costs 300 coins.', say: 'Smallest car ever. Big valuation.', head: 'MIKE UNVEILS A CAR THE SIZE OF A TOASTER', sub: 'It fits in Betty\'s glovebox.' },
  { id: 'double-decker', by: 'betty', spec: 'Double Decker: class B bus, 240 hp, grip 4, 5000 kg, shape bus. Costs 2600 coins.', say: 'Two floors of gossip!', head: 'BETTY WANTS A SECOND FLOOR', sub: 'Hank: "She\'s perfect as she is."' },
];

// ---------- helpers ----------
export function storyDay(world) {
  const r = rng(world.day * 7919 + 13), pick = a => a[Math.floor(r() * a.length)], chance = p => r() < p;
  const res = world.residents, ids = res.map(c => c.id), C = id => res.find(c => c.id === id);
  const evs = [], at = (lo, hi) => +(lo + r() * (hi - lo)).toFixed(3);
  const put = (e, lo, hi) => evs.push({ at: at(lo, hi), ...e });
  const beat = (list, lo, hi) => { const base = at(lo, hi); list.forEach((e, i) => evs.push({ at: +Math.min(1, base + i * 0.012).toFixed(3), ...e })); };
  const heads = () => evs.filter(e => e.type === 'headline').length;

  // Morning paper: what happened yesterday.
  const champ = world.champion && C(world.champion);
  const morning = (world.pending || []).find(p => p.chaos);
  if (morning) put(H(`TOWN STILL TALKING ABOUT THE ${morning.chaos.toUpperCase()}`, 'Insurance does not cover "the sky".'), 0.01, 0.03);
  else put(H(pick([`DAY ${world.day}: ENGINES WARM, TEMPERS HOT`, 'FRESH OIL, FRESH GRUDGES', 'TRAFFIC REPORT: DRAMA AHEAD']), world.champion === 'player' ? 'The new garage still runs the town. Everyone wants that crown.' : champ ? `${champ.name} still holds the Grand Prix crown.` : 'Who will rule the strip?'), 0.01, 0.04);

  // Ambient life: residents cruise around and talk.
  for (let i = 0; i < 12; i++) { const c = pick(res); put(D(c.id, pick(world.places.filter(p => p !== 'garage'))), 0.03, 0.95); }
  for (let i = 0; i < 8; i++) { const c = pick(res); put(S(c.id, pick(c.lines)), 0.05, 0.95); }

  // Arcs: up to two chapters a day.
  let arcsToday = 0;
  for (const [id, arc] of Object.entries(ARCS)) {
    const done = (world.arcs || {})[id] || 0;
    if (arcsToday >= 2 || done >= arc.chapters.length || world.day < arc.start) continue;
    arc.chapters[done].forEach((b, i) => beat(b, 0.12 + i * 0.3 + arcsToday * 0.15, 0.25 + i * 0.3 + arcsToday * 0.15));
    put({ type: 'chapter', arc: id, n: done + 1 }, 0.9, 0.95); arcsToday++;
  }

  // One or two NPC races at the strip.
  for (let i = 0, n = chance(0.5) ? 2 : 1; i < n; i++) {
    const a = pick(ids), b = pick(ids.filter(x => x !== a)), lo = 0.3 + i * 0.3;
    beat([S(a, pick([`${C(b).name}! The strip! Now!`, 'Loser buys the oil.', 'You\'re going down.'])), D(a, 'track'), D(b, 'track'), RACE(a, b)], lo, lo + 0.08);
    if (heads() < 6) put(H(`${C(a).name.toUpperCase()} CHALLENGES ${C(b).name.toUpperCase()}`, `${C(a).role.split('.')[0]} vs ${C(b).role.split('.')[0].toLowerCase()}. Sarah is taking bets.`), lo - 0.02, lo);
  }

  // Cards for the player: at most two, spaced apart.
  const cards = [];
  const best = [...world.garage].sort((x, y) => race(x, x, 1).a.time - race(y, y, 1).a.time)[0];
    // Challengers are close to your best car, so every challenge is winnable with good driving.
  const myT = best ? race(best, best, 1).a.time : 13, close = res.filter(c => Math.abs(race(c, c, 1).a.time - myT) / myT < 0.12);
  const rival = pick(close.length ? close : [...res].sort((x, y) => Math.abs(race(x, x, 1).a.time - myT) - Math.abs(race(y, y, 1).a.time - myT)).slice(0, 2));
  cards.push({ type: 'challenge', who: rival.id, stake: ECO.winPay(rival.tier) + world.day * 5, text: pick(['Your garage against my wheels. Unless you\'re scared.', 'Race me at the strip. Winner takes the pot.', 'I hear you\'re fast. I hear wrong.']) });
  if (world.player.rep >= 30 && !evs.some(e => e.type === 'sponsor') && chance(0.6)) { const s = pick(res); cards.push({ type: 'sponsor', who: s.id, coins: 20 + world.player.rep, text: `${s.name} will pay you a bonus for every race you win today.` }); }
  else if (best && world.garage.length >= 2 && chance(0.5)) { const o = pick(res); cards.push({ type: 'offer', who: o.id, price: Math.round(ECO.sell(best) * 1.5 + 200), text: `I'll buy your ${CARS[best.model].name}. Name your price. Actually, I named it.` }); }
  const isCard = e => ['sponsor', 'offer', 'challenge'].includes(e.type);
  for (const [c, slot] of cards.map((c, i) => [c, [0.18, 0.62][i]])) {
    const t = at(slot, slot + 0.1);
    if (evs.filter(isCard).length < 2 && !evs.some(e => isCard(e) && Math.abs(e.at - t) < 0.2)) evs.push({ at: t, ...c });
  }

  // Chaos: about every other day, never more than one.
  if (!evs.some(e => e.type === 'chaos') && world.day > 1 && chance(0.55)) {
    const name = pick(CHAOS.filter(c => c !== 'ufo')), victim = pick(res);
    const lines = {
      meteor: [`METEOR HITS ${victim.name.toUpperCase()}`, `${victim.name}: "My paint job!" Scientists: "That was a meteor."`],
      dinosaur: ['DINOSAUR CLOSES THE DRAG STRIP', 'It was just looking for a parking spot.'],
      tornado: ['TORNADO TEARS THROUGH THE JUNKYARD', 'A wreck flew all the way to your garage.'],
      frogs: ['IT IS RAINING FROGS', 'Every job pays double while it lasts.'],
      flood: ['RIVER FLOODS THE LOWER ROAD', 'Betty: "I am a boat now."'],
      party: ['TOWN-WIDE BLOCK PARTY', 'Hank honked the national anthem.'],
    }[name];
    put(CHAOS_(name, name === 'meteor' ? victim.id : undefined), 0.45, 0.7); put(H(...lines), 0.71, 0.75);
  }

  // Wrecks and breakdowns.
  if (chance(0.4)) { const m = pick(Object.keys(CARS).filter(k => k !== 'thunder-x')); put({ type: 'junk', model: m, cond: 10 + Math.floor(r() * 30) }, 0.1, 0.9); }
  const tired = res.filter(c => c.cond < 40);
  if (tired.length && chance(0.6)) { const c = pick(tired); beat([{ type: 'breakdown', who: c.id }, S(c.id, 'Not again! Somebody call Tom!')], 0.2, 0.8); }

  // Inventions on quiet days.
  const nextInv = INVENTIONS.find(i => !(world.inventions || []).includes(i.id));
  if (nextInv && world.day % 4 === 2 && !evs.some(e => e.type === 'invent')) beat([S(nextInv.by, nextInv.say), { type: 'invent', who: nextInv.by, id: nextInv.id, spec: nextInv.spec }, H(nextInv.head, nextInv.sub)], 0.5, 0.6);

  // Love and feuds outside the arcs.
  if (chance(0.5)) { const a = pick(res.filter(c => c.gender === 'm')), b = pick(res.filter(c => c.gender === 'f')); beat([S(a.id, `${b.name}, want to idle by the river?`), REL(a.id, b.id, 8), REL(b.id, a.id, chance(0.5) ? 8 : -8)], 0.6, 0.85); }
  if (chance(0.5)) { const a = pick(res), b = pick(res.filter(c => c !== a)); beat([S(a.id, `${b.name} cut me off at the gas station!`), REL(a.id, b.id, -10)], 0.15, 0.8); }

  // Grand Prix every third day: the eight best cars race at the end of the day.
  if (world.day % 3 === 0) {
    const field = [...res].sort((x, y) => (y.wins || 0) - (x.wins || 0) || y.tier - x.tier).slice(0, 8).map(c => c.id);
    put(H('GRAND PRIX TONIGHT!', 'Whoever wins runs the town. Founding rule, sorry.'), 0.8, 0.82);
    put({ type: 'grandprix', entrants: field }, 0.88, 0.9);
  }

  return validate(evs, world);
}
