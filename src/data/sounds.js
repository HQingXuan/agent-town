// Everything Car Town plays, written as data. Pitches are semitones above D4; the mixer moves them to the key of the music.
const tone = (at, pitch, len, vol, wave = 'keys', more) => ({ at, hz: 293.66 * 2 ** (pitch / 12), len, vol, wave, ...more });
const hiss = (at, hz, len, vol, more) => ({ at, hz, len, vol, wave: 'noise', ...more }); // filtered noise, never transposed
const slide = (at, hz, to, len, vol, wave = 'sine', more) => ({ at, hz, to, len, vol, wave, ...more });
const run = (pitches, step, len, vol, wave, at = 0) => pitches.map((p, i) => tone(at + i * step, p, len, vol, wave));

// Harmonics of each instrument, and how it speaks: seconds to rise, share of the note held, shortest ring in seconds.
export const WAVES = {
  keys: { parts: [1, .22, .05, .1], ring: 1.5 },
  koto: { parts: [1, .5, .34, .2, .12, .08], ring: 1.7, rise: .003 },
  mallet: { parts: [1, 0, 0, .22, 0, .04], ring: .7, rise: .003 },
  flute: { parts: [1, .16, .06], ring: .5, rise: .07, hold: .7 },
  synth: { parts: [1, .4, .26, .14, .08], ring: .8, rise: .012 },
  box: { parts: [1, 0, .16, 0, .07], ring: 2.2, rise: .003 },
  organ: { parts: [1, .55, .2, .32, 0, .08], ring: .2, rise: .03, hold: .8 },
  pad: { parts: [1, .3, .08], ring: 2, rise: .4, hold: .6 },
  bass: { parts: [1, .3, .06], ring: .5, rise: .012, hold: .3 },
};

// gap: seconds before the same sound may play again, whatever the game speed. vary: pitch steps to choose from.
// rank: when several things happen at once only the highest is heard; 5 when not given.
export const SOUNDS = {
  build: { label: 'Build', vol: 0.87, notes: [
    hiss(0, 1900, .06, .5, { q: 2 }), slide(0, 240, 170, .09, .5, 'mallet'), hiss(.15, 2200, .06, .5, { q: 2 }), slide(.15, 270, 190, .09, .5, 'mallet'),
    slide(.32, 130, 58, .28, .8), hiss(.32, 500, .16, .4), tone(.36, 12, .6, .25), tone(.42, 19, .8, .25)] },
  buy: { label: 'Buy a car', vol: 0.65, notes: [ // two friendly toots
    ...[4, 7].flatMap(p => [tone(0, p, .1, .4, 'organ'), tone(.15, p, .2, .4, 'organ')]), tone(.36, 16, .5, .2, 'box'), tone(.43, 19, .7, .2, 'box')] },
  assign: { label: 'Assign a route', vol: 0.86, notes: [slide(0, 95, 170, .26, .5, 'synth'), tone(.1, 12, .3, .3), tone(.2, 19, .5, .3)] },
  recall: { label: 'Recall', vol: 1, notes: [tone(0, 19, .3, .3), tone(.1, 12, .4, .3), slide(.1, 160, 85, .3, .4, 'synth')] },
  payout: { label: 'Payout', rank: 1, vol: 0.5, gap: 5, vary: [0, 2, 4, 7, 9], notes: [tone(0, 24, .22, .3, 'box'), tone(.075, 31, .6, .3, 'box')] },
  order: { label: 'Order done', rank: 3, vol: 0.72, gap: 1, notes: [...run([12, 16, 19, 24], .09, .5, .3, 'keys'), tone(.36, 28, .9, .2, 'box'), tone(.36, 7, .9, .25)] },
  hurry: { label: 'Order about to end', rank: 2.5, vol: 1.25, gap: 4, notes: [0, .22, .6, .82].map((at, i) => slide(at, i % 2 ? 690 : 920, i % 2 ? 640 : 850, .09, .4, 'mallet')) },
  notice: { label: 'News: an order, a new week or a race', rank: 2, vol: 0.93, gap: 2, notes: [tone(0, 14, .35, .3, 'mallet'), tone(.13, 21, .5, .3, 'mallet')] },
  barn: { label: 'Barn find', rank: 4, vol: 0.68, notes: [
    slide(0, 280, 520, .55, 1.2, 'noise', { q: 14, rise: .1, hold: .5 }), slide(.62, 120, 70, .2, .4), ...run([7, 9, 14, 16, 21, 26], .11, 1, .25, 'box', .7)] },
  restore: { label: 'Restore step or repair', vol: 1, notes: [
    ...[0, 1, 2, 3, 4].map(i => hiss(i * .055, 2400 + i * 240, .035, .6, { q: 5 })), ...[0, 1, 2].map(i => hiss(.42 + i * .055, 2700 + i * 240, .035, .6, { q: 5 })), tone(.66, 21, .8, .25, 'box')] },
  upgrade: { label: 'Upgrade', vol: 0.87, notes: [slide(0, 150, 440, .3, .35, 'synth', { rise: .05 }), ...run([12, 16, 21], .08, .5, .28, 'keys', .22)] },
  district: { label: 'New district', vol: 0.48, notes: [
    ...[-12, -5, 0, 4, 7].map((p, i) => tone(i * .05, p, 2.1, .18, 'pad', { rise: .15, hold: .4 })), ...run([7, 12, 14, 19, 16, 24], .15, .9, .22, 'keys', .15)] },
  research: { label: 'Research', vol: 0.92, notes: [
    ...[0, 1, 2].map(i => slide(i * .09, 420 + i * 130, 760 + i * 180, .08, .35)), tone(.32, 14, .4, .26, 'box'), tone(.44, 21, .4, .26, 'box'), tone(.62, 19, 1, .26, 'box')] },
  boost: { label: 'Weekly boost', vol: 0.78, notes: [
    slide(0, 450, 2600, .5, .3, 'noise', { rise: .35, q: 1.5 }), ...[2, 7, 12, 14, 19].map((p, i) => tone(.38 + i * .03, p, 1.1, .2))] },
  goal: { label: 'Goal reached', rank: 6, vol: 0.82, gap: 1, notes: [tone(0, 12, .25, .28), tone(.13, 9, .25, .28), tone(.26, 14, .3, .28), ...[4, 7, 16, 19].map(p => tone(.44, p, 1.3, .2)), tone(.44, 28, 1.3, .12, 'box')] },
  count: { label: 'Race countdown', vol: 1.15, notes: [tone(0, 12, .22, .35, 'organ', { hold: .4 })] },
  go: { label: 'Go!', vol: 0.52, notes: [12, 19, 24].map(p => tone(0, p, .6, .25, 'organ', { hold: .5 })) },
  win: { label: 'Race won', vol: 0.8, notes: [...run([7, 12, 14, 16, 21], .1, .4, .26, 'keys'), ...[0, 7, 16, 19, 24].map(p => tone(.56, p, 1.7, .18)), ...run([28, 31, 36], .12, .9, .1, 'box', .7)] },
  loss: { label: 'Race lost', vol: 0.55, notes: [ // a pat on the back: steps down, then settles on a warm chord
    tone(0, 16, .6, .22, 'flute'), tone(.26, 14, .5, .22, 'flute'), tone(.5, 9, .6, .22, 'flute'), ...[-5, 0, 4, 7, 14].map(p => tone(.8, p, 1.7, .16, 'keys', { rise: .05 }))] },
};
// Which sound a player command makes. A race has its own countdown, and an assignment to no plot is a recall.
// fill and hire are fleet commands: one sound, however many cars.
export const COMMANDS = { build: 'build', remove: 'recall', expand: 'upgrade', buy: 'buy', sell: 'buy', scrap: 'buy', assign: 'assign', dispatch: 'assign',
  restore: 'restore', repair: 'restore', upgrade: 'upgrade', purchaseLand: 'district', research: 'research', perk: 'boost', sponsor: 'goal',
  fund: 'build', repaint: 'upgrade', livery: 'upgrade', title: 'assign', swapGoal: 'assign', fill: 'assign', hire: 'buy' };
export const NEWS = { order: 'notice', week: 'notice', race: 'notice', wreck: 'barn' };

// beds never stop while the camera is near: the level swings `rate` times a second by `depth`. events come every few seconds.
const air = (hz, vol, more) => ({ wave: 'noise', hz, vol, ...more });
export const PLACES = {
  center: { vol: 0.87, beds: [air(260, .5, { type: 'lowpass', rate: .09, depth: .4 })], events: [
    { every: [7, 16], notes: [slide(0, 520, 260, 3.2, .16, 'noise', { rise: 1.3, q: .8 })] }, // a car somewhere
    { every: [45, 80], first: 6, tuned: true, notes: [...run([12, 19, 16, 21, 14, 19], .26, 1.4, .07, 'box'), // the commuter train arrives
      ...[0, 1, 2, 3].flatMap(i => [hiss(2.6 + i * .8, 190, .12, .5, { type: 'lowpass' }), hiss(2.76 + i * .8, 170, .12, .4, { type: 'lowpass' })])] }] },
  heights: { vol: 0.5, beds: [air(3100, .16, { q: .5, rate: .13, depth: .8 }), air(1500, .1, { q: .6, rate: .21, depth: .9 })], events: [
    { every: [40, 75], first: 5, notes: [[1, .2, 6], [2.02, .12, 4.5], [2.74, .09, 3.2], [4.1, .05, 2], [5.4, .03, 1.2]].map(([k, vol, len]) => slide(0, 104 * k, 103.6 * k, len, vol, 'sine', { rise: .012 })) },
    { every: [6, 15], vary: [0, 3, 5], notes: [slide(0, 2300, 2750, .1, .03), slide(.16, 2700, 2350, .13, .03)] }] },
  port: { vol: 0.65, beds: [air(420, .5, { type: 'lowpass', rate: .16, depth: .7 })], events: [
    { every: [8, 19], first: 3, vary: [-2, 0, 1, 3], notes: [0, .42, .8, 1.12].map((at, i) => slide(at, 1500 - i * 40, 960, .3 - i * .03, .05 - i * .007, 'synth', { rise: .06, hold: .3 })) }, // gulls
    { every: [22, 40], first: 7, notes: [slide(0, 62, 84, 3, .16, 'synth', { rise: .8, hold: .7 }), slide(3.1, 330, 300, .5, .08, 'mallet'), hiss(3.1, 900, .18, .14, { q: 3 })] }] }, // a crane sets down its load
  valley: { vol: 1.3, beds: [air(5200, .05, { q: 2, rate: .3, depth: .6 }), air(420, .24, { q: 1.2, rate: .42, depth: 1 })], events: [ // the second bed is the windmill
    { every: [1.6, 4.5], vary: [-1, 0, 1], notes: [0, .05, .1, .15].map(at => slide(at, 4150, 4080, .035, .035, 'sine', { rise: .008 })) },
    { every: [2.6, 7], vary: [0, 1], notes: [0, .07, .14].map(at => slide(at, 3350, 3300, .05, .03, 'sine', { rise: .012 })) },
    { every: [14, 26], notes: [slide(0, 340, 290, .5, .22, 'noise', { q: 18, rise: .12, hold: .4 })] }] },
  bay: { vol: 0.73, beds: [{ wave: 'pad', hz: 110, vol: .07, rate: .11, depth: .5 }, { wave: 'pad', hz: 165.4, vol: .03, rate: .17, depth: .8 }, air(900, .06, { rate: .07, depth: .6 })], events: [
    { every: [7, 17], first: 3, tuned: true, vary: [0, 0, 7, -5], notes: run([24, 28, 26, 31, 33], .085, .16, .045, 'synth') },
    { every: [12, 24], first: 9, tuned: true, vary: [0, 2, 5], notes: run([36, 31, 36], .12, .14, .03, 'synth') }] },
  onsen: { vol: 0.8, beds: [air(480, .3, { q: .7, rate: .08, depth: .8 }), air(1300, .06, { rate: .5, depth: .4 })], events: [
    { every: [.3, 1.1], vary: [-7, -4, 0, 3, 6], notes: [slide(0, 300, 560, .09, .09, 'sine', { rise: .012 }), slide(.11, 380, 720, .07, .06, 'sine', { rise: .012 })] },
    { every: [18, 34], vary: [0, 2], notes: [slide(0, 520, 440, .35, .1, 'mallet')] }] }, // a bamboo spout tips over
  island: { vol: 0.55, beds: [air(620, .5, { type: 'lowpass', rate: .1, depth: .9 }), air(2600, .08, { q: .5, rate: .1, depth: 1 })], events: [
    { every: [24, 44], first: 5, tuned: true, notes: [[0, 7], [1, 16], [1.5, 14], [2, 16], [3, 9], [4, 14], [5, 12], [6, 11], [7, 14], [7.5, 12], [8, 9], [9, 7]].map(([b, p]) => tone(b * .3, p + 5, .3, .06, 'organ')) }] },
  sky: { vol: 0.55, beds: [air(330, .5, { q: .6, rate: .07, depth: .7 }), air(760, .12, { q: .8, rate: .11, depth: .9 })], events: [] },
};

// The tunes. One character is half a beat: a digit starts that step of the scale, - holds it, . rests.
// Each bar has its own chord, named by the scale step it stands on.
export const PHRASES = {
  stroll: { chords: [1, 3, 4, 1], tune: ['5--3--2.', '3--5--..', '6--8--6.', '5-----..'] },
  errand: { chords: [2, 5, 3, 6], tune: ['..4-6-4-', '5---..2-', '3--5--7-', '6-----..'] },
  window: { chords: [4, 1, 2, 5], tune: ['8-6---4-', '5---..3-', '4-6-4-2-', '2-----..'] },
  home: { chords: [6, 3, 4, 1], tune: ['8---6-..', '7--5--..', '6-5-4---', '3---1---'] },
  quiet: { chords: [1, 4, 1, 5], tune: ['5-------', '6-------', '..3-5---', '2-------'] },
  tide: { chords: [1, 7, 4, 1], tune: ['1--3--5-', '4---2-..', '6--4--6-', '5-----..'] },
  snow: { chords: [1, 2, 1, 5], tune: ['..5---7-', '6---4---', '3-5---..', '2-------'] },
  wheel: { chords: [1, 6, 2, 5], tune: ['5-3-5-', '8---6-', '4-6-4-', '5-----'] },
  pier: { chords: [4, 1, 5, 1], tune: ['6-4-6-', '5---3-', '2-4-7-', '8-----'] },
  shells: { chords: [6, 4, 1, 5], tune: ['3---6-', '6-5-4-', '5-3-1-', '2-----'] },
};
export const SCALES = { // key: semitones from the first step to the major key that shares its notes
  major: { steps: [0, 2, 4, 5, 7, 9, 11], key: 0 }, minor: { steps: [0, 2, 3, 5, 7, 8, 10], key: 3 }, dorian: { steps: [0, 2, 3, 5, 7, 9, 10], key: -2 },
  lydian: { steps: [0, 2, 4, 6, 7, 9, 11], key: 0 }, mixolydian: { steps: [0, 2, 4, 5, 7, 9, 10], key: 0 },
};
// comp and bass use the same notation: 1, 3 and 5 are chord notes, * is the whole chord. tonic is a MIDI note.
export const MOODS = {
  center: { tonic: 62, vol: 0.45, scale: 'major', bpm: 80, lead: 'keys', pad: 'pad', comp: '*.......', bass: '1-----5-', phrases: ['stroll', 'errand', 'home', 'window'] },
  heights: { tonic: 64, vol: 0.62, scale: 'minor', bpm: 64, lead: 'koto', pad: 'koto', comp: '1.5.3...', bass: '1-------', phrases: ['stroll', 'home', 'quiet'] },
  port: { tonic: 67, vol: 0.6, scale: 'mixolydian', bpm: 86, lead: 'mallet', pad: 'keys', comp: '*--*----', bass: '1--5----', phrases: ['tide', 'window', 'quiet'] },
  valley: { tonic: 60, vol: 0.33, scale: 'major', bpm: 70, lead: 'flute', pad: 'keys', comp: '1.3.5.3.', bass: '1-------', phrases: ['window', 'stroll', 'quiet', 'home'] },
  bay: { tonic: 59, vol: 0.47, scale: 'dorian', bpm: 90, lead: 'synth', pad: 'pad', comp: '*.......', bass: '1--1--5-', phrases: ['tide', 'quiet', 'stroll', 'window'] },
  onsen: { tonic: 65, vol: 0.42, scale: 'lydian', bpm: 56, lead: 'box', pad: 'pad', comp: '*.......', bass: '1-------', phrases: ['snow', 'errand'] },
  island: { tonic: 63, vol: 0.36, scale: 'major', bpm: 104, lead: 'organ', pad: 'keys', comp: '..*.*.', bass: '1-....', phrases: ['wheel', 'pier', 'shells'] },
};
// Race day plays the same tunes faster, with a walking bass and light drums. Keyed by steps in a bar.
export const LIVELY = {
  8: { comp: '*..*..*.', bass: '1.1-5.1-', drums: 'k.s.k.sk' },
  6: { comp: '..*.*.', bass: '1-5-3-', drums: 'k.s.s.' },
};
