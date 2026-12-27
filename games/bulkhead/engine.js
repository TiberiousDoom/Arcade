/* Bulkhead — pure logic core.
   No DOM, no canvas, no timers. Randomness is two seeded LCG streams: `seed`
   deals the plates and `leakSeed` places the gaps in flooded rows, so how often
   the hull leaks never changes which plates come next. The shell owns
   rendering, input and the frame loop. */

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ---------- board ---------- */

/** An 11x22 well of 44px cells, with a column beside it for the next plate and
 *  the sea gauge. Portrait only. The side column is there because the well is
 *  taller than a phone's stage: height runs out first, so the width is free. */
export const LAYOUT = {
  COLS: 11, ROWS: 22, CELL: 44, SIDE: 76,
  get WELL() { return this.COLS * this.CELL; },
  get W() { return this.WELL + this.SIDE; },
  get H() { return this.ROWS * this.CELL; },
};

/* ---------- plates ---------- */

/** Each plate is a list of cells in an `n`x`n` box, turned within that box.
 *  `from` is the depth it is first dealt at: the opening is short, forgiving
 *  plates, and the awkward ones arrive as the run goes on. */
export const PLATES = {
  strut:   { n: 3, from: 1, cells: [[0, 1], [1, 1], [2, 1]] },
  elbow:   { n: 2, from: 1, cells: [[0, 0], [0, 1], [1, 1]] },
  beam:    { n: 4, from: 1, cells: [[0, 1], [1, 1], [2, 1], [3, 1]] },
  hatch:   { n: 2, from: 1, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  tee:     { n: 3, from: 1, cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },
  hookL:   { n: 3, from: 1, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
  hookR:   { n: 3, from: 1, cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },
  stepL:   { n: 3, from: 2, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  stepR:   { n: 3, from: 2, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  bracket: { n: 3, from: 4, cells: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
  corner:  { n: 3, from: 6, cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] },
};

/** A plate's cells after `rot` quarter turns clockwise, inside its box. */
export function shape(type, rot) {
  const { n, cells } = PLATES[type];
  let out = cells;
  for (let i = 0; i < (rot & 3); i++) out = out.map(([x, y]) => [n - 1 - y, x]);
  return out;
}

/** Board cells the plate covers. Rows above the well are negative. */
export const cellsOf = (p) => shape(p.type, p.rot).map(([x, y]) => [p.x + x, p.y + y]);

/* ---------- pace and scoring ---------- */

export const WELDS_PER_DEPTH = 8;
export const depthOf = (welds) => 1 + Math.floor(welds / WELDS_PER_DEPTH);

export const START_FALL = 0.8;
export const FALL_RATIO = 0.86;
export const MIN_FALL = 0.09;
/** Seconds a plate takes to fall one row. */
export const fallTime = (depth) => Math.max(MIN_FALL, START_FALL * FALL_RATIO ** (depth - 1));

/** How long a plate rests before it locks. Moving or turning it starts the
 *  rest again, up to MAX_RESETS times per row, so it cannot be held for ever. */
export const LOCK_DELAY = 0.45;
export const MAX_RESETS = 12;

/** How long a full row takes to weld before it goes. */
export const WELD_TIME = 0.32;

/** Points for welding this many rows at once, times the depth. The longest
 *  plate is four cells, so four is the most there can be. */
export const WELD_SCORE = [0, 100, 250, 450, 700];

/* ---------- the sea ----------

   The twist. Every plate placed without welding a row raises the sea outside
   by one; each row welded pumps it down by PUMP. If it reaches `leakAt`, it
   breaks in: a flooded row with one gap comes up from below and lifts
   everything. A row takes about three plates to fill, so steady welding holds
   the sea down and stacking for a big weld is a loan against it. */
export const PUMP = 3;
export const leakAt = (depth) => Math.max(8, 13 - Math.floor((depth - 1) / 2));

/* ---------- randomness ---------- */

/* `Math.imul`, not `*`: see the note in Feedline's engine. */
function next(w, key) {
  return (w[key] = (Math.imul(w[key], 1103515245) + 12345) & 0x7fffffff);
}
/** 0..n-1 from the high bits: this LCG's low bits have very short periods. */
const roll = (w, key, n) => Math.floor(next(w, key) / 0x80000000 * n);

/** Deal from a shuffled bag holding one of each plate open at this depth, so
 *  no plate is ever long absent. */
function deal(w) {
  if (!w.bag.length) {
    w.bag = Object.keys(PLATES).filter(t => PLATES[t].from <= w.depth);
    for (let i = w.bag.length - 1; i > 0; i--) {
      const j = roll(w, 'seed', i + 1);
      [w.bag[i], w.bag[j]] = [w.bag[j], w.bag[i]];
    }
  }
  return w.bag.pop();
}

/* ---------- world ---------- */

const emptyRow = () => new Array(LAYOUT.COLS).fill(0);

const NO_FX = { move() {}, turn() {}, drop() {}, lock() {}, weld() {}, leak() {}, depth() {}, over() {} };

export function createWorld(opts = {}) {
  const w = { L: LAYOUT, fx: { ...NO_FX, ...(opts.fx || {}) } };
  resetGame(w, opts.seed);
  return w;
}

/** Restart. `seed` is optional so tests replay; the shell passes a fresh one. */
export function resetGame(w, seed = 20261227) {
  w.seed = seed & 0x7fffffff;
  w.leakSeed = (w.seed ^ 0x2b5a3c1d) & 0x7fffffff;
  /* Rows of plate ids, top first: 0 is empty, positive a placed plate, negative
     a flooded row. Ids are what let the shell draw one outline per plate. */
  w.grid = Array.from({ length: LAYOUT.ROWS }, emptyRow);
  w.rev = (w.rev || 0) + 1;       // bumped whenever the grid changes
  w.nextId = 1;
  w.bag = [];
  w.depth = 1;
  w.welds = 0; w.score = 0; w.placed = 0; w.leaks = 0;
  w.sea = 0;
  w.acc = 0; w.rest = 0; w.resets = 0; w.lowest = 0;
  w.weld = null;                  // { rows, t } while a seam is running
  w.running = false; w.over = false;
  w.next = deal(w);
  w.plate = null;
  spawn(w);
}

/* ---------- the falling plate ---------- */

/** Can the plate be here? Above the well is open; its sides and floor are not. */
export function fits(w, p) {
  return cellsOf(p).every(([x, y]) =>
    x >= 0 && x < LAYOUT.COLS && y < LAYOUT.ROWS && (y < 0 || w.grid[y][x] === 0));
}

function spawn(w) {
  const type = w.next;
  w.next = deal(w);
  const top = Math.min(...shape(type, 0).map(c => c[1]));
  const p = { id: w.nextId++, type, rot: 0,
    x: Math.floor((LAYOUT.COLS - PLATES[type].n) / 2), y: 0 - top };
  w.plate = p;
  w.acc = 0; w.rest = 0; w.resets = 0; w.lowest = p.y;
  if (!fits(w, p)) finish(w);
}

function finish(w) {
  w.over = true;
  w.running = false;
  w.fx.over();
}

export const grounded = (w) => !!w.plate && !fits(w, { ...w.plate, y: w.plate.y + 1 });

const steerable = (w) => w.running && !w.over && !w.weld && !!w.plate;

/** A move or a turn landed: the plate gets its rest again, if it has any left. */
function touched(w) {
  if (w.resets < MAX_RESETS) { w.resets++; w.rest = 0; }
}

function fall(w) {
  w.plate.y++;
  // only a new low earns a fresh rest and fresh resets, or a turn that climbs
  // a step and falls off it again could be repeated for ever
  if (w.plate.y > w.lowest) { w.lowest = w.plate.y; w.rest = 0; w.resets = 0; }
}

/** Slide by one column. Returns whether it moved. */
export function move(w, dx) {
  if (!steerable(w)) return false;
  const p = { ...w.plate, x: w.plate.x + Math.sign(dx) };
  if (!fits(w, p)) return false;
  w.plate = p;
  touched(w);
  w.fx.move();
  return true;
}

/** Where a turn may shift the plate to when it does not fit in place: beside
 *  a wall, over a lip, then two across for the beam. Nearest first. */
const KICKS = [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1], [2, 0], [-2, 0]];

/** Quarter turn; `dir` 1 is clockwise. Returns whether it turned. */
export function turn(w, dir = 1) {
  if (!steerable(w)) return false;
  for (const [dx, dy] of KICKS) {
    const p = { ...w.plate, rot: (w.plate.rot + dir + 4) & 3, x: w.plate.x + dx, y: w.plate.y + dy };
    if (!fits(w, p)) continue;
    w.plate = p;
    touched(w);
    w.fx.turn();
    return true;
  }
  return false;
}

/** Lower by one row, by hand. Resting on something, it does nothing: only the
 *  lock delay or a drop places a plate. */
export function lower(w) {
  if (!steerable(w) || grounded(w)) return false;
  fall(w);
  w.acc = 0;
  return true;
}

/** The row the plate would come to rest at, for the landing outline. */
export function landing(w) {
  const p = { ...w.plate };
  while (fits(w, { ...p, y: p.y + 1 })) p.y++;
  return p;
}

/** Drop to the landing and lock at once. A point for each row fallen. */
export function drop(w) {
  if (!steerable(w)) return false;
  const to = landing(w), rows = to.y - w.plate.y;
  w.plate = to;
  w.score += rows;
  w.fx.drop(rows);
  lock(w);
  return true;
}

/* ---------- placing, welding, flooding ---------- */

function lock(w) {
  const p = w.plate, cells = cellsOf(p);
  w.plate = null;
  w.placed++;
  for (const [x, y] of cells) if (y >= 0) w.grid[y][x] = p.id;
  w.rev++;
  w.fx.lock(cells);
  // any part left above the rim is a hull that will not close
  if (cells.some(([, y]) => y < 0)) { finish(w); return; }

  const rows = [];
  for (let y = 0; y < LAYOUT.ROWS; y++) if (w.grid[y].every(Boolean)) rows.push(y);
  if (rows.length) {
    w.weld = { rows, t: 0 };
    w.fx.weld(rows);
    return;
  }
  w.sea++;
  if (w.sea >= leakAt(w.depth) && !leak(w)) return;
  spawn(w);
}

/** The seam has run its length: take the rows out and bring the next plate. */
function closeWeld(w) {
  const { rows } = w.weld;
  w.weld = null;
  w.grid = w.grid.filter((_, y) => !rows.includes(y));
  while (w.grid.length < LAYOUT.ROWS) w.grid.unshift(emptyRow());
  w.rev++;
  w.score += WELD_SCORE[rows.length] * w.depth;
  w.welds += rows.length;
  w.sea = Math.max(0, w.sea - PUMP * rows.length);
  const depth = depthOf(w.welds);
  if (depth > w.depth) { w.depth = depth; w.fx.depth(depth); }
  spawn(w);
}

/** The sea breaks in. Returns false if it pushed the hull out of the well. */
function leak(w) {
  w.sea = 0;
  w.leaks++;
  const gap = roll(w, 'leakSeed', LAYOUT.COLS);
  const lost = w.grid.shift();
  w.grid.push(emptyRow().map((_, x) => (x === gap ? 0 : -w.leaks)));
  w.rev++;
  w.fx.leak(gap);
  if (lost.some(Boolean)) { finish(w); return false; }
  return true;
}

/* ---------- simulation step ---------- */

/** Advance by dt seconds. The clock lives here because pace is the difficulty
 *  curve, as in Feedline. */
export function step(w, dt) {
  if (!w.running || w.over) return;
  if (w.weld) {
    w.weld.t += dt;
    if (w.weld.t >= WELD_TIME) closeWeld(w);
    return;
  }
  if (grounded(w)) {
    w.acc = 0;
    w.rest += dt;
    if (w.rest >= LOCK_DELAY) lock(w);
    return;
  }
  w.acc += Math.min(dt, 0.1);     // a tab regaining focus must not drop a plate
  const rate = fallTime(w.depth);
  while (w.acc >= rate && !grounded(w)) { w.acc -= rate; fall(w); }
}

/** How full the sea gauge is, 0..1. */
export const seaLevel = (w) => clamp(w.sea / leakAt(w.depth), 0, 1);
