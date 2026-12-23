/* Titanik Atölyesi – katı cisimler: gemi 40 cm'lik küplere bölünür, yük ve sepet bu ızgaraya çarpar */
window.TA = window.TA || {};
{
const C = .4, X0 = -142, Y0 = -1, Z0 = -22, NX = 710, NY = 160, NZ = 110, N = NX * NY * NZ;
const S = TA.Solid = { C, occ: null, clear() { this.occ ? this.occ.fill(0) : this.occ = new Uint8Array(N); }, on: new Set() };
const idx = (x, y, z) => { const i = Math.floor((x - X0) / C), j = Math.floor((y - Y0) / C), k = Math.floor((z - Z0) / C); return i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ ? -1 : (i * NY + j) * NZ + k; };
S.at = (x, y, z) => { const q = idx(x, y, z); return q >= 0 && S.occ[q] > 0; };
/* Parça yüzeyinden sık noktalar (gemi ekseninde, parça merkezine göre) */
function surface(p, step, add) {
  const V = (a, i, o) => { o[0] = a.getX(i); o[1] = a.getY(i); o[2] = a.getZ(i); return o; }, A = [0, 0, 0], B = [0, 0, 0], D = [0, 0, 0];
  for (const m of p.inner.children) { if (!m.isMesh) continue; const g = m.geometry, a = g.attributes.position, ix = g.index, n = ix ? ix.count : a.count;
    for (let t = 0; t < n; t += 3) { V(a, ix ? ix.getX(t) : t, A); V(a, ix ? ix.getX(t + 1) : t + 1, B); V(a, ix ? ix.getX(t + 2) : t + 2, D);
      const e = Math.max(Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), Math.hypot(D[0] - A[0], D[1] - A[1], D[2] - A[2]), Math.hypot(D[0] - B[0], D[1] - B[1], D[2] - B[2])), k = Math.max(1, Math.ceil(e / step));
      if (k === 1) { add((A[0] + B[0] + D[0]) / 3, (A[1] + B[1] + D[1]) / 3, (A[2] + B[2] + D[2]) / 3); continue; }
      for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) { const u = i / k, v = j / k, w = 1 - u - v; add(A[0] * w + B[0] * u + D[0] * v, A[1] * w + B[1] * u + D[1] * v, A[2] * w + B[2] * u + D[2] * v); } } }
}
/* Her parça için: yerindeyken kapladığı küpler ve taşınırken denenecek noktalar */
S.prepare = p => {
  if (p.vox) return; const q = p.q, hx = p.home.x, hy = p.home.y, hz = p.home.z, set = new Set(), pts = new Map(), fin = new Map(), cf = Math.max(.4, Math.min(.75, p.size.length() / 30)), c = Math.max(.5, Math.min(1.6, p.size.length() / 14)); const { x: qx, y: qy, z: qz, w: qw } = q;
  surface(p, C * .9, (x, y, z) => { const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x), k = idx(x + qw * tx + qy * tz - qz * ty + hx, y + qw * ty + qz * tx - qx * tz + hy, z + qw * tz + qx * ty - qy * tx + hz); if (k >= 0) set.add(k); const key = Math.round(x / c) + ',' + Math.round(y / c) + ',' + Math.round(z / c); if (!pts.has(key)) pts.set(key, [x, y, z]); const kf = Math.round(x / cf) + ',' + Math.round(y / cf) + ',' + Math.round(z / cf); if (!fin.has(kf)) fin.set(kf, [x, y, z]); });
  p.vox = Int32Array.from(set); let L = [...pts.values()]; if (L.length > 700) { const s = L.length / 700; L = Array.from({ length: 700 }, (_, i) => L[Math.floor(i * s)]); } p.pts = Float32Array.from(L.flat()); p.fine = Float32Array.from([...fin.values()].flat());
};
S.sync = (parts, seated) => { for (const p of parts) { const s = seated(p); if (s === S.on.has(p)) continue; S.prepare(p); const o = S.occ, d = s ? 1 : -1; for (const k of p.vox) o[k] += d; s ? S.on.add(p) : S.on.delete(p); } };
S.reset = () => { S.clear(); S.on.clear(); };
/* Bir dikdörtgenin üstündeki en yüksek dolu küp (gemi ekseninde) */
S.topOf = (x0, x1, z0, z1) => { const o = S.occ, i0 = Math.max(0, Math.floor((x0 - X0) / C)), i1 = Math.min(NX - 1, Math.floor((x1 - X0) / C)), k0 = Math.max(0, Math.floor((z0 - Z0) / C)), k1 = Math.min(NZ - 1, Math.floor((z1 - Z0) / C)); let m = -1; for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) for (let j = NY - 1; j > m; j--) if (o[(i * NY + j) * NZ + k]) { m = j; break; } return m < 0 ? -9 : Y0 + (m + 1) * C; };
/* Bu duruşta kaç nokta dolu küpe giriyor */
S.hits = (p, x, y, z, q, lim = 1e9, fine) => { S.prepare(p); const P = fine ? p.fine : p.pts, { x: qx, y: qy, z: qz, w: qw } = q, o = S.occ; let n = 0; for (let i = 0; i < P.length; i += 3) { const a = P[i], b = P[i + 1], c = P[i + 2], tx = 2 * (qy * c - qz * b), ty = 2 * (qz * a - qx * c), tz = 2 * (qx * b - qy * a), k = idx(a + qw * tx + qy * tz - qz * ty + x, b + qw * ty + qz * tx - qx * tz + y, c + qw * tz + qx * ty - qy * tx + z); if (k >= 0 && o[k] && ++n > lim) return n; } return n; };
S.tol = p => Math.max(3, p.pts.length / 3 * .04);
const n3 = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }, DIRS = [[0, 1, 0], [0, 0, 1], [0, 0, -1], n3(0, -.2, 1), n3(0, -.2, -1), n3(0, 1, .7), n3(0, 1, -.7), n3(0, 1, .25), n3(0, 1, -.25), [1, 0, 0], [-1, 0, 0]];
/* Yuvaya hangi yönden çarpmadan girilir: yön, çarpışmanın bağışlandığı yarıçap, vincin yükü bırakacağı uzaklık */
S.approach = p => {
  S.prepare(p); const h = p.home, tol = S.tol(p), T = 15, st = .4; let best = null;
  for (const d of DIRS) { if (d[2] && Math.abs(h.z) > 1 && h.z * d[2] < 0) continue; const hit = s => S.hits(p, h.x + d[0] * s, h.y + d[1] * s, h.z + d[2] * s, p.q, tol) > tol; let last = 0, far = T; for (let s = .8; s <= T; s += st) if (hit(s)) { if (s < 3.4) last = s; else { far = s - st; break; } } const r = Math.max(1, last + st);
    let D = 0; for (let s = r + 2; s <= far - .4; s += 1) { if (h.y + d[1] * s - p.size.y / 2 < -1.9 || h.z + d[2] * s < -26 || Math.abs(h.x + d[0] * s) > 150) break; let ok = true; for (let y = h.y + d[1] * s; y < 62; y += 1.2) if (S.hits(p, h.x + d[0] * s, y, h.z + d[2] * s, p.q, tol) > tol) { ok = false; break; } if (ok) { D = s; break; } }
    if (!D) continue; const cost = r + D * .25 + (d[1] === 1 ? 0 : .6); if (!best || cost < best.cost) best = { d, r, D, cost }; if (best.r <= 1 && d[1] === 1) break; }
  return best || { d: [0, 1, 0], r: 60, D: 4, cost: 99, bad: true };
};
}
