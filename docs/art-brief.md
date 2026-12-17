# Car Town: vehicle art brief (for an image-generating assistant)

Repo: https://github.com/HQingXuan/agent-town. The game is `demo/car-town.html` + `src/render.js`. Today every vehicle is drawn with code rectangles (`src/sprites.js`). This brief asks for real pixel-art vehicles to replace them. The code already loads them from `assets/manifest.json` and recolors them, so files must follow the sizes and names below exactly.

Reference: `assets/preview/car-shapes.png` shows every body shape as the code draws it today (top-down three ways, then side view). Match those proportions and silhouettes, then make them beautiful.

## 1. The game in one paragraph

Car Town is a cozy top-down pixel town where **every resident is a vehicle. There are no humans anywhere**: no drivers in the windows, no people on sidewalks, no hands, no faces. You run a small garage by the river: you send cars on delivery jobs, repair and upgrade them, rescue wrecks from the junkyard and race rivals on the drag strip. The rivals are talking cars with big personalities: George the black mayor limo, Rose the pink pie truck, Lisa the purple street-racing coupe, Hank the huge red semi truck, Betty the orange city bus, Sarah the tiny yellow kei car reporter. The tone is warm and wholesome on the surface, absurd underneath (meteors, a dinosaur on the drag strip, raining frogs, UFOs).

## 2. Art style

- **Cozy pixel art**: warm, saturated colors, soft dark outlines (deep navy or brown, never pure black), light from the top-left, 3 to 4 shade ramps per material, chunky readable silhouettes. Slightly toy-like, chibi proportions: a bit shorter and rounder than real vehicles, big wheels, big windows.
- **100% original designs.** No real car brands, logos, badges, grilles or recognizable real models. No look-alikes of any existing game or film (no cars with eyes on the windshield, no mouths on the bumper). Personality comes from shape, paint, stance and accessories only.
- **No humans.** Windows are tinted glass with a highlight. Never draw a driver or passenger.
- Hard pixels only: no anti-aliasing, no blur, no semi-transparent edges (alpha is 0 or 255), transparent PNG background.
- One shared palette for all vehicles (max ~48 colors), compatible with the existing town palette `assets/palette.png`.

## 3. The paint key (important: code depends on it)

Every vehicle is recolored in code, so one sprite serves many cars (George's black limo and a white wedding limo use the same file). Paint the **body panels** with exactly these three key colors, and use real colors for everything else (glass, tires, rims, lights, chrome, trim, cargo):

| Key | Hex | Becomes |
|---|---|---|
| Body | `#ff00ff` | the car's paint |
| Body shadow | `#b000b0` | the paint at 60% brightness |
| Body highlight | `#ff80ff` | the paint, lightened |

Use only those three exact hex values for the body (no other magentas anywhere). Glass, tires and chrome must not use them.

## 4. Sizes and sheets

The town is 640×400 art px, roads are 32 px wide, and each lane is about 16 px. Cars must fit a lane.

**Top-down sheet**: `assets/cars/<shape>.png`, **192×48 px**: 4 frames of 48×48 in the order **N, E, S, W** (facing up, right, down, left). The vehicle is centered in its frame. Light still comes from the top-left in every frame.

**Side-view sheet** (race screen): `assets/cars/<shape>_side.png`, **256×64 px**: 2 frames of 128×64 (wheel spokes rotated between them). The car faces **right**, its **front bumper touches the right edge** of the frame and its **tires touch the bottom row**.

Vehicle size inside the frame (length × width for top-down, length for side view):

| Shape | Vehicle kind | Top-down (L×W px) | Side length (px) | Models that use it |
|---|---|---|---|---|
| `kei` | Tiny Japanese kei car, tall and boxy | 14×10 | 48 | Mochi Mini, Bento Box |
| `hatch` | Small hatchback | 18×10 | 60 | Bumble Hatch |
| `sedan` | Family sedan, 4 doors | 22×10 | 68 | Maple Sedan |
| `suv` | Big boxy SUV with roof rack | 22×12 | 72 | Boulder SUV |
| `pickup` | Pickup truck with open bed | 22×10 | 72 | Rusty Pickup, Canyon Hauler |
| `van` | Delivery van / food truck | 22×12 | 68 | Tofu Van, Pie Truck |
| `coupe` | Sleek 2-door sports coupe with spoiler | 22×10 | 72 | Comet GT |
| `muscle` | Muscle car, long hood, racing stripe, hood scoop | 24×10 | 76 | Stallion V8 |
| `super` | Wedge supercar, very low | 22×10 | 72 | Thunder X |
| `limo` | Stretch limousine | 28×10 | 92 | Big Limo |
| `bus` | City bus | 36×12 | 120 | Lumbus |
| `semi` | Big rig: cab plus box trailer (trailer is silver, stripe is paint) | 40×12 | 128 | Iron Ox |
| `monster` | Monster truck, huge tires, lifted body | 24×14 | 76 | Crusher 4x4 |

Small vehicles leave empty space in their frame. That is expected.

## 5. Deliverables

1. `assets/cars/<shape>.png` and `assets/cars/<shape>_side.png` for all 13 shapes (26 files).
2. Update `assets/manifest.json` so the code finds them:

```json
{
  "note": "…keep the existing note…",
  "cars": {
    "kei": { "top": "cars/kei.png", "side": "cars/kei_side.png" },
    "hatch": { "top": "cars/hatch.png", "side": "cars/hatch_side.png" }
  }
}
```

   One entry per shape. A shape with no entry falls back to the code drawing, so you can deliver in batches.
3. `assets/preview/cars-mockup.png`: every shape in 3 paints (red, white, black) on a road tile, top-down and side view, at 4× zoom, so the look can be approved at a glance.

## 6. Priority order

1. `kei`, `pickup`, `limo`, `van`, `coupe` (the player's first cars and the main rivals)
2. `bus`, `semi`, `sedan`, `suv`
3. `hatch`, `muscle`, `super`, `monster`

Don't change any code other than `assets/manifest.json`.
