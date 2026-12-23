/* Titanik Atölyesi – alet modelleri, alet duvarı, servis arabaları ve kemer */
window.TA = window.TA || {};
{
const T = window.THREE, HALF = Math.PI / 2, V = (x, y, z) => new T.Vector3(x, y, z), E = (x, y, z) => new T.Euler(x, y, z);
/* hand: elde kullanılır; değilse kemerde takılıyken kendiliğinden işe yarar */
TA.TOOLS = [
  { id: 'anahtar', n: 'Cırcırlı anahtar', cost: 0, hand: 1, d: 'Elle sıkar. Yavaştır ama hava istemez.' },
  { id: 'havali', n: 'Havalı anahtar', cost: 60, hand: 1, d: 'Hızlı sıkar, her cıvatada tüpten hava yer. Fazla tutarsan dişi sıyırır.' },
  { id: 'cekic', n: 'Perçin çekici', cost: 0, hand: 1, d: 'Borda saclarının perçinini çakar.' },
  { id: 'boya', n: 'Boya tabancası', cost: 0, hand: 1, d: 'Gövdeyi boyar.' },
  { id: 'lazer', n: 'Lazer nivo', cost: 90, d: 'Kemerdeyken yük ile yuva arasına ışın çizer, yerine çekme mesafesi artar.' },
  { id: 'telsiz', n: 'Telsiz', cost: 50, d: 'Kemerdeyken parçaya bakıp kancayı çağırırsın, kumandaları uzaktan alırsın, ipucu yıldız düşürmez.' },
  { id: 'kese', n: 'Yedek cıvata çantası', cost: 40, d: 'Kemerdeyken 20 cıvata daha taşırsın.' },
  { id: 'tup', n: 'Yedek hava tüpü', cost: 60, d: 'Kemerdeyken 25 cıvatalık hava daha taşırsın.' }
];
TA.TOOLS.forEach((t, i) => { t.i = i; TA.TOOLS[t.id] = t; });
/* Tutma yeri başlangıçta, ucu -Z yönünde */
const mats = () => { const M = TA.M; return mats.c || (mats.c = { ye: TA.std({ color: 0xd39a12, roughness: .5, metalness: .2 }), le: TA.std({ color: 0x5b381b, roughness: .82 }), gn: TA.std({ color: 0x2f5a3c, roughness: .55 }), bl: TA.std({ color: 0x1d2023, roughness: .7 }), rd: TA.std({ color: 0xa31a1a, roughness: .45 }), gl: new T.MeshBasicMaterial({ color: 0xff3a2a, fog: false }), M }); };
const F = {
  anahtar: pb => { const { M, bl } = mats(); pb.rod(V(0, 0, .07), V(0, 0, -.05), .015, bl, 12); pb.rod(V(0, 0, -.05), V(0, 0, -.2), .0085, M.steel, 10); pb.cyl(.026, .026, .022, M.steel, 0, 0, -.215, null, 24); pb.cyl(.015, .015, .008, M.dark, 0, .014, -.215, null, 16); pb.cyl(.016, .016, .045, M.steel, 0, -.03, -.215, null, 6); },
  havali: pb => { const { M, ye } = mats(); pb.cyl(.036, .04, .15, M.dark, 0, .055, .01, E(HALF, 0, 0), 22); pb.cyl(.041, .041, .05, ye, 0, .055, .055, E(HALF, 0, 0), 22); pb.cyl(.026, .034, .05, M.steel, 0, .055, -.09, E(HALF, 0, 0), 20); pb.cyl(.022, .022, .05, M.steel, 0, .055, -.13, E(HALF, 0, 0), 6); pb.box(.036, .13, .05, M.dark, 0, -.045, .045, E(.16, 0, 0)); pb.box(.012, .035, .014, M.red, 0, .005, .008); pb.cyl(.013, .013, .06, M.steel, 0, -.13, .06, E(.16, 0, 0), 12); },
  cekic: pb => { const { M } = mats(); pb.rod(V(0, 0, .1), V(0, 0, -.22), .013, M.wood, 10); pb.box(.05, .13, .055, M.dark, 0, .01, -.235); pb.cyl(.03, .034, .035, M.steel, 0, .09, -.235, null, 14); pb.box(.03, .05, .03, M.steel, 0, -.075, -.235); },
  boya: pb => { const { M, rd } = mats(); pb.box(.035, .11, .045, M.dark, 0, -.02, .03, E(.25, 0, 0)); pb.cyl(.021, .024, .17, M.steel, 0, .05, -.03, E(HALF, 0, 0), 14); pb.cyl(.012, .02, .035, M.brass, 0, .05, -.13, E(HALF, 0, 0), 14); pb.box(.01, .05, .012, M.brass, 0, 0, -.015, E(-.2, 0, 0)); pb.cyl(.04, .032, .085, rd, 0, .115, -.02, null, 18); },
  lazer: pb => { const { M, ye, bl, gl } = mats(); pb.box(.07, .06, .13, ye, 0, 0, -.06); pb.box(.076, .02, .136, bl, 0, -.024, -.06); pb.cyl(.016, .016, .02, M.dark, 0, .005, -.13, E(HALF, 0, 0), 14); pb.ball(.008, gl, 0, .005, -.142); pb.cyl(.009, .009, .012, M.steel, .018, .035, -.04, null, 12); },
  telsiz: pb => { const { bl, M } = mats(); pb.box(.056, .032, .13, bl, 0, 0, -.05); pb.rod(V(.018, 0, .015), V(.018, 0, .13), .005, bl, 8); pb.cyl(.008, .008, .02, M.brass, -.014, 0, .022, E(HALF, 0, 0), 10); for (let i = 0; i < 4; i++) pb.box(.036, .003, .006, M.steel, 0, .0165, -.05 - i * .012); },
  kese: pb => { const { le, M } = mats(); pb.box(.13, .07, .15, le, 0, 0, -.07); pb.box(.136, .078, .05, le, 0, .002, -.02); pb.cyl(.01, .01, .01, M.brass, 0, .044, -.035, null, 12); for (const x of [-.035, .005, .04]) pb.cyl(.012, .012, .03, M.brass, x, .012, .01, E(HALF, 0, 0), 6); },
  tup: pb => { const { gn, M } = mats(); pb.cyl(.042, .042, .2, gn, 0, 0, -.1, E(HALF, 0, 0), 22); pb.ball(.042, gn, 0, 0, -.2); pb.ball(.042, gn, 0, 0, 0); pb.cyl(.012, .016, .05, M.brass, 0, 0, .05, E(HALF, 0, 0), 12); pb.cyl(.02, .02, .012, M.steel, 0, .02, .055, null, 16); }
};
const cache = {};
TA.toolMesh = id => { const g0 = cache[id] || (() => { const pb = new TA.PB(); F[id](pb); return cache[id] = pb.build(); })(), g = new T.Group(); g0.children.forEach(m => { const k = new T.Mesh(m.geometry, m.material); g.add(k); }); return g; };
/* Kemer: önü +Z. slots: takılı aletler, eldeki alet boş kılıf bırakır */
const ANG = [-78, 78, -122, 122, -158, 158];
TA.beltMesh = (belt, inHand, cap) => {
  const g = new T.Group(), { le, M } = mats(), pb = new TA.PB(); pb.add(new T.CylinderGeometry(.172, .176, .052, 36, 1, true), le, { s: V(1.06, 1, .78) }); pb.add(new T.CylinderGeometry(.168, .172, .05, 36, 1, true), mats().bl, { s: V(1.05, 1, .77) }); pb.box(.055, .046, .012, M.brass, 0, 0, .139); pb.box(.08, .085, .05, le, .1, -.045, .125, E(0, .55, 0)); pb.box(.084, .03, .054, le, .1, -.012, .125, E(0, .55, 0)); pb.cyl(.006, .006, .008, M.brass, .114, -.02, .152, E(HALF, .55, 0), 10);
  for (let i = 0; i < cap; i++) { const a = ANG[i] * Math.PI / 180, x = Math.sin(a) * .19, z = Math.cos(a) * .142; pb.box(.05, .06, .018, le, x, -.03, z, E(0, a, 0)); const id = belt[i]; if (!id || id === inHand) continue; const t = TA.toolMesh(id), h = new T.Group(); h.position.set(Math.sin(a) * .216, -.035, Math.cos(a) * .17); h.rotation.y = a; t.rotation.x = -HALF; t.scale.setScalar(.92); h.add(t); g.add(h); }
  pb.add(new T.RingGeometry(.14, .176, 36), le, { p: V(0, .025, 0), r: E(-HALF, 0, 0), s: V(1.06, .78, 1) }); pb.build().children.forEach(m => g.add(new T.Mesh(m.geometry, m.material))); return g;
};
const sign = (text, w, h, bg = '#0f3a30') => { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 1024, c.height); x.strokeStyle = '#d8b463'; x.lineWidth = 12; x.strokeRect(16, 16, 992, c.height - 32); x.fillStyle = '#f7f8f5'; x.font = `400 ${Math.round(c.height * .62)}px "League Gothic", Impact, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 512, c.height * .53, 940); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, roughness: .5 })); };
/* Alet duvarı, tezgâh ve gövde boyunca servis arabaları */
TA.buildStation = scene => {
  const { M, le, gn, bl, rd, ye } = mats(), st = TA.Station = { items: [], bench: V(31.4, 1.1, 81.6), wall: V(36.6, 1.6, 81.5), supplies: [V(40.6, .9, 81.8)], blocks: [[29.9, 32.9, 81, 82.2], [34, 39.2, 81.1, 81.9], [39.9, 41.4, 81.1, 82.5]] }, g = new T.Group(), pb = new TA.PB();
  // pano
  pb.box(5, 1.75, .07, M.wood, 36.6, 1.72, 81.42); for (let i = 1; i < 6; i++) pb.box(5.02, .012, .012, bl, 36.6, .85 + i * .29, 81.458); for (const x of [34.15, 39.05]) { pb.box(.12, 2.9, .12, M.dark, x, 1.45, 81.4); pb.box(.16, .08, 1, M.dark, x, .04, 81.5); } pb.box(5.1, .06, .34, M.wood, 36.6, .8, 81.58);
  TA.TOOLS.forEach((t, i) => { const x = 34.95 + (i % 4) * 1.1, y = i < 4 ? 2.16 : 1.36, o = TA.toolMesh(t.id), h = new T.Group(); o.rotation.set(0, HALF, 0); o.scale.setScalar(2.2); h.add(o); h.position.set(x + (t.id === "kese" || t.id === "telsiz" ? 0 : .06), y + (t.id === "havali" ? .1 : .04), 81.56); h.traverse(k => k.castShadow = true); scene.add(h); for (const s of [-.12, .12]) pb.cyl(.012, .012, .09, M.steel, x + s, y - .07, 81.5, E(HALF, 0, 0), 8); pb.box(1.02, .2, .012, bl, x, y - .36, 81.465); st.items.push({ t, pos: V(x, y, 81.58), o: h }); const l = sign(t.n + (t.cost ? ` (${t.cost})` : ''), 1, .18, '#15181a'); l.position.set(x, y - .36, 81.474); g.add(l); });
  // tezgâh: mengene, çekmece, takım sandığı
  pb.box(3, .09, 1.05, M.wood, 31.4, .92, 81.6); for (const x of [30.1, 32.7]) for (const z of [81.2, 82]) pb.box(.1, .9, .1, M.dark, x, .45, z); pb.box(1.2, .5, .8, gn, 32, .62, 81.6); for (const y of [.5, .66, .8]) pb.box(.5, .02, .03, M.brass, 32, y, 82.02); pb.box(.62, .3, .34, rd, 31.9, 1.12, 81.45); pb.box(.64, .05, .36, M.dark, 31.9, 1.28, 81.45); pb.rod(V(31.72, 1.33, 81.45), V(32.08, 1.33, 81.45), .014, M.steel, 8); pb.box(.16, .2, .3, M.steel, 30.6, 1.07, 81.8); pb.box(.2, .1, .06, M.steel, 30.6, 1.2, 81.7); pb.box(.2, .1, .06, M.steel, 30.6, 1.2, 81.9); pb.rod(V(30.6, 1.08, 81.95), V(30.6, 1.08, 82.2), .016, M.steel, 10); pb.box(.7, .004, .5, le, 31.1, .968, 81.55);
  // kompresör ve cıvata sandığı
  const supply = (x, z, cart) => { const y = cart ? .55 : .1; if (cart) { pb.box(2.1, .08, 1.05, M.wood, x, .5, z); for (const [a, b] of [[-.75, -.45], [.75, -.45], [-.75, .45], [.75, .45]]) pb.cyl(.2, .2, .09, bl, x + a, .2, z + b, E(HALF, 0, 0), 20); pb.rod(V(x - 1.05, .5, z), V(x - 1.7, .95, z), .02, M.steel, 8); pb.rod(V(x + .95, .5, z - .45), V(x + .95, 2.5, z - .45), .02, M.steel, 8); }
    pb.cyl(.24, .24, .95, rd, x - .4, y + .32, z, E(0, 0, HALF), 26); for (const s of [-.88, .08]) pb.ball(1, rd, x + s, y + .32, z, V(.1, .24, .24)); pb.box(.34, .24, .26, M.dark, x - .4, y + .68, z); pb.cyl(.05, .05, .03, M.brass, x - .05, y + .62, z + .12, E(HALF, 0, 0), 18); pb.box(.7, .42, .6, M.wood, x + .52, y + .21, z); pb.box(.62, .04, .52, bl, x + .52, y + .43, z); for (let i = 0; i < 26; i++) { const a = x + .27 + (i % 6) * .1, b = z - .2 + Math.floor(i / 6) * .1; pb.cyl(.034, .034, .05, i % 3 ? M.brass : M.steel, a, y + .46 + (i % 5) * .012, b, E(i * .7, 0, i), 6); } };
  supply(40.6, 81.8, false); for (const x of [-96, -48, 0, 48, 96]) { supply(x, 21.8, true); st.supplies.push(V(x, 1, 21.8)); st.blocks.push([x - 1.1, x + 1.1, 21.2, 22.4]); const f = sign('CIVATA + HAVA', .95, .3, '#a31a1a'); f.position.set(x + .95 - .5, 2.32, 21.36); f.material.side = T.DoubleSide; g.add(f); }
  const s1 = sign('ALET DUVARI', 2.6, .42); s1.position.set(36.6, 2.86, 81.44); g.add(s1); const s2 = sign('TEZGÂH', 1.3, .34); s2.position.set(31.4, 1.95, 81.2); g.add(s2); pb.box(.06, 1.9, .06, M.dark, 30.85, 1, 81.15); pb.box(.06, 1.9, .06, M.dark, 31.95, 1, 81.15);
  const b = pb.build(); b.traverse(o => { o.castShadow = o.receiveShadow = true; }); g.add(b); scene.add(g); return st;
};
/* Arayüz simgeleri */
TA.toolIcon = id => `<svg viewBox="0 0 24 24" aria-hidden="true">${{ anahtar: '<path d="M4 20 15 9"/><circle cx="17" cy="7" r="3.4"/><circle cx="17" cy="7" r=".8"/>', havali: '<path d="M4 6h11v5H4zM15 7h4v3h-4zM19 8.5h2.5M6 11l1 8h4l-1-8"/>', cekic: '<path d="M10 9 4 20M7 4l10 5-2 4-10-5z"/>', boya: '<path d="M5 9h11v3H5zM16 10.5h5M7 12l1 8h3l-1-8M8 9V4h5v5"/>', lazer: '<path d="M3 9h9v7H3zM12 12.5h9"/><circle cx="7.5" cy="12.5" r="1.4"/>', telsiz: '<path d="M8 8h8v13H8zM14 8V2M10 11h4M10 14h4"/>', kese: '<path d="M5 8h14v12H5zM5 12h14M9 8V5h6v3"/>', tup: '<path d="M8 9a4 4 0 0 1 8 0v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2zM12 5V2M9 3h6"/>' }[id]}</svg>`;
}
