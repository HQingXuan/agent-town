# Car Town

Develop eight empty plots in Sakuragawa (桜川), a fictional Japanese neighborhood, starting with $2,000. The surrounding shops, apartments and commuter line are scenery. You own the town, its businesses and every car on the map. Cars stay parked until you give them work. The other teams appear only on the intertown race strip.

## Play

On macOS, double-click `play.command`. Alternatively, run `npm start` and open [Car Town](http://localhost:8000/demo/car-town.html). The game uses browser modules, so opening the HTML file directly won't work. Python 3 serves the files. The game runs locally without an AI service or build step.

1. Place a **Car factory** on any plot for $600. The town connects it to the road automatically.
2. Open **Fleet → Buy car**. A $300 Rusty Pickup earns 1.5× delivery pay. A $400 Mochi Mini has a better power-to-weight ratio for racing.
3. Build a **Delivery depot** for $300. Choose **Assign route** on a car and select the depot. A new pickup earns $68 every 12.3 simulated seconds. You can watch it travel between the factory and the depot.
4. Expand a business to add a delivery slot and increase pay. Try the fresh market, freight terminal or air cargo hub. Click a building to see its assigned cars and options.
5. **Recall** a car to park it. Recall and reassignment cancel unfinished deliveries. A **Maintenance shop** unlocks repairs, engine and turbo upgrades, tires and weight reduction. Wear slows trips and affects race times.
6. Watch **Orders**. Send any car that qualifies, even from a route. Each load earns normal pay, and finishing in time adds a bonus. Missing an order costs nothing.
7. Every week (150 simulated seconds), choose one of two boosts. Boosts last for the rest of the town.
8. Deliveries sometimes uncover an abandoned car. Restore it in three steps at the maintenance shop, or sell it. Six models can only be found this way, and each hides free upgrades.
9. Open **Race** for the season: pick a sponsor, then meet five rival towns, one race a minute. Read the rain forecast, choose a car and tires. The top two move up a league. Races, orders and restorations earn research points for new parts and town upgrades.

Each delivery business costs 100% of its list price more for every one you already run, and each car costs 15% more for every car you own.

## Expand your town

Choose **Expand town** at the top right of the map to preview two neighborhoods. Once you have a factory and enough cash, buy either one first. You can keep the original eight plots as long as you like.

| District | Price | Plots added | Fleet spaces added |
| --- | ---: | ---: | ---: |
| Momiji Heights (紅葉台), west of Sakuragawa | $1,200 | 6 | 6 |
| Aoba Port (青葉港), east on the bay | $1,800 | 6 | 6 |

With both districts you can develop 20 plots and own 24 cars. Plot numbers follow purchase order. Existing buildings and assignments keep their numbers. The original factory serves every district. Deliveries to the new neighborhoods take 50% longer and pay 65% more per trip before rounding.

Move the camera freely over the town:

- **Zoom:** mouse wheel, trackpad scroll or pinch (toward the pointer), or the map’s **+** and **−** buttons.
- **Rotate and tilt:** drag with the right button. **Q** and **E** also rotate.
- **Move:** drag with the left button, or use **W A S D**.
- **Touch:** one finger moves; two fingers pinch to zoom and twist to rotate.

The camera rises over buildings instead of passing into them, then returns to the angle you chose.

The overview button (⛶) resets the angle and zoom on the current district, and the district names at the bottom left jump there. Zoom out to follow the commuter line from the wooded hills across the bay, past the surrounding neighborhoods and rice fields. At a distance, plot labels become dots.

Zoom in from the avenue to see what each business does, from produce displays at the market to a car on the maintenance lift. The display cars in the bays are scenery. Your fleet parks outside.

Browsers without WebGL keep the flat map: drag, **+**, **−** and overview. Click any vehicle preview in the factory or under **Manage** to see the original side sprite and rotate the 3D model by dragging or pressing the arrow keys.

The game reserves enough money to get your first route running. Income is estimated per simulated minute. Time advances while the game is visible and unpaused. Switch between 1×, 2× and 4× speed. Progress saves to this browser and origin under `car-town-owner-v1`. The old story save is untouched. **New town** asks before replacing the current owner save.

## Code and tests

- `demo/car-town.html` and `demo/town.css` define the game interface.
- `src/engine.js` handles purchases, construction, assignments, payments and race entry. `src/progress.js` runs orders, weekly boosts, barn finds and the season. `src/data/` defines models, costs, orders, boosts, research and leagues.
- `src/map.js` maps saved route progress to road positions. `src/view3d.js` renders the town and intertown strip with vendored Three.js. `src/regions.js` defines the district layout, save compatibility and camera rules. `src/district.js`, `src/neighborhoods.js` and `src/landscape.js` draw the streets, rail line, hillside and harbor. `src/businesses.js` builds the six businesses. `src/vehicles.js` builds the 13 body styles shared by the showroom, streets and races. `src/fallback.js` and `src/sprites.js` support browsers without WebGL.
- `src/render.js` handles controls, saves and the simulation clock. `src/race.js` simulates the 400 m race. `src/race-view.js` replays it.
- The earlier design notes and story bible in `docs/` describe previous versions. The player-owned game uses no resident scripts, daily events or Director.

Run `npm test` with Node 18 or later. No package installation is needed.
