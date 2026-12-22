// Shared parts for smooth cars: beveled plates, spoked rims, per-face colors and creased smooth normals.
import * as T from '../vendor/three/three.module.min.js';

export const smoothMaterial = new T.MeshPhysicalMaterial({
  vertexColors: true, roughness: .3, metalness: .12, clearcoat: .9, clearcoatRoughness: .12, side: T.DoubleSide,
});

export function plate(w, h, r, d = .06) {
  const s = new T.Shape(), x = w / 2, y = h / 2;
  r = Math.min(r, x, y);
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .015, bevelSize: .015, bevelSegments: 2, curveSegments: 6 });
}

export function rim(outer = .74, spokeIn = .3, holeOut = .62, n = 10, gap = .22) {
  const s = new T.Shape();
  s.absarc(0, 0, outer, 0, Math.PI * 2, false);
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n + gap / 2, b = a + Math.PI * 2 / n - gap, h = new T.Path();
    h.absarc(0, 0, holeOut, a, b, false); h.absarc(0, 0, spokeIn, b, a, true); s.holes.push(h);
  }
  return new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .025, bevelSize: .02, bevelSegments: 2, curveSegments: 24 });
}

// Smooth normals across faces that meet at less than the crease angle; sharper edges stay crisp.
function creasedNormals(pos, crease = Math.cos(Math.PI * 40 / 180)) {
  const tris = pos.length / 9, raw = new Float32Array(tris * 3), unit = new Float32Array(tris * 3), map = new Map();
  const key = i => Math.round(pos[i] * 1e4) + ',' + Math.round(pos[i + 1] * 1e4) + ',' + Math.round(pos[i + 2] * 1e4);
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let t = 0; t < tris; t++) {
    a.fromArray(pos, t * 9); b.fromArray(pos, t * 9 + 3); c.fromArray(pos, t * 9 + 6);
    c.sub(b); a.sub(b); c.cross(a);
    raw.set([c.x, c.y, c.z], t * 3);
    c.normalize(); unit.set([c.x, c.y, c.z], t * 3);
    for (let v = 0; v < 3; v++) {
      const k = key(t * 9 + v * 3);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(t);
    }
  }
  const out = new Float32Array(pos.length), n = new T.Vector3();
  for (let t = 0; t < tris; t++) for (let v = 0; v < 3; v++) {
    n.set(0, 0, 0);
    for (const u of map.get(key(t * 9 + v * 3))) {
      const dot = unit[t * 3] * unit[u * 3] + unit[t * 3 + 1] * unit[u * 3 + 1] + unit[t * 3 + 2] * unit[u * 3 + 2];
      if (dot > crease) n.x += raw[u * 3], n.y += raw[u * 3 + 1], n.z += raw[u * 3 + 2];
    }
    n.normalize(); out.set([n.x, n.y, n.z], t * 9 + v * 3);
  }
  return out;
}

// Collects colored triangles; done() returns one geometry with creased smooth normals.
export function builder() {
  const points = [], colors = [], rgb = new T.Color(), p = new T.Vector3(), q = new T.Vector3(), w = new T.Vector3();
  // paint is a color or (center, normal) => color, judged on the part before warp is applied.
  function add(geo, paintBy, warp) {
    const g = geo.index ? geo.toNonIndexed() : geo, src = g.attributes.position.array;
    for (let i = 0; i < src.length; i += 9) {
      p.fromArray(src, i); q.fromArray(src, i + 3); w.fromArray(src, i + 6);
      // Box center, so both halves of a quad get the same color and edges stay straight.
      const center = p.clone().min(q).min(w).add(p.clone().max(q).max(w)).multiplyScalar(.5);
      const normal = w.clone().sub(q).cross(p.clone().sub(q)).normalize();
      rgb.set(typeof paintBy === 'function' ? paintBy(center, normal) : paintBy);
      for (const v of [p, q, w]) {
        if (warp) warp(v);
        points.push(v.x, v.y, v.z); colors.push(rgb.r, rgb.g, rgb.b);
      }
    }
  }
  function done() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(creasedNormals(points), 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.computeBoundingBox();
    return geometry;
  }
  return { add, done };
}
