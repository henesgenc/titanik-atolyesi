/* Titanik Atölyesi – bire bir ölçekte birinci şahıs yapım: yürüme, vinç sepeti, parça taşıma, perçin, boya, elektrik, açılış */
{
const $ = id => document.getElementById(id);
const T = window.THREE;
const fail = msg => { $('loadt').textContent = msg; $('load').hidden = true; };
const REDUCED = matchMedia('(prefers-reduced-motion:reduce)').matches;
const SAVE = 'titanik-atolyesi-v1', SAVE_MP = 'titanik-atolyesi-ortak', WHO = 'titanik-atolyesi-kimlik', PREF = 'titanik-atolyesi-ayar', LESSON = 'titanik-atolyesi-egitim';
const PACES = [{ n: 'Hızlı', h: 5, d: 'Her parçana ekip beş parça ekler' }, { n: 'Dengeli', h: 2, d: 'Her parçana ekip iki parça ekler' }, { n: 'Usta işi', h: 0, d: '530 parçanın hepsi sende' }];

const STAGES = [
  { name: 'Omurga ve postalar', info: 'Parçayı yuvasına getir, vinçteyken cıvatala. Yarısı sıkılınca kanca çözülür.', steps: ['build'] },
  { name: 'Makine dairesi', info: 'Yirmi dokuz kazanı ve makineleri çarpmadan kirişlerin arasından indir.', steps: ['build'] },
  { name: 'Borda sacları', info: 'Sac yandan girer. Dışarıda indir, sonra gövdeye doğru sür.', steps: ['build', 'rivet'] },
  { name: 'Boya', info: 'Su kesiminin altı kırmızı, üstü siyah, en üst sıra beyaz.', steps: ['paint'] },
  { name: 'Pervane, dümen, çapa', info: 'Göbekleri tak, kanatları birer birer ekle.', steps: ['build'] },
  { name: 'Güverteler ve üstyapı', info: 'Aşağıdan yukarı çık. Alttaki bölüm bitince üstü gelir.', steps: ['build'] },
  { name: 'Bacalar ve direkler', info: 'Her baca beş halka. Hepsi kıça doğru yatar.', steps: ['build'] },
  { name: 'Donanım', info: 'Lomboz, lamba, simit ve bankları elinle, filikaları vinçle tak.', steps: ['build'] },
  { name: 'Elektrik', info: 'Giriş tarafındaki kumanda kürsüsüne git ve hattı bağla.', steps: ['wire'] },
  { name: 'Açılış gecesi', info: 'Makas elinde. Kurdeleye yürü ve kes.', steps: ['open'] }
];
const BAG = 4, REACH = 6.5, GRAB = 8, WRENCH = 4.4;
const CROWD = [7, 8, 9, 10, 10, 11, 11, 12, 12, 12, 40];

function boot(hot) {
if (!T) return fail('3D kitaplığı yüklenemedi. Sayfayı yenile.');
const { V, S, SHIP_Y, M, DESK } = TA, { lerp, clamp, smooth } = TA.math;
let renderer;
try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
catch { return fail('Bu tarayıcıda 3D (WebGL) açılamadı. Donanım hızlandırmayı açıp yeniden dene.'); }
let touch = matchMedia('(hover:none) and (pointer:coarse)').matches;
TA.LOW = touch; let dpr = Math.min(devicePixelRatio || 1, touch ? 1.4 : 1.6);
renderer.setPixelRatio(dpr); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;

const scene = new T.Scene(); scene.background = new T.Color(.02, .075, .062); const bgColor = scene.background;
const camera = new T.PerspectiveCamera(55, 1, .2, 760); scene.add(camera);
const ship = new T.Group(); ship.scale.setScalar(S); ship.position.y = SHIP_Y; scene.add(ship);
const HALF = Math.PI / 2, cv = $('view');

const G = TA.game = { stage: 0, step: 0, placed: new Set(), done: [], time: 0, mist: 0, hints: 0, mode: 'load', pace: 1, my: [0, 0], coach: -1, held: null, target: null, next: null };
let parts, byId, hall, rigging, ghosts = [], dirty = true;
const set = { vol: .8, mus: .5, sens: 1, fov: 66, q: 'oto', inv: false }; try { const o = JSON.parse(localStorage.getItem(PREF)) || {}; for (const k in set) if (typeof o[k] === typeof set[k]) set[k] = o[k]; } catch {} set.sens = clamp(set.sens, .3, 2.5); set.fov = clamp(set.fov, 55, 90); if (!['oto', 'dusuk', 'orta', 'yuksek'].includes(set.q)) set.q = 'oto'; let sens = set.sens;
const anims = []; G.hq = !TA.LOW; let post = new TA.Post(renderer); if (!post.ok) post = null;
/* Tüm ilerleme tek bir bit dizisinde: parça oturdu, her cıvata, perçinler, boya hücreleri, elektrik, açılış */
let WB = new Uint8Array(0), oR = 0, oP = 0, oW = 0, netNew = true; const mp = () => TA.Net.on;
const seated = p => WB[p.off] === 1, bolted = (p, i) => WB[p.off + 1 + i] === 1, loose = p => { let n = 0; for (let i = 0; i < p.bolts.length; i++) n += bolted(p, i) ? 0 : 1; return n; }, done = p => seated(p) && loose(p) === 0;
const partAt = [];
const setBit = i => { if (WB[i]) return false; WB[i] = 1; netNew = true; return true; };
const w2 = v => v.clone().multiplyScalar(S).add(V(0, SHIP_Y, 0)), s2 = v => v.clone().sub(V(0, SHIP_Y, 0)).divideScalar(S);
const FPS = () => !['load', 'title', 'intro', 'cine'].includes(G.mode);

/* ---------- Kısa animasyonlar ---------- */
const ease = { out: t => 1 - Math.pow(1 - t, 3), inout: t => t * t * (3 - 2 * t), bounce: t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; } };
const tween = (dur, fn, { e = 'inout', delay = 0, end } = {}) => { const a = { t: -delay, dur, fn, e: ease[e], end }; anims.push(a); return a; };
const later = (sec, fn) => tween(sec, () => {}, { end: fn });

/* ---------- Parçacıklar ---------- */
function particles(max, additive) {
  const g = new T.BufferGeometry(), P = new Float32Array(max * 3), C = new Float32Array(max * 4), Z = new Float32Array(max), L = [];
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('col', new T.BufferAttribute(C, 4)); g.setAttribute('size', new T.BufferAttribute(Z, 1));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending, uniforms: { h: { value: 800 } },
    vertexShader: 'attribute vec4 col;attribute float size;uniform float h;varying vec4 c;void main(){c=col;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=size*h/-p.z;}',
    fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,' + (additive ? '.0' : '.12') + ',d);gl_FragColor=vec4(c.rgb,c.a*a);}' });
  const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts); let k = 0;
  for (let i = 0; i < max; i++) L.push({ life: 0 });
  return { m, emit(p, v, o) { const q = L[k = (k + 1) % max]; Object.assign(q, { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, life: o.life, max: o.life, size: o.size, grow: o.grow || 0, g: o.g || 0, r: o.c[0], gg: o.c[1], b: o.c[2], a: o.a ?? 1 }); },
    update(dt) { let any = false; for (let i = 0; i < max; i++) { const q = L[i]; if (q.life <= 0) { Z[i] = 0; C[i * 4 + 3] = 0; continue; } any = true; q.life -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const f = Math.max(0, q.life / q.max);
        P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; Z[i] = q.size + q.grow * (1 - f); C[i * 4] = q.r; C[i * 4 + 1] = q.gg; C[i * 4 + 2] = q.b; C[i * 4 + 3] = q.a * Math.min(1, f * 1.6); }
      pts.visible = any; for (const n of ['position', 'col', 'size']) g.attributes[n].needsUpdate = true; } };
}
const puff = particles(420, false), spark = particles(260, true);
const R = (a = 1) => (Math.random() - .5) * 2 * a;
const dust = (p, spread, n) => { for (let i = 0; i < n; i++) puff.emit(V(p.x + R(spread), p.y + R(.4), p.z + R(3)), V(R(3), .4 + Math.random() * 1.6, R(3)), { life: 1.1 + Math.random() * .9, size: .8, grow: 3.2, c: [.86, .84, .78], a: .22 }); };
const sparks = (p, n, pow = 1) => { for (let i = 0; i < n; i++) spark.emit(p, V(R(4.5 * pow), Math.random() * 6 * pow, 1 + Math.random() * 5 * pow), { life: .35 + Math.random() * .6, size: .09, g: 11, c: [1, .55 + Math.random() * .35, .2] }); };

/* ---------- Tanıtım kamerası (başlık, sökülme, açılış turu) ---------- */
const cam = { th: .75, el: -.1, r: 118, x: 34, y: 21, z: 0 }, goal = { ...cam };
let W = 1, Hh = 1, tour = null;
const narrow = () => W / Hh < .95;
const shot = (th, el, r, x, y) => Object.assign(goal, { th, el, r, x, y, z: 0 });
const titleShot = () => shot(.78 + Math.sin(clock * .1) * .16, -.105, 118, narrow() ? 78 : 36, narrow() ? 26 : 19);
function applyCam() { const c = Math.cos(cam.el); camera.position.set(cam.x + Math.sin(cam.th) * c * cam.r, Math.max(1.7, cam.y + Math.sin(cam.el) * cam.r), cam.z + Math.cos(cam.th) * c * cam.r); camera.lookAt(cam.x, cam.y, cam.z); }
function resize() {
  W = innerWidth; Hh = innerHeight; renderer.setSize(W, Hh, false); camera.aspect = W / Hh; camera.fov = FPS() ? set.fov + (narrow() ? 10 : 0) : G.mode === 'title' || G.mode === 'load' ? 52 : narrow() ? 84 : 66;
  const y = $('title').hidden ? 0 : Hh * .1; y ? camera.setViewOffset(W, Hh, 0, y, W, Hh) : camera.clearViewOffset(); camera.updateProjectionMatrix();
  if (post && G.hq) { const v = renderer.getDrawingBufferSize(new T.Vector2()); if (post.w !== v.x || post.h !== v.y) post.size(v.x, v.y, 4); }
  if (hall) hall.dust.material.uniforms.h.value = Hh * dpr / (2 * Math.tan(camera.fov * Math.PI / 360));
  puff.m.uniforms.h.value = spark.m.uniforms.h.value = Hh * dpr / (2 * Math.tan(camera.fov * Math.PI / 360)); if (hall) vmFit();
}
function setMode(m) { const f = FPS(); G.mode = m; if (f !== FPS()) { document.body.classList.toggle('fps', FPS()); resize(); } ui(); }

/* ---------- Arayüz ---------- */
let toastT = 0;
const toast = (msg, cls = '') => { const t = $('toast'); t.textContent = msg; t.className = 'on ' + cls; toastT = 2.8; };
const fx = (t, c) => { const s = document.createElement('span'); s.className = 'fx'; s.textContent = t; if (c) s.style.color = c; $('fx').append(s); setTimeout(() => s.remove(), 800); };
const STAR = '<path d="M12 2.2l2.9 6.4 7 .7-5.3 4.7 1.6 6.9L12 17.3l-6.2 3.6 1.6-6.9L2.1 9.3l7-.7z"/>';
const stars = n => '<div class="st" role="img" aria-label="' + n + ' yıldız">' + [0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i < n ? 'y' : ''}">${STAR}</svg>`).join('') + '</div>';
const busy = () => !$('dlg').hidden || !$('wire').hidden;
function dialog(html, buttons, onEsc) {
  unlock(); releaseAll(); $('dlgB').innerHTML = html + '<div class="rw"></div>'; const rw = $('dlgB').lastElementChild;
  buttons.forEach(([t, fn, alt, stay]) => { const b = document.createElement('button'); b.className = 'btn' + (alt ? ' alt' : ''); b.textContent = t; if (stay) b.dataset.stay = 1; b.onclick = () => { TA.sfx.start(); TA.sfx.click(); if (b.dataset.stay) { if (fn() === true) return; } else { closeDlg(); fn && fn(); } if (FPS() && !busy()) lock(); }; rw.append(b); });
  $('dlg').hidden = false; $('dlg').onEsc = onEsc || null; rw.firstChild?.focus({ preventScroll: true }); $('dlgB').scrollTop = 0; ui();
}
const closeDlg = () => { $('dlg').hidden = true; cv.focus({ preventScroll: true }); ui(); };
const fmt = s => { const m = Math.floor(s / 60), q = Math.floor(s % 60); return m >= 60 ? `${Math.floor(m / 60)} sa ${m % 60} dk` : m ? `${m} dk` : `${q} sn`; };
const K = (k, t) => `<span><kbd>${k}</kbd>${t}</span>`;
const kb = (key, k, t, main) => `<button class="btn${main ? '' : ' alt'}" data-key="${key}">${touch ? '' : `<kbd>${k}</kbd> `}${t}</button>`;
let heldHtml = '';
function ui() {
  const st = STAGES[G.stage], f = FPS(), free = G.mode === 'free'; $('hud').hidden = !f || G.noui; $('stName').textContent = free ? 'Müze açık' : st.name;
  let info = st.info; if (free) info = 'Salonda gez, vitrinleri incele.'; else if (G.mode === 'build') { const a = stageParts(); info = `<b>${a.filter(p => G.placed.has(p.id)).length} / ${a.length} parça tamam.</b> ${G.crew ? 'Kalanını ekip takıyor.' : st.info}`; } else if (G.mode === 'rivet') info = `<b>${rv.hit} / ${rv.total} perçin çakıldı.</b> Sepetle kızgın perçinlere yaklaş, halka oturunca vur.`;
  { const on = mp(); $('bRoom').hidden = $('bChat').hidden = !on; if (on) { $('bRoom').innerHTML = `<b>${TA.Net.code}</b><span>${TA.Net.peers.size + 1} kişi</span>`; board(); } } $('stInfo').innerHTML = info; $('dots').innerHTML = STAGES.map((_, i) => `<i class="${free || i < G.stage || G.next != null && i === G.stage ? 'd' : i === G.stage ? 'c' : ''}"></i>`).join('');
  let h = '';
  if (G.next != null) h = kb('enter', 'Enter', 'Sıradaki: ' + STAGES[G.next].name, 1);
  else if (G.mode === 'build' && !G.crew) {
    const crewB = crewOk() ? kb('t', 'T', 'Kalanını ekibe bırak') : '', fly = K('F', wk.fly ? 'sepetten in' : 'sepete bin'), H = G.hook;
    if (H?.ctl) h = `<strong>${H.p.name}</strong>` + (touch ? '<span>Çubukla kaydır, Aşağı ile indir</span>' : K('W A S D', 'kaydır') + K('C', 'indir') + K('Boşluk', 'kaldır') + K('R', 'çevir') + K('E', 'kumandayı bırak')); else if (H?.phase === 'set' && !G.held) h = `<strong>${H.p.name}</strong><span>vinçte asılı, ${Math.max(0, H.need - tight(H.p))} cıvata sonra kanca çözülür</span>` + (touch ? '' : fly) + crewB;
    else if (G.held) { const L = G.held.list, more = L.length - 1; h = `<strong>${L[0].name}</strong>` + (more ? `<span>+${more} parça daha</span>` : '') + (touch ? '' : K('Sol tık', 'tak') + K('R', 'çevir') + K('G', 'bırak') + fly) + crewB; }
    else h = (H ? `<strong>${H.p.name}</strong><span>${H.phase === 'hover' ? 'yuvasının üstünde asılı' : 'vinçle geliyor'}</span>` : '') + (touch ? '' : H ? K('E', 'yönlendir') + K('G', 'geri gönder') + fly : K('W A S D', 'yürü') + K('Sol tık', 'al, sık') + K('1-6', 'alet') + K('K', 'atölye') + fly + (wk.fly ? K('Boşluk', 'yüksel') + K('C', 'alçal') : '') + K('H', 'ipucu')) + crewB;
  }
  else if (G.mode === 'rivet') h = touch ? '' : K('F', wk.fly ? 'sepetten in' : 'sepete bin') + K('Boşluk', 'yüksel') + K('C', 'alçal') + K('Sol tık', 'vur');
  else if (G.mode === 'paint') h = '<div id="cans">' + PAINTS.map((p, i) => `<button data-key="p${i + 1}" aria-pressed="${pt.z === i}" class="${pt.done[i] ? 'ok' : ''}"><i style="background:${p.c}"></i><b>${p.n}</b><em>${pt.done[i] ? 'Tamam' : '%' + Math.floor(pt.cells[i].size / pt.tot[i] * 100)}</em></button>`).join('') + '</div>';
  else if (free) h = '<div id="keys">' + kb('x', 'X', exGoal ? 'Topla' : 'Parçalarına ayır', 1) + kb('b', 'B', wk.y > 15 && !wk.fly ? 'Salona in' : 'Güverteye çık') + kb('n', 'N', hall.night > .5 ? 'Gündüz' : 'Gece') + kb('p', 'P', 'Pervaneler') + kb('v', 'V', 'Düdük') + kb('u', 'U', 'Arayüzü gizle') + '</div>';
  beltUi(); if (h !== heldHtml) { $('held').innerHTML = heldHtml = h; } $('held').hidden = !f || !h || busy() || G.noui;
  $('aim').hidden = !f || busy() || G.noui; $('touch').hidden = !f || !touch || busy(); if (!f || busy()) $('prompt').hidden = true;
  if (touch) { $('touch').style.setProperty('--h', Math.max(40, $('held').offsetHeight) + 'px'); $('tRot').hidden = $('tBack').hidden = !G.held && !G.hook; $('tHint').hidden = !['build', 'wire', 'rivet'].includes(G.mode); $('tFly').textContent = wk.fly ? 'İn' : 'Sepet'; $('tUp').hidden = $('tDown').hidden = !wk.fly && !G.hook?.ctl; $('tAct').textContent = ['tool', 'bench', 'supply', 'draw'].includes(G.target?.type) ? 'Al' : G.hook?.ctl ? 'Bitir' : G.held ? 'Tak' : G.mode === 'rivet' ? 'Vur' : G.mode === 'paint' ? 'Sık' : G.mode === 'build' ? 'Al / sık' : 'Kullan'; }
}
$('held').addEventListener('click', e => { const b = e.target.closest('[data-key]'); if (b) { key(b.dataset.key); cv.focus({ preventScroll: true }); } });
const fade = fn => { $('fade').classList.add('on'); setTimeout(() => { fn(); setTimeout(() => $('fade').classList.remove('on'), 60); }, 360); };
const snapshot = () => ({ v: 2, b: TA.packBits(WB), n: WB.length, e: G.epoch || 0, stage: G.next ?? G.stage, step: G.next != null ? 0 : G.step, done: G.done, time: Math.round(G.time), mist: G.mist, hints: G.hints, pace: G.pace, code: G.coop ? TA.Net.code || G.code : undefined, my: G.my, eco, free: G.mode === 'free' || G.finished });
const saveKey = () => G.coop ? SAVE_MP : SAVE, save = () => { try { localStorage.setItem(saveKey(), JSON.stringify(snapshot())); } catch {} };
const load = key => { try { const s = JSON.parse(localStorage.getItem(key || SAVE)); return s && (s.v === 1 || s.v === 2) && s.stage < STAGES.length ? s : null; } catch { return null; } };

/* ---------- Boş yuvalar ve ön izleme ---------- */
const edgeCache = new Map();
const edges = g => { let e = edgeCache.get(g); if (!e) edgeCache.set(g, e = new T.EdgesGeometry(g, 38)); return e; };
const ghostMats = (c, o, l) => [new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide }), new T.LineBasicMaterial({ color: c, transparent: true, opacity: l })];
function shape(p, fill, line) { const g = new T.Group(); p.inner.children.forEach(m => { if (!m.isMesh) return; const f = new T.Mesh(m.geometry, fill); f.renderOrder = 3; g.add(f); const n = m.geometry.attributes.position.count; if (n < 9000) { const l = new T.LineSegments(edges(m.geometry), line); l.renderOrder = 4; g.add(l); } }); return g; }
const stageParts = () => parts.filter(p => p.stage === G.stage), isOpen = p => !seated(p) && p.after.every(a => G.placed.has(a));
const yaw = a => new T.Quaternion().setFromAxisAngle(V(0, 1, 0), a);
const boxQ = (size, c, q) => { const b = new T.Box3(), h = size.clone().multiplyScalar(.5), v = V(0, 0, 0); for (let i = 0; i < 8; i++) b.expandByPoint(v.set(i & 1 ? h.x : -h.x, i & 2 ? h.y : -h.y, i & 4 ? h.z : -h.z).applyQuaternion(q).add(c)); return b; };
function refreshGhosts() {
  const drop = g => { ship.remove(g.g); g.fill.dispose(); g.line.dispose(); }; ghosts = ghosts.filter(g => G.mode === 'build' && isOpen(g.p) || drop(g));
  if (G.mode === 'build') for (const p of stageParts()) if (isOpen(p) && !ghosts.some(g => g.p === p)) { const [fill, line] = ghostMats(0x1b4fd0, .14, .45), g = shape(p, fill, line); g.position.copy(p.home); g.quaternion.copy(p.q); ship.add(g); const c = w2(p.home); ghosts.push({ p, g, fill, line, c, box: boxQ(p.size, c, p.q), flash: 0 }); }
}
const clearGhosts = () => { for (const g of ghosts.splice(0)) { ship.remove(g.g); g.fill.dispose(); g.line.dispose(); } };
const [pvF, pvL] = ghostMats(0xffb42e, .34, .95); let pv = null;
function preview(slot, ok, p, rot) { const id = slot ? slot.p.id + p.id + rot : ''; if (!pv || pv.id !== id) { if (pv) ship.remove(pv.g); pv = null; if (slot) { const g = shape(p, pvF, pvL); g.position.copy(slot.p.home); g.quaternion.copy(slot.p.sym === 4 ? slot.p.q : yaw(rot * HALF)); g.scale.setScalar(1.003); ship.add(g); pv = { id, g }; } } if (slot) { pvF.color.setHex(ok ? 0x12c46a : 0xffa21e); pvL.color.setHex(ok ? 0x0fae5d : 0xff9410); } pvS = slot; }
let pvS = null;

/* ---------- Biten bölümleri birleştir: çizim yükünü düşürür ---------- */
const batches = [];
function unbake() { for (const b of batches.splice(0)) { ship.remove(b.g); b.g.traverse(o => o.geometry?.dispose()); for (const p of b.list) { p.baked = false; p.obj.visible = true; } } dirty = true; }
function bake() { // yalnız yeni bitenleri ekler
  const list = parts.filter(p => !p.baked && done(p) && !p.moving); if (list.length < 2) return; const g = new T.Group(), pbs = [0, 1, 2, 3, 4].map(() => new TA.PB());
  for (const p of list) { const pb = pbs[clamp(Math.floor((p.home.x + 134.5) / 54), 0, 4)], m4 = new T.Matrix4().compose(p.home, p.q, V(1, 1, 1)); for (const m of p.inner.children) { if (m.isMesh) pb.addM(m.geometry, m.material, m4); else { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) pb.line(V(a.getX(i), a.getY(i), a.getZ(i)).applyMatrix4(m4), V(a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)).applyMatrix4(m4)); } } p.obj.visible = false; p.baked = true; }
  for (const pb of pbs) if (pb.m.size) g.add(pb.build()); ship.add(g); g.updateWorldMatrix(true, true); batches.push({ g, list }); dirty = true;
}

/* ---------- Sahaya inen parçalar ---------- */
let solids = [];
const markGeo = new T.OctahedronGeometry(.45), markMat = new T.MeshBasicMaterial({ color: 0xe0262c, fog: false }), marks = [];
const beams = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), M.wood || new T.MeshStandardMaterial({ color: 0x7b4a26 }), 400); beams.count = 0; beams.frustumCulled = false; beams.receiveShadow = true; scene.add(beams);
const GRID = { x0: -156, z0: 25, c: 1.5, nx: 208, nz: 32 }; // boş yer araması için saha ızgarası
function freeSpot(w, d, wx, wz) {
  const occ = new Uint8Array(GRID.nx * GRID.nz), cell = (v, o) => Math.floor((v - o) / GRID.c); for (const p of parts) if (p.onFloor) { const b = p.fbox; for (let i = Math.max(0, cell(b.min.x - .6, GRID.x0)); i <= Math.min(GRID.nx - 1, cell(b.max.x + .6, GRID.x0)); i++) for (let j = Math.max(0, cell(b.min.z - .6, GRID.z0)); j <= Math.min(GRID.nz - 1, cell(b.max.z + .6, GRID.z0)); j++) occ[j * GRID.nx + i] = 1; }
  const nw = Math.ceil((w + 1.2) / GRID.c), nd = Math.ceil((d + 1.2) / GRID.c); let best = null, bs = 1e9; const i0 = clamp(cell(wx - w / 2, GRID.x0), 0, GRID.nx - nw);
  for (let j = 0; j + nd <= GRID.nz; j++) for (let k = 0; k < GRID.nx; k++) { const i = i0 + (k % 2 ? -1 : 1) * Math.ceil(k / 2); if (i < 0 || i + nw > GRID.nx) continue; const s = Math.abs(i - i0) + Math.abs(j - cell(wz, GRID.z0)) * .7; if (s >= bs) { if (Math.abs(i - i0) > bs) break; continue; } let ok = true; for (let b = j; ok && b < j + nd; b++) for (let a = i; a < i + nw; a++) if (occ[b * GRID.nx + a]) { ok = false; break; } if (ok) { bs = s; best = [GRID.x0 + (i + nw / 2) * GRID.c, GRID.z0 + (j + nd / 2) * GRID.c]; } }
  return best;
}
function toFloor(p, wx, wz, delay) {
  const wide = p.size.z > 13 && p.size.x < p.size.z || p.size.z > 30, rnd = (p.id.length * 7 + p.id.charCodeAt(p.id.length - 1) * 13 + p.id.charCodeAt(0)) % 4; p.frot = wide ? 1 + (rnd % 2) * 2 : Math.max(p.size.x, p.size.z) > 9 ? (rnd % 2) * 2 : rnd;
  const odd = p.frot % 2, w = odd ? p.size.z : p.size.x, d = odd ? p.size.x : p.size.z, at = freeSpot(w, d, wx, wz); if (!at) return false;
  p.floor = V(at[0], .36 + p.size.y / 2, at[1]); p.fbox = boxQ(p.size, p.floor, yaw(p.frot * HALF)); const o = p.obj, q = s2(p.floor); o.visible = true; o.scale.setScalar(1); o.rotation.set(0, p.frot * HALF, 0); o.position.copy(q); p.onFloor = true; p.rot = p.frot; dirty = true;
  if (delay != null) { o.visible = false; p.drop = tween(1.5, t => { o.visible = true; o.position.y = q.y + (1 - t) * 3.2; dirty = true; }, { delay, end: () => { o.position.copy(q); p.drop = null; } }); }
  if (!p.mark) p.mark = new T.Mesh(markGeo, markMat); if (!marks.includes(p.mark)) { marks.push(p.mark); scene.add(p.mark); } p.mark.position.set(p.floor.x, p.fbox.max.y + 1.3, p.floor.z); return true;
}
function deliver(first) { // önkoşulu tamam olan parçalar yuvalarının hizasına indirilir
  if (G.mode !== 'build' || G.crew) return; let n = 0; const held = G.held ? G.held.list : [];
  for (const p of stageParts().filter(p => isOpen(p) && !p.onFloor && !held.includes(p) && G.hook?.p !== p && !p.taken).sort((a, b) => b.size.x * b.size.z - a.size.x * a.size.z)) if (toFloor(p, p.hand ? clamp(p.home.x, -30, 70) : p.home.x, p.hand ? 70 : 25, first ? null : .1 + (n % 12) * .09)) n++; if (n) { later(.7, () => TA.sfx.clank(1.4)); updateSolids(); }
}
const undrop = p => { if (p.drop) { const i = anims.indexOf(p.drop); if (i >= 0) anims.splice(i, 1); p.drop = null; } };
function lift(p, keep) { undrop(p); p.onFloor = false; if (!keep) p.obj.visible = false; const i = marks.indexOf(p.mark); if (i >= 0) { marks.splice(i, 1); scene.remove(p.mark); } dirty = true; }
function updateSolids() {
  solids = parts.filter(p => p.onFloor && p.size.y > .6).map(p => p.fbox); let n = 0; const m = new T.Matrix4(), q = new T.Quaternion(); for (const p of parts) if (p.onFloor && n < 396) { const b = p.fbox, w = b.max.x - b.min.x, d = b.max.z - b.min.z, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; for (const s of [-1, 1]) beams.setMatrixAt(n++, w > d ? m.compose(V(cx + s * w * .32, .15, cz), q, V(.4, .3, d + .6)) : m.compose(V(cx, .15, cz + s * d * .32), q, V(w + .6, .3, .4))); } beams.count = n; beams.instanceMatrix.needsUpdate = true;
}
const clearYard = () => { for (const p of parts) if (p.onFloor) lift(p); updateSolids(); };

/* ---------- Oyuncu: yürüme ve vinç sepeti ---------- */
const wk = { x: 26, y: 0, z: 88, yaw: .12, pitch: .06, vy: 0, eye: 1.66, jx: 0, jz: 0, jy: 0, bob: 0, sx: 0, sy: 0, sv: 0, fly: false }, keys = {};
const START = { x: 26, y: 0, z: 88, yaw: .12, pitch: .06, sx: 0, sy: 0, vy: 0, sv: 0, fly: false };

const sheer = TA.hull.sheer;
function ground(x, z, y = 0) { // ayak altındaki en yüksek yüzey; null: duvar
  if (Math.abs(x) > 168 || z < -48 || z > 108) return null;
  for (const w of TA.walls) if (G.placed.has(w.pid) && x > w.xa - .3 && x < w.xb + .3) { const yl = y - SHIP_Y - sheer(x); if (yl + 1.5 > w.y0 && yl < w.y1 - .3 && Math.abs(z) < w.hf(clamp(x, w.xa, w.xb)) + .3) return null; }
  let g = 0; if (Math.abs(x) < 135 && Math.abs(z) < 15) for (const d of TA.decks) if (x >= d.xa && x <= d.xb && G.placed.has(d.pid) && Math.abs(z) <= d.hf(x) && (!d.s || z * d.s >= -.05)) { const h = SHIP_Y + d.y(x); if (h <= y + .6 && h > g) g = h; }
  if (g === 0 && y < 2) { if (Math.hypot(x - DESK.x, z - DESK.z) < .55) return null; if (keelAt(x, .5, z)) return null; if (TA.Station) for (const [a, b, c, d] of TA.Station.blocks) if (x > a - .22 && x < b + .22 && z > c - .22 && z < d + .22) return null; if (z > 98) for (const c of hall.cases) if (Math.abs(x - c.x) < .84 && Math.abs(z - c.z) < .64) return null; if (Math.abs(z) < 1.9 && x > -110 && x < 124 && Math.abs(((x + 110.25) % 4.5) - 2.25) < .95) return null; }
  return g;
}
const hitBox = (x, z, r = .25) => solids.some(b => x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r);
function canGo(x0, z0, x, z) { const y = wk.y, g = ground(x, z, y); if (g == null) return ground(x0, z0, y) == null && Math.abs(x) < 168 && z > -48 && z < 108; if (!wk.vy && y > 3 && g < y - 1.3) return false; return y > 2 || !hitBox(x, z) || hitBox(x0, z0); }
function toggleFly() { wk.fly = !wk.fly; wk.vy = 0; if (wk.fly) { wk.sv = 3; TA.sfx.loop('crane', true); later(.5, () => TA.sfx.loop('crane', false)); } else wk.sx = wk.sy = 0; TA.sfx.click(); ui(); }
const BK = []; for (const y of [.15, .8, 1.4, 1.95]) for (const [a, b] of [[-.42, -.42], [.42, -.42], [-.42, .42], [.42, .42], [0, 0]]) BK.push([a, y, b]);
const basketFree = (x, y, z) => { if (Math.abs(z) > 24) return true; for (const [a, b, c] of BK) if (TA.Solid.at(x + a, y + b - SHIP_Y, z + c) || keelAt(x + a, y + b, z + c)) return false; return true; };
function movePlayer(dt) {
  const on = !busy() && !G.hook?.ctl, f = on ? (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - wk.jz : 0, r = on ? (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + wk.jx : 0;
  if (on) wk.yaw += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * dt * 1.9; const l = Math.max(1, Math.hypot(f, r)), run = keys.ShiftLeft || keys.ShiftRight || touch && Math.hypot(wk.jx, wk.jz) > .95, sn = Math.sin(wk.yaw), cs = Math.cos(wk.yaw);
  if (wk.fly) {
    const up = on ? (keys.Space ? 1 : 0) - (keys.KeyC ? 1 : 0) + wk.jy : 0, sp = (run ? 40 : 15) * (1 + eco.sk.cevik * .15) / l, k = 1 - Math.exp(-dt * 4.5); wk.sx += ((-sn * f + cs * r) * sp - wk.sx) * k; wk.sy += ((-cs * f - sn * r) * sp - wk.sy) * k; wk.sv += (up * (run ? 24 : 12) - wk.sv) * k;
    const n = Math.max(1, Math.ceil(Math.hypot(wk.sx, wk.sy, wk.sv) * dt / .3)), solid = ['build', 'rivet', 'paint', 'wait', 'wire'].includes(G.mode), stuck = solid && !basketFree(wk.x, wk.y, wk.z); for (let i = 0; i < n; i++) for (const [a, v] of [['x', 'sx'], ['z', 'sy'], ['y', 'sv']]) { const s = wk[v] * dt / n, c = { x: wk.x, y: wk.y, z: wk.z }; c[a] = a === 'x' ? clamp(c.x + s, -165, 165) : a === 'z' ? clamp(c.z + s, -42, 104) : clamp(c.y + s, .12, 70); if (!solid || stuck || basketFree(c.x, c.y, c.z)) wk[a] = c[a]; else { if (Math.abs(wk[v]) > 7 && clock - (wk.hit || 0) > .8) { wk.hit = clock; TA.sfx.clank(.6); if (!REDUCED) shake = .025; } wk[v] = 0; } } wk.eye += (1.66 - wk.eye) * k; wk.v = 0; TA.sfx.loop('crane', on && Math.hypot(wk.sx, wk.sy, wk.sv) > 3);
    const sway = REDUCED ? 0 : Math.sin(clock * 1.7) * .02; camera.position.set(wk.x, wk.y + wk.eye + sway, wk.z);
  } else {
    const crouch = on && keys.KeyC, sp = (crouch ? 1.6 : run ? 10 : 4.4) * (1 + eco.sk.cevik * .15) / l, k = 1 - Math.exp(-dt * 11); wk.sx += ((-sn * f + cs * r) * sp - wk.sx) * k; wk.sy += ((-cs * f - sn * r) * sp - wk.sy) * k;
    const n = Math.max(1, Math.ceil(Math.hypot(wk.sx, wk.sy) * dt / .2)); for (let i = 0; i < n; i++) { const nx = wk.x + wk.sx * dt / n, nz = wk.z + wk.sy * dt / n; if (canGo(wk.x, wk.z, nx, nz)) { wk.x = nx; wk.z = nz; } else if (canGo(wk.x, wk.z, nx, wk.z)) { wk.x = nx; wk.sy = 0; } else if (canGo(wk.x, wk.z, wk.x, nz)) { wk.z = nz; wk.sx = 0; } else { wk.sx = wk.sy = 0; break; } }
    const g = ground(wk.x, wk.z, wk.y) ?? 0, deck = g > 3; if (on && keys.Space && wk.y <= g + .02 && !wk.vy) { wk.vy = 3.6; TA.sfx.step(deck); }
    if (wk.vy || wk.y > g + .7) { wk.vy = Math.max(-22, wk.vy - 10.5 * dt); wk.y += wk.vy * dt; if (wk.y <= g) { if (wk.vy < -7) { shake = .06; TA.sfx.clank(.7); } wk.y = g; wk.vy = 0; TA.sfx.step(deck); } } else wk.y += (g - wk.y) * (1 - Math.exp(-dt * 16));
    const v = Math.hypot(wk.sx, wk.sy), b0 = wk.bob; if (v > .4 && !wk.vy) { wk.bob += dt * Math.min(v, 7) * 1.9; if (Math.floor(wk.bob / Math.PI) !== Math.floor(b0 / Math.PI)) TA.sfx.step(deck); } wk.v = v; wk.eye += ((crouch ? .95 : 1.66) - wk.eye) * (1 - Math.exp(-dt * 10));
    camera.position.set(wk.x, wk.y + wk.eye + (REDUCED ? 0 : Math.abs(Math.sin(wk.bob)) * .035 * Math.min(1, v / 3)), wk.z);
  }
  camera.rotation.set(wk.pitch, wk.yaw, 0, 'YXZ');
}
const turnLook = (dx, dy, k) => { wk.yaw -= dx * k * sens; wk.pitch = clamp(wk.pitch - dy * k * sens * (set.inv ? -1 : 1), -1.45, 1.45); };

/* ---------- Kemer, yevmiye, yükseltme ve yetenek ---------- */
const TL = TA.TOOLS, UPS = [
  { id: 'kemer', n: 'Kemer', c: [60, 160, 320, 500], d: l => `${2 + l} alet taşır`, x: 'Bir alet yeri daha' },
  { id: 'kese', n: 'Cıvata kesesi', c: [50, 200], d: l => `${[16, 32, 60][l]} cıvata alır`, x: 'Daha büyük kese' },
  { id: 'tank', n: 'Hava tüpü', c: [70, 220], d: l => `${[20, 40, 80][l]} cıvatalık hava`, x: 'Daha büyük tüp' },
  { id: 'circir', n: 'Cırcırlı anahtar', c: [50, 160], d: l => `Cıvata başına ${[1.9, 1.4, 1][l].toFixed(1)} sn`, x: 'Uzun kol, daha hızlı' },
  { id: 'guc', n: 'Havalı anahtar', c: [110, 260, 480], d: l => l > 2 ? 'Doğru torkta kendi durur' : `Cıvata başına ${[.85, .65, .48][l].toFixed(2)} sn`, x: l => l === 2 ? 'Tork sınırlayıcı: kendi durur' : 'Daha güçlü motor' },
  { id: 'vinc', n: 'Vinç motoru', c: [90, 280], d: l => ['Standart hız', '%35 daha hızlı', '%70 daha hızlı'][l], x: 'Yük daha hızlı gelir' },
  { id: 'cekic', n: 'Perçin çekici', c: [90], d: l => l ? 'Geniş vuruş aralığı' : 'Standart ağırlık', x: 'Dengeli baş, daha geniş aralık' },
  { id: 'uc', n: 'Boya tabancası', c: [90, 220], d: l => `${[6, 8, 10][l]} metre iz`, x: 'Daha geniş meme' },
  { id: 'lamba', n: 'Baret lambası', c: [60], d: l => l ? 'L ile aç, kapat' : 'Lamba yok', x: 'Gövdenin içini aydınlatır' }
], SKS = [
  { id: 'el', n: 'Sağlam el', d: 'Yeşil tork aralığı her seviyede üçte bir genişler' }, { id: 'cevik', n: 'Çevik', d: 'Yürüme ve sepet her seviyede %15 hızlanır' }, { id: 'tutum', n: 'Tutumlu', d: 'Cıvata ve havanın her seviyede %20 harcanmama ihtimali' }, { id: 'vinc', n: 'Vinç ustası', d: 'Yük kumandaya daha çabuk uyar, çarpma cezası azalır' }, { id: 'usta', n: 'Ustabaşı', d: 'Sen parça bitirince ekip her seviyede bir parça daha takar' }
];
const freshEco = () => ({ m: 0, x: 0, sp: 0, up: Object.fromEntries(UPS.map(u => [u.id, 0])), sk: Object.fromEntries(SKS.map(s => [s.id, 0])), own: TL.filter(t => !t.cost).map(t => t.id), belt: [], b: 16, a: 20 });
function cleanEco(o) { const e = freshEco(); if (!o || typeof o !== 'object') return e; const n = (v, a, b) => clamp(Math.floor(+v || 0), a, b); e.m = n(o.m, 0, 1e6); e.x = n(o.x, 0, 1e6); e.sp = n(o.sp, 0, 99); for (const u of UPS) e.up[u.id] = n(o.up?.[u.id], 0, u.c.length); for (const s of SKS) e.sk[s.id] = n(o.sk?.[s.id], 0, 3); const ok = L => Array.isArray(L) ? [...new Set(L)].filter(i => TL[i]?.id === i) : []; e.own = [...new Set([...e.own, ...ok(o.own)])]; e.belt = ok(o.belt).filter(i => e.own.includes(i)).slice(0, 2 + e.up.kemer); e.b = n(o.b, 0, 200); e.a = n(o.a, 0, 200); return e; }
let eco = freshEco(); G.tool = null; const has = id => eco.belt.includes(id), cap = () => 2 + eco.up.kemer, boltMax = () => [16, 32, 60][eco.up.kese] + (has('kese') ? 20 : 0), airMax = () => [20, 40, 80][eco.up.tank] + (has('tup') ? 25 : 0);
const isWrench = t => t === 'anahtar' || t === 'havali', myWrench = () => has('havali') && eco.a > 0 ? 'havali' : has('anahtar') ? 'anahtar' : has('havali') ? 'havali' : null;
const lvlOf = x => { let l = 1; while (x >= 40 * l) { x -= 40 * l; l++; } return [l, x, 40 * l]; };
function earn(n, why) { if (!n) return; const l0 = lvlOf(eco.x)[0]; eco.m = Math.max(0, eco.m + n); if (n > 0) eco.x += n; const l1 = lvlOf(eco.x)[0]; if (l1 > l0) { eco.sp += l1 - l0; later(.6, () => { toast(`Ustalık ${l1}. Yeni yetenek seçebilirsin` + (touch ? ', kemere dokun' : ', K tuşuna bas'), 'ok'); TA.sfx.chime(); }); } if (why) fx(`${n > 0 ? '+' : '-'}${Math.abs(n)} şilin`, n > 0 ? '#ffe08a' : '#ffb3a8'); beltUi(); }
function drawTool(id) { const t = TL[id]; if (!t || !has(id)) return; if (!t.hand) { toast(t.n + ': ' + t.d); return; } if (G.held) return toast('Önce elindeki parçayı bırak'); G.tool = G.tool === id ? null : id; vmUp = 1; trigger = false; TA.sfx.pick(); beltUi(); ui(); }
const cycleTool = () => { const L = [null, ...eco.belt.filter(i => TL[i].hand)], i = (L.indexOf(G.tool) + 1) % L.length; if (L.length > 1) { if (L[i]) drawTool(L[i]); else drawTool(G.tool); } };
let beltV = null, beltK = '';
function beltUi() {
  const el = $('belt'); if (!el) return; const show = ['build', 'rivet', 'paint', 'wait', 'wire'].includes(G.mode) && !G.noui; el.hidden = !show; const n = cap(), [lv, x, nx] = lvlOf(eco.x); let h = `<div class="sl">`; for (let i = 0; i < n; i++) { const id = eco.belt[i]; h += id ? `<button type="button" data-tool="${id}" aria-pressed="${G.tool === id}" title="${TL[id].n}" aria-label="${TL[id].n}">${TA.toolIcon(id)}${touch ? '' : `<b>${i + 1}</b>`}</button>` : `<i>${touch ? '' : `<b>${i + 1}</b>`}</i>`; } h += `</div><button type="button" class="ct" data-shop="1" aria-label="Atölye"><span class="${eco.b ? '' : 'z'}">Cıvata <b>${eco.b}</b></span><span class="${eco.a || !has('havali') ? '' : 'z'}">Hava <b>${eco.a}</b></span><span>Şilin <b>${eco.m}</b></span><span class="lv${eco.sp ? ' n' : ''}">Ustalık <b>${lv}</b><u style="width:${Math.round(x / nx * 100)}%"></u></span></button>`;
  if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } if (hall && TA.Station) for (const it of TA.Station.items) it.o.visible = !has(it.t.id);
  const k = eco.belt.join() + G.tool + n; if (k !== beltK && hands.L) { beltK = k; if (beltV) camera.remove(beltV); beltV = new T.Group(); const b = TA.beltMesh(eco.belt, G.tool, n); b.rotation.y = Math.PI; beltV.add(b); { const pb = new TA.PB(), M = TA.M, sh = TA.std({ color: 0x27405e, roughness: .95 }); pb.ball(1, sh, 0, .02, 0, V(.17, .1, .125)); const bd = pb.build(); beltV.add(bd); beltV.legs = [-1, 1].map(s => { const q = new TA.PB(); q.cyl(.085, .06, .74, sh, 0, -.4, 0, null, 16); q.box(.1, .09, .27, M.dark, 0, -.86, -.06); q.ball(1, M.dark, 0, -.83, -.17, V(.05, .05, .07)); const l = q.build(); l.position.set(s * .095, 0, 0); beltV.add(l); return l; }); } onTop(beltV); camera.add(beltV); }
}
$('belt').onclick = e => { const b = e.target.closest('button'); if (!b) return; b.dataset.tool ? drawTool(b.dataset.tool) : shop(); cv.focus({ preventScroll: true }); };
const nearBench = () => Math.hypot(wk.x - 34.5, wk.z - 83) < 13 && wk.y < 6;
function useStation(t) {
  if (t.type === 'bench') return shop(); if (t.type === 'supply') { const b = boltMax() - eco.b, a = airMax() - eco.a; if (b <= 0 && a <= 0) return toast('Kesen ve tüpün zaten dolu'); eco.b = Math.max(eco.b, boltMax()); eco.a = Math.max(eco.a, airMax()); TA.sfx.refill(); toast(`Kese doldu: ${eco.b} cıvata, ${eco.a} hava`, 'ok'); beltUi(); return save(); }
  const id = t.t.id; if (has(id)) { eco.belt.splice(eco.belt.indexOf(id), 1); if (G.tool === id) G.tool = null; eco.b = Math.min(eco.b, boltMax()); eco.a = Math.min(eco.a, airMax()); TA.sfx.drop(); beltUi(); ui(); return save(); }
  if (eco.belt.length >= cap()) { TA.sfx.bad(); return toast(`Kemerin dolu. Bir aleti yerine as ya da tezgâhta kemeri büyüt`, 'bad'); }
  if (!eco.own.includes(id)) { if (eco.m < t.t.cost) { TA.sfx.bad(); return toast(`${t.t.n} ${t.t.cost} şilin. ${t.t.cost - eco.m} şilin eksiğin var`, 'bad'); } eco.m -= t.t.cost; eco.own.push(id); TA.sfx.coin(); } else TA.sfx.pick();
  eco.belt.push(id); if (id === 'havali') eco.a = Math.max(eco.a, 20); toast(t.t.n + ' kemerinde' + (t.t.hand && !touch ? `, ${eco.belt.length} ile eline al` : ''), 'ok'); beltUi(); ui(); save();
}
function findStation() { const S = TA.Station, c = camera.position; if (!S || G.held) return null; let b = null, ba = .11; if (Math.hypot(c.x - 36.6, c.z - 81.5) < 5) for (const it of S.items) { const d = it.pos.distanceTo(c), a = angTo(it.pos); if (d < 4 && a < ba) { ba = a; b = { type: 'tool', t: it.t }; } } if (b) return b; if (S.bench.distanceTo(c) < 4.4 && angTo(S.bench) < .4) return { type: 'bench' }; for (const q of S.supplies) if (q.distanceTo(c) < 4.2 && angTo(q) < .4) return { type: 'supply' }; return null; }
const stationText = (s, E) => s.type === 'bench' ? E + 'Tezgâh: alet yükselt, yetenek seç' : s.type === 'supply' ? E + `Kese ve tüpü doldur (${eco.b}/${boltMax()}, ${eco.a}/${airMax()})` : has(s.t.id) ? E + s.t.n + ' yerine as' : eco.own.includes(s.t.id) ? E + s.t.n + ', kemere tak' : E + `${s.t.n}, ${s.t.cost} şilin`;
let shopTab = 0;
function shop() {
  const near = nearBench(), [lv, x, nx] = lvlOf(eco.x), card = (n, l, m, d, b) => `<li><div><b>${n}</b><span class="pp" aria-label="Seviye ${l} / ${m}">${Array.from({ length: m }, (_, i) => `<i class="${i < l ? 'd' : ''}"></i>`).join('')}</span><p>${d}</p></div>${b}</li>`;
  const up = UPS.map(u => { const l = eco.up[u.id], max = l >= u.c.length, c = u.c[l]; return card(u.n, l, u.c.length, u.d(l) + (max ? '' : `. Sonraki: ${typeof u.x === 'function' ? u.x(l) : u.x}`), max ? '<em>Tamam</em>' : `<button type="button" class="btn${eco.m >= c && near ? '' : ' alt'}" data-up="${u.id}" ${eco.m >= c && near ? '' : 'disabled'}>${c} şilin</button>`); }).join('');
  const sk = SKS.map(s => { const l = eco.sk[s.id]; return card(s.n, l, 3, s.d, l > 2 ? '<em>Tamam</em>' : `<button type="button" class="btn${eco.sp ? '' : ' alt'}" data-sk="${s.id}" ${eco.sp ? '' : 'disabled'}>Öğren</button>`); }).join('');
  dialog(`<h2>Atölye</h2><p><b>${eco.m} şilin</b>. Ustalık ${lv}, sonrakine ${nx - x} puan. ${eco.sp ? `<b>${eco.sp} yetenek hakkın var.</b>` : ''}</p><div class="seg s2" role="group" id="shT"><button type="button" data-t="0" aria-pressed="${!shopTab}"><b>Alet yükselt</b></button><button type="button" data-t="1" aria-pressed="${!!shopTab}"><b>Yetenekler${eco.sp ? ` (${eco.sp})` : ''}</b></button></div>${!shopTab && !near ? '<p class="sm">Yükseltmek için girişteki tezgâha git.</p>' : ''}<ul class="shop">${shopTab ? sk : up}</ul>`, [['Kapat', null]], () => closeDlg());
  $('dlgB').querySelector('.shop').onclick = e => { const b = e.target.closest('button'); if (!b) return; const y = $('dlgB').scrollTop; if (b.dataset.up) { const u = UPS.find(u => u.id === b.dataset.up), c = u.c[eco.up[u.id]]; if (!near || eco.m < c) return; eco.m -= c; eco.up[u.id]++; TA.sfx.coin(); if (u.id === 'lamba') lamp(true); } else { if (!eco.sp) return; eco.sp--; eco.sk[b.dataset.sk]++; TA.sfx.chime(); } beltUi(); save(); shop(); $('dlgB').scrollTop = y; };
  $('shT').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { shopTab = +b.dataset.t; shop(); } };
}
let lampL = null, lampOn = false; const lamp = v => { lampOn = eco.up.lamba > 0 && v; if (lampL) lampL.intensity = lampOn ? 12 : 0; };
const needTool = () => G.mode === 'rivet' ? 'cekic' : G.mode === 'paint' ? 'boya' : null;
/* Alet eksikse nereye gidileceği */
function errand() { const n = needTool(), W = TA.Station; if (!W) return null; if (n && !has(n)) return { p: W.wall, n: 'alet duvarı' }; if (G.mode === 'build' && !G.held && !G.hook?.ctl) { if (!has('anahtar') && !has('havali')) return { p: W.wall, n: 'alet duvarı' }; if (eco.b < 1 && bolts.some(b => !bolted(b.p, b.i))) { const c = camera.position, q = W.supplies.reduce((a, b) => a.distanceTo(c) < b.distanceTo(c) ? a : b); return { p: q, n: 'cıvata sandığı' }; } } return null; }

/* ---------- Eller ve aletler ---------- */
const vm = new T.Group(); camera.add(vm); let hands = {}, vmPart = null, kick = 0, swayX = 0, swayY = 0, vmUp = 1;
const onTop = o => { o.traverse(k => { k.layers.set(1); k.castShadow = false; k.frustumCulled = false; }); return o; };
function buildHands() {
  const glove = TA.std({ color: 0x7d4d22, roughness: .85, envMapIntensity: .6 }), sleeve = TA.std({ color: 0x17304a, roughness: .9 }), cuff = TA.std({ color: 0x4c3017, roughness: .85 });
  const hand = s => { const pb = new TA.PB(); pb.rod(V(s * .07, -.17, .34), V(s * .012, -.03, .09), .058, sleeve, 12, .047); pb.rod(V(s * .02, -.045, .115), V(0, -.012, .045), .046, cuff, 12, .043); pb.ball(1, glove, 0, 0, 0, V(.043, .026, .055)); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .021; pb.rod(V(x, .002, -.038), V(x * .95, .012, -.078), .0118, glove, 8); pb.ball(.0122, glove, x * .95, .012, -.078); pb.rod(V(x * .95, .012, -.078), V(x * .9, .04, -.088), .0112, glove, 8); pb.ball(.0116, glove, x * .9, .04, -.088); } pb.rod(V(-s * .035, .002, -.005), V(-s * .058, .03, -.03), .013, glove, 8); pb.ball(.0134, glove, -s * .058, .03, -.03); const g = onTop(pb.build()); vm.add(g); return g; };
  const tool = f => { const pb = new TA.PB(); f(pb); const g = onTop(pb.build()); g.visible = false; vm.add(g); return g; }, E = (x, y, z) => new T.Euler(x, y, z);
  hands = { L: hand(-1), R: hand(1),
    hammer: tool(pb => { pb.rod(V(0, -.1, .02), V(0, .26, -.03), .013, M.wood, 10); pb.box(.05, .055, .13, M.dark, 0, .27, -.035); pb.cyl(.03, .034, .035, M.steel, 0, .27, -.115, E(HALF, 0, 0), 14); pb.box(.03, .03, .05, M.steel, 0, .27, .05); }),
    cut: tool(pb => { for (const s of [-1, 1]) { pb.add(new T.TorusGeometry(.026, .007, 8, 18), M.red, { p: V(s * .028, 0, 0), r: E(-HALF, 0, 0) }); pb.rod(V(s * .02, 0, -.025), V(-s * .012, 0, -.2), .008, M.steel, 6, .003); } pb.cyl(.008, .008, .016, M.brass, 0, 0, -.095, null, 10); }),
    gun: tool(pb => { pb.box(.035, .11, .045, M.dark, 0, -.02, .03, E(.25, 0, 0)); pb.cyl(.021, .024, .17, M.steel, 0, .05, -.03, E(HALF, 0, 0), 14); pb.cyl(.012, .02, .035, M.brass, 0, .05, -.13, E(HALF, 0, 0), 14); pb.box(.01, .05, .012, M.brass, 0, .0, -.015, E(-.2, 0, 0)); }) };
  hands.wrench = tool(pb => { pb.cyl(.036, .04, .15, M.dark, 0, .055, .01, E(HALF, 0, 0), 22); pb.cyl(.041, .041, .05, hall.mats.yellow, 0, .055, .055, E(HALF, 0, 0), 22); pb.cyl(.026, .034, .05, M.steel, 0, .055, -.09, E(HALF, 0, 0), 20); pb.box(.036, .13, .05, M.dark, 0, -.045, .045, E(.16, 0, 0)); pb.box(.012, .035, .014, M.red, 0, .005, .008); pb.cyl(.013, .013, .3, M.dark, 0, -.24, .1, E(.35, 0, 0), 12); });
  hands.ratchet = onTop(TA.toolMesh('anahtar')); hands.ratchet.visible = false; vm.add(hands.ratchet); lampL = new T.SpotLight(0xfff1d6, 0, 45, .55, .8, .8); lampL.position.set(0, .15, 0); lampL.target.position.set(0, -.2, -5); camera.add(lampL, lampL.target); lampL.layers.enable(1);
  hands.socket = tool(pb => { pb.cyl(.024, .024, .06, M.steel, 0, 0, 0, E(HALF, 0, 0), 6); pb.cyl(.012, .012, .06, M.steel, 0, 0, .045, E(HALF, 0, 0), 12); });
  hands.remote = tool(pb => { pb.box(.17, .045, .1, hall.mats.yellow, 0, 0, 0); pb.box(.15, .008, .085, M.dark, 0, .025, 0); for (const x of [-.045, .045]) { pb.cyl(.014, .018, .014, M.dark, x, .035, .01, null, 16); pb.rod(V(x, .035, .01), V(x + .004, .075, .004), .005, M.steel, 8); pb.ball(.012, M.dark, x + .004, .08, .004); } pb.cyl(.01, .01, .012, M.red, 0, .034, -.025, null, 14); pb.cyl(.004, .003, .1, M.dark, .07, .06, -.04, null, 8); });
  hands.cupMat = new T.MeshStandardMaterial({ color: 0x8e2420, roughness: .35 }); const c = new T.Mesh(new T.CylinderGeometry(.04, .032, .085, 18), hands.cupMat); c.position.set(0, .115, -.02); hands.gun.add(onTop(c));
}
let vmS = 1;
function vmFit() { if (!vmPart || !G.held) return; const p = G.held.list[0], sz = p.size.clone().multiplyScalar(S), hw = .95 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect, big = Math.max(sz.x, sz.z, sz.y * 1.35), want = Math.min(1.0, hw * 1.5); vmS = Math.min(1, want / big); vmPart.scale.setScalar(vmS * S); vmPart.userData.h = sz.y * vmS; vmPart.userData.w = Math.min(.3, Math.max(sz.x, sz.z) * vmS / 2 + .02, hw * .72); }
function showHeld() {
  if (vmPart) { vm.remove(vmPart); vmPart = null; } if (!G.held) return; const p = G.held.list[0], g = new T.Group();
  p.inner.children.forEach(m => g.add(m.isMesh ? new T.Mesh(m.geometry, m.material) : new T.LineSegments(m.geometry, m.material)));
  vmPart = onTop(g); vm.add(g); vmUp = 1; vmFit();
}
const XAX = V(1, 0, 0), tq = new T.Quaternion(), ty = V(0, 1, 0), tq2 = new T.Quaternion();
function updateVm(dt) {
  const k = 1 - Math.exp(-dt * 10), bobA = REDUCED ? 0 : Math.min(1, (wk.v || 0) / 3), bx = Math.sin(wk.bob) * .012 * bobA, by = -Math.abs(Math.cos(wk.bob)) * .012 * bobA; swayX *= 1 - k; swayY *= 1 - k; vmUp *= 1 - k * .8; kick *= Math.exp(-dt * 11);
  vm.position.set(bx + clamp(swayX, -.05, .05), by + clamp(swayY, -.04, .04) - vmUp * .5, 0); const { L, R, hammer, gun, cut } = hands, nar = clamp(camera.aspect * 1.15, .5, 1);
  const use = G.held || G.hook?.ctl || G.mode === 'open' ? null : G.tool; hands.wrench.visible = hands.socket.visible = hands.remote.visible = hands.ratchet.visible = false; hands.useWrench = use === 'havali'; hammer.visible = use === 'cekic'; gun.visible = use === 'boya'; cut.visible = G.mode === 'open';
  if (beltV) { const v = wk.pitch < -.5 && !G.held && !use && FPS(); beltV.visible = v; if (v) { beltV.rotation.x = -wk.pitch; beltV.position.set(0, -.66 * Math.cos(wk.pitch), .66 * Math.sin(-wk.pitch) * -1); const s = wk.fly ? 0 : Math.sin(wk.bob || 0) * Math.min(.5, Math.hypot(wk.sx || 0, wk.sy || 0) * .08); beltV.legs[0].rotation.x = s; beltV.legs[1].rotation.x = -s; } }
  if (G.held && vmPart) { const u = vmPart.userData, cy = -.15 - u.h / 2 * .8, h = G.held; const it = h.list[0], sl = G.target?.type === 'slot' && G.target.g.p; tq2.setFromAxisAngle(ty, it.rot * HALF); if (it.sym === 4) { if (sl) tq2.copy(sl.q); else tq2.multiply(it.q); } if (!h.q) h.q = tq2.clone(); h.q.slerp(tq2, 1 - Math.exp(-dt * 13)); vmPart.position.set(0, Math.max(cy, -.52), -.95); vmPart.quaternion.copy(tq.copy(camera.quaternion).invert().multiply(h.q));
    const hy = Math.max(cy, -.52) - u.h * .22 - .03; L.visible = R.visible = true; L.position.set(-u.w, hy, -.86); R.position.set(u.w, hy, -.86); L.rotation.set(.25, -.25, -.5); R.rotation.set(.25, .25, .5); }
  else if (use === 'anahtar') { const wr = hands.wk_ = lerp(hands.wk_ || 0, wrenching ? 1 : 0, 1 - Math.exp(-dt * 12)), sw = wr * Math.sin(clock * 15) * .16, x = lerp(.17 * nar, .125, wr) + sw * .12, y = lerp(-.17, -.125, wr) - sw * .08, z = lerp(-.42, -.37, wr), yw = lerp(.3, .75, wr) + sw * .5, px = lerp(.12, .44, wr); L.visible = false; R.visible = hands.ratchet.visible = true; hands.ratchet.position.set(x, y + .02, z); hands.ratchet.rotation.set(px, yw, -.1, 'YXZ'); R.position.set(x + .012, y - .02, z + .05); R.rotation.set(.6, .25, .85); }
  else if (G.hook && !use && G.hook.phase !== 'set' && G.mode === 'build') { const r = hands.remote, on = G.hook.ctl ? 1 : 0; r.visible = true; hands.up = (hands.up || 0) + (on - (hands.up || 0)) * k; r.position.set(0, -.36 + hands.up * .1, -.5); r.rotation.set(.45, 0, 0); L.visible = R.visible = true; L.position.set(-.105, -.375 + hands.up * .1, -.475); R.position.set(.105, -.375 + hands.up * .1, -.475); L.rotation.set(.5, -.3, -1.0); R.rotation.set(.5, .3, 1.0); }
  else if (hands.useWrench) { const j = wrenching ? (Math.random() - .5) * .006 : 0, x = .17 * nar, y = -.17, z = -.44; L.visible = R.visible = true; hands.wrench.visible = hands.socket.visible = true; hands.wrench.position.set(x + j, y + j, z); hands.wrench.rotation.set(.06, .24, 0); hands.socket.position.set(x + j - .028, y + .05 + j, z - .135); hands.socket.rotation.set(.06, .24, clock * (wrenching ? 40 : 0)); R.position.set(x + .012, y - .055, z + .055); R.rotation.set(.75, .2, .9); L.position.set(x - .075, y - .005, z - .02); L.rotation.set(.3, -.5, -1.25); }
  else if (hammer.visible || gun.visible || cut.visible) { L.visible = false; R.visible = true; const x = .25 * nar, y = -.23, z = -.52, tool = hammer.visible ? hammer : gun.visible ? gun : cut; tool.position.set(x, y + (cut.visible ? .075 : .035), z - .055); tool.rotation.set(hammer.visible ? -.25 - kick * 1.25 : gun.visible ? .04 + (sprayOn() ? Math.random() * .02 : 0) : .1, hammer.visible ? .3 : .16, hammer.visible ? .12 : 0); tool.position.z -= kick * .16; R.position.set(x + .008, y, z + .01 - kick * .16); R.rotation.set(.35 - kick * .7, .15, .7); }
  else { L.visible = R.visible = wk.fly; L.position.set(-.3 * nar, -.47, -.62); R.position.set(.3 * nar, -.47, -.62); L.rotation.set(.15, -.2, -.2); R.rotation.set(.15, .2, .2); }
}

/* ---------- Nişan ve hedef ---------- */
const ray = new T.Raycaster(), ndc = new T.Vector2(), aimAt = { x: 0, y: 0, tap: null }, tmp = V(0, 0, 0), dir = V(0, 0, 0);
function aimRay() { const a = aimAt.tap || (locked || touch ? { x: W / 2, y: Hh / 2 } : aimAt); ndc.set(a.x / W * 2 - 1, 1 - a.y / Hh * 2); ray.setFromCamera(ndc, camera); return ray; }
const project = v => { tmp.copy(v).project(camera); return [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * Hh, tmp.z]; };
const angTo = p => { dir.copy(p).sub(camera.position).normalize(); return Math.acos(clamp(dir.dot(ray.ray.direction), -1, 1)); };
const rotOk = (slot, rot = G.held.list[0].rot) => ((rot - slot.base) % (4 / slot.sym) + 4) % (4 / slot.sym) === 0;
function findPart() {
  let best = null, bd = 1e9; const q = new T.Box3(); for (const p of parts) { if (!p.onFloor || p.taken || !p.obj.visible) continue; const d0 = p.fbox.distanceToPoint(camera.position); if (d0 > (p.hand ? 3.6 : GRAB)) continue; q.copy(p.fbox).expandByScalar(p.hand ? .15 : .25); const h = ray.ray.intersectBox(q, tmp); let d = h ? h.distanceTo(camera.position) : 1e9; if (q.containsPoint(camera.position)) d = .5; if (h || d < 1) { ray.far = 60; const m = ray.intersectObject(p.obj, true)[0]; d = m ? m.distance : d + 14; ray.far = Infinity; } else { const a = angTo(p.floor); if (a < .1) d = 30 + a * 60; } if (d < bd) { bd = d; best = p; } } return best;
}
function findSlot() {
  let best = null, bs = 1e9; const L = G.held.list; for (const g of ghosts) { if (!g.p.hand) continue; const hit = ray.ray.intersectBox(g.box, tmp), dh = hit ? tmp.distanceTo(camera.position) : g.c.distanceTo(camera.position), a = angTo(g.c), i = L.findIndex(p => p.kind === g.p.kind), same = i >= 0; if (!hit && a > (same ? .24 : .07)) continue; const s = (hit ? 0 : a) + .3 * a + dh * .02 - (same ? .36 : 0) - (i === 0 ? .03 : 0); if (s < bs) { bs = s; best = { g, i, same }; } }
  return best && { ...best, far: best.g.box.distanceToPoint(camera.position) > REACH };
}

/* ---------- Cıvatalar ve havalı anahtar ---------- */
let bolts = [], boltM = null, wrenching = false, wrenchT = 0; const bm4 = new T.Matrix4(), bq = new T.Quaternion(), bq2 = new T.Quaternion(), ZAX = V(0, 0, 1), LOOSE = new T.Color(0xd9a63a), TIGHT = new T.Color(0x6a7073);
const bs = new T.Vector3();
function makeBoltMesh() { const pb = new TA.PB(), E = (x, y, z) => new T.Euler(x, y, z); const mt = TA.std({ color: 0xffffff, roughness: .38, metalness: .75 }); pb.cyl(.12, .12, .025, mt, 0, 0, .012, E(HALF, 0, 0), 20); pb.cyl(.078, .078, .07, mt, 0, 0, .06, E(HALF, 0, 0), 6); pb.cyl(.05, .062, .012, mt, 0, 0, .1, E(HALF, 0, 0), 14); pb.cyl(.036, .036, .26, mt, 0, 0, -.12, E(HALF, 0, 0), 10); const g = pb.build().children[0].geometry; boltM = new T.InstancedMesh(g, mt, 900); boltM.count = 0; boltM.frustumCulled = false; boltM.receiveShadow = true; scene.add(boltM); }
function drawBolt(k) { const b = bolts[k], t = bolted(b.p, b.i), pr = t ? 1 : Math.min(1, b.k); bq.setFromUnitVectors(ZAX, b.n).multiply(bq2.setFromAxisAngle(ZAX, Math.min(1, pr) * 26)); boltM.setMatrixAt(k, bm4.compose(tmp.copy(b.pos).addScaledVector(b.n, .17 * (1 - pr)), bq, bs.setScalar(b.p.hand ? .4 : Math.max(b.p.size.x, b.p.size.y, b.p.size.z) < 7 ? .6 : 1))); boltM.setColorAt(k, t ? TIGHT : LOOSE); }
function rebuildBolts() { const old = new Map(bolts.map(b => [b.p.id + ':' + b.i, b])); bolts = []; if (G.mode === 'build') for (const p of parts) if (p.stage === G.stage && seated(p)) p.bolts.forEach((b, i) => { if (bolts.length < 900) bolts.push(old.get(p.id + ':' + i) || { p, i, pos: w2(b.p), n: b.n, k: 0 }); }); boltM.count = bolts.length; bolts.forEach((b, k) => drawBolt(k)); boltM.instanceMatrix.needsUpdate = true; if (boltM.instanceColor) boltM.instanceColor.needsUpdate = true; }
function findBolt() { let best = -1, ba = .13; for (let k = 0; k < bolts.length; k++) { const b = bolts[k]; if (bolted(b.p, b.i)) continue; const d = b.pos.distanceTo(camera.position); if (d > (b.p.id.startsWith('ana-') ? 7 : WRENCH)) continue; if (dir.copy(camera.position).sub(b.pos).dot(b.n) < -.2) continue; const a = angTo(b.pos) * Math.min(1, d / 1.6); if (a < ba) { ba = a; best = k; } } return best; }
/* Tork: basılı tut, ibre yeşile gelince bırak. Erken bırakırsan kaldığı yerden sürer, geç kalırsan diş sıyırır */
const torque = () => { const air = G.tool === 'havali', T0 = air ? [.85, .65, .48, .48][eco.up.guc] : [1.9, 1.4, 1][eco.up.circir]; return { air, T: T0, z: (air ? .34 : .6) * (1 + eco.sk.el / 3) / T0, o: .24 / T0 }; };
function gauge(b) { const el = $('tork'); if (!b) { el.hidden = true; return; } const q = torque(), F = 1 + q.z + q.o, d = v => (v / F * 300).toFixed(1) + 'deg', ok = b.k >= 1 && b.k <= 1 + q.z; el.hidden = false; el.style.background = `conic-gradient(from 210deg,${ok ? '#6df0a6' : b.k > 1 + q.z ? '#ff6a5a' : '#fff'} 0 ${d(Math.min(b.k, F))},rgba(8,28,23,.72) ${d(Math.min(b.k, F))} ${d(1)},#1fa862 ${d(1)} ${d(1 + q.z)},#a3271c ${d(1 + q.z)} 300deg,transparent 300deg)`; }
function spendBolt(air) { if (Math.random() >= eco.sk.tutum * .2) eco.b = Math.max(0, eco.b - 1); if (air && Math.random() >= eco.sk.tutum * .2) eco.a = Math.max(0, eco.a - 1); beltUi(); }
let wB = null;
function stopWrench() { if (!wrenching) return; wrenching = false; TA.sfx.loop('wrench', false); const b = wB; wB = null; if (!b || bolted(b.p, b.i)) return; const q = torque(); if (b.k >= 1 && b.k <= 1 + q.z) fixBolt(b, q); else if (b.k < 1) b.k = Math.min(b.k, .9); }
function fixBolt(b, q) { const per = Math.abs(b.k - 1 - q.z / 2) < q.z * .24, k = bolts.indexOf(b); b.k = 1; setBit(b.p.off + 1 + b.i); G.my[1]++; spendBolt(q.air); if (k >= 0) { drawBolt(k); boltM.instanceMatrix.needsUpdate = boltM.instanceColor.needsUpdate = true; } TA.sfx.lock(); if (per) { fx('Tam tork', '#9dffc6'); earn(2); } else if (G.pace < 2 || b.i % 2) earn(1); if (done(b.p)) partDone(b.p); else ui(); G.target = null; trigger = false; save(); }
function updateWrench(dt) {
  const t = G.target, b = t?.type === 'bolt' ? bolts[t.k] : null, can = b && isWrench(G.tool) && eco.b > 0 && (G.tool !== 'havali' || eco.a > 0), on = trigger && can && !busy(); if (wrenching && (!on || b !== wB)) stopWrench(); gauge(can && (b.k > 0 || on) ? b : null); if (!on || bolted(b.p, b.i)) return; const q = torque();
  if (!wrenching) { wrenching = true; wB = b; if (q.air) TA.sfx.loop('wrench', true); } b.k += dt / q.T; if (q.air) { if (!REDUCED) { wk.pitch += R(.0012); wk.yaw += R(.0012); } if (Math.random() < dt * 9) spark.emit(b.pos.clone().addScaledVector(b.n, .08), b.n.clone().multiplyScalar(.6).add(V(R(1), R(1), R(1))), { life: .25, size: .02, g: 6, c: [1, .7, .35] }); } else if ((wrenchT += dt) > .16) { wrenchT = 0; TA.sfx.ratchet(); }
  if (q.air && eco.up.guc > 2 && b.k >= 1 + q.z * .5) { wrenching = false; wB = null; TA.sfx.loop('wrench', false); return fixBolt(b, q); }
  if (b.k > 1 + q.z) { wrenching = false; wB = null; trigger = false; b.k = 0; TA.sfx.loop('wrench', false); TA.sfx.strip(); spendBolt(q.air); G.mist += .25; fx('Diş sıyırdı', '#ffb3a8'); toast('Fazla sıktın. Yeşilde bırak', 'bad'); if (!REDUCED) shake = .02; }
  drawBolt(bolts.indexOf(b)); boltM.instanceMatrix.needsUpdate = true;
}
function partDone(p, quiet) { G.placed.add(p.id); if (!quiet) { earn(Math.max(2, Math.round((6 + p.size.length() / 4) * [1, .7, .4][G.pace])), 1); TA.sfx.chime(); assist(); } if (p.spinC) p.spin = 0; refreshGhosts(); deliver(); updateSolids(); if (parts.filter(q => !q.baked && done(q) && !q.moving).length > 26) bake(); ui(); after1(); }

/* ---------- Vinç: bağla, taşı, hizala, indir ---------- */
const nearestSlot = (kind, pos) => { let b = null, bd = 1e9; for (const g of ghosts) if (g.p.kind === kind) { const d = g.c.distanceTo(pos); if (d < bd) { bd = d; b = g; } } return b; };
const Sol = TA.Solid, syncSolid = () => Sol.sync(parts, seated);
const slotAp = g => { if (!g.ap || g.apN !== Sol.on.size) { syncSolid(); g.ap = Sol.approach(g.p); g.apN = Sol.on.size; } return g.ap; };
const hitN = (p, v, q, lim, fine) => Sol.hits(p, v.x, v.y - SHIP_Y, v.z, q, lim, fine);
function rig(p) {
  if (G.hook) { TA.sfx.bad(); return toast(G.hook.phase === 'set' ? `Vinç hâlâ ${G.hook.p.name} tutuyor. ${Math.max(1, G.hook.need - tight(G.hook.p))} cıvata daha sık` : 'Vincin dolu. Önce asılı yükü yerine indir', 'bad'); } const g = nearestSlot(p.kind, w2(p.home)); if (!g) return toast('Bu parçanın yuvası henüz açılmadı');
  lift(p, true); updateSolids(); syncSolid(); const ap = slotAp(g), d = V(...ap.d), q = yaw(p.frot * HALF), side = V(-d.z, 0, d.x); if (side.lengthSq() < .1) side.set(1, 0, 0); side.normalize(); const b = g.c.clone().addScaledVector(d, ap.D), s = Math.random() < .5 ? -1 : 1, j = b.clone().addScaledVector(side, s * (1 + Math.random())); if (d.y > .99) j.z += (Math.random() < .5 ? -1 : 1) * (.8 + Math.random() * .7); { let ok = true; for (let i = 1; ok && i <= 6; i++) ok = hitN(p, tmp.lerpVectors(b, j, i / 6), q, 3, true) < 3; if (ok) b.copy(j); } b.y = Math.max(b.y, p.size.y / 2 + .4);
  let top = Math.max(p.floor.y + 5, b.y + 2); for (; top < 71 - p.size.y / 2; top += 2) { let ok = true; const n = Math.ceil(Math.hypot(b.x - p.floor.x, b.z - p.floor.z) / 2.5) + 1; for (let i = 0; ok && i <= n; i++) { const t = i / n; tmp.set(lerp(p.floor.x, b.x, t), top, lerp(p.floor.z, b.z, t)); ok = hitN(p, tmp, q, Sol.tol(p)) <= Sol.tol(p); } if (ok) break; }
  G.hook = { p, phase: 'rig', t: 0, pos: p.floor.clone(), a: p.floor.clone(), b, top: top + .6, yaw: p.frot * HALF, q: yaw(p.frot * HALF), rot: p.frot, vel: V(0, 0, 0), tilt: [0, 0], tv: [0, 0], ctl: false, bump: 0, side: Math.abs(d.y) < .6 }; TA.sfx.pick(); toast(G.hook.side ? 'Sapan bağlandı. Bu parça yuvasına yandan girer' : 'Sapan bağlandı. Bu parça yukarıdan iner', 'ok'); ui();
}
const alignOf = h => { const g = nearestSlot(h.p.kind, h.pos); if (!g) return null; const d = h.pos.clone().sub(g.c), way = rotOk(g.p, h.rot), ok = way && nearQ(h.q, g.p).angleTo(g.p.q) < .14; return { way, g, d, ok, h2: Math.hypot(d.x, d.z), d3: d.length() }; };
const tight = p => p.bolts.length - loose(p);
const slingOf = (p, c, q, h, ks = 1) => { const hh = p.size.y / 2, sx = Math.min(p.size.x * .36, 9), sz = Math.min(p.size.z * .36, 5); return { top: V(c.x + (h?.tilt[0] || 0) * 6, c.y + hh + 4.2 * ks + .3, c.z + (h?.tilt[1] || 0) * 6), pts: [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => V(a * sx, hh * .72, b * sz).applyQuaternion(q).add(c)) }; };
/* Omurga takozları da katı */
const KB = [[-109, 124, 0, 1.7], [-62, 84, 8, .8], [-62, 84, -8, .8]].map(([a, b, z, w]) => new T.Box3(V(a, 0, z - w), V(b, 2.45, z + w))), keelAt = (x, y, z) => { if (y > 2.5 || x < -109 || x > 124) return false; const m = (x + 108.75) % 4.5; return m < 1.5 && (Math.abs(z) < (y < 1.1 ? 1.7 : y < 1.9 ? 1.2 : .85) || x > -62 && x < 84 && Math.abs(Math.abs(z) - 8) < .8); };
TA.keelAt = keelAt;
/* Yük engele değiyor mu: gemi, sahadaki parçalar, başka oyuncuların yükleri, salonun duvarları */
function loadHits(h, v, dbg) {
  const p = h.p, s = p.size; if (Math.abs(v.x) > 158 || v.z < -44 || v.z > 100) return 1e6; let n = hitN(p, v, h.q, 1e9, true); if (n < 3) n = 0;
  if (v.y - s.y / 2 < 14 || mp()) { const b = boxQ(s, v, h.q).expandByScalar(-.25); if (v.y - s.y / 2 < 14) { for (const k of KB) if (b.intersectsBox(k)) n += 400; } if (v.y - s.y / 2 < 14) for (const o of parts) if (o.onFloor && b.intersectsBox(o.fbox)) n += 400; if (mp()) for (const o of TA.Net.peers.values()) if (o.load && !o.load.hand && !o.load.set && parts[o.load.i]) { const r = parts[o.load.i]; if (b.intersectsBox(boxQ(r.size, V(o.load.x, o.load.y, o.load.z), yaw(o.load.yaw)))) n += 400; } } return n;
}
function bumpLoad(h, sp) { if (h.bump > 0 || sp < .5 || h.al && h.al.way && !h.al.ok && h.al.d3 < 1.5) return; h.bump = 1.4; G.mist += .5 / (1 + eco.sk.vinc); earn(-Math.min(eco.m, Math.max(1, 3 - eco.sk.vinc)), 1); TA.sfx.clank(1.1); sparks(h.pos.clone().add(V(0, -h.p.size.y * .3, 0)), 12, .6); if (!REDUCED) shake = .03; h.tv[0] += R(.25); h.tv[1] += R(.25); toast(h.side ? 'Çarptı. Bu parça yandan girer, sarı okları izle' : 'Çarptı. Sarı okların hizasından gir', 'bad'); }
function freeHook(quiet) { const h = G.hook; if (!h) return; h.p.obj.position.copy(h.p.home); h.p.obj.quaternion.copy(h.p.q); G.hook = null; G.sling = null; dirty = true; if (!quiet) { TA.sfx.drop(); toast('Kanca çözüldü, vinç boşta', 'ok'); } ui(); }
function updateHook(dt) {
  const h = G.hook; if (!h) return; const p = h.p, old = h.pos.clone(); h.t += dt; const mk = 1 + eco.up.vinc * .35;
  if (h.phase === 'set') { // yuvada, vinç hâlâ tutuyor: cıvatalar sıkıldıkça sallanması biter
    const n = tight(p); if (n >= h.need || p.baked) return freeHook(); if (!p.moving) { const a = REDUCED ? 0 : .035 * (1 - n / h.need); p.obj.position.set(p.home.x + Math.sin(clock * 1.9) * a, p.home.y + Math.sin(clock * 1.3) * a * .5, p.home.z + Math.cos(clock * 1.6) * a); p.obj.quaternion.copy(p.q); shadowSoon = true; } G.sling = slingOf(p, w2(p.obj.position), p.sym === 4 ? yaw(h.yaw) : p.q, null); return; }
  if (h.phase === 'rig') { if (h.t > 1.1) { h.phase = 'go'; h.t = 0; const d = Math.hypot(h.b.x - h.a.x, h.b.z - h.a.z); h.dur = (3.6 + d / 13 + (Math.abs(h.top - h.a.y) + Math.abs(h.top - h.b.y)) / 16) / mk / (has('telsiz') ? 1.25 : 1); } }
  else if (h.phase === 'go') { const t = Math.min(1, h.t / h.dur), e = smooth(.27, .73, t), u = smooth(0, .29, t), w = smooth(.71, 1, t); h.pos.set(lerp(h.a.x, h.b.x, e), lerp(lerp(h.a.y, h.top, u), h.b.y, w), lerp(h.a.z, h.b.z, e)); if (t >= 1) { h.phase = 'hover'; TA.sfx.click(); ui(); } }
  else { const on = h.ctl && !busy(), f = on ? (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - wk.jz : 0, r = on ? (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + wk.jx : 0, up = on ? (keys.Space ? 1 : 0) - (keys.KeyC ? 1 : 0) + wk.jy : 0, fast = keys.ShiftLeft || keys.ShiftRight ? 2.4 : 1, sn = Math.sin(wk.yaw), cs = Math.cos(wk.yaw), k = 1 - Math.exp(-dt * (2.2 + eco.sk.vinc * 1.4)), sp = 2.4 * fast * (1 + eco.up.vinc * .15);
    h.vel.x += ((-sn * f + cs * r) * sp - h.vel.x) * k; h.vel.z += ((-cs * f - sn * r) * sp - h.vel.z) * k; h.vel.y += (up * 2.1 * fast - h.vel.y) * (1 - Math.exp(-dt * 5)); const A = alignOf(h); h.al = A; h.bump = Math.max(0, h.bump - dt);
    const R0 = A ? slotAp(A.g).r + .3 : 0, inside = A && A.ok && A.d3 < R0, mag = has('lazer') ? 1.7 : 1, mv = h.vel.clone().multiplyScalar(dt);
    if (A && A.ok && A.d3 < mag && !f && !r && !up) mv.addScaledVector(A.d, -(1 - Math.exp(-dt * (1.3 + (mag - A.d3) * 3))));
    const lane = v => { const a = slotAp(A.g), e = v.clone().sub(A.g.c), s = e.x * a.d[0] + e.y * a.d[1] + e.z * a.d[2]; return s > -.1 && s < a.D + .6 && e.addScaledVector(tmp.set(...a.d), -s).length() < .4 + Math.max(0, s) * .05; }; // yuvanın açık giriş yolu
    const free = v => A && A.ok && (v.distanceTo(A.g.c) < R0 || lane(v)) || !(A && !A.ok && v.distanceTo(A.g.c) < 1.2 && v.distanceTo(A.g.c) < A.d3) && loadHits(h, v) <= Math.max(0, here), here = inside ? 0 : loadHits(h, h.pos), n = h.pos.clone().add(mv);
    if (free(n)) h.pos.copy(n); else { const v0 = h.vel.length(); let any = false; for (const a of ['y', 'x', 'z']) { if (Math.abs(mv[a]) < 1e-5) continue; const c = h.pos.clone(); c[a] += mv[a]; if (free(c)) { h.pos.copy(c); any = true; } else { if (Math.abs(h.vel[a]) > .5) bumpLoad(h, Math.abs(h.vel[a])); h.vel[a] *= -.15; } } }
    h.pos.y = clamp(h.pos.y, p.size.y / 2 + .3, 70); if (A && A.ok && h.pos.distanceTo(A.g.c) < .1) return seatHook(A.g.p); TA.sfx.loop('crane', on && (f || r || up) !== 0); }
  let dy = h.rot * HALF - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += clamp(dy, -1.8 * dt, 1.8 * dt);
  if (p.sym === 4) { if (h.phase !== 'rig') { const g = nearestSlot(p.kind, h.pos); if (g) { const an = h.q.angleTo(g.p.q); if (an > 1e-4) h.q.slerp(g.p.q, Math.min(1, 1.5 * dt / an)); } } } else h.q.copy(yaw(h.yaw));
  if (dt > 0) { const len = Math.max(6, TA.CRANE_Y - h.pos.y) * .35, w0 = 9.8 / len, near = h.al && h.al.d3 < 1.8; for (const [i, v] of [[0, (h.pos.x - old.x) / dt], [1, (h.pos.z - old.z) / dt]]) { const ac = clamp((v - (h['v' + i] || 0)) / dt, -14, 14); h['v' + i] = v; h.tv[i] += (-h.tilt[i] * w0 * 3 - h.tv[i] * 1.1 - ac * .055) * dt; h.tilt[i] = clamp(h.tilt[i] + h.tv[i] * dt, -.2, .2); if (near) { h.tilt[i] *= Math.exp(-dt * 5); h.tv[i] *= Math.exp(-dt * 5); } } }
  const o = p.obj; o.visible = true; o.position.copy(s2(h.pos)); o.quaternion.setFromEuler(new T.Euler(-h.tilt[1], 0, h.tilt[0])).multiply(h.q); G.sling = slingOf(p, h.pos, p.sym === 4 ? yaw(h.yaw) : o.quaternion, h, h.phase === 'rig' ? Math.min(1, h.t) : 1); if (h.phase !== 'hover' || h.vel.lengthSq() > .01) shadowSoon = true;
}
let shadowSoon = false, shadowT = 0;
function toggleCtl() { const h = G.hook; if (!h || h.phase === 'set') return; if (h.phase !== 'hover') return toast('Yük daha yolda'); if (!h.ctl && h.pos.distanceTo(camera.position) > 70) return toast('Yük çok uzakta, sepetle yaklaş'); h.ctl = !h.ctl; h.vel.set(0, 0, 0); wk.sx = wk.sy = wk.sv = 0; TA.sfx.click(); clearPv(); ui(); }
/* Simetrik parçada görünüşü aynı olan yönlerden yuvaya en yakınını seç: parça otururken boşuna dönmez */
function nearQ(q, slot) { if (slot.sym < 2 || slot.sym === 4) return q; let b = q, ba = 9; for (let k = 0; k < slot.sym; k++) { const c = q.clone().multiply(yaw(k * 2 * Math.PI / slot.sym)), a = c.angleTo(slot.q); if (a < ba) { ba = a; b = c; } } return b; }
function place(slot, from, q0, s0 = 1) { q0 = nearQ(q0, slot); const o = slot.obj; o.visible = true; slot.onFloor = false; slot.moving = true; const hh = slot.size.y / 2, big = clamp(slot.size.length() / 11, .5, 2.2); o.position.copy(from); o.quaternion.copy(q0); o.scale.setScalar(s0); tween(.34, t => { o.position.lerpVectors(from, slot.home, t); o.quaternion.slerpQuaternions(q0, slot.q, t); o.scale.setScalar(lerp(s0, 1, t)); dirty = true; }, { e: 'out', end: () => { o.position.copy(slot.home); o.quaternion.copy(slot.q); o.scale.setScalar(1); slot.moving = false; dirty = true; } }); later(.26, () => { TA.sfx.clank(big); dust(w2(slot.home).add(V(0, -hh, 0)), slot.size.x / 2, Math.round(5 + big * 7)); }); }
function settle(slot, used) { if (slot !== used) { if (slot.onFloor) lift(slot); used.onFloor = false; if (!used.baked && !seated(used)) used.obj.visible = false; } setBit(slot.off); G.my[0]++; clearPv(); syncSolid(); refreshGhosts(); deliver(); updateSolids(); rebuildBolts(); if (loose(slot) === 0) partDone(slot); else toast(G.hook?.phase === 'set' ? `Yuvada, vinç tutuyor. ${G.hook.need} cıvata sıkınca kanca çözülür` : `Yerinde. ${loose(slot)} cıvatasını sık`, 'ok'); ui(); save(); }
function seatHook(slot) { const h = G.hook, used = h.p, from = s2(h.pos), q0 = used.obj.quaternion.clone(); TA.sfx.loop('crane', false); if (slot.bolts.length) Object.assign(h, { p: slot, phase: 'set', ctl: false, need: Math.ceil(slot.bolts.length / 2), t: 0, al: null }); else { G.hook = null; G.sling = null; } place(slot, from, q0); if (!REDUCED) shake = .035; settle(slot, used); }
function dropHook() { const h = G.hook; if (!h) return; if (h.phase === 'go') return toast('Yük yolda, durunca geri gönderebilirsin'); if (h.phase === 'set') return toast(`Parça yuvada. ${h.need - tight(h.p)} cıvata daha sıkmadan kanca çözülmez`); G.hook = null; G.sling = null; if (!toFloor(h.p, h.p.home.x, 25)) h.p.obj.visible = false; clearPv(); updateSolids(); TA.sfx.drop(); toast('Yük sahaya geri indi'); ui(); }
function levelHud() { const L = $('level'), h = G.hook, A = h?.ctl && h.al; L.hidden = !A || busy(); if (!A) return; const sn = Math.sin(wk.yaw), cs = Math.cos(wk.yaw), rx = A.d.x * cs - A.d.z * sn, fy = -A.d.x * sn - A.d.z * cs, m = 3, dx = clamp(rx / m, -1, 1), dy = clamp(-fy / m, -1, 1), ok = A.ok && A.d3 < 1; $('lvDot').style.transform = `translate(${dx * 46}px,${dy * 46}px)`; L.className = ok ? 'enamel ok' : 'enamel'; const dh = h.pos.y - A.g.c.y; $('lvBar').style.transform = `translateY(${-clamp(dh / 6, 0, 1) * 92}px)`; const dh2 = A.d.y, w = [Math.abs(rx) > .25 && (rx > 0 ? 'Sola ' : 'Sağa ') + Math.abs(rx).toFixed(1), Math.abs(fy) > .25 && (fy > 0 ? 'Geri ' : 'İleri ') + Math.abs(fy).toFixed(1), Math.abs(dh2) > .25 && (dh2 > 0 ? 'Aşağı ' : 'Yukarı ') + Math.abs(dh2).toFixed(1)].filter(Boolean), t = !A.way ? 'Yönü ters, çevir' : !A.ok ? 'Dönüyor' : ok ? 'Tamam, tuşu bırak' : w.join(', ') + ' m'; if ($('lvT').textContent !== t) $('lvT').textContent = t; }

/* Yol göstergesi */
function wayPoint() {
  const w = $('way'); let at = null; const cam3 = camera.position, pick = (L, f, n) => L.reduce((b, o) => { const d = f(o).distanceTo(cam3); return !b || d < b.d ? { d, p: f(o), n } : b; }, null);
  const er = ['build', 'rivet', 'paint'].includes(G.mode) && !G.crew && errand(); if (er) { if (er.p.distanceTo(cam3) > 5) at = { d: er.p.distanceTo(cam3), ...er }; } else if (G.mode === 'build' && !G.crew && !G.hook?.ctl) { if (G.held) at = pick(ghosts.filter(g => g.p.kind === G.held.list[0].kind), g => g.c, 'yuva'); else { const lb = pick(bolts.filter(b => !bolted(b.p, b.i)), b => b.pos, 'cıvata'); if (lb && (lb.d < 45 || !G.hook || G.hook.phase === 'set')) at = lb; else if (G.hook) at = { d: G.hook.pos.distanceTo(cam3), p: G.hook.pos, n: 'yük' }; else at = pick(parts.filter(p => p.onFloor && !p.taken), p => p.floor, 'parça'); } }
  else if (G.mode === 'rivet') at = pick(rv.list.filter(r => r.state !== 'done'), rivetPos, 'perçin'); else if (G.mode === 'wire') at = pick([V(DESK.x, 1.3, DESK.z)], p => p, 'kürsü'); else if (G.mode === 'open') at = pick([V(0, 1.2, 75)], p => p, 'kurdele');
  if (!at || busy() || G.noui || G.target && ['part', 'bolt', 'slot'].includes(G.target.type) || at.d < 1.5 || G.mode === 'rivet' && rv.cur) return w.hidden = true; w.hidden = false; tmp.copy(at.p).applyMatrix4(camera.matrixWorldInverse); const back = tmp.z > 0; let [x, y] = project(at.p); if (back) { x = W - x; y = Hh; } const mx = 60, x1 = clamp(x, mx, W - mx), y1 = clamp(y, 130, Hh - (touch ? 270 : 130)), off = back || x1 !== x || y1 !== y;
  w.style.transform = `translate(${x1}px,${y1}px)`; w.classList.toggle('off', off); if (off) w.firstElementChild.style.transform = `rotate(${Math.atan2(y - Hh / 2, x - W / 2) + Math.PI / 4}rad)`; else w.firstElementChild.style.transform = 'rotate(45deg)'; const t = `${at.n} ${at.d < 10 ? at.d.toFixed(1) : Math.round(at.d)} m`; if (w.lastElementChild.textContent !== t) w.lastElementChild.textContent = t;
}
function look() {
  aimRay(); G.target = null; let text = '', cls = ''; const E = touch ? '' : '<kbd>E</kbd> '; ring(null); $('mark').hidden = true; const st0 = ['build', 'rivet', 'paint', 'wait'].includes(G.mode) && !G.hook?.ctl && findStation();
  if (st0) { G.target = st0; text = stationText(st0, E); cls = 'hot'; if (G.mode === 'paint') pt.hit = null; }
  else if (G.mode === 'build' && !G.crew) {
    const h = G.hook, s = G.held && findSlot(), k = h?.ctl ? -1 : findBolt();
    if (h?.ctl) { const A = h.al; if (A) preview(A.g, A.ok && A.d3 < 1.2, h.p, h.rot); }
    else {
      if (s && s.same && !s.far && s.i > 0) activate(s.i); const seatable = s && s.same && !s.far; if (G.held) preview(seatable ? s.g : null, seatable && rotOk(s.g.p), G.held.list[0], G.held.list[0].rot);
      const p = k < 0 && !seatable && (!G.held || G.held.list.length < BAG) && findPart();
      if (k >= 0 && !seatable) { G.target = { type: 'bolt', k }; const b = bolts[k], mw = myWrench(); if (isWrench(G.tool) && eco.b > 0 && (G.tool !== 'havali' || eco.a > 0)) { const q = torque(); if (wrenching) { text = b.k >= 1 ? 'Bırak!' : ''; cls = b.k >= 1 ? 'ok' : 'hot'; } else { text = (touch ? 'Basılı tut, yeşilde bırak' : 'Sol tık basılı, yeşilde bırak') + ` (${loose(b.p)} kaldı)`; cls = 'hot'; } } else { cls = 'bad'; text = !mw ? 'Anahtarın yok, alet duvarından al' : eco.b < 1 ? 'Kesende cıvata kalmadı, sandıktan doldur' : !isWrench(G.tool) ? (touch ? 'Dokun: ' : '<kbd>' + (eco.belt.indexOf(mw) + 1) + '</kbd> ') + TL[mw].n + ', kemerden çıkar' : has('anahtar') ? 'Hava bitti, cırcırlı anahtara geç' : 'Hava bitti, tüpü doldur'; } }
      else if (seatable) { G.target = { type: 'slot', ...s }; const n = s.g.p.name; if (rotOk(s.g.p)) { text = E + 'Tak: ' + n; cls = 'ok'; } else { text = 'Yönü ters, ' + (touch ? '' : '<kbd>R</kbd> ile ') + 'çevir'; cls = 'bad'; } }
      else if (p && (p.hand || !G.held)) { G.target = { type: 'part', p }; text = p.hand ? E + p.name + (G.held ? ', bunu da al' : ', eline al') : h ? p.name + (h.phase === 'set' ? ': vinç önceki parçayı tutuyor' : ': vincin dolu') : E + p.name + ', vince bağla'; cls = p.hand || !h ? 'hot' : 'bad'; }
      else if (h?.phase === 'hover' && h.pos.distanceTo(camera.position) < 70 && !G.held) { G.target = { type: 'load' }; text = E + 'Yükü sen yönlendir'; cls = 'hot'; }
      else if (s && !s.far && !s.same) { text = 'Boş yuva: ' + s.g.p.name; }
    }
    for (const g of ghosts) g.near = h?.al?.g === g && !h.ctl;
  } else if ((G.mode === 'rivet' || G.mode === 'paint') && G.tool !== needTool()) { const n = needTool(); if (rv) rv.cur = null; if (pt) pt.hit = null; if (has(n)) { G.target = { type: 'draw', id: n }; text = (touch ? 'Dokun: ' : `<kbd>${eco.belt.indexOf(n) + 1}</kbd> `) + TL[n].n + ', kemerden çıkar'; cls = 'hot'; } else text = TL[n].n + ' alet duvarında asılı'; }
  else if (G.mode === 'rivet') [text, cls] = lookRivet(E) || ['', '']; else if (G.mode === 'paint') [text, cls] = lookPaint() || ['', ''];
  else if (G.mode === 'wire') { const c = V(DESK.x, 1.2, DESK.z); if (c.distanceTo(camera.position) < 3 && angTo(c) < .5) { G.target = { type: 'desk' }; text = E + 'Elektrik panosunu aç'; cls = 'hot'; } }
  else if (G.mode === 'open') { const d = (75 - ray.ray.origin.z) / (ray.ray.direction.z || 1e-6), x = ray.ray.origin.x + ray.ray.direction.x * d, y = ray.ray.origin.y + ray.ray.direction.y * d; if (d > 0 && d < 3 && Math.abs(x) < 4.2 && y > .6 && y < 1.5) { G.target = { type: 'ribbon' }; text = E + 'Kurdeleyi kes'; cls = 'ok'; } }
  if (!G.target && !text) { let b = null, bd = 2.5; for (const c of hall.cases) if (c.open) { const q = V(c.x, 1.4, c.z), d = q.distanceTo(camera.position); if (d < bd && angTo(q) < .4) { bd = d; b = c; } } if (b) { G.target = { type: 'case', c: b }; text = E + 'Vitrini incele: ' + b.ex.short; cls = 'hot'; } const L = hall.caseLight; if (b) L.position.set(b.x, 1.95, b.z - .5); L.intensity = b ? .5 + hall.night * 2.2 : 0; }
  const P = $('prompt'); if (P.dataset.t !== text) { P.dataset.t = text; P.innerHTML = text; } P.hidden = !text || busy() || G.noui; const A = $('aim'); if (A.className !== cls) A.className = cls; const a = locked || touch ? [W / 2, Hh / 2] : [aimAt.x, aimAt.y]; A.style.left = a[0] + 'px'; A.style.top = a[1] + 'px'; levelHud();
}

/* ---------- Al, çevir, tak ---------- */
function act() {
  if (busy()) return; TA.sfx.start(); if (G.mode === 'rivet' && G.tool === 'cekic' && !['tool', 'bench', 'supply'].includes(G.target?.type) && strike()) return; if (G.hook?.ctl) return toggleCtl(); const t = G.target; if (!t) return; if (['tool', 'bench', 'supply'].includes(t.type)) return useStation(t); if (t.type === 'draw') return drawTool(t.id); if (t.type === 'bolt') { const w = myWrench(); if (w && G.tool !== w && eco.b > 0) drawTool(w); return; }
  if (t.type === 'case') return caseCard(t.c); if (t.type === 'desk') return openWire(); if (t.type === 'ribbon') return cutRibbon(); if (t.type === 'load') return toggleCtl();
  if (t.type === 'part') { const p = t.p; if (!p.hand) return rig(p); if (G.tool) { G.tool = null; beltUi(); } if (G.held) G.held.list.push(p); else G.held = { list: [p] }; lift(p); updateSolids(); if (G.held.list.length === 1) showHeld(); TA.sfx.pick(); return ui(); }
  if (t.type === 'slot') { if (!rotOk(t.g.p)) { TA.sfx.bad(); return toast('Doğru yuva, yönü ters. ' + (touch ? 'Çevir' : 'R ile çevir')); } seat(t.g.p); }
}
function activate(i) { const L = G.held.list; L.unshift(...L.splice(i, 1)); G.held.q = null; showHeld(); ui(); }
function nextItem() { if (!G.held) return cycleTool(); if (G.held.list.length > 1) { const L = G.held.list; L.push(L.shift()); G.held.q = null; showHeld(); TA.sfx.click(); ui(); } }
function rotate(d = 1) { if (G.mode === 'paint') { const n = [1, 2].map(k => (pt.z + k) % 3).find(z => !pt.done[z]); return n === undefined ? undefined : pickPaint(n); } if (G.hook?.ctl) { G.hook.rot = (G.hook.rot + d + 4) % 4; return TA.sfx.turn(); } if (!G.held) return; const p = G.held.list[0]; p.rot = (p.rot + d + 4) % 4; TA.sfx.turn(); }
function putBack() { if (!G.held) return dropHook(); const p = G.held.list[0]; if (!toFloor(p, wk.x, clamp(wk.z, 26, 72))) return toast('Burada yer yok'); G.held.list.shift(); if (!G.held.list.length) G.held = null; clearPv(); updateSolids(); showHeld(); TA.sfx.drop(); ui(); }
const clearPv = () => { if (pv) { ship.remove(pv.g); pv = null; } pvS = null; ghosts.forEach(g => g.near = false); };
function seat(slot) { const h = G.held, used = h.list.shift(), from = s2(vm.localToWorld(vmPart.position.clone())), q0 = h.q ? h.q.clone() : yaw(used.rot * HALF), s0 = vmS, i = h.list.indexOf(slot); if (i >= 0) { h.list[i] = used; used.rot = slot.rot; } if (!h.list.length) G.held = null; else h.q = null; place(slot, from, q0, s0); showHeld(); settle(slot, i >= 0 ? slot : used); }
function after1() { if (G.stage === 6 && G.placed.has('on-3') && G.placed.has('arka-2') && !rigging.visible) raiseRigging(); if (G.mode === 'build' && G.ending !== G.stage && stageParts().every(done)) { G.ending = G.stage; G.crew = false; later(1.7, nextStep); } }
/* Ekip: bölümün dörtte birini elle takınca kalanını bırakabilirsin */
const crewOk = () => { const a = stageParts(); return a.filter(done).length * 4 >= a.length; };
function crew() {
  if (G.mode !== 'build' || G.crew || !crewOk()) return; G.crew = true; G.held = null; if (G.hook) { if (G.hook.phase === 'set') freeHook(true); else G.hook.p.obj.visible = false; G.hook = null; G.sling = null; } showHeld(); clearPv(); clearYard(); toast('Ekip kalan parçaları takıyor', 'ok'); ui();
  const one = () => { if (!G.crew || G.mode !== 'build') return; const p = stageParts().find(p => seated(p) && !done(p)) || stageParts().find(isOpen); if (!p) return; if (!seated(p)) { setBit(p.off); place(p, p.home.clone().add(V(0, 5, 0)), p.q.clone()); } for (let i = 0; i < p.bolts.length; i++) setBit(p.off + 1 + i); rebuildBolts(); partDone(p, true); save(); if (G.crew) later(.11, one); }; one();
}
function raiseRigging() { rigging.visible = true; const n = rigging.userData.count; tween(2.2, t => rigging.geometry.setDrawRange(0, Math.floor(n * t / 2) * 2), { delay: .8 }); }
let shake = 0, beat = 0;
/* Lazer nivo: yükten yuvaya kırmızı ışın */
const laser = new T.Line(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3)), new T.LineBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: .9, fog: false, blending: T.AdditiveBlending })), laserDot = new T.Mesh(new T.SphereGeometry(.12, 14, 10), new T.MeshBasicMaterial({ color: 0xff4a30, fog: false })); laser.frustumCulled = false; laser.visible = laserDot.visible = false; scene.add(laser, laserDot);
/* Giriş yolu: yükün çarpmadan gireceği yönü gösteren oklar */
const guide = Array.from({ length: 7 }, () => { const m = new T.Mesh(new T.ConeGeometry(.32, .7, 4), new T.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: .75, depthTest: false, fog: false })); m.visible = false; m.renderOrder = 6; scene.add(m); return m; });
function updateLaser() { { const H = G.hook, A = H?.phase === 'hover' && H.ctl && H.al?.way && H.al, a = A && slotAp(A.g); guide.forEach((m, i) => { const s = A ? a.r + .5 + i * 1.15 - (REDUCED ? 0 : (clock * .9) % 1.15) : 0; m.visible = !!A && !a.bad && s < Math.max(3, Math.min(a.D, A.d3)) && s > .4; if (!m.visible) return; tmp.set(...a.d); m.position.copy(A.g.c).addScaledVector(tmp, s); m.quaternion.setFromUnitVectors(ty, tmp.negate()); }); } const A = G.hook?.phase === 'hover' && has('lazer') && G.hook.al, v = !!A; laser.visible = laserDot.visible = v; if (!v) return; const a = laser.geometry.attributes.position; a.setXYZ(0, G.hook.pos.x, G.hook.pos.y, G.hook.pos.z); a.setXYZ(1, A.g.c.x, A.g.c.y, A.g.c.z); a.needsUpdate = true; laserDot.position.copy(A.g.c); }

/* İpucu: ışık sütunu ve yön tarifi */
const beam = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 76, 24, 1, true), new T.MeshBasicMaterial({ fog: false, color: 0xff4a3a, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); beam.visible = false; scene.add(beam); let beamT = 0;
const whereIs = p => { const a = Math.atan2(-(p.x - wk.x), -(p.z - wk.z)); let d = a - wk.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(d) < .6 ? 'önünde' : Math.abs(d) > 2.4 ? 'arkanda' : d > 0 ? 'solunda' : 'sağında'; };
function hint() {
  let at, msg; if (G.mode === 'wire') { at = V(DESK.x, 0, DESK.z); msg = 'Kumanda kürsüsü ' + whereIs(at); } else if (G.mode === 'rivet') { const r = rv.list.find(r => r.state !== 'done'); if (!r) return; at = rivetPos(r); msg = 'Sıradaki perçin ' + whereIs(at); }
  else if (G.mode === 'build') { if (!has('telsiz')) G.hints++; const lb = bolts.filter(b => !bolted(b.p, b.i)).sort((a, b) => a.pos.distanceTo(camera.position) - b.pos.distanceTo(camera.position))[0]; if (!G.held && (!G.hook || G.hook.phase === 'set') && lb) { at = lb.pos; msg = 'Sıkılmamış cıvata ' + whereIs(at); } else if (G.held || G.hook && G.hook.phase !== 'set') { const kd = G.held ? G.held.list[0].kind : G.hook.p.kind, L = ghosts.filter(g => g.p.kind === kd); if (!L.length) return toast('Bu parçanın yuvası henüz açılmadı'); const g = L.sort((a, b) => a.c.distanceTo(camera.position) - b.c.distanceTo(camera.position))[0]; g.flash = 5; at = g.c; msg = `${g.p.name}: yuvası ${whereIs(at)}, kırmızı yanıyor`; } else { const L = parts.filter(p => p.onFloor && !p.taken && isOpen(p)).sort((a, b) => a.floor.distanceTo(camera.position) - b.floor.distanceTo(camera.position)); if (!L.length) return; at = L[0].floor; msg = L[0].name + ' ' + whereIs(at); } } else return;
  beam.position.set(at.x, 38, at.z); beam.visible = true; beamT = 5; toast(msg); TA.sfx.chime();
}

/* ---------- Perçin ---------- */
const RY = [4.8, 9.2, 13.6, 17.6], SEAMS = [67.25, 22.4, -22.4, -67.25], RT = 1.15; let PERF = .13, GOOD = .28, rv = null, rvMeshes = [];
const rivetPos = r => w2(V(r.x, r.y, TA.hull.halfB(r.x, r.y) + .3));
function clearRivets() { rvMeshes.forEach(g => { ship.remove(g); g.traverse(o => o.geometry?.dispose()); }); rvMeshes = []; }
function startRivets() {
  rv = { list: [], hit: 0, miss: 0, total: 16, cur: null, t: 0 }; for (const x of SEAMS) for (const y of RY) { const m = new T.Mesh(new T.SphereGeometry(.42, 24, 16), new T.MeshStandardMaterial({ color: 0x4a1506, emissive: 0xff3a08, emissiveIntensity: 1.5, roughness: .5 })); m.position.set(x, y, TA.hull.halfB(x, y) + .12); m.scale.z = .7; ship.add(m); rvMeshes.push(m); const k = rv.list.length, dn = WB[oR + k]; m.visible = !dn; if (dn) rv.hit++; rv.list.push({ x, y, m, k, state: dn ? 'done' : 'hot', cool: 0 }); }
  if (rv.hit === rv.total) later(.5, nextStep); setMode('rivet'); vmUp = 1; G.tool = has('cekic') ? 'cekic' : null; beltUi(); toast(has('cekic') ? 'Çekiç elinde. Sepete bin, kızgın perçinlere yaklaş' : 'Perçin çekicini alet duvarından al');
}
function ring(k) { const r = $('ring'); r.hidden = k == null; if (k != null) r.style.transform = `scale(${k})`; }
function lookRivet(E) {
  let b = null, ba = .09; for (const r of rv.list) { if (r.state === 'done') continue; const p = rivetPos(r), d = p.distanceTo(camera.position); if (d > 10) continue; const a = angTo(p) * Math.min(1, d / 6); if (a < ba) { ba = a; b = r; } }
  if (b !== rv.cur) { rv.cur = b; rv.t = 0; } if (!b) return; if (b.state === 'cool') return ['Perçin soğudu, yeniden kızıyor', 'bad']; ring(Math.max(.4, .42 + (RT - rv.t) / RT * 1.3)); const now = Math.abs(rv.t - RT) < GOOD * .85; $('ring').classList.toggle('now', now); return [now ? 'Vur!' : 'Halka daralınca vur', now ? 'ok' : 'hot'];
}
function strike() { GOOD = eco.up.cekic ? .38 : .28; PERF = eco.up.cekic ? .17 : .13;
  const r = rv?.cur; kick = 1; if (!r || r.state !== 'hot') { TA.sfx.hammer(false); return false; } const d = Math.abs(rv.t - RT); if (rv.t < RT * .3) return true; const p = rivetPos(r);
  if (d > GOOD) { rv.miss++; r.state = 'cool'; r.cool = 1.3; TA.sfx.cold(); fx(rv.t < RT ? 'Erken' : 'Geç', '#ffd0c4'); rv.t = 0; for (let i = 0; i < 8; i++) puff.emit(p, V(R(.5), .8 + Math.random(), .5), { life: .8, size: .2, grow: .7, c: [.9, .92, .92], a: .4 }); return true; }
  const perf = d < PERF; rv.cur = null; setBit(oR + r.k); TA.sfx.hammer(perf); fx(perf ? 'Tam isabet' : 'Sağlam', perf ? '#9dffc6' : '#fff'); sparks(p, perf ? 34 : 18, perf ? 1 : .7); if (!REDUCED) shake = .03; rivetDone(r); earn(perf ? 6 : 3, 1); save(); return true;
}
function rivetDone(r) { if (r.state === 'done') return; r.state = 'done'; rv.hit++; r.m.visible = false;
  const pb = new TA.PB(); pb.low = true; for (let i = 0; i < 18; i++) { const y = r.y - 2 + i * .24; for (const s of [1, -1]) for (const dx of [-.5, -.25, .25, .5]) pb.ball(.075, M.steel, r.x + dx, y, s * (TA.hull.halfB(r.x + dx, y) + .01), V(1, 1, .6)); }
  const g = pb.build(), m = new T.MeshStandardMaterial({ color: 0x8b969b, metalness: .7, roughness: .4, emissive: 0xff5a14, emissiveIntensity: 2 }); g.children[0].material = m; g.children[0].castShadow = false; ship.add(g); rvMeshes.push(g); tween(2.4, t => m.emissiveIntensity = 2 * (1 - t), { e: 'out' }); ui(); if (rv.hit === rv.total) later(1, nextStep);
}
function updateRivets(dt) { rv.t += dt; if (rv.t > RT + GOOD + .12) rv.t = 0; for (const r of rv.list) { if (r.state === 'cool' && (r.cool -= dt) <= 0) r.state = 'hot'; r.m.material.emissiveIntensity = r.state === 'hot' ? 1.35 + Math.sin(clock * 6 + r.x) * .4 : .06; if (r.state === 'hot' && Math.random() < dt * 2.5) spark.emit(rivetPos(r), V(R(.7), .4 + Math.random() * 1.4, .6), { life: .6, size: .07, c: [1, .5, .15] }); } }

/* ---------- Boya ---------- */
const PAINTS = [{ n: 'Kırmızı', c: '#8e2420', rgb: [.56, .14, .12] }, { n: 'Siyah', c: '#17191b', rgb: [.09, .1, .1] }, { n: 'Beyaz', c: '#f3f2ec', rgb: [.95, .95, .92] }];
const zoneOf = (x, y) => y < TA.hull.RED ? 0 : y < TA.hull.line(x) + .15 ? 1 : 2; let pt = null; const mctx = TA.maskCanvas.getContext('2d');
const GX = 134, GY = 28;
function fillZone(z, col = '#fff') { const g = mctx; g.fillStyle = col; g.beginPath(); const P = (x, y) => { const [a, b] = TA.maskXY(x, y); g.lineTo(a, b); };
  const lo = x => z === 0 ? -1 : z === 1 ? TA.hull.RED : TA.hull.line(x) + .15, hi = x => z === 0 ? TA.hull.RED : z === 1 ? TA.hull.line(x) + .15 : 30; for (let x = -136; x <= 136; x += 2) P(x, lo(x)); for (let x = 136; x >= -136; x -= 2) P(x, hi(x)); g.closePath(); }
function setPaint(on) { M.post.color.setHex(on ? 0x8e2420 : 0x9a4631); mctx.fillStyle = on ? '#fff' : '#000'; mctx.fillRect(0, 0, TA.MW, TA.MH); TA.maskTex.needsUpdate = true; }
const PGRID = { L: [], tot: [0, 0, 0] };
for (let i = 0; i < GX; i++) for (let j = 0; j < GY; j++) { const x = -133 + i * 2, y = j * .85 + .4, top = TA.hull.hullTop(x); if (y < 4.6 || y > top - .2 || x < TA.hull.sternX(y) + 2.5 || x > TA.hull.stemX(y) - 1 || x < -96 && y < 13.5) continue; const z = zoneOf(x, y); PGRID.L.push([x, y, z]); PGRID.tot[z]++; }
function paintCells(ks) { if (!ks.length) return; const g = mctx, kx = TA.MW / 269, ky = TA.MH / 28; for (let z = 0; z < 3; z++) { const L = ks.filter(k => PGRID.L[k][2] === z); if (!L.length || pt.done[z]) continue; g.save(); fillZone(z); g.clip(); g.fillStyle = '#fff'; for (const k of L) { const [x, y] = PGRID.L[k], [a, b] = TA.maskXY(x, y); g.beginPath(); g.ellipse(a, b, 3 * kx, 3 * ky, 0, 0, 7); g.fill(); if (z === 0 && y < 7 || x < -90) g.fillRect(a - 2 * kx, b, 4 * kx, TA.MH - b); pt.cells[z].add(k); } g.restore(); } TA.maskTex.needsUpdate = true; for (let z = 0; z < 3; z++) if (!pt.done[z] && pt.cells[z].size / pt.tot[z] >= .92) finishZone(z); ui(); }
function startPaint() {
  clearRivets(); rv = null; setPaint(false); G.crew = false;
  pt = { z: 0, cells: [new Set(), new Set(), new Set()], tot: PGRID.tot, done: [false, false, false], grid: PGRID.L, last: null }; const have = []; PGRID.L.forEach((c, k) => { if (WB[oP + k]) have.push(k); }); setTimeout(() => pt && paintCells(have), 0);
  hands.cupMat.color.setHex(0x8e2420); setMode('paint'); vmUp = 1; G.tool = has('boya') ? 'boya' : null; beltUi(); toast(has('boya') ? 'Tabanca elinde. Basılı tut, sepetle gövde boyunca ilerle' : 'Boya tabancasını alet duvarından al');
}
const pickPaint = z => { pt.z = z; pt.last = null; hands.cupMat.color.set(PAINTS[z].c); TA.sfx.click(); ui(); };
const hullMeshes = () => { const a = []; for (const b of batches) b.g.traverse(m => m.material === M.hull && a.push(m)); for (const p of parts) if (p.shell && !p.baked) a.push(p.inner.children.find(m => m.material === M.hull)); return a; };
const PMAX = 62; let BR = 6; let trigger = false;
const sprayOn = () => trigger && G.mode === 'paint' && G.tool === 'boya' && !busy();
function lookPaint() {
  const h = ray.intersectObjects(hullMeshes(), false)[0]; pt.hit = null; if (!h) { pt.last = null; return; } if (h.distance > PMAX) { pt.last = null; return ['Gövdeye biraz daha yaklaş', '']; }
  const [sx, sy] = TA.uvToShip(h.uv), px = BR * S * Hh / (2 * Math.tan(camera.fov * Math.PI / 360) * h.distance); pt.hit = { sx, sy, p: h.point }; const m = $('mark'); m.hidden = false; m.style.transform = `scale(${px / 34})`; const z = zoneOf(sx, sy); if (z !== pt.z && !sprayOn()) return [pt.done[z] ? '' : `Burası ${PAINTS[z].n.toLocaleLowerCase('tr')} olacak`, '']; return ['', 'hot'];
}
function updatePaint() { BR = [6, 8, 10][eco.up.uc];
  TA.sfx.loop('spray', sprayOn()); if (!sprayOn() || !pt.hit) { pt.last = null; return; } const h = pt.hit, l = pt.last; stamp(l && Math.hypot(h.sx - l.sx, h.sy - l.sy) < 60 ? l : h, h); if (!pt) return; pt.last = h; const c = PAINTS[pt.z].rgb, n = vm.localToWorld(V(.25 * clamp(camera.aspect * 1.15, .5, 1), -.15, -.72));
  for (let i = 0; i < 3; i++) { const t = Math.random(); puff.emit(n.clone().lerp(h.p, t), h.p.clone().sub(n).multiplyScalar(.9).add(V(R(2 * t), R(2 * t), R(2 * t))), { life: .3, size: .04 + t * 2.4, grow: 1.5 * t, c, a: .2 }); }
}
function stamp(a, b) {
  const g = mctx, z = pt.z; if (pt.done[z]) return; g.save(); fillZone(z); g.clip(); g.fillStyle = '#fff'; const [x1, y1] = TA.maskXY(a.sx, a.sy), [x2, y2] = TA.maskXY(b.sx, b.sy), kx = TA.MW / 269, ky = TA.MH / 28, n = Math.max(1, Math.ceil(Math.hypot(b.sx - a.sx, b.sy - a.sy) / 1.5));
  for (let i = 0; i <= n; i++) { const t = i / n, sx = lerp(a.sx, b.sx, t), sy = lerp(a.sy, b.sy, t); g.beginPath(); g.ellipse(lerp(x1, x2, t), lerp(y1, y2, t), BR * kx, BR * ky, 0, 0, 7); g.fill(); if (sx < -90 || z === 0 && sy < 9.5) { const [q] = TA.maskXY(sx, 0); g.fillRect(q - BR * kx * .8, TA.MH - (sx < -90 ? 14 : 5.2) * ky, BR * kx * 1.6, 14 * ky); } }
  g.restore(); TA.maskTex.needsUpdate = true; const C = pt.cells[z], before = Math.floor(C.size / pt.tot[z] * 100);
  pt.grid.forEach((c, k) => { if (c[2] !== z || C.has(k)) return; for (let i = 0; i <= n; i += 2) { const t = i / n; if (Math.hypot(c[0] - lerp(a.sx, b.sx, t), c[1] - lerp(a.sy, b.sy, t)) < BR + .4) { C.add(k); setBit(oP + k); break; } } });
  if (C.size / pt.tot[z] >= .92) finishZone(z); else if (Math.floor(C.size / pt.tot[z] * 100) !== before) ui();
}
function finishZone(z) {
  pt.done[z] = true; PGRID.L.forEach((c, k) => { if (c[2] === z) setBit(oP + k); }); earn(40, 1); save(); fillZone(z); mctx.fill(); TA.maskTex.needsUpdate = true; TA.sfx.chime(); if (z === 0) M.post.color.setHex(0x8e2420); const nx = pt.done.indexOf(false);
  if (nx < 0) { setPaint(true); trigger = false; TA.sfx.loop('spray', false); setMode('wait'); later(1.3, nextStep); } else { toast(PAINTS[z].n + ' tamam. Sıradaki: ' + PAINTS[nx].n.toLocaleLowerCase('tr'), 'ok'); pickPaint(nx); }
}

/* ---------- Elektrik ---------- */
const GW = 5, GH = 4; let wr = null; const DIR = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]];
const turn = m => ((m << 1) | (m >> 3)) & 15;
function makeWire() {
  const n = GW * GH, src = 2 * GW + 2, mask = Array(n).fill(0), seen = new Set([src]); // rastgele ağaç
  while (seen.size < n) { const c = [...seen], i = c[Math.floor(Math.random() * c.length)], bits = mask[i].toString(2).replace(/0/g, '').length; if (bits >= 3) continue; const [dx, dy, a, b] = DIR[Math.floor(Math.random() * 4)], x = i % GW + dx, y = Math.floor(i / GW) + dy, j = y * GW + x; if (x < 0 || y < 0 || x >= GW || y >= GH || seen.has(j)) continue; mask[i] |= a; mask[j] |= b; seen.add(j); }
  wr = { src, goal: mask.slice(), m: mask.slice(), rot: Array(n).fill(0), fix: new Set(), hints: 0, turns: 0 };
  do for (let i = 0; i < n; i++) { const k = 1 + Math.floor(Math.random() * 3); wr.rot[i] = 0; wr.m[i] = mask[i]; for (let q = 0; q < k; q++) { wr.m[i] = turn(wr.m[i]); wr.rot[i]++; } } while (flood().size > 6);
  $('grid').textContent = ''; for (let i = 0; i < n; i++) { const b = document.createElement('button'); const m = mask[i], leaf = [1, 2, 4, 8].includes(m), seg = [[1, 'M50 56V0'], [2, 'M44 50H100'], [4, 'M50 44V100'], [8, 'M56 50H0']].filter(s => m & s[0]).map(s => `<path d="${s[1]}"/>`).join('');
    b.innerHTML = `<svg viewBox="0 0 100 100">${seg}${i === src ? '<circle class="src" cx="50" cy="50" r="24"/>' : leaf ? '<circle class="bulb" cx="50" cy="50" r="23"/>' : '<circle cx="50" cy="50" r="10"/>'}</svg>`; b.setAttribute('aria-label', (i === src ? 'Dinamo' : leaf ? 'Lamba' : 'Hat') + `, satır ${Math.floor(i / GW) + 1} sütun ${i % GW + 1}`); b.onclick = () => turnTile(i); $('grid').append(b); }
  drawWire();
}
function flood() { const on = new Set([wr.src]), q = [wr.src]; while (q.length) { const i = q.pop(); for (const [dx, dy, a, b] of DIR) { if (!(wr.m[i] & a)) continue; const x = i % GW + dx, y = Math.floor(i / GW) + dy, j = y * GW + x; if (x < 0 || y < 0 || x >= GW || y >= GH || on.has(j) || !(wr.m[j] & b)) continue; on.add(j); q.push(j); } } return on; }
const setPower = v => { for (const m of TA.litMats) m.emissiveIntensity = v * 1.5; M.lamp.emissiveIntensity = v * 2.2; M.glass.emissiveIntensity = v * .8; G.power = v; };
function drawWire() { const on = flood(), leaf = wr.goal.map((m, i) => [1, 2, 4, 8].includes(m) && i !== wr.src ? i : -1).filter(i => i >= 0), lit = leaf.filter(i => on.has(i)).length; [...$('grid').children].forEach((b, i) => { b.firstChild.style.transform = `rotate(${wr.rot[i] * 90}deg)`; b.classList.toggle('p', on.has(i)); b.classList.toggle('fix', wr.fix.has(i)); }); $('wireN').textContent = `${lit} / ${leaf.length} lamba yanıyor`; if (wr.lit !== undefined && lit > wr.lit) TA.sfx.spark(); wr.lit = lit; const p0 = G.power || 0, p1 = lit / leaf.length * .8; tween(.4, t => setPower(lerp(p0, p1, t))); return on.size === GW * GH; }
function turnTile(i) { if (G.mode !== 'wire' || wr.fix.has(i)) return; wr.m[i] = turn(wr.m[i]); wr.rot[i]++; wr.turns++; TA.sfx.turn(); if (drawWire()) { setBit(oW); save(); wireSolved(); } }
function wireSolved() { { G.mode = 'wait'; G.ending = 8; TA.sfx.lever(); const p0 = G.power; tween(1.2, t => setPower(lerp(p0, 1, t) * (t < .5 && Math.random() < .3 ? .4 : 1)), { end: () => setPower(1) }); toast('Bütün lambalar yanıyor', 'ok'); later(1.1, () => { $('wire').hidden = true; }); later(3.2, nextStep); } }
$('bWire').onclick = () => { if (G.mode !== 'wire') return; const bad = wr.m.map((m, i) => m !== wr.goal[i] ? i : -1).filter(i => i >= 0); if (!bad.length) return; wr.hints++; G.hints++; const i = bad[Math.floor(Math.random() * bad.length)]; while (wr.m[i] !== wr.goal[i]) { wr.m[i] = turn(wr.m[i]); wr.rot[i]++; } wr.fix.add(i); wr.rot[i]--; wr.m[i] = [0, 1, 2].reduce(turn, wr.m[i]); wr.fix.delete(i); turnTile(i); wr.fix.add(i); $('grid').children[i].classList.add('fix'); };

function startWire() { makeWire(); setMode('wire'); tween(1.6, t => hall.setNight(t * .85)); toast('Giriş tarafındaki kumanda kürsüsüne git'); }
function openWire() { unlock(); releaseAll(); $('wire').hidden = false; TA.sfx.click(); const a = { x: wk.x, z: wk.z, yaw: wk.yaw, pitch: wk.pitch }, y1 = a.yaw - Math.atan2(Math.sin(a.yaw), Math.cos(a.yaw)); wk.fly = false; wk.y = 0; tween(.7, t => { wk.x = lerp(a.x, DESK.x + (W > 760 ? 1 : .2), t); wk.z = lerp(a.z, DESK.z + 1.5, t); wk.yaw = lerp(a.yaw, y1, t); wk.pitch = lerp(a.pitch, W > 760 ? .1 : -.1, t); }); ui(); }

/* ---------- Açılış ---------- */
function startOpen() {
  fade(() => { Object.assign(wk, START, { x: 0, z: 80.5, yaw: 0, pitch: .05 }); hall.ribbon.visible = true; hall.ribbon.halves.forEach((h, i) => { h.rotation.set(0, 0, 0); h.position.set((i ? 1 : -1) * 4, 1.2, 0); }); hall.ribbon.bow.position.y = .97; hall.ropes.visible = true; hall.crates.visible = false; hall.setCrowd(0); hall.setNight(1); setPower(1); setMode('open'); vmUp = 1; });
}
function cutRibbon() {
  setBit(oW + 1); kick = .5; TA.sfx.snip(); releaseAll(); hall.ribbon.halves.forEach((h, i) => tween(1.1, t => { h.rotation.z = (i ? 1 : -1) * t * 1.45; h.rotation.x = Math.sin(t * 9) * .2 * (1 - t); }, { e: 'bounce' })); tween(.8, t => hall.ribbon.bow.position.y = lerp(.97, .05, t), { e: 'bounce' });
  later(.5, () => { TA.sfx.fanfare(); hall.setCrowd(40); }); later(2.8, horn); setMode('wait');
  later(1.9, () => fade(() => { setMode('cine'); hall.ribbon.visible = false; tour = { t: 0, keys: [[0, .3, -.05, 92, 62, 18], [5, .95, -.08, 74, 98, 16], [9.5, .25, .22, 84, 12, 36], [14, -.85, -.07, 62, -92, 14], [18.5, -.12, .05, 100, 0, 30]], end: () => fade(finish) }; Object.assign(cam, { th: .3, el: -.05, r: 92, x: 62, y: 18, z: 0 }); hall.path = { x: 10, z: 60, a: 86, b: 12 }; hall.ropes.visible = false; }));
}
function horn() { TA.sfx.whistle(); for (let k = 0; k < 30; k++) later(k * .07, () => { for (const i of [0, 1, 2]) { const p = w2(V(TA.funnelX[i] + 2.5, 50, 0)); puff.emit(p, V(3 + R(1.5), 9 + Math.random() * 5, R(1.6)), { life: 2.2, size: 1, grow: 11, c: [.96, .97, .97], a: .34 }); } }); }
function finish() {
  G.finished = true; G.done[9] = 3; fillTo(10); hall.openCase(9); const tot = G.done.reduce((a, b) => a + b, 0), rank = tot >= 28 ? 'Baş mühendis' : tot >= 23 ? 'Usta gemi yapımcısı' : tot >= 17 ? 'Kalfa' : 'Çırak'; freeMode();
  dialog(`<h2>Müze açıldı</h2><p>Titanik yeniden kızakta, ışıkları yanıyor ve salon dolu. Rütben: <b>${rank}</b>.</p><div class="sum"><div><b>${tot} / 30</b>yıldız</div><div><b>${fmt(G.time)}</b>yapım süresi</div><div><b>${Math.ceil(G.mist)}</b>çarpma</div></div><p>On vitrinin hepsi doldu. Bire bir Titanik senin: B ile güvertesine çık, sepetle etrafında dolaş ya da parçalarına ayır.</p>`, [['Salonda gez', null]]); TA.sfx.chime();
}
function freeMode() { G.stage = 9; G.next = null; hall.ropes.visible = false; hall.crates.visible = false; hall.path = { x: 10, z: 60, a: 86, b: 12 }; clearYard(); Object.assign(wk, START, { yaw: .1 }); setMode('free'); bake(); rebuildBolts(); save(); }
let exK = 0, exGoal = 0;
function explode(k) { exK = k; if (k > 0) unbake(); for (const p of parts) p.obj.position.copy(p.home).addScaledVector(p.ex, k * .56); rigging.visible = k < .01; dirty = true; if (k === 0) bake(); }
function toDeck() { const up = !(wk.y > 15 && !wk.fly); fade(() => { Object.assign(wk, START); if (up) { const y = SHIP_Y + TA.shipY.BOAT + sheer(26); Object.assign(wk, { x: 26, z: 11, y, yaw: 1.45, pitch: .02 }); } ui(); }); }
const caseCard = c => { TA.sfx.click(); dialog('<h2></h2><p></p>', [['Kapat', null]], () => closeDlg()); $('dlgB').querySelector('h2').textContent = c.ex.title; $('dlgB').querySelector('p').textContent = c.ex.text; };

/* ---------- Aşama akışı ---------- */
const stageDone = i => i === 3 ? PGRID.L.every((c, k) => WB[oP + k]) : i === 8 ? !!WB[oW] : i === 9 ? !!WB[oW + 1] : parts.every(p => p.stage !== i || done(p)) && (i !== 2 || Array.from({ length: 16 }, (_, k) => WB[oR + k]).every(Boolean));
function fillTo(st) { for (const p of parts) if (p.stage < st) for (let i = 0; i <= p.bolts.length; i++) setBit(p.off + i); if (st > 2) for (let k = 0; k < 16; k++) setBit(oR + k); if (st > 3) PGRID.L.forEach((c, k) => setBit(oP + k)); if (st > 8) setBit(oW); if (st > 9) setBit(oW + 1); }
function startStage(i, step = 0) { G.stage = i; G.step = step; G.next = null; G.ending = null; G.crew = false; G.sm = G.mist; G.sh = G.hints; hall.setCrowd(CROWD[i]); hall.crates.visible = i < 8; hall.ropes.visible = false; syncVisual(); runStep(true); save(); }
function syncVisual() { G.placed = new Set(parts.filter(done).map(p => p.id)); for (const p of parts) if (seated(p) && !p.baked && !p.moving) { p.obj.visible = true; p.obj.position.copy(p.home); p.obj.quaternion.copy(p.q); p.obj.scale.setScalar(1); } if (G.placed.has('on-3') && G.placed.has('arka-2')) { rigging.visible = true; rigging.geometry.setDrawRange(0, rigging.userData.count); } }
function runStep(first) {
  const s = STAGES[G.stage].steps[G.step]; clearGhosts(); edgeCache.forEach(e => e.dispose()); edgeCache.clear(); clearYard(); bake();
  if (s === 'build') { setMode('build'); refreshGhosts(); deliver(first); rebuildBolts(); if (first) startCoach(); ui(); after1(); } else { rebuildBolts(); if (s === 'rivet') startRivets(); else if (s === 'paint') startPaint(); else if (s === 'wire') { startWire(); if (WB[oW]) wireSolved(); } else startOpen(); }
}
function nextStep() { if (G.next != null || ['free', 'cine', 'intro', 'title'].includes(G.mode)) return; if (G.step + 1 < STAGES[G.stage].steps.length && !stageDone(G.stage)) { G.step++; G.ending = null; runStep(); save(); } else completeStage(); }
function completeStage() {
  const i = G.stage, e = (G.mist - G.sm) + (G.hints - G.sh) + (rv ? Math.max(0, rv.miss - 1) * .7 : 0), n = i === 3 ? 3 : e <= 3 ? 3 : e <= 9 ? 2 : 1; G.done[i] = n; earn(20 * n, 1); G.next = i + 1; G.tool = null; clearGhosts(); clearYard(); if (G.hook) { G.hook = null; G.sling = null; } G.held = null; showHeld(); clearRivets(); rv = null; setMode('wait'); bake(); rebuildBolts();
  hall.openCase(i); hall.setCrowd(CROWD[i + 1]); TA.sfx.fanfare(); const ex = TA.EXHIBITS[i], nx = STAGES[i + 1]; save();
  if (mp()) { toast(`${STAGES[i].name} tamam. Sıradaki: ${nx.name}`, 'ok'); return later(stageDone(i + 1) ? .4 : 4, () => { if (G.next === i + 1 && G.mode === 'wait') startStage(i + 1); }); }
  later(.7, () => dialog(`<h2>${STAGES[i].name} tamam</h2>${stars(n)}<div class="new"><h3>Yeni vitrin: ${ex.short}</h3><p>${ex.text}</p></div>`, [['Sıradaki: ' + nx.name, () => startStage(i + 1)], ['Etrafa bak', null, true]], () => closeDlg()));
}
function rebuild(all) { unbake(); G.held = null; G.hook = null; G.sling = null; G.crew = false; showHeld(); clearPv(); clearYard(); for (const p of parts) { const on = all || seated(p); p.taken = p.moving = false; p.drop = null; p.obj.visible = on; p.obj.position.copy(p.home); p.obj.quaternion.copy(p.q); p.obj.scale.setScalar(1); p.onFloor = false; } G.placed = new Set(parts.filter(done).map(p => p.id)); rigging.visible = all || G.placed.has('on-3') && G.placed.has('arka-2'); rigging.geometry.setDrawRange(0, rigging.userData.count); exK = exGoal = 0; dirty = true; }
function begin(saved, keep) {
  if (!keep) { eco = cleanEco(saved?.eco); if (saved && !saved.eco) { eco.m = 40; eco.belt = ['anahtar', 'cekic']; } G.tool = null; lamp(false); }   TA.sfx.start(); G.code = saved?.code; G.my = Array.isArray(saved?.my) ? saved.my.slice(0, 2) : [0, 0]; if (saved && saved.pace >= 0 && !G.coop) G.pace = saved.pace; G.epoch = saved ? saved.e || 0 : G.epoch || 0; $('title').hidden = true; tour = null; clearGhosts(); hall.ribbon.visible = false; clearRivets(); rv = null; $('wire').hidden = true; G.next = null; G.noui = false; anims.length = 0; WB.fill(0); netNew = true; beltUi();
  if (saved) {
    let st = saved.stage; if (saved.v === 2 && saved.n === WB.length) WB.set(TA.unpackBits(saved.b, WB.length)); fillTo(saved.free ? 10 : st); G.epoch = saved.e || 0; Object.assign(G, { done: saved.done || [], time: saved.time || 0, mist: saved.mist || 0, hints: saved.hints || 0, finished: saved.free, stage: st });
    rebuild(); setPaint(st > 3 || saved.free); hall.closeCases(); G.done.forEach((n, i) => n && hall.openCase(i, true)); Object.assign(wk, START); hall.path = { x: 0, z: 90, a: 36, b: 3 };
    if (saved.free) { hall.openCase(9, true); hall.setNight(1); setPower(1); hall.setCrowd(40, true); return freeMode(); }
    hall.setNight(0); setPower(st > 8 ? 1 : 0); hall.setCrowd(0); hall.setCrowd(CROWD[st], true); return startStage(st, Math.min(saved.step || 0, STAGES[st].steps.length - 1));
  }
  Object.assign(G, { placed: new Set(), done: [], time: 0, mist: 0, hints: 0, finished: false, stage: 0 }); hall.closeCases(); hall.setNight(0); setPower(0); hall.path = { x: 0, z: 90, a: 36, b: 3 };
  if (G.coop) { rebuild(); setPaint(false); Object.assign(wk, START, { x: 20 + Math.random() * 14 }); hall.setCrowd(0); hall.setCrowd(CROWD[0], true); return startStage(0); }
  // Bitmiş maket parçalarına ayrılıp ortadan kalkar, sonra oyuncu salona girer
  rebuild(true); setPaint(true); setMode('intro'); resize(); hall.setCrowd(0); shot(.1, .02, 100, 0, 32); rigging.visible = false; TA.sfx.whistle(1.6);
  const order = parts.slice().sort((a, b) => b.stage - a.stage || b.home.y - a.home.y), D = REDUCED ? .002 : .006;
  order.forEach((p, i) => { const h = p.home, s = Math.sign(p.ex.z) || (i % 2 ? 1 : -1); tween(.75, t => { p.obj.position.set(h.x + p.ex.x * t * 2, h.y + t * t * 60, h.z + s * t * 26 * (p.ex.z ? 1 : .3)); p.obj.scale.setScalar(Math.max(.001, 1 - t * t)); }, { delay: .5 + i * D, end: () => { p.obj.visible = false; p.obj.position.copy(h); p.obj.scale.setScalar(1); if (p.shell) setPaint(false); } }); });
  later(.5 + order.length * D + .9, () => fade(() => { Object.assign(wk, START); startStage(0); if (!locked && !touch) toast(lockFail ? 'Bakmak için sürükle, kullanmak için tıkla' : 'Başlamak için ekrana tıkla'); }));
}

/* ---------- Birlikte kurma ---------- */
const COLORS = ['#e0b01c', '#d94f2a', '#3d8bd4', '#4aa564', '#c9c9c4', '#b05ac2'], avatars = new Map(); let bitStr = '', bitLen = -1; const me = { n: 'Usta', c: COLORS[Math.floor(Math.random() * COLORS.length)] }; try { Object.assign(me, JSON.parse(localStorage.getItem(WHO)) || {}); } catch {}
const packed = () => { if (netNew || !bitStr) { bitStr = TA.packBits(WB); netNew = false; } return bitStr; };
const rd = v => Math.round(v * 100) / 100;
const netState = () => { const h = G.hook, q = G.held && G.held.list[0], fps = FPS(); return { v: 7, w: [G.held || G.hook?.ctl ? -1 : G.tool ? TL[G.tool].i : -1, eco.belt.map(i => TL[i].i), cap(), lampOn ? 1 : 0], o: TA.Net.tr?.host ? 1 : 0, g: G.pace, t: G.said || null, s: G.my, n: me.n, c: me.c, p: [rd(camera.position.x), rd(fps ? wk.y : 0), rd(camera.position.z), rd(Math.atan2(Math.sin(wk.yaw), Math.cos(wk.yaw))), rd(wk.pitch), wk.fly ? 1 : 0, wrenching || sprayOn() ? 2 : wk.v > .4 ? 1 : 0], h: h ? [h.p.idx, rd(h.pos.x), rd(h.pos.y), rd(h.pos.z), rd(h.yaw), h.phase === 'set' ? 2 : 0] : q ? [q.idx, 0, 0, 0, 0, 1] : null, k: G.ping || null, b: packed(), e: G.epoch || 0 }; };
function onWorld(b, e) { // başka bir oyuncunun ilerlemesi geldi
  if (G.joining) { const w = TA.unpackBits(b, WB.length); if (!G.pend || e > G.pend.e) G.pend = { w, e }; else if (e === G.pend.e) w.forEach((v, i) => { if (v) G.pend.w[i] = 1; }); return; } if (!FPS() || e < (G.epoch || 0)) return; if (e > (G.epoch || 0)) { G.epoch = e; begin(null, true); toast('Şantiye baştan kuruldu'); }
  const w = TA.unpackBits(b, WB.length), ch = []; for (let i = 0; i < w.length; i++) if (w[i] && !WB[i]) ch.push(i); if (!ch.length) return; for (const i of ch) WB[i] = 1; netNew = true; const touched = new Set(), cells = []; let rvc = false;
  for (const i of ch) { if (i < oR) touched.add(partAt[i]); else if (i < oP) rvc = true; else if (i < oW) cells.push(i - oP); }
  let any = false; for (const p of touched) { if (p.stage !== G.stage || G.mode !== 'build') continue; any = true; if (ch.includes(p.off)) { if (G.hook?.p === p && G.hook.phase !== 'set') reassign(G.hook, p); if (G.held?.list.includes(p)) { G.held.list.splice(G.held.list.indexOf(p), 1); if (!G.held.list.length) G.held = null; showHeld(); } if (p.onFloor) lift(p); p.taken = false; if (!p.baked) place(p, p.home.clone().add(V(0, 1.4, 0)), p.q.clone()); } if (done(p)) G.placed.add(p.id); }
  if (any) { clearPv(); refreshGhosts(); deliver(); updateSolids(); rebuildBolts(); if (parts.filter(q => !q.baked && done(q) && !q.moving).length > 26) bake(); after1(); }
  if (rvc && rv && G.mode === 'rivet') for (const r of rv.list) if (WB[oR + r.k]) rivetDone(r); if (cells.length && G.mode === 'paint' && pt) paintCells(cells); if (G.mode === 'wire' && WB[oW]) wireSolved(); if (G.mode === 'open' && WB[oW + 1]) cutRibbon(); if (G.mode === 'wait' && G.next != null && stageDone(G.next)) { const n = G.next; later(.4, () => { if (G.next === n && G.mode === 'wait') startStage(n); }); } ui(); save();
}
function reassign(h, p) { const q = parts.find(o => o.kind === p.kind && !seated(o) && !o.onFloor && o !== p); if (q) { h.p = q; q.obj.visible = true; } else { G.hook = null; G.sling = null; toast('Bu parçayı ekip arkadaşın taktı'); } }
function avatar(o) { let a = avatars.get(o.id); if (a) return a; const h = TA.human({ worker: true, vest: 0xc85a1a, helm: new T.Color(o.color).getHex(), skin: o.id.charCodeAt(0), shadow: true }), g = new T.Group(); g.add(h.g); const bk = hall.crane.basket.clone(); bk.visible = false; g.add(bk); const cg = new T.Mesh(hall.crane.cables[0].geometry, M.dark); cg.visible = false; scene.add(cg); const tag = TA.nameTag(o.name, o.color); tag.position.y = 2.25; g.add(tag); scene.add(g); a = { g, h, bk, cg, tag, name: o.name, f: 0, px: o.x, pz: o.z, load: null, li: -1, sl: null }; g.position.set(o.x, o.y, o.z); avatars.set(o.id, a); return a; }
function dressUp(a, [hand, belt, n]) { if (a.belt) a.h.body.remove(a.belt); if (a.tool) a.h.hand.remove(a.tool); a.tool = null; const id = TL[hand]?.id; a.belt = TA.beltMesh(belt.map(i => TL[i]?.id).filter(Boolean), id, n); a.belt.position.y = .985; a.h.body.add(a.belt); if (id) { a.tool = TA.toolMesh(id); a.tool.traverse(o => o.castShadow = true); a.tool.position.set(0, -.285, .03); a.tool.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0))); a.h.hand.add(a.tool); } if (!a.lamp) { a.lamp = new T.Mesh(new T.SphereGeometry(.03, 12, 8), new T.MeshBasicMaterial({ color: 0xfff3cf, fog: false })); a.lamp.position.set(0, 1.7, .14); a.h.body.add(a.lamp); } }
function dropAvatar(id) { const a = avatars.get(id); if (!a) return; scene.remove(a.g, a.cg); if (a.load) ship.remove(a.load); if (a.sl) scene.remove(a.sl); avatars.delete(id); syncTaken(); }
function syncTaken() { const s = new Set(); for (const o of TA.Net.peers.values()) if (o.load && parts[o.load.i]) s.add(parts[o.load.i]); for (const p of parts) { const t = s.has(p); if (t === !!p.taken) continue; p.taken = t; if (p.onFloor) { p.obj.visible = !t; if (t) lift(p); } dirty = true; } if (G.mode === 'build') { deliver(); updateSolids(); } }
function updateAvatars(dt) {
  for (const o of TA.Net.peers.values()) { const a = avatar(o), k = 1 - Math.exp(-dt * 9), g = a.g.position; const ox = g.x, oz = g.z; if (Math.hypot(o.x - g.x, o.z - g.z) > 40) g.set(o.x, o.y, o.z); g.x += (o.x - g.x) * k; g.y += (o.y - g.y) * k; g.z += (o.z - g.z) * k; const v = Math.min(6, Math.hypot(g.x - ox, g.z - oz) / Math.max(dt, .001)); let dy = o.yaw + Math.PI - a.h.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.h.g.rotation.y += dy * k; a.f += v * dt * 2.6; a.h.pose(a.f, o.fly ? 0 : Math.min(1.2, v / 2.2), o.act === 2 || o.load && !o.load.set ? 1 : o.gear[0] >= 0 ? .5 : 0, dt); { const gk = o.gear.join('|'); if (gk !== a.gk) { a.gk = gk; dressUp(a, o.gear); } if (a.lamp) a.lamp.visible = !!o.gear[3]; } a.bk.visible = o.fly; a.bk.rotation.y = o.yaw; a.cg.visible = o.fly; if (o.fly) { const y0 = g.y + 4.5; a.cg.position.set(g.x, (y0 + TA.CRANE_Y) / 2, g.z); a.cg.scale.y = TA.CRANE_Y - y0; }
    if (a.name !== o.name) { a.g.remove(a.tag); a.tag = TA.nameTag(o.name, o.color); a.tag.position.y = 2.25; a.g.add(a.tag); a.name = o.name; }
    const L = o.load && !o.load.hand ? o.load : null, idx = L ? L.i + (L.set ? 1e4 : 0) : -1; if ((o.load ? o.load.i : -1) !== a.ti) { a.ti = o.load ? o.load.i : -1; syncTaken(); } if (idx !== a.li) { if (a.load) ship.remove(a.load); a.load = null; a.li = idx; if (L && parts[idx % 1e4]) { a.load = new T.Group(); if (!L.set) parts[idx % 1e4].inner.children.forEach(m => m.isMesh && a.load.add(new T.Mesh(m.geometry, m.material))); a.load.children.forEach(m => m.castShadow = true); a.load.position.copy(s2(V(L.x, L.y, L.z))); ship.add(a.load); if (!a.sl) { const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(new Float32Array(30), 3)); a.sl = new T.LineSegments(sg, hall.crane.slings.material); a.sl.frustumCulled = false; scene.add(a.sl); } } }
    if (a.sl) a.sl.visible = !!a.load; if (a.load) { const p = parts[idx % 1e4]; if (L.set) a.load.position.copy(p.home); else a.load.position.lerp(s2(V(L.x, L.y, L.z)), k); const qy = yaw(L.yaw); { const g = p.sym === 4 && nearestSlot(p.kind, V(L.x, L.y, L.z)); a.load.quaternion.slerp(p.sym === 4 ? (g ? g.p.q : p.q) : qy, k); } const c = w2(a.load.position), hh = p.size.y / 2, sx = Math.min(p.size.x * .36, 9), sz = Math.min(p.size.z * .36, 5), at = a.sl.geometry.attributes.position, tp = V(c.x, c.y + hh + 4.5, c.z); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([i, j], n) => { const q = V(i * sx, hh * .72, j * sz).applyQuaternion(qy).add(c); at.setXYZ(n * 2, tp.x, tp.y, tp.z); at.setXYZ(n * 2 + 1, q.x, q.y, q.z); }); at.setXYZ(8, tp.x, tp.y, tp.z); at.setXYZ(9, tp.x, TA.CRANE_Y, tp.z); at.needsUpdate = true; }
    if (o.ping && o.ping[3] !== a.pt) { if (a.pt !== undefined || o.ping[3]) { a.pt = o.ping[3]; showPing(o.ping, o.name, o.color); } } }
}
let pingO = null; function showPing(p, name, color) { if (pingO) scene.remove(pingO.g); const g = new T.Group(), m = new T.Mesh(new T.CylinderGeometry(.25, .25, 40, 14, 1, true), new T.MeshBasicMaterial({ color, transparent: true, opacity: .35, depthWrite: false, fog: false, blending: T.AdditiveBlending })); m.position.y = 20; g.add(m); const t = TA.nameTag(name + ': burası', color); t.position.y = 2.6; g.add(t); g.position.set(p[0], p[1], p[2]); scene.add(g); pingO = { g, t: 7 }; TA.sfx.chime(); }
function ping() { if (!mp()) return; aimRay(); const o = ray.ray.origin, d = ray.ray.direction; let t = d.y < -.01 ? Math.min(140, -o.y / d.y) : 30; const g = G.target; const at = g?.type === 'part' ? g.p.floor : g?.type === 'bolt' ? bolts[g.k].pos : o.clone().addScaledVector(d, t); G.pn = (G.pn || 0) + 1; G.ping = [rd(at.x), rd(at.y), rd(at.z), G.pn]; showPing(G.ping, me.n, me.c); }
/* ---------- Odalar: kod üret, koda katıl ---------- */
const SITE = 'https://henesgenc.github.io/titanik-atolyesi/';
const NETMSG = { yok: 'Bu kodla açık bir oda bulunamadı. Kodu kontrol et, oda sahibinin oyunu açık olsun ve ikiniz de sayfayı yenileyin.', kalabalik: 'Oda dolu. En çok sekiz kişi oynayabilir.', dolu: 'Bu kod şu an kullanılıyor. Yeniden dene.', sunucu: 'Oda sunucularının hiçbirine ulaşılamadı. Bu ağ engelliyor olabilir, mobil veriyle dene.', baglanti: 'Odaya bağlanılamadı. İnternetini kontrol edip yeniden dene.', tarayici: 'Bu tarayıcı birlikte oynamayı desteklemiyor. Güncel Chrome, Edge, Firefox ya da Safari dene.', claude: 'Bu görünümde oda açılamıyor. Oyunu kendi sitesinden aç: ' + SITE.slice(8),
  baskasi: 'Bu kod Claude içindeki sayfada açılmış, buradan girilemez. Oda sahibi odayı bu sitede kurmalı.', siteden: 'Bu kod oyunun sitesinde açılmış, Claude içinden girilemez. Şu adresi aç: ' + SITE.slice(8) };
const inClaude = !!window.claude?.use, whoForm = `<label for="nick">Adın<input id="nick" type="text" maxlength="16" autocomplete="off" spellcheck="false"></label><div class="fr"><b>Baret rengi</b><div class="cols" id="cols" role="group" aria-label="Baret rengi">${COLORS.map((c, i) => `<button type="button" data-c="${c}" style="background:${c}" aria-label="${['Sarı', 'Turuncu', 'Mavi', 'Yeşil', 'Beyaz', 'Mor'][i]}"></button>`).join('')}</div></div>`;
function wireWho() { const n = $('nick'), paint = () => [...$('cols').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.c === me.c)); n.value = me.n === 'Usta' ? '' : me.n; n.placeholder = 'Usta'; n.oninput = () => { me.n = TA.Net.clean(n.value, 16) || 'Usta'; }; $('cols').onclick = e => { const c = e.target.dataset?.c; if (c) { me.c = c; paint(); } }; paint(); }
const keepWho = () => { try { localStorage.setItem(WHO, JSON.stringify(me)); } catch {} };
const paceForm = () => `<div class="fr"><b>Tempo</b><div class="seg" id="pace" role="group" aria-label="Tempo">${PACES.map((p, i) => `<button type="button" data-i="${i}" aria-pressed="${i === G.pace}"><b>${p.n}</b><span>${p.d}</span></button>`).join('')}</div></div>`;
const wirePace = () => { $('pace').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; G.pace = +b.dataset.i; [...$('pace').children].forEach((x, i) => x.setAttribute('aria-pressed', i === G.pace)); }; };
function newGame() { dialog(`<h2>Yeni gemi</h2><p>Kızakta boş bir omurga yeri ve 530 parça var.</p>${paceForm()}`, [['İnşaya başla', () => { G.coop = false; lock(); begin(null); }], ['Vazgeç', null, true]], () => closeDlg()); wirePace(); }
function hostDialog() {
  const s = load(SAVE_MP), old = s?.code && s.free !== true; dialog(`<h2>Oda kur</h2><p>Sana beş harflik bir kod verilir. Kodu alan arkadaşların gemini seninle birlikte kurar.</p>${inClaude ? `<p><b>Başka bilgisayardan katılacak varsa</b> odayı burada değil, <a href="${SITE}" target="_blank" rel="noopener">oyunun sitesinde</a> kur.</p>` : ''}${whoForm}${paceForm()}${old ? `<p class="sm">Son odan ${s.code}: ${STAGES[s.stage].name} bölümünde kalmıştı.</p>` : ''}`, [['Yeni oda kur', () => hostRoom()], ...(old ? [[`${s.code} odasını sürdür`, () => hostRoom(s), true]] : []), ['Vazgeç', null, true]], () => closeDlg()); wireWho(); wirePace();
}
function joinDialog(code = '') {
  dialog(`<h2>Koda katıl</h2><p>Arkadaşının verdiği beş harflik oda kodunu yaz.</p><label for="code">Oda kodu<input id="code" class="big" type="text" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text"></label>${whoForm}<p class="err" id="jerr" role="alert"></p>`, [['Odaya katıl', () => { const c = TA.Net.fixCode($('code').value); if (c.length !== 5) { $('jerr').textContent = 'Kod beş harf ya da rakam olmalı.'; $('code').focus(); return true; } const no = inClaude ? c[0] !== 'C' && 'siteden' : c[0] === 'C' && 'baskasi'; if (no) { $('jerr').textContent = NETMSG[no]; return true; } joinRoom(c); }, false, true], ['Vazgeç', null, true]], () => closeDlg()); wireWho(); const i = $('code'); i.value = code; i.oninput = () => { const v = TA.Net.fixCode(i.value); if (v !== i.value) i.value = v; $('jerr').textContent = ''; }; if (!touch || !code) i.focus();
}
const waitDlg = (t, x) => { dialog(`<h2>${t}</h2><p>${x}</p><div class="spin" role="progressbar" aria-label="${t}"></div>`, [['İptal', () => { netTok++; G.joining = false; TA.Net.stop(); }, true]], null); }; let netTok = 0;
const netCb = {
  joined: o => { if (!G.joining) { toast(o.name + ' şantiyeye geldi', 'ok'); TA.sfx.chime(); say(null, o.name + ' odaya katıldı'); } ui(); }, left: o => { if (!G.joining) say(null, o.name + ' ayrıldı'); dropAvatar(o.id); ui(); }, world: onWorld, chat: (o, m) => { say(o, m); TA.sfx.click(); },
  status: s => { if (s === 'kopuk') toast('Bağlantı koptu, yeniden deneniyor', 'bad'); else if (s === 'bitti') { for (const id of [...avatars.keys()]) dropAvatar(id); toast('Bağlantı koptu. İlerlemen kayıtlı, tek başına sürdürebilirsin', 'bad'); } else toast('Yeniden bağlandın', 'ok'); ui(); }
};
async function hostRoom(s) {
  keepWho(); G.pend = null; G.joining = true; const tok = ++netTok; waitDlg('Oda kuruluyor', 'Kod alınıyor.'); let code = s?.code || TA.Net.newCode(), err;
  for (let k = 0; k < 4; k++) { try { await TA.Net.start(code, true, netCb); err = null; break; } catch (e) { err = e; if (e.code !== 'dolu') break; if (s) return joinRoom(code); code = TA.Net.newCode(); } if (tok !== netTok) return; }
  if (tok !== netTok) return; G.joining = false; if (err) return netFail(err, hostDialog); G.coop = true; closeDlg(); if (s) G.pace = s.pace ?? G.pace; begin(s || null); save(); TA.Net.send(1, netState, true); roomDialog(true);
}
async function joinRoom(code) {
  keepWho(); G.pend = null; G.joining = true; const tok = ++netTok; waitDlg('Bağlanılıyor', `${code} odası aranıyor.`);
  try { await TA.Net.start(code, false, netCb); } catch (e) { if (tok !== netTok) return; G.joining = false; return netFail(e, () => joinDialog(code)); }
  for (let k = 0; k < 40 && !G.pend && TA.Net.on; k++) await new Promise(r => setTimeout(r, 100)); if (tok !== netTok) return; G.joining = false; if (!TA.Net.on) return netFail({ code: 'baglanti' }, () => joinDialog(code));
  const o = [...TA.Net.peers.values()].find(o => o.pace >= 0); if (o) G.pace = clamp(o.pace | 0, 0, PACES.length - 1); G.coop = true; closeDlg(); { const old = load(SAVE_MP), w = G.pend ? fromWorld(G.pend.w, G.pend.e) : null, ec = old?.code === code ? old.eco : freshEco(); if (w) { w.eco = ec; begin(w); } else begin(null); } G.pend = null; toast(`${code} odasındasın`, 'ok'); TA.Net.send(1, netState, true); lock(); ui();
}
function netFail(e, back) { if (e.code === 'iptal' || G.mode !== 'title') return closeDlg(); dialog(`<h2>Olmadı</h2><p>${NETMSG[e.code] || NETMSG.baglanti}</p>`, [['Yeniden dene', back], ['Ana menü', null, true]], () => closeDlg()); }
/* Gelen bit dizisinden hangi bölümde kalındığını bul */
function fromWorld(w, e) { const keep = WB; WB = w; let st = 0; while (st < 10 && stageDone(st)) st++; const step = st === 2 && parts.every(p => p.stage !== 2 || done(p)) ? 1 : 0; WB = keep; return { v: 2, b: TA.packBits(w), n: w.length, e, stage: Math.min(st, 9), step, done: Array(Math.min(st, 9)).fill(3), time: 0, mist: 0, hints: 0, free: st > 9 }; }
async function copy(text, b) { let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch { try { const t = document.createElement('textarea'); t.value = text; $('dlgB').append(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch {} } b.textContent = ok ? 'Kopyalandı' : 'Kopyalanamadı'; setTimeout(() => b.isConnected && (b.textContent = b.dataset.t), 1600); }
function roomDialog(fresh) {
  const code = TA.Net.code, link = location.href.split('#')[0] + '#' + code; if (!code) return;
  dialog(`<h2>${fresh ? 'Odan hazır' : 'Oda ' + code}</h2><p>${fresh ? 'Bu kodu arkadaşlarına gönder. Ana menüden Koda katıl deyip yazmaları yeterli.' : 'Arkadaşların bu kodla sonradan da katılabilir.'}</p><div class="code">${[...code].map(c => `<i>${c}</i>`).join('')}</div><div class="cp"><button type="button" class="btn alt" id="cpC" data-t="Kodu kopyala">Kodu kopyala</button>${inClaude ? '' : '<button type="button" class="btn alt" id="cpL" data-t="Davet bağlantısını kopyala">Davet bağlantısını kopyala</button>'}</div><table class="brd"><thead><tr><th>Şantiyedekiler</th><th>Parça</th><th>Cıvata</th></tr></thead><tbody id="brd"></tbody></table>${inClaude ? '<p class="sm">Claude içinde açılan odaya yalnız Claude\'da bu sayfayı açan, giriş yapmış kişiler katılabilir. Başka bilgisayardaki arkadaşların için odayı ' + SITE.slice(8) + ' adresinde kur.</p>' : ''}`, [[fresh ? 'Şantiyeye gir' : 'Oyuna dön', null], ...(fresh ? [] : [['Odadan ayrıl', () => toTitle(), true]])], () => closeDlg());
  $('cpC').onclick = e => copy(code, e.target); if ($('cpL')) $('cpL').onclick = e => copy(link, e.target); board();
}
function board() { const b = $('brd'); if (!b) return; const L = [{ name: me.n + ' (sen)', color: me.c, score: G.my }, ...TA.Net.peers.values()].sort((a, b) => b.score[0] - a.score[0]); b.textContent = ''; for (const o of L) { const r = b.insertRow(), c = r.insertCell(), d = document.createElement('i'); d.style.background = o.color; c.append(d, o.name); r.insertCell().textContent = o.score[0]; r.insertCell().textContent = o.score[1]; } }
/* Sohbet: Enter ile yaz */
function say(o, m) { const f = $('feed'), p = document.createElement('p'); if (o) { const b = document.createElement('b'); b.textContent = o.name + ': '; b.style.color = o.color; p.append(b); } else p.className = 'sys'; p.append(m); f.append(p); while (f.children.length > 6) f.firstChild.remove(); setTimeout(() => p.classList.add('old'), 9000); setTimeout(() => p.remove(), 9600); }
function openChat() { if (!mp() || busy()) return; releaseAll(); $('chat').hidden = false; $('chatI').value = ''; $('chatI').focus(); }
function closeChat(send) { const m = TA.Net.clean($('chatI').value, 120); $('chat').hidden = true; cv.focus({ preventScroll: true }); if (send && m) { G.said = [(G.said?.[0] || 0) + 1, m]; say({ name: me.n, color: me.c }, m); } }
$('chat').onsubmit = e => { e.preventDefault(); closeChat(true); }; $('chatI').onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); closeChat(false); } }; $('bChat').onclick = openChat; $('bRoom').onclick = () => roomDialog(false);

/* ---------- Ana menü ve ayarlar ---------- */
function applySet(first) {
  sens = set.sens; TA.sfx.volume(set.vol, set.mus); G.hqUser = set.q !== 'oto'; const base = devicePixelRatio || 1; if (post) post.useAO = set.q !== 'orta' && set.q !== 'dusuk'; G.hq = set.q === 'oto' ? !TA.LOW : set.q !== 'dusuk'; dpr = set.q === 'dusuk' ? Math.min(base, .8) : set.q === 'orta' ? Math.min(base, 1) : Math.min(base, touch ? 1.4 : 1.6); renderer.setPixelRatio(dpr); resize(); dirty = true; if (!first) try { localStorage.setItem(PREF, JSON.stringify(set)); } catch {}
}
function settings(back) {
  const r = (id, t, v, a, b) => `<label for="${id}">${t}<input type="range" id="${id}" min="${a}" max="${b}" value="${v}"></label>`;
  dialog(`<h2>Ayarlar</h2>${r('sVol', 'Ses', Math.round(set.vol * 100), 0, 100)}${r('sMus', 'Müzik', Math.round(set.mus * 100), 0, 100)}${r('sSens', 'Bakış hızı', Math.round(set.sens * 100), 30, 250)}${r('sFov', 'Görüş açısı', set.fov, 55, 90)}<label class="ck"><input type="checkbox" id="sInv" ${set.inv ? 'checked' : ''}>Dikey bakışı ters çevir</label><div class="fr"><b>Görüntü</b><div class="seg s4" id="sQ" role="group" aria-label="Görüntü kalitesi">${[['oto', 'Otomatik'], ['dusuk', 'Düşük'], ['orta', 'Orta'], ['yuksek', 'Yüksek']].map(([k, n]) => `<button type="button" data-q="${k}" aria-pressed="${k === set.q}"><b>${n}</b></button>`).join('')}</div></div><p class="sm">Oyun takılıyorsa görüntüyü Düşük yap.</p>`, [['Tamam', back || null]], () => { closeDlg(); back && back(); });
  for (const [id, k, d] of [['sVol', 'vol', 100], ['sMus', 'mus', 100], ['sSens', 'sens', 100], ['sFov', 'fov', 1]]) $(id).oninput = e => { set[k] = e.target.value / d; TA.sfx.start(); applySet(); }; $('sInv').onchange = e => { set.inv = e.target.checked; applySet(); };
  $('sQ').onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; set.q = b.dataset.q; [...$('sQ').children].forEach(x => x.setAttribute('aria-pressed', x === b)); applySet(); };
}
function menu() {
  const s = load(), has = s && (s.stage > 0 || s.placed?.length || s.v === 2 && /[^A]/.test(s.b || '')); $('resume').hidden = !has; $('start').hidden = $('coop').hidden = $('join').hidden = $('mini').hidden = false; $('start').textContent = 'Yeni oyun'; $('start').classList.toggle('alt', !!has);
  if (has) { $('resume').innerHTML = `Devam et<small>${s.free ? 'Müze açık' : STAGES[s.stage].name}</small>`; $('resume').onclick = () => { G.coop = false; G.pace = s.pace ?? 1; lock(); begin(s); cv.focus(); }; }
}
$('start').onclick = newGame; $('coop').onclick = hostDialog; $('join').onclick = () => joinDialog(); $('bSet').onclick = () => settings(); $('bHow').onclick = () => help();
function toTitle() {
  save(); TA.Net.stop(); for (const id of [...avatars.keys()]) dropAvatar(id); if (pingO) { scene.remove(pingO.g); pingO = null; } G.coop = false; G.next = null; G.ending = null; tour = null; anims.length = 0; clearGhosts(); clearRivets(); rv = null; hall.ribbon.visible = false; hall.ropes.visible = false; $('wire').hidden = true; $('chat').hidden = true; $('coach').hidden = true; $('feed').textContent = ''; beamT = 0; beam.visible = false; $('level').hidden = true;
  WB.fill(1); G.placed = new Set(parts.map(p => p.id)); rebuild(true); setPaint(true); hall.setNight(0); setPower(0); hall.setCrowd(0); hall.setCrowd(14, true); hall.path = { x: 70, z: 48, a: 30, b: 8 }; bolts = []; boltM.count = 0; unlock(); $('title').hidden = false; setMode('title'); bake(); resize(); titleShot(); Object.assign(cam, goal); menu();
}
if (!inClaude) addEventListener('hashchange', () => { const c = TA.Net.fixCode(location.hash.slice(1)); if (c.length === 5 && G.mode === 'title') joinDialog(c); });

/* ---------- İlk parça eğitimi ---------- */
const COACH = [
  ['Sağdaki <b>alet duvarına</b> git, cırcırlı anahtarı <kbd>E</kbd> ile kemerine tak', 'Sağdaki alet duvarına git, cırcırlı anahtarı al', () => has('anahtar') || has('havali')],
  ['İşaretli kirişe yürü, <kbd>E</kbd> ile vince bağla', 'İşaretli kirişe yürü, Al ile vince bağla', () => G.hook],
  ['Yük yuvasına gidiyor. <kbd>F</kbd> ile sepete bin, peşinden uç. <kbd>Boşluk</kbd> yükseltir, <kbd>C</kbd> alçaltır', 'Yük yuvasına gidiyor. Sepet ile yüksel ve peşinden git', () => G.hook?.phase === 'set' || G.hook?.phase === 'hover' && G.hook.pos.distanceTo(camera.position) < 40],
  ['Yüke bak ve <kbd>E</kbd> ile kumandayı al', 'Yüke bak ve düğmeye basıp kumandayı al', () => G.hook?.ctl || G.hook?.phase === 'set'],
  ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> kaydırır, <kbd>C</kbd> indirir, <kbd>R</kbd> çevirir. Hiçbir yere çarpmadan yuvaya yaklaş, tuşu bırakınca oturur', 'Çubukla kaydır, Aşağı ile indir, Çevir ile döndür. Çarpmadan yaklaş, bırakınca oturur', () => G.hook?.phase === 'set'],
  ['Parça hâlâ vinçte asılı. <kbd>1</kbd> ile anahtarı kemerden çıkar, sarı cıvataya yaklaş, <b>sol tuşu basılı tut ve ibre yeşile gelince bırak</b>', 'Parça hâlâ vinçte asılı. Kemerden anahtarı seç, cıvataya yaklaş, düğmeyi basılı tut ve yeşilde bırak', () => G.placed.size > (G.coach0 || 0) || !G.hook && parts.some(p => p.stage === 0 && seated(p) && !p.wasOn && tight(p) >= 1)],
  ['Kanca çözüldü. Kalan cıvataları da sık, yoksa parça tamam sayılmaz', 'Kanca çözüldü. Kalan cıvataları da sık', () => G.placed.size > (G.coach0 || 0)],
  ['İlk yevmiyeni aldın. Tezgâhta aletini ve kemerini geliştir. Cıvatan bitince <b>CIVATA + HAVA</b> arabalarına uğra', 'İlk yevmiyeni aldın. Tezgâhta aletini geliştir, cıvatan bitince arabalara uğra', () => false]
];
let coachT = 0; const startCoach = () => { let seen = 0; try { seen = localStorage.getItem(LESSON + '2'); } catch {} G.coach = seen || G.stage !== 0 || G.placed.size > 2 ? -1 : 0; G.coach0 = G.placed.size; parts.forEach(p => p.wasOn = seated(p)); coachT = 0; };
function updateCoach(dt) {
  const el = $('coach'), L = COACH.length - 1; if (!(G.coach >= 0) || G.mode !== 'build') { el.hidden = true; return; } if (G.coach >= 2 && G.coach <= 4 && !G.hook) G.coach = 1; if (G.coach < L && G.placed.size > (G.coach0 || 0)) G.coach = L; else if (COACH[G.coach][2]()) { G.coach++; TA.sfx.click(); }
  if (G.coach === L && (coachT += dt) > 12) { G.coach = -1; try { localStorage.setItem(LESSON + '2', '1'); } catch {} el.hidden = true; return; } el.hidden = busy() || G.noui; const h = `<small>${G.coach < L ? `Adım ${G.coach + 1} / ${L}` : 'Tamam'}</small>${COACH[G.coach][touch ? 1 : 0]}`; if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
}
/* Ekip yardımı: tempo ayarına göre sen bir parça bitirince ekip birkaç tane daha takar */
function assist() {
  const n = PACES[G.pace].h + eco.sk.usta, st = G.stage; for (let k = 0; k < n; k++) later(1.1 + k * .7, () => { if (G.mode !== 'build' || G.crew || G.stage !== st) return; const mine = new Set([G.hook?.p, ...(G.held?.list || [])]), p = stageParts().find(p => isOpen(p) && !p.taken && !p.moving && !mine.has(p)); if (!p) return; if (p.onFloor) { lift(p); updateSolids(); } setBit(p.off); for (let i = 0; i < p.bolts.length; i++) setBit(p.off + 1 + i); const ap = Sol.approach(p); place(p, p.home.clone().add(V(...ap.d).multiplyScalar(4)), p.q.clone()); rebuildBolts(); partDone(p, true); save(); });
}

/* ---------- Girdi ---------- */
let locked = false, lockFail = false, everLocked = false, own = false;
function lock() { if (touch || lockFail || locked) return; try { const r = cv.requestPointerLock(); r?.catch?.(lockErr); } catch { lockErr(); } }
function lockErr() { if (everLocked) return; lockFail = true; document.body.classList.add('free'); if (FPS()) toast('Bakmak için sürükle, kullanmak için tıkla'); }
function unlock() { if (locked) { own = true; document.exitPointerLock?.(); } }
document.addEventListener('pointerlockerror', lockErr);
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === cv; if (locked) { everLocked = true; own = false; } else { releaseAll(); if (was && !own && FPS() && !busy()) pause(); own = false; } });
function releaseAll() { for (const k in keys) keys[k] = 0; trigger = false; wk.jx = wk.jz = wk.jy = 0; TA.sfx.loop('spray', false); TA.sfx.loop('crane', false); }
const HELP = () => touch ? `<ul><li><b>Yürü, bak</b><span>Soldaki çubuk, ekranda sürükle</span></li><li><b>Alet</b><span>Alet duvarından al. Kemerdeki simgeye dokununca eline gelir.</span></li><li><b>Büyük parça</b><span>Vince bağla, yuvasına çarpmadan sür, bırakınca oturur.</span></li><li><b>Cıvata</b><span>Parça vinçteyken sık: düğmeyi basılı tut, yeşilde bırak.</span></li><li><b>Atölye</b><span>Sayaçlara dokun, tezgâhta yükselt.</span></li></ul>`
  : `<ul><li><b>Alet</b><span>Alet duvarından <kbd>E</kbd> ile kemerine tak. <kbd>1</kbd> <kbd>2</kbd> ile çıkar, yine basınca kemere koy.</span></li><li><b>Büyük parça</b><span><kbd>E</kbd> ile vince bağla. Yetişince <kbd>E</kbd> ile kumandayı al, <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, <kbd>Boşluk</kbd> ve <kbd>C</kbd> ile sür, <kbd>R</kbd> ile çevir. Gemiye ve diğer parçalara çarpar.</span></li><li><b>Cıvata</b><span>Parça vinçte asılıyken sık. Sol tuşu basılı tut, ibre yeşildeyken bırak. Yarısı sıkılınca kanca çözülür.</span></li><li><b>Kese ve hava</b><span>Biterse CIVATA + HAVA arabasında <kbd>E</kbd>.</span></li><li><b>Atölye</b><span><kbd>K</kbd> ile bak, tezgâhta şilinle yükselt, ustalık puanıyla yetenek seç.</span></li><li><b>Sepet</b><span><kbd>F</kbd> biner ve iner, <kbd>Boşluk</kbd> yükselir, <kbd>C</kbd> alçalır.</span></li><li><b>Diğer</b><span><kbd>G</kbd> geri koy, <kbd>H</kbd> ipucu, <kbd>T</kbd> kalanını ekibe bırak, <kbd>L</kbd> lamba, <kbd>Z</kbd> yer göster, <kbd>Enter</kbd> yaz, <kbd>Tab</kbd> oda</span></li></ul>`;
const help = () => dialog(`<h2>Nasıl oynanır</h2>${HELP()}<p>Çarpma, sıyrılan diş, ipucu ve kaçan perçin yıldız düşürür.</p>`, [[FPS() ? 'Oyuna dön' : 'Tamam', null]], () => closeDlg());
const restart = () => dialog('<h2>Baştan kurulsun mu?</h2><p>Şimdiki gemi sökülür ve bu kayıt silinir.' + (mp() ? ' Odadaki herkes baştan başlar.' : '') + '</p>', [['Vazgeç', null], ['Sök ve başla', () => { G.epoch = (G.epoch || 0) + 1; G.my = [0, 0]; begin(null); save(); }, true]], () => closeDlg());
function pause() { if (!FPS()) return; const c = mp(); dialog(`<h2>${c ? 'Menü' : 'Duraklatıldı'}</h2><p>${c ? 'Oyun arkada sürüyor. ' : ''}İlerlemen bu tarayıcıda kendiliğinden kaydedilir.</p>`, [['Oyuna dön', null], ...(c ? [['Oda ve kod', () => roomDialog(false), true]] : []), ['Atölye', shop, true], ['Alet duvarına dön', () => fade(() => { if (G.hook?.ctl) toggleCtl(); Object.assign(wk, START, { x: 33.5, z: 86, yaw: -.3 }); ui(); }), true], ['Ayarlar', () => settings(pause), true], ['Nasıl oynanır', help, true], ...(!c || TA.Net.hosting() ? [['Baştan kur', restart, true]] : []), [c ? 'Odadan ayrıl' : 'Ana menü', toTitle, true]], () => closeDlg()); }
$('bMenu').onclick = pause; $('bSound').onclick = () => { TA.sfx.start(); $('bSound').setAttribute('aria-pressed', TA.sfx.toggle()); };
function key(k, shift) {
  if (k === 'm') return $('bSound').click(); if (k === 'enter' && mp()) return openChat(); if (G.noui) { G.noui = false; return ui(); }
  if (k === 'enter' && G.next != null && G.mode === 'wait') return startStage(G.next); if (k === 'e') return act(); if (k === 'z') return ping(); if (k === 'r') return rotate(shift ? -1 : 1); if (k === 'g') return putBack(); if (k === 'f') return G.hook?.ctl ? toggleCtl() : toggleFly(); if (k === 'q') return nextItem(); if (k === 't') return crew(); if (k === 'h') return hint();
  if (G.mode === 'paint' && /^p[123]$/.test(k)) return pickPaint(+k[1] - 1); if (/^[1-6]$/.test(k) && eco.belt[+k - 1]) return drawTool(eco.belt[+k - 1]); if (k === 'k') return shop(); if (k === 'l') { if (!eco.up.lamba) return toast('Baret lambasını tezgâhtan alabilirsin'); lamp(!lampOn); TA.sfx.click(); return; }
  if (G.mode === 'free') { if (k === 'x') { exGoal = exGoal ? 0 : 1; TA.sfx.lever(); } if (k === 'n') { const a = hall.night, b = a > .5 ? 0 : 1; tween(1.4, t => { hall.setNight(lerp(a, b, t)); setPower(lerp(.35, 1, lerp(a, b, t))); }, { end: ui }); TA.sfx.click(); } if (k === 'b') toDeck(); if (k === 'p') { unbake(); parts.forEach(p => { if (p.spinC) p.spin = 16; }); G.spinning = true; TA.sfx.lever(); } if (k === 'v') horn(); if (k === 'u') { G.noui = true; toast('Arayüz için bir tuşa bas'); } ui(); }
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (document.activeElement === $('chatI')) return;
  if (!$('dlg').hidden) { if (k === 'enter' && document.activeElement?.type === 'text') { e.preventDefault(); return $('dlgB').querySelector('.rw .btn').click(); } if (k === 'escape' && $('dlg').onEsc) $('dlg').onEsc(); if (k === 'tab') { const b = [...$('dlgB').querySelectorAll('button,input')], i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length]?.focus(); } return; }
  if (!$('wire').hidden) { if (k === 'escape' && G.mode === 'wire') { $('wire').hidden = true; ui(); } return; }
  if (!FPS() || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (k === 'enter' && document.activeElement?.tagName !== 'BUTTON') e.preventDefault(); keys[e.code] = 1; if (e.repeat) return;
  if (k === 'tab') { e.preventDefault(); if (mp()) roomDialog(false); return; } if (k === 'escape') { if (!locked) pause(); return; } if (k === 'e' && holdable()) { trigger = true; return; } if (k === 'enter' && document.activeElement?.tagName === 'BUTTON') return; key(k, e.shiftKey);
});
addEventListener('keyup', e => { keys[e.code] = 0; if (e.key.toLowerCase() === 'e') trigger = false; }); addEventListener('blur', releaseAll);
document.addEventListener('mousemove', e => { if (!locked || !FPS() || busy()) return; const dx = e.movementX, dy = e.movementY; if (Math.hypot(dx, dy) > 420) return; /* bazı tarayıcıların ani sıçramaları */ turnLook(dx, dy, .0021); swayX -= dx * .00025; swayY += dy * .00025; });
cv.addEventListener('contextmenu', e => e.preventDefault());
const holdable = () => G.mode === 'paint' && G.tool === 'boya' && !['tool', 'bench', 'supply', 'draw'].includes(G.target?.type) || G.target?.type === 'bolt' && isWrench(G.tool), press = () => { if (holdable()) trigger = true; else act(); }, drags = new Map();
cv.addEventListener('pointerdown', e => {
  if (!FPS() || busy()) return; if (e.pointerType === 'touch' && !touch) { touch = true; ui(); }
  if (e.pointerType === 'mouse') { touch = false; if (locked) { if (e.button === 2) rotate(1); else if (e.button === 0) press(); return; } if (!lockFail) return lock(); if (e.button === 0 && holdable()) { trigger = true; return; } }
  try { cv.setPointerCapture(e.pointerId); } catch {} drags.set(e.pointerId, { x: e.clientX, y: e.clientY, m: 0, b: e.button });
});
cv.addEventListener('pointermove', e => { if (!locked && e.pointerType === 'mouse') { aimAt.x = e.clientX; aimAt.y = e.clientY; } const d = drags.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.m += Math.abs(dx) + Math.abs(dy); if (d.m > 7 && FPS() && !busy()) turnLook(dx, dy, touch ? .0055 : .0042); });
const pup = e => { if (e.pointerType === 'mouse') trigger = false; const d = drags.get(e.pointerId); if (!d) return; drags.delete(e.pointerId); if (e.type === 'pointercancel' || d.m > 7 || !FPS() || busy()) return; if (d.b === 2) return rotate(1); if (touch) aimAt.tap = { x: e.clientX, y: e.clientY }; look(); act(); aimAt.tap = null; };
cv.addEventListener('pointerup', pup); cv.addEventListener('pointercancel', pup); addEventListener('pointerup', e => { if (e.pointerType === 'mouse') trigger = false; });
{ const st = $('stick'), nub = st.firstChild; let id = null; const mv = e => { const b = st.getBoundingClientRect(), x = (e.clientX - b.left - 62) / 46, y = (e.clientY - b.top - 62) / 46, l = Math.max(1, Math.hypot(x, y)); wk.jx = x / l; wk.jz = y / l; nub.style.transform = `translate(${wk.jx * 40}px,${wk.jz * 40}px)`; }; st.addEventListener('pointerdown', e => { id = e.pointerId; try { st.setPointerCapture(id); } catch {} mv(e); }); st.addEventListener('pointermove', e => e.pointerId === id && mv(e)); const up = () => { id = null; wk.jx = wk.jz = 0; nub.style.transform = ''; }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  const A = $('tAct'); A.addEventListener('pointerdown', e => { e.preventDefault(); look(); press(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) A.addEventListener(n, () => trigger = false); $('tRot').onclick = () => rotate(1); $('tBack').onclick = () => putBack(); $('tHint').onclick = hint; $('tFly').onclick = toggleFly; for (const [id, v] of [['tUp', 1], ['tDown', -1]]) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); wk.jy = v; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => wk.jy = 0); } }
cv.addEventListener('wheel', e => { e.preventDefault(); if (FPS() && !busy() && performance.now() - wheelT > 180) { wheelT = performance.now(); nextItem(); } }, { passive: false }); let wheelT = 0;
addEventListener('resize', () => { resize(); });
addEventListener('visibilitychange', () => { if (document.hidden) { releaseAll(); TA.sfx.loop('crane', false); } });

/* ---------- Döngü ---------- */
const sunAt = V(1e4, 0, 0); let last = 0, clock = 0, smokeT = 0, slow = 0, frames = 0;
function step(dt) {
  clock += dt; if (FPS() && G.mode !== 'free' && $('dlg').hidden) G.time += dt;
  for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; if (!a) continue; a.t += dt; if (a.t < 0) continue; const t = Math.min(1, a.t / a.dur); a.fn(a.e(t)); if (t >= 1) { const j = anims.indexOf(a); if (j >= 0) anims.splice(j, 1); a.end && a.end(); } }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').className = '';
  if (tour) { tour.t += dt; const Q = tour.keys; let i = 0; while (i < Q.length - 2 && tour.t > Q[i + 1][0]) i++; const a = Q[i], b = Q[i + 1], t = smooth(0, 1, (tour.t - a[0]) / (b[0] - a[0])); ['th', 'el', 'r', 'x', 'y'].forEach((n, k) => goal[n] = lerp(a[k + 1], b[k + 1], t)); goal.z = 0; if (tour.t > Q[Q.length - 1][0] + .4) { const f = tour.end; tour = null; f(); } }
  if (G.mode === 'title') titleShot();
  const fps = FPS();
  if (fps) { if (G.mode !== 'free' && (wk.fly || G.hook)) syncSolid(); movePlayer(dt); updateVm(dt); } else { const k = 1 - Math.exp(-dt * 5); for (const n of ['th', 'el', 'r', 'x', 'y', 'z']) cam[n] += (goal[n] - cam[n]) * k; applyCam(); }
  if (shake > 1e-4) { camera.position.x += R(shake); camera.position.y += R(shake); shake *= Math.exp(-dt * 9); } camera.updateMatrixWorld();
  if (G.mode === 'rivet') updateRivets(dt); updateHook(dt); if (fps && !busy()) look(); else if (!fps || busy()) $('level').hidden = true; if (G.mode === 'build') updateWrench(dt); else $('tork').hidden = true; updateLaser(); if (mp()) { updateAvatars(dt); TA.Net.send(dt, netState); } if (pingO && (pingO.t -= dt) <= 0) { scene.remove(pingO.g); pingO = null; }
  updateCoach(dt); if ((beat += dt) > 1) { beat = 0; if (G.mode === 'build' && G.ending !== G.stage && stageParts().every(done)) { syncVisual(); after1(); } }
  hall.dust.material.uniforms.c.value.copy(camera.position); hall.dust.material.uniforms.t.value = clock; if (shadowSoon && (shadowT += dt) > .12) { shadowT = 0; shadowSoon = false; dirty = true; }
  if (G.mode === 'paint') updatePaint(); if (fps) wayPoint(); else $('way').hidden = true; hall.updateCrane(dt, wk, fps && wk.fly, G.sling);
  if (Math.hypot(camera.position.x - sunAt.x, camera.position.z - sunAt.z) > 14) { sunAt.copy(camera.position); hall.aimSun(sunAt); dirty = true; }
  const carry = G.held || G.hook && G.hook.phase !== 'set' ? new Set([G.hook?.p.kind, ...(G.held?.list || []).map(p => p.kind)]) : null;
  for (const g of ghosts) { if (g.flash > 0) g.flash -= dt; const f = g.flash > 0 && Math.sin(clock * 11) > -.3, c = f ? 0xd8161e : g.near ? 0xffffff : 0x1b4fd0; g.fill.color.setHex(c); g.line.color.setHex(c); g.fill.opacity = f ? .4 : g.near ? .32 : .12 + Math.sin(clock * 2.2) * .03; g.line.opacity = f || g.near ? .95 : .42; g.fill.depthTest = g.line.depthTest = !f; g.g.visible = !G.crew && g !== pvS && (f || carry && carry.has(g.p.kind) && g.c.distanceTo(camera.position) < 120); }
  { let any = false; for (const p of parts) { if (p.spinC && p.spin > 0) { any = true; p.spin = Math.max(0, p.spin - dt * 2.2); p.ang = (p.ang || 0) + p.spin * dt * p.dir; if (p.spin === 0) p.ang = 0; const q = tq2.setFromAxisAngle(XAX, p.ang); p.obj.quaternion.copy(q).multiply(p.q); p.obj.position.copy(p.home).sub(p.spinC).applyQuaternion(q).add(p.spinC); dirty = true; } if (p.onFloor && p.mark) { const d = p.floor.distanceTo(camera.position); p.mark.visible = false; p.mark.rotation.y = clock * 1.6; p.mark.position.y = p.fbox.max.y + 1.3 + Math.sin(clock * 2.4 + p.floor.x) * .2; } } if (G.spinning && !any) { G.spinning = false; if (G.mode === 'free' && !exGoal) bake(); } }
  if (beamT > 0) { beamT -= dt; beam.material.opacity = Math.min(1, beamT) * (.2 + Math.sin(clock * 5) * .06); if (beamT <= 0) beam.visible = false; }
  if (Math.abs(exGoal - exK) > .002) explode(lerp(exK, exGoal, 1 - Math.exp(-dt * 3.5))); else if (exGoal === 0 && exK > 0) explode(0);
  for (const c of hall.cases) if (c.open) { if (c.pop < 1) c.pop = Math.min(1, c.pop + dt * 1.6); c.item.scale.setScalar(Math.max(.01, ease.out(c.pop))); }
  hall.updatePeople(dt, clock); { const c = camera.position; for (const q of hall.people) if (q.g.visible && Math.hypot(q.g.position.x - c.x, q.g.position.z - c.z, c.y - 1.6) < .7) q.g.position.y = -40; }
  puff.update(dt); spark.update(dt);
  if (['free', 'title'].includes(G.mode) && exK < .02 && (smokeT -= dt) < 0) { smokeT = .16; for (const i of [0, 1, 2]) puff.emit(w2(TA.funnelTop(i)), V(-2.4 + R(.6), 4.2 + Math.random() * 2, R(.8)), { life: 4.2, size: 3, grow: 11, c: [.72, .74, .74], a: .13 }); }
}
function renderFrame() {
  if (dirty) { renderer.shadowMap.needsUpdate = true; dirty = false; } renderer.autoClear = true; if (post && G.hq) post.render(scene, camera, clock); else renderer.render(scene, camera);
  if (FPS() && !G.noui && $('wire').hidden) { scene.background = null; renderer.autoClear = false; renderer.clearDepth(); camera.layers.set(1); camera.near = .03; camera.far = 6; camera.updateProjectionMatrix(); renderer.render(scene, camera); camera.near = .2; camera.far = 760; camera.updateProjectionMatrix(); camera.layers.set(0); scene.background = bgColor; renderer.autoClear = true; }
}
function loop(t) { requestAnimationFrame(loop); if (G.paused) return; const raw = (t - last) / 1000; last = t; if (raw <= 0) return; step(Math.min(raw, FPS() ? .08 : .25)); renderFrame();
  if (!document.hidden && raw < .5 && G.auto !== false) { frames++; slow += raw; if (frames === 50) { const avg = slow / 50; frames = slow = 0; if (avg > .03 && set.q === 'oto') { if (G.hq && post?.useAO && !G.hqUser) post.useAO = false; else if (dpr > .8) { dpr = Math.max(.8, dpr * .82); renderer.setPixelRatio(dpr); resize(); } else if (G.hq && !G.hqUser) { G.hq = false; resize(); } } } } }

/* ---------- Yükleme ---------- */
const jobs = [
  ['Boyalar karılıyor', () => TA.buildMaterials()],
  ['Salon döşeniyor', () => {
    const e = new T.Scene(); e.background = new T.Color(.62, .66, .64); const add = (w, h, d, x, y, z, c, i = 1) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); e.add(m); };
    add(30, .2, 18, 0, -3, 0, 0x5a3a20); add(26, .2, 4, 0, 7, 0, 0xeaf7ff, 5); for (let i = -4; i <= 4; i++) { add(2.2, 4, .2, i * 3.6, 2, -9, 0xe4f3fa, 3); add(2.2, 4, .2, i * 3.6, 2, 9, 0xfff3dc, 3.4); } add(30, 1.4, .2, 0, -2, -9.1, 0x174a40); add(30, 1.4, .2, 0, -2, 9.1, 0x174a40);
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(e, .03).texture; hall = G.hall = TA.buildHall(scene); makeBoltMesh(); { ship.visible = false; scene.position.set(-10, -14, -52); scene.updateMatrixWorld(true); const f = scene.fog; scene.fog = null; hall.aimSun(V(0, 0, 20)); const old = scene.environment; const n = pm.fromScene(scene, .015, .5, 700).texture; scene.environment = n; scene.fog = f; scene.position.set(0, 0, 0); ship.visible = true; scene.updateMatrixWorld(true); } pm.dispose(); scene.traverse(o => { if (o.isLight) o.layers.enable(1); }); TA.buildStation(scene); buildHands(); }],
  ['Parçalar sandıklardan çıkıyor', () => { parts = G.parts = TA.buildParts(); byId = {}; parts.forEach(p => { byId[p.id] = p; ship.add(p.obj); p.obj.position.copy(p.home); p.spin = 0; p.rot = 0; }); G.total = parts.length; let o = 0; for (const p of parts) { p.off = o; for (let i = 0; i <= p.bolts.length; i++) partAt[o + i] = p; o += p.bolts.length + 1; } oR = o; oP = oR + 16; oW = oP + PGRID.L.length; WB = new Uint8Array(oW + 2); rigging = TA.buildRigging(); ship.add(rigging); }],
  ['Çarpışma ızgarası kuruluyor', () => { TA.Solid.reset(); parts.slice(0, 265).forEach(TA.Solid.prepare); }], ['Aletler asılıyor', () => { parts.forEach(TA.Solid.prepare); }],
  ['Işıklar ayarlanıyor', () => { resize(); setPaint(true); hall.setNight(0); setPower(0); hall.setCrowd(14, true); hall.path = { x: 70, z: 48, a: 30, b: 8 }; for (let i = 0; i < 260; i++) hall.updatePeople(.05, i * .05); WB.fill(1); bake(); G.placed.clear(); titleShot(); Object.assign(cam, goal); dirty = true; step(.016); renderFrame(); }]
];
let j = 0; const bar = $('load').firstChild;
const next = () => { if (j < jobs.length) { $('loadt').textContent = jobs[j][0]; bar.style.width = 10 + j / jobs.length * 85 + '%'; setTimeout(() => { try { jobs[j++][1](); } catch (e) { console.error(e); return fail('Salon kurulamadı: ' + e.message); } next(); }, 30); return; }
  bar.style.width = '100%'; $('loading').hidden = true; G.mode = 'title'; applySet(true); titleShot(); menu(); { const c = TA.Net.fixCode(location.hash.slice(1)); if (!inClaude && c.length === 5) joinDialog(c); } last = performance.now(); requestAnimationFrame(loop); G.ready = true;
  if (hot?.save) begin(hot.save); };
Object.assign(G, { step_: step, renderFrame, begin, startStage, project, w2, wk, cam, goal, turnTile, camera, renderer, scene, ship, anims, rotOk, act, look, key, ground, canGo, hall_: () => hall, keys, toggleFly, crew, bake, rig, seated, isDone: done, loose, bolted, alignOf, seatHook, toggleCtl, partDone_: partDone, onWorld, setBit, me, ping, hostRoom, joinRoom, toTitle, menu, set, applySet, roomDialog, say, openChat, updateAvatars, avatars, drawTool, shop, useStation, torque, loadHits, tight, freeHook, beltUi, cleanEco, basketFree, alignOf_: alignOf, slotAp });
Object.defineProperties(G, { ghosts: { get: () => ghosts }, rv: { get: () => rv }, WB: { get: () => WB }, vmPart: { get: () => vmPart }, bolts: { get: () => bolts }, batches: { get: () => batches }, post: { get: () => post }, pt: { get: () => pt }, wr: { get: () => wr }, locked: { get: () => locked }, eco: { get: () => eco, set: v => { eco = v; beltUi(); } }, trig: { get: () => trigger, set: v => { trigger = v; } }, lockFail: { get: () => lockFail } });
Promise.race([document.fonts?.ready ?? 0, new Promise(r => setTimeout(r, 2500))]).then(() => Promise.race([Promise.all([document.fonts?.load?.('40px "League Gothic"', 'TİTANİK'), document.fonts?.load?.('700 40px "Libre Franklin"')]), new Promise(r => setTimeout(r, 2000))])).catch(() => {}).then(next);
window.claude?.hot?.snapshot?.(() => (['title', 'load', 'intro'].includes(G.mode) ? {} : { save: snapshot() }));
}
const h = window.claude?.hot; h?.ready ? h.ready(boot) : boot(h?.data ?? {});
}
