/* Flak Battery's art: the fleet, your guns, their rounds, and the sky over the
   city. Pure drawing: no DOM, no engine, no timers. The shell caches what never
   changes and blits it; docs/art/flak-battery-bench.html draws the same
   functions for review.

   **Invaders are cubes and defenders are spheres**, always; everything else on
   them is equipment, and equipment has to make sense. A gun shows how it is
   loaded, a round is drawn to fit the barrel it goes in, and an extra barrel is
   a whole smaller weapon with its own feed (the owner's call, 2026-12-27).

   Painters use `seeded`, never Math.random: without a second canvas they run
   every frame. */
import { seeded } from '../../shared/backdrop.js';
import { mix, lg, box, poly, seam, disc, ring, glow, plate, bolts, vent, lamp, hazard, hull, orb, tube, collar } from '../../shared/machines.js';

const TAU = Math.PI * 2;

/* ---------- the fleet ---------- */

const engines = (g, c = '#ff9a5a', ys = [-.5, .5], k = .2) => ys.forEach(y => { box(g, -1.22, y - k, .26, k * 2, '#10161c'); box(g, -1.26, y - k * .7, .1, k * 1.4, '#fff0d0'); glow(g, -1.3, y, .75, c, .9); });

/* Plain craft are quiet and the special kinds each carry one bold mark, so a
   column reads as "mostly drones, and that one matters". */
const fleet = {
  std: ['#8fb0bf', '#3a4d5a', g => { engines(g); plate(g, -.72, -.72, .8, 1.44, '#4c6270'); plate(g, .16, -.5, .62, 1, '#5b7484'); box(g, .5, -.3, .2, .6, '#0b1a22'); box(g, .55, -.24, .08, .48, '#8fe8ff'); vent(g, -.56, -.3, .46, .6, 4); bolts(g, [[-.6, -.6], [-.04, -.6], [-.6, .6], [-.04, .6]]); }],
  armored: ['#c3ccd4', '#69757f', g => { engines(g); [-.86, -.3, .26].forEach(x => { plate(g, x, -.88, .5, 1.76, '#8b98a3', .09); bolts(g, [[x + .12, -.7], [x + .38, -.7], [x + .12, .7], [x + .38, .7]], .055); }); box(g, .3, -.06, .28, .12, '#1a2228'); box(g, .36, -.03, .18, .06, '#ffd9a0'); }],
  // four tanks in a frame, valves forward, one feed line back to one engine
  volatile: ['#ff5a3c', '#4a2b28', g => {
    engines(g, '#ff6b3c', [0], .3);
    hazard(g, -.92, -.92, 1.84, .2, 6); hazard(g, -.92, .72, 1.84, .2, 6);
    box(g, -.86, -.62, 1.7, 1.24, '#1a0c0b');
    for (const y of [-.54, .06]) for (const x of [-.24, .3]) { box(g, x, y, .46, .48, lg(g, 0, y, 0, y + .48, '#7a1d10', '#ff7a4a', '#ffd9a0', '#ff6b3c', '#6a160c')); box(g, x + .18, y, .07, .48, '#c9d2d9'); }
    seam(g, [[-.24, -.3], [-.4, -.3], [-.4, .3], [-.24, .3]], '#e0a05a', .09); seam(g, [[-.4, 0], [-.62, 0]], '#e0a05a', .12);
    disc(g, -.7, 0, .2, '#8a969e'); disc(g, -.7, 0, .11, '#39444e'); box(g, -1, -.2, .22, .4, '#c98a4a');
    glow(g, .25, 0, .9, '#ff5a2c', .4);
  }],
  shielded: ['#58a6ff', '#2c4563', g => { engines(g, '#7cc7ff'); plate(g, -.8, -.6, .8, 1.2, '#3e6088'); vent(g, -.66, -.36, .5, .72, 5); [-.6, 0, .6].forEach(y => seam(g, [[-.05, y * .7], [.44, y]], '#1c2c3c', .1)); plate(g, .12, -.86, .3, 1.72, '#6d8fb5'); [-.6, 0, .6].forEach(y => { box(g, .42, y - .13, .4, .26, '#182532'); lamp(g, .84, y, .08, '#7cc7ff'); }); g.save(); g.globalCompositeOperation = 'lighter'; box(g, 1.04, -1.1, .16, 2.2, lg(g, 1.04, 0, 1.2, 0, '#cfe8ff', '#58a6ff33')); g.restore(); glow(g, 1.1, 0, 1.1, '#58a6ff', .35); }],
  regen: ['#c07bff', '#44345c', g => { engines(g, '#c07bff', [0], .3); plate(g, -.8, -.8, 1.6, 1.6, '#59467a'); box(g, -.18, -.62, .36, 1.24, '#e4ccff'); box(g, -.62, -.18, 1.24, .36, '#e4ccff'); glow(g, 0, 0, 1, '#c07bff', .5); for (const [x, y] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) { box(g, x - .15, y - .15, .3, .3, '#1c1428'); g.strokeStyle = '#c07bff'; g.lineWidth = .06; g.strokeRect(x - .1, y - .1, .2, .2); } for (const s of [-1, 1]) seam(g, [[.6, .7 * s], [1.02, 1.02 * s], [1.2, .78 * s]], '#a9b3bc', .1); }],
  splitter: ['#ff9550', '#5a3c26', g => { engines(g, '#ff9550'); for (const y of [-.86, .1]) { plate(g, -.86, y, 1.72, .76, '#7a5232'); vent(g, -.72, y + .2, .36, .36, 3); box(g, .5, y + .16, .18, .44, '#ffe3b0'); } box(g, -.95, -.1, 1.9, .2, '#0a0806'); for (let i = 0; i < 4; i++) { box(g, -.74 + i * .42, -.28, .2, .56, '#c7cfd5'); box(g, -.7 + i * .42, -.06, .12, .12, '#ffb060'); } glow(g, 0, 0, .9, '#ff8a3c', .5); }],
  carrier: ['#ffe0a0', '#6b5c3c', g => { engines(g); plate(g, -.84, -.84, 1.68, 1.68, '#92805a'); box(g, -.03, -.84, .06, 1.68, '#1d180d'); [-.52, .36].forEach(y => box(g, -.94, y, 1.88, .16, '#2b2517')); for (const [x, y] of [[-.5, -.44], [.5, -.44], [-.5, .44], [.5, .44]]) box(g, x - .1, y - .14, .2, .28, '#d5dbe0'); box(g, -.42, -.14, .3, .28, '#ffe9b8'); box(g, .12, -.14, .3, .28, '#ffe9b8'); glow(g, 0, 0, .8, '#ffd070', .35); }],
  hardened: ['#5fe0ee', '#23525a', g => { engines(g, '#5fe0ee'); box(g, -.86, -.86, 1.72, 1.72, '#0b2328'); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = -.56 + i * .56, y = -.56 + j * .56; poly(g, [[x - .24, y - .24], [x + .24, y - .24], [x - .24, y + .24]], '#8ff2fb'); poly(g, [[x + .24, y - .24], [x + .24, y + .24], [x - .24, y + .24]], '#2a7884'); } box(g, -.1, -.1, .2, .2, '#fff'); }],
  head: ['#ffd36b', '#6a5220', g => { engines(g, '#ffb04a', [-.62, 0, .62], .2); plate(g, -.9, -.9, 1.8, .42, '#a37f33'); plate(g, -.9, .48, 1.8, .42, '#a37f33'); plate(g, -.62, -.4, 1.1, .8, '#c39a3f', .08); plate(g, -.2, -.26, .6, .52, '#e4bd62', .07); box(g, .2, -.18, .12, .36, '#d8fbff'); glow(g, .28, 0, .5, '#9fefff', .8); [-.69, .69].forEach(y => { box(g, -.1, y - .12, .3, .24, '#2a200c'); box(g, .1, y - .1, .8, .07, '#d9dfe3'); box(g, .1, y + .03, .8, .07, '#d9dfe3'); }); box(g, .62, -.34, .2, .68, '#1b1508'); [-.22, 0, .22].forEach(y => lamp(g, .72, y, .055, '#ff6b4d')); vent(g, -.56, -.2, .28, .4, 4); bolts(g, [[-.78, -.78], [.78, -.78], [-.78, .78], [.78, .78]], .05); }],
};

/** The colour a kind is known by: its rim, its debris, its line in a report. */
export const craftColour = (kind) => fleet[kind][0];

/* The cube's outline, front face and both sides, for laying soot or a flash
   over exactly the craft and nothing behind it. */
const shell = (g, s, fill) => { g.save(); g.scale(s / 2, s / 2); poly(g, [[-1.04, -1.04], [1.04, -1.04], [1.34, -.5], [1.34, 1.5], [-.7, 1.5], [-1.04, 1.04]], fill); g.restore(); };

/** One craft at the origin, `s` across, its deck facing `a`. The sides hang
 *  down-right whichever way it faces, so the light never moves. Damage is soot
 *  and dead lights: `health` runs 1 to 0. */
export function drawCraft(g, kind, s, a = 0, health = 1) {
  const [col, tone, deck] = fleet[kind];
  hull(g, 0, 0, s, a, col, tone, deck, { rim: s < 30 ? .1 : .075 });
  if (health < .99) {
    shell(g, s, `rgba(5,7,11,${(.66 * (1 - health)).toFixed(3)})`);
    if (health < .6) {
      g.save(); g.scale(s / 2, s / 2);
      seam(g, [[-.7, -.5], [-.1, -.1], [-.35, .3], [.1, .8]], 'rgba(3,4,6,.9)', .13);
      seam(g, [[-.66, -.48], [-.08, -.08], [-.32, .3], [.12, .78]], '#ff9a5a', .05);
      if (health < .35) seam(g, [[.8, -.7], [.3, -.3], [.55, .15]], '#ff9a5a', .06);
      g.restore();
    }
  }
}
/** The white blink of a hit, over a craft `s` across. */
export const drawFlash = (g, s) => shell(g, s, 'rgba(255,255,255,.72)');

/** The escort: a cube a few pixels across, so a lit face and two sides. */
export function drawMote(g, s, health = 1, flash = false) {
  const c = flash ? '#ffffff' : mix('#5b557c', '#d8d0ff', health);
  g.save(); g.scale(s / 2, s / 2);
  poly(g, [[1, -1], [1.5, -.4], [1.5, 1.6], [-.5, 1.6], [-1, 1], [1, 1]], '#1c1a2c');
  box(g, -1, -1, 2, 2, c); box(g, -.5, -.5, 1, 1, '#2a2740'); box(g, -.18, -.18, .36, .36, '#fff');
  g.restore();
}

/* ---------- the guns ----------

   Side on. The origin is the ball's centre and one unit its radius. Three
   layers, because only the middle one moves: the mount with its ammunition, the
   arm that turns and kicks, and the ball in its cradle, with the socket over
   both that grips the barrel. */
const dark = '#39444e';
const leg = (g, x, y) => { seam(g, [[0, .3], [x, y]], '#05080b', .46); seam(g, [[0, .3], [x, y]], '#59656f', .32); seam(g, [[0, .24], [x, y - .07]], '#a9b6c0', .07); box(g, x - .38, y - .06, .76, .2, '#2b343c'); box(g, x - .38, y - .06, .76, .05, '#96a3ad'); };
/* A round standing on its base: `w` is the bore it was made for. */
const shellUp = (g, x, y, w, h) => { box(g, x, y - h * .62, w, h * .62, lg(g, x, 0, x + w, 0, '#7a5a1c', '#ffe08a', '#8a651f')); poly(g, [[x, y - h * .62], [x + w * .2, y - h * .86], [x + w / 2, y - h], [x + w * .8, y - h * .86], [x + w, y - h * .62]], '#c3ccd4'); box(g, x, y - .05, w, .05, '#5a4212'); };
const bomb = (g, x, y, w) => { const h = w * 1.25; for (const k of [.12, .44, .76]) box(g, x + w * k, y - h * .24, w * .12, h * .24, '#59656f'); g.beginPath(); g.ellipse(x + w / 2, y - h * .58, w / 2, h * .42, 0, 0, TAU); g.fillStyle = lg(g, x, 0, x + w, 0, '#5c2118', '#f0806a', '#5c2118'); g.fill(); box(g, x + w * .02, y - h * .6, w * .96, w * .1, '#2a100b'); disc(g, x + w / 2, y - h * .98, w * .11, '#d5dbe0'); };

const guns = {
  // hand loaded: big shells stand ready; a side barrel has a clip of its own small ones
  standard: { col: '#e0ad34', reach: 4.65, sub: .6,
    mount: (g, n, kit) => { leg(g, -2.5, 1.75); leg(g, 2.5, 1.75); box(g, -.95, .55, 1.9, 1.1, lg(g, 0, .5, 0, 1.7, '#6b7680', '#262e35')); vent(g, -.62, .95, 1.24, .5, 3); bolts(g, [[-.8, .72], [.8, .72], [-.8, 1.5], [.8, 1.5]], .07); if (kit === 'heavy') for (let i = 0; i < 2; i++) shellUp(g, 1.1 + i * .72, 1.82, .62, 1.5); else if (kit === 'scatter') for (let i = 0; i < 6; i++) shellUp(g, 1.1 + i * .25, 1.82, .2, .62); else for (let i = 0; i < 3; i++) shellUp(g, 1.12 + i * .42, 1.82, .36, 1.15); if (n > 1) for (let i = 0; i < 4; i++) shellUp(g, -2.1 + i * .27, 1.82, .22, .72); },
    arm: (g) => { tube(g, -1.75, 0, 1.3, .8, '#6c7883'); box(g, -1.9, -.5, .3, 1, '#2b343c'); tube(g, .4, -.02, 3.6, .46, '#d5a23a'); tube(g, .5, .42, 2, .22, '#c9d2d9'); collar(g, .5, 0, .7, .78); collar(g, 2, 0, .22, .62); tube(g, 3.9, 0, .75, .72, '#59656f'); [4.05, 4.3].forEach(x => box(g, x, -.4, .1, .8, '#05080b')); },
    feed: (g, s) => { const y = s < 0 ? -1.5 : .62; box(g, -1.5, y, 2, .88, '#2b343c'); for (const k of [.06, .46]) { box(g, -1.4, y + k, 1.3, .36, lg(g, 0, y + k, 0, y + k + .36, '#8a651f', '#ffe08a', '#7a5a1c')); poly(g, [[-.1, y + k], [.38, y + k + .18], [-.1, y + k + .36]], '#c3ccd4'); } } },
  // the main gun is belt fed (the belt is drawn between box and receiver); each
  // side barrel carries its own drum
  auto: { col: '#94c94c', reach: 3.4, sub: .64,
    mount: (g, n, kit) => { poly(g, [[-1.5, 1.75], [-.9, .3], [.9, .3], [1.5, 1.75]], lg(g, 0, .3, 0, 1.8, '#6b7680', '#1f262c')); box(g, -1.9, 1.6, 3.8, .26, dark); box(g, -1.9, 1.6, 3.8, .06, '#a9b6c0'); hazard(g, -1.2, 1.36, 2.4, .2, 8); bolts(g, [[-1.65, 1.76], [-.6, 1.76], [.6, 1.76], [1.65, 1.76]], .06); box(g, -2.8, .72, 1, .94, '#4e5b34'); box(g, -2.8, .72, 1, .1, '#a6bd72'); box(g, -2.6, 1.06, .6, .1, '#2c351c'); if (kit === 'fire') { box(g, -2.8, 1.24, 1, .42, '#8a2f1c'); lamp(g, -2.3, 1.45, .1, '#ffb05a'); } },
    arm: (g) => { tube(g, .3, 0, 2.9, .4, '#a9b6c0'); tube(g, .6, 0, 1.7, .62, '#59656f'); for (let i = 0; i < 6; i++) box(g, .74 + i * .26, -.24, .11, .48, '#12181d'); tube(g, 3, 0, .4, .6, '#59656f'); box(g, 3.14, -.3, .08, .6, '#05080b'); box(g, -1.2, -.7, 1.7, 1.4, lg(g, 0, -.7, 0, .7, '#8aa85a', '#3a4a22')); vent(g, -1, -.36, .6, .7, 4); },
    feed: (g, s) => { disc(g, -.4, s * .95, .74, '#141a10'); disc(g, -.4, s * .95, .64, '#7d9350'); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; disc(g, -.4 + Math.cos(t) * .4, s * .95 + Math.sin(t) * .4, .13, '#e8c25a'); } disc(g, -.4, s * .95, .13, '#1c2414'); } },
  // solid slugs drop from a magazine over the breech, one magazine per barrel
  rail: { col: '#5aa9ea', reach: 4.2, sub: .58,
    mount: (g) => { poly(g, [[-2.1, 1.75], [-1.5, .5], [1.5, .5], [2.1, 1.75]], lg(g, 0, .5, 0, 1.8, '#4f6172', '#182029')); box(g, -2.3, 1.62, 4.6, .24, '#33404b'); [-1.2, -.4, .4, 1.2].forEach(x => { box(g, x - .26, 1.2, .52, .36, '#0b141c'); box(g, x - .16, 1.28, .32, .2, '#8fd4ff'); }); glow(g, 0, 1.1, 1.8, '#4aa8ff', .35); },
    arm: (g) => { rack(g, -1); box(g, -1.35, -.5, 1.4, 1, lg(g, 0, -.5, 0, .5, '#7f93a5', '#26323d')); for (let i = 0; i < 3; i++) { box(g, .3 + i * .3, -.62, .17, 1.24, '#c98a4a'); box(g, .3 + i * .3, -.62, .17, .26, '#ffd2a0'); } for (const y of [-.36, .36]) tube(g, .2, y, 4, .26, '#a9bccb'); box(g, .2, -.17, 4, .34, '#0b2030'); g.save(); g.globalCompositeOperation = 'lighter'; box(g, .3, -.06, 3.9, .12, '#7cc7ff'); g.restore(); for (let i = 0; i < 4; i++) box(g, 1.55 + i * .72, -.6, .17, 1.2, '#4c5a66'); glow(g, 4.2, 0, .8, '#7cc7ff', .9); },
    feed: (g, s) => { if (s > 0) rack(g, s); } },
  // loaded from the muzzle: no feed, only bombs that fill the tube
  mortar: { col: '#e0604a', reach: 2.25, sub: .52,
    mount: (g, n, kit) => { leg(g, -1.9, 1.75); leg(g, 1.9, 1.75); box(g, -2.1, 1.5, 4.2, .36, lg(g, 0, 1.5, 0, 1.86, '#7a868f', '#252d34')); bolts(g, [[-1.8, 1.68], [-1.1, 1.68], [1.1, 1.68], [1.8, 1.68]], .07); bomb(g, 1.6, 1.86, kit === 'wide' ? 1.25 : .92); if (kit === 'cluster') for (const x of [1.72, 2.06, 2.36]) disc(g, x, 1.32, .13, '#ffb566'); if (n > 1) { bomb(g, -2.72, 1.86, .48); bomb(g, -2.2, 1.86, .48); } },
    arm: (g) => { tube(g, .1, .68, 1.3, .16, '#c9d2d9'); tube(g, -.9, 0, 3, 1.04, '#a04334'); collar(g, -.9, 0, .3, 1.2); collar(g, .7, 0, .28, 1.2); collar(g, 1.85, 0, .34, 1.28); box(g, 2.16, -.42, .07, .84, '#05080b'); },
    feed: () => {} },
  // no rounds: power up from the earth, and one more cable for each side barrel
  ion: { col: '#9a68f0', reach: 3.8, sub: .62,
    mount: (g) => { g.beginPath(); g.moveTo(-2.7, 1.85); g.bezierCurveTo(-1.8, .3, 1.8, .3, 2.7, 1.85); g.fillStyle = lg(g, 0, .6, 0, 1.9, '#4b4a5c', '#15161d'); g.fill(); [-1.5, 0, 1.5].forEach(x => { box(g, x - .22, 1.22, .44, .4, '#120d1e'); lamp(g, x, 1.42, .1, '#b98cff'); }); for (const s of [-1, 1]) { seam(g, [[.8 * s, .5], [1.9 * s, .3], [2.2 * s, 1.5]], '#2c2440', .22); seam(g, [[.8 * s, .5], [1.9 * s, .3], [2.2 * s, 1.5]], '#7d5bb8', .08); } },
    arm: (g) => { tube(g, .2, 0, 2.8, .4, '#8f86a8'); for (let i = 0; i < 6; i++) { const w = 1.25 - i * .09; box(g, .75 + i * .38, -w / 2, .19, w, lg(g, 0, -w / 2, 0, w / 2, '#d9c4ff', '#7a4bd0', '#2a1850')); } disc(g, 3.35, 0, .48, '#e9dcff'); ring(g, 3.35, 0, .48, '#7a4bd0', .1); glow(g, 3.35, 0, 1.5, '#a56cff', .95); },
    feed: (g, s) => { box(g, -.9, -.45, 1.2, .9, lg(g, 0, -.45, 0, .45, '#8f86a8', '#2a2438')); const p = [[-.8, 0], [-1.5, -s * .2], [-1.5, -s * 1.1], [-.6, -s * 1.5]]; seam(g, p, '#2c2440', .3); seam(g, p, '#7d5bb8', .11); } },
};
/* Kits: a different barrel, with ammunition at the mount to match (above). */
const kits = {
  standard: {
    heavy: { reach: 4.1, arm: g => { tube(g, -1.75, 0, 1.3, 1, '#6c7883'); box(g, -1.9, -.62, .3, 1.24, '#2b343c'); tube(g, .4, -.02, 3.1, .78, '#d5a23a'); tube(g, .5, .62, 1.8, .24, '#c9d2d9'); collar(g, .5, 0, .7, 1.06); collar(g, 1.9, 0, .26, .96); tube(g, 3.3, 0, .8, 1.1, '#59656f'); [3.5, 3.78].forEach(x => box(g, x, -.6, .12, 1.2, '#05080b')); } },
    scatter: { reach: 3.6, arm: g => { tube(g, -1.75, 0, 1.3, .8, '#6c7883'); box(g, -1.9, -.5, .3, 1, '#2b343c'); for (const a of [-.16, .16, 0]) { g.save(); g.translate(.5, 0); g.rotate(a); tube(g, 0, 0, 3, .3, '#d5a23a'); collar(g, 2.75, 0, .28, .44); box(g, 3, -.13, .06, .26, '#05080b'); g.restore(); } collar(g, .5, 0, .8, .96); collar(g, 1.6, 0, .24, 1); } },
  },
  auto: {
    spin: { reach: 3.5, arm: g => { for (const y of [-.36, .36, -.12, .12]) tube(g, .3, y, 3.05, .2, '#a9b6c0'); [1, 2.1, 3].forEach(x => { disc(g, x, 0, .02, '#000'); box(g, x, -.54, .2, 1.08, lg(g, 0, -.54, 0, .54, '#8b99a4', '#2b343c')); }); box(g, 3.34, -.46, .06, .92, '#05080b'); box(g, -1.2, -.7, 1.7, 1.4, lg(g, 0, -.7, 0, .7, '#8aa85a', '#3a4a22')); ring(g, -.35, 0, .42, '#1c2414', .16); disc(g, -.35, 0, .16, '#e8c25a'); } },
    fire: { reach: 3.4, arm: g => { guns.auto.arm(g); tube(g, .5, .52, 1.7, .3, '#8a2f1c'); collar(g, .7, .52, .14, .38); collar(g, 1.9, .52, .14, .38); glow(g, 3.45, 0, .6, '#ff8a3a', .9); } },
  },
  rail: {
    lance: { reach: 5, arm: g => { rack(g, -1); box(g, -1.35, -.5, 1.4, 1, lg(g, 0, -.5, 0, .5, '#7f93a5', '#26323d')); for (let i = 0; i < 4; i++) { box(g, .3 + i * .28, -.56, .16, 1.12, '#c98a4a'); box(g, .3 + i * .28, -.56, .16, .24, '#ffd2a0'); } for (const y of [-.32, .32]) tube(g, .2, y, 4.8, .2, '#a9bccb'); box(g, .2, -.15, 4.7, .3, '#0b2030'); g.save(); g.globalCompositeOperation = 'lighter'; box(g, .3, -.05, 4.6, .1, '#bfe4ff'); g.restore(); for (let i = 0; i < 5; i++) box(g, 1.7 + i * .7, -.48, .14, .96, '#4c5a66'); glow(g, 5, 0, .8, '#7cc7ff', .9); } },
    slug: { reach: 3.4, arm: g => { rack(g, -1); box(g, -1.35, -.66, 1.5, 1.32, lg(g, 0, -.66, 0, .66, '#7f93a5', '#26323d')); for (const y of [-.52, .52]) tube(g, .1, y, 3.3, .36, '#a9bccb'); box(g, .1, -.32, 3.2, .64, '#0b2030'); for (let i = 0; i < 5; i++) { box(g, .35 + i * .5, -.84, .28, 1.68, '#c98a4a'); box(g, .35 + i * .5, -.84, .28, .34, '#ffd2a0'); } box(g, 3.1, -.8, .3, 1.6, '#4c5a66'); glow(g, 3.4, 0, 1, '#7cc7ff', .9); } },
  },
  mortar: {
    wide: { reach: 2.1, arm: g => { tube(g, .1, .9, 1.2, .18, '#c9d2d9'); tube(g, -.9, 0, 2.8, 1.45, '#a04334'); collar(g, -.9, 0, .34, 1.64); collar(g, .5, 0, .3, 1.62); collar(g, 1.65, 0, .38, 1.72); box(g, 2, -.6, .07, 1.2, '#05080b'); } },
    cluster: { reach: 2.3, arm: g => { guns.mortar.arm(g); for (const y of [-.36, 0, .36]) disc(g, 2.2, y, .15, '#ffb566'); [0, .3, .6].forEach(x => box(g, x - .3, -.5, .1, 1, '#ffb566')); } },
  },
  ion: {
    arc: { reach: 3.9, arm: g => { tube(g, .2, 0, 2.3, .4, '#8f86a8'); for (let i = 0; i < 4; i++) { const w = 1.25 - i * .09; box(g, .75 + i * .38, -w / 2, .19, w, lg(g, 0, -w / 2, 0, w / 2, '#d9c4ff', '#7a4bd0', '#2a1850')); } for (const y of [-.72, 0, .72]) { seam(g, [[2.4, y * .3], [3.1, y], [3.75, y * .8]], '#8f86a8', .16); disc(g, 3.8, y * .8, .17, '#e9dcff'); } seam(g, [[3.8, -.57], [3.62, -.3], [3.95, -.2], [3.8, 0], [3.62, .25], [3.95, .35], [3.8, .57]], '#fff', .07); glow(g, 3.75, 0, 1.4, '#a56cff', .95); } },
    short: { reach: 3.5, arm: g => { tube(g, .2, 0, 2.6, .44, '#8f86a8'); for (let i = 0; i < 3; i++) box(g, .8 + i * .5, -.62, .3, 1.24, lg(g, 0, -.62, 0, .62, '#d9c4ff', '#7a4bd0', '#2a1850')); g.beginPath(); g.arc(4.1, 0, 1.5, 2.3, TAU - 2.3); g.strokeStyle = '#120d1e'; g.lineWidth = .42; g.stroke(); g.strokeStyle = '#b9a6e6'; g.lineWidth = .24; g.stroke(); disc(g, 3.3, 0, .24, '#e9dcff'); glow(g, 3.4, 0, 1.4, '#a56cff', .95); } },
  },
};
const armOf = (type, kit) => kits[type]?.[kit] || guns[type];
/** Every kit that has a drawing, for the test that says every kit must. */
export const KIT_ART = Object.fromEntries(Object.entries(kits).map(([t, k]) => [t, Object.keys(k)]));
/** How far a gun reaches from the ball's centre, in ball radii. */
export const gunReach = (type, kit) => armOf(type, kit).reach;
/* An open magazine of slugs, sized to pass between the rails. */
function rack(g, s) { const y = s < 0 ? -2.05 : .6; box(g, -.62, y, .62, 1.45, '#26323d'); for (let i = 0; i < 4; i++) { box(g, -.54, y + .1 + i * .34, .46, .26, '#c3ccd4'); box(g, -.54, y + .1 + i * .34, .12, .26, '#c98a4a'); } }

export const GUN_REACH = Object.fromEntries(Object.entries(guns).map(([k, v]) => [k, v.reach]));

/** The mount, its shadow and its ready ammunition; `n` barrels decides whether
 *  the small rounds are there too. */
export function drawMount(g, type, r, n = 1, kit) {
  g.save(); g.scale(r, r);
  g.beginPath(); g.ellipse(0, 1.86, 2.9, .34, 0, 0, TAU); g.fillStyle = 'rgba(3,5,8,.55)'; g.fill();
  guns[type].mount(g, n, kit);
  g.restore();
}
/** The arm at the origin, pointing along +x. `offs` are the extra barrels'
 *  lateral offsets in the same pixels as `r`, read from the engine, so each is
 *  drawn exactly where its rounds leave. */
export function drawArm(g, type, r, offs = [], kit) {
  const G = guns[type], arm = armOf(type, kit).arm;
  g.save(); g.scale(r, r);
  for (const off of offs) {
    g.save(); g.translate(.1, off / r); g.scale(G.sub * 1.15, G.sub);
    G.feed(g, Math.sign(off)); arm(g); g.restore();
  }
  arm(g);
  if (offs.length) {
    // the yoke that ties them to the main barrel
    const x = type === 'mortar' ? 1.05 : 1.3, lo = Math.min(0, ...offs) / r, hi = Math.max(0, ...offs) / r;
    plate(g, x, lo - .28, .3, hi - lo + .56, '#77848f', .07);
    bolts(g, offs.map(o => [x + .15, o / r]), .08);
  }
  g.restore();
}
/* What makes the ball part of the gun rather than a bead laid over it (v78):
   the barrel is gripped by a steel socket bolted to the ball, and the ball sits
   down inside a cradle on the mount. The socket is solid and drawn over the
   barrel's root, so it never reads as a hole. `GRIP` is half the barrel's width
   where it leaves the socket, coils included. */
const GRIP = { standard: .44, auto: .4, rail: .64, mortar: .62, ion: .6 };
const KIT_GRIP = { heavy: .57, scatter: .52, spin: .55, lance: .58, slug: .8, wide: .8 };
const gripOf = (type, kit) => KIT_GRIP[kit] || GRIP[type];
/** The socket, pointing along +x: a flange on the ball, a tapering cup, and a
 *  lip round the barrel. The lip goes red while the gun is locked. */
function drawSocket(g, r, grip, locked) {
  g.save(); g.scale(r, r);
  const foot = Math.min(.93, grip + .2), lip = grip + .08;
  // one slice of the cup, rounded towards us at both ends because it is a ring
  const slice = (x0, h0, x1, h1, f, c = .17) => {
    g.beginPath(); g.ellipse(x0, 0, c, h0, 0, Math.PI / 2, Math.PI * 1.5); g.lineTo(x1, -h1);
    g.ellipse(x1, 0, c * .55, h1, 0, Math.PI * 1.5, Math.PI / 2, true); g.closePath(); g.fillStyle = f; g.fill();
  };
  const steel = (h, k = 0) => lg(g, 0, -h, 0, h, mix('#8b98a3', '#05080c', k), mix('#e6ebee', '#05080c', k), mix('#7b8893', '#05080c', k), mix('#39444e', '#05080c', k), mix('#1c242b', '#05080c', k));
  g.save(); g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.clip();
  slice(.38, foot + .09, 1, foot + .09, 'rgba(4,7,10,.5)', .24);       // its shade on the ball
  g.restore();
  slice(.42, foot + .03, .62, foot + .03 - .06, '#05080b'); slice(.44, foot, .6, foot - .05, steel(foot, .18));      // flange
  slice(.6, foot - .07, 1.04, lip + .03, '#05080b'); slice(.62, foot - .1, 1.02, lip, steel(foot, 0));               // cup
  slice(1, lip + .07, 1.2, lip + .07, '#05080b', .12); slice(1.02, lip + .04, 1.18, lip + .04, locked ? '#ff4a32' : steel(lip, .1), .12);   // lip
  for (const k of [-.72, -.26, .26, .72]) { const x = .44 - .17 * Math.sqrt(1 - k * k) + .08; disc(g, x, k * foot, .05, '#05080b'); disc(g, x, k * foot, .034, '#dfe5e9'); }
  g.restore();
}
/** The cradle: a steel cup round the lower half, hinged at both sides. */
function drawCradle(g) {
  const A = .2, R = 1.16, x = Math.cos(A) * R, y = Math.sin(A) * R;
  const cup = (dy) => { g.beginPath(); g.arc(0, 0, R, A, Math.PI - A); g.quadraticCurveTo(0, y + dy, x, y); };
  // the shade the cup's lip throws up the ball
  g.save(); g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.clip(); cup(.62); g.fillStyle = 'rgba(4,7,10,.45)'; g.fill(); g.restore();
  cup(.95); g.fillStyle = lg(g, -R, 0, R, 0, '#4a5660', '#8b98a3', '#59656f', '#222a31'); g.fill();
  g.strokeStyle = '#05080b'; g.lineWidth = .06; g.stroke();
  g.beginPath(); g.moveTo(-x, y); g.quadraticCurveTo(0, y + .95, x, y); g.strokeStyle = '#c3ccd4'; g.lineWidth = .07; g.stroke();
  for (const s of [-1, 1]) { disc(g, s * 1.07, .16, .23, '#05080b'); disc(g, s * 1.07, .16, .18, '#77848f'); disc(g, s * 1.07 - .03, .12, .07, '#d5dbe0'); }
}
/** The ball. Locked, it goes dull and shows a red ring until it has cooled. */
export function drawGunBall(g, type, r, locked = false) {
  const col = guns[type].col;
  orb(g, 0, 0, r, locked ? mix(col, '#26323a', .7) : col);
  g.save(); g.scale(r, r);
  if (type === 'standard') { box(g, -.72, -1.2, .16, .5, dark); box(g, -1, -1.5, .62, .4, '#59656f'); box(g, -1, -1.5, .62, .08, '#a9b6c0'); disc(g, -.36, -1.3, .15, '#9fe6ff'); }
  if (locked) ring(g, 0, 0, .9, '#ff4a32', .14);
  drawCradle(g);
  g.restore();
}
/** The autocannon's belt, hanging from its box to a receiver that turns. */
function drawBelt(g, r, a) {
  const x0 = -2.3 * r, y0 = .74 * r, x1 = Math.cos(a) * -.75 * r, y1 = Math.sin(a) * -.75 * r;
  for (let i = 0; i <= 7; i++) {
    const t = i / 7, u = 1 - t;
    const x = u * u * x0 + 2 * u * t * (-2 * r) + t * t * x1, y = u * u * y0 + 2 * u * t * (-.1 * r) + t * t * y1;
    box(g, x - r * .19, y - r * .07, r * .38, r * .14, '#e8c25a'); box(g, x + r * .1, y - r * .07, r * .09, r * .14, '#c3ccd4');
  }
}
/** A whole gun at the origin, aimed along `a`. `put(name, half, paint)` lets the
 *  shell swap in cached layers; without it everything is drawn. `kick` is how
 *  far the arm is thrown back, 0 to 1. */
export function drawGun(g, type, r, a, offs = [], { put, locked = false, kick = 0, kit } = {}) {
  const lay = put || ((name, half, paint) => paint(g));
  const n = offs.length + 1, up = Math.cos(a) < 0 ? -1 : 1;
  lay(`mount:${n}`, r * 3.2, c => drawMount(c, type, r, n, kit));
  if (type === 'auto') drawBelt(g, r, a);
  g.save(); g.rotate(a); g.scale(1, up); g.translate(-kick * r * .5, 0);   // keep the light on top
  const mine = offs.map(o => o * up);
  lay(`arm:${mine}`, r * 5.8, c => drawArm(c, type, r, mine, kit));
  g.restore();
  lay(`ball:${locked ? 1 : 0}`, r * 1.8, c => drawGunBall(c, type, r, locked));
  g.save(); g.rotate(a); g.scale(1, up);       // fixed to the ball, so the barrel slides in it
  lay(`socket:${locked ? 1 : 0}`, r * 1.4, c => drawSocket(c, r, gripOf(type, kit), locked));
  g.restore();
}

/** The battery's searchlight, hung on the front of the middle gun's cradle:
 *  there is always one there, and it is where the aim is measured from. */
export function drawLens(g, r) {
  g.save(); g.scale(r, r);
  disc(g, 0, .86, .42, '#1c242b'); ring(g, 0, .86, .37, '#a9b6c0', .1); disc(g, 0, .86, .27, '#eaf4ff'); glow(g, 0, .86, 1.1, '#bcdcff', .7);
  g.restore();
}
const MUZZLE = { standard: '#ffd08a', auto: '#d6f0a8', rail: '#8fd4ff', mortar: '#ffb08a', ion: '#c79cff' };
export function drawMuzzle(g, type, r) { glow(g, 0, 0, r, MUZZLE[type], 1); disc(g, 0, 0, r * .16, '#ffffff'); }

/* ---------- rounds ----------

   What a round looks like is the gun's; what colour it is stays the engine's,
   since that says how hot the battery was running when it left. Batched by
   both: at deep tiers there are eighty of them. */
const SHAPE = {
  standard: { tail: 5.5, w: 1.5, head: 1.15 },
  auto: { tail: 6, w: 1.15, head: 0 },
  rail: { tail: 17, w: .95, head: .7 },
  mortar: { tail: 3.4, w: 1.9, head: 1.9 },
  ion: { tail: 2.2, w: 2.2, head: 1.35 },
};
export function drawRounds(g, shots, armAt = 1) {
  const groups = new Map();
  for (const p of shots) {
    const key = p.gun + p.col;
    let l = groups.get(key);
    if (!l) groups.set(key, l = []);
    l.push(p);
  }
  g.save();
  for (const list of groups.values()) {
    const { gun, col } = list[0], S = SHAPE[gun] || SHAPE.standard;
    // a lobbed bomb is nearer the camera at the top of its arc
    const size = (p) => p.arc ? p.r * (1 + .55 * Math.sin(Math.PI * Math.min(1, p.travelled / (armAt * 1.6)))) : p.r;
    const tails = (len, from = 0) => { g.beginPath(); for (const p of list) { const m = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / m, uy = p.vy / m, r = size(p); g.moveTo(p.x - ux * r * len, p.y - uy * r * len); g.lineTo(p.x - ux * r * from, p.y - uy * r * from); } };
    const w = size(list[0]) * S.w;
    g.lineCap = 'round'; g.strokeStyle = col;
    g.globalCompositeOperation = 'lighter';
    tails(S.tail); g.globalAlpha = .2; g.lineWidth = w * 2.6; g.stroke();
    g.globalAlpha = gun === 'mortar' ? .3 : .75; g.lineWidth = w; g.stroke();
    if (gun === 'auto' || gun === 'rail') { tails(S.tail * .4); g.globalAlpha = 1; g.strokeStyle = '#ffffff'; g.lineWidth = w * .55; g.stroke(); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const dots = (k, fill) => { g.beginPath(); for (const p of list) { const r = size(p) * S.head * k; g.moveTo(p.x + r, p.y); g.arc(p.x, p.y, r, 0, TAU); } g.fillStyle = fill; g.fill(); };
    if (!S.head) continue;
    if (gun === 'mortar') { dots(1.25, col); dots(1, '#241310'); dots(.42, col); }
    else { if (gun === 'ion') { g.globalAlpha = .35; dots(1.9, col); g.globalAlpha = 1; } dots(1, col); dots(.55, '#ffffff'); }
  }
  g.restore();
}
/** A craft on fire. Drawn once, then scaled and flickered. */
export function drawFire(g, r) {
  for (const [x, h, w] of [[-.42, .7, .3], [.4, .8, .3], [0, 1, .42]]) {
    poly(g, [[r * (x - w / 2), r * .3], [r * (x - w * .3), -r * h * .4], [r * x, -r * h * .85], [r * (x + w * .35), -r * h * .35], [r * (x + w / 2), r * .3]], '#ff7a2a');
    poly(g, [[r * (x - w / 4), r * .3], [r * x, -r * h * .45], [r * (x + w / 4), r * .3]], '#ffe08a');
  }
  glow(g, 0, 0, r, '#ff8a3a', .7);
}
/** A shell burst: smoke with a light in it. Drawn once, then scaled and faded. */
export function drawPuff(g, r) {
  const n = seeded(5);
  for (let i = 0; i < 9; i++) { const a = n() * TAU, d = n() * r * .5; disc(g, Math.cos(a) * d, Math.sin(a) * d, r * .42, 'rgba(34,32,44,.42)'); }
  glow(g, 0, 0, r, '#ff9a4a', .8);
}

/* ---------- the sky, the city and the line you hold ----------

   Ten waves a chapter: dusk, night, then a burning dawn, and round again. */
export const HOURS = [
  { name: 'Dusk', sky: [[0, '#050a18'], [.42, '#12243d'], [.62, '#4a3a54'], [.71, '#b8604a'], [.745, '#e09a62']], stars: .6, city: '#171a2b', far: '#2a2337', lit: .55, smoke: '24,26,42' },
  { name: 'Night', sky: [[0, '#02050d'], [.4, '#081526'], [.66, '#122a3e'], [.745, '#23485a']], stars: 1, city: '#0b131e', far: '#122230', lit: .8, smoke: '10,20,32' },
  { name: 'Burning dawn', sky: [[0, '#0f0a1c'], [.35, '#2c1c33'], [.58, '#642f38'], [.69, '#b84a34'], [.745, '#f0b060']], stars: .15, city: '#1b1216', far: '#3a2024', lit: .35, smoke: '40,20,22', fire: true },
];
export const hourFor = (wave) => Math.floor(wave / 10) % HOURS.length;

/* The last stretch of the lane is an alarm, so it is dark until there is
   something to warn about: always lit, it read as a fault (v76 feedback).
   It starts as the front of a column turns on to the bottom row, a few seconds
   out at any wave, and is full once the front is on the stretch itself. */
const ALARM_LEN = 190, ALARM_FROM = 678;
/** 0 while every column is far off, then .35 up to 1. `front` is the furthest
 *  any column has got along the path. */
export function laneAlarm(front, pathLen) {
  const left = pathLen - front;
  if (left > ALARM_FROM) return 0;
  return Math.min(1, .35 + .65 * (ALARM_FROM - left) / (ALARM_FROM - ALARM_LEN));
}
/** `t` is seconds, for the pulse; null holds it steady for reduced motion. */
export function drawLaneAlarm(g, path, pathLen, atS, k, t) {
  if (!k) return;
  const beat = t === null ? 1 : .7 + .3 * Math.sin(t * 9);
  for (let s = Math.ceil((pathLen - ALARM_LEN) / 21) * 21; s < pathLen - 30; s += 21) {
    const p = atS(path, pathLen, s + .01);
    disc(g, p.x, p.y, 2 + k * beat, `rgba(255,120,84,${(k * (.5 + .5 * beat)).toFixed(3)})`);
    glow(g, p.x, p.y, 8 + 7 * k * beat, '#ff6b4d', .6 * k * beat);
  }
}

/** Everything on the board that never moves. `path` is the engine's. */
export function paintField(g, L, path, pathLen, atS, hour) {
  const { W, H, FLOOR } = L, T = HOURS[hour], r = seeded(7);
  const ground = L.CANNON_Y - 6;
  const sky = g.createLinearGradient(0, 0, 0, H);
  for (const [o, c] of T.sky) sky.addColorStop(o, c);
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 170; i++) { const x = r() * W, y = r() * 560, k = r(); disc(g, x, y, k < .12 ? 1.5 : .8, `rgba(220,232,255,${(r() * .75 * T.stars * (1 - y / 700)).toFixed(3)})`); }
  // smoke banks catching the light
  for (let i = 0; i < 30; i++) {
    const x = r() * W, y = 640 + r() * 190, k = 40 + r() * 80, l = g.createRadialGradient(0, 0, 0, 0, 0, k);
    l.addColorStop(0, `rgba(${T.smoke},.34)`); l.addColorStop(1, `rgba(${T.smoke},0)`);
    g.save(); g.translate(x, y); g.scale(1.7, .4); disc(g, 0, 0, k, l); g.restore();
  }

  paintMothership(g);

  // the flight lane: beacons rather than a pipe. `drawLaneAlarm` reddens the end
  for (let s = 0; s < pathLen - 30; s += 21) { const p = atS(path, pathLen, s + .01); disc(g, p.x, p.y, 1.9, 'rgba(150,190,230,.4)'); }

  // the far ridge and the city you are covering
  const crest = (x) => ground - 26 - 18 * (1 - ((x - W / 2) / (W / 2)) ** 2);
  g.fillStyle = T.far; g.beginPath(); g.moveTo(0, crest(0)); g.quadraticCurveTo(W / 2, crest(W / 2) - 18, W, crest(W)); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  for (let i = 0; i < 58; i++) {
    const x = i * 10.6 + r() * 5, y = crest(x), h = 8 + r() * 30 * (1 - Math.abs(x - W / 2) / 480);
    box(g, x, y - h, 8.5, h + 22, T.city);
    if (r() < .12) box(g, x + 4, y - h - 9, 1, 9, T.city);
    for (let k = 0; k < 4; k++) if (r() < T.lit) box(g, x + 1.5 + r() * 4.5, y - h + 4 + r() * h, 1.6, 2, '#ffd08a');
    if (T.fire && r() < .14) glow(g, x + 4, y - h, 34, '#ff6a2c', .75);
  }

  // the near ridge the guns stand on
  g.fillStyle = lg(g, 0, ground, 0, H, '#1e1d29', '#0e1018', '#07090e');
  g.beginPath(); g.moveTo(0, ground + 14); g.bezierCurveTo(W * .23, ground - 4, W * .4, ground + 6, W * .52, ground + 1); g.bezierCurveTo(W * .67, ground - 4, W * .82, ground + 4, W, ground + 12); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  // sandbags mark where a thumb can rest
  const top = H - L.THUMB;
  for (let j = 0; j < 2; j++) for (let i = -1; i < 12; i++) {
    const x = i * 55 + (j ? 27 : 0) + 27, y = top + 16 + j * 19;
    g.beginPath(); g.ellipse(x, y, 29, 11.5, 0, 0, TAU); g.fillStyle = lg(g, 0, y - 11, 0, y + 11, '#3f3c49', '#15151d'); g.fill();
    seam(g, [[x - 20, y + 2], [x + 20, y + 2]], 'rgba(0,0,0,.25)', 1);
  }
}

/* The ship the column comes out of: slab hull, turrets, running lights, and the
   open bay directly over the start of the lane. */
function paintMothership(g) {
  g.save(); g.translate(0, -34); g.scale(1.15, 1.15);
  poly(g, [[-10, -6], [318, -6], [262, 46], [-10, 62]], lg(g, 0, 0, 0, 62, '#0d1622', '#2a3e56'));
  poly(g, [[-10, 62], [262, 46], [226, 68], [-10, 88]], '#060b12');
  for (let i = 0; i < 9; i++) seam(g, [[i * 31, -6], [i * 31 - 9, 60 - i * 1.8]], 'rgba(3,7,12,.8)', 1.2);
  for (let i = 0; i < 6; i++) plate(g, 84 + i * 27, 31, 17, 8, i % 2 ? '#2c4058' : '#1d2c3e', 1.4);
  for (const x of [112, 168, 214]) { plate(g, x, 41, 20, 7, '#3a5068', 1.2); box(g, x + 19, 43, 13, 1.6, '#a9b6c0'); }
  seam(g, [[-10, 62], [262, 46], [318, -6]], '#7e9ab4', 1.4);
  for (let i = 0; i < 17; i++) box(g, 8 + i * 14, 52 - i * .8, 5, 2, i % 4 ? '#ffcf8a' : '#ff6b4d');
  for (let i = 0; i < 9; i++) seam(g, [[72 + i * 17, 70 - i * 1.4], [80 + i * 17, 78 - i * 1.6]], '#1a2836', 2);
  hazard(g, 13, 57, 54, 5, 7); poly(g, [[15, 63], [65, 60], [61, 80], [18, 82]], '#ffd9a0');
  glow(g, 40, 73, 46, '#ffb05c', .7);
  g.restore();
}

/** The searchlight: where the battery is looking, with the edge a wall gives it.
 *  `rays` are straight runs `{ x, y, a, len, w0, w1, k }`. */
export function drawSearchlight(g, rays) {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const { x, y, a, len, w0, w1, k } of rays) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = lg(g, 0, 0, len, 0, `rgba(190,220,255,${.15 * k})`, `rgba(190,220,255,${.045 * k})`);
    for (const e of [1, .72, .46, .22]) poly2(g, [[0, -w0 * e], [len, -w1 * e], [len, w1 * e], [0, w0 * e]]);
    g.restore();
  }
  g.restore();
}
const poly2 = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
