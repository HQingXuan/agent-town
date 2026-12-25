// Car catalog. Every model is original: no real brands, logos or names.
// shape selects both the 3D profile and the matching sprite sheets in assets/cars/.
export const CLASSES = { C: 1, B: 1.5, A: 2.5, S: 4 }; // repair multiplier

export const SHAPES = ['kei', 'hatch', 'sedan', 'suv', 'pickup', 'van', 'coupe', 'muscle', 'super', 'limo', 'bus', 'semi', 'monster'];

export const CARS = {
  'rusty-pickup':  { name: 'Rusty Pickup',  class: 'C', power: 70,  grip: 3, weight: 1500, price: 300,   shape: 'pickup' },
  'mochi-mini':    { name: 'Mochi Mini',    class: 'C', power: 80,  grip: 5, weight: 850,  price: 400,   shape: 'kei' },
  'bento-box':     { name: 'Bento Box',     class: 'C', power: 75,  grip: 4, weight: 800,  price: 350,   shape: 'kei' },
  'maple-sedan':   { name: 'Maple Sedan',   class: 'C', power: 110, grip: 5, weight: 1300, price: 600,   shape: 'sedan' },
  'tofu-van':      { name: 'Tofu Van',      class: 'C', power: 90,  grip: 4, weight: 1400, price: 500,   shape: 'van' },
  'bumble-hatch':  { name: 'Bumble Hatch',  class: 'B', power: 130, grip: 6, weight: 1000, price: 1200,  shape: 'hatch' },
  'boulder-suv':   { name: 'Boulder SUV',   class: 'B', power: 170, grip: 6, weight: 1900, price: 1400,  shape: 'suv' },
  'pie-truck':     { name: 'Pie Truck',     class: 'B', power: 150, grip: 4, weight: 1700, price: 1500,  shape: 'van' },
  'canyon-hauler': { name: 'Canyon Hauler', class: 'B', power: 210, grip: 5, weight: 2300, price: 1800,  shape: 'pickup' },
  'lumbus':        { name: 'Lumbus',        class: 'B', power: 220, grip: 4, weight: 4000, price: 2200,  shape: 'bus' },
  'stallion-v8':   { name: 'Stallion V8',   class: 'A', power: 300, grip: 6, weight: 1600, price: 3500,  shape: 'muscle' },
  'comet-gt':      { name: 'Comet GT',      class: 'A', power: 240, grip: 7, weight: 1250, price: 4000,  shape: 'coupe' },
  'sakura-royale':{ name: 'Sakura Royale', class: 'A', power: 280, grip: 7, weight: 1750, price: 4500,  shape: 'sedan' },
  'big-limo':      { name: 'Big Limo',      class: 'A', power: 260, grip: 5, weight: 2100, price: 5000,  shape: 'limo' },
  'iron-ox':       { name: 'Iron Ox',       class: 'A', power: 450, grip: 5, weight: 7000, price: 6000,  shape: 'semi' },
  'crusher-4x4':   { name: 'Crusher 4x4',   class: 'A', power: 400, grip: 8, weight: 2800, price: 7000,  shape: 'monster' },
  // Barn finds: never sold at the factory, only discovered and restored.
  'lantern-kei':     { name: 'Lantern Kei',     class: 'B', power: 120, grip: 7,  weight: 700,  price: 1500,  shape: 'kei',    barn: true },
  'old-faithful':    { name: 'Old Faithful',    class: 'B', power: 230, grip: 6,  weight: 1500, price: 2600,  shape: 'pickup', barn: true },
  'moon-cruiser':    { name: 'Moon Cruiser',    class: 'A', power: 380, grip: 7,  weight: 1550, price: 6000,  shape: 'muscle', barn: true },
  'silver-heron':    { name: 'Silver Heron',    class: 'A', power: 330, grip: 8,  weight: 1150, price: 8000,  shape: 'coupe',  barn: true },
  'night-freighter': { name: 'Night Freighter', class: 'S', power: 700, grip: 6,  weight: 6500, price: 11000, shape: 'semi',   barn: true },
  'ghost-racer':     { name: 'Ghost Racer',     class: 'S', power: 640, grip: 10, weight: 1100, price: 24000, shape: 'super',  barn: true },
  'thunder-x':     { name: 'Thunder X',     class: 'S', power: 480, grip: 9, weight: 1150, price: 15000, shape: 'super' },
};
