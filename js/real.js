/* Titanik Atölyesi – gerçekçilik katmanı: yıpranmış malzemeler, insan modeli, ekran sonrası işlemler */
window.TA = window.TA || {};
{
const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);

/* ---------- Döşenebilir gürültü dokusu: R leke, G ince doku, B büyük kir ---------- */
let nt = null;
TA.noiseTex = () => {
  if (nt) return nt; const N = 512, d = new Uint8Array(N * N * 4); let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const layer = (f, oct, gain = .55) => { const out = new Float32Array(N * N); let amp = 1, tot = 0; for (let o = 0; o < oct; o++) { const c = f << o, g = new Float32Array(c * c); for (let i = 0; i < g.length; i++) g[i] = rnd(); for (let y = 0; y < N; y++) { const fy = y / N * c, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = (y0 % c) * c, r1 = ((y0 + 1) % c) * c; for (let x = 0; x < N; x++) { const fx = x / N * c, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), a = x0 % c, b = (x0 + 1) % c; const p = g[r0 + a] + (g[r0 + b] - g[r0 + a]) * sx, q = g[r1 + a] + (g[r1 + b] - g[r1 + a]) * sx; out[y * N + x] += (p + (q - p) * sy) * amp; } } tot += amp; amp *= gain; } let lo = 1e9, hi = -1e9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo); return out; };
  const a = layer(4, 6), b = layer(32, 4, .7), c = layer(3, 5, .5); for (let i = 0; i < N * N; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = 255; }
  nt = new T.DataTexture(d, N, N); nt.wrapS = nt.wrapT = T.RepeatWrapping; nt.magFilter = T.LinearFilter; nt.minFilter = T.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.anisotropy = 4; nt.needsUpdate = true; return nt;
};
TA.BUMP = `vec3 bumpN(vec3 p, vec3 n, vec2 dh, float fd){ vec3 sx=dFdx(p), sy=dFdy(p); vec3 r1=cross(sy,n), r2=cross(n,sx); float det=dot(sx,r1)*fd; vec3 g=sign(det)*(dh.x*r1+dh.y*r2); return normalize(abs(det)*n-g); }`;
/* s: ölçek (1/m), a: renk oynaması, r: pürüzlülük, b: kabartma (m), dirt: kir, grain: ahşap damarı, world: dünya koordinatı */
TA.weather = (m, { s = .3, a = .25, r = .2, b = .02, dirt = .5, grain = 0, world = 0 }) => {
  m.defines = { ...(m.defines || {}), ...(world ? { WX_WORLD: 1 } : {}) };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { wTex: { value: TA.noiseTex() }, wA: { value: new T.Vector4(s, a, r, grain ? b * .5 : b * .2) }, wB: { value: new T.Vector2(dirt, grain) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef WX_WORLD
        vec4 wq = vec4(transformed,1.); vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wq = instanceMatrix*wq; wn = mat3(instanceMatrix)*wn;
        #endif
        vW = (modelMatrix*wq).xyz; vWN = normalize(mat3(modelMatrix)*wn);
      #else
        vW = transformed; vWN = objectNormal;
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying vec3 vWN; uniform sampler2D wTex; uniform vec4 wA; uniform vec2 wB; ${TA.BUMP}
      vec4 tri(vec3 p, vec3 w){ return texture2D(wTex,p.zy)*w.x+texture2D(wTex,p.xz)*w.y+texture2D(wTex,p.xy)*w.z; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 ww = pow(abs(normalize(vWN)),vec3(4.)); ww /= ww.x+ww.y+ww.z; vec3 wp = vW*wA.x*mix(vec3(1.), vec3(.35,1.,1.), wB.y);
      vec4 w1 = tri(wp, ww), w2 = tri(wp*mix(vec3(6.7), vec3(1.6,11.,11.), wB.y), ww); float wg = w1.r*.55+w2.g*.45; float wfade = clamp(1.4-length(fwidth(wp))*18.,0.,1.);
      diffuseColor.rgb *= 1.+(wg-.5)*2.*wA.y; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.52,.43,.35), smoothstep(.5,.92,w1.b*.7+w2.r*.3)*wB.x);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor+(w2.r*.5+w1.g*.5-.5)*2.*wA.z, .08, 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float wh = (w2.g*.6+w2.r*.4+w1.r*2.)*wA.w*wfade; normal = bumpN(-vViewPosition, normal, vec2(dFdx(wh),dFdy(wh)), faceDirection); }');
  };
  return m;
};

/* ---------- İnsan: eklemli, baretli işçi ya da ziyaretçi ---------- */
let HM = null;
const hm = () => HM || (HM = { skin: [0xd9ab86, 0xb98258, 0x8a5a3a, 0x5b3b28].map(c => TA.std({ color: c, roughness: .62, envMapIntensity: .5 })), navy: TA.std({ color: 0x1f2a38, roughness: .9 }, { s: 2.5, a: .3, r: .1, b: .004, dirt: .5 }), khaki: TA.std({ color: 0x5b5444, roughness: .9 }, { s: 2.5, a: .3, r: .1, b: .004, dirt: .5 }), grey: TA.std({ color: 0x3c4043, roughness: .9 }, { s: 2.5, a: .3, r: .1, b: .004, dirt: .4 }), boot: TA.std({ color: 0x241c16, roughness: .7 }), strip: TA.std({ color: 0xc9ccc8, roughness: .3, metalness: .3 }), hair: TA.std({ color: 0x1d1612, roughness: .8 }), glove: TA.std({ color: 0x6a4a2a, roughness: .9 }), tops: [0x35404a, 0x5a2f2c, 0x3d4a3a, 0x6b6353].map(c => TA.std({ color: c, roughness: .92 }, { s: 2.2, a: .28, r: .1, b: .004, dirt: .3 })), vest: {}, helm: {} });
const colored = (k, c) => hm()[k][c] || (hm()[k][c] = TA.std({ color: c, roughness: k === 'helm' ? .35 : .85 }, k === 'helm' ? { s: 4, a: .15, r: .3, b: .001, dirt: .5 } : { s: 2.2, a: .25, r: .1, b: .004, dirt: .5 }));
TA.human = ({ worker = true, vest = 0xd9661a, helm = 0xe0b01c, skin = 0, legs = 'navy', top = 0, shadow = false } = {}) => {
  const H = hm(), sk = H.skin[skin % 4], lg = H[legs], tp = worker ? H.grey : H.tops[top % 4], E = (x, y, z) => new T.Euler(x, y, z);
  const mesh = f => { const pb = new TA.PB(); f(pb); const g = pb.build(); g.traverse(o => o.castShadow = shadow); return g; }, cap = (pb, r, l, m, x, y, z, s, rot) => pb.add(new T.CapsuleGeometry(r, l, 5, 12), m, { p: V(x, y, z), s, r: rot });
  const out = new T.Group(), g = new T.Group(); out.add(g); const body = mesh(pb => {
    cap(pb, .135, .24, tp, 0, 1.23, 0, V(1.32, 1, .82)); cap(pb, .13, .08, lg, 0, .99, 0, V(1.22, 1, .86)); cap(pb, .085, .26, tp, 0, 1.41, -.005, V(.9, 1, .9), E(0, 0, Math.PI / 2));
    if (worker) { const v = colored('vest', vest); cap(pb, .143, .25, v, 0, 1.235, 0, V(1.32, 1, .86)); for (const y of [1.1, 1.24]) pb.add(new T.CylinderGeometry(.146, .146, .035, 20), H.strip, { p: V(0, y, 0), s: V(1.33, 1, .87) }); for (const x of [-.1, .1]) pb.box(.035, .27, .02, H.strip, x, 1.37, .112, E(-.12, 0, 0)); }
    pb.cyl(.052, .06, .1, sk, 0, 1.515, .002, null, 14); pb.ball(1, sk, 0, 1.635, .008, V(.078, .104, .094)); pb.ball(1, sk, 0, 1.592, .036, V(.052, .05, .056)); pb.ball(1, sk, 0, 1.628, .1, V(.012, .022, .016)); for (const s of [-1, 1]) { pb.ball(1, sk, s * .078, 1.63, .002, V(.012, .026, .018)); pb.ball(.0085, H.boot, s * .029, 1.651, .092); }
    if (worker) { const h = colored('helm', helm); pb.add(new T.SphereGeometry(.122, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), h, { p: V(0, 1.668, -.002), s: V(.94, .88, 1.1) }); pb.add(new T.CylinderGeometry(.13, .138, .012, 26), h, { p: V(0, 1.67, .012), s: V(.93, 1, 1.18) }); pb.box(.022, .014, .2, h, 0, 1.774, 0); } else { pb.add(new T.SphereGeometry(.094, 20, 12, 0, Math.PI * 2, 0, Math.PI * .56), H.hair, { p: V(0, 1.662, -.012), s: V(.92, 1, 1.08), r: E(-.28, 0, 0) }); }
  }); g.add(body);
  const joint = (x, y, z, f, par = g) => { const o = mesh(f), j = new T.Group(); j.position.set(x, y, z); j.add(o); par.add(j); return j; };
  const arm = s => { const u = joint(s * .205, 1.42, 0, pb => { cap(pb, .05, .2, tp, 0, -.13, 0); }), f = joint(0, -.285, 0, pb => { cap(pb, .041, .18, tp, 0, -.11, 0); pb.ball(1, worker ? H.glove : sk, 0, -.27, .008, V(.032, .055, .04)); if (worker) pb.cyl(.046, .043, .06, H.glove, 0, -.21, 0, null, 14); }, u); u.rotation.z = s * .09; return [u, f]; };
  const leg = s => { const u = joint(s * .088, .94, 0, pb => cap(pb, .073, .3, lg, 0, -.2, 0, V(1, 1, 1.05))), f = joint(0, -.43, 0, pb => { cap(pb, .056, .29, lg, 0, -.19, 0); cap(pb, .045, .13, H.boot, 0, -.455, .045, V(1, 1, .85), E(Math.PI / 2, 0, 0)); pb.cyl(.058, .062, .12, H.boot, 0, -.38, 0, null, 14); }, u); return [u, f]; };
  const [aL, fL] = arm(1), [aR, fR] = arm(-1), [tL, sL] = leg(1), [tR, sR] = leg(-1); // önü +Z, sağ yanı -X
  // poz: a faz, k yürüyüş gücü, w alet tutuşu
  const pose = (a, k, w = 0, dt = .1) => { const e = 1 - Math.exp(-dt * 12), to = (o, v) => o.rotation.x += (v - o.rotation.x) * e, s = Math.sin(a) * k; to(tL, -s * .55); to(tR, s * .55); to(sL, Math.max(0, Math.sin(a + 1.9)) * .95 * k + .04); to(sR, Math.max(0, Math.sin(a + 1.9 + Math.PI)) * .95 * k + .04); to(aL, w > .6 ? -1.05 : s * .45); to(aR, w > .6 ? -1.15 : w ? -.25 - s * .12 : -s * .45); to(fL, w > .6 ? -.65 : -.22 - .2 * k); to(fR, w > .6 ? -.6 : w ? -1.05 : -.22 - .2 * k); body.rotation.x += (k * .05 - body.rotation.x) * e; if (me.busy) { let q = 0; for (const [o, z] of [[aL, .09], [aR, -.09], [fL, 0], [fR, 0], [tL, 0], [tR, 0], [sL, 0], [sR, 0]]) { o.rotation.y *= 1 - e; o.rotation.z += (z - o.rotation.z) * e; q += Math.abs(o.rotation.z - z); } body.rotation.y *= 1 - e; body.rotation.z *= 1 - e; g.position.multiplyScalar(1 - e); g.rotation.y = Math.atan2(Math.sin(g.rotation.y), Math.cos(g.rotation.y)) * (1 - e); thumb.visible = false; if (q < .02) { me.busy = false; g.position.set(0, 0, 0); g.rotation.y = 0; } } };
  const thumb = mesh(pb => { cap(pb, .017, .05, worker ? H.glove : sk, 0, .045, 0); }); thumb.visible = false; g.add(thumb); const me = { g: out, in: g, pose, body, hand: fR, thumb, busy: false, j: { aL, fL, aR, fR, tL, sL, tR, sR } };
  pose(0, 0, 0, 1); return me;
};
TA.nameTag = (text, color) => { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d'); x.font = '700 54px "Libre Franklin", Arial, sans-serif'; const w = Math.min(500, x.measureText(text).width + 60); x.fillStyle = '#06140f'; x.beginPath(); x.roundRect(256 - w / 2, 12, w, 86, 18); x.fill(); x.fillStyle = color; x.fillRect(256 - w / 2 + 14, 86, w - 28, 6); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 52, 470); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false, sizeAttenuation: false })); s.scale.set(.25, .055, 1); s.renderOrder = 20; return s; };

/* ---------- Ekran sonrası: gölgelenme (AO), parlama, film tonu ---------- */
TA.Post = class {
  constructor(renderer) {
    this.r = renderer; this.ok = renderer.capabilities.isWebGL2 && !!(renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float')); if (!this.ok) return;
    this.q = new T.Scene(); this.c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.m = new T.Mesh(new T.PlaneGeometry(2, 2)); this.m.frustumCulled = false; this.q.add(this.m);
    const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', mk = (fs, un) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: Object.fromEntries(Object.entries(un).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
    this.ao = mk(`varying vec2 u; uniform sampler2D d; uniform mat4 ip; uniform vec2 px; uniform float ps, R; uniform vec2 res;
      vec3 P(vec2 c){ c=(floor(c*res)+.5)/res; vec4 v = ip*vec4(c*2.-1., texture2D(d,c).r*2.-1., 1.); return v.xyz/v.w; }
      void main(){ float dz = texture2D(d,u).r; if(dz>=.99999){ gl_FragColor=vec4(1.); return; } vec3 p=P(u); vec3 a=P(u+vec2(px.x,0.))-p, b=p-P(u-vec2(px.x,0.)), c=P(u+vec2(0.,px.y))-p, e=p-P(u-vec2(0.,px.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(e.z)?c:e));
        float rad=clamp(R*ps/-p.z, 0., .16); float o=0.; if(rad>px.y*1.5){ float ph=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float asp=px.x/px.y;
          for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., t=ph+float(i)*2.39996; vec2 q=u+vec2(cos(t)*asp,sin(t))*rad*sqrt(f); vec3 v=P(q)-p; float vv=dot(v,v); o+=max(0.,dot(v,n)-.004*-p.z-.015)/(vv+.12)*step(vv,R*R*3.); } o=max(0.,1.-o*2.1*R/12.); } else o=1.;
        gl_FragColor=vec4(o,-p.z/400.,0.,1.); }`, { d: null, ip: new T.Matrix4(), px: new T.Vector2(), ps: 1, R: 1.7, res: new T.Vector2() });
    this.blur = mk('varying vec2 u; uniform sampler2D t; uniform vec2 s; uniform float th; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-5;i<=5;i++){ float g=exp(-float(i*i)/11.); vec3 k=min(texture2D(t,u+s*float(i)).rgb,vec3(30.)); if(th>0.){ float l=max(k.r,max(k.g,k.b)); k*=smoothstep(th,th*2.2,l); } c+=k*g; w+=g; } gl_FragColor=vec4(c/w,1.); }', { t: null, s: new T.Vector2(), th: 0 });
    this.fin = mk(`varying vec2 u; uniform sampler2D t,a,b1,b2; uniform vec2 apx; uniform float ex,time,useAO;
      vec3 aces(vec3 v){ v*=ex/.6; const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=A*v; vec3 x=v*(v+.0245786)-.000090537, y=v*(.983729*v+.4329510)+.238081; return clamp(B*(x/y),0.,1.); }
      void main(){ vec3 c=texture2D(t,u).rgb; if(useAO>.5){ vec2 k=texture2D(a,u).rg; float o=0.,w=0.; for(int i=-1;i<=2;i++) for(int j=-1;j<=2;j++){ vec2 q=texture2D(a,u+(vec2(float(i),float(j))-.5)*apx).rg; float ww=1./(.002+abs(q.g-k.g)*(1./max(k.g,.004))*.4); o+=q.r*ww; w+=ww; } o/=w; float l=dot(c,vec3(.3,.6,.1)); o=mix(o,1.,smoothstep(1.2,3.5,l)); c*=mix(vec3(o),vec3(1.),.06); }
        c+=texture2D(b1,u).rgb*.16+texture2D(b2,u).rgb*.13; c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,.9); c=mix(c,c*c*(3.-2.*c),.22); c=mix(c,c*vec3(.95,1.,1.05),(1.-l)*.5); c=mix(c,c*vec3(1.03,1.,.95),l*.6);
        vec2 v=u-.5; c*=1.-dot(v,v)*.42; c=mix(1.055*pow(c,vec3(1./2.4))-.055, c*12.92, vec3(lessThanEqual(c,vec3(.0031308)))); c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.022; gl_FragColor=vec4(c,1.); }`, { t: null, a: null, b1: null, b2: null, apx: new T.Vector2(), ex: 1, time: 0, useAO: 1 });
    this.useAO = true;
  }
  size(w, h, samples) {
    if (!this.ok) return; for (const k of ['rt', 'aoT', 'x1', 'y1', 'x2', 'y2']) this[k]?.dispose(); this.rt?.depthTexture?.dispose(); const o = { type: T.HalfFloatType, magFilter: T.LinearFilter, minFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false };
    const dt = new T.DepthTexture(w, h, T.UnsignedIntType); this.rt = new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, depthTexture: dt, samples }); const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1); this.aoT = new T.WebGLRenderTarget(hw, hh, { ...o, magFilter: T.NearestFilter, minFilter: T.NearestFilter }); const f = (k, n) => { this['x' + k] = new T.WebGLRenderTarget(Math.max(2, w / n | 0), Math.max(2, h / n | 0), o); this['y' + k] = this['x' + k].clone(); }; f(1, 4); f(2, 12); this.w = w; this.h = h;
  }
  pass(mat, target) { this.m.material = mat; this.r.setRenderTarget(target); this.r.render(this.q, this.c); }
  render(scene, cam, time) {
    const r = this.r; r.setRenderTarget(this.rt); r.render(scene, cam); const au = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    if (this.useAO) { const U = this.ao.uniforms; U.d.value = this.rt.depthTexture; U.ip.value.copy(cam.projectionMatrixInverse); U.px.value.set(1 / this.aoT.width, 1 / this.aoT.height); U.res.value.set(this.w, this.h); U.ps.value = cam.projectionMatrix.elements[5] / 2; this.pass(this.ao, this.aoT); }
    const B = this.blur.uniforms, go = (src, a, b, th) => { B.t.value = src; B.s.value.set(1 / a.width, 0); B.th.value = th; this.pass(this.blur, a); B.t.value = a.texture; B.s.value.set(0, 1 / a.height); B.th.value = 0; this.pass(this.blur, b); }; go(this.rt.texture, this.x1, this.y1, 1.15); go(this.y1.texture, this.x2, this.y2, 0);
    const F = this.fin.uniforms; F.t.value = this.rt.texture; F.a.value = this.aoT.texture; F.b1.value = this.y1.texture; F.b2.value = this.y2.texture; F.apx.value.set(1 / this.aoT.width, 1 / this.aoT.height); F.ex.value = r.toneMappingExposure; F.time.value = time % 10; F.useAO.value = this.useAO ? 1 : 0; this.pass(this.fin, null); r.shadowMap.needsUpdate = au;
  }
};
}
