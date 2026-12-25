// What should be heard, without touching the browser: the mix of places, the bars of music and the pace of the engine.
import { rng } from './race.js';
import { regions } from './regions.js';
import { COMMANDS, LIVELY, MOODS, PHRASES, SCALES, SOUNDS } from './data/sounds.js';

const smooth = (x, from, to) => { const t = Math.max(0, Math.min(1, (x - from) / (to - from))); return t * t * (3 - 2 * t); };

// How loud each place is from here: 0 to 1, by distance to its plots and height above them. High up it is all wind.
export function placeMix({ x, z, height, districts }) {
  const mix = {};
  for (const r of regions) if (districts.includes(r.id)) {
    const xs = r.plots.map(p => p.x);
    const away = Math.hypot(Math.max(Math.min(...xs) - x, 0, x - Math.max(...xs)), z - r.z);
    mix[r.id] = 1 - smooth(away, 20, 190);
  }
  const all = Math.max(1, Object.values(mix).reduce((a, b) => a + b, 0)), low = 1 - smooth(height, 150, 650);
  for (const id in mix) mix[id] *= low / all;
  mix.sky = smooth(height, 320, 600);
  return mix;
}
// The district whose music fits, or undefined when none is close.
export const nearestPlace = mix => Object.keys(mix).filter(id => id !== 'sky' && mix[id] > .1).sort((a, b) => mix[b] - mix[a])[0];

// ---------- music ----------
// One piece: ~ is a sparse first statement, - leaves the tune out, and the empty blocks are rests. A block is four bars.
const FORM = ['~a', 'a', 'b', 'a', '-c', 'c', 'b', '~a', '', ''];
export const PIECE = FORM.length * 4;
const letters = 'abc';
const events = line => [...line].flatMap((c, step) => /[\d*ks]/.test(c) ? [{ step, c, steps: 1 + line.slice(step + 1).match(/^-*/)[0].length }] : []);
export const pitch = (mood, degree) => {
  const { steps } = SCALES[mood.scale], i = degree - 1;
  return mood.tonic + 12 * Math.floor(i / 7) + steps[i % 7];
};
export const triad = (mood, degree) => [0, 2, 4].map(up => pitch(mood, degree + up));
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const into = (midi, low) => low + ((midi - low) % 12 + 12) % 12; // the same note inside one octave

// Bar n of the endless music for one district. The same seed always writes the same bar.
export function bar(id, n, seed, lively = false) {
  const mood = MOODS[id], piece = Math.floor(n / PIECE), r = rng(seed + piece * 7919);
  const shift = [0, 2, -2][Math.floor(r() * 3)];
  const names = mood.phrases.map(name => [r(), name]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  const gain = mood.vol * (lively ? 1.25 : 1);
  const part = FORM[Math.floor(n % PIECE / 4)], width = mood.comp.length;
  const step = 30 / (mood.bpm * (lively ? 1.32 : 1)), notes = [];
  const key = mood.tonic + SCALES[mood.scale].key + shift - 62;
  if (part) {
    const phrase = PHRASES[names[letters.indexOf(part.at(-1)) % names.length]];
    const chord = triad(mood, phrase.chords[n % 4]), beat = lively ? LIVELY[width] : mood, human = rng(seed + n * 104729);
    const add = (e, midi, wave, vol) => notes.push({ at: e.step * step + human() * .012, hz: hz(midi + shift), len: e.steps * step, vol: gain * vol * (.85 + .3 * human()), wave });
    const tone = (c, low) => ({ 1: [chord[0]], 3: [chord[1]], 5: [chord[2]], '*': chord })[c].map(m => into(m, low));
    for (const e of events(beat.comp)) {
      const held = mood.pad === 'pad' && !lively ? { ...e, steps: width } : e;
      for (const m of tone(e.c, 53)) add(held, m, lively && mood.pad === 'pad' ? 'keys' : mood.pad, e.c === '*' ? .09 : .13);
    }
    for (const e of events(beat.bass)) add(e, tone(e.c, 38)[0], 'bass', .2);
    if (lively) for (const e of events(beat.drums)) notes.push(e.c === 'k'
      ? { at: e.step * step, hz: 105, to: 46, len: .16, vol: gain * .28, wave: 'sine' }
      : { at: e.step * step, hz: 6500, len: .06, vol: gain * .07, wave: 'noise', type: 'highpass' });
    if (part[0] !== '-') for (const e of events(phrase.tune[n % 4])) {
      if (part[0] === '~' && e.step % 4 && human() < .6) continue; // leaves room
      add(e, pitch(mood, Number(e.c)), mood.lead, .26);
    }
  }
  return { seconds: width * step, notes, key: (key + 18) % 12 - 6 };
}
// Chooses the next bar. A new district must be asked for by two bars in a row, so a quick look around changes nothing.
// Race day lasts for one piece; a race left waiting does not keep the drums going.
export function conductor(seed) {
  let id = null, n = 0, lively = false, danced = false, wish;
  const start = (next, dance) => { id = next; lively = dance; n = Math.ceil(n / PIECE) * PIECE; };
  return ({ place, mood, raceDay = false }) => {
    if (lively && n % PIECE === 0) { danced = true; lively = false; }
    if (!raceDay) danced = false;
    const next = mood !== undefined ? mood : place && (!id || place === wish) ? place : id;
    wish = place;
    const dance = raceDay && !danced;
    if (next !== id || dance !== lively) start(next, dance);
    return id ? { ...bar(id, n++, seed, lively), id, lively } : { seconds: 1, notes: [], key: 0, id, lively };
  };
}

// ---------- town events ----------
export const soundFor = command => command.type === 'assign' && command.plot === null ? 'recall' : COMMANDS[command.type];
// Several things in one moment make one sound: the most important.
export const chief = names => names.filter(n => SOUNDS[n]).sort((a, b) => (SOUNDS[b].rank ?? 5) - (SOUNDS[a].rank ?? 5))[0];
// Orders to warn about: a car of yours is on it and little time is left. Each order warns once; `warned` holds their ids.
export function closing(town, warned) {
  for (const id of warned) if (!town.orders.some(o => o.id === id)) warned.delete(id);
  const late = town.orders.filter(o => o.left < 12 && !warned.has(o.id) && town.cars.some(c => c.job === o.id));
  late.forEach(o => warned.add(o.id));
  return late;
}
// Engine speed 0 to 1 for each sample of a race trace (20 a second): it climbs through four gears.
export function revs(trace) {
  const last = Math.max(1, trace.length - 2); // the final sample stops at the finish line, so it is not a full step
  const speed = trace.map((_, i) => { const b = Math.min(last, i + 3), a = Math.max(0, Math.min(last - 1, i - 3)); return (trace[b] - trace[a]) / (b - a); });
  const top = Math.max(...speed, .001), gears = [0, .3, .55, .8, 1.001];
  let gear = 0;
  return speed.map(v => {
    while (v / top >= gears[gear + 1]) gear++; // never shifts down
    return Math.max(0, Math.min(1, .25 + .75 * (v / top - gears[gear] * .72) / (gears[gear + 1] - gears[gear] * .72)));
  });
}
