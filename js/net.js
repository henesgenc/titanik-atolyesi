/* Titanik Atölyesi – oda koduyla birlikte kurma.
   Herkes kendi durumunu ve tüm ilerlemeyi (küçük bir bit dizisi) yayınlar; diziler VEYA ile birleşir. Bu yüzden sıra, kopma
   ya da sonradan katılma sorun çıkarmaz ve kurucu ayrılınca oda kalanlarla sürer.
   İki taşıyıcı var: PeerRoom (açık web, WebRTC, PeerJS) ve ClaudeRoom (sayfa Claude içinde açıldığında). */
window.TA = window.TA || {};
{
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
TA.packBits = w => { let s = ''; for (let i = 0; i < w.length; i += 6) { let v = 0; for (let k = 0; k < 6; k++) v |= (w[i + k] ? 1 : 0) << k; s += A[v]; } return s; };
TA.unpackBits = (s, n) => { const w = new Uint8Array(n); if (typeof s !== 'string') return w; for (let i = 0; i * 6 < n && i < s.length; i++) { const v = A.indexOf(s[i]); if (v > 0) for (let k = 0; k < 6; k++) if (v >> k & 1 && i * 6 + k < n) w[i * 6 + k] = 1; } return w; };
const num = (v, d = 0) => typeof v === 'number' && isFinite(v) ? v : d;
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, '').trim().slice(0, n);
const wait = ms => new Promise(r => setTimeout(r, ms));
const VER = 5, MAX = 8, ABC = 'ABCDEFGHJKLMNPRSTUVYZ23456789', KEYS = ['v', 'n', 'c', 'p', 'h', 'k', 'b', 'e', 'g', 't', 's'];
class NetErr extends Error { constructor(code) { super(code); this.code = code; } }
const newCode = () => { const r = new Uint32Array(5); crypto.getRandomValues(r); return [...r].map(v => ABC[v % ABC.length]).join(''); };
const fixCode = s => String(s || '').toLocaleUpperCase('en').replace(/İ/g, 'I').replace(/0/g, 'O').replace(/[^A-Z0-9]/g, '').slice(0, 5);

/* ---------- Açık web: kurucu, kodla bilinen bir adres açar; ötekiler ona bağlanır ---------- */
const PRE = 'titanik-atolyesi-5-';
const loadLib = () => window.Peer ? Promise.resolve() : loadLib.p || (loadLib.p = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = ok; s.onerror = () => { loadLib.p = null; no(new NetErr('ag')); }; document.head.append(s); }));
class PeerRoom {
  constructor(cb) { this.cb = cb; this.uid = Math.random().toString(36).slice(2, 12); this.mine = {}; this.all = new Map(); this.conns = new Map(); this.host = false; this.dead = false; this.out = {}; }
  peer(id) { return new Promise((ok, no) => { const p = new Peer(id, { debug: 0, ...(window.TA_PEER || {}) }); let set = false; const t = setTimeout(() => { if (!set) { set = true; p.destroy(); no(new NetErr('sunucu')); } }, 12000);
    p.on('open', () => { if (set) return; set = true; clearTimeout(t); ok(p); });
    p.on('error', e => { if (set) return this.perr?.(e); set = true; clearTimeout(t); p.destroy(); no(new NetErr(e.type === 'unavailable-id' ? 'dolu' : e.type === 'browser-incompatible' ? 'tarayici' : 'sunucu')); }); }); }
  async open(code, asHost) { this.code = code; await loadLib(); await (asHost ? this.serve() : this.connect()); this.beat = setInterval(() => this.tick(), 2500); }
  async serve() {
    const p = await this.peer(PRE + this.code); if (this.dead) return p.destroy(); this.p?.destroy(); this.p = p; this.host = true; this.link = null;
    p.on('connection', c => { c.on('open', () => { c.seen = Date.now(); if (this.conns.size >= MAX - 1) { c.send({ t: 'dolu' }); setTimeout(() => c.close(), 800); } }); c.on('data', m => this.fromClient(c, m)); const bye = () => this.drop(c); c.on('close', bye); c.on('error', bye); });
    p.on('disconnected', () => { if (!this.dead && this.host && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch {} }, 1500); }); // davet sunucusu gitse de oyundakiler bağlı kalır
  }
  drop(c) { if (!c.uid || this.conns.get(c.uid) !== c) return; this.conns.delete(c.uid); this.gone(c.uid); this.cast({ t: 'x', u: c.uid }); }
  gone(u) { if (this.all.delete(u)) this.cb.left(u); }
  cast(m, but) { for (const [u, c] of this.conns) if (u !== but && c.open) try { c.send(m); } catch {} }
  fromClient(c, m) {
    c.seen = Date.now(); if (!m || typeof m !== 'object') return;
    if (m.t === 'hi' && !c.uid) { if (this.conns.size >= MAX - 1 && !this.conns.has(m.u)) return; const u = clean(m.u, 12); if (!u || u === this.uid) return; const old = this.conns.get(u); c.uid = u; this.conns.set(u, c); if (old && old !== c) try { old.close(); } catch {} const peers = {}; for (const [k, d] of this.all) if (k !== u) peers[k] = d; peers[this.uid] = this.mine; c.send({ t: 'all', host: this.uid, peers }); }
    if (!c.uid || !m.d) return; const d = this.pick(m.d); this.merge(c.uid, d); if (document.hidden) this.cast({ t: 'm', m: { [c.uid]: d } }, c.uid); else this.out[c.uid] = Object.assign(this.out[c.uid] || {}, d);
  }
  pick(d) { const o = {}; if (typeof d !== 'object') return o; let n = 0; for (const k of KEYS) if (k in d) { const j = JSON.stringify(d[k] ?? null); if ((n += j.length) > 4000) break; o[k] = d[k]; } return o; }
  merge(u, d) { const o = Object.assign(this.all.get(u) || {}, d); this.all.set(u, o); this.cb.peer(u, o); }
  connect() {
    return new Promise(async (ok, no) => {
      let set = false; const fail = e => { if (set) return; set = true; clearTimeout(t); this.perr = null; no(e instanceof NetErr ? e : new NetErr('baglanti')); }, t = setTimeout(() => fail(new NetErr('baglanti')), 20000);
      try { if (!this.p || this.p.destroyed || this.p.disconnected || this.host) { this.p?.destroy(); this.p = await this.peer(); } } catch (e) { return fail(e); } if (this.dead) return fail(new NetErr('iptal')); this.host = false;
      this.perr = e => { if (e.type === 'peer-unavailable') fail(new NetErr('yok')); else if (['network', 'server-error', 'socket-error'].includes(e.type)) fail(new NetErr('sunucu')); };
      const c = this.p.connect(PRE + this.code, { reliable: true, serialization: 'json' }); c.on('open', () => { c.seen = Date.now(); c.send({ t: 'hi', u: this.uid, d: this.mine }); });
      c.on('data', m => { c.seen = Date.now(); if (!m || typeof m !== 'object') return; if (m.t === 'dolu') { fail(new NetErr('kalabalik')); return c.close(); }
        if (m.t === 'all') { this.link = c; this.hostId = clean(m.host, 12); const seen = new Set(); for (const u in m.peers) if (u !== this.uid) { seen.add(u); this.merge(u, this.pick(m.peers[u] || {})); } for (const u of [...this.all.keys()]) if (!seen.has(u)) this.gone(u); if (!set) { set = true; clearTimeout(t); ok(); } }
        else if (m.t === 'm') { for (const u in m.m || {}) if (u !== this.uid) this.merge(u, this.pick(m.m[u] || {})); } else if (m.t === 'x') this.gone(m.u); });
      const bye = () => { if (!set) return fail(new NetErr('baglanti')); if (this.link === c) { this.link = null; if (!this.dead) this.recover(); } }; c.on('close', bye); c.on('error', bye);
    });
  }
  /* Kurucu gitti: kalanlardan biri aynı kodu üstlenir, ötekiler ona bağlanır */
  async recover() {
    if (this.busy) return; this.busy = true; this.cb.status('kopuk'); if (this.hostId) this.gone(this.hostId); const order = [this.uid, ...this.all.keys()].sort(), me = order.indexOf(this.uid);
    for (let k = 0; k < 24 && !this.dead; k++) {
      if (k % Math.max(1, Math.min(4, order.length)) === me % 4 || k > 12 && Math.random() < .3) { try { await this.serve(); if (this.dead) break; const keep = [...this.all.keys()]; setTimeout(() => { if (this.host) for (const u of keep) if (!this.conns.has(u)) this.gone(u); }, 20000); this.busy = false; return this.cb.status('kurucu'); } catch {} }
      if (this.dead) break; try { await this.connect(); this.busy = false; return this.cb.status('bagli'); } catch (e) { if (e.code === 'kalabalik') break; } await wait(500 + Math.random() * 900);
    }
    this.busy = false; if (!this.dead) { this.leave(); this.cb.status('bitti'); }
  }
  tick() { const now = Date.now(); if (this.host) { for (const c of [...this.conns.values()]) if (now - c.seen > 10000) { this.drop(c); try { c.close(); } catch {} } this.cast({ t: 'p' }); } else if (this.link) { if (now - this.link.seen > 10000) { const c = this.link; this.link = null; try { c.close(); } catch {} this.recover(); } else if (this.link.open) this.link.send({ t: 'p' }); } }
  flush() { if (this.host && Object.keys(this.out).length) { const o = this.out; this.out = {}; for (const [u, c] of this.conns) { if (!c.open) continue; const m = {}; let any = false; for (const k in o) if (k !== u) { m[k] = o[k]; any = true; } if (any) try { c.send({ t: 'm', m }); } catch {} } } }
  presence(patch) { Object.assign(this.mine, patch); if (this.host) this.out[this.uid] = Object.assign(this.out[this.uid] || {}, patch); else if (this.link?.open) try { this.link.send({ t: 'd', d: patch }); } catch {} this.flush(); }
  leave() { this.dead = true; clearInterval(this.beat); try { this.flush(); this.link?.close(); for (const c of this.conns.values()) c.close(); } catch {} const p = this.p; setTimeout(() => p?.destroy(), 150); this.conns.clear(); this.all.clear(); }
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
  hosting() { return !!this.tr?.host; },
  async start(code, asHost, cb) {
    this.stop(); this.cb = cb; const tr = this.tr = new (window.claude?.use ? ClaudeRoom : PeerRoom)({ peer: (u, q) => { if (this.tr === tr) this.take(u, q); }, left: u => { if (this.tr === tr && this.peers.has(u)) { const o = this.peers.get(u); this.peers.delete(u); cb.left(o); } }, status: s => { if (this.tr !== tr) return; if (s === 'bitti') this.on = false; if (s !== 'kopuk') this.sent = {}; cb.status(s); } });
    try { await tr.open(code, asHost); } catch (e) { if (this.tr === tr) { this.tr = null; this.peers.clear(); } tr.leave(); throw e instanceof NetErr ? e : new NetErr('baglanti'); }
    if (this.tr !== tr) { tr.leave(); throw new NetErr('iptal'); } this.code = code; this.on = true; this.sent = {};
  },
  take(u, q) {
    if (!q || q.v !== VER) return; const fresh = !this.peers.has(u), o = this.peers.get(u) || {}, a = Array.isArray(q.p) ? q.p : [], h = Array.isArray(q.h) ? q.h : null, s = Array.isArray(q.s) ? q.s : [];
    Object.assign(o, { id: u, name: clean(q.n, 16) || 'Usta', color: /^#[0-9a-f]{6}$/i.test(q.c) ? q.c : '#e0b01c', x: num(a[0]), y: num(a[1]), z: num(a[2]), yaw: num(a[3]), pitch: num(a[4]), fly: !!a[5], act: num(a[6]), load: h && { i: num(h[0], -1) | 0, x: num(h[1]), y: num(h[2]), z: num(h[3]), yaw: num(h[4]), hand: !!h[5] }, ping: Array.isArray(q.k) ? q.k.map(v => num(v)) : null, pace: num(q.g, -1), score: [Math.max(0, num(s[0]) | 0), Math.max(0, num(s[1]) | 0)] });
    this.peers.set(u, o); if (fresh) this.cb.joined(o); if (Array.isArray(q.t) && num(q.t[0]) !== o.said) { const first = o.said === undefined; o.said = num(q.t[0]); const m = clean(q.t[1], 120); if (m && !first) this.cb.chat(o, m); } else if (o.said === undefined) o.said = 0;
    if (typeof q.b === 'string' && (o.b !== q.b || o.e !== q.e)) { o.b = q.b; o.e = num(q.e); this.cb.world(o.b, o.e); }
  },
  send(dt, state, force) { if (!this.on) return; this.t += dt; if (this.t < .085 && !force) return; this.t = 0; const s = state(), patch = {}; for (const k in s) { const j = JSON.stringify(s[k]); if (this.sent[k] !== j) { this.sent[k] = j; patch[k] = s[k]; } } if (Object.keys(patch).length) this.tr.presence(patch); else this.tr.flush(); },
  stop() { const t = this.tr; this.tr = null; this.on = false; this.code = ''; this.peers.clear(); this.sent = {}; t?.leave(); }
};
addEventListener('pagehide', () => TA.Net.stop());
}
