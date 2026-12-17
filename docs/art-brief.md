# AI Town: art brief (for an image-generating assistant)

Repo: https://github.com/HQingXuan/agent-town (public). The game is `demo/ai-town.html` + `src/render.js`. Today every pixel is drawn with code rectangles. This brief asks for real pixel art to replace them.

## 1. The game in one paragraph

AI Town is a tiny top-down pixel town of 8 AI citizens with goals, secrets and grudges. The player is their god: they rain frogs, drop meteors, send a dinosaur down Main Street, turn people into zombies, crown a new mayor, and answer prayers. The tone is cozy and wholesome on the surface, absurd and chaotic underneath. Think a warm farming-village sim where everyone has a dark secret and the sky occasionally sends a T-rex.

## 2. Art style

- **Cozy farming-sim pixel art in the spirit of Stardew Valley**: warm, saturated colors, soft dark-colored outlines (deep brown/purple, never pure black), top-left light, 3–4 shade ramps per material, chunky readable silhouettes, slightly big heads.
- **100% original art.** Match the *feel* of that genre, but do not copy or trace any sprite, character, tileset, logo or UI from Stardew Valley or any other game.
- Hard pixels only: no anti-aliasing, no blur, no gradients that aren't dithered, no semi-transparent edges (alpha is 0 or 255). Transparent PNG backgrounds.
- One shared palette for the whole game (max ~48 colors). Put it in `assets/palette.png` (one 8×8 swatch per color).
- Readable at 2× zoom on a laptop and on a phone.

## 3. Scale and grid (important: code depends on these numbers)

- **Tile size: 16×16 px.**
- **Town map: 640×400 px** (40×25 tiles). The game draws it at 2× (1280×800).
- **Characters: 16×32 px frames**, feet at the bottom center (anchor x=8, y=31).
- All coordinates below are in map pixels, origin top-left.

## 4. Town layout (match exactly so citizens walk on the right spots)

Roads (asphalt with dashed yellow center line, light sidewalk edge 2px):
- Vertical roads, 32 px wide, from y=0 to y=368: x = 96, 320, 528.
- Horizontal roads, 32 px wide, full width: y = 128, 272.
- Four-way intersections where they cross.

River along the bottom: y = 372–400, full width, animated water. Sand bank y = 368–372. Three wooden bridges where the vertical roads meet the river (x = 96, 320, 528, 32 px wide).

Buildings (footprint = where the walls sit; roofs may rise up to 16 px above `y`; door = where citizens enter, on the bottom wall):

| id | name | x | y | w | h | door x | look |
|---|---|---|---|---|---|---|---|
| diner | Rose's Diner | 8 | 60 | 80 | 66 | 48 | cream walls, red-and-white striped awning, pie sign, warm windows |
| hall | City Hall | 156 | 28 | 140 | 98 | 224 | white stone, columns, blue-slate roof, steps, flagpole with a red/blue flag, clock |
| news | Daily Byte | 360 | 52 | 88 | 74 | 404 | newspaper office, cream walls, dark roof, printing-press sign, stacks of papers |
| bar | The Glitch | 456 | 68 | 64 | 58 | 488 | purple walls, neon sign that flickers (pink), slightly shady |
| church | Church | 568 | 44 | 64 | 82 | 600 | white chapel, brown roof, steeple with gold cross, round stained-glass window |
| apart | Apartments | 8 | 176 | 80 | 92 | 48 | brick, 3 floors, balconies with plants |
| inc | Agents Inc. | 136 | 180 | 104 | 90 | 188 | dark modern startup, orange accent stripe, glass front, garage door, tiny server lights |
| lab | Emily's Lab | 248 | 196 | 68 | 74 | 282 | teal roof, satellite dish, bubbling tubes in the window |
| house | House | 568 | 192 | 64 | 76 | 600 | cozy blue cottage, flower box |
| cottage | (decoration) | 568 | 312 | 44 | 44 | 590 | small brown cottage |

Other features:
- **Park**: x 354–526, y 162–270. Grass, a dirt path along the left and bottom edge, a bench at (384, 176), an oval pond centered at (440, 216) with radii 44 × 20, with two lily pads.
- **Market**: three stalls (40×32 each) at x = 368, 412, 456, y = 320, awnings red, yellow, blue, with fruit/pie on the counters.
- **Fields**: crop rows (dark soil + green sprouts) at x 4–92 and x 132–316, y 316–364.
- **Trees** (pick 2–3 kinds, 32×48, trunk anchor at the bottom center) at roughly: (24,44) (72,40) (308,116) (384,44) (512,56) (600,184) (504,192) (516,260) (410,264) (480,264) (60,168) (300,180) (550,360) (600,360) (620,320).
- **Street lamps** (8×24) at: (90,124) (132,124) (316,124) (356,124) (524,124) (564,124) (90,268) (356,268) (524,268) (564,308) (132,308) (316,308). Need a day sprite and a lit night sprite.

## 5. Deliverables

Put everything under `assets/` with exactly these names. Priority 1 first; Priority 3 is nice-to-have.

### Priority 1: the town

- `assets/town/town_day.png`: 640×400, the whole map painted as one image: ground, roads, river, bridges, park, pond, market, fields, trees, lamps and all buildings, matching section 4.
- `assets/town/town_night.png`: the same image at night: dark blue tint, lit windows (warm yellow), glowing lamps, pink neon on The Glitch, stars in the river reflection.
- `assets/town/buildings/<id>.png` and `<id>_night.png`: each building alone on transparency (same size as its footprint + roof), so the code can set one on fire or swap it later.

### Priority 1: the 8 citizens

For each citizen: `assets/characters/<id>.png`, a **64×128 sprite sheet** = 4 columns × 4 rows of 16×32 frames.
- Rows: 0 = walking down (toward the camera), 1 = left, 2 = right, 3 = up.
- Columns: 0 = standing, 1–3 = walk cycle.
- Plus `assets/characters/<id>_zombie.png`: the same sheet as a zombie (green-gray skin, torn clothes, arms forward, same layout).
- Plus `assets/portraits/<id>.png`: a **192×64 portrait strip**, three 64×64 bust portraits: neutral, happy, furious. Big expressive faces, this is where the personality lives.

| id | name | role | look (keep these colors, they're used in the UI) | personality / secret to hint at |
|---|---|---|---|---|
| gus | George | Mayor | orange suit `#e67e22`, gray hair `#555555`, light skin `#f1c27d`, chunky gold chain of office | pompous, rigged the last election by 3 votes |
| rosa | Rose | Baker | red dress `#c0392b`, dark brown bun `#2b1a10`, tan skin `#e0ac69`, white apron, flour on cheeks | fiery, burned down the old bakery |
| ada | Dr. Emily | Scientist | white lab coat `#ecf0f1`, red hair `#b03a2e`, pale skin `#ffdbac`, round goggles on forehead | believes the world is a simulation (she's right) |
| pip | Sarah | Reporter | yellow jacket `#f1c40f`, brown hair `#6d4c41`, brown skin `#c68642`, press card in hat band, notepad | makes up half the quotes |
| clawd | Mike | CEO, Agents Inc. | coral blazer `#d97757`, black slick hair `#222222`, pale skin `#ffdbac`, dark tie, sunglasses on head | tech-bro, no idea how the code works |
| dex | Jake | Engineer, Agents Inc. | green hoodie `#10a37f`, black hair `#111111`, dark skin `#8d5524`, headphones, tired eyes | hates meetings, wrote the voting machine |
| lou | Father Tom | Priest | black cassock `#26262e`, white hair `#cfcfcf`, light skin `#f1c27d`, white collar, small cross | kind, secretly doubts anyone is up there |
| mina | Lisa | Bartender | purple vest `#8e44ad`, orange hair `#f39c12`, tan skin `#e0ac69`, rolled sleeves, bar towel | charming schemer, stole Rose's pie recipe, wants to be mayor |

Visitors (same sheet format, no portraits needed):
- `zorp`: small green alien `#6ab04c` with an antenna (red tip), big black eyes, polite.
- `stranger`: tall figure in a dark hooded cloak `#1b1b24`, face hidden in shadow, two glowing red eyes.

Overlays (16×32, drawn on top of any citizen, aligned to the same frame):
- `assets/characters/overlay_tophat.png`: the mayor's top hat (black, red band). One frame per direction (64×32: down, left, right, up). Whoever is mayor wears it.
- `assets/characters/overlay_crown.png`: gold crown, same layout (when god crowns someone).
- `assets/characters/overlay_jetpack.png`: jetpack with flame, 3 flame frames (48×32).

### Priority 2: chaos effects (sprite strips, frames left to right)

| file | frame size | frames | what |
|---|---|---|---|
| `fx/meteor.png` | 24×24 | 4 | flaming rock falling diagonally down-left, with a trail |
| `fx/explosion.png` | 64×64 | 7 | big cartoon impact: flash, fireball, smoke puff |
| `fx/crater.png` | 32×20 | 1 | scorched crater that stays on the ground |
| `fx/fire.png` | 16×24 | 4 | flame loop to put on burning buildings |
| `fx/lightning.png` | 32×128 | 3 | bolt from sky to ground |
| `fx/dinosaur.png` | 64×48 | 6 | green T-rex walking right (4 frames) + 2 roar frames, tiny arms, goofy not scary |
| `fx/tornado.png` | 40×72 | 4 | gray swirling funnel with debris (a pie, a fence plank, a frog) |
| `fx/frog.png` | 12×12 | 4 | sitting, crouch, jump, falling-from-sky |
| `fx/ufo.png` | 48×24 | 2 | flying saucer, blinking lights; plus `fx/ufo_beam.png` 32×80 translucent-looking (dithered) beam |
| `fx/flood_water.png` | 16×16 | 4 | tileable flood water with waves |
| `fx/zombie_bite.png` | 16×16 | 4 | green puff |
| `fx/smite.png` | 24×24 | 4 | sparkly zap on a person |
| `fx/teleport.png` | 24×32 | 5 | purple sparkle column |
| `fx/pie.png` | 8×8 | 2 | flying pie (for the pie cannon), splat |
| `fx/party.png` | 32×32 | 4 | disco ball spinning; plus `fx/confetti.png` 4×4 × 6 colors |
| `fx/rumor.png` | 12×12 | 4 | glowing purple whisper wisp |
| `fx/giant_sparkle.png` | 24×24 | 4 | mushroom-power-up style growth sparkle |

Statues:
- `objects/statue_mayor.png` 24×40: gold statue of the current mayor in a top hat on a stone base.
- `objects/statue_god.png` 40×64: towering glowing statue of "god" (a mysterious robed figure with a top hat and a halo).

### Priority 3: UI

- `ui/powers.png`: 24×24 icons in one row, in this order: flood, lightning, rumor, swap, aliens, stranger, meteor, dinosaur, tornado, frogs, party, zombies.
- `ui/actions.png`: 24×24 icons: crown, smite, launch, zombify, giant.
- `ui/faith.png`: 16×16 praying-hands icon.
- `ui/prayer_card.png`: 9-slice parchment card (48×48, 12 px borders) for prayer popups.
- `ui/bubble.png`: 9-slice speech bubble (24×24, 8 px borders) + a 8×8 tail.
- `ui/logo.png`: 256×64 "AI Town" title in chunky pixel lettering, with a tiny top hat on the "I".
- `ui/newspaper_masthead.png`: 320×48 "The Daily Byte" masthead, old-newspaper look.

## 6. The manifest (so the code can load everything)

Write `assets/manifest.json`:

```json
{
  "tile": 16,
  "map": { "w": 640, "h": 400, "day": "town/town_day.png", "night": "town/town_night.png" },
  "buildings": { "diner": { "file": "town/buildings/diner.png", "night": "town/buildings/diner_night.png", "x": 8, "y": 44 } },
  "characters": {
    "gus": { "sheet": "characters/gus.png", "zombie": "characters/gus_zombie.png", "portrait": "portraits/gus.png",
             "frame": [16, 32], "anchor": [8, 31], "rows": ["down", "left", "right", "up"], "walkFrames": [1, 2, 3] }
  },
  "overlays": { "tophat": "characters/overlay_tophat.png", "crown": "characters/overlay_crown.png", "jetpack": "characters/overlay_jetpack.png" },
  "fx": { "meteor": { "file": "fx/meteor.png", "frame": [24, 24], "frames": 4, "fps": 12 } },
  "objects": { "statue_mayor": "objects/statue_mayor.png", "statue_god": "objects/statue_god.png" },
  "ui": { "powers": { "file": "ui/powers.png", "frame": [24, 24], "order": ["flood", "lightning", "rumor", "swap", "aliens", "stranger", "meteor", "dinosaur", "tornado", "frogs", "party", "zombies"] } }
}
```

Fill in every file you deliver, with real sizes. Building `x`/`y` is the top-left of the PNG on the map (roof included).

## 7. Quality checklist (check before delivering)

- [ ] Every PNG is exactly the size in this brief, on a clean pixel grid, transparent where nothing is drawn.
- [ ] Image generators drift: after generating, use code (Python + Pillow) to snap each sprite to the exact grid, quantize to the palette, remove stray semi-transparent pixels, and slice/assemble the sheets.
- [ ] Character frames line up: feet on the same row in every frame, no jitter.
- [ ] Each citizen is recognizable from silhouette and main color alone at 16×32.
- [ ] `town_day.png` roads and doors match section 4 within 2 px.
- [ ] `assets/preview/mockup.png` (1280×800): the town at 2× with all 8 citizens standing in front of their buildings, the dinosaur on a road, a meteor falling, and frogs in the park. This is the first thing we'll look at.
- [ ] Nothing copied from an existing game.

## 8. How to deliver

If you can push to the repo, commit everything to a branch named `art/cozy-pixel` under `assets/`. If you can't, give me one zip, `agent-town-assets.zip`, with the `assets/` folder laid out exactly as above. Don't change any code. The code will be wired to `assets/manifest.json` afterwards.
