#!/usr/bin/env node
// The Director: finishes today, then asks Claude to write tomorrow's Car Town day. Run it from a timer (see README).
//   node src/director.js            write the next day into state/
//   node src/director.js --commit   also git-commit it as "day N"
// If Claude fails (rate limit, bad JSON, too few valid events), the built-in storyteller writes the day instead.
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { validate, apply, EVENT_TYPES, CHAOS } from './engine.js';
import { CARS } from './data/cars.js';
import { storyDay } from './storyteller.js';

const env = () => ({ state: process.env.AGENT_TOWN_STATE || new URL('../state/', import.meta.url).pathname, claude: process.env.CLAUDE_BIN || 'claude' });
const file = f => env().state.replace(/\/?$/, '/') + f;
const read = f => JSON.parse(readFileSync(file(f), 'utf8'));
const write = (f, v) => writeFileSync(file(f), JSON.stringify(v, null, 2) + '\n');

const lore = () => { try { return readFileSync(new URL('../docs/story-bible.md', import.meta.url), 'utf8'); } catch { return ''; } };

export function prompt(world, yesterday) {
  const town = world.residents.map(({ id, name, model, role, mood, location, rel, goal, secret, crush, wins, losses, cond }) => ({ id, name, car: CARS[model].name, role, mood, location, rel, goal, secret, crush, wins, losses, condition: cond }));
  const garage = world.garage.map(({ model, cond, up, wins }) => ({ car: CARS[model].name, class: CARS[model].class, condition: cond, up, wins }));
  const schema = Object.entries(EVENT_TYPES).map(([t, f]) => `- ${t}: ${Object.entries(f).map(([k, v]) => `${k} (${v})`).join(', ')}`).join('\n');
  return `You are the Director of Car Town, a cozy pixel town where every resident is a talking car (no humans anywhere). The player runs a small garage by the river.
Write day ${world.day} as a JSON object {"events":[...]} and nothing else.

Rules:
- 25 to 50 events. Every event has "at" (0 to 1, time of day; 0 is 7am, 0.5 is 7pm) and "type".
- Event types and fields ("?" = optional; id = a resident car id; ids = list of them; place = one of ${world.places.join(', ')}; chaos = one of ${CHAOS.join(', ')}; model = one of ${Object.keys(CARS).join(', ')}; coins = whole number 1..5000; text = max 140 chars):
${schema}
- 3 to 6 headlines (Pit Stop Press), 1 to 3 "race" events between residents, at most 2 player cards (challenge, offer, sponsor) spaced at least 0.2 apart, at most 1 chaos, at most 1 invent.${world.day % 3 === 0 ? '\n- Today is Grand Prix day: include one "grandprix" event late in the day with up to 8 entrants.' : ''}
- Never state who wins a race or how many coins anyone gets. The engine decides.
- Never punish the player: a declined challenge costs nothing, but residents remember it.
- Make it dramatic, funny and wild: rivalries, love, secrets, absurd chaos. Every day has one race beat, one love or feud beat and one absurd beat.
- Follow the story bible below. Continue the arcs from where they are (arc progress below; one chapter per arc per day at most) and mark a finished chapter with a "chapter" event. Invent new drama once they're done.
- Use only the resident ids listed. No markdown, no commentary.

Grand Prix champion: ${world.champion || 'nobody yet'}. Inventions so far: ${(world.inventions || []).join(', ') || 'none'}.
Residents: ${JSON.stringify(town)}
Player: ${JSON.stringify(world.player)}. Player's garage: ${JSON.stringify(garage)}
Yesterday's headlines: ${JSON.stringify(yesterday.filter(e => e.type === 'headline').map(e => e.head))}
Couples: ${JSON.stringify(world.couples || [])}. Arc progress (chapters done): ${JSON.stringify(world.arcs || {})}.
What the player did yesterday: ${JSON.stringify(world.pending || [])}

=== STORY BIBLE ===
${lore()}`;
}

// Claude's reply can wrap the JSON in prose or a code fence; take the outermost object.
export function parseEvents(text) {
  const s = String(text), i = s.indexOf('{'), j = s.lastIndexOf('}');
  if (i < 0 || j < i) return null;
  try { return JSON.parse(s.slice(i, j + 1)).events; } catch { return null; }
}

function askClaude(p) {
  const out = execFileSync(env().claude, ['-p', p, '--output-format', 'json'], { encoding: 'utf8', timeout: 5 * 60e3, maxBuffer: 10e6 });
  return parseEvents(JSON.parse(out).result);
}

export function run({ commit = false, log = console.log } = {}) {
  const world = read('world.json'), today = read('events.json');
  validate(today.events, world).forEach(e => apply(world, e)); // finish today
  if (existsSync(file('pending.json'))) world.pending = [...(world.pending || []), ...read('pending.json')];
  world.day++;

  let events = [], by = 'claude';
  try { events = validate(askClaude(prompt(world, today.events)), world); } catch (err) { log(`claude failed: ${err.message.split('\n')[0]}`); }
  if (events.length < 10) { by = 'storyteller'; events = storyDay(world); }

  world.pending = [];
  write('world.json', world); write('events.json', { day: world.day, by, events });
  if (existsSync(file('pending.json'))) unlinkSync(file('pending.json'));
  log(`day ${world.day}: ${events.length} events by ${by}`);
  if (commit) execFileSync('git', ['-C', env().state, 'commit', '-q', '-m', `day ${world.day}`, '--', '.'], { stdio: 'inherit' });
  return { day: world.day, by, events };
}

if (import.meta.url === `file://${process.argv[1]}`) run({ commit: process.argv.includes('--commit') });
