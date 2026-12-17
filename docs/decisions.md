# Decisions

- **One Claude call per town day, not one per citizen.** Keeps 10 citizens inside Claude Pro limits. Cost: citizens are less independent.
- **Events are a fixed list of data types.** The Director can't run code; the engine drops anything unknown. Cost: new behavior needs a new event type.
- **Git files instead of a database.** Free history and undo on a 4 GB box. Cost: no queries; fine at town size.
- **Orca orchestration for inventions, plain script as fallback.** Orca shows the agents' work and diffs. Cost: it's beta.
- **Demo is one self-contained HTML file.** Easy to open and share. Cost: must be split into modules at M1. *(Done in M1, see below.)*
- **M1: engine + one renderer module, no build step.** `src/engine.js` is plain ES modules shared by Node and the browser. Cost: the page needs a local server (`npm start`), not a double-click.
- **M1: one day of events, then the town idles.** After `events.json` ends, citizens wander and god powers still work. M2 loads the next day. Cost: no endless scripted drama loop.
- **M1: prayer answers fire their power but don't branch the story.** Consequences come back in M2 via `pending.json`. Cost: the election result is fixed in data.
- **M1: added `elect` event and `glitch` power.** The election and Ada's glitch had no data form. Cost: two more things for the Director prompt to know.
- **M1: looks, goals and secrets live in `world.json` for now.** `citizens/<id>.md` arrives with the Director in M2. *(Still true after M2: the Director reads them from `world.json`.)*
- **M2: a built-in storyteller writes any day Claude didn't.** Storylets (scenes with a condition and weight) read moods, grudges, faith and yesterday's god moves. Days never run out, offline or rate-limited. Cost: storyteller days are less surprising than Claude's.
- ~~M2: faith is the game (miracles cost faith).~~ Replaced: Alex wants no punishment for the player.
- **God is never punished.** All powers are free and spammable (only one dinosaur/tornado/party at a time, so they read on screen). Faith only goes up from miracles and granted prayers; it drifts down only from story (Ada's science). Ignoring a prayer costs nothing.
- **Art comes from `assets/manifest.json`; game logic stays on the old 320×200 grid.** Art is 640×400 (2×), drawn through a 2× canvas transform, screen is 4×. No coordinate in the game logic had to change. Cost: a game unit is two art pixels, so code-drawn particles look chunkier than sprites. Missing art falls back to the old code-drawn shapes for characters.
- **Chaos powers live in the renderer, not the engine.** Meteor, dinosaur, tornado, frogs, party and zombies are visual effects with local, temporary state (craters are painted onto the background). The engine only lists their names so the Director and prayers can use them. Cost: they don't persist across reloads, except what they caused through events.
- **M2: the browser saves your town in localStorage** and only switches to the server's world when the server is further along. Cost: browser and server worlds can drift until M3 sends god moves to the server.
- **M2: Director state is "world at the start of the day" + "that day's events".** A run applies today, then writes tomorrow. The browser can load both files and play from the morning.
- **Story lives in `docs/story-bible.md` and in storyteller arcs.** Six arcs (pie war, recount, bell tower, IPO, Dear Byte, the edge) play as chapters, up to two arcs a day, mixed with emergent drama. Love is first-class: `romance` events (crush, date, couple, breakup, wedding) and `chapter` events, with couples and arc progress saved in `world.json`. Pairs that belong to an arc wait for it, so the big moments happen on screen. The Director gets the whole story bible in its prompt.
- **Regular names, ids unchanged.** Alex wanted everyday names: George, Rose, Dr. Emily, Sarah, Mike, Jake, Father Tom, Lisa, Gary the alien. Only display names and story text changed; ids (gus, rosa, …) stay so the art files and saves keep working. Old browser saves are dropped (new save key).
- **Romance is man–woman only (Alex's call, for now).** Citizens have a `gender`; the engine drops any romance event between two citizens of the same gender, including from the Claude Director. Rose and Lisa are rivals turned friends.

