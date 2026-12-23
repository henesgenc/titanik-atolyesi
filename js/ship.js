/* Titanik Atölyesi – gemi geometrisi.
   Ölçüler gerçek metre cinsindendir: x = boy (pruva +), y = omurgadan yükseklik, z = en (sancak +).
   Maket bire bir ölçüdedir: 1 birim = 1 metre. */
window.TA = window.TA || {};
{
const T = THREE;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
TA.S = 1;
TA.math = { lerp, clamp, smooth };

/* ---------- Gövde formu ---------- */
const HL = 134.5;
const sheer = x => x > 0 ? 2.4 * Math.pow(x / HL, 2.2) : 1.3 * Math.pow(-x / HL, 2.2);
const stemX = y => HL - Math.max(0, 22 - y) * 0.05 - (y < 5 ? Math.pow((5 - y) / 5, 2) * 7 : 0);
const sternX = y => y < 9 ? -112 : -112 - 22.5 * Math.pow(Math.sin(Math.min(1, (y - 9) / 9) * Math.PI / 2), 1.0);
function halfB(x, y) {
  const v = clamp(y / 22);
  const db = clamp((stemX(y) - x) / lerp(95, 62, smooth(0, 1, v)));
  const e = 1 - Math.pow(1 - db, lerp(1.7, 2.2, v));
  const ds = clamp((x - sternX(y)) / lerp(100, 40, smooth(5, 18, y)));
  const rl = ds * ds * (3 - 2 * ds), ru = Math.sqrt(Math.max(0, 1 - (1 - ds) * (1 - ds)));
  const r = lerp(rl, ru, smooth(8, 17, y));
  const R = 4, inset = y < R ? R - Math.sqrt(R * R - (R - y) * (R - y)) : 0;
  return Math.max(0.22, (14.1 - inset) * e * r);
}
const hullTop = x => {
  const s = sheer(x);
  if (x > 96) return 22.3 + s + 1.0;
  if (x > 78) return 19.5 + s + 1.2;
  if (x > -78) return 22.3 + s;
  if (x > -95) return 19.5 + s + 1.2;
  return 22.3 + s + 0.4;
};
TA.hull = { HL, sheer, stemX, sternX, halfB, hullTop, RED: 10.6, line: x => 19.6 + sheer(x) };

/* ---------- Doku yardımcıları ---------- */
function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h); return c;
}
function tex(c, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new T.CanvasTexture(c);
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = aniso; return t;
}
TA.canvas = canvas; TA.tex = tex;
TA.MW = 2048; TA.MH = 256;
TA.maskCanvas = canvas(2048, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); });
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
TA.rnd = rnd;

/* ---------- Malzemeler ---------- */
const M = TA.M = {};
TA.envMats = [];
const std = TA.std = (o, w) => { const m = new T.MeshStandardMaterial(o); m.userData.env = o.envMapIntensity ?? 1; TA.envMats.push(m); if (w) TA.weather(m, w); return m; };
TA.buildMaterials = function () {
  M.primer = std({ color: 0x7d4432, roughness: .72, metalness: .15 }, { s: .3, a: .5, r: .3, b: .014, dirt: .9 });
  M.post = std({ color: 0x9a4631, roughness: .55, metalness: .1 }, { s: .22, a: .35, r: .2, b: .014, dirt: .6 });
  M.steel = std({ color: 0x7d8588, roughness: .42, metalness: .8 }, { s: .3, a: .3, r: .3, b: .03, dirt: .5 });
  M.dark = std({ color: 0x24282a, roughness: .6, metalness: .45 }, { s: .4, a: .4, r: .25, b: .03, dirt: .6 });
  M.boiler = std({ color: 0x3a3f41, roughness: .52, metalness: .55 }, { s: .25, a: .45, r: .3, b: .04, dirt: .9 });
  M.enamel = std({ color: 0x31574a, roughness: .42, metalness: .1 }, { s: .3, a: .25, r: .25, b: .02, dirt: .6 });
  M.brass = std({ color: 0xb08a48, roughness: .3, metalness: 1 }, { s: 1.6, a: .3, r: .3, b: .01, dirt: .4 });
  M.bronze = std({ color: 0xa87440, roughness: .32, metalness: .95 }, { s: .5, a: .3, r: .3, b: .02, dirt: .4 });
  M.white = std({ color: 0xdedbd0, roughness: .5, metalness: 0 }, { s: .16, a: .16, r: .22, b: .02, dirt: .5 });
  M.black = std({ color: 0x17191a, roughness: .45, metalness: .05 }, { s: .2, a: .4, r: .25, b: .03, dirt: .5 });
  M.buff = std({ color: 0xb87f45, roughness: .48, metalness: 0 }, { s: .16, a: .2, r: .22, b: .03, dirt: .55 });
  M.red = std({ color: 0x8c2622, roughness: .52, metalness: .02 }, { s: .22, a: .3, r: .25, b: .03, dirt: .6 });
  M.wood = std({ color: 0x8a6540, roughness: .78, metalness: 0 }, { s: .5, a: .5, r: .15, b: .05, dirt: .8, grain: 1 });
  M.canvasCover = std({ color: 0xc4bca4, roughness: .92, metalness: 0 }, { s: .8, a: .2, r: .1, b: .04, dirt: .5 });
  M.fire = new T.MeshStandardMaterial({ color: 0x3a1408, emissive: 0xff5a1a, emissiveIntensity: 1.4, roughness: .8 });
  M.glass = std({ color: 0xbfe0e2, roughness: .12, metalness: .1, emissive: 0xffdf9e, emissiveIntensity: 0 });
  M.lamp = new T.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xffe2a0, emissiveIntensity: 0, roughness: .4 });

  // Güverte tahtaları
  const deckC = canvas(1024, 1024, (g, w, h) => {
    g.scale(4, 4); w = h = 256;
    for (let i = 0; i < 16; i++) {
      const l = 62 + rnd() * 10;
      g.fillStyle = `hsl(34 ${32 + rnd() * 10}% ${l}%)`; g.fillRect(0, i * 16, w, 16);
      g.fillStyle = 'rgba(70,45,20,.75)'; g.fillRect(0, i * 16, w, 1.6);
      const j = rnd() * w; g.fillRect(j, i * 16, 1.6, 16);
      g.globalAlpha = .08; g.fillStyle = '#5b3a1a';
      for (let k = 0; k < 6; k++) g.fillRect(rnd() * w, i * 16 + rnd() * 16, 30 + rnd() * 80, 1);
      g.globalAlpha = 1;
    }
  });
  M.deck = std({ map: tex(deckC, { repeat: true }), color: 0xd2c6b2, roughness: .72, metalness: 0 }, { s: .14, a: .3, r: .25, b: .02, dirt: .6 });

  // Korkuluk
  const railC = canvas(512, 256, (g) => {
    g.scale(4, 4); g.clearRect(0, 0, 128, 64); g.fillStyle = '#fff';
    for (const y of [2, 22, 42]) g.fillRect(0, y, 128, 5);
    for (const x of [0, 64]) g.fillRect(x, 0, 7, 64);
  });
  M.rail = std({ map: tex(railC, { repeat: true }), transparent: true, alphaTest: .25, side: T.DoubleSide, roughness: .6 });
  M.rail.userData.noShadow = true;

  // Pencereli üstyapı yüzleri
  const house = (draw) => {
    const wins = [];
    const c = canvas(1024, 384, (g, w, h) => {
      g.scale(2, 2); w = 512; h = 192; g.fillStyle = '#f3f2ec'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#d9d8d0'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 7, w, 7);
      g.fillStyle = 'rgba(0,0,0,.05)'; for (let x = 0; x < w; x += 128) g.fillRect(x, 0, 2, h);
      draw((x, y, ww, hh, r = 3) => {
        wins.push([x, y, ww, hh, r]);
        g.fillStyle = '#b9b7ab'; g.beginPath(); g.roundRect(x - 4, y - 4, ww + 8, hh + 8, r + 3); g.fill();
        const gr = g.createLinearGradient(0, y, 0, y + hh); gr.addColorStop(0, '#2b3b44'); gr.addColorStop(1, '#4e646d');
        g.fillStyle = gr; g.beginPath(); g.roundRect(x, y, ww, hh, r); g.fill();
      }, g);
    });
    const e = canvas(1024, 384, (g, w, h) => {
      g.scale(2, 2); w = 512; h = 192;
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      for (const [x, y, ww, hh, r] of wins) { g.fillStyle = rnd() > .12 ? '#ffd38a' : '#7a5a2c'; g.beginPath(); g.roundRect(x, y, ww, hh, r); g.fill(); }
    });
    return std({ map: tex(c, { repeat: true }), emissiveMap: tex(e, { repeat: true }), emissive: 0xffffff, emissiveIntensity: 0, roughness: .5, metalness: 0, color: 0xe2dfd6, side: T.DoubleSide }, { s: .16, a: .14, r: .2, b: .015, dirt: .45 });
  };
  M.houseB = house(w => { for (let i = 0; i < 6; i++) w(16 + i * 85, 52, 26, 66); for (let i = 0; i < 6; i++) w(50 + i * 85, 52, 26, 66); });
  M.houseA = house((w, g) => { for (let i = 0; i < 4; i++) { w(14 + i * 128, 46, 42, 84); w(66 + i * 128, 46, 42, 84); } });
  M.houseC = house(w => { for (let i = 0; i < 5; i++) w(30 + i * 102, 54, 40, 56, 5); });
  M.bridgeW = house(w => { for (let i = 0; i < 8; i++) w(8 + i * 64, 40, 48, 70, 2); });
  TA.litMats = [M.houseB, M.houseA, M.houseC, M.bridgeW];
  M.port = std({ color: 0x141c22, roughness: .12, metalness: .3, emissive: 0xffc476, emissiveIntensity: 0 });
  M.portOff = std({ color: 0x141c22, roughness: .12, metalness: .3 });
  TA.litMats.push(M.port);

  buildHullMaterial();
  M.name = new T.MeshStandardMaterial({ map: tex(canvas(512, 96, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#f0d9a2'; g.font = '700 74px "Libre Franklin", Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '26px'; g.fillText('TITANIC', w / 2 + 12, h / 2 + 4);
  })), transparent: true, roughness: .4, metalness: .2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  M.name.userData.noShadow = true;
};

/* Gövde kaplaması: sac ek yerleri, perçinler ve boya sınırları gölgelendiricide hesaplanır; bire bir ölçüde yakından da keskindir */
const YM = 28;
function portholes() {
  const out = [];
  for (const [y0, xa, xb, r, gap] of [[17.4, -120, 122, .36, 3.1], [14.9, -112, 122, .34, 2.7], [12.6, -100, 118, .32, 3.4]]) {
    let x = xa; while (x < xb) { if (rnd() > .1 && !(y0 > 16 && ((x > 107 && x < 122) || (x > -129 && x < -113)))) out.push([x, y0 + sheer(x), r, rnd() > .2]); x += gap * (rnd() > .82 ? 1.8 : 1); }
  }
  return out;
}
TA.HANDPORTS = [-52, -40, -28, -14, 0, 14, 28, 40, 52, 64].map(x => [x, 12.6 + sheer(x)]); // elle takılacak lombozlar
const PORTS = portholes().filter(([x, y]) => !TA.HANDPORTS.some(h => Math.hypot(h[0] - x, h[1] - y) < 1.5));
function buildHullMaterial() {
  const grime = tex(canvas(512, 512, (g, w, h) => { g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, w, h); g.filter = 'blur(5px)'; for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '40,46,50'},${rnd() * .1})`; g.fillRect(rnd() * w, rnd() * h, 10 + rnd() * 90, 4 + rnd() * 26); } for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(150,90,60,${rnd() * .1})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 4 + rnd() * 20, 8 + rnd() * 46, 0, 0, 7); g.fill(); } }), { repeat: true });
  const mask = TA.maskTex = tex(TA.maskCanvas, { srgb: false, aniso: 2 }); mask.generateMipmaps = false; mask.minFilter = T.LinearFilter;
  const m = M.hull = std({ map: grime, roughness: .45, metalness: .5, side: T.DoubleSide });
  const col = h => ({ value: new T.Color(h) });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { wTex: { value: TA.noiseTex() }, paintMask: { value: mask }, cSteel: col(0x8a969b), cRed: col(0x9a2520), cBlack: col(0x1a1c1e), cGold: col(0xd8ab4e), cWhite: col(0xf3f2ec) });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vPz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPz = position.z;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPz;\n' + TA.BUMP + '\nfloat hBump = 0.;\nuniform sampler2D paintMask; uniform sampler2D wTex; uniform vec3 cSteel,cRed,cBlack,cGold,cWhite;\nfloat aal(float d,float w,float f){return 1.-smoothstep(w,w+max(f,1e-4)*1.4,d);}')
      .replace('#include <map_fragment>', `
        float hx = vMapUv.x*269.-134.5, hy = vMapUv.y*28.;
        float sh = hx>0. ? 2.4*pow(hx/134.5,2.2) : 1.3*pow(-hx/134.5,2.2);
        float fxw = fwidth(hx), fyw = fwidth(hy), ln = 19.6+sh;
        vec3 pc = mix(cRed, cBlack, smoothstep(10.6-fyw, 10.6+fyw, hy));
        pc = mix(pc, cGold, smoothstep(ln-fyw, ln+fyw, hy)); pc = mix(pc, cWhite, smoothstep(ln+.3-fyw, ln+.3+fyw, hy));
        float bw = 1.-smoothstep(.6,3.6,hy); hy -= vPz*bw; fyw = max(fyw, fwidth(hy));
        float yy = hy - sh*smoothstep(4.,18.,hy), row = floor(yy/2.05), dy = abs(fract(yy/2.05+.5)-.5)*2.05;
        float xx = hx + mod(row,2.)*4.5, dx = abs(fract(xx/9.+.5)-.5)*9.;
        float seam = max(aal(dy,.012,fyw), aal(dx,.012,fxw)) * clamp(.25/max(fxw,fyw),.25,1.);
        float lap = (1.-smoothstep(.0,.3,mod(yy,2.05)))*.10;
        vec2 q1 = vec2(mod(hx,.24)-.12, abs(dy-.11)); vec2 q2 = vec2(abs(dx-.11), mod(yy,.24)-.12);
        float rv = max(aal(length(q1),.038,fyw), aal(length(q2),.038,fxw)) * clamp(1.6-14.*max(fxw,fyw),0.,1.) * (1.-smoothstep(.1,.5,4.*bw*(1.-bw)));
        float hi = smoothstep(-.03,.03, min(length(q1),length(q2))==length(q1) ? (mod(yy,2.05)<1. ? .11-mod(yy,2.05) : -(mod(yy,2.05)-1.94)) *-1. : q2.y);
        float mk = smoothstep(.35,.65, texture2D(paintMask, vMapUv).r);
        vec3 hc = mix(cSteel, pc, mk) * mix(vec3(1.), texture2D(map, vec2(hx/14., hy/14.)).rgb*1.08, mix(1.,.45,mk));
        vec4 n1 = texture2D(wTex, vec2(hx*.021, hy*.021)), n2 = texture2D(wTex, vec2(hx*.19, hy*.012)), n3 = texture2D(wTex, vec2(hx,hy)*.33);
        float pl = fract(sin(dot(vec2(floor(xx/9.+.5), row), vec2(12.98,78.2)))*43758.5); hc *= mix(.86+.24*pl, .95+.08*pl, mk); hc *= .86+.28*n1.r;
        float strk = smoothstep(.52,.86,n2.r)*smoothstep(.35,.7,n1.b); hc = mix(hc, hc*vec3(.62,.46,.34), strk*mix(.75,.4,mk));
        float wl = smoothstep(2.4,.0,abs(hy-10.2))*n3.r; hc = mix(hc, hc*vec3(.72,.7,.6), wl*.5*mk);
        hc *= 1.-seam*.62; hc *= 1.-lap;
        float bf = clamp(1.3-9.*max(fxw,fyw),0.,1.); hBump = bf*(.03*rv - .012*seam) + .016*smoothstep(.0,.3,mod(yy,2.05)) + clamp(1.-1.2*max(fxw,fyw),0.,1.)*(.05*n1.g + .06*sin(3.1416*fract(yy/2.05))*sin(3.1416*fract(xx/3.))*pl + .006*n3.g); hc = mix(hc, hc*mix(.62,1.5,hi)+mix(.0,.012,hi), rv*.85);
        diffuseColor.rgb *= hc;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(mix(.44,.36,mk) + (texture2D(wTex, vec2(vMapUv.x*41., vMapUv.y*4.3)).r-.5)*.45, .12, 1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(.6,.0,mk);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(-vViewPosition, normal, vec2(dFdx(hBump), dFdy(hBump)), faceDirection);');
  };
}
TA.maskXY = (x, y) => [(x + HL) / (2 * HL) * TA.MW, TA.MH - y / YM * TA.MH];
TA.uvToShip = uv => [uv.x * 2 * HL - HL, uv.y * YM];

/* ---------- Parça birleştirici: malzeme başına tek mesh ---------- */
const V = (x, y, z) => new T.Vector3(x, y, z);
class PB {
  constructor() { this.m = new Map(); this.lines = []; }
  add(geo, mat, { p, r, s } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (p || r || s) g.applyMatrix4(new T.Matrix4().compose(p || V(0, 0, 0), new T.Quaternion().setFromEuler(r || new T.Euler()), s || V(1, 1, 1)));
    if (!this.m.has(mat)) this.m.set(mat, []);
    this.m.get(mat).push(g); return g;
  }
  box(w, h, d, mat, x, y, z, r) { return this.add(new T.BoxGeometry(w, h, d), mat, { p: V(x, y, z), r }); }
  cyl(r1, r2, h, mat, x, y, z, r, seg = 22, open = false) { return this.add(new T.CylinderGeometry(r1, r2, h, seg, 1, open), mat, { p: V(x, y, z), r }); }
  addM(geo, mat, m4) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m4); if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return g; }
  ball(rad, mat, x, y, z, s, r) { return this.add(this.low && rad < .1 ? new T.SphereGeometry(rad, 5, 3) : new T.SphereGeometry(rad, 20, 14), mat, { p: V(x, y, z), s, r }); }
  rod(a, b, rad, mat, seg = 8, rad2) {
    const d = b.clone().sub(a), g = new T.CylinderGeometry(rad2 ?? rad, rad, d.length(), seg);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
    return this.add(g, mat, { p: a.clone().add(b).multiplyScalar(.5) });
  }
  line(a, b) { this.lines.push(a.clone(), b.clone()); }
  each(fn) { for (const l of this.m.values()) for (const g of l) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) fn(p, i); } return this; }
  bend(k = 1) { this.each((p, i) => p.setY(i, p.getY(i) + sheer(p.getX(i)) * k)); for (const v of this.lines) v.y += sheer(v.x) * k; return this; }
  build() {
    const G = new T.Group();
    for (const [mat, list] of this.m) {
      let n = 0; for (const g of list) n += g.attributes.position.count;
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
      for (const g of list) {
        P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3);
        if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; g.dispose();
      }
      const B = new T.BufferGeometry();
      B.setAttribute('position', new T.BufferAttribute(P, 3)); B.setAttribute('normal', new T.BufferAttribute(N, 3)); B.setAttribute('uv', new T.BufferAttribute(U, 2));
      const mesh = new T.Mesh(B, mat); mesh.castShadow = !mat.userData.noShadow; mesh.receiveShadow = true; G.add(mesh);
    }
    if (this.lines.length) {
      const l = new T.LineSegments(new T.BufferGeometry().setFromPoints(this.lines), TA.ropeMat || (TA.ropeMat = new T.LineBasicMaterial({ color: 0x2a2f31 })));
      l.userData.rope = true; G.add(l);
    }
    return G;
  }
}
TA.PB = PB; TA.V = V;

/* Izgaradan geometri: rows[i][j] = [x,y,z,u,v] */
function gridGeo(rows, flip) {
  const ni = rows.length, nj = rows[0].length, P = [], U = [], I = [];
  for (const r of rows) for (const v of r) { P.push(v[0], v[1], v[2]); U.push(v[3], v[4]); }
  for (let i = 0; i < ni - 1; i++) for (let j = 0; j < nj - 1; j++) {
    const a = i * nj + j, b = (i + 1) * nj + j, c = b + 1, d = a + 1;
    flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  g.setIndex(I); g.computeVertexNormals(); return g;
}
const LEVELS = [0, .25, .7, 1.4, 2.4, 3.6];
function shellRows(xa, xb, side, nx, y0, y1) { // y1 null: küpeşteye kadar
  const ts = []; for (let i = 0; i <= nx; i++) ts.push(i / nx);
  for (const s of [96, 78, -78, -95]) if (s > xa && s < xb) { const t = (s - xa) / (xb - xa); ts.push(t - 1e-4, t + 1e-4); }
  ts.sort((a, b) => a - b);
  return ts.map(t => {
    const x0 = lerp(xa, xb, t), top = y1 ?? hullTop(x0), row = [];
    const pt = y => { const lo = Math.max(xa, sternX(y)), hi = Math.min(xb, stemX(y)), x = lerp(lo, hi, t), end = (t === 1 && xb > 134) || (t === 0 && xa < -134); return [x, y, end ? 0 : side * halfB(x, y), (x + HL) / (2 * HL), y / YM]; };
    if (y0 === 0) { const p0 = pt(0); p0[2] = 0; row.push(p0); for (const y of LEVELS) row.push(pt(y)); for (let k = 1; k <= 3; k++) row.push(pt(lerp(3.6, top, k / 3))); return row; }
    if (y0 === 9) { const yc = x0 >= -112 ? 9 : 9 + 18 / Math.PI * Math.asin(Math.min(1, (-112 - x0) / 22.5)); for (let k = 0; k <= 9; k++) { const y = lerp(yc, top, Math.pow(k / 9, 1.5)); row.push([x0, y, k && (t > 0 || xa > -134) ? side * halfB(x0, y) : 0, (x0 + HL) / (2 * HL), y / YM]); } }
    else for (let k = 0; k <= 7; k++) row.push(pt(lerp(y0, top, k / 7)));
    if (y1 == null) { const l = row[row.length - 1]; row.push([l[0], l[1], l[2] - side * Math.min(.45, Math.abs(l[2])), l[3], l[4]]); }
    return row;
  });
}
/* İki z sınırı arasında sac/güverte paneli */
function plate(pb, xa, xb, z0, z1, y0, y1, mat, top, step = 3) {
  const xs = stations(xa, xb, step), P = [], N = [], U = [], q = (a, b, c, d) => { const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(); for (const v of [a, b, c, a, c, d]) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); U.push(v.x / 4, v.z / 4); } };
  const flush = m => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); pb.add(g, m); P.length = N.length = U.length = 0; };
  const L = x => Math.min(z0(x), z1(x)), R = x => Math.max(z0(x), z1(x));
  for (let i = 0; i < xs.length - 1; i++) { const a = xs[i], b = xs[i + 1]; q(V(a, y1, R(a)), V(b, y1, R(b)), V(b, y1, L(b)), V(a, y1, L(a))); } flush(top);
  for (let i = 0; i < xs.length - 1; i++) { const a = xs[i], b = xs[i + 1]; q(V(a, y0, L(a)), V(b, y0, L(b)), V(b, y0, R(b)), V(a, y0, R(a))); q(V(a, y0, R(a)), V(b, y0, R(b)), V(b, y1, R(b)), V(a, y1, R(a))); q(V(b, y0, L(b)), V(a, y0, L(a)), V(a, y1, L(a)), V(b, y1, L(b))); }
  q(V(xb, y0, R(xb)), V(xb, y0, L(xb)), V(xb, y1, L(xb)), V(xb, y1, R(xb))); q(V(xa, y0, L(xa)), V(xa, y0, R(xa)), V(xa, y1, R(xa)), V(xa, y1, L(xa))); flush(mat);
}

/* x boyunca yarı genişlik fonksiyonundan kapalı kütle (ev, güverte) */
function stations(xa, xb, step = 4) {
  const s = new Set(); const n = Math.max(2, Math.ceil((xb - xa) / step));
  for (let i = 0; i <= n; i++) s.add(lerp(xa, xb, i / n));
  for (const d of [.15, .5, 1.1, 2, 3.2]) if (d < (xb - xa) / 2) { s.add(xa + d); s.add(xb - d); }
  return [...s].sort((a, b) => a - b);
}
function loft(pb, xa, xb, hf, y0, y1, side, top, { tile = 8, bottom = null, topTile = 4, step } = {}) {
  const xs = stations(xa, xb, step), P = [], N = [], U = [];
  const quad = (a, b, c, d, ua) => {
    const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
    for (const [v, u] of [[a, ua[0]], [b, ua[1]], [c, ua[2]], [a, ua[0]], [c, ua[2]], [d, ua[3]]]) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); U.push(u[0], u[1]); }
  };
  const flush = mat => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    pb.add(g, mat); P.length = N.length = U.length = 0;
  };
  // çevre: sancak kıçtan başa, sonra iskele baştan kıça
  const ring = [...xs.map(x => [x, hf(x)]), ...xs.slice().reverse().map(x => [x, -hf(x)])];
  let d = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, z1] = ring[i], [x2, z2] = ring[(i + 1) % ring.length], len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 1e-3) continue;
    const u1 = d / tile, u2 = (d + len) / tile; d += len;
    quad(V(x1, y0, z1), V(x2, y0, z2), V(x2, y1, z2), V(x1, y1, z1), [[u1, 0], [u2, 0], [u2, 1], [u1, 1]]);
  }
  flush(side);
  const cap = (y, mat, up) => {
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1], za = hf(a), zb = hf(b), k = topTile;
      if (up) quad(V(a, y, za), V(b, y, zb), V(b, y, -zb), V(a, y, -za), [[a / k, za / k], [b / k, zb / k], [b / k, -zb / k], [a / k, -za / k]]);
      else quad(V(a, y, -za), V(b, y, -zb), V(b, y, zb), V(a, y, za), [[a / k, 0], [b / k, 0], [b / k, 1], [a / k, 1]]);
    }
    flush(mat);
  };
  if (top) cap(y1, top, true);
  if (bottom) cap(y0, bottom, false);
}
function rail(pb, xa, xb, hf, y, { h = 1.15, ends = [false, false] } = {}) {
  const xs = stations(xa, xb), pts = s => xs.map(x => V(x, y, s * hf(x)));
  const strip = list => {
    const rows = []; let d = 0;
    list.forEach((p, i) => { if (i) d += p.distanceTo(list[i - 1]); rows.push([[p.x, p.y, p.z, d / 4, 0], [p.x, p.y + h, p.z, d / 4, 1]]); });
    pb.add(gridGeo(rows, false), M.rail);
  };
  strip(pts(1)); strip(pts(-1));
  if (ends[0]) strip([V(xa, y, -hf(xa)), V(xa, y, hf(xa))]);
  if (ends[1]) strip([V(xb, y, -hf(xb)), V(xb, y, hf(xb))]);
}
/* Ön yüzü yuvarlatılmış dikdörtgen plan */
const rounded = (xa, xb, w, ra = 1, rb = 1) => x => {
  let k = w;
  if (xb - x < rb) k = Math.min(k, w - rb * .9 * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(1 - (xb - x) / rb, 2)))) * Math.min(1, w / rb));
  if (x - xa < ra) k = Math.min(k, w - ra * .9 * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(1 - (x - xa) / ra, 2)))) * Math.min(1, w / ra));
  return Math.max(.05, k);
};

/* ---------- Tekrarlanan öğeler ---------- */
const HALF = Math.PI / 2, E = (x, y, z) => new T.Euler(x, y, z);
TA.propeller = function (pb, r, blades, mat, cap, dir = 1) {
  pb.add(new T.SphereGeometry(r * .24, 18, 12), cap, { s: V(1.7, 1, 1) });
  for (let i = 0; i < blades; i++) {
    const g = new T.SphereGeometry(1, 16, 12); g.scale(r * .035, r * .42, r * .27);
    // hafif burulma
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const a = dir * (.75 - .3 * (p.getY(k) / (r * .42))), x = p.getX(k), z = p.getZ(k); p.setX(k, x * Math.cos(a) - z * Math.sin(a)); p.setZ(k, x * Math.sin(a) + z * Math.cos(a)); }
    g.computeVertexNormals(); g.translate(0, r * .57, 0); g.rotateX(i / blades * Math.PI * 2);
    pb.add(g, mat);
  }
};
function boilerRow(pb, n, len, r) {
  const gap = r * 2 + .35;
  for (let i = 0; i < n; i++) {
    const z = (i - (n - 1) / 2) * gap;
    pb.cyl(r, r, len, M.boiler, 0, 0, z, E(0, 0, HALF), 22);
    for (const k of [-.32, 0, .32]) pb.cyl(r + .06, r + .06, .22, M.steel, k * len, 0, z, E(0, 0, HALF), 22);
    for (const s of len > 4 ? [-1, 1] : [1]) for (const [dy, dz] of [[-.9, -.95], [-1.25, 0], [-.9, .95]]) {
      pb.cyl(.52, .52, .16, M.fire, s * (len / 2 + .04), dy, z + dz, E(0, 0, HALF), 12);
      pb.cyl(.66, .66, .1, M.dark, s * (len / 2 + .02), dy, z + dz, E(0, 0, HALF), 12);
    }
  }
  pb.box(len * .9, .5, n * gap - .2, M.dark, 0, -r - .15, 0);
  // duman kanalı
  const g = new T.CylinderGeometry(2.6, Math.min(n * gap / 2, 9.5), 7.2, 4, 1); g.rotateY(Math.PI / 4); g.scale(.5, 1, 1);
  pb.add(g, M.steel, { p: V(0, r + 3.5, 0) });
  pb.box(3.4, 3, 3.4, M.steel, 0, r + 8.4, 0);
}
function lifeboat(pb, x, y, z, side, L = 9.1) {
  const B = L * .15, g = new T.SphereGeometry(1, 20, 10, 0, Math.PI * 2, HALF, HALF);
  g.scale(L / 2, 1.35, B);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.abs(p.getX(i)) / (L / 2); p.setY(i, p.getY(i) + t * t * .45); }
  g.computeVertexNormals(); pb.add(g, M.white, { p: V(x, y + 1.4, z) });
  const c = new T.SphereGeometry(1, 20, 6, 0, Math.PI * 2, 0, HALF); c.scale(L / 2 * .98, .42, B * .97);
  const q = c.attributes.position; for (let i = 0; i < q.count; i++) { const t = Math.abs(q.getX(i)) / (L / 2); q.setY(i, q.getY(i) + t * t * .45); }
  pb.add(c, M.canvasCover, { p: V(x, y + 1.42, z) });
  for (const k of [-.36, .36]) {
    const X = x + k * L;
    pb.box(.5, .5, 1.1, M.white, X, y - .1, z - side * 1.6);
    pb.rod(V(X, y, z - side * 1.75), V(X, y + 3.1, z - side * 1.35), .14, M.white, 7);
    const arc = new T.TorusGeometry(1.15, .13, 7, 10, Math.PI / 2); // y-x düzleminde çeyrek
    arc.rotateY(side > 0 ? -HALF : HALF); pb.add(arc, M.white, { p: V(X, y + 3.05, z - side * .25), r: E(0, Math.PI, 0) });
    pb.rod(V(X, y + 4.2, z - side * .25), V(X, y + 4.15, z + side * .1), .12, M.white, 6);
    pb.line(V(X, y + 4.1, z), V(X, y + 1.6, z));
  }
}
TA.lifeboat = lifeboat;
function crane(pb, x, y, z, ang) {
  pb.cyl(.75, .9, 2.2, M.white, x, y + 1.1, z, null, 12);
  pb.box(1.7, 1.2, 1.4, M.white, x, y + 2.6, z);
  const tip = V(x + Math.cos(ang) * 8.5, y + 7.6, z + Math.sin(ang) * 8.5);
  for (const k of [-.4, .4]) pb.rod(V(x - Math.sin(ang) * k, y + 2.6, z + Math.cos(ang) * k), tip, .16, M.white, 6);
  pb.rod(V(x, y + 2.6, z), V(x, y + 5.4, z), .16, M.white, 6);
  pb.line(V(x, y + 5.4, z), tip); pb.line(tip, V(tip.x, y + 2.4, tip.z));
  pb.ball(.3, M.dark, tip.x, y + 2.4, tip.z);
}
function cowl(pb, x, y, z, h, r, rot = 0) {
  pb.cyl(r * .62, r * .7, h, M.buff, x, y + h / 2, z, null, 12);
  const g = new T.SphereGeometry(r, 14, 10, 0, Math.PI * 2, 0, Math.PI * .62); g.scale(1, .85, 1); g.rotateZ(HALF * .92);
  pb.add(g, M.buff, { p: V(x, y + h + r * .3, z), r: E(0, rot, 0) });
  const o = new T.CylinderGeometry(r * .86, r * .86, .1, 16); o.rotateZ(HALF); pb.add(o, M.red, { p: V(x + Math.cos(rot) * r * .27, y + h + r * .32, z - Math.sin(rot) * r * .27), r: E(0, rot, 0) });
}

/* ---------- PARÇA LİSTESİ ---------- */
const Y = { C: 19.5, B: 22.3, A: 25.1, BOAT: 27.9, ROOF: 30.6 };
const FX = [50, 23, -4, -31];
TA.shipY = Y; TA.funnelX = FX;
const defs = TA.defs = [], decks = TA.decks = [], walls = TA.walls = [];
const def = (id, o) => defs.push({ id, kind: id, sym: 1, after: [], ex: V(0, 0, 0), ...o });
const split = (a, b, n) => Array.from({ length: n }, (_, i) => [lerp(a, b, i / n), lerp(a, b, (i + 1) / n)]);
const deckAt = (pid, xa, xb, hf, y, s = 0) => decks.push({ pid, xa, xb, hf, y, s }); // üstünde yürünebilen yüzey
const wallAt = (pid, xa, xb, hf, y0, y1) => walls.push({ pid, xa, xb, hf, y0, y1 });
const qx = a => new T.Quaternion().setFromAxisAngle(V(1, 0, 0), a);
const pick = (list, a, b) => list.filter(o => (o[0] ?? o) >= Math.min(a, b) && (o[0] ?? o) < Math.max(a, b));
const no = i => i + 1;

const onHull = (x, y, s) => { const e = .15, n = V(-(halfB(x + e, y) - halfB(x - e, y)) / (2 * e), -(halfB(x, y + e) - halfB(x, y - e)) / (2 * e), 1).normalize(); n.z *= s; return [V(x, y, s * halfB(x, y)), new T.Quaternion().setFromUnitVectors(V(0, 0, 1), n), n]; };

// 1. Omurga, dip sacları, postalar
split(-111, 124, 18).forEach(([a, b], i) => def('omurga-' + no(i), { stage: 0, name: 'Omurga kirişi', kind: 'omurga', sym: 2, bolts: () => [[a + .7, 1], [b - .7, 1], [a + .7, -1], [b - .7, -1]].map(([x, s]) => [V(x, 1.25, s * .23), V(0, 0, s)]), build: pb => {
  const L = b - a, x = (a + b) / 2; pb.box(L - .06, .5, 1.6, M.primer, x, .34, 0); pb.box(L - .06, 1.5, .45, M.primer, x, 1.2, 0); pb.box(L - .06, .18, 1.5, M.primer, x, 2.0, 0);
  for (let k = 0; k <= 6; k++) for (const s of [-1, 1]) pb.box(.1, 1.3, .5, M.primer, lerp(a + 1.6, b - 1.6, k / 6), 1.2, s * .46);
} }));
def('bodoslama-bas', { stage: 0, name: 'Baş bodoslama', after: ['omurga-18'], bd: 'z', build: pb => {
  let prev = null; for (let y = .5; y <= 23; y += 1.5) { const p = V(stemX(y) - 2, y, 0); if (prev) pb.rod(prev, p, .4, M.primer, 10); prev = p; }
  pb.rod(V(123.8, .6, 0), V(stemX(.5) - 2, .5, 0), .45, M.primer, 10); for (const y of [4, 8, 12, 16, 20]) pb.box(2.4, .16, .7, M.primer, stemX(y) - 3.2, y, 0);
} });
def('bodoslama-kic', { stage: 0, name: 'Kıç bodoslama', bd: 'z', after: ['omurga-1'], build: pb => {
  pb.box(9, .9, .9, M.post, -115.4, .45, 0); pb.box(.9, 9, .9, M.post, -111.5, 5, 0); pb.box(1, 10.7, .9, M.post, -118.9, 5.6, 0);
  let prev = null; for (let i = 0; i <= 8; i++) { const y = 9 + i * 1.2, p = V(sternX(y) + 2.4, y + .3, 0); if (prev) pb.rod(prev, p, .4, M.primer, 10); prev = p; } pb.rod(prev, V(-131.5, 22.3, 0), .4, M.primer, 10);
} });
split(-108, 117, 9).forEach(([a, b], i) => [1, -1].forEach(s => { const id = `dip-${no(i)}${s > 0 ? 's' : 'i'}`; def(id, { stage: 0, name: `Dip sacı ${no(i)}, ${s > 0 ? 'sancak' : 'iskele'}`, after: ['omurga-' + no(i * 2), 'omurga-' + no(i * 2 + 1)], build: pb => {
  const hf = x => Math.max(.9, halfB(x, 1.2) - 1.0); plate(pb, a + .02, b - .02, () => s * .3, x => s * hf(x), 2.1, 2.3, M.primer, M.primer, 5);
  for (let x = a + 1.2; x < b - .5; x += 3) { const w = hf(x); if (w > 1.6) pb.box(.12, 1.5, w - .9, M.primer, x, 1.35, s * (w + .7) / 2); }
  deckAt(id, a, b, hf, () => 2.3, s);
} }); }));
function ribs(a, b, side) { return pb => {
  const xs = [a + 1.67, a + 5, b - 1.67].filter(x => x < 131 && x > -131);
  for (const x of xs) { const topY = Y.C - .5 + sheer(x);
    if (side) for (const s of [side]) { const P = []; for (let k = 0; k <= 15; k++) { const y = k < 6 ? .8 + k * .6 : lerp(3.8, topY, (k - 5) / 10); if (x < sternX(y) + .8 || x > stemX(y) - .8) continue; const h = halfB(x, y) - .3; if (h < .4) continue; P.push([y, h]); }
      if (P.length < 2) continue; const beam = (w, o0, o1) => { const ring = [[w, 0], [w, 1], [-w, 1], [-w, 0], [w, 0]], R = ring.map(([dx, k]) => P.map(p => [x + dx, p[0], s * Math.max(.1, p[1] - (k ? o1 : o0)), 0, 0])); pb.add(new T.BufferGeometry().copy(gridGeo(R, s < 0)).toNonIndexed(), M.primer); };
      beam(.05, .04, .72); beam(.2, 0, .06); beam(.2, .68, .74); }
    const hb = halfB(x, topY) - .35; if (!side && hb > .8) { pb.box(.08, .55, hb * 2, M.primer, x, topY, 0); pb.box(.36, .06, hb * 2, M.primer, x, topY + .27, 0); }
  }
  if (!side) for (const s of [1, -1]) pb.rod(V(a + .4, Y.C - .45 + sheer(a), s * halfB((a + b) / 2, 18) * .45), V(b - .4, Y.C - .45 + sheer(b), s * halfB((a + b) / 2, 18) * .45), .1, M.primer, 6);
  if (side) for (const y of [6.5, 11, 15]) for (const s of [side]) { const pts = []; for (let k = 0; k <= 4; k++) { const x = clamp(lerp(a, b, k / 4), sternX(y) + 1.4, stemX(y) - 1.4); pts.push(V(x, y, s * Math.max(.2, halfB(x, y) - .8))); } for (let i = 1; i < pts.length; i++) if (pts[i].distanceTo(pts[i - 1]) > .1) pb.rod(pts[i - 1], pts[i], .12, M.primer, 6); }
}; }
split(-130, 130, 26).forEach(([a, b], i) => { const mid = a >= -11 && b <= 31, d = clamp(Math.floor((a + 113) / 25) + 1, 1, 9), xs = [a + 1.67, b - 1.67];
  for (const s of [1, -1]) { const k = s > 0 ? 's' : 'i', yon = s > 0 ? 'sancak' : 'iskele'; def(`posta-${no(i)}${k}`, { stage: 0, name: mid ? 'Orta posta, ' + yon : `Posta ${no(i)}, ${yon}`, kind: mid ? 'posta-orta-' + k : `posta-${no(i)}${k}`, after: [`dip-${d}s`, `dip-${d}i`], build: ribs(a, b, s),
    bolts: () => [3.4, 16].flatMap(y => xs.map(x0 => { const yy = i < 2 ? Math.max(y, 14) + (y > 5 ? 2 : 0) : y, x = clamp(x0, sternX(yy) + 1.6, stemX(yy) - 1.6), n = onHull(x, yy, s); return [n[0].clone().addScaledVector(n[2], -.28), n[2]]; })) }); }
  def('kiris-' + no(i), { stage: 0, name: 'Güverte kirişleri ' + no(i), kind: mid ? 'kiris-orta' : 'kiris-' + no(i), sym: mid ? 2 : 1, after: [`posta-${no(i)}s`, `posta-${no(i)}i`], build: ribs(a, b, 0), bolts: () => xs.flatMap(x => { const y = Y.C - .5 + sheer(x) + .3, w = Math.max(.3, halfB(x, y) - 1.1); return [1, -1].map(s => [V(x, y, s * w), V(0, 1, 0)]); }) }); });

// 2. Makine: her kazan ayrı
const BY = 5.0;
function boiler(len) { return pb => { const r = 2.35;
  pb.cyl(r, r, len, M.boiler, 0, 0, 0, E(0, 0, HALF), 40); for (const k of [-.44, -.15, .15, .44]) { pb.cyl(r + .05, r + .05, .3, M.steel, k * len, 0, 0, E(0, 0, HALF), 40); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; for (const d of [-.09, .09]) pb.ball(.035, M.steel, k * len + d, Math.cos(a) * (r + .05), Math.sin(a) * (r + .05)); } }
  for (const s of len > 4 ? [-1, 1] : [1]) { for (const [dy, dz] of [[-.75, -1.25], [-1.3, 0], [-.75, 1.25]]) { pb.cyl(.62, .62, .2, M.dark, s * (len / 2 + .06), dy, dz, E(0, 0, HALF), 24); pb.cyl(.46, .46, .1, M.fire, s * (len / 2 + .14), dy, dz, E(0, 0, HALF), 20); pb.box(.06, .06, .9, M.brass, s * (len / 2 + .22), dy + .05, dz); }
    for (let i = 0; i < 14; i++) for (let j = 0; j < 5; j++) { const z = (i - 6.5) * .28, y = .35 + j * .28; if (Math.hypot(z, y) < 2.05) pb.box(.03, .07, .07, M.steel, s * (len / 2 + .01), y, z); }
    pb.cyl(.2, .2, .08, M.white, s * (len / 2 + .06), .1, 0, E(0, 0, HALF), 18); }
  for (const k of [-.32, .32]) pb.box(.5, .9, 3.6, M.dark, k * len, -r - .05, 0); pb.cyl(.16, .16, .8, M.brass, 0, r + .35, 0, null, 12);
}; }
const ROOMS = [[57, 4, 6.1], [43, 5, 6.1], [29, 5, 6.1], [15, 5, 6.1], [1, 5, 6.1], [-11, 5, 3.6]];
let kz = 1; ROOMS.forEach(([x, n, len], ri) => { const ids = [];
  for (let i = 0; i < n; i++) { const id = 'kazan-' + kz++; ids.push(id); def(id, { stage: 1, name: len > 4 ? 'Çift yüzlü kazan' : 'Tek yüzlü kazan', kind: len > 4 ? 'kazan' : 'kazan-tek', sym: len > 4 ? 2 : 1, at: V(x, BY, (i - (n - 1) / 2) * 5.05), build: boiler(len), bolts: () => [-1, 1].flatMap(a => [-1, 1].map(b => [V(a * .32 * len, -2.55, b * 1.8), V(0, 0, b)])) }); }
  def('kanal-' + no(ri), { stage: 1, name: 'Duman kanalı', kind: n === 5 ? 'kanal' : 'kanal-dar', sym: 2, after: ids, at: V(x, BY, 0), build: pb => { const g = new T.CylinderGeometry(2.4, n === 5 ? 10 : 8, 6.2, 4, 1); g.rotateY(Math.PI / 4); g.scale(.5, 1, 1); pb.add(g, M.steel, { p: V(0, 6.0, 0) }); pb.box(2.9, 3.8, 3.4, M.steel, 0, 11, 0); for (const y of [9.2, 11, 12.7]) pb.box(3.1, .16, 3.6, M.dark, 0, y, 0); } });
});
[-1, 1].forEach((s, k) => { const z = s * 4.6, bed = 'yatak-' + no(k);
  def(bed, { stage: 1, name: 'Makine yatağı', kind: 'yatak', sym: 2, at: V(-31, 0, z), build: pb => { pb.box(17.4, 1.1, 4.8, M.dark, 0, 2.95, 0); pb.cyl(.45, .45, 18.4, M.steel, 0, 4.6, 0, E(0, 0, HALF), 20); for (const x of [-8, -4.3, 0, 4.3, 8]) { pb.box(.8, 1.3, 1.8, M.enamel, x, 4.1, 0); pb.cyl(.6, .6, .9, M.brass, x, 4.6, 0, E(0, 0, HALF), 20); } } });
  [[-24.6, 1.35, 'a', 'Yüksek basınç silindiri'], [-28.6, 1.75, 'b', 'Orta basınç silindiri'], [-32.9, 2.05, 'c', 'Alçak basınç silindiri'], [-37.2, 2.05, 'c', 'Alçak basınç silindiri']].forEach(([x, r, kd, n], i) => def(`silindir-${no(k)}${no(i)}`, { stage: 1, name: n, kind: 'silindir-' + kd, sym: 4, after: [bed], at: V(x, 0, z), build: pb => {
    for (const a of [-1, 1]) for (const t of [-1, 1]) pb.rod(V(t * 1.25, 3.6, a * 2), V(t * .85, 9.6, a * .95), .22, M.enamel, 10); pb.cyl(r, r, 3.6, M.enamel, 0, 11.4, 0, null, 40); for (const y of [9.7, 11.4, 13.2]) pb.cyl(r + .12, r + .12, .26, M.brass, 0, y, 0, null, 40); pb.ball(r * .8, M.enamel, 0, 13.3, 0, V(1, .35, 1)); pb.cyl(.2, .2, 5.4, M.steel, 0, 7.3, 0, null, 14); pb.box(.5, 2.6, .9, M.steel, 0, 5.6, 0); for (let q = 0; q < 16; q++) { const a = q / 16 * 6.283; pb.ball(.08, M.steel, Math.cos(a) * (r - .12), 13.36, Math.sin(a) * (r - .12)); } } })); });
def('turbin', { stage: 1, name: 'Alçak basınç türbini', build: pb => { pb.cyl(2.9, 2.0, 9, M.enamel, -53, 5.4, 0, E(0, 0, HALF), 44); pb.cyl(2.0, 1.2, 3, M.enamel, -59, 5.4, 0, E(0, 0, HALF), 40); for (const x of [-49, -52, -55]) pb.cyl(3.0 - (-49 - x) * .1, 3.0 - (-49 - x) * .1, .3, M.brass, x, 5.4, 0, E(0, 0, HALF), 44); pb.box(11, 1.4, 4.4, M.dark, -53.5, 3.1, 0); } });
def('dinamo-kaidesi', { stage: 1, name: 'Dinamo platformu', sym: 2, build: pb => { pb.box(10, .4, 6.6, M.dark, -68, 7.3, 0); for (const x of [-72, -64]) for (const z of [-2, 2]) pb.rod(V(x, 2.4, z * .6), V(x, 7.2, z), .2, M.dark, 10); } });
[[-66, -1.8], [-66, 1.8], [-70.4, -1.8], [-70.4, 1.8]].forEach(([x, z], i) => def('dinamo-' + no(i), { stage: 1, name: '400 kW dinamo', kind: 'dinamo', sym: 2, nb: 2, after: ['dinamo-kaidesi'], at: V(x, 7.5, z), build: pb => { pb.cyl(1.05, 1.05, 1.7, M.red, 0, 1.3, 0, E(0, 0, HALF), 34); pb.cyl(.5, .5, 2.6, M.brass, 0, 1.3, 0, E(0, 0, HALF), 26); pb.box(2.6, .3, 2, M.dark, 0, .15, 0); for (let q = 0; q < 10; q++) { const a = q * .628; pb.box(1.75, .1, .16, M.dark, 0, 1.3 + Math.cos(a) * 1.05, Math.sin(a) * 1.05, E(-a, 0, 0)); } } }));
[-68.8, -84.6, -100.4].forEach((x, i) => def('saft-' + no(i), { stage: 1, name: 'Orta şaft', kind: 'saft', sym: 2, bolts: () => [-7.6, 7.6].flatMap(x => [1, -1].map(s => [V(x, .15, s * .78), V(0, 0, s)])), at: V(x, 5.0, 0), build: pb => { pb.cyl(.45, .45, 15.7, M.steel, 0, 0, 0, E(0, 0, HALF), 22); for (const k of [-7.6, 7.6]) pb.cyl(.8, .8, .35, M.steel, k, 0, 0, E(0, 0, HALF), 26); for (const k of [-4, 4]) { pb.box(1, 1.5, 1.5, M.enamel, k, -.5, 0); } } }));

// 3. Borda sacları: 12 sütun, iki sıra, iki borda
const COL = split(-134.5, 134.5, 24), W2 = []; for (let x = -74; x < 75.5; x += 4.2) W2.push(x, x + 1.5);
TA.COL = COL; const ROWS = [['alt', 'Alt sac', 0, 5.6], ['orta', 'Orta sac', 5.6, 11.4], ['ust', 'Üst sac', 11.4, null]];
const addAt = (pb, g, mat, p, q, n, o) => { g.applyQuaternion(q); g.translate(p.x + n.x * o, p.y + n.y * o, p.z + n.z * o); pb.add(g, mat); };
COL.forEach(([a, b], i) => [1, -1].forEach(s => { const k = s > 0 ? 's' : 'i', yon = s > 0 ? 'sancak' : 'iskele', stern = i < 2; let prev = null;
  ROWS.forEach(([rid, rn, r0, y1], ri) => { if (stern && ri < 2) return; const y0 = stern ? 9 : r0, id = `${rid}-${no(i)}${k}`, dep = prev; prev = id;
    def(id, { stage: 2, name: `${rn} ${no(i)}, ${yon}`, shell: true, side: s, after: dep ? [dep] : [], ex: V(0, -2, s * 27),
      bolts: () => [Math.max(4.3, y0 + .5), (y1 ?? 18.4) - .5].flatMap(y => [a + .55, b - .55].map(x0 => { const x = clamp(x0, sternX(y) + 1.4, stemX(y) - 1.2), n = onHull(x, y, s); return [n[0], n[2]]; })),
      build: pb => { pb.add(gridGeo(shellRows(a, b, s, i < 2 ? 24 : i < 3 || i > 20 ? 16 : 7, y0, y1), s < 0), M.hull); if (y1 != null) return;
        for (const [x, y, r, lit] of pick(PORTS, a, b)) { const [p, q, n] = onHull(x, y, s); addAt(pb, new T.CircleGeometry(r, 18), lit ? M.port : M.portOff, p, q, n, .03); addAt(pb, new T.TorusGeometry(r + .02, .05, 6, 18), M.brass, p, q, n, .03); }
        for (const x of pick(W2, a, b)) { const y = 21.3 + sheer(x), [p, q, n] = onHull(x, y, s); addAt(pb, new T.PlaneGeometry(.95, 1.15), Math.sin(x * 9) > -.6 ? M.port : M.portOff, p, q, n, .05); addAt(pb, new T.BoxGeometry(1.15, 1.35, .05), M.white, p, q, n, .01); }
        for (const [ci, xa, xb] of [[1, -127, -115], [22, 109, 120]]) if (i === ci || i === ci - 1) { const u0 = Math.max(a, xa), u1 = Math.min(b, xb); if (u1 - u0 < .2) continue; const rows = []; for (let j = 0; j <= 12; j++) { const x = lerp(u0, u1, j / 12), yy = TA.hull.line(x) - 2.35, f = (x - xa) / (xb - xa), u = s > 0 ? f : 1 - f; rows.push([0, .5, 1].map(v => { const y = yy + v * 1.9; return [x, y, s * (halfB(x, y) + .06), u, v]; })); } pb.add(gridGeo(rows, s < 0), M.name); }
      } }); });
}));

// 5. Pervaneler kanat kanat, dümen, çapa
const BL = (r, dir) => pb => { const g = new T.SphereGeometry(1, 26, 20); g.scale(r * .035, r * .42, r * .27); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const a = dir * (.75 - .3 * (p.getY(k) / (r * .42))), x = p.getX(k), z = p.getZ(k); p.setX(k, x * Math.cos(a) - z * Math.sin(a)); p.setZ(k, x * Math.sin(a) + z * Math.cos(a)); } g.computeVertexNormals(); g.translate(0, r * .57, 0); pb.add(g, M.bronze); pb.cyl(r * .1, r * .12, r * .12, M.bronze, 0, r * .2, 0, null, 18); };
const prop = (id, x, z, r, n, dir, after, name) => { const C = V(x, 4.6, z), hub = 'gobek-' + id; def(hub, { stage: 4, name: name + ' göbeği', after, at: C, sym: 1, spinC: C, dir, ex: V(-16, 0, z), bolts: () => [0, 2.1, 4.2].map(a => [V(r * .62, Math.cos(a) * r * .215, Math.sin(a) * r * .215), V(0, Math.cos(a), Math.sin(a))]), build: pb => { pb.add(new T.SphereGeometry(r * .24, 30, 20), M.brass, { s: V(1.7, 1, 1) }); pb.cyl(r * .2, r * .23, 1.4, M.steel, r * .5, 0, 0, E(0, 0, HALF), 24); } });
  for (let i = 0; i < n; i++) def(`kanat-${id}${no(i)}`, { stage: 4, name: name + ' kanadı', kind: 'kanat-' + id, sym: 4, after: [hub], at: C, q: qx(i / n * Math.PI * 2), spinC: C, dir, ex: V(-16, 0, z), build: BL(r, dir), bolts: () => [[1, .1], [-1, -.1]].map(([k, z]) => [V(k * r * .1, r * .27, z), V(k, 0, 0)]) }); };
[1, -1].forEach(s => { const z = s * 7, k = s > 0 ? 's' : 'i', yon = s > 0 ? 'sancak' : 'iskele'; [[-74.5, 19, 1.7, 1.35], [-95, 22, 1.35, .98]].forEach(([x, L, r1, r2], i) => def(`kovan-${k}${no(i)}`, { stage: 4, name: `Şaft kovanı ${i ? 'kıç' : 'baş'}, ${yon}`, ex: V(-8, 0, z), bolts: () => [x - L / 2 + 1, x + L / 2 - 1].flatMap(xx => [[0, 1, 0], [0, 0, s]].map(([a, b2, c]) => { const rr = lerp(r2, r1, (xx - x + L / 2) / L); return [V(xx, 4.6 + b2 * rr, z + c * rr), V(a, b2, c)]; })), build: pb => { pb.cyl(r2, r1, L, M.red, x, 4.6, z, E(0, 0, HALF), 30); if (i) { pb.cyl(.75, .85, 1.2, M.steel, -106.4, 4.6, z, E(0, 0, HALF), 26); for (const xx of [-101, -90]) pb.rod(V(xx, 4.6, z), V(xx + 1, 8, s * halfB(xx, 8)), .5, M.red, 12); } } })); prop(k, -108.6, z, 3.58, 3, s, [`kovan-${k}2`], `${s > 0 ? 'Sancak' : 'İskele'} pervane`); });
prop('o', -115, 0, 2.6, 4, 1, [], 'Orta pervane');
const trail = y => y < 1 ? -123 : y < 4.6 ? lerp(-123.4, -125.4, (y - 1) / 3.6) : y < 8.6 ? lerp(-125.4, -124.5, (y - 4.6) / 4) : lerp(-124.5, -122.2, (y - 8.6) / 4);
[[.6, 4.6], [4.6, 8.6], [8.6, 12.6]].forEach(([y0, y1], i) => def('dumen-' + no(i), { stage: 4, name: ['Dümen, alt', 'Dümen, orta', 'Dümen, üst'][i], after: i ? ['dumen-' + i] : [], bd: 'z', ex: V(-22, 0, 0), build: pb => { const s = new T.Shape(); s.moveTo(-119.5, y0); for (let k = 0; k <= 8; k++) { const y = lerp(y0, y1, k / 8); s.lineTo(trail(y), y); } s.lineTo(-119.5, y1); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .7, bevelEnabled: false }); g.translate(0, 0, -.35); pb.add(g, M.red); for (const y of [y0 + 1, y1 - 1]) { pb.box(4, .36, 1, M.dark, -121.6, y, 0); for (let k = 0; k < 8; k++) for (const z of [-.52, .52]) pb.ball(.06, M.steel, -120 - k * .45, y, z); } pb.cyl(.5, .5, y1 - y0, M.dark, -119.9, (y0 + y1) / 2, 0, null, 20); } }));
const anchor = s => pb => { const x = 121, y = 15.2 + sheer(121), z = s * (halfB(x, y) + .5); pb.rod(V(x, y + 3.4, z), V(x, y - .6, z - s * .5), .26, M.dark, 14); pb.rod(V(x - 2.1, y - .8, z - s * .3), V(x + 2.1, y - .8, z - s * .45), .42, M.dark, 14); for (const k of [-1, 1]) pb.add(new T.ConeGeometry(.65, 2.8, 14), M.dark, { p: V(x + k * 1.9, y + .5, z + s * .1), s: V(1, 1, .5) }); pb.add(new T.TorusGeometry(.7, .16, 12, 26), M.steel, { p: V(x, y + 3.9, z - s * .05), r: E(s * .25, 0, 0) }); pb.cyl(1.05, 1.05, .3, M.black, x, y + 3.2, z - s * .35, E(HALF, 0, 0), 26); };
def('capa-s', { stage: 4, name: 'Baş çapası, sancak', ex: V(6, 0, 24), nb: 2, bd: 'z+', build: anchor(1) }); def('capa-i', { stage: 4, name: 'Baş çapası, iskele', ex: V(6, 0, -24), nb: 2, bd: 'z-', build: anchor(-1) });

// 6. Güverteler ve üstyapı
const inB = (y, m = .4) => x => Math.max(.1, halfB(x, y) - m), hatch = (pb, x, y, l, w) => { pb.box(l, 1.0, w, M.white, x, y + .5, 0); pb.box(l + .25, .2, w + .25, M.dark, x, y + 1.05, 0); for (let k = -2; k <= 2; k++) pb.box(.12, .1, w + .2, M.steel, x + k * l / 5, y + 1.2, 0); };
split(-129, 130, 10).forEach(([a, b], i) => [1, -1].forEach(s => { const id = `ana-${no(i)}${s > 0 ? 's' : 'i'}`, hf = inB(Y.C, .5); def(id, { stage: 5, name: `Ana güverte ${no(i)}, ${s > 0 ? 'sancak' : 'iskele'}`, ex: V(0, 14, s * 3), build: pb => { plate(pb, a, b, () => 0, x => s * hf(x), Y.C - .22, Y.C, M.white, M.deck, 4); if (s > 0) for (const [x, l, w] of pick([[87, 7, 6], [-84, 5, 5], [-90.5, 4, 5]], a, b)) hatch(pb, x, Y.C, l, w); pb.bend(); deckAt(id, a, b, hf, x => Y.C + sheer(x), s); } }); }));
const anaOf = (a, b) => split(-129, 130, 10).flatMap(([p, q], i) => p < b - .1 && q > a + .1 ? ['ana-' + no(i) + 's', 'ana-' + no(i) + 'i'] : []);
split(96.2, 132.8, 2).forEach(([a, b], i) => def('bas-' + no(i), { stage: 5, name: 'Baş kasara ' + no(i), ex: V(8, 22, 0), after: anaOf(a, b), build: pb => { const hf = inB(Y.B, .5); loft(pb, a, b, hf, Y.C + .1, Y.B, M.white, M.deck, {}); rail(pb, a + .3, Math.min(b, 124), inB(Y.B, .8), Y.B + .9, { ends: [i === 0, false] }); if (!i) hatch(pb, 101, Y.B, 5, 5); pb.bend(); deckAt('bas-' + no(i), a, b, hf, x => Y.B + sheer(x)); wallAt('bas-' + no(i), a, b, hf, Y.C, Y.B - .3); } }));
def('irgat', { stage: 5, name: 'Irgat ve zincirler', ex: V(8, 26, 0), after: ['bas-1', 'bas-2'], build: pb => { for (const z of [-3.2, 3.2]) { for (const [x, q] of [[116, 1], [109, .9]]) { pb.cyl(.62, .9, 1.5, M.dark, x, Y.B + .75, z * q, null, 26); pb.cyl(.8, .8, .14, M.brass, x, Y.B + 1.55, z * q, null, 26); } for (let k = 0; k < 14; k++) pb.add(new T.TorusGeometry(.2, .06, 7, 12), M.dark, { p: V(116.4 + k * .37, Y.B + .3, z * (1 - k * .012)), r: E(k % 2 ? HALF : 0, 0, 0), s: V(1.4, 1, 1) }); } for (const s of [1, -1]) pb.rod(V(112.5, Y.B + .5, 0), V(106.5, Y.B + .5, s * 8.6), .4, M.white, 4); pb.bend(); } });
def('capa-vinci', { stage: 5, name: 'Orta çapa ve vinci', ex: V(8, 28, 0), after: ['bas-2'], build: pb => { pb.rod(V(126, Y.B, 0), V(126, Y.B + 3.4, 0), .3, M.white, 16); pb.rod(V(126, Y.B + 1, 0), V(131.5, Y.B + 4.4, 0), .2, M.white, 12); pb.line(V(126, Y.B + 3.4, 0), V(131.5, Y.B + 4.4, 0)); pb.rod(V(121.6, Y.B + .5, 0), V(125, Y.B + .5, 0), .26, M.black, 12); pb.box(1, .55, 3.4, M.black, 125, Y.B + .5, 0); pb.bend(); } });
split(-132.6, -95.2, 2).forEach(([a, b], i) => def('kic-' + no(i), { stage: 5, name: 'Kıç kasara ' + no(i), ex: V(-8, 22, 0), after: anaOf(a, b), build: pb => { const hf = inB(Y.B, .5); loft(pb, a, b, hf, Y.C + .1, Y.B, M.houseC, M.deck, { tile: 14 }); rail(pb, a - (i ? 0 : .5), b - .3, hf, Y.B + .4, { ends: [!i, !!i] }); if (i) hatch(pb, -101, Y.B, 4, 4); pb.bend(); deckAt('kic-' + no(i), a, b, hf, x => Y.B + sheer(x)); wallAt('kic-' + no(i), a, b, hf, Y.C, Y.B - .3); } }));
def('kic-koprusu', { stage: 5, name: 'Yanaşma köprüsü', ex: V(-8, 27, 0), after: ['kic-1', 'kic-2'], build: pb => { loft(pb, -114, -110.5, () => 13.5, Y.B + 2.6, Y.B + 2.85, M.white, M.deck, { bottom: M.white }); rail(pb, -114, -110.5, () => 13.5, Y.B + 2.85, { ends: [true, true] }); for (const z of [-12.6, -6, 6, 12.6]) pb.rod(V(-112.2, Y.B, z), V(-112.2, Y.B + 2.6, z), .14, M.white, 12); loft(pb, -114.5, -110, rounded(-114.5, -110, 2.4, .5, .5), Y.B, Y.B + 2.6, M.houseC, M.white); pb.bend(); deckAt('kic-koprusu', -114, -110.5, () => 13.5, x => Y.B + 2.85 + sheer(x)); wallAt('kic-koprusu', -114.5, -110, () => 2.4, Y.B, Y.B + 2.6); } });
const B6 = split(-78, 74.2, 12), bw = x => Math.min(rounded(-76.5, 73, 13.5, 1.5, 5)(x), halfB(x, Y.B) - .15), bo = x => Math.min(rounded(-78, 74.2, 14.2, 1, 5)(x), halfB(x, Y.B) + .2);
B6.forEach(([a, b], i) => def('b-' + no(i), { stage: 5, name: 'B güvertesi ' + no(i), ex: V(0, 22, 0), after: anaOf(a, b), build: pb => { const p = Math.max(a, -76.5), q = Math.min(b, 73); loft(pb, p, q, bw, Y.B - .25, Y.A - .25, M.houseB, null, { tile: 8 }); loft(pb, a, b, bo, Y.A - .25, Y.A, M.white, M.deck, { bottom: M.white }); if (!i) rail(pb, -78, -72, () => 13.6, Y.A, { ends: [true, false] }); pb.bend(); deckAt('b-' + no(i), a, b, bo, x => Y.A + sheer(x)); wallAt('b-' + no(i), p, q, bw, Y.C, Y.A - .3); } }));
const aw = rounded(-68, 70, 13.6, 1, 5), ai = rounded(-66, 64, 9.4, 1, 3);
split(-68, 70, 12).forEach(([a, b], i) => def('a-' + no(i), { stage: 5, name: 'A güvertesi ' + no(i), bd: 'z', ex: V(0, 30, 0), after: B6.map(([p, q], k) => p < b && q > a ? 'b-' + no(k) : 0).filter(Boolean), build: pb => {
  const p = Math.max(a, -66), q = Math.min(b, 64); loft(pb, p, q, ai, Y.A, Y.BOAT - .25, M.houseC, null, { tile: 9 }); wallAt('a-' + no(i), p, q, ai, Y.A, Y.BOAT - .25);
  for (let x = -66; x <= 6; x += 4.5) if (x >= a && x < b) for (const s of [1, -1]) pb.box(.22, Y.BOAT - Y.A - .2, .22, M.white, x, (Y.A + Y.BOAT) / 2 - .1, s * 13.5);
  if (b > 8) { const g0 = Math.max(8, a); for (const s of [1, -1]) { const rows = []; let d = 0, prev = null; for (const x of stations(g0, b)) { const z = aw(x); if (prev) d += Math.hypot(x - prev[0], z - prev[1]); prev = [x, z]; rows.push([[x, Y.A, s * z, d / 9, 0], [x, Y.BOAT - .25, s * z, d / 9, 1]]); } pb.add(gridGeo(rows, s < 0), M.houseA); } if (i === 11) { const z = aw(70); pb.add(gridGeo([[[70, Y.A, z, 0, 0], [70, Y.BOAT - .25, z, 0, 1]], [[70, Y.A, -z, 2, 0], [70, Y.BOAT - .25, -z, 2, 1]]], false), M.houseA); } }
  if (a < 8) rail(pb, a, Math.min(b, 8), () => 13.6, Y.A); if (!i) { loft(pb, -76, -69, rounded(-76, -69, 5.5, 1, 1), Y.A, Y.A + 2.5, M.houseC, M.white, { tile: 9 }); wallAt('a-1', -76, -69, () => 5.5, Y.A, Y.A + 2.5); } pb.bend();
} }));
const fw = rounded(-62, 71.5, 14.3, 1, 5), fr = rounded(-62, 71.5, 14.1, 1, 5);
split(-62, 71.5, 12).forEach(([a, b], i) => def('f-' + no(i), { stage: 5, name: 'Filika güvertesi ' + no(i), ex: V(0, 36, 0), after: split(-68, 70, 12).map(([p, q], k) => p < b && q > a ? 'a-' + no(k) : 0).filter(Boolean), build: pb => { loft(pb, a, b, fw, Y.BOAT - .25, Y.BOAT, M.white, M.deck, { bottom: M.white }); const p = Math.max(a, -6), q = Math.min(b, 23); if (q - p > 1) rail(pb, p, q, fr, Y.BOAT); if (!i) rail(pb, -62, -57.5, fr, Y.BOAT, { ends: [true, false] }); pb.bend(); deckAt('f-' + no(i), a, b, fw, x => Y.BOAT + sheer(x)); } }));
const fOf = (a, b) => split(-62, 71.5, 12).map(([p, q], k) => p < b && q > a ? 'f-' + no(k) : 0).filter(Boolean);
const house = (id, name, a, b, w, y1, more, tile = 9, mat = 'houseC') => def(id, { stage: 5, name, ex: V(0, 42, 0), after: fOf(a, b), build: pb => { const hf = rounded(a, b, w, .8, .8); loft(pb, a, b, hf, Y.BOAT, y1, M[mat], M.white, { tile }); more && more(pb); pb.bend(); deckAt(id, a, b, hf, x => y1 + sheer(x)); wallAt(id, a, b, hf, Y.BOAT, y1 - .3); } });
def('kosk', { stage: 5, name: 'Kaptan köşkü', ex: V(8, 46, 0), after: fOf(63, 70), build: pb => { loft(pb, 63.5, 69.5, rounded(63.5, 69.5, 7.4, .4, 3.2), Y.BOAT, Y.ROOF, M.bridgeW, M.white, { tile: 9 }); loft(pb, 62.8, 70.3, rounded(62.8, 70.3, 8, .4, 3.4), Y.ROOF, Y.ROOF + .22, M.white, M.white, { bottom: M.white }); for (const s of [1, -1]) pb.box(.2, 1.15, 4.8, M.white, 69.2, Y.BOAT + .6, s * 9.6); pb.box(3.4, 1.8, 3, M.wood, 65.6, Y.ROOF + 1, 0); rail(pb, 63.2, 69.6, () => 6.6, Y.ROOF + .2, { ends: [true, true], h: .95 }); pb.bend(); deckAt('kosk', 63, 70, () => 6.6, x => Y.ROOF + .22 + sheer(x)); wallAt('kosk', 63.5, 69.5, rounded(63.5, 69.5, 7.4, .4, 3.2), Y.BOAT, Y.ROOF - .3); } });
[1, -1].forEach((s, i) => def('kanat-kabini-' + no(i), { stage: 5, name: 'Köprü kanat kabini', kind: 'kanat-kabini', sym: 2, ex: V(8, 44, s * 8), after: fOf(65, 68), at: V(66.8, Y.BOAT + sheer(66.8), s * 13), build: pb => { pb.box(2.6, 2.6, 2.4, M.bridgeW, 0, 1.3, 0); pb.box(3.1, .22, 2.9, M.white, 0, 2.7, 0); pb.ball(.22, M.lamp, 0, 3, 0); } }));
house('subay', 'Subay kamaraları', 41, 63, 7.2, Y.ROOF, pb => pb.box(4, .9, 2.6, M.glass, 59, Y.ROOF + .45, 0));
house('merdiven', 'Büyük Merdiven bölümü', 15, 40.5, 7.2, Y.ROOF); house('salon-2', 'Salon çatısı, baş', -15, 14.2, 7.2, Y.ROOF); house('salon-1', 'Salon çatısı, kıç', -44, -15.1, 7.2, Y.ROOF); house('kic-ev', 'İkinci mevki girişi', -58, -47, 5.5, Y.ROOF - .3);
const dome = (id, name, x, r, aft) => def(id, { stage: 5, name, sym: 2, ex: V(0, 48, 0), after: [aft], at: V(x, Y.ROOF + sheer(x), 0), build: pb => { pb.cyl(r + .2, r + .4, .6, M.white, 0, .3, 0, null, 48); pb.ball(r, M.glass, 0, .5, 0, V(1, .55, 1)); for (let i = 0; i < 8; i++) { const g = new T.TorusGeometry(r + .02, .06, 7, 34, Math.PI); g.scale(1, .56, 1); pb.add(g, M.white, { p: V(0, .5, 0), r: E(0, i * Math.PI / 8, 0) }); } } });
dome('kubbe-1', 'Büyük Merdiven kubbesi', 35, 3.3, 'merdiven'); dome('kubbe-2', 'Kıç merdiven kubbesi', -17.5, 2.6, 'salon-1');
FX.forEach((x, i) => def('kaide-' + no(i), { stage: 5, name: 'Baca kaidesi', kind: 'kaide', sym: 2, ex: V(0, 46, 0), after: [['subay'], ['merdiven'], ['salon-2'], ['salon-1']][i], at: V(x, Y.ROOF + sheer(x), 0), build: pb => { loft(pb, -5.5, 5.5, rounded(-5.5, 5.5, 5.4, 1.4, 1.4), 0, 1.3, M.white, M.white); for (const s of [1, -1]) for (const k of [-3, 0, 3]) pb.box(1.4, .7, .1, M.dark, k, .7, s * 5.42); } }));

// 7. Bacalar halka halka, direkler
const RAKE = .15, FH = 21.6;
TA.funnelTop = i => V(FX[i] - Math.sin(RAKE) * 22.5, Y.ROOF + 1 + sheer(FX[i]) + 22, 0);
const RING = [[0, 4.4], [4.4, 8.8], [8.8, 12.8], [12.8, 16], [16, FH]].map(([a, b], i) => [no(i), i === 4 ? 'Baca, tepe halkası' : `Baca halkası ${no(i)}`, a, b]);
FX.forEach((x0, i) => RING.forEach(([k, name, y0, y1], j) => { const h = y1 - y0; def(`baca-${no(i)}-${k}`, { stage: 6, name, kind: 'baca-' + k, ex: V(0, 50 + j * 3, 0), bolts: () => [.4, 1.9, 3.5, 5.2].map(a => { const p = V(Math.cos(a) * 3.8, .3, Math.sin(a) * 3.8 * .79), n = V(Math.cos(a), 0, Math.sin(a) / .79).normalize(); return [p.applyAxisAngle(V(0, 0, 1), RAKE), n.applyAxisAngle(V(0, 0, 1), RAKE)]; }), after: j ? [`baca-${no(i)}-${RING[j - 1][0]}`] : [], at: V(x0 - Math.sin(RAKE) * y0, Y.ROOF + 1 + sheer(x0) + Math.cos(RAKE) * y0, 0), build: pb => {
  const q = new PB(), sz = .79; q.low = true; const ell = (r, hh, mat, y, open) => { const g = new T.CylinderGeometry(r, r, hh, 64, 1, open); g.scale(1, 1, sz); q.add(g, mat, { p: V(0, y, 0) }); }, band = (y, mat) => { ell(3.8, .22, mat, y, true); const g = new T.RingGeometry(3.68, 3.8, 64); g.rotateX(-HALF); g.scale(1, 1, sz); q.add(g, mat, { p: V(0, y + .11, 0) }); };
  const body = j === 4 ? M.black : M.buff; ell(3.7, h, body, h / 2, true);
  const inn = new T.CylinderGeometry(3.62, 3.62, h, 64, 1, true); inn.scale(-1, 1, sz); q.add(inn, M.dark, { p: V(0, h / 2, 0) });
  for (let y = j ? 0 : .12; y <= h + .01; y += h / 2) band(Math.min(y, h - .11), body);
  for (let n = 0; n < 72; n++) { const a = n / 72 * 6.283; for (const y of [.3, h - .3]) q.ball(.05, body, Math.cos(a) * 3.72, y, Math.sin(a) * 3.72 * sz, V(1, 1, 1)); }
  if (j === 4) { const g = new T.RingGeometry(3.55, 3.84, 64); g.rotateX(-HALF); g.scale(1, 1, sz); q.add(g, M.black, { p: V(0, h + .02, 0) }); for (const z of [-.6, 0, .6]) q.cyl(.2, .26, 1.3, M.brass, 4.05, .9, z, null, 20); q.rod(V(4.0, .2, -.75), V(4.0, .2, .75), .18, M.brass, 14); }
  for (const s of [1, -1]) q.rod(V(s * 3.98, 0, 0), V(s * 3.98, h - (j === 4 ? .5 : 0), 0), .16, M.brass, 14); if (j < 4) for (let y = .2; y < h; y += .4) q.box(.05, .05, .5, M.dark, -3.86, y, .9); for (const [, l] of q.m) for (const g of l) g.rotateZ(RAKE); for (const [m, l] of q.m) for (const g of l) pb.add(g, m);
} }); }));
const mastSeg = (id, name, x, y0, y1, r, a, b, tm, after, more) => def(id, { stage: 6, name, sym: 4, ex: V(0, 46 + b * 10, 0), after, bolts: () => { const top = V(x - Math.sin(RAKE) * (y1 - y0), y1, 0), p = V(x, y0, 0).lerp(top, a + .012); return [1, -1].map(s => [V(p.x, p.y + .5, s * r * (1 - a * .6) * 1.05), V(0, 0, s)]); }, build: pb => { const top = V(x - Math.sin(RAKE) * (y1 - y0), y1, 0), at = k => V(x, y0, 0).lerp(top, k); pb.rod(at(a), at(b), r * (1 - a * .6), M[tm], 22, r * (1 - b * .6)); if (a) pb.rod(at(a - .012), at(a + .012), r * (1 - a * .6) * 1.35, M.white, 22); if (b === 1) pb.ball(r * .6, M.brass, top.x, top.y, 0); if (!a) pb.cyl(r * 1.5, r * 1.6, .5, M.white, x, y0 + .25, 0, null, 26); more && more(pb, at); } });
const mf = [91, Y.C + sheer(91), 70, .5], mm_ = [-67.5, Y.A - .1 + sheer(-67.5), 69, .46];
mastSeg('on-1', 'Ön direk, alt', ...mf, 0, .36, 'buff', [], pb => { for (let y = Y.C + 2; y < Y.C + 17; y += .45) pb.box(.05, .05, .5, M.dark, 90.5 - (y - 20) * .15, y, 0); }); mastSeg('on-2', 'Ön direk, orta', ...mf, .36, .72, 'buff', ['on-1']); mastSeg('on-3', 'Ön direk, çubuk', ...mf, .72, 1, 'wood', ['on-2']);
def('gozcu', { stage: 6, name: 'Gözcü yuvası', nb: 2, bd: 'z', sym: 1, ex: V(6, 52, 0), after: ['on-2'], build: pb => { const n = V(mf[0], mf[1], 0).lerp(V(91 - Math.sin(RAKE) * (70 - mf[1]), 70, 0), .4); const g = new T.CylinderGeometry(1.0, .82, 1.3, 30, 1, true), g2 = new T.CylinderGeometry(.95, .78, 1.3, 30, 1, true); g2.scale(-1, 1, 1); pb.add(g, M.white, { p: V(n.x + 1.35, n.y, 0) }); pb.add(g2, M.white, { p: V(n.x + 1.35, n.y, 0) }); pb.cyl(.82, .82, .1, M.wood, n.x + 1.35, n.y - .6, 0, null, 30); pb.ball(.16, M.brass, n.x + .75, n.y + 1.7, 0); } });
def('bumba', { stage: 6, name: 'Yük bumbası', nb: 2, bd: 'z', ex: V(8, 46, 0), after: ['on-1'], build: pb => { pb.rod(V(91.6, Y.C + 5.6, 0), V(103, Y.B + 7.5, 0), .2, M.buff, 14); pb.line(V(88.5, 38, 0), V(103, Y.B + 7.5, 0)); } });
mastSeg('arka-1', 'Arka direk, alt', ...mm_, 0, .5, 'buff', []); mastSeg('arka-2', 'Arka direk, üst', ...mm_, .5, 1, 'wood', ['arka-1']);

/* Direkler dikilince otomatik gerilen donanım */
TA.buildRigging = function () {
  const p = [], add = (a, b) => p.push(a, b), D = y => y;
  const f = k => V(91, Y.C + sheer(91), 0).lerp(V(91 - Math.sin(RAKE) * (70 - Y.C - sheer(91)), 70, 0), k);
  const m = k => V(-67.5, Y.A + sheer(-67.5), 0).lerp(V(-67.5 - Math.sin(RAKE) * (69 - Y.A), 69, 0), k);
  add(f(.72), V(131, Y.B + sheer(131) + 1, 0)); add(f(.98), V(133, Y.B + sheer(133) + 1, 0));
  add(m(.72), V(-129, Y.B + 1.6, 0));
  for (const z of [-1.2, -.4, .4, 1.2]) { const a = f(.96), b = m(.96); a.z = b.z = z; let prev = a; for (let i = 1; i <= 16; i++) { const t = i / 16, q = a.clone().lerp(b, t); q.y -= Math.sin(t * Math.PI) * 2.4; add(prev, q); prev = q; } }
  for (const s of [1, -1]) {
    for (const dx of [-5, -2, 1]) { add(f(.7), V(91 + dx, Y.C + 2 + sheer(91), s * 12.4)); add(m(.7), V(-67.5 + dx, Y.A + .4, s * 13)); }
    FX.forEach((x, i) => { for (const dx of [-7, 0, 7]) { const t = TA.funnelTop(i); t.y -= 2; t.x += Math.sign(dx) * 2.6; t.z = s * 2.6; add(t, V(x + dx, Y.BOAT + sheer(x), s * 13.2)); } });
  }
  const g = new T.BufferGeometry().setFromPoints(p), l = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0x2a2f31, transparent: true, opacity: .75 }));
  l.userData.count = p.length; return l;
};

// 8. Filikalar ve donanım
let fno = 1;
const boat = (x, s, small) => def(small ? 'kesici-' + (s > 0 ? 's' : 'i') : 'filika-' + fno++, { stage: 7, name: small ? 'Kesici bot' : 'Filika', kind: small ? 'kesici' : 'filika', base: s > 0 ? 0 : 2, at: V(x, Y.BOAT + sheer(x), s * 12.7), ex: V(0, 34, s * 14), bolts: () => [-.36, .36].flatMap(k => [-.18, .18].map(d => [V(k * (small ? 7.6 : 9.1) + d, .15, -1.6 + .5), V(0, 0, 1)])), build: pb => lifeboat(pb, 0, 0, 0, 1, small ? 7.6 : 9.1) });
for (const s of [1, -1]) { boat(60.5, s, true); for (const x of [50.5, 40, 29.5, -20.5, -31, -41.5, -52]) boat(x, s); }
[[80.5, Y.C, 9.5, 0], [80.5, Y.C, -9.5, 0], [-80.5, Y.C, 9, 2], [-80.5, Y.C, -9, 2], [-97.5, Y.B, 7.5, 2], [-97.5, Y.B, -7.5, 2]].forEach(([x, y, z, base], i) => def('vinc-' + no(i), { stage: 7, name: 'Güverte vinci', kind: 'vinc', base, at: V(x, y + sheer(x), z), ex: V(0, 30, 0), build: pb => crane(pb, 0, 0, 0, 0) }));
FX.forEach((x, i) => { for (const s of [1, -1]) { const k = no(i) + (s > 0 ? 's' : 'i'); for (const [d, b] of [[7.2, 0], [-7.4, 2]]) def(`kaput-${k}${b}`, { stage: 7, name: 'Havalandırma kaputu', kind: 'kaput', nb: 2, bd: 'z', base: b, at: V(x + d, Y.ROOF + sheer(x + d), s * 4.6), ex: V(0, 50, 0), build: pb => cowl(pb, 0, 0, 0, 2.0, .85, 0) }); if (i !== 2) def('fan-' + k, { stage: 7, name: 'Vantilatör dairesi', kind: 'fan', sym: 2, at: V(x - 10, Y.ROOF + sheer(x - 10), s * 3.4), ex: V(0, 48, 0), build: pb => { pb.box(2.6, 1.7, 2.2, M.white, 0, .85, 0); pb.box(2.8, .12, 2.4, M.white, 0, 1.75, 0); for (const z of [-1.11, 1.11]) for (let q = 0; q < 6; q++) pb.box(1.8, .1, .06, M.dark, 0, .45 + q * .2, z); } }); } });
for (const s of [1, -1]) for (const x of [-3, 8, 19]) def(`bank-${x}${s}`, { stage: 7, name: 'Güverte bankı', kind: 'bank', hand: true, nb: 2, base: s > 0 ? 0 : 2, at: V(x, Y.BOAT + sheer(x), s * 8.6), ex: V(0, 34, s * 6), build: pb => { for (let q = 0; q < 4; q++) pb.box(2.2, .04, .1, M.wood, 0, .45, -.18 + q * .13); for (let q = 0; q < 3; q++) pb.box(2.2, .1, .035, M.wood, 0, .6 + q * .14, -.26); for (const k of [-.95, .95]) { pb.box(.06, .45, .5, M.dark, k, .22, 0); pb.box(.06, .5, .05, M.dark, k, .7, -.28); } } });
const flagTo = pb => (x, y, w, h, mat) => { const rows = []; for (let i = 0; i <= 24; i++) { const t = i / 24; rows.push([0, .5, 1].map(v => [x - t * w, y + v * h - t * .5, Math.sin(t * 6) * .35 * t, t, v])); } pb.add(gridGeo(rows, false), mat); };
const face = (x, y, s) => { const n = onHull(x, y, s); return { at: n[0].clone().addScaledVector(n[2], .02), q: n[1] }; }, sideQ = s => new T.Quaternion().setFromAxisAngle(V(0, 1, 0), s > 0 ? 0 : Math.PI);
TA.HANDPORTS.forEach(([x, y], i) => [1, -1].forEach(s => def(`lomboz-${no(i)}${s > 0 ? 's' : 'i'}`, { stage: 7, name: 'Pirinç lomboz', kind: 'lomboz', hand: true, nb: 3, sym: 4, ...face(x, y, s), ex: V(0, 0, s * 30), bolts: () => [.5, 2.6, 4.7].map(a => [V(Math.cos(a) * .5, Math.sin(a) * .5, .05), V(0, 0, 1)]), build: pb => { pb.cyl(.62, .62, .06, M.brass, 0, 0, .03, E(HALF, 0, 0), 40); pb.add(new T.TorusGeometry(.42, .06, 12, 40), M.brass, { p: V(0, 0, .07) }); pb.add(new T.CircleGeometry(.4, 32), M.port, { p: V(0, 0, .085) }); pb.box(.12, .2, .1, M.brass, -.5, 0, .1); pb.cyl(.03, .03, .16, M.brass, .5, 0, .12, E(HALF, 0, 0), 12); } })));
for (const s of [1, -1]) { for (const x of [-4, 3, 10, 17]) def(`simit-${x}${s}`, { stage: 7, name: 'Can simidi', kind: 'simit', hand: true, nb: 2, sym: 4, at: V(x, Y.BOAT + .62 + sheer(x), s * 14.18), q: sideQ(s), ex: V(0, 34, s * 8), bolts: () => [-.3, .3].map(d => [V(d, .3, .05), V(0, 0, 1)]), build: pb => { for (let i = 0; i < 4; i++) { pb.add(new T.TorusGeometry(.36, .085, 14, 16, HALF * .72), M.canvasCover, { r: E(0, 0, i * HALF + .22) }); pb.add(new T.TorusGeometry(.36, .089, 14, 8, HALF * .28), M.red, { r: E(0, 0, i * HALF - .22) }); } pb.box(.9, .05, .03, M.dark, 0, .3, -.06); } });
  for (const x of [-40, -28, -8, 6, 20, 34, 48]) def(`lamba-${x}${s}`, { stage: 7, name: 'Güverte lambası', kind: 'lamba', hand: true, nb: 2, sym: 4, at: V(x, Y.BOAT + 2.2 + sheer(x), s * 7.22), q: sideQ(s), ex: V(0, 40, s * 6), bolts: () => [-.15, .15].map(d => [V(0, d, .04), V(0, 0, 1)]), build: pb => { pb.cyl(.2, .2, .05, M.brass, 0, 0, .02, E(HALF, 0, 0), 26); pb.ball(.13, M.lamp, 0, 0, .14); for (const k of [0, 1]) pb.add(new T.TorusGeometry(.16, .014, 8, 18, Math.PI), M.brass, { p: V(0, 0, .05), r: E(0, -HALF, k * HALF) }); } }); }
for (const s of [1, -1]) def('telgraf-' + (s > 0 ? 's' : 'i'), { stage: 7, name: 'Makine telgrafı', kind: 'telgraf', hand: true, nb: 2, sym: 1, at: V(68.2, Y.ROOF + .22 + sheer(68), s * 2.2), ex: V(8, 50, s), build: pb => { pb.cyl(.09, .15, .95, M.brass, 0, .48, 0, null, 24); pb.cyl(.24, .24, .16, M.brass, 0, 1.1, 0, E(HALF, 0, 0), 34); pb.cyl(.2, .2, .17, M.white, 0, 1.1, 0, E(HALF, 0, 0), 34); pb.rod(V(0, 1.1, .1), V(.12, 1.38, .1), .014, M.dark, 8); pb.ball(.03, M.dark, .12, 1.38, .1); pb.cyl(.24, .26, .04, M.brass, 0, .02, 0, null, 26); } });
def('dumen-dolabi', { stage: 7, name: 'Dümen dolabı', hand: true, nb: 2, sym: 1, at: V(67.4, Y.ROOF + .22 + sheer(67), 0), ex: V(8, 50, 0), build: pb => { pb.box(.34, 1.0, .4, M.wood, 0, .5, 0); pb.cyl(.05, .05, .4, M.brass, -.25, .95, 0, E(0, 0, HALF), 18); pb.add(new T.TorusGeometry(.42, .035, 12, 44), M.wood, { p: V(-.42, .95, 0), r: E(0, HALF, 0) }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; pb.rod(V(-.42, .95, 0), V(-.42, .95 + Math.sin(a) * .6, Math.cos(a) * .6), .02, M.wood, 10); } } });
def('can', { stage: 7, name: 'Gemi çanı', hand: true, nb: 2, sym: 2, at: V(105, Y.B + sheer(105), 0), ex: V(8, 30, 0), build: pb => { for (const k of [-.35, .35]) pb.rod(V(k, 0, 0), V(k, 1.3, 0), .035, M.brass, 12); pb.rod(V(-.35, 1.3, 0), V(.35, 1.3, 0), .035, M.brass, 12); const g = new T.LatheGeometry([[0, .5], [.12, .49], [.17, .4], [.2, .2], [.27, .04], [.3, 0]].map(([x, y]) => new T.Vector2(x, y)), 30); pb.add(g, M.brass, { p: V(0, .72, 0) }); pb.box(.9, .05, .3, M.wood, 0, .02, 0); } });
def('kic-bayragi', { stage: 7, name: 'Kıç bayrağı', nb: 2, bd: 'z', ex: V(-10, 30, 0), build: pb => { const yS = Y.B + sheer(-131.5); pb.rod(V(-130.8, yS, 0), V(-133.6, yS + 9.5, 0), .1, M.white, 14, .06); pb.ball(.16, M.brass, -133.6, yS + 9.6, 0); flagTo(pb)(-133.2, yS + 5, 7.4, 3.9, M.ensign); } });
def('flama', { stage: 7, name: 'Şirket flaması', nb: 2, bd: 'z', ex: V(-6, 52, 0), build: pb => { flagTo(pb)(-74.2, 65.2, 8, 3.4, M.burgee); pb.rod(V(-73.9, 64.6, 0), V(-74.3, 69.2, 0), .08, M.wood, 10); } });
const matFlags = () => {
  M.ensign = std({ side: T.DoubleSide, roughness: .85, map: tex(canvas(256, 128, (g, w, h) => {
    g.fillStyle = '#1c2f6b'; g.fillRect(0, 0, w, h); const W = 128, H = 64;
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.lineCap = 'butt';
    const X = (c, l) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, H); g.moveTo(W, 0); g.lineTo(0, H); g.stroke(); };
    const P = (c, l) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); };
    X('#fff', 13); X('#b3202c', 5); P('#fff', 21); P('#b3202c', 12); g.restore();
  })) });
  M.burgee = std({ side: T.DoubleSide, roughness: .85, transparent: true, alphaTest: .4, map: tex(canvas(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#b81f24'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h * .16); g.lineTo(w * .76, h / 2); g.lineTo(w, h * .84); g.lineTo(0, h); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 13 : 34, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(82 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.fill();
  })) });
};

/* Cıvata yerlerini yüzeye ışın göndererek bul */
const rc = new T.Raycaster();
function autoBolts(inner, size, n, dir) {
  const h = size.clone().multiplyScalar(.5), out = [], ms = inner.children.filter(m => m.isMesh), dz = dir[0] === 'z', dx = dir === 'x'; inner.updateMatrixWorld(true);
  const spots = n === 2 ? [[-1, 0], [1, 0]] : n === 3 ? [[-1, -1], [1, -1], [0, 1]] : [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (const [u, v] of spots) for (let k = .84; k > -.01; k -= .14) { const s = dir === 'z-' ? -1 : dir === 'z' ? (out.length % 2 ? -1 : 1) : 1; const o = dz ? V(u * h.x * k, v * h.y * k, s * (h.z + 1)) : dx ? V(h.x + 1, u * h.y * k, v * h.z * k) : V(u * h.x * k, h.y + 1, v * h.z * k); rc.set(o, dz ? V(0, 0, -s) : dx ? V(-1, 0, 0) : V(0, -1, 0)); const hit = rc.intersectObjects(ms, false)[0]; if (!hit) continue; const nn = hit.face.normal.clone(); if (nn.dot(rc.ray.direction) > 0) nn.negate(); if (out.some(q => q[0].distanceTo(hit.point) < .12)) continue; out.push([hit.point.clone(), nn]); break; }
  if (!out.length) out.push([V(0, 0, h.z), V(0, 0, 1)]); return out;
}
/* Parçaları kur: merkez = yuva konumu */
TA.buildParts = function () {
  matFlags();
  const out = [];
  const cache = {}; // aynı türden parçalar tek geometriyi paylaşır
  for (const d of defs) {
    let c, size, inner; const hit = d.at && cache[d.kind];
    if (hit) { c = hit.c; size = hit.size; inner = new T.Group(); for (const m of hit.inner.children) { const q = m.clone(); inner.add(q); } }
    else { const pb = new PB(); pb.low = true; d.build(pb); inner = pb.build(); const box = new T.Box3().setFromObject(inner); c = box.getCenter(V(0, 0, 0)); size = box.getSize(V(0, 0, 0)); for (const m of inner.children) { m.geometry.translate(-c.x, -c.y, -c.z); m.geometry.computeBoundingSphere(); } if (d.at) cache[d.kind] = { c, size, inner }; }
    const obj = new T.Group(); obj.add(inner); obj.name = d.id;
    const base = d.base || 0, q = d.q || new T.Quaternion().setFromAxisAngle(V(0, 1, 0), base * HALF), home = d.at ? c.clone().applyQuaternion(q).add(d.at) : c;
    obj.quaternion.copy(q); let bl; if (d.bolts) bl = d.bolts().map(([p, n]) => [p.clone().sub(c), n]); else bl = (d.at && cache[d.kind].bl) || autoBolts(inner, size, d.nb ?? (Math.max(size.x, size.y, size.z) < 3 ? 2 : 4), d.bd || 'y'); if (d.at) cache[d.kind].bl ??= bl;
    const w = d.shell || !d.at ? bl : bl.map(([p, n]) => [p.clone().applyQuaternion(q), n.clone().applyQuaternion(q)]);
    out.push({ ...d, obj, inner, home, size, base, q, bolts: w.map(([p, n]) => ({ p: p.clone().add(home), n: n.clone().normalize() })), full: (1 << (bl.length + 1)) - 1, idx: out.length });
  }
  // Gerçekte de böyledir: kazanlar ve makineler inmeden üstleri kirişle kapanmaz
  const mach = out.filter(p => p.stage === 1); for (const k of out) if (k.id.startsWith('kiris-')) { const under = mach.filter(m => Math.abs(m.home.x - k.home.x) < (m.size.x + k.size.x) / 2 + .8); if (under.length) { k.stage = 1; k.after = [...k.after, ...under.map(m => m.id)]; } }
  return out;
};
}
