/* Every machine, built from the kit. Each builder fills a group and returns
   nothing. Invaders are cubes, defenders are spheres. */
window.Machines = (() => {
const K = Kit, { T, TAU, rnd, paint, metal, lit, glass, clear, hazardM, steel, dark, gun, copper, brass, B, turn, cyl, pipe, hose, ball, torus, bolts, rim, group, face, plate, vent, hatch, lamp, slit, grab, grime, engine, bore, round, up, hull, orb, track, wheel } = K;
const pm = [-1, 1];
const ring = (n, r, f) => { for (let i = 0; i < n; i++) f(Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r, i / n * TAU, i); };
/* A camera or sensor head on a face. */
const eye = (f, x, y, r = .1, col = '#6fe0ff') => { f = up(f, x, y); B(f, gun, r * 2.8, r * 2.8, .12, x, y, .06, .03); const c = group(f, x, y, .1); c.rotation.y = -Math.PI / 2; pipe(c, dark, r * 1.15, .14, .06); ball(f, glass(), r * .95, x, y, .1, 18); ball(f, lit(col, 2), r * .3, x, y, .1 + r * .72, 10); };
/* A jointed arm through the given points. */
const arm = (p, pts, r, mat, tip) => { for (let i = 0; i < pts.length - 1; i++) { const a = new T.Vector3(...pts[i]), b = new T.Vector3(...pts[i + 1]), g = group(p, ...pts[i]), l = a.distanceTo(b); g.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), b.clone().sub(a).normalize()); B(g, mat, l, r * 1.7, r * 1.3, l / 2, 0, 0, .02); cyl(g, steel, r * .32, l * .7, l * .5, r * 1.15, 0, 'x', 12); ball(p, gun, r * 1.35, ...pts[i], 16); cyl(p, steel, r * .8, r * 3.2, ...pts[i], 'z', 16); } if (tip) tip(...pts[pts.length - 1]); };
const spine = (p, y0, y1, x, z, bits = 3) => { cyl(p, steel, .02, y1 - y0, x, (y0 + y1) / 2, z, 'y', 8); for (let i = 0; i < bits; i++) cyl(p, dark, .035, .06, x, y0 + (y1 - y0) * (i + 1) / (bits + 1), z, 'y', 10); ball(p, lit('#ff5a3c', 3), .035, x, y1, z, 10); };
const box = (p, mat, w, h, d, x, y, z, b) => B(p, mat, w, h, d, x, y, z, b);

/* ---------- the fleet: cubes that fly ---------- */
const FY = 1.75;
const fleetTail = (f, col, spots) => { spots.forEach(([x, y, r]) => engine(f.back, x, y, r, col)); vent(f.back, 0, -.66, .9, .2, 3); grime(f.back, 7, 1.4, .3); };
const fleetBelly = (f, body) => { plate(f.bottom, body, 0, 0, 1.3, 1.3, .06, 5); vent(f.bottom, 0, 0, .7, .5, 6); for (const a of pm) for (const b of pm) cyl(f.bottom, gun, .1, .16, a * .62, b * .62, .08, 'z', 16); };
const fleet = {
  drone(p) {
    const { f, body } = hull(p, '#5d7887', { y: FY });
    plate(f.top, body, -.28, 0, .95, 1.4, .09, 5); vent(f.top, -.3, 0, .55, .7, 7); plate(f.top, gun, .5, 0, .42, 1.1, .12, 4); eye(f.top, .5, .3, .08); eye(f.top, .5, -.3, .08);
    grime(f.top, 8, 1.3, 1.5); slit(f.front, '#7fe0ff', 0, .2, 1.05, .12); plate(f.front, body, 0, -.38, 1.3, .55, .08, 5); lamp(f.front, '#fff0c8', -.45, -.36, .09); lamp(f.front, '#fff0c8', .45, -.36, .09);
    for (const n of ['left', 'right']) { plate(f[n], body, -.35, 0, .75, 1.35, .07, 4); hatch(f[n], body, .42, .22, .55, .75); vent(f[n], -.35, .2, .45, .55, 6); grab(f[n], .42, -.4); }
    fleetTail(f, '#ff9a4a', [[-.42, .15, .34], [.42, .15, .34]]); fleetBelly(f, body); spine(p, FY + .95, FY + 1.6, -.75, .7);
  },
  armored(p) {
    const { f, body } = hull(p, '#7d8790', { y: FY }), slab = paint('#97a1a9', { chips: 130 });
    for (const n of ['top', 'left', 'right', 'front']) for (let i = 0; i < 3; i++) { const x = -.62 + i * .62; plate(f[n], slab, x, 0, .56, 1.72, .17, 5); }
    for (const n of ['left', 'right', 'top']) for (let i = 0; i < 6; i++) box(f[n], slab, .24, .3, .1, -.62 + (i % 3) * .62, i < 3 ? .3 : -.3, .2, .03);
    slit(f.front, '#ffb45c', 0, .28, .9, .08); for (const s of pm) { box(f.front, gun, .2, .34, .3, s * .8, -.62, .16, .04); torus(f.front, steel, .1, .028, s * .8, -.62, .33, 'z'); }
    fleetTail(f, '#ff9a4a', [[-.45, .1, .32], [.45, .1, .32], [0, .5, .2]]); fleetBelly(f, slab);
  },
  volatile(p) {
    const g = group(p, 0, FY, 0), body = paint('#a83a26'), tank = paint('#d9d2c4', { chips: 30, rough: .7 });
    for (const a of pm) for (const b of pm) { box(g, body, 2, .16, .16, 0, a * .92, b * .92); box(g, body, .16, 2, .16, a * .92, 0, b * .92); box(g, body, .16, .16, 2, a * .92, b * .92, 0); }
    for (const a of pm) for (const b of pm) for (const c of pm) box(g, steel, .24, .24, .24, a * .9, b * .9, c * .9, .04);
    box(g, dark, 1.7, .1, 1.7, 0, -.9, 0);
    // four tanks up front, lying in saddles
    for (const x of [-.02, .55]) for (const y of [-.8, 0]) box(g, gun, .1, .1, 1.72, x, y, 0, .02);
    for (const a of pm) for (const b of pm) { const c = group(g, .3, a * .4, b * .42); turn(c, tank, [[-.52, 0], [-.5, .14], [-.43, .27], [-.33, .355], [.33, .355], [.43, .27], [.5, .14], [.52, 0]]); for (const x of [-.32, .25]) cyl(c, steel, .372, .05, x); cyl(c, lit('#ff5a22', 2.4), .366, .13, .02).castShadow = false; cyl(c, brass, .07, .14, .56, 0, 0, 'x', 12); cyl(c, steel, .1, .05, .64, 0, 0, 'x', 6); cyl(c, brass, .06, .16, -.56, 0, 0, 'x', 12); torus(c, body, .1, .018, -.6, .12, 0); cyl(c, steel, .015, .12, -.6, .06, 0, 'y', 8); }
    // the engine: chamber, pumps, and a ring main fed by all four tanks
    turn(g, copper, [[-1, .2], [-.86, .19], [-.74, .3], [-.42, .32], [-.36, .24], [-.36, 0]]); for (const x of [-.7, -.6, -.5]) torus(g, brass, .325, .018, x, 0, 0, 'x'); torus(g, gun, .44, .055, -.42, 0, 0, 'x');
    for (const a of pm) for (const b of pm) hose(g, copper, .042, [[-.3, a * .4, b * .42], [-.38, a * .38, b * .42], [-.42, a * .31, b * .31]]);
    for (const s of pm) { cyl(g, gun, .15, .34, -.62, s * .02, s * .6, 'x', 24); cyl(g, steel, .19, .06, -.5, s * .02, s * .6, 'x', 24); cyl(g, steel, .19, .06, -.74, s * .02, s * .6, 'x', 24); hose(g, copper, .05, [[-.42, 0, s * .44], [-.44, .02, s * .54], [-.5, s * .02, s * .6]]); hose(g, steel, .04, [[-.76, s * .02, s * .6], [-.88, 0, s * .5], [-.84, 0, s * .3]]); hose(g, K.rubber(), .025, [[-.62, .14, s * .6], [-.6, .5, s * .7], [-.7, .8, s * .72]]); arm(g, [[-.9, .84, s * .84], [-.55, .28, s * .16]], .045, gun); arm(g, [[-.9, -.84, s * .84], [-.55, -.28, s * .16]], .045, gun); }
    box(g, gun, .34, .2, .5, -.66, .82, 0, .03); ball(g, lit('#7dff9a', 3), .03, -.48, .84, .12, 8);   // the control box
    const back = face(g, 'back', .94); engine(back, 0, 0, .52, '#ff6a2c'); torus(g, gun, .46, .05, -.95, 0, 0, 'x'); for (const a of pm) for (const b of pm) arm(g, [[-.93, a * .86, b * .86], [-.95, a * .34, b * .34]], .05, body);
    const fr = face(g, 'front', 1); eye(fr, 0, .92, .08); for (const s of pm) lamp(fr, '#fff0c8', s * .6, -.92, .06);
    for (const s of pm) { box(g, hazardM(), 1.6, .2, .03, 0, .92, s * 1.005, .005); box(g, hazardM(), 1.6, .2, .03, 0, -.92, s * 1.005, .005); hose(g, steel, .02, [[-.8, .8, s * .95], [0, 0, s * .98], [.8, -.8, s * .95]]); }
  },
  shielded(p) {
    const { f, body, h } = hull(p, '#3f6189', { y: FY });
    plate(f.top, body, -.4, 0, .9, 1.5, .08, 5); vent(f.top, -.4, 0, .55, .9, 8);
    for (const z of [-.55, 0, .55]) { cyl(h, gun, .17, .7, .42, 1.06, z); for (const x of [.2, .42, .64]) torus(h, copper, .185, .025, x, 1.06, z, 'x'); ball(h, lit('#7cc7ff', 3), .1, .8, 1.06, z, 14); }
    const m = group(h, 1.35, 0, 0); for (const a of pm) { box(m, steel, .12, .14, 2.5, 0, a * 1.2, 0); box(m, steel, .12, 2.5, .14, 0, 0, a * 1.2); } for (const a of pm) for (const b of pm) { box(m, gun, .24, .28, .28, 0, a * 1.2, b * 1.2, .05); ball(m, lit('#a8dcff', 3), .08, .14, a * 1.2, b * 1.2, 12); arm(h, [[.9, a * .7, b * .7], [1.32, a * 1.05, b * 1.05]], .06, gun); }
    for (const z of [-.55, .55]) hose(h, copper, .035, [[.8, 1.06, z], [1.02, 1.2, z * 1.3], [1.25, 1.28, z * 1.9], [1.35, 1.22, z * 2.1]]); hose(h, copper, .035, [[.8, 1.06, 0], [1.05, 1.22, 0], [1.35, 1.22, 0]]);
    const s = box(m, new T.MeshStandardMaterial({ color: 0x3f8fe0, emissive: 0x2f7fe0, emissiveIntensity: .5, transparent: true, opacity: .32, roughness: .05, metalness: .2, side: T.DoubleSide, depthWrite: false }), .03, 2.26, 2.26, 0, 0, 0, .004); s.castShadow = false;
    for (let i = -4; i <= 4; i++) { const a = box(m, lit('#7cc7ff', 1.2), .012, 2.26, .012, .02, 0, i * .26, .002), b = box(m, lit('#7cc7ff', 1.2), .012, .012, 2.26, .02, i * .26, 0, .002); a.castShadow = b.castShadow = false; }
    for (const n of ['left', 'right']) { hatch(f[n], body, -.4, .1, .7, .9); vent(f[n], .42, 0, .5, 1.1, 9); } plate(f.front, body, 0, 0, 1.4, 1.4, .08, 6); eye(f.front, 0, 0, .16);
    fleetTail(f, '#7cc7ff', [[-.42, .15, .33], [.42, .15, .33]]); fleetBelly(f, body);
  },
  regen(p) {
    const { f, body, h } = hull(p, '#6b5590', { y: FY }), cross = lit('#d9b8ff', 1.7);
    for (const n of ['top', 'left', 'right']) { plate(f[n], body, 0, 0, 1.42, 1.42, .08, 6); B(f[n], cross, .26, .95, .06, 0, 0, .1, .02); B(f[n], cross, .95, .26, .06, 0, 0, .1, .02); for (const a of pm) for (const b of pm) cyl(f[n], gun, .11, .16, a * .5, b * .5, .1, 'z', 18); }
    for (const a of pm) for (const b of pm) arm(h, [[.7, a * .78, b * .9], [1.15, a * 1.15, b * 1.25], [1.75, a * .85, b * .95], [2.05, a * .5, b * .6]], .07, body, (x, y, z) => { cyl(h, brass, .05, .22, x + .08, y, z, 'x', 12); ball(h, lit('#e3c4ff', 4), .06, x + .22, y, z, 12); });
    vent(f.front, 0, -.45, .8, .35, 4); eye(f.front, 0, .25, .17, '#d9a8ff'); for (const s of pm) { cyl(h, copper, .24, .22, -.5, 1.08, s * .55, 'z', 26); cyl(h, steel, .28, .04, -.5, 1.08, s * .55 - .13, 'z', 26); cyl(h, steel, .28, .04, -.5, 1.08, s * .55 + .13, 'z', 26); for (const q of pm) box(h, gun, .12, .34, .04, -.5, .98, s * .55 + q * .19, .01); hose(h, copper, .018, [[-.5, 1.31, s * .55], [.1, 1.2, s * .68], [.6, 1.02, s * .88], [1.15, 1.24, s * 1.25], [1.75, .95, s * .95], [2.08, .56, s * .6]]); }
    fleetTail(f, '#c07bff', [[0, .12, .5]]); fleetBelly(f, body);
  },
  splitter(p) {
    const g = group(p, 0, FY, 0), body = paint('#a8683a');
    const w = group(g); w.rotation.y = Math.PI / 2; // halves sit side by side, each a craft with its own engine
    for (const s of pm) { const h = group(w, s * .55, 0, 0); box(h, body, .86, 2, 2, 0, 0, 0, .07); for (const n of ['left', 'right']) { const f = face(h, n, 1); plate(f, body, 0, .35, .66, .95, .07, 4); vent(f, 0, -.55, .5, .5, 5); } const t = face(h, 'top', 1); plate(t, body, 0, 0, .62, 1.5, .07, 4); hatch(t, body, 0, 0, .42, .6); box(h, dark, .06, 1.7, 1.7, -s * .43, 0, 0); for (let i = 0; i < 16; i++) box(h, gun, .1, .16 + rnd() * .2, .16 + rnd() * .2, -s * .47, (rnd() - .5) * 1.4, (rnd() - .5) * 1.4, .02); const o = face(h, s > 0 ? 'front' : 'back', .43); hatch(o, body, .35, .2, .6, .8); vent(o, -.45, .2, .5, .8, 7); plate(o, body, 0, -.6, 1.5, .4, .07, 6); }
    box(w, lit('#ff9a3c', 2.6), .05, 1.5, 1.5, 0, 0, 0, .01).castShadow = false; cyl(w, steel, .22, .4, 0, 0, 0);
    for (const n of ['top', 'left', 'right', 'bottom']) { const f = face(w, n, 1.02); for (const y of [-.72, -.24, .24, .72]) { box(f, steel, .5, .2, .12, 0, y, .05, .03); for (const s of pm) cyl(f, gun, .07, .24, s * .19, y, .08, 'y', 12); box(f, lit('#ffc46b', 2.4), .1, .07, .03, 0, y, .115, .005); } }
    const b = face(g, 'back', 1.05), fr = face(g, 'front', 1.07); for (const s of pm) { engine(b, s * .6, .3, .29, '#ff8a3c'); slit(fr, '#ffcf8a', s * .6, .42, .46, .1); lamp(fr, '#fff0c8', s * .6, .1, .08); }
  },
  carrier(p) {
    const { f, h } = hull(p, '#a08a5a', { y: FY, greeble: 0 }), body = paint('#b59c66', { chips: 110 });
    for (const n of ['left', 'right', 'top']) for (let i = 0; i < 13; i++) B(f[n], body, .075, 1.56, .1, -.78 + i * .13, 0, .04, .03);
    for (const x of [-.45, .45]) { for (const n of ['left', 'right', 'top']) B(f[n], dark, .13, 1.9, .05, x, 0, .115, .01); for (const n of ['left', 'right']) { B(f[n], steel, .24, .3, .1, x, .1, .15, .03); torus(f[n], steel, .08, .02, x, -.12, .18, 'z'); } }
    for (const s of pm) { plate(f.front, body, s * .42, 0, .8, 1.62, .07, 4); for (const q of [.2, .55]) { cyl(f.front, steel, .028, 1.7, s * q, 0, .13, 'y', 10); for (const y of [-.6, 0, .6]) box(f.front, gun, .12, .08, .1, s * q, y, .1, .015); } box(f.front, brass, .16, .05, .06, s * .3, -.12, .15, .01); }
    B(f.front, lit('#ffd070', 2), .34, .2, .04, 0, .62, .09, .01); fleetTail(f, '#ff9a4a', [[-.42, .1, .3], [.42, .1, .3]]); fleetBelly(f, body); eye(f.top, .62, 0, .1); for (const s of pm) plate(f.back, body, s * .42, .62, .7, .4, .06, 3); lamp(f.top, '#ffb03c', .75, .75, .07); lamp(f.top, '#ffb03c', .75, -.75, .07);
  },
  hardened(p) {
    const g = group(p, 0, FY, 0), frame = paint('#2c6670', { metal: .5, rough: .7 }), tile = new T.MeshStandardMaterial({ color: 0x3fb7c6, metalness: .85, roughness: .16 }), tile2 = new T.MeshStandardMaterial({ color: 0x1f7f8d, metalness: .9, roughness: .24 });
    box(g, frame, 1.78, 1.78, 1.78); for (const a of pm) for (const b of pm) { box(g, frame, 2, .14, .14, 0, a * .93, b * .93); box(g, frame, .14, 2, .14, a * .93, 0, b * .93); box(g, frame, .14, .14, 2, a * .93, b * .93, 0); }
    const pyr = new T.ConeGeometry(.29, .2, 4); pyr.rotateY(Math.PI / 4); pyr.rotateX(Math.PI / 2); const cut = pyr.toNonIndexed(); cut.computeVertexNormals();
    for (const n of ['top', 'left', 'right', 'front', 'bottom']) { const f = face(g, n, .9); for (let i = 0; i < 16; i++) { K.mesh(cut, (i + (i >> 2)) % 2 ? tile : tile2, f, -.63 + (i % 4) * .42, -.63 + (i >> 2) * .42, .09); } bolts(f, rim(1.72, 1.72, 5), .03, .06); }
    ball(g, lit('#c8fbff', 3), .12, 1.1, 0, 0, 16); torus(g, steel, .2, .035, 1.02, 0, 0, 'x'); const b = face(g, 'back', .9); plate(b, frame, 0, 0, 1.6, 1.6, .06, 6); vent(b, 0, .58, 1, .28, 4); vent(b, 0, -.58, 1, .28, 4); engine(b, -.42, 0, .34, '#5fe0ee'); engine(b, .42, 0, .34, '#5fe0ee');
  },
  head(p) {
    const { f, h, body } = hull(p, '#9b7a34', { y: FY + .1 }), gold = paint('#c79b3e', { rough: .7, metal: .55 });
    h.scale.setScalar(1.15);
    plate(f.top, gold, -.1, 0, 1.5, 1.5, .1, 7); const t = group(f.top, -.15, 0, .1); B(t, body, 1, .95, .3, 0, 0, .15, .05); B(t, gold, .72, .7, .3, .05, 0, .42, .05); B(t, body, .44, .46, .22, 0, 0, .66, .04);
    for (let i = 0; i < 5; i++) B(t, lit('#bff4ff', 2.6), .03, .08, .12, .415, -.24 + i * .12, .44, .005); for (const s of pm) for (let i = 0; i < 4; i++) B(t, lit('#ffd89a', 1.8), .07, .02, .07, -.18 + i * .14, s * .355, .44, .004);
    cyl(t, steel, .025, .7, -.1, .1, 1.1, 'z', 8); for (const k of [.9, 1.15, 1.35]) B(t, steel, .03, .4 - k * .2, .03, -.1, .1, k, .005); const dish = group(t, -.12, -.16, .86); dish.rotation.y = .7; K.mesh(new T.SphereGeometry(.2, 28, 12, 0, TAU, 0, 1.1), clear('#d9dfe3', 1), dish).rotation.x = -Math.PI / 2;
    for (const n of ['left', 'right']) { plate(f[n], gold, -.15, .42, 1.3, .7, .1, 6); const q = group(f[n], n === 'left' ? -.1 : .1, .42, .1); if (n === 'left') q.rotation.z = Math.PI; orbless(q); vent(f[n], -.4, -.42, .7, .55, 6); hatch(f[n], body, .42, -.42, .5, .6); for (let i = 0; i < 6; i++) B(f[n], lit('#ffd89a', 1.8), .08, .06, .03, -.7 + i * .12, .85, .02, .004); }
    function orbless(q) { box(q, gun, .5, .4, .2, 0, 0, .1, .05); box(q, body, .34, .3, .22, 0, 0, .28, .05); for (const s of pm) { cyl(q, gun, .05, .9, .55, s * .08, .3, 'x', 16); cyl(q, dark, .07, .16, 1, s * .08, .3, 'x', 16); bore(q, .035, 1.0, 1.083, s * .08, .3); } }
    plate(f.front, gold, 0, -.35, 1.45, .7, .12, 7); slit(f.front, '#bff4ff', 0, .32, 1.2, .16); for (const x of [-.4, 0, .4]) lamp(f.front, '#ff6b4d', x, -.35, .09); plate(f.front, body, 0, .68, 1.2, .25, .08, 5);
    for (const x of [-.55, 0, .55]) engine(f.back, x, -.2, .26, '#ffb04a'); vent(f.back, 0, .5, 1.3, .45, 5); fleetBelly(f, gold);
  },
};

/* ---------- the landing force: cubes that crawl ---------- */
const GY = 1.22;
const crawler = (p, col, o = {}) => { const q = hull(p, col, { y: GY }); if (!o.wheels) for (const s of pm) { track(p, s * 1.12, .36, 2.16, .74); box(p, q.body, 2, .06, .42, 0, .86, s * 1.12, .02); for (const x of [-.8, 0, .8]) box(p, gun, .06, .16, .4, x, .78, s * 1.12, .01); } return q; };
const rear = (f, body, pipes = 1) => { vent(f.back, 0, .3, 1.1, .5, 6); for (const s of pm) { if (pipes) { const g = group(f.back, s * .62, -.25, .06); g.rotation.y = -Math.PI / 2; pipe(g, gun, .1, .3, .1); bore(g, .072, -.02, .24); } lamp(f.back, '#ff3a2c', s * .7, .72, .05); } hatch(f.back, body, 0, -.35, .6, .5); };
const force = {
  surge(p) {
    const { f, h, body } = crawler(p, '#7d8a92'); plate(f.top, body, -.1, 0, 1.5, 1.45, .08, 6);
    const t = group(h, .05, 1.08, 0); box(t, paint('#9aa7af'), .95, .34, .85, 0, .12, 0, .07); box(t, paint('#9aa7af'), .5, .2, .55, -.1, .36, 0, .05); cyl(t, gun, .085, 1.15, .95, .14, 0); cyl(t, dark, .13, .24, 1.45, .14, 0); bore(t, .065, 1.4, 1.574, .14); box(t, dark, .2, .3, .34, .5, .14, 0, .04); box(t, lit('#ff5a3c', 2.6), .03, .06, .3, .49, .3, 0, .005); hatch(face(t, 'top', .46), body, -.1, 0, .32, .34); spine(t, .22, 1.15, -.34, .3, 2);
    vent(f.top, -.66, 0, .28, 1, 4); plate(f.front, body, 0, .3, 1.45, .7, .1, 6); plate(f.front, body, 0, -.45, 1.3, .5, .08, 5); lamp(f.front, '#fff0c8', -.55, .3, .1); lamp(f.front, '#fff0c8', .55, .3, .1); slit(f.front, '#ffb27a', 0, .3, .5, .07); for (const n of ['left', 'right']) { plate(f[n], body, 0, .3, 1.5, .7, .07, 6); const k = group(f[n], -.38, .32, .07); box(k, body, .62, .42, .24, 0, 0, .12, .04); box(k, gun, .64, .05, .26, 0, .08, .12, .01); for (const s of pm) box(k, steel, .07, .12, .03, s * .18, .06, .255, .008); grab(f[n], .4, .3); } rear(f, body);
  },
  spark(p) {
    const { f, h, body } = crawler(p, '#b8942c', { wheels: 1 }); for (const x of [-.68, .68]) { cyl(p, gun, .09, 2.3, x, .42, 0, 'z', 16); box(p, gun, .3, .3, .34, x, .42, 0, .05); } for (const x of [-.68, .68]) for (const s of pm) { wheel(p, x, .42, s * 1.14, .44, .34); box(p, body, .98, .08, .42, x, .95, s * 1.12, .02); for (const k of [-.12, .12]) cyl(p, steel, .035, .5, x + k, .72, s * .98, 'y', 10); }
    const c = group(h, .28, .98, 0); box(c, body, 1.1, .3, 1.35, 0, .1, 0, .08); B(c, glass('#0c222b'), .06, .3, 1.1, .5, .12, 0, .01).rotation.z = .35; for (const s of pm) box(c, glass('#0c222b'), .7, .16, .02, 0, .14, s * .675, .005); plate(f.top, body, -.62, 0, .56, 1.4, .08, 4); vent(f.top, -.62, 0, .34, .9, 4);
    B(f.front, hazardM(), 1.7, .2, .06, 0, -.72, .03, .01); for (const x of [-.62, .62]) lamp(f.front, '#fff3c4', x, -.2, .13); vent(f.front, 0, -.2, .7, .5, 6); plate(f.front, body, 0, .45, 1.4, .55, .07, 6); for (const n of ['left', 'right']) { hatch(f[n], body, .1, .3, .7, .85); vent(f[n], -.62, .35, .3, .55, 5); } spine(p, GY + 1, GY + 2.1, -.8, -.75); spine(p, GY + 1, GY + 1.8, -.8, .75, 2); rear(f, body); hose(p, gun, .05, [[1, .7, -.8], [1.25, .7, -.75], [1.25, .7, .75], [1, .7, .8]]);
  },
  swarm(p) {
    const { f, h, body } = hull(p, '#b5622e', { y: 1.5 }); for (const s of pm) [-.75, 0, .75].forEach((x, i) => { const d = (i - 1) * .55; arm(p, [[x, 1.1, s * .95], [x + d * .6, 1.75, s * 1.55], [x + d, 0.08, s * 2.05]], .09, gun, (a, b, c) => { cyl(p, dark, .13, .1, a, .05, c, 'y', 14); }); });
    plate(f.top, body, 0, 0, 1.45, 1.45, .1, 6); vent(f.top, -.3, 0, .5, .8, 7); hatch(f.top, body, .4, 0, .42, .7); for (const s of pm) { eye(f.front, s * .42, .25, .2, '#ffcf8a'); } eye(f.front, 0, .62, .09, '#ff6b4d'); for (const s of pm) arm(h, [[.95, -.45, s * .35], [1.35, -.55, s * .45], [1.6, -.62, s * .12]], .07, steel); plate(f.front, body, 0, -.3, 1.3, .3, .08, 5); for (const n of ['left', 'right']) { plate(f[n], body, 0, .45, 1.4, .5, .07, 5); } rear(f, body);
  },
  load(p) {
    const { f, h } = crawler(p, '#69757f'), body = paint('#7f8c97'); box(h, body, 1.36, .3, 2.06, -.36, 1.02, 0, .06); for (let i = 0; i < 5; i++) { box(h, gun, .1, .36, 2.12, -.94 + i * .29, 1.02, 0, .02); for (const n of ['left', 'right']) B(f[n], gun, .1, 1.05, .14, -.94 + i * .29, .3, .05, .02); } const lid = face(h, 'top', 1.18); for (const y of [-.5, .5]) hatch(lid, body, -.36, y, .9, .7);
    const c = group(h, .7, 1.02, 0); box(c, body, .56, .42, 1.7, 0, .1, 0, .08); box(c, glass('#10202a'), .03, .2, 1.4, .285, .15, 0, .01); for (let i = 0; i < 4; i++) box(c, gun, .04, .24, .05, .29, .15, -.52 + i * .35, .005); lamp(f.front, '#ffe0a8', -.6, .35, .12); lamp(f.front, '#ffe0a8', .6, .35, .12); vent(f.front, 0, .3, .7, .7, 8); box(h, gun, .2, .3, 2.05, 1.05, -.62, 0, .05); for (const s of pm) { torus(h, steel, .1, .03, 1.18, -.6, s * .6, 'z'); cyl(h, gun, .1, .9, .36, 1.32, s * .92, 'y', 16); const e = group(h, .36, 1.32, s * .92); e.rotation.z = Math.PI / 2; bore(e, .07, .3, .453); hose(h, gun, .07, [[.36, .9, s * .92], [.36, .6, s * 1.02], [.5, .3, s * 1.02], [.5, .1, s * .9]]); plate(f.front, body, s * .62, -.22, .5, .5, .07, 4); } rear(f, body, 0);
  },
  shell(p) {
    const { f, h, body } = crawler(p, '#3f6690'), slab = paint('#7ba6d6', { chips: 150 });
    const s = group(h, 1.12, .1, 0); for (const z of pm) { const g = group(s, 0, 0, z * .62); g.rotation.y = z * -.32; const m = box(g, slab, .24, 2.3, 1.28, 0, 0, 0, .07); const q = face(g, 'front', .12); bolts(q, rim(1.05, 2.05, 5, 8), .045, 0); plate(q, slab, 0, .55, .85, .8, .08, 4); plate(q, slab, 0, -.5, .85, .95, .08, 4); for (let i = 0; i < 6; i++) { const r = .04 + rnd() * .05, c = cyl(q, dark, r, .03, (rnd() - .5) * .8, (rnd() - .5) * 1.8, .09, 'z', 10); } }
    box(s, gun, .16, 2.2, .3, .12, 0, 0, .04); box(s, dark, .1, .3, .5, .2, .35, 0, .03); box(s, lit('#a8dcff', 2.4), .02, .06, .34, .26, .35, 0, .004); for (const z of pm) for (const y of [-.4, .5]) cyl(h, steel, .06, .5, .95, y, z * .5, 'x', 14);
    plate(f.top, body, -.04, 0, 1.5, 1.5, .1, 6); vent(f.top, -.45, 0, .6, 1, 8); for (const n of ['left', 'right']) { plate(f[n], slab, -.2, .3, 1.3, .8, .14, 6); } rear(f, body);
  },
  phase(p) {
    const g = group(p, 0, 1.4, 0), sh = new T.MeshPhysicalMaterial({ color: 0x5b3f86, metalness: .75, roughness: .18, clearcoat: 1, clearcoatRoughness: .1 }), sh2 = new T.MeshPhysicalMaterial({ color: 0xa884d8, metalness: .75, roughness: .2, clearcoat: 1, clearcoatRoughness: .1 });
    box(g, sh, 1.9, 1.9, 1.9, 0, 0, 0, .05); const pyr = new T.ConeGeometry(1.24, .34, 4); pyr.rotateY(Math.PI / 4); pyr.rotateX(Math.PI / 2); const c = pyr.toNonIndexed(); c.computeVertexNormals(); for (const n of ['top', 'left', 'right', 'front', 'back']) { const f = face(g, n, .94); K.mesh(c, n === 'top' || n === 'front' ? sh2 : sh, f, 0, 0, .15); ball(f, lit('#e8d4ff', 3.5), .1, 0, 0, .32, 14); bolts(f, rim(1.7, 1.7, 3), .03, .02); }
    for (const [k, a] of [[1, .2], [2, .1]]) { const m = box(g, clear('#c9a0ec', a), 1.9, 1.9, 1.9, -.55 * k, 0, 0, .05); m.castShadow = false; const e = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.92, 1.92, 1.92)), new T.LineBasicMaterial({ color: 0xc9a0ec, transparent: true, opacity: .5 / k })); e.position.x = -.55 * k; g.add(e); }
    for (const a of pm) for (const b of pm) { torus(g, gun, .3, .07, a * .62, -1.08, b * .62); const d = cyl(g, lit('#b98cff', 2.6), .22, .03, a * .62, -1.1, b * .62, 'y'); d.castShadow = false; }
  },
  patch(p) {
    const { f, h, body } = crawler(p, '#3f7f69'), white = paint('#e4ebe6', { chips: 40 }); for (const n of ['left', 'right']) { plate(f[n], body, 0, .3, 1.5, 1, .07, 6); B(f[n], white, .7, .22, .05, 0, .3, .09, .015); B(f[n], white, .22, .7, .05, 0, .3, .09, .015); }
    plate(f.top, body, .2, 0, 1.1, 1.5, .08, 5); B(f.top, white, .7, .22, .05, .25, .3, .1, .015); B(f.top, white, .22, .7, .05, .25, .3, .1, .015); const c = group(h, -.5, 1, -.45); cyl(c, gun, .3, .2, 0, .06, 0, 'y', 28); cyl(c, body, .22, .24, 0, .26, 0, 'y', 28); arm(c, [[0, .4, 0], [.35, 1.35, .05], [1.5, 1.55, .25], [1.95, .85, .35]], .1, white, (x, y, z) => { hose(c, K.rubber(), .024, [[.05, .5, .12], [.32, 1.2, .2], [.42, 1.52, .16], [1, 1.62, .27], [1.5, 1.72, .33], [1.86, 1.2, .4], [x, y, z + .06]]); cyl(c, brass, .06, .3, x, y - .12, z, 'y', 14); ball(c, lit('#a8ffe0', 4), .07, x, y - .3, z, 12); }); for (const z of [.25, .6]) { const q = group(h, -.42, 1.17, z); for (const x of [-.22, .16]) box(q, gun, .06, .1, .36, x, -.1, 0, .01); for (const x of [-.22, .16]) torus(q, steel, .155, .014, x, 0, 0, 'x'); hose(h, z < .4 ? copper : K.rubber(), .025, [[.06, 1.17, z], [.2, 1.24, z - .1], [.05, 1.22, -.12], [-.3, 1.3, -.4]]); turn(q, z < .4 ? paint('#d07a2c') : paint('#3f6fae'), [[-.4, 0], [-.4, .1], [-.34, .15], [.3, .15], [.38, .09], [.42, .04], [.48, .04], [.48, 0]]); }
    slit(f.front, '#c9ffec', 0, .45, .95, .16); plate(f.front, body, 0, -.2, 1.4, .6, .08, 6); lamp(f.front, '#fff0c8', -.5, -.2, .1); lamp(f.front, '#fff0c8', .5, -.2, .1); rear(f, body);
  },
  tank(p) {
    const { f, h, body } = crawler(p, '#8a4a60'), pod = paint('#d07a38'); box(h, body, 2.06, .24, 2.06, 0, 1.02, 0, .06); const t = face(h, 'top', 1.14); for (const x of [-.62, -.02]) for (const y of [-.5, .5]) { B(t, dark, .54, .84, .06, x, y, .02, .02); const g = group(t, x, y, .02); B(g, pod, .4, .4, .3, 0, 0, .1, .04); B(g, dark, .1, .24, .03, .06, 0, .26, .006); for (const s of pm) { B(g, lit('#ffd89a', 2), .04, .06, .02, .07, s * .07, .275, .003); hose(g, steel, .018, [[0, s * .2, .15], [.03, s * .32, .24], [.08, s * .38, .1]]); } for (const s of pm) { const d = B(t, body, .54, .4, .05, x, y + s * .56, .16, .015); d.rotation.x = s * 1.05; } }
    const c = group(h, .74, 1.22, 0); box(c, body, .46, .4, 1.5, 0, .1, 0, .08); box(c, glass('#1a0f14'), .03, .18, 1.2, .235, .14, 0, .008); lamp(face(c, 'front', .23), '#ff6b4d', -.62, -.04, .06); lamp(face(c, 'front', .23), '#ff6b4d', .62, -.04, .06);
    B(f.front, body, 1.3, 1.1, .1, 0, -.1, .06, .03); B(f.front, hazardM(), 1.3, .14, .03, 0, -.56, .12, .005); for (const s of pm) { cyl(h, steel, .05, 1, 1.08, 0, s * .76, 'y', 12); lamp(f.front, '#fff0c8', s * .8, .62, .08); } for (const n of ['left', 'right']) { for (const x of [-.55, 0, .55]) hatch(f[n], body, x, .32, .42, .75); B(f[n], hazardM(), 1.8, .1, .04, 0, .84, .02, .005); } rear(f, body);
  },
};

/* A reactive brick: a box of explosive that throws one hit back, then is gone. */
const brick = (f, mat, x, y, w, h) => { B(f, gun, w + .05, h + .05, .05, x, y, .04, .01); B(f, mat, w, h, .2, x, y, .15, .035); B(f, dark, w * .5, .05, .02, x, y + h * .22, .255, .004); bolts(f, rim(w - .1, h - .1, 2, 2).map(([a, b]) => [a + x, b + y]), .03, .25); };
Object.assign(force, {
  brick(p) {
    const { f, h, body } = crawler(p, '#6f6149'), b = paint('#cdb38b', { chips: 90 });
    for (const x of [-.52, .3]) for (const y of [-.46, .46]) brick(f.top, b, x, y, .72, .8);
    for (const x of [-.46, .46]) brick(f.front, b, x, .22, .8, .7); for (const n of ['left', 'right']) { brick(f[n], b, n === 'left' ? -.2 : .2, .32, 1.1, .7); }
    slit(f.front, '#ffd9a0', 0, .76, .9, .08); plate(f.front, body, 0, -.5, 1.4, .5, .08, 6); for (const s of pm) lamp(f.front, '#fff0c8', s * .5, -.5, .1); vent(f.top, .8, 0, .16, 1.1, 5); rear(f, body); hatch(f.back, body, 0, .72, .5, .2);
  },
  jam(p) {
    const { f, h, body } = crawler(p, '#575093'), m = group(h, .1, 1, 0); plate(f.top, body, 0, 0, 1.5, 1.5, .08, 6);
    cyl(m, gun, .3, .22, 0, .12, 0, 'y', 28); cyl(m, steel, .1, 1.1, 0, .7, 0, 'y', 18); cyl(m, dark, .16, .16, 0, 1.2, 0, 'y', 18); for (const z of pm) hose(m, steel, .03, [[0, .95, 0], [-.3, .5, z * .4], [-.55, .06, z * .6]]);
    // two comb aerials on one crossbar: a boom each, with shorter rods toward the front
    cyl(m, steel, .05, 1.3, 0, 1.25, 0, 'z', 14); for (const z of pm) { cyl(m, steel, .045, 1.9, .3, 1.25, z * .6, 'x', 12); [[-.6, .62], [-.2, .54], [.2, .46], [.6, .38], [1, .3]].forEach(([x, l]) => cyl(m, steel, .028, l * 2, .3 + x * .9, 1.25, z * .6, 'y', 8)); ball(m, lit('#b8afff', 3.4), .07, 1.28, 1.25, z * .6, 14); box(m, dark, .16, .16, .14, .1, 1.25, z * .6, .02); hose(m, copper, .03, [[.1, 1.2, z * .6], [-.1, .9, z * .45], [-.35, .4, z * .3], [-.55, .12, z * .3]]); }
    box(h, paint('#6f68b8'), .5, .34, 1.1, -.62, 1.18, 0, .05); vent(face(h, 'top', 1.35), -.62, 0, .34, .8, 6);
    for (const n of ['left', 'right']) { hatch(f[n], body, -.4, .3, .7, .8); vent(f[n], .45, .3, .6, .7, 7); } slit(f.front, '#c9c2ff', 0, .48, .9, .1); plate(f.front, body, 0, -.2, 1.4, .7, .08, 6); for (const s of pm) lamp(f.front, '#fff0c8', s * .5, -.2, .1); rear(f, body);
  },
  dash(p) {
    const { f, h, body } = crawler(p, '#a8544b', { wheels: 1 }), pale = paint('#d98a80'); for (const x of [-.7, .7]) { cyl(p, gun, .09, 2.4, x, .46, 0, 'z', 16); box(p, gun, .3, .34, .34, x, .46, 0, .05); for (const s of pm) { wheel(p, x, .48, s * 1.18, .5, .4); for (const k of [-.12, .12]) cyl(p, steel, .035, .5, x + k, .78, s * 1, 'y', 10); } }
    B(h, pale, 1.1, .1, 1.7, .5, 1.06, 0, .03).rotation.z = -.12; const c = group(h, .1, 1.05, 0); box(c, body, .8, .3, 1, 0, .12, 0, .08); B(c, glass('#0c222b'), .05, .28, .84, .4, .14, 0, .01).rotation.z = .5;
    // the boosters: a fuel tank over each, piped down to a bell at the back
    for (const s of pm) { engine(f.back, s * .48, .34, .4, '#ff9a4a'); cyl(h, steel, .2, 1, -.55, 1.18, s * .62, 'x', 24); for (const x of [-.85, -.25]) torus(h, gun, .21, .03, x, 1.18, s * .62, 'x'); ball(h, steel, .2, -.05, 1.18, s * .62, 20); hose(h, copper, .035, [[-1, 1.18, s * .62], [-1.2, 1.1, s * .62], [-1.18, .8, s * .55], [-1, .62, s * .5]]); }
    for (const s of pm) lamp(f.back, '#ff3a2c', s * .7, -.45, .06); vent(f.back, 0, -.4, .8, .3, 4); for (const n of ['left', 'right']) { plate(f[n], pale, 0, .35, 1.5, .5, .07, 6); hatch(f[n], body, .1, -.2, .6, .45); }
    plate(f.front, pale, 0, .5, 1.4, .5, .07, 6); vent(f.front, 0, -.1, .9, .4, 6); for (const s of pm) lamp(f.front, '#fff3c4', s * .66, -.1, .13); B(f.front, hazardM(), 1.7, .18, .06, 0, -.7, .03, .01);
  },
  siege(p) {
    const { f, h, body } = crawler(p, '#7a4636'), hard = metal('#8f999f', .4); plate(f.top, body, 0, 0, 1.7, 1.7, .1, 8);
    // the ram: one solid beam on a cradle, driven by two hydraulic cylinders
    const r = group(h, 0, 1.42, 0); for (const x of [-.6, .35]) { box(r, gun, .22, .5, .9, x, -.18, 0, .04); box(r, gun, .24, .16, .8, x, .32, 0, .04); } box(r, hard, 3, .44, .5, .55, .06, 0, .06); for (const x of [-.8, .1, .9]) box(r, body, .1, .48, .54, x, .06, 0, .02);
    for (const s of pm) { cyl(r, gun, .13, 1.2, -.35, .02, s * .58, 'x', 22); cyl(r, steel, .07, 1.5, .9, .02, s * .58, 'x', 18); hose(r, K.rubber(), .04, [[-.9, .06, s * .58], [-1.05, .1, s * .5], [-1.08, -.2, s * .4], [-.9, -.36, s * .35]]); }
    const n = group(r, 2.05, .04, 0); box(n, gun, .26, .9, 1.5, -.05, 0, 0, .05); box(n, hard, .24, .78, 1.38, .16, 0, 0, .06); const q = face(n, 'front', .28); for (const y of [-.2, .2]) for (const x of [-.5, -.17, .17, .5]) { const k = K.mesh(new T.ConeGeometry(.12, .24, 4), hard, q, x, y, .1); k.rotation.x = Math.PI / 2; }
    B(f.front, hazardM(), 1.8, .2, .06, 0, .74, .03, .01); slit(f.front, '#ffb27a', 0, .4, .8, .1); plate(f.front, body, 0, -.35, 1.5, .8, .12, 8); for (const s of pm) lamp(f.front, '#ff6b4d', s * .7, .4, .09);
    for (const m of ['left', 'right']) { plate(f[m], body, 0, .3, 1.6, .85, .14, 8); vent(f[m], 0, .3, .8, .45, 6); } rear(f, body);
  },
});

/* ---------- the battery: guns on a ball ----------
   Ammunition is sized from the bore it is fired from, never by eye. */
const BY = { cannon: 2.05, auto: 2.05, rail: 2.5, mortar: 2.05, ion: 2.05 }, EL = { cannon: .5, auto: .56, rail: .32, mortar: .95, ion: .62 };
const BORE = { cannon: .13, auto: .085, mortar: .48 };
const spade = (p, z) => { arm(p, [[-.2, 1.1, z * .5], [-3.3, .22, z * 1.4]], .13, paint('#6b7379')); const g = group(p, -3.4, .2, z * 1.42); box(g, gun, .12, .6, .7, -.05, .02, 0, .02); box(g, steel, .5, .1, .3, .15, .15, 0); };
/* A railgun slug: a solid block as wide as the gap between the rails. */
const slug = (p, x, y, z) => { const g = group(p, x, y, z); box(g, metal('#aeb8c0', .35), .4, .27, .3, 0, 0, 0, .04); box(g, copper, .1, .285, .32, -.1, 0, 0, .01); return g; };
/* A finned mortar bomb for a tube of bore b, standing on its tail. */
const bomb = (p, b, x, z) => { const g = group(p, x, 0, z); g.rotation.z = Math.PI / 2; turn(g, paint('#8a3526'), [[0, 0], [0, .22 * b], [.7 * b, .24 * b], [1.1 * b, .94 * b], [2.4 * b, .94 * b], [3.2 * b, .5 * b], [3.4 * b, .16 * b]]); turn(g, brass, [[3.35 * b, .17 * b], [3.6 * b, .15 * b], [3.65 * b, 0]]); turn(g, copper, [[1.5 * b, .96 * b], [1.65 * b, .96 * b]]); for (let k = 0; k < 4; k++) { const m = box(g, steel, .7 * b, 1.75 * b, .035, .36 * b, 0, 0, .004); m.rotation.x = k * Math.PI / 4; } return g; };
/* Each barrel is a whole weapon: tube, breech and its own feed. A side barrel
   is the same weapon built smaller, so its rounds shrink with it. `out` is the
   side its own magazine hangs on; 0 is the main gun, which is fed by the mount. */
const barrels = {
  cannon(b, out) { const tube = paint('#c4932e', { metal: .55, rough: .7 }); turn(b, tube, [[-1.4, .3], [.6, .33], [1.2, .3], [1.25, .25], [3.9, .19], [3.9, .13]]); box(b, gun, .7, .74, .7, -1.45, 0, 0, .08);
    pipe(b, steel, .24, .2, -1.88); const d = group(b, -1.9, -.05, .42); box(d, steel, .16, .42, .4, 0, 0, .06, .05); cyl(d, gun, .06, .5, 0, 0, -.16, 'y', 14); box(d, gun, .06, .08, .3, -.1, .08, .16, .01);   // the breech block, swung open
    box(b, gun, 1, .06, .34, -2.42, -.21, 0, .02); for (const s of pm) box(b, gun, 1, .12, .04, -2.42, -.15, s * .16, .01); arm(b, [[-1.7, -.36, 0], [-2.6, -.24, 0]], .05, steel); const k = out ? subs.cannon[1] / subs.cannon[0] : 1; round(b, BORE.cannon, '#8a8f92', -2.04 - .8 * k, 0, 0).scale.x = k;
    for (const s of pm) { cyl(b, steel, .085, 2.2, .75, -.36, s * .15); cyl(b, gun, .115, 1.1, .2, -.36, s * .15); } box(b, gun, .14, .3, .5, 1.5, -.3, 0, .03); cyl(b, gun, .3, .12, 1.35, 0, 0); const m = group(b, 4.1); turn(m, gun, [[-.25, .2], [-.2, .3], [-.05, .32], [-.05, .2], [.05, .2], [.05, .33], [.2, .33], [.2, .2], [.3, .2], [.3, .32], [.42, .3], [.42, .14], [-.2, .13]]); bore(b, BORE.cannon, 2.6, 4.5); },
  auto(b, out) { box(b, paint('#5f7a34'), 1.5, .72, .62, -.95, 0, 0, .07); vent(face(group(b, -.95, 0, 0), 'back', .75), 0, 0, .4, .46, 4); turn(b, gun, [[-.25, .28], [.2, .28], [.3, .22], [.55, .22]]); pipe(b, gun, .24, 1.7, 1.35); for (let i = 0; i < 5; i++) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + i % 2 * .39, m = cyl(b, dark, .055, .03, .72 + i * .3, Math.cos(a) * .235, Math.sin(a) * .235); m.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(0, Math.cos(a), Math.sin(a))); } turn(b, steel, [[1.3, .125], [3.2, .115], [3.2, .085]]); turn(b, dark, [[3.1, .12], [3.15, .16], [3.5, .23], [3.5, .17], [3.2, .1]]); bore(b, BORE.auto, 2.1, 3.21); box(b, steel, .3, .1, .1, -.6, .42, 0);
    if (out) { const d = group(b, -.75, -.02, out * .62); cyl(d, paint('#4e5b34'), .52, .42, 0, 0, 0, 'x', 32); for (const x of [-.22, .22]) torus(d, gun, .5, .03, x, 0, 0, 'x'); cyl(d, steel, .1, .5, 0, 0, 0, 'x', 14); box(d, gun, .36, .3, .3, 0, 0, -out * .42, .03); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, m = box(d, gun, .44, .05, .36, 0, Math.cos(a) * .3, Math.sin(a) * .3, .01); m.rotation.x = -a + Math.PI / 2; } } },
  rail(b, out) { const r = paint('#7d95aa', { metal: .6, rough: .7 }); for (const s of pm) { box(b, r, 4, .2, .42, 2.1, s * .3, 0, .04); box(b, copper, 3.9, .06, .2, 2.1, s * .175, 0, .01); for (const q of pm) box(b, lit('#7cc7ff', 2.4), 3.9, .025, .025, 2.1, s * .15, q * .12, .004).castShadow = false; } for (let i = 0; i < 7; i++) { const x = .55 + i * .55; for (const s of pm) { box(b, gun, .16, .9, .1, x, 0, s * .27, .025); box(b, gun, .16, .12, .62, x, s * .44, 0, .025); } }
    box(b, gun, 1.95, .8, .7, -1.2, 0, 0, .08); box(b, gun, .6, .66, .5, .05, 0, 0, .06); for (let i = 0; i < 5; i++) torus(b, copper, .5, .06, -1.5 + i * .16, 0, 0, 'x'); box(b, gun, .1, .66, .56, -2.2, 0, 0, .03);
    const m = group(b, -1.86, .4, 0); for (const x of pm) for (const z of pm) box(m, steel, .06, 1.0, .06, x * .24, .5, z * .19, .01); for (let i = 0; i < 3; i++) slug(m, 0, .17 + i * .3, 0); box(m, gun, .56, .08, .46, 0, 1.0, 0, .02); hose(m, steel, .02, [[-.12, 1.04, 0], [-.12, 1.12, 0], [.12, 1.12, 0], [.12, 1.04, 0]]); },
  mortar(b, out) { const t = paint('#96402f'); turn(b, t, [[-.95, 0], [-.95, .5], [-.8, .62], [1.7, .62], [1.7, .7], [1.95, .7], [1.95, .5]]); bore(b, BORE.mortar + .02, -.5, 1.95); for (const x of [-.6, .35, 1.35]) { cyl(b, gun, .68, .16, x, 0, 0); box(b, gun, .16, .16, .3, x, .72, 0, .02); } for (const s of pm) { cyl(b, steel, .08, 1.7, .5, -.7, s * .24); cyl(b, gun, .11, .8, .1, -.7, s * .24); } },
  ion(b, out) { cyl(b, metal('#6f6786', .45), .2, 3, 1.5); if (out) { turn(b, gun, [[-.5, 0], [-.5, .3], [-.4, .4], [.5, .4], [.6, .3], [.6, .2]]); torus(b, copper, .4, .05, -.1, 0, 0, 'x'); torus(b, copper, .4, .05, .2, 0, 0, 'x'); cyl(b, brass, .14, .16, -.55, 0, 0); } for (let i = 0; i < 8; i++) { const R = .62 - i * .036; cyl(b, metal('#7b5ab0', .35), R, .09, .75 + i * .26, 0, 0); torus(b, copper, R * .72, .05, .88 + i * .26, 0, 0, 'x'); } for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; hose(b, steel, .035, [[2.7, Math.cos(a) * .3, Math.sin(a) * .3], [3.05, Math.cos(a) * .52, Math.sin(a) * .52], [3.45, Math.cos(a) * .5, Math.sin(a) * .5], [3.7, Math.cos(a) * .3, Math.sin(a) * .3]]); } ball(b, lit('#c9a0ff', 3.2), .32, 3.3, 0, 0, 30).castShadow = false; ball(b, clear('#d9c4ff', .25), .42, 3.3, 0, 0, 30).castShadow = false; },
};
/* Side barrels: length scale, thickness scale, distance out, and the height of
   the yoke that joins them to the main tube. */
const subs = { cannon: [.72, .56, 1.45, .42], auto: [.74, .6, 1.42, .36], rail: [.72, .5, 1.5, .58], mortar: [.7, .46, 1.62, .78], ion: [.7, .6, 1.62, .66] };
const inRow = (n, f) => { for (let i = 0; i < n; i++) f(i); };
const mounts = {
  cannon(p, n) { const Y = BY.cannon; for (const s of pm) { wheel(p, .35, .72, s * 1.95, .72, .3); spade(p, s); box(p, paint('#6b7379'), .8, 1.5, .16, 0, 1.45, s * 1.06, .04); bolts(face(group(p, 0, 1.45, 0), s > 0 ? 'right' : 'left', 1.14), rim(.6, 1.3, 3, 5), .035); } cyl(p, gun, .12, 3.9, .35, .72, 0, 'z'); const h = group(p, -.25, Y + .98, .5); box(h, gun, .3, .34, .22, 0, .05, 0); cyl(h, dark, .1, .5, .12, .16, 0); cyl(h, lit('#9fe6ff', 1.5), .07, .02, .38, .16, 0);
    // ready rounds: a tray for the main gun, a smaller one for each side barrel
    const rack = (b, x, z, k) => { box(p, paint('#4e5b34'), b * 3.2 * k + .1, .12, b * 3.4, x, .06, z, .02); inRow(k, i => round(p, b, '#8a8f92', x + (i - (k - 1) / 2) * b * 3.1, .12, z, 1)); }; rack(BORE.cannon, -1.75, 2.15, 4); const b = BORE.cannon * subs.cannon[1]; if (n > 1) rack(b, -2.75, 2.25, 4); if (n > 2) rack(b, -1.75, -2.15, 4); },
  auto(p) { const Y = BY.auto; cyl(p, gun, 1.55, .16, 0, .08, 0, 'y', 48); const f = face(group(p, 0, .16, 0), 'top', 0); ring(16, 1.4, (x, y) => bolts(f, [[x, y]], .055)); const c = group(p); c.rotation.z = Math.PI / 2; turn(c, paint('#6b7379'), [[.16, 1.05], [.4, .9], [1, .72], [1.25, .8], [1.25, 0]]); for (const s of pm) box(p, paint('#5f7a34'), .75, 1.5, .16, 0, 1.65, s * 1.08, .05);
    // the main belt: up out of the box and into the side of the receiver
    const o = paint('#4e5b34'), q = group(p, -1.7, .58, 1.02); box(q, o, .8, .72, .8, 0, 0, 0, .05); hatch(face(q, 'back', .4), o, 0, 0, .6, .5); box(p, gun, .9, .14, .3, -1.2, .3, .8, .02); box(p, gun, .3, .1, .5, -1.7, .97, .98, .02);
    const P = new T.CatmullRomCurve3([[-1.7, .98, .98], [-1.66, 1.34, .92], [-1.5, 1.55, .72], [-1.32, 1.5, .5], [-1.2, 1.4, .34]].map(a => new T.Vector3(...a))), B0 = BORE.auto; for (let i = 0; i < 7; i++) { const t = P.getPointAt(i / 6), d = P.getTangentAt(i / 6), g = group(p, t.x, t.y, t.z), r = round(g, B0, '#b87333', -.26); r.scale.setScalar(1); const l = box(g, gun, .09, .025, .2, -.12, B0 * 1.3, 0, .005); g.quaternion.setFromAxisAngle(new T.Vector3(0, 0, 1), EL.auto * i / 6); }
    const u = group(p, 0, Y, 0); u.rotation.z = EL.auto; box(u, gun, .62, .34, .14, -1.1, -.02, .36, .03);   // feed port
    B(p, hazardM(), .05, .3, 1.2, 1.02, .42, 0, .005); },
  rail(p, n) { const Y = BY.rail, c = paint('#5c6f80'), s = new T.Shape([[-2, 0], [2, 0], [1.55, 1.25], [-1.55, 1.25]].map(a => new T.Vector2(...a))), g = new T.ExtrudeGeometry(s, { depth: 2.7, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 1 }); g.translate(0, 0, -1.35); g.computeVertexNormals(); K.mesh(g, c, p, 0, .1, 0); box(p, gun, 4.7, .16, 3.2, 0, .08, 0, .04);
    for (const q of pm) for (let i = 0; i < 4; i++) { const f = face(group(p, -1.15 + i * .77, .72, 0), q > 0 ? 'right' : 'left', 1.42); B(f, dark, .52, .66, .06, 0, 0, .02, .02); cyl(f, gun, .17, .5, 0, 0, .12, 'y', 24); B(f, lit('#8fd4ff', 2.6), .08, .34, .03, 0, 0, .3, .005); bolts(f, rim(.44, .58, 2, 3), .03, .05); }
    for (const q of pm) { box(p, c, 1, 1.5, .2, 0, 2.0, q * 1.08, .05); hose(p, K.rubber(), .08, [[-1.35, 1.3, q * .85], [-1.62, 1.75, q * .95], [-1.45, 2.15, q * .75], [-1.12, 2.12, q * .45]]); torus(p, gun, .11, .03, -1.35, 1.36, q * .85); }
    const crate = (x, z, k) => { const g = group(p, x, 0, z); g.scale.setScalar(k); box(g, paint('#4d5b66'), 1.5, .16, .62, 0, .08, 0, .02); for (const e of pm) box(g, paint('#4d5b66'), .06, .4, .62, e * .74, .2, 0, .01); inRow(3, i => slug(g, -.46 + i * .46, .31, 0)); inRow(2, i => slug(g, -.23 + i * .46, .6, 0)); }; crate(-1.1, 2.15, 1); if (n > 1) crate(.25, 2.15, .6); if (n > 2) crate(-1.1, -2.15, .6); },
  mortar(p, n) { const Y = BY.mortar; cyl(p, gun, 1.9, .2, 0, .1, 0, 'y', 48); const f = face(group(p, 0, .2, 0), 'top', 0); ring(20, 1.72, (x, y) => bolts(f, [[x, y]], .06)); torus(p, steel, 1.3, .05, 0, .22, 0); for (const s of pm) { arm(p, [[.1, Y, s * 1.08], [1.35, .28, s * 1.2]], .13, paint('#6b7379')); arm(p, [[-.1, Y, s * 1.08], [-1.35, .28, s * 1.2]], .13, paint('#6b7379')); torus(p, gun, .3, .035, -.75, 1.12, s * 1.46, 'z'); for (const a of [0, 1]) { const m = box(p, gun, .56, .035, .035, -.75, 1.12, s * 1.46, .005); m.rotation.z = a * Math.PI / 2; } cyl(p, steel, .05, .4, -.75, 1.12, s * 1.3, 'z', 12); hose(p, steel, .035, [[-.75, 1.12, s * 1.2], [-.6, 1.5, s * 1.0], [-.45, 1.75, s * .85]]); }
    // loaded from the muzzle, so the bombs stand ready in front
    bomb(p, BORE.mortar, 2.75, -.6); bomb(p, BORE.mortar, 2.75, .55); const b = BORE.mortar * subs.mortar[1]; if (n > 1) inRow(3, i => bomb(p, b, 1.5 + i * .52, 2.35)); if (n > 2) inRow(3, i => bomb(p, b, 1.5 + i * .52, -2.35)); },
  ion(p, n) { const g = group(p); g.rotation.z = Math.PI / 2; turn(g, paint('#4b4a5c'), [[0, 2.7], [.18, 2.62], [.45, 2.2], [.75, 1.6], [.95, 1.1], [1, .9], [1, 0]], 64); ring(8, 2.12, (x, z, a) => { const q = group(p, x, .5, z); q.rotation.y = -a; box(q, gun, .34, .34, .5, 0, 0, 0, .04); ball(q, lit('#b98cff', 3), .09, .2, .02, 0, 14); }); torus(p, gun, 1.12, .1, 0, 1.02, 0); torus(p, copper, 1.32, .05, 0, .95, 0); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5, c = Math.cos(a), s = Math.sin(a); hose(p, K.rubber(), .09, [[c * 2.6, .15, s * 2.6], [c * 2.1, .95, s * 2.1], [c * 1.4, 1.35, s * 1.4], [c * .68, 1.35, s * .68]]); cyl(p, brass, .13, .12, c * .74, 1.36, s * .74, 'y', 16); } for (const s of pm) box(p, gun, .6, 1.2, .16, 0, 1.55, s * 1.08, .05);
    for (const s of (n > 2 ? pm : n > 1 ? [1] : [])) { const z = s * subs.ion[2], r = .35 - .62 * subs.ion[0], e = [r * Math.cos(EL.ion), BY.ion + r * Math.sin(EL.ion), z]; hose(p, K.rubber(), .075, [[-1.2, .55, z * 1.02], [-1.15, 1.2, z * 1.06], [-.7, 1.7, z * 1.04], e]); cyl(p, brass, .13, .14, -1.2, .58, z * 1.02, 'y', 16); } },
};
const ballCol = { cannon: '#c9952f', auto: '#7fae40', rail: '#4d8fc8', mortar: '#b84a38', ion: '#7d52c4' };
const gunOf = (k) => (p, n = 1) => {
  mounts[k](p, n); orb(p, ballCol[k], 1, 0, BY[k], 0); torus(p, gun, 1.02, .05, 0, BY[k], 0, 'x');
  const a = group(p, 0, BY[k], 0); a.rotation.z = EL[k]; barrels[k](group(a, .15), 0);
  turn(group(a, .88), gun, [[-.1, .62], [.02, .6], [.14, .5], [.14, .3], [-.1, .3]]);
  const [sx, sy, off, hi] = subs[k], side = n > 2 ? [-1, 1] : n > 1 ? [1] : [];
  for (const s of [-1, 1]) cyl(a, steel, .2, .24, 0, 0, s * 1.12, 'z');
  for (const s of side) { const g = group(a, .35, 0, s * off); g.scale.set(sx, sy, sy); barrels[k](g, s); cyl(a, steel, .13, off - 1, 0, 0, s * (off + 1) / 2, 'z'); }   // each rides on the main gun's own pivot
  if (side.length) { const lo = n > 2 ? -off : 0, x = k === 'mortar' ? .95 : k === 'ion' ? 1.3 : 1.5, r = { cannon: .19, auto: .17, rail: .2, mortar: .33, ion: .36 }[k]; for (const y of pm) box(a, steel, .26, .12, off - lo + .5, x, y * hi, (off + lo) / 2, .03); for (const s of side) { box(a, gun, .22, hi * 2, r * 2 + .1, x, 0, s * off, .05); bolts(face(group(a, x, 0, 0), 'top', hi + .06), [[-.05, -s * (off - .12)], [.05, -s * (off + .12)], [0, -s * (off - .5)]], .05); } if (hi < .7) box(a, gun, .2, hi * 2, k === 'rail' ? .72 : .5, x, 0, 0, .05); }
};
const battery = Object.fromEntries(Object.keys(barrels).map(k => [k, gunOf(k)]));

/* ---------- the emplacements: a ball on a bolted pad ---------- */
const PY = 1.18;
/* A fitting on the ball's surface: +z points straight out of it. */
const onBall = (p, r, y, dir) => { const d = new T.Vector3(...dir).normalize(), g = group(p, d.x * r, y + d.y * r, d.z * r); g.lookAt(d.x * r * 2, y + d.y * r * 2, d.z * r * 2); return g; };
const base = (p, R = 1.6, n = 12) => { const g = group(p); g.rotation.z = Math.PI / 2; turn(g, paint('#79847f'), [[0, R + .12], [.14, R + .1], [.24, R], [.24, 1.3], [.34, 1.24], [.34, 0]], 64); const f = face(group(p, 0, .24, 0), 'top', 0); ring(n, R - .14, (x, y) => bolts(f, [[x, y]], .065)); torus(p, dark, 1.12, .07, 0, .38, 0); const c = group(p); c.rotation.z = Math.PI / 2; turn(c, gun, [[.34, 1.02], [.5, .95], [.62, .86], [.62, 0]], 48); };
const port = (p, r, y, dir, R = .16) => { const g = onBall(p, r, y, dir), t = torus(g, gun, R, R * .3, 0, 0, .01, 'z'); cyl(g, dark, R * .95, .06, 0, 0, .01, 'z', 20); return g; };
const towers = {
  node(p) { base(p); orb(p, '#4d95cc', 1, 0, PY, 0); const a = group(p, 0, PY, 0); a.rotation.z = .12; for (const s of pm) { const g = group(a, 0, .05, s * .44); turn(g, gun, [[.6, .2], [1.1, .2], [1.12, .15], [2.4, .12], [2.4, .075]]); cyl(g, steel, .17, .3, 1.35); for (let i = 0; i < 5; i++) torus(g, dark, .135, .02, 1.7 + i * .1, 0, 0, 'x'); turn(g, dark, [[2.35, .12], [2.4, .18], [2.7, .18], [2.7, .08]]); bore(g, .08, 1.7, 2.701); } box(a, gun, .34, .34, 1.2, .95, .05, 0, .05); const h = group(a, .1, 1, 0); box(h, gun, .5, .22, .42, 0, .02, 0); eye(face(h, 'front', .25), 0, .02, .07);
    const o = paint('#56663f'); box(p, o, .7, .7, 1, -1.35, .6, 0, .05); hatch(face(group(p, -1.35, .6, 0), 'top', .35), o, .06, -.12, .5, .6); hatch(face(group(p, -1.35, .6, 0), 'back', .35), o, 0, 0, .7, .45);
    // a segmented chute carries the belt from the locker into the ball
    const P = new T.CatmullRomCurve3([[-1.4, .95, .32], [-1.36, 1.25, .36], [-1.15, 1.45, .38], [-.84, 1.42, .36]].map(v => new T.Vector3(...v))); for (let i = 0; i < 9; i++) { const t = P.getPointAt(i / 8), d = P.getTangentAt(i / 8), m = box(p, i % 2 ? gun : steel, .1, .13, .26, t.x, t.y, t.z, .015); m.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), d); } port(p, 1, PY, [-.84, .24, .36], .17); },
  breaker(p) { base(p, 1.65, 14); const Y = PY + .1, R = 1.12, b = .4; orb(p, '#bf4a36', R, 0, Y, 0); const a = group(p, 0, Y, 0); a.rotation.z = .28; turn(a, paint('#9a4030'), [[.6, .6], [.95, .62], [1, .54], [1.9, .54], [1.9, .66], [2.2, .66], [2.2, b + .02]]); bore(a, b + .02, .95, 2.2); for (const x of [1.15, 1.6]) cyl(a, gun, .6, .1, x); for (const s of pm) { cyl(a, steel, .09, 1.2, 1.25, .1, s * .78); cyl(a, gun, .13, .6, .95, .1, s * .78); box(a, gun, .14, .22, .26, 1.6, .1, s * .68, .03); }
    // the loading hatch faces the ready rack, and is as wide as the shells
    const h = onBall(p, R, Y, [-1, .12, 0]); torus(h, gun, b * 1.3, .07, 0, 0, 0, 'z'); const hole = K.mesh(new T.CircleGeometry(b * 1.27, 36), new T.MeshBasicMaterial({ color: 0x050606 }), h, 0, 0, .012); hole.castShadow = false; const d = group(h, 0, b * 1.45, 0); d.rotation.x = -1.15; cyl(d, paint('#9a4030'), b * 1.25, .09, 0, b * 1.25, 0, 'z', 36); for (const x of pm) cyl(d, steel, .05, .2, x * .2, 0, 0, 'x', 12); grab(group(d, 0, b * 1.3, .05), 0, 0, .3);
    const r = group(p, -2.45, 0, 0); box(r, paint('#79847f'), 1.15, .16, 3.1, 0, .08, 0, .03); for (const z of [-1.02, 0, 1.02]) { torus(r, steel, b * 1.32, .035, 0, .62, z); round(r, b * .55, '#b8b3a8', 0, .16, z, 1).scale.set(1, 1 / .55, 1 / .55); } for (const x of pm) { for (const z of [-1.5, -.51, .51, 1.5]) box(r, steel, .05, .62, .05, x * .52, .42, z, .01); box(r, steel, .05, .05, 3.05, x * .52, .7, 0, .01); }
    for (const s of pm) box(r, steel, .9, .05, .06, .75, .19, s * .28, .01); },
  coil(p) { base(p); orb(p, '#8ab83a', 1, 0, PY, 0); for (const [R, y] of [[1.62, .05], [1.34, .28], [1.34, -.18]]) { torus(p, copper, R, .085, 0, PY + y, 0); for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, m = torus(p, brass, .1, .018, Math.cos(a) * R, PY + y, Math.sin(a) * R, 'z'); m.rotation.y = -a; } }
    // insulators carry the outer ring; a bracket on each holds the inner two
    ring(4, 1.62, (x, z, a) => { const c = x / 1.62, s = z / 1.62; cyl(p, gun, .15, .24, x * .96, .3, z * .96, 'y', 18); cyl(p, gun, .1, .75, x, .72, z, 'y', 18); for (let i = 0; i < 5; i++) cyl(p, metal('#d8d2c0', .3), .19, .07, x, .5 + i * .125, z, 'y', 22); const q = group(p, c * 1.47, PY + .05, s * 1.47); q.rotation.y = -a; box(q, gun, .4, .07, .12, 0, 0, 0, .015); box(q, gun, .07, .62, .12, -.12, 0, 0, .015); });
    cyl(p, gun, .3, .3, 0, PY + 1.05, 0, 'y'); cyl(p, copper, .2, .3, 0, PY + 1.3, 0, 'y'); ball(p, lit('#e8ffb0', 3.4), .2, 0, PY + 1.55, 0, 22); for (const s of pm) { const c = Math.cos(.78), q = Math.sin(.78); hose(p, copper, .04, [[s * c * 1.34, PY + .3, s * q * 1.34], [s * c * 1.2, PY + .95, s * q * 1.2], [s * c * .7, PY + 1.35, s * q * .7], [s * c * .18, PY + 1.3, s * q * .18]]); }
    // it chills what it hits: two coolant flasks, plumbed into the outer ring
    const w = paint('#d5dde0', { chips: 24 }); for (const z of [-.3, .3]) { const f = group(p, -2.25, 0, z); f.rotation.z = Math.PI / 2; turn(f, w, [[0, 0], [0, .2], [.06, .25], [.85, .25], [1, .15], [1.04, .07], [1.1, .07], [1.1, 0]]); cyl(f, lit('#a8ecff', 1.2), .256, .07, .62).castShadow = false; hose(p, steel, .035, [[-2.25, 1.08, z], [-2.22, 1.28, z * .9], [-1.95, 1.34, z * .7], [-1.6, 1.24, z * .8]]); } box(p, gun, .62, .08, 1.24, -2.25, .04, 0, .02); box(p, steel, .56, .05, 1.16, -2.25, .5, 0, .01); },
  sever(p) { base(p); orb(p, '#c2459f', 1, 0, PY, 0); const a = group(p, 0, PY, 0); a.rotation.z = .2; const D = 2.2, U = .78, V = .56, panel = metal('#d48abf', .4), rib = metal('#5b2c4e', .5); panel.side = T.DoubleSide; const d = group(a, 3.2); d.rotation.y = Math.PI; // a true dish: hollow side out, horn at its focus
    K.mesh(new T.SphereGeometry(D, 40, 20, Math.PI - U, U * 2, Math.PI / 2 - V, V * 2), panel, d); for (let i = 0; i < 7; i++) { const t = -U + i * U / 3, m = K.mesh(new T.TorusGeometry(D, i % 6 ? .02 : .05, 8, 24, V * 2), rib, d); m.rotation.set(0, -t, -V, 'YXZ'); } for (const v of [-V, 0, V]) { const m = K.mesh(new T.TorusGeometry(D * Math.cos(v), v ? .05 : .02, 8, 40, U * 2), rib, d, 0, D * Math.sin(v), 0); m.rotation.set(Math.PI / 2, 0, -U); }
    for (const y of pm) for (const z of pm) arm(a, [[.72, y * .3, z * .5], [1.17, y * .6, z * .85]], .05, gun);   // braces behind the dish
    cyl(a, gun, .3, .4, .98); cyl(a, steel, .06, 1.3, 1.6); for (const s of pm) arm(a, [[1.64, 0, s * 1.5], [2.25, 0, s * .1]], .035, gun); ball(a, lit('#ff9ae0', 3.6), .15, 2.4, 0, 0, 20); torus(a, copper, .2, .03, 2.22, 0, 0, 'x');
    const o = paint('#4c2f45'), q = group(p, -1.4, .6, 0); box(q, o, .65, .75, .9, 0, 0, 0, .05); vent(face(q, 'back', .325), -.14, .06, .42, .44, 5); lamp(face(q, 'back', .325), '#ff8adc', .3, .18, .05); lamp(face(q, 'back', .325), '#7dff9a', .3, 0, .05); hose(p, K.rubber(), .07, [[-1.35, .95, .25], [-1.3, 1.3, .3], [-1.1, 1.44, .3], [-.9, 1.4, .28]]); port(p, 1, PY, [-.9, .24, .28], .13); },
};

/* ---------- the big ones ---------- */
const blocks = (p, mat, n, w, d, y, hi, keep = []) => { for (let i = 0; i < n; i++) { const s = .16 + rnd() * .34, x = (rnd() - .5) * w, z = (rnd() - .5) * d, a = rnd() < .7 ? mat : gun, h = .1 + rnd() * hi, q = .8 + rnd() * .5; if (keep.some(([kx, kz]) => x > kx - .5 && x < kx + 1.2 && Math.abs(z - kz) < .5)) continue; box(p, a, s, h, s * q, x, y, z, .02); } };
const big = {
  mothership(p) {
    const g = group(p, 0, 2.6, 0), h1 = paint('#3c5068'), h2 = paint('#52697f'), h3 = paint('#2a3a4d');
    const guns = [[-.9, .7], [.9, -.6], [1.4, .7], [2.9, 0]];
    [[-3, 1.9, 2.4], [-1, 2.1, 2.8], [1.1, 1.9, 2.6], [2.9, 1.5, 2]].forEach(([x, h, d], i) => { box(g, i % 2 ? h2 : h1, 2.02, h, d, x, 0, 0, .1); for (const n of pm) { const f = face(group(g, x, 0, 0), n > 0 ? 'right' : 'left', d / 2); plate(f, i % 2 ? h1 : h2, -.45, h * .15, .85, h * .5, .1, 5); vent(f, .5, h * .15, .7, h * .4, 6); for (let k = 0; k < 9; k++) B(f, lit(k % 4 ? '#ffcf8a' : '#ff6b4d', 2.2), .08, .06, .04, -.85 + k * .21, -h * .32, .01, .004); grime(f, 8, 1.8, .3); } blocks(group(g, x, 0, 0), i % 2 ? h1 : h2, 26, 1.7, d * .8, h / 2 + .05, .3, guns.map(([a, b]) => [a - x, b])); blocks(group(g, x, 0, 0), h3, 12, 1.7, d * .8, -h / 2 - .02, .25); });
    for (const x of [-2, 0, 2.05]) box(g, gun, .22, 1.7, 2.2, x, 0, 0, .04);
    const t = group(g, -2.6, 1.05, 0); box(t, h2, 1.3, .6, 1.3, 0, .2, 0, .06); box(t, h1, .9, .5, .9, .05, .7, 0, .06); box(t, h2, .5, .35, .55, 0, 1.08, 0, .05); for (let i = 0; i < 6; i++) box(t, lit('#bff4ff', 2.4), .02, .09, .1, .51, .72, -.32 + i * .13, .004); spine(t, 1.2, 2.3, -.1, .1, 4); spine(t, 1.2, 1.8, .1, -.15, 2);
    for (const [x, z] of guns) { const q = group(g, x, x > 2 ? .85 : 1.15, z); cyl(q, gun, .3, .12, 0, 0, 0, 'y'); box(q, h2, .5, .26, .42, 0, .18, 0, .05); for (const s of pm) { cyl(q, gun, .045, .8, .55, .2, s * .1, 'x', 12); cyl(q, dark, .06, .12, .95, .2, s * .1, 'x', 12); } }
    const bay = group(g, 1.1, -.95, 0); box(bay, dark, 1.5, .1, 1.8, 0, -.02, 0); const L = box(bay, lit('#ffd9a0', 1.8), 1.2, .04, 1.4, 0, -.08, 0, .01); L.castShadow = false; for (const s of pm) { const d = box(bay, h2, 1.4, .8, .08, 0, -.42, s * .95, .02); d.rotation.x = s * -.3; } box(bay, hazardM(), .06, .08, 1.7, .72, -.1, 0, .005); const c = group(bay, 0, -1.05, 0); c.scale.setScalar(.26); c.position.y = -1.05 - FY * .26; fleet.drone(c);
    const b = face(g, 'back', 4.0); for (const [x, y, r] of [[-.7, 0, .5], [.7, 0, .5], [0, .5, .28], [0, -.5, .28]]) engine(b, x, y, r, '#ff9a4a'); const n = face(g, 'front', 3.9); plate(n, h1, 0, 0, 1.6, 1.1, .16, 7); slit(n, '#bff4ff', 0, .3, 1.1, .1); vent(n, 0, -.2, 1, .4, 5); g.scale.setScalar(.72); g.position.y = 2.5;
  },
  lander(p) {
    const { f, h } = hull(p, '#4a5e70', { y: 2.1, greeble: 0 }), body = paint('#5c7287'); h.scale.setScalar(1.35);
    for (const a of pm) for (const b of pm) { arm(p, [[a * 1.1, 1.5, b * 1.35], [a * 1.75, 1.05, b * 1.95], [a * 1.8, .16, b * 2.0]], .14, body); cyl(p, gun, .42, .12, a * 1.8, .06, b * 2.0, 'y', 28); torus(p, steel, .36, .03, a * 1.8, .13, b * 2.0); }
    plate(f.top, body, 0, 0, 1.5, 1.5, .1, 7); for (const a of pm) for (const b of pm) { torus(f.top, gun, .22, .05, a * .42, b * .42, .14, 'z'); cyl(f.top, dark, .19, .06, a * .42, b * .42, .1, 'z'); } hatch(f.top, body, 0, 0, .3, .3); for (const a of pm) for (const b of pm) engine(f.bottom, a * .45, b * .45, .27, '#ff9a4a'); plate(f.bottom, body, 0, 0, .5, 1.5, .06, 4);
    for (const n of ['left', 'right']) { plate(f[n], body, -.4, .2, .8, 1.2, .1, 5); vent(f[n], -.4, .3, .5, .6, 7); plate(f[n], body, .45, .2, .7, 1.2, .1, 5); hatch(f[n], body, .45, .2, .42, .7); for (const x of [-.75, -.45, .45, .75]) lamp(f[n], '#ff5a3c', x, -.72, .06); } vent(f.back, 0, .3, 1.2, .7, 8); for (const s of pm) engine(f.back, s * .45, -.45, .26, '#ff9a4a');
    B(f.front, dark, 1.15, 1.2, .06, 0, -.25, .02, .02); const L = B(f.front, lit('#ffd9a0', 1.7), .9, 1.0, .02, 0, -.28, .05, .005); L.castShadow = false; B(f.front, hazardM(), 1.35, .15, .1, 0, .45, .05, .01); for (const s of pm) { B(f.front, hazardM(), .12, 1.2, .1, s * .63, -.25, .05, .01); lamp(f.front, '#ff5a3c', s * .78, .6, .08); }
    const r = group(p, 1.32, .92, 0); r.rotation.z = -.42; box(r, body, 2.25, .1, 1.35, 1.1, 0, 0, .03); for (let i = 0; i < 9; i++) box(r, gun, .06, .05, 1.2, .2 + i * .23, .07, 0, .01); for (const s of pm) { box(r, steel, 2.25, .18, .07, 1.1, .07, s * .66, .02); arm(p, [[1.3, 2.1, s * .8], [2.55, .5, s * .74]], .06, steel); } const c = group(p, 3.9, 0, 0); c.scale.setScalar(.34); K.reseed(11); force.surge(c);
  },
  town(p) {
    const g = group(p); g.rotation.z = Math.PI / 2; turn(g, paint('#7c8681'), [[0, 3.1], [.35, 3.05], [.55, 2.85], [.55, 2.55], [.3, 2.5], [.3, 0]], 72); ring(16, 2.95, (x, z, a) => { const q = group(p, x, .3, z); q.rotation.y = -a; box(q, gun, .3, .42, .5, .02, 0, 0, .04); box(q, lit('#ffb060', 2), .03, .12, .28, .17, .05, 0, .005); });
    const walls = ['#8d9a9e', '#a39a8a', '#6d7b85', '#9a8f86', '#7f8c80'].map(c => paint(c, { chips: 20 })); let n = 0; for (let ix = -4; ix <= 4; ix++) for (let iz = -4; iz <= 4; iz++) { const x = ix * .48 + (rnd() - .5) * .1, z = iz * .48 + (rnd() - .5) * .1, d = Math.hypot(x, z); if (d > 2.15 || !ix || !iz || rnd() < .06) continue; const h = (.45 + rnd() * .75) * (1.55 - d * .42), w = .3 + rnd() * .1, q = group(p, x, .3, z); box(q, walls[n++ % 5], w, h, w, 0, h / 2, 0, .015); for (let k = 0; k < 4; k++) { const f = face(group(q, 0, 0, 0), ['front', 'back', 'left', 'right'][k], w / 2); for (let y = .12; y < h - .08; y += .13) for (const u of [-.08, .02, .1]) if (rnd() < .55) { const m = new T.Mesh(win, rnd() < .85 ? lit('#ffd9a0', 1.7) : lit('#bfe8ff', 1.5)); m.position.set(u, y, .003); f.add(m); } } box(q, gun, w * .4, .08, w * .4, 0, h + .03, 0, .01); if (h > 1.1) spine(q, h, h + .4, 0, 0, 1); }
    const road = paint('#3d4448', { chips: 6 }), dash = lit('#ffe2a8', .4); for (const a of [0, 1]) { const r = group(p, 0, .3, 0); r.rotation.y = a * Math.PI / 2; box(r, road, 4.9, .03, .3, 0, .015, 0, .005); for (let i = -9; i <= 9; i++) box(r, dash, .1, .01, .02, i * .24, .035, 0, .002).castShadow = false; }
    const gate = group(p, 2.95, 0, 0); box(gate, paint('#7c8681'), 1.05, 1.0, 1.3, .1, .5, 0, .06); box(gate, dark, .06, .62, .78, .62, .36, 0, .02); for (let i = 0; i < 5; i++) box(gate, metal('#8f9aa0', .5), .03, .1, .72, .655, .12 + i * .12, 0, .01); for (const s of pm) { box(gate, hazardM(), .05, .7, .1, .64, .37, s * .45, .01); lamp(face(gate, 'front', .63), s > 0 ? '#7dff9a' : '#ff5a3c', s * .52, .82, .05); box(gate, gun, .5, .14, .12, .1, 1.05, s * .4, .02); } box(gate, hazardM(), .05, .1, 1, .64, .75, 0, .01); box(gate, road, 1.7, .05, .74, 1.4, .025, 0, .01); for (let i = 0; i < 6; i++) box(gate, dash, .14, .01, .04, .75 + i * .27, .055, 0, .002).castShadow = false;
    const dome = K.mesh(new T.SphereGeometry(2.6, 64, 32, 0, TAU, 0, Math.PI / 2), clear('#bfe4ee', .2), p, 0, .5, 0); dome.castShadow = false; const st = metal('#b9c4c8', .4); for (let i = 0; i < 8; i++) { const m = K.mesh(new T.TorusGeometry(2.62, .03, 8, 48, Math.PI), st, p, 0, .5, 0); m.rotation.y = i / 8 * Math.PI; } for (const a of [.35, .75, 1.1]) torus(p, st, 2.62 * Math.cos(a), .024, 0, .5 + 2.62 * Math.sin(a), 0); ball(p, steel, .14, 0, 3.13, 0); torus(p, st, 2.62, .07, 0, .54, 0);
  },
};
const win = new T.PlaneGeometry(.055, .075);

/* Order and names are the wiki's (wiki/entries.js); this is only what to build,
   under the ids the engines use. `barrels` get a picture for each count. */
const { drone, cannon, ...rest } = { ...fleet, ...battery };
return { build: { std: drone, standard: cannon, ...rest, ...force, ...towers, ...big }, barrels: ['standard', 'auto', 'rail', 'mortar', 'ion'] };
})();
