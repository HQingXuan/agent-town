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

- **AI Town became Car Town (Alex, 2026-12-17).** Followed `docs/car-town-plan.md`, with one change from Alex: no humans at all. The residents *are* cars (George is the limo, Rose is the pie truck), so `drivers` became `residents` with a `model`, and the player's cars live in `garage`. Ids (gus, rosa, …) and names stayed; Hank (semi) and Betty (bus) joined. Human sprites and portraits were deleted; the code draws every vehicle until the new car art lands.
- **13 body shapes, 16 models.** kei, hatch, sedan, suv, pickup, van, coupe, muscle, super, limo, bus, semi, monster. All names are made up. A new model can reuse a shape with a new paint, so inventions don't need new art.
- **Engine decides races and money.** `race()` and `grandPrix()` are seeded; the renderer only animates the times. Player actions go through `act()`, which never lets coins, fuel or condition leave their range (tested with 10,000 random actions). Cost: the browser can't fake a win, and a Director day can't pay out coins.
- **Art is optional and recolored.** `src/sprites.js` loads `assets/cars/<shape>.png` (4 frames, 48×48) and `<shape>_side.png` (2 frames, 128×64) from the manifest and swaps the magenta paint keys for each car's paint. Missing shapes fall back to code. Cost: art must use the exact key colors.
- **Renderer stayed one module** (plus `sprites.js`) instead of the six files the plan suggested. Cost: `render.js` is long; split it when CT3 adds more screens.
- **Car art wired in, races made playable (Alex: "make this game really freaking good").** ChatGPT's 26 sheets load from the manifest and are drawn 1.5× in town and side-on in the garage, showroom and race screen. Races became a fixed-step drag sim in the engine (4 gears, shift zone, one nitro); the browser plays it live and the engine replays the recorded inputs, so the result can't drift from what you saw. NPC skill now means shift accuracy. Cost: a race takes ~1,500 sim steps per car (fine for a bracket of 8).
- **Player can win the Grand Prix.** A 3-race gauntlet via `act('gp-enter')` + `act('race', gp)`; winning sets `world.champion = 'player'`. Declining lets the NPC bracket run as before. The town pauses while you race.

## 2026-12-18: 3D town, simple races
ChatGPT delivered 2D sprite sheets only (no .glb/.gltf/.obj in any branch). Alex wants 3D, so the town and the 13 car shapes are procedural low-poly Three.js (src/view3d.js, r187 vendored). The 2D renderer stays as the fallback when WebGL is missing, which also keeps the Node smoke test working. Races are no longer hands-on: countdown, chase cam, results card. Player skill scales with level (0.45 + 0.03/level, max 0.85).

## 2026-12-23: orders, barn finds, seasons and weekly boosts
Alex found nothing to do after a few minutes of buying cars and setting routes, and chose all four proposed systems.
- **Orders borrow cars.** A dispatched car keeps its regular slot and returns by itself. Loads pay normally and only the bonus is timed, so a missed order never punishes.
- **Every trip cut short pays its share.** A trip interrupted by an order, a Recall or a new route pays its finished share, rounded down, and wears the car by the same share, so repeated sending never earns more. It does not count as a delivery for barn finds. Cost: a Recall is no longer a choice with a price.
- **Working cars race and get serviced in place.** The trip keeps its progress and only a sale needs a Recall. Cost: keeping a spare car for races no longer matters.
- **The season replaced free races and the Grand Prix.** One race per simulated minute ends the endless prize farming. Races stay automatic; the choices are car, tires and sponsor.
- **Growth gets dearer.** Without rising prices a scripted player filled the fleet in under ten minutes. Cost: late-game cash still has little to buy beyond upgrades.
- **All luck comes from `town.seed`.** Saves replay the same and the tests are deterministic.

## 2026-12-24: free camera
- **The 3D town has a perspective camera that orbits a point on the ground** (`orbitCamera` in `src/regions.js`, no OrbitControls). Cost: the flat 2D fallback keeps its own `townCamera`, so there are two sets of camera rules, and the plain edges of the ground are now visible until scenery catches up.

## 2026-12-24: scenery beyond the plots
- **The coast, hills and rail line stay in place during expansion.** A preview or purchase swaps out the ordinary streets on that land. Cost: both versions of a visited neighborhood stay in memory. Distant scenery shares instanced primitives and skips the shadow pass.
- **Business fronts face the avenue and share one model per trade.** Instanced walls, shelves and equipment keep draw calls low. Cost: repeated businesses have identical interiors, and the display cars on the lift and production line are fixed scenery.
- **The camera eye rises over building boxes measured as they are drawn**, with a ramp so it never jumps, and the chosen tilt is untouched. Cost: boxes are generous and the line of sight isn't checked, so a tall neighbor can still hide part of the view, and new scenery buildings need a `solid()` call.

## 2026-12-24: four more districts
- **A district is one east-west street plus the corners (`via`) a car turns at to reach it.** Routes, the 2D map, both cameras and the menus read the same data, and tests check that every trip stays on drawn road with nothing in the way. Cost: streets can't run north to south, and all routes are flat, so a raised road can only be scenery.
- **Scenery standing on land for sale belongs to that district** and disappears with the purchase, including the island where Akari Bay is reclaimed. Cost: `land` in `src/regions.js` must cover everything a district replaces, and the hills keep a flat clearing for Yukimori Onsen even before it is bought.
- **The railway through Sakuragawa runs on a low viaduct.** The only way south crosses the tracks, and trains would have driven through the delivery cars. Cost: the center looks a little different for everyone, and steep ramps start at the edge of town.
- **The sea bridge continues the avenue** and has its own link for a town without Aoba Port. Cost: three small pieces of scenery depend on which of the two districts is owned.
- **New districts cost $25,000 to $160,000 and pay more per minute the farther they are** (1.18 to 1.35 times a Sakuragawa trip). A scripted player over five seeds buys them after about 7, 10, 15 and 19 simulated minutes; a casual one after 11, 14, 19 and 23. Any order ends at a similar income, and rising building and car costs stay below a minute of late income, so no cost rule changed. Cost: the fleet limit is reached with about 14 businesses, so the last plots are for variety, not profit.
- **Zooming all the way out centers the owned land.** Cost: panning narrows over the last fifth of the zoom.

## 2026-12-24: cargo and passengers
Alex asked to separate cargo and people, with trucks best at one and buses and limos at the other.
- **Every car does both kinds of work, with one number for each** (`FITS` in `src/data/economy.js`), and earns 25% more at the passenger place made for it. Cost: nothing is forbidden, so a player can leave a bus on cargo and earn little.
- **Only the bus lost cargo pay (1.5 to 0.75).** The plan had limos low on cargo too, but no other owned car should lose money, so they stay at 1. SUVs (1.25 to 1.4) and monster trucks (1.25 to 1.5) went up, because nothing made them worth buying. Cost: a limo does cargo as well as a sedan.
- **Passenger orders count passengers, and cars have seats.** A bus fills a school trip in a few runs at a low fare each; a limo carries six. Cost: two units for orders, loads and passengers.
- **An order takes a place first, then a kind that suits it.** One taxi stand among ten cargo businesses gets about one order in eleven. Cost: school trips and weddings are rare until there are more passenger places.
- **"Big rig week" covers buses and limos as well**, so no boost was added and boosts in old towns do not favor cargo. Cost: small cars still have no speed boost of their own.
- **Saves carry `rules: 2`.** An older one loads unchanged, tells the player once about a bus on cargo, and a bus already on an order still counts as 1.5 loads until it returns. Cost: a small upgrade step in `loadTown` to keep.
- **Prices were tuned on 80 seeds for each of three simulated players.** A limo at the hotel earns 10% less than an Iron Ox at an air cargo hub, and the same once its engine is upgraded. Cost: the simulated players still favor cargo, about 5 of 6 businesses for the keen one, and rarely build taxi stands, which nearly tie with depots.

## 2026-12-24: town goals, prizes and fleet commands
Late money had nothing left to buy after about half an hour. Alex asked for more to do.
- **Goals live outside the engine.** `src/goals.js` wraps `act` and `tick` and reads what happened. Cost: code that calls the engine directly is not counted.
- **Race goals score points, not wins.** Legend Cup rivals improve forever, so a goal that needs a win would become impossible in an old town. Cost: some race goals can be reached by losing often.
- **Everything new is saved under `town.goals`,** made the first time an older town opens, with credit for what that save still shows. Cost: old orders were never recorded by kind and start at zero.
- **Projects cost minutes of income, not fixed sums,** so they stay worth saving for. The first payment fixes the price, and money added stays with its project. Cost: a richer town pays more for the same stage.
- **Prizes after the first league are 3.5 to 5% of a minute's income.** Racing earns a regular player about 7 to 11% of income after minute 10, and about 5% between minutes 30 and 45. Cost: prize amounts change as the town grows.
- **A fleet command does exactly what its preview showed, or nothing.** Cost: a preview left open is redrawn when the town changes.
- **The Goals tab waits for the first paid trip, and the guide names a goal only when nothing else needs attention.** Cost: a player who never opens the tab learns about goals from messages.
- **The game says that town projects are not on the map yet.** `DRAWN` in `src/goals-view.js` removes those lines once they are.
- **A repainted car becomes a new object,** because the 3D town paints a car only when it first sees it.

## 2026-12-24: sound and music
- **All sound is made in code with Web Audio, from data in `src/data/sounds.js`.** No files to load or license. Cost: it sounds stylized, and a change needs a listener, because tests only check levels and rules.
- **One moment makes one sound.** Whatever happens in the same step of the game rings together and only the most important is heard, so an old town with many goals reached plays one fanfare. Cost: building the plot that completes a goal plays the goal and not the hammer.
- **Pause silences everything, including the player's own actions.** Cost: building while paused gives no sound.
- **Race day music lasts one piece,** because a race waits for the player as long as they like.
- **Music and variations use their own dice, started from `town.seed`,** and never `roll(town)`. Sound cannot change what happens in a town.
- **The volume sliders are a native popover beside the mute button.** Cost: browsers from before 2024 show them open all the time.

## 2026-12-25: a parking space with every expansion
A player who expanded their sites ran out of cars to fill them: 36 places but 18 cars with two districts.
- *(Replaced the same day, see below.)* **Every site expansion adds one fleet space,** so the limit (12, plus 6 a district, plus 1 an expansion) always stays above the places at the sites, extra docks aside. It is worked out from the sites, so saves need no change. Cost: up to 132 cars. Over 12 seeds a simulated player reaches about 90 cars instead of 48 and earns about 70% more after half an hour. The first ten minutes, the pace of goals and the last district do not change, so prices stayed as they were.
- **Removing an expanded site takes its fleet spaces but no cars.** Cost: the player can own more cars than the limit and cannot buy until there is room again.
- **A regular car rests in its own space for 15% of the trip and drives a little faster on the way,** so time and pay stay the same. Cost: cars helping with an order, and those at an extra dock, still turn around without stopping.

## 2026-12-25: a fixed fleet limit
Players still ran out of cars: each Extra dock boost adds a place at every business but no fleet space, so a full town had 210 places and 132 cars.
- **A town holds 36 cars, plus 30 for each district,** five for every business plot whatever the player builds or chooses. Rising car prices are the real limit. Over 6 seeds the first half hour of a simulated player is the same; after an hour it earns about twice as much and owns about 190 cars. Cost: a fleet limit is hardly ever felt, and the income of a very old town keeps growing.
- **Parked cars without a free space are not drawn.** Cost: a player with many idle cars sees fewer on the map than in the list.
- **Above 30 cars the player can hide them all on the map,** along with the payouts that pop up there. The choice is saved with the town as `hideCars`. Cost: one more button in the Fleet tab.
