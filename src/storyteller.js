// Writes a town day from the world's state, with no AI: storylets (small scenes with a condition and a weight).
// Used for every day the Claude Director hasn't written, so the town never runs out of story.
import { validate } from './engine.js';

// Small seeded RNG (mulberry32), so a day can be replayed.
export const rng = seed => () => {
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

const INVENTIONS = [
  { id: 'jetpack', by: 'dex', spec: 'A jetpack so Dex can skip the stairs and the meetings.', say: 'I invented a jetpack!', head: 'ENGINEER FLIES OVER TOWN', sub: 'Mayor demands a permit. Clawd claims he invented it.' },
  { id: 'pie-cannon', by: 'dex', spec: 'Fires pies at 90 mph. For celebrations. Mostly.', say: 'Behold: the pie cannon.', head: 'PIES RAIN ON AI TOWN', sub: 'Rosa: "Those were MY pies."' },
  { id: 'teleporter', by: 'ada', spec: 'Moves a person anywhere in town. Usually in one piece.', say: 'Teleporter test #1. Stand back.', head: 'SCIENTIST TELEPORTS, LANDS IN WRONG PLACE', sub: 'Ada: "Wrong for you, maybe."' },
  { id: 'weather-machine', by: 'ada', spec: 'Controls the weather. The rain button sticks.', say: 'I can control the weather now!', head: 'SCIENTIST CAUSES "SMALL" FLOOD', sub: 'The rain button is stuck. Ada calls it "data".' },
  { id: 'truth-serum', by: 'clawd', spec: 'A drink that makes you tell the truth. Clawd wants to sell it.', say: 'Truth serum! Who wants a sip?', head: 'TRUTH SERUM LAUNCH GOES VERY WRONG', sub: 'Clawd drank it first. Secrets were said.' },
  { id: 'statue', by: 'mayor', spec: 'A golden statue of the mayor on the City Hall lawn.', say: 'Build me a giant statue. Of me.', head: 'MAYOR UNVEILS STATUE OF SELF', sub: 'It is 40% larger than City Hall says it is.' },
];

// Each citizen has a few prayers; one is picked. grant is the power you unleash by saying yes.
const PRAYERS = {
  gus: c => [
    { text: `Keep me mayor. Smite ${c.enemy.name}.`, grant: 'lightning', target: c.enemy.work, no: 'Fine. I will rig it myself.' },
    { text: `Drop a meteor on ${c.enemy.name}'s place. Small one.`, grant: 'meteor', target: c.enemy.work, no: 'Worth a shot.' }],
  rosa: c => [
    { text: `Make ${c.enemy.name} pay. Please.`, grant: 'rumor', target: c.enemy.id, no: "Fine. I'll do it myself." },
    { text: `Turn ${c.enemy.name} into a zombie. Just for a bit.`, grant: 'zombies', target: c.enemy.id, no: 'Probably for the best.' }],
  ada: () => [
    { text: 'Show me the edge of the world.', grant: 'glitch', no: 'Silence. Typical simulation.' },
    { text: 'Prove dinosaurs are real. For science.', grant: 'dinosaur', no: 'Peer review rejected again.' }],
  pip: () => [
    { text: 'Give me a front-page story. Please.', grant: 'flood', no: 'Slow news day. Again.' },
    { text: 'Something nobody will believe. Frogs, maybe?', grant: 'frogs', no: 'I will just make one up.' },
    { text: 'A tornado. A small, photogenic one.', grant: 'tornado', no: 'Weather report it is.' }],
  clawd: () => [
    { text: 'Send investors. Any investors. Even aliens.', grant: 'aliens', no: 'Guess we pivot to bread.' },
    { text: 'We need a launch party. A HUGE one.', grant: 'party', no: 'Pizza in the break room, then.' }],
  dex: () => [
    { text: 'Please. No more meetings.', grant: 'lightning', target: 'inc', no: "Guess I'll join the 3pm sync." },
    { text: 'Destroy the office. Gently. With a meteor.', grant: 'meteor', target: 'inc', no: 'Back to standup.' }],
  lou: () => [
    { text: 'Lord, send me a sign. Any sign.', grant: 'stranger', no: 'Silence again…' },
    { text: 'Send a plague of frogs. Biblical style.', grant: 'frogs', no: 'Maybe next Sunday.' }],
  mina: c => [
    { text: `Expose ${c.enemy.name}. Everyone should know.`, grant: 'rumor', target: c.enemy.id, no: 'I have other ways.' },
    { text: 'Make tonight a legendary party.', grant: 'party', no: 'Two-for-one drinks it is.' }],
};

const RECAP = {
  flood: ['TOWN STILL DRYING OUT AFTER "ACT OF GOD"', 'Father Lou: "Told you. Repent."'],
  lightning: ['LIGHTNING VICTIMS DEMAND ANSWERS FROM ABOVE', 'Insurance does not cover "god".'],
  rumor: ['WHO STARTED THE RUMOR?', 'Pip denies everything, then prints it.'],
  swap: ['SWAPPED CITIZENS STILL CONFUSED', 'One of them keeps going to the wrong home.'],
  aliens: ['UFO SIGHTING CONFIRMED BY EVERYONE', 'Gus: "It was a weather balloon. With a face."'],
  stranger: ['WHO IS THE HOODED STRANGER?', 'He paid for pie in coins from 1802.'],
  glitch: ['SKY "FLICKERED", SAY WITNESSES', 'Dr. Ada: "Told you."'],
  meteor: ['TOWN COUNTS ITS NEW CRATERS', 'Gus proposes a crater tax.'],
  dinosaur: ['DINOSAUR SEEN LEAVING TOWN. WHERE DID IT GO?', 'Dr. Ada has questions. So many questions.'],
  tornado: ['TORNADO SURVIVORS WAKE UP IN WRONG HOUSES', 'Most say it was "kind of fun".'],
  frogs: ['FROG POPULATION NOW OUTNUMBERS CITIZENS', 'Rosa adds frog pie to the menu.'],
  party: ['TOWN HUNGOVER AFTER GOD\'S PARTY', 'Father Lou: "Best service ever."'],
  zombies: ['FORMER ZOMBIES FORM SUPPORT GROUP', 'Meetings at the bar. Brains optional.'],
  crown: ['NEW MAYOR APPOINTED BY THE SKY', 'Nobody voted. Nobody minds.'],
};

const INSULTS = ['You burned my bread!', 'Thief!', 'Liar!', 'Everyone knows what you did.', 'Stay out of my diner!', 'Your pies are store-bought.'];
const COMEBACKS = ['Prove it!', 'Says YOU?', 'At least I have friends.', 'Watch your back.', 'Pathetic.'];
const NICE = ['Pie later?', 'You are my favorite.', 'Best friends forever.', 'Thanks for yesterday.'];

export function storyDay(world, rand = rng(world.day * 7919 + 13)) {
  const pick = a => a[Math.floor(rand() * a.length)];
  const people = world.citizens;
  const C = id => people.find(c => c.id === id);
  const rel = (a, b) => (a.rel && a.rel[b.id]) || 0;
  const others = c => people.filter(o => o !== c);
  const enemyOf = c => others(c).reduce((a, o) => rel(c, o) < rel(c, a) ? o : a);
  const friendOf = c => others(c).reduce((a, o) => rel(c, o) > rel(c, a) ? o : a);
  const shuffled = a => a.map(x => [rand(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  const mayor = C(world.mayor) || people[0];
  const faith = world.faith ?? 50;
  const pending = world.pending || [];

  const out = [];
  let at = .03, prayers = 0, lastPrayer = -1, invented = false;
  const used = new Set();
  // A beat is a few events close together, then time moves on.
  const beat = (...evs) => {
    evs.flat().filter(Boolean).forEach((e, i) => out.push({ at: +Math.min(1, at + i * .006).toFixed(3), ...e }));
    at += .07 + rand() * .05;
  };
  const say = (c, text) => ({ type: 'say', who: c.id, text });
  const head = (h, sub) => ({ type: 'headline', head: h.slice(0, 140), sub: sub && sub.slice(0, 140) });

  // Morning paper: yesterday's god moves.
  const last = pending.filter(p => p.power).pop();
  if (last && RECAP[last.power]) beat(head(...RECAP[last.power]));
  else beat(head(pick(['A QUIET MORNING IN AI TOWN', 'NOTHING HAS GONE WRONG YET', 'TOWN WAKES UP NERVOUS']), `Day ${world.day}. Pip is ready for anything.`));

  // People react to how you treated their prayers.
  for (const p of pending.filter(p => p.prayer && C(p.who)).slice(-2)) {
    const c = C(p.who);
    beat(p.granted
      ? [say(c, pick(['My prayer was answered!', 'Someone IS listening!', 'Thank you, up there!'])), { type: 'mood', who: c.id, delta: 10 }]
      : [say(c, pick(['God ignored me.', 'Nobody is up there.', 'I prayed for nothing.'])), { type: 'mood', who: c.id, delta: -8 }]);
  }

  const election = world.day % 3 === 0;
  const storylets = [
    { id: 'feud', w: () => people.some(c => rel(c, enemyOf(c)) < -15) ? 3 : 0, run() {
      const a = shuffled(people).find(c => rel(c, enemyOf(c)) < -15), b = enemyOf(a);
      const where = pick(['diner', 'bar', 'market', 'park']);
      beat({ type: 'move', who: a.id, to: where }, { type: 'move', who: b.id, to: where });
      beat(say(a, pick(INSULTS)), say(b, pick(COMEBACKS)),
        { type: 'rel', a: a.id, b: b.id, delta: -10 }, { type: 'rel', a: b.id, b: a.id, delta: -10 },
        { type: 'mood', who: a.id, delta: -5 }, { type: 'mood', who: b.id, delta: -5 },
        rand() < .5 && head(`${a.name} AND ${b.name} FEUD AT THE ${where}`.toUpperCase(), 'Witnesses report "flour everywhere".'));
    } },
    { id: 'friends', w: () => 2, run() {
      const a = pick(people), b = friendOf(a);
      beat({ type: 'move', who: a.id, to: 'park' }, { type: 'move', who: b.id, to: 'park' }, say(a, pick(NICE)),
        { type: 'rel', a: a.id, b: b.id, delta: 8 }, { type: 'rel', a: b.id, b: a.id, delta: 6 }, { type: 'mood', who: a.id, delta: 5 });
    } },
    { id: 'rumor', w: () => 2, run() {
      const teller = pick(people), about = enemyOf(teller);
      const chain = shuffled(others(about).filter(c => c !== teller)).slice(0, 3);
      beat(say(teller, `Psst… want to hear about ${about.name}?`), { type: 'rumor', about: about.id, chain: [teller.id, ...chain.map(c => c.id)] },
        { type: 'rel', a: about.id, b: teller.id, delta: -15 });
    } },
    { id: 'prayer', w: () => prayers < 2 && at - lastPrayer > .2 && at < .85 ? 3 + people.filter(c => c.mood < 40).length : 0, run() {
      const c = people.filter(c => PRAYERS[c.id]).sort((a, b) => a.mood - b.mood + (rand() - .5) * 40)[0];
      const p = pick(PRAYERS[c.id]({ ...c, enemy: enemyOf(c) }));
      prayers++; lastPrayer = at;
      beat({ type: 'prayer', who: c.id, ...p });
    } },
    { id: 'invent', w: () => !invented && at < .8 && INVENTIONS.some(i => !world.inventions.includes(i.id)) ? 2 : 0, run() {
      const inv = INVENTIONS.find(i => !world.inventions.includes(i.id));
      const who = inv.by === 'mayor' ? mayor : C(inv.by) || pick(people);
      invented = true;
      beat(say(who, inv.say), { type: 'invent', who: who.id, id: inv.id, spec: inv.spec });
      beat(head(inv.head, inv.sub));
    } },
    { id: 'party', w: () => at > .6 ? 2 : 0, run() {
      const host = C('mina') || pick(people);
      const guests = shuffled(people).slice(0, 4);
      beat(say(host, 'PARTY AT THE GLITCH! Drinks on me!'), guests.map(c => ({ type: 'move', who: c.id, to: 'bar' })),
        guests.map(c => ({ type: 'mood', who: c.id, delta: 6 })), head('WILD NIGHT AT THE GLITCH', `${host.name} denies everything.`));
    } },
    { id: 'service', w: () => faith > 40 ? 2 : 1, run() {
      const lou = C('lou') || pick(people);
      beat(say(lou, faith > 60 ? 'The pews are FULL today!' : 'Anyone? Free pie at service.'),
        shuffled(people).slice(0, faith > 60 ? 6 : 2).map(c => ({ type: 'move', who: c.id, to: 'church' })),
        { type: 'faith', delta: faith > 60 ? 4 : 2, why: 'Sunday service' });
    } },
    { id: 'science', w: () => C('ada') ? 2 : 0, run() {
      const ada = C('ada');
      beat(say(ada, pick(['The sky has pixels. We are NOT real.', 'God is a rounding error.', 'I measured the sun. It is 4 pixels.'])),
        { type: 'power', name: 'glitch' }, { type: 'faith', delta: -4, why: 'Ada disproved god again' },
        head('SCIENTIST: "WE ARE NOT REAL"', 'Father Lou calls it heresy. Polls drop.'));
    } },
    { id: 'business', w: () => C('clawd') ? 1 : 0, run() {
      const clawd = C('clawd'), dex = C('dex');
      const [line, h, sub] = pick([
        ['Agents Inc. is going public!', 'AGENTS INC. IPO: SHARES WORTH 3 PIES', 'One customer. It is Clawd\'s mom.'],
        ['We are pivoting. To pie.', 'AGENTS INC. PIVOTS TO PIE', 'Rosa threatens to sue.'],
        ['Dex, the AI is now the CEO.', 'AI NAMED CEO OF AGENTS INC.', 'Clawd: "This was always the plan."'],
      ]);
      beat(say(clawd, line), dex && say(dex, pick(['No.', 'Who approved this?', 'I need a vacation.'])), dex && { type: 'mood', who: dex.id, delta: -6 }, head(h, sub));
    } },
    { id: 'breakdown', w: () => people.some(c => c.mood < 25) ? 3 : 0, run() {
      const c = people.filter(c => c.mood < 25)[0];
      beat({ type: 'move', who: c.id, to: 'market' }, say(c, pick(['I CAN\'T TAKE THIS TOWN ANYMORE', 'Why does everything happen to ME?!', 'I am moving to the river.'])),
        { type: 'mood', who: c.id, delta: 15 }, head(`${c.name.toUpperCase()} HAS PUBLIC MELTDOWN`, 'Pip got photos. Of course.'));
    } },
    { id: 'faithless', w: () => faith < 25 ? 30 : 0, run() {
      const lou = C('lou') || pick(people);
      beat(say(lou, faith < 10 ? 'I quit. The church is a bar now.' : 'Is anyone up there? Anyone?'),
        { type: 'mood', who: lou.id, delta: -10 },
        head(faith < 10 ? 'CHURCH CLOSES. PRIEST OPENS BAR' : 'POLL: MOST CITIZENS DOUBT GOD', 'Answer some prayers, maybe?'));
    } },
    { id: 'devout', w: () => faith > 75 && !world.inventions.includes('god-statue') ? 30 : 0, run() {
      const lou = C('lou') || pick(people);
      invented = true;
      beat(say(lou, 'We will build a statue. Of GOD.'), { type: 'invent', who: lou.id, id: 'god-statue', spec: 'A giant statue of the town\'s god in the park.' });
      beat(head('TOWN BUILDS GIANT STATUE OF GOD', 'Nobody agrees what god looks like. It has a top hat.'), { type: 'faith', delta: 5 });
    } },
  ];

  while (at < .92) {
    if (election && at > .5 && !used.has('election')) {
      used.add('election');
      const rival = people.filter(c => c !== mayor).sort((a, b) => rel(mayor, a) - rel(mayor, b))[0];
      beat(head('ELECTION NIGHT AT CITY HALL', `${mayor.name} vs. ${rival.name}. Dex built the voting machine.`),
        people.map(c => ({ type: 'move', who: c.id, to: 'hall' })), say(mayor, 'Four more years!'), say(rival, 'Time for change!'));
      let votes = 0;
      for (const v of others(mayor).filter(c => c !== rival)) votes += rel(v, rival) + rival.mood / 10 > rel(v, mayor) + mayor.mood / 10 ? 1 : -1;
      const [w, l] = votes > 0 ? [rival, mayor] : [mayor, rival];
      beat({ type: 'elect', who: w.id }, say(w, 'I WON!!'), say(l, 'RECOUNT! This is rigged!'),
        { type: 'mood', who: w.id, delta: 25 }, { type: 'mood', who: l.id, delta: -30 }, { type: 'rel', a: l.id, b: w.id, delta: -20 },
        head(w === mayor ? `${w.name.toUpperCase()} SURVIVES ELECTION` : `${w.name.toUpperCase()} WINS! ${l.name.toUpperCase()} DEMANDS RECOUNT`, 'Turnout: everyone. Trust: none.'));
      continue;
    }
    const open = storylets.filter(s => !used.has(s.id) || s.id === 'prayer').map(s => [s, s.w()]).filter(([, w]) => w > 0);
    if (!open.length) break;
    let r = rand() * open.reduce((n, [, w]) => n + w, 0);
    const [s] = open.find(([, w]) => (r -= w) < 0) || open[0];
    used.add(s.id);
    s.run();
  }
  return validate(out, world);
}
