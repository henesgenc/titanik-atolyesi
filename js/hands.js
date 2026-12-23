/* Titanik Atölyesi – insan eli: kemik ölçülerinden yumuşak birleşimli yüzey (santimetre), sonra ağ.
   Sağ el: parmaklar -Z, avuç -Y, baş parmak -X yönünde. Sol el aynadır. */
window.TA = window.TA || {};
{
const T = window.THREE, { cos, sin, sqrt, min, max, abs, PI } = Math;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
/* Uçları farklı yarıçaplı kapsül: [ax,ay,az, bx,by,bz, ra, rb] */
const cap = (c, x, y, z) => { const px = x - c[0], py = y - c[1], pz = z - c[2], bx = c[3] - c[0], by = c[4] - c[1], bz = c[5] - c[2], h = min(1, max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))), dx = px - bx * h, dy = py - by * h, dz = pz - bz * h; return sqrt(dx * dx + dy * dy + dz * dz) - (c[6] + (c[7] - c[6]) * h); };
const ell = (e, x, y, z) => { const a = (x - e[0]) / e[3], b = (y - e[1]) / e[4], c = (z - e[2]) / e[5], k = sqrt(a * a + b * b + c * c); return (k - 1) * min(e[3], e[4], e[5]); };
const FING = [ // kök, boğum boyları, yarıçaplar
  { r: [-2.85, .2, -8.9], l: [4.3, 2.5, 2.0], w: [.98, .86, .78, .64], s: -.07 },
  { r: [-.8, .42, -9.2], l: [4.8, 2.9, 2.1], w: [1.0, .88, .8, .66], s: -.015 },
  { r: [1.2, .25, -8.75], l: [4.4, 2.7, 2.1], w: [.95, .83, .75, .62], s: .04 },
  { r: [2.95, -.15, -7.85], l: [3.4, 2.0, 1.9], w: [.84, .71, .65, .54], s: .1 }
];
const POSE = { // her parmak için üç eklem açısı, baş parmak noktaları, bilekten kola doğrultu
  grip: { c: [[1.12, 1.5, .85], [1.2, 1.52, .85], [1.25, 1.5, .85], [1.28, 1.45, .85]], t: [[-2.0, -.7, -2.0], [-4.15, -2.5, -5.0], [-3.5, -4.35, -7.4], [-1.3, -4.95, -8.5]], f: [.42, .02, .9] },
  pistol: { c: [[.5, .75, .4], [1.2, 1.5, .85], [1.25, 1.5, .85], [1.28, 1.45, .85]], t: [[-2.0, -.7, -2.0], [-4.3, -2.3, -5.2], [-4.3, -3.6, -8.0], [-3.7, -4.0, -10.3]], f: [.25, .02, .97] },
  hold: { c: [[.62, .62, .35], [.7, .66, .36], [.74, .68, .38], [.78, .66, .38]], t: [[-2.0, -.7, -2.0], [-4.6, -2.0, -4.6], [-5.6, -3.1, -7.3], [-5.5, -3.9, -9.8]], f: [.1, .06, .99] },
  rest: { c: [[.28, .42, .25], [.32, .46, .27], [.36, .5, .28], [.42, .5, .28]], t: [[-2.0, -.6, -2.0], [-4.8, -1.4, -4.7], [-6.3, -1.9, -7.4], [-6.8, -2.3, -9.9]], f: [0, .05, 1] }
};
function skeleton(P) {
  const fingers = [], nails = [], joints = [];
  FING.forEach((F, i) => { let [x, y, z] = F.r, a = 0; const L = []; joints.push([x, y + .75, z, 1]); for (let j = 0; j < 3; j++) { a += P.c[i][j]; const s = F.s * cos(a * .8), dx = s, dy = -sin(a), dz = -cos(a), nx = x + dx * F.l[j], ny = y + dy * F.l[j], nz = z + dz * F.l[j]; L.push([x, y, z, nx, ny, nz, F.w[j], F.w[j + 1]]); const ux = 0, uy = cos(a), uz = -sin(a); if (j < 2) joints.push([nx + ux * F.w[j + 1] * .8, ny + uy * F.w[j + 1] * .8, nz + uz * F.w[j + 1] * .8, .7]); else nails.push({ p: [nx - dx * .15 + ux * .5, ny - dy * .15 + uy * .5, nz - dz * .15 + uz * .5], n: [ux, uy, uz], d: [dx, dy, dz], w: F.w[3] * .82 }); [x, y, z] = [nx, ny, nz]; } fingers.push(L); });
  const t = P.t, th = [[...t[0], ...t[1], 1.45, 1.12], [...t[1], ...t[2], 1.08, .95], [...t[2], ...t[3], .95, .72]]; fingers.push(th);
  { const d = [0, 1, 2].map(k => t[3][k] - t[2][k]), l = Math.hypot(...d); d.forEach((v, k) => d[k] /= l); let n = [-.75, .45, -.2]; const q = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; n = n.map((v, k) => v - q * d[k]); const m = Math.hypot(...n); n = n.map(v => v / m); nails.push({ p: t[3].map((v, k) => v - d[k] * .15 + n[k] * .58), n, d, w: .72 }); joints.push([t[2][0] + n[0] * .8, t[2][1] + n[1] * .8, t[2][2] + n[2] * .8, .75]); }
  const f = P.f, fl = Math.hypot(...f), F = f.map(v => v / fl), palm = [];
  for (const [x, r0, r1, i] of [[-1.35, 1.25, 1.12, 0], [-.45, 1.3, 1.15, 1], [.5, 1.25, 1.1, 2], [1.35, 1.15, 1.0, 3]]) palm.push([x, 0, -1.2, FING[i].r[0], FING[i].r[1] - .18, FING[i].r[2] + .3, r0, r1]);
  const wrist = [-1, 1].map(s => [s * .95, 0, -1, s * 1.05 + F[0] * 9, F[1] * 9, F[2] * 9, 1.5, 1.85]);
  return { fingers, nails, joints, palm, wrist, F, bulge: [[-2.35, -.95, -4.3, 1.75, 1.35, 3.0], [2.35, -.95, -4.0, 1.35, 1.2, 3.2], [0, -.35, -5.8, 3.0, 1.15, 3.6]], tendon: FING.map((q, i) => [(i - 1.5) * .55, 1.12, -1.8, q.r[0], q.r[1] + .92, q.r[2] + .4, .1, .14]) };
}
function field(S) {
  return (x, y, z) => {
    let p = 1e3; for (const c of S.palm) p = smin(p, cap(c, x, y, z), 1.1); for (const e of S.bulge) p = smin(p, ell(e, x, y, z), 1.3); for (const c of S.wrist) p = smin(p, cap(c, x, y, z), 1.5); for (const c of S.tendon) p = smin(p, cap(c, x, y, z), .45);
    let f = 1e3; for (let i = 0; i < 5; i++) { let q = 1e3; for (const c of S.fingers[i]) q = smin(q, cap(c, x, y, z), .32); if (i === 4) p = smin(p, q, 1.1); else f = smin(f, q, .12); }
    let d = smin(p, f, .55); for (const n of S.nails) { const a = x - n.p[0], b = y - n.p[1], c = z - n.p[2], h = a * n.n[0] + b * n.n[1] + c * n.n[2], u = a * n.d[0] + b * n.d[1] + c * n.d[2], r = a * a + b * b + c * c - h * h - u * u; if (h > -.3 && abs(u) < .8 && r < n.w * n.w) d += .07 * max(0, 1 - (r / (n.w * n.w))) * max(0, 1 - abs(u) / .8); } return d;
  };
}
/* Yüzey ağı: her hücrede kenar kesişimlerinin ortalaması, sonra gradyanla yüzeye oturt */
function mesh(fn, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h), ny = Math.ceil((hi[1] - lo[1]) / h), nz = Math.ceil((hi[2] - lo[2]) / h), sx = nx + 1, sy = ny + 1, V = new Float32Array(sx * sy * (nz + 1)), id = (i, j, k) => (k * sy + j) * sx + i;
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) V[id(i, j, k)] = fn(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const vi = new Int32Array(sx * sy * (nz + 1)).fill(-1), P = [], I = [], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = C.map(c => V[id(i + c[0], j + c[1], k + c[2])]); let n = 0, a = 0, b = 0, c = 0; for (const [p, q] of E) if (v[p] < 0 !== v[q] < 0) { const t = v[p] / (v[p] - v[q]); a += C[p][0] + (C[q][0] - C[p][0]) * t; b += C[p][1] + (C[q][1] - C[p][1]) * t; c += C[p][2] + (C[q][2] - C[p][2]) * t; n++; } if (n) { vi[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + a / n) * h, lo[1] + (j + b / n) * h, lo[2] + (k + c / n) * h); } }
  const quad = (a, b, c, d, f) => f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c);
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { const o = V[id(i, j, k)] < 0; if (o !== V[id(i + 1, j, k)] < 0) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], o); if (o !== V[id(i, j + 1, k)] < 0) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], o); if (o !== V[id(i, j, k + 1)] < 0) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], o); }
  return { P, I };
}
const cache = {};
function handGeo(name) {
  if (cache[name]) return cache[name]; const S = skeleton(POSE[name]), fn = field(S), lo = [-9, -10.5, -19.5], hi = [7, 3.2, 8], { P, I } = mesh(fn, lo, hi, .27), n = P.length / 3, N = new Float32Array(n * 3), C = new Float32Array(n * 3), e = .06;
  const grad = (x, y, z) => { const a = fn(x + e, y, z) - fn(x - e, y, z), b = fn(x, y + e, z) - fn(x, y - e, z), c = fn(x, y, z + e) - fn(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
  const skin = new T.Color(0xc98e6b), red = new T.Color(0xb9694f), pale = new T.Color(0xdba98a), nail = new T.Color(0xe6bfae), dark = new T.Color(0x9a6246), col = new T.Color();
  for (let i = 0; i < n; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], g; for (let k = 0; k < 2; k++) { g = grad(x, y, z); const d = fn(x, y, z); x -= g[0] * d * .8; y -= g[1] * d * .8; z -= g[2] * d * .8; } g = grad(x, y, z); P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; N.set(g, i * 3);
    col.copy(skin); const pal = max(0, -g[1]); if (z > -9.5) col.lerp(pale, pal * .55); for (const j of S.joints) { const d = Math.hypot(x - j[0], y - j[1], z - j[2]); if (d < j[3] * 1.5) col.lerp(red, .5 * (1 - d / (j[3] * 1.5))); } const m = sin(x * 5.1 + z * 2.3) * sin(y * 4.3 - z * 3.1) * .5 + sin(x * 11 + y * 9) * sin(z * 10) * .5; col.lerp(m > 0 ? red : pale, abs(m) * .1);
    // parmak araları ve kıvrımlar koyulaşır
    const oc = fn(x + g[0] * .7, y + g[1] * .7, z + g[2] * .7); if (oc < .62) col.lerp(dark, min(.75, (.62 - oc) * 1.5));
    for (const q of S.nails) { const a = x - q.p[0], b = y - q.p[1], c = z - q.p[2], h = a * q.n[0] + b * q.n[1] + c * q.n[2], u = a * q.d[0] + b * q.d[1] + c * q.d[2], r = sqrt(max(0, a * a + b * b + c * c - h * h - u * u)), k = Math.hypot(r / (q.w * .86), u / .72); if (h > -.35 && k < 1.15 && g[0] * q.n[0] + g[1] * q.n[1] + g[2] * q.n[2] > .2) { col.lerp(k < .97 ? nail : dark, k < .97 ? .85 : .4); if (k < .97 && u > .5) col.lerp(new T.Color(0xf1e2d8), .7); } }
    C.set([col.r, col.g, col.b], i * 3);
  }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(Float32Array.from(P), 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('color', new T.BufferAttribute(C, 3)); G.setIndex(I); G.scale(.01, .01, .01); return cache[name] = { G, F: S.F };
}
let mats = null;
/* s: 1 sağ, -1 sol */
TA.handMesh = (pose, s = 1, light) => {
  mats = mats || { skin: new T.MeshStandardMaterial({ vertexColors: true, roughness: .52, metalness: 0, envMapIntensity: .75 }), cloth: TA.std({ color: 0x1f3b57, roughness: .93 }), cuff: TA.std({ color: 0xd95a1c, roughness: .85 }), band: TA.std({ color: 0xc9ccc4, roughness: .4, metalness: .3 }) };
  const { G, F } = handGeo(pose), g = new T.Group(), m = new T.Mesh(G, mats.skin); g.add(m); const pb = new TA.PB(), V = (k, a = 0) => new T.Vector3(F[0] * k, F[1] * k + a, F[2] * k);
  pb.rod(V(.052), V(.1), .0345, mats.cuff, 26, .0365); pb.rod(V(.1), V(.42), .0375, mats.cloth, 26, .062); pb.rod(V(.118), V(.134), .0395, mats.band, 26, .0403); pb.add(new T.TorusGeometry(.0335, .0035, 8, 28), mats.cuff, { p: V(.052), r: new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...F))) });
  g.add(...pb.build().children); g.scale.x = s; g.userData.s = s; return g;
};
/* Eli bir sapa oturt: o tutma noktası, d baş parmak tarafı (alet ucuna doğru), f dirseğe doğru yön */
const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), Q = new T.Matrix4(), O = new T.Vector3();
TA.poseHand = (g, o, d, f, at = [0, -.032, -.078]) => { const s = g.userData.s; X.copy(d).normalize().multiplyScalar(-1); Z.copy(f).addScaledVector(X, -f.dot(X)).normalize(); if (s < 0) X.multiplyScalar(-1); Y.crossVectors(Z, X).normalize(); Q.makeBasis(X, Y, Z); g.quaternion.setFromRotationMatrix(Q); g.scale.set(s, 1, 1); O.set(at[0] * s, at[1], at[2]).applyQuaternion(g.quaternion); g.position.copy(o).sub(O); };
}
