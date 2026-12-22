// Smooth luxury sedan: beveled extruded body and cabin, lathed tires, crisp trim, creased smooth normals.
import * as T from '../vendor/three/three.module.min.js';
import { builder, plate, rim } from './smooth.js';

const R = 1.04, AXLES = [-3.94, 3.92], SIDE = 2.43, CAB = 1.95;
const chrome = '#dfe5ea', gold = '#d4b06a', dark = '#15181f', glass = '#1a2c40', tire = '#1b1d22';
const tumble = y => 1 - .12 * Math.min(1, Math.max(0, (y - 2.85) / 1.4));

function bodyShape() {
  const s = new T.Shape();
  s.moveTo(-6.12, .75); s.lineTo(-6.12, 2.35);
  s.quadraticCurveTo(-6.12, 2.62, -5.8, 2.64); s.lineTo(-4.6, 2.67); s.lineTo(3.3, 2.67);
  s.quadraticCurveTo(5, 2.62, 5.85, 2.35); s.quadraticCurveTo(6.17, 2.2, 6.17, 1.9);
  s.lineTo(6.17, .8); s.quadraticCurveTo(6.17, .63, 5.95, .63);
  for (const x of [...AXLES].reverse()) {
    s.lineTo(x + 1.38, .63); s.lineTo(x + 1.38, R); s.absarc(x, R, 1.38, 0, Math.PI, false); s.lineTo(x - 1.38, .63);
  }
  s.lineTo(-5.9, .63); s.quadraticCurveTo(-6.12, .63, -6.12, .75);
  return s;
}

function cabinShape() {
  const s = new T.Shape();
  s.moveTo(-4.8, 2.6); s.lineTo(-4.8, 2.75);
  s.quadraticCurveTo(-3.6, 3.95, -2.4, 4.1); s.quadraticCurveTo(-.7, 4.22, .9, 4.1);
  s.quadraticCurveTo(2.3, 3.9, 3.4, 2.75); s.lineTo(3.4, 2.6);
  return s;
}

// o grows the outline for the chrome surround.
function windows(o) {
  const rear = new T.Shape(), front = new T.Shape();
  rear.moveTo(-3.9 - o, 2.98 - o); rear.lineTo(-.85 + o, 2.98 - o); rear.lineTo(-.85 + o, 3.98 + o);
  rear.quadraticCurveTo(-1.9, 3.98 + o, -2.5, 3.9 + o); rear.quadraticCurveTo(-3.3, 3.75 + o, -3.9 - o, 2.98 - o);
  front.moveTo(-.55 - o, 2.98 - o); front.lineTo(2.95 + o, 2.98 - o);
  front.quadraticCurveTo(2, 3.75 + o, .8, 3.97 + o); front.lineTo(-.55 - o, 3.99 + o); front.lineTo(-.55 - o, 2.98 - o);
  return new T.ShapeGeometry([rear, front], 12);
}

export function royale(paint) {
  const { add, done } = builder();
  const lean = v => { v.z *= tumble(v.y); };

  // Body: side profile with crisp wheel arches, rounded on every edge.
  const body = new T.ExtrudeGeometry(bodyShape(), { depth: 4.3, steps: 10, curveSegments: 20,
    bevelEnabled: true, bevelThickness: .28, bevelSize: .18, bevelSegments: 5 }).translate(0, 0, -2.15);
  add(body, (c, n) => n.y < -.7 || AXLES.some(x => Math.hypot(c.x - x, c.y - R) < 1.24) ? dark : paint);
  add(new T.BoxGeometry(11.6, 1.8, 3).translate(0, 1.4, 0), dark);

  // Cabin: dark roof, glass screens front and back, paint pillars.
  const cabin = new T.ExtrudeGeometry(cabinShape(), { depth: 3.4, steps: 8, curveSegments: 24,
    bevelEnabled: true, bevelThickness: .25, bevelSize: .15, bevelSegments: 5 }).translate(0, 0, -1.7);
  add(cabin, (c, n) => {
    if (Math.abs(n.z) > .9 || Math.abs(c.z) > 1.7 || c.y < 2.9) return paint;
    if (c.x > 1 || c.x < -2.45) return glass;
    return c.y > 4 ? dark : paint;
  }, lean);
  for (const s of [-1, 1]) {
    add(windows(.06).translate(0, 0, s * (CAB + .005)), chrome, lean);
    add(windows(0).translate(0, 0, s * (CAB + .015)), glass, lean);
    add(plate(.3, 1, .04, .02).translate(-.7, 3.48, s > 0 ? CAB : -CAB - .02), dark, lean);
  }

  // Front: chrome-framed grille with slats, framed headlamps and amber corners.
  const front = (g, c, y, z, out = 0) => add(g.rotateY(Math.PI / 2).translate(6.33 + out, y, z), c);
  front(plate(1.5, .8, .1, .08), chrome, 1.15, 0);
  front(plate(1.3, .66, .06, .08), dark, 1.15, 0, .03);
  for (let i = -3; i <= 3; i++) front(plate(.05, .6, .02, .08), chrome, 1.15, i * .17, .06);
  for (const s of [-1, 1]) {
    front(plate(1.15, .42, .1, .08), chrome, 1.65, s * 1.5);
    front(plate(1, .3, .08, .08), '#fff6dc', 1.65, s * 1.5, .03);
    front(plate(.3, .14, .05, .08), '#ffad32', 1.2, s * 1.75);
  }
  // Hood ornament.
  add(plate(.3, .24, .08, .04).translate(4.85, 2.82, -.02), chrome);

  // Rear: full-width light bar, lamps, plate, chrome trim and twin exhausts.
  const rear = (g, c, y, z, out = 0) => add(g.rotateY(-Math.PI / 2).translate(-6.33 - out, y, z), c);
  rear(plate(3.6, .1, .04, .06), '#ff3436', 2.13, 0);
  rear(plate(3.4, .06, .03, .06), chrome, 1.72, 0);
  rear(plate(.95, .42, .05, .06), '#f4f1e8', 1.3, 0);
  for (const s of [-1, 1]) {
    rear(plate(1, .36, .08, .08), '#9e1424', 2.05, s * 1.5);
    rear(plate(.86, .24, .06, .08), '#ff3436', 2.05, s * 1.5, .03);
    add(new T.CylinderGeometry(.14, .14, .4, 16).rotateZ(Math.PI / 2).translate(-6.32, .55, s * 1.3), chrome);
  }

  // Sides: belt chrome, gold pinstripe, rocker chrome, handles, door seams, mirrors.
  for (const s of [-1, 1]) {
    const side = (g, c, x, y, d) => add(g.translate(x, y, s > 0 ? SIDE - .005 : -SIDE + .005 - d), c);
    side(plate(7.7, .06, .03, .03), chrome, -.55, 2.55, .03);
    side(plate(11.4, .035, .017, .02), gold, -.1, 2.32, .02);
    side(plate(5.2, .09, .04, .03), chrome, 0, .62, .03);
    for (const x of [-1.55, 1.45]) side(plate(.42, .09, .04, .04), chrome, x, 2.12, .04);
    for (const x of [-2.6, -.7, 2.5]) side(plate(.025, 2, .01, .006), dark, x, 1.6, .006);
    add(plate(.42, .3, .1, .45).translate(3, 3.05, s > 0 ? 1.95 : -2.4), paint);
  }

  // Wheels: rounded tires, dark dish, ten-spoke chrome rims, gold center caps.
  const profile = [[.72, -.42], [.95, -.44], [1.02, -.36], [R, -.2], [R, .2], [1.02, .36], [.95, .44], [.72, .42]];
  for (const x of AXLES) for (const s of [-1, 1]) {
    const zc = s * 2.04;
    add(new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 40).rotateX(Math.PI / 2).translate(x, R, zc), tire);
    add(new T.CircleGeometry(.76, 32).translate(x, R, s * 2.33), '#20242c');
    add(rim().translate(x, R, s > 0 ? 2.36 : -2.44), chrome);
    add(new T.CylinderGeometry(.16, .16, .1, 20).rotateX(Math.PI / 2).translate(x, R, s * 2.44), gold);
  }

  return done();
}
