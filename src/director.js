#!/usr/bin/env node
// The Director: finishes today, then asks Claude to write tomorrow. Run it from a timer (see README).
//   node src/director.js            write the next day into state/
//   node src/director.js --commit   also git-commit it as "day N"
// If Claude fails (rate limit, bad JSON, too few valid events), the built-in storyteller writes the day instead.
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { validate, apply, EVENT_TYPES, POWERS } from './engine.js';
import { storyDay } from './storyteller.js';

const env = () => ({ state: process.env.AGENT_TOWN_STATE || new URL('../state/', import.meta.url).pathname, claude: process.env.CLAUDE_BIN || 'claude' });
const file = f => env().state.replace(/\/?$/, '/') + f;
const read = f => JSON.parse(readFileSync(file(f), 'utf8'));
const write = (f, v) => writeFileSync(file(f), JSON.stringify(v, null, 2) + '\n');

const lore = () => { try { return readFileSync(new URL('../docs/story-bible.md', import.meta.url), 'utf8'); } catch { return ''; } };

export function prompt(world, yesterday) {
  const people = world.citizens.map(({ id, name, role, mood, location, rel, goal, secret, crush }) => ({ id, name, role, mood, location, rel, goal, secret, crush }));
  const schema = Object.entries(EVENT_TYPES).map(([t, f]) => `- ${t}: ${Object.entries(f).map(([k, v]) => `${k} (${v})`).join(', ')}`).join('\n');
  return `You are the Director of AI Town, a tiny pixel town of AI citizens with goals, secrets and grudges. The player is their god.
Write day ${world.day} as a JSON object {"events":[...]} and nothing else.

Rules:
- 25 to 50 events. Every event has "at" (0 to 1, time of day; 0 is 7am, 0.5 is 7pm) and "type".
- Event types and fields ("?" = optional; id = a citizen id; place = one of ${world.places.join(', ')}; power = one of ${POWERS.join(', ')}; text = max 140 chars):
${schema}
- Make it dramatic, funny and consistent with moods, relationships (rel, -100..100), goals and secrets. Citizens act on their grudges.
- React to what the god did yesterday (below). Ignored prayers make people bitter, granted ones make them devoted.
- Include 3 to 6 headlines (Sarah's newspaper), at most 2 prayers spaced at least 0.2 apart, at most 1 invent.
- Low faith (${world.faith ?? 50}/100 now) means doubt and rebellion; high faith means devotion and strange worship.
- Use only the citizen ids listed. No markdown, no commentary.

- Follow the story bible below: tone, backstories, the love web, and the arcs. Continue the arcs from where they are (arc progress below; each arc has 4-5 chapters), one chapter per arc per day at most, in your own words, and invent new drama once they're done.
- Love matters: use "romance" events (stage crush, date, couple, breakup, wedding) and "chapter" events ({"arc": "pie-war", "n": 3}) when a chapter finishes.

Mayor: ${world.mayor}. Inventions so far: ${world.inventions.join(', ') || 'none'}.
Citizens: ${JSON.stringify(people)}
Yesterday's headlines: ${JSON.stringify(yesterday.filter(e => e.type === 'headline').map(e => e.head))}
Couples: ${JSON.stringify(world.couples || [])}. Arc progress (chapters done): ${JSON.stringify(world.arcs || {})}.
What the god did yesterday: ${JSON.stringify(world.pending || [])}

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
