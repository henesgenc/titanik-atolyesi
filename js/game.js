/* Titanik Atölyesi – bire bir ölçekte birinci şahıs yapım: yürüme, vinç sepeti, parça taşıma, perçin, boya, elektrik, açılış */
{
const $ = id => document.getElementById(id);
const T = window.THREE;
const fail = msg => { $('loadt').textContent = msg; $('load').hidden = true; };
const REDUCED = matchMedia('(prefers-reduced-motion:reduce)').matches;
const SAVE = 'titanik-atolyesi-v1', SAVE_MP = 'titanik-atolyesi-ortak', WHO = 'titanik-atolyesi-kimlik', PREF = 'titanik-atolyesi-ayar', LESSON = 'titanik-atolyesi-egitim';
const PACES = [{ n: 'Hızlı', h: 5, d: 'Her parçana ekip beş parça ekler' }, { n: 'Dengeli', h: 2, d: 'Her parçana ekip iki parça ekler' }, { n: 'Usta işi', h: 0, d: '530 parçanın hepsi sende' }];

const STAGES = [
  { name: 'Omurga ve postalar', info: 'Vinçle istiften parça al, yuvasına götür, asılıyken cıvatala.', steps: ['build'] },
  { name: 'Makine dairesi', info: 'Kazanları ve makineleri gövdeye indir, üstlerini kirişlerle kapat.', steps: ['build'] },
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
const HALF = Math.PI / 2, XAX = V(1, 0, 0), cv = $('view');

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
    const crewB = crewOk() ? kb('t', 'T', 'Kalanını ekibe bırak') : '', fly = K('F', wk.fly ? 'sepetten in' : 'sepete bin'), H = G.hook, cn = G.cr ? `<strong style="color:${YD.css[G.cr.i]}">Vinç ${G.cr.i + 1}</strong>` : '';
    if (driving()) h = cn + (H ? `<span><b>${H.p.name}</b>${H.phase === 'rig' ? ' bağlanıyor' : H.phase === 'lift' ? ' kalkıyor' : ''}</span>` : '') + (touch ? `<span>${H ? 'Çubukla sür, Aşağı ile indir' : 'Kancayı parçanın üstüne sür'}</span>` : K('W A S D', H ? 'yükü sür' : 'kancayı sür') + K('C', 'indir') + K('Boşluk', 'kaldır') + (H ? K('R', 'çevir') : K('E', 'bağla')) + K('Shift', 'hızlı') + K('V', 'kumandayı bırak') + (wk.fly ? '' : fly)); else if (H?.phase === 'set' && !G.held) h = `<strong>${H.p.name}</strong><span>vinçte asılı, ${Math.max(0, H.need - tight(H.p))} cıvata sonra kanca çözülür</span>` + (touch ? '' : fly) + crewB;
    else if (G.held) { const L = G.held.list, more = L.length - 1; h = `<strong>${L[0].name}</strong>` + (more ? `<span>+${more} parça daha</span>` : '') + (touch ? '' : K('Sol tık', 'tak') + K('R', 'çevir') + K('G', 'bırak') + fly) + crewB; }
    else h = (H ? `<strong>${H.p.name}</strong><span>${H.phase === 'hover' ? 'vinçte asılı' : H.phase === 'back' ? 'istife dönüyor' : 'vinçle geliyor'}</span>` : cn) + (touch ? '' : H ? K('V', 'yönlendir') + K('G', 'istife gönder') + fly : (G.cr ? K('V', 'vinci sür') : '') + K('W A S D', 'yürü') + K('Sol tık', 'al, sık') + K('1-6', 'alet') + K('K', 'atölye') + fly + (wk.fly ? K('Boşluk', 'yüksel') + K('C', 'alçal') : '') + K('H', 'ipucu')) + crewB;
  }
  else if (G.mode === 'rivet') h = touch ? '' : K('F', wk.fly ? 'sepetten in' : 'sepete bin') + K('Boşluk', 'yüksel') + K('C', 'alçal') + K('Sol tık', 'vur');
  else if (G.mode === 'paint') h = '<div id="cans">' + PAINTS.map((p, i) => `<button data-key="p${i + 1}" aria-pressed="${pt.z === i}" class="${pt.done[i] ? 'ok' : ''}"><i style="background:${p.c}"></i><b>${p.n}</b><em>${pt.done[i] ? 'Tamam' : '%' + Math.floor(pt.cells[i].size / pt.tot[i] * 100)}</em></button>`).join('') + '</div>';
  else if (free) h = '<div id="keys">' + kb('x', 'X', exGoal ? 'Topla' : 'Parçalarına ayır', 1) + kb('b', 'B', wk.y > 15 && !wk.fly ? 'Salona in' : 'Güverteye çık') + kb('n', 'N', hall.night > .5 ? 'Gündüz' : 'Gece') + kb('p', 'P', 'Pervaneler') + kb('v', 'V', 'Düdük') + kb('u', 'U', 'Arayüzü gizle') + '</div>';
  if (G.ges) h = `<strong>${TA.GES[G.ges.i].n}</strong>` + (touch ? '<span>Çubuğu oynatınca biter</span>' : K('J', 'bitir') + '<span>Fareyle etrafına bak</span>');
  beltUi(); if (h !== heldHtml) { $('held').innerHTML = heldHtml = h; } $('held').hidden = !f || !h || busy() || G.noui;
  $('aim').hidden = !f || busy() || G.noui || !!G.ges; $('touch').hidden = !f || !touch || busy(); if (!f || busy()) $('prompt').hidden = true;
  if (touch) { $('touch').style.setProperty('--h', Math.max(40, $('held').offsetHeight) + 'px'); $('tRot').hidden = $('tBack').hidden = !G.held && !G.hook; $('tHint').hidden = !['build', 'wire', 'rivet'].includes(G.mode); $('tFly').textContent = wk.fly ? 'İn' : 'Sepet'; $('tUp').hidden = $('tDown').hidden = !wk.fly && !driving(); $('tCtl').hidden = !G.cr || G.mode !== 'build' || !!G.held; $('tCtl').classList.toggle('on', driving()); $('tFly').hidden = driving() && !wk.fly && false; $('tAct').textContent = ['tool', 'bench', 'supply', 'draw', 'post'].includes(G.target?.type) ? 'Al' : driving() ? (G.hook ? 'Bitir' : 'Bağla') : G.held ? 'Tak' : G.mode === 'rivet' ? 'Vur' : G.mode === 'paint' ? 'Sık' : G.mode === 'build' ? 'Al / sık' : 'Kullan'; }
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
  openKind.clear(); if (G.mode === 'build') for (const p of stageParts()) if (isOpen(p)) openKind.add(p.kind); if (G.mode === 'build') for (const p of stageParts()) if (isOpen(p) && !ghosts.some(g => g.p === p)) { const [fill, line] = ghostMats(0x1b4fd0, .14, .45), g = shape(p, fill, line); g.position.copy(p.home); g.quaternion.copy(p.q); ship.add(g); const c = w2(p.home); ghosts.push({ p, g, fill, line, c, box: boxQ(p.size, c, p.q), flash: 0 }); }
}
const clearGhosts = () => { openKind.clear(); for (const g of ghosts.splice(0)) { ship.remove(g.g); g.fill.dispose(); g.line.dispose(); } };
const [pvF, pvL] = ghostMats(0xffb42e, .34, .95); let pv = null;
function preview(slot, ok, p, rot) { const id = slot ? slot.p.id + p.id + rot : ''; if (!pv || pv.id !== id) { if (pv) ship.remove(pv.g); pv = null; if (slot) { const g = shape(p, pvF, pvL); g.position.copy(slot.p.home); g.quaternion.copy(slot.p.sym === 4 ? slot.p.q : yaw(rot * HALF)); g.scale.setScalar(1.003); ship.add(g); pv = { id, g }; } } if (slot) { pvF.color.setHex(ok ? 0x12c46a : 0xffa21e); pvL.color.setHex(ok ? 0x0fae5d : 0xff9410); } pvS = slot; }
let pvS = null;
let glow = null; function pickGlow(p) { if (glow && glow.p !== p) { ship.remove(glow.g); glow = null; } if (!p) return; if (!glow) { const g = shape(p, pvF, pvL); g.scale.setScalar(1.01); ship.add(g); glow = { p, g }; } glow.g.position.copy(p.obj.position); glow.g.quaternion.copy(p.obj.quaternion); pvF.color.setHex(G.cr.hd < 2.6 ? 0x12c46a : 0xffa21e); pvL.color.setHex(G.cr.hd < 2.6 ? 0x0fae5d : 0xff9410); }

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
/* ---------- Sevkiyat: sac atölyesi + konveyör, kamyon, blok taşıyıcı, istif ---------- */
const YD = TA.YD, KEEP = new Set(['kazan', 'kazan-tek', 'filika', 'kesici', 'turbin', 'yatak', 'dinamo-kaidesi', 'dinamo', 'kosk', 'kanat-kabini', 'capa-vinci']), TRUCK = new Set(['kazan', 'kazan-tek', 'filika', 'kesici', 'turbin', 'yatak', 'dinamo-kaidesi', 'dinamo', 'silindir-a', 'silindir-b', 'silindir-c', 'kanat-kabini']);
/* Sahadaki duruş: ince yüzü üstte yatar, uzun kenarı X boyunca */
function lay(p) {
  if (p.fq) return; const s = p.size, mn = Math.min(s.x, s.y, s.z), q = new T.Quaternion(); if (!KEEP.has(p.kind) && s.y > mn * 1.35) q.setFromAxisAngle(mn === s.z ? XAX : V(0, 0, 1), HALF); const d = boxQ(s, V(0, 0, 0), q).getSize(V(0, 0, 0)), h = (p.id.length * 7 + p.id.charCodeAt(p.id.length - 1) * 13 + p.idx) % 2; p.frot = (d.z > d.x + .4 ? 1 : 0) + h * 2; p.fq = yaw(p.frot * HALF).multiply(q); p.fd = boxQ(s, V(0, 0, 0), p.fq).getSize(V(0, 0, 0));
}
let yard = null; const gone = p => seated(p);
const bayOf = x => YD.bay.reduce((b, v, i) => Math.abs(v - x) < Math.abs(YD.bay[b] - x) ? i : b, 0);
function manifest() {
  const L = stageParts().filter(p => !p.hand), memo = new Map(), rank = p => { if (memo.has(p)) return memo.get(p); memo.set(p, 0); let r = 0; for (const a of p.after) { const q = byId[a]; if (q && q.stage === p.stage) r = Math.max(r, rank(q) + 1); } memo.set(p, r); return r; };
  L.forEach(lay); const belt = [], rest = []; for (const p of L) (!TRUCK.has(p.kind) && p.fd.z <= 6.2 && p.fd.x <= 18.6 && p.fd.y <= 2.7 ? belt : rest).push(p); belt.sort((a, b) => rank(a) - rank(b) || b.home.x - a.home.x || a.idx - b.idx);
  const ships = [], cls = p => p.fd.z <= 8.4 && p.fd.x <= 25 ? 'B' : 'A';
  for (let bay = 0; bay < 4; bay++) for (const c of ['A', 'B']) {
    const P = rest.filter(p => bayOf(p.home.x) === bay && cls(p) === c).sort((a, b) => rank(a) - rank(b) || Math.round(a.fd.x / 5) - Math.round(b.fd.x / 5) || Math.round(a.fd.z / 4) - Math.round(b.fd.z / 4) || a.home.x - b.home.x || a.idx - b.idx), maxH = c === 'B' ? 4.4 : 6.2, maxL = c === 'B' ? 25.6 : 29.4; let S = null;
    for (const p of P) {
      const r = rank(p); let col = null; if (S && S.r === r) { col = S.cols.find(k => k.h + p.fd.y + .2 <= maxH && k.list.length < 5 && Math.abs(k.x - p.fd.x) < Math.max(k.x, p.fd.x) * .28 && Math.abs(k.z - p.fd.z) < Math.max(k.z, p.fd.z) * .3); if (!col && S.len + p.fd.x + .7 <= maxL) { col = { h: 0, x: 0, z: 0, list: [] }; S.cols.push(col); S.len += p.fd.x + .7; } }
      if (!col) { col = { h: 0, x: 0, z: 0, list: [] }; S = { bay, c, r, cols: [col], len: p.fd.x, state: 'wait', n: ships.length }; ships.push(S); } col.list.push(p); col.h += p.fd.y + .2; const w0 = col.x; col.x = Math.max(col.x, p.fd.x); col.z = Math.max(col.z, p.fd.z); if (w0) S.len += col.x - w0;
    }
  }
  for (const S of ships) { let x = -S.len / 2; for (const k of S.cols) { k.ox = x + k.x / 2; x += k.x + .7; } } clearVeh(); yard = { ships, belt, on: [], pads: YD.bay.map(() => ({ A: null, B: null })), veh: [], st: G.stage, t: 0 };
}
const vehs = () => yard ? yard.veh : [], clearVeh = () => { if (yard) for (const v of yard.veh) scene.remove(v.g); if (yard) yard.veh = []; };
const shipLeft = S => S.cols.some(k => k.list.some(p => !gone(p))), shipParts = S => S.cols.flatMap(k => k.list);
const padAt = (S, c) => V(YD.bay[S.bay], S.c === 'B' ? YD.bedT : 1.1, S.c === 'B' ? YD.B : YD.A);
const outP = p => p.up || p.taken || gone(p);
function setFloor(p, x, y, z, roll) { p.floor = (p.floor || V(0, 0, 0)).set(x, y, z); p.fbox = p.fbox || new T.Box3(); const d = p.fd; p.fbox.min.set(x - d.x / 2, y - d.y / 2, z - d.z / 2); p.fbox.max.set(x + d.x / 2, y + d.y / 2, z + d.z / 2); const o = p.obj; o.position.copy(s2(p.floor)); o.quaternion.copy(p.fq); o.scale.setScalar(1); o.visible = true; p.rot = p.frot; p.onFloor = true; p.roll = !!roll; }
/* Yığını yerleştir: kaldırılan parçanın üstündekiler yerine çöker */
function layShip(S) { const o = padAt(S); for (const k of S.cols) { let y = o.y, base = true; for (const p of k.list) { if (outP(p)) continue; if (!base) y += .2; const h = (p.idx * 37 % 11 - 5) * .025; setFloor(p, o.x + k.ox + h, y + p.fd.y / 2, o.z + h); p.col = k; p.ub = base ? S.c === 'A' ? 0 : -1 : p.fbox.min.y - .2; y += p.fd.y; base = false; } } }
const topFree = p => { if (p.roll) return false; const k = p.col; if (!k) return true; for (let i = k.list.length - 1; i >= 0; i--) { const q = k.list[i]; if (q === p) return true; if (q.onFloor && !outP(q)) return false; } return true; };
const S0 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function dispatch(S, inst) {
  const o = padAt(S); yard.pads[S.bay][S.c] = S; if (inst) { S.state = 'pad'; layShip(S); if (S.c === 'B') { const v = addVeh(S, o.x); v.z = YD.B; v.ph = 'park'; poseVeh(v); } return; } S.state = 'road'; addVeh(S, 196);
}
function addVeh(S, x) { const B = S.c === 'B', v = { S, B, g: B ? TA.truck() : TA.carrier(), x, z: YD.lane, a: 0, v: 11, ph: 'in', len: B ? 33 : Math.max(29, S.len + 1), w: B ? 4 : 7.4, box: new T.Box3(), horn: 0, load: true }; scene.add(v.g); yard.veh.push(v); poseVeh(v); return v; }
function poseVeh(v) {
  v.g.position.set(v.x, 0, v.z); v.g.rotation.y = v.a; const L = v.B ? [-18.6, 13.2] : [-14.8, 12.6], c = Math.cos(v.a); v.box.min.set(v.x + L[0] * c, 0, v.z - v.w / 2 - Math.abs(Math.sin(v.a)) * 12); v.box.max.set(v.x + L[1] * c, v.B ? 3.6 : 1.5, v.z + v.w / 2 + Math.abs(Math.sin(v.a)) * 12); if (v.B) { v.box.min.z += .4; v.box.max.z -= .4; }
  if (v.S.state === 'road') { const q = yaw(v.a), y0 = v.B ? YD.bedT : YD.bedS - (v.low || 0); for (const k of v.S.cols) { let y = y0; for (const p of k.list) { if (outP(p)) continue; const o = p.obj; tmp.set(k.ox, y + p.fd.y / 2, 0).applyQuaternion(q); o.position.copy(s2(V(v.x + tmp.x, tmp.y, v.z + tmp.z))); o.quaternion.copy(q).multiply(p.fq); o.visible = true; o.scale.setScalar(1); y += p.fd.y + .2; } } }
}
function stepVeh(v, dt, rush) {
  const S = v.S, bx = YD.bay[S.bay], vm = (v.ph === 'crabin' || v.ph === 'crabout' ? 4.5 : v.ph === 'under' ? 6 : 13) * (rush ? 2.2 : 1); let goalX = null, goalZ = null;
  if (v.ph === 'in') goalX = v.B ? bx : bx + 32; else if (v.ph === 'crabin') goalZ = YD.A; else if (v.ph === 'under') goalX = bx; else if (v.ph === 'crabout') goalZ = YD.lane; else if (v.ph === 'exit') goalX = bx - 32; else if (v.ph === 'out') goalX = -205;
  if (v.ph === 'park') { v.v = 0; if (!shipLeft(S)) { if (laneFree(v)) { v.ph = 'out'; v.empty = true; yard.pads[S.bay].B = null; TA.sfx.horn?.(vol(v)); } } return; }
  if (v.ph === 'set') { v.t += dt; v.low = Math.min(.3, v.t * .3); if (v.t > 1.1 && S.state === 'road') { S.state = 'pad'; layShip(S); updateSolids(); near(v) && TA.sfx.clank(.9); arrived(S); } if (v.t > 1.9) { v.ph = 'exit'; v.v = 0; } return poseVeh(v); }
  let rem = goalX != null ? Math.abs(goalX - v.x) : Math.abs(goalZ - v.z); if (v.ph === 'crabout' && v.z < YD.A + 2 && !laneFree(v)) { v.v = 0; return; }
  // öndeki araç ve yayalar
  if (goalX != null && v.z > 60) for (const o of yard.veh) if (o !== v && o.z > 58 && o.x < v.x) { const g = v.x - o.x - (v.len + o.len) / 2 - 4; rem = Math.min(rem, Math.max(0, g)); }
  if (!wk.fly && wk.y < 2 && FPS()) { const b = v.box, sx = goalX != null ? Math.sign(goalX - v.x) : 0, sz = goalZ != null ? Math.sign(goalZ - v.z) : 0, m = 1.3, x0 = b.min.x - m - (sx < 0 ? 9 : 0), x1 = b.max.x + m + (sx > 0 ? 9 : 0), z0 = b.min.z - m - (sz < 0 ? 6 : 0), z1 = b.max.z + m + (sz > 0 ? 6 : 0); if (wk.x > x0 && wk.x < x1 && wk.z > z0 && wk.z < z1) { rem = 0; v.v = Math.min(v.v, 1.5); if (clock - v.horn > 4) { v.horn = clock; TA.sfx.horn?.(vol(v)); toast('Aracın yolundasın, kenara çekil', 'bad'); } } }
  v.v = Math.min(v.v + 5 * dt * (rush ? 2 : 1), vm, Math.sqrt(2 * 5.5 * rem) + .15); const d = Math.min(rem, v.v * dt);
  if (goalX != null) { const s = Math.sign(goalX - v.x); v.x += s * d; } else v.z += Math.sign(goalZ - v.z) * d;
  if (v.B) { const oz = v.z; v.z = v.ph === 'in' ? YD.B + (YD.lane - YD.B) * S0(bx + 6, bx + 46, v.x) : YD.B + (YD.lane - YD.B) * S0(bx - 6, bx - 46, v.x); const e = .5, f = x => v.ph === 'in' ? S0(bx + 6, bx + 46, x) : S0(bx - 6, bx - 46, x); v.a = Math.atan((f(v.x + e) - f(v.x - e)) * (YD.lane - YD.B) / (2 * e)) * -1; }
  const left = goalX != null ? Math.abs(goalX - v.x) : Math.abs(goalZ - v.z); if (left < .02) {
    if (v.ph === 'in') { if (v.B) { v.ph = 'park'; v.a = 0; v.z = YD.B; S.state = 'pad'; layShip(S); updateSolids(); near(v) && TA.sfx.clank(.6); arrived(S); } else v.ph = 'crabin'; } else if (v.ph === 'crabin') v.ph = 'under'; else if (v.ph === 'under') { v.ph = 'set'; v.t = 0; } else if (v.ph === 'exit') v.ph = 'crabout'; else if (v.ph === 'crabout') v.ph = 'out'; else if (v.ph === 'out') { scene.remove(v.g); yard.veh.splice(yard.veh.indexOf(v), 1); return; } }
  poseVeh(v);
}
const near = v => Math.hypot(v.x - camera.position.x, v.z - camera.position.z) < 90, vol = v => clamp(1.2 - Math.hypot(v.x - camera.position.x, v.z - camera.position.z) / 130, .08, 1);
const laneFree = v => !yard.veh.some(o => o !== v && o.z > 58 && o.x > v.x - 38 && o.x < v.x + 46);
function arrived(S) { const L = shipParts(S).filter(p => !gone(p)); if (L.length && G.mode === 'build' && !busy()) toast(`${S.c === 'B' ? 'Kamyon' : 'Blok taşıyıcı'} geldi: ${L.length} parça, Vinç ${S.bay + 1} sahası`, 'ok'); }
/* Konveyör: sıradaki parça atölyeden çıkar, presten geçer, kendi yuvasının hizasına kadar yürür */
function stepBelt(dt, inst) {
  const B = yard, on = B.on; for (let i = on.length - 1; i >= 0; i--) if (gone(on[i].p)) on.splice(i, 1); let moving = false;
  for (let i = 0; i < on.length; i++) { const e = on[i], p = e.p, hw = p.fd.x / 2; let lim = clamp(e.tx, YD.px + 12, YD.x1 - hw - 1); for (let j = 0; j < i; j++) lim = Math.min(lim, on[j].x - on[j].p.fd.x / 2 - hw - 1.1);
    if (inst) e.x = Math.max(e.x, lim); else if (!outP(p) || p.taken) { let v = 4.2; if (!e.pr && e.x >= YD.px - .5) { if (!e.w) { e.w = 1e-6; } e.w += dt; v = 0; const r = hall.yard.ram, t = e.w; r.position.y = t < .45 ? 6 - (6 - 1.9 - p.fd.y) * S0(0, .45, t) : t < .7 ? 1.9 + p.fd.y : 6 - (6 - 1.9 - p.fd.y) * (1 - S0(.7, 1.5, t)); if (t >= .45 && !e.hit) { e.hit = 1; const c = camera.position; if (Math.hypot(c.x - YD.px, c.z - YD.belt) < 120) { TA.sfx.clank(clamp(1.3 - Math.hypot(c.x - YD.px, c.z - YD.belt) / 110, .15, 1.2)); sparks(V(YD.px + 2, 1.4, YD.belt + 2), 14, .8); dust(V(YD.px, 1, YD.belt), 2, 6); } } if (t > 1.5) { e.pr = 1; r.position.y = 6; } moving = true; }
      const nx = Math.min(lim, e.x + v * dt); if (nx > e.x + 1e-4) { e.x = nx; moving = true; e.mv = true; } else if (v) e.mv = false; }
    if (!outP(p)) { if (inst) e.mv = false; if (e.mv || inst || !p.onFloor || e.w && !e.pr || p.roll) { setFloor(p, e.x, YD.beltY + p.fd.y / 2 + .02, YD.belt, e.mv || e.w > 0 && !e.pr); p.col = null; p.ub = -1; } } }
  const last = on[on.length - 1], len = on.length; if (len < 14 && (!last || last.x - last.p.fd.x / 2 > YD.x0 + 3)) { const p = B.belt.find(p => !p.qd && !gone(p) && !p.taken && !p.up); if (p && (!last || last.x - last.p.fd.x / 2 - p.fd.x - 1.2 > YD.x0 - (inst ? 0 : 14))) { p.qd = true; on.push({ p, x: inst ? YD.px + 12 : YD.x0 - p.fd.x / 2 - 1, tx: p.home.x, pr: inst ? 1 : 0, mv: !inst }); if (inst) { const e = on[on.length - 1], hw = p.fd.x / 2; let lim = clamp(e.tx, YD.px + 12, YD.x1 - hw - 1); for (let j = 0; j < on.length - 1; j++) lim = Math.min(lim, on[j].x - on[j].p.fd.x / 2 - hw - 1.1); e.x = lim; if (lim < YD.px + 9) { on.pop(); p.qd = false; return false; } } return true; } } return moving;
}
/* El malzemesi: girişteki paletlerde */
const HGRID = { x0: -24, z0: 85, c: .9, nx: 46, nz: 12 };
function toFloor(p) {
  if (!p.hand) return backToYard(p); p.fq = p.fq || new T.Quaternion(); const rnd = (p.id.length * 7 + p.id.charCodeAt(p.id.length - 1) * 13 + p.id.charCodeAt(0)) % 4; p.frot = rnd; const odd = rnd % 2, w = odd ? p.size.z : p.size.x, d = odd ? p.size.x : p.size.z, occ = new Uint8Array(HGRID.nx * HGRID.nz), cl = (v, o) => Math.floor((v - o) / HGRID.c); for (const q of parts) if (q.hand && q.onFloor) { const b = q.fbox; for (let i = Math.max(0, cl(b.min.x - .2, HGRID.x0)); i <= Math.min(HGRID.nx - 1, cl(b.max.x + .2, HGRID.x0)); i++) for (let j = Math.max(0, cl(b.min.z - .2, HGRID.z0)); j <= Math.min(HGRID.nz - 1, cl(b.max.z + .2, HGRID.z0)); j++) occ[j * HGRID.nx + i] = 1; }
  const nw = Math.ceil((w + .4) / HGRID.c), nd = Math.ceil((d + .4) / HGRID.c); for (let i = 0; i + nw <= HGRID.nx; i++) for (let j = 0; j + nd <= HGRID.nz; j++) { let ok = true; for (let b = j; ok && b < j + nd; b++) for (let a = i; a < i + nw; a++) if (occ[b * HGRID.nx + a]) { ok = false; break; } if (!ok) continue; p.fq = yaw(rnd * HALF); p.fd = V(w, p.size.y, d); setFloor(p, HGRID.x0 + (i + nw / 2) * HGRID.c, .22 + p.size.y / 2, HGRID.z0 + (j + nd / 2) * HGRID.c); p.col = null; p.ub = 0; dirty = true; return true; } return false;
}
function backToYard(p) { p.up = false; if (!yard) return false; const e = yard.on.find(e => e.p === p); if (e) { stepBelt(0, false); if (!p.onFloor) setFloor(p, e.x, YD.beltY + p.fd.y / 2 + .02, YD.belt); p.col = null; p.ub = -1; dirty = true; return true; } for (const S of yard.ships) for (const k of S.cols) { const i = k.list.indexOf(p); if (i < 0) continue; k.list.push(...k.list.splice(i, 1)); if (S.state === 'pad') layShip(S); else p.obj.visible = false; dirty = true; return S.state === 'pad'; } return false; }
/* Yuvaya eş parçalardan başkası takıldıysa listede yerlerini değiştir */
function swapParts(a, b) { if (!yard || a === b || a.hand) return; for (const L of [yard.belt, ...yard.ships.flatMap(S => S.cols.map(k => k.list))]) { const i = L.indexOf(a), j = L.indexOf(b); if (i >= 0) L[i] = b; if (j >= 0) L[j] = a; } for (const e of yard.on) e.p = e.p === a ? b : e.p === b ? a : e.p; [a.qd, b.qd] = [b.qd, a.qd]; for (const p of [a, b]) lay(p); if (a.onFloor && !gone(b)) { const f = a.floor.clone(); a.onFloor = false; a.obj.visible = false; b.up = false; setFloor(b, f.x, f.y, f.z, a.roll); b.col = a.col; b.ub = a.ub; } else if (b.onFloor && !gone(a)) { const f = b.floor.clone(); b.onFloor = false; b.obj.visible = false; a.up = false; setFloor(a, f.x, f.y, f.z, b.roll); a.col = b.col; a.ub = b.ub; } }
function deliver(first) {
  if (G.mode !== 'build' || G.crew) return; if (!yard || yard.st !== G.stage || first) { for (const p of parts) p.qd = false; manifest(); }
  const held = G.held ? G.held.list : []; let hn = 0; for (const p of stageParts()) if (p.hand && isOpen(p) && !p.onFloor && !held.includes(p) && !p.taken && toFloor(p)) hn++; hall.yard.handSign.visible = stageParts().some(p => p.hand);
  for (const S of yard.ships) if (S.state === 'pad') layShip(S);
  for (let b = 0; b < 4; b++) for (const c of ['A', 'B']) { const P = yard.pads[b], cur = P[c]; if (cur && !shipLeft(cur) && c === 'A') { P.A = null; cur.state = 'gone'; } if (P[c]) continue; const wait = k => yard.ships.filter(S => S.bay === k && S.c === c && S.state === 'wait' && shipLeft(S)); let S = wait(b)[0]; if (!S) { const N = [b - 1, b + 1].map(wait).filter(L => L.length > 1).sort((a, b) => b.length - a.length)[0]; if (!N) continue; S = N[1]; S.bay = b; } if (first) dispatch(S, true); else if (yard.veh.filter(v => v.ph !== 'park').length < 4 && !yard.veh.some(v => v.x > 142 && v.ph === 'in') && yard.t <= 0) { dispatch(S); yard.t = 2.5; } }
  if (first) while (stepBelt(0, true)); updateSolids();
}
/* Her karede: araçlar, konveyör, boşalan saha */
let yardT = 0;
function updateYard(dt) {
  if (!yard) return; if (G.mode !== 'build' && G.mode !== 'wait') return; yard.t -= dt; const idle = !stageParts().some(p => p.onFloor && !p.roll && !p.taken); let mv = false; for (const v of [...yard.veh]) { const x = v.x, z = v.z; if (G.mode === 'wait' && v.ph === 'park') { v.ph = 'out'; } stepVeh(v, dt, idle); if (v.x !== x || v.z !== z) { mv = mv || near(v); } }
  if (G.mode !== 'build' || G.crew) return; const m = stepBelt(dt, false); if (mv || m) shadowSoon = true; if ((yardT += dt) > .6) { yardT = 0; deliver(); }
}
const undrop = () => {};
function lift(p, keep) { p.onFloor = false; if (!keep) p.obj.visible = false; dirty = true; }
function updateSolids() {
  solids = parts.filter(p => p.onFloor && p.size.y > .3 && !p.hand || p.onFloor && p.hand && p.size.y > .7).map(p => p.fbox); let n = 0; const m = new T.Matrix4(), q = new T.Quaternion(); for (const p of parts) if (p.onFloor && n < 396 && p.ub >= 0) { const b = p.fbox, w = b.max.x - b.min.x, d = b.max.z - b.min.z, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, y0 = p.ub, h = b.min.y - y0, t = p.hand ? .16 : .42; for (const s of [-1, 1]) beams.setMatrixAt(n++, w > d ? m.compose(V(cx + s * w * .32, y0 + h / 2, cz), q, V(t, h, d * .96)) : m.compose(V(cx, y0 + h / 2, cz + s * d * .32), q, V(w * .96, h, t))); } beams.count = n; beams.instanceMatrix.needsUpdate = true;
}
const clearYard = () => { for (const p of parts) { if (p.onFloor) lift(p); p.up = false; p.qd = false; p.col = null; p.roll = false; } if (yard) { for (const v of [...yard.veh]) { for (const p of shipParts(v.S)) if (!gone(p)) p.obj.visible = false; if (v.S.state === 'road') v.S.state = 'gone'; if (v.ph !== 'out') { if (v.B) v.ph = 'out'; else { scene.remove(v.g); yard.veh.splice(yard.veh.indexOf(v), 1); } } } yard.pads.forEach(p => p.A = p.B = null); yard.on = []; yard.ships = []; yard.belt = []; yard.st = -1; } updateSolids(); };

/* ---------- Oyuncu: yürüme ve vinç sepeti ---------- */
const wk = { x: 26, y: 0, z: 88, yaw: .12, pitch: .06, vy: 0, eye: 1.66, jx: 0, jz: 0, jy: 0, bob: 0, sx: 0, sy: 0, sv: 0, fly: false }, keys = {};
const START = { x: 26, y: 0, z: 88, yaw: .12, pitch: .06, sx: 0, sy: 0, vy: 0, sv: 0, fly: false };

const sheer = TA.hull.sheer;
function ground(x, z, y = 0) { // ayak altındaki en yüksek yüzey; null: duvar
  if (Math.abs(x) > 168 || z < -48 || z > 108) return null;
  for (const w of TA.walls) if (G.placed.has(w.pid) && x > w.xa - .3 && x < w.xb + .3) { const yl = y - SHIP_Y - sheer(x); if (yl + 1.5 > w.y0 && yl < w.y1 - .3 && Math.abs(z) < w.hf(clamp(x, w.xa, w.xb)) + .3) return null; }
  let g = 0; if (Math.abs(x) < 135 && Math.abs(z) < 15) for (const d of TA.decks) if (x >= d.xa && x <= d.xb && G.placed.has(d.pid) && Math.abs(z) <= d.hf(x) && (!d.s || z * d.s >= -.05)) { const h = SHIP_Y + d.y(x); if (h <= y + .6 && h > g) g = h; }
  if (g === 0 && y < 2 && Math.abs(z - YD.belt) < 2.6 && x > YD.x0 && x < YD.x1) g = YD.beltY; if (g < 1 && y < 2) { if (Math.hypot(x - DESK.x, z - DESK.z) < .55) return null; if (keelAt(x, .5, z)) return null; if (TA.Station) for (const [a, b, c, d] of TA.Station.blocks) if (x > a - .22 && x < b + .22 && z > c - .22 && z < d + .22) return null; if (z > 98) for (const c of hall.cases) if (Math.abs(x - c.x) < .84 && Math.abs(z - c.z) < .64) return null; if (z > YD.belt - 11.5 && z < YD.belt + 12 && x < YD.x0 + .3 || Math.abs(x - YD.px) < 2.2 && Math.abs(Math.abs(z - YD.belt) - 3.5) < .7) return null; if (hall.cranes) for (const c of hall.cranes) if (Math.hypot(x - c.post.x, z - c.post.z) < .42) return null; if (Math.abs(z) < 1.9 && x > -110 && x < 124 && Math.abs(((x + 110.25) % 4.5) - 2.25) < .95) return null; }
  return g;
}
const inBox = (b, x, z, r) => x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r, hitBox = (x, z, r = .25) => vehs().some(v => inBox(v.box, x, z, r)) || solids.some(b => x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r);
function canGo(x0, z0, x, z) { const y = wk.y, g = ground(x, z, y); if (g == null) return ground(x0, z0, y) == null && Math.abs(x) < 168 && z > -48 && z < 108; if (!wk.vy && y > 3 && g < y - 1.3) return false; return y > 2 || !hitBox(x, z) || hitBox(x0, z0); }
function toggleFly() { wk.fly = !wk.fly; wk.vy = 0; if (wk.fly) { wk.sv = 3; TA.sfx.loop('crane', true); later(.5, () => TA.sfx.loop('crane', false)); } else wk.sx = wk.sy = 0; TA.sfx.click(); ui(); }
const BK = []; for (const y of [.15, .8, 1.4, 1.95]) for (const [a, b] of [[-.42, -.42], [.42, -.42], [-.42, .42], [.42, .42], [0, 0]]) BK.push([a, y, b]);
const basketFree = (x, y, z) => { if (Math.abs(z) > 24) return true; for (const [a, b, c] of BK) if (TA.Solid.at(x + a, y + b - SHIP_Y, z + c) || keelAt(x + a, y + b, z + c)) return false; return true; };
/* Kumandadayken sepet yükü arkadan izler */
function chase() { const c = G.cr, h = c.h, p = h ? h.pos : { x: c.x, y: c.y - 3, z: c.z }, sz = h ? h.p.size.length() : 6, R1 = 13 + sz * .55, R0 = 7 + sz * .5, dx = p.x - wk.x, dz = p.z - wk.z, d = Math.hypot(dx, dz) || 1, v = d > R1 ? Math.min(24, (d - R1) * 1.6) : d < R0 ? -Math.min(10, (R0 - d) * 1.4) : 0, dy = p.y + 1.5 - (wk.y + 1.6); return [dx / d * v, dz / d * v, Math.abs(dy) > 5 ? clamp(dy - Math.sign(dy) * 5, -12, 12) * 1.2 : 0]; }
function movePlayer(dt) {
  if (G.ges && !busy() && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'ArrowUp', 'ArrowDown'].some(k => keys[k]) || G.ges && Math.hypot(wk.jx, wk.jz) > .3) endGes(); const dv = driving(), on = !busy(), f = on ? (!dv && keys.KeyW || keys.ArrowUp ? 1 : 0) - (!dv && keys.KeyS || keys.ArrowDown ? 1 : 0) - (dv ? 0 : wk.jz) : 0, r = on ? (dv ? (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0) : (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + wk.jx) : 0;
  if (on && !dv) wk.yaw += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * dt * 1.9; const l = Math.max(1, Math.hypot(f, r)), run = keys.ShiftLeft || keys.ShiftRight || touch && Math.hypot(wk.jx, wk.jz) > .95, sn = Math.sin(wk.yaw), cs = Math.cos(wk.yaw);
  if (wk.fly) {
    const up = on && !dv ? (keys.Space ? 1 : 0) - (keys.KeyC ? 1 : 0) + wk.jy : 0, fo = dv && on ? chase() : [0, 0, 0], sp = (run && !dv ? 40 : 15) * (1 + eco.sk.cevik * .15) / l, k = 1 - Math.exp(-dt * 4.5); wk.sx += ((-sn * f + cs * r) * sp + fo[0] - wk.sx) * k; wk.sy += ((-cs * f - sn * r) * sp + fo[1] - wk.sy) * k; wk.sv += (up * (run ? 24 : 12) + fo[2] - wk.sv) * k;
    const n = Math.max(1, Math.ceil(Math.hypot(wk.sx, wk.sy, wk.sv) * dt / .3)), solid = ['build', 'rivet', 'paint', 'wait', 'wire'].includes(G.mode), stuck = solid && !basketFree(wk.x, wk.y, wk.z); for (let i = 0; i < n; i++) for (const [a, v] of [['x', 'sx'], ['z', 'sy'], ['y', 'sv']]) { const s = wk[v] * dt / n, c = { x: wk.x, y: wk.y, z: wk.z }; c[a] = a === 'x' ? clamp(c.x + s, -165, 165) : a === 'z' ? clamp(c.z + s, -42, 104) : clamp(c.y + s, .12, 70); if (!solid || stuck || basketFree(c.x, c.y, c.z)) wk[a] = c[a]; else { if (Math.abs(wk[v]) > 7 && clock - (wk.hit || 0) > .8) { wk.hit = clock; TA.sfx.clank(.6); if (!REDUCED) shake = .025; } wk[v] = 0; } } wk.eye += (1.66 - wk.eye) * k; wk.v = 0; TA.sfx.loop('crane', on && Math.hypot(wk.sx, wk.sy, wk.sv) > 3);
    const sway = REDUCED ? 0 : Math.sin(clock * 1.7) * .02; camera.position.set(wk.x, wk.y + wk.eye + sway, wk.z);
  } else {
    const crouch = on && !dv && keys.KeyC, sp = (crouch ? 1.6 : run ? 10 : 4.4) * (1 + eco.sk.cevik * .15) / l, k = 1 - Math.exp(-dt * 11); wk.sx += ((-sn * f + cs * r) * sp - wk.sx) * k; wk.sy += ((-cs * f - sn * r) * sp - wk.sy) * k;
    const n = Math.max(1, Math.ceil(Math.hypot(wk.sx, wk.sy) * dt / .2)); for (let i = 0; i < n; i++) { const nx = wk.x + wk.sx * dt / n, nz = wk.z + wk.sy * dt / n; if (canGo(wk.x, wk.z, nx, nz)) { wk.x = nx; wk.z = nz; } else if (canGo(wk.x, wk.z, nx, wk.z)) { wk.x = nx; wk.sy = 0; } else if (canGo(wk.x, wk.z, wk.x, nz)) { wk.z = nz; wk.sx = 0; } else { wk.sx = wk.sy = 0; break; } }
    const g = ground(wk.x, wk.z, wk.y) ?? 0, deck = g > 3; if (on && !dv && keys.Space && wk.y <= g + .02 && !wk.vy) { wk.vy = 3.6; TA.sfx.step(deck); }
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
  const el = $('belt'); if (!el) return; const show = ['build', 'rivet', 'paint', 'wait', 'wire'].includes(G.mode) && !G.noui && !driving(); el.hidden = !show; const n = cap(), [lv, x, nx] = lvlOf(eco.x); let h = `<div class="sl">`; for (let i = 0; i < n; i++) { const id = eco.belt[i]; h += id ? `<button type="button" data-tool="${id}" aria-pressed="${G.tool === id}" title="${TL[id].n}" aria-label="${TL[id].n}">${TA.toolIcon(id)}${touch ? '' : `<b>${i + 1}</b>`}</button>` : `<i>${touch ? '' : `<b>${i + 1}</b>`}</i>`; } h += `</div><button type="button" class="ct" data-shop="1" aria-label="Atölye"><span class="${eco.b ? '' : 'z'}">Cıvata <b>${eco.b}</b></span><span class="${eco.a || !has('havali') ? '' : 'z'}">Hava <b>${eco.a}</b></span><span>Şilin <b>${eco.m}</b></span><span class="lv${eco.sp ? ' n' : ''}">Ustalık <b>${lv}</b><u style="width:${Math.round(x / nx * 100)}%"></u></span></button>`;
  if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } if (hall && TA.Station) for (const it of TA.Station.items) it.o.visible = !has(it.t.id);
  const k = eco.belt.join() + G.tool + n; if (k !== beltK && hands.L) { beltK = k; if (beltV) camera.remove(beltV); beltV = new T.Group(); const b = TA.beltMesh(eco.belt, G.tool, n); b.rotation.y = Math.PI; beltV.add(b); { const pb = new TA.PB(), M = TA.M, sh = TA.std({ color: 0x27405e, roughness: .95 }); pb.ball(1, sh, 0, .02, 0, V(.17, .1, .125)); const bd = pb.build(); beltV.add(bd); beltV.legs = [-1, 1].map(s => { const q = new TA.PB(); q.cyl(.085, .06, .74, sh, 0, -.4, 0, null, 16); q.box(.1, .09, .27, M.dark, 0, -.86, -.06); q.ball(1, M.dark, 0, -.83, -.17, V(.05, .05, .07)); const l = q.build(); l.position.set(s * .095, 0, 0); beltV.add(l); return l; }); } onTop(beltV); camera.add(beltV); }
}
$('belt').onclick = e => { const b = e.target.closest('button'); if (!b) return; b.dataset.tool ? drawTool(b.dataset.tool) : shop(); cv.focus({ preventScroll: true }); };
const nearBench = () => Math.hypot(wk.x - 34.5, wk.z - 83) < 13 && wk.y < 6;
function useStation(t) {
  if (t.type === 'post') return takeCrane(t.c);  if (t.type === 'bench') return shop(); if (t.type === 'supply') { const b = boltMax() - eco.b, a = airMax() - eco.a; if (b <= 0 && a <= 0) return toast('Kesen ve tüpün zaten dolu'); eco.b = Math.max(eco.b, boltMax()); eco.a = Math.max(eco.a, airMax()); TA.sfx.refill(); toast(`Kese doldu: ${eco.b} cıvata, ${eco.a} hava`, 'ok'); beltUi(); return save(); }
  const id = t.t.id; if (has(id)) { eco.belt.splice(eco.belt.indexOf(id), 1); if (G.tool === id) G.tool = null; eco.b = Math.min(eco.b, boltMax()); eco.a = Math.min(eco.a, airMax()); TA.sfx.drop(); beltUi(); ui(); return save(); }
  if (eco.belt.length >= cap()) { TA.sfx.bad(); return toast(`Kemerin dolu. Bir aleti yerine as ya da tezgâhta kemeri büyüt`, 'bad'); }
  if (!eco.own.includes(id)) { if (eco.m < t.t.cost) { TA.sfx.bad(); return toast(`${t.t.n} ${t.t.cost} şilin. ${t.t.cost - eco.m} şilin eksiğin var`, 'bad'); } eco.m -= t.t.cost; eco.own.push(id); TA.sfx.coin(); } else TA.sfx.pick();
  eco.belt.push(id); if (id === 'havali') eco.a = Math.max(eco.a, 20); toast(t.t.n + ' kemerinde' + (t.t.hand && !touch ? `, ${eco.belt.length} ile eline al` : ''), 'ok'); beltUi(); ui(); save();
}
function findStation() { const S = TA.Station, c = camera.position; if (!S || G.held) return null; let b = null, ba = .11; for (const k of hall.cranes) if (k.post.distanceTo(c) < 3.4 && angTo(k.post) < .42) return { type: 'post', c: k }; if (Math.hypot(c.x - 36.6, c.z - 81.5) < 5) for (const it of S.items) { const d = it.pos.distanceTo(c), a = angTo(it.pos); if (d < 4 && a < ba) { ba = a; b = { type: 'tool', t: it.t }; } } if (b) return b; if (S.bench.distanceTo(c) < 4.4 && angTo(S.bench) < .4) return { type: 'bench' }; for (const q of S.supplies) if (q.distanceTo(c) < 4.2 && angTo(q) < .4) return { type: 'supply' }; return null; }
const stationText = (s, E) => s.type === 'post' ? (s.c.by ? `Vinç ${s.c.i + 1} kumandası arkadaşında` : E + (G.cr === s.c ? `Vinç ${s.c.i + 1} kumandasını yerine as` : `Vinç ${s.c.i + 1} kumandasını al`)) : s.type === 'bench' ? E + 'Tezgâh: alet yükselt, yetenek seç' : s.type === 'supply' ? E + `Kese ve tüpü doldur (${eco.b}/${boltMax()}, ${eco.a}/${airMax()})` : has(s.t.id) ? E + s.t.n + ' yerine as' : eco.own.includes(s.t.id) ? E + s.t.n + ', kemere tak' : E + `${s.t.n}, ${s.t.cost} şilin`;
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
function errand() { const n = needTool(), W = TA.Station; if (!W) return null; if (n && !has(n)) return { p: W.wall, n: 'alet duvarı' }; if (G.mode === 'build' && !G.held && !driving()) { if (!has('anahtar') && !has('havali')) return { p: W.wall, n: 'alet duvarı' }; if (eco.b < 1 && bolts.some(b => !bolted(b.p, b.i))) { const c = camera.position, q = W.supplies.reduce((a, b) => a.distanceTo(c) < b.distanceTo(c) ? a : b); return { p: q, n: 'cıvata sandığı' }; } if (!G.cr && !bolts.some(b => !bolted(b.p, b.i)) && !parts.some(p => p.hand && p.onFloor)) { const c = camera.position, L = hall.cranes.filter(k => !k.by), w = L.filter(k => parts.some(p => pickable(p) && bayOf(p.floor.x) === k.i)), q = (w.length ? w : L).reduce((a, b) => !a || b.post.distanceTo(c) < a.post.distanceTo(c) ? b : a, null); if (q) return { p: q.post, n: `Vinç ${q.i + 1} kumandası` }; } } return null; }

/* ---------- Eller ve aletler ---------- */
const vm = new T.Group(); camera.add(vm); let hands = {}, vmPart = null, kick = 0, swayX = 0, swayY = 0, vmUp = 1;
const onTop = o => { o.traverse(k => { k.layers.set(1); k.castShadow = false; k.frustumCulled = false; }); return o; };
function buildHands() {
  const mk = (p, s) => { const m = onTop(TA.handMesh(p, s)); m.visible = false; vm.add(m); return m; };
  const tool = f => { const pb = new TA.PB(); f(pb); const g = onTop(pb.build()); g.visible = false; vm.add(g); return g; }, E = (x, y, z) => new T.Euler(x, y, z);
  hands = { R: { grip: mk('grip', 1), pistol: mk('pistol', 1), hold: mk('hold', 1) }, L: { grip: mk('grip', -1), hold: mk('hold', -1) },
    hammer: tool(pb => { pb.rod(V(0, -.1, .02), V(0, .26, -.03), .013, M.wood, 10); pb.box(.05, .055, .13, M.dark, 0, .27, -.035); pb.cyl(.03, .034, .035, M.steel, 0, .27, -.115, E(HALF, 0, 0), 14); pb.box(.03, .03, .05, M.steel, 0, .27, .05); }),
    cut: tool(pb => { for (const s of [-1, 1]) { pb.add(new T.TorusGeometry(.026, .007, 8, 18), M.red, { p: V(s * .028, 0, 0), r: E(-HALF, 0, 0) }); pb.rod(V(s * .02, 0, -.025), V(-s * .012, 0, -.2), .008, M.steel, 6, .003); } pb.cyl(.008, .008, .016, M.brass, 0, 0, -.095, null, 10); }),
    gun: tool(pb => { pb.box(.035, .11, .045, M.dark, 0, -.02, .03, E(.25, 0, 0)); pb.cyl(.021, .024, .17, M.steel, 0, .05, -.03, E(HALF, 0, 0), 14); pb.cyl(.012, .02, .035, M.brass, 0, .05, -.13, E(HALF, 0, 0), 14); pb.box(.01, .05, .012, M.brass, 0, .0, -.015, E(-.2, 0, 0)); }) };
  hands.wrench = tool(pb => { pb.cyl(.036, .04, .15, M.dark, 0, .055, .01, E(HALF, 0, 0), 22); pb.cyl(.041, .041, .05, hall.mats.yellow, 0, .055, .055, E(HALF, 0, 0), 22); pb.cyl(.026, .034, .05, M.steel, 0, .055, -.09, E(HALF, 0, 0), 20); pb.box(.036, .13, .05, M.dark, 0, -.045, .045, E(.16, 0, 0)); pb.box(.012, .035, .014, M.red, 0, .005, .008); pb.cyl(.013, .013, .3, M.dark, 0, -.24, .1, E(.35, 0, 0), 12); });
  hands.ratchet = onTop(TA.toolMesh('anahtar')); hands.ratchet.visible = false; vm.add(hands.ratchet); lampL = new T.SpotLight(0xfff1d6, 0, 45, .55, .8, .8); lampL.position.set(0, .15, 0); lampL.target.position.set(0, -.2, -5); camera.add(lampL, lampL.target); lampL.layers.enable(1);
  hands.socket = tool(pb => { pb.cyl(.024, .024, .06, M.steel, 0, 0, 0, E(HALF, 0, 0), 6); pb.cyl(.012, .012, .06, M.steel, 0, 0, .045, E(HALF, 0, 0), 12); });
  hands.remotes = [0, 1, 2, 3].map(i => { const r = onTop(TA.remoteMesh(i)); r.visible = false; vm.add(r); return r; });
  hands.cupMat = new T.MeshStandardMaterial({ color: 0x8e2420, roughness: .35 }); const c = new T.Mesh(new T.CylinderGeometry(.04, .032, .085, 18), hands.cupMat); c.position.set(0, .115, -.02); hands.gun.add(onTop(c));
}
let vmS = 1;
function vmFit() { if (!vmPart || !G.held) return; const p = G.held.list[0], sz = p.size.clone().multiplyScalar(S), hw = .95 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect, big = Math.max(sz.x, sz.z, sz.y * 1.35), want = Math.min(1.0, hw * 1.5); vmS = Math.min(1, want / big); vmPart.scale.setScalar(vmS * S); vmPart.userData.h = sz.y * vmS; vmPart.userData.w = Math.min(.3, Math.max(sz.x, sz.z) * vmS / 2 + .02, hw * .72); }
function showHeld() {
  if (vmPart) { vm.remove(vmPart); vmPart = null; } if (!G.held) return; const p = G.held.list[0], g = new T.Group();
  p.inner.children.forEach(m => g.add(m.isMesh ? new T.Mesh(m.geometry, m.material) : new T.LineSegments(m.geometry, m.material)));
  vmPart = onTop(g); vm.add(g); vmUp = 1; vmFit();
}
const tq = new T.Quaternion(), ty = V(0, 1, 0), tq2 = new T.Quaternion();
/* El, aletin üstündeki bir noktayı kavrar: o tutma noktası, d baş parmak yönü (ikisi de aletin ekseninde), f dirsek yönü */
const hv = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)], showHand = (side, pose, t, o, d, f, at) => { const h = hands[side][pose]; h.visible = true; hv[0].set(...o); hv[1].set(...d); hv[2].set(...f); if (t) { hv[0].applyQuaternion(t.quaternion).add(t.position); hv[1].applyQuaternion(t.quaternion); } TA.poseHand(h, hv[0], hv[1], hv[2], at); };
function updateVm(dt) {
  const k = 1 - Math.exp(-dt * 10), bobA = REDUCED ? 0 : Math.min(1, (wk.v || 0) / 3), bx = Math.sin(wk.bob) * .012 * bobA, by = -Math.abs(Math.cos(wk.bob)) * .012 * bobA; swayX *= 1 - k; swayY *= 1 - k; vmUp *= 1 - k * .8; kick *= Math.exp(-dt * 11);
  vm.position.set(bx + clamp(swayX, -.05, .05), by + clamp(swayY, -.04, .04) - vmUp * .5, 0); const { hammer, gun, cut } = hands, nar = clamp(camera.aspect * 1.15, .5, 1), dv = driving(); for (const s of ['L', 'R']) for (const p in hands[s]) hands[s][p].visible = false;
  const use = G.held || dv || G.mode === 'open' ? null : G.tool; hands.wrench.visible = hands.socket.visible = hands.ratchet.visible = false; hands.remotes.forEach(r => r.visible = false); hands.useWrench = use === 'havali'; hammer.visible = use === 'cekic'; gun.visible = use === 'boya'; cut.visible = G.mode === 'open';
  if (beltV) { const v = wk.pitch < -.5 && !G.held && !use && !dv && FPS(); beltV.visible = v; if (v) { beltV.rotation.x = -wk.pitch; beltV.position.set(0, -.66 * Math.cos(wk.pitch), .66 * Math.sin(-wk.pitch) * -1); const s = wk.fly ? 0 : Math.sin(wk.bob || 0) * Math.min(.5, Math.hypot(wk.sx || 0, wk.sy || 0) * .08); beltV.legs[0].rotation.x = s; beltV.legs[1].rotation.x = -s; } }
  if (G.held && vmPart) { const u = vmPart.userData, cy = -.15 - u.h / 2 * .8, h = G.held; const it = h.list[0], sl = G.target?.type === 'slot' && G.target.g.p; tq2.setFromAxisAngle(ty, it.rot * HALF); if (it.sym === 4) { if (sl) tq2.copy(sl.q); else tq2.multiply(it.q); } if (!h.q) h.q = tq2.clone(); h.q.slerp(tq2, 1 - Math.exp(-dt * 13)); vmPart.position.set(0, Math.max(cy, -.52), -.95); vmPart.quaternion.copy(tq.copy(camera.quaternion).invert().multiply(h.q));
    const hy = Math.max(cy, -.52) - u.h * .22 - .02; for (const [s, k] of [['R', 1], ['L', -1]]) showHand(s, 'hold', null, [k * u.w, hy, -.87], [k * .74, .56, -.1], [k * .22, -.42, .88]); }
  else if (use === 'anahtar') { const wr = hands.wk_ = lerp(hands.wk_ || 0, wrenching ? 1 : 0, 1 - Math.exp(-dt * 12)), sw = wr * Math.sin(clock * 15) * .16, x = lerp(.19 * nar, .125, wr) + sw * .12, y = lerp(-.2, -.125, wr) - sw * .08, z = lerp(-.43, -.37, wr), yw = lerp(.55, .75, wr) + sw * .5, px = lerp(.85, .44, wr), r = hands.ratchet; r.visible = true; r.position.set(x, y + .02, z); r.rotation.set(px, yw, -.1, 'YXZ'); showHand('R', 'grip', r, [0, 0, .012], [0, 0, -1], [0, 0, 0]); hv[2].set(.34, -.6, .72); TA.poseHand(hands.R.grip, hv[0], hv[1], hv[2]); }
  else if (dv) { const r = hands.remotes[G.cr.i], I = ctlIn(), nf = nar < .8 ? 1.42 : 1; r.visible = true; r.position.set(0, -.2 * nf, -.44 * nf); r.rotation.set(.55, 0, 0); hands.jx = lerp(hands.jx || 0, I.r, k); hands.jz = lerp(hands.jz || 0, I.f, k); hands.jy = lerp(hands.jy || 0, I.up, k); for (const [s, q, a, b] of [['R', 1, 0, hands.jy], ['L', -1, hands.jx, hands.jz]]) showHand(s, 'hold', null, [q * .118 + a * .004, -.2 * nf - .017 + b * .003, -.44 * nf + .015 - b * .006], [-q * .42, .84, -.36], [q * .3, -.5, .8], [0, -.026, -.07]); }
  else if (hands.useWrench) { const j = wrenching ? (Math.random() - .5) * .006 : 0, x = .17 * nar, y = -.17, z = -.44, w = hands.wrench; w.visible = hands.socket.visible = true; w.position.set(x + j, y + j, z); w.rotation.set(.06, .24, 0); hands.socket.position.set(x + j - .028, y + .05 + j, z - .135); hands.socket.rotation.set(.06, .24, clock * (wrenching ? 40 : 0)); showHand('R', 'pistol', w, [0, -.034, .05], [0, 1, -.16], [0, 0, 1]); hv[2].set(.22, -.42, .88); TA.poseHand(hands.R.pistol, hv[0], hv[1], hv[2]); showHand('L', 'hold', w, [-.012, .03, -.045], [.55, .1, -.8], [0, 0, 1]); hv[2].set(-.5, -.6, .55); TA.poseHand(hands.L.hold, hv[0], hv[1], hv[2]); }
  else if (hammer.visible || gun.visible || cut.visible) { const x = .25 * nar, y = -.23, z = -.52, tool = hammer.visible ? hammer : gun.visible ? gun : cut; tool.position.set(x, y + (cut.visible ? .075 : .035), z - .055); tool.rotation.set(hammer.visible ? -.25 - kick * 1.25 : gun.visible ? .04 + (sprayOn() ? Math.random() * .02 : 0) : .1, hammer.visible ? .3 : .16, hammer.visible ? .12 : 0); tool.position.z -= kick * .16; if (hammer.visible) { showHand('R', 'grip', tool, [0, -.02, 0], [0, 1, -.1], [0, 0, 1]); hv[2].set(.25, -.55 + kick * .3, .8); TA.poseHand(hands.R.grip, hv[0], hv[1], hv[2]); } else if (gun.visible) { showHand('R', 'pistol', tool, [0, -.022, .034], [0, 1, -.25], [0, 0, 1]); hv[2].set(.2, -.45, .87); TA.poseHand(hands.R.pistol, hv[0], hv[1], hv[2]); } else { showHand('R', 'grip', tool, [0, -.004, .004], [-.75, .6, -.2], [0, 0, 1]); hv[2].set(.25, -.5, .83); TA.poseHand(hands.R.grip, hv[0], hv[1], hv[2]); } }
  else if (wk.fly) for (const [s, q] of [['R', 1], ['L', -1]]) showHand(s, 'grip', null, [q * .3 * nar, -.45, -.62], [-q, .04, 0], [q * .2, -.62, .76]);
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

/* ---------- Vinçler: kumandayı al, kancayı parçanın üstüne sür, bağla, yuvasına götür ---------- */
const nearestSlot = (kind, pos) => { let b = null, bd = 1e9; for (const g of ghosts) if (g.p.kind === kind) { const d = g.c.distanceTo(pos); if (d < bd) { bd = d; b = g; } } return b; };
const Sol = TA.Solid, syncSolid = () => Sol.sync(parts, seated);
const slotAp = g => { if (!g.ap || g.apN !== Sol.on.size) { syncSolid(); g.ap = Sol.approach(g.p); g.apN = Sol.on.size; } return g.ap; };
const hitN = (p, v, q, lim, fine) => Sol.hits(p, v.x, v.y - SHIP_Y, v.z, q, lim, fine);
G.cr = null; Object.defineProperties(G, { hook: { get: () => G.cr ? G.cr.h : null, set: v => { if (G.cr) G.cr.h = v; } }, sling: { get: () => G.cr ? G.cr.sl : null, set: v => { if (G.cr) G.cr.sl = v; } } });
const driving = () => !!G.cr?.ctl, withCr = (c, f) => { const k = G.cr; G.cr = c; const r = f(); if (G.cr === c) G.cr = k; return r; }, myCranes = () => hall.cranes.filter(c => c.mine), BLK = 1.55, GAP = 12.5, BOX_Z = [-27, 77];
const slen = p => p.sl ?? (p.sl = Math.max(-5, Math.min(p.size.y > 14 ? 1.6 : 4.2, 70.6 - p.home.y - SHIP_Y - p.size.y / 2))), ext = (p, q) => boxQ(p.size, V(0, 0, 0), q).max.y;
function takeCrane(c) {
  if (c.by) { TA.sfx.bad(); return toast(`Vinç ${c.i + 1} kumandası ${TA.Net.peers.get(c.by)?.name || 'başkasında'}`, 'bad'); } if (G.held) return toast('Önce elindeki parçayı bırak'); if (G.cr === c) { if (c.h) return toast('Yük asılıyken kumanda asılmaz', 'bad'); c.mine = c.ctl = false; G.cr = null; TA.sfx.drop(); toast('Kumanda yerine asıldı'); return ui(); }
  const o = G.cr; if (o) { o.ctl = false; if (!o.h) o.mine = false; } G.cr = c; if (!c.mine) { c.mine = true; c.claim = 1 + Math.floor(Math.random() * 9e4); } G.tool = null; beltUi(); TA.sfx.pick(); toast(`Vinç ${c.i + 1} kumandası sende`, 'ok'); if (!c.h || c.h.phase !== 'set') c.ctl = true; vmUp = 1; wk.sx = wk.sy = wk.sv = 0; ui();
}
function toggleCtl() {
  const c = G.cr; if (!c) { const f = hall.cranes.filter(c => !c.by), n = f.sort((a, b) => a.post.distanceTo(camera.position) - b.post.distanceTo(camera.position))[0]; if (n && (n.post.distanceTo(camera.position) < 5 || has('telsiz'))) return takeCrane(has('telsiz') ? f.sort((a, b) => Math.abs(a.x - wk.x) - Math.abs(b.x - wk.x))[0] : n); TA.sfx.bad(); return toast('Önce kumanda direğinden bir vinç kumandası al'); }
  if (G.held) return toast('Önce elindeki parçayı bırak'); const h = c.h; if (h?.phase === 'set') return toast(`Vinç parçayı tutuyor. ${Math.max(1, h.need - tight(h.p))} cıvata daha sık`); if (!c.ctl && Math.hypot(c.x - wk.x, c.z - wk.z) > 95) return toast('Vinç çok uzakta, sepetle yaklaş'); c.ctl = !c.ctl; if (c.ctl) { G.tool = null; beltUi(); } c.vx = c.vz = c.vy = 0; if (h) h.vel.set(0, 0, 0); wk.sx = wk.sy = wk.sv = 0; vmUp = c.ctl ? 1 : vmUp; TA.sfx.click(); TA.sfx.loop('crane', false); clearPv(); ui();
}
const ctlIn = () => { const on = driving() && !busy(); return { on, f: on ? (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - wk.jz : 0, r: on ? (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + wk.jx : 0, up: on ? (keys.Space ? 1 : 0) - (keys.KeyC ? 1 : 0) + wk.jy : 0, fast: keys.ShiftLeft || keys.ShiftRight ? 1.6 : 1 }; };
const mkSpeed = () => 1 + eco.up.vinc * .35;
/* Köprüler aynı rayda: boştaki komşu vinç yol verir, dolu olan yolu keser */
let crWarn = 0;
function fitX(c, x) {
  const C = hall.cranes, s = Math.sign(x - c.x); if (!s) return x; for (let g = 0; g < 4; g++) { let ok = true; const lim = s * 158; for (let j = c.i + s, n = 1; ; j += s, n++) { if (j < 0 || j > 3) { const m = lim - s * GAP * (n - 1); if ((m - x) * s < 0) x = m; break; } const o = C[j], need = x + s * GAP * n; if ((o.x - need) * s >= 0) break; if (o.by || o.h || o.mine && o === G.cr) { if (o.by) { c.want = Math.round(x * 10) / 10; c.wantT = clock; } x = o.x - s * GAP * n; if ((x - c.x) * s < 0) x = c.x; if (clock - crWarn > 5 && G.cr === c) { crWarn = clock; toast(o.by && !(o.pl && o.pl.st) ? `Vinç ${o.i + 1} yol veriyor` : `Vinç ${o.i + 1} yolu kapatıyor`, o.by && !(o.pl && o.pl.st) ? '' : 'bad'); } ok = false; break; } } if (ok) break; }
  for (let j = c.i + s, n = 1; j >= 0 && j < 4; j += s, n++) { const need = x + s * GAP * n; if ((C[j].x - need) * s >= 0) break; C[j].x = need; } return x;
}
const openKind = new Set(), pickable = p => p.onFloor && !p.hand && !p.taken && !p.up && openKind.has(p.kind) && topFree(p);
const hookTop = c => ({ x: c.x, y: c.y - BLK, z: c.z });
/* Boş kanca */
function driveEmpty(c, dt) {
  const cur = c === G.cr, I = cur && c.ctl ? ctlIn() : { f: 0, r: 0, up: 0, fast: 1 }, sn = Math.sin(wk.yaw), cs = Math.cos(wk.yaw), mk = mkSpeed() * I.fast; let sel = null, sd = 11;
  if (cur && G.mode === 'build' && !G.crew) for (const p of parts) if (pickable(p)) { const inside = Math.max(0, Math.abs(c.x - p.floor.x) - p.fd.x / 2, Math.abs(c.z - p.floor.z) - p.fd.z / 2), d = inside * 2 + Math.hypot(c.x - p.floor.x, c.z - p.floor.z) * .5; if (d < sd) { sd = d; sel = p; } } c.sel = sel; const hd = sel ? Math.hypot(c.x - sel.floor.x, c.z - sel.floor.z) : 99; c.hd = hd;
  let yv = 0; for (const o of TA.Net.peers.values()) for (const r of o.cranes || []) if (r.want != null && r.i !== c.i) { const s = Math.sign(c.i - r.i), need = r.want + s * GAP * Math.abs(c.i - r.i); if ((need - c.x) * s > .05) yv = s * Math.min(11, Math.abs(need - c.x) * 2 + 1); }
  let tx, tz, ty = I.up * 9 * mk, auto = false; const vm = clamp(hd * 1.2, 2.4, 13) * mk; if (I.f || I.r) c.call = null; if (c.call) { const p = c.call; if (!pickable(p)) c.call = null; else { const dx = p.floor.x - c.x, dz = p.floor.z - c.z, d = Math.hypot(dx, dz), v = Math.min(14 * mk, d * 1.4 + .3); tx = dx / (d || 1) * v; tz = dz / (d || 1) * v; auto = true; if (d < .25) { c.call = null; toast('Kanca parçanın üstünde, kumandayı kaldırıp bağla', 'ok'); } } }
  if (!auto) { tx = (-sn * I.f + cs * I.r) * vm; tz = (-cs * I.f - sn * I.r) * vm; if (cur && c.ctl && sel && hd < 2.6 && !I.f && !I.r) { tx = (sel.floor.x - c.x) * 1.8; tz = (sel.floor.z - c.z) * 1.8; } }
  if (yv) tx = yv; const k = 1 - Math.exp(-dt * 3.4); c.vx += (tx - c.vx) * k; c.vz += (tz - c.vz) * k; if (c.rise) { if (c.y < c.rise) ty = 13; else c.rise = 0; } const up = c.rise > 0; c.vy += (ty - c.vy) * (1 - Math.exp(-dt * 5));
  let floorY = 3; if (sel && Math.abs(c.x - sel.floor.x) < sel.fd.x / 2 + 1.5 && Math.abs(c.z - sel.floor.z) < sel.fd.z / 2 + 1.5) floorY = sel.fbox.max.y + slen(sel) + BLK; const inS = (x, y, z) => Sol.at(x, y - 1.6 - SHIP_Y, z) || Sol.at(x, y + .6 - SHIP_Y, z), stuck = inS(c.x, c.y, c.z);
  for (const [a, v] of [['x', 'vx'], ['y', 'vy'], ['z', 'vz']]) { const d = c[v] * dt; if (Math.abs(d) < 1e-6) continue; let n = c[a] + d; if (a === 'x') n = fitX(c, clamp(n, -158, 158)); else if (a === 'z') n = clamp(n, ...BOX_Z); else n = clamp(n, Math.min(c.y, floorY), 75.5); const t = { x: c.x, y: c.y, z: c.z }; t[a] = n; if (up ? a !== 'y' && c.y < c.rise - 1.5 : !stuck && inS(t.x, t.y, t.z)) { c[v] = 0; if (a !== 'y' && !up) c.rise = Math.min(74, c.y + 3.5); continue; } c[a] = n; }
  if (stuck && !up) c.rise = Math.min(74, c.y + 3.5); if (c.y < floorY - .05) c.y += Math.min(floorY - c.y, dt * 7); c.sl = null; if (cur) TA.sfx.loop('crane', c.ctl && Math.abs(I.f) + Math.abs(I.r) + Math.abs(I.up) > 0 || !!c.call);
}
function rig(p) {
  const c = G.cr; if (!c) { TA.sfx.bad(); return toast('Bunun için vinç gerek. Kumanda direğinden bir kumanda al'); } if (c.h) { TA.sfx.bad(); return toast(c.h.phase === 'set' ? `Vinç hâlâ ${c.h.p.name} tutuyor. ${Math.max(1, c.h.need - tight(c.h.p))} cıvata daha sık` : 'Vincin dolu. Önce asılı yükü yerine indir', 'bad'); } if (!topFree(p)) return toast('Üstünde başka parça var, önce onu al', 'bad'); const g = nearestSlot(p.kind, w2(p.home)); if (!g) return toast('Bu parçanın yuvası henüz açılmadı');
  c.call = null; c.rise = 0; p.up = true; lift(p, true); updateSolids(); const a = p.floor.clone(), yw = p.frot * HALF, f = [c.x, c.y, c.z], hy = a.y + p.fd.y / 2 + slen(p) + BLK; G.hook = { p, phase: 'rig', t: 0, from: f, hy, dur: clamp(Math.hypot(f[0] - a.x, f[1] - hy, f[2] - a.z) / 9, .35, 5), pos: a.clone(), a, u: 0, yaw: yw, q: p.fq.clone(), rot: p.frot, vel: V(0, 0, 0), tilt: [0, 0], tv: [0, 0], bump: 0, get ctl() { return c.ctl; }, set ctl(v) { c.ctl = v; } }; aimEntry(G.hook); TA.sfx.pick(); toast(G.hook.side ? 'Sapan bağlanıyor. Bu parça yuvasına yandan girer' : 'Sapan bağlanıyor. Bu parça yukarıdan iner', 'ok'); ui();
}
/* Yuvanın girişi ve oraya çarpmadan gidilecek yükseklik */
function aimEntry(h) {
  const p = h.p; let g = nearestSlot(p.kind, w2(p.home)); if (!g) return; syncSolid(); if (slotAp(g).r > 1.3) for (const o of ghosts) if (o.p.kind === p.kind && slotAp(o).r < slotAp(g).r - .2) g = o; /* eş yuvalardan girişi rahat olan */ const ap = slotAp(g), d = V(...ap.d), q = p.sym === 4 ? g.p.q : yaw(h.rot * HALF), b = g.c.clone().addScaledVector(d, ap.D); b.y = Math.max(b.y, p.size.y / 2 + .4); h.goal = g; h.b = b; h.side = Math.abs(d.y) < .6; const cap = 75 - BLK - slen(p) - p.size.y / 2; let top = Math.max(8 + p.size.y / 2, b.y + (h.side ? 0 : .5)); for (const o of parts) if (o.onFloor && !o.hand && Math.abs(o.floor.x - h.pos.x) < 70) top = Math.max(top, o.fbox.max.y + p.size.y / 2 + .9);
  const e = boxQ(p.size, V(0, 0, 0), g.p.q).max, z1 = b.z, m = .8; if (!h.side || b.z < 0 || b.z - e.z < 13) top = Math.max(top, SHIP_Y + Sol.topOf(b.x - e.x - m, b.x + e.x + m, h.side && b.z > 0 ? b.z - e.z : z1 - e.z, 21) + e.y + 1.2); h.top = Math.min(top, cap);
}
const alignOf = h => { const g = nearestSlot(h.p.kind, h.pos); if (!g) return null; const d = h.pos.clone().sub(g.c), way = rotOk(g.p, h.rot), ok = way && nearQ(h.q, g.p).angleTo(g.p.q) < .14; return { way, g, d, ok, h2: Math.hypot(d.x, d.z), d3: d.length() }; };
const tight = p => p.bolts.length - loose(p);
/* Sapan ayakları: yükün o anki duruşunda üst köşelere yakın */
const slingPts = (p, c, q) => { const b = boxQ(p.size, V(0, 0, 0), q), sx = Math.min(b.max.x * .72, 9), sz = Math.min(b.max.z * .72, 5), y = b.max.y * .8; return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, d]) => V(c.x + a * sx, c.y + y, c.z + d * sz)); };
function hang(c, p, pos, q, h, ks = 1) { const e = ext(p, q), lx = (h?.tilt[0] || 0) * 6, lz = (h?.tilt[1] || 0) * 6; c.x = pos.x + lx * 2; c.z = pos.z + lz * 2; c.y = pos.y + e + slen(p) + BLK; c.sl = { pts: slingPts(p, pos, q), lean: { x: -lx, z: -lz }, yaw: 0 }; }
/* Omurga takozları da katı */
const KB = [[-109, 124, 0, 1.7], [-62, 84, 8, .8], [-62, 84, -8, .8]].map(([a, b, z, w]) => new T.Box3(V(a, 0, z - w), V(b, 2.45, z + w))), keelAt = (x, y, z) => { if (y > 2.5 || x < -109 || x > 124) return false; const m = (x + 108.75) % 4.5; return m < 1.5 && (Math.abs(z) < (y < 1.1 ? 1.7 : y < 1.9 ? 1.2 : .85) || x > -62 && x < 84 && Math.abs(Math.abs(z) - 8) < .8); };
TA.keelAt = keelAt;
const peerLoads = () => { const L = []; for (const c of hall.cranes) if (c.by && c.pl && c.pl.st === 1 && parts[c.pl.idx]) L.push(c.pl); return L; };
/* Yük engele değiyor mu: gemi, istif, araçlar, başka vinçlerin yükleri, vinç alanının sınırı */
function loadHits(h, v) {
  const p = h.p, s = p.size; if (Math.abs(v.x) > 156 || v.z < BOX_Z[0] || v.z > BOX_Z[1]) return 1e6; let n = hitN(p, v, h.q, 1e9, true); if (n < 3) n = 0; const e = ext(p, h.q), low = v.y - e < 16, others = hall.cranes.some(c => c.h && c.h !== h && c.h.phase !== 'set') || mp(); if (!low && !others) return n;
  const b = boxQ(s, v, h.q).expandByScalar(-.25); if (low) { for (const k of KB) if (b.intersectsBox(k)) n += 400; for (const o of parts) if (o.onFloor && b.intersectsBox(o.fbox)) n += 400; for (const o of vehs()) if (b.intersectsBox(o.box)) n += 400; }
  if (others) { for (const c of hall.cranes) if (c.h && c.h !== h && c.h.phase !== 'set' && b.intersectsBox(boxQ(c.h.p.size, c.h.pos, c.h.q))) n += 400; for (const l of peerLoads()) if (b.intersectsBox(boxQ(parts[l.idx].size, l.pos, yaw(l.yaw)))) n += 400; } return n;
}
function bumpLoad(h, sp) { if (h.bump > 0 || sp < .5 || h.al && h.al.way && !h.al.ok && h.al.d3 < 1.5) return; h.bump = 1.4; G.mist += .5 / (1 + eco.sk.vinc); earn(-Math.min(eco.m, Math.max(1, 3 - eco.sk.vinc)), 1); TA.sfx.clank(1.1); sparks(h.pos.clone().add(V(0, -h.p.size.y * .3, 0)), 12, .6); if (!REDUCED) shake = .03; h.tv[0] += R(.25); h.tv[1] += R(.25); toast(h.side ? 'Çarptı. Bu parça yandan girer, sarı okları izle' : 'Çarptı. Önce yükselt, sarı okların hizasından gir', 'bad'); }
/* Kanca çözülünce gemiden yukarı çekilir */
function freeHook(quiet) { const h = G.hook, c = G.cr; if (!h) return; h.p.up = false; if (seated(h.p) && !h.p.baked) { h.p.obj.position.copy(h.p.home); h.p.obj.quaternion.copy(h.p.q); } c.h = null; c.sl = null; const y = SHIP_Y + Sol.topOf(c.x - 2.2, c.x + 2.2, Math.min(c.z - 1.5, 20), 22) + 4.2; c.rise = Math.min(74, Math.max(y, c.y + 5)); dirty = true; if (!quiet) { TA.sfx.drop(); toast(`Kanca çözüldü, Vinç ${c.i + 1} boşta`, 'ok'); } ui(); }
function dropLoads() { for (const c of hall.cranes) { if (c.h) { c.h.p.up = false; c.h = null; } c.sl = null; c.ctl = false; c.call = null; c.rise = 0; } }
function resetCranes() { dropLoads(); G.cr = null; for (const c of hall.cranes) { c.mine = false; c.claim = 0; if (!c.by) { c.x = c.hx; c.z = 48; c.y = 15; } c.vx = c.vy = c.vz = 0; } }
function updateHook(dt) {
  const h = G.hook, c = G.cr; if (!h) return; const p = h.p, old = h.pos.clone(), mk = mkSpeed(); h.t += dt;
  if (h.phase === 'set') { // yuvada, vinç hâlâ tutuyor: cıvatalar sıkıldıkça sallanması biter
    const n = tight(p); if (n >= h.need || p.baked) return freeHook(); if (!p.moving) { const a = REDUCED ? 0 : .035 * (1 - n / h.need); p.obj.position.set(p.home.x + Math.sin(clock * 1.9) * a, p.home.y + Math.sin(clock * 1.3) * a * .5, p.home.z + Math.cos(clock * 1.6) * a); p.obj.quaternion.copy(p.q); if (camera.position.distanceTo(w2(p.home)) < 60) shadowSoon = true; } hang(c, p, w2(p.obj.position), p.sym === 4 ? p.q : p.q, null); return; }
  const o = p.obj; o.visible = true;
  if (h.phase === 'rig') { const t = Math.min(1, h.t / h.dur), e = S0(0, 1, t); c.x = fitX(c, lerp(h.from[0], h.a.x, e)); c.y = lerp(h.from[1], h.hy, e); c.z = lerp(h.from[2], h.a.z, e); if (t >= 1 && !h.on) { h.on = true; TA.sfx.snip(); } if (h.on) c.sl = { pts: slingPts(p, h.pos, h.q), lean: { x: 0, z: 0 } }; if (h.t > h.dur + .75) { h.phase = 'lift'; h.t = 0; h.ly = 0; } o.position.copy(s2(h.pos)); o.quaternion.copy(h.q); return; }
  if (h.phase === 'lift') { h.ly = Math.min(1, h.ly + dt * 7.5 * mk / Math.max(5, h.top - h.a.y)); const e = S0(0, 1, h.ly); h.pos.y = lerp(h.a.y, h.top, e); h.u = S0(.32, .95, e); h.q.slerpQuaternions(p.fq, yaw(h.rot * HALF), h.u); h.yaw = h.rot * HALF; if (h.ly >= 1) { h.phase = 'hover'; h.u = 1; TA.sfx.click(); toast(h.side ? 'Yük havada. Gemiye doğru sür, sarı oklardan yandan gir' : 'Yük havada. Yuvasının üstüne sür, sonra indir', 'ok'); ui(); } }
  else if (h.phase === 'back') { h.ly = Math.min(1, h.ly + dt / h.dur * mk); const e = S0(.24, .74, h.ly), u = S0(0, .26, h.ly), w = S0(.72, 1, h.ly); const nx = lerp(h.s.x, h.a.x, e); h.pos.set(fitX(c, nx), lerp(lerp(h.s.y, h.top, u), h.a.y, w), lerp(h.s.z, h.a.z, e)); h.u = 1 - S0(0, .7, w); h.q.slerpQuaternions(p.fq, yaw(h.rot * HALF), h.u); if (h.ly >= 1) { c.h = null; c.sl = null; c.rise = c.y + 6; if (!backToYard(p)) o.visible = false; updateSolids(); TA.sfx.drop(); toast('Yük istife geri indi'); return ui(); } }
  else {
    const I = c.ctl && c === G.cr ? ctlIn() : { f: 0, r: 0, up: 0, fast: 1 }, sn = Math.sin(wk.yaw), cs = Math.cos(wk.yaw), A = alignOf(h); h.al = A; h.bump = Math.max(0, h.bump - dt); const fh = Math.min(A ? A.h2 : 99, h.b ? Math.hypot(h.pos.x - h.b.x, h.pos.z - h.b.z) : 99), fv = Math.min(A ? Math.abs(A.d.y) : 99, h.b ? Math.max(3, Math.abs(h.pos.y - h.b.y)) : 99), sp = clamp(fh * .7, 2, 8.5) * mk * (fh > 6 ? I.fast : 1), k = 1 - Math.exp(-dt * (2.2 + eco.sk.vinc * 1.4));
    h.vel.x += ((-sn * I.f + cs * I.r) * sp - h.vel.x) * k; h.vel.z += ((-cs * I.f - sn * I.r) * sp - h.vel.z) * k; h.vel.y += (I.up * clamp(fv * .6, 2.1, 7) * mk * I.fast - h.vel.y) * (1 - Math.exp(-dt * 5));
    const R0 = A ? slotAp(A.g).r + .3 : 0, inside = A && A.ok && A.d3 < R0, mag = has('lazer') ? 1.7 : 1, mv = h.vel.clone().multiplyScalar(dt), still = !I.f && !I.r && !I.up;
    if (A && A.ok && A.d3 < mag && still) mv.addScaledVector(A.d, -(1 - Math.exp(-dt * (1.3 + (mag - A.d3) * 3))));
    if (A && A.way && slotAp(A.g).d[1] > .99 && A.h2 < 2.8 && !I.f && !I.r && I.up < 0) { const c1 = 1 - Math.exp(-dt * 1.7); mv.x -= A.d.x * c1; mv.z -= A.d.z * c1; } // yalnız indirirken yükü ortalar
    const lane = v => { const a = slotAp(A.g), e = v.clone().sub(A.g.c), s = e.x * a.d[0] + e.y * a.d[1] + e.z * a.d[2]; if (s > -.1 && s < (a.d[1] > .99 ? 60 : a.D + .6) && e.addScaledVector(tmp.set(...a.d), -s).length() < Math.min(1.7, .4 + Math.max(0, s) * .1)) return true; const ex = A.g.c.x + a.d[0] * a.D, ey = A.g.c.y + a.d[1] * a.D, ez = A.g.c.z + a.d[2] * a.D; return v.y > ey - .3 && Math.hypot(v.x - ex, v.z - ez) < .7; }; // yuvanın açık giriş yolu
    const free = v => A && A.ok && (v.distanceTo(A.g.c) < R0 || lane(v)) || !(A && !A.ok && v.distanceTo(A.g.c) < 1.2 && v.distanceTo(A.g.c) < A.d3) && loadHits(h, v) <= Math.max(0, here), here = inside ? 0 : loadHits(h, h.pos), n = h.pos.clone().add(mv); { const x = fitX(c, n.x); if (Math.abs(x - n.x) > 1e-5) { n.x = x; mv.x = x - h.pos.x; h.vel.x = 0; } }
    if (free(n)) h.pos.copy(n); else for (const a of ['y', 'x', 'z']) { if (Math.abs(mv[a]) < 1e-5) continue; const q = h.pos.clone(); q[a] += mv[a]; if (free(q)) h.pos.copy(q); else { if (Math.abs(h.vel[a]) > .5) bumpLoad(h, Math.abs(h.vel[a])); h.vel[a] *= -.15; } }
    h.pos.y = clamp(h.pos.y, p.size.y / 2 + .3, 75 - BLK - slen(p) - p.size.y / 2 + .5); if (A && A.ok && h.pos.distanceTo(A.g.c) < .1) return seatHook(A.g.p); if (c === G.cr) TA.sfx.loop('crane', c.ctl && !still);
    let dy = h.rot * HALF - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += clamp(dy, -1.8 * dt, 1.8 * dt);
    if (p.sym === 4) { const g = nearestSlot(p.kind, h.pos); if (g) { const an = h.q.angleTo(g.p.q); if (an > 1e-4) h.q.slerp(g.p.q, Math.min(1, 1.5 * dt / an)); } } else h.q.copy(yaw(h.yaw));
  }
  if (dt > 0) { const len = Math.max(6, TA.CRANE_Y - h.pos.y) * .35, w0 = 9.8 / len, nr = h.al && h.al.d3 < 1.8; for (const [i, v] of [[0, (h.pos.x - old.x) / dt], [1, (h.pos.z - old.z) / dt]]) { const ac = clamp((v - (h['v' + i] || 0)) / dt, -14, 14); h['v' + i] = v; h.tv[i] += (-h.tilt[i] * w0 * 3 - h.tv[i] * 1.1 - ac * .055) * dt; h.tilt[i] = clamp(h.tilt[i] + h.tv[i] * dt, -.2, .2); if (nr) { h.tilt[i] *= Math.exp(-dt * 5); h.tv[i] *= Math.exp(-dt * 5); } } }
  o.position.copy(s2(h.pos)); o.quaternion.setFromEuler(new T.Euler(-h.tilt[1], 0, h.tilt[0])).multiply(h.q); const x0 = c.x, y0 = c.y, z0 = c.z; hang(c, p, h.pos, o.quaternion, h); if (dt > 0) { c.vx = (c.x - x0) / dt; c.vy = (c.y - y0) / dt; c.vz = (c.z - z0) / dt; } if (h.phase !== 'hover' || h.vel.lengthSq() > .01) shadowSoon = true;
}
/* Bütün vinçler: benimkiler sürülür, arkadaşlarınki ağdan izlenir, boştakiler bekler */
function updateCranes(dt) {
  if (!hall.cranes) return; for (const c of hall.cranes) {
    if (c.mine) { withCr(c, () => { if (c.h && c.h.phase !== 'set' && seated(c.h.p)) { c.h.p.up = false; reassign(c.h, c.h.p); reAim(); } if (c.h) updateHook(dt); }); if (!c.h) { driveEmpty(c, dt); if (c !== G.cr) c.mine = false; } }
    else if (!c.by) { c.vx = c.vz = 0; c.sl = null; if (c.rise && c.y < c.rise) { c.vy = 8; c.y += 8 * dt; } else { c.rise = 0; c.vy = 0; if (c.y < 13 && G.mode !== 'title') c.y += dt * 3; } }
    c.remote.visible = !c.mine && !c.by; hall.drawCrane(c, clock, c.sl);
  }
}
let shadowSoon = false, shadowT = 0;
/* Simetrik parçada görünüşü aynı olan yönlerden yuvaya en yakınını seç: parça otururken boşuna dönmez */
function nearQ(q, slot) { if (slot.sym < 2 || slot.sym === 4) return q; let b = q, ba = 9; for (let k = 0; k < slot.sym; k++) { const c = q.clone().multiply(yaw(k * 2 * Math.PI / slot.sym)), a = c.angleTo(slot.q); if (a < ba) { ba = a; b = c; } } return b; }
function place(slot, from, q0, s0 = 1) { q0 = nearQ(q0, slot); const o = slot.obj; o.visible = true; slot.onFloor = false; slot.moving = true; const hh = slot.size.y / 2, big = clamp(slot.size.length() / 11, .5, 2.2); o.position.copy(from); o.quaternion.copy(q0); o.scale.setScalar(s0); tween(.34, t => { o.position.lerpVectors(from, slot.home, t); o.quaternion.slerpQuaternions(q0, slot.q, t); o.scale.setScalar(lerp(s0, 1, t)); dirty = true; }, { e: 'out', end: () => { o.position.copy(slot.home); o.quaternion.copy(slot.q); o.scale.setScalar(1); slot.moving = false; dirty = true; } }); later(.26, () => { TA.sfx.clank(big); dust(w2(slot.home).add(V(0, -hh, 0)), slot.size.x / 2, Math.round(5 + big * 7)); }); }
function settle(slot, used) { if (slot !== used && slot.hand) { if (slot.onFloor) lift(slot); used.onFloor = false; if (!used.baked && !seated(used)) used.obj.visible = false; } setBit(slot.off); G.my[0]++; clearPv(); syncSolid(); refreshGhosts(); deliver(); updateSolids(); rebuildBolts(); if (loose(slot) === 0) partDone(slot); else toast(G.hook?.phase === 'set' ? `Yuvada, vinç tutuyor. ${G.hook.need} cıvata sıkınca kanca çözülür` : `Yerinde. ${loose(slot)} cıvatasını sık`, 'ok'); ui(); save(); }
function seatHook(slot) { const h = G.hook, used = h.p, from = s2(h.pos), q0 = used.obj.quaternion.clone(); TA.sfx.loop('crane', false); used.up = false; if (slot !== used) { swapParts(slot, used); const oc = hall.cranes.find(c => c !== G.cr && c.h && c.h.p === slot); if (oc) { slot.up = false; oc.h.p = used; used.up = true; used.obj.visible = true; } } if (slot.bolts.length) { Object.assign(h, { p: slot, phase: 'set', need: Math.ceil(slot.bolts.length / 2), t: 0, al: null }); G.cr.ctl = false; } else { const c = G.cr; c.h = null; c.sl = null; c.rise = c.y + 8; } place(slot, from, q0); if (!REDUCED) shake = .035; settle(slot, used); reAim(); }
/* Hedef yuvası dolan yükler yeni yuva seçer */
const reAim = () => { for (const c of hall.cranes) if (c.mine && c.h && c.h.phase !== 'set' && (!c.h.goal || seated(c.h.goal.p))) withCr(c, () => aimEntry(c.h)); };
function dropHook() { const h = G.hook, c = G.cr; if (!h) return; if (['rig', 'lift', 'back'].includes(h.phase)) return toast('Vinç çalışıyor, bitmesini bekle'); if (h.phase === 'set') return toast(`Parça yuvada. ${h.need - tight(h.p)} cıvata daha sıkmadan kanca çözülmez`); const p = h.p; if (!backToYard(p)) { c.h = null; c.sl = null; p.obj.visible = false; return ui(); } h.a = p.floor.clone(); p.up = true; lift(p, true); h.phase = 'back'; h.s = h.pos.clone(); h.ly = 0; h.top = Math.max(h.top, h.pos.y, 9 + p.size.y / 2); h.dur = 3 + h.s.distanceTo(h.a) / 11; c.ctl = false; clearPv(); updateSolids(); toast('Vinç yükü istife geri götürüyor'); ui(); }
function levelHud() {
  const L = $('level'), c = G.cr, h = G.hook, on = driving() && !busy(); let d = null, ok = false, t = '', bar = 0; if (on && h?.phase === 'hover' && h.al) { const A = h.al, far = h.b && A.d3 > 9 && h.pos.distanceTo(h.b) > 4; d = far ? h.pos.clone().sub(h.b) : A.d; ok = A.ok && A.d3 < 1; bar = clamp(d.y / 6, 0, 1); t = !A.way ? 'Yönü ters, çevir' : !A.ok && !far ? 'Dönüyor' : ok ? 'Tamam, tuşu bırak' : ''; } else if (on && !h && c.sel) { d = V(c.x - c.sel.floor.x, 0, c.z - c.sel.floor.z); ok = c.hd < 2.6; t = ok ? (touch ? 'Bağla' : 'E ile bağla') : ''; bar = clamp((c.y - c.sel.fbox.max.y - 6) / 14, 0, 1); }
  L.hidden = !d; if (!d) return; const sn = Math.sin(wk.yaw), cs = Math.cos(wk.yaw), rx = d.x * cs - d.z * sn, fy = -d.x * sn - d.z * cs, m = Math.hypot(d.x, d.z) > 6 ? 24 : 3; $('lvDot').style.transform = `translate(${clamp(rx / m, -1, 1) * 46}px,${clamp(-fy / m, -1, 1) * 46}px)`; L.className = ok ? 'enamel ok' : 'enamel'; $('lvBar').style.transform = `translateY(${-bar * 92}px)`;
  const w = [Math.abs(rx) > .25 && (rx > 0 ? 'Sola ' : 'Sağa ') + Math.abs(rx).toFixed(1), Math.abs(fy) > .25 && (fy > 0 ? 'Geri ' : 'İleri ') + Math.abs(fy).toFixed(1), Math.abs(d.y) > .25 && (d.y > 0 ? 'Aşağı ' : 'Yukarı ') + Math.abs(d.y).toFixed(1)].filter(Boolean); t = t || w.join(', ') + ' m'; if ($('lvT').textContent !== t) $('lvT').textContent = t;
}

/* Yol göstergesi */
function wayPoint() {
  const w = $('way'); let at = null; const cam3 = camera.position, pick = (L, f, n) => L.reduce((b, o) => { const d = f(o).distanceTo(cam3); return !b || d < b.d ? { d, p: f(o), n } : b; }, null);
  const er = ['build', 'rivet', 'paint'].includes(G.mode) && !G.crew && errand(); if (driving()) { const c = G.cr, H = c.h, at3 = p => ({ d: p.distanceTo(V(c.x, p.y, c.z)), p }); if (H?.phase === 'hover' && H.b) { if (H.pos.distanceTo(H.b) > 5 && (!H.al || H.al.d3 > 7)) at = { d: H.pos.distanceTo(H.b), p: H.b, n: 'giriş' }; } else if (!H && c.hd > 3) { const L = parts.filter(pickable).map(p => ({ ...at3(V(p.floor.x, p.fbox.max.y + .5, p.floor.z)), n: 'parça' })).sort((a, b) => a.d - b.d); at = L[0] || null; } }
  else if (er) { if (er.p.distanceTo(cam3) > 5) at = { d: er.p.distanceTo(cam3), ...er }; } else if (G.mode === 'build' && !G.crew) { if (G.held) at = pick(ghosts.filter(g => g.p.kind === G.held.list[0].kind), g => g.c, 'yuva'); else { const lb = pick(bolts.filter(b => !bolted(b.p, b.i)), b => b.pos, 'cıvata'); if (lb && (lb.d < 45 || !G.hook || G.hook.phase === 'set')) at = lb; else if (G.hook) at = { d: G.hook.pos.distanceTo(cam3), p: G.hook.pos, n: 'yük' }; else at = pick(parts.filter(p => p.onFloor && !p.taken && (p.hand || pickable(p))), p => p.floor, 'parça'); } }
  else if (G.mode === 'rivet') at = pick(rv.list.filter(r => r.state !== 'done'), rivetPos, 'perçin'); else if (G.mode === 'wire') at = pick([V(DESK.x, 1.3, DESK.z)], p => p, 'kürsü'); else if (G.mode === 'open') at = pick([V(0, 1.2, 75)], p => p, 'kurdele');
  if (!at || busy() || G.noui || G.ges || !driving() && G.target && ['part', 'bolt', 'slot'].includes(G.target.type) || at.d < 1.5 || G.mode === 'rivet' && rv.cur) return w.hidden = true; w.hidden = false; tmp.copy(at.p).applyMatrix4(camera.matrixWorldInverse); const back = tmp.z > 0; let [x, y] = project(at.p); if (back) { x = W - x; y = Hh; } const mx = 60, x1 = clamp(x, mx, W - mx), y1 = clamp(y, 130, Hh - (touch ? 270 : 130)), off = back || x1 !== x || y1 !== y;
  w.style.transform = `translate(${x1}px,${y1}px)`; w.classList.toggle('off', off); if (off) w.firstElementChild.style.transform = `rotate(${Math.atan2(y - Hh / 2, x - W / 2) + Math.PI / 4}rad)`; else w.firstElementChild.style.transform = 'rotate(45deg)'; const t = `${at.n} ${at.d < 10 ? at.d.toFixed(1) : Math.round(at.d)} m`; if (w.lastElementChild.textContent !== t) w.lastElementChild.textContent = t;
}
function look() {
  aimRay(); G.target = null; let text = '', cls = ''; const E = touch ? '' : '<kbd>E</kbd> '; ring(null); $('mark').hidden = true; const st0 = ['build', 'rivet', 'paint', 'wait'].includes(G.mode) && !driving() && findStation();
  if (st0) { G.target = st0; text = stationText(st0, E); cls = 'hot'; if (G.mode === 'paint') pt.hit = null; }
  else if (G.mode === 'build' && !G.crew) {
    const h = G.hook, s = G.held && findSlot(), k = driving() ? -1 : findBolt(); pickGlow(driving() && !h ? G.cr.sel : null);
    if (driving()) { const A = h?.phase === 'hover' && h.al; if (A && A.d3 < 45) preview(A.g, A.ok && A.d3 < 1.2, h.p, h.rot); else if (pv) preview(null); if (!h) { const p = G.cr.sel; if (p && G.cr.hd < 2.6) { text = E + p.name + ', sapanı bağla'; cls = 'ok'; } else if (p) text = 'Kancayı ' + p.name + ' üstüne getir'; } }
    else {
      if (s && s.same && !s.far && s.i > 0) activate(s.i); const seatable = s && s.same && !s.far; if (G.held) preview(seatable ? s.g : null, seatable && rotOk(s.g.p), G.held.list[0], G.held.list[0].rot);
      const p = k < 0 && !seatable && (!G.held || G.held.list.length < BAG) && findPart();
      if (k >= 0 && !seatable) { G.target = { type: 'bolt', k }; const b = bolts[k], mw = myWrench(); if (isWrench(G.tool) && eco.b > 0 && (G.tool !== 'havali' || eco.a > 0)) { const q = torque(); if (wrenching) { text = b.k >= 1 ? 'Bırak!' : ''; cls = b.k >= 1 ? 'ok' : 'hot'; } else { text = (touch ? 'Basılı tut, yeşilde bırak' : 'Sol tık basılı, yeşilde bırak') + ` (${loose(b.p)} kaldı)`; cls = 'hot'; } } else { cls = 'bad'; text = !mw ? 'Anahtarın yok, alet duvarından al' : eco.b < 1 ? 'Kesende cıvata kalmadı, sandıktan doldur' : !isWrench(G.tool) ? (touch ? 'Dokun: ' : '<kbd>' + (eco.belt.indexOf(mw) + 1) + '</kbd> ') + TL[mw].n + ', kemerden çıkar' : has('anahtar') ? 'Hava bitti, cırcırlı anahtara geç' : 'Hava bitti, tüpü doldur'; } }
      else if (seatable) { G.target = { type: 'slot', ...s }; const n = s.g.p.name; if (rotOk(s.g.p)) { text = E + 'Tak: ' + n; cls = 'ok'; } else { text = 'Yönü ters, ' + (touch ? '' : '<kbd>R</kbd> ile ') + 'çevir'; cls = 'bad'; } }
      else if (p && (p.hand || !G.held)) { G.target = { type: 'part', p }; const V_ = touch ? '' : '<kbd>V</kbd> '; text = p.hand ? E + p.name + (G.held ? ', bunu da al' : ', eline al') : !G.cr ? p.name + ': vinç kumandası gerek' : h ? p.name + (h.phase === 'set' ? ': vinç önceki parçayı tutuyor' : ': vincin dolu') : !openKind.has(p.kind) ? p.name + ': yuvası daha açılmadı, önce taşıyan parçalar' : !topFree(p) ? p.name + ': üstünde parça var' : has('telsiz') ? E + p.name + ', kancayı çağır' : V_ + (touch ? 'Kumanda ile al: ' : 'kumandayı kaldır, kancayı ') + (touch ? p.name : 'buraya sür'); cls = p.hand || G.cr && !h && pickable(p) ? 'hot' : 'bad'; }
      else if (h?.phase === 'hover' && h.pos.distanceTo(camera.position) < 90 && !G.held) { G.target = { type: 'load' }; text = E + 'Yükü sen yönlendir'; cls = 'hot'; }
      else if (s && !s.far && !s.same) { text = 'Boş yuva: ' + s.g.p.name; }
    }
    for (const g of ghosts) g.near = h?.al?.g === g && !driving();
  } else if ((G.mode === 'rivet' || G.mode === 'paint') && G.tool !== needTool()) { const n = needTool(); if (rv) rv.cur = null; if (pt) pt.hit = null; if (has(n)) { G.target = { type: 'draw', id: n }; text = (touch ? 'Dokun: ' : `<kbd>${eco.belt.indexOf(n) + 1}</kbd> `) + TL[n].n + ', kemerden çıkar'; cls = 'hot'; } else text = TL[n].n + ' alet duvarında asılı'; }
  else if (G.mode === 'rivet') [text, cls] = lookRivet(E) || ['', '']; else if (G.mode === 'paint') [text, cls] = lookPaint() || ['', ''];
  else if (G.mode === 'wire') { const c = V(DESK.x, 1.2, DESK.z); if (c.distanceTo(camera.position) < 3 && angTo(c) < .5) { G.target = { type: 'desk' }; text = E + 'Elektrik panosunu aç'; cls = 'hot'; } }
  else if (G.mode === 'open') { const d = (75 - ray.ray.origin.z) / (ray.ray.direction.z || 1e-6), x = ray.ray.origin.x + ray.ray.direction.x * d, y = ray.ray.origin.y + ray.ray.direction.y * d; if (d > 0 && d < 3 && Math.abs(x) < 4.2 && y > .6 && y < 1.5) { G.target = { type: 'ribbon' }; text = E + 'Kurdeleyi kes'; cls = 'ok'; } }
  if (!G.target && !text) { let b = null, bd = 2.5; for (const c of hall.cases) if (c.open) { const q = V(c.x, 1.4, c.z), d = q.distanceTo(camera.position); if (d < bd && angTo(q) < .4) { bd = d; b = c; } } if (b) { G.target = { type: 'case', c: b }; text = E + 'Vitrini incele: ' + b.ex.short; cls = 'hot'; } const L = hall.caseLight; if (b) L.position.set(b.x, 1.95, b.z - .5); L.intensity = b ? .5 + hall.night * 2.2 : 0; }
  const P = $('prompt'); if (P.dataset.t !== text) { P.dataset.t = text; P.innerHTML = text; } P.hidden = !text || busy() || G.noui; const A = $('aim'); if (A.className !== cls) A.className = cls; const a = locked || touch ? [W / 2, Hh / 2] : [aimAt.x, aimAt.y]; A.style.left = a[0] + 'px'; A.style.top = a[1] + 'px'; levelHud();
}

/* ---------- Al, çevir, tak ---------- */
function act() {
  if (busy()) return; TA.sfx.start(); if (G.mode === 'rivet' && G.tool === 'cekic' && !['tool', 'bench', 'supply', 'post'].includes(G.target?.type) && strike()) return; if (driving()) { const c = G.cr; if (c.h) return ['rig', 'lift'].includes(c.h.phase) ? undefined : toggleCtl(); if (c.sel && c.hd < 2.6) return rig(c.sel); TA.sfx.bad(); return toast(c.sel ? 'Kancayı parçanın tam üstüne getir' : 'Kancayı istifteki bir parçanın üstüne sür'); } const t = G.target; if (!t) return; if (['tool', 'bench', 'supply', 'post'].includes(t.type)) return useStation(t); if (t.type === 'draw') return drawTool(t.id); if (t.type === 'bolt') { const w = myWrench(); if (w && G.tool !== w && eco.b > 0) drawTool(w); return; }
  if (t.type === 'case') return caseCard(t.c); if (t.type === 'desk') return openWire(); if (t.type === 'ribbon') return cutRibbon(); if (t.type === 'load') return toggleCtl();
  if (t.type === 'part') { const p = t.p; if (!p.hand) { const c = G.cr; if (!c) return toast('Bunun için vinç gerek. Kumanda direğinden bir kumanda al'); if (c.h || !pickable(p)) return rig(p); if (has('telsiz')) { c.call = p; c.rise = 0; TA.sfx.chime(); return toast('Vinçciye işaret verdin, kanca geliyor', 'ok'); } return toggleCtl(); } if (G.tool) { G.tool = null; beltUi(); } if (G.held) G.held.list.push(p); else G.held = { list: [p] }; lift(p); updateSolids(); if (G.held.list.length === 1) showHeld(); TA.sfx.pick(); return ui(); }
  if (t.type === 'slot') { if (!rotOk(t.g.p)) { TA.sfx.bad(); return toast('Doğru yuva, yönü ters. ' + (touch ? 'Çevir' : 'R ile çevir')); } seat(t.g.p); }
}
function activate(i) { const L = G.held.list; L.unshift(...L.splice(i, 1)); G.held.q = null; showHeld(); ui(); }
function nextItem() { if (!G.held) return cycleTool(); if (G.held.list.length > 1) { const L = G.held.list; L.push(L.shift()); G.held.q = null; showHeld(); TA.sfx.click(); ui(); } }
function rotate(d = 1) { if (G.mode === 'paint') { const n = [1, 2].map(k => (pt.z + k) % 3).find(z => !pt.done[z]); return n === undefined ? undefined : pickPaint(n); } if (driving()) { if (G.hook?.phase !== 'hover') return; G.hook.rot = (G.hook.rot + d + 4) % 4; return TA.sfx.turn(); } if (!G.held) return; const p = G.held.list[0]; p.rot = (p.rot + d + 4) % 4; TA.sfx.turn(); }
function putBack() { if (!G.held) return dropHook(); const p = G.held.list[0]; if (!toFloor(p)) return toast('Burada yer yok'); G.held.list.shift(); if (!G.held.list.length) G.held = null; clearPv(); updateSolids(); showHeld(); TA.sfx.drop(); ui(); }
const clearPv = () => { if (pv) { ship.remove(pv.g); pv = null; } pvS = null; ghosts.forEach(g => g.near = false); };
function seat(slot) { const h = G.held, used = h.list.shift(), from = s2(vm.localToWorld(vmPart.position.clone())), q0 = h.q ? h.q.clone() : yaw(used.rot * HALF), s0 = vmS, i = h.list.indexOf(slot); if (i >= 0) { h.list[i] = used; used.rot = slot.rot; } if (!h.list.length) G.held = null; else h.q = null; place(slot, from, q0, s0); showHeld(); settle(slot, i >= 0 ? slot : used); }
function after1() { if (G.stage === 6 && G.placed.has('on-3') && G.placed.has('arka-2') && !rigging.visible) raiseRigging(); if (G.mode === 'build' && G.ending !== G.stage && stageParts().every(done)) { G.ending = G.stage; G.crew = false; later(1.7, nextStep); } }
/* Ekip: bölümün dörtte birini elle takınca kalanını bırakabilirsin */
const crewOk = () => { const a = stageParts(); return a.filter(done).length * 4 >= a.length; };
function crew() {
  if (G.mode !== 'build' || G.crew || !crewOk()) return; G.crew = true; G.held = null; for (const c of hall.cranes) if (c.h) withCr(c, () => { if (c.h.phase === 'set') freeHook(true); else { c.h.p.up = false; c.h.p.obj.visible = false; } }); dropLoads(); showHeld(); clearPv(); clearYard(); toast('Ekip kalan parçaları takıyor', 'ok'); ui();
  const one = () => { if (!G.crew || G.mode !== 'build') return; const p = stageParts().find(p => seated(p) && !done(p)) || stageParts().find(isOpen); if (!p) return; if (!seated(p)) { setBit(p.off); place(p, p.home.clone().add(V(0, 5, 0)), p.q.clone()); } for (let i = 0; i < p.bolts.length; i++) setBit(p.off + 1 + i); rebuildBolts(); partDone(p, true); save(); if (G.crew) later(.11, one); }; one();
}
function raiseRigging() { rigging.visible = true; const n = rigging.userData.count; tween(2.2, t => rigging.geometry.setDrawRange(0, Math.floor(n * t / 2) * 2), { delay: .8 }); }
let shake = 0, beat = 0;
/* Lazer nivo: yükten yuvaya kırmızı ışın */
const laser = new T.Line(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3)), new T.LineBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: .9, fog: false, blending: T.AdditiveBlending })), laserDot = new T.Mesh(new T.SphereGeometry(.12, 14, 10), new T.MeshBasicMaterial({ color: 0xff4a30, fog: false })); laser.frustumCulled = false; laser.visible = laserDot.visible = false; scene.add(laser, laserDot);
/* Giriş yolu: yükün çarpmadan gireceği yönü gösteren oklar */
const guide = Array.from({ length: 9 }, () => { const m = new T.Mesh(new T.ConeGeometry(.36, .8, 4), new T.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: .75, depthTest: false, fog: false })); m.visible = false; m.renderOrder = 6; scene.add(m); return m; });
function updateLaser() { { const H = G.hook, A = H?.phase === 'hover' && driving() && H.al?.way && H.al.d3 < 40 && H.al, a = A && slotAp(A.g); guide.forEach((m, i) => { const s = A ? a.r + .5 + i * 1.15 - (REDUCED ? 0 : (clock * .9) % 1.15) : 0; m.visible = !!A && !a.bad && s < Math.max(3, a.D + 3) && s > .4; if (!m.visible) return; tmp.set(...a.d); m.position.copy(A.g.c).addScaledVector(tmp, s); m.quaternion.setFromUnitVectors(ty, tmp.negate()); }); } const A = G.hook?.phase === 'hover' && has('lazer') && G.hook.al, v = !!A; laser.visible = laserDot.visible = v; if (!v) return; const a = laser.geometry.attributes.position; a.setXYZ(0, G.hook.pos.x, G.hook.pos.y, G.hook.pos.z); a.setXYZ(1, A.g.c.x, A.g.c.y, A.g.c.z); a.needsUpdate = true; laserDot.position.copy(A.g.c); }

/* İpucu: ışık sütunu ve yön tarifi */
const beam = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 76, 24, 1, true), new T.MeshBasicMaterial({ fog: false, color: 0xff4a3a, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); beam.visible = false; scene.add(beam); let beamT = 0;
const whereIs = p => { const a = Math.atan2(-(p.x - wk.x), -(p.z - wk.z)); let d = a - wk.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(d) < .6 ? 'önünde' : Math.abs(d) > 2.4 ? 'arkanda' : d > 0 ? 'solunda' : 'sağında'; };
function hint() {
  let at, msg; if (G.mode === 'wire') { at = V(DESK.x, 0, DESK.z); msg = 'Kumanda kürsüsü ' + whereIs(at); } else if (G.mode === 'rivet') { const r = rv.list.find(r => r.state !== 'done'); if (!r) return; at = rivetPos(r); msg = 'Sıradaki perçin ' + whereIs(at); }
  else if (G.mode === 'build') { if (!has('telsiz')) G.hints++; const lb = bolts.filter(b => !bolted(b.p, b.i)).sort((a, b) => a.pos.distanceTo(camera.position) - b.pos.distanceTo(camera.position))[0]; if (!G.held && (!G.hook || G.hook.phase === 'set') && lb) { at = lb.pos; msg = 'Sıkılmamış cıvata ' + whereIs(at); } else if (G.held || G.hook && G.hook.phase !== 'set') { const kd = G.held ? G.held.list[0].kind : G.hook.p.kind, L = ghosts.filter(g => g.p.kind === kd); if (!L.length) return toast('Bu parçanın yuvası henüz açılmadı'); const g = L.sort((a, b) => a.c.distanceTo(camera.position) - b.c.distanceTo(camera.position))[0]; g.flash = 5; at = g.c; msg = `${g.p.name}: yuvası ${whereIs(at)}, kırmızı yanıyor`; } else { const L = parts.filter(p => p.onFloor && !p.taken && isOpen(p) && (p.hand || pickable(p))).sort((a, b) => a.floor.distanceTo(camera.position) - b.floor.distanceTo(camera.position)); if (!L.length) return; at = L[0].floor; msg = L[0].name + ' ' + whereIs(at); } } else return;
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
  const i = G.stage, e = (G.mist - G.sm) + (G.hints - G.sh) + (rv ? Math.max(0, rv.miss - 1) * .7 : 0), n = i === 3 ? 3 : e <= 3 ? 3 : e <= 9 ? 2 : 1; G.done[i] = n; earn(20 * n, 1); G.next = i + 1; G.tool = null; clearGhosts(); clearYard(); dropLoads(); G.held = null; showHeld(); clearRivets(); rv = null; setMode('wait'); bake(); rebuildBolts();
  hall.openCase(i); hall.setCrowd(CROWD[i + 1]); TA.sfx.fanfare(); const ex = TA.EXHIBITS[i], nx = STAGES[i + 1]; save();
  if (mp()) { toast(`${STAGES[i].name} tamam. Sıradaki: ${nx.name}`, 'ok'); return later(stageDone(i + 1) ? .4 : 4, () => { if (G.next === i + 1 && G.mode === 'wait') startStage(i + 1); }); }
  later(.7, () => dialog(`<h2>${STAGES[i].name} tamam</h2>${stars(n)}<div class="new"><h3>Yeni vitrin: ${ex.short}</h3><p>${ex.text}</p></div>`, [['Sıradaki: ' + nx.name, () => startStage(i + 1)], ['Etrafa bak', null, true]], () => closeDlg()));
}
function rebuild(all) { unbake(); G.held = null; resetCranes(); G.crew = false; showHeld(); clearPv(); clearYard(); for (const p of parts) { const on = all || seated(p); p.taken = p.moving = false; p.drop = null; p.obj.visible = on; p.obj.position.copy(p.home); p.obj.quaternion.copy(p.q); p.obj.scale.setScalar(1); p.onFloor = false; } G.placed = new Set(parts.filter(done).map(p => p.id)); rigging.visible = all || G.placed.has('on-3') && G.placed.has('arka-2'); rigging.geometry.setDrawRange(0, rigging.userData.count); exK = exGoal = 0; dirty = true; }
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
const netState = () => { const q = G.held && G.held.list[0], fps = FPS(); return { v: 8, w: [G.held ? -1 : driving() ? 8 + G.cr.i : G.tool ? TL[G.tool].i : -1, eco.belt.map(i => TL[i].i), cap(), lampOn ? 1 : 0], o: TA.Net.tr?.host ? 1 : 0, g: G.pace, t: G.said || null, s: G.my, n: me.n, c: me.c, p: [rd(G.ges ? wk.x : camera.position.x), rd(fps ? wk.y : 0), rd(G.ges ? wk.z : camera.position.z), rd((y => Math.atan2(Math.sin(y), Math.cos(y)))(G.ges ? G.ges.yaw : wk.yaw)), rd(wk.pitch), wk.fly ? 1 : 0, G.ges ? 10 + G.ges.i : wrenching || sprayOn() ? 2 : wk.v > .4 ? 1 : 0], h: q ? [q.idx, 0, 0, 0, 0, 1] : null, r: hall.cranes.filter(c => c.mine).map(c => { const h = c.h, s = !h ? 0 : h.phase === 'set' ? 2 : 1, p = s === 1 ? h.pos : c; return [c.i, c.claim, s, h ? h.p.idx : -1, rd(p.x), rd(p.y), rd(p.z), s === 1 ? rd(h.yaw) : 0, s === 1 ? rd(h.u) : 1, c.wantT && clock - c.wantT < .8 ? c.want : null]; }), k: G.ping || null, b: packed(), e: G.epoch || 0 }; };
function onWorld(b, e) { // başka bir oyuncunun ilerlemesi geldi
  if (G.joining) { const w = TA.unpackBits(b, WB.length); if (!G.pend || e > G.pend.e) G.pend = { w, e }; else if (e === G.pend.e) w.forEach((v, i) => { if (v) G.pend.w[i] = 1; }); return; } if (!FPS() || e < (G.epoch || 0)) return; if (e > (G.epoch || 0)) { G.epoch = e; begin(null, true); toast('Şantiye baştan kuruldu'); }
  const w = TA.unpackBits(b, WB.length), ch = []; for (let i = 0; i < w.length; i++) if (w[i] && !WB[i]) ch.push(i); if (!ch.length) return; for (const i of ch) WB[i] = 1; netNew = true; const touched = new Set(), cells = []; let rvc = false;
  for (const i of ch) { if (i < oR) touched.add(partAt[i]); else if (i < oP) rvc = true; else if (i < oW) cells.push(i - oP); }
  let any = false; for (const p of touched) { if (p.stage !== G.stage || G.mode !== 'build') continue; any = true; if (ch.includes(p.off)) { for (const c of hall.cranes) { if (c.h?.p === p && c.h.phase !== 'set') withCr(c, () => reassign(c.h, p)); else if (c.by && c.pl && c.pl.idx >= 0 && c.pl.idx !== p.idx && parts[c.pl.idx].kind === p.kind && !seated(parts[c.pl.idx])) { const q = parts[c.pl.idx]; c.pl.idx = p.idx; q.taken = false; swapParts(p, q); } } p.up = false; if (G.held?.list.includes(p)) { G.held.list.splice(G.held.list.indexOf(p), 1); if (!G.held.list.length) G.held = null; showHeld(); } if (p.onFloor) lift(p); p.taken = false; if (!p.baked) place(p, p.home.clone().add(V(0, 1.4, 0)), p.q.clone()); } if (done(p)) G.placed.add(p.id); }
  if (any) { clearPv(); refreshGhosts(); reAim(); deliver(); updateSolids(); rebuildBolts(); if (parts.filter(q => !q.baked && done(q) && !q.moving).length > 26) bake(); after1(); }
  if (rvc && rv && G.mode === 'rivet') for (const r of rv.list) if (WB[oR + r.k]) rivetDone(r); if (cells.length && G.mode === 'paint' && pt) paintCells(cells); if (G.mode === 'wire' && WB[oW]) wireSolved(); if (G.mode === 'open' && WB[oW + 1]) cutRibbon(); if (G.mode === 'wait' && G.next != null && stageDone(G.next)) { const n = G.next; later(.4, () => { if (G.next === n && G.mode === 'wait') startStage(n); }); } ui(); save();
}
function reassign(h, p) { const c = G.cr, q = parts.find(o => o.kind === p.kind && !seated(o) && !o.up && !o.taken && o !== p); if (q) { h.p = q; q.up = true; if (q.onFloor) lift(q, true); q.fq = q.fq || p.fq; q.obj.visible = true; lay(q); } else { c.h = null; c.sl = null; c.rise = c.y + 6; toast('Bu parçayı ekip arkadaşın taktı'); } }
function avatar(o) { let a = avatars.get(o.id); if (a) return a; const h = TA.human({ worker: true, vest: 0xc85a1a, helm: new T.Color(o.color).getHex(), skin: o.id.charCodeAt(0), shadow: true }), g = new T.Group(); g.add(h.g); const bk = hall.crane.basket.clone(); bk.visible = false; g.add(bk); const cg = new T.Mesh(hall.crane.cables[0].geometry, M.dark); cg.visible = false; scene.add(cg); const tag = TA.nameTag(o.name, o.color); tag.position.y = 2.25; g.add(tag); scene.add(g); a = { g, h, bk, cg, tag, name: o.name, f: 0, px: o.x, pz: o.z }; g.position.set(o.x, o.y, o.z); avatars.set(o.id, a); return a; }
function dressUp(a, [hand, belt, n]) { if (a.belt) a.h.body.remove(a.belt); if (a.tool) a.h.hand.remove(a.tool); a.tool = null; const id = TL[hand]?.id; if (a.rem) { a.h.body.remove(a.rem); a.rem = null; } if (hand > 7) { a.rem = TA.remoteMesh(hand - 8); a.rem.position.set(0, 1.08, .3); a.rem.rotation.y = Math.PI; a.h.body.add(a.rem); } a.belt = TA.beltMesh(belt.map(i => TL[i]?.id).filter(Boolean), id, n); a.belt.position.y = .985; a.h.body.add(a.belt); if (id) { a.tool = TA.toolMesh(id); a.tool.traverse(o => o.castShadow = true); a.tool.position.set(0, -.285, .03); a.tool.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0))); a.h.hand.add(a.tool); } if (!a.lamp) { a.lamp = new T.Mesh(new T.SphereGeometry(.03, 12, 8), new T.MeshBasicMaterial({ color: 0xfff3cf, fog: false })); a.lamp.position.set(0, 1.7, .14); a.h.body.add(a.lamp); } }
function dropAvatar(id) { const a = avatars.get(id); if (!a) return; scene.remove(a.g, a.cg); avatars.delete(id); for (const c of hall.cranes) if (c.by === id) dropPeer(c); syncTaken(); }
function syncTaken() { const s = new Set(); for (const o of TA.Net.peers.values()) { if (o.load && parts[o.load.i]) s.add(parts[o.load.i]); for (const c of o.cranes || []) if (c.st === 1 && parts[c.idx]) s.add(parts[c.idx]); } for (const p of parts) { const t = s.has(p); if (t === !!p.taken) continue; p.taken = t; if (t && p.onFloor) lift(p); if (!t && !seated(p) && !p.up && !p.hand) backToYard(p); dirty = true; } if (G.mode === 'build') { deliver(); updateSolids(); } }
/* ---------- Hareketler: el sallama, dans, alkış ---------- */
let selfAv = null; G.ges = null; const gesBeat = [0, .306, .238, .711], gesOk = () => FPS() && !busy() && !['cine', 'intro'].includes(G.mode);
function gesBar(v) { const el = $('ges'); el.hidden = !v || !gesOk(); if (!el.hidden && !el.childElementCount) el.innerHTML = TA.GES.map((q, i) => `<button type="button" data-g="${i}">${touch ? '' : `<kbd>${i + 1}</kbd>`}${q.n}</button>`).join(''); if (touch) ui(); }
$('ges').onclick = e => { const b = e.target.closest('[data-g]'); if (b) { startGes(+b.dataset.g); cv.focus({ preventScroll: true }); } };
function startGes(i) {
  gesBar(false); if (!gesOk()) return; if (G.held) return toast('Önce elindeki parçayı bırak'); if (driving()) toggleCtl(); trigger = false; const y0 = G.ges ? G.ges.yaw : wk.yaw, p0 = G.ges ? G.ges.p0 : wk.pitch; if (!selfAv) { const h = TA.human({ worker: true, vest: 0xc85a1a, helm: new T.Color(me.c).getHex(), skin: 0, shadow: true }), g = new T.Group(); g.add(h.g); scene.add(g); selfAv = { g, h, c: me.c }; }
  if (selfAv.c !== me.c) { scene.remove(selfAv.g); selfAv = null; return startGes(i); } if (!G.ges) { wk.yaw = y0 + 2.75; wk.pitch = -.12; } dressUp(selfAv, [-1, eco.belt.map(k => TL[k].i), cap(), 0]); selfAv.lamp.visible = lampOn; selfAv.g.visible = true; selfAv.g.position.set(wk.x, wk.y, wk.z); selfAv.h.g.rotation.y = y0 + Math.PI; G.ges = { i, t: 0, n: 0, yaw: y0, p0, r: 0 }; wk.sx = wk.sy = 0; TA.sfx.click(); ui(); crowdJoin(i, wk, y0);
}
function endGes() { const q = G.ges; if (!q) return; G.ges = null; if (selfAv) selfAv.g.visible = false; wk.yaw = q.yaw; wk.pitch = q.p0; dirty = true; ui(); }
/* Yakındaki işçiler ve ziyaretçiler karşılık verir */
function crowdJoin(i, at) { let n = 0; for (const p of hall.people) { const q = p.g.position, d = Math.hypot(q.x - at.x, q.z - at.z); if (!p.g.visible || d > 26 || n > 7 || at.y > 6) continue; n++; p.gi = TA.GES[i].back; p.ga = -.25 - d * .05 - Math.random() * .3; p.gt = (TA.GES[p.gi].d || 9) + .6; p.gy = Math.atan2(at.x - q.x, at.z - q.z); } }
/* Dansın müziği ve alkış sesi; başkası yapıyorsa uzaklıkla kısılır */
function gesSound(o, i, v) { if (v < .04) return; const b = i > 0 && i < 4 ? gesBeat[i] : i === 4 ? .419 : 0; if (!b) return; while (o.t >= o.n * b) { if (o.t - o.n * b < .3) i === 4 ? TA.sfx.clap(v) : TA.sfx.beat(i, o.n, v); o.n++; } }
function updateGes(dt) {
  const q = G.ges; if (!q) return; q.t += dt; const d = TA.GES[q.i].d; if (d && q.t > d || !FPS() || busy()) return endGes(); TA.gest(selfAv.h, q.i, q.t, dt); selfAv.g.position.set(wk.x, wk.y, wk.z); gesSound(q, q.i, .8); shadowSoon = true; if (q.i > 0 && q.i < 4 && q.t - (q.c || 0) > 6) { q.c = q.t; crowdJoin(q.i, wk); }
  const r = narrow() ? 4.6 : 3.5, cp = Math.cos(wk.pitch), sp = Math.sin(wk.pitch); camera.position.set(wk.x + Math.sin(wk.yaw) * cp * r, Math.max(wk.y + .3, wk.y + 1.25 - sp * r), wk.z + Math.cos(wk.yaw) * cp * r); camera.updateMatrixWorld();
}
/* Arkadaşların sürdüğü vinçler */
function dropPeer(c) { c.by = null; if (c.pg) { ship.remove(c.pg); c.pg = null; } c.pl = null; c.sl = null; c.rise = c.y + 4; }
function peerCranes(dt) {
  let ch = false; const own = new Map(); for (const o of TA.Net.peers.values()) for (const r of o.cranes || []) { const k = own.get(r.i); if (!k || r.claim > k.r.claim) own.set(r.i, { o, r }); }
  for (const c of hall.cranes) {
    const e = own.get(c.i); if (e && c.mine) { if (c.h && !e.r.st || !(!c.h && e.r.st) && c.claim >= e.r.claim) continue; if (c.h) { const p = c.h.p; if (c.h.phase !== 'set') { p.up = false; backToYard(p) || (p.obj.visible = false); } c.h = null; c.sl = null; } c.mine = c.ctl = false; if (G.cr === c) { G.cr = null; toast(`Vinç ${c.i + 1} kumandasını ${e.o.name} aldı`); ui(); } }
    if (!e) { if (c.by) { dropPeer(c); ch = true; } continue; } const r = e.r, k = 1 - Math.exp(-dt * 9), L = c.pl || (c.pl = { st: -1, idx: -1, pos: V(r.x, r.y, r.z), yaw: r.yaw, u: 1 }); if (c.by !== e.o.id) { c.by = e.o.id; ch = true; } if (L.st !== r.st || L.idx !== r.idx) { if (c.pg) { ship.remove(c.pg); c.pg = null; } const p = parts[r.idx]; if (r.st === 1 && p) { lay(p); c.pg = new T.Group(); p.inner.children.forEach(m => { if (m.isMesh) { const q = new T.Mesh(m.geometry, m.material); q.castShadow = true; c.pg.add(q); } }); ship.add(c.pg); L.pos.set(r.x, r.y, r.z); L.q = null; } L.st = r.st; L.idx = r.idx; ch = true; }
    const x0 = c.x, z0 = c.z, y0 = c.y, p = parts[r.idx]; if (r.st === 1 && p) { L.pos.lerp(tmp.set(r.x, r.y, r.z), k); L.yaw = r.yaw; L.u = r.u; const g = p.sym === 4 && r.u > .99 && nearestSlot(p.kind, L.pos), q = g ? g.p.q : new T.Quaternion().slerpQuaternions(p.fq, yaw(r.yaw), r.u); if (!L.q) L.q = q.clone(); L.q.slerp(q, k); c.pg.position.copy(s2(L.pos)); c.pg.quaternion.copy(L.q); hang(c, p, L.pos, L.q, null); shadowSoon = true; } else { c.x += (r.x - c.x) * k; c.y += (r.y - c.y) * k; c.z += (r.z - c.z) * k; c.sl = r.st === 2 && p ? { pts: slingPts(p, w2(p.home), p.q), lean: { x: 0, z: 0 } } : null; }
    if (dt > 0) { c.vx = (c.x - x0) / dt; c.vy = (c.y - y0) / dt; c.vz = (c.z - z0) / dt; } } if (ch) syncTaken();
}
function updateAvatars(dt) { peerCranes(dt);
  for (const o of TA.Net.peers.values()) { const a = avatar(o), k = 1 - Math.exp(-dt * 9), g = a.g.position; const ox = g.x, oz = g.z; if (Math.hypot(o.x - g.x, o.z - g.z) > 40) g.set(o.x, o.y, o.z); g.x += (o.x - g.x) * k; g.y += (o.y - g.y) * k; g.z += (o.z - g.z) * k; const v = Math.min(6, Math.hypot(g.x - ox, g.z - oz) / Math.max(dt, .001)); let dy = o.yaw + Math.PI - a.h.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.h.g.rotation.y += dy * k; a.f += v * dt * 2.6; { const gi = o.act >= 10 && o.act < 18 ? o.act - 10 : -1; if (gi !== a.gi) { a.gi = gi; a.gq = { t: 0, n: 0 }; if (gi >= 0) crowdJoin(gi, o); } } if (a.gi >= 0) { a.gq.t += dt; TA.gest(a.h, a.gi, a.gq.t, dt); gesSound(a.gq, a.gi, clamp(1 - g.distanceTo(camera.position) / 45, 0, .8)); if (g.distanceTo(camera.position) < 50) shadowSoon = true; } else a.h.pose(a.f, o.fly ? 0 : Math.min(1.2, v / 2.2), o.load || o.gear[0] > 7 ? 1 : o.act === 2 ? 1 : o.gear[0] >= 0 ? .5 : 0, dt); { const gk = o.gear.join('|'); if (gk !== a.gk) { a.gk = gk; dressUp(a, o.gear); } if (a.lamp) a.lamp.visible = !!o.gear[3]; } a.bk.visible = o.fly; a.bk.rotation.y = o.yaw; a.cg.visible = o.fly; if (o.fly) { const y0 = g.y + 4.5; a.cg.position.set(g.x, (y0 + TA.BASKET_Y) / 2, g.z); a.cg.scale.y = TA.BASKET_Y - y0; }
    if (a.name !== o.name) { a.g.remove(a.tag); a.tag = TA.nameTag(o.name, o.color); a.tag.position.y = 2.25; a.g.add(a.tag); a.name = o.name; }
    if ((o.load ? o.load.i : -1) !== a.ti) { a.ti = o.load ? o.load.i : -1; syncTaken(); }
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
  endGes(); gesBar(false); save(); TA.Net.stop(); for (const id of [...avatars.keys()]) dropAvatar(id); if (pingO) { scene.remove(pingO.g); pingO = null; } G.coop = false; G.next = null; G.ending = null; tour = null; anims.length = 0; clearGhosts(); clearRivets(); rv = null; hall.ribbon.visible = false; hall.ropes.visible = false; $('wire').hidden = true; $('chat').hidden = true; $('coach').hidden = true; $('feed').textContent = ''; beamT = 0; beam.visible = false; $('level').hidden = true;
  WB.fill(1); G.placed = new Set(parts.map(p => p.id)); rebuild(true); setPaint(true); hall.setNight(0); setPower(0); hall.setCrowd(0); hall.setCrowd(14, true); hall.path = { x: 70, z: 48, a: 30, b: 8 }; bolts = []; boltM.count = 0; unlock(); $('title').hidden = false; setMode('title'); bake(); resize(); titleShot(); Object.assign(cam, goal); menu();
}
if (!inClaude) addEventListener('hashchange', () => { const c = TA.Net.fixCode(location.hash.slice(1)); if (c.length === 5 && G.mode === 'title') joinDialog(c); });

/* ---------- İlk parça eğitimi ---------- */
const COACH = [
  ['Sağdaki <b>alet duvarına</b> git, cırcırlı anahtarı <kbd>E</kbd> ile kemerine tak', 'Sağdaki alet duvarına git, cırcırlı anahtarı al', () => has('anahtar') || has('havali')],
  ['Tavanda dört vinç var, her birinin direkte kendi kumandası asılı. Direğe git, <kbd>E</kbd> ile kumandayı al', 'Tavanda dört vinç var. İşaretli direkten birinin kumandasını al', () => !!G.cr],
  ['<kbd>F</kbd> ile sepete binersen kancayı izlersin. <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> ile kancayı istifteki ya da konveyördeki parçanın üstüne sür, yeşil olunca <kbd>E</kbd> ile bağla', 'Sepete binersen kancayı izlersin. Çubukla kancayı bir parçanın üstüne sür, yeşil olunca Bağla', () => G.hook],
  ['Vinç yükü kaldırıyor. Havalanınca işaretli <b>girişe</b> sür', 'Vinç yükü kaldırıyor. Havalanınca işaretli girişe sür', () => G.hook?.phase === 'set' || G.hook?.phase === 'hover' && G.hook.b && (G.hook.pos.distanceTo(G.hook.b) < 7 || G.hook.al?.d3 < 7)],
  ['Sarı okları izle: <kbd>C</kbd> indirir, <kbd>Boşluk</kbd> kaldırır, <kbd>R</kbd> çevirir. Çarpmadan yaklaş, tuşu bırakınca oturur', 'Sarı okları izle. Aşağı ile indir, Çevir ile döndür. Çarpmadan yaklaş, bırakınca oturur', () => G.hook?.phase === 'set'],
  ['Parça hâlâ vinçte asılı. <kbd>1</kbd> ile anahtarı kemerden çıkar, sarı cıvataya yaklaş, <b>sol tuşu basılı tut ve ibre yeşile gelince bırak</b>', 'Parça hâlâ vinçte asılı. Kemerden anahtarı seç, cıvataya yaklaş, düğmeyi basılı tut ve yeşilde bırak', () => G.placed.size > (G.coach0 || 0) || !G.hook && parts.some(p => p.stage === 0 && seated(p) && !p.wasOn && tight(p) >= 1)],
  ['Kanca çözüldü. Kalan cıvataları da sık, yoksa parça tamam sayılmaz', 'Kanca çözüldü. Kalan cıvataları da sık', () => G.placed.size > (G.coach0 || 0)],
  ['İlk yevmiyeni aldın. <kbd>V</kbd> kumandayı kaldırır. Bir vinç parçayı tutarken başka direkten ikinci vinci sürebilirsin', 'İlk yevmiyeni aldın. Bir vinç parçayı tutarken başka direkten ikinci vinci sürebilirsin', () => false]
];
let coachT = 0; const startCoach = () => { let seen = 0; try { seen = localStorage.getItem(LESSON + '3'); } catch {} G.coach = seen || G.stage !== 0 || G.placed.size > 2 ? -1 : 0; G.coach0 = G.placed.size; parts.forEach(p => p.wasOn = seated(p)); coachT = 0; };
function updateCoach(dt) {
  const el = $('coach'), L = COACH.length - 1; if (!(G.coach >= 0) || G.mode !== 'build') { el.hidden = true; return; } if (G.coach >= 3 && G.coach <= 4 && !G.hook) G.coach = 2; if (G.coach === 2 && !G.cr) G.coach = 1; if (G.coach < L && G.placed.size > (G.coach0 || 0)) G.coach = L; else if (COACH[G.coach][2]()) { G.coach++; TA.sfx.click(); }
  if (G.coach === L && (coachT += dt) > 12) { G.coach = -1; try { localStorage.setItem(LESSON + '3', '1'); } catch {} el.hidden = true; return; } el.hidden = busy() || G.noui || !!G.ges; const h = `<small>${G.coach < L ? `Adım ${G.coach + 1} / ${L}` : 'Tamam'}</small>${COACH[G.coach][touch ? 1 : 0]}`; if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
}
/* Ekip yardımı: tempo ayarına göre sen bir parça bitirince ekip birkaç tane daha takar */
function assist() {
  const n = PACES[G.pace].h + eco.sk.usta, st = G.stage; for (let k = 0; k < n; k++) later(1.1 + k * .7, () => { if (G.mode !== 'build' || G.crew || G.stage !== st) return; const mine = new Set([G.hook?.p, ...(G.held?.list || [])]), p = stageParts().find(p => isOpen(p) && !p.taken && !p.up && !p.moving && !mine.has(p) && !vehs().some(v => v.S.state === 'road' && shipParts(v.S).includes(p))); if (!p) return; if (p.onFloor) { lift(p); updateSolids(); } setBit(p.off); for (let i = 0; i < p.bolts.length; i++) setBit(p.off + 1 + i); const ap = Sol.approach(p); place(p, p.home.clone().add(V(...ap.d).multiplyScalar(4)), p.q.clone()); rebuildBolts(); partDone(p, true); reAim(); save(); });
}

/* ---------- Girdi ---------- */
let locked = false, lockFail = false, everLocked = false, own = false;
function lock() { if (touch || lockFail || locked) return; try { const r = cv.requestPointerLock(); r?.catch?.(lockErr); } catch { lockErr(); } }
function lockErr() { if (everLocked) return; lockFail = true; document.body.classList.add('free'); if (FPS()) toast('Bakmak için sürükle, kullanmak için tıkla'); }
function unlock() { if (locked) { own = true; document.exitPointerLock?.(); } }
document.addEventListener('pointerlockerror', lockErr);
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === cv; if (locked) { everLocked = true; own = false; } else { releaseAll(); if (was && !own && FPS() && !busy()) pause(); own = false; } });
function releaseAll() { for (const k in keys) keys[k] = 0; trigger = false; wk.jx = wk.jz = wk.jy = 0; TA.sfx.loop('spray', false); TA.sfx.loop('crane', false); }
const HELP = () => touch ? `<ul><li><b>Yürü, bak</b><span>Soldaki çubuk, ekranda sürükle</span></li><li><b>Vinç</b><span>Direkten kumandasını al. Kancayı parçanın üstüne sür, Bağla. Yuvasına çarpmadan götür, bırakınca oturur. Kumanda düğmesi indirir, kaldırır.</span></li><li><b>Alet</b><span>Alet duvarından al. Kemerdeki simgeye dokununca eline gelir.</span></li><li><b>Cıvata</b><span>Parça vinçteyken sık: düğmeyi basılı tut, yeşilde bırak.</span></li><li><b>Atölye</b><span>Sayaçlara dokun, tezgâhta yükselt.</span></li></ul>`
  : `<ul><li><b>Vinç</b><span>Dört vincin kumandası direklerde asılı, <kbd>E</kbd> ile al. <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> sürer, <kbd>Boşluk</kbd> kaldırır, <kbd>C</kbd> indirir, <kbd>Shift</kbd> hızlandırır, <kbd>R</kbd> çevirir. <kbd>V</kbd> kumandayı kaldırır ya da indirir, ok tuşları seni yürütür.</span></li><li><b>Parça almak</b><span>Kancayı istif, kamyon ya da konveyördeki parçanın üstüne getir, <kbd>E</kbd> ile bağla. Üstte duran önce alınır.</span></li><li><b>Takmak</b><span>Girişe sür, sarı okları izle. Çarpmadan yaklaşıp tuşu bırakınca oturur.</span></li><li><b>Cıvata</b><span>Parça vinçte asılıyken sık. Sol tuşu basılı tut, ibre yeşildeyken bırak. Yarısı sıkılınca kanca çözülür.</span></li><li><b>Alet</b><span>Alet duvarından <kbd>E</kbd> ile kemerine tak, <kbd>1</kbd>-<kbd>6</kbd> ile çıkar. Cıvata ve hava arabalardan dolar.</span></li><li><b>Atölye</b><span><kbd>K</kbd> ile bak, tezgâhta şilinle yükselt, ustalıkla yetenek seç.</span></li><li><b>Sepet</b><span><kbd>F</kbd> biner ve iner. Kumandadayken yükü kendi izler.</span></li><li><b>Hareketler</b><span><kbd>J</kbd> açar: el salla, dans, horon, zeybek, alkış, onay, selam, zafer. Yürüyünce biter.</span></li><li><b>Diğer</b><span><kbd>G</kbd> yükü istife gönder, <kbd>H</kbd> ipucu, <kbd>T</kbd> kalanını ekibe bırak, <kbd>L</kbd> lamba, <kbd>Z</kbd> yer göster, <kbd>Enter</kbd> yaz, <kbd>Tab</kbd> oda</span></li></ul>`;
const help = () => dialog(`<h2>Nasıl oynanır</h2>${HELP()}<p>Çarpma, sıyrılan diş, ipucu ve kaçan perçin yıldız düşürür.</p>`, [[FPS() ? 'Oyuna dön' : 'Tamam', null]], () => closeDlg());
const restart = () => dialog('<h2>Baştan kurulsun mu?</h2><p>Şimdiki gemi sökülür ve bu kayıt silinir.' + (mp() ? ' Odadaki herkes baştan başlar.' : '') + '</p>', [['Vazgeç', null], ['Sök ve başla', () => { G.epoch = (G.epoch || 0) + 1; G.my = [0, 0]; begin(null); save(); }, true]], () => closeDlg());
function pause() { if (!FPS()) return; const c = mp(); dialog(`<h2>${c ? 'Menü' : 'Duraklatıldı'}</h2><p>${c ? 'Oyun arkada sürüyor. ' : ''}İlerlemen bu tarayıcıda kendiliğinden kaydedilir.</p>`, [['Oyuna dön', null], ...(c ? [['Oda ve kod', () => roomDialog(false), true]] : []), ['Atölye', shop, true], ['Alet duvarına dön', () => fade(() => { if (driving()) toggleCtl(); Object.assign(wk, START, { x: 33.5, z: 86, yaw: -.3 }); ui(); }), true], ['Ayarlar', () => settings(pause), true], ['Nasıl oynanır', help, true], ...(!c || TA.Net.hosting() ? [['Baştan kur', restart, true]] : []), [c ? 'Odadan ayrıl' : 'Ana menü', toTitle, true]], () => closeDlg()); }
$('bMenu').onclick = pause; $('bSound').onclick = () => { TA.sfx.start(); $('bSound').setAttribute('aria-pressed', TA.sfx.toggle()); };
function key(k, shift) {
  if (k === 'j') return G.ges ? endGes() : gesBar($('ges').hidden); if (!$('ges').hidden && /^[1-8]$/.test(k)) return startGes(+k - 1); if (G.ges && k !== 'm' && !(k === 'enter' && mp()) && k !== 'z') endGes();
  if (k === 'm') return $('bSound').click(); if (k === 'enter' && mp()) return openChat(); if (G.noui) { G.noui = false; return ui(); }
  if (k === 'enter' && G.next != null && G.mode === 'wait') return startStage(G.next); if (k === 'e') return act(); if (k === 'z') return ping(); if (k === 'r') return rotate(shift ? -1 : 1); if (k === 'g') return putBack(); if (k === 'f') return toggleFly(); if (k === 'v' && ['build', 'wait'].includes(G.mode)) return toggleCtl(); if (k === 'q') return nextItem(); if (k === 't') return crew(); if (k === 'h') return hint();
  if (G.mode === 'paint' && /^p[123]$/.test(k)) return pickPaint(+k[1] - 1); if (/^[1-6]$/.test(k) && driving()) toggleCtl(); if (/^[1-6]$/.test(k) && eco.belt[+k - 1]) return drawTool(eco.belt[+k - 1]); if (k === 'k') return shop(); if (k === 'l') { if (!eco.up.lamba) return toast('Baret lambasını tezgâhtan alabilirsin'); lamp(!lampOn); TA.sfx.click(); return; }
  if (G.mode === 'free') { if (k === 'x') { exGoal = exGoal ? 0 : 1; TA.sfx.lever(); } if (k === 'n') { const a = hall.night, b = a > .5 ? 0 : 1; tween(1.4, t => { hall.setNight(lerp(a, b, t)); setPower(lerp(.35, 1, lerp(a, b, t))); }, { end: ui }); TA.sfx.click(); } if (k === 'b') toDeck(); if (k === 'p') { unbake(); parts.forEach(p => { if (p.spinC) p.spin = 16; }); G.spinning = true; TA.sfx.lever(); } if (k === 'v') horn(); if (k === 'u') { G.noui = true; toast('Arayüz için bir tuşa bas'); } ui(); }
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (document.activeElement === $('chatI')) return;
  if (!$('dlg').hidden) { if (k === 'enter' && document.activeElement?.type === 'text') { e.preventDefault(); return $('dlgB').querySelector('.rw .btn').click(); } if (k === 'escape' && $('dlg').onEsc) $('dlg').onEsc(); if (k === 'tab') { const b = [...$('dlgB').querySelectorAll('button,input')], i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length]?.focus(); } return; }
  if (!$('wire').hidden) { if (k === 'escape' && G.mode === 'wire') { $('wire').hidden = true; ui(); } return; }
  if (!FPS() || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (k === 'enter' && document.activeElement?.tagName !== 'BUTTON') e.preventDefault(); keys[e.code] = 1; if (e.repeat) return;
  if (k === 'tab') { e.preventDefault(); if (mp()) roomDialog(false); return; } if (k === 'escape') { if (!$('ges').hidden) return gesBar(false); if (!locked) pause(); return; } if (k === 'e' && holdable()) { trigger = true; return; } if (k === 'enter' && document.activeElement?.tagName === 'BUTTON') return; key(k, e.shiftKey);
});
addEventListener('keyup', e => { keys[e.code] = 0; if (e.key.toLowerCase() === 'e') trigger = false; }); addEventListener('blur', releaseAll);
document.addEventListener('mousemove', e => { if (!locked || !FPS() || busy()) return; const dx = e.movementX, dy = e.movementY; if (Math.hypot(dx, dy) > 420) return; /* bazı tarayıcıların ani sıçramaları */ turnLook(dx, dy, .0021); swayX -= dx * .00025; swayY += dy * .00025; });
cv.addEventListener('contextmenu', e => e.preventDefault());
const holdable = () => G.mode === 'paint' && G.tool === 'boya' && !['tool', 'bench', 'supply', 'draw', 'post'].includes(G.target?.type) || G.target?.type === 'bolt' && isWrench(G.tool), press = () => { if (G.ges) return endGes(); if (holdable()) trigger = true; else act(); }, drags = new Map();
cv.addEventListener('pointerdown', e => {
  if (!FPS() || busy()) return; if (e.pointerType === 'touch' && !touch) { touch = true; ui(); }
  if (e.pointerType === 'mouse') { touch = false; if (locked) { if (e.button === 2) rotate(1); else if (e.button === 0) press(); return; } if (!lockFail) return lock(); if (e.button === 0 && holdable()) { trigger = true; return; } }
  try { cv.setPointerCapture(e.pointerId); } catch {} drags.set(e.pointerId, { x: e.clientX, y: e.clientY, m: 0, b: e.button });
});
cv.addEventListener('pointermove', e => { if (!locked && e.pointerType === 'mouse') { aimAt.x = e.clientX; aimAt.y = e.clientY; } const d = drags.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.m += Math.abs(dx) + Math.abs(dy); if (d.m > 7 && FPS() && !busy()) turnLook(dx, dy, touch ? .0055 : .0042); });
const pup = e => { if (e.pointerType === 'mouse') trigger = false; const d = drags.get(e.pointerId); if (!d) return; drags.delete(e.pointerId); if (e.type === 'pointercancel' || d.m > 7 || !FPS() || busy()) return; if (d.b === 2) return rotate(1); if (touch) aimAt.tap = { x: e.clientX, y: e.clientY }; look(); act(); aimAt.tap = null; };
cv.addEventListener('pointerup', pup); cv.addEventListener('pointercancel', pup); addEventListener('pointerup', e => { if (e.pointerType === 'mouse') trigger = false; });
{ const st = $('stick'), nub = st.firstChild; let id = null; const mv = e => { const b = st.getBoundingClientRect(), x = (e.clientX - b.left - 62) / 46, y = (e.clientY - b.top - 62) / 46, l = Math.max(1, Math.hypot(x, y)); wk.jx = x / l; wk.jz = y / l; nub.style.transform = `translate(${wk.jx * 40}px,${wk.jz * 40}px)`; }; st.addEventListener('pointerdown', e => { id = e.pointerId; try { st.setPointerCapture(id); } catch {} mv(e); }); st.addEventListener('pointermove', e => e.pointerId === id && mv(e)); const up = () => { id = null; wk.jx = wk.jz = 0; nub.style.transform = ''; }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  const A = $('tAct'); A.addEventListener('pointerdown', e => { e.preventDefault(); look(); press(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) A.addEventListener(n, () => trigger = false); $('tRot').onclick = () => rotate(1); $('tBack').onclick = () => putBack(); $('tHint').onclick = hint; $('tFly').onclick = toggleFly; $('tCtl').onclick = toggleCtl; $('tGes').onclick = () => G.ges ? endGes() : gesBar($('ges').hidden); for (const [id, v] of [['tUp', 1], ['tDown', -1]]) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); wk.jy = v; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => wk.jy = 0); } }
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
  if (fps) { if (G.mode !== 'free' && (wk.fly || G.cr)) syncSolid(); movePlayer(dt); updateVm(dt); } else { const k = 1 - Math.exp(-dt * 5); for (const n of ['th', 'el', 'r', 'x', 'y', 'z']) cam[n] += (goal[n] - cam[n]) * k; applyCam(); }
  if (shake > 1e-4) { camera.position.x += R(shake); camera.position.y += R(shake); shake *= Math.exp(-dt * 9); } camera.updateMatrixWorld();
  if (G.mode === 'rivet') updateRivets(dt); if (fps) { updateYard(dt); updateCranes(dt); } else for (const c of hall.cranes) hall.drawCrane(c, clock, null); if (G.ges) { updateGes(dt); G.target = null; $('prompt').hidden = $('level').hidden = true; pickGlow(null); } else if (fps && !busy()) look(); else if (!fps || busy()) $('level').hidden = true; if (G.mode === 'build') updateWrench(dt); else $('tork').hidden = true; updateLaser(); if (mp()) { updateAvatars(dt); TA.Net.send(dt, netState); } if (pingO && (pingO.t -= dt) <= 0) { scene.remove(pingO.g); pingO = null; }
  updateCoach(dt); if ((beat += dt) > 1) { beat = 0; if (G.mode === 'build' && G.ending !== G.stage && stageParts().every(done)) { syncVisual(); after1(); } }
  hall.dust.material.uniforms.c.value.copy(camera.position); hall.dust.material.uniforms.t.value = clock; if (shadowSoon && (shadowT += dt) > .12) { shadowT = 0; shadowSoon = false; dirty = true; }
  if (G.mode === 'paint') updatePaint(); if (fps) wayPoint(); else $('way').hidden = true; hall.updateCrane(dt, wk, fps && wk.fly);
  if (Math.hypot(camera.position.x - sunAt.x, camera.position.z - sunAt.z) > 14) { sunAt.copy(camera.position); hall.aimSun(sunAt); dirty = true; }
  const carry = G.held || G.hook && G.hook.phase !== 'set' ? new Set([G.hook && G.hook.phase !== 'set' ? G.hook.p.kind : 0, ...(G.held?.list || []).map(p => p.kind)]) : null;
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
  if (FPS() && !G.noui && !G.ges && $('wire').hidden) { scene.background = null; renderer.autoClear = false; renderer.clearDepth(); camera.layers.set(1); camera.near = .03; camera.far = 6; camera.updateProjectionMatrix(); renderer.render(scene, camera); camera.near = .2; camera.far = 760; camera.updateProjectionMatrix(); camera.layers.set(0); scene.background = bgColor; renderer.autoClear = true; }
}
function loop(t) { requestAnimationFrame(loop); if (G.paused) return; const raw = (t - last) / 1000; last = t; if (raw <= 0) return; step(Math.min(raw, FPS() ? .08 : .25)); renderFrame();
  if (!document.hidden && raw < .5 && G.auto !== false) { frames++; slow += raw; if (frames === 50) { const avg = slow / 50; frames = slow = 0; if (avg > .03 && set.q === 'oto') { if (G.hq && post?.useAO && !G.hqUser) post.useAO = false; else if (dpr > .8) { dpr = Math.max(.8, dpr * .82); renderer.setPixelRatio(dpr); resize(); } else if (G.hq && !G.hqUser) { G.hq = false; resize(); } } } } }

/* ---------- Yükleme ---------- */
const jobs = [
  ['Boyalar karılıyor', () => TA.buildMaterials()],
  ['Salon döşeniyor', () => {
    const e = new T.Scene(); e.background = new T.Color(.62, .66, .64); const add = (w, h, d, x, y, z, c, i = 1) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); e.add(m); };
    add(30, .2, 18, 0, -3, 0, 0x5a3a20); add(26, .2, 4, 0, 7, 0, 0xeaf7ff, 5); for (let i = -4; i <= 4; i++) { add(2.2, 4, .2, i * 3.6, 2, -9, 0xe4f3fa, 3); add(2.2, 4, .2, i * 3.6, 2, 9, 0xfff3dc, 3.4); } add(30, 1.4, .2, 0, -2, -9.1, 0x174a40); add(30, 1.4, .2, 0, -2, 9.1, 0x174a40);
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(e, .03).texture; hall = G.hall = TA.buildHall(scene); makeBoltMesh(); { ship.visible = false; scene.position.set(-10, -14, -52); scene.updateMatrixWorld(true); const f = scene.fog; scene.fog = null; hall.aimSun(V(0, 0, 20)); const old = scene.environment; const n = pm.fromScene(scene, .015, .5, 700).texture; scene.environment = n; scene.fog = f; scene.position.set(0, 0, 0); ship.visible = true; scene.updateMatrixWorld(true); } pm.dispose(); scene.traverse(o => { if (o.isLight) o.layers.enable(1); }); TA.buildStation(scene); TA.buildYard(scene, hall); TA.buildCranes(scene, hall); }], ['Eldivenler çıkıyor', () => buildHands()],
  ['Parçalar sandıklardan çıkıyor', () => { parts = G.parts = TA.buildParts(); byId = {}; parts.forEach(p => { byId[p.id] = p; ship.add(p.obj); p.obj.position.copy(p.home); p.spin = 0; p.rot = 0; }); G.total = parts.length; let o = 0; for (const p of parts) { p.off = o; for (let i = 0; i <= p.bolts.length; i++) partAt[o + i] = p; o += p.bolts.length + 1; } oR = o; oP = oR + 16; oW = oP + PGRID.L.length; WB = new Uint8Array(oW + 2); rigging = TA.buildRigging(); ship.add(rigging); }],
  ['Çarpışma ızgarası kuruluyor', () => { TA.Solid.reset(); parts.slice(0, 265).forEach(TA.Solid.prepare); }], ['Aletler asılıyor', () => { parts.forEach(TA.Solid.prepare); }],
  ['Işıklar ayarlanıyor', () => { resize(); setPaint(true); hall.setNight(0); setPower(0); hall.setCrowd(14, true); hall.path = { x: 70, z: 48, a: 30, b: 8 }; for (let i = 0; i < 260; i++) hall.updatePeople(.05, i * .05); WB.fill(1); bake(); G.placed.clear(); titleShot(); Object.assign(cam, goal); dirty = true; step(.016); renderFrame(); }]
];
let j = 0; const bar = $('load').firstChild;
const next = () => { if (j < jobs.length) { $('loadt').textContent = jobs[j][0]; bar.style.width = 10 + j / jobs.length * 85 + '%'; setTimeout(() => { try { jobs[j++][1](); } catch (e) { console.error(e); return fail('Salon kurulamadı: ' + e.message); } next(); }, 30); return; }
  bar.style.width = '100%'; $('loading').hidden = true; G.mode = 'title'; applySet(true); titleShot(); menu(); { const c = TA.Net.fixCode(location.hash.slice(1)); if (!inClaude && c.length === 5) joinDialog(c); } last = performance.now(); requestAnimationFrame(loop); G.ready = true;
  if (hot?.save) begin(hot.save); };
Object.assign(G, { step_: step, renderFrame, begin, startStage, project, w2, wk, cam, goal, turnTile, camera, renderer, scene, ship, anims, rotOk, act, look, key, ground, canGo, hall_: () => hall, keys, toggleFly, crew, bake, rig, seated, isDone: done, loose, bolted, alignOf, seatHook, toggleCtl, partDone_: partDone, onWorld, setBit, me, ping, hostRoom, joinRoom, toTitle, menu, set, applySet, roomDialog, say, openChat, updateAvatars, avatars, startGes, endGes, drawTool, shop, useStation, torque, loadHits, tight, freeHook, beltUi, cleanEco, basketFree, alignOf_: alignOf, slotAp, takeCrane, topFree, pickable, driving, updateYard, deliver, lay, nearestSlot, aimEntry, dropHook, hitN });
Object.defineProperties(G, { ghosts: { get: () => ghosts }, rv: { get: () => rv }, WB: { get: () => WB }, vmPart: { get: () => vmPart }, bolts: { get: () => bolts }, batches: { get: () => batches }, post: { get: () => post }, pt: { get: () => pt }, yard: { get: () => yard }, solids: { get: () => solids }, hands: { get: () => hands }, wr: { get: () => wr }, locked: { get: () => locked }, eco: { get: () => eco, set: v => { eco = v; beltUi(); } }, trig: { get: () => trigger, set: v => { trigger = v; } }, lockFail: { get: () => lockFail } });
Promise.race([document.fonts?.ready ?? 0, new Promise(r => setTimeout(r, 2500))]).then(() => Promise.race([Promise.all([document.fonts?.load?.('40px "League Gothic"', 'TİTANİK'), document.fonts?.load?.('700 40px "Libre Franklin"')]), new Promise(r => setTimeout(r, 2000))])).catch(() => {}).then(next);
window.claude?.hot?.snapshot?.(() => (['title', 'load', 'intro'].includes(G.mode) ? {} : { save: snapshot() }));
}
const h = window.claude?.hot; h?.ready ? h.ready(boot) : boot(h?.data ?? {});
}
