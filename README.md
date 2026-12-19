# Car Town

A cozy pixel town where every resident is a car. You run a run-down garage by the river: send your cars on jobs for coins, repair and upgrade them, rescue wrecks from the junkyard, and race the town's rivals on the drag strip. Whoever wins the Grand Prix runs the town.

Claude writes each town day (who races whom, who's in love, what falls from the sky). When a car invents something, Codex builds it as real code. The plan is in `docs/car-town-plan.md`.

## Play

```bash
npm start   # python3 -m http.server 8000
```

Open http://localhost:8000/demo/car-town.html. On a Mac you can instead double-click `play.command`, which starts the server and opens the game. (Opening the HTML file directly won't work, because browsers block modules on `file://`; the page says so if you try.)

- **Jobs.** Press 💼 Job on a car, then click a shop with a green `$`. The car drives there, works, drives home, and you tap the coin bubble. Jobs cost 1 fuel; fuel refills over time or at the Gas station.
- **Garage.** Repair 🔧, upgrade engine ⚙, turbo 💨, tires 🛞 and weight 🪶 (5 levels each), sell, or build more bays.
- **Showroom.** 16 original models in 13 body types: kei car, hatchback, sedan, SUV, pickup, van, sports coupe, muscle car, supercar, limo, city bus, semi truck and monster truck. Levels unlock them.
- **Junkyard.** Pay 150 coins to rescue a random wreck (sometimes legendary).
- **3D town.** The town and every car are low-poly 3D, built in code with Three.js (vendored in `vendor/three`, no build step). Without WebGL the game falls back to the 2D pixel art.
- **Races are quick.** 🏁 Race picks the closest rival, and rivals send challenge, offer and sponsor cards. A 3‑2‑1‑GO countdown plays, the camera chases the cars down the strip, then a results card shows both cars and times. Your driver gets better as you level up; upgrades and repairs matter most.
- **Grand Prix every third day.** Enter with your fastest car and beat three of the town's best in a row. Win all three and *you* run Car Town (crown on your garage, +500 coins).
- 🔊 Engine sounds, launch lights and coin dings are synthesized in the browser (mute button in the top bar).
- **The town lives.** Ten talking cars with secrets, feuds, love and six story arcs. Chaos happens: meteors, a dinosaur on the strip, frog rain (jobs pay ×2), floods, UFOs, tornadoes that drop wrecks in your garage. You are never punished for saying no.
- Saved in the browser. 🔄 New town starts over.

## The Director (Claude writes each day)

```bash
npm run director        # apply today, ask Claude for tomorrow, write state/
```

It runs `claude -p` (Claude Code, signed in). If Claude fails or returns junk, the built-in storyteller (`src/storyteller.js`) writes the day. Every 3 hours on the server:

```cron
0 */3 * * * cd ~/agent-town && node src/director.js --commit && git push
```

## Repo

| Path | What |
|---|---|
| `demo/car-town.html` | Page shell for the game (`demo/ai-town.html` redirects here) |
| `src/data/cars.js` | Car catalog: models, classes, stats, prices, unlock levels, body shapes |
| `src/data/economy.js` | Every economy number |
| `src/engine.js` | Events (validate, apply), races, Grand Prix and player actions (`act`); shared by Node and the browser |
| `src/render.js` | Town, road graph, driving cars, garage UI, race screen, chaos fx, event player, save |
| `src/sprites.js` | Vehicle drawing (code shapes, or art from `assets/manifest.json` recolored to the car's paint) |
| `src/storyteller.js` | Writes a day from the world's state, no AI needed |
| `src/director.js` | Asks Claude to write the next day; storyteller fallback |
| `state/world.json` | Town at the start of the day: player, garage, residents, junkyard |
| `state/events.json` | That day's events |
| `docs/car-town-plan.md` | The conversion plan |
| `docs/story-bible.md` | Residents, secrets, love web and arcs |
| `docs/art-brief.md` | Vehicle art brief (sizes, sheets, paint key) |
| `assets/preview/car-shapes.png` | Every body shape as the code draws it today |
| `tests/` | Engine and story tests, plus a headless smoke run of three game days |

## Test

```bash
npm test
```

Needs Node 18+. No dependencies.
