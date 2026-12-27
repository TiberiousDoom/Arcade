/* Choke Point's art: the landing force, your emplacements, and the five places
   they fight over. Pure drawing: no DOM, no engine, no timers. The shell caches
   what never changes and blits it; docs/art/choke-point-bench.html draws the
   same functions for review.

   **Invaders are cubes and defenders are spheres**, always. Everything else on
   them is equipment. Every machine is drawn in its own space, one unit = half
   the hull or the ball's radius, so one drawing serves any size.

   Scenery uses no squares: a square means an invader. Painters use `seeded`,
   never Math.random, because without a second canvas they run every frame. */
import { seeded } from '../../shared/backdrop.js';

const TAU = Math.PI * 2, H = Math.PI / 2;
const mix = (a, b, t) => { const p = (h, i) => parseInt(h.slice(i, i + 2), 16); return '#' + [1, 3, 5].map(i => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join(''); };
const lg = (g, x0, y0, x1, y1, ...c) => { const l = g.createLinearGradient(x0, y0, x1, y1); c.forEach((k, i) => l.addColorStop(i / (c.length - 1), k)); return l; };
const box = (g, x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
const poly = (g, p, f) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = f; g.fill(); };
const seam = (g, p, c = 'rgba(4,8,12,.75)', w = .05) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
const disc = (g, x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = f; g.fill(); };
const ring = (g, x, y, r, c, w) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
const glow = (g, x, y, r, c, a = 1) => { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= a; const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, c); l.addColorStop(.35, c + '55'); l.addColorStop(1, c + '00'); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };
/* A raised plate: light on its upper left, shadow on its lower right. */
const plate = (g, x, y, w, h, c, b = .06) => {
  box(g, x + b * .8, y + b, w, h, 'rgba(3,6,10,.55)');
  box(g, x, y, w, h, lg(g, x, y, x + w, y + h, mix(c, '#ffffff', .24), c, mix(c, '#05080c', .32)));
  box(g, x, y, w, b * .7, 'rgba(255,255,255,.32)'); box(g, x, y, b * .7, h, 'rgba(255,255,255,.16)');
};
const bolts = (g, pts, r = .045) => pts.forEach(([x, y]) => { disc(g, x + .02, y + .02, r, 'rgba(0,0,0,.6)'); disc(g, x, y, r * .8, '#b9c6cf'); });
const vent = (g, x, y, w, h, n) => { box(g, x, y, w, h, '#070b10'); for (let i = 0; i < n; i++) box(g, x + .03, y + h * (i + .3) / n, w - .06, h / n * .38, '#4d5c69'); };
const lamp = (g, x, y, s, c) => { box(g, x - s, y - s, s * 2, s * 2, c); box(g, x - s * .45, y - s * .45, s * .9, s * .9, '#fff'); glow(g, x, y, s * 5, c, .7); };
const hazard = (g, x, y, w, h, n) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); box(g, x, y, w, h, '#e9b43a'); for (let i = -1; i < n + 1; i++) poly(g, [[x + w * i / n, y + h], [x + w * (i + .5) / n, y + h], [x + w * (i + .5) / n + h, y], [x + w * i / n + h, y]], '#15120c'); g.restore(); };

/* ---------- cubes ---------- */
/* Sides hang down-right in screen space so the light never turns with the
   craft; only the deck turns. `a` is a quarter turn for the deck. */
function hull(g, x, y, s, a, col, tone, deck, o = {}) {
  const d = o.deep ?? .5;
  g.save(); g.translate(x, y); g.scale(s / 2, s / 2);
  const w = d * .62;
  poly(g, [[1, -1], [1 + w, -1 + d], [1 + w, 1 + d], [1, 1]], lg(g, 1, 0, 1 + w, 0, mix(tone, '#05080c', .45), mix(tone, '#05080c', .72)));
  poly(g, [[-1, 1], [1, 1], [1 + w, 1 + d], [-1 + w, 1 + d]], lg(g, 0, 1, 0, 1 + d, mix(tone, '#05080c', .55), '#05080c'));
  for (const k of [-.5, 0, .5]) seam(g, [[k, 1], [k + w, 1 + d]], 'rgba(0,0,0,.6)', .05);
  seam(g, [[1 + w * .5, -1 + d * .5], [1 + w * .5, 1 + d * .5]], 'rgba(0,0,0,.6)', .05);
  seam(g, [[-1 + w * .5, 1 + d * .5], [1 + w * .5, 1 + d * .5]], col + 'aa', .06);
  box(g, -1, -1, 2, 2, lg(g, -1, -1, 1, 1, mix(tone, '#ffffff', .2), tone, mix(tone, '#05080c', .4)));
  g.save(); g.rotate(a || 0); deck(g); g.restore();
  g.strokeStyle = col; g.lineWidth = o.rim ?? .07; g.strokeRect(-1, -1, 2, 2);
  g.restore();
}
const treads = (g) => [-1, .68].forEach(y => { box(g, -1.08, y - .06, 2.16, .44, '#0b0f12'); for (let i = 0; i < 10; i++) box(g, -1.05 + i * .215, y - .04, .13, .4, i % 2 ? '#3b444b' : '#535f67'); });

const walk = {
  surge: ['#f2f4ee', '#59646b', g => { treads(g); plate(g, -.8, -.56, 1.6, 1.12, '#87949c'); plate(g, -.3, -.34, .74, .68, '#b4bfc6'); box(g, .3, -.07, .82, .14, '#1a2025'); box(g, .96, -.12, .2, .24, '#59646b'); box(g, .14, -.2, .12, .4, '#ff6b4d'); vent(g, -.7, -.3, .3, .6, 4); }],
  spark: ['#ffd34d', '#5f501e', g => { [[-.66, -1], [.4, -1], [-.66, .72], [.4, .72]].forEach(([x, y]) => { box(g, x - .04, y - .1, .42, .4, '#0b0d0e'); box(g, x + .04, y - .02, .26, .24, '#4d565c'); }); plate(g, -.84, -.54, 1.7, 1.08, '#a98b2c'); poly(g, [[.1, -.42], [.72, -.3], [.72, .3], [.1, .42]], '#12262e'); poly(g, [[.2, -.3], [.62, -.21], [.62, 0], [.2, 0]], '#8fe8ff'); hazard(g, -.78, -.14, .7, .28, 3); seam(g, [[-.7, -.4], [-1.15, -.75]], '#d9dfe3', .05); lamp(g, .8, -.42, .06, '#fff0b0'); lamp(g, .8, .42, .06, '#fff0b0'); }],
  swarm: ['#ff9a55', '#6b3a1c', g => { [-.7, 0, .7].forEach(x => { seam(g, [[x, -.9], [x + .2, -1.4]], '#a9b3bc', .15); seam(g, [[x, .9], [x + .2, 1.4]], '#a9b3bc', .15); }); plate(g, -.66, -.66, 1.32, 1.32, '#b0602e', .1); box(g, .2, -.42, .34, .84, '#1a0d06'); box(g, .28, -.3, .18, .22, '#ffe3b0'); box(g, .28, .08, .18, .22, '#ffe3b0'); }],
  load: ['#a9b6c2', '#4a555f', g => { treads(g); plate(g, -.92, -.6, 1.2, 1.2, '#6d7a86', .08); [-.66, -.28, .1].forEach(x => box(g, x, -.6, .07, 1.2, '#222a31')); plate(g, .4, -.52, .5, 1.04, '#8b99a5'); box(g, .64, -.38, .16, .76, '#0f1d24'); box(g, .68, -.32, .07, .64, '#ffd08a'); bolts(g, [[-.8, -.46], [-.8, .46], [.2, -.46], [.2, .46]], .06); box(g, -.5, -.18, .5, .36, '#38424b'); }],
  shell: ['#7fb2ee', '#2b4666', g => { treads(g); plate(g, -.86, -.6, 1, 1.2, '#46719f'); poly(g, [[.14, -.92], [.62, -1.02], [1.12, -.7], [1.12, .7], [.62, 1.02], [.14, .92]], '#1a2c42'); poly(g, [[.2, -.84], [.6, -.92], [.98, -.62], [.98, 0], [.2, 0]], '#9cc6f5'); poly(g, [[.2, 0], [.98, 0], [.98, .62], [.6, .92], [.2, .84]], '#5b8cc4'); bolts(g, [[.36, -.62], [.36, -.2], [.36, .2], [.36, .62], [.8, -.42], [.8, .42]], .06); box(g, .5, -.08, .4, .16, '#0c1722'); vent(g, -.72, -.32, .5, .64, 5); }],
  phase: ['#c9a0ec', '#3f2f55', g => { g.save(); g.globalAlpha *= .35; g.strokeStyle = '#c9a0ec'; g.lineWidth = .07; g.strokeRect(-1.5, -.9, 1.8, 1.8); g.globalAlpha *= .6; g.strokeRect(-1.95, -.8, 1.6, 1.6); g.restore(); poly(g, [[-.8, -.8], [.8, -.8], [.1, 0]], '#8e6bb5'); poly(g, [[.8, -.8], [.8, .8], [.1, 0]], '#d9b8f7'); poly(g, [[-.8, .8], [.8, .8], [.1, 0]], '#5c4380'); poly(g, [[-.8, -.8], [-.8, .8], [.1, 0]], '#453060'); lamp(g, .1, 0, .12, '#e4ccff'); }],
  patch: ['#6fe0b8', '#22493d', g => { treads(g); plate(g, -.84, -.56, 1.68, 1.12, '#3f7f69'); box(g, -.56, -.12, .7, .24, '#e9fff7'); box(g, -.33, -.35, .24, .7, '#e9fff7'); box(g, .36, -.4, .4, .8, '#122a23'); box(g, .56, -.3, .12, .6, '#c9ffec'); seam(g, [[-.2, -.4], [.3, -1.1], [.95, -1.05]], '#dfe6ea', .13); box(g, .88, -1.2, .16, .32, '#ffb566'); glow(g, 1, -1.05, .5, '#8fffd8', .7); }],
  tank: ['#ff8fb0', '#5b3040', g => { treads(g); plate(g, -.94, -.62, 1.88, 1.24, '#8a4a60', .07); [[-.82, -.5], [-.3, -.5], [-.82, .06], [-.3, .06]].forEach(([x, y]) => { box(g, x, y, .44, .44, '#180b11'); plate(g, x + .08, y + .08, .27, .27, '#d8763a', .04); }); plate(g, .28, -.5, .58, 1, '#b0647e'); box(g, .56, -.36, .18, .72, '#12080c'); box(g, .6, -.3, .08, .6, '#ffd9a0'); hazard(g, -.9, -.62, 1.1, .1, 8); [-.4, .4].forEach(y => lamp(g, .94, y, .06, '#ff6b4d')); }],
};

/** One vehicle, centred at (x, y), `s` across, its deck facing `a`. The sides
 *  hang down-right whichever way it faces, so the light never moves. */
export function drawVehicle(g, type, x, y, s, a = 0) {
  const [col, tone, deck] = walk[type];
  hull(g, x, y, s, a, col, tone, deck, { rim: s < 26 ? .11 : .06 });
}

/* ---------- spheres ---------- */
const orb = (g, x, y, r, col, o = {}) => {
  const l = g.createRadialGradient(x - r * .38, y - r * .42, r * .05, x, y, r * 1.12);
  l.addColorStop(0, '#ffffff'); l.addColorStop(.16, mix(col, '#ffffff', .5)); l.addColorStop(.5, col); l.addColorStop(.85, mix(col, '#05080c', .62)); l.addColorStop(1, mix(col, '#05080c', .8));
  disc(g, x, y, r, l);
  g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  // panel seams follow the curve, which is what makes it a turret not a bead
  for (const k of [.32, .78]) { g.beginPath(); g.ellipse(x, y, r * k, r, o.a || 0, 0, TAU); g.strokeStyle = 'rgba(6,10,14,.5)'; g.lineWidth = r * .045; g.stroke(); }
  g.beginPath(); g.ellipse(x, y + r * .12, r, r * .3, o.a || 0, 0, Math.PI); g.lineWidth = r * .07; g.stroke();
  g.restore();
  ring(g, x, y, r * .99, 'rgba(4,7,10,.8)', r * .06);
  for (let i = 0; i < 7; i++) { const t = Math.PI * (.12 + i * .127); disc(g, x + Math.cos(t) * r * .84, y + Math.sin(t) * r * .84, r * .045, 'rgba(230,238,243,.75)'); }
};
/* A machined tube along +x: bright line above centre, dark below. */
const tube = (g, x, y, l, w, c) => { box(g, x, y - w / 2 - .03, l, w + .06, '#05080b'); box(g, x, y - w / 2, l, w, lg(g, 0, y - w / 2, 0, y + w / 2, mix(c, '#05080c', .25), mix(c, '#ffffff', .6), c, mix(c, '#05080c', .65))); };
const collar = (g, x, y, l, w) => tube(g, x, y, l, w, '#6c7883');

/* Emplacements from above. One unit = the ball's radius. */
const pad = (g, R, n) => { g.beginPath(); g.ellipse(.45, .6, R + .2, R + .05, 0, 0, TAU); g.fillStyle = 'rgba(3,6,8,.5)'; g.fill(); disc(g, 0, 0, R, lg(g, -R, -R, R, R, '#8d9896', '#4b5553', '#232b2a')); ring(g, 0, 0, R * .8, 'rgba(5,9,9,.65)', .09); ring(g, 0, 0, R, '#10171a', .09); for (let i = 0; i < n; i++) { const t = i / n * TAU; disc(g, Math.cos(t) * R * .9, Math.sin(t) * R * .9, .08, '#d2dbdb'); } };
const towers = {
  node: ['#5fabe2', 1.5, g => { box(g, -1.75, -.5, .7, 1, '#3e4b36'); box(g, -1.75, -.5, .7, .12, '#94a67c'); }, g => { for (const y of [-.44, .44]) { tube(g, .2, y, 2.1, .26, '#c3d2dc'); collar(g, .7, y, .35, .42); collar(g, 2.1, y, .3, .4); } }, g => { box(g, -.1, -.16, .5, .32, '#0c1b24'); box(g, .12, -.09, .2, .18, '#aef0ff'); }],
  breaker: ['#d9523c', 1.42, g => { [-1, 1].forEach(s => { box(g, -1.7, s * .75 - .2, .8, .4, '#5b2a20'); for (let i = 0; i < 3; i++) disc(g, -1.55 + i * .24, s * .75, .1, '#ffcf8a'); }); }, g => { tube(g, -.1, 0, 1.9, .95, '#b34a38'); collar(g, .7, 0, .28, 1.14); collar(g, 1.7, 0, .36, 1.2); box(g, 2.04, -.4, .06, .8, '#05080b'); [-.66, .66].forEach(y => tube(g, .2, y, 1.1, .18, '#c9d2d9')); }, g => { box(g, -.55, -.18, .4, .36, '#33120c'); }],
  coil: ['#a3d343', 1.6, g => { for (let i = 0; i < 4; i++) { const t = i * H + .78; box(g, Math.cos(t) * 1.3 - .17, Math.sin(t) * 1.3 - .17, .34, .34, '#2c3a18'); disc(g, Math.cos(t) * 1.3, Math.sin(t) * 1.3, .13, '#d8ff8a'); } }, g => { for (const R of [1.62, 1.28]) { g.save(); g.scale(1, .55); ring(g, 0, 0, R, '#0d1408', .26); ring(g, 0, 0, R, '#c98a4a', .18); ring(g, 0, -.05, R, '#ffd2a0', .05); g.restore(); } glow(g, 0, 0, 2.3, '#a8d84a', .32); }, g => { disc(g, 0, -.1, .3, '#efffd0'); glow(g, 0, -.1, .9, '#d8ff8a', .8); }],
  sever: ['#e654bf', 1.6, g => { box(g, -1.7, -.35, .6, .7, '#3b2436'); lamp(g, -1.4, 0, .1, '#ff8adc'); }, g => { g.beginPath(); g.arc(.2, 0, 1.75, -1.05, 1.05); g.arc(-.35, 0, 1.55, .92, -.92, true); g.closePath(); g.fillStyle = lg(g, 0, -1.5, 0, 1.5, '#ffd3f2', '#c04a9f', '#4b1a3e'); g.fill(); g.strokeStyle = '#14080f'; g.lineWidth = .06; g.stroke(); for (const t of [-.7, -.25, .25, .7]) seam(g, [[Math.cos(t) * 1.2, Math.sin(t) * 1.45], [.2 + Math.cos(t) * 1.7, Math.sin(t) * 1.7]], 'rgba(30,8,24,.7)', .05); tube(g, .6, 0, 1.7, .13, '#d5dbe0'); disc(g, 2.35, 0, .17, '#fff'); glow(g, 2.35, 0, .8, '#ff5fd0', .9); }, g => { ring(g, 0, 0, .42, '#2a0c22', .1); disc(g, 0, 0, .2, '#ffd3f2'); }],
};

/** The ball's radius for a class, as a share of the cell. */
export const TOWER_BALL = { node: .225, breaker: .27, coil: .225, sever: .225 };
/** How far the gun reaches from the ball's centre, in ball radii. */
export const GUN_REACH = { node: 2.35, breaker: 2.05, coil: .9, sever: 2.35 };
/** How far out the pad reaches, in ball radii. */
export const padRadius = (type) => towers[type][1];

/* An emplacement is three layers, because only the middle one moves: the pad
   and its kit, the gun arm that turns and slides out, and the ball on top. */
export function drawPad(g, type, x, y, r) {
  g.save(); g.translate(x, y); g.scale(r, r);
  pad(g, towers[type][1], type === 'breaker' ? 10 : 8); towers[type][2](g);
  g.restore();
}
/** The arm at the origin, pointing along +x, fully out. */
export function drawArm(g, type, r) {
  g.save(); g.scale(r, r); towers[type][3](g); g.restore();
}
/** How far an arm draws back into the ball at rest, in ball radii. */
export const GUN_SLIDE = { node: 1.15, breaker: 1, coil: 0, sever: .35 };
/** The ball. Asleep it is dull; awake it is lit, with its optics on. */
export function drawBall(g, type, x, y, r, awake = true) {
  const col = towers[type][0];
  orb(g, x, y, r, awake ? col : mix(col, '#26323a', .55));
  if (!awake) return;
  g.save(); g.translate(x, y); g.scale(r, r); towers[type][4](g); g.restore();
}

/* ---------- the places ---------- */
const PLACES = [
  { name: 'Grassland', ground: ['#33483f', '#25372f', '#1b2a26'], patch: ['rgba(84,112,82,.22)', 'rgba(10,20,18,.28)'],
    fleck: ['rgba(128,156,104,.4)', 'rgba(12,24,20,.5)'], lip: 'rgba(150,164,120,.35)', rock: '#5d6a5c',
    road: ['#6d5f48', '#85745a', 'rgba(60,48,34,.45)'] },
  { name: 'Quarry', ground: ['#4a4238', '#38322c', '#28241f'], patch: ['rgba(140,120,92,.16)', 'rgba(18,15,12,.28)'],
    fleck: ['rgba(176,156,124,.3)', 'rgba(14,11,8,.45)'], lip: 'rgba(196,172,134,.32)', rock: '#80725f',
    road: ['#8d8271', '#aa9e8a', 'rgba(74,64,50,.42)'] },
  { name: 'Ruined street', ground: ['#343b42', '#272d33', '#1b2025'], patch: ['rgba(110,122,134,.14)', 'rgba(8,10,13,.3)'],
    fleck: ['rgba(150,160,170,.28)', 'rgba(6,8,10,.5)'], lip: 'rgba(160,170,180,.28)', rock: '#6b727a',
    road: ['#767a7c', '#8f9496', 'rgba(50,54,58,.4)'] },
  { name: 'Runway', ground: ['#2f4038', '#233029', '#19231f'], patch: ['rgba(96,116,84,.18)', 'rgba(8,16,14,.28)'],
    fleck: ['rgba(120,146,102,.32)', 'rgba(10,20,17,.5)'], lip: 'rgba(140,154,120,.3)', rock: '#56625a',
    road: ['#5b666f', '#76828c', 'rgba(40,47,54,.35)'] },
  { name: 'Shoreline', ground: ['#5a5140', '#4b4335', '#352f27'], patch: ['rgba(190,168,122,.13)', 'rgba(20,16,12,.24)'],
    fleck: ['rgba(214,196,152,.28)', 'rgba(22,17,12,.4)'], lip: 'rgba(214,196,152,.3)', rock: '#746a58',
    road: ['#85786a', '#a39484', 'rgba(66,54,42,.45)'] },
];
export const placeName = (i) => PLACES[i % PLACES.length].name;

const trace = (g, pts) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); };

/** Where a road crosses itself: the crossing point and how far along it each
 *  pass happens. Null for a road that never does. */
export function findCrossing(path) {
  for (let i = 0; i < path.length - 1; i++) for (let j = i + 2; j < path.length - 1; j++) {
    const a = path[i], b = path[i + 1], c = path[j], d = path[j + 1];
    const flat = a.y === b.y;
    if (flat === (c.y === d.y)) continue;
    const [h1, h2, v1, v2] = flat ? [a, b, c, d] : [c, d, a, b];
    const x = v1.x, y = h1.y;
    if ((x - h1.x) * (x - h2.x) >= 0 || (y - v1.y) * (y - v2.y) >= 0) continue;
    return { x, y, under: a.s + Math.hypot(x - a.x, y - a.y), over: c.s + Math.hypot(x - c.x, y - c.y), overFlat: !flat };
  }
  return null;
}

/** The whole field for a circuit: ground, scenery, build grid, road. */
export function paintField(g, W, H, cell, path, place) {
  const P = PLACES[place % PLACES.length], rnd = seeded(101 + place * 17);
  box(g, 0, 0, W, H, lg(g, 0, 0, W, H, ...P.ground));
  const ragged = (x, y, r, fill, flat = .75) => {
    g.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU, k = r * (.6 + rnd() * .6);
      g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k * flat);
    }
    g.closePath(); g.fillStyle = fill; g.fill();
  };
  for (let i = 0; i < 90; i++) {
    const x = rnd() * W, y = rnd() * H, r = 26 + rnd() * 66, c = P.patch[i % 2];
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, c); s.addColorStop(1, 'rgba(0,0,0,0)');
    box(g, x - r, y - r, r * 2, r * 2, s);
  }
  SCENERY[place % PLACES.length](g, W, H, cell, rnd, ragged, P);
  const grass = place === 0 || place === 3;
  g.lineWidth = 1.2;
  for (let i = 0; i < 700; i++) {
    const x = rnd() * W, y = rnd() * H;
    g.strokeStyle = P.fleck[rnd() < .5 ? 0 : 1];
    g.beginPath(); g.moveTo(x, y);
    if (grass) g.lineTo(x + 2, y - 3 - rnd() * 4); else g.lineTo(x + 1 + rnd() * 2, y + rnd());
    g.stroke();
  }
  for (let i = 0; i < 9; i++) {                            // craters
    const x = rnd() * W, y = rnd() * H, r = 11 + rnd() * 19;
    g.fillStyle = 'rgba(8,11,11,.5)';
    g.beginPath(); g.ellipse(x, y, r, r * .62, 0, 0, TAU); g.fill();
    g.strokeStyle = P.lip; g.lineWidth = 1.8;
    g.beginPath(); g.ellipse(x, y + 1, r, r * .62, 0, .2, Math.PI - .2); g.stroke();
  }
  for (let i = 0; i < 26; i++) {                           // loose rock
    const x = rnd() * W, y = rnd() * H, r = 2 + rnd() * 4.5;
    ragged(x + 1.5, y + 2.5, r, 'rgba(0,0,0,.4)');
    ragged(x, y, r, P.rock);
  }
  // the build grid, faint: needed for placing, not part of the landscape
  g.strokeStyle = 'rgba(214,224,206,.075)'; g.lineWidth = 1;
  g.beginPath();
  for (let x = cell; x < W; x += cell) { g.moveTo(x + .5, 0); g.lineTo(x + .5, H); }
  for (let y = cell; y < H; y += cell) { g.moveTo(0, y + .5); g.lineTo(W, y + .5); }
  g.stroke();
  paintRoad(g, cell, path, place, P);
  // evening light from one corner, so the board has a direction
  box(g, 0, 0, W, H, lg(g, 0, 0, W, H, 'rgba(255,190,120,.08)', 'rgba(10,20,40,.24)'));
}

const SCENERY = [
  () => {},
  // Quarry: cut terraces, stepping down into the pit
  (g, W, H, cell, rnd) => {
    for (let k = 0; k < 6; k++) {
      const y = H * (.08 + k * .17), pts = [];
      for (let x = -20; x <= W + 40; x += 42) pts.push([x, y + Math.sin(x / 90 + k * 1.7) * 26 + (rnd() - .5) * 14]);
      poly(g, [...pts, [W + 40, y + 60], [-20, y + 60]], 'rgba(12,10,8,.10)');
      seam(g, pts.map(([x, py]) => [x, py + 4]), 'rgba(8,6,4,.45)', 6);
      seam(g, pts, 'rgba(206,182,144,.26)', 2);
    }
  },
  // Ruined street: what is left of the walls, and what fell off them
  (g, W, H, cell, rnd, ragged, P) => {
    for (let i = 0; i < 13; i++) {
      const x = rnd() * W, y = rnd() * H, a = 40 + rnd() * 60, b = 30 + rnd() * 50, s = rnd() < .5 ? 1 : -1;
      const wall = [[x, y + b], [x, y], [x + a * s, y]];
      seam(g, wall.map(([px, py]) => [px + 5, py + 7]), 'rgba(0,0,0,.4)', 8);
      seam(g, wall, '#4a525a', 7); seam(g, wall, '#7d868e', 2);
      for (let k = 0; k < 8; k++) ragged(x + rnd() * a * s, y + rnd() * b, 2 + rnd() * 5, k % 3 ? P.rock : '#7a5648');
    }
  },
  // Runway: taxi lines and scorch out on the grass
  (g, W, H, cell, rnd) => {
    for (let i = 0; i < 4; i++) {
      const y = H * (.16 + i * .23);
      seam(g, [[0, y], [W, y + 26]], 'rgba(92,102,108,.3)', 26);
      g.save(); g.setLineDash([16, 14]); seam(g, [[0, y], [W, y + 26]], 'rgba(226,196,96,.28)', 2); g.restore();
    }
    for (let i = 0; i < 5; i++) {
      const x = rnd() * W, y = rnd() * H, a = rnd() * TAU;
      seam(g, [[x, y], [x + Math.cos(a) * 60, y + Math.sin(a) * 60]], 'rgba(6,9,9,.28)', 7);
    }
  },
  // Shoreline: surf along the top, where nothing on this circuit can reach
  (g, W, H, cell) => {
    const edge = (o) => { const p = []; for (let x = -10; x <= W + 20; x += 18) p.push([x, cell * 1.75 + o + Math.sin(x / 58) * 13 + Math.sin(x / 23) * 4]); return p; };
    const fill = (o, c) => poly(g, [[-10, -10], ...edge(o), [W + 20, -10]], c);
    fill(26, 'rgba(26,24,20,.4)'); fill(6, '#24424a'); fill(-20, '#1c3943'); fill(-52, '#15303b');
    seam(g, edge(7), 'rgba(226,240,238,.5)', 2.6); seam(g, edge(-15), 'rgba(200,226,226,.22)', 2); seam(g, edge(-46), 'rgba(180,214,220,.13)', 2);
  },
];

function paintRoad(g, cell, path, place, P) {
  const [bank, bed, rut] = P.road;
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  const run = (w, c, dash = []) => { g.setLineDash(dash); g.lineWidth = w; g.strokeStyle = c; trace(g, path); g.stroke(); };
  run(cell * .87, 'rgba(8,12,11,.5)'); run(cell * .75, bank); run(cell * .65, bed);
  if (place === 3) {                                       // tarmac
    run(2.4, 'rgba(240,244,240,.65)', [18, 16]);
    const a = path[0];
    g.setLineDash([]);
    for (const o of [-14, -8, 8, 14]) seam(g, [[a.x + o, a.y + cell * .75], [a.x + o, a.y + cell * 1.35]], 'rgba(240,244,240,.55)', 3);
    for (let y = cell * 1.5; y < path[path.length - 1].y - cell * .6; y += cell) for (const s of [-1, 1]) {
      disc(g, a.x + s * cell * .4, y, 2, '#ffe2a0'); glow(g, a.x + s * cell * .4, y, 9, '#ffc35a', .6);
    }
  } else {
    g.lineCap = 'butt';
    for (const o of [-1, 1]) { g.save(); g.translate(o * cell * .1, o * cell * .1); run(cell * .13, rut, [2.5, 6]); g.restore(); }
  }
  g.restore();
  // which way they go, wherever the road runs long enough to need saying
  const cross = findCrossing(path);
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.floor(len / (cell * 2.5));
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 1), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      if (cross && Math.hypot(x - cross.x, y - cross.y) < cell * .8) continue;
      g.save(); g.translate(x, y); g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      g.lineCap = 'round'; seam(g, [[-4, -8], [4, 0], [-4, 8]], 'rgba(255,238,200,.5)', 2.8);
      g.restore();
    }
  }
}

/** The bridge at a crossing, centred on the origin, drawn for a deck that runs
 *  left to right. The shell draws it over whatever is passing underneath. */
export function drawBridge(g, cell) {
  const w = cell * .56, h = cell * .39;
  box(g, -w + 4, -h + 8, w * 2, h * 2 + 6, 'rgba(6,10,10,.5)');
  box(g, -w, -h, w * 2, h * 2, lg(g, 0, -h, 0, h, '#a4926f', '#8c7b5e'));
  for (let x = -w + 9; x < w; x += 10) seam(g, [[x, -h], [x, h]], 'rgba(54,42,30,.5)', 1.3);
  for (const y of [-h, h - 5]) { box(g, -w, y, w * 2, 5.5, '#c4b28d'); box(g, -w, y + 4.2, w * 2, 1.6, 'rgba(40,30,20,.55)'); }
  bolts(g, [[-w + 5, -h + 2.6], [w - 5, -h + 2.6], [-w + 5, h - 2.4], [w - 5, h - 2.4]], 1.5);
}

/** The lander at the head of the road, ramp down along +x from the origin. */
export function drawLander(g, cell) {
  g.save(); g.scale(cell / 64, cell / 64);
  box(g, -40, -30, 46, 76, 'rgba(4,8,8,.45)');
  for (const s of [-1, 1]) { box(g, -14, s * 36 - 4, 26, 8, '#8b98a3'); box(g, 8, s * 36 - 7, 6, 14, '#2b343c'); }
  box(g, -46, -36, 48, 72, lg(g, -46, -36, 2, 36, '#63778a', '#33444f', '#1d2934'));
  for (const y of [-34, 16]) { plate(g, -42, y, 32, 18, '#4a5e70', 1.6); vent(g, -36, y + 4, 18, 10, 4); }
  for (const y of [-31, -20, 20, 31]) lamp(g, -4, y, 1.5, '#ff6b4d');
  hazard(g, -8, -13, 5, 26, 4);
  g.strokeStyle = '#9fb4c5'; g.lineWidth = 1.4; g.strokeRect(-46, -36, 48, 72);
  poly(g, [[-3, -13], [22, -18], [22, 18], [-3, 13]], '#a9763c');
  for (const x of [5, 11, 17]) seam(g, [[x, -15], [x, 15]], 'rgba(40,24,10,.5)', 1.4);
  poly(g, [[-22, -11], [-3, -13], [-3, 13], [-22, 11]], '#ffd9a0');
  g.restore();
}
/** Light spilling down the ramp; brighter while something is coming out. */
export const drawRampLight = (g, cell, k) => glow(g, 0, 0, cell * .9, '#ffae5c', k);

/** The town you are holding: a domed settlement whose windows go dark as the
 *  core takes damage. `health` 0..1. */
export function drawTown(g, x, y, cell, health, pulse) {
  const r = cell * .47, hurt = health < .35, warm = hurt ? '#ff6b4d' : '#ffb060';
  disc(g, x + 3, y + 5, r, 'rgba(4,8,8,.45)');
  disc(g, x, y, r, '#76807c'); disc(g, x, y, r * .82, '#16211f');
  g.save(); g.beginPath(); g.arc(x, y, r * .82, 0, TAU); g.clip();
  const hs = [.42, .8, .58, 1.02, .7, .9, .5];
  hs.forEach((h, i) => {
    const bx = x - r * .66 + i * r * .195, top = y + r * .5 - h * r;
    box(g, bx, top, r * .16, h * r, '#56666a');
    for (let k = 0; k < 3; k++) {
      const on = (i * 3 + k * 5) % 21 / 21 < health;
      box(g, bx + r * .045, top + r * (.1 + k * .2), r * .07, r * .085, on ? '#ffd9a0' : '#1c2628');
    }
  });
  g.restore();
  const d = g.createRadialGradient(x - r * .3, y - r * .4, 0, x, y, r);
  d.addColorStop(0, 'rgba(214,246,255,.5)'); d.addColorStop(.5, 'rgba(120,200,220,.10)'); d.addColorStop(1, 'rgba(120,200,220,.28)');
  disc(g, x, y, r * .82, d);
  ring(g, x, y, r * .98, warm, 2);
  glow(g, x, y, r * 1.9, warm, pulse);
}
