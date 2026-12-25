// Plays the score with Web Audio. createMixer works on any audio context, so the output can also be rendered and measured.
import { rng } from './race.js';
import { SOUNDS, PLACES, WAVES } from './data/sounds.js';
import { chief, closing, conductor, nearestPlace, placeMix, revs } from './score.js';

const VOICES = 96; // effects are skipped beyond this many of their notes at once
const REPLAY = 2.4; // race-view.js shows a race at this pace

export function createMixer(ctx, { seed = 1, volumes }) {
  const r = rng(seed), next = conductor(seed), played = {}, steps = {}, beds = new Map();
  let voices = 0, effects = 0, scene = {}, key = 0, barEnd = 0;
  const make = (type, set = {}) => {
    const node = ctx['create' + type]();
    for (const k in set) if (node[k]?.setValueAtTime) node[k].value = set[k]; else node[k] = set[k];
    return node;
  };
  const chain = (...nodes) => nodes.reduce((a, b) => a.connect(b));
  // Channels meet in a limiter. The last curve bends anything still too loud, so the output cannot clip.
  const out = make('Gain', { gain: 0 }), limiter = make('DynamicsCompressor', { threshold: -16, knee: 8, ratio: 12, attack: .003, release: .2 });
  const curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1, a = Math.abs(x); return a < .6 ? x : Math.sign(x) * (.6 + .29 * Math.tanh((a - .6) / .29)); });
  chain(limiter, make('Gain', { gain: .6 }), make('WaveShaper', { curve }), out, ctx.destination);
  const level = v => v * v; // a slider feels even this way
  const bus = {};
  for (const c in volumes) { bus[c] = make('Gain', { gain: level(volumes[c]) }); bus[c].connect(limiter); }
  // Music is softened, then echoes once or twice to give it a room.
  const music = make('BiquadFilter', { type: 'lowpass', frequency: 3600, Q: .3 }), echo = make('Delay', { delayTime: .34 }), again = make('Gain', { gain: .26 });
  chain(music, bus.music); chain(music, echo, make('BiquadFilter', { type: 'lowpass', frequency: 1800 }), again, bus.music); again.connect(echo);
  const left = make('StereoPanner', { pan: -.25 }), right = make('StereoPanner', { pan: .2 });
  left.connect(music); right.connect(music);

  // Long enough that the ear finds no rhythm in the loop.
  const noise = ctx.createBuffer(1, ctx.sampleRate * 11, ctx.sampleRate), data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = r() * 2 - 1;
  const waves = {};
  for (const w in WAVES) waves[w] = ctx.createPeriodicWave(new Float32Array(WAVES[w].parts.length + 1), Float32Array.from([0, ...WAVES[w].parts]));

  // A source and what it plays through; noise gets a filter, and `pitch` is what a slide moves.
  function source({ wave, hz, type = 'bandpass', q = 1 }, shift = 1) {
    if (wave === 'noise') {
      const src = make('BufferSource', { buffer: noise, loop: true }), filter = make('BiquadFilter', { type, frequency: hz, Q: q });
      return { src, tail: src.connect(filter), pitch: filter.frequency, begin: t => src.start(t, r() * 10) };
    }
    const src = make('Oscillator', { frequency: hz * shift });
    if (waves[wave]) src.setPeriodicWave(waves[wave]); else src.type = wave;
    return { src, tail: src, pitch: src.frequency, begin: t => src.start(t) };
  }
  function note(to, start, n, shift = 1) {
    const rise = n.rise ?? WAVES[n.wave]?.rise ?? .004, hold = n.hold ?? WAVES[n.wave]?.hold ?? 0;
    const t = start + (n.at ?? 0), end = t + Math.max(n.len, rise * 2), s = source(n, shift), amp = make('Gain', { gain: 0 }), g = amp.gain;
    g.setValueAtTime(0, t); g.linearRampToValueAtTime(n.vol, t + rise);
    if (n.len * hold > rise) g.setValueAtTime(n.vol, t + n.len * hold);
    g.exponentialRampToValueAtTime(n.vol / 1000, end); g.linearRampToValueAtTime(0, end + .01);
    if (n.to) { const k = n.wave === 'noise' ? 1 : shift; s.pitch.setValueAtTime(n.hz * k, t); s.pitch.exponentialRampToValueAtTime(n.to * k, end); }
    s.tail.connect(amp).connect(to); s.begin(t); s.src.stop(end + .02);
    const effect = to === bus.sounds;
    voices++; effects += effect;
    s.src.onended = () => { voices--; effects -= effect; amp.disconnect(); };
  }
  // Never the same pitch twice in a row.
  function vary(id, list) {
    if (!list) return 1;
    let i = Math.floor(r() * list.length);
    if (i === steps[id]) i = (i + 1) % list.length;
    return 2 ** (list[steps[id] = i] / 12);
  }

  // ---------- places ----------
  function openBed(id) {
    const gain = make('Gain', { gain: 0 }), sources = [], now = ctx.currentTime;
    gain.connect(bus.places);
    for (const b of PLACES[id].beds) {
      const s = source(b), amp = make('Gain', { gain: b.vol * (1 - b.depth / 2) }), swing = make('Oscillator', { frequency: b.rate });
      chain(s.tail, amp, gain); chain(swing, make('Gain', { gain: b.vol * b.depth / 2 })).connect(amp.gain);
      s.begin(now); swing.start(now); sources.push(s.src, swing);
    }
    return { gain, sources, level: 0, due: PLACES[id].events.map(e => now + (e.first ?? e.every[0]) * (.7 + .6 * r())) };
  }
  function places(now) {
    const mix = scene.mix && volumes.places ? scene.mix : {};
    for (const id in PLACES) {
      const want = mix[id] > .02 ? mix[id] * PLACES[id].vol : 0;
      let bed = beds.get(id);
      if (!bed) { if (!want) continue; beds.set(id, bed = openBed(id)); }
      if (Math.abs(want - bed.level) > .01 || !want && bed.level) {
        bed.level = want; bed.gain.gain.setTargetAtTime(want, now, .7);
        bed.closes = now + 6;
      }
      if (!want) {
        if (now > bed.closes) { bed.sources.forEach(s => s.stop()); bed.gain.disconnect(); beds.delete(id); }
        continue;
      }
      PLACES[id].events.forEach((e, i) => {
        if (now < bed.due[i]) return;
        bed.due[i] = now + e.every[0] + r() * (e.every[1] - e.every[0]);
        const pan = make('StereoPanner', { pan: r() * 1.2 - .6 }), shift = vary(id + i, e.vary) * (e.tuned ? 2 ** (key / 12) : 1);
        pan.connect(bed.gain);
        for (const n of e.notes) note(pan, now + .02, n, shift);
      });
    }
  }

  function score(now) {
    if (!volumes.music || barEnd - now > 1.2) return;
    const at = Math.max(barEnd, now + .15), b = next({ ...scene, place: nearestPlace(scene.mix ?? {}) });
    for (const n of b.notes) note(n.wave === 'noise' || n.wave === 'pad' || n.wave === 'keys' ? left : right, at, { ...n, len: Math.max(n.len, WAVES[n.wave]?.ring ?? 0) });
    key = b.key; barEnd = at + b.seconds;
  }

  return {
    get voices() { return voices; }, get beds() { return beds.size; },
    play(name) {
      const s = SOUNDS[name], now = ctx.currentTime;
      if (!s || !volumes.sounds || effects > VOICES || now - (played[name] ?? -99) < (s.gap ?? .09)) return false;
      played[name] = now;
      const shift = vary(name, s.vary) * 2 ** (key / 12);
      for (const n of s.notes) note(bus.sounds, now + .01, { ...n, vol: n.vol * s.vol }, shift);
      return true;
    },
    // Both engines for the whole run, bent by the speed of each car, and tires at the start. Returns a way to stop early.
    race(mine, theirs, wet) {
      const now = ctx.currentTime + .02, seconds = Math.min(mine.time, theirs.time) / REPLAY, all = make('Gain', { gain: .7 }), sources = [];
      all.connect(bus.sounds);
      for (const [run, vol, low, pan] of [[mine, .2, 52, -.2], [theirs, .08, 61, .45]]) {
        const pull = revs(run.trace.slice(0, Math.max(2, Math.ceil(seconds * REPLAY * 20)))), amp = make('Gain', { gain: 0 });
        const muffle = make('BiquadFilter', { type: 'lowpass', frequency: 500 }), curve = f => Float32Array.from(pull, f);
        for (const [k, wave] of [[1, 'sawtooth'], [1.503, 'triangle']]) {
          const osc = make('Oscillator', { type: wave });
          osc.frequency.setValueCurveAtTime(curve(v => (low + 125 * v) * k), now, seconds);
          osc.connect(muffle); osc.start(now); osc.stop(now + seconds + .5); sources.push(osc);
        }
        muffle.frequency.setValueCurveAtTime(curve(v => 320 + 900 * v), now, seconds);
        amp.gain.setValueAtTime(0, now); amp.gain.linearRampToValueAtTime(vol, now + .12);
        amp.gain.setValueAtTime(vol, now + seconds); amp.gain.linearRampToValueAtTime(0, now + seconds + .4);
        chain(muffle, amp, make('StereoPanner', { pan }), all);
      }
      if (wet) note(all, now, { wave: 'noise', hz: 2600, to: 4200, q: .7, len: seconds, vol: .1, rise: .3, hold: .8 });
      else note(all, now, { wave: 'noise', hz: 1250, to: 1000, q: 9, len: .7, vol: .3, rise: .03, hold: .3 });
      sources[0].onended = () => all.disconnect();
      return () => {
        const t = ctx.currentTime;
        all.gain.setTargetAtTime(0, t, .06);
        sources.forEach(s => s.stop(t + .5));
      };
    },
    set scene(s) { scene = s; },
    beat() { const now = ctx.currentTime; places(now); score(now); }, // a few times a second
    volume(channel) { bus[channel].gain.setTargetAtTime(level(volumes[channel]), ctx.currentTime, .04); },
    fade(on) { out.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? .015 : .025); },
  };
}

// The game's sound. It waits for the first click or key, and stops completely while muted, paused or hidden.
export function createSound({ seed, page = globalThis } = {}) {
  const volumes = { sounds: .7, places: .7, music: .7 }, warned = new Set();
  const read = name => { try { return page.localStorage.getItem(name); } catch { return null; } };
  const write = (name, value) => { try { page.localStorage.setItem(name, value); } catch { /* Settings are optional. */ } };
  let on = read('car-town-sound') !== 'off', touched = false, paused = false, live = false, ctx, mixer, timer, scene = {}, moment = [];
  try {
    const saved = JSON.parse(read('car-town-volumes'));
    for (const c in volumes) if (saved?.[c] >= 0 && saved[c] <= 1) volumes[c] = Number(saved[c]);
  } catch { /* Keep the defaults. */ }

  function sync() {
    const go = touched && on && !paused && !page.document.hidden && !!page.AudioContext;
    if (go && ctx && ctx.state !== 'running') ctx.resume();
    if (go === live) return;
    live = go;
    if (go) {
      if (!ctx) { ctx = new page.AudioContext(); mixer = createMixer(ctx, { seed, volumes }); mixer.scene = scene; ctx.resume(); }
      mixer.fade(true); mixer.beat(); timer = setInterval(mixer.beat, 250);
    } else {
      clearInterval(timer); mixer.fade(false);
      setTimeout(() => { if (!live) ctx.suspend(); }, 180);
    }
  }
  // Keys such as Esc or Shift do not count for the browser, which would refuse to start and warn.
  const touch = () => { if (page.navigator?.userActivation?.hasBeenActive === false) return; touched = true; sync(); };
  for (const type of ['click', 'keydown']) page.addEventListener(type, touch, true);
  page.document.addEventListener('visibilitychange', sync);

  return {
    volumes,
    get on() { return on; },
    toggle() { on = !on; write('car-town-sound', on ? 'on' : 'off'); sync(); return on; },
    setVolume(channel, value) { volumes[channel] = value; write('car-town-volumes', JSON.stringify(volumes)); mixer?.volume(channel); },
    pause(value) { paused = value; sync(); },
    play(name) { return live && mixer.play(name); },
    // For town events and commands: everything rung in the same step of the game becomes one sound.
    ring(name) {
      if (!moment.length) queueMicrotask(() => { const names = moment; moment = []; this.play(chief(names)); });
      moment.push(name);
    },
    race(...run) { return live ? mixer.race(...run) : () => {}; },
    // Where the camera looks: { x, z, height, districts, raceDay }. Cheap enough to call on every camera move.
    follow(view) {
      scene = { mix: placeMix(view), raceDay: view.raceDay, mood: view.mood };
      if (mixer) mixer.scene = scene;
    },
    orders(town) { if (closing(town, warned).length) this.ring('hurry'); },
  };
}
