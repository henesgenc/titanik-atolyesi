/* Titanik Atölyesi – oda koduyla birlikte kurma.
   Herkes kendi durumunu ve tüm ilerlemeyi (küçük bir bit dizisi) yayınlar; diziler VEYA ile birleşir. Bu yüzden sıra, kopma
   ya da sonradan katılma sorun çıkarmaz ve kurucu ayrılınca oda kalanlarla sürer.
   İki taşıyıcı var: RelayRoom (oyunun kendi sitesi) ve ClaudeRoom (sayfa Claude içinde açıldığında). İkisi birbirini görmez;
   bu yüzden Claude'da açılan kodlar C harfiyle başlar, sitede açılanlar başlamaz. */
window.TA = window.TA || {};
{
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
TA.packBits = w => { let s = ''; for (let i = 0; i < w.length; i += 6) { let v = 0; for (let k = 0; k < 6; k++) v |= (w[i + k] ? 1 : 0) << k; s += A[v]; } return s; };
TA.unpackBits = (s, n) => { const w = new Uint8Array(n); if (typeof s !== 'string') return w; for (let i = 0; i * 6 < n && i < s.length; i++) { const v = A.indexOf(s[i]); if (v > 0) for (let k = 0; k < 6; k++) if (v >> k & 1 && i * 6 + k < n) w[i * 6 + k] = 1; } return w; };
const num = (v, d = 0) => typeof v === 'number' && isFinite(v) ? v : d;
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, '').trim().slice(0, n);
const wait = ms => new Promise(r => setTimeout(r, ms));
const VER = 8, MAX = 8, ABC = 'ABCDEFGHJKLMNPRSTUVYZ23456789', KEYS = ['v', 'n', 'c', 'p', 'h', 'k', 'b', 'e', 'g', 't', 's', 'o', 'w', 'r'];
class NetErr extends Error { constructor(code) { super(code); this.code = code; } }
const inClaude = !!window.claude?.use;
const newCode = () => { const r = new Uint32Array(5); crypto.getRandomValues(r); const s = [...r].map(v => ABC[v % ABC.length]); s[0] = inClaude ? 'C' : 'ABDEFGHJKLMNPRSTUVYZ'[r[0] % 20]; return s.join(''); };
const fixCode = s => String(s || '').toLocaleUpperCase('en').replace(/İ/g, 'I').replace(/0/g, 'O').replace(/[^A-Z0-9]/g, '').slice(0, 5);

/* ---------- Açık web: aracı sunucu ----------
   Oyuncular birbirine doğrudan bağlanmaz, ikisi de dışarıya güvenli bir WebSocket açar. Böylece farklı ev, okul ya da mobil ağlarda da
   buluşurlar. Birkaç bağımsız herkese açık MQTT sunucusuna aynı anda bağlanılır; birinin çalışması yeter. İletiler oda kodundan
   türetilen anahtarla şifrelenir, sunucu içeriği okuyamaz. Merkez bir oyuncu yok, kim ayrılırsa ayrılsın oda sürer. */
const BROKERS = () => window.TA_RELAY || [{ u: 'wss://public.cloud.shiftr.io:443/mqtt', n: 'public', p: 'public' }, { u: 'wss://broker.emqx.io:8084/mqtt' }, { u: 'wss://broker.hivemq.com:8884/mqtt' }, { u: 'wss://test.mosquitto.org:8081/mqtt' }];
const enc = new TextEncoder(), dec = new TextDecoder();
class Mqtt { // MQTT 3.1.1, yalnız gereken kadarı: bağlan, abone ol, yayınla (QoS 0)
  constructor(cfg, topic, onmsg, onstate) { Object.assign(this, { cfg, topic, onmsg, onstate, ready: false, dead: false, tries: 0, buf: new Uint8Array(0), rx: 0 }); this.connect(); }
  str(s) { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  packet(type, head, body = new Uint8Array(0)) { let n = head.length + body.length; const len = []; do { let b = n % 128; n = n >> 7; if (n) b |= 128; len.push(b); } while (n); const o = new Uint8Array(1 + len.length + head.length + body.length); o[0] = type; o.set(len, 1); o.set(head, 1 + len.length); o.set(body, 1 + len.length + head.length); return o; }
  put(p) { if (this.ws && this.ws.readyState === 1) { this.ws.send(p); return true; } return false; }
  connect() {
    if (this.dead) return; let ws; this.buf = new Uint8Array(0); this.rx = Date.now(); try { ws = this.ws = new WebSocket(this.cfg.u, ['mqtt']); } catch { return this.again(); } ws.binaryType = 'arraybuffer';
    ws.onopen = () => { const c = this.cfg, f = 2 | (c.n ? 128 : 0) | (c.p ? 64 : 0); this.put(this.packet(0x10, [...this.str('MQTT'), 4, f, 0, 45, ...this.str('ta6' + Math.random().toString(36).slice(2, 14)), ...(c.n ? this.str(c.n) : []), ...(c.p ? this.str(c.p) : [])])); };
    ws.onmessage = e => { this.rx = Date.now(); const a = new Uint8Array(e.data), b = new Uint8Array(this.buf.length + a.length); b.set(this.buf); b.set(a, this.buf.length); this.buf = b; this.read(); };
    ws.onclose = () => { if (this.ws !== ws) return; this.ws = null; this.up(false); this.again(); }; ws.onerror = () => {};
  }
  again() { if (!this.dead) setTimeout(() => { if (!this.ws) this.connect(); }, Math.min(15000, 1500 * 2 ** this.tries++)); }
  up(v) { if (this.ready !== v) { this.ready = v; if (v) this.tries = 0; this.onstate(); } }
  read() {
    for (;;) {
      const b = this.buf; let n = 0, k = 0, i = 1; for (; ; i++, k += 7) { if (i >= b.length) return; n |= (b[i] & 127) << k; if (!(b[i] & 128)) break; if (k > 21) return this.ws.close(); } i++; if (n > 65536) return this.ws.close(); if (b.length < i + n) return; const t = b[0] >> 4, d = b.subarray(i, i + n); this.buf = b.slice(i + n);
      if (t === 2) { if (d[1] !== 0) { this.tries = 9; return this.ws.close(); } this.put(this.packet(0x82, [0, 1, ...this.str(this.topic), 0])); } else if (t === 9) this.up(d[2] !== 128); else if (t === 3) { const L = d[0] << 8 | d[1]; this.onmsg(d.slice(2 + L)); }
    }
  }
  publish(body) { return this.ready && this.put(this.packet(0x30, this.str(this.topic), body)); }
  tick(now) { if (!this.ws) return; if (now - this.rx > 40000) { const w = this.ws; this.ws = null; try { w.close(); } catch {} this.up(false); this.again(); } else if (now - this.rx > 15000 && this.ready) this.put(new Uint8Array([0xc0, 0])); }
  close() { this.dead = true; this.ready = false; const w = this.ws; this.ws = null; try { if (w?.readyState === 1) w.send(new Uint8Array([0xe0, 0])); w?.close(); } catch {} }
}
/* Arka plandaki sekmede de düzenli çalışan saat */
const ticker = (fn, ms) => { try { const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' }))); w.onmessage = fn; return () => w.terminate(); } catch { const t = setInterval(fn, ms); return () => clearInterval(t); } };
class RelayRoom {
  constructor(cb) { this.cb = cb; this.uid = Math.random().toString(36).slice(2, 12); this.boot = Date.now(); this.mine = {}; this.out = null; this.q = 0; this.all = new Map(); this.links = []; this.dead = false; this.tx = this.rxq = Promise.resolve(); this.last = 0; this.full = 0; this.downAt = 0; }
  async open(code, asHost) {
    if (!window.WebSocket || !crypto?.subtle) throw new NetErr('tarayici'); this.host = asHost;
    const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('titanik-atolyesi-8'), iterations: 100000 }, base, 384)); this.key = await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']);
    if (this.dead) throw new NetErr('iptal'); const topic = 'titanik-atolyesi/8/' + [...bits.slice(0, 16)].map(v => v.toString(16).padStart(2, '0')).join('');
    this.links = BROKERS().map((c, i) => new Mqtt(c, topic, b => this.receive(b, i), () => this.state())); this.stopTick = ticker(() => this.tick(), 160);
    const until = async (f, ms) => { const t = Date.now(); while (!this.dead && Date.now() - t < ms) { if (f()) return true; await wait(80); } return false; };
    if (!await until(() => this.links.some(l => l.ready), 15000)) throw new NetErr(this.dead ? 'iptal' : 'sunucu');
    if (asHost) { for (let k = 0; k < 3 && !this.all.size; k++) { this.emit({ hi: 1 }, true); await until(() => this.all.size, 500); } if (this.all.size) throw new NetErr('dolu'); }
    else { const t = Date.now(); let any = false; while (!any && !this.dead && Date.now() - t < 12000) { this.emit({ hi: 1 }, true); any = await until(() => [...this.all.values()].some(o => o.d.v), 1300); } if (this.dead) throw new NetErr('iptal'); if (!any) throw new NetErr('yok'); await until(() => false, 350); if (this.all.size >= MAX) throw new NetErr('kalabalik'); }
    this.opened = true;
  }
  state() { const up = this.links.some(l => l.ready); if (!this.opened) return; if (!up && !this.downAt) this.downAt = Date.now(); else if (up && this.downAt) { const long = this.warned; this.downAt = 0; this.warned = false; this.sendFull(true); if (long) this.cb.status('bagli'); } }
  emit(m, all) {
    if (this.dead) return; m.u = this.uid; m.n = this.boot; m.q = ++this.q; const s = enc.encode(JSON.stringify(m)); if (s.length > 5000) return;
    this.tx = this.tx.then(async () => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, s)), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); const best = all ? -1 : this.best(); this.links.forEach((l, i) => { if (best < 0 || best === i) l.publish(b); }); }).catch(() => {});
  }
  best() { const now = Date.now(); if (!this.all.size) return -1; return this.links.findIndex((l, i) => l.ready && [...this.all.values()].every(o => now - (o.via[i] || 0) < 9000)); } // herkesin duyulduğu tek sunucu yeter
  receive(b, i) { if (b.length < 29 || b.length > 6000) return; this.rxq = this.rxq.then(async () => { const s = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12)); if (!this.dead) this.take(JSON.parse(dec.decode(s)), i); }).catch(() => {}); }
  take(m, i) {
    if (!m || typeof m !== 'object') return; const u = clean(m.u, 12); if (!u || u === this.uid) return; let o = this.all.get(u); const now = Date.now();
    if (m.x) { if (o && num(m.n) === o.n) { this.all.delete(u); this.cb.left(u); } return; } if (m.hi) { this.wantFull = true; if (!m.d) return; }
    if (!o) { if (!m.f || this.all.size >= MAX + 2) return; o = { d: {}, q: 0, n: num(m.n), via: {} }; this.all.set(u, o); } if (num(m.n) !== o.n) { if (num(m.n) < o.n) return; o.n = num(m.n); o.q = 0; }
    o.seen = now; o.via[i] = now; if (num(m.q) <= o.q || !m.d) return; o.q = num(m.q); Object.assign(o.d, this.pick(m.d)); this.cb.peer(u, o.d);
  }
  pick(d) { const o = {}; if (!d || typeof d !== 'object') return o; let n = 0; for (const k of KEYS) if (k in d) { const j = JSON.stringify(d[k] ?? null); if ((n += j.length) > 4000) break; o[k] = d[k]; } return o; }
  sendFull(now) { if (!this.mine.v) return; const t = Date.now(); if (!now && t - this.full < 500) return; this.full = this.last = t; this.wantFull = false; this.out = null; this.emit({ f: 1, d: this.mine }, true); }
  tick() {
    if (this.dead) return; const now = Date.now(); for (const l of this.links) l.tick(now); if (!this.opened) return;
    for (const [u, o] of this.all) if (now - o.seen > 15000 && !this.downAt) { this.all.delete(u); this.cb.left(u); }
    if (this.downAt && now - this.downAt > 4000 && !this.warned) { this.warned = true; this.cb.status('kopuk'); } if (this.downAt && now - this.downAt > 90000) { this.leave(); return this.cb.status('bitti'); }
    if (this.wantFull || now - this.full > 4000) this.sendFull(); else this.flush();
  }
  flush() { const now = Date.now(); if (this.out && this.opened && now - this.last >= 150) { const d = this.out; this.out = null; this.last = now; this.emit({ d }, 'b' in d || 't' in d); } }
  presence(patch) { Object.assign(this.mine, patch); if (!this.full && this.mine.v) return this.sendFull(true); this.out = Object.assign(this.out || {}, patch); if ('b' in patch) this.last = 0; this.flush(); }
  owner() { return this.host || ![...this.all.values()].some(o => o.d.o) && [...this.all.keys()].every(u => u > this.uid); }
  leave() { if (this.dead) return; if (this.opened) this.emit({ x: 1 }, true); this.dead = true; this.stopTick?.(); this.all.clear(); const L = this.links; this.tx.finally(() => setTimeout(() => L.forEach(l => l.close()), 60)); }
}
/* ---------- Claude içinde: sayfanın ortak odası, kod başına ayrı oda ---------- */
class ClaudeRoom {
  constructor(cb) { this.cb = cb; this.seen = new Set(); }
  async open(code, asHost) {
    const base = await Promise.race([window.claude.use('room'), wait(90000).then(() => null)]).catch(() => null); if (!base) throw new NetErr('claude'); let first; const got = new Promise(r => first = r);
    try { this.r = await base.join('oda-' + code.toLowerCase()); } catch (e) { throw new NetErr(e?.code === 'limit_reached' ? 'kalabalik' : 'claude'); }
    if (this.dead) return this.r.leave().catch(() => {}); this.host = asHost;
    this.off = this.r.onPeers(ch => { for (const p of ch.left) if (this.seen.delete(p.peer)) this.cb.left(p.peer); for (const p of [...ch.joined, ...ch.updated]) if (!p.sameTab && p.kind === 'viewer' && p.presence && p.presence.v) { this.seen.add(p.peer); this.cb.peer(p.peer, p.presence); first(); } }, () => { if (!this.dead) this.cb.status('bitti'); });
    if (!asHost && await Promise.race([got.then(() => 1), wait(7000)]) !== 1) { this.leave(); throw new NetErr('yok'); }
  }
  presence(patch) { this.r?.presence(patch).catch(() => { TA.Net.sent = {}; }); }
  flush() {} leave() { this.dead = true; try { this.off?.(); this.r?.leave().catch(() => {}); } catch {} }
}

TA.Net = {
  on: false, code: '', peers: new Map(), t: 0, sent: {}, newCode, fixCode, max: MAX, clean,
  hosting() { return !!(this.tr?.owner ? this.tr.owner() : this.tr?.host); },
  async start(code, asHost, cb) {
    this.stop(); this.cb = cb; const tr = this.tr = new (inClaude ? ClaudeRoom : RelayRoom)({ peer: (u, q) => { if (this.tr === tr) this.take(u, q); }, left: u => { if (this.tr === tr && this.peers.has(u)) { const o = this.peers.get(u); this.peers.delete(u); cb.left(o); } }, status: s => { if (this.tr !== tr) return; if (s === 'bitti') this.on = false; if (s !== 'kopuk') this.sent = {}; cb.status(s); } });
    try { await tr.open(code, asHost); } catch (e) { if (this.tr === tr) { this.tr = null; this.peers.clear(); } tr.leave(); throw e instanceof NetErr ? e : new NetErr('baglanti'); }
    if (this.tr !== tr) { tr.leave(); throw new NetErr('iptal'); } this.code = code; this.on = true; this.sent = {};
  },
  take(u, q) {
    if (!q || q.v !== VER) return; const fresh = !this.peers.has(u), o = this.peers.get(u) || {}, a = Array.isArray(q.p) ? q.p : [], h = Array.isArray(q.h) ? q.h : null, s = Array.isArray(q.s) ? q.s : [];
    Object.assign(o, { id: u, name: clean(q.n, 16) || 'Usta', color: /^#[0-9a-f]{6}$/i.test(q.c) ? q.c : '#e0b01c', x: num(a[0]), y: num(a[1]), z: num(a[2]), yaw: num(a[3]), pitch: num(a[4]), fly: !!a[5], act: num(a[6]), load: h && { i: num(h[0], -1) | 0, x: num(h[1]), y: num(h[2]), z: num(h[3]), yaw: num(h[4]), hand: h[5] === 1, set: h[5] === 2 }, ping: Array.isArray(q.k) ? q.k.map(v => num(v)) : null, pace: num(q.g, -1), gear: (() => { const w = Array.isArray(q.w) ? q.w : [], ix = v => Math.max(-1, Math.min(11, num(v, -1) | 0)); return [ix(w[0]), (Array.isArray(w[1]) ? w[1] : []).slice(0, 6).map(ix), Math.max(2, Math.min(6, num(w[2], 2) | 0)), w[3] ? 1 : 0]; })(), cranes: (Array.isArray(q.r) ? q.r : []).slice(0, 4).filter(Array.isArray).map(c => ({ i: Math.max(0, Math.min(3, num(c[0]) | 0)), claim: num(c[1]), st: Math.max(0, Math.min(2, num(c[2]) | 0)), idx: num(c[3], -1) | 0, x: num(c[4]), y: num(c[5]), z: num(c[6]), yaw: num(c[7]), u: Math.max(0, Math.min(1, num(c[8], 1))), want: c[9] == null ? null : num(c[9]) })), score: [Math.max(0, num(s[0]) | 0), Math.max(0, num(s[1]) | 0)] });
    this.peers.set(u, o); if (fresh) this.cb.joined(o); if (Array.isArray(q.t) && num(q.t[0]) !== o.said) { const first = o.said === undefined; o.said = num(q.t[0]); const m = clean(q.t[1], 120); if (m && !first) this.cb.chat(o, m); } else if (o.said === undefined) o.said = 0;
    if (typeof q.b === 'string' && (o.b !== q.b || o.e !== q.e)) { o.b = q.b; o.e = num(q.e); this.cb.world(o.b, o.e); }
  },
  send(dt, state, force) { if (!this.on) return; this.t += dt; if (this.t < .085 && !force) return; this.t = 0; const s = state(), patch = {}; for (const k in s) { const j = JSON.stringify(s[k]); if (this.sent[k] !== j) { this.sent[k] = j; patch[k] = s[k]; } } if (Object.keys(patch).length) this.tr.presence(patch); else this.tr.flush(); },
  stop() { const t = this.tr; this.tr = null; this.on = false; this.code = ''; this.peers.clear(); this.sent = {}; t?.leave(); }
};
addEventListener('pagehide', () => TA.Net.stop());
}
