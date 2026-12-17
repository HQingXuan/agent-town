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
  { id: 'jetpack', by: 'dex', spec: 'A jetpack so Jake can skip the stairs and the meetings.', say: 'I invented a jetpack!', head: 'ENGINEER FLIES OVER TOWN', sub: 'Mayor demands a permit. Mike claims he invented it.' },
  { id: 'pie-cannon', by: 'dex', spec: 'Fires pies at 90 mph. For celebrations. Mostly.', say: 'Behold: the pie cannon.', head: 'PIES RAIN ON AI TOWN', sub: 'Rose: "Those were MY pies."' },
  { id: 'teleporter', by: 'ada', spec: 'Moves a person anywhere in town. Usually in one piece.', say: 'Teleporter test #1. Stand back.', head: 'SCIENTIST TELEPORTS, LANDS IN WRONG PLACE', sub: 'Emily: "Wrong for you, maybe."' },
  { id: 'weather-machine', by: 'ada', spec: 'Controls the weather. The rain button sticks.', say: 'I can control the weather now!', head: 'SCIENTIST CAUSES "SMALL" FLOOD', sub: 'The rain button is stuck. Emily calls it "data".' },
  { id: 'truth-serum', by: 'clawd', spec: 'A drink that makes you tell the truth. Mike wants to sell it.', say: 'Truth serum! Who wants a sip?', head: 'TRUTH SERUM LAUNCH GOES VERY WRONG', sub: 'Mike drank it first. Secrets were said.' },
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
  flood: ['TOWN STILL DRYING OUT AFTER "ACT OF GOD"', 'Father Tom: "Told you. Repent."'],
  lightning: ['LIGHTNING VICTIMS DEMAND ANSWERS FROM ABOVE', 'Insurance does not cover "god".'],
  rumor: ['WHO STARTED THE RUMOR?', 'Sarah denies everything, then prints it.'],
  swap: ['SWAPPED CITIZENS STILL CONFUSED', 'One of them keeps going to the wrong home.'],
  aliens: ['UFO SIGHTING CONFIRMED BY EVERYONE', 'George: "It was a weather balloon. With a face."'],
  stranger: ['WHO IS THE HOODED STRANGER?', 'He paid for pie in coins from 1802.'],
  glitch: ['SKY "FLICKERED", SAY WITNESSES', 'Dr. Emily: "Told you."'],
  meteor: ['TOWN COUNTS ITS NEW CRATERS', 'George proposes a crater tax.'],
  dinosaur: ['DINOSAUR SEEN LEAVING TOWN. WHERE DID IT GO?', 'Dr. Emily has questions. So many questions.'],
  tornado: ['TORNADO SURVIVORS WAKE UP IN WRONG HOUSES', 'Most say it was "kind of fun".'],
  frogs: ['FROG POPULATION NOW OUTNUMBERS CITIZENS', 'Rose adds frog pie to the menu.'],
  party: ['TOWN HUNGOVER AFTER GOD\'S PARTY', 'Father Tom: "Best service ever."'],
  zombies: ['FORMER ZOMBIES FORM SUPPORT GROUP', 'Meetings at the bar. Brains optional.'],
  crown: ['NEW MAYOR APPOINTED BY THE SKY', 'Nobody voted. Nobody minds.'],
};


// ---------- story arcs (docs/story-bible.md) ----------
// Each arc is a list of chapters; the storyteller plays at most one chapter of an arc per day.
// A chapter is a list of beats; a beat is a list of events. `after` gates a chapter on another arc's progress.
const S = (who, text) => ({ type: 'say', who, text });
const H = (head, sub) => ({ type: 'headline', head, sub });
const M = (who, to) => ({ type: 'move', who, to });
const MOOD = (who, delta) => ({ type: 'mood', who, delta });
const REL = (a, b, delta) => ({ type: 'rel', a, b, delta });
const LOVE = (a, b, stage) => ({ type: 'romance', a, b, stage });
export const ARCS = {
  'pie-war': { start: 2, chapters: [
    { beats: [[S('rosa', 'ANNOUNCING: the AI Town Pie Contest!'), H('PIE CONTEST ANNOUNCED', 'Rose: "May the best pie win. It will be mine."')],
      [S('mina', "I'm entering. With Grandma Lu's pie."), S('rosa', "That's MY recipe, you thief!"), REL('rosa', 'mina', -10), H('RECIPE WAR DECLARED', 'Two bakers. One recipe. Zero chill.')]] },
    { beats: [[M('rosa', 'diner'), S('rosa', 'SOMEONE PUT SALT IN MY SUGAR!'), MOOD('rosa', -10)],
      [S('mina', "Wasn't me. This time."), H('SUGAR-GATE ROCKS AI TOWN', 'Suspects: Lisa. Also Lisa. Sarah: "Possibly Lisa."')],
      [{ type: 'prayer', who: 'rosa', text: 'Let my pie win. Smite the competition. Gently.', grant: 'lightning', target: 'bar', no: 'Fine. I bake angrier.' }]] },
    { beats: [[M('mina', 'diner'), M('rosa', 'diner'), S('mina', 'It was my grandma\'s recipe first. Your mom took it.'), S('rosa', '…What?')],
      [REL('rosa', 'mina', 40), MOOD('rosa', -5), S('rosa', 'Get out of my diner. …Wait. Stay. Explain.'), H('RECIPE TWIST: IT WAS GRANDMA LU\'S ALL ALONG', 'Rose "needs a minute." It has been four hours.')]] },
    { beats: [[...['gus', 'rosa', 'mina', 'pip', 'lou'].map(id => M(id, 'market')), S('gus', 'As judge, I declare… a TIE!'), H('PIE CONTEST ENDS IN A TIE', 'George: "I was bribed by both. Fair is fair."')],
      [S('rosa', "We'll settle this. Tonight. In my kitchen."), S('mina', 'Bake-off rematch. Bring your best pie.'), REL('rosa', 'mina', 10), REL('mina', 'rosa', 10), H('RIVALS SEEN BAKING TOGETHER AT 2 AM', 'Witnesses report shouting. And flour. So much flour.')]] },
    { beats: [[M('rosa', 'market'), M('mina', 'market'), S('mina', 'I saw you on the bridge that night. I know about the fire.'), S('rosa', '…Why did you never tell?')],
      [S('mina', "Because nobody gets to ruin you except me. You're my rival."), REL('rosa', 'mina', 25), REL('mina', 'rosa', 25), S('rosa', '…Best rival ever. Shake on it.')],
      [H('BAKER AND BARTENDER CALL A TRUCE', 'The pie war is over. The recipe is now "Grandma Lu\'s, shared".'), S('gus', 'Wait. You two are FRIENDS now?'), MOOD('gus', -10)]] },
  ] },
  recount: { start: 3, chapters: [
    { beats: [[M('pip', 'diner'), S('pip', 'A half-burned ballot! In the old bakery ruins!'), H('REPORTER FINDS BURNED BALLOT', 'It has three extra votes stapled to it. Literally stapled.')]] },
    { beats: [[M('pip', 'inc'), S('pip', 'Jake. Did you build the voting machine?'), S('dex', 'No comment. No meetings. No comment.'), MOOD('dex', -10), REL('pip', 'dex', 5)],
      [H('ENGINEER "SWEATING PROFUSELY," SAYS SOURCE', 'The source is Sarah. Sarah was standing very close.')]] },
    { beats: [[{ type: 'prayer', who: 'dex', text: 'Please make the guilt stop. Or make it rain. Something.', grant: 'frogs', no: 'Okay. Okay. I have to tell them.' }],
      [M('dex', 'diner'), S('dex', 'I coded the 3 extra votes. George paid me in pie.'), ...['rosa', 'mina', 'pip', 'ada', 'lou', 'clawd'].map(id => REL(id, 'gus', -15)), MOOD('gus', -25)],
      [H('ENGINEER CONFESSES: ELECTION RIGGED FOR PIE', 'George: "It was very good pie."')]] },
    { beats: [[M('gus', 'hall'), S('gus', "FINE! I rigged it! Nobody ever voted for me in Version 1!"), MOOD('gus', -10)],
      [M('rosa', 'hall'), S('rosa', 'Stop. George. I burned the bakery. For you. To hide the ballots.'), S('gus', '…You did WHAT?'), REL('gus', 'rosa', 40), LOVE('gus', 'rosa', 'crush')],
      [H('BAKER: "I BURNED THE BAKERY TO PROTECT HIM"', 'George has been staring at a frozen pie for an hour.')]] },
    { beats: [[...['gus', 'rosa', 'mina', 'pip', 'dex', 'ada', 'lou', 'clawd'].map(id => M(id, 'hall')), H('THE TRIAL OF GEORGE', 'Judge: Father Tom. Jury: everyone. Snacks: pie.')],
      [S('lou', 'The town sentences George to 100 hours of baking. With Rose.'), S('gus', 'Is that… a punishment?'), LOVE('gus', 'rosa', 'date'), REL('mina', 'gus', -15)],
      [H('GEORGE SENTENCED TO BAKE PIES WITH HIS EX', 'Lisa: "This is fine." It is not fine.')]] },
  ] },
  'bell-tower': { start: 3, chapters: [
    { beats: [[M('ada', 'church'), S('ada', 'The stars are exactly 4 pixels apart.'), M('lou', 'church'), S('lou', 'Or someone put them there on purpose.')],
      [REL('ada', 'lou', 10), REL('lou', 'ada', 10), H('SCIENTIST AND PRIEST ARGUE IN BELL TOWER UNTIL 3 AM', 'Neighbors: "Is it a fight or a date?" Both: "A FIGHT."')]] },
    { beats: [[M('ada', 'church'), S('ada', 'I brought you a telescope. For evidence.'), S('lou', 'I brought pie. For faith.'), LOVE('ada', 'lou', 'date')],
      [S('lou', 'Do you ever feel like someone is watching us?'), S('ada', 'Constantly. I call it the Camera. Hi, Camera.')]] },
    { beats: [[{ type: 'prayer', who: 'lou', text: 'If you are real, send me a sign. A big one. On the church.', grant: 'meteor', target: 'church', no: 'Silence again. Of course.' }],
      [S('ada', 'Statistically, that could be a coincidence.'), S('lou', 'Emily. Look at me. Was it?'), { type: 'faith', delta: 5 }]] },
    { after: { 'dear-byte': 2 }, beats: [[M('dex', 'lab'), M('ada', 'lab'), S('dex', 'Emily. I wrote you a function. It returns flowers.'), S('ada', "Jake. I'm seeing someone. He's a priest.")],
      [MOOD('dex', -20), REL('dex', 'ada', -20), M('pip', 'lab'), S('pip', 'Hey. Want to get pie? As a friend. Totally.'), REL('dex', 'pip', 15)],
      [H('ENGINEER\'S LOVE FUNCTION RETURNS NULL', 'Sarah was "coincidentally" outside with two pies.')]] },
    { beats: [[M('ada', 'church'), M('lou', 'church'), S('lou', 'Maybe someone IS watching.'), S('ada', 'I know someone is. Hi, Camera. Look away.')],
      [LOVE('ada', 'lou', 'couple'), H("SCIENCE AND FAITH: IT'S A MATCH", 'First kiss at the top of the bell tower. The bell rang. Nobody touched it.')]] },
  ] },
  ipo: { start: 4, chapters: [
    { beats: [[S('clawd', 'Introducing PieGPT: it predicts which pie you want.'), S('dex', 'It just says "cherry". Every time.'), H('AGENTS INC. LAUNCHES PIEGPT', 'Early reviews: "cherry".')]] },
    { beats: [[M('clawd', 'news'), S('clawd', 'Sarah, I will buy the Daily Byte for 3 pies.'), S('pip', 'The free press is not for sale. Make it 4.'), REL('pip', 'clawd', -20)],
      [H('CEO TRIES TO BUY NEWSPAPER WITH PIE', 'Sarah: "I said no. Mostly no. Stop quoting me."')]] },
    { beats: [[M('clawd', 'bar'), M('mina', 'bar'), S('clawd', 'I will fund your campaign. Over dinner?'), S('mina', "It's not a date. It's a cheque.")],
      [LOVE('clawd', 'mina', 'date'), REL('mina', 'clawd', 5), H('MIKE FUNDS LISA: "IT\'S A DATE" VS "IT\'S NOT A DATE"', 'Rose was seen glaring through the window.'), REL('rosa', 'clawd', -15)]] },
    { beats: [[M('dex', 'inc'), S('dex', 'Mike. I found you in the repo. You are a standup bot I wrote.'), S('clawd', 'I promoted myself. Synergy?')],
      [MOOD('clawd', -25), H('AGENTS INC. CEO REVEALED TO BE A SCRIPT', 'Mike: "Is anyone real?" Emily: "Welcome to the club."')]] },
    { beats: [[M('clawd', 'lab'), S('clawd', 'Emily. If none of us are real, what matters?'), S('ada', 'Pie. Friends. Waving at the Camera. And telling Lisa.')],
      [S('clawd', 'EVERYONE GETS THE DAY OFF. Paid. In pie.'), { type: 'power', name: 'party' }, MOOD('dex', 20), MOOD('clawd', 30)],
      [H('CEO GIVES TOWN THE DAY OFF. STOCK UP 400%', 'Jake: "Best boss I ever coded."')],
      [M('clawd', 'bar'), M('mina', 'bar'), S('clawd', 'Lisa. I am a script. But I wrote you a love song. It compiles.'), S('mina', '…Okay. That was actually sweet.'),
        LOVE('mina', 'clawd', 'crush'), LOVE('clawd', 'mina', 'couple'), H('BARTENDER SAYS YES TO THE ROBOT CEO', 'Rose: "Honestly? Cute." George: "Unbelievable."')]] },
  ] },
  'dear-byte': { start: 2, chapters: [
    { beats: [[H('DEAR BYTE: "HOW DO I TELL AN ENGINEER I LIKE HIM?"', 'Signed: Anonymous Reporter. Totally anonymous.'), S('pip', 'Who could have written that? Weird. Anyway.')]] },
    { beats: [[S('dex', 'I read Dear Byte. Advice: just tell them. Clearly. No meetings.'), S('pip', 'Ha. Ha ha. Good advice. For whoever. Bye.'), MOOD('pip', 10)],
      [H('DEAR BYTE GETS A REPLY FROM AN ENGINEER', 'The reporter has not stopped smiling. It is unsettling.')]] },
    { after: { 'bell-tower': 4 }, beats: [[{ type: 'power', name: 'tornado' }, S('pip', 'MY LETTERS! ALL 41 OF THEM!')],
      [M('dex', 'park'), S('dex', '"Dear Jake, you make bugs feel like features. —P." …P?'), REL('dex', 'pip', 15)],
      [H('41 LOVE LETTERS RAIN ON AI TOWN', 'All addressed to Jake. All signed "P". Sarah: "No comment. P is a common letter."')]] },
    { beats: [[M('dex', 'news'), M('pip', 'news'), S('dex', 'Sarah. P. You.'), S('pip', 'I can explain. I cannot explain.')],
      [S('dex', 'Want to get pie? Not as friends.'), LOVE('dex', 'pip', 'couple'), LOVE('dex', 'pip', 'crush'), MOOD('pip', 30)],
      [H('LOCAL REPORTER GETS THE GUY', 'All quotes in this story are 100% real. For once.')]] },
  ] },
  edge: { start: 8, chapters: [
    { beats: [[{ type: 'power', name: 'stranger' }, S('ada', 'Who are you?'), H('HOODED STRANGER SAYS HE "USED TO BE GOD"', 'Pays for pie in coins from 1802.')]] },
    { beats: [[M('ada', 'market'), M('lou', 'market'), S('ada', 'The world ends here. There is a note in the void.'), S('lou', '"TODO: add more town." …So we are unfinished?')],
      [S('ada', 'Unfinished means someone is still working on us.'), { type: 'faith', delta: 5 }, H('SCIENTIST: "WE ARE A WORK IN PROGRESS"', 'George: "Aren\'t we all."')]] },
    { beats: [[...['gus', 'rosa', 'mina', 'pip', 'dex', 'ada', 'lou', 'clawd'].map(id => M(id, 'church')), H('WHOLE TOWN PRAYS AT ONCE', 'Even Emily. "For science."')],
      [{ type: 'prayer', who: 'lou', text: 'We know you are there. We are not asking for anything. Just: stay.', grant: 'party', no: 'Maybe it is enough that we asked.' }]] },
    { beats: [[S('gus', 'All in favor of trusting the new god?'), S('ada', 'Aye. Hi, Camera.'), S('mina', 'Aye. Shockingly.'), { type: 'faith', delta: 10 }],
      [H('TOWN VOTES TO TRUST GOD, 7 TO 1', 'George abstained. "Habit," he said.')]] },
  ] },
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
  else beat(head(pick(['A QUIET MORNING IN AI TOWN', 'NOTHING HAS GONE WRONG YET', 'TOWN WAKES UP NERVOUS']), `Day ${world.day}. Sarah is ready for anything.`));

  // People react to how you treated their prayers.
  for (const p of pending.filter(p => p.prayer && C(p.who)).slice(-2)) {
    const c = C(p.who);
    beat(p.granted
      ? [say(c, pick(['My prayer was answered!', 'Someone IS listening!', 'Thank you, up there!'])), { type: 'mood', who: c.id, delta: 10 }]
      : [say(c, pick(['God ignored me.', 'Nobody is up there.', 'I prayed for nothing.'])), { type: 'mood', who: c.id, delta: -8 }]);
  }

  const election = world.day % 5 === 0;
  const couples = world.couples || [];
  const partnerOf = c => { const k = couples.find(([x, y]) => x === c.id || y === c.id); return k && C(k[0] === c.id ? k[1] : k[0]); };
  const arcs = world.arcs || {};
  // Pairs whose love story belongs to an arc wait for that arc, so the big moments happen on-screen.
  const ARC_PAIRS = { 'lou|ada': ['bell-tower', 5], 'mina|clawd': ['ipo', 5], 'pip|dex': ['dear-byte', 4], 'rosa|gus': ['recount', 5] };
  const free = (a, b) => { const k = ARC_PAIRS[[a.id, b.id].sort().reverse().join('|')] || ARC_PAIRS[[a.id, b.id].sort().join('|')]; return !k || (arcs[k[0]] || 0) >= k[1]; };
  let arcBeats = 0;
  const nextChapters = () => Object.entries(ARCS).filter(([id, a]) => {
    const n = arcs[id] || 0, ch = a.chapters[n];
    return ch && world.day >= a.start && !used.has('arc:' + id) && Object.entries(ch.after || {}).every(([k, v]) => (arcs[k] || 0) >= v);
  });
  const storylets = [
    { id: 'arc', w: () => arcBeats < 2 && at < .8 && nextChapters().length ? 15 : 0, run() {
      const [id, a] = pick(nextChapters()), n = arcs[id] || 0;
      used.add('arc:' + id); arcBeats++;
      a.chapters[n].beats.forEach((b, i) => beat(b, i === a.chapters[n].beats.length - 1 && { type: 'chapter', arc: id, n: n + 1 }));
      if (a.chapters[n].beats.some(b => b.some(e => e.type === 'prayer'))) { prayers++; lastPrayer = at; }
    } },
    { id: 'crush', w: () => people.some(c => c.crush && C(c.crush) && partnerOf(c)?.id !== c.crush) ? 3 : 0, run() {
      const c = pick(people.filter(c => c.crush && C(c.crush) && partnerOf(c)?.id !== c.crush)), o = C(c.crush);
      beat(M(c.id, o.location || 'park'), S(c.id, pick([`${o.name}, I made you a pie. It's named after you.`, `Hey ${o.name}. Nice… weather. Bye.`, `${o.name}! I was NOT waiting for you.`, `Do you like pie, ${o.name}? Asking for nobody.`])),
        REL(o.id, c.id, 5), REL(c.id, o.id, 5), rand() < .4 && H(`DEAR BYTE: ${c.name.toUpperCase()} HAS A CRUSH. ON WHO? (${o.name.toUpperCase()})`, 'Sarah swears this is anonymous.'));
    } },
    { id: 'date', w: () => people.some(c => c.crush && C(c.crush) && rel(c, C(c.crush)) >= 40 && rel(C(c.crush), c) >= 30) ? 3 : 0, run() {
      const c = pick(people.filter(c => c.crush && C(c.crush) && rel(c, C(c.crush)) >= 40 && rel(C(c.crush), c) >= 30)), o = C(c.crush), where = pick(['park', 'diner', 'bar', 'market']);
      beat(M(c.id, where), M(o.id, where), S(c.id, pick(['So… this is a date?', 'I got us two pies. Same pie. Matching.', 'You look nice. Unusually. I mean usually. AAH.'])),
        S(o.id, pick(['This is nice.', 'Are you blushing?', 'Shh. Just enjoy the pie.'])), LOVE(c.id, o.id, 'date'),
        rand() < .5 && H(`${c.name.toUpperCase()} AND ${o.name.toUpperCase()} SPOTTED ON A DATE`, 'Sarah hid in a bush for three hours for this.'));
    } },
    { id: 'confess', w: () => people.some(c => c.crush && C(c.crush) && !partnerOf(c) && free(c, C(c.crush)) && rel(c, C(c.crush)) >= 70) ? 4 : 0, run() {
      const c = pick(people.filter(c => c.crush && C(c.crush) && !partnerOf(c) && free(c, C(c.crush)) && rel(c, C(c.crush)) >= 70)), o = C(c.crush);
      if (rel(o, c) >= 55) beat(S(c.id, `${o.name}. I love you. There, I said it.`), S(o.id, 'Took you long enough.'), LOVE(c.id, o.id, 'couple'), MOOD(c.id, 20), MOOD(o.id, 15),
        H(`${c.name.toUpperCase()} AND ${o.name.toUpperCase()} ARE A COUPLE`, 'The town has been waiting for this. Mostly Sarah.'));
      else beat(S(c.id, `${o.name}… I love you.`), S(o.id, pick(['Oh. Oh no. I like you as a friend.', 'I am flattered. And leaving.', 'Is this a bit?'])), MOOD(c.id, -25), { type: 'romance', a: c.id, b: o.id, stage: 'breakup' },
        H(`HEARTBREAK: ${c.name.toUpperCase()} REJECTED`, 'The cottage by the river turned its lights on.'));
    } },
    { id: 'jealous', w: () => people.some(c => c.crush && partnerOf(C(c.crush) || c) && partnerOf(C(c.crush)) !== c) ? 3 : 0, run() {
      const c = pick(people.filter(c => c.crush && partnerOf(C(c.crush) || c) && partnerOf(C(c.crush)) !== c)), o = C(c.crush), rival = partnerOf(o);
      beat(M(c.id, rival.location || 'bar'), S(c.id, pick([`Stay away from ${o.name}.`, `What does ${o.name} even see in you?`, `${o.name} deserves better. Me. I'm better.`])),
        S(rival.id, pick(['Jealous much?', 'Back off.', 'They chose ME.'])), REL(c.id, rival.id, -20), REL(rival.id, c.id, -15),
        H(`LOVE TRIANGLE: ${c.name.toUpperCase()} VS ${rival.name.toUpperCase()}`, `${o.name} "has no comment and a headache".`));
    } },
    { id: 'breakup', w: () => couples.some(([a, b, , since]) => world.day - (since || 0) >= 3 && (rel(C(a), C(b)) < -10 || rel(C(b), C(a)) < -10)) ? 5 : 0, run() {
      const [a, b] = couples.find(([a, b, , since]) => world.day - (since || 0) >= 3 && (rel(C(a), C(b)) < -10 || rel(C(b), C(a)) < -10));
      beat(S(a, pick(["We need to talk. It's over.", 'I gave you my best pie. You ate it in one bite.', "It's not me. It's you."])), S(b, pick(['FINE.', "I'm keeping the pie dish.", 'You will regret this!'])),
        LOVE(a, b, 'breakup'), MOOD(a, -15), MOOD(b, -20), H(`${C(a).name.toUpperCase()} AND ${C(b).name.toUpperCase()} BREAK UP`, 'Sarah: "I saw it coming. I wrote it coming."'));
    } },
    { id: 'wedding', w: () => couples.some(([a, b, st]) => st === 'dating' && rel(C(a), C(b)) >= 80 && rel(C(b), C(a)) >= 80) ? 6 : 0, run() {
      const [a, b] = couples.find(([a, b, st]) => st === 'dating' && rel(C(a), C(b)) >= 80 && rel(C(b), C(a)) >= 80);
      const priest = [a, b].includes('lou') ? 'gus' : 'lou';
      beat(H(`WEDDING BELLS: ${C(a).name.toUpperCase()} & ${C(b).name.toUpperCase()}`, 'Everyone is invited. George invited himself twice.'), people.map(c => M(c.id, 'church')));
      beat(S(priest, 'Do you take this weirdo, forever?'), S(a, 'I do.'), S(b, 'I do. Obviously.'), LOVE(a, b, 'wedding'), { type: 'power', name: 'party' }, { type: 'faith', delta: 5 });
    } },
    { id: 'feud', w: () => people.some(c => rel(c, enemyOf(c)) < -15 && partnerOf(c) !== enemyOf(c)) ? 3 : 0, run() {
      const a = shuffled(people).find(c => rel(c, enemyOf(c)) < -15 && partnerOf(c) !== enemyOf(c)), b = enemyOf(a);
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
    { id: 'science', w: () => C('ada') ? 1 : 0, run() {
      const ada = C('ada');
      beat(say(ada, pick(['The sky has pixels. We are NOT real.', 'God is a rounding error.', 'I measured the sun. It is 4 pixels.'])),
        { type: 'power', name: 'glitch' }, { type: 'faith', delta: -4, why: 'Emily disproved god again' },
        head('SCIENTIST: "WE ARE NOT REAL"', 'Father Tom calls it heresy. Polls drop.'));
    } },
    { id: 'business', w: () => C('clawd') ? 1 : 0, run() {
      const clawd = C('clawd'), dex = C('dex');
      const [line, h, sub] = pick([
        ['Agents Inc. is going public!', 'AGENTS INC. IPO: SHARES WORTH 3 PIES', 'One customer. It is Mike\'s mom.'],
        ['We are pivoting. To pie.', 'AGENTS INC. PIVOTS TO PIE', 'Rose threatens to sue.'],
        ['Jake, the AI is now the CEO.', 'AI NAMED CEO OF AGENTS INC.', 'Mike: "This was always the plan."'],
      ]);
      beat(say(clawd, line), dex && say(dex, pick(['No.', 'Who approved this?', 'I need a vacation.'])), dex && { type: 'mood', who: dex.id, delta: -6 }, head(h, sub));
    } },
    { id: 'breakdown', w: () => people.some(c => c.mood < 25) ? 2 : 0, run() {
      const c = people.filter(c => c.mood < 25)[0];
      beat({ type: 'move', who: c.id, to: 'market' }, say(c, pick(['I CAN\'T TAKE THIS TOWN ANYMORE', 'Why does everything happen to ME?!', 'I am moving to the river.'])),
        { type: 'mood', who: c.id, delta: 15 }, head(`${c.name.toUpperCase()} HAS PUBLIC MELTDOWN`, 'Sarah got photos. Of course.'));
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
      beat(head('ELECTION NIGHT AT CITY HALL', `${mayor.name} vs. ${rival.name}. Jake built the voting machine.`),
        people.map(c => ({ type: 'move', who: c.id, to: 'hall' })), say(mayor, 'Four more years!'), say(rival, 'Time for change!'));
      let votes = 0;
      for (const v of others(mayor).filter(c => c !== rival)) votes += rel(v, rival) + rival.mood / 10 > rel(v, mayor) + mayor.mood / 10 ? 1 : -1;
      const [w, l] = votes > 0 ? [rival, mayor] : [mayor, rival];
      beat({ type: 'elect', who: w.id }, say(w, 'I WON!!'), say(l, 'RECOUNT! This is rigged!'),
        { type: 'mood', who: w.id, delta: 25 }, { type: 'mood', who: l.id, delta: -30 }, { type: 'rel', a: l.id, b: w.id, delta: -20 },
        head(w === mayor ? `${w.name.toUpperCase()} SURVIVES ELECTION` : `${w.name.toUpperCase()} WINS! ${l.name.toUpperCase()} DEMANDS RECOUNT`, 'Turnout: everyone. Trust: none.'));
      continue;
    }
    const open = storylets.filter(s => !used.has(s.id) || s.id === 'prayer' || s.id === 'arc').map(s => [s, s.w()]).filter(([, w]) => w > 0);
    if (!open.length) break;
    let r = rand() * open.reduce((n, [, w]) => n + w, 0);
    const [s] = open.find(([, w]) => (r -= w) < 0) || open[0];
    used.add(s.id);
    s.run();
  }
  // Sarah always finds something to print.
  if (out.filter(e => e.type === 'headline').length < 2) out.push({ at: .97, ...H(pick(['SLOW NEWS DAY. SARAH BLAMES GOD', 'LOCAL CLOUD LOOKS LIKE A PIE', 'GEORGE CUTS RIBBON ON NEW RIBBON']), 'Tomorrow will be worse. Sarah promises.') });
  return validate(out, world);
}
