// Smooth luxury SUV: tall beveled body, twin grille, slim lamps, kinked window line and roof rails.
import * as T from '../vendor/three/three.module.min.js';
import { builder, plate, rim } from './smooth.js';

const R = 1.29, AXLES = [-4.1, 4.06], SIDE = 2.65, CAB = 2.25;
const chrome = '#dfe5ea', dark = '#15181f', trim = '#2a2d33', glass = '#1a2c40', tire = '#1b1d22', led = '#f4fbff';
const tumble = y => 1 - .1 * Math.min(1, Math.max(0, (y - 3.3) / 1.7));

function bodyShape() {
  const s = new T.Shape();
  s.moveTo(-6.15, 1); s.lineTo(-6.15, 2.95); s.quadraticCurveTo(-6.15, 3.1, -5.95, 3.1);
  s.lineTo(3.6, 3.1); s.quadraticCurveTo(5.2, 3.08, 5.95, 2.98); s.quadraticCurveTo(6.15, 2.95, 6.15, 2.75);
  s.lineTo(6.15, 1.05); s.quadraticCurveTo(6.15, .85, 5.9, .85);
  for (const x of [...AXLES].reverse()) {
    s.lineTo(x + 1.65, .85); s.lineTo(x + 1.65, R); s.absarc(x, R, 1.65, 0, Math.PI, false); s.lineTo(x - 1.65, .85);
  }
  s.lineTo(-5.9, .85); s.quadraticCurveTo(-6.15, .85, -6.15, 1);
  return s;
}

function cabinShape() {
  const s = new T.Shape();
  s.moveTo(-6, 3); s.lineTo(-6, 3.2);
  s.quadraticCurveTo(-5.85, 4.6, -5.4, 4.85); s.quadraticCurveTo(-1.5, 5.06, 1.6, 4.98);
  s.quadraticCurveTo(2.9, 4.75, 3.75, 3.2); s.lineTo(3.75, 3);
  return s;
}

// o grows the outline for the chrome surround. The rear window kicks up at its back edge.
function windows(o) {
  const front = new T.Shape(), back = new T.Shape(), quarter = new T.Shape();
  front.moveTo(-.2 - o, 3.45 - o); front.lineTo(3.25 + o, 3.45 - o);
  front.quadraticCurveTo(2.4, 4.55 + o, 1.3, 4.72 + o); front.lineTo(-.2 - o, 4.74 + o); front.lineTo(-.2 - o, 3.45 - o);
  back.moveTo(-3.2 - o, 3.45 - o); back.lineTo(-.5 + o, 3.45 - o); back.lineTo(-.5 + o, 4.76 + o);
  back.lineTo(-3.2 - o, 4.76 + o); back.lineTo(-3.2 - o, 3.45 - o);
  quarter.moveTo(-3.45 + o, 3.45 - o); quarter.lineTo(-4.5, 3.45 - o); quarter.quadraticCurveTo(-4.85 - o, 3.5 - o, -4.95 - o, 3.9);
  quarter.lineTo(-4.9 - o, 4.62 + o); quarter.lineTo(-3.45 + o, 4.72 + o); quarter.lineTo(-3.45 + o, 3.45 - o);
  return new T.ShapeGeometry([front, back, quarter], 12);
}

function archFlare() {
  const s = new T.Shape();
  s.moveTo(1.72, 0); s.absarc(0, 0, 1.72, 0, Math.PI, false); s.lineTo(-1.45, 0); s.absarc(0, 0, 1.45, Math.PI, 0, true);
  return new T.ExtrudeGeometry(s, { depth: .08, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2, curveSegments: 32 });
}

export function kaito(paint) {
  const { add, done } = builder();
  const lean = v => { v.z *= tumble(v.y); };

  const body = new T.ExtrudeGeometry(bodyShape(), { depth: 4.66, steps: 10, curveSegments: 20,
    bevelEnabled: true, bevelThickness: .32, bevelSize: .2, bevelSegments: 5 }).translate(0, 0, -2.33);
  add(body, (c, n) => n.y < -.7 || AXLES.some(x => Math.hypot(c.x - x, c.y - R) < 1.48) ? dark : paint);
  add(new T.BoxGeometry(11.6, 2, 3.4).translate(0, 1.8, 0), dark);

  const cabin = new T.ExtrudeGeometry(cabinShape(), { depth: 3.94, steps: 8, curveSegments: 24,
    bevelEnabled: true, bevelThickness: .28, bevelSize: .18, bevelSegments: 5 }).translate(0, 0, -1.97);
  add(cabin, (c, n) => {
    if (Math.abs(n.z) > .9 || Math.abs(c.z) > 1.97 || c.y < 3.4) return paint;
    return c.x > 1.7 || c.x < -5.4 ? glass : paint;
  }, lean);
  for (const s of [-1, 1]) {
    add(windows(.06).translate(0, 0, s * (CAB + .005)), chrome, lean);
    add(windows(0).translate(0, 0, s * (CAB + .015)), glass, lean);
    for (const x of [-.35, -3.32]) add(plate(.3, 1.3, .04, .02).translate(x, 4.1, s > 0 ? CAB : -CAB - .02), dark, lean);
    // Roof rails on two posts each.
    add(plate(6.4, .12, .05, .14).translate(-1.9, 5.15, s * 1.5 - .07), chrome);
    for (const x of [-4.9, 1.1]) add(plate(.3, .25, .05, .1).translate(x, 5.02, s * 1.5 - .05), trim);
  }

  // Front: tall twin grille, slim dark lamps with LED brows, wide black intake and skid plate.
  const front = (g, c, y, z, out = 0) => add(g.rotateY(Math.PI / 2).translate(6.33 + out, y, z), c);
  for (const s of [-1, 1]) {
    front(plate(1.05, 1.15, .3, .08), chrome, 2.15, s * .6);
    front(plate(.9, 1, .25, .08), dark, 2.15, s * .6, .03);
    for (let i = -2; i <= 2; i++) front(plate(.04, .9, .02, .08), '#8d97a3', 2.15, s * .6 + i * .15, .06);
    front(plate(1.3, .36, .1, .08), dark, 2.55, s * 1.75);
    front(plate(1.1, .06, .03, .08), led, 2.66, s * 1.72, .03);
    front(plate(.06, .22, .03, .08), led, 2.53, s * 1.2, .03);
    for (const z of [1.5, 2]) front(plate(.3, .18, .08, .08), '#cfe3ff', 2.5, s * z, .03);
    front(plate(.12, .5, .05, .08), chrome, 1.35, s * 1.95, .03);
  }
  front(plate(3.6, .45, .12, .08), dark, 1.3, 0);
  front(plate(2.4, .12, .05, .08), chrome, .98, 0);

  // Rear: L-shaped lamps, chrome bar, plate, black bumper and twin chrome tips.
  const rear = (g, c, y, z, out = 0) => add(g.rotateY(-Math.PI / 2).translate(-6.33 - out, y, z), c);
  for (const s of [-1, 1]) {
    rear(plate(1.3, .3, .08, .08), '#9e1424', 2.8, s * 1.65);
    rear(plate(.3, .6, .08, .08), '#9e1424', 2.6, s * 2.15);
    rear(plate(1.1, .06, .03, .08), '#ff3436', 2.82, s * 1.6, .03);
    rear(plate(.06, .45, .03, .08), '#ff3436', 2.6, s * 2.15, .03);
    rear(plate(.6, .2, .08, .08), chrome, .98, s * 1.4, .03);
  }
  rear(plate(2, .06, .03, .06), chrome, 2.78, 0);
  rear(plate(1, .45, .05, .06), '#f4f1e8', 2, 0);
  rear(plate(4.2, .5, .12, .08), dark, 1.2, 0);

  // Sides: arch flares, black sills, handles, door seams, mirrors.
  for (const s of [-1, 1]) {
    const side = (g, c, x, y, d) => add(g.translate(x, y, s > 0 ? SIDE - .005 : -SIDE + .005 - d), c);
    for (const x of AXLES) side(archFlare(), trim, x, R, .11);
    side(plate(4.7, .35, .08, .05), trim, 0, .85, .05);
    for (const x of [-1.6, 1.4]) side(plate(.45, .1, .05, .04), chrome, x, 3.05, .04);
    for (const x of [-2.35, -.35, 2.3]) side(plate(.025, 2.3, .01, .006), dark, x, 2.05, .006);
    add(plate(.45, .35, .1, .5).translate(3.2, 3.65, s > 0 ? 2.25 : -2.75), paint);
  }

  // Wheels: tall tires, ten-spoke rims, dark center caps.
  const profile = [[.95, -.46], [1.18, -.48], [1.26, -.4], [R, -.22], [R, .22], [1.26, .4], [1.18, .48], [.95, .46]];
  for (const x of AXLES) for (const s of [-1, 1]) {
    add(new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 40).rotateX(Math.PI / 2).translate(x, R, s * 2.25), tire);
    add(new T.CircleGeometry(.97, 32).translate(x, R, s * 2.55), '#20242c');
    add(rim(.95, .3, .82, 10, .2).translate(x, R, s > 0 ? 2.58 : -2.66), chrome);
    add(new T.CylinderGeometry(.18, .18, .1, 20).rotateX(Math.PI / 2).translate(x, R, s * 2.66), '#2b3442');
  }
  return done();
}
