/* The workshop: materials and parts that every machine is built from.
   +x is forward, +y is up, and an invader's hull is a cube two units across. */
window.Kit = (() => {
const T = THREE, TAU = Math.PI * 2;
let s = 7; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
const reseed = (n) => { s = n; };

/* ---------- surfaces ---------- */
const canvas = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); return c; };
const tex = (c, srgb) => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.encoding = T.sRGBEncoding; return t; };
const wear = canvas(512, (g, n) => {            // shared roughness and bump: grime, scuffs, scratches
  g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 260; i++) { const x = rnd() * n, y = rnd() * n, r = 10 + rnd() * 60, v = rnd() < .5 ? 40 : 200, l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, `rgba(${v},${v},${v},.13)`); l.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 9000; i++) { const v = rnd() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},.10)`; g.fillRect(rnd() * n, rnd() * n, 1, 1); }
  for (let i = 0; i < 90; i++) { const x = rnd() * n, y = rnd() * n, a = rnd() * TAU, l = 8 + rnd() * 50; g.strokeStyle = rnd() < .6 ? 'rgba(40,40,40,.28)' : 'rgba(230,230,230,.25)'; g.lineWidth = .5 + rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
});
const wearT = tex(wear);
/* Paint: the colour, mottled, with streaks running down it and chips worn
   through to primer and bare steel. */
const paintCanvas = (col, chips) => canvas(512, (g, n) => {
  g.fillStyle = col; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 150; i++) { const x = rnd() * n, y = rnd() * n, r = 20 + rnd() * 80, l = g.createRadialGradient(x, y, 0, x, y, r), c = rnd() < .55 ? '0,0,0' : '255,255,255'; l.addColorStop(0, `rgba(${c},.07)`); l.addColorStop(1, `rgba(${c},0)`); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 46; i++) { const x = rnd() * n, y = rnd() * n, l = 30 + rnd() * 130, k = g.createLinearGradient(0, y, 0, y + l); k.addColorStop(0, 'rgba(34,22,12,.24)'); k.addColorStop(1, 'rgba(34,22,12,0)'); g.fillStyle = k; g.fillRect(x, y, 1 + rnd() * 4, l); }
  for (let i = 0; i < chips; i++) { const x = rnd() * n, y = rnd() * n, r = .8 + rnd() * rnd() * 5; for (const [k, c] of [[1.5, '#3a2f28'], [1, '#9aa1a6']]) { g.fillStyle = c; g.beginPath(); for (let j = 0; j < 7; j++) g.lineTo(x + Math.cos(j) * r * k * (.6 + rnd() * .6), y + Math.sin(j) * r * k * (.6 + rnd() * .6)); g.fill(); } }
});
const mats = {};
const M = (key, make) => mats[key] || (mats[key] = make());
const paint = (col, o = {}) => M('p' + col + JSON.stringify(o), () => new T.MeshStandardMaterial({ map: tex(paintCanvas(col, o.chips ?? 70), true), roughnessMap: wearT, bumpMap: wearT, bumpScale: .006, roughness: o.rough ?? .95, metalness: o.metal ?? .25 }));
const metal = (col = '#8d969c', rough = .62) => M('m' + col + rough, () => new T.MeshStandardMaterial({ color: new T.Color(col).convertSRGBToLinear(), roughnessMap: wearT, bumpMap: wearT, bumpScale: .004, roughness: rough, metalness: .95 }));
const rubber = () => M('rub', () => new T.MeshStandardMaterial({ color: 0x0b0c0d, roughness: .92, metalness: 0, bumpMap: wearT, bumpScale: .008 }));
const lit = (col, k = 2.2) => (k = .55 + k * .32, M('l' + col + k, () => new T.MeshStandardMaterial({ color: 0x050505, emissive: new T.Color(col).convertSRGBToLinear(), emissiveIntensity: k, roughness: .4 })));
const glass = (col = '#0c1a20') => M('g' + col, () => new T.MeshStandardMaterial({ color: new T.Color(col).convertSRGBToLinear(), roughness: .08, metalness: .6 }));
const clear = (col, a) => M('c' + col + a, () => new T.MeshStandardMaterial({ color: new T.Color(col).convertSRGBToLinear(), roughness: .05, metalness: .1, transparent: true, opacity: a, side: T.DoubleSide, depthWrite: false }));
const concrete = () => { const c = canvas(512, (g, n) => { g.fillStyle = '#48605e'; g.fillRect(0, 0, n, n); for (let i = 0; i < 200; i++) { const r = 20 + rnd() * 90, l = g.createRadialGradient(r, r, 0, r, r, r), v = rnd() < .5 ? '0,0,0' : '210,235,230'; l.addColorStop(0, `rgba(${v},.05)`); l.addColorStop(1, `rgba(${v},0)`); g.fillStyle = l; const x = rnd() * n - r, y = rnd() * n - r; for (const a of [-n, 0, n]) for (const b of [-n, 0, n]) { g.setTransform(1, 0, 0, 1, x + a, y + b); g.fillRect(0, 0, r * 2, r * 2); } } g.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 16000; i++) { g.fillStyle = rnd() < .5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.06)'; g.fillRect(rnd() * n, rnd() * n, 1.4, 1.4); } g.strokeStyle = 'rgba(8,16,16,.6)'; g.lineWidth = 3; g.strokeRect(0, 0, n, n); }); return tex(c, true); };
const hazardM = () => M('hz', () => new T.MeshStandardMaterial({ roughness: .7, metalness: .1, roughnessMap: wearT, map: tex(canvas(256, (g, n) => { g.fillStyle = '#d9a21f'; g.fillRect(0, 0, n, n); g.fillStyle = '#17150f'; for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 64, n); g.lineTo(i * 64 + 32, n); g.lineTo(i * 64 + 32 + n, 0); g.lineTo(i * 64 + n, 0); g.fill(); } g.globalAlpha = .3; g.drawImage(wear, 0, 0, n, n); }), true) }));
const steel = metal('#98a1a7', .55), dark = M('dk', () => new T.MeshStandardMaterial({ color: new T.Color('#3b4247').convertSRGBToLinear(), roughnessMap: wearT, bumpMap: wearT, bumpScale: .006, roughness: .95, metalness: .3 })), gun = metal('#565e64', .5), copper = metal('#b8703a', .42), brass = metal('#c99a3c', .4);

/* ---------- parts ---------- */
/* Textures run in world units on every flat face, so grime is one size on a
   bolt box and on a hull. */
const boxUV = (g, k = .42) => { if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), o = rnd() * 9; for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i); const [u, v] = b > a && b > c ? [x, z] : a > c ? [z, y] : [x, y]; uv[i * 2] = u * k + o; uv[i * 2 + 1] = v * k + o; } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g; };
const mesh = (geo, mat, p, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
/* A box with chamfered edges: nothing machined has a perfectly sharp one, and
   the chamfer is what catches the light. */
const chamfer = (w, h, d, b) => {
  b = Math.min(b, w * .3, h * .3, d * .3);
  const X = w / 2, Y = h / 2, Z = d / 2, sh = new T.Shape([[-X + b * 2, -Y + b], [X - b * 2, -Y + b], [X - b, -Y + b * 2], [X - b, Y - b * 2], [X - b * 2, Y - b], [-X + b * 2, Y - b], [-X + b, Y - b * 2], [-X + b, -Y + b * 2]].map(([x, y]) => new T.Vector2(x, y)));
  const g = new T.ExtrudeGeometry(sh, { depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -d / 2 + b); return boxUV(g);
};
const B = (p, mat, w, h, d, x = 0, y = 0, z = 0, b = .025) => mesh(chamfer(w, h, d, b), mat, p, x, y, z);
/* Anything round, turned on a lathe along +x from [[x, radius], ...]. */
const turn = (p, mat, prof, seg = 40) => { const pts = []; prof.forEach(([x, r], i) => { pts.push(new T.Vector2(Math.max(r, .0001), x)); }); const g = new T.LatheGeometry(pts, seg); g.rotateZ(-Math.PI / 2); const h = g.toNonIndexed(); const c = boxUV(g.clone()); h.setAttribute('uv', c.attributes.uv); h.computeVertexNormals(); return mesh(smoothRound(h), mat, p); };
/* Smooth round the barrel, hard along it. */
const smoothRound = (g) => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), r = Math.hypot(y, z) || 1, ax = n.getX(i), k = Math.sqrt(Math.max(0, 1 - ax * ax)), s = Math.sign(n.getY(i) * y + n.getZ(i) * z) || 1; if (r > .001) n.setXYZ(i, ax, y / r * k * s, z / r * k * s); } return g; };
const cyl = (p, mat, r, l, x = 0, y = 0, z = 0, axis = 'x', seg = 28) => { const c = Math.min(.03, r * .2, l * .2), m = turn(p, mat, [[-l / 2, 0], [-l / 2, r - c], [-l / 2 + c, r], [l / 2 - c, r], [l / 2, r - c], [l / 2, 0]], seg); if (axis === 'y') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.y = Math.PI / 2; m.position.set(x, y, z); return m; };
const pipe = (p, mat, r, l, x = 0, y = 0, z = 0) => { const q = r * .74, m = turn(p, mat, [[-l / 2, q], [-l / 2, r * .94], [-l / 2 + .03, r], [l / 2 - .03, r], [l / 2, r * .94], [l / 2, q], [-l / 2, q]]); m.position.set(x, y, z); return m; };
const hose = (p, mat, r, pts) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a => new T.Vector3(...a))), pts.length * 9, r, 9), mat, p);
const ball = (p, mat, r, x = 0, y = 0, z = 0, seg = 28) => mesh(new T.SphereGeometry(r, seg, seg * .7 | 0), mat, p, x, y, z);
const torus = (p, mat, R, r, x = 0, y = 0, z = 0, axis = 'y') => { const m = mesh(new T.TorusGeometry(R, r, R < .3 ? 6 : 10, R < .3 ? 18 : 64), mat, p, x, y, z); if (axis === 'y') m.rotation.x = Math.PI / 2; if (axis === 'x') m.rotation.y = Math.PI / 2; return m; };
const boltG = new T.CylinderGeometry(1, 1.08, .8, 6); boltG.rotateX(Math.PI / 2); boltG.translate(0, 0, .3);
/* Hex bolts at [[x, y], ...] on a face whose outward direction is +z. */
const bolts = (p, pts, r = .032, z = 0, mat = steel) => { const m = new T.InstancedMesh(boltG, mat, pts.length), o = new T.Object3D(); pts.forEach(([x, y], i) => { o.position.set(x, y, z); o.scale.setScalar(r); o.rotation.z = rnd() * 3; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = true; p.add(m); return m; };
const rim = (w, h, n, k = n) => { const a = []; for (let i = 0; i < n; i++) { const t = -w / 2 + w * i / (n - 1); a.push([t, h / 2], [t, -h / 2]); } for (let i = 1; i < k - 1; i++) { const t = -h / 2 + h * i / (k - 1); a.push([w / 2, t], [-w / 2, t]); } return a; };
const group = (p, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };
/* A face of a cube: a group whose +z points out of it. */
const FACE = { right: [0, 0], left: [0, Math.PI], front: [0, Math.PI / 2], back: [0, -Math.PI / 2], top: [-Math.PI / 2, 0], bottom: [Math.PI / 2, 0] };
const face = (p, name, half = 1) => { const o = group(p), g = group(o, 0, 0, half); o.rotation.set(FACE[name][0], FACE[name][1], 0); if (name === 'top') { /* +x stays forward */ } return g; };

/* On a face: plates, vents, hatches, lamps. */
/* Fittings sit on top of whatever plate they are bolted to. */
const up = (f, x, y) => { let z = 0; for (const p of f.userData.pl || []) if (Math.abs(x - p[0]) < p[2] / 2 && Math.abs(y - p[1]) < p[3] / 2) z = Math.max(z, p[4]); return z ? group(f, 0, 0, z) : f; };
const plate = (f, mat, x, y, w, h, t = .06, n = 0) => { (f.userData.pl ||= []).push([x, y, w, h, t]); const m = B(f, mat, w, h, t, x, y, t / 2, .018); if (n) bolts(f, rim(w - .13, h - .13, n).map(([a, b]) => [a + x, b + y]), .026, t); return m; };
const vent = (f, x, y, w, h, n = 6) => { f = up(f, x, y); B(f, dark, w, h, .05, x, y, .01, .015); for (let i = 0; i < n; i++) { const m = B(f, gun, w - .08, h / n * .62, .025, x, y - h / 2 + h * (i + .5) / n, .05, .006); m.rotation.x = -.6; } const e = .035; for (const [a, b, c, d] of [[0, h / 2, w + e, e], [0, -h / 2, w + e, e], [w / 2, 0, e, h], [-w / 2, 0, e, h]]) B(f, steel, c, d, .08, x + a, y + b, .03, .008); };
const hatch = (f, mat, x, y, w, h) => { f = up(f, x, y); B(f, dark, w + .06, h + .06, .03, x, y, .012, .01); B(f, mat, w, h, .07, x, y, .04, .022); for (const k of [-.3, .3]) cyl(f, steel, .028, .14, x - w / 2, y + k * h, .07, 'y', 10); hose(f, steel, .017, [[x + w * .3, y - .1, .07], [x + w * .3, y - .1, .13], [x + w * .3, y + .1, .13], [x + w * .3, y + .1, .07]]); bolts(f, rim(w - .1, h - .1, 3, 3).map(([a, b]) => [a + x, b + y]), .018, .075); };
const lamp = (f, col, x, y, r = .06) => { f = up(f, x, y); const c = group(f, x, y, 0); c.rotation.y = -Math.PI / 2; pipe(c, dark, r * 1.35, .1, .04); ball(f, lit(col), r, x, y, .06, 14); };
const slit = (f, col, x, y, w, h) => { f = up(f, x, y); B(f, dark, w + .1, h + .1, .08, x, y, .03, .02); B(f, lit(col, 1.9), w, h, .03, x, y, .062, .006); };
const grab = (f, x, y, l = .3) => hose(up(f, x, y), steel, .016, [[x - l / 2, y, 0], [x - l / 2, y, .07], [x + l / 2, y, .07], [x + l / 2, y, 0]]);
const grime = (f, n, w, h, mat = gun) => { for (let i = 0; i < n; i++) B(f, rnd() < .5 ? mat : dark, .05 + rnd() * .2, .04 + rnd() * .16, .03 + rnd() * .08, (rnd() - .5) * w, (rnd() - .5) * h, .02, .008); };
/* An engine bell on a back face, throat lit. */
const engine = (f, x, y, r, col) => { const c = group(f, x, y, 0); c.rotation.y = -Math.PI / 2; turn(c, gun, [[0, r * .8], [.06, r * .92], [.1, r * .7], [.2, r * .78], [.36, r], [.4, r], [.4, r * .9], [.2, r * .62], [.1, r * .5]]); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, m = B(c, dark, .3, .02, .05, .22, Math.cos(a) * r * .9, Math.sin(a) * r * .9, .004); m.rotation.x = a + Math.PI / 2; } const d = mesh(new T.CircleGeometry(r * .6, 28), lit(col, 3.4), c, .13); d.rotation.y = Math.PI / 2; torus(c, copper, r * .66, .018, .27, 0, 0, 'x'); };

/* The invader's hull: a true cube, built as a frame with plates let into it. */
const hull = (p, col, o = {}) => {
  const body = paint(col), h = group(p, 0, o.y ?? 0, 0);
  B(h, dark, 1.86, 1.86, 1.86);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { B(h, body, 2, .2, .2, 0, a * .9, b * .9, .05); B(h, body, .2, 2, .2, a * .9, 0, b * .9, .05); B(h, body, .2, .2, 2, a * .9, b * .9, 0, .05); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) B(h, steel, .27, .27, .27, a * .885, b * .885, c * .885, .05);
  const f = {}; for (const n of Object.keys(FACE)) { f[n] = face(h, n, .93); /* pipework and boxes show wherever a plate leaves the frame open */ if (o.greeble !== 0) { const in_ = group(f[n], 0, 0, -.045); grime(in_, 12, 1.35, 1.35); for (const q of [-1, 1]) { const y = q * (.5 + rnd() * .25), x = (rnd() - .5) * .8; hose(f[n], rnd() < .5 ? copper : gun, .024, [[-.78, y, .01], [x, y, .018], [x + .1, y - q * .16, .018], [.78, y - q * .16, .01]]); } } }
  return { h, f, body };
};

/* The inside of a barrel, open at x1 and dark at the bottom. */
const bore = (p, r, x0, x1, y = 0, z = 0) => { const g = group(p, 0, y, z), c = new T.CylinderGeometry(r, r, x1 - x0, 30, 1, true); c.rotateZ(Math.PI / 2); mesh(c, M('bore', () => new T.MeshStandardMaterial({ color: 0x15181a, roughness: .5, metalness: .4, side: T.BackSide })), g, (x0 + x1) / 2).castShadow = false; const e = mesh(new T.CircleGeometry(r, 30), M('hole', () => new T.MeshBasicMaterial({ color: 0x030404 })), g, x0); e.rotation.y = Math.PI / 2; e.castShadow = false; };
/* A round for a barrel of bore b: the shot fills the bore, the case is a shade
   wider and stays in the chamber. Lies along +x. */
const round = (p, b, col, x = 0, y = 0, z = 0, stand = 0) => { const g = group(p, x, y, z); if (stand) g.rotation.z = Math.PI / 2; turn(g, brass, [[0, 0], [0, 1.25 * b], [.25 * b, 1.25 * b], [.25 * b, 1.12 * b], [3.1 * b, 1.12 * b], [3.3 * b, b]], 24); turn(g, paint(col), [[3.3 * b, .97 * b], [4.3 * b, .97 * b], [5.4 * b, .62 * b], [6.1 * b, .16 * b], [6.15 * b, 0]], 24); turn(g, copper, [[3.5 * b, .99 * b], [3.7 * b, .99 * b]], 24); return g; };
/* The defender's ball: panel seams, rivets and a parting line in the surface. */
const orbT = {};
const orb = (p, col, r = 1, x = 0, y = 0, z = 0) => {
  const key = col;
  if (!orbT[key]) {
    const W = 1024, H = 512, lines = (g, c, w) => { g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * W / 8 + 2, H * .13); g.lineTo(i * W / 8 + 2, H * .87); g.stroke(); } for (const v of [.13, .36, .5, .64, .87]) { g.beginPath(); g.moveTo(0, H * v); g.lineTo(W, H * v); g.stroke(); } };
    const dots = (g, c, q) => { g.fillStyle = c; for (const v of [.15, .34, .38, .48, .52, .62, .66, .85]) for (let i = 0; i < 64; i++) { g.beginPath(); g.ellipse((i + .5) * W / 64, H * v, q / Math.sin(v * Math.PI), q, 0, 0, TAU); g.fill(); } };
    const mk = (f) => { const c = document.createElement('canvas'); c.width = W; c.height = H; f(c.getContext('2d')); return tex(c); };
    const map = mk(g => { const c = paintCanvas(col, 40); g.drawImage(c, 0, 0); g.drawImage(c, 512, 0); lines(g, 'rgba(0,0,0,.25)', 9); lines(g, '#0d0f11', 3.5); dots(g, 'rgba(225,232,236,.8)', 2.1); }); map.encoding = T.sRGBEncoding;
    const bump = mk(g => { g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); g.globalAlpha = .25; g.drawImage(wear, 0, 0); g.drawImage(wear, 512, 0); g.globalAlpha = 1; lines(g, '#000', 4); dots(g, '#fff', 2.4); });
    orbT[key] = new T.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: .025, roughness: .42, metalness: .45 });
  }
  return mesh(new T.SphereGeometry(r, 72, 48), orbT[key], p, x, y, z);
};

/* A track unit: sprocket, idler, road wheels and every link. */
const track = (p, z, w = .34, len = 1.9, hgt = .62) => {
  const g = group(p, 0, 0, z), r = hgt / 2, L = len / 2 - r;
  B(g, dark, len - .5, hgt * .42, w * .5, 0, r, 0);
  for (const x of [-L, L]) { cyl(g, gun, r * .8, w * .92, x, r, 0, 'z', 18); cyl(g, steel, r * .3, w * 1.06, x, r, 0, 'z', 12); }
  for (let i = 0; i < 4; i++) { const x = -L * .62 + i * L * 1.24 / 3; cyl(g, rubber(), r * .62, w * .86, x, r * .68, 0, 'z', 24); cyl(g, gun, r * .42, w * .92, x, r * .68, 0, 'z', 18); cyl(g, steel, r * .14, w * 1.02, x, r * .68, 0, 'z', 8); }
  const per = 4 * L + TAU * r, n = Math.round(per / .115), link = chamfer(.1, .05, w, .012), pad = chamfer(.035, .045, w * .94, .008), a = new T.InstancedMesh(link, metal('#4a4f53', .75), n), b = new T.InstancedMesh(pad, dark, n), o = new T.Object3D();
  for (let i = 0; i < n; i++) { let d = i * per / n, x, y, t; if (d < 2 * L) { x = -L + d; y = 2 * r; t = 0; } else if ((d -= 2 * L) < Math.PI * r) { t = -d / r; x = L + Math.sin(-t) * r; y = r + Math.cos(t) * r; } else if ((d -= Math.PI * r) < 2 * L) { x = L - d; y = 0; t = Math.PI; } else { d -= 2 * L; t = Math.PI - d / r; x = -L - Math.sin(d / r) * r; y = r - Math.cos(d / r) * r; } o.position.set(x, y, 0); o.rotation.set(0, 0, t); o.updateMatrix(); a.setMatrixAt(i, o.matrix); o.translateY(.04); o.updateMatrix(); b.setMatrixAt(i, o.matrix); }
  a.castShadow = b.castShadow = a.receiveShadow = true; g.add(a, b); return g;
};
const wheel = (p, x, y, z, r = .36, w = .26) => { const g = group(p, x, y, z); cyl(g, rubber(), r, w, 0, 0, 0, 'z', 30); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, m = B(g, rubber(), .06, .05, w * 1.02, Math.cos(a) * r, Math.sin(a) * r, 0, .01); m.rotation.z = a + Math.PI / 2; } cyl(g, steel, r * .56, w * 1.06, 0, 0, 0, 'z', 24); cyl(g, dark, r * .2, w * 1.2, 0, 0, 0, 'z', 12); for (const q of [-1, 1]) bolts(g, Array.from({ length: 6 }, (_, i) => [Math.cos(i) * r * .38, Math.sin(i) * r * .38]), .022, q * w * .53); return g; };
return { T, TAU, rnd, reseed, paint, metal, rubber, concrete, lit, glass, clear, hazardM, steel, dark, gun, copper, brass, mesh, chamfer, B, turn, cyl, pipe, hose, ball, torus, bolts, rim, group, face, plate, vent, hatch, lamp, slit, grab, grime, engine, bore, round, up, hull, orb, track, wheel };
})();
