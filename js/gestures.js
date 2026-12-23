/* Titanik Atölyesi – hareketler: el sallama, danslar, alkış, onay, selam, zafer */
window.TA = window.TA || {};
{
const { sin, cos, abs, max, PI, floor } = Math;
TA.GES = [
  { n: 'El salla', d: 3.2, back: 0 }, { n: 'Dans', d: 0, back: 1 }, { n: 'Horon', d: 0, back: 2 }, { n: 'Zeybek', d: 0, back: 3 },
  { n: 'Alkış', d: 6, back: 4 }, { n: 'Onay', d: 2.6, back: 5 }, { n: 'Selam', d: 2.6, back: 6 }, { n: 'Zafer', d: 4, back: 4 }
];
/* Eklem hedefleri: a üst kol, f ön kol, t uyluk, s baldır; y zıplama, x yana salınım, r dönüş */
const P = [
  t => ({ aR: [-2.75, 0, .32 + sin(t * 2) * .05], fR: [-.2, 0, sin(t * 9.5) * .5], aL: [.05, 0, -.1], b: [0, 0, sin(t * 4.7) * .03] }),
  t => { const b = t * 2 * PI * .98, s = sin(b), q = floor(t / 4.08) % 4, h = abs(s); if (q === 0) return { aR: [-1.35 - s * .75, 0, .25], fR: [-1.1, 0, 0], aL: [-1.35 + s * .75, 0, -.25], fL: [-1.1, 0, 0], tL: [-.18 - max(0, s) * .5, 0, -.08], sL: [.36 + max(0, s) * .8, 0, 0], tR: [-.18 - max(0, -s) * .5, 0, .08], sR: [.36 + max(0, -s) * .8, 0, 0], y: -.03 + abs(cos(b)) * .05, x: s * .07, r: s * .25, b: [.04, s * .12, -s * .06] };
    if (q === 1) return { aR: s > 0 ? [-2.6, 0, .75] : [-.45, 0, -.35], fR: [s > 0 ? -.05 : -.5, 0, 0], aL: [-.4, 0, -.75], fL: [-1.7, 0, 0], tL: [-.1, 0, -.14], sL: [.2 + h * .25, 0, 0], tR: [-.1, 0, .14], sR: [.2 + h * .25, 0, 0], y: -.05 + h * .03, x: s * .11, r: s * .35, b: [0, 0, -s * .1] };
    if (q === 2) return { aR: [-1.5, 0, 1.35 * (s > 0 ? 1 : .35)], fR: [s > 0 ? 0 : -1.5, 0, 0], aL: [-1.5, 0, -1.35 * (s < 0 ? 1 : .35)], fL: [s < 0 ? 0 : -1.5, 0, 0], tL: [-.35 - s * .3, 0, 0], sL: [.6 + s * .25, 0, 0], tR: [-.35 + s * .3, 0, 0], sR: [.6 - s * .25, 0, 0], y: -.08 + abs(cos(b)) * .07, r: b * .25, b: [.06, 0, 0] };
    return { aR: [-2.9, 0, .35 + s * .3], fR: [-.3, 0, 0], aL: [-2.9, 0, -.35 + s * .3], fL: [-.3, 0, 0], tL: [-.5 * max(0, s) * 1.6, 0, 0], sL: [1.1 * max(0, s), 0, 0], tR: [-.5 * max(0, -s) * 1.6, 0, 0], sR: [1.1 * max(0, -s), 0, 0], y: h * .07, x: -s * .1, r: -s * .2, b: [0, 0, s * .08] }; },
  t => { const b = t * 2 * PI * 2.1, s = sin(b), c = cos(b), q = floor(t / 3.8) % 2, tr = sin(t * 46) * .05; return { aR: [-2.75 + tr, 0, .55], fR: [-.45 + tr, 0, 0], aL: [-2.75 - tr, 0, -.55], fL: [-.45 - tr, 0, 0], tL: q ? [-.25 - max(0, s) * .85, 0, 0] : [-.3 + s * .35, 0, 0], sL: q ? [.5 + max(0, s) * .9, 0, 0] : [.55 - s * .2, 0, 0], tR: q ? [-.25 - max(0, -s) * .85, 0, 0] : [-.3 - s * .35, 0, 0], sR: q ? [.5 + max(0, -s) * .9, 0, 0] : [.55 + s * .2, 0, 0], y: -.07 + abs(c) * .06, x: q ? 0 : sin(t * 1.65) * .35, r: sin(t * .8) * .25, b: [.12 + (q ? .08 : 0), tr * 2, tr] }; },
  t => { const u = t % 6.4 / 6.4, k = max(0, sin(u * 2 * PI)), m = max(0, -sin(u * 2 * PI)), w = sin(t * .98) * .12, d = u > .82 ? sin((u - .82) / .18 * PI) : 0; return { aR: [-.15, 0, 1.62 + w - d * .4], fR: [-.12, 0, .16], aL: [-.15, 0, -1.62 + w + d * .4], fL: [-.12, 0, -.16], tL: [-1.35 * k - .5 * d, 0, 0], sL: [1.35 * k + 1.1 * d, 0, 0], tR: [-1.2 * m - 1.2 * d, 0, 0], sR: [1.3 * m + 1.2 * d, 0, 0], y: -.02 - d * .2, x: (k - m) * -.06, r: t * .42, b: [.02 + d * .1, 0, w * .5] }; },
  t => { const s = max(0, sin(t * 15)); return { hR: [[-.02 - s * .11, 1.27, .36], [-.8, -1, -.1]], hL: [[.02 + s * .11, 1.27, .36], [.8, -1, -.1]], y: abs(sin(t * 7.5)) * .01, b: [.03, 0, 0] }; },
  t => { const e = Math.min(1, t * 3), k = sin(e * PI) * .06; return { hR: [[-.19, 1.33 + k, .4 * e + .05], [-.6, -1, -.2]], thumb: e > .7 ? [-.19, 1.36 + k, .415] : null, b: [.03, 0, 0] }; },
  t => ({ hR: [[-.115, 1.69, .115], [-1, -.12, .18]], aL: [0, 0, -.05], fL: [0, 0, 0], sL: [0, 0, 0], sR: [0, 0, 0], b: [-.03, 0, 0] }),
  t => { const s = abs(sin(t * 7)), k = sin(t * 14) * .12; return { aR: [-2.85 + k, 0, .4], fR: [-.35 - k, 0, 0], aL: [-2.85 - k, 0, -.4], fL: [-.35 + k, 0, 0], y: s * .2, tL: [-s * .35, 0, 0], sL: [s * .7, 0, 0], tR: [-s * .2, 0, 0], sR: [s * .5, 0, 0] }; }
];
const REST = { aR: [0, 0, .09], aL: [0, 0, -.09], fR: [-.22, 0, 0], fL: [-.22, 0, 0], tL: [0, 0, 0], tR: [0, 0, 0], sL: [.04, 0, 0], sR: [.04, 0, 0] };
/* Eli istenen noktaya götüren iki kemikli çözüm (gövde ekseninde) */
const T = window.THREE, dn = new T.Vector3(0, -1, 0), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), qa = new T.Quaternion(), qf = new T.Quaternion();
function reach(up, fo, side, [h, pole], e) { const L1 = .285, L2 = .275; v1.set(h[0] - side * .205, h[1] - 1.42, h[2]); const d = Math.min(L1 + L2 - .004, v1.length()); v1.normalize(); v2.set(...pole); v2.addScaledVector(v1, -v2.dot(v1)).normalize(); const c = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), s = Math.sqrt(max(0, 1 - c * c)); v3.copy(v1).multiplyScalar(c).addScaledVector(v2, s); qa.setFromUnitVectors(dn, v3); v1.multiplyScalar(d).addScaledVector(v3, -L1).normalize().applyQuaternion(qf.copy(qa).invert()); qf.setFromUnitVectors(dn, v1); up.quaternion.slerp(qa, e); fo.quaternion.slerp(qf, e); }
/* h: TA.human çıktısı. Hareketler aynadaki gibi yazıldı, sağ yan -X olduğu için yan işaretler çevrilir */
TA.gest = (h, i, t, dt) => {
  const p = P[i](t), e = 1 - Math.exp(-dt * 16), J = h.j; for (const k in REST) { if (p.hR && (k === 'aR' || k === 'fR') || p.hL && (k === 'aL' || k === 'fL')) continue; const v = p[k] || REST[k], r = J[k].rotation; r.x += (v[0] - r.x) * e; r.y += (-v[1] - r.y) * e; r.z += (-v[2] - r.z) * e; } if (p.hR) reach(J.aR, J.fR, -1, p.hR, e); if (p.hL) reach(J.aL, J.fL, 1, p.hL, e);
  const b = p.b || [0, 0, 0]; h.body.rotation.x += (b[0] - h.body.rotation.x) * e; h.body.rotation.y += (-b[1] - h.body.rotation.y) * e; h.body.rotation.z += (-b[2] - h.body.rotation.z) * e; h.in.position.y += ((p.y || 0) - h.in.position.y) * e; h.in.position.x += (-(p.x || 0) - h.in.position.x) * e; h.in.rotation.y = -(p.r || 0); h.thumb.visible = !!p.thumb; if (p.thumb) h.thumb.position.set(...p.thumb); h.busy = true;
};
}
