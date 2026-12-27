/* The parts both invasion games' machines are built from: plates, bolts, vents,
   lamps, tubes, and the two bodies everything else is bolted to.

   **Invaders are cubes (`hull`) and defenders are spheres (`orb`)**, always.
   Pure drawing: no DOM, no engine, no timers. Machines are drawn in their own
   space, one unit = half the hull or the ball's radius, so one drawing serves
   any size. They are gradient-heavy, so draw them into sprites
   (`makeSprites` in backdrop.js) rather than every frame. */
const TAU = Math.PI * 2;
export const mix = (a, b, t) => { const p = (h, i) => parseInt(h.slice(i, i + 2), 16); return '#' + [1, 3, 5].map(i => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join(''); };
export const lg = (g, x0, y0, x1, y1, ...c) => { const l = g.createLinearGradient(x0, y0, x1, y1); c.forEach((k, i) => l.addColorStop(i / (c.length - 1), k)); return l; };
export const box = (g, x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
export const poly = (g, p, f) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = f; g.fill(); };
export const seam = (g, p, c = 'rgba(4,8,12,.75)', w = .05) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
export const disc = (g, x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = f; g.fill(); };
export const ring = (g, x, y, r, c, w) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
export const glow = (g, x, y, r, c, a = 1) => { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= a; const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, c); l.addColorStop(.35, c + '55'); l.addColorStop(1, c + '00'); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };
/* A raised plate: light on its upper left, shadow on its lower right. */
export const plate = (g, x, y, w, h, c, b = .06) => {
  box(g, x + b * .8, y + b, w, h, 'rgba(3,6,10,.55)');
  box(g, x, y, w, h, lg(g, x, y, x + w, y + h, mix(c, '#ffffff', .24), c, mix(c, '#05080c', .32)));
  box(g, x, y, w, b * .7, 'rgba(255,255,255,.32)'); box(g, x, y, b * .7, h, 'rgba(255,255,255,.16)');
};
export const bolts = (g, pts, r = .045) => pts.forEach(([x, y]) => { disc(g, x + .02, y + .02, r, 'rgba(0,0,0,.6)'); disc(g, x, y, r * .8, '#b9c6cf'); });
export const vent = (g, x, y, w, h, n) => { box(g, x, y, w, h, '#070b10'); for (let i = 0; i < n; i++) box(g, x + .03, y + h * (i + .3) / n, w - .06, h / n * .38, '#4d5c69'); };
export const lamp = (g, x, y, s, c) => { box(g, x - s, y - s, s * 2, s * 2, c); box(g, x - s * .45, y - s * .45, s * .9, s * .9, '#fff'); glow(g, x, y, s * 5, c, .7); };
export const hazard = (g, x, y, w, h, n) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); box(g, x, y, w, h, '#e9b43a'); for (let i = -1; i < n + 1; i++) poly(g, [[x + w * i / n, y + h], [x + w * (i + .5) / n, y + h], [x + w * (i + .5) / n + h, y], [x + w * i / n + h, y]], '#15120c'); g.restore(); };

/* ---------- cubes ---------- */
/* Sides hang down-right in screen space so the light never turns with the
   craft; only the deck turns. `a` is a quarter turn for the deck. */
export function hull(g, x, y, s, a, col, tone, deck, o = {}) {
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

/* ---------- spheres ---------- */
export const orb = (g, x, y, r, col, o = {}) => {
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
export const tube = (g, x, y, l, w, c) => { box(g, x, y - w / 2 - .03, l, w + .06, '#05080b'); box(g, x, y - w / 2, l, w, lg(g, 0, y - w / 2, 0, y + w / 2, mix(c, '#05080c', .25), mix(c, '#ffffff', .6), c, mix(c, '#05080c', .65))); };
export const collar = (g, x, y, l, w) => tube(g, x, y, l, w, '#6c7883');
