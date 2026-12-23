/* Titanik Atölyesi – tüm sesler Web Audio ile üretilir, dosya yoktur. */
window.TA = window.TA || {};
{
let ac = null, master, music, noiseBuf, verb, loops = {}, timer = null;
const S = TA.sfx = { on: true, v: .8, m: .5 };
const now = () => ac.currentTime;
S.start = () => {
  if (ac) { ac.state === 'suspended' && ac.resume().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  ac.resume?.().catch(() => {});
  master = ac.createGain(); master.gain.value = S.on ? S.v : 0; master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // salon yankısı
  verb = ac.createConvolver(); const ir = ac.createBuffer(2, ac.sampleRate * 1.8, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); } verb.buffer = ir;
  const vg = ac.createGain(); vg.gain.value = .28; verb.connect(vg).connect(master);
  music = ac.createGain(); music.gain.value = .32 * S.m; music.connect(master); music.connect(verb);
  schedule();
};
S.toggle = () => { S.on = !S.on; if (ac) master.gain.setTargetAtTime(S.on ? S.v : 0, now(), .05); return S.on; };
S.volume = (v, m) => { S.v = v; S.m = m; if (!ac) return; master.gain.setTargetAtTime(S.on ? v : 0, now(), .05); music.gain.setTargetAtTime(.32 * m, now(), .05); };
const out = (g, wet = true) => { g.connect(master); if (wet) g.connect(verb); };
function tone(f, t, dur, vol, type = 'sine', slide = 1, dest) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + dur); o.connect(g); dest ? g.connect(dest) : out(g); o.start(t); o.stop(t + dur + .05);
}
function noise(t, dur, vol, f, q = 1, type = 'bandpass') {
  const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noiseBuf; b.type = type; b.frequency.value = f; b.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur); n.connect(b).connect(g); out(g); n.start(t, Math.random()); n.stop(t + dur + .05);
}
const safe = f => (...a) => { if (ac && S.on) try { f(now(), ...a); } catch {} };
S.clank = safe((t, big = 1) => { for (const [f, v, d] of [[190, .22, .7], [431, .16, .55], [987, .09, .4], [1730, .05, .28]]) tone(f / Math.sqrt(big), t, d * big, v, 'triangle'); noise(t, .08, .35, 1800, .8); tone(70, t, .22, .4, 'sine', .6); });
S.pick = safe(t => { noise(t, .05, .18, 3200, 1.5); tone(520, t, .09, .08, 'triangle', 1.4); });
S.turn = safe(t => { for (let i = 0; i < 3; i++) noise(t + i * .035, .025, .22, 2400 + i * 500, 3); });
S.bad = safe(t => { tone(150, t, .22, .22, 'square', .7); tone(112, t + .1, .28, .2, 'square', .7); });
S.drop = safe(t => { noise(t, .12, .12, 500, .7); });
S.hammer = safe((t, good) => { for (const [f, v] of [[820, .2], [1640, .14], [2710, .1], [3950, .06]]) tone(f * (good ? 1 : .8), t, good ? .5 : .16, v, 'triangle'); noise(t, .04, .5, 3000, .6); tone(95, t, .12, .5, 'sine', .5); });
S.cold = safe(t => { noise(t, .5, .16, 5200, .6, 'highpass'); });
S.chime = safe(t => { [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * .09, 1.1, .13, 'sine')); });
S.fanfare = safe(t => { [[392, 0], [523, .16], [659, .32], [784, .48], [659, .7], [784, .84], [1047, 1.0]].forEach(([f, d]) => { tone(f, t + d, .7, .12, 'triangle'); tone(f / 2, t + d, .7, .08, 'sine'); }); });
S.step = safe((t, wood) => { noise(t, .06, .05 + Math.random() * .03, wood ? 420 : 260, 1.1); tone(wood ? 130 : 85, t, .06, .05, 'sine', .7); });
S.lock = safe(t => { for (let i = 0; i < 2; i++) { noise(t + i * .05, .03, .45, 2600, 1.4); tone(1900 - i * 500, t + i * .05, .07, .12, 'triangle'); } tone(120, t, .1, .3, 'sine', .6); });
S.ratchet = safe(t => { noise(t, .014, .3, 3400, 3); tone(2300, t, .02, .05, 'triangle'); });
S.strip = safe(t => { noise(t, .22, .5, 1800, .8); tone(700, t, .25, .16, 'sawtooth', .35); });
S.coin = safe(t => { tone(1250, t, .12, .16, 'triangle'); tone(1870, t + .08, .3, .16, 'triangle'); });
S.refill = safe(t => { noise(t, .5, .22, 5200, .5, 'highpass'); for (let i = 0; i < 6; i++) noise(t + .05 + i * .06, .03, .25, 2600 + i * 200, 2); });
S.horn = safe((t, v = 1) => { for (const f of [311, 392]) tone(f, t, .55, .1 * v, 'sawtooth', .98); });
/* Dans müziği: her vuruşta bir kez çağrılır. k: dans, n: vuruş sırası, v: ses */
S.beat = safe((t, k, n, v = 1) => {
  if (k === 1) { const b = n % 8, q = .306; tone(b % 2 ? 0 : 92, t, .16, b % 2 ? 0 : .5 * v, 'sine', .45); if (b % 2) noise(t, .09, .3 * v, 1900, .8); noise(t + q / 2, .03, .12 * v, 7000, .7, 'highpass'); const bass = [55, 55, 82.4, 73.4, 65.4, 65.4, 98, 82.4][(n >> 0) % 8]; tone(bass * 2, t + q / 2, .13, .16 * v, 'sawtooth', .98); if (n % 4 < 2) for (const f of [[220, 277.2, 329.6], [261.6, 329.6, 392]][(n >> 3) % 2]) tone(f, t, .1, .045 * v, 'square', 1); }
  else if (k === 2) { const R = [0, 2, 3, 5, 3, 2, 0, -2, 0, 3, 5, 7, 5, 3, 2, 0], f = 440 * 2 ** (R[(n * 3) % 16] / 12); for (let i = 0; i < 3; i++) { const g = 440 * 2 ** (R[(n * 3 + i) % 16] / 12); tone(g, t + i * .079, .085, .11 * v, 'sawtooth', 1); tone(g * 1.498, t + i * .079, .085, .05 * v, 'sawtooth', 1); } tone(n % 2 ? 130 : 88, t, .1, .28 * v, 'sine', .6); }
  else { const R = [0, 3, 5, 7, 5, 3, 2, 0, -2]; tone(n % 9 === 0 || n % 9 === 4 ? 70 : 105, t, .3, (n % 9 === 0 ? .55 : .24) * v, 'sine', .6); const f = 293.7 * 2 ** (R[n % 9] / 12); tone(f, t, .62, .09 * v, 'square', 1); tone(f * 1.003, t + .02, .6, .06 * v, 'sawtooth', 1); }
});
S.clap = safe((t, v = 1) => { noise(t, .035, .4 * v, 1500, 1.1); noise(t + .008, .05, .25 * v, 2600, .8); });
S.click = safe(t => noise(t, .025, .2, 2600, 2));
S.spark = safe(t => { noise(t, .12, .2, 6000, .5, 'highpass'); tone(1200, t, .1, .06, 'sawtooth', .4); });
S.snip = safe(t => { noise(t, .05, .4, 4200, 1.2); noise(t + .09, .06, .5, 5200, 1.2); });
S.lever = safe(t => { noise(t, .09, .5, 700, 1); tone(60, t, .5, .4, 'sine', .8); for (let i = 0; i < 4; i++) tone(100 * (i + 1), t + .08, 1.6, .05, 'sawtooth'); });
/* Üç çanlı buhar düdüğü: pes, hafif titreşen akor */
S.whistle = safe((t, dur = 2.6) => {
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.26, t + .22); g.gain.setValueAtTime(.26, t + dur - .5); g.gain.linearRampToValueAtTime(0, t + dur);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; g.connect(lp); out(lp);
  for (const f of [98, 123.5, 146.8, 196]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .94, t); o.frequency.linearRampToValueAtTime(f, t + .3); const v = ac.createGain(); v.gain.value = .3; o.connect(v).connect(g); o.start(t); o.stop(t + dur + .1); }
  const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const ng = ac.createGain(); ng.gain.value = .35; n.connect(ng).connect(g); n.start(t); n.stop(t + dur + .1);
});
/* Sürekli sesler: vinç motoru, boya tabancası */
S.loop = (name, on) => {
  if (!ac) return; let l = loops[name];
  if (on && !l) { const g = ac.createGain(); g.gain.value = 0;
    if (name === 'crane') { const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 58; o2.type = 'square'; o2.frequency.value = 87; f.type = 'lowpass'; f.frequency.value = 260; o.connect(f); o2.connect(f); f.connect(g); o.start(); o2.start(); }
    else if (name === 'wrench') { const o = ac.createOscillator(), n = ac.createBufferSource(), m = ac.createGain(), l2 = ac.createOscillator(), d = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 142; n.buffer = noiseBuf; n.loop = true; f.type = 'bandpass'; f.frequency.value = 2100; f.Q.value = .8; m.gain.value = .5; l2.type = 'square'; l2.frequency.value = 23; d.gain.value = .5; l2.connect(d).connect(m.gain); n.connect(f).connect(m); const og = ac.createGain(); og.gain.value = .22; o.connect(og).connect(m); m.connect(g); o.start(); n.start(); l2.start(); }
    else { const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3400; n.connect(f).connect(g); n.start(); }
    g.connect(master); l = loops[name] = g; }
  if (l) l.gain.setTargetAtTime(on ? (name === 'crane' ? .05 : name === 'wrench' ? .34 : .09) : 0, now(), .06);
};
/* Arka plan: sakin, üretilen bir salon valsi */
const CH = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294], [262, 330, 392], [165, 196, 247], [175, 220, 262], [196, 247, 349]], SC = [523, 587, 659, 784, 880, 1047];
let bar = 0, nextT = 0, mel = 2;
function schedule() {
  nextT = now() + .6;
  timer = setInterval(() => { if (ac.state !== 'running' || document.hidden) { nextT = Math.max(nextT, now() + .3); return; }
    while (nextT < now() + 1.2) { const c = CH[bar % 8], b = .52;
      if (S.on && Math.floor(bar / 16) % 3 !== 2) { note(c[0] / 2, nextT, 1.5, .5); note(c[1], nextT + b, .8, .22); note(c[2], nextT + b, .8, .22); note(c[1], nextT + 2 * b, .8, .18); note(c[2], nextT + 2 * b, .8, .18);
        for (const k of [0, 1, 2]) if (Math.random() < (k ? .38 : .72)) { mel = Math.max(0, Math.min(5, mel + Math.round(Math.random() * 4 - 2))); note(SC[mel], nextT + k * b, 1.6, .3); } }
      nextT += 3 * b; bar++; } }, 400);
}
function note(f, t, d, v) { tone(f, t, d, v, 'sine', 1, music); tone(f * 2, t, d * .5, v * .22, 'triangle', 1, music); }
}
