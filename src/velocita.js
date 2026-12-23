// Smooth mid-engine supercar: lofted body from cross-sections, teardrop canopy, eye-socket lamps, door scoops and a rear wing.
import * as T from '../vendor/three/three.module.min.js';
import { builder, plate, rim } from './smooth.js';

const R = .96, AXLES = [-4.31, 4.23], HALF = 6.6, FLOOR = .42, LEDGE = .2;
const dark = '#0e1014', carbon = '#1d2026', glass = '#14222f', tire = '#1b1d22', led = '#f4fbff';

// Smooth Catmull-Rom lookup over [x, value] pairs sorted by x.
function curve(pairs) {
  return x => {
    const n = pairs.length - 1;
    if (x <= pairs[0][0]) return pairs[0][1];
    if (x >= pairs[n][0]) return pairs[n][1];
    let i = 0;
    while (x > pairs[i + 1][0]) i++;
    const v = k => pairs[Math.max(0, Math.min(n, k))][1];
    const t = (x - pairs[i][0]) / (pairs[i + 1][0] - pairs[i][0]);
    const p0 = v(i - 1), p1 = v(i), p2 = v(i + 1), p3 = v(i + 2);
    return .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  };
}

const halfWidth = curve([[-6.6, 2.3], [-5.6, 2.68], [-4.3, 2.8], [-3, 2.72], [-1, 2.5], [1, 2.45], [3, 2.55], [4.2, 2.66], [5.2, 2.55], [6.1, 2.2], [6.6, 1.5]]);
const shoulder = curve([[-6.6, 1.55], [-5.7, 1.8], [-4.3, 1.98], [-3, 1.75], [-1.5, 1.5], [0, 1.45], [2.5, 1.45], [3.4, 1.72], [4.2, 1.88], [5.2, 1.66], [6.1, 1.15], [6.6, .82]]);
const canopyWidth = curve([[-6.6, 1.85], [-5, 2.15], [-3, 1.95], [-1.5, 1.55], [0, 1.55], [1.2, 1.7], [2.4, 1.85], [4, 1.95], [6.6, 1.1]]);
const roof = curve([[-6.6, 1.72], [-5.2, 1.98], [-3.6, 2.35], [-2.2, 3.0], [-1, 3.3], [0, 3.28], [1, 2.85], [2.1, 2.05], [2.7, 1.72], [4, 1.68], [5.4, 1.42], [6.6, .88]]);

const scoop = (x, y) => ((x + 2.05) / 1.05) ** 2 + ((y - 1.08) / .36) ** 2;
const inArch = (x, y) => AXLES.some(a => Math.hypot(x - a, y - R) < 1.14);

// One point of the cross-section at x, from the sill (s = 0) to the roof center (s = 1).
function section(x, s) {
  const hw = halfWidth(x), sh = shoulder(x), cw = Math.min(canopyWidth(x), hw - .25), y0 = sh + LEDGE;
  let y, z;
  if (s < .3) {
    const k = s / .3;
    y = FLOOR + (sh - FLOOR) * k; z = hw * (.9 + .1 * Math.sin(k * Math.PI / 2));
    const e = scoop(x, y);
    if (e < 1) z -= .38 * Math.sqrt(1 - e);
  } else if (s < .45) {
    const k = (s - .3) / .15;
    z = hw - (hw - cw) * (1 - Math.cos(k * Math.PI / 2)); y = sh + LEDGE * Math.sin(k * Math.PI / 2);
  } else {
    const f = (s - .45) / .55 * Math.PI / 2, top = roof(x);
    z = cw * Math.cos(f) ** (2 / 2.4); y = y0 + (top - y0) * Math.sin(f) ** (2 / 2.4);
  }
  if (s < .3 && y < sh - .04 && inArch(x, y)) z = Math.min(z, hw * .7);
  const e = ((x - 5.95) / .72) ** 2 + ((z - 1.62) / .5) ** 2;
  if (s >= .3 && s < .6 && e < 1) y -= .14 * Math.sqrt(1 - e);
  return [y, z];
}

function bodyGeometry(nx = 280, ns = 64) {
  const pos = [], idx = [], ring = 2 * ns + 1;
  for (let i = 0; i <= nx; i++) {
    const x = -HALF + 2 * HALF * i / nx;
    for (let j = -ns; j <= ns; j++) {
      const [y, z] = section(x, 1 - Math.abs(j) / ns);
      pos.push(x, y, Math.sign(j || 1) * (j ? z : 0));
    }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ring - 1; j++) {
    const a = i * ring + j, b = a + ring;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  // Fan caps at the nose and tail.
  for (const i of [0, nx]) {
    const c = pos.length / 3;
    pos.push(i ? HALF : -HALF, (FLOOR + roof(i ? HALF : -HALF)) / 2, 0);
    for (let j = 0; j < ring - 1; j++) idx.push(c, i * ring + j, i * ring + j + 1);
    idx.push(c, i * ring + ring - 1, i * ring);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}

export function velocita(paint) {
  const { add, done } = builder();

  add(bodyGeometry(), c => {
    const x = c.x, y = c.y, az = Math.abs(c.z), sh = shoulder(x), top = roof(x);
    if (x > HALF - .02) return y < .95 ? dark : paint;
    if (x < -HALF + .02) return y > top - .2 ? paint : dark;
    if (y < .55) return carbon;
    if (y < sh - .04 && inArch(x, y) && az > halfWidth(x) * .69) return dark;
    if (y < sh && scoop(x, y) < 1) return dark;
    if (y > sh + .3) {
      if (x > .7 && x < 2.45 && az < canopyWidth(x) * .86) return glass;
      if (x > -1.5 && x < .55 && y < top - .25) return glass;
      if (x > -1.3 && x < .65) return carbon;
      if (x > -2.7 && x < -1.5 && az < canopyWidth(x) * .7) return glass;
    }
    // Door shut line and the black blade that runs down from the scoop.
    if (y < sh + .05 && Math.abs(x - 2.2) < .035) return dark;
    if (y < sh && y > .55 && Math.abs(x + 3.15 + (y - 1) * .4) < .05) return dark;
    return paint;
  });
  add(new T.BoxGeometry(2 * HALF - .4, .1, 4.4).translate(0, FLOOR + .02, 0), carbon);

  // Front: carbon splitter, LED boomerang lamps in each socket, lower intake bars.
  add(new T.BoxGeometry(.8, .07, 3.9).translate(6.35, .38, 0), carbon);
  for (const s of [-1, 1]) {
    const y = shoulder(5.95) + LEDGE - .1;
    add(plate(.9, .07, .03, .05).rotateX(-Math.PI / 2).rotateY(s * .5).translate(5.95, y, s * 1.62), led);
    add(plate(.35, .07, .03, .05).rotateX(-Math.PI / 2).rotateY(-s * .9).translate(6.25, y, s * 1.35), led);
    add(plate(.5, .14, .05, .06).rotateY(Math.PI / 2).translate(HALF + .02, .7, s * 1.5), '#2a2f38');
  }
  for (let i = -2; i <= 2; i++) add(plate(.05, .32, .02, .06).rotateY(Math.PI / 2).translate(HALF + .03, .72, i * .32), '#3a404a');

  // Rear: thin LED blade, slim lamps, twin high exhausts, diffuser fins, wing on two posts.
  const rear = (g, c, y, z, out = 0) => add(g.rotateY(-Math.PI / 2).translate(-HALF - .02 - out, y, z), c);
  const ty = roof(-HALF) - .28;
  rear(plate(4, .07, .03, .05), '#ff2a2a', ty, 0);
  for (const s of [-1, 1]) {
    rear(plate(.9, .2, .08, .06), '#9e1424', ty - .12, s * 1.5);
    rear(plate(.75, .07, .03, .06), '#ff3a3a', ty - .12, s * 1.5, .03);
    add(new T.CylinderGeometry(.2, .2, .5, 20).rotateZ(Math.PI / 2).translate(-HALF + .1, 1.22, s * .38), '#4b5058');
    add(new T.CircleGeometry(.15, 20).rotateY(-Math.PI / 2).translate(-HALF - .16, 1.22, s * .38), dark);
    add(new T.BoxGeometry(.12, .5, .1).translate(-5.75, 2.2, s * 1.25), carbon);
    add(plate(1.25, .4, .08, .06).translate(-5.95, 2.42, s > 0 ? 2.25 : -2.31), carbon);
  }
  for (let i = -2; i <= 2; i++) add(new T.BoxGeometry(1.1, .36, .05).translate(-6.1, .62, i * .55), carbon);
  add(plate(1.3, .1, .05, 4.5).rotateZ(-.1).translate(-5.95, 2.5, -2.25), carbon);
  add(plate(1.2, .03, .015, 4.3).rotateZ(-.1).translate(-5.95, 2.57, -2.15), paint);

  // Mirrors on thin stalks, and a slim side blade under the doors.
  for (const s of [-1, 1]) {
    const z = canopyWidth(2.2) + .1;
    add(new T.BoxGeometry(.12, .08, .5).translate(2.15, shoulder(2.2) + .45, s * (z + .2)), carbon);
    add(plate(.55, .3, .12, .4).translate(2.1, shoulder(2.2) + .55, s > 0 ? z + .35 : -z - .75), paint);
    add(new T.BoxGeometry(5.6, .12, .14).translate(-.1, .58, s * (halfWidth(0) * .92)), carbon);
  }

  // Wheels: low tires, thin ten-spoke rims, brake discs, yellow calipers and center-lock nuts.
  const profile = [[.74, -.44], [.88, -.46], [.94, -.38], [R, -.2], [R, .2], [.94, .38], [.88, .46], [.74, .44]];
  for (const x of AXLES) for (const s of [-1, 1]) {
    const zc = s * (halfWidth(x) - .52);
    add(new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 40).rotateX(Math.PI / 2).translate(x, R, zc), tire);
    add(new T.CircleGeometry(.6, 32).translate(x, R, zc + s * .22), '#5a6068');
    add(plate(.42, .3, .1, .14).rotateZ(.9).translate(x + .32, R + .3, zc + s * .25 - (s < 0 ? .14 : 0)), '#f2c200');
    add(rim(.76, .2, .7, 10, .14).translate(x, R, s > 0 ? zc + .36 : zc - .44), '#c9cfd6');
    add(new T.CylinderGeometry(.13, .13, .14, 6).rotateX(Math.PI / 2).translate(x, R, zc + s * .46), '#2b3442');
  }
  return done();
}
