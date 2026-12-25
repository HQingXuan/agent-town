# Car Town

Develop eight empty plots in Sakuragawa (桜川), a fictional Japanese neighborhood, starting with $2,000. The surrounding shops, apartments and commuter line are scenery. You own the town, its businesses and every car on the map. Cars stay parked until you give them work. The other teams appear only on the intertown race strip.

## Play

On macOS, double-click `play.command`. Alternatively, run `npm start` and open [Car Town](http://localhost:8000/demo/car-town.html). The game uses browser modules, so opening the HTML file directly won't work. Python 3 serves the files. The game runs locally without an AI service or build step.

1. Place a **Car factory** on any plot for $600. The town connects it to the road automatically.
2. Open **Fleet → Buy car**. A $300 Rusty Pickup earns 1.5× pay with cargo. A $400 Mochi Mini is better with passengers and in races.
3. Build a **Delivery depot** for $300. Choose **Assign route** on a car and select the depot. A new pickup earns $68 every 12.3 simulated seconds. You can watch it travel between the factory and the depot, where it stops in its own parking space.
4. Expand a business, up to twice, to add a parking space and a place for one more car, and to increase pay. Try the fresh market, freight terminal or air cargo hub, or carry passengers to a taxi stand, bus terminal or grand hotel. Click a building to see its assigned cars and options.
5. The guide under the map always shows one next step you can afford or nearly afford, until you own a second district and a dozen cars. **Recall** a car to park it. Recall and reassignment end the current trip and pay for the finished share. Recalling a car from an order sends it back to its regular route. A **Maintenance shop** unlocks repairs, also for cars at work, plus engine and turbo upgrades, tires and weight reduction. Wear slows trips and affects race times.
6. Watch **Orders**. Send any car that qualifies, even from a route. Cargo orders come from cargo businesses, passenger orders from passenger places. Each trip earns normal pay, and finishing in time adds a bonus. Missing an order costs nothing. When an order interrupts a trip, by starting, finishing or running out of time, you are paid for the finished share.
7. Every week (150 simulated seconds), choose one of two boosts (one of three once you earn the town council). Boosts last for the rest of the town.
8. Deliveries sometimes uncover an abandoned car. Restore it in three steps at the maintenance shop, or sell it. Six models can only be found this way, and each hides free upgrades.
9. Open **Race** for the season: pick a sponsor, then meet five rival towns, one race a minute. Read the rain forecast, choose a car and tires. A working car goes straight back to its route after the race. The top two move up a league. Races, orders and restorations earn research points for new parts and town upgrades. After the first league, prizes and sponsor money grow with your town's income.
10. Open **Goals**, which appears after your first paid trip, for something to aim at beyond the next purchase. Town messages appear below the map.

## Town goals

Three of 34 goals are active at a time, in five chapters. They ask for different ways to play: building up a district, matching cars to their work, restoring every barn find, finishing each kind of order, racing in the rain or with a bus. Goals never run out or fail, and they count what you have already done where the save shows it. **Swap** exchanges a goal for another one; it comes back later.

Rewards are landmarks, special paints, town titles and new choices: a paint booth, team liveries and a third weekly boost. After 18 goals, **town projects** open: parks, a balloon field, an ice garden and more, each built in three stages and then redone in new colors, without end. You can pay in parts. Both are kept in your save and listed under Goals. A landmark appears in your town as soon as you earn it. Projects are not drawn on the map yet.

## Fleet commands

**Fill free places** sends your best parked cars to the best open routes, and **Repair all** repairs the most worn cars first, as far as your cash goes. Both are in the Fleet tab once you own three cars. **Buy and assign** in the factory, or **Buy a car for this place** on a business, buys a car and puts it to work. Each one first shows what will happen and what it costs, and does nothing until you confirm.

## Cargo and passengers

Every car can do both kinds of work. The game marks each place, route, order and car with an icon and the word **Cargo** or **Passengers**. Pay is the place's base pay times the car's number:

| Cars | Cargo | Passengers | Seats | Made for |
| --- | ---: | ---: | ---: | --- |
| Semis | 2× | 0.5× | 2 | |
| Pickups, vans, monster trucks | 1.5× | 0.5× | 2 | |
| SUVs | 1.4× | 0.5× | 4 | |
| Kei cars, hatchbacks, sedans | 1× | 1.3× | 4 | Taxi stand |
| Coupes, muscle cars, supercars | 1× | 1.3× | 2 | Grand hotel |
| Limos | 1× | 1.7× | 6 | Grand hotel |
| Buses | 0.75× | 1.5× | 24 | Bus terminal |

A car earns 25% more at the place made for it. The taxi stand costs $360, the bus terminal $1,500 and the grand hotel $4,500. Seats count toward passenger orders: a bus fills a school trip in a few runs. The guide suggests a suitable car for a free place, and a better place for a car that is on the wrong kind of work.

In a town saved before passenger work existed, a bus on a cargo route keeps its route but earns less than it did. The game says so once and offers a bus terminal. Every other car earns at least as much as before.

Each business costs 100% of its list price more for every one you already run, and each car costs 15% more for every car you own.

## Expand your town

Choose **Expand town** at the top right of the map to preview six districts. Once you have a factory and enough cash, buy them in any order. You can keep the original eight plots as long as you like.

| District | Price | Trip time | Trip pay |
| --- | ---: | ---: | ---: |
| Momiji Heights (紅葉台), west of Sakuragawa | $1,200 | 1.5× | 1.65× |
| Aoba Port (青葉港), east on the bay | $1,800 | 1.5× | 1.65× |
| Inaho Valley (稲穂谷), south among the fields | $25,000 | 2× | 2.35× |
| Akari Bay (灯湾), northeast on reclaimed land | $50,000 | 2.25× | 2.75× |
| Yukimori Onsen (雪森温泉), north in the hills | $90,000 | 2.5× | 3.2× |
| Nagisa Island (渚島), far east over a sea bridge | $160,000 | 3.25× | 4.4× |

Each district adds 6 plots and room for 30 more cars. You can own 36 cars in Sakuragawa alone. With all six districts you can develop 44 plots and own 216 cars. Parked cars that find no space on the map are only in the Fleet tab. Once you own more than 30 cars, **Hide cars** in the Fleet tab takes them all off the map while they keep working. Plot numbers follow purchase order. Existing buildings and assignments keep their numbers. The original factory serves every district. Trip time and pay are compared with a delivery inside Sakuragawa, before rounding.

Move the camera freely over the town:

- **Zoom:** mouse wheel, trackpad scroll or pinch (toward the pointer), or the map’s **+** and **−** buttons.
- **Rotate and tilt:** drag with the right button. **Q** and **E** also rotate.
- **Move:** drag with the left button, or use **W A S D**.
- **Touch:** one finger moves; two fingers pinch to zoom and twist to rotate.

The camera rises over buildings instead of passing into them, then returns to the angle you chose.

The overview button (⛶) resets the angle and zoom on the current district, and the district names at the bottom left jump there (on a phone, swipe the row sideways). A tally like **2/3** on a business means two cars are assigned to its three route places. A green tally marks a free place. Zoom out to follow the commuter line from the wooded hills across the bay, past the surrounding neighborhoods and rice fields. At a distance, plot labels become dots.

Zoom in from the avenue to see what each business does, from produce displays at the market to a car on the maintenance lift. The display cars in the bays are scenery. Your fleet parks outside.

Browsers without WebGL keep the flat map: drag, **+**, **−** and overview. Click any vehicle preview in the factory or under **Manage** to see the original side sprite and rotate the 3D model by dragging or pressing the arrow keys.

The game reserves enough money to get your first route running. Income is estimated per simulated minute from your regular routes, including cars away on an order. The header shortens large dollar amounts. Hover over them for the exact figures, or check your full cash balance in Construction, the factory or Expand town. Purchase prices always show the full amount. Time advances while the game is visible and unpaused. Switch between 1×, 2× and 4× speed. The first click or key press starts the sound. The speaker button mutes everything, and the button beside it opens separate volumes for sounds, places and music, all remembered in this browser. Each district has its own background and music mood, fading to wind as you zoom out. Pausing the game or hiding the tab silences it.

Progress saves to this browser and origin under `car-town-owner-v1`. If you open the game in a second tab, the newest tab keeps the save; the older one stops and offers to reload. The old story save is untouched. **New town** asks before replacing the current owner save.

## Code and tests

- `demo/car-town.html` and `demo/town.css` define the game interface.
- `src/engine.js` handles purchases, construction, assignments, payments and race entry. `src/progress.js` runs orders, weekly boosts, barn finds and the season. `src/data/` defines models, costs, orders, boosts, research and leagues.
- `src/map.js` maps saved route progress to road positions. `src/view3d.js` renders the town and intertown strip with vendored Three.js. `src/regions.js` defines the district layout, the roads between districts, trip terms, save compatibility and camera rules. `src/district.js`, `src/neighborhoods.js` and `src/landscape.js` draw the streets, rail line, hillside and harbor. `src/onsen.js`, `src/valley.js`, `src/island.js` and `src/bay.js` each draw one outer district the first time it is shown. `src/businesses.js` builds the businesses. `src/vehicles.js` builds the 13 body styles shared by the showroom, streets and races. `src/fallback.js` and `src/sprites.js` support browsers without WebGL.
- `src/data/ladder.js` lists the goals, rewards and projects. `src/goals.js` holds their rules and wraps the engine's `act` and `tick`, so the page must use those two from there. `src/prizes.js` sets race prizes, `src/commands.js` plans and confirms fleet commands, and `src/goals-view.js` returns their markup.
- `src/guide.js` picks the guide's next step. `src/render.js` handles controls, saves and the simulation clock. `src/race.js` simulates the 400 m race. `src/race-view.js` replays it.
- `src/data/sounds.js` holds every sound, place and tune as data. `src/score.js` decides what should be heard, and `src/sound.js` plays it with Web Audio. A new player command needs a line in `COMMANDS` and a new kind of town news one in `NEWS`; `npm test` reports a command without a sound.
- The earlier design notes and story bible in `docs/` describe previous versions. The player-owned game uses no resident scripts, daily events or Director.

Run `npm test` with Node 18 or later. No package installation is needed.
