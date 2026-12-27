import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from './engine.js';

const L = E.LAYOUT;

function world(opts = {}) {
  const w = E.createWorld({ seed: 7, ...opts });
  w.running = true;
  return w;
}
/** Put a chosen plate in play. */
function hand(w, type, at = {}) {
  w.plate = { id: w.nextId++, type, rot: 0, x: 4, y: 0, ...at };
  w.lowest = w.plate.y; w.resets = 0; w.rest = 0; w.acc = 0;
  return w.plate;
}
/** Fill a row except for the given columns. */
const fill = (w, y, ...gaps) => { w.grid[y] = w.grid[y].map((_, x) => (gaps.includes(x) ? 0 : 999)); };
const run = (w, secs, dt = 1 / 60) => { for (let t = 0; t < secs - 1e-9; t += dt) E.step(w, dt); };
const filled = (w) => w.grid.flat().filter(Boolean).length;
const BOTTOM = L.ROWS - 1;

/* ---------- board and plates ---------- */

test('the well is 11 by 22, and the board derives from it', () => {
  assert.deepEqual([L.COLS, L.ROWS], [11, 22]);
  assert.equal(L.W, 11 * L.CELL + L.SIDE);
  assert.equal(L.H, 22 * L.CELL);
});

test('every plate keeps its size through four turns and comes home', () => {
  const key = (s) => s.map(String).sort().join(' ');
  for (const [type, { n, cells }] of Object.entries(E.PLATES)) {
    for (let r = 0; r < 4; r++) {
      const s = E.shape(type, r);
      assert.equal(new Set(s.map(String)).size, cells.length, type);
      assert.ok(s.every(([x, y]) => x >= 0 && y >= 0 && x < n && y < n), `${type} left its box`);
    }
    assert.equal(key(E.shape(type, 4)), key(cells));
  }
});

test('every plate is one connected piece', () => {
  for (const [type, { cells }] of Object.entries(E.PLATES)) {
    const seen = [cells[0]];
    for (const [x, y] of seen) {
      for (const c of cells) {
        if (!seen.includes(c) && Math.abs(c[0] - x) + Math.abs(c[1] - y) === 1) seen.push(c);
      }
    }
    assert.equal(seen.length, cells.length, type);
  }
});

test('no plate can fill more rows than there are scores for', () => {
  for (const type of Object.keys(E.PLATES)) {
    for (let r = 0; r < 4; r++) {
      assert.ok(new Set(E.shape(type, r).map(c => c[1])).size < E.WELD_SCORE.length, type);
    }
  }
});

test('a plate starts at the top of the well, centred and wholly in view', () => {
  for (let seed = 1; seed < 30; seed++) {
    const cells = E.cellsOf(world({ seed }).plate);
    assert.equal(Math.min(...cells.map(c => c[1])), 0);
    const xs = cells.map(c => c[0]);
    assert.ok(Math.min(...xs) >= 3 && Math.max(...xs) <= 7, String(xs));
  }
});

/* ---------- dealing ---------- */

test('a seed deals the same plates, and different seeds do not', () => {
  const deal = (seed) => {
    const w = world({ seed }), out = [];
    for (let i = 0; i < 30; i++) {
      out.push(w.plate.type);
      w.grid = w.grid.map(r => r.map(() => 0)); w.sea = 0;
      E.drop(w);
    }
    return out.join();
  };
  assert.equal(deal(5), deal(5));
  assert.notEqual(deal(5), deal(6));
});

test('a clock-sized seed deals as varied an opening as a small one', () => {
  const firsts = new Set();
  for (let i = 0; i < 200; i++) firsts.add(E.createWorld({ seed: 1.7e9 + i * 17 }).plate.type);
  assert.equal(firsts.size, 7);
});

test('each bag holds every open plate once, and the awkward ones wait for depth', () => {
  for (const [depth, count] of [[1, 7], [2, 9], [4, 10], [6, 11]]) {
    const w = world();
    w.depth = depth; w.welds = (depth - 1) * E.WELDS_PER_DEPTH; w.bag = [];
    const seen = [];
    for (let i = 0; i < count + 1; i++) {
      w.grid = w.grid.map(r => r.map(() => 0)); w.sea = 0;
      E.drop(w); seen.push(w.next);
    }
    const bag = seen.slice(0, count);
    assert.equal(new Set(bag).size, count, `depth ${depth}`);
    assert.ok(bag.every(t => E.PLATES[t].from <= depth));
  }
});

test('a leak does not change which plates come next', () => {
  const after = (leaky) => {
    const w = world(), out = [];
    for (let i = 0; i < 12; i++) {
      w.grid = w.grid.map(r => r.map(() => 0));
      w.sea = leaky ? 99 : 0;
      E.drop(w); out.push(w.next);
    }
    assert.equal(w.leaks > 0, leaky);
    return out.join();
  };
  assert.equal(after(true), after(false));
});

/* ---------- moving and turning ---------- */

test('a plate slides a column at a time and stops at the walls', () => {
  const w = world();
  hand(w, 'hatch');
  let n = 0;
  while (E.move(w, -1)) n++;
  assert.equal(n, 4);
  assert.equal(w.plate.x, 0);
  n = 0;
  while (E.move(w, 1)) n++;
  assert.equal(n, L.COLS - 2);
});

test('a placed plate blocks a slide', () => {
  const w = world();
  hand(w, 'hatch', { y: 10 });
  w.grid[11][3] = 5;
  assert.equal(E.move(w, -1), false);
  assert.equal(E.move(w, 1), true);
});

test('turning goes both ways', () => {
  const w = world();
  hand(w, 'tee', { y: 5 });
  E.turn(w, 1); assert.equal(w.plate.rot, 1);
  E.turn(w, -1); E.turn(w, -1); assert.equal(w.plate.rot, 3);
});

test('any plate can turn when flat against either wall', () => {
  for (const type of Object.keys(E.PLATES)) {
    for (const side of [-1, 1]) {
      for (let r = 0; r < 4; r++) {
        const w = world();
        hand(w, type, { y: 8, rot: r });
        while (E.move(w, side));
        assert.ok(E.turn(w), `${type} rot ${r} side ${side}`);
        assert.ok(E.fits(w, w.plate));
      }
    }
  }
});

test('a turn with no room is refused and changes nothing', () => {
  const w = world();
  for (let y = 2; y < L.ROWS; y++) fill(w, y, 5);
  hand(w, 'beam', { rot: 1, x: 3, y: 12 });
  assert.deepEqual([...new Set(E.cellsOf(w.plate).map(c => c[0]))], [5]);
  const before = { ...w.plate };
  assert.equal(E.turn(w), false);
  assert.deepEqual(w.plate, before);
});

test('nothing steers before the run starts, during a weld, or after the end', () => {
  const still = (w) => assert.ok(!E.move(w, 1) && !E.turn(w) && !E.lower(w) && !E.drop(w));
  still(E.createWorld());
  const w = world(); w.weld = { rows: [BOTTOM], t: 0 }; still(w);
  const o = world(); o.over = true; still(o);
});

/* ---------- falling and locking ---------- */

test('a plate falls one row per fall time, whatever the frame rate', () => {
  for (const dt of [1 / 120, 1 / 60, 1 / 30]) {
    const w = world();
    hand(w, 'hatch');
    run(w, E.fallTime(1) * 5 + dt, dt);
    assert.equal(w.plate.y, 5, `at ${Math.round(1 / dt)}fps`);
  }
});

test('one long frame does not drop a plate down the well', () => {
  const w = world();
  hand(w, 'hatch');
  E.step(w, 30);
  assert.ok(w.plate.y <= 1);
});

test('it falls faster with depth, down to a floor', () => {
  for (let d = 1; d < 40; d++) assert.ok(E.fallTime(d + 1) <= E.fallTime(d));
  assert.equal(E.fallTime(1), E.START_FALL);
  assert.equal(E.fallTime(40), E.MIN_FALL);
});

test('a resting plate locks after the delay, and moving it starts the delay again', () => {
  const w = world();
  hand(w, 'hatch', { y: BOTTOM - 1 });
  run(w, E.LOCK_DELAY * 0.8);
  assert.ok(E.move(w, 1));
  run(w, E.LOCK_DELAY * 0.8);
  assert.equal(w.placed, 0, 'still in hand');
  run(w, E.LOCK_DELAY * 0.4);
  assert.equal(w.placed, 1);
});

test('a plate cannot be kept up for ever by moving or turning it', () => {
  for (const type of Object.keys(E.PLATES)) {
    const w = world();
    fill(w, BOTTOM, 0, 1, 2);             // a step to climb and fall off
    hand(w, type, { y: 14 });
    let t = 0;
    for (; t < 30 && !w.placed; t += 0.05) {
      E.turn(w); E.move(w, Math.round(t * 20) % 2 ? 1 : -1);
      E.step(w, 0.05);
    }
    assert.ok(w.placed, `${type} was juggled for 30 seconds`);
  }
});

test('lowering by hand stops at rest and does not place the plate', () => {
  const w = world();
  hand(w, 'hatch');
  while (E.lower(w));
  assert.equal(w.plate.y, BOTTOM - 1);
  assert.equal(w.placed, 0);
});

test('a drop lands where the outline says, and pays a point a row', () => {
  const w = world();
  hand(w, 'tee');
  w.grid[15][5] = 9;
  const to = E.landing(w);
  E.drop(w);
  assert.equal(w.score, to.y);
  for (const [x, y] of E.cellsOf(to)) assert.equal(w.grid[y][x], to.id);
});

test('climbing a step and falling off it does not refresh a spent plate', () => {
  const w = world();
  hand(w, 'tee', { y: BOTTOM - 1 });
  w.resets = E.MAX_RESETS; w.rest = 0.3;
  w.plate.y--;                             // as a turn over a lip leaves it
  E.lower(w);
  assert.equal(w.rest, 0.3);
});

/* ---------- welding ---------- */

test('a full row welds, then goes, and what was above comes down', () => {
  const w = world();
  fill(w, BOTTOM, 4, 5);
  w.grid[BOTTOM - 1][0] = 42;
  hand(w, 'hatch');
  E.drop(w);
  assert.deepEqual(w.weld.rows, [BOTTOM]);
  assert.equal(w.plate, null, 'nothing falls while the seam runs');
  run(w, E.WELD_TIME + 0.02);
  assert.equal(w.weld, null);
  assert.equal(w.welds, 1);
  assert.equal(w.grid[BOTTOM][0], 42);
  assert.equal(filled(w), 3, 'the marker and the top half of the hatch');
  assert.ok(w.plate, 'and the next plate is in play');
});

test('rows welded apart from each other both go, and only they do', () => {
  const w = world();
  fill(w, BOTTOM, 5); fill(w, BOTTOM - 1, 5, 6); fill(w, BOTTOM - 2, 5);
  hand(w, 'strut', { rot: 1 });
  E.drop(w);
  assert.deepEqual(w.weld.rows, [BOTTOM - 2, BOTTOM]);
  run(w, E.WELD_TIME + 0.02);
  assert.equal(w.welds, 2);
  assert.equal(w.grid[BOTTOM].filter(Boolean).length, L.COLS - 1);
  assert.equal(w.grid[BOTTOM][6], 0);
  assert.equal(w.grid.length, L.ROWS);
});

test('welding more at once pays more a row, and depth multiplies it', () => {
  for (let i = 2; i < E.WELD_SCORE.length; i++) {
    assert.ok(E.WELD_SCORE[i] / i > E.WELD_SCORE[i - 1] / (i - 1));
  }
  const w = world();
  w.depth = 3; w.welds = 2 * E.WELDS_PER_DEPTH;
  fill(w, BOTTOM, 4, 5);
  hand(w, 'hatch', { y: BOTTOM - 1 });
  E.drop(w); run(w, E.WELD_TIME + 0.02);
  assert.equal(w.score, 300);
});

test('depth rises every so many welds, and says so once', () => {
  const said = [];
  const w = world({ fx: { depth: d => said.push(d) } });
  w.welds = E.WELDS_PER_DEPTH - 1;
  fill(w, BOTTOM, 4, 5);
  hand(w, 'hatch'); E.drop(w); run(w, E.WELD_TIME + 0.02);
  assert.equal(w.depth, 2);
  assert.deepEqual(said, [2]);
});

/* ---------- the sea ---------- */

test('a plate that welds nothing raises the sea, and a weld pumps it down', () => {
  const w = world();
  hand(w, 'hatch'); E.drop(w);
  assert.equal(w.sea, 1);
  w.sea = 5;
  w.grid = w.grid.map(r => r.map(() => 0));
  fill(w, BOTTOM, 4, 5);
  hand(w, 'hatch'); E.drop(w); run(w, E.WELD_TIME + 0.02);
  assert.equal(w.sea, 5 - E.PUMP);
});

test('a full gauge floods one row with one gap, and lifts what stands', () => {
  const w = world();
  w.grid[BOTTOM][0] = 42;
  w.sea = E.leakAt(1) - 1;
  hand(w, 'hatch'); E.drop(w);
  assert.equal(w.leaks, 1);
  assert.equal(w.sea, 0);
  assert.equal(w.grid[BOTTOM - 1][0], 42);
  assert.equal(w.grid[BOTTOM].filter(c => c < 0).length, L.COLS - 1);
  assert.equal(w.grid[BOTTOM].filter(c => c === 0).length, 1);
  assert.equal(w.grid.length, L.ROWS);
});

test('a flooded row can be sealed like any other', () => {
  const w = world();
  w.sea = 99; hand(w, 'hatch', { x: 0 }); E.drop(w);
  const gap = w.grid[BOTTOM].indexOf(0);
  w.grid = w.grid.map((r, y) => (y === BOTTOM ? r : r.map(() => 0)));
  hand(w, 'beam', { rot: 1, x: gap - 2 });
  E.drop(w);
  assert.deepEqual(w.weld.rows, [BOTTOM]);
});

test('the gaps move about', () => {
  const w = world(), gaps = new Set();
  for (let i = 0; i < 40; i++) {
    w.grid = w.grid.map(r => r.map(() => 0));
    w.sea = 99; E.drop(w); gaps.add(w.grid[BOTTOM].indexOf(0));
  }
  assert.ok(gaps.size >= 8, `${gaps.size} columns`);
});

test('the sea is quicker with depth, but never hopeless', () => {
  for (let d = 1; d < 40; d++) assert.ok(E.leakAt(d + 1) <= E.leakAt(d));
  assert.equal(E.leakAt(40), 8);
});

/* ---------- the end ---------- */

test('a stack that reaches the spawn ends the run', () => {
  let ended = 0;
  const w = world({ fx: { over: () => ended++ } });
  for (let y = 2; y < L.ROWS; y++) fill(w, y, 0);
  hand(w, 'hatch'); E.drop(w);
  assert.equal(w.over, true);
  assert.equal(w.running, false);
  assert.equal(ended, 1);
});

test('a leak that pushes the hull over the rim ends the run', () => {
  let ended = 0;
  const w = world({ fx: { over: () => ended++ } });
  w.grid[0][0] = 5; w.sea = 99;
  hand(w, 'hatch'); E.drop(w);
  assert.equal(w.over, true);
  assert.equal(ended, 1);
});

test('reset gives a clean well, and a new seed new plates', () => {
  const w = world();
  for (let i = 0; i < 20; i++) E.drop(w);
  const rev = w.rev;
  E.resetGame(w, 11);
  assert.equal(filled(w), 0);
  assert.deepEqual([w.score, w.welds, w.depth, w.sea, w.placed, w.leaks], [0, 0, 1, 0, 0, 0]);
  assert.ok(w.rev > rev, 'the shell must notice the board changed');
  assert.equal(w.over, false);
});

/* ---------- full runs ---------- */

/** A careful player: tries every turn and column, keeps the stack low, level
 *  and without holes, and drops. It reaches each spot the way a player does,
 *  through turn() and move(). */
function place(w) {
  const start = w.plate;
  let best = null;
  for (let rot = 0; rot < 4; rot++) {
    for (let x = -2; x < L.COLS; x++) {
      const p = { ...start, rot, x };
      if (!E.fits(w, p)) continue;
      while (E.fits(w, { ...p, y: p.y + 1 })) p.y++;
      const g = w.grid.map(r => r.slice());
      for (const [cx, cy] of E.cellsOf(p)) if (cy >= 0) g[cy][cx] = 1;
      const left = g.filter(r => !r.every(Boolean));
      const rows = g.length - left.length;
      let holes = 0, sum = 0, bumps = 0, prev = null;
      for (let c = 0; c < L.COLS; c++) {
        const top = left.findIndex(r => r[c]);
        const h = top < 0 ? 0 : left.length - top;
        if (top >= 0) for (let y = top; y < left.length; y++) if (!left[y][c]) holes++;
        sum += h; if (prev !== null) bumps += Math.abs(h - prev); prev = h;
      }
      const cost = 0.51 * sum + 3.6 * holes + 0.18 * bumps - 0.76 * rows;
      if (!best || cost < best.cost) best = { cost, rot, x };
    }
  }
  if (best) {
    for (let i = 0; i < best.rot; i++) E.turn(w);
    while (w.plate.x !== best.x && E.move(w, best.x - w.plate.x));
  }
  E.drop(w);
}
function play(seed, plates, player) {
  const w = world({ seed });
  while (!w.over && w.placed < plates) {
    if (w.plate && !w.weld) player(w);
    E.step(w, 1 / 30);
  }
  return w;
}

test('a careful player goes deep, and rarely lets the sea in', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const w = play(seed, 200, place);
    assert.equal(w.over, false, `seed ${seed} died at plate ${w.placed}`);
    assert.ok(w.depth >= 6, `seed ${seed} only reached depth ${w.depth}`);
    assert.ok(w.leaks <= 6, `seed ${seed} leaked ${w.leaks} times`);
  }
});

test('dropping everything down the middle does not last', () => {
  const w = play(3, 200, E.drop);
  assert.ok(w.over && w.placed < 30, `lasted ${w.placed} plates`);
});

test('through a whole run the grid keeps its shape and no plate overlaps', () => {
  const w = world({ seed: 21 });
  while (!w.over && w.placed < 150) {
    if (w.plate && !w.weld) place(w);
    assert.equal(w.grid.length, L.ROWS);
    assert.ok(w.grid.every(r => r.length === L.COLS));
    if (w.plate && !w.over) assert.ok(E.fits(w, w.plate));
    if (!w.weld) assert.ok(!w.grid.some(r => r.every(Boolean)), 'a full row was left standing');
    E.step(w, 1 / 30);
  }
});
