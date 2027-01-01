/* Choke Point — pure logic core.
   A grid tower-defense: surges flow along a fixed circuit path toward the core;
   you build auto-firing towers on empty cells to stop them. No DOM, no canvas,
   no timers. The only randomness is a seeded LCG (`rand`), so a seed replays a
   run exactly. The HTML shell owns rendering, input, and the frame loop. */

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ---------- board ---------- */

/*  Note CELL is a *resolution* knob, not an on-screen size one: the shell's
 *  makeFit scales the whole canvas to the stage, so a cell's physical size is
 *  screen-width / COLS. Bigger squares on a phone therefore means *fewer*
 *  columns, which is why the grid went 15x10 -> 12x8 (2026-07-27, then stood on
 *  its end as 8x12); CELL rose alongside only to keep the backing canvas sharp. */
export const CELL = 64;

/** The circuits, each a list of [col, row] waypoints on the 8x12 portrait
 *  grid. Consecutive waypoints must be axis-aligned (only one coordinate
 *  changes) — `pathCells` walks between them a cell at a time and relies on it.
 *
 *  Several of them because a single fixed circuit meant every run was the same
 *  board: the whole game was one puzzle, solved once. A route is picked per run
 *  (not per wave — swapping the path mid-run would strand towers), so replaying
 *  is a different defense problem rather than the same one faster.
 *
 *  They were authored on the old 12x8 landscape grid and stood on their end
 *  when landscape was deleted (2026-10-14): every pair swapped, so each path is
 *  exactly the shape and length players have been playing since portrait-only
 *  began in July. */
/*  Ordered by difficulty, easiest first, and a run always starts on the
 *  first — it used to be picked from the seed, which made the opening board a
 *  coin toss. Length *is* the difficulty here: a longer route is more seconds
 *  under fire before anything reaches the core, so route 1 is the most
 *  forgiving and route 3 the least. Roughly 36 / 31 / 14 cells. */
const ROUTES = [
  // 1 — enters at the top and winds down the board in steps. The longest and
  // most wound: plenty of time on the board, though the lanes sit further
  // apart so a single tower covers less of it.
  [[6, 0], [6, 10], [1, 10], [1, 3], [4, 3], [4, 7], [7, 7], [7, 11]],
  // 2 — three long sweeps, doubling back. Plenty of cells that cover two lanes
  // at once, so it rewards finding the pinch points.
  [[1, 0], [1, 9], [3, 9], [3, 2], [5, 2], [5, 11], [7, 11]],
  // 3 — two turns and out. Less than half the length of the first, so there is
  // barely any time to kill; the compensation is that everything funnels
  // through one short corridor, and towers there all fire at once.
  [[3, 0], [3, 7], [6, 7], [6, 11]],
  /* 4 and 5 are earned by holding a circuit on all three difficulties (see
     `SWEPT_ROUTES`), and they continue the ordering: shorter than everything
     above them, which here means barely any time at all.

     4 — the dash. A straight line down the middle: the shortest crossing the
     board allows, since a route entering at the top edge cannot be under
     eleven cells. Every tower can reach it and none of them get long. */
  [[4, 0], [4, 11]],
  /* 5 — the drop. Enters from the *side* rather than the top, which is the
     only way left to make a route shorter still — and it changes the shape of
     the problem rather than only its length: the whole top half of the board
     is behind the spawn and buys nothing, so the same money has to fit into a
     third of the usual space. */
  [[0, 5], [4, 5], [4, 11]],
];
/** Circuits from this index on are earned by a *sweep* — one circuit held on
 *  all three difficulties — on top of the usual per-difficulty ladder. */
export const SWEPT_ROUTES = 3;
export const ROUTE_COUNT = ROUTES.length;

/** The board: portrait only since 2026-10-14 (DECISIONS). */
export const LAYOUT = {
  COLS: 8, ROWS: 12, CELL,
  routes: ROUTES,
  /** The default circuit. Kept so callers that predate multiple routes, and
   *  anything that only needs "a" route, still work. */
  get route() { return this.routes[0]; },
  get W() { return this.COLS * this.CELL; },
  get H() { return this.ROWS * this.CELL; },
};

/** The route at `i` on this layout, wrapping so an out-of-range index is safe. */
export function routeAt(L, i = 0) {
  const rs = L.routes || [L.route];
  return rs[((i % rs.length) + rs.length) % rs.length];
}

export const cellCenter = (L, c, r) => ({ x: (c + 0.5) * L.CELL, y: (r + 0.5) * L.CELL });
export const inGrid = (L, c, r) => c >= 0 && r >= 0 && c < L.COLS && r < L.ROWS;
export const cellKey = (c, r) => c + ',' + r;

/** The cell under a pixel, or null if off the grid. */
export function cellAt(L, px, py) {
  const c = Math.floor(px / L.CELL), r = Math.floor(py / L.CELL);
  return inGrid(L, c, r) ? { c, r } : null;
}

/* ---------- path geometry (same arc-length model as Flak Battery) ---------- */

/** Build the polyline through the route's cell centers, tagging each vertex
 *  with cumulative arc-length `s`. Returns the points and the total length. */
export function buildPath(L, routeIndex = 0) {
  const pts = routeAt(L, routeIndex).map(([c, r]) => cellCenter(L, c, r));
  const path = [{ x: pts[0].x, y: pts[0].y, s: 0 }];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    path.push({ x: pts[i].x, y: pts[i].y, s: acc });
  }
  return { path, pathLen: acc };
}

/** Position at arc-length `s`. Clamped at both ends; `off` flags a point past
 *  the finish so callers can treat it as a leak. */
export function atS(path, pathLen, s) {
  if (s <= 0) return { x: path[0].x, y: path[0].y, off: false };
  if (s >= pathLen) { const e = path[path.length - 1]; return { x: e.x, y: e.y, off: true }; }
  let lo = 0, hi = path.length - 1;
  while (lo < hi - 1) {
    const m = (lo + hi) >> 1;
    if (path[m].s <= s) lo = m; else hi = m;
  }
  const a = path[lo], b = path[hi];
  const t = (s - a.s) / (b.s - a.s);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, off: false };
}

/** The set of cells the path runs through — non-buildable. Every cell a route
 *  segment crosses (segments are axis-aligned, so this is exact). */
export function pathCells(L, routeIndex = 0) {
  const set = new Set();
  const route = routeAt(L, routeIndex);
  for (let i = 1; i < route.length; i++) {
    let [c0, r0] = route[i - 1];
    const [c1, r1] = route[i];
    const dc = Math.sign(c1 - c0), dr = Math.sign(r1 - r0);
    set.add(cellKey(c0, r0));
    while (c0 !== c1 || r0 !== r1) { c0 += dc; r0 += dr; set.add(cellKey(c0, r0)); }
  }
  return set;
}

/* ---------- towers ---------- */

/** Three tower types. `stats(w, tower)` resolves the effective numbers; read
 *  from that, not these tables directly. Ranges are in pixels; rate is seconds
 *  between shots; slow is a fraction and duration in seconds. */
/* Each type is a base stat line plus two words: the track it is *good* at
   buying (`spec`, discounted in the armory) and the one it is bad at (`weak`,
   surcharged). That pairing is what keeps the three classes from converging on
   the same build — you can push a Node's fire rate cheaply and its splash only
   at a painful price, so a Node stays a Node however much you spend on it. */
/* A note on the palette, since it has bitten once: no tower may share a colour
   with another tower *or with an enemy*. Coil was `#5fc9a4`, which is a near
   neighbour of Node's blue and the *exact* value the Patch enemy uses — so the
   healer you most want to find looked like your own tower. It is electric lime
   now, which the name was always asking for; Patch keeps the teal, because
   green reads as healing and that is its whole job. */
/* Sever's mark. Deliberately smaller than the slow's brittle bonus, and
   deliberately stacking with it: a target that is both slowed and marked is
   two towers' worth of setup and should pay for both. What makes the mark
   worth its own class is not the multiplier — it is that a marked enemy cannot
   be healed, and that nothing in the roster resists it. */
export const MARK_BRITTLE = 1.35;
export const MARK_DUR = 3;

export const TOWER_TYPES = {
  /* The splash here is deliberately tiny — a fifth of a cell, and even maxed it
     stays well under half of one, so a Node never becomes a cut-price Breaker.
     It is not zero because zero made the whole splash track inert: `stats`
     grows splash multiplicatively, so a base of 0 stayed 0 however much was
     spent, and splash is Node's `weak` track — meaning the armory charged a
     surcharge for an upgrade that did nothing whatsoever. A dear option is a
     judgement call; a dear option that does nothing is a trap. */
  node: {
    name: 'Node', cost: 12, col: '#6fb7e8', blurb: 'Quick, single target',
    base: { range: 92, rate: 0.5, dmg: 4, splash: 12, slow: 0, slowDur: 0 },
    spec: 'rate', weak: 'splash',
  },
  // Costs more up front than Node/Coil, deliberately: its raw power made it
  // affordable everywhere once money piled up, crowding Node out entirely
  // instead of leaving it the answer for single durable targets (and Phase,
  // which already resists Breaker's splash).
  breaker: {
    name: 'Breaker', cost: 48, col: '#e0503c', blurb: 'Heavy splash, long reach',
    base: { range: 120, rate: 1.4, dmg: 24, splash: 44, slow: 0, slowDur: 0 },
    spec: 'range', weak: 'rate',
    /* The one tower that is *not* hitscan. Its damage plainly happens away
       from the muzzle, so it was the one shot where instant resolution read as
       wrong: the shell drew a slug crossing the gap while the enemy had
       already taken the hit and played its flinch. The round is real now — see
       `stepSlugs`. Node and Coil stay hitscan; a bolt of light arriving late
       would look broken rather than heavy. */
    projectile: true,
  },
  /* Coil chills a small cluster rather than a single enemy, and buys splash
     cheap. Its splash used to be 0 with `spec: 'range'` — and because `stats`
     grows splash multiplicatively, a base of zero meant the splash track did
     *nothing* on a Coil at any price. Giving it a real base (about a third of a
     cell) is what makes the discount mean something, and it fits what Coil is
     for: SLOW_BRITTLE pays out on everything that shoots the target afterwards,
     so setting up three enemies is worth three times setting up one.
     `weak` moves to range in exchange, so the class is short-reach area
     support rather than a long-reach single-target debuff. */
  coil: {
    name: 'Coil', cost: 20, col: '#a8d84a', blurb: 'Chills a cluster; slowed takes more',
    base: { range: 84, rate: 0.8, dmg: 2, splash: 24, slow: 0.4, slowDur: 1.2 },
    spec: 'splash', weak: 'dmg',
  },
  /* Sever: earned by holding a circuit on Medium, and the answer to the two
     enemies the other three do not have one for.
     
     **Patch** heals its neighbours faster than a Node can out-damage them, and
     **Phase** is `slowImmune`, so Coil's brittle bonus — the one multiplier in
     the game — has never applied to it. A *mark* lands on both: a marked enemy
     cannot be healed, and takes more from everything else. It is not a slow, so
     nothing that resists slows resists it.
     
     It kills almost nothing on its own (3 damage a second), which is
     deliberate: a reward earned after learning the board should make the board
     you already built better, not replace it. `splash` is a real number rather
     than 0 for the reason the note above Node's gives — a zero base makes that
     armory track a silent no-op that the armory still charges for. */
  sever: {
    name: 'Sever', cost: 24, col: '#ff5fd0', blurb: 'Marks a target: no healing, and it takes more',
    base: { range: 120, rate: 1.0, dmg: 3, splash: 34, slow: 0, slowDur: 0 },
    spec: 'rate', weak: 'dmg',
    mark: MARK_BRITTLE, markDur: MARK_DUR,
  },
};
export const TOWER_KEYS = Object.keys(TOWER_TYPES);

/** How fast a Breaker's slug flies, in px/s. Slow enough to be a thing you can
 *  watch leave the barrel and land — at 260 a shot at the class's own base
 *  range (120px) takes just under half a second — and slow enough that a fast
 *  enemy visibly outruns the point it was aimed at, which is what makes the
 *  round home rather than lead. Faster than about 400 and the travel time is
 *  back below one frame's worth of enemy movement, i.e. invisible. */
export const SLUG_SPEED = 260;

/* ---------- levelling ---------- */

/* Towers used to be upgraded by hand, three tiers, paid for out of the same
   pocket that bought new towers. That made every upgrade a question of "or I
   could just build another one", and the answer was nearly always another one.

   Now a tower levels itself by fighting: XP for damage dealt, a bonus for the
   killing blow. What you *spend* money on is the class as a whole, in the
   armory, and that carries between runs. So the two currencies of progress
   are separated — placement earns, purchase compounds. */
export const MAX_LEVEL = 10;

/* Both XP knobs were cut tenfold for v28: towers were reaching level 10 inside
   the opening waves, which made the whole climb a formality rather than a
   reward, and a maxed tower stops having anything to earn. At a tenth, the
   1→10 climb is around 6,000 damage from one tower — a wave-14 board is about
   4,600 hp all told, so a well-sited tower maxes out somewhere in the low-to-mid
   teens. Reachable, but as the pay-off for a tower that has done a run's work.

   The rate lives here rather than in `xpForNext` on purpose: the curve's shape
   (and the two tested Breaker-reach requirements that hang off levels) is
   unchanged, and there is exactly one number to turn if this wants tuning again. */

/** XP credited per point of damage that actually lands. */
export const XP_PER_DAMAGE = 0.062;
/** Per-class XP multiplier. XP is credited per point of damage *dealt*, and a
 *  Breaker deals several times what a Node does per shot — so on a flat rate the
 *  class that hits hardest also levels fastest, compounding an advantage it
 *  already had. Breaker earns at a discount to put the three classes on
 *  comparable footing per unit of work rather than per unit of damage. */
/* Sever earns at Coil's rate and for the same reason: it deals almost no
   damage, so crediting XP strictly per point of damage would leave it stuck at
   level 1 for a whole run while doing most of the work of killing things. */
export const XP_RATE = { node: 1, breaker: 0.45, coil: 1.15, sever: 1.15 };
/** Flat XP for landing a kill, on top of the damage credited. Small on
 *  purpose: the bulk of a tower's XP should come from steady work, not from
 *  whoever happens to land the last hit on a Load. */
export const XP_KILL_BONUS = 0.3;

/** XP to get from `level` to the next one.
 *
 *  Steepened in v42 alongside a lower `XP_PER_DAMAGE`. Two dials rather than
 *  one because they do different jobs: the rate sets how fast a tower starts
 *  earning, and the curve sets how much the *top* of the ladder costs. Levelling
 *  was landing well before a run was over — a tower that maxes at wave 25 spends
 *  the rest of the run with nothing left to earn, which flattens exactly the
 *  stretch the surge waves were added to sharpen. */
export function xpForNext(level) {
  if (level >= MAX_LEVEL) return Infinity;
  return Math.round(18 * Math.pow(1.52, level - 1));
}

/** How much a stat grows across the whole 1→10 climb, interpolated linearly.
 *  `rate` is a cooldown in seconds, so it *divides* — a bigger number there
 *  means a shorter gap between shots. */
export const LEVEL_GAIN = { dmg: 1.5, range: 0.6, splash: 0.5, rate: 0.8 };

/** Grant XP and level up as far as it carries. Returns true if a level was
 *  gained, so the shell can pop something. */
export function addXp(tower, amount) {
  if (!(amount > 0) || tower.level >= MAX_LEVEL) return false;
  tower.xp += amount;
  let gained = false;
  while (tower.level < MAX_LEVEL && tower.xp >= xpForNext(tower.level)) {
    tower.xp -= xpForNext(tower.level);
    tower.level++;
    gained = true;
  }
  if (tower.level >= MAX_LEVEL) tower.xp = 0;
  return gained;
}

/* ---------- kits: the one choice a tower makes for itself ----------

   At `KIT_LEVEL` a tower may take one of two kits, free and for good. Levels
   and the armory only make numbers bigger; a kit changes what the tower *does*,
   so two Nodes side by side can have different jobs. It costs nothing because
   it was already paid for in fighting, and it is final because a choice you can
   take back is a setting.

   `mul` is applied in `stats`, so what a tower is worth still has one source.
   The rest are rules, read where they act:
     targets   fires at this many enemies at once
     freeze    every Nth pulse stops what it hits (`FREEZE_*`)
     field     its pulse leaves from the tower and reaches everything in range
     strips    its mark takes armour and plates off
     bursts    what it has marked blows up when it dies */
export const KIT_LEVEL = 5;
export const KITS = {
  node: {
    long:  { name: 'Long gun', blurb: 'Sees much further and hits hard, but fires slowly.', mul: { range: 1.4, dmg: 2.6, rate: 2.3 } },
    twin:  { name: 'Split fire', blurb: 'Each barrel picks its own enemy. Lighter hits.', mul: { dmg: 0.62 }, targets: 2 },
  },
  breaker: {
    siege: { name: 'Siege shell', blurb: 'One huge shell with a wide blast. Slow to reload.', mul: { dmg: 1.9, splash: 1.35, rate: 1.7 } },
    triple: { name: 'Triple shell', blurb: 'Three small shells, each at a different enemy.', mul: { dmg: 0.46, splash: 0.85 }, targets: 3 },
  },
  coil: {
    freeze: { name: 'Deep freeze', blurb: 'Every fourth pulse stops what it hits dead.', freeze: 4 },
    field: { name: 'Wide field', blurb: 'Chills everything in reach at once, less deeply.', slow: 0.36, field: true },
  },
  sever: {
    strip: { name: 'Breach mark', blurb: 'What it marks loses its armour and plates, and takes even more.', strips: true },
    burst: { name: 'Death mark', blurb: 'What it marks blows up when destroyed.', bursts: true },
  },
};
/** How long a freeze holds, and how long after one before it can take again.
 *  The gap is what keeps a row of Coils from stopping a Siege for good. */
export const FREEZE_TIME = 0.8;
export const FREEZE_GAP = 2.4;
/** What a stripped target takes, in place of the plain mark's bonus. */
export const STRIP_BRITTLE = 1.7;
/** A death mark's blast: this share of the dead enemy's full health, to
 *  everything this near. */
export const BURST_SHARE = 0.055;
export const BURST_RADIUS = 56;

/** The kit a tower has taken, or null. */
export const kitOf = (tower) => KITS[tower?.type]?.[tower.kit] || null;

/** Has this tower earned a kit it has not chosen yet? */
export const kitReady = (tower) => !kitOf(tower) && !!KITS[tower.type] && (tower.level || 1) >= KIT_LEVEL;

/** Take a kit. Once only: there is no changing it. */
export function chooseKit(w, i, kit) {
  const t = w.towers[i];
  if (!t || !kitReady(t) || !Object.hasOwn(KITS[t.type], kit)) return false;
  t.kit = kit;
  w.fx.build(t.c, t.r);
  return true;
}

/* ---------- the armory: per-class upgrades, bought and kept ---------- */

/* Four tracks are open to everyone; the last two are earned.
 *
 *  `chain` and `veterancy` are the reward for holding a circuit on Hard and for
 *  sweeping one on all three difficulties — see `TRACK_UNLOCK`. They are listed
 *  here, not hidden, because everything that enumerates tracks (the armory
 *  grid, `newClassUpgrades`, a stored armory being sanitised) has to know they
 *  exist whether or not this player has earned them yet. What the gate governs
 *  is `buyClassUpgrade`, and the shell drawing the row as locked. */
export const CLASS_TRACKS = ['dmg', 'rate', 'range', 'splash', 'chain', 'veterancy'];
/** The four no win is needed for. Range and Splash still wait for a second
 *  run (the opening ramp, see TRACK_UNLOCK); Chain and Veterancy wait on wins. */
export const CLASS_TRACKS_FREE = ['dmg', 'rate', 'range', 'splash'];
export const CLASS_MAX = 5;
/** Per-level growth for a purchased track, same divide-don't-multiply rule for
 *  `rate` as above. Range is exactly 1/15 a level so five levels is a clean
 *  +1/3 — see the Breaker reach note on `stats`. */
export const CLASS_GAIN = { dmg: 0.12, rate: 0.1, range: 1 / 15, splash: 0.15, veterancy: 0.08 };

/* Chain: every Nth shot forks to a second target.
 *
 *  Deterministic, and that is the design rather than an implementation detail.
 *  The obvious version is a percentage chance per shot, and it fails twice: at
 *  a rate small enough to be worth its price a player fires hundreds of rounds
 *  between forks and cannot attribute one to the purchase, and *nothing else in
 *  this simulation calls `rand`* — wave plans are pure and spawns are
 *  scheduled, so a per-shot roll would make a run irreproducible against any
 *  change in how many shots get fired, and every test about chaining would be
 *  written against a seeded stream instead of against behaviour.
 *
 *  A counter is also fairer: a percentage would hand Node roughly three times
 *  the value of the identical purchase, simply because it fires three times as
 *  often. "Every 4th shot forks" is a sentence the armory can print, which is
 *  the other half of why it is this and not a proc. */
export const CHAIN_EVERY = [0, 6, 5, 4, 3, 2];
/** What the forked hit deals, as a fraction of the shot that spawned it. */
export const CHAIN_DAMAGE = 0.6;
/** How far a fork will reach for its second target. Well past `splash`, which
 *  is the point of it: splash is a radius around the impact, and a fork is the
 *  answer to a lane too strung out for splash to touch. */
export const CHAIN_RADIUS = 108;

/** Shots between forks for a given chain level, or 0 for never. */
export function chainEvery(level) {
  return CHAIN_EVERY[Math.min(Math.max(0, level | 0), CLASS_MAX)] || 0;
}

/* Raised across the board in v31, and again in v41.
   
   The armory is permanent, so it is the one economy where filling it quickly
   means the game solves itself for good rather than for a run — and it was
   filling quickly. Measured against kill income: a full armory cost **1.9x**
   what a whole Easy run to wave 50 pays, so two runs bought everything and
   every later circuit and difficulty started already solved. That is the
   reported "I have them all by wave 60 and then it is too easy".
   
   v41 took it to 5.7x an Easy run and that was still not enough — reported
   again after play. At 2.5x the original base and a 2.75x per-level step it is
   now **~11x**, and the top of a track is where most of that sits: a track runs
   240 -> 13,700 rather than the original 95 -> 1,900. Filling one class's
   speciality is a campaign's work; filling everything is not meant to happen.
   
   v63 halved the base prices and eased the step, because runs got shorter: an
   Easy win now earns about a quarter of what it did, so at the old prices a
   full armory would have cost ~90 runs. This keeps it at ~26.

   Balance numbers, so: measured, not played. */
/* The two earned tracks are dearer than the four open ones, and priced flat —
   neither `spec` nor `weak` for anybody. A track you had to hold a circuit on
   Hard to reach should cost every class the same; the spec/weak pricing exists
   to keep the three classes from converging, and these two are not part of that
   argument. Veterancy is the dearest thing in the armory because it compounds
   with everything else: it does not raise the ceiling, it raises how fast you
   reach it, which is worth more the longer a run goes. */
const CLASS_BASE_COST = { dmg: 120, rate: 111, range: 101, splash: 111,
                          chain: 150, veterancy: 170 };
/** A class buys its speciality at a discount and its opposite at a surcharge. */
export const SPEC_DISCOUNT = 0.6;
export const WEAK_PENALTY = 1.8;
/** Each level of a track costs this much more than the one before.
 *
 *  The curve used to be linear (`base * (1 + level * 0.8)`), so the fifth level
 *  cost only four times the first and a full track was cheap enough that the
 *  armory filled up quickly — which matters more here than anywhere else,
 *  because the armory never resets. Geometric now, matching every other cost
 *  curve in the repo (Flak Battery's branches run about 1.75x a tier, its
 *  mounts about 1.6x a step): the last level costs twelve times the first, and
 *  a full track runs roughly double what it did. */
export const CLASS_COST_STEP = 2.35;

export function newClassUpgrades() {
  const out = {};
  for (const k of TOWER_KEYS) {
    out[k] = {};
    for (const t of CLASS_TRACKS) out[k][t] = 0;
  }
  return out;
}

/** Cost of the next level of `track` for `type`, or null if maxed. */
export function classCost(type, track, level) {
  if (!TOWER_TYPES[type] || !CLASS_TRACKS.includes(track)) return null;
  if (level >= CLASS_MAX) return null;
  const T = TOWER_TYPES[type];
  let c = CLASS_BASE_COST[track] * Math.pow(CLASS_COST_STEP, level);
  if (T.spec === track) c *= SPEC_DISCOUNT;
  if (T.weak === track) c *= WEAK_PENALTY;
  return Math.round(c);
}

/** Buy one level of a class track out of the run's components. */
export function buyClassUpgrade(w, type, track) {
  const have = w.classUpgrades?.[type];
  if (!have) return false;
  /* Both gates, and the class one matters as much as the track one: an armory
     column for a class you cannot build yet is somewhere to pour components
     with nothing to show for it, on the one economy in the game that never
     resets. Earning Sever should be what opens Sever's upgrades. */
  if (w.unlocked && w.unlocked.classes[type] === false) return false;
  if (w.unlocked && w.unlocked.tracks[track] === false) return false;
  const cost = classCost(type, track, have[track]);
  if (cost === null || w.components < cost) return false;
  w.components -= cost;
  have[track]++;
  return true;
}

/* Every tower placed makes the next one dearer, and dearer faster the more of
   them are standing: 1 + 0.06n + 0.006n^2, where n is how many towers are on
   the board. A flat price meant the only question late in a run was how fast
   money arrived, since the board could simply be filled; a curve makes each
   further tower a decision against deepening the armory instead. Quadratic
   rather than geometric on purpose — geometric growth priced the far end of a
   24-tower board out of reach entirely, where this reaches about 5.9x. */
export const BUILD_RAMP = 0.06;
export const BUILD_RAMP2 = 0.006;

/** The multiplier on every tower's price at a given board population. */
export function crowdingMult(n) {
  return 1 + BUILD_RAMP * n + BUILD_RAMP2 * n * n;
}

/** What a tower of `type` costs *right now* — the one place a build price
 *  comes from. Never read `TOWER_TYPES[type].cost` for a purchase; that is the
 *  base price the curve is applied to. Selling drops the population, so it
 *  also drops the price of the next build back down. */
export function buildCost(w, type) {
  const T = TOWER_TYPES[type];
  if (!T) return Infinity;
  return Math.round(T.cost * crowdingMult(w.towers.length));
}

/** Components returned when a tower is sold: half its *base* build cost. Levelling is
 *  earned rather than bought, so there is nothing else sunk in to refund. */
/*  Deliberately not half of what was actually paid: the crowding premium above
    is a congestion charge on the board, not value sunk into the tower, so it is
    not refunded. That also keeps `moveCost` — which is exactly this — cheap on
    a crowded board, so the answer to a badly sited veteran stays "move it",
    never "sell it and pay the premium again". */
export function sellValue(tower) {
  return Math.floor(TOWER_TYPES[tower.type].cost * 0.5);
}

/** Effective stats: base × level × whatever the armory has bought for the
 *  class. The one place stats come from — never read `base` directly.
 *
 *  Two numbers here are requirements rather than taste, and both are pinned by
 *  tests: a Breaker at level 10 reaches exactly three cells (120 × 1.6 = 192,
 *  and CELL is 64), and one at level 10 with the range track maxed reaches
 *  exactly four (192 × 4/3 = 256). */
export function stats(w, tower) {
  const T = TOWER_TYPES[tower.type];
  const b = T.base;
  const t = (Math.min(MAX_LEVEL, tower.level || 1) - 1) / (MAX_LEVEL - 1);
  const cls = w?.classUpgrades?.[tower.type] || { dmg: 0, rate: 0, range: 0, splash: 0 };

  const kit = kitOf(tower), mul = kit?.mul || {};
  const grow = (k) => (1 + LEVEL_GAIN[k] * t) * (1 + CLASS_GAIN[k] * cls[k]);
  return {
    range: b.range * grow('range') * (mul.range || 1),
    dmg: b.dmg * grow('dmg') * (mul.dmg || 1),
    splash: b.splash * grow('splash') * (mul.splash || 1),
    /* Carried through rather than derived: the armory has no mark track, so
       these are the class's own numbers. Absent on the classes that do not
       mark, which is what `damageEnemy` tests. */
    mark: T.mark || 0,
    markDur: T.markDur || 0,
    /* The two earned tracks resolve here like everything else, so `stats` stays
       the one place a tower's numbers come from — and so the test that every
       track moves something on every class can see them at all.
       `chainEvery` is shots-between-forks, 0 meaning never; `xpMult` is what
       Veterancy multiplies earned XP by. */
    chainEvery: chainEvery(cls.chain || 0),
    xpMult: 1 + CLASS_GAIN.veterancy * (cls.veterancy || 0),
    rate: b.rate / grow('rate') * (mul.rate || 1),
    slow: kit?.slow ?? b.slow,
    slowDur: b.slowDur,
  };
}

/* ---------- enemies ---------- */

/** Base speed a surge covers in pixels per second. Flat, not scaled by board
 *  size: because both layouts share a path length, a flat speed already gives
 *  the same crossing time either way. */
/*  Enemies used to differ only in hp, speed and bounty, which meant there was
 *  never a reason to build a *mix* of towers — more of whatever was strongest
 *  was always correct. These traits exist to make specific towers the wrong
 *  answer, so a defense has to cover several cases:
 *
 *    armor        flat reduction on every hit, so many weak shots (Node) are
 *                 wasted and few heavy ones (Breaker) are right
 *    splashResist takes only part of splash damage — the mirror case, where
 *                 Breaker's area damage is the wrong tool
 *    slowImmune   Coil cannot slow it, so it cannot be set up for `brittle`
 *    heals        repairs nearby enemies, which makes target priority matter
 *                 rather than just total damage
 */
// Bounties cut twice now: ~65% of the original table last pass, and further
// here — feedback said charge still piled up too fast even after that cut.
export const ENEMY_TYPES = {
  surge: { name: 'Surge', hp: 20, speed: 62, bounty: 1, r: 12, col: '#e6e9e2' },
  spark: { name: 'Spark', hp: 12, speed: 112, bounty: 2, r: 9, col: '#c9a227' },
  load:  { name: 'Load',  hp: 92, speed: 40, bounty: 3, r: 19, col: '#7f8fa0' },
  // many, tiny and quick: the case splash damage is *for*
  swarm: { name: 'Swarm', hp: 7, speed: 128, bounty: 1, r: 7, col: '#d8763a' },
  // plated: chips a flat amount off every hit, so a tier-0 Node barely dents it
  // while a Breaker hardly notices. Deliberately 3 and not higher — at 6 it
  // exceeded Node's base damage outright, which made Node permanently useless
  // here rather than something worth *upgrading* to make viable.
  shell: { name: 'Shell', hp: 70, speed: 46, bounty: 4, r: 17, col: '#4d7fb3', armor: 3 },
  // insulated against splash, and quick — punish leaning on Breaker
  phase: { name: 'Phase', hp: 34, speed: 104, bounty: 4, r: 10, col: '#b58fd0',
           splashResist: 0.8, slowImmune: true },
  // repairs its neighbors. Towers shoot the furthest-along enemy, so a patch
  // trailing the pack is safe unless you build to reach it. Heal rate/radius
  // raised and unlock pulled earlier so it's a real nuisance, not a no-op —
  // at wave 11 with a 96px/7hp-per-sec heal it was over before it mattered.
  patch: { name: 'Patch', hp: 44, speed: 54, bounty: 4, r: 13, col: '#5fc9a4', heals: 12 },
  /* Carries Swarm and lets them out. It halts periodically to deploy a batch
     mid-path, and scatters half a batch again where it dies — so killing one
     early, far from your guns, is not automatically the right play. The
     biggest thing on the board, and the slowest. */
  tank:  { name: 'Tank',  hp: 150, speed: 32, bounty: 6, r: 22, col: '#c76b8a',
           deploys: 'swarm', deployCount: 4, deployEvery: 3.2, deployStop: 1.1 },
  /* v68: the later enemies. Nothing new arrived after wave 10, so two thirds of
     a winning run was the same roster with more health. Each asks one question
     the first eight do not:
       plates   that many hits are stopped outright, whatever they were worth.
                Shell's mirror: many small hits are right and one big one is
                wasted, so late Nodes have a job
       jams     towers inside its reach reload slower. The first enemy that acts
                on the defence rather than on the road
       bolts    runs once it is hurt, so half-killing it makes it worse
       leak     what it costs the core if it gets through */
  brick: { name: 'Brick', hp: 55, speed: 46, bounty: 4, r: 16, col: '#cdb38b', plates: 8 },
  jam:   { name: 'Jam', hp: 60, speed: 48, bounty: 5, r: 14, col: '#7a6cf0', jams: 96 },
  dash:  { name: 'Dash', hp: 48, speed: 58, bounty: 4, r: 12, col: '#ff8a80', boltsBelow: 0.5, boltSpeed: 2 },
  siege: { name: 'Siege', hp: 520, speed: 26, bounty: 14, r: 25, col: '#9c5a44', leak: 5 },
};
/** How much longer a jammed tower takes to reload. One jammer or five, the
 *  same: stacking would switch a corner of the board off altogether. */
export const JAM_SLOW = 1.8;
export const ENEMY_KEYS = Object.keys(ENEMY_TYPES);

/** Components a kill pays, after the difficulty's cut. Fractional bounties are
 *  kept as fractions rather than rounded per kill — rounding a 0.75 bounty on a
 *  1-component Surge would floor to 0 and make Hard's Swarm worthless. The HUD
 *  floors the total for display. */
export function bountyOf(w, type) {
  return ENEMY_TYPES[type].bounty * (diffOf(w.difficulty).bounty ?? 1);
}

/** How far a Patch's repair reaches, in pixels. */
export const HEAL_RADIUS = 140;
/** No hit is ever fully absorbed — armor caps out at leaving this through. */
export const MIN_DAMAGE = 1;
/** A slowed enemy takes this much extra damage. This is what makes Coil worth
 *  building: on its own it barely scratches anything, but it sets targets up
 *  for everything else, so it becomes a support piece rather than a weak gun. */
export const SLOW_BRITTLE = 1.4;


/* ---------- waves ---------- */

/* The armory persists between runs, so without a counterweight every run
   after the first is easier than the last and the game quietly solves itself.
   Difficulty is that counterweight, and it is the player's dial rather than an
   automatic scaling: pick the level that makes your current armory interesting.
   Recorded alongside the score, so an easy run is never compared to a hard one. */
/* `winWave` is the wave that ends a run in victory rather than in a breach. A
   tower defense with no finish line is a game you can only ever lose, and the
   run that goes best is the one that ends most anticlimactically — so each
   difficulty now has a line to cross. Higher difficulties ask for longer runs
   as well as harder ones, so the three are not interchangeable. */
/* The ladder shifted up one rung in v30: Easy was reported as too easy, so the
   old Medium *is* the new Easy and the old Hard is the new Medium. Hard is a
   new step above anything that existed before — a real wall rather than a
   relabelling, since simply renaming would have left the top of the game where
   it already was.

   Harder settings also slow *levelling* (`xp`): a longer run at a higher
   difficulty would otherwise hand out more total damage and so more levels,
   which is the opposite of what raising the difficulty should do.

   Hard also scales `bounty`, which the other two do not touch. Past a point,
   more enemy health alone stops being difficulty and becomes waiting: your
   towers still win every exchange, each one just takes longer. Cutting the
   income as well is what makes a hard board a question about what you can
   afford rather than about your patience. */
/* v63: runs are shorter and end harder. They were 50 / 100 / 150 waves, and
   simulated defences that included Breaker held Easy's circuit 1 from wave 20
   to 50 without losing any core, over about 65 more minutes. `late` is
   how much health each wave past `LATE_FROM` adds, and it is smaller on the
   harder settings because their runs go on longer (see `hpScale`). Hard's
   opening purse went up because 30 components bought two Nodes, which lost on
   wave 2 whatever you did with them. */
export const DIFFICULTIES = {
  easy:   { name: 'Easy',   hp: 1.0,  late: 0.40, components: 55, integrity: 20, bounty: 1,    xp: 1,    winWave: 30 },
  medium: { name: 'Medium', hp: 1.35, late: 0.25, components: 48, integrity: 14, bounty: 1,    xp: 0.7,  winWave: 45 },
  hard:   { name: 'Hard',   hp: 1.7,  late: 0.10, components: 42, integrity: 10, bounty: 0.75, xp: 0.45, winWave: 60 },
};
export const DIFFICULTY_KEYS = Object.keys(DIFFICULTIES);
/* Easy is the default now, not medium: it is the only difficulty a new player
   has, since the other two are earned. */
export const DEFAULT_DIFFICULTY = 'easy';
export const diffOf = (k) => DIFFICULTIES[k] || DIFFICULTIES[DEFAULT_DIFFICULTY];

/** Circuits from this index on are short: 10 to 14 cells against 31 and 36. */
export const SHORT_ROADS = 2;
/** What a short road adds to the opening purse, and how much of the late
 *  health climb it keeps. There is far less time to shoot there, so the same
 *  numbers made circuit 3 a cliff after circuit 2 rather than a step. */
export const SHORT_ROAD_PURSE = 60;
export const SHORT_ROAD_LATE = 0.65;
/** Components a run opens with on this difficulty and circuit. */
export const startComponents = (difficulty, routeIndex = 0) =>
  diffOf(difficulty).components + (routeIndex >= SHORT_ROADS ? SHORT_ROAD_PURSE : 0);

/** The wave that wins a run at this difficulty. */
export const winWave = (difficulty) => diffOf(difficulty).winWave;

/* ---------- progression: what a player has earned ----------

   Losing used to advance you to the next circuit, which had it exactly
   backwards — failing on route 1 moved you to the harder route 2, so a player
   who could not beat the easiest board was handed a worse one. Routes are
   earned now: you keep replaying the one you are on until you win it.

   Same division of labour as the armory: these are pure functions over a
   plain object, and the *shell* is what loads and saves it. */

export function newProgress() {
  const wins = {};
  for (const k of DIFFICULTY_KEYS) wins[k] = [];
  /* `best` is the furthest wave ever reached, on any circuit or difficulty, and
     `runs` how many runs have been started. Both only ever go up; they are what
     the opening ramp (see CLASS_UNLOCK) is gated on. */
  return { wins, best: 0, runs: 0 };
}

const count = (v) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Defensive read of stored progress — junk degrades to "nothing unlocked"
 *  rather than to a crash or to everything unlocked. */
export function sanitizeProgress(raw) {
  const p = newProgress();
  if (!raw || typeof raw !== 'object') return p;
  for (const k of DIFFICULTY_KEYS) {
    const list = Array.isArray(raw.wins?.[k]) ? raw.wins[k] : [];
    p.wins[k] = [...new Set(list
      .map(n => Math.floor(Number(n)))
      .filter(n => Number.isInteger(n) && n >= 0 && n < ROUTE_COUNT))].sort((a, b) => a - b);
  }
  p.best = count(raw.best);
  p.runs = count(raw.runs);
  return p;
}

export const hasWon = (progress, difficulty, routeIndex) =>
  !!progress?.wins?.[difficulty]?.includes(routeIndex);

/* ---------- what is earned, and when ----------

   Two ladders share these tables.

   **The opening ramp** (v52) is gated on experience — the best wave ever
   reached, and how many runs have been started — exactly like Flak Battery's
   branch ramp, so a veteran restarting never re-earns anything. A first run
   used to open on three classes, four armory tracks and a difficulty choice at
   once. Now it opens on Node alone: Breaker arrives at wave 3 and Coil at wave
   8, each one wave *before* the enemy it answers (Swarm at 4, Phase at 9), so
   the tower is in hand when that enemy first turns up. Range and Splash join
   Damage and Rate in the armory from the second run, once there is a run's
   worth of components to spend.

   **What a harder win is for.** Winning on Medium or Hard used to buy nothing
   but the next circuit at that difficulty — which a player had usually already
   opened on Easy, so the reward was one they held before they started. These
   are gated on holding a circuit, recorded per circuit per difficulty. `sweep`
   means one circuit held on *all three* difficulties, the deepest thing the
   progression can express.

   Requirement shapes: `{ best: n }`, `{ runs: n }`, `{ difficulty }`,
   `{ sweep: true }`. Anything not listed is open from the start. */
export const CLASS_UNLOCK = {
  breaker: { best: 3 },
  coil: { best: 8 },
  sever: { difficulty: 'medium' },
};
export const TRACK_UNLOCK = {
  range: { runs: 2 },
  splash: { runs: 2 },
  chain: { difficulty: 'hard' },
  veterancy: { sweep: true },
};

/** Has any one circuit been held on every difficulty? */
export function hasSweep(progress) {
  for (let r = 0; r < ROUTE_COUNT; r++) {
    if (DIFFICULTY_KEYS.every(d => hasWon(progress, d, r))) return true;
  }
  return false;
}

/** Which circuits have been swept, for a shell that wants to say so. */
export function sweptCircuits(progress) {
  const out = [];
  for (let r = 0; r < ROUTE_COUNT; r++) {
    if (DIFFICULTY_KEYS.every(d => hasWon(progress, d, r))) out.push(r);
  }
  return out;
}

/** Is a requirement (any shape listed above CLASS_UNLOCK) met? */
function unlockMet(progress, req) {
  if (!req) return true;
  if (req.best) return (progress?.best || 0) >= req.best;
  if (req.runs) return (progress?.runs || 0) >= req.runs;
  if (req.sweep) return hasSweep(progress);
  return (progress?.wins?.[req.difficulty] || []).length > 0;
}

/** Everything a change to `progress` opened: run `mutate` on it and compare
 *  what was unlocked before and after. Shared by the experience recorders. */
function openedBy(progress, mutate) {
  const was = { classes: {}, tracks: {} };
  for (const t of Object.keys(CLASS_UNLOCK)) was.classes[t] = classUnlocked(progress, t);
  for (const t of Object.keys(TRACK_UNLOCK)) was.tracks[t] = trackUnlocked(progress, t);
  mutate(progress);
  const out = [];
  for (const t of Object.keys(CLASS_UNLOCK)) {
    if (!was.classes[t] && classUnlocked(progress, t)) out.push({ kind: 'class', key: t });
  }
  for (const t of Object.keys(TRACK_UNLOCK)) {
    if (!was.tracks[t] && trackUnlocked(progress, t)) out.push({ kind: 'track', key: t });
  }
  return out;
}

/** Note a wave reached. Raises `best` if it is further than ever, and returns
 *  what that opened (empty almost always), so the shell can say so mid-run. */
export function recordWave(progress, wave) {
  if (!(wave > (progress.best || 0))) return [];
  return openedBy(progress, p => { p.best = Math.floor(wave); });
}

/** Note that a run has started, and return what that opened. */
export function recordRunStart(progress) {
  return openedBy(progress, p => { p.runs = (p.runs || 0) + 1; });
}

/** Can this tower class be built yet? Classes with no entry are always open. */
export function classUnlocked(progress, type) {
  return unlockMet(progress, CLASS_UNLOCK[type]);
}

/** Can this armory track be bought yet? Tracks with no entry are always open. */
export function trackUnlocked(progress, track) {
  return unlockMet(progress, TRACK_UNLOCK[track]);
}

/** The classes a player may build, in table order. */
export function unlockedClasses(progress) {
  return TOWER_KEYS.filter(t => classUnlocked(progress, t));
}

/** Push what a player has earned down into the run's own view of it.
 *
 *  The same split every other permanent thing here uses: the *shell* stores
 *  progress, and the world carries a projection of it so `canBuild` and
 *  `buyClassUpgrade` can refuse without the engine ever touching storage.
 *  Deliberately **not** snapshotted, exactly like Flak Battery's `gunUnlocks`:
 *  a save must not be able to smuggle a class past the current progression, and
 *  a run resumed after earning Sever should have Sever. */
export function syncUnlocks(w, progress) {
  w.unlocked = { classes: {}, tracks: {} };
  for (const t of TOWER_KEYS) w.unlocked.classes[t] = classUnlocked(progress, t);
  for (const t of CLASS_TRACKS) w.unlocked.tracks[t] = trackUnlocked(progress, t);
  return w;
}

/** What holding this circuit at this difficulty would open, so the victory
 *  banner can say what was earned rather than only that something was. */
export function rewardsFor(progress, difficulty, routeIndex) {
  const after = { wins: {}, best: progress?.best || 0, runs: progress?.runs || 0 };
  for (const d of DIFFICULTY_KEYS) after.wins[d] = [...(progress?.wins?.[d] || [])];
  if (!after.wins[difficulty].includes(routeIndex)) after.wins[difficulty].push(routeIndex);

  const out = [];
  for (const [type, req] of Object.entries(CLASS_UNLOCK)) {
    if (!unlockMet(progress, req) && unlockMet(after, req)) out.push({ kind: 'class', key: type });
  }
  for (const [track, req] of Object.entries(TRACK_UNLOCK)) {
    if (!unlockMet(progress, req) && unlockMet(after, req)) out.push({ kind: 'track', key: track });
  }
  return out;
}

/** Route 1 is always open; every later one waits on the win before it. */
export function routeUnlocked(progress, difficulty, routeIndex) {
  if (routeIndex <= 0) return true;
  if (routeIndex >= ROUTE_COUNT) return false;
  /* The deep circuits ask for both: the ordinary ladder (hold the one before
     it, at this difficulty) *and* a sweep. Adding the sweep as an extra key
     rather than replacing the ladder is deliberate — making the existing
     circuits need all three difficulties would strand an Easy-only player on
     circuit 1 forever, taking progression away from the players who have the
     least of it. This only ever adds boards. */
  if (routeIndex >= SWEPT_ROUTES && !hasSweep(progress)) return false;
  return hasWon(progress, difficulty, routeIndex - 1);
}

export function unlockedRoutes(progress, difficulty) {
  let n = 1;
  while (n < ROUTE_COUNT && routeUnlocked(progress, difficulty, n)) n++;
  return n;
}

/** Easy is always open; each harder difficulty waits on a win below it **on the
 *  same circuit**.
 *
 *  It used to be one win anywhere, which meant beating Easy on the opening
 *  circuit unlocked Hard's entry on every circuit you later reached — so a
 *  board you had never played could be started on a difficulty you had never
 *  proved against it. Per circuit, each board asks you to earn your way up it,
 *  and the two axes stop leaking into each other.
 *
 *  `routeIndex` is optional so the older global question ("is this difficulty
 *  open anywhere?") still has an answer, which is what a menu listing
 *  difficulties before a circuit is chosen needs. */
export function difficultyUnlocked(progress, difficulty, routeIndex = null) {
  const i = DIFFICULTY_KEYS.indexOf(difficulty);
  if (i <= 0) return i === 0;
  const below = progress?.wins?.[DIFFICULTY_KEYS[i - 1]] || [];
  return routeIndex === null ? below.length > 0 : below.includes(routeIndex);
}

/** Bank a win. Returns what it opened up, so the shell can say so. */
export function recordWin(progress, difficulty, routeIndex) {
  const before = {
    routes: unlockedRoutes(progress, difficulty),
    diffs: DIFFICULTY_KEYS.filter(k => difficultyUnlocked(progress, k)).length,
  };
  if (!hasWon(progress, difficulty, routeIndex)) {
    progress.wins[difficulty] = [...progress.wins[difficulty], routeIndex].sort((a, b) => a - b);
  }
  const i = DIFFICULTY_KEYS.indexOf(difficulty);
  return {
    route: unlockedRoutes(progress, difficulty) > before.routes ? routeIndex + 1 : null,
    difficulty: DIFFICULTY_KEYS.filter(k => difficultyUnlocked(progress, k)).length > before.diffs
      ? DIFFICULTY_KEYS[i + 1] : null,
  };
}

/* Derived from the default rather than hardcoded to medium — the default moved
   to easy when the harder two became things you earn, and a constant naming one
   difficulty while `createWorld` used another is a trap for every test that
   reaches for it. */
export const START_COMPONENTS = diffOf(DEFAULT_DIFFICULTY).components;
export const START_INTEGRITY = diffOf(DEFAULT_DIFFICULTY).integrity;

/** Deterministic composition of a wave: a list of spawn groups, each a type,
 *  a count, and the gap in seconds between spawns. Escalates forever, and
 *  introduces the tougher types at thresholds. HP and counts climb with the
 *  wave; the shell scales enemy hp via `hpScale`. */
/** The wave each enemy type first appears on. One new idea at a time, so each
 *  trait can be met and understood on its own rather than all at once — same
 *  reasoning as Flak Battery's KIND_UNLOCK. */
export const ENEMY_UNLOCK = {
  surge: 1, spark: 3, swarm: 4, load: 5, shell: 7, patch: 8, phase: 9, tank: 10,
  brick: 14, jam: 19, dash: 24, siege: 35,
};

/** Types available on a given wave, in unlock order. */
export function enemiesForWave(wave) {
  return ENEMY_KEYS.filter(k => wave >= ENEMY_UNLOCK[k]);
}

/** Waves 1-5 were confirmed well-paced on device, so their rate is untouched;
 *  everything past 5 gets an extra term on top. `surge`'s count is the clearest
 *  example: +2/wave throughout, plus another +2 for every wave beyond the
 *  fifth, so the curve bends upward rather than the whole line getting
 *  steeper (which would have made the confirmed-good opening harder too). */
const past5 = (wave) => Math.max(0, wave - 5);

/** Every tenth wave is a surge: a wave that arrives as an event rather than as
 *  the next step on the curve.
 *
 *  The escalation between ordinary waves is smooth by design, which is right
 *  for most of a run and means nothing ever *arrives*. A hard beat every ten
 *  gives the run a pulse to prepare for and a milestone to survive, and it is
 *  the point where a board that has been coasting gets told it was coasting. */
export const isSurgeWave = (wave) => wave > 0 && wave % 10 === 0;
/** How much more of everything a surge wave brings, and how much tougher. */
export const SURGE_COUNT = 1.6;
export const SURGE_HP = 1.35;

/** Waves stop growing here. Past it they get tougher instead of longer: wave 50
 *  used to send 973 enemies over four minutes, which was a wait, not a fight. */
export const WAVE_SIZE_CAP = 18;

export function wavePlan(n) {
  const surge = isSurgeWave(n);
  const wave = Math.min(n, WAVE_SIZE_CAP);
  const groups = [{ type: 'surge', count: 6 + wave * 2 + past5(wave) * 2, gap: 0.7 }];
  if (wave >= ENEMY_UNLOCK.spark) groups.push({ type: 'spark', count: 3 + Math.floor(wave / 2) + past5(wave), gap: 0.45 });
  // swarms come in a tight burst — that clustering is what makes splash pay
  if (wave >= ENEMY_UNLOCK.swarm) groups.push({ type: 'swarm', count: 6 + wave + past5(wave) * 2, gap: 0.16 });
  if (wave >= ENEMY_UNLOCK.load) groups.push({ type: 'load', count: 1 + Math.floor((wave - 5) / 2), gap: 1.1 });
  if (wave >= ENEMY_UNLOCK.shell) groups.push({ type: 'shell', count: 1 + Math.floor((wave - 7) / 3), gap: 1.3 });
  if (wave >= ENEMY_UNLOCK.phase) groups.push({ type: 'phase', count: 2 + Math.floor((wave - 9) / 2), gap: 0.6 });
  // one patch at a time: two would heal each other and stall the wave
  if (wave >= ENEMY_UNLOCK.patch) groups.push({ type: 'patch', count: 1, gap: 1.5 });
  // tanks arrive rarely — each one is a moving swarm dispenser, so two early
  // would flood the board with more than the towers could ever chew
  if (wave >= ENEMY_UNLOCK.tank) groups.push({ type: 'tank', count: 1 + Math.floor((wave - 10) / 4), gap: 2.4 });

  /* Second releases. Past a point, adding yet more to the *first* group of a
     type just makes one long queue of the same thing; a separate later release
     lands while you are still busy with something else, which is what makes a
     deep wave feel different rather than merely longer. */
  if (wave >= 12) groups.push({ type: 'surge', count: 4 + past5(wave), gap: 0.5 });
  if (wave >= 14) groups.push({ type: 'swarm', count: 6 + past5(wave), gap: 0.14 });
  if (wave >= 16) groups.push({ type: 'spark', count: 4 + Math.floor(wave / 3), gap: 0.35 });

  /* The later enemies take places rather than adding them: a wave with a Brick
     in it sends fewer Loads. What changes past wave 14 is the question, and the
     length and weight of a wave stay where v63 put them. Read from `n`, not the
     capped `wave`, or nothing past the cap could ever arrive. */
  const late = (type, count, gap, instead) => {
    if (n < ENEMY_UNLOCK[type]) return;
    for (const [k, each] of Object.entries(instead)) {
      const g = groups.find(q => q.type === k);
      if (g) g.count = Math.max(1, g.count - Math.round(each * count));
    }
    groups.push({ type, count, gap });
  };
  const since = (type) => n - ENEMY_UNLOCK[type];
  late('brick', Math.min(4, 2 + Math.floor(since('brick') / 8)), 1.2, { load: 1 });
  late('jam', Math.min(3, 1 + Math.floor(since('jam') / 8)), 3, { shell: 1 });
  late('dash', Math.min(7, 3 + Math.floor(since('dash') / 4)), 0.7, { spark: 1.5, phase: 0.6 });
  // one at a time and not every wave, so its arrival is an event
  if (since('siege') % 5 === 0) late('siege', 1, 1, { surge: 12, tank: 1, load: 1 });

  /* A surge brings more of everything and brings it closer together. Scaling
     the plan rather than writing a separate one keeps every enemy the wave
     would normally contain — a surge is the same wave arriving harder, not a
     different wave, so nothing a player has learned stops applying. */
  if (surge) {
    return groups.map(g => ({
      ...g,
      count: g.type === 'siege' || g.type === 'jam' ? g.count : Math.max(1, Math.round(g.count * SURGE_COUNT)),
      gap: g.gap * 0.82,
    }));
  }
  return groups;
}

/** What a wave sends, totalled by type in the order types were introduced. For
 *  the shell's next-wave preview, so it can never disagree with the plan. */
export function waveRoster(wave) {
  const n = {};
  for (const g of wavePlan(wave)) n[g.type] = (n[g.type] || 0) + g.count;
  return enemiesForWave(wave).filter(t => n[t]).map(type => ({
    type, count: n[type], isNew: ENEMY_UNLOCK[type] === wave,
  }));
}

/** Worst first: what a player most needs to be ready for. A judgement, not a
 *  sum — a Jam has little health and still outranks a Tank, because it weakens
 *  every tower it passes. */
export const DANGER = ['siege', 'jam', 'dash', 'tank', 'brick', 'phase', 'shell', 'patch', 'load', 'swarm', 'spark', 'surge'];

/** The most dangerous types a wave sends, worst first. */
export function waveThreats(wave, most = 3) {
  const sent = new Set(waveRoster(wave).map(r => r.type));
  return DANGER.filter(t => sent.has(t)).slice(0, most);
}

/** How far into a group the next one starts. Groups used to run strictly end
 *  to end with a breath between, so a wave was a sequence of single-type
 *  problems solved one at a time — the Sparks were gone before the Loads
 *  arrived. Overlapping them is what forces a defense to cover several cases
 *  at once, which is the entire point of having enemy traits. */
export const GROUP_OVERLAP = 0.55;

/** Enemy hp is multiplied by this, so late waves stay threatening without new
 *  tables. +12% a wave to start, and a second +8% for every wave past the
 *  fifth — same "bend it, don't tilt it" shape as `wavePlan` above, for the
 *  same reason: the early waves were already right.
 *
 *  Past `LATE_FROM` the difficulty's own `late` multiplies on top, because by
 *  then towers are levelling and the armory is being bought, and both compound. */
export const LATE_FROM = 15;
/** Kits are free strength: a full set was measured at about 50% more enemy
 *  health for the same leaks. Towers start earning them near wave 12 and most
 *  have one by the thirties, so health climbs over the same stretch, and gives
 *  back only part of it. Choosing has to leave a player ahead. */
export const KIT_FROM = 12;
export const kitHealth = (wave) => 1 + Math.min(0.3, 0.015 * Math.max(0, wave - KIT_FROM));
export function hpScale(wave, difficulty = DEFAULT_DIFFICULTY, routeIndex = 0) {
  const late = 1 + diffOf(difficulty).late * (routeIndex >= SHORT_ROADS ? SHORT_ROAD_LATE : 1)
    * Math.max(0, wave - LATE_FROM);
  const base = (1 + (wave - 1) * 0.12 + past5(wave) * 0.08) * diffOf(difficulty).hp * late * kitHealth(wave);
  return isSurgeWave(wave) ? base * SURGE_HP : base;
}

/* ---------- randomness ---------- */

/** Same LCG the other engines use. Deterministic per seed. */
export function rand(w) {
  return (w.seed = (Math.imul(w.seed, 1103515245) + 12345) & 0x7fffffff);
}

/* ---------- world ---------- */

export function createWorld(opts = {}) {
  const L = opts.layout || LAYOUT;
  const seed = opts.seed ?? 20260722;
  /* Route 1 unless asked otherwise. It used to come from the seed, which meant
     a first-time player's opening board was a coin toss between the gentlest
     route and the harshest — now the routes are ordered by difficulty and you
     start at the easy end, moving along one per replay. */
  const routeIndex = opts.routeIndex ?? 0;
  const difficulty = DIFFICULTIES[opts.difficulty] ? opts.difficulty : DEFAULT_DIFFICULTY;
  const D = diffOf(difficulty);
  const { path, pathLen } = buildPath(L, routeIndex);
  const w = {
    L, path, pathLen, routeIndex,
    blocked: pathCells(L, routeIndex),          // cells the route occupies
    towers: [],
    enemies: [],
    slugs: [],                      // rounds in flight (Breaker only, for now)
    rushing: false,                 // the rush latch — see setRush
    spawnQueue: [],                 // pending {type, at} for the active wave
    clock: 0,                       // seconds since the wave started spawning
    wave: 0,                        // 0 until the first wave starts
    waveActive: false,
    betweenWaves: true,
    difficulty,
    components: startComponents(difficulty, routeIndex),
    integrity: D.integrity,
    /* The armory. Lives on the world so the engine stays the only thing that
       resolves stats, but it is the *shell* that loads and saves it — the
       engine touches no storage, same rule as every other engine here. */
    classUpgrades: opts.classUpgrades || newClassUpgrades(),
    /* What this run may build and buy, projected from the player's progress by
       `syncUnlocks` below. A world built without progress has only what a new
       player has, which is the safe direction. */
    unlocked: { classes: {}, tracks: {} },
    score: 0,
    over: false,
    won: false, justWon: false,
    /* Waves actually finished, as opposed to waves *started* — `wave` counts
       the latter and can run ahead of it, because waves overlap. This is what
       the win reads. */
    wavesCleared: 0,
    early: [],                      // {wave, pay} owed for waves called early
    seed,
    fx: {
      kill() {}, leak() {}, shot() {}, build() {}, level() {},
      launch() {}, impact() {}, chain() {}, early() {},
      ...(opts.fx || {}),
    },
  };
  syncUnlocks(w, opts.progress);
  return w;
}

/** Start a fresh run. `routeIndex` and `difficulty` are the caller's choice —
 *  this used to advance the route by itself on every reset, which meant
 *  **losing promoted you to a harder board**. Failing route 1 and being handed
 *  route 2 is the opposite of what a difficulty ordering is for. Routes are
 *  earned now (see `recordWin`), and the shell decides which one to start. */
export function resetGame(w, opts = {}) {
  if (Number.isInteger(opts.routeIndex)) {
    w.routeIndex = ((opts.routeIndex % ROUTE_COUNT) + ROUTE_COUNT) % ROUTE_COUNT;
  }
  const { path, pathLen } = buildPath(w.L, w.routeIndex);
  w.path = path; w.pathLen = pathLen;
  w.blocked = pathCells(w.L, w.routeIndex);
  w.towers = []; w.enemies = []; w.slugs = []; w.spawnQueue = [];
  w.clock = 0; w.wave = 0; w.waveActive = false; w.betweenWaves = true;
  w.rushing = false;
  if (DIFFICULTIES[opts.difficulty]) w.difficulty = opts.difficulty;
  const D = diffOf(w.difficulty);
  w.components = startComponents(w.difficulty, w.routeIndex); w.integrity = D.integrity;
  w.score = 0; w.over = false;
  w.won = false; w.justWon = false; w.wavesCleared = 0; w.early = [];
  w.seed = 20260722;
  // classUpgrades deliberately survives: the armory is the thing that carries
  // between runs. Clearing it is a separate, explicit action in the menu.
}

/* ---------- building ---------- */

export function towerAt(w, c, r) {
  return w.towers.find(t => t.c === c && t.r === r) || null;
}

/** Can a tower of `type` go on this cell? Requires an on-grid, non-path, empty
 *  cell and enough components. */
export function canBuild(w, c, r, type) {
  if (w.over) return false;
  // a class this player has not earned is not on the board at any price
  if (w.unlocked && w.unlocked.classes[type] === false) return false;
  if (!inGrid(w.L, c, r)) return false;
  if (w.blocked.has(cellKey(c, r))) return false;
  if (towerAt(w, c, r)) return false;
  const T = TOWER_TYPES[type];
  return !!T && w.components >= buildCost(w, type);
}

export function buildTower(w, c, r, type) {
  if (!canBuild(w, c, r, type)) return false;
  w.components -= buildCost(w, type);
  w.towers.push({ c, r, type, level: 1, xp: 0, priority: 'first', cool: 0, aim: null });
  w.fx.build(c, r);
  return true;
}

/** Which enemy a tower prefers when several are in range. `first` (furthest
 *  along, nearest the core) is the sensible default; `last` holds the back of
 *  a pack so a Coil can slow arrivals before they bunch up; `strongest` is the
 *  answer to a Load or Tank walking past a wall of small guns. */
export const PRIORITIES = ['first', 'last', 'strongest'];

export function setPriority(w, i, priority) {
  const t = w.towers[i];
  if (!t || !PRIORITIES.includes(priority)) return false;
  t.priority = priority;
  return true;
}

export function sellTower(w, i) {
  const t = w.towers[i];
  if (!t) return false;
  w.components += sellValue(t);
  w.towers.splice(i, 1);
  return true;
}

/* ---------- moving a tower ---------- */

/** What it costs to pick a tower up and put it down somewhere else.
 *
 *  Exactly `sellValue` — the money a sell-and-rebuild would have burned. So
 *  moving is never a worse deal than the workaround it replaces, and it is
 *  never free either: without a fee the right play would be to drag the whole
 *  defense along behind every wave, which is busywork rather than a decision.
 *
 *  The tower keeps its level and XP. Those were earned by fighting, not bought,
 *  and making a move cost them would mean a well-sited veteran can never be
 *  re-sited — which is the exact situation a player wants this verb for. */
export function moveCost(tower) {
  return sellValue(tower);
}

/** Can this tower go to (c, r)? Same cell rules as building, plus the fee.
 *  Staying put is not a move, so it fails rather than quietly charging. */
export function canMove(w, i, c, r) {
  const t = w.towers[i];
  if (!t || w.over) return false;
  if (t.c === c && t.r === r) return false;
  if (!inGrid(w.L, c, r)) return false;
  if (w.blocked.has(cellKey(c, r))) return false;
  if (towerAt(w, c, r)) return false;
  return w.components >= moveCost(t);
}

/** Relocate a tower, charging the fee. Allowed mid-wave: the fee is the brake,
 *  and forbidding it during a wave would make it a chore rather than a tool —
 *  the moment you learn a placement is wrong is the moment it is being tested.
 *  The cooldown resets on arrival, so a move cannot be used to skip a reload. */
export function moveTower(w, i, c, r) {
  if (!canMove(w, i, c, r)) return false;
  const t = w.towers[i];
  w.components -= moveCost(t);
  t.c = c; t.r = r;
  t.cool = stats(w, t).rate;
  t.aim = null;                 // re-acquired next frame from the new cell
  w.fx.build(c, r);
  return true;
}

/* ---------- waves ---------- */

/** What sending the next wave early is worth: this share of the called wave's
 *  own bounty, times how much of the current wave is still to arrive. */
export const EARLY_SHARE = 0.3;

/** Components on offer for calling the next wave right now.
 *
 *  Only enemies *still to arrive* count. Counting stragglers would pay Auto,
 *  which calls as the queue empties, for doing nothing at all. */
export function earlyBonus(w) {
  if (w.over || !w.waveActive) return 0;
  const left = w.spawnQueue.reduce((n, q) => n + (q.wave === w.wave ? 1 : 0), 0);
  if (!left) return 0;
  const sent = wavePlan(w.wave).reduce((n, g) => n + g.count, 0);
  const worth = wavePlan(w.wave + 1).reduce((n, g) => n + g.count * bountyOf(w, g.type), 0);
  return Math.floor(worth * EARLY_SHARE * Math.min(1, left / sent));
}

/** Begin the next wave. Queues its spawns onto a timeline; `step` releases them
 *  as their time comes due. Works mid-wave too: "start the next wave early"
 *  means exactly that — wave N+1's spawns are appended onto the existing
 *  queue, timed from right now, so both waves' enemies are on the board
 *  together, rather than N+1 queuing silently behind N. */
export function startWave(w) {
  if (w.over) return false;
  const overlapping = w.waveActive;
  const pay = earlyBonus(w);
  w.wave++;
  /* Owed, not paid. The armory is permanent, so components in hand for merely
     pressing the button could be farmed: call thirty waves, shop, lose. */
  if (pay > 0) w.early.push({ wave: w.wave, pay });
  const startAt = overlapping ? w.clock : 0;
  const spawns = [];
  // Each group opens partway through the one before it rather than waiting for
  // it to finish, so a wave arrives as a mixture instead of a queue.
  let groupAt = startAt;
  for (const g of wavePlan(w.wave)) {
    let t = groupAt;
    for (let i = 0; i < g.count; i++) { spawns.push({ type: g.type, at: t, wave: w.wave }); t += g.gap; }
    groupAt += Math.max(0.4, (t - groupAt) * GROUP_OVERLAP);
  }
  spawns.sort((a, b) => a.at - b.at);
  if (overlapping) {
    w.spawnQueue.push(...spawns);
    // spawn order by time, so interleaving groups (old wave + new) still
    // release correctly
    w.spawnQueue.sort((a, b) => a.at - b.at);
  } else {
    w.clock = 0;
    w.spawnQueue = spawns;
  }
  w.waveActive = true;
  w.betweenWaves = false;
  return true;
}

/** Pull the rest of the current wave forward, compressing the gaps between the
 *  spawns still queued. Each tap squeezes them again, so holding it empties
 *  the queue fast.
 *
 *  Restored after being deleted in v26, which assumed the new fast-forward
 *  covered it. It does not, and the difference is worth stating because it was
 *  got wrong once already: **fast-forward speeds up time, rush speeds up the
 *  enemy**. Under fast-forward your towers fire proportionally faster too, so
 *  the wave is exactly as hard and merely shorter — it is a convenience.
 *  Rushing leaves your towers at normal speed and sends the wave at you sooner,
 *  which is a real gamble taken for the bounty. They are different controls
 *  answering different wants, and both belong. */
export const RUSH_RATE = 3;

/** Hold the wave forward, or let it go again.
 *
 *  Rush was a one-shot squeeze until v43: each tap compressed the gaps between
 *  the spawns still queued, so hurrying a wave meant tapping a button over and
 *  over and the button itself could never show whether you were rushing. It
 *  latches now — the spawn clock simply runs `RUSH_RATE` times faster while it
 *  is on — which is the same bargain expressed as a state you can see and can
 *  take back. Only the *spawn* clock: enemies still walk and towers still
 *  reload at their own pace, which is the whole distinction from fast-forward.
 *
 *  Refuses to latch on when there is nothing queued to pull forward, so the
 *  button can never sit lit over a wave that has already finished arriving. */
export function setRush(w, on) {
  if (w.over) return false;
  const want = !!on;
  if (want && (!w.waveActive || w.spawnQueue.length === 0)) return false;
  w.rushing = want;
  return true;
}

/** Put an enemy on the path. `dist` defaults to the start, but a Tank
 *  deploying its cargo needs to place Swarm where the Tank currently is. */
/* `wave` is which wave this enemy belongs to, not which wave is current. Waves
   overlap, so the two differ constantly — and telling one wave's enemies from
   another's is what lets "wave 50 is beaten" be answered while wave 51 is
   already on the board. Deployed cargo inherits its parent's wave, since a
   tank's swarm is part of the wave the tank came from. */
function spawnEnemy(w, type, dist = 0, wave = w.wave) {
  const E = ENEMY_TYPES[type];
  const hp = Math.round(E.hp * hpScale(w.wave, w.difficulty, w.routeIndex));
  const e = { type, dist, hp, maxhp: hp, speed: E.speed, r: E.r, slow: 0, marked: 0, wave };
  // a deployer counts down to its next stop, then sits still while unloading
  if (E.deploys) { e.deployIn = E.deployEvery; e.stopFor = 0; }
  if (E.plates) e.plates = E.plates;
  w.enemies.push(e);
}

/** Let a deployer out its cargo at its own position. Used both on the timer
 *  and, at half strength, when one is destroyed. */
function deployFrom(w, e, count) {
  const E = ENEMY_TYPES[e.type];
  if (!E.deploys) return 0;
  for (let i = 0; i < count; i++) {
    // fan them slightly back along the path so they don't stack into one
    // sprite, and never past the start
    spawnEnemy(w, E.deploys, Math.max(0, e.dist - i * 14), e.wave ?? w.wave);
  }
  return count;
}

/* ---------- targeting ---------- */

/** Hurt enough to be running. Read from its health, so there is no state to save. */
export const isBolting = (e) => {
  const below = ENEMY_TYPES[e.type].boltsBelow;
  return !!below && e.hp < e.maxhp * below;
};

/** Position of an enemy in pixels. */
export function enemyPos(w, e) {
  return atS(w.path, w.pathLen, e.dist);
}

/** What a tower should fire at, best first, according to its `priority`. Each
 *  mode is just a different score over whatever is in range. */
function acquireAll(w, tower) {
  const c = cellCenter(w.L, tower.c, tower.r);
  const range = stats(w, tower).range;
  const mode = tower.priority || 'first';
  const found = [];
  for (const e of w.enemies) {
    if (e.hp <= 0) continue;
    const p = enemyPos(w, e);
    if (Math.hypot(p.x - c.x, p.y - c.y) > range) continue;
    found.push([mode === 'last' ? -e.dist : mode === 'strongest' ? e.hp : e.dist, e]);
  }
  return found.sort((a, b) => b[0] - a[0]).map(f => f[1]);
}

/** The one it wants most. Kept apart from the list because this runs for every
 *  tower every frame, and sorting there would be waste. */
function acquire(w, tower) {
  const c = cellCenter(w.L, tower.c, tower.r);
  const range = stats(w, tower).range;
  const mode = tower.priority || 'first';
  let best = null, bestKey = -Infinity;
  for (const e of w.enemies) {
    if (e.hp <= 0) continue;
    const p = enemyPos(w, e);
    if (Math.hypot(p.x - c.x, p.y - c.y) > range) continue;
    const key = mode === 'last' ? -e.dist : mode === 'strongest' ? e.hp : e.dist;
    if (key > bestKey) { best = e; bestKey = key; }
  }
  return best;
}

/** How near an enemy has to be for a tower to look alive. A little past its
 *  firing range, so the barrel is already out by the time anything is worth
 *  shooting — the shell draws an idle tower as a bare ring, and this is what
 *  wakes it. Presentation only; nothing in the simulation reads it. */
export const READY_MARGIN = 46;
/** The margin again, for deciding a tower should go back to sleep. Bigger than
 *  the waking one on purpose: with a single threshold, an enemy sitting on the
 *  circle flipped the answer every frame and the barrel strobed in and out. Now
 *  waking and sleeping happen at different distances, so a target has to
 *  genuinely leave before the tower stands down. The shell pairs this with a
 *  hold timer — see `stepTowerArt`. */
export const READY_SLEEP_MARGIN = READY_MARGIN * 2.4;

/** Is anything within `margin` of this tower's range? Defaults to the waking
 *  margin, so existing callers are unchanged. */
export function towerReady(w, tower, margin = READY_MARGIN) {
  const c = cellCenter(w.L, tower.c, tower.r);
  const reach = stats(w, tower).range + margin;
  for (const e of w.enemies) {
    if (e.hp <= 0) continue;
    const p = enemyPos(w, e);
    if (Math.hypot(p.x - c.x, p.y - c.y) <= reach) return true;
  }
  return false;
}

/** Apply a tower's shot: damage the target (plus splash), and slow if it slows.
 *  Kills are resolved here so bounty and fx fire immediately. The caller passes
 *  the target in — `step` already acquired one this frame for the barrel. */
/** Is this the shot that forks? Counted per tower rather than rolled, so it is
 *  a thing a player can watch coming — see `CHAIN_EVERY`. The counter advances
 *  on every shot the tower takes, including ones that fork. */
function chainShot(w, tower) {
  const every = stats(w, tower).chainEvery;
  if (!every) return false;
  tower.shots = (tower.shots || 0) + 1;
  if (tower.shots < every) return false;
  tower.shots = 0;
  return true;
}

function fireTower(w, tower, target) {
  if (!target) return;
  const s = stats(w, tower);
  const tc = cellCenter(w.L, tower.c, tower.r);
  const forks = chainShot(w, tower);
  const kit = kitOf(tower);
  /* A kit that fires at several enemies at once. With fewer of them than
     barrels, the spare rounds go to the ones there are. */
  const all = kit?.targets ? acquireAll(w, tower) : null;
  const targets = all?.length ? Array.from({ length: kit.targets }, (_, i) => all[i % all.length]) : [target];

  /* A projectile tower resolves nothing here. The stat line is captured at the
     muzzle — the shot is worth what the tower was when it fired, not what it
     is when the round lands — and everything else waits for `stepSlugs`. */
  if (TOWER_TYPES[tower.type].projectile) {
    targets.forEach((e, i) => {
      const p = enemyPos(w, e);
      // the fork rides on the round rather than leaving with it: a Breaker
      // resolves nothing until its slug arrives, forks included
      w.slugs.push({ x: tc.x, y: tc.y, tx: p.x, ty: p.y, target: e, s, src: tower, type: tower.type, kit: tower.kit, forks: forks && !i });
    });
    w.fx.launch(tc.x, tc.y, tower.type, tower, w.slugs.slice(-targets.length));
    return;
  }

  if (kit?.freeze) tower.pulse = ((tower.pulse || 0) + 1) % kit.freeze;
  if (kit?.field) {
    // the pulse leaves from the tower itself, so its reach is the blast
    w.fx.field?.(tc.x, tc.y, s.range, tower.type);
    detonate(w, tower, target, { ...s, splash: s.range }, tc, forks);
    return;
  }
  targets.forEach((e, i) => {
    w.fx.shot(tc.x, tc.y, e, tower.type, tower, i, targets);
    detonate(w, tower, e, s, enemyPos(w, e), forks && !i);
  });
}

/** The second target a fork jumps to: the nearest live enemy to the first,
 *  inside `CHAIN_RADIUS` and not the first itself. Nearest to the *target*, not
 *  to the tower — a fork is electricity leaping between bodies, and picking by
 *  distance from the tower would make it a second targeting rule instead. */
function chainTarget(w, from, at) {
  let best = null, bestD = CHAIN_RADIUS;
  for (const e of w.enemies) {
    if (e === from || e.hp <= 0) continue;
    const p = enemyPos(w, e);
    const d = Math.hypot(p.x - at.x, p.y - at.y);
    if (d < bestD) { best = e; bestD = d; }
  }
  return best;
}

/** Land a shot at a point: full damage to the target if it is still alive, half
 *  to everything else inside the splash radius *of the impact point* — which is
 *  where the round actually went off, not where the target has since walked. */
function detonate(w, tower, target, s, at, forks = false) {
  if (target && target.hp > 0) damageEnemy(w, target, s.dmg, s, false, tower);
  if (s.splash > 0) {
    for (const e of w.enemies) {
      if (e === target || e.hp <= 0) continue;
      const p = enemyPos(w, e);
      if (Math.hypot(p.x - at.x, p.y - at.y) <= s.splash) damageEnemy(w, e, s.dmg * 0.5, s, true, tower);
    }
  }
  /* The fork: one extra target, never a cascade. It is resolved after the
     shot's own damage and splash, so a fork can finish something the splash
     softened — and it is *not* splash, so `splashResist` does not blunt it and
     a Sever's mark travels with it. It jumps even when the first target died
     on this hit: the round arrived, and where it arrived is what the arc
     leaves from. */
  if (!forks) return;
  const second = chainTarget(w, target, at);
  if (!second) return;
  damageEnemy(w, second, s.dmg * CHAIN_DAMAGE, s, false, tower);
  w.fx.chain(at.x, at.y, second, tower.type);
}

/** Advance every round in flight, and burst the ones that arrive.
 *
 *  Rounds *home*: the aim point is refreshed to the target's current position
 *  every frame, so travel time costs the shot nothing in accuracy and the
 *  class's balance is the hitscan one with a delay in front of it. What travel
 *  time buys is honesty — the flinch, the damage and the shockwave all happen
 *  when the slug arrives, so nothing on screen resolves before its cause.
 *
 *  A target that dies mid-flight releases the round rather than deleting it:
 *  it flies on to where the target last was and bursts there, which can still
 *  catch whatever was walking behind it. Deleting it would make killing the
 *  aimed-at enemy a way to cancel splash that was already paid for. */
function stepSlugs(w, dt) {
  for (let i = w.slugs.length - 1; i >= 0; i--) {
    const g = w.slugs[i];
    if (g.target && g.target.hp > 0) {
      const p = enemyPos(w, g.target);
      g.tx = p.x; g.ty = p.y;
    } else {
      g.target = null;
    }
    const dx = g.tx - g.x, dy = g.ty - g.y;
    const d = Math.hypot(dx, dy);
    const reach = SLUG_SPEED * dt;
    if (d <= reach) {
      g.x = g.tx; g.y = g.ty;
      detonate(w, g.src, g.target, g.s, g, g.forks);
      w.fx.impact(g.x, g.y, g.type);
      w.slugs.splice(i, 1);
    } else {
      g.x += (dx / d) * reach;
      g.y += (dy / d) * reach;
    }
  }
}

/** Resolve one hit. `isSplash` marks collateral damage, which some enemies
 *  shrug off. Order matters and is deliberate: the brittle bonus is read from
 *  the slow that was *already* on the target, so a Coil sets a target up for
 *  the next tower rather than for its own shot; splash resistance scales the
 *  incoming damage; and armor is flat, so it comes off last. */
function damageEnemy(w, e, dmg, s, isSplash = false, src = null) {
  if (e.hp <= 0) return;
  const T = ENEMY_TYPES[e.type];

  if (e.slow > 0) dmg *= SLOW_BRITTLE;
  /* The mark stacks with the slow rather than replacing it: they are two
     different towers' worth of setup, and a target carrying both has been
     worked on by both. Read *before* this hit's own mark is stamped, same rule
     as the slow — a Sever sets a target up for what shoots it next, not for
     its own 3 damage. */
  if (e.marked > 0) dmg *= e.stripped > 0 ? STRIP_BRITTLE : MARK_BRITTLE;
  if (isSplash && T.splashResist) dmg *= (1 - T.splashResist);
  if (T.armor && !(e.stripped > 0)) dmg = Math.max(MIN_DAMAGE, dmg - T.armor);

  /* A plate stops one hit whole, then it is gone. A slow or a mark on that hit
     still lands, or Coil and Sever would be locked out of setting it up. */
  if (e.plates > 0) { e.plates--; dmg = 0; }

  const before = e.hp;
  e.hp -= dmg;

  /* XP is credited for damage that actually landed, not damage attempted —
     capped at the target's remaining health so overkill on a nearly-dead Surge
     is worth what it killed and no more. Otherwise a Breaker parked over the
     spawn would level on wasted splash. */
  if (src && dmg > 0) {
    const dealt = Math.max(0, before - Math.max(0, e.hp));
    const rate = (XP_RATE[src.type] ?? 1) * (diffOf(w.difficulty).xp ?? 1)
      * stats(w, src).xpMult;
    if (addXp(src, (dealt * XP_PER_DAMAGE + (e.hp <= 0 ? XP_KILL_BONUS : 0)) * rate)) {
      const c = cellCenter(w.L, src.c, src.r);
      w.fx.level?.(c.x, c.y, src);
    }
  }

  /* A marking tower stamps the mark and refreshes it. Nothing in the roster
     resists it — that is the point of the class, since Phase's `slowImmune` is
     what puts it outside Coil's reach. */
  if (s && s.mark && e.hp > 0) e.marked = Math.max(e.marked || 0, s.markDur || MARK_DUR);
  const kit = src && kitOf(src);
  if (kit?.strips && e.hp > 0) { e.stripped = Math.max(e.stripped || 0, s.markDur); e.plates = 0; }
  // a mark set earlier outlives this hit; one that kills outright counts too
  if (kit?.bursts) e.doomed = Math.max(e.doomed || 0, s.markDur);
  if (kit?.freeze && !src.pulse && e.hp > 0 && !T.slowImmune && !(e.thaw > 0)) {
    e.frozen = FREEZE_TIME; e.thaw = FREEZE_TIME + FREEZE_GAP;
  }

  // a slowing tower stamps its strength and refreshes the timer — unless the
  // target is insulated, in which case Coil is simply the wrong pick here
  if (s.slow > 0 && !T.slowImmune) { e.slowStrength = s.slow; e.slow = s.slowDur; }
}

/** Patches repair whatever is near them. Applied to *other* enemies only, so a
 *  lone patch cannot heal itself into invulnerability. Never past full health. */
function stepHealers(w, dt) {
  for (const h of w.enemies) {
    const heals = ENEMY_TYPES[h.type].heals;
    if (!heals || h.hp <= 0) continue;
    const hp = enemyPos(w, h);
    for (const e of w.enemies) {
      if (e === h || e.hp <= 0 || e.hp >= e.maxhp) continue;
      // a marked target cannot be mended, which is the half of Sever that
      // answers Patch: it does not have to out-damage the heal, it stops it
      if (e.marked > 0) continue;
      const p = enemyPos(w, e);
      if (Math.hypot(p.x - hp.x, p.y - hp.y) <= HEAL_RADIUS) {
        e.hp = Math.min(e.maxhp, e.hp + heals * dt);
        e.healed = 0.2;            // brief flag so the shell can show the mend
      }
    }
  }
}

/* ---------- simulation step ---------- */

export function step(w, dt) {
  if (w.over) return;

  // release queued spawns whose time has come — faster while rushing, which is
  // the *only* thing rush touches
  if (w.waveActive) {
    w.clock += dt * (w.rushing ? RUSH_RATE : 1);
    while (w.spawnQueue.length && w.spawnQueue[0].at <= w.clock) {
      const q = w.spawnQueue.shift();
      spawnEnemy(w, q.type, 0, q.wave ?? w.wave);
    }
    /* Everything queued is out, so there is nothing left to hurry: the latch
       releases itself rather than staying lit over a spent wave. Starting
       another wave is what turns it back on, and that is a decision to take
       again rather than one left switched on from last time. */
    if (w.rushing && w.spawnQueue.length === 0) w.rushing = false;
  }

  /* Move enemies; a slowed enemy crawls, and a deployer periodically stops
     altogether to unload. Iterated by index because `deployFrom` pushes onto
     `w.enemies` — the new arrivals land past `i` and are skipped this frame,
     which is what we want (they start moving next frame, not from behind). */
  const movingCount = w.enemies.length;
  for (let i = 0; i < movingCount; i++) {
    const e = w.enemies[i];
    if (e.slow > 0) { e.slow = Math.max(0, e.slow - dt); }
    if (e.marked > 0) e.marked = Math.max(0, e.marked - dt);
    if (e.healed > 0) e.healed = Math.max(0, e.healed - dt);
    if (e.stripped > 0) e.stripped = Math.max(0, e.stripped - dt);
    if (e.doomed > 0) e.doomed = Math.max(0, e.doomed - dt);
    if (e.thaw > 0) e.thaw = Math.max(0, e.thaw - dt);
    // frozen solid: no ground covered and nothing let out
    if (e.frozen > 0) { e.frozen = Math.max(0, e.frozen - dt); continue; }

    if (e.stopFor > 0) {           // halted, unloading — no forward progress
      e.stopFor = Math.max(0, e.stopFor - dt);
      continue;
    }
    if (e.deployIn !== undefined) {
      e.deployIn -= dt;
      if (e.deployIn <= 0) {
        const T = ENEMY_TYPES[e.type];
        deployFrom(w, e, T.deployCount);
        e.deployIn = T.deployEvery;
        e.stopFor = T.deployStop;
        continue;                  // the stop starts this frame
      }
    }

    let sp = e.speed;
    if (isBolting(e)) sp *= ENEMY_TYPES[e.type].boltSpeed;
    if (e.slow > 0) sp *= (1 - (e.slowStrength || 0));
    e.dist += sp * dt;
  }

  // repairs land before the towers fire, so a patch cannot undo damage dealt
  // this same frame — the player sees their shot land, then sees it mended
  stepHealers(w, dt);

  /* Rounds already in the air land before this frame's volley leaves, so a
     slug fired last frame is resolved against the board as it is now. */
  stepSlugs(w, dt);

  // towers fire on cooldown. Targets are acquired every frame, not just at the
  // instant a shot is allowed: `aim` is what the shell draws the barrel from,
  // so a tower tracks the current leader continuously instead of staying frozen
  // on whatever it last shot at (which may already be dead) until cooldown ends.
  const jammers = w.enemies.filter(e => ENEMY_TYPES[e.type].jams && e.hp > 0)
    .map(e => ({ ...enemyPos(w, e), reach: ENEMY_TYPES[e.type].jams }));
  for (const tower of w.towers) {
    const c = cellCenter(w.L, tower.c, tower.r);
    tower.jammed = jammers.some(j => Math.hypot(j.x - c.x, j.y - c.y) <= j.reach);
    tower.cool = Math.max(0, tower.cool - (tower.jammed ? dt / JAM_SLOW : dt));
    const target = acquire(w, tower);
    tower.aim = target;
    if (target && tower.cool <= 0) {
      fireTower(w, tower, target);
      // read the rate *after* firing: a shot that levelled the tower should
      // reload at its new speed, not the one it had a moment ago
      tower.cool = stats(w, tower).rate;
    }
  }

  // resolve kills and leaks
  for (let i = w.enemies.length - 1; i >= 0; i--) {
    const e = w.enemies[i];
    if (e.hp <= 0) {
      /* Income is scaled by difficulty, score is not. Score has to stay
         comparable across a run's own history; what the difficulty changes is
         how much defense that run can afford, not what a kill was worth. */
      w.components += bountyOf(w, e.type);
      w.score += ENEMY_TYPES[e.type].bounty;
      const p = enemyPos(w, e);
      w.fx.kill(p.x, p.y, e.type);
      if (e.doomed > 0) {
        w.fx.burst?.(p.x, p.y, BURST_RADIUS);
        for (const o of w.enemies) {
          if (o === e || o.hp <= 0) continue;
          const q = enemyPos(w, o);
          // splash, so what shrugs off a blast shrugs off this one
          if (Math.hypot(q.x - p.x, q.y - p.y) <= BURST_RADIUS) damageEnemy(w, o, e.maxhp * BURST_SHARE, { slow: 0 }, true);
        }
      }
      /* A deployer spills half a batch where it dies, so destroying one is
         never simply free — killing it deep in your defenses hands you the
         cargo somewhere awkward. Safe inside this backward loop: pushes land
         past `i`, which has already been visited. */
      const T = ENEMY_TYPES[e.type];
      if (T.deploys) deployFrom(w, e, Math.floor(T.deployCount / 2));
      w.enemies.splice(i, 1);
    } else if (e.dist >= w.pathLen) {
      w.integrity -= ENEMY_TYPES[e.type].leak || 1;
      const p = enemyPos(w, e);
      w.fx.leak(p.x, p.y);
      w.enemies.splice(i, 1);
    }
  }

  if (w.integrity <= 0) { w.integrity = 0; w.over = true; return; }

  // a wave called early pays once it is beaten
  if (w.early.length) {
    w.early = w.early.filter(b => {
      if (!waveBeaten(w, b.wave)) return true;
      w.components += b.pay;
      w.fx.early(b.pay, b.wave);
      return false;
    });
  }

  // wave clear: everything spawned and nothing left alive
  if (w.waveActive && w.spawnQueue.length === 0 && w.enemies.length === 0) {
    w.waveActive = false;
    w.betweenWaves = true;
    w.wavesCleared++;
    // surviving a wave pays a bonus that grows with the wave
    w.score += 20 + w.wave * 10;
  }

  /* Taking the circuit: you have reached the win wave and the board is clear.

     Deliberately a *state* check, not the wave-clear edge it was in v29. That
     edge was unreachable in practice: waves overlap (`startWave` works mid-wave
     and bumps `w.wave`), and with Auto on the shell opens the next wave the
     moment the current one stops spawning — so the board rarely empties, the
     edge rarely fires, and a player on Auto watched the counter sail past 50
     with nothing happening. Asking "am I at the wave, and is the board clear?"
     every frame cannot be missed by being on the wrong frame.

     It still requires genuinely clearing what is on the board, so it cannot be
     had by spamming Start Wave — and the shell stops auto-starting at the win
     wave, so the run is always given the chance to resolve.

     `justWon` is a one-frame edge for the shell; `won` stays set, so a player
     who keeps going is not congratulated again. */
  if (!w.won && w.wave >= winWave(w.difficulty) && waveBeaten(w, winWave(w.difficulty))) {
    w.won = true; w.justWon = true;
  }
}

/** Is wave `n` beaten — everything it was going to send released, and nothing
 *  it sent still alive?
 *
 *  Deliberately *not* "the board is clear". Waves overlap and the shell can
 *  auto-start the next one, so a board that is clear of everything may never
 *  happen at all: the win used to wait for it and could go a whole run without
 *  firing, which is the reported "taking the circuit never shows up". Asking
 *  only about the wave that matters lets wave 50 be beaten while 51 is already
 *  coming down the path. */
export function waveBeaten(w, n) {
  if (w.wave < n) return false;
  /* An untagged spawn or enemy counts as wave 1, so it *blocks*. That covers a
     run resumed from a save written before waves were tagged, and it is the
     safe direction to be wrong in: a win that arrives a little late is a
     nuisance, a win awarded over a board that is not actually beaten is a bug
     the player can see. */
  if (w.spawnQueue.some(q => (q.wave ?? 1) <= n)) return false;
  return !w.enemies.some(e => (e.wave ?? 1) <= n);
}

/* ---------- saving a run in progress ---------- */

/** A JSON-safe picture of a run. Deliberately *not* the whole world: `L`, `fx`,
 *  `path`, `pathLen` and `blocked` are all derived or injected, so they are
 *  rebuilt on the way back in rather than stored. `routeIndex` is stored because
 *  everything else derives from it — restore it wrong and every tower lands on
 *  the path. */
export function snapshot(w) {
  return {
    routeIndex: w.routeIndex,
    seed: w.seed,
    wave: w.wave, waveActive: w.waveActive, betweenWaves: w.betweenWaves,
    clock: w.clock,
    components: w.components, integrity: w.integrity, score: w.score,
    difficulty: w.difficulty,
    over: w.over,
    /* `won` is run state — it says this run has already taken its circuit, so
       a resumed one is not congratulated a second time. `justWon` is not: it is
       a one-frame edge for the shell, and restoring it would fire the victory
       banner again on the first frame back. */
    won: w.won,
    wavesCleared: w.wavesCleared,
    early: w.early.map(b => ({ wave: b.wave, pay: b.pay })),
    towers: w.towers.map(t => ({
      c: t.c, r: t.r, type: t.type, level: t.level, xp: t.xp,
      priority: t.priority, cool: t.cool, kit: t.kit,
    })),
    enemies: w.enemies.map(e => ({
      type: e.type, dist: e.dist, hp: e.hp, maxhp: e.maxhp, speed: e.speed, r: e.r,
      slow: e.slow, slowStrength: e.slowStrength, marked: e.marked,
      stripped: e.stripped, doomed: e.doomed, frozen: e.frozen, thaw: e.thaw,
      // the wave it belongs to (the win asks), and a deployer's clock
      wave: e.wave, deployIn: e.deployIn, stopFor: e.stopFor, plates: e.plates,
    })),
    spawnQueue: w.spawnQueue.map(s => ({ type: s.type, at: s.at, wave: s.wave })),
  };
}

/** Restore a snapshot onto an existing world, in place. Returns false and
 *  changes nothing if the snapshot is unusable, so a corrupt save degrades to
 *  "start a new run" rather than to a broken one. */
export function hydrate(w, snap) {
  if (!snap || typeof snap !== 'object') return false;
  if (!Array.isArray(snap.towers) || !Array.isArray(snap.enemies)) return false;
  if (typeof snap.routeIndex !== 'number') return false;
  // a tower of a type this build no longer has would break every lookup
  if (snap.towers.some(t => !TOWER_TYPES[t.type])) return false;
  if (snap.enemies.some(e => !ENEMY_TYPES[e.type])) return false;

  w.routeIndex = ((snap.routeIndex % ROUTE_COUNT) + ROUTE_COUNT) % ROUTE_COUNT;
  const { path, pathLen } = buildPath(w.L, w.routeIndex);
  w.path = path; w.pathLen = pathLen;
  w.blocked = pathCells(w.L, w.routeIndex);

  w.seed = snap.seed ?? w.seed;
  w.wave = snap.wave ?? 0;
  w.waveActive = !!snap.waveActive;
  w.betweenWaves = snap.betweenWaves ?? true;
  w.clock = snap.clock ?? 0;
  if (DIFFICULTIES[snap.difficulty]) w.difficulty = snap.difficulty;
  const D = diffOf(w.difficulty);
  // `charge` is the pre-v27 name for the same field. Reading both means a run
  // saved on the old build resumes with its money instead of silently at zero.
  w.components = snap.components ?? snap.charge ?? D.components;
  w.integrity = snap.integrity ?? D.integrity;
  w.score = snap.score ?? 0;
  w.over = !!snap.over;
  w.won = !!snap.won; w.justWon = false;
  // pre-v30 saves have no count; fall back to the wave number, which is the
  // closest thing they carry and never under-reports a finished run
  w.wavesCleared = snap.wavesCleared ?? Math.max(0, (snap.wave ?? 1) - 1);

  w.early = Array.isArray(snap.early) ? snap.early.map(b => ({ wave: b.wave, pay: b.pay })) : [];

  /* `aim` is rebuilt: it points at a live enemy object, and object identity
     cannot survive JSON. Safe to drop because `step` re-acquires every frame.
     `tier` is the pre-v27 shape — a 0-2 manual upgrade level. Towers level
     themselves now, so an old save's tier is read as a starting level rather
     than thrown away; a tier-2 tower comes back as a level-3 one. */
  w.towers = snap.towers.map(t => ({
    c: t.c, r: t.r, type: t.type,
    level: Math.min(MAX_LEVEL, Math.max(1, t.level ?? ((t.tier ?? 0) + 1))),
    xp: t.xp ?? 0,
    priority: PRIORITIES.includes(t.priority) ? t.priority : 'first',
    cool: t.cool || 0, aim: null,
    // a kit this build does not have is simply a choice still to make
    kit: Object.hasOwn(KITS[t.type], t.kit ?? '') ? t.kit : undefined,
  }));
  w.enemies = snap.enemies.map(e => ({ ...e, healed: 0, marked: e.marked || 0 }));
  /* Rounds in flight are deliberately not saved: they point at enemy objects,
     which JSON cannot carry, and half a second of ballistics is not worth
     rebuilding. Clearing here matters — a resumed world must not keep slugs
     aimed at enemies that no longer exist. */
  w.slugs = [];
  // a mode, not run state: a resumed wave arrives at its own pace until asked
  w.rushing = false;
  w.spawnQueue = snap.spawnQueue ? snap.spawnQueue.map(s => ({ type: s.type, at: s.at, wave: s.wave })) : [];
  return true;
}

