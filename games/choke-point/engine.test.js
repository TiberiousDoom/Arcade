import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from './engine.js';

const L = E.LAYOUT;

/** A world with plenty of components, so building isn't the thing under test. */
/* "Rich" has to mean rich relative to current prices. The purse was 9,999,
   which stopped covering a single full armory track once the armory was
   repriced — so a test about *buying* things started failing for want of
   money rather than for anything it was checking. */
/** Progress past the opening ramp (see CLASS_UNLOCK): every class and track
 *  that experience opens is open, while the win-gated ones (Sever, Chain,
 *  Veterancy) still wait on wins. Tests about what a tower *does* use this, as
 *  Flak Battery's use `veteran(w)`; the ramp has its own tests. */
const seasoned = () => ({ ...E.newProgress(), best: 99, runs: 9 });

function richWorld(opts = {}) {
  const w = E.createWorld({ progress: seasoned(), ...opts });
  w.components = 1e7;
  return w;
}

/** Step once, then keep stepping until every round in flight has landed.
 *
 *  Breaker is a projectile tower — its damage happens when the slug arrives,
 *  not when the trigger is pulled — so a test that fires one and asserts on
 *  health in the same frame is asserting against the wrong instant. Flight is
 *  well under a Breaker's cooldown at any range it can shoot, so this never
 *  quietly folds a second volley into the result. */
function volley(w, dt = 1 / 60) {
  E.step(w, dt);
  // always finish the flight in frame-sized steps, never in `dt` again: a
  // caller passing a whole cooldown would otherwise reload and fire on every
  // pass and the loop would run until something died
  for (let i = 0; i < 600 && w.slugs.length; i++) E.step(w, 1 / 60);
  assert.equal(w.slugs.length, 0, 'rounds in flight all landed');
}

/** The first buildable (non-path) cell found, for tests that just need one. */
function firstBuildable(w) {
  for (let r = 0; r < w.L.ROWS; r++)
    for (let c = 0; c < w.L.COLS; c++)
      if (!w.blocked.has(E.cellKey(c, r))) return { c, r };
  throw new Error('no buildable cell');
}

/* ---------- the board ---------- */

test('board dimensions derive from the grid', () => {
  assert.equal(L.W, L.COLS * L.CELL);
  assert.equal(L.H, L.ROWS * L.CELL);
});

test('the board is portrait', () => {
  // portrait only since 2026-10-14 — there is no landscape board any more
  assert.ok(L.ROWS > L.COLS, 'more rows than columns');
});

/* ---------- every route, not just the default one ---------- */

test('every route is legal on the board', () => {
  for (let i = 0; i < E.ROUTE_COUNT; i++) {
    const route = E.routeAt(L, i);
    route.forEach(([c, r], k) => {
      assert.ok(E.inGrid(L, c, r), `route ${i} point ${k} (${c},${r}) is on the grid`);
    });
    // pathCells walks a cell at a time between waypoints, so each leg must
    // change exactly one coordinate — a diagonal would silently skip cells
    for (let k = 1; k < route.length; k++) {
      const [c0, r0] = route[k - 1], [c1, r1] = route[k];
      const movedC = c0 !== c1, movedR = r0 !== r1;
      assert.ok(movedC !== movedR, `route ${i} leg ${k} is axis-aligned`);
    }
  }
});

test('deleting landscape left every circuit exactly the length it was', () => {
  // the routes were stood on their end, not redrawn: these are the lengths the
  // portrait board has had since July
  const lengths = Array.from({ length: E.ROUTE_COUNT }, (_, i) => E.buildPath(L, i).pathLen);
  assert.deepEqual(lengths, [2304, 1984, 896, 704, 640]);
});

test('the routes are genuinely different boards, each with room to build', () => {
  const seen = new Set();
  for (let i = 0; i < E.ROUTE_COUNT; i++) {
    const cells = E.pathCells(L, i);
    seen.add([...cells].sort().join('|'));
    const buildable = L.COLS * L.ROWS - cells.size;
    assert.ok(buildable > 40, `route ${i} leaves ${buildable} buildable cells`);
  }
  assert.equal(seen.size, E.ROUTE_COUNT, 'no two routes occupy the same cells');
  assert.ok(E.ROUTE_COUNT >= 3, 'enough routes for replay to feel different');
});

test('every run starts on route 1, whatever the seed', () => {
  // It used to be derived from the seed, which made a first-timer's opening
  // board a coin toss between the gentlest route and the harshest.
  assert.equal(E.createWorld({ seed: 5 }).routeIndex, 0);
  assert.equal(E.createWorld({ seed: 999999 }).routeIndex, 0);
  assert.equal(E.createWorld({ routeIndex: 2 }).routeIndex, 2, 'but it can still be forced');
  // the world's path really is the chosen route's, not always route 0
  const w = E.createWorld({ routeIndex: 1 });
  assert.ok(Math.abs(w.pathLen - E.buildPath(L, 1).pathLen) < 1e-9);
  assert.deepEqual([...w.blocked].sort(), [...E.pathCells(L, 1)].sort());
});

test('the routes run longest to shortest, which is the difficulty order', () => {
  // Length is time under fire, so route 1 is the most forgiving and route 3
  // the least. Stated as a requirement, so pinned rather than left to drift.
  const lens = [];
  for (let i = 0; i < E.ROUTE_COUNT; i++) lens.push(E.buildPath(L, i).pathLen);
  for (let i = 1; i < lens.length; i++) {
    assert.ok(lens[i] < lens[i - 1], `route ${i + 1} (${lens[i]}) should be shorter than route ${i} (${lens[i - 1]})`);
  }
  assert.ok(lens[0] > lens[lens.length - 1] * 2, 'and the spread is wide enough to feel');
});

test('losing keeps you on the same circuit', () => {
  /* It used to advance on every reset, so *failing* route 1 promoted you to
     the harder route 2 — the exact opposite of what ordering them by difficulty
     is for. The caller picks the circuit now. */
  const w = E.createWorld({ routeIndex: 0 });
  E.resetGame(w);
  assert.equal(w.routeIndex, 0, 'a replay is the board you did not beat');
  assert.deepEqual([...w.blocked].sort(), [...E.pathCells(w.L, 0)].sort());
});

test('a reset goes to the circuit it is told to, and wraps rather than running off', () => {
  const w = E.createWorld({ routeIndex: 0 });
  E.resetGame(w, { routeIndex: 1 });
  assert.equal(w.routeIndex, 1);
  assert.deepEqual([...w.blocked].sort(), [...E.pathCells(w.L, 1)].sort(), 'blocked cells followed');
  E.resetGame(w, { routeIndex: E.ROUTE_COUNT });
  assert.equal(w.routeIndex, 0);
  E.resetGame(w, { routeIndex: -1 });
  assert.equal(w.routeIndex, E.ROUTE_COUNT - 1, 'negative wraps too');
});

/* ---------- path geometry ---------- */

test('atS advances monotonically and stays on the polyline', () => {
  const { path, pathLen } = E.buildPath(L);
  let prev = -1;
  for (let s = 0; s <= pathLen; s += pathLen / 50) {
    const p = E.atS(path, pathLen, s);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    assert.ok(s >= prev); prev = s;
  }
  assert.equal(E.atS(path, pathLen, pathLen + 5).off, true, 'past the end is a leak');
});

test('pathCells covers the whole route and nothing off it', () => {
  const cells = E.pathCells(L);
  // every route vertex is blocked
  for (const [c, r] of L.route) assert.ok(cells.has(E.cellKey(c, r)));
  // a cell the route never touches is free
  assert.equal(cells.has(E.cellKey(7, 0)), false);
});

test('cellAt maps pixels back to cells and rejects off-grid points', () => {
  assert.deepEqual(E.cellAt(L, L.CELL * 1.5, L.CELL * 2.5), { c: 1, r: 2 });
  assert.equal(E.cellAt(L, -5, 10), null);
  assert.equal(E.cellAt(L, L.W + 5, 10), null);
});

/* ---------- building ---------- */

test('each tower placed makes the next one dearer, and faster the more there are', () => {
  const w = richWorld();
  const base = E.TOWER_TYPES.node.cost;
  assert.equal(E.buildCost(w, 'node'), base, 'the first one is the list price');

  const steps = [];
  let prev = E.buildCost(w, 'node');
  for (let i = 0; i < 12; i++) {
    const cell = nthBuildable(w, i);
    assert.equal(E.buildTower(w, cell.c, cell.r, 'node'), true);
    const now = E.buildCost(w, 'node');
    assert.ok(now > prev, `price rose after ${i + 1} towers`);
    steps.push(now - prev);
    prev = now;
  }
  // non-linear: the last increment must be bigger than the first
  assert.ok(steps[steps.length - 1] > steps[0],
    `increments must grow (${steps[0]} then ${steps[steps.length - 1]})`);
});

test('the premium is charged, and is what the purse is checked against', () => {
  const w = richWorld();
  for (let i = 0; i < 6; i++) {
    const cell = nthBuildable(w, i);
    E.buildTower(w, cell.c, cell.r, 'node');
  }
  const price = E.buildCost(w, 'node');
  assert.ok(price > E.TOWER_TYPES.node.cost);

  w.components = price - 1;
  assert.equal(E.canBuild(w, nthBuildable(w, 6).c, nthBuildable(w, 6).r, 'node'), false,
    'a purse that covers the list price but not the premium cannot build');
  w.components = price;
  const cell = nthBuildable(w, 6);
  assert.equal(E.buildTower(w, cell.c, cell.r, 'node'), true);
  assert.equal(w.components, 0, 'and the premium is what came out of the purse');
});

test('selling gives back the base half, and drops the next price again', () => {
  const w = richWorld();
  for (let i = 0; i < 8; i++) {
    const cell = nthBuildable(w, i);
    E.buildTower(w, cell.c, cell.r, 'node');
  }
  const dear = E.buildCost(w, 'node');
  const purse = w.components;
  E.sellTower(w, 0);
  assert.equal(w.components - purse, Math.floor(E.TOWER_TYPES.node.cost * 0.5),
    'the refund is half the list price, not half the premium');
  assert.ok(E.buildCost(w, 'node') < dear, 'and the board is less crowded, so the next is cheaper');
});

/** The nth buildable cell, for tests that need several distinct ones. */
function nthBuildable(w, n) {
  let seen = 0;
  for (let r = 0; r < w.L.ROWS; r++)
    for (let c = 0; c < w.L.COLS; c++) {
      if (w.blocked.has(E.cellKey(c, r)) || E.towerAt(w, c, r)) continue;
      if (seen++ === n) return { c, r };
    }
  throw new Error('ran out of buildable cells');
}

test('a tower can only go on an empty, on-grid, non-path cell you can afford', () => {
  const w = E.createWorld();
  const cell = firstBuildable(w);
  const [pc, pr] = L.route[0];

  assert.equal(E.canBuild(w, pc, pr, 'node'), false, 'not on the path');
  assert.equal(E.canBuild(w, -1, 0, 'node'), false, 'not off the grid');

  w.components = 0;
  assert.equal(E.canBuild(w, cell.c, cell.r, 'node'), false, 'not while broke');
  w.components = 12;
  assert.equal(E.canBuild(w, cell.c, cell.r, 'node'), true);
});

test('building deducts components, places the tower, and blocks the cell', () => {
  const w = richWorld();
  const cell = firstBuildable(w);
  const before = w.components;
  assert.equal(E.buildTower(w, cell.c, cell.r, 'node'), true);
  assert.equal(w.components, before - E.TOWER_TYPES.node.cost);
  assert.ok(E.towerAt(w, cell.c, cell.r), 'tower is there');
  assert.equal(E.canBuild(w, cell.c, cell.r, 'node'), false, 'cell now occupied');
});

/* ---------- levelling ---------- */

test('a tower starts at level 1 and levels itself on XP', () => {
  const w = richWorld();
  const cell = firstBuildable(w);
  E.buildTower(w, cell.c, cell.r, 'node');
  const t = w.towers[0];
  assert.equal(t.level, 1);
  assert.equal(t.xp, 0);

  assert.equal(E.addXp(t, E.xpForNext(1) - 1), false, 'one short of the threshold');
  assert.equal(t.level, 1);
  assert.equal(E.addXp(t, 1), true, 'and now it levels');
  assert.equal(t.level, 2);
});

test('levelling caps at MAX_LEVEL and stops banking XP there', () => {
  const t = { type: 'node', level: 1, xp: 0 };
  E.addXp(t, 1e9);
  assert.equal(t.level, E.MAX_LEVEL);
  assert.equal(t.xp, 0, 'no overflow hoarded at the cap');
  assert.equal(E.addXp(t, 1e9), false, 'and nothing more to gain');
  assert.equal(E.xpForNext(E.MAX_LEVEL), Infinity);
});

test('every stat improves with level, and rate improves by getting shorter', () => {
  const w = E.createWorld({});
  const at = (level) => E.stats(w, { type: 'breaker', level, xp: 0 });
  const lo = at(1), hi = at(E.MAX_LEVEL);
  assert.ok(hi.dmg > lo.dmg);
  assert.ok(hi.range > lo.range);
  assert.ok(hi.splash > lo.splash);
  assert.ok(hi.rate < lo.rate, 'rate is a cooldown: lower is faster');
});

/* The two numbers the feedback stated outright, so they are pinned rather than
   left to drift the next time the level curve is tuned. */
test('a level-10 breaker reaches exactly three cells', () => {
  const w = E.createWorld({});
  const r = E.stats(w, { type: 'breaker', level: E.MAX_LEVEL, xp: 0 }).range;
  assert.equal(r, 3 * E.CELL);
});

test('a level-10 breaker with the range track maxed reaches exactly four cells', () => {
  const w = E.createWorld({});
  w.classUpgrades.breaker.range = E.CLASS_MAX;
  const r = E.stats(w, { type: 'breaker', level: E.MAX_LEVEL, xp: 0 }).range;
  assert.equal(r, 4 * E.CELL);
});

test('XP is credited for damage that lands, not damage attempted', () => {
  // A Breaker hits for 24. Give it a target holding 1hp and the credit must be
  // ~1, not 24 — otherwise a tower parked over the spawn levels on overkill.
  const w = towerVsEnemy('breaker');
  const t = w.towers[0];
  w.enemies[0].hp = 1;
  w.enemies[0].maxhp = 500;
  volley(w);
  assert.equal(w.enemies.length, 0, 'the hit killed it');
  // written against the rate rather than a literal, so cutting XP again cannot
  // quietly turn this into an assertion that passes for the wrong reason
  assert.ok(t.xp <= 1 * E.XP_PER_DAMAGE + E.XP_KILL_BONUS + 1e-9,
    `overkill was banked as XP (${t.xp})`);
  assert.ok(t.xp > 0, 'but the kill did pay something');
});

test('a tower maxes late in a run, not in its first quarter', () => {
  /* Pinned against the damage a run actually contains rather than against a
     bare number, so repricing the XP curve has to stay honest about *when* a
     tower tops out. Reported at v41: towers were maxing early and then had
     nothing left to earn for the rest of the run, which flattens exactly the
     stretch the surge waves exist to sharpen. */
  const total = Array.from({ length: E.MAX_LEVEL - 1 }, (_, i) => E.xpForNext(i + 1))
    .reduce((a, b) => a + b, 0);
  const damageToMax = total / E.XP_PER_DAMAGE;

  // total enemy health a run offers, up to a given wave
  const hpThrough = (n) => {
    let hp = 0;
    for (let wv = 1; wv <= n; wv++) {
      const sc = E.hpScale(wv, 'easy');
      for (const g of E.wavePlan(wv)) hp += g.count * (E.ENEMY_TYPES[g.type]?.hp || 0) * sc;
    }
    return hp;
  };
  const SHARE = 16;                              // a plausible board of towers
  const quarter = hpThrough(Math.round(E.winWave('easy') / 4)) / SHARE;
  const whole = hpThrough(E.winWave('easy')) / SHARE;

  assert.ok(damageToMax > quarter,
    `maxes inside the first quarter of a run (${Math.round(damageToMax)} vs ${Math.round(quarter)})`);
  assert.ok(damageToMax < whole * 0.5,
    `unreachable in a run (${Math.round(damageToMax)} vs ${Math.round(whole)} available)`);
});

/* ---------- the armory ---------- */

test('a class buys its speciality cheaper and its opposite dearer', () => {
  for (const type of E.TOWER_KEYS) {
    const T = E.TOWER_TYPES[type];
    const plain = E.CLASS_TRACKS.find(k => k !== T.spec && k !== T.weak);
    assert.ok(E.classCost(type, T.spec, 0) < E.classCost(type, plain, 0),
      `${type}'s speciality (${T.spec}) should undercut ${plain}`);
    assert.ok(E.classCost(type, T.weak, 0) > E.classCost(type, plain, 0),
      `${type}'s weakness (${T.weak}) should cost more than ${plain}`);
  }
});

test('class upgrades are bought with components and cap out', () => {
  const w = richWorld();
  const before = w.components;
  assert.equal(E.buyClassUpgrade(w, 'node', 'rate'), true);
  assert.equal(w.classUpgrades.node.rate, 1);
  assert.ok(w.components < before, 'it cost something');

  while (E.buyClassUpgrade(w, 'node', 'rate')) { /* to the cap */ }
  assert.equal(w.classUpgrades.node.rate, E.CLASS_MAX);
  assert.equal(E.classCost('node', 'rate', E.CLASS_MAX), null, 'maxed');
});

test('each level of a track costs meaningfully more than the last', () => {
  // The armory never resets, so a flat curve means it fills up and stays full.
  for (const type of E.TOWER_KEYS) {
    for (const track of E.CLASS_TRACKS) {
      for (let l = 1; l < E.CLASS_MAX; l++) {
        assert.ok(E.classCost(type, track, l) > E.classCost(type, track, l - 1),
          `${type}/${track} level ${l} should cost more than ${l - 1}`);
      }
      assert.ok(E.classCost(type, track, E.CLASS_MAX - 1) > E.classCost(type, track, 0) * 8,
        `${type}/${track}'s last level should be the real commitment`);
    }
  }
});

test('every track does something on every class, however it is priced', () => {
  /* Coil's splash track was inert for two builds: base splash was 0 and `stats`
     grows splash multiplicatively, so buying it changed nothing at any price.
     A discount on a track that does nothing is worse than no discount. */
  const w = E.createWorld({});
  for (const type of E.TOWER_KEYS) {
    const t = { type, level: 1, xp: 0 };
    const before = E.stats(w, t);
    for (const track of E.CLASS_TRACKS) {
      const bumped = E.createWorld({});
      bumped.classUpgrades[type][track] = E.CLASS_MAX;
      const after = E.stats(bumped, t);
      /* What "better" means is per track: `rate` is a cooldown and `chain` is
         shots-between-forks, so both improve by going *down* — except that
         chain starts at 0 meaning never, which is why it is checked as
         "was never, is now something". */
      const moved =
        track === 'rate' ? after.rate < before.rate
        : track === 'chain' ? (before.chainEvery === 0 && after.chainEvery > 0)
        : track === 'veterancy' ? after.xpMult > before.xpMult
        : after[track] > before[track];
      assert.ok(moved, `${type}'s ${track} track buys nothing`);
    }
  }
});

test('a class upgrade lifts every tower of that class and no others', () => {
  const w = richWorld();
  const node = { type: 'node', level: 1, xp: 0 };
  const coil = { type: 'coil', level: 1, xp: 0 };
  const nodeBefore = E.stats(w, node).dmg, coilBefore = E.stats(w, coil).dmg;
  w.classUpgrades.node.dmg = E.CLASS_MAX;
  assert.ok(E.stats(w, node).dmg > nodeBefore, 'the node got stronger');
  assert.equal(E.stats(w, coil).dmg, coilBefore, 'the coil did not');
});

test('the armory survives a reset, because that is the point of it', () => {
  const w = richWorld();
  E.buyClassUpgrade(w, 'breaker', 'splash');
  const kept = w.classUpgrades.breaker.splash;
  assert.ok(kept > 0);
  E.resetGame(w);
  assert.equal(w.classUpgrades.breaker.splash, kept);
  assert.equal(w.wave, 0, 'but the run itself did reset');
});

/* ---------- winning, and what a win unlocks ---------- */

/** Drive a world to just past its win wave without playing it: the point of
 *  these tests is the flag and the unlock, not the fighting. */
function clearTo(w, wave) {
  w.wave = wave;
  w.waveActive = true;
  w.spawnQueue = [];
  w.enemies = [];
  E.step(w, 1 / 60);
  return w;
}

/** A world whose run is finished and won, for tests about what that unlocks. */
function wonWorld(difficulty = 'easy') {
  const w = E.createWorld({ difficulty });
  clearTo(w, E.winWave(difficulty));
  return w;
}

test('the win is reachable with waves overlapping, which is how Auto plays', () => {
  /* The v29 regression, pinned. The win used to hang off the wave-*clear* edge,
     and Auto opens the next wave the moment the current stops spawning — so the
     board rarely empties, that edge rarely fires, and the wave counter sailed
     past the win wave with nothing happening. */
  const w = E.createWorld({ difficulty: 'easy' });
  w.wave = E.winWave('easy');
  w.waveActive = true;
  // overlapping waves: something is always queued, so a clear edge never comes
  w.spawnQueue = [{ type: 'surge', at: 0 }];
  w.enemies = [{ type: 'surge', dist: 0, hp: 5, maxhp: 5, speed: 0, r: 12, slow: 0 }];
  E.step(w, 1 / 60);
  assert.equal(w.won, false, 'not while there is still a wave on the board');

  // the moment the board is genuinely clear, it lands — no edge required
  w.spawnQueue = [];
  w.enemies = [];
  E.step(w, 1 / 60);
  assert.equal(w.won, true);
  assert.equal(w.justWon, true);
});

test('every tenth wave is a surge, and surges are the same wave arriving harder', () => {
  for (const w of [10, 20, 30]) assert.equal(E.isSurgeWave(w), true, `wave ${w} is a surge`);
  for (const w of [1, 9, 11, 19]) assert.equal(E.isSurgeWave(w), false, `wave ${w} is not`);

  /* A surge must not be a *different* wave: every enemy type wave 10 would
     normally send still has to be in it, or a player's read of what is coming
     stops applying exactly when it matters most. */
  const plain = E.wavePlan(9), surge = E.wavePlan(10);
  const kinds = (p) => [...new Set(p.map(g => g.type))].sort();
  for (const k of kinds(plain)) assert.ok(kinds(surge).includes(k), `a surge still sends ${k}`);

  const count = (p) => p.reduce((n, g) => n + g.count, 0);
  assert.ok(count(surge) > count(E.wavePlan(11)),
    'a surge sends more than the wave after it, not merely more than the one before');
  assert.ok(E.hpScale(10) > E.hpScale(11), 'and hits harder than the wave after it too');
});

test('the win fires when the win wave is beaten, not when the board happens to be clear', () => {
  /* The reported bug: waves overlap and the shell auto-starts, so a board clear
     of *everything* may never happen, and the win waited for it. */
  const w = E.createWorld({ difficulty: 'easy' });
  const target = E.winWave('easy');
  w.wave = target;
  w.waveActive = true;
  w.spawnQueue = [];
  w.enemies = [];
  E.step(w, 1 / 60);
  assert.equal(w.won, true, 'the win wave beaten with nothing of it left');

  // and again with a later wave already on the board
  const v = E.createWorld({ difficulty: 'easy' });
  v.wave = target + 1;
  v.waveActive = true;
  v.spawnQueue = [{ type: 'surge', at: 99, wave: target + 1 }];
  v.enemies = [{ type: 'surge', dist: 0, hp: 20, maxhp: 20, speed: 0, r: 12, slow: 0, wave: target + 1 }];
  E.step(v, 1 / 60);
  assert.equal(v.won, true, 'a later wave on the board must not hold back the win');
});

test('a straggler from the win wave still holds the win back', () => {
  const w = E.createWorld({ difficulty: 'easy' });
  const target = E.winWave('easy');
  w.wave = target + 3;
  w.waveActive = true;
  w.spawnQueue = [];
  w.enemies = [{ type: 'load', dist: 0, hp: 500, maxhp: 500, speed: 0, r: 19, slow: 0, wave: target }];
  E.step(w, 1 / 60);
  assert.equal(w.won, false, 'one of the win wave is still alive');
});

test('difficulty unlocks are per circuit', () => {
  /* It used to be one win anywhere: beating Easy on circuit 1 opened Medium on
     a circuit you had never played. */
  const p = E.newProgress();
  assert.equal(E.difficultyUnlocked(p, 'easy', 0), true, 'easy is always open');
  assert.equal(E.difficultyUnlocked(p, 'medium', 0), false);

  E.recordWin(p, 'easy', 0);
  assert.equal(E.difficultyUnlocked(p, 'medium', 0), true, 'won easy here, so medium here');
  assert.equal(E.difficultyUnlocked(p, 'medium', 1), false, 'but not on a circuit never beaten');

  // the circuit-less question still has an answer, for a menu listing difficulties
  assert.equal(E.difficultyUnlocked(p, 'medium'), true, 'medium is open somewhere');
});

test('the armory is a running choice, not a checklist that completes', () => {
  /* It cost under two Easy runs of kill income, so two runs bought everything
     and every later circuit started solved. Pinned as a ratio rather than a
     total, so retuning the curve has to stay honest about what it costs. */
  let full = 0;
  for (const t of E.TOWER_KEYS) for (const tr of E.CLASS_TRACKS) {
    for (let l = 0; l < E.CLASS_MAX; l++) full += E.classCost(t, tr, l);
  }
  let income = 0;
  for (let wv = 1; wv <= E.winWave('easy'); wv++) {
    for (const g of E.wavePlan(wv)) income += g.count * (E.ENEMY_TYPES[g.type]?.bounty || 1);
  }
  const runs = full / income;
  assert.ok(runs > 8, `a full armory costs ${runs.toFixed(1)} Easy runs, still too few`);
  /* And a ceiling, added 2026-10-14 when it measured ~24.4: with only a floor,
     prices could climb without limit and nothing would notice. A full armory
     is meant to be a long goal, not an unreachable one. Raising this is a
     balance decision — make it on purpose, and say so in DECISIONS. */
  assert.ok(runs < 30, `a full armory costs ${runs.toFixed(1)} Easy runs, out of reach`);

  // and the top of a track has to be a real decision, not a rounding error
  const first = E.classCost('node', 'dmg', 0), last = E.classCost('node', 'dmg', E.CLASS_MAX - 1);
  assert.ok(last > first * 20, `the last level costs ${(last / first).toFixed(0)}x the first`);
});

test('no tower shares a colour with another tower or with an enemy', () => {
  // Coil was the exact value the Patch enemy uses, so the healer you most want
  // to pick out of a crowd looked like one of your own towers
  const towerCols = E.TOWER_KEYS.map(k => E.TOWER_TYPES[k].col);
  assert.equal(new Set(towerCols).size, towerCols.length, 'towers differ from each other');
  const enemyCols = new Set(Object.values(E.ENEMY_TYPES).map(e => e.col));
  for (const c of towerCols) assert.ok(!enemyCols.has(c), `a tower and an enemy share ${c}`);
});

test('the win cannot be had by starting waves you never clear', () => {
  const w = E.createWorld({ difficulty: 'easy' });
  w.wave = E.winWave('easy') + 20;          // spammed Start Wave
  w.waveActive = true;
  w.spawnQueue = [];
  w.enemies = [{ type: 'load', dist: 0, hp: 500, maxhp: 500, speed: 0, r: 19, slow: 0 }];
  E.step(w, 1 / 60);
  assert.equal(w.won, false, 'the board still has to be cleared');
});

test('waves cleared is counted separately from waves started', () => {
  const w = E.createWorld({ difficulty: 'easy' });
  assert.equal(w.wavesCleared, 0);
  E.startWave(w);
  E.startWave(w);                            // overlapped: two started, none done
  assert.equal(w.wave, 2);
  assert.equal(w.wavesCleared, 0);
  w.spawnQueue = []; w.enemies = [];
  E.step(w, 1 / 60);
  assert.equal(w.wavesCleared, 1, 'one clear, however many waves were queued into it');
});

test('clearing the win wave takes the circuit', () => {
  const w = E.createWorld({ difficulty: 'easy' });
  assert.equal(w.won, false, 'a run does not start won');

  clearTo(w, E.winWave('easy') - 1);
  assert.equal(w.won, false, 'one short is not a win');

  clearTo(w, E.winWave('easy'));
  assert.equal(w.won, true);
  assert.equal(w.justWon, true, 'and the shell gets an edge to catch');
});

test('each difficulty asks for a longer run than the one below', () => {
  const waves = E.DIFFICULTY_KEYS.map(k => E.winWave(k));
  for (let i = 1; i < waves.length; i++) {
    assert.ok(waves[i] > waves[i - 1], `${E.DIFFICULTY_KEYS[i]} should run longer`);
  }
});

test('winning is congratulated once, not on every wave after it', () => {
  const w = E.createWorld({ difficulty: 'easy' });
  clearTo(w, E.winWave('easy'));
  w.justWon = false;                       // the shell consumes the edge
  clearTo(w, E.winWave('easy') + 1);
  assert.equal(w.won, true, 'still won');
  assert.equal(w.justWon, false, 'but not announced again');
});

test('a won run can keep going, and losing afterwards is still a loss', () => {
  const w = E.createWorld({ difficulty: 'easy' });
  clearTo(w, E.winWave('easy'));
  w.integrity = 1;
  w.enemies = [{ type: 'surge', dist: w.pathLen + 1, hp: 5, maxhp: 5, speed: 0, r: 12, slow: 0 }];
  E.step(w, 1 / 60);
  assert.equal(w.over, true, 'the core can still break after a win');
  assert.equal(w.won, true, 'and the win is not taken back');
});

test('a fresh run clears the win flags', () => {
  const w = E.createWorld({ difficulty: 'easy' });
  clearTo(w, E.winWave('easy'));
  E.resetGame(w);
  assert.equal(w.won, false);
  assert.equal(w.justWon, false);
});

/* ---------- progression ---------- */

test('only the first circuit is open to start with', () => {
  const p = E.newProgress();
  assert.equal(E.routeUnlocked(p, 'easy', 0), true);
  for (let i = 1; i < E.ROUTE_COUNT; i++) {
    assert.equal(E.routeUnlocked(p, 'easy', i), false, `circuit ${i + 1} is earned`);
  }
  assert.equal(E.unlockedRoutes(p, 'easy'), 1);
});

test('winning a circuit opens the next one, on that difficulty only', () => {
  const p = E.newProgress();
  E.recordWin(p, 'easy', 0);
  assert.equal(E.routeUnlocked(p, 'easy', 1), true);
  assert.equal(E.unlockedRoutes(p, 'easy'), 2);
  assert.equal(E.routeUnlocked(p, 'medium', 1), false, 'medium starts its own campaign');
});

test('circuits open one at a time, in order', () => {
  const p = E.newProgress();
  // winning the *last* circuit out of order must not open the middle one
  E.recordWin(p, 'easy', E.ROUTE_COUNT - 1);
  assert.equal(E.unlockedRoutes(p, 'easy'), 1, 'still only the first is reachable');
  E.recordWin(p, 'easy', 0);
  assert.equal(E.unlockedRoutes(p, 'easy'), 2);
});

test('only easy is open until something is won', () => {
  const p = E.newProgress();
  assert.equal(E.difficultyUnlocked(p, 'easy'), true);
  assert.equal(E.difficultyUnlocked(p, 'medium'), false);
  assert.equal(E.difficultyUnlocked(p, 'hard'), false);

  E.recordWin(p, 'easy', 0);
  assert.equal(E.difficultyUnlocked(p, 'medium'), true, 'one easy win opens medium');
  assert.equal(E.difficultyUnlocked(p, 'hard'), false, 'but not hard');

  E.recordWin(p, 'medium', 0);
  assert.equal(E.difficultyUnlocked(p, 'hard'), true);
});

test('the default difficulty is one a new player actually has', () => {
  assert.equal(E.difficultyUnlocked(E.newProgress(), E.DEFAULT_DIFFICULTY), true);
});

test('recordWin reports what it opened, and only the first time', () => {
  const p = E.newProgress();
  const first = E.recordWin(p, 'easy', 0);
  assert.equal(first.route, 1, 'circuit 2 opened');
  assert.equal(first.difficulty, 'medium', 'and medium with it');

  const again = E.recordWin(p, 'easy', 0);
  assert.equal(again.route, null, 'winning the same circuit twice opens nothing new');
  assert.equal(again.difficulty, null);
});

test('the last circuit has nothing after it to open', () => {
  const p = E.newProgress();
  // the deep circuits need a sweep as well as the ladder, so sweep circuit 1
  for (const d of E.DIFFICULTY_KEYS) E.recordWin(p, d, 0);
  for (let i = 0; i < E.ROUTE_COUNT - 1; i++) E.recordWin(p, 'easy', i);
  assert.equal(E.unlockedRoutes(p, 'easy'), E.ROUTE_COUNT);
  const last = E.recordWin(p, 'easy', E.ROUTE_COUNT - 1);
  assert.equal(last.route, null, 'no circuit beyond the last');
  assert.equal(E.routeUnlocked(p, 'easy', E.ROUTE_COUNT), false, 'and none off the end');
});

test('stored progress is clamped rather than trusted', () => {
  const junk = E.sanitizeProgress({
    wins: { easy: [0, 0, 99, -1, 'nonsense', 1.7], medium: 'not an array', bogus: [0] },
  });
  assert.deepEqual(junk.wins.easy, [0, 1], 'deduped, floored, and dropped if off the end');
  assert.deepEqual(junk.wins.medium, []);
  assert.equal(junk.wins.bogus, undefined, 'unknown difficulties dropped');
  assert.deepEqual(E.sanitizeProgress(null), E.newProgress(), 'and nothing at all is fine');
});

test('progress is not run state, so a snapshot leaves it alone', () => {
  const w = E.createWorld({ difficulty: 'easy' });
  const snap = JSON.parse(JSON.stringify(E.snapshot(w)));
  assert.equal(snap.wins, undefined);
  assert.equal(snap.progress, undefined);
});

test('a resumed run remembers it was won, but is not congratulated again', () => {
  const w = E.createWorld({ difficulty: 'easy' });
  clearTo(w, E.winWave('easy'));
  assert.equal(w.justWon, true);

  const snap = JSON.parse(JSON.stringify(E.snapshot(w)));
  const fresh = E.createWorld({ difficulty: 'easy' });
  assert.equal(E.hydrate(fresh, snap), true);
  assert.equal(fresh.won, true, 'the circuit stays taken');
  assert.equal(fresh.justWon, false, 'but the banner does not fire on the first frame back');

  clearTo(fresh, E.winWave('easy') + 1);
  assert.equal(fresh.justWon, false, 'nor on the next wave');
});

/* ---------- difficulty ---------- */

test('the ladder steps up at every rung, on every dial', () => {
  /* Easy was reported as too easy, so the whole ladder shifted up one: the old
     Medium is the new Easy, the old Hard the new Medium, and Hard is new. */
  const keys = E.DIFFICULTY_KEYS;
  for (let i = 1; i < keys.length; i++) {
    const lo = E.DIFFICULTIES[keys[i - 1]], hi = E.DIFFICULTIES[keys[i]];
    assert.ok(hi.hp > lo.hp, `${keys[i]} enemies should be tougher`);
    assert.ok(hi.components < lo.components, `${keys[i]} should start poorer`);
    assert.ok(hi.integrity < lo.integrity, `${keys[i]} should forgive fewer leaks`);
    assert.ok(hi.winWave > lo.winWave, `${keys[i]} should run longer`);
  }
  assert.ok(E.DIFFICULTIES.easy.hp >= 1.0, 'the new easy is the old medium, not softer still');
});

test('hard cuts the income as well as raising the health', () => {
  /* More health alone stops being difficulty past a point and becomes waiting:
     the towers still win every exchange, each one just takes longer. */
  const easy = E.createWorld({ difficulty: 'easy' });
  const hard = E.createWorld({ difficulty: 'hard' });
  assert.ok(E.bountyOf(hard, 'surge') < E.bountyOf(easy, 'surge'), 'kills pay less on hard');
  assert.equal(E.bountyOf(easy, 'surge'), E.ENEMY_TYPES.surge.bounty, 'and easy is untouched');
});

test('score is not scaled by difficulty, only income is', () => {
  const hard = E.createWorld({ difficulty: 'hard' });
  hard.enemies = [{ type: 'surge', dist: 0, hp: 0, maxhp: 20, speed: 0, r: 12, slow: 0 }];
  const before = { comps: hard.components, score: hard.score };
  E.step(hard, 1 / 60);
  assert.equal(hard.score - before.score, E.ENEMY_TYPES.surge.bounty, 'score is comparable across runs');
  assert.ok(hard.components - before.comps < E.ENEMY_TYPES.surge.bounty, 'but the purse is not');
});

test('a fractional bounty is not rounded away to nothing', () => {
  // a 0.75 cut on a 1-component Surge floors to 0 if rounded per kill, which
  // would make Hard's Swarm literally worthless
  const hard = E.createWorld({ difficulty: 'hard' });
  assert.ok(E.bountyOf(hard, 'swarm') > 0);
});

test('a Breaker levels slower per point of damage than a Node', () => {
  /* Reported: Breakers level far too quickly. XP is credited per damage dealt
     and a Breaker deals several times what a Node does per shot, so on a flat
     rate the class that hits hardest also levels fastest — compounding an
     advantage it already had. */
  assert.ok(E.XP_RATE.breaker < E.XP_RATE.node, 'breaker earns at a discount');
  for (const k of E.TOWER_KEYS) assert.ok(E.XP_RATE[k] > 0, `${k} still levels`);

  // and it shows up in a real exchange, not just the table
  const xpFor = (type) => {
    const w = towerVsEnemy(type);
    w.enemies[0].hp = 1e6; w.enemies[0].maxhp = 1e6;
    for (let i = 0; i < 240; i++) E.step(w, 1 / 60);
    const s = E.stats(w, w.towers[0]);
    // XP per unit of damage output, so the comparison is fair across fire rates
    return w.towers[0].xp / (s.dmg / s.rate);
  };
  assert.ok(xpFor('breaker') < xpFor('node'), 'per unit of damage output, a breaker gains less');
});

test('a harder difficulty levels towers more slowly', () => {
  for (const k of E.DIFFICULTY_KEYS) assert.ok(E.DIFFICULTIES[k].xp > 0, `${k} has an xp dial`);
  assert.ok(E.DIFFICULTIES.hard.xp < E.DIFFICULTIES.medium.xp);
  assert.ok(E.DIFFICULTIES.medium.xp < E.DIFFICULTIES.easy.xp);

  const gained = (difficulty) => {
    const w = towerVsEnemy('node', { difficulty });
    w.enemies[0].hp = 1e6; w.enemies[0].maxhp = 1e6;
    for (let i = 0; i < 240; i++) E.step(w, 1 / 60);
    return w.towers[0].level * 1000 + w.towers[0].xp;
  };
  assert.ok(gained('hard') < gained('easy'), 'the same fight teaches less on hard');
});

test('the armory is a long-term commitment, not an early purchase', () => {
  // it is permanent, so filling it quickly means the game solves itself for
  // good rather than for a run
  const track = (type, k) => [0, 1, 2, 3, 4].reduce((a, l) => a + E.classCost(type, k, l), 0);
  assert.ok(track('node', 'rate') > 1500, 'a full track is a real bill');
  assert.ok(E.CLASS_COST_STEP > 2, 'and the last levels are the expensive ones');
});

test('difficulty scales enemy hp and the opening purse in opposite directions', () => {
  const easy = E.createWorld({ difficulty: 'easy' });
  const hard = E.createWorld({ difficulty: 'hard' });
  assert.ok(E.hpScale(5, 'hard') > E.hpScale(5, 'easy'), 'hard enemies are tougher');
  assert.ok(hard.components < easy.components, 'and you start with less to spend');
  assert.ok(hard.integrity < easy.integrity, 'and less to lose');
});

test('an unknown difficulty falls back rather than producing NaN', () => {
  const w = E.createWorld({ difficulty: 'impossible' });
  assert.equal(w.difficulty, E.DEFAULT_DIFFICULTY);
  assert.ok(Number.isFinite(E.hpScale(3, 'impossible')));
});

test('selling refunds part of what was sunk in and frees the cell', () => {
  const w = richWorld();
  const cell = firstBuildable(w);
  E.buildTower(w, cell.c, cell.r, 'breaker');
  const refund = E.sellValue(w.towers[0]);
  const before = w.components;
  assert.equal(E.sellTower(w, 0), true);
  assert.equal(w.components, before + refund);
  assert.equal(E.towerAt(w, cell.c, cell.r), null);
  assert.ok(refund > 0 && refund < E.TOWER_TYPES.breaker.cost, 'partial refund');
});

/* ---------- moving a tower ---------- */

/** A rich world with one tower built on the first buildable cell. */
function withTower(type = 'node') {
  const w = richWorld();
  const cell = firstBuildable(w);
  E.buildTower(w, cell.c, cell.r, type);
  return w;
}

/** The first empty, non-path cell that is not where tower `i` already stands. */
function otherFreeCell(w, i) {
  const t = w.towers[i];
  for (let r = 0; r < w.L.ROWS; r++) {
    for (let c = 0; c < w.L.COLS; c++) {
      if (w.blocked.has(E.cellKey(c, r))) continue;
      if (E.towerAt(w, c, r)) continue;
      if (t.c === c && t.r === r) continue;
      return { c, r };
    }
  }
  throw new Error('no free cell to move to');
}

test('a moved tower keeps everything it earned', () => {
  const w = withTower('breaker');
  const t = w.towers[0];
  E.addXp(t, E.xpForNext(1) + E.xpForNext(2));
  E.setPriority(w, 0, 'strongest');
  const level = t.level, xp = t.xp;
  assert.ok(level > 1, 'it levelled up first');

  const to = otherFreeCell(w, 0);
  assert.equal(E.moveTower(w, 0, to.c, to.r), true);
  assert.equal(t.c, to.c);
  assert.equal(t.r, to.r);
  assert.equal(t.level, level, 'levels are earned by fighting, not by standing still');
  assert.equal(t.xp, xp);
  assert.equal(t.priority, 'strongest');
  assert.equal(t.type, 'breaker');
});

test('moving charges the fee a sell-and-rebuild would have burned', () => {
  const w = withTower('breaker');
  const before = w.components;
  const to = otherFreeCell(w, 0);
  E.moveTower(w, 0, to.c, to.r);
  assert.equal(w.components, before - E.sellValue(w.towers[0]));
});

test('a move is refused where a build would be, and changes nothing', () => {
  const w = withTower();
  const t = w.towers[0];
  const at = { c: t.c, r: t.r };
  const purse = w.components;

  const onPath = [...w.blocked][0].split(',').map(Number);
  assert.equal(E.moveTower(w, 0, onPath[0], onPath[1]), false, 'not onto the route');
  assert.equal(E.moveTower(w, 0, -1, 0), false, 'not off the grid');
  assert.equal(E.moveTower(w, 0, t.c, t.r), false, 'staying put is not a move');

  // and not onto another tower
  const other = otherFreeCell(w, 0);
  E.buildTower(w, other.c, other.r, 'node');
  const purse2 = w.components;
  assert.equal(E.moveTower(w, 0, other.c, other.r), false, 'not onto an occupied cell');

  assert.equal(w.towers[0].c, at.c);
  assert.equal(w.towers[0].r, at.r);
  assert.equal(w.components, purse2, 'a refused move is free');
  assert.ok(purse >= purse2);
});

test('a move you cannot afford is refused', () => {
  const w = withTower('breaker');
  const to = otherFreeCell(w, 0);
  w.components = E.moveCost(w.towers[0]) - 1;
  assert.equal(E.canMove(w, 0, to.c, to.r), false);
  assert.equal(E.moveTower(w, 0, to.c, to.r), false);
  // and it goes through the moment the money is there
  w.components = E.moveCost(w.towers[0]);
  assert.equal(E.moveTower(w, 0, to.c, to.r), true);
  assert.equal(w.components, 0);
});

test('a moved tower reloads rather than arriving ready to fire', () => {
  const w = towerVsEnemy('breaker');
  E.step(w, 1 / 60);                       // fires, then starts cooling
  w.towers[0].cool = 0;                    // ready again
  const to = otherFreeCell(w, 0);
  E.moveTower(w, 0, to.c, to.r);
  assert.equal(w.towers[0].cool, E.stats(w, w.towers[0]).rate,
    'a move must not double as a free reload');
  assert.equal(w.towers[0].aim, null, 'and it re-acquires from the new cell');
});

/** A buildable cell that overlooks *no* part of the route within `type`'s
 *  range — the opposite of `overlook`, for testing a bad placement. */
function blindCell(w, type) {
  const range = stats0(type).range;
  for (let r = 0; r < w.L.ROWS; r++) {
    for (let c = 0; c < w.L.COLS; c++) {
      if (w.blocked.has(E.cellKey(c, r)) || E.towerAt(w, c, r)) continue;
      const tc = E.cellCenter(w.L, c, r);
      let sees = false;
      for (let d = 0; d <= w.pathLen && !sees; d += 4) {
        const p = E.atS(w.path, w.pathLen, d);
        if (Math.hypot(p.x - tc.x, p.y - tc.y) <= range) sees = true;
      }
      if (!sees) return { c, r };
    }
  }
  throw new Error(`every buildable cell overlooks the route for ${type}`);
}

test('a moved tower fights from where it landed', () => {
  const w = richWorld();
  // build somewhere useless, then move it onto a cell that overlooks the route
  const idle = blindCell(w, 'breaker');
  E.buildTower(w, idle.c, idle.r, 'breaker');
  const { c, r, d } = overlook(w, 'breaker');
  w.enemies.push({ type: 'load', dist: d, hp: 500, maxhp: 500, speed: 0, r: 15, slow: 0 });

  volley(w);
  const untouched = w.enemies[0].hp;

  assert.equal(E.moveTower(w, 0, c, r), true);
  // it arrives reloading, so give it its cooldown before expecting a shot
  const reload = E.stats(w, w.towers[0]).rate;
  volley(w, reload + 1 / 60);
  assert.ok(w.enemies[0].hp < untouched, 'it shoots from its new cell');
});

/* ---------- Sever, and the mark ---------- */

test('Sever marks what it hits, and the mark is not a slow', () => {
  const w = fullyEarned('sever');
  const e = w.enemies[0];
  assert.equal(e.marked, 0, 'nothing is marked to begin with');
  volley(w);
  assert.ok(e.marked > 0, 'the target is marked');
  assert.equal(e.slow, 0, 'and it is not slowed — this is a different status');
});

test('a marked target takes more from everything else', () => {
  // the same Node shot, against a marked target and an unmarked one
  const plain = towerVsEnemy('node');
  const hp0 = plain.enemies[0].hp;
  E.step(plain, 1 / 60);
  const plainDealt = hp0 - plain.enemies[0].hp;

  const marked = towerVsEnemy('node');
  marked.enemies[0].marked = E.MARK_DUR;
  const hp1 = marked.enemies[0].hp;
  E.step(marked, 1 / 60);
  const markedDealt = hp1 - marked.enemies[0].hp;

  assert.ok(markedDealt > plainDealt, `${markedDealt} vs ${plainDealt}`);
  assert.ok(Math.abs(markedDealt / plainDealt - E.MARK_BRITTLE) < 0.01,
    'and by exactly the mark multiplier');
});

test('the mark stacks with a slow, since they are two towers of setup', () => {
  const w = towerVsEnemy('node');
  const e = w.enemies[0];
  e.marked = E.MARK_DUR; e.slow = 1; e.slowStrength = 0.4;
  const hp0 = e.hp;
  E.step(w, 1 / 60);
  const dealt = hp0 - e.hp;

  const bare = towerVsEnemy('node');
  const hp1 = bare.enemies[0].hp;
  E.step(bare, 1 / 60);
  const plain = hp1 - bare.enemies[0].hp;
  assert.ok(Math.abs(dealt / plain - E.MARK_BRITTLE * E.SLOW_BRITTLE) < 0.02,
    'both multipliers apply');
});

test('a marked enemy cannot be mended, which is what answers Patch', () => {
  const build = (marked) => {
    const w = richWorld();
    const { d } = overlook(w, 'node');
    const hurt = { type: 'surge', dist: d, hp: 10, maxhp: 90, speed: 0, r: 12, slow: 0,
                   marked: marked ? E.MARK_DUR : 0 };
    const patch = { type: 'patch', dist: d + 8, hp: 44, maxhp: 44, speed: 0, r: 13, slow: 0 };
    w.enemies.push(hurt, patch);
    return { w, hurt };
  };
  const open = build(false);
  for (let i = 0; i < 30; i++) E.step(open.w, 1 / 60);
  assert.ok(open.hurt.hp > 10, 'an unmarked casualty is mended');

  const shut = build(true);
  const before = shut.hurt.hp;
  for (let i = 0; i < 30; i++) E.step(shut.w, 1 / 60);
  assert.ok(shut.hurt.hp <= before, 'a marked one is not');
});

test('the mark expires, and rides a save through', () => {
  const w = towerVsEnemy('node');
  w.enemies[0].marked = 0.1;
  for (let i = 0; i < 20; i++) E.step(w, 1 / 60);
  assert.equal(w.enemies[0].marked, 0, 'it runs out');

  const saved = towerVsEnemy('node');
  saved.enemies[0].marked = 2;
  const snap = JSON.parse(JSON.stringify(E.snapshot(saved)));
  const back = E.createWorld({});
  assert.equal(E.hydrate(back, snap), true);
  assert.equal(back.enemies[0].marked, 2, 'a resumed run remembers what was marked');
});

/* ---------- the opening ramp ---------- */

test('a first run opens on Node alone, with Damage and Rate in the armory', () => {
  const p = E.newProgress();
  assert.deepEqual(E.unlockedClasses(p), ['node'], 'one class to learn first');
  for (const t of ['dmg', 'rate']) assert.equal(E.trackUnlocked(p, t), true, `${t} from the start`);
  for (const t of ['range', 'splash']) assert.equal(E.trackUnlocked(p, t), false, `${t} waits`);
});

test('each class arrives one wave before the enemy it answers', () => {
  // the owner's call (DECISIONS 2026-10-14): the counter is in hand when its
  // enemy first turns up, rather than arriving with it
  assert.equal(E.CLASS_UNLOCK.breaker.best, E.ENEMY_UNLOCK.swarm - 1, 'Breaker before Swarm');
  assert.equal(E.CLASS_UNLOCK.coil.best, E.ENEMY_UNLOCK.phase - 1, 'Coil before Phase');
});

test('reaching a wave opens a class mid-run, once, and only going forward', () => {
  const p = E.newProgress();
  assert.deepEqual(E.recordWave(p, 1), []);
  assert.deepEqual(E.recordWave(p, 2), []);
  assert.deepEqual(E.recordWave(p, 3), [{ kind: 'class', key: 'breaker' }], 'Breaker at wave 3');
  assert.deepEqual(E.recordWave(p, 3), [], 'and only the first time');
  assert.deepEqual(E.recordWave(p, 8), [{ kind: 'class', key: 'coil' }], 'Coil at wave 8');
  assert.equal(p.best, 8);
  assert.deepEqual(E.recordWave(p, 4), [], 'a shorter run never walks it back');
  assert.equal(p.best, 8);
  assert.equal(E.classUnlocked(p, 'sever'), false, 'and no wave buys a win-gated class');
});

test('a jump past both thresholds opens both at once', () => {
  // a veteran whose best predates the ramp, seeded in one step
  const p = E.newProgress();
  assert.deepEqual(E.recordWave(p, 40).map(o => o.key).sort(), ['breaker', 'coil']);
});

test('the second run opens Range and Splash', () => {
  const p = E.newProgress();
  assert.deepEqual(E.recordRunStart(p), [], 'the first run opens nothing');
  assert.deepEqual(E.recordRunStart(p).map(o => o.key).sort(), ['range', 'splash']);
  assert.deepEqual(E.recordRunStart(p), [], 'and later runs nothing more');
  assert.equal(p.runs, 3);
});

test('the ramp is enforced by the engine, not only drawn by the shell', () => {
  const w = E.createWorld({ progress: E.newProgress() });
  w.components = 1e7;
  const cell = firstBuildable(w);
  assert.equal(E.canBuild(w, cell.c, cell.r, 'breaker'), false, 'no Breaker on a first run');
  assert.equal(E.buildTower(w, cell.c, cell.r, 'coil'), false, 'or Coil');
  assert.equal(E.buildTower(w, cell.c, cell.r, 'node'), true, 'Node builds');
  assert.equal(E.buyClassUpgrade(w, 'breaker', 'dmg'), false, 'no armory column for a locked class');
  assert.equal(E.buyClassUpgrade(w, 'node', 'range'), false, 'Range waits for the second run');
  assert.equal(E.buyClassUpgrade(w, 'node', 'dmg'), true, 'Damage sells');

  const p = E.newProgress();
  E.recordWave(p, 3);
  E.syncUnlocks(w, p);
  const next = otherFreeCell(w, 0);     // firstBuildable ignores towers, and Node stands there
  assert.equal(E.buildTower(w, next.c, next.r, 'breaker'), true, 'Breaker builds once wave 3 is reached');
});

test('stored progress keeps experience, and junk or an old save reads as none', () => {
  const p = E.sanitizeProgress(JSON.parse(JSON.stringify({ ...E.newProgress(), best: 12, runs: 4 })));
  assert.equal(p.best, 12); assert.equal(p.runs, 4);
  const old = E.sanitizeProgress({ wins: { easy: [0] } });   // a pre-ramp save
  assert.equal(old.best, 0); assert.equal(old.runs, 0);
  const junk = E.sanitizeProgress({ best: 'lots', runs: -3 });
  assert.equal(junk.best, 0); assert.equal(junk.runs, 0);
});

test('experience is never part of a snapshot', () => {
  // it lives on the progress object the shell stores, like the win ladder, so a
  // save cannot carry a class past what this player has reached
  const w = E.createWorld({ progress: seasoned() });
  const snap = JSON.stringify(E.snapshot(w));
  assert.ok(!/"best"|"runs"|"unlocked"/.test(snap), 'no experience fields in the save');
});

test('Sever is earned on Medium, and cannot be built before that', () => {
  const p = seasoned();
  assert.equal(E.classUnlocked(p, 'sever'), false);
  for (const t of ['node', 'breaker', 'coil']) {
    assert.equal(E.classUnlocked(p, t), true, `${t} is open to an experienced player`);
  }

  const locked = richWorld();
  E.syncUnlocks(locked, p);
  const cell = firstBuildable(locked);
  assert.equal(E.canBuild(locked, cell.c, cell.r, 'sever'), false, 'not without the win');
  assert.equal(E.buildTower(locked, cell.c, cell.r, 'sever'), false);

  E.recordWin(p, 'medium', 0);
  assert.equal(E.classUnlocked(p, 'sever'), true, 'one Medium circuit is the price');
  const open = richWorld();
  E.syncUnlocks(open, p);
  assert.equal(E.buildTower(open, cell.c, cell.r, 'sever'), true);
});

/* ---------- Chain and Veterancy ---------- */

test('Chain forks every Nth shot, deterministically', () => {
  /* Two enemies 40px apart along a stretch the tower covers: far enough that
     Node's splash (12px plus the enemy's radius) cannot reach the second, well
     inside a fork's reach (CHAIN_RADIUS). The lead is the further along, so
     the default 'first' priority aims at it, and any damage the second takes
     can only have come from a fork. At 18px apart the second was splashed on
     every shot, which only passed on the old landscape board by accident of
     where the tower stood. */
  const GAP = 40;
  const w = richWorld();
  const p = seasoned();
  for (const d of E.DIFFICULTY_KEYS) E.recordWin(p, d, 0);
  E.syncUnlocks(w, p);
  const { c, r, d } = overlook(w, 'node', GAP);
  assert.equal(E.buildTower(w, c, r, 'node'), true, 'built a node');
  w.classUpgrades.node.chain = 1;
  const every = E.chainEvery(1);
  assert.ok(every > 0);

  const lead = { type: 'load', dist: d + GAP, hp: 500, maxhp: 500, speed: 0, r: 15, slow: 0, marked: 0 };
  const second = { ...lead, dist: d };
  w.enemies.push(lead, second);

  let shots = 0, forked = 0;
  const rate = E.stats(w, w.towers[0]).rate;
  for (let i = 0; i < every * 3; i++) {
    const before = second.hp;
    E.step(w, 1 / 60);
    if (w.towers[0].cool > 0) shots++;      // it fired this frame
    if (second.hp < before) forked++;
    for (let k = 0; k < Math.ceil(rate * 60); k++) E.step(w, 1 / 60);
  }
  assert.ok(forked >= 2, `the fork happened repeatedly (${forked} of ${shots})`);
  assert.ok(forked < shots, 'but not on every shot');
});

test('a higher Chain level forks more often', () => {
  const gaps = [];
  for (let lvl = 1; lvl <= E.CLASS_MAX; lvl++) gaps.push(E.chainEvery(lvl));
  assert.equal(E.chainEvery(0), 0, 'unbought, it never forks');
  for (let i = 1; i < gaps.length; i++) {
    assert.ok(gaps[i] < gaps[i - 1], `level ${i + 1} forks sooner than level ${i}`);
  }
  assert.ok(gaps[gaps.length - 1] >= 2, 'and never every single shot');
});

test('a fork is not splash — it reaches past it, and Phase cannot shrug it off', () => {
  assert.ok(E.CHAIN_RADIUS > E.TOWER_TYPES.node.base.splash * 3,
    'a fork reaches well beyond a Node splash');
  const w = fullyEarned('node');
  w.classUpgrades.node.chain = E.CLASS_MAX;
  const lead = w.enemies[0];
  // far enough away that splash cannot touch it, near enough for a fork
  const far = { type: 'phase', dist: lead.dist + 60, hp: 900, maxhp: 900, speed: 0, r: 10,
                slow: 0, marked: 0 };
  w.enemies.push(far);
  const before = far.hp;
  for (let i = 0; i < 400 && far.hp === before; i++) volley(w);
  assert.ok(far.hp < before, 'the fork landed on a splash-resistant enemy at range');
});

test('Chain and Veterancy are earned, and refused until they are', () => {
  const p = seasoned();
  assert.equal(E.trackUnlocked(p, 'chain'), false);
  assert.equal(E.trackUnlocked(p, 'veterancy'), false);
  for (const t of E.CLASS_TRACKS_FREE) {
    assert.equal(E.trackUnlocked(p, t), true, `${t} needs no win`);
  }

  const w = richWorld();
  E.syncUnlocks(w, p);
  assert.equal(E.buyClassUpgrade(w, 'node', 'chain'), false, 'not without the win');
  assert.equal(E.buyClassUpgrade(w, 'node', 'dmg'), true, 'the open tracks still sell');

  E.recordWin(p, 'hard', 0);
  assert.equal(E.trackUnlocked(p, 'chain'), true, 'one Hard circuit buys Chain');
  assert.equal(E.trackUnlocked(p, 'veterancy'), false, 'Veterancy asks for more than that');

  for (const d of E.DIFFICULTY_KEYS) E.recordWin(p, d, 0);
  assert.equal(E.hasSweep(p), true, 'one circuit held on all three');
  assert.equal(E.trackUnlocked(p, 'veterancy'), true);

  const swept = richWorld();
  E.syncUnlocks(swept, p);
  assert.equal(E.buyClassUpgrade(swept, 'node', 'chain'), true);
  assert.equal(E.buyClassUpgrade(swept, 'node', 'veterancy'), true);
});

test('a class you have not earned has no upgrades to buy either', () => {
  const p = E.newProgress();
  const w = richWorld();
  E.syncUnlocks(w, p);
  const purse = w.components;

  /* The armory never resets, so a column for a tower you cannot build is
     somewhere to sink components permanently with nothing to show for it.
     Earning the class is what opens the class's upgrades. */
  for (const track of E.CLASS_TRACKS_FREE) {
    assert.equal(E.buyClassUpgrade(w, 'sever', track), false, `${track} is not for sale yet`);
    assert.equal(w.classUpgrades.sever[track], 0, 'and nothing was banked');
  }
  assert.equal(w.components, purse, 'nor charged for');
  assert.equal(E.buyClassUpgrade(w, 'node', 'dmg'), true, 'the earned classes still sell');

  E.recordWin(p, 'medium', 0);
  E.syncUnlocks(w, p);
  assert.equal(E.buyClassUpgrade(w, 'sever', 'dmg'), true, 'and the win opens them');
  assert.equal(w.classUpgrades.sever.dmg, 1);
});

test('Veterancy levels a tower faster without raising its ceiling', () => {
  const xpAfter = (levels) => {
    const w = towerVsEnemy('node');
    w.classUpgrades.node.veterancy = levels;
    w.enemies[0].hp = 1e6; w.enemies[0].maxhp = 1e6;
    for (let i = 0; i < 300; i++) E.step(w, 1 / 60);
    return w.towers[0].xp + (w.towers[0].level - 1) * 1e-9;
  };
  assert.ok(xpAfter(E.CLASS_MAX) > xpAfter(0) * 1.2, 'maxed, it earns visibly faster');

  // the ceiling is untouched: a level-10 tower is a level-10 tower
  const plain = E.createWorld({});
  const fast = E.createWorld({});
  fast.classUpgrades.node.veterancy = E.CLASS_MAX;
  const t = { type: 'node', level: E.MAX_LEVEL, xp: 0 };
  assert.equal(E.stats(fast, t).dmg, E.stats(plain, t).dmg, 'same damage at the top');
  assert.equal(E.stats(fast, t).range, E.stats(plain, t).range, 'same reach at the top');
});

/* ---------- circuits earned by a sweep ---------- */

test('the deep circuits need a sweep as well as the ladder', () => {
  assert.ok(E.ROUTE_COUNT > E.SWEPT_ROUTES, 'there are circuits past the first three');
  const p = E.newProgress();
  // win every circuit on Easy: the ladder alone must not reach the deep ones
  for (let i = 0; i < E.SWEPT_ROUTES; i++) E.recordWin(p, 'easy', i);
  assert.equal(E.routeUnlocked(p, 'easy', E.SWEPT_ROUTES), false,
    'an Easy-only player is not handed the earned boards');
  assert.equal(E.unlockedRoutes(p, 'easy'), E.SWEPT_ROUTES);

  // …and a sweep alone is not enough either: the ladder still applies
  const q = E.newProgress();
  for (const d of E.DIFFICULTY_KEYS) E.recordWin(q, d, 0);
  assert.equal(E.hasSweep(q), true);
  assert.equal(E.routeUnlocked(q, 'easy', E.SWEPT_ROUTES), false, 'the ladder is still there');

  for (let i = 0; i < E.SWEPT_ROUTES; i++) E.recordWin(q, 'easy', i);
  assert.equal(E.routeUnlocked(q, 'easy', E.SWEPT_ROUTES), true, 'both keys, and it opens');
});

test('a win says what it opened, so the banner can name the reward', () => {
  const p = E.newProgress();
  E.recordWin(p, 'easy', 0);
  const medium = E.rewardsFor(p, 'medium', 0);
  assert.deepEqual(medium, [{ kind: 'class', key: 'sever' }], 'Medium opens Sever');

  E.recordWin(p, 'medium', 0);
  const hard = E.rewardsFor(p, 'hard', 0);
  assert.deepEqual(hard.map(r => r.key).sort(), ['chain', 'veterancy'],
    'and the Hard win that completes the sweep opens both tracks');

  E.recordWin(p, 'hard', 0);
  assert.deepEqual(E.rewardsFor(p, 'hard', 1), [], 'nothing left to open twice');
});

/* ---------- towers firing ---------- */

/** Put one enemy at a known distance and one tower next to that point. */
/* Find a buildable cell that actually overlooks the route, and a stretch of
   path it covers — every distance from `d` to `d + span` inside the tower's
   range, so a test that wants two enemies near each other gets two enemies the
   tower can genuinely see.

   Both of these used to take the first empty cell and the first covered point
   and hope. That held only because route 0 started in the top-left corner and
   ran along the second row; reordering the routes by difficulty broke a dozen
   tests at once for a reason that had nothing to do with what any of them was
   testing. Searching for what the test needs is barely more code and does not
   care what shape the routes are. */
function overlook(w, type, span = 0) {
  const s = stats0(type);
  for (let r = 0; r < w.L.ROWS; r++) {
    for (let c = 0; c < w.L.COLS; c++) {
      if (w.blocked.has(E.cellKey(c, r))) continue;
      const tc = E.cellCenter(w.L, c, r);
      const covers = (d) => {
        const p = E.atS(w.path, w.pathLen, d);
        return Math.hypot(p.x - tc.x, p.y - tc.y) <= s.range;
      };
      for (let d = 0; d + span < w.pathLen; d += 3) {
        if (!covers(d) || !covers(d + span) || !covers(d + span / 2)) continue;
        return { c, r, d };
      }
    }
  }
  throw new Error(`no cell overlooks ${span}px of route within ${type}'s range`);
}

function towerVsEnemy(type, opts = {}) {
  const w = richWorld(opts);
  const { c, r, d } = overlook(w, type);
  E.buildTower(w, c, r, type);
  w.enemies.push({ type: 'load', dist: d, hp: 500, maxhp: 500, speed: 0, r: 15, slow: 0 });
  return w;
}
/** `towerVsEnemy`, but with everything earned first — the gated classes cannot
 *  be built out of a bare world, which is the whole point of them. */
function fullyEarned(type) {
  const w = richWorld();
  const p = seasoned();
  for (const d of E.DIFFICULTY_KEYS) E.recordWin(p, d, 0);
  E.syncUnlocks(w, p);
  const { c, r, d } = overlook(w, type);
  assert.equal(E.buildTower(w, c, r, type), true, `built a ${type}`);
  w.enemies.push({ type: 'load', dist: d, hp: 500, maxhp: 500, speed: 0, r: 15, slow: 0, marked: 0 });
  return w;
}

/** A fresh level-1 tower's numbers — what a newly built one actually fires at. */
const stats0 = (type) => E.stats(E.createWorld({}), { type, level: 1, xp: 0 });

test('a tower damages an enemy in range on its cooldown', () => {
  const w = towerVsEnemy('node');
  const hp0 = w.enemies[0].hp;
  E.step(w, 1 / 60);                 // first frame: cool is 0, so it fires
  assert.ok(w.enemies[0].hp < hp0, 'took damage');
  const afterShot = w.enemies[0].hp;
  E.step(w, 1 / 60);                 // still cooling — no second shot
  assert.equal(w.enemies[0].hp, afterShot, 'held fire during cooldown');
});

test("a breaker's round travels — nothing resolves until it lands", () => {
  const w = towerVsEnemy('breaker');
  const hp0 = w.enemies[0].hp;
  E.step(w, 1 / 60);
  assert.equal(w.slugs.length, 1, 'a round is in the air');
  assert.equal(w.enemies[0].hp, hp0, 'and the target is untouched while it flies');

  const flight = Math.hypot(w.slugs[0].tx - w.slugs[0].x, w.slugs[0].ty - w.slugs[0].y) / E.SLUG_SPEED;
  assert.ok(flight > 2 / 60, `flight must be visible, not sub-frame (${flight.toFixed(3)}s)`);

  for (let i = 0; i < 600 && w.slugs.length; i++) E.step(w, 1 / 60);
  assert.ok(w.enemies[0].hp < hp0, 'it landed, and then it hurt');
});

test('node and coil stay hitscan — a bolt of light must not arrive late', () => {
  for (const type of ['node', 'coil']) {
    const w = towerVsEnemy(type);
    const hp0 = w.enemies[0].hp;
    E.step(w, 1 / 60);
    assert.equal(w.slugs.length, 0, `${type} throws no projectile`);
    assert.ok(w.enemies[0].hp < hp0, `${type} damages on the frame it fires`);
  }
});

test('a round whose target dies mid-flight still bursts where it was aimed', () => {
  const w = richWorld();
  const { c, r, d } = overlook(w, 'breaker', 24);
  E.buildTower(w, c, r, 'breaker');
  const lead = { type: 'load', dist: d + 20, hp: 500, maxhp: 500, speed: 0, r: 15, slow: 0 };
  const behind = { type: 'load', dist: d + 24, hp: 500, maxhp: 500, speed: 0, r: 15, slow: 0 };
  w.enemies.push(lead, behind);

  E.step(w, 1 / 60);
  assert.equal(w.slugs.length, 1);
  // the aimed-at enemy is removed by something else while the round is in the air
  lead.hp = 0;
  const hpBehind = behind.hp;
  for (let i = 0; i < 600 && w.slugs.length; i++) E.step(w, 1 / 60);
  assert.ok(behind.hp < hpBehind, 'the splash it had already paid for still landed');
});

test('a tower ignores enemies out of range', () => {
  const w = richWorld();
  const cell = firstBuildable(w);
  E.buildTower(w, cell.c, cell.r, 'node');
  // enemy parked at the far end of the path, well away from a corner tower
  w.enemies.push({ type: 'surge', dist: w.pathLen - 1, hp: 20, maxhp: 20, speed: 0, r: 12, slow: 0 });
  const tc = E.cellCenter(w.L, cell.c, cell.r);
  const p = E.atS(w.path, w.pathLen, w.pathLen - 1);
  if (Math.hypot(p.x - tc.x, p.y - tc.y) > stats0('node').range) {
    E.step(w, 1 / 60);
    assert.equal(w.enemies[0].hp, 20, 'untouched');
  }
});

test('a coil slows what it hits', () => {
  const w = towerVsEnemy('coil');
  E.step(w, 1 / 60);
  assert.ok(w.enemies[0].slow > 0, 'slow timer running');
  assert.ok(w.enemies[0].slowStrength > 0, 'and a strength stamped');
});

test('a breaker splashes nearby enemies', () => {
  const w = richWorld();
  const cell = firstBuildable(w);
  const { c, r, d: d0 } = overlook(w, 'breaker', 24);
  E.buildTower(w, c, r, 'breaker');
  // two enemies a few px apart along the path, both near the target
  w.enemies.push({ type: 'load', dist: d0 + 20, hp: 500, maxhp: 500, speed: 0, r: 15, slow: 0 });
  w.enemies.push({ type: 'load', dist: d0 + 24, hp: 500, maxhp: 500, speed: 0, r: 15, slow: 0 });
  const hpA = w.enemies[0].hp, hpB = w.enemies[1].hp;
  volley(w);
  assert.ok(w.enemies[0].hp < hpA && w.enemies[1].hp < hpB, 'both took damage from one shot');
});

test('a tower re-aims mid-cooldown, so the barrel never points at nothing', () => {
  const w = towerVsEnemy('node');
  E.step(w, 1 / 60);                 // fires, aims at the only enemy
  const first = w.enemies[0];
  assert.equal(w.towers[0].aim, first, 'aimed at what it shot');

  // a second enemy at the same spot as the first — guaranteed in range, since
  // the tower just shot something there — then the first dies mid-cooldown
  w.enemies.push({ ...first, dist: first.dist, hp: 500 });
  first.hp = 0;
  E.step(w, 1 / 60);                 // still cooling — but must retarget anyway
  assert.ok(w.towers[0].cool > 0, 'still on cooldown');
  assert.equal(w.enemies.length, 1, 'the dead one was cleared');
  assert.equal(w.towers[0].aim, w.enemies[0], 'aim followed to the live enemy');
});

test('aim clears when the last target leaves range, even mid-cooldown', () => {
  const w = towerVsEnemy('node');
  E.step(w, 1 / 60);
  assert.ok(w.towers[0].aim, 'has a target');
  w.enemies.length = 0;
  E.step(w, 1 / 60);
  assert.equal(w.towers[0].aim, null, 'nothing to aim at');
});

test('a tower wakes and sleeps at different distances, so its art cannot strobe', () => {
  const w = towerVsEnemy('node');
  const t = w.towers[0];
  const c = E.cellCenter(w.L, t.c, t.r);
  const range = E.stats(w, t).range;

  // park an enemy just outside the waking threshold but inside the sleeping
  // one — the band that used to flip the answer every frame
  const e = w.enemies[0];
  const between = (E.READY_MARGIN + E.READY_SLEEP_MARGIN) / 2;
  let placed = false;
  for (let d = 0; d < w.pathLen; d += 1) {
    const p = E.atS(w.path, w.pathLen, d);
    const gap = Math.hypot(p.x - c.x, p.y - c.y) - range;
    if (gap > E.READY_MARGIN && gap < E.READY_SLEEP_MARGIN) {
      e.dist = d; placed = true;
      // sanity: `between` really does sit inside the band we just found
      assert.ok(gap > between - E.READY_MARGIN && gap < between + E.READY_SLEEP_MARGIN);
      break;
    }
  }
  assert.ok(placed, 'the route passes through the hysteresis band');

  assert.equal(E.towerReady(w, t), false, 'not near enough to wake a sleeping tower');
  assert.equal(E.towerReady(w, t, E.READY_SLEEP_MARGIN), true,
    'but near enough that a deployed one stays deployed');
});

test('the sleeping margin is the looser of the two', () => {
  assert.ok(E.READY_SLEEP_MARGIN > E.READY_MARGIN);
});

/* ---------- enemy abilities: making a favorite tower the wrong answer ---------- */

/** Park an enemy of `type` inside a fresh tower's range and return both. */
function towerVsType(towerType, enemyType, hp = 500) {
  const w = richWorld();
  const { c, r, d } = overlook(w, towerType);
  E.buildTower(w, c, r, towerType);
  const T = E.ENEMY_TYPES[enemyType];
  const e = { type: enemyType, dist: d, hp, maxhp: hp, speed: 0, r: T.r, slow: 0 };
  w.enemies.push(e);
  return { w, e };
}

test('armor blunts small hits far more than heavy ones', () => {
  // the point of Shell: Node's many weak shots are the wrong tool for it
  const node = towerVsType('node', 'shell');
  const nodeHp = node.e.hp; E.step(node.w, 1 / 60);
  const nodeDealt = nodeHp - node.e.hp;

  const breaker = towerVsType('breaker', 'shell');
  const bHp = breaker.e.hp; volley(breaker.w);
  const breakerDealt = bHp - breaker.e.hp;

  const armor = E.ENEMY_TYPES.shell.armor;
  assert.equal(nodeDealt, stats0('node').dmg - armor, 'flat reduction off a Node shot');
  assert.equal(breakerDealt, stats0('breaker').dmg - armor, 'and off a Breaker shot');
  // the same flat number costs the weak shot most of its damage and the heavy
  // one almost none — which is the whole reason a mix of towers is needed
  const nodeLoss = 1 - nodeDealt / stats0('node').dmg;
  const breakerLoss = 1 - breakerDealt / stats0('breaker').dmg;
  assert.ok(nodeLoss > breakerLoss * 3, `Node lost ${(nodeLoss * 100).toFixed(0)}%, Breaker ${(breakerLoss * 100).toFixed(0)}%`);
  // but Node is not written off — levelling it is a real answer
  const maxed = E.stats(E.createWorld({}), { type: 'node', level: E.MAX_LEVEL, xp: 0 });
  assert.ok(maxed.dmg - armor > (stats0('node').dmg - armor) * 2, 'a maxed Node gets meaningfully through');
});

test('armor never absorbs a hit completely', () => {
  const { w, e } = towerVsType('coil', 'shell');   // coil dmg is below shell armor
  const hp0 = e.hp;
  E.step(w, 1 / 60);
  assert.ok(e.hp < hp0, 'something still got through');
  assert.equal(hp0 - e.hp, E.MIN_DAMAGE, 'floored, not zeroed');
});

test('a brick stops one hit whole, whatever the hit was worth', () => {
  for (const type of ['node', 'breaker']) {
    const { w, e } = towerVsType(type, 'brick');
    e.plates = 2;
    const fire = () => { w.towers[0].cool = 0; type === 'node' ? E.step(w, 1 / 60) : volley(w); };
    fire();
    assert.deepEqual([e.plates, e.hp], [1, 500], `${type}: one brick, no damage`);
    while (e.plates) fire();
    const before = e.hp; fire();
    assert.ok(e.hp < before, `${type}: bare, it takes damage like anything else`);
  }
});

test('a Coil can set a Brick up through its bricks', () => {
  const { w, e } = towerVsType('coil', 'brick');
  e.plates = 8;
  E.step(w, 1 / 60);
  assert.equal(e.hp, 500);
  assert.ok(e.slow > 0);
  assert.equal(w.towers[0].xp || 0, 0, 'a stopped hit teaches nothing');
});

test('a Jam slows the reload of the towers near it, and two are no worse', () => {
  const shots = (jams, off = 0) => {
    const { w, e } = towerVsType('node', 'load', 1e6);
    let n = 0; w.fx.shot = () => n++;
    for (let i = 0; i < jams; i++) w.enemies.push({ type: 'jam', dist: e.dist + off, hp: 1e6, maxhp: 1e6, speed: 0, r: 14, slow: 0 });
    for (let i = 0; i < 60 * 30; i++) E.step(w, 1 / 60);
    return { n, jammed: w.towers[0].jammed };
  };
  const free = shots(0), one = shots(1), two = shots(2), far = shots(1, 900);
  assert.ok(Math.abs(free.n / one.n - E.JAM_SLOW) < 0.1, `${free.n} against ${one.n}`);
  assert.equal(two.n, one.n);
  assert.ok(one.jammed && !free.jammed);
  assert.equal(far.n, free.n, 'out of reach it does nothing');
  assert.ok(E.ENEMY_TYPES.jam.jams < stats0('breaker').range, 'a Breaker outranges it from level 1');
});

test('a Dash runs once it is badly hurt, and a Coil still holds it', () => {
  const T = E.ENEMY_TYPES.dash;
  const go = (share, slow = 0) => {
    const w = E.createWorld();
    const e = { type: 'dash', dist: 50, hp: 100 * share, maxhp: 100, speed: T.speed, r: T.r, slow, slowStrength: 0.4 };
    w.enemies.push(e); E.step(w, 0.1);
    return (e.dist - 50) / 0.1;
  };
  assert.ok(Math.abs(go(1) - T.speed) < 1e-6);
  assert.ok(Math.abs(go(T.boltsBelow - 0.05) - T.speed * T.boltSpeed) < 1e-6);
  assert.ok(Math.abs(go(T.boltsBelow - 0.05, 9) - T.speed * T.boltSpeed * 0.6) < 1e-6);
});

test('a Siege that gets through costs the core more than one', () => {
  const w = E.createWorld();
  w.enemies.push({ type: 'siege', dist: w.pathLen + 1, hp: 9, maxhp: 9, speed: 0, r: 25, slow: 0 });
  const core = w.integrity;
  E.step(w, 1 / 60);
  assert.equal(core - w.integrity, E.ENEMY_TYPES.siege.leak);
  w.integrity = 2;
  w.enemies.push({ type: 'siege', dist: w.pathLen + 1, hp: 9, maxhp: 9, speed: 0, r: 25, slow: 0 });
  E.step(w, 1 / 60);
  assert.deepEqual([w.integrity, w.over], [0, true], 'and never below nothing');
});

test('a resumed Brick keeps the bricks it had left', () => {
  const { w, e } = towerVsType('node', 'brick');
  e.plates = 3;
  const r = E.createWorld();
  assert.ok(E.hydrate(r, JSON.parse(JSON.stringify(E.snapshot(w)))));
  assert.equal(r.enemies[0].plates, 3);
});

test('splash resistance makes area damage the wrong tool', () => {
  // two enemies together: the direct target takes full damage either way, but
  // the collateral hit is what Phase shrugs off
  const build = (type) => {
    const w = richWorld();
    const { c, r, d } = overlook(w, 'breaker', 16);
    E.buildTower(w, c, r, 'breaker');
    // leader is the direct target; the follower only ever takes splash
    w.enemies.push({ type: 'surge', dist: d + 16, hp: 900, maxhp: 900, speed: 0, r: 12, slow: 0 });
    const follower = { type, dist: d + 4, hp: 900, maxhp: 900, speed: 0, r: 11, slow: 0 };
    w.enemies.push(follower);
    return { w, follower };
  };
  const plain = build('surge'); volley(plain.w);
  const tough = build('phase'); volley(tough.w);
  const plainTook = 900 - plain.follower.hp;
  const toughTook = 900 - tough.follower.hp;
  assert.ok(plainTook > 0, 'the plain follower was splashed');
  assert.ok(toughTook < plainTook, `phase took ${toughTook} vs ${plainTook}`);
});

test('a slow-immune enemy cannot be slowed, so Coil is wasted on it', () => {
  const normal = towerVsType('coil', 'surge');
  E.step(normal.w, 1 / 60);
  assert.ok(normal.e.slow > 0, 'an ordinary surge is slowed');

  const immune = towerVsType('coil', 'phase');
  E.step(immune.w, 1 / 60);
  assert.equal(immune.e.slow, 0, 'phase shrugs it off');
  assert.ok(immune.e.hp < 500, 'though the shot still hurt a little');
});

/* ---------- the tank: a moving swarm dispenser ---------- */

function tankWorld() {
  const w = richWorld();
  const T = E.ENEMY_TYPES.tank;
  w.enemies.push({ type: 'tank', dist: 400, hp: T.hp, maxhp: T.hp, speed: T.speed,
                   r: T.r, slow: 0, deployIn: T.deployEvery, stopFor: 0 });
  return w;
}
const swarmCount = (w) => w.enemies.filter(e => e.type === 'swarm').length;

test('a tank stops and deploys swarm on its timer', () => {
  const w = tankWorld();
  const T = E.ENEMY_TYPES.tank;
  assert.equal(swarmCount(w), 0);

  // run just past the deploy interval
  for (let i = 0; i < Math.ceil(T.deployEvery * 60) + 2; i++) E.step(w, 1 / 60);
  assert.equal(swarmCount(w), T.deployCount, 'a full batch came out');

  const tank = w.enemies.find(e => e.type === 'tank');
  assert.ok(tank.stopFor > 0, 'and it halted to do it');
});

test('a halted tank makes no forward progress', () => {
  const w = tankWorld();
  const T = E.ENEMY_TYPES.tank;
  for (let i = 0; i < Math.ceil(T.deployEvery * 60) + 2; i++) E.step(w, 1 / 60);

  const tank = w.enemies.find(e => e.type === 'tank');
  const held = tank.dist;
  E.step(w, 1 / 60);
  assert.equal(tank.dist, held, 'stationary while unloading');
});

test('a destroyed tank spills half a batch where it died', () => {
  const w = tankWorld();
  const T = E.ENEMY_TYPES.tank;
  const tank = w.enemies.find(e => e.type === 'tank');
  // pinned still, so this measures where the spill lands and not the frame of
  // travel the tank would otherwise make before the kill is resolved
  tank.speed = 0;
  const where = tank.dist;

  tank.hp = -1;
  E.step(w, 1 / 60);

  assert.equal(w.enemies.some(e => e.type === 'tank'), false, 'the tank is gone');
  assert.equal(swarmCount(w), Math.floor(T.deployCount / 2), 'half a batch, not a whole one');
  // spilled at the tank's position, not back at the start
  for (const s of w.enemies.filter(e => e.type === 'swarm')) {
    assert.ok(s.dist > where - 100 && s.dist <= where, `spilled near ${where}, got ${s.dist}`);
  }
});

test('deployed swarm carry the wave hp scale, like any other spawn', () => {
  const w = tankWorld();
  w.wave = 12;
  const tank = w.enemies.find(e => e.type === 'tank');
  tank.hp = -1;
  E.step(w, 1 / 60);
  const s = w.enemies.find(e => e.type === 'swarm');
  assert.equal(s.maxhp, Math.round(E.ENEMY_TYPES.swarm.hp * E.hpScale(12)));
});

test('a patch repairs its neighbors but not itself', () => {
  const w = richWorld();
  const heals = E.ENEMY_TYPES.patch.heals;
  const patch = { type: 'patch', dist: 100, hp: 20, maxhp: 44, speed: 0, r: 13, slow: 0 };
  const hurt  = { type: 'surge', dist: 120, hp: 10, maxhp: 20, speed: 0, r: 12, slow: 0 };
  w.enemies.push(patch, hurt);
  E.step(w, 0.5);
  assert.ok(hurt.hp > 10, 'the wounded surge was mended');
  assert.equal(patch.hp, 20, 'the patch did not heal itself');
  assert.ok(hurt.healed > 0, 'and the shell can see it happen');
});

test('a patch never heals past full, and only reaches so far', () => {
  const w = richWorld();
  const patch = { type: 'patch', dist: 0, hp: 44, maxhp: 44, speed: 0, r: 13, slow: 0 };
  const full  = { type: 'surge', dist: 10, hp: 20, maxhp: 20, speed: 0, r: 12, slow: 0 };
  // far enough along the path to be outside HEAL_RADIUS in pixels
  const far   = { type: 'surge', dist: w.pathLen * 0.5, hp: 5, maxhp: 20, speed: 0, r: 12, slow: 0 };
  w.enemies.push(patch, full, far);
  const pp = E.enemyPos(w, patch), fp = E.enemyPos(w, far);
  assert.ok(Math.hypot(pp.x - fp.x, pp.y - fp.y) > E.HEAL_RADIUS, 'setup: out of reach');
  E.step(w, 2);
  assert.equal(full.hp, 20, 'a healthy enemy is left alone');
  assert.equal(far.hp, 5, 'and one out of range gets nothing');
});

/* ---------- tower synergy: Coil sets targets up ---------- */

test('a slowed enemy takes bonus damage, which is what Coil is for', () => {
  const clean = towerVsType('node', 'surge');
  const h0 = clean.e.hp; E.step(clean.w, 1 / 60);
  const normal = h0 - clean.e.hp;

  const brittle = towerVsType('node', 'surge');
  brittle.e.slow = 1; brittle.e.slowStrength = 0.5;   // as a Coil would leave it
  const b0 = brittle.e.hp; E.step(brittle.w, 1 / 60);
  const boosted = b0 - brittle.e.hp;

  assert.ok(boosted > normal, `slowed took ${boosted}, clean took ${normal}`);
  assert.ok(Math.abs(boosted - normal * E.SLOW_BRITTLE) < 1e-6, 'by exactly the brittle factor');
});

test('a Coil sets up the next tower rather than its own shot', () => {
  // the ordering that makes Coil support rather than a weak gun: its own hit is
  // resolved against the slow that was already there, not the one it applies
  const { w, e } = towerVsType('coil', 'surge');
  const s = stats0('coil');
  const hp0 = e.hp;
  E.step(w, 1 / 60);
  assert.equal(hp0 - e.hp, s.dmg, 'its own shot got no brittle bonus');
  assert.ok(e.slow > 0, 'but the target is now set up');
});

/* ---------- saving a run in progress ---------- */

test('a snapshot round-trips a run exactly', () => {
  const w = richWorld({ routeIndex: 2, seed: 1234 });
  // build a spread of towers and get a wave going
  let built = 0;
  for (let r = 0; r < w.L.ROWS && built < 5; r++)
    for (let c = 0; c < w.L.COLS && built < 5; c++)
      if (E.buildTower(w, c, r, E.TOWER_KEYS[built % 3])) { w.towers[built].level = 1 + built % 3; w.towers[built].xp = built * 2; built++; }
  E.startWave(w);
  for (let i = 0; i < 200; i++) E.step(w, 1 / 60);
  assert.ok(w.enemies.length > 0, 'setup: enemies are on the board');

  const snap = JSON.parse(JSON.stringify(E.snapshot(w)));   // as it would be stored
  const fresh = E.createWorld({ routeIndex: 0 });
  assert.equal(E.hydrate(fresh, snap), true);

  assert.equal(fresh.routeIndex, 2, 'the run keeps its own circuit');
  assert.equal(fresh.wave, w.wave);
  assert.equal(fresh.components, w.components);
  assert.equal(fresh.integrity, w.integrity);
  assert.equal(fresh.score, w.score);
  assert.deepEqual(fresh.towers.map(t => `${t.c},${t.r},${t.type},${t.level},${t.xp}`),
                   w.towers.map(t => `${t.c},${t.r},${t.type},${t.level},${t.xp}`));
  assert.deepEqual(fresh.enemies.map(e => `${e.type}:${e.dist.toFixed(3)}:${e.hp}`),
                   w.enemies.map(e => `${e.type}:${e.dist.toFixed(3)}:${e.hp}`));
  // the derived fields were rebuilt from routeIndex, not stored
  assert.deepEqual([...fresh.blocked].sort(), [...E.pathCells(fresh.L, 2)].sort());
  assert.ok(Math.abs(fresh.pathLen - E.buildPath(fresh.L, 2).pathLen) < 1e-9);
});

test('a restored run keeps playing identically', () => {
  const w = richWorld({ seed: 99 });
  let built = 0;
  for (let r = 0; r < w.L.ROWS && built < 6; r++)
    for (let c = 0; c < w.L.COLS && built < 6; c++)
      if (E.buildTower(w, c, r, 'node')) built++;
  E.startWave(w);
  for (let i = 0; i < 120; i++) E.step(w, 1 / 60);

  const resumed = E.createWorld();
  E.hydrate(resumed, JSON.parse(JSON.stringify(E.snapshot(w))));
  // run both on from the same point; they must stay in lockstep
  for (let i = 0; i < 300; i++) { E.step(w, 1 / 60); E.step(resumed, 1 / 60); }
  assert.equal(resumed.score, w.score, 'same score after playing on');
  assert.equal(resumed.integrity, w.integrity, 'same integrity');
  assert.equal(resumed.enemies.length, w.enemies.length, 'same enemies alive');
});

test('towers re-acquire after a restore, since aim cannot be serialised', () => {
  // `aim` holds a live enemy object; JSON cannot carry object identity, so it
  // is dropped and rebuilt. Safe only because step() re-acquires every frame.
  const w = towerVsEnemy('node');
  E.step(w, 1 / 60);
  assert.ok(w.towers[0].aim, 'setup: aiming at something');
  const snap = JSON.parse(JSON.stringify(E.snapshot(w)));
  assert.equal('aim' in snap.towers[0], false, 'aim is not stored');

  const fresh = E.createWorld();
  E.hydrate(fresh, snap);
  assert.equal(fresh.towers[0].aim, null, 'starts blank');
  E.step(fresh, 1 / 60);
  assert.ok(fresh.towers[0].aim, 'and is re-acquired on the next frame');
  assert.ok(fresh.enemies.includes(fresh.towers[0].aim), 'pointing at a real live enemy');
});

test('a corrupt or foreign snapshot is refused rather than half-applied', () => {
  const good = E.snapshot(richWorld());
  for (const bad of [
    null, undefined, 42, 'nope', {},
    { ...good, towers: 'not an array' },
    { ...good, routeIndex: 'B' },
    { ...good, towers: [{ c: 1, r: 1, type: 'deathray', level: 1 }] },
    { ...good, enemies: [{ type: 'kraken', dist: 0, hp: 1, maxhp: 1 }] },
  ]) {
    const w = E.createWorld();
    const before = JSON.stringify(E.snapshot(w));
    assert.equal(E.hydrate(w, bad), false, `should have refused: ${String(JSON.stringify(bad)).slice(0, 50)}`);
    assert.equal(JSON.stringify(E.snapshot(w)), before, 'and changed nothing');
  }
});

test('an out-of-range route index is wrapped, not trusted', () => {
  const w = E.createWorld();
  assert.equal(E.hydrate(w, { ...E.snapshot(w), routeIndex: 99 }), true);
  assert.ok(w.routeIndex >= 0 && w.routeIndex < E.ROUTE_COUNT);
});

/* ---------- enemies: movement, kills, leaks ---------- */

test('enemies advance along the path', () => {
  const w = E.createWorld();
  w.enemies.push({ type: 'surge', dist: 0, hp: 20, maxhp: 20, speed: 60, r: 12, slow: 0 });
  E.step(w, 0.5);
  assert.ok(Math.abs(w.enemies[0].dist - 30) < 1e-6, 'moved speed*dt');
});

test('a killed enemy pays bounty and score and is removed', () => {
  const w = E.createWorld();
  const comp0 = w.components, score0 = w.score;
  w.enemies.push({ type: 'surge', dist: 40, hp: -1, maxhp: 20, speed: 0, r: 12, slow: 0 });
  E.step(w, 1 / 60);
  assert.equal(w.enemies.length, 0, 'removed');
  assert.equal(w.components, comp0 + E.ENEMY_TYPES.surge.bounty);
  assert.equal(w.score, score0 + E.ENEMY_TYPES.surge.bounty);
});

test('an enemy reaching the core costs integrity', () => {
  const w = E.createWorld();
  const life0 = w.integrity;
  w.enemies.push({ type: 'surge', dist: w.pathLen, hp: 20, maxhp: 20, speed: 60, r: 12, slow: 0 });
  E.step(w, 1 / 60);
  assert.equal(w.integrity, life0 - 1);
  assert.equal(w.enemies.length, 0, 'the leaked enemy is gone');
});

test('losing the last integrity ends the run', () => {
  const w = E.createWorld();
  w.integrity = 1;
  w.enemies.push({ type: 'surge', dist: w.pathLen, hp: 20, maxhp: 20, speed: 60, r: 12, slow: 0 });
  E.step(w, 1 / 60);
  assert.equal(w.integrity, 0);
  assert.equal(w.over, true);
});

/* ---------- targeting priority ---------- */

test('priority decides which of several targets a tower picks', () => {
  const make = (priority) => {
    const w = richWorld();
    const { c, r, d } = overlook(w, 'node', 30);
    E.buildTower(w, c, r, 'node');
    w.towers[0].priority = priority;
    // a leader further along, a straggler behind it, and a tougher one between
    w.enemies.push({ type: 'surge', dist: d + 30, hp: 20, maxhp: 20, speed: 0, r: 12, slow: 0 });
    w.enemies.push({ type: 'surge', dist: d, hp: 20, maxhp: 20, speed: 0, r: 12, slow: 0 });
    w.enemies.push({ type: 'load', dist: d + 15, hp: 400, maxhp: 400, speed: 0, r: 19, slow: 0 });
    E.step(w, 1 / 60);
    return w.towers[0].aim;
  };
  assert.equal(make('first').dist, make('first').dist);
  assert.equal(make('first').type, 'surge');
  assert.ok(make('first').dist > make('last').dist, 'first is ahead of last');
  assert.equal(make('strongest').type, 'load', 'strongest goes for the big one');
});

test('an unset priority behaves as "first", so old saves still aim sensibly', () => {
  const w = richWorld();
  const { c, r, d } = overlook(w, 'node', 30);
  E.buildTower(w, c, r, 'node');
  delete w.towers[0].priority;
  w.enemies.push({ type: 'surge', dist: d, hp: 20, maxhp: 20, speed: 0, r: 12, slow: 0 });
  w.enemies.push({ type: 'surge', dist: d + 30, hp: 20, maxhp: 20, speed: 0, r: 12, slow: 0 });
  E.step(w, 1 / 60);
  assert.equal(w.towers[0].aim.dist, d + 30);
});

test('setPriority only accepts priorities it knows', () => {
  const w = richWorld();
  const cell = firstBuildable(w);
  E.buildTower(w, cell.c, cell.r, 'node');
  assert.equal(E.setPriority(w, 0, 'strongest'), true);
  assert.equal(w.towers[0].priority, 'strongest');
  assert.equal(E.setPriority(w, 0, 'nearest'), false, 'not a real mode');
  assert.equal(w.towers[0].priority, 'strongest', 'and it was left alone');
});

/* ---------- waves ---------- */

test('rush latches on, and pulls the wave in faster while it is held', () => {
  const plain = richWorld(); E.startWave(plain);
  const rushed = richWorld(); E.startWave(rushed);
  assert.equal(E.setRush(rushed, true), true);
  assert.equal(rushed.rushing, true, 'the latch is visibly on');

  for (let i = 0; i < 120; i++) { E.step(plain, 1 / 60); E.step(rushed, 1 / 60); }
  assert.ok(rushed.spawnQueue.length < plain.spawnQueue.length,
    `rushing released more of the wave (${rushed.spawnQueue.length} left vs ${plain.spawnQueue.length})`);
  // nothing is lost, only hurried: everything released is on the board
  assert.ok(rushed.enemies.length > plain.enemies.length);
});

test('rush speeds the wave up, not the run — enemies still walk at their own pace', () => {
  const w = richWorld();
  E.startWave(w);
  E.step(w, 1 / 60);
  const e = w.enemies[0];
  const d0 = e.dist;
  E.setRush(w, true);
  E.step(w, 1 / 60);
  const rushedStep = e.dist - d0;
  E.setRush(w, false);
  const d1 = e.dist;
  E.step(w, 1 / 60);
  assert.equal(rushedStep, e.dist - d1, 'the same enemy covers the same ground either way');
});

test('the rush latch can be let go, and lets go of itself when the wave is all out', () => {
  const w = richWorld();
  E.startWave(w);
  E.setRush(w, true);
  E.setRush(w, false);
  assert.equal(w.rushing, false, 'it can be turned off early');

  E.setRush(w, true);
  for (let i = 0; i < 6000 && w.spawnQueue.length; i++) E.step(w, 1 / 60);
  assert.equal(w.spawnQueue.length, 0, 'the wave finished arriving');
  assert.equal(w.rushing, false, 'and the latch released itself');
});

test('there is nothing to rush between waves', () => {
  const w = richWorld();
  assert.equal(E.setRush(w, false), true, 'turning it off is always allowed');
  assert.equal(E.setRush(w, true), false, 'no wave running');
  assert.equal(w.rushing, false);
  E.startWave(w);
  w.spawnQueue = [];
  assert.equal(E.setRush(w, true), false, 'everything already out');
  assert.equal(w.rushing, false);
});

test('wave groups overlap instead of queueing end to end', () => {
  // Wave 9 has several types unlocked, so there is something to overlap.
  const w = richWorld();
  w.wave = 8;
  E.startWave(w);
  const byType = new Map();
  for (const s of w.spawnQueue) {
    const e = byType.get(s.type) || { first: Infinity, last: -Infinity };
    e.first = Math.min(e.first, s.at); e.last = Math.max(e.last, s.at);
    byType.set(s.type, e);
  }
  const spans = [...byType.values()].sort((a, b) => a.first - b.first);
  assert.ok(spans.length >= 3, 'several types this deep');
  const overlaps = spans.filter((s, i) => i > 0 && s.first < spans[i - 1].last);
  assert.ok(overlaps.length > 0, 'at least one group opens before the last one finishes');
});

test('a deep wave brings second releases, not just longer queues', () => {
  const count = (wave, type) =>
    E.wavePlan(wave).filter(g => g.type === type).length;
  assert.equal(count(11, 'surge'), 1, 'one surge group before the threshold');
  assert.equal(count(12, 'surge'), 2, 'and a second release after it');
});

test('wavePlan escalates and introduces tougher types over time', () => {
  const w1 = E.wavePlan(1), w6 = E.wavePlan(6);
  assert.ok(w1.length >= 1);
  assert.equal(w1[0].type, 'surge');
  assert.ok(w6.length > w1.length, 'more groups later');
  assert.ok(w6.some(g => g.type === 'load'), 'loads arrive by wave 6');
  assert.ok(E.hpScale(10) > E.hpScale(1), 'enemies toughen');
});

test('waves stop growing and get tougher instead', () => {
  const size = (n) => E.wavePlan(n).reduce((a, g) => a + g.count, 0);
  const cap = E.WAVE_SIZE_CAP;
  assert.ok(size(cap) > size(cap - 1), 'still growing up to the cap');
  for (let n = cap + 1; n < 60; n++) {
    if (!E.isSurgeWave(n)) assert.ok(size(n) <= size(cap) && size(n) > size(cap) * 0.85, `wave ${n} sends ${size(n)}`);
  }
  // the cap must not switch off surges, which are read from the real wave number
  assert.ok(size(40) > size(39), 'wave 40 is still a surge');
  for (const d of E.DIFFICULTY_KEYS) {
    assert.ok(E.hpScale(29, d) / E.hpScale(19, d) > E.hpScale(19, d) / E.hpScale(14, d) * 0.8,
      `${d}: health has to carry the climb the count no longer does`);
  }
});

test('the wave preview names the worst of what is coming', () => {
  assert.deepEqual([...E.DANGER].sort(), [...E.ENEMY_KEYS].sort(), 'every enemy has a place in the order');
  assert.deepEqual(E.waveThreats(1), ['surge']);
  assert.deepEqual(E.waveThreats(40), ['siege', 'jam', 'dash']);
  for (let n = 1; n <= 60; n++) {
    const sent = E.waveRoster(n).map(r => r.type), t = E.waveThreats(n);
    assert.equal(t.length, Math.min(3, sent.length));
    assert.ok(t.every(k => sent.includes(k)), `wave ${n} never warns of what is not in it`);
    assert.equal(t.includes('siege'), sent.includes('siege'), 'a Siege is never left out');
  }
});

test('the later enemies take places in a wave rather than adding to it', () => {
  // what changes past wave 14 is the question asked, not the weight of the wave
  const weigh = (n, k) => E.wavePlan(n).reduce((a, g) => a + g.count * E.ENEMY_TYPES[g.type][k], 0);
  for (const k of ['hp', 'bounty']) for (let n = E.WAVE_SIZE_CAP + 1; n < 60; n++) {
    const like = E.isSurgeWave(n) ? 20 : E.WAVE_SIZE_CAP;
    const ratio = weigh(n, k) / weigh(like, k);
    assert.ok(ratio > 0.88 && ratio < 1.08, `wave ${n} carries ${ratio.toFixed(2)}x the ${k} of wave ${like}`);
  }
  for (let n = 1; n < 60; n++) for (const g of E.wavePlan(n)) assert.ok(Number.isInteger(g.count) && g.count > 0, `wave ${n} ${g.type}`);
});

test('a new enemy still arrives late in a run, on every difficulty', () => {
  const late = ['brick', 'jam', 'dash', 'siege'];
  for (const t of late) {
    assert.equal(E.waveRoster(E.ENEMY_UNLOCK[t]).find(r => r.type === t)?.isNew, true, t);
    assert.ok(!E.isSurgeWave(E.ENEMY_UNLOCK[t]), `${t} is met on an ordinary wave first`);
  }
  assert.ok(E.ENEMY_UNLOCK.dash < E.winWave('easy') && E.ENEMY_UNLOCK.siege < E.winWave('medium'));
  for (let n = 1; n <= 60; n++) assert.ok((E.waveRoster(n).find(r => r.type === 'siege')?.count ?? 0) <= 1, 'one Siege at a time');
});

/* ---------- calling a wave early ---------- */

/** A run on `wave` with a share of it still queued and nothing on the road. */
function arriving(wave = 5) {
  const w = richWorld();
  w.wave = wave - 1; E.startWave(w);
  return w;
}

test('calling early is offered only while the wave is still arriving', () => {
  const w = E.createWorld();
  assert.equal(E.earlyBonus(w), 0, 'nothing before the first wave');
  const v = arriving();
  const full = E.earlyBonus(v);
  assert.ok(full > 0);
  v.spawnQueue = v.spawnQueue.slice(Math.floor(v.spawnQueue.length / 2));
  const half = E.earlyBonus(v);
  assert.ok(half > 0 && half < full, 'later is worth less');
  v.spawnQueue = [];
  v.enemies.push({ type: 'load', dist: 10, hp: 99, maxhp: 99, speed: 0, r: 19, slow: 0, wave: 5 });
  assert.equal(E.earlyBonus(v), 0, 'stragglers pay nothing, so Auto earns nothing');
});

test('the early bonus is paid when the called wave is beaten, and once', () => {
  const w = arriving(5), pay = E.earlyBonus(w), paid = [];
  w.fx.early = (p, n) => paid.push([p, n]);
  const purse = w.components;
  E.startWave(w);
  assert.equal(w.components, purse, 'nothing for pressing the button');
  E.step(w, 1 / 60);
  assert.deepEqual(paid, [], 'nor while it is still coming');
  w.spawnQueue = []; w.enemies = [];
  E.step(w, 1 / 60); E.step(w, 1 / 60);
  assert.deepEqual(paid, [[pay, 6]]);
  assert.equal(w.components, purse + pay);
});

test('what is owed survives a save, and dies with the run', () => {
  const w = arriving(5);
  E.startWave(w);
  const owed = w.early.map(b => ({ ...b }));
  assert.equal(owed.length, 1);
  const r = E.createWorld();
  assert.ok(E.hydrate(r, JSON.parse(JSON.stringify(E.snapshot(w)))));
  assert.deepEqual(r.early, owed);
  const old = JSON.parse(JSON.stringify(E.snapshot(w))); delete old.early;
  assert.ok(E.hydrate(r, old) && r.early.length === 0, 'a save from before the bonus');
  E.resetGame(w);
  assert.deepEqual(w.early, []);
});

test('the bonus is a tip, not a second income', () => {
  for (let n = 1; n < 60; n++) {
    const worth = E.wavePlan(n + 1).reduce((a, g) => a + g.count * E.ENEMY_TYPES[g.type].bounty, 0);
    assert.ok(E.earlyBonus(arriving(n)) <= worth * E.EARLY_SHARE, `wave ${n}`);
  }
});

test('a short road opens richer and climbs more gently', () => {
  for (const d of E.DIFFICULTY_KEYS) {
    const long = E.createWorld({ difficulty: d, routeIndex: 0 });
    const short = E.createWorld({ difficulty: d, routeIndex: E.SHORT_ROADS });
    assert.equal(short.components - long.components, E.SHORT_ROAD_PURSE);
    E.resetGame(short);
    assert.equal(short.components, E.startComponents(d, E.SHORT_ROADS), 'and a restart keeps it');
    assert.equal(E.hpScale(10, d, 0), E.hpScale(10, d, E.SHORT_ROADS), 'early waves are the same');
    assert.ok(E.hpScale(25, d, 0) > E.hpScale(25, d, E.SHORT_ROADS));
  }
});

test('the next-wave preview says exactly what the wave sends', () => {
  const met = new Set();
  for (let n = 1; n <= 60; n++) {
    const roster = E.waveRoster(n);
    const w = E.createWorld();
    w.wave = n - 1;
    E.startWave(w);
    const sent = {};
    for (const s of w.spawnQueue) sent[s.type] = (sent[s.type] || 0) + 1;
    assert.deepEqual(Object.fromEntries(roster.map(r => [r.type, r.count])), sent, `wave ${n}`);
    for (const r of roster) {
      if (r.isNew) assert.ok(!met.has(r.type), `${r.type} called new twice`);
      met.add(r.type);
    }
  }
});

test('startWave queues spawns and step releases them over time', () => {
  const w = E.createWorld();
  assert.equal(E.startWave(w), true);
  assert.equal(w.wave, 1);
  assert.ok(w.waveActive);
  assert.equal(w.betweenWaves, false);
  assert.ok(w.spawnQueue.length > 0);
  assert.equal(w.enemies.length, 0, 'nothing out yet');
  E.step(w, 0.01);
  assert.equal(w.enemies.length, 1, 'the first surge is released at t=0');
});

test('startWave works mid-wave, overlapping rather than queuing after', () => {
  const w = E.createWorld();
  E.startWave(w);
  E.step(w, 5);   // let some of wave 1 release and the clock advance
  const releasedSoFar = w.enemies.length;
  const remainingWave1 = w.spawnQueue.length;

  assert.equal(E.startWave(w), true, 'starting early works mid-wave');
  assert.equal(w.wave, 2);
  assert.ok(w.waveActive, 'still (or again) active');
  // wave 2's spawns are appended, not a replacement — the old queue's
  // still-pending entries survive alongside the new ones
  assert.ok(w.spawnQueue.length > remainingWave1,
    'wave 2 spawns were appended onto whatever wave 1 had left');
  assert.equal(w.enemies.length, releasedSoFar, 'nothing already on the board was touched');
});

test('stepping the same world twice per frame is what fast-forward is', () => {
  /* The shell's fast-forward calls `step` N times per frame rather than
     handing it N× the dt — a 4× dt would overshoot the sub-step sizes the
     spawn and collision code assume. This pins the property that makes that
     safe: N normal steps land where N frames of normal play would. */
  const slow = E.createWorld({ seed: 7 });
  const fast = E.createWorld({ seed: 7 });
  E.startWave(slow); E.startWave(fast);

  for (let i = 0; i < 8; i++) E.step(slow, 1 / 60);
  for (let i = 0; i < 4; i++) { E.step(fast, 1 / 60); E.step(fast, 1 / 60); }

  assert.equal(fast.clock.toFixed(6), slow.clock.toFixed(6), 'same elapsed time');
  assert.equal(fast.enemies.length, slow.enemies.length, 'same enemies released');
});

test('clearing a wave flags betweenWaves and pays a bonus', () => {
  const w = E.createWorld();
  E.startWave(w);
  w.spawnQueue = [];            // pretend everything has spawned
  w.enemies = [];               // and been dealt with
  const score0 = w.score;
  E.step(w, 1 / 60);
  assert.equal(w.waveActive, false);
  assert.equal(w.betweenWaves, true);
  assert.ok(w.score > score0, 'clear bonus');
});

/* ---------- full-run sanity ---------- */

test('a scripted run survives several waves without corrupting state', () => {
  const w = richWorld({ seed: 4242 });
  // ring the whole path with nodes so waves actually get cleared
  let built = 0;
  for (let r = 0; r < w.L.ROWS && built < 24; r++) {
    for (let c = 0; c < w.L.COLS && built < 24; c++) {
      if (E.buildTower(w, c, c === 0 ? r : r, 'node')) built++;
    }
  }
  assert.ok(built > 0, 'placed some towers');

  for (let wave = 0; wave < 4 && !w.over; wave++) {
    E.startWave(w);
    let guard = 0;
    while (w.waveActive && guard++ < 20000) {
      E.step(w, 1 / 60);
      // invariants every frame
      for (const e of w.enemies) {
        assert.ok(e.dist >= 0, 'never behind the start');
        assert.ok(Number.isFinite(e.hp));
      }
      assert.ok(w.integrity >= 0 && w.integrity <= E.START_INTEGRITY);
      assert.ok(w.components >= 0);
      if (w.over) break;
    }
    assert.ok(guard < 20000, `wave ${wave + 1} terminated`);
  }
  assert.ok(true, 'ran without an assertion firing');
});

test('a restored run keeps wave tags and a deployer\'s clock', () => {
  const w = E.createWorld();
  for (let i = 0; i < 10; i++) E.startWave(w);
  let tank;
  for (let i = 0; i < 20000 && !tank; i++) {
    w.integrity = 99;
    E.step(w, 1 / 60);
    tank = w.enemies.find(e => e.type === 'tank');
  }
  assert.ok(tank, 'setup: a tank is on the board');
  assert.ok(w.spawnQueue.length, 'setup: spawns are still queued');
  const r = E.createWorld();
  assert.ok(E.hydrate(r, JSON.parse(JSON.stringify(E.snapshot(w)))));
  const back = r.enemies.find(e => e.type === 'tank');
  assert.equal(back.deployIn, tank.deployIn);
  assert.equal(back.stopFor, tank.stopFor);
  assert.equal(back.wave, tank.wave);
  assert.equal(r.spawnQueue[0].wave, w.spawnQueue[0].wave);
});

/* ---------- kits ---------- */

/** A tower of `type` at the kit level, with `kit` taken. */
const kitted = (type, kit, level = E.KIT_LEVEL) => {
  const w = E.createWorld();
  for (const k of E.TOWER_KEYS) w.unlocked.classes[k] = true;
  const { c, r } = overlook(w, type, 60);
  w.components = 1e6;
  assert.ok(E.buildTower(w, c, r, type));
  const t = w.towers[0];
  t.level = level;
  if (kit) assert.ok(E.chooseKit(w, 0, kit), `${type} takes ${kit}`);
  return { w, t };
};
/** Put enemies at these distances along the road, standing still. */
const stand = (w, type, dists, hp = 1e6) => dists.map(dist => {
  const e = { type, dist, hp, maxhp: hp, speed: 0, r: 12, slow: 0, wave: 1 };
  w.enemies.push(e);
  return e;
});
/** Distances along the road inside a tower's reach, `gap` apart. */
const inReach = (w, t, n, gap = 30) => {
  const c = E.cellCenter(w.L, t.c, t.r), reach = E.stats(w, t).range - 6, out = [];
  for (let d = 0; d < w.pathLen && out.length < n; d += gap) {
    const p = E.atS(w.path, w.pathLen, d);
    if (Math.hypot(p.x - c.x, p.y - c.y) < reach) out.push(d);
  }
  assert.equal(out.length, n, 'the tower overlooks that much road');
  return out;
};

test('a kit is earned by level, taken once, and only from its own class', () => {
  const { w, t } = kitted('node', null, E.KIT_LEVEL - 1);
  assert.equal(E.kitReady(t), false);
  assert.equal(E.chooseKit(w, 0, 'long'), false, 'too green');
  t.level = E.KIT_LEVEL;
  assert.equal(E.kitReady(t), true);
  assert.equal(E.chooseKit(w, 0, 'siege'), false, 'a Breaker kit');
  assert.equal(E.chooseKit(w, 0, 'toString'), false);
  const had = w.components;
  assert.equal(E.chooseKit(w, 0, 'long'), true);
  assert.equal(w.components, had, 'and it is free');
  assert.equal(E.kitReady(t), false);
  assert.equal(E.chooseKit(w, 0, 'twin'), false, 'for good');
  assert.equal(t.kit, 'long');
});

test('every class has exactly two kits, and they say what they do', () => {
  assert.deepEqual(Object.keys(E.KITS).sort(), [...E.TOWER_KEYS].sort());
  for (const kits of Object.values(E.KITS)) {
    assert.equal(Object.keys(kits).length, 2);
    for (const K of Object.values(kits)) assert.ok(K.name && K.blurb.length < 75, K.name);
  }
});

test('a Long gun reaches further and hits harder, more slowly', () => {
  const at = (kit) => E.stats(null, { type: 'node', level: 5, kit });
  assert.ok(at('long').range > at().range && at('long').dmg > at().dmg && at('long').rate > at().rate);
});

test('Split fire hits two enemies at once, or one of them twice', () => {
  const { w, t } = kitted('node', 'twin');
  const [a, b] = stand(w, 'load', inReach(w, t, 2, 40));
  E.step(w, 1 / 60);
  assert.ok(a.hp < 1e6 && b.hp < 1e6);
  const solo = kitted('node', 'twin');
  const [c] = stand(solo.w, 'load', inReach(solo.w, solo.t, 1));
  E.step(solo.w, 1 / 60);
  const each = E.stats(solo.w, solo.t).dmg;
  assert.ok(Math.abs(1e6 - c.hp - each * 2) < 1e-6);
});

test('a Triple shell sends three rounds to three enemies', () => {
  const { w, t } = kitted('breaker', 'triple');
  const es = stand(w, 'load', inReach(w, t, 3, 30));
  E.step(w, 1 / 60);
  assert.equal(new Set(w.slugs.map(g => g.target)).size, 3);
  assert.ok(es.every(e => w.slugs.some(g => g.target === e)));
});

test('a Deep freeze stops an enemy, then has to wait before it can again', () => {
  const { w, t } = kitted('coil', 'freeze');
  const [e] = stand(w, 'surge', inReach(w, t, 1));
  e.speed = 5;
  let frozen = 0, runs = 0, was = false, held = 0;
  for (let i = 0; i < 60 * 12; i++) {
    const d = e.dist;
    e.dist = d; E.step(w, 1 / 60);
    if (e.frozen > 0) { frozen++; if (was) held = Math.max(held, e.dist - d); }
    if (e.frozen > 0 && !was) runs++;
    was = e.frozen > 0;
  }
  assert.ok(runs >= 2, 'more than once');
  assert.equal(held, 0, 'it does not move while frozen');
  assert.ok(frozen / 60 <= runs * E.FREEZE_TIME + .1 && frozen / (60 * 12) < .4, 'and is never held for good');
});

test('nothing insulated can be frozen', () => {
  const { w, t } = kitted('coil', 'freeze');
  const [e] = stand(w, 'phase', inReach(w, t, 1));
  for (let i = 0; i < 600; i++) E.step(w, 1 / 60);
  assert.ok(!(e.frozen > 0) && !(e.thaw > 0));
});

test('a Wide field chills everything in reach', () => {
  const { w, t } = kitted('coil', 'field');
  const es = stand(w, 'surge', inReach(w, t, 5, 25));
  E.step(w, 1 / 60);
  assert.ok(es.every(e => e.slow > 0));
  assert.ok(es[0].slowStrength < E.TOWER_TYPES.coil.base.slow, 'less deeply');
});

test('a Breach mark takes plates and armour off', () => {
  const { w, t } = kitted('sever', 'strip');
  const [brick] = stand(w, 'brick', inReach(w, t, 1));
  brick.plates = 8;
  E.step(w, 1 / 60);
  assert.equal(brick.plates, 0);
  assert.ok(brick.stripped > 0 && brick.marked > 0);
});

test('a Death mark blows up what it marked, onto what is near', () => {
  const { w, t } = kitted('sever', 'burst');
  const [d] = inReach(w, t, 1);
  const [a, b, far] = stand(w, 'load', [d, d + 20, d + 400]);
  a.maxhp = 1000; a.hp = .001;
  t.cool = 99; a.doomed = 1;
  a.hp = 0; E.step(w, 1 / 60);
  assert.ok(!w.enemies.includes(a));
  assert.ok(b.hp < 1e6, 'the neighbour is hurt');
  assert.equal(far.hp, 1e6, 'one down the road is not');
});

test('a kit survives a save, a move, and a build that no longer has it', () => {
  const { w } = kitted('node', 'long');
  const snap = JSON.parse(JSON.stringify(E.snapshot(w)));
  const back = E.createWorld();
  assert.ok(E.hydrate(back, snap));
  assert.equal(back.towers[0].kit, 'long');
  snap.towers[0].kit = 'gone';
  assert.ok(E.hydrate(back, snap));
  assert.equal(E.kitReady(back.towers[0]), true, 'it may simply choose again');
});

test('health climbs over the stretch where kits arrive, and gives back only part of them', () => {
  assert.equal(E.kitHealth(E.KIT_FROM), 1);
  assert.ok(E.kitHealth(25) > 1.1);
  assert.ok(E.kitHealth(200) <= 1.3, 'a full set is worth about 1.5');
});
