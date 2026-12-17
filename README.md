# agent-town

A tiny pixel town of AI citizens with goals, secrets and grudges. You are their god.

Claude writes each town day (who does what, who lies, who wins the election). When a citizen invents something, Codex builds it as real code, and it shows up in the town.

## Try the demo

```bash
npm start   # python3 -m http.server 8000
```

Open http://localhost:8000/demo/ai-town.html. (Opening the file directly won't work, because browsers block modules on `file://`.)

**How to play.** The town lives on its own: feuds, rumors, inventions, elections every third day. You are its god, and nothing is off limits.
- 12 powers, all free: flood, lightning, rumor, swap minds, aliens, stranger, meteor (leaves craters), dinosaur, tornado, frog rain, party, zombie outbreak.
- Click any citizen to crown them mayor, smite them, launch them into the sky, zombify them or make them a giant.
- Citizens pray to you. Grant a prayer to unleash what they asked for. The town remembers what you did, and the next day reacts to it.
- Every miracle raises 🙏 faith. Very devout towns build you a statue.
- Your town is saved in the browser. 🔄 New town starts over.

## The Director (Claude writes each day)

```bash
npm run director        # apply today, ask Claude for tomorrow, write state/
```

It runs `claude -p` (Claude Code, signed in). If Claude fails or returns junk, the built-in storyteller (`src/storyteller.js`) writes the day, so the town never stops. Every 3 hours on the server:

```cron
0 */3 * * * cd ~/agent-town && node src/director.js --commit && git push
```

The browser picks up the Director's day at the next day change.

## Repo

| Path | What |
|---|---|
| `demo/ai-town.html` | Page shell for the town |
| `src/engine.js` | Validates and applies events; shared by Node and the browser |
| `src/render.js` | Pixel town, citizens, god powers, faith, event player, save |
| `src/storyteller.js` | Writes a day from the world's state, no AI needed |
| `src/director.js` | Asks Claude to write the next day; storyteller fallback |
| `state/world.json` | Town state at the start of the day: citizens, places, mayor, faith, inventions |
| `state/events.json` | That day's events (written by the Director) |
| `demo/orca-workflow.html` | How the agents run on a remote Orca server, animated |
| `docs/plan.html` | Milestones |
| `docs/high-level-design.html` | Parts and how they connect |
| `docs/low-level-design.html` | Data, prompts, events, commands |
| `docs/decisions.md` | Decision log |
| `docs/art-brief.md` | Art brief for the pixel-art redesign |
| `docs/story-bible.md` | Characters, secrets, love web, feuds and story arcs |
| `assets/` | Pixel art (map, citizens, portraits, effects, UI) + `manifest.json`, see `docs/art-brief.md` |
| `tests/` | Engine tests, plus a headless smoke run of 400 simulated seconds |

## Test

```bash
npm test
```

Needs Node 18+. No dependencies.
