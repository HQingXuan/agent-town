// Car Town in 3D (three.js): the same town, cars and effects as the 2D map, drawn as a low-poly 3D diorama.
// render.js keeps all game logic and draws labels and bubbles on a 2D canvas on top; this file only draws the world.
// Town coordinates: x 0..320, y 0..200 (the 2D grid). In 3D: X = x - 160, Z = y - 100, 1 unit = 1 town pixel.
import * as THREE from '../vendor/three/three.module.min.js';

const P = (x, y) => [x - 160, y - 100];
const col = c => new THREE.Color(c);
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .75, metalness: .05, flatShading: true, ...o });
const box = (w, h, d, m) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.castShadow = g.receiveShadow = true; return g; };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

// ---------- procedural low-poly vehicles ----------
// L = length, W = width, H = body height, cab = [center offset, length, height], r = wheel radius.
const SPEC = {
  kei:     { L: 8,  W: 5,   H: 2.2, cab: [-.3, 6, 3],    r: 1 },
  hatch:   { L: 9.5, W: 5,  H: 2.2, cab: [-.8, 5.5, 2.2], r: 1.05 },
  sedan:   { L: 11, W: 5.2, H: 2.1, cab: [-.4, 5.5, 2],  r: 1.05 },
  suv:     { L: 11, W: 5.6, H: 3,   cab: [-1, 7.5, 2.6], r: 1.3, rack: true },
  pickup:  { L: 11.5, W: 5.4, H: 2.4, cab: [1.2, 4, 2.4], r: 1.2, bed: true },
  van:     { L: 11, W: 5.6, H: 2.6, cab: [-.6, 9.6, 3.6], r: 1.1 },
  coupe:   { L: 11, W: 5.2, H: 1.7, cab: [-1, 4.5, 1.7], r: 1.05, spoiler: true },
  muscle:  { L: 12, W: 5.4, H: 1.9, cab: [-1.5, 4.5, 1.8], r: 1.15, stripe: true, scoop: true },
  super:   { L: 11.5, W: 5.4, H: 1.4, cab: [-.5, 4, 1.3], r: 1.05, spoiler: true, stripe: true },
  limo:    { L: 16, W: 5.2, H: 2, cab: [-.5, 11, 1.9], r: 1.05, ornament: true },
  bus:     { L: 21, W: 6, H: 6.5, cab: [0, 0, 0], r: 1.3, bus: true },
  semi:    { L: 23, W: 6, H: 2.6, cab: [0, 0, 0], r: 1.25, semi: true },
  monster: { L: 12, W: 6.4, H: 2.6, cab: [-.5, 5, 2.4], r: 2.6, lift: 1.6 },
};
const GLASS = mat('#7fb6d9', { roughness: .15, metalness: .4 }), TIRE = mat('#1f1f26'), RIM = mat('#c8ccd4', { metalness: .6, roughness: .3 });
const HEAD = new THREE.MeshStandardMaterial({ color: '#fff6c2', emissive: '#ffe9a0', emissiveIntensity: .6 });
const TAIL = new THREE.MeshStandardMaterial({ color: '#d63031', emissive: '#d63031', emissiveIntensity: .5 });
const CHROME = mat('#dfe4ea', { metalness: .5, roughness: .3 }), DARK = mat('#2d3436'), GOLD = mat('#e1b12c', { metalness: .6, roughness: .3 });
const wheelGeo = new THREE.CylinderGeometry(1, 1, 1, 10);

export function buildCar(shape, paint) {
  const s = SPEC[shape] || SPEC.sedan, g = new THREE.Group(), paintM = mat(paint, { roughness: .45, metalness: .15 }), roofM = mat(new THREE.Color(paint).multiplyScalar(.85));
  const lift = s.lift || 0, base = s.r * .9 + lift, hw = s.W / 2;
  const wheel = (x, z) => { const w = new THREE.Mesh(wheelGeo, TIRE); w.scale.set(s.r, s.W * (shape === 'monster' ? .32 : .2), s.r); w.rotation.x = Math.PI / 2; w.castShadow = true; at(w, x, s.r, z); const rim = new THREE.Mesh(wheelGeo, RIM); rim.scale.set(.5, 1.05, .5); w.add(rim); g.add(w); };
  const axles = s.semi ? [s.L / 2 - 2.5, -1.5, -s.L / 2 + 4, -s.L / 2 + 1.8] : s.bus ? [s.L / 2 - 3.5, -s.L / 2 + 3.5] : [s.L / 2 - s.r - .8, -s.L / 2 + s.r + .8];
  for (const x of axles) { wheel(x, hw - .2); wheel(x, -hw + .2); }
  if (s.semi) { // cab in front, silver trailer behind with a paint stripe
    g.add(at(box(6, 5, s.W, paintM), s.L / 2 - 3, base + 2.5, 0));
    g.add(at(box(1.6, 2, s.W * .86, GLASS), s.L / 2 - .3, base + 3.4, 0));
    g.add(at(box(.6, 5, .6, CHROME), s.L / 2 - 5.5, base + 6, hw - .6));
    g.add(at(box(s.L - 7, 7, s.W, CHROME), -3.5, base + 3.8, 0));
    g.add(at(box(s.L - 7.1, 1, s.W + .05, paintM), -3.5, base + 2.4, 0));
  } else if (s.bus) {
    g.add(at(box(s.L, s.H, s.W, paintM), 0, base + s.H / 2, 0));
    g.add(at(box(s.L - 3, 1.8, s.W + .05, GLASS), -.5, base + s.H - 1.8, 0));
    g.add(at(box(.3, 3, s.W * .8, GLASS), s.L / 2, base + s.H - 2, 0));
    g.add(at(box(s.L, .3, s.W, roofM), 0, base + s.H + .15, 0));
  } else {
    g.add(at(box(s.L, s.H, s.W, paintM), 0, base + s.H / 2, 0));
    const [cx, cl, ch] = s.cab;
    g.add(at(box(cl, ch, s.W * .86, GLASS), cx, base + s.H + ch / 2, 0));
    g.add(at(box(cl * .8, .35, s.W * .88, roofM), cx - cl * .05, base + s.H + ch + .1, 0));
    if (s.bed) g.add(at(box(s.L / 2 - 1, .4, s.W - .8, DARK), -s.L / 4 - .2, base + s.H + .05, 0));
    if (s.rack) for (const z of [-hw + .8, hw - .8]) g.add(at(box(cl * .8, .4, .3, DARK), cx, base + s.H + ch + .5, z));
    if (s.spoiler) { g.add(at(box(.6, .3, s.W, DARK), -s.L / 2 + .5, base + s.H + 1.1, 0)); for (const z of [-1.5, 1.5]) g.add(at(box(.3, 1, .3, DARK), -s.L / 2 + .5, base + s.H + .5, z)); }
    if (s.stripe) g.add(at(box(s.L + .02, s.H + .02, .8, mat('#ffffff')), 0, base + s.H / 2, 0));
    if (s.scoop) g.add(at(box(2, .6, 1.6, DARK), s.L / 2 - 3, base + s.H + .3, 0));
    if (s.ornament) g.add(at(box(.5, .7, .5, GOLD), s.L / 2 - .6, base + s.H + .35, 0));
    if (shape === 'monster') g.add(at(box(s.L - 2, .8, s.W - 1, DARK), 0, base - .4, 0));
  }
  const fy = base + (s.bus ? 1.6 : s.H * .6), fx = s.L / 2 + .05;
  for (const z of [-hw + .8, hw - .8]) { g.add(at(box(.2, .6, 1, HEAD), fx, fy, z)); g.add(at(box(.2, .6, 1, TAIL), -fx, fy, z)); }
  return g;
}

// ---------- the scene ----------
export function create3D(holder, town) {
  if (typeof window === 'undefined') return null;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { return null; }
  const { B, RV, RH, W, H } = town;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'gl';
  holder.prepend(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1.6, 10, 2000);
  const home = { pos: new THREE.Vector3(0, 285, 270), look: new THREE.Vector3(0, 0, -10) }, cam = { pos: home.pos.clone(), look: home.look.clone() };
  scene.fog = new THREE.Fog('#a8d8f0', 600, 1100);
  const hemi = new THREE.HemisphereLight('#dff3ff', '#5b7b4a', .9); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3d6', 1.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -200, right: 200, top: 140, bottom: -140, near: 10, far: 700 }); scene.add(sun, sun.target);

  // ground, grass blocks, roads, strip, river
  const ground = box(W + 200, 2, H + 200, mat('#6db35a')); ground.position.y = -1; ground.castShadow = false; scene.add(ground);
  const ROAD = mat('#575e6c'), LINE = mat('#e8d36a'), WHITE = mat('#f5f5f5');
  const flat = (x, y, w, h, m, lift = .05) => { const [X, Z] = P(x + w / 2, y + h / 2); const o = box(w, .1, h, m); o.castShadow = false; return at(o, X, lift, Z); };
  for (const ry of RH) scene.add(flat(0, ry, W, 16, ROAD));
  for (const rx of RV) scene.add(flat(rx, 0, 16, 152, ROAD, .06));
  const inV = x => RV.some(q => x >= q - 1 && x < q + 17), inH = y => RH.some(q => y >= q - 1 && y < q + 17);
  for (let x = 0; x < W; x += 8) if (!inV(x) && !inV(x + 4)) for (const ry of RH) scene.add(flat(x, ry + 7.5, 4, 1, LINE, .12));
  for (const rx of RV) for (let y = 0; y < 152; y += 8) if (!inH(y) && !inH(y + 4)) scene.add(flat(rx + 7.5, y, 1, 4, LINE, .12));
  scene.add(flat(0, 158, W, 26, mat('#40444f')));
  for (let x = 0; x < W; x += 10) scene.add(flat(x, 170.5, 6, 1, WHITE, .12));
  for (let i = 0; i < 13; i++) for (const k of [0, 1]) scene.add(flat(304 + k * 2, 158 + i * 2, 2, 2, (i + k) % 2 ? DARK : WHITE, .13));
  scene.add(flat(14, 158, 1, 26, WHITE, .13));
  scene.add(flat(0, 184, W, 2, mat('#d8c58e')));
  const water = flat(-100, 186, W + 200, 120, mat('#3d7fd1', { roughness: .2, metalness: .3 }), -.2); scene.add(water);
  const pond = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .3, 24), mat('#3f86d3', { roughness: .2 })); pond.scale.set(22, 1, 10); { const [px, pz] = P(220, 108); at(pond, px, .1, pz); } scene.add(pond);
  // fence + grandstand + start tree by the strip
  for (let x = 2; x < W; x += 6) { const [X, Z] = P(x, 155); scene.add(at(box(.5, 3, .5, mat('#8b6b4a')), X, 1.5, Z)); }
  { const [X, Z] = P(160, 155); scene.add(at(box(W, .5, .5, mat('#8b6b4a')), X, 2.6, Z)); }
  const tree = mat('#6b4a2b'), leaf = mat('#2f7d3a'), leaf2 = mat('#3f9b4a');
  const addTree = (x, y, k = 1) => { const [X, Z] = P(x, y); scene.add(at(box(1.5, 5 * k, 1.5, tree), X, 2.5 * k, Z)); const c = new THREE.Mesh(new THREE.ConeGeometry(5 * k, 10 * k, 7), Math.random() < .5 ? leaf : leaf2); c.castShadow = true; scene.add(at(c, X, 9 * k, Z)); };
  [[12, 22], [36, 20], [154, 58], [192, 22], [262, 28], [252, 96], [258, 130], [205, 132], [240, 132], [30, 84], [150, 90], [186, 90], [250, 84]].forEach(([x, y]) => addTree(x, y));
  for (let i = 0; i < 26; i++) addTree(-30 - Math.random() * 60 + (i % 2) * (W + 120), Math.random() * 180, .8 + Math.random() * .5);

  // buildings: footprint from the 2D map, facade facing the road (+Z)
  const HEIGHT = { diner: 14, hall: 24, news: 18, gas: 9, junkyard: 0, garage: 7, showroom: 13, parts: 13, pizza: 15 };
  const windowsAt = [], WIN = new THREE.MeshStandardMaterial({ color: '#a8dcf5', emissive: '#ffd27a', emissiveIntensity: 0, roughness: .2 });
  const showTurn = new THREE.Group(); let crane = null;
  for (const d of B) {
    const h = HEIGHT[d.id], [X, Z] = P(d.x + d.w / 2, d.y + d.h / 2), fz = Z + d.h / 2, g = new THREE.Group(); scene.add(g);
    if (d.id === 'junkyard') {
      for (let i = 0; i < 9; i++) { const [wx, wz] = P(d.x + 5 + (i % 3) * 10, d.y + 8 + Math.floor(i / 3) * 9); const w = buildCar(['sedan', 'pickup', 'hatch', 'van', 'kei'][i % 5], ['#7f8c8d', '#8a5a2b', '#5d6d7e', '#a04000', '#6c5b7b'][i % 5]); w.scale.setScalar(.75); w.rotation.set(.1 * (i % 3 - 1), i, .15 * (i % 2)); g.add(at(w, wx, (i % 2) * 2, wz)); }
      for (let x = 0; x <= d.w; x += 3) for (const y of [d.y, d.y + d.h]) { const [fx, fy] = P(d.x + x, y); g.add(at(box(.4, 3, .4, mat('#6e5a42')), fx, 1.5, fy)); }
      const [cx, cz] = P(d.x + d.w - 4, d.y + 4); g.add(at(box(1.5, 30, 1.5, GOLD), cx, 15, cz)); g.add(at(box(20, 1.5, 1.5, GOLD), cx - 9, 30, cz));
      crane = at(box(3, 2, 3, DARK), cx - 17, 24, cz); g.add(crane);
      continue;
    }
    const wallM = mat(d.wall), roofM = mat(d.roof);
    if (d.id === 'garage') { // open-top workshop so you can see your cars inside
      g.add(at(box(d.w, .3, d.h, mat('#8e98ab')), X, .15, Z));
      for (const [w, dd, x, z] of [[d.w, 1, X, Z - d.h / 2], [1, d.h, X - d.w / 2, Z], [1, d.h, X + d.w / 2, Z]]) g.add(at(box(w, h, dd, wallM), x, h / 2, z));
      for (let i = 1; i < 4; i++) g.add(at(box(.4, 1, d.h * .6, mat('#ffc83d')), X - d.w / 2 + i * 10, .5, Z));
      g.add(at(box(d.w + 2, 4, 1, roofM), X, h + 2, Z - d.h / 2)); g.add(at(box(24, 2, .3, mat('#ffc83d')), X, h + 2, Z - d.h / 2 + .7));
      continue;
    }
    if (d.id === 'gas') { // canopy on posts, pumps underneath
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(box(1.2, h, 1.2, mat('#f5f6fa')), X + x * (d.w / 2 - 3), h / 2, Z + z * (d.h / 2 - 3)));
      g.add(at(box(d.w + 4, 2, d.h + 4, roofM), X, h + 1, Z)); g.add(at(box(d.w + 4.2, .8, d.h + 4.2, mat('#d63031')), X, h + .4, Z));
      for (const x of [-6, 6]) g.add(at(box(2.5, 4, 2, mat('#d63031')), X + x, 2, Z));
      continue;
    }
    const body = at(box(d.w, h, d.h, d.id === 'showroom' ? new THREE.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: .35, roughness: .1 }) : wallM), X, h / 2, Z);
    g.add(body);
    const roof = at(box(d.w + 3, 2.5, d.h + 3, roofM), X, h + 1.25, Z); g.add(roof);
    if (d.id === 'hall') { for (let x = d.x + 5; x < d.x + d.w - 3; x += 8) { const c = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, h - 2, 8), mat('#f1f3f7')); c.castShadow = true; g.add(at(c, x - 160, (h - 2) / 2, fz + 2)); } g.add(at(box(d.w - 16, 4, .4, mat('#d63031')), X, h - 6, fz + .3)); }
    if (d.id === 'showroom') { g.add(at(box(d.w * .6, .6, d.h * .6, CHROME), X, .3, Z)); showTurn.position.set(X, .6, Z); g.add(showTurn); }
    if (d.id === 'diner') for (let i = 0; i < d.w; i += 4) g.add(at(box(4, 1.2, 2, mat(i % 8 ? '#ffffff' : '#c0392b')), d.x + i + 2 - 160, h - 1, fz + .8));
    if (d.id === 'pizza') { const p = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, .8, 12), mat('#f39c12')); p.rotation.x = Math.PI / 2; g.add(at(p, X, h + 7, fz - 3)); }
    if (d.id !== 'showroom') for (let wy = 4; wy < h - 3; wy += 6) for (let wx = d.x + 5; wx < d.x + d.w - 4; wx += 8) {
      if (Math.abs(wx + 2 - d.door) < 4 && wy < 8) continue; const w = at(box(3, 3, .3, WIN), wx + 1.5 - 160, wy + 1.5, fz + .1); g.add(w); windowsAt.push(w);
    }
    if (d.id !== 'showroom') g.add(at(box(4, 6, .4, mat('#4a2f1d')), d.door - 160, 3, fz + .2));
  }
  const strip = at(new THREE.Group(), 0, 0, 0); scene.add(strip);

  // ---------- dynamic things ----------
  const meshes = new Map(); // car object -> { g, key, yaw }
  function carMesh(c) {
    const key = c.model + c.paint; let m = meshes.get(c);
    if (!m || m.key !== key) { if (m && m.g.parent) m.g.parent.remove(m.g); m = { g: buildCar(town.shapeOf(c), c.paint), key, yaw: null }; scene.add(m.g); meshes.set(c, m); }
    return m;
  }
  const YAW = { E: 0, N: Math.PI / 2, W: Math.PI, S: -Math.PI / 2 };
  function placeCar(c, x, y, dir, dt, h = 0) {
    const m = carMesh(c), [X, Z] = P(x, y), want = YAW[dir] ?? 0;
    if (m.yaw == null) m.yaw = want;
    let d = want - m.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    m.yaw += d * Math.min(1, dt * 10);
    m.g.position.set(X, h, Z); m.g.rotation.y = m.yaw; m.g.visible = true; m.seen = true;
  }
  // particles + frogs as instanced cubes
  const MAXP = 900, pGeo = new THREE.BoxGeometry(1, 1, 1), pMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const parts = new THREE.InstancedMesh(pGeo, pMat, MAXP); parts.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parts.frustumCulled = false; scene.add(parts);
  const dummy = new THREE.Object3D(), tmpC = new THREE.Color();
  const parseCol = s => { const m = /rgba?\(([^)]+)\)/.exec(s); if (m) { const [r, g2, b] = m[1].split(',').map(Number); return tmpC.setRGB(r / 255, g2 / 255, b / 255, THREE.SRGBColorSpace); } return tmpC.set(s); };
  // fx meshes
  const meteor = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 0), new THREE.MeshStandardMaterial({ color: '#ff7b00', emissive: '#ff5a1f', emissiveIntensity: 1.5, flatShading: true })); scene.add(meteor);
  const tornado = new THREE.Group(); for (let i = 0; i < 8; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(3 + i * 1.6, 2 + i * 1.6, 4.5, 9, 1, true), new THREE.MeshStandardMaterial({ color: '#a0a5af', transparent: true, opacity: .55, side: THREE.DoubleSide })); c.position.y = 2 + i * 4.3; tornado.add(c); } scene.add(tornado);
  const dino = new THREE.Group(), dm = mat('#3e8e41');
  [[0, 9, 0, 14, 8, 7], [9, 15, 0, 8, 7, 6], [-10, 9, 0, 10, 4, 3], [3, 2.5, 2, 3, 6, 2.5], [-3, 2.5, -2, 3, 6, 2.5]].forEach(([x, y, z, w, h, d]) => dino.add(at(box(w, h, d, dm), x, y, z)));
  dino.add(at(box(1, 1, 6.2, mat('#ffffff')), 12, 17, 0)); scene.add(dino);
  const ufo = new THREE.Group(); ufo.add(new THREE.Mesh(new THREE.CylinderGeometry(9, 11, 2.5, 16), CHROME)); ufo.add(at(new THREE.Mesh(new THREE.SphereGeometry(5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7fe3c4', emissive: '#2ecc71', emissiveIntensity: .5 })), 0, 1, 0));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(4, 8, 1, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#b4ffb4', transparent: true, opacity: .3, side: THREE.DoubleSide })); ufo.add(beam); scene.add(ufo);
  const flood = flat(0, 128, W, 28, new THREE.MeshStandardMaterial({ color: '#3d7fd1', transparent: true, opacity: .55 }), 0); scene.add(flood);
  const craterM = mat('#3b3b3b'), craters = [];
  const ray = new THREE.Raycaster(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v3 = new THREE.Vector3();
  let size = [0, 0];

  // ---------- thumbnails for the garage cards and showroom ----------
  let tr = null; const thumbs = new Map();
  function thumb(shape, paint) {
    const key = shape + paint; if (thumbs.has(key)) return thumbs.get(key);
    if (!tr) { tr = { r: new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), s: new THREE.Scene(), c: new THREE.PerspectiveCamera(26, 2, 1, 200) };
      tr.r.setSize(240, 120); tr.s.add(new THREE.HemisphereLight('#ffffff', '#445', 1.4)); const l = new THREE.DirectionalLight('#fff', 1.6); l.position.set(20, 30, 25); tr.s.add(l); }
    const car = buildCar(shape, paint), L = (SPEC[shape] || SPEC.sedan).L, k = 13 / Math.max(L, 11);
    car.scale.setScalar(k); car.rotation.y = -.55; tr.s.add(car);
    tr.c.position.set(0, 9, 30); tr.c.lookAt(0, 2.2, 0); tr.r.render(tr.s, tr.c); tr.s.remove(car);
    const out = document.createElement('canvas'); out.width = 240; out.height = 120; out.getContext('2d').drawImage(tr.r.domElement, 0, 0);
    thumbs.set(key, out); return out;
  }

  function resize() {
    const w = holder.clientWidth || 1280, h = Math.round(w * H / W);
    if (w === size[0] && h === size[1]) return; size = [w, h];
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  return {
    thumb,
    // town point -> pixel on the overlay canvas (ow x oh)
    project(x, y, h, ow, oh) { const [X, Z] = P(x, y); v3.set(X, h, Z).project(camera); return [(v3.x + 1) / 2 * ow, (1 - v3.y) / 2 * oh, v3.z < 1]; },
    // overlay pixel -> town point on the ground
    pick(px, py, ow, oh) { ray.setFromCamera({ x: px / ow * 2 - 1, y: -(py / oh) * 2 + 1 }, camera); const hit = ray.ray.intersectPlane(groundPlane, v3); return hit ? [hit.x + 160, hit.z + 100] : [-1, -1]; },
    draw(s) {
      resize();
      const dt = s.dt;
      // camera: town view, or a chase cam on the strip (raceFocus = town x of the racers)
      const focus = s.raceFocus, fx = focus === false ? 0 : P(focus, 0)[0];
      const tp = focus !== false ? new THREE.Vector3(fx - 30, 42, 165) : home.pos, tl = focus !== false ? new THREE.Vector3(fx + 18, 0, 70) : home.look;
      cam.pos.lerp(tp, Math.min(1, dt * 2.5)); cam.look.lerp(tl, Math.min(1, dt * 2.5));
      camera.position.copy(cam.pos); camera.lookAt(cam.look);
      // day and night
      const hr = s.hour, day = Math.max(0, Math.sin((hr - 6) / 12 * Math.PI)), night = 1 - Math.min(1, day * 2.5);
      const ang = (hr - 6) / 12 * Math.PI;
      sun.position.set(Math.cos(ang) * 260, 60 + Math.max(0, Math.sin(ang)) * 260, 140); sun.intensity = .25 + day * 1.5;
      hemi.intensity = .35 + day * .65;
      const sky = new THREE.Color('#1b2340').lerp(new THREE.Color('#a8d8f0'), Math.min(1, day * 1.6)); scene.background = sky; scene.fog.color = sky;
      WIN.emissiveIntensity = night * 1.4; HEAD.emissiveIntensity = .6 + night * 2;
      // cars
      for (const m of meshes.values()) m.seen = false;
      for (const d of s.cars) placeCar(d.ref, d.x + d.ox, d.y + d.oy, d.dir, dt, d.lift);
      for (const [c, m] of meshes) if (!m.seen) { m.g.visible = false; if (!s.keep.has(c)) { m.g.parent && m.g.parent.remove(m.g); meshes.delete(c); } }
      showTurn.rotation.y += dt * .8;
      if (s.showcase) { const m = carMesh(s.showcase); m.g.position.set(0, 0, 0); m.g.rotation.y = 0; if (m.g.parent !== showTurn) showTurn.add(m.g); m.g.visible = true; m.seen = true; }
      if (crane) crane.position.y = 24 - (s.crane > 0 ? Math.sin((2.2 - s.crane) / 2.2 * Math.PI) * 18 : 0);
      water.position.y = -.2 + Math.sin(s.t * 1.5) * .15;
      // particles (2D particles fly up the screen; here that becomes height above the ground)
      let n = 0;
      for (const p of s.particles) {
        if (n >= MAXP) break; if (p.y0 == null) p.y0 = p.y;
        const [X, Z] = P(p.x, p.y0), h = Math.max(.3, 2 + (p.y0 - p.y) * 1.2);
        dummy.position.set(X, h, Z); dummy.scale.setScalar((p.s || 1) * .9); dummy.updateMatrix(); parts.setMatrixAt(n, dummy.matrix); parts.setColorAt(n, parseCol(p.c)); n++;
      }
      for (const f of s.frogs) { if (n >= MAXP) break; if (f.gy == null) f.gy = Math.random() * 150; const [X, Z] = P(f.x, f.gy); dummy.position.set(X, Math.max(.6, (150 - f.y) * .6), Z); dummy.scale.set(1.6, 1.2, 1.6); dummy.updateMatrix(); parts.setMatrixAt(n, dummy.matrix); parts.setColorAt(n, tmpC.set('#4cd137')); n++; }
      parts.count = n; parts.instanceMatrix.needsUpdate = true; if (parts.instanceColor) parts.instanceColor.needsUpdate = true;
      // effects
      meteor.visible = !!s.meteor; if (s.meteor) { const m = s.meteor, k = m.t, [X0, Z0] = P(m.x, m.ty), [X1, Z1] = P(m.tx, m.ty); meteor.position.set(X0 + (X1 - X0) * k, 160 * (1 - k) + 2, Z0 + (Z1 - Z0) * k); meteor.rotation.x += dt * 6; }
      tornado.visible = !!s.tornado; if (s.tornado) { const [X, Z] = P(s.tornado.x, s.tornado.y); tornado.position.set(X, 0, Z); tornado.rotation.y += dt * 9; }
      dino.visible = !!s.dino; if (s.dino) { const [X, Z] = P(s.dino.x, 164); dino.position.set(X, Math.abs(Math.sin(s.t * 8)) * 1.2, Z); }
      ufo.visible = !!s.ufo; if (s.ufo) { const c = s.ufo.car, [X, Z] = P(c.x, c.y); ufo.position.set(X, 40 + Math.max(0, 1 - s.ufo.t) * 80, Z); ufo.rotation.y += dt * 4; beam.visible = s.ufo.t > 1; beam.scale.y = 38; beam.position.y = -19; }
      flood.visible = s.flood > 0; flood.position.y = Math.min(1.6, s.flood / 6);
      while (craters.length < s.craters.length) { const c = s.craters[craters.length], [X, Z] = P(c.x, c.y), m = new THREE.Mesh(new THREE.CylinderGeometry(5, 4, .3, 10), craterM); scene.add(at(m, X, .2, Z)); craters.push(m); }
      sun.target.position.set(0, 0, 0);
      renderer.render(scene, camera);
    },
  };
}
