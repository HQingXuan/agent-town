# Car Town: conversion plan for agent-town

> Turn AI Town into **Car Town**, a cozy pixel town where you run a garage. You collect cars, drive jobs for coins, repair and upgrade them, rescue wrecks from the junkyard, and race rival garages. Claude writes the town's daily drama. Codex builds a new car or part every night.

This plan is written for coding agents (Claude Code and Codex) working in `HQingXuan/agent-town`. Read all of it before you start a milestone. Commit and push straight to `main`.

---

## 0. Ground rules for agents

1. **Push straight to `main`.** No branches or pull requests needed. Pull before you start, and push small commits often.
2. **Small commits.** One commit per task, so `git revert` can undo any one of them.
3. **All art, names and car models are original.** Do not copy anything from Car Town, Car Town Streets, NotCTS, Cartopia or any real car brand: no logos, sprites, car names, UI or text. Real brand names (Ford, Toyota, …) are not allowed. Use made-up models such as "Mochi Mini" or "Comet GT".
4. **Keep the architecture.** Plain ES modules, no build step, no new runtime dependencies. `src/engine.js` stays DOM-free and shared by Node and the browser.
5. **The engine is the only authority.** The Director (Claude) proposes events, and the engine validates and resolves them. The Director never decides who wins a race or how many coins someone gets.
6. **Tests first-class.** `npm test` must pass before every push. Add tests for every new event type, every action and the race formula.
7. **No secrets in the repo.** Nothing from `.env`, logs, server IPs or session links. Remove `Claude-Session:` trailers from commit messages.
8. **Escape all text** that reaches the DOM (`esc()` in `src/render.js`). Director text is untrusted.
9. **Log decisions** in `docs/decisions.md`, one bullet per decision with its cost.
10. **Commit messages** are a one-line subject plus a few short bullets.

---

## 1. What changes, in one table

| AI Town today | Car Town |
|---|---|
| You are a god | You are a garage owner |
| 12 god powers | Player actions: job, repair, upgrade, race, buy, sell, rescue |
| Citizens walk the streets | Cars drive the road graph; drivers ride inside |
| Prayers (yes/no cards) | Challenges and offers (accept/decline cards) |
| Faith score | Reputation (fans) |
| Inventions (Codex builds an item) | New cars and parts (Codex builds them nightly) |
| Daily Byte newspaper | Kept as **Pit Stop Press** |
| Election every 3 days | **Grand Prix** every 3 days |
| Chaos powers (meteor, dino, tornado, frogs) | Kept as **town chaos events** the Director can trigger: they block roads, damage cars or cancel races |
| Romance and arcs | Kept: rival drivers still have love, feuds and arcs |

Everything in `src/engine.js`, `src/director.js`, `src/storyteller.js` and the tests keeps its shape. Only the content changes.

---

## 2. File-by-file plan

| File | Action | Notes |
|---|---|---|
| `src/engine.js` | **Rewrite content, keep shape** | New event types, `act()` for player actions, `race()` resolver, economy clamps |
| `src/data/cars.js` | **New** | Car catalog: models, classes, base stats, prices, unlock level |
| `src/data/economy.js` | **New** | Every number from section 5 in one place |
| `src/render.js` | **Split** into `src/render/` | `map.js`, `cars.js`, `ui.js`, `race.js`, `fx.js`, `main.js`. Delete god-power code. Keep chaos fx |
| `src/storyteller.js` | **Rewrite storylets** | Rival challenges, sponsor deals, breakdowns, junkyard arrivals, Grand Prix |
| `src/director.js` | **Edit prompt** | New schema, Car Town bible, player's garage summary |
| `state/world.json` | **New schema** | Section 3 |
| `state/events.json` | **New sample day** | Must fully validate |
| `demo/ai-town.html` | **Rename** to `demo/car-town.html` | Keep a redirect page at the old path |
| `docs/story-bible.md` | **Rewrite** as Car Town bible | Same tone, new world |
| `docs/art-brief.md` | **Add a cars section** | Section 8 |
| `assets/manifest.json` | **Extend** | `cars`, `buildings` (new ones), `ui` (garage, race) |
| `tests/engine.test.js` | **Rewrite** | New events and actions |
| `tests/race.test.js` | **New** | Race determinism and fairness |
| `tests/economy.test.js` | **New** | Coins never negative, prices match `economy.js` |
| `tests/story.test.js` | **Update** | Storyteller day is fully valid for 30 seeded days |
| `tests/smoke.js` | **Update** | Headless run of `demo/car-town.html` |
| `README.md` | **Rewrite** | How to play Car Town |

---

## 3. Data model (`state/world.json`)

```json
{
  "day": 1,
  "hour": 7,
  "player": {
    "name": "You",
    "coins": 300,
    "xp": 0,
    "level": 1,
    "fuel": 10,
    "fuelAt": 0,
    "rep": 10,
    "trophies": 0,
    "garageSlots": 3
  },
  "cars": [
    {
      "id": "c1",
      "model": "mochi-mini",
      "owner": "player",
      "driver": null,
      "paint": "#e74c3c",
      "condition": 80,
      "up": { "engine": 0, "turbo": 0, "tires": 0, "weight": 0 },
      "location": "garage",
      "wins": 0,
      "losses": 0
    }
  ],
  "drivers": [
    {
      "id": "gus",
      "name": "George",
      "role": "Mayor, owns Big George Motors",
      "skill": 55,
      "mood": 70,
      "rel": { "rosa": 40 },
      "garage": "george-motors",
      "goal": "Win the Grand Prix to win back the town",
      "secret": "his limo has a hidden nitro tank",
      "lines": ["Nobody passes George."],
      "gender": "m"
    }
  ],
  "garages": [
    { "id": "george-motors", "name": "Big George Motors", "owner": "gus", "tier": 2 }
  ],
  "places": ["garage", "showroom", "parts", "gas", "junkyard", "diner", "news", "hall", "track", "park", "market"],
  "businesses": [
    { "id": "diner", "name": "Rose's Diner", "tier": 1, "unlock": 1 }
  ],
  "junkyard": [{ "model": "rusty-pickup", "condition": 18 }],
  "unlockedModels": ["mochi-mini", "rusty-pickup"],
  "couples": [],
  "arcs": {},
  "pending": []
}
```

**Rules**

- `cars[].owner` is `"player"` or a driver id. Rival cars live in the same list.
- `drivers` replaces `citizens`. Keep the ids (`gus`, `rosa`, `ada`, `pip`, `clawd`, `dex`, `lou`, `mina`) so the art and saves keep working. Display names stay George, Rose, Dr. Emily, Sarah, Mike, Jake, Father Tom and Lisa.
- `places` keeps the old ids where a building survives (`diner`, `news`, `hall`, `park`, `market`) and adds `garage`, `showroom`, `parts`, `gas`, `junkyard`, `track`.
- Bump the save key to `car-town-save-v1`.

### Car catalog (`src/data/cars.js`)

```js
export const CLASSES = { C: 1, B: 1.5, A: 2.5, S: 4 }; // price and repair multiplier
export const CARS = {
  'rusty-pickup': { name: 'Rusty Pickup', class: 'C', power: 70,  grip: 3, weight: 1500, price: 0,    unlock: 1, rarity: 'common',    shape: 'pickup' },
  'mochi-mini':   { name: 'Mochi Mini',   class: 'C', power: 80,  grip: 5, weight: 850,  price: 400,  unlock: 1, rarity: 'common',    shape: 'hatch'  },
  'tofu-van':     { name: 'Tofu Van',     class: 'C', power: 90,  grip: 4, weight: 1400, price: 500,  unlock: 2, rarity: 'common',    shape: 'van'    },
  'bumble-hatch': { name: 'Bumble Hatch', class: 'B', power: 130, grip: 6, weight: 1000, price: 1200, unlock: 3, rarity: 'common',    shape: 'hatch'  },
  'comet-gt':     { name: 'Comet GT',     class: 'A', power: 240, grip: 7, weight: 1250, price: 4000, unlock: 6, rarity: 'rare',      shape: 'coupe'  },
  'pie-truck':    { name: 'Pie Truck',    class: 'B', power: 150, grip: 4, weight: 1700, price: 1500, unlock: 4, rarity: 'rare',      shape: 'van'    },
  'big-limo':     { name: 'Big Limo',     class: 'A', power: 260, grip: 5, weight: 2100, price: 5000, unlock: 8, rarity: 'rare',      shape: 'limo'   },
  'thunder-x':    { name: 'Thunder X',    class: 'S', power: 480, grip: 9, weight: 1150, price: 15000, unlock: 12, rarity: 'legendary', shape: 'super'  },
};
```

Shapes map to sprite sets: `hatch`, `pickup`, `van`, `coupe`, `limo`, `super`. A new model may reuse a shape with a new paint, so Codex can add cars without new art.

---

## 4. Events (Director output, `state/events.json`)

Every event has `at` (0 to 1) and `type`. The engine drops anything unknown, malformed, or about an unknown id. Text is at most 140 characters. A day holds at most 60 events.

| type | fields | effect |
|---|---|---|
| `say` | who, text | Bubble over the driver's car |
| `drive` | car, to | NPC car drives to a place (replaces `move`) |
| `mood` | who, delta, why? | Driver mood |
| `rel` | a, b, delta | Rivalry or friendship |
| `headline` | head, sub? | Pit Stop Press |
| `rumor` | about, chain | Kept as is |
| `race` | a, b, track | NPC vs NPC race. **Engine resolves the winner** |
| `challenge` | who, car, stake, text | Card to the player: race my `car` for `stake` coins. Accept or decline |
| `offer` | who, car, price, text | Card: a driver offers to buy one of the player's cars |
| `sponsor` | who, coins, days, text | Card: a sponsor pays coins per win for some days |
| `breakdown` | car | An NPC car breaks down (smoke, tow truck) |
| `junk` | model, condition | A new wreck arrives at the junkyard |
| `chaos` | name, target? | `meteor`, `dinosaur`, `tornado`, `frogs`, `flood`, `ufo`, `party`. Visual plus effects in section 6 |
| `grandprix` | entrants | Every third day. The engine runs a bracket |
| `invent` | who, id, spec | Queues a Codex task for a new car or part |
| `romance` | a, b, stage | Kept as is |
| `chapter` | arc, n | Kept as is |

**Removed:** `power`, `prayer`, `elect`, `faith`, `move`. Prayers become `challenge`, `offer` and `sponsor`. Faith becomes `rep`.

---

## 5. Player actions and economy (`src/data/economy.js`)

The player acts in the browser through `engine.act(world, action, seed)`. It returns `{ ok, world, result, reason }`. It never throws, and it never leaves coins, fuel or condition out of range.

| Action | Cost | Gain | Notes |
|---|---|---|---|
| `job` (car → business) | 1 fuel | `20 × tier` coins, `5 × tier` xp | Takes `30 s × tier` of real time. Car condition −2 |
| `repair` | `2 × (100 − condition) × classMult` coins | Condition 100 | At the garage |
| `upgrade` (engine/turbo/tires/weight) | `base × 1.8^level` | One level, max 5 | base: engine 150, turbo 250, tires 100, weight 120 |
| `race` (vs a rival) | 1 fuel | Win: `50 + 30 × rivalTier` coins, +3 rep. Lose: 10 coins | Condition −5 on win, −8 on loss |
| `buy` (showroom) | catalog `price` | A car | Needs a free garage slot and the unlock level |
| `sell` | — | `price × (0.4 + 0.6 × condition / 100)` | |
| `rescue` (junkyard) | 150 coins | Random wreck: 70% common, 25% rare, 5% legendary, condition 15–35 | |
| `paint` | 50 coins | New color | |
| `slot` (more garage space) | `500 × slots` | +1 slot | |

- **Fuel:** max 10, +1 per minute of real time (`fuelAt` stores the last refill). The gas station's level raises the max later.
- **Breakdowns:** a car under 20 condition has a 10% chance to break down on each job. A tow costs 40 coins.
- **Levels:** next level at `100 × level^1.5` xp. Each level unlocks a model or a business.
- **Grand Prix:** every third day, 8 entrants, single elimination. The winner gets `500` coins and a trophy.

### Race formula (`engine.race(carA, carB, seed)`)

```text
power  = base.power × (1 + 0.08·engine + 0.12·turbo)
grip   = base.grip + tires
weight = base.weight × (1 − 0.04·weight)
cf     = 0.6 + 0.4 · condition / 100          // condition factor
skill  = driver.skill / 100 (player: 0.5)
accel  = power · cf · (1 + 0.03·grip) / weight · 40
time   = sqrt(2 · 400 / accel) + reaction      // 400 m strip
reaction = 0.15 + 0.35 · (1 − skill) · rng(seed)
```

The lower time wins. The same seed always gives the same result. `seed = day × 1000 + raceCounter`. The renderer only animates the times the engine returns.

---

## 6. Chaos events

Keep the existing fx (meteor, dinosaur, tornado, frogs, flood, ufo, party). They come from the Director or the storyteller, never from a player button.

| chaos | effect in the engine |
|---|---|
| `meteor` | One random car −30 condition. A crater blocks a road tile for the day |
| `dinosaur` | All races at `track` are cancelled today |
| `tornado` | Moves one junkyard wreck to the player's garage for free |
| `frogs` | Every job pays ×2 for the rest of the day |
| `flood` | The lower road is closed and jobs there are paused |
| `ufo` | Abducts one NPC car for the day |
| `party` | +5 rep, all drivers +10 mood |

---

## 7. Renderer plan (`src/render/`)

**Map (`map.js`).** Keep the road grid (vertical x = 48, 160, 264 and horizontal y = 64, 136 on the 320×200 logic grid) and the river. Replace buildings:

| Slot (old) | New building |
|---|---|
| `apart` | **Your Garage** (3 bays, doors open when a car enters) |
| `inc` | Showroom (glass front, a spinning car) |
| `lab` | Parts Shop |
| `bar` | Gas Station (pumps, price sign) |
| `church` | Junkyard (crane, stacked wrecks) |
| `hall` | City Hall (Grand Prix banner) |
| `news` | Pit Stop Press |
| `diner` | Rose's Diner (job business) |
| `house` + bottom strip | Drag strip along the river, start lights, grandstand |

**Cars (`cars.js`).** Build a road graph from the grid: nodes at intersections and building doors, edges along roads. Cars drive on the right-hand lane, 2 px off the center line. Sprites have 4 directions. Speed scales with power. Driving puffs exhaust, and a broken car smokes. Cars yield at intersections (simple: wait if another car is within 6 px ahead in the same lane).

**UI (`ui.js`).**
- HUD: coins, fuel bar with a refill timer, level and xp, rep, trophies, day and time.
- Garage panel: one card per car with sprite, name, class, power/grip/condition bars and buttons for Job, Repair, Upgrade and Race.
- Showroom, Parts and Junkyard open as modals from the building click.
- Cards for challenge, offer and sponsor reuse the prayer card UI.
- Pit Stop Press reuses the newspaper.

**Race screen (`race.js`).** Side view, full width. Grandstand, start tree lights (3 ambers, then green), two cars, speed lines, finish flag, and the winner's time. Animate `x(t) = ½·accel·t²` until each car's engine time. Skip the animation with reduced motion.

**Jobs.** Each business shows a `$` bubble when a job is ready. Clicking a car, then a business, sends the car there. A progress ring shows over the building. When it's done, a coin bubble pops and the player taps it to collect.

---

## 8. Art brief additions (`docs/art-brief.md`)

- Same style as the town: cozy pixel art, original, hard pixels, one palette.
- **Top-down cars:** 16×16 px per frame, 4 directions (N, E, S, W), 2 frames each (wheel turn). One sheet per shape: `assets/cars/<shape>.png` (8 frames wide). Paint areas use one pure key color (#ff00ff) so code can recolor them.
- **Side-view cars** for the race screen: 48×24 px, 2 frames per shape: `assets/cars/<shape>_side.png`.
- **New buildings:** garage, showroom, parts shop, gas station, junkyard, drag strip, at the sizes of the slots they replace.
- **UI:** coin, fuel can, wrench, trophy, start lights, checkered flag.
- **FX:** exhaust puff, engine smoke, sparks, tow truck.

Until the art lands, the renderer draws code shapes (the same fallback the town uses today).

---

## 9. Story (`docs/story-bible.md`, rewritten)

**Premise.** The town's founding rule is that whoever wins the Grand Prix runs the town. You just opened a run-down garage by the river. Every driver in town wants you to fail, except the ones who want to date you, and Rose, who wants your Mochi Mini.

| Driver | Garage | Car | Wants | Secret |
|---|---|---|---|---|
| George (`gus`) | Big George Motors | Big Limo | Keep winning the Grand Prix | Hidden nitro tank |
| Rose (`rosa`) | Rose's Diner | Pie Truck | Beat George, once | Burned the old bakery to collect the insurance and buy her truck |
| Jake (`dex`) | Jake's Tuning | Bumble Hatch | Build the fastest car alive | Built George's nitro |
| Lisa (`mina`) | The Glitch Racing | Comet GT | Steal the town | Races at night with no lights |
| Dr. Emily (`ada`) | Lab | Thunder X (prototype) | Prove the track is a simulation | Her car is faster than physics allows |
| Mike (`clawd`) | Agents Inc. | A self-driving van | IPO a car company | The van drives him |
| Sarah (`pip`) | Pit Stop Press | Scooter | A scandal per day | Bets on races she reports |
| Father Tom (`lou`) | Junkyard (the old church) | Hearse | Fill the pews | Sells parts from the wrecks at night |

**Arcs (4 to 5 chapters each):**
1. **The Nitro Scandal.** Clues leak that George cheats. It ends at a Grand Prix where Jake has to choose a side.
2. **Pie Truck Glory.** Rose trains to beat George. You can sponsor her.
3. **Ghost Racer.** Someone races the river road at 3 AM with no lights.
4. **Mike's IPO.** Agents Inc. launches a self-driving car, and it keeps driving to the junkyard.
5. **The Edge of the Map.** Dr. Emily's Thunder X reaches the map's edge.
6. **Junkyard Legend.** Father Tom finds a legendary wreck, and everyone wants it.

Every day has one race beat, one love or feud beat, and one absurd beat. You are never punished: declined challenges cost nothing, but drivers remember.

---

## 10. Director and storyteller

**Director prompt changes (`src/director.js`):**
- Replace "god" with "garage owner (the player)".
- Send a garage summary: `player` plus the player's cars (model, condition, upgrades, wins).
- Rules: 25 to 50 events, 3 to 6 headlines, 1 to 3 `race` events, at most 2 cards (`challenge`, `offer`, `sponsor`) spaced 0.2 apart, at most 1 `chaos`, at most 1 `invent`, and a `grandprix` when `day % 3 == 0`.
- "Never state race winners or coin amounts. The engine decides."
- Include the new story bible.

**Storyteller (`src/storyteller.js`):** keep the storylet engine (condition + weight + seeded rng). Rewrite the content: rival trash talk, challenges scaled to the player's best car, sponsor deals once rep ≥ 30, breakdowns for low-condition NPC cars, junk arrivals, and the six arcs.

---

## 11. Milestones

Each milestone lands on `main` as a few small commits. **Owner** means who writes the code. The other agent reviews the pushed commits.

### CT0: Freeze (Claude, 30 min)
- Tag the current `main` as `v1-ai-town`.
- Add this plan as `docs/car-town-plan.md`.
- **Done when:** the tag exists and the plan is in the repo.

### CT1: Data and engine (Codex builds, Claude reviews, 1 to 2 days)
- Add `src/data/cars.js` and `src/data/economy.js`.
- In `src/engine.js`: the new `TYPES`, `validate`, `apply`, `act(world, action, seed)`, `race(a, b, seed)`, `grandPrix(world, entrants, seed)`, and clamps.
- Write the new `state/world.json` and a sample `state/events.json`.
- Tests: `engine.test.js`, `race.test.js`, `economy.test.js`.
- **Done when:** `npm test` passes, the same seed gives the same race result, 10,000 random actions never make coins negative, and the sample day fully validates.

### CT2: Town, cars and garage (Codex builds, Claude reviews, 2 days)
- Split `src/render.js` into `src/render/`.
- New buildings, the road graph, cars that drive, HUD, garage panel and the job loop.
- Delete god powers and actions. Keep the chaos fx module.
- Rename to `demo/car-town.html`.
- **Done when:** you can start, send a car on a job, collect coins, repair it, and see the save survive a reload. The smoke test passes.

### CT3: Races, showroom, parts and junkyard (Codex builds, Claude reviews, 2 days)
- Race screen with the start lights and the animation from engine times.
- Showroom, parts and junkyard modals. Challenge, offer and sponsor cards.
- **Done when:** buy, upgrade, rescue, race and sell all work from the UI, and each one has a smoke-test step.

### CT4: Story (Claude writes, Codex wires, 1 day)
- Rewrite `docs/story-bible.md`, the storyteller storylets and the Director prompt.
- Grand Prix every third day.
- **Done when:** 30 seeded storyteller days are fully valid, and one real `npm run director` run produces a valid day.

### CT5: Art (art brief by Claude; images by an image assistant or Haoqing)
- Extend `docs/art-brief.md` and `assets/manifest.json`.
- The renderer loads sprites, with the code-drawn fallback kept.
- **Done when:** every car shape and building has art, and the fallback still works with `assets/` removed.

### CT6: Nightly inventions (Orca: Claude coordinates, Codex builds)
- An `invent` event creates an Orca task: "Add model `<id>` to `src/data/cars.js` (or a part to `economy.js`) per spec, reuse an existing shape, and add a test."
- Claude reviews it against the spec and the economy balance (price per power within ±20% of the same class).
- At most 1 invention per day.
- **Done when:** a Director day with an `invent` event ends in a pushed commit with a new car in the showroom.

### CT7: Later
- Race friends' ghost cars from a shared JSON file.
- A public read-only town page.
- Phone controls through Orca.

---

## 12. Kickoff prompts

**For Claude (planner and reviewer):**

> Read `docs/car-town-plan.md` in HQingXuan/agent-town. Do CT0. Then write a task list for CT1 as a GitHub issue, with one checkbox per function and test from the plan. Don't write CT1 code. When Codex pushes CT1, review its commits against sections 3–5 of the plan and the ground rules.

**For Codex (builder):**

> Read `docs/car-town-plan.md` in HQingXuan/agent-town. Implement CT1 on `main`: `src/data/cars.js`, `src/data/economy.js`, the engine changes, the new `state/` files and the three test files, exactly as sections 3–5 describe. Run `npm test` until it passes, then commit and push to `main`.

Repeat the same pattern for each milestone: Claude plans and reviews, Codex builds.
