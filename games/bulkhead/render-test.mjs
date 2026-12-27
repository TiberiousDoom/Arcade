/* Draw-path and gesture tests: boots the real shell against a real canvas.
   The engine suite proves the rules; this proves the game can be looked at,
   and that one finger can tell it four different things.

   Needs `npm install --no-save jsdom canvas`.
   Run: node --test games/bulkhead/render-test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { bootAndStart, bootGame, wait } from '../../tools/render-harness.mjs';

const SHELL = fileURLToPath(new URL('./bulkhead.html', import.meta.url));

/** A started game on a fixed seed: the shell seeds from the clock. */
async function boot() {
  const g = await bootAndStart(SHELL);
  g.E.resetGame(g.world, 7);
  g.world.running = true;
  return g;
}

/* The harness reports the canvas at its own pixel size, so a column is 44px. */
const COL = 44;
/** A pointer event with its own clock, since a flick is judged by speed. */
function send(g, type, x, y, t, id = 1) {
  const e = new g.window.PointerEvent(type, { clientX: x, clientY: y, pointerId: id, bubbles: true, cancelable: true });
  Object.defineProperty(e, 'timeStamp', { value: t });
  g.window.document.getElementById('cv').dispatchEvent(e);
  return e;
}
/** Press at the first point, travel through the rest, lift at the last. */
function gesture(g, points, id = 1) {
  const [first, ...rest] = points, end = points.at(-1);
  send(g, 'pointerdown', ...first, id);
  for (const p of rest) send(g, 'pointermove', ...p, id);
  send(g, 'pointerup', ...end, id);
}
/** Points along a straight drag, one every 16ms. */
function path(x0, y0, x1, y1, ms, t0 = 1000) {
  const n = Math.max(1, Math.round(ms / 16));
  return Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, t0 + ms * i / n]);
}
const snap = (w) => ({ x: w.plate.x, y: w.plate.y, rot: w.plate.rot, id: w.plate.id });

/* ---------- gestures ---------- */

test('a tap turns the plate and does nothing else', async () => {
  const g = await boot(), w = g.world, a = snap(w);
  gesture(g, [[200, 500, 1000], [203, 502, 1080]]);
  assert.deepEqual(snap(w), { ...a, rot: 1 });
});

test('a drag carries the plate a column per column, both ways', async () => {
  const g = await boot(), w = g.world, a = snap(w);
  gesture(g, path(200, 500, 200 + COL * 3, 505, 400));
  assert.deepEqual(snap(w), { ...a, x: a.x + 3 });
  gesture(g, path(400, 500, 400 - COL * 2, 500, 300));
  assert.deepEqual(snap(w), { ...a, x: a.x + 1 });
});

test('dragged into a wall, it comes back as soon as the finger does', async () => {
  const g = await boot(), w = g.world;
  send(g, 'pointerdown', 200, 500, 1000);
  send(g, 'pointermove', 220, 500, 1016);
  send(g, 'pointermove', 1500, 500, 1100);
  const wall = w.plate.x;
  assert.equal(g.E.move(w, 1), false, 'at the wall');
  send(g, 'pointermove', 1500 - COL, 500, 1200);
  assert.equal(w.plate.x, wall - 1);
});

test('a flick down drops it', async () => {
  const g = await boot(), w = g.world, a = snap(w);
  gesture(g, path(200, 400, 206, 520, 80));
  assert.equal(w.placed, 1);
  assert.notEqual(w.plate.id, a.id);
});

test('a slow drag down lowers it and never places it', async () => {
  const g = await boot(), w = g.world, a = snap(w);
  gesture(g, path(200, 300, 200, 300 + COL * 4, 900));
  assert.equal(w.placed, 0);
  assert.deepEqual(snap(w), { ...a, y: a.y + 4 });
  gesture(g, path(200, 100, 200, 100 + COL * 40, 9000));
  assert.equal(w.placed, 0, 'even held against the floor');
});

test('a fast drag that stops before lifting is not a flick', async () => {
  const g = await boot(), w = g.world;
  gesture(g, [...path(200, 300, 200, 420, 80), [200, 420, 1300]]);
  assert.equal(w.placed, 0);
});

test('a flick still counts when the screen reports the lift late', async () => {
  const g = await boot(), w = g.world;
  gesture(g, [...path(200, 400, 200, 480, 80), [200, 480, 1140]]);
  assert.equal(w.placed, 1);
});

/** A thumb's stroke: slow, fast, slow again, sampled at 60Hz. */
function thumb(dx, dy, ms) {
  const out = [[200, 300, 1000]];
  for (let t = 16.7; t < ms + 16.7; t += 16.7) {
    const u = Math.min(1, t / ms), k = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5;
    out.push([200 + dx * k, 300 + dy * k, 1000 + Math.min(t, ms)]);
  }
  return out;
}

test('a flick that slows as it leaves the glass still drops', async () => {
  // reported on a phone at v61: these only lowered the plate
  for (const [dx, dy, ms] of [[0, 60, 120], [20, 90, 180], [-25, 110, 200], [10, 150, 230]]) {
    const g = await boot();
    gesture(g, thumb(dx, dy, ms));
    assert.equal(g.world.placed, 1, `${dy}px in ${ms}ms`);
  }
});

test('an unhurried pull down is never taken for a flick', async () => {
  for (const [dy, ms] of [[50, 280], [90, 400], [180, 700]]) {
    const g = await boot();
    gesture(g, thumb(4, dy, ms));
    assert.equal(g.world.placed, 0, `${dy}px in ${ms}ms`);
  }
});

test('a quick second tap turns again and cannot zoom the page', async () => {
  const g = await boot(), w = g.world, doc = g.window.document;
  const lift = (el) => {
    const e = new g.window.Event('touchend', { bubbles: true, cancelable: true });
    el.dispatchEvent(e); return e.defaultPrevented;
  };
  for (const t of [1000, 1120, 1240]) {
    gesture(g, [[200, 500, t], [200, 500, t + 50]]);
    assert.ok(lift(doc.getElementById('cv')));
  }
  assert.equal(w.plate.rot, 3);
  assert.ok(!lift(doc.getElementById('menuBtn')), 'a button must keep its click');
});

test('slide into line and flick down can be one movement', async () => {
  const g = await boot(), w = g.world, a = snap(w);
  let landed = null;
  const drop = w.fx.drop;
  w.fx.drop = (rows) => { landed = w.plate.x; drop(rows); };
  gesture(g, [...path(200, 400, 200 + COL * 2, 400, 300), ...path(200 + COL * 2, 405, 200 + COL * 2, 530, 80, 1316)]);
  assert.equal(w.placed, 1);
  assert.equal(landed, a.x + 2);
});

test('a fast sideways swipe slides but never drops', async () => {
  const g = await boot(), w = g.world, a = snap(w);
  gesture(g, path(200, 500, 340, 540, 60));
  assert.equal(w.placed, 0);
  assert.ok(w.plate.x > a.x);
});

test('a finger left over from the last plate cannot drop or turn the next', async () => {
  const g = await boot(), w = g.world;
  send(g, 'pointerdown', 200, 400, 1000);
  g.E.drop(w);                               // the plate locks under the finger
  const a = snap(w);
  for (const p of path(200, 400, 200, 560, 80).slice(1)) send(g, 'pointermove', ...p);
  send(g, 'pointerup', 200, 560, 1080);
  assert.equal(w.placed, 1);
  assert.deepEqual(snap(w), a);
});

test('a second finger can turn while the first is dragging', async () => {
  const g = await boot(), w = g.world, a = snap(w);
  send(g, 'pointerdown', 200, 500, 1000, 1);
  send(g, 'pointermove', 200 + COL, 500, 1050, 1);
  gesture(g, [[450, 700, 1060], [450, 700, 1120]], 2);
  send(g, 'pointermove', 200 + COL * 2, 500, 1150, 1);
  send(g, 'pointerup', 200 + COL * 2, 500, 1400, 1);
  assert.equal(w.plate.rot, 1);
  assert.equal(w.plate.x, a.x + 2);
  assert.equal(w.placed, 0);
});

test('a cancelled touch does nothing when it ends', async () => {
  const g = await boot(), w = g.world, a = snap(w);
  send(g, 'pointerdown', 200, 500, 1000);
  send(g, 'pointercancel', 200, 500, 1050);
  send(g, 'pointerup', 200, 500, 1060);
  assert.deepEqual(snap(w), a);
});

test('the board does not take presses meant for the menu, or while paused', async () => {
  const g = await boot(), w = g.world, doc = g.window.document, a = snap(w);
  doc.getElementById('menuBtn').click();
  const press = new g.window.MouseEvent('pointerdown', { bubbles: true, cancelable: true });
  doc.getElementById('prefShake').dispatchEvent(press);
  assert.equal(press.defaultPrevented, false);
  gesture(g, [[200, 500, 1000], [200, 500, 1050]]);
  let t = 1000;
  for (let i = 0; i < 90; i++) g.frame(t += 16.7);
  assert.deepEqual(snap(w), a, 'paused: nothing turned and nothing fell');
});

test('keys: arrows, Up, Z and Space, and holding Space drops one plate only', async () => {
  const g = await boot(), w = g.world, a = snap(w);
  const key = (code, repeat = false) => {
    const e = new g.window.KeyboardEvent('keydown', { code, repeat, bubbles: true, cancelable: true });
    g.window.dispatchEvent(e); return e;
  };
  key('ArrowRight'); key('ArrowUp'); key('KeyZ'); key('ArrowDown');
  assert.deepEqual(snap(w), { ...a, x: a.x + 1, y: a.y + 1 });
  key('Space'); key('Space', true); key('Space', true);
  assert.equal(w.placed, 1);
  w.over = true; w.running = false;
  assert.equal(key('Space').defaultPrevented, false, 'the banner\'s button keeps Space');
});

/* ---------- drawing ---------- */

test('leaving the app pauses the run', async () => {
  const g = await boot(), doc = g.window.document;
  Object.defineProperty(doc, 'hidden', { value: true, configurable: true });
  doc.dispatchEvent(new g.window.Event('visibilitychange', { bubbles: true }));
  assert.ok(doc.getElementById('menuPanel').classList.contains('on'));
});

test('every plate, every way up, draws falling, placed and as the next one', async () => {
  const g = await boot(), { world: w, E } = g;
  let t = 1000;
  for (const type of Object.keys(E.PLATES)) {
    for (let rot = 0; rot < 4; rot++) {
      w.grid = w.grid.map(r => r.map(() => 0)); w.sea = 0; w.weld = null;
      w.next = type;
      w.plate = { id: w.nextId++, type, rot, x: 4, y: 3 };
      g.frame(t += 16.7);
      E.drop(w);
      g.frame(t += 16.7);
    }
  }
  assert.deepEqual(g.errors, []);
});

test('an outline has no line between a plate\'s own cells', async () => {
  const g = await boot(), { world: w } = g;
  w.grid = w.grid.map(r => r.map(() => 0));
  w.grid[20][2] = w.grid[20][3] = 5;                 // one plate, two cells
  w.grid[20][6] = 6; w.grid[20][7] = 7;              // two plates, side by side
  w.rev++; w.plate = null;
  g.draw();
  const px = (x, y) => [...g.surface.getContext('2d').getImageData(x, y, 1, 1).data];
  const lum = (x) => Math.max(...[-4, -3, -2, 2, 3, 4].map(d => px(x + d, 20 * 44 + 30)[0]));
  assert.ok(lum(7 * 44) > lum(3 * 44) + 40, `between plates ${lum(7 * 44)}, within one ${lum(3 * 44)}`);
});

test('a weld, a flood and a full gauge draw, and the weld pays on the HUD', async () => {
  const g = await boot(), { world: w } = g, doc = g.window.document;
  w.grid[21] = w.grid[21].map((_, x) => (x === 4 || x === 5 ? 0 : 50));
  w.plate = { id: 900, type: 'hatch', rot: 0, x: 4, y: 5 };
  g.E.drop(w);
  let t = 1000;
  for (let i = 0; i < 30; i++) g.frame(t += 16.7);
  assert.equal(doc.getElementById('uiWelds').textContent, '1');
  assert.equal(doc.getElementById('uiScore').textContent, String(w.score));
  w.sea = g.E.leakAt(w.depth) - 1;
  g.frame(t += 16.7);
  g.E.drop(w);
  assert.equal(w.leaks, 1);
  for (let i = 0; i < 30; i++) g.frame(t += 16.7);
  assert.deepEqual(g.errors, []);
});

test('the end says which way the hull was lost, keeps the best, and starts again', async () => {
  const g = await boot(), { world: w } = g, doc = g.window.document;
  let t = 1000;
  g.frame(t += 16.7);
  w.score = 321; w.grid[0][0] = 5; w.sea = 99;
  g.E.drop(w);
  g.frame(t += 16.7);
  assert.match(doc.querySelector('#banner h2').textContent, /sea/i);
  assert.equal(doc.getElementById('uiBest').textContent, String(w.score));
  doc.getElementById('go').click();
  assert.ok(w.running && !w.over && w.score === 0);
  g.frame(t += 16.7);
  while (!w.over) { w.sea = 0; g.E.drop(w); if (w.weld) w.weld = null; }
  g.frame(t += 16.7);
  assert.match(doc.querySelector('#banner h2').textContent, /full/i);
  assert.deepEqual(g.errors, []);
});

test('nothing falls until Begin is pressed', async () => {
  const g = bootGame(SHELL);
  await wait(300);
  const y = g.world.plate.y;
  let t = 1000;
  for (let i = 0; i < 120; i++) g.frame(t += 16.7);
  assert.equal(g.world.plate.y, y);
  assert.deepEqual(g.errors, []);
});

test('a live run played by dropping never throws while drawing', async () => {
  const g = await boot();
  let t = 1000;
  for (let i = 0; i < 1500 && !g.world.over && !g.errors.length; i++) {
    if (i % 25 === 0) { g.E.turn(g.world); g.E.drop(g.world); }
    g.frame(t += 16.7);
  }
  assert.ok(g.world.over);
  assert.deepEqual(g.errors, []);
});
