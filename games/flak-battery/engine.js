/* Flak Battery — pure logic core.
   No DOM, no canvas, no timers. Everything here is deterministic and testable. */

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ---------- geometry ---------- */

/** The board: portrait only since 2026-10-14 (DECISIONS) — the 880x620
 *  landscape board and the rotation between them are gone. Seven rungs of
 *  serpentine plus an empty band at the bottom: the band is a thumb rest,
 *  somewhere to hold and drag below the cannon, so your hand never covers the
 *  play area. */
export const LAYOUT = {
  // 600x1150 (~1:1.9), narrow and tall so it fills a phone — an early attempt
  // at 880x800 was nearly square and left a third of the screen empty. The
  // extra height goes into the spacing between rungs (ROW_GAP), not more rows.
  W: 600, H: 1150,
  MARGIN: 44, ROW_TOP: 84, ROW_GAP: 104, ROWS: 7,
  THUMB: 210,
  get FLOOR() { return this.H - 96 - this.THUMB; },
  get CANNON_Y() { return this.H - 44 - this.THUMB; },
};

export function buildPath(L = LAYOUT) {
  const pts = [];
  let lastX = L.MARGIN;
  for (let r = 0; r < L.ROWS; r++) {
    const y = L.ROW_TOP + r * L.ROW_GAP;
    const l = L.MARGIN, rt = L.W - L.MARGIN;
    if (r % 2 === 0) { pts.push({ x: l, y }); pts.push({ x: rt, y }); lastX = rt; }
    else { pts.push({ x: rt, y }); pts.push({ x: l, y }); lastX = l; }
  }
  // Final descent: the serpentine rows stop above the breach line, so without
  // this the snake could traverse the whole path and never actually breach.
  pts.push({ x: lastX, y: L.FLOOR + 30 });
  const path = [{ x: pts[0].x, y: pts[0].y, s: 0 }];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    acc += Math.hypot(b.x - a.x, b.y - a.y);
    path.push({ x: b.x, y: b.y, s: acc });
  }
  return { path, pathLen: acc };
}

/** Position at arc-length s. Points before the start or past the end are
 *  flagged `off` so callers can skip them rather than clamping silently. */
export function atS(path, pathLen, s) {
  if (s <= 0) return { x: path[0].x, y: path[0].y, off: true };
  if (s >= pathLen) {
    const e = path[path.length - 1];
    return { x: e.x, y: e.y, off: true };
  }
  let lo = 0, hi = path.length - 1;
  while (lo < hi - 1) {
    const m = (lo + hi) >> 1;
    if (path[m].s <= s) lo = m; else hi = m;
  }
  const a = path[lo], b = path[hi];
  const t = (s - a.s) / (b.s - a.s);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, off: false };
}

/* ---------- segments ---------- */

// Scrap trimmed ~25-30% across the board: at the old rates a run could afford
// all 5 gun mounts by wave 7, well before the upgrade tree gave it anything
// to weigh that against.
// Base hp raised across the board (feedback: a run reached wave 10+ with
// zero upgrades bought — the unaided difficulty was too soft independent of
// the shop). Carrier is left alone; it's a bonus pickup, not a threat.
// Scrap cut again on top of that (a run could max the whole shop by wave 20
// even after the previous nerf) — longer waves already mean more kills, so
// per-kill income needed to come down to compensate.
export const KIND = {
  std:      { name: 'Drone', hp: 4, r: 13, col: '#8fb0bf', ring: '#1d6f5b', score: 60,  scrap: 1 },
  armored:  { name: 'Plated hull', hp: 13, r: 15, col: '#c3ccd4', ring: '#4a5765', score: 150, scrap: 4 },
  volatile: { name: 'Fuel barge', hp: 3, r: 13, col: '#ff5a3c', ring: '#7d2517', score: 110, scrap: 3 },
  // Plated on the leading face: shots from the front glance off, so you must
  // either come at it from the side via a wall bounce or clear a neighbor
  // first to expose the flank.
  shielded: { name: 'Shield bearer', hp: 6, r: 14, col: '#58a6ff', ring: '#2b4d70', score: 200, scrap: 5, shield: true },
  // Heals while it lives. Ignore it and it undoes your chip damage; it never
  // heals past its cap and never comes back once destroyed.
  regen:    { name: 'Repair tender', hp: 8, r: 13, col: '#c07bff', ring: '#573a70', score: 180, scrap: 4, regen: 1.1 },
  // Rare. Killing it splits the chain into two independent snakes instead of
  // paying recoil — a trap that doubles the threat, or a scoring gamble.
  splitter: { name: 'Coupled pair', hp: 7, r: 15, col: '#ff9550', ring: '#8a4318', score: 260, scrap: 7, splits: true },
  // Drops a power-up on death. Worth breaking your rhythm for.
  /* A carrier is worth real effort now. At 3hp it fell to a single round of any
     gun, so a drop was a matter of noticing one rather than earning one — and
     with drops off a coin flip on top, the whole system read as weather.
     Tougher, so cracking one open is a decision to spend fire on it while the
     column keeps coming. */
  carrier:  { name: 'Cargo pod', hp: 3, r: 14, col: '#ffe0a0', ring: '#a08c50', score: 140, scrap: 4, carries: true },
  // Just plain tough — no special resistance of its own. The railgun is
  // simply the efficient tool against it (`railBonus`, checked in
  // `damageSeg`), the same way armored favors a heavy hitter without being
  // literally immune to anything else.
  hardened: { name: 'Lattice hull', hp: 10, r: 14, col: '#5fe0ee', ring: '#2e6b73', score: 240, scrap: 8, railBonus: 1.8 },
  head:     { name: 'Command ship', hp: 24, r: 17, col: '#ffd36b', ring: '#8a6f19', score: 400, scrap: 11 },
};

/** Shots landing within this angle of a shielded segment's leading face are
 *  deflected. Roughly a 120° frontal arc. */
export const SHIELD_ARC = Math.PI / 3;

/** No more than this many independent chains at once, or late waves turn into
 *  unreadable confetti. */
export const MAX_CHAINS = 3;

/** A splitter this close to either end would leave a useless stub, so the
 *  placement rule keeps them away from the head and tail. */
export const SPLIT_MARGIN = 3;

/** The wave each segment kind first appears on. Wave 1 is deliberately nothing
 *  but `std` (plus the head): the modular placement rules below used to fire
 *  from the first wave, so wave 1 shipped armored, volatile, shielded, regen,
 *  carrier *and* a splitter all at once — which is why it read as a wall rather
 *  than an opening. Kinds now arrive one at a time so each can be learned.
 *
 *  Order is roughly "how much new thinking does this demand": carrier is a
 *  bonus, armored is just tougher, volatile teaches chain reactions, shielded
 *  forces flanking, regen punishes chip damage, splitter changes the board. */
export const KIND_UNLOCK = {
  std: 1, carrier: 2, armored: 3, volatile: 4, shielded: 5, regen: 7, splitter: 9, hardened: 11,
};

/** Kinds available on a given wave, in unlock order. Head is always present and
 *  is not a body kind, so it isn't listed. */
export function kindsForWave(wave) {
  return Object.keys(KIND_UNLOCK).filter(k => wave >= KIND_UNLOCK[k]);
}

/** Wave at which the column's *composition* starts hardening, and how fast.
 *
 *  Health alone stops being difficulty past a point — it makes a wave longer,
 *  not harder, because the same guns still win every exchange. What actually
 *  asks something new of a player is a column that is mostly armoured, plated
 *  and hardened, since those are the craft that punish the wrong gun. So deep
 *  waves thin out the plain `std` craft in favour of the awkward ones. */
export const MIX_FROM = 14;
export const MIX_PER_WAVE = 0.055;
export const MIX_MAX = 0.75;

/** How far the mix has hardened at `wave`, 0..MIX_MAX. */
export function mixPressure(wave) {
  return Math.min(MIX_MAX, Math.max(0, (wave - MIX_FROM)) * MIX_PER_WAVE);
}

export function kindForIndex(i, count = Infinity, wave = Infinity) {
  if (i === 0) return 'head';
  const has = (k) => wave >= KIND_UNLOCK[k];
  // splitters first: rare, and only where both halves would be worth having
  if (has('splitter') && i % 13 === 8 && i >= SPLIT_MARGIN && count - i > SPLIT_MARGIN) return 'splitter';
  if (has('armored') && i % 7 === 3) return 'armored';
  if (has('volatile') && i % 11 === 6) return 'volatile';
  if (has('shielded') && i % 9 === 5) return 'shielded';
  if (has('hardened') && i % 19 === 9) return 'hardened';
  if (has('regen') && i % 17 === 11) return 'regen';
  if (has('carrier') && i % 6 === 4) return 'carrier';

  /* Deep waves promote some of what would have been plain craft into the
     awkward ones, on a fixed pattern so a wave stays reproducible — the whole
     spawn is deterministic and a random promotion here would break that.
     The three promoted kinds each answer a different gun, so a hardened column
     is a question about the battery rather than about patience. */
  const p = mixPressure(wave);
  if (p > 0) {
    const slot = i % 20;                      // 20 slots, filled as pressure rises
    if (slot < Math.round(p * 20)) {
      if (has('hardened') && slot % 3 === 0) return 'hardened';
      if (has('shielded') && slot % 3 === 1) return 'shielded';
      if (has('armored')) return 'armored';
    }
  }
  return 'std';
}

/* ---------- difficulty scaling ---------- */

/** Per-segment hp multiplier for a wave. Until now `KIND` hp values were fixed
 *  constants and nothing scaled them, so late waves were only *longer and
 *  faster* — never tougher to chew through. Same shape as Choke Point's
 *  `hpScale`, and capped so a very long run doesn't turn every segment into a
 *  sponge that outlasts the wave timer. */
// Steepened twice now (0.14 → 0.20 → 0.26) and the ceiling raised alongside.
// The base `KIND` hp values below carry part of "more hits per square"; this
// carries the rest, and is what stops a deep run flattening out once the
// multiplier caps.
export const HP_PER_WAVE = 0.26;
/** Where the fast ramp stops. Not a ceiling any more — see `hpScale`. */
export const HP_SCALE_MAX = 6.5;
/** Fraction of the normal ramp that continues past `HP_SCALE_MAX`, forever.
 *  Raised 0.28 → 0.45 in v32 alongside `HP_PER_WAVE_LATE` (0.16 → 0.24): the
 *  report was that a battery of three guns around 15/45 tiers had the game
 *  solved by wave 30. Wave 30 is ~22% tougher and wave 50 ~38%, while **waves
 *  1-7 are bit-identical** — `HP_PER_WAVE` was deliberately not touched, since
 *  losing lives already made an early mistake fatal and taxing the opening
 *  twice for one change is how a ramp turns into a wall. */
export const HP_PER_WAVE_ENDLESS = 0.45;

/* Wave 7 is where `waveCount` hits its 78-craft ceiling, so from there on the
   chain stops getting longer — and length is the dial a player can actually
   *see*. Speed keeps climbing to wave 12 and this multiplier to wave 18, but
   neither reads as "more" the way a longer column does, which is why the
   difficulty was reported as falling off a cliff at exactly seven.

   The fix has to come from the dials with headroom, because the length cap is
   geometric rather than a matter of taste (see `waveCount`). So: a second,
   steeper hp term past wave 7, and more simultaneous chains. Same "bend it,
   don't tilt it" shape Choke Point's `past5` uses — waves 1-6 were confirmed
   fine on device and are left exactly as they were. */
const past7 = (wave) => Math.max(0, wave - 7);
export const HP_PER_WAVE_LATE = 0.24;

/* A third, steeper term from wave 20.
   
   The v31 work fixed a curve that *stopped* at wave 17; this is the next
   complaint along, that what follows still climbs too gently to keep up with a
   battery that is compounding. Upgrades, barrels, mounts and research all
   multiply together, so a linear-ish enemy curve loses ground to them by
   construction — the escalation has to bend a third time to stay level.
   
   Same "bend it, don't tilt it" shape as the wave-7 term, and for the same
   reason: everything before wave 20 was played and reported fine, so it is left
   exactly as it was. */
const past20 = (wave) => Math.max(0, wave - 20);
export const HP_PER_WAVE_LATER = 0.30;

/* Waves 3-7 were the steepest climb in the game: health, length and speed all
   rise at once, while a first run still owns one gun. A shallow dip in the
   middle of that stretch, gone by wave 8, so nothing later moves. */
export const HP_EASE = { 3: 0.95, 4: 0.89, 5: 0.86, 6: 0.89, 7: 0.95 };

const hpRamp = (wave) => 1 + (wave - 1) * HP_PER_WAVE + past7(wave) * HP_PER_WAVE_LATE
  + past20(wave) * HP_PER_WAVE_LATER;

export function hpScale(wave) {
  const ramp = (HP_EASE[wave] ?? 1) * hpRamp(wave);
  /* Past the ceiling health keeps climbing, just far more slowly.
     It used to stop dead at `HP_SCALE_MAX`, which it reached at **wave 17** —
     so every wave from there on was identical while the player kept upgrading,
     and the game got easier the longer you played. That is the reported
     "too easy by wave 30".
     A gentle slope rather than the old one: past this point the escalation is
     meant to come mostly from the *mix* (see `kindForIndex`), because health
     alone past a point is a longer wave rather than a harder one. */
  if (ramp <= HP_SCALE_MAX) return ramp;
  return HP_SCALE_MAX + (ramp - HP_SCALE_MAX) * HP_PER_WAVE_ENDLESS;
}

/* A second and third *column* was the obvious way to escalate once the chain
   cannot get longer, and it was tried and rejected here — worth recording so
   it is not retried on the same reasoning.

   Splitting a wave's craft across two chains is not the neutral rearrangement
   it looks like. Each chain grows its own head, and a head is both the
   toughest kind and body-armored while anything trails it, so two columns of
   39 carry ~21% more health than one of 78 and a good deal more of it is
   parked behind armor. Measured against the balance guard below, that step
   put a *perfectly played, fully maxed* battery into its first breach the
   moment the second column appeared, at every threshold tried between waves
   13 and 16. The board got harder in a jump rather than on a curve.

   `hpScale` is the dial with headroom, exactly as the note on `waveCount`
   says, so the late-game escalation comes from there instead. */

/** Arc-length between consecutive craft in a chain.
 *
 *  Raised from 30 so the craft can be drawn larger *and* still read as
 *  separate objects. At 30 the shell's plates (2.8× the segment radius, ~36px)
 *  were wider than the gap between them, so a chain merged into one
 *  continuous fence and you could not see individual craft at all — which
 *  defeats the whole "column of cubes" idea.
 *
 *  It trades against chain length: the portrait path is ~4374px, so the
 *  72-segment cap spans ~3276px, about 75% of the run. Raising either this or
 *  `waveCount`'s cap much further starts to put the tail on the board before
 *  the head reaches the floor. */
export const SEGMENT_SPACING = 42;

/** `column` overrides who is in the chain and how tough its body is (see
 *  `waveColumn`); without it the wave's ordinary mix is used. */
export function makeChain(count, speed, startS, spacing = SEGMENT_SPACING, wave = 1, column = null) {
  const segs = [];
  const scale = hpScale(wave);
  for (let i = 0; i < count; i++) {
    const k = column ? column.kinds[i] : kindForIndex(i, count, wave);
    const K = KIND[k];
    const mul = column && k !== 'head' ? column.mul : 1;
    // scale maxhp too, or hp bars would read wrong and the hit-stop/shake
    // thresholds (which test maxhp) would stay stuck at wave-1 values
    const hp = Math.max(1, Math.round(K.hp * scale * mul));
    segs.push({ id: nextSegId(), kind: k, hp, maxhp: hp, r: K.r, flash: 0, deflect: 0 });
  }
  return { segs, s: startS, speed, spacing, recoil: 0, split: false };
}

let _segId = 1;
export function nextSegId() { return _segId++; }

/** Push the id counter past `id`. Restoring a saved run brings back segments
 *  carrying ids minted in a previous session, and the counter has restarted at
 *  1 — without this, a freshly spawned segment could reuse a restored id, and
 *  `battery.lastHitAt` is keyed by exactly that, so the new segment would
 *  inherit a stranger's convergence timing. */
export function reserveSegIds(id) {
  if (Number.isFinite(id) && id >= _segId) _segId = Math.floor(id) + 1;
}

/** Segments in a wave. Raised repeatedly (+3/40 → +4/56 → +8/72 → +9/78) as
 *  each pass found the chain still not growing fast enough to feel like
 *  escalating danger.
 *
 *  **The cap is a geometry limit, not a taste one.** At `SEGMENT_SPACING` a
 *  78-craft chain spans 78 × 42 ≈ 3276px of the portrait path's ~4374px —
 *  about 75%. Push either number much higher and the tail is still entering
 *  the board while the head is at the floor, which makes recoil meaningless
 *  and eventually laps the chain onto itself. Raise `hpScale` instead when
 *  more difficulty is wanted; that has no geometric ceiling. */
export const waveCount = (wave) => Math.min(20 + wave * 9, 78);
/** Path length of the board, used as the default reference. */
export const REF_PATH_LEN = buildPath(LAYOUT).pathLen;

/** Seconds an untouched wave takes to cross, regardless of board size.
 *  Speed is derived from path length, so changing the board's geometry does
 *  not change the pace. */
export const TRAVERSAL_S = (wave) => Math.max(18, 40 - wave * 1.9);

export function waveSpeed(wave, pathLength = REF_PATH_LEN) {
  return pathLength / TRAVERSAL_S(wave);
}


/* ---------- who comes, and when ----------

   Every wave is still computed from its number alone: no dice, so wave 30 is
   the same wave 30 for everyone and can be learned.

   **Set pieces**, every ten waves, bend one rule each and ask for a different
   answer. **Line-ups**, from `VARIED_FROM`, change who carries the column's
   health without changing how much there is. That was the hole: from wave 28
   the column was the same 78 craft in the same order for ever, so nothing about
   the next wave could change what a player bought before it.

   A set piece's twin command ships are the one exception to "a wave is one
   column". The note above rejects that as a *general* escalation because a
   second head adds health in a jump; here the jump is the event, and the body's
   health is budgeted for it. */
export const SET_PIECE_EVERY = 10;
export const SET_PIECES = [
  { id: 'wedge', name: 'Armoured wedge', brief: 'Plated hulls lead, plain craft follow.',
    counter: 'Hit hard: Calibre and Velocity.' },
  { id: 'raid', name: 'Fast raid', brief: 'Half as many craft, moving much faster.',
    counter: 'Rate of fire, and cool barrels.' },
  { id: 'twin', name: 'Twin command ships', brief: 'Two command ships, each shielded by its own half.',
    counter: 'Destroy one and only its half goes.' },
  { id: 'blackout', name: 'Blackout', brief: 'You see craft that are close, just hit, or in your beam.',
    counter: 'Sweep the beam to find them.' },
];

export const VARIED_FROM = 29;
export const LINEUPS = [
  { id: 'plated', name: 'Plated column', brief: 'Mostly plated hulls.', counter: 'Heavy rounds.' },
  { id: 'lattice', name: 'Lattice column', brief: 'Mostly lattice hulls.', counter: 'The Railgun hits these hardest.' },
  { id: 'shields', name: 'Shield line', brief: 'Mostly shield bearers.', counter: 'Hit the flank, or fire ion.' },
  { id: 'powder', name: 'Fuel convoy', brief: 'Drones, with a fuel barge every third craft.', counter: 'Each one damages its neighbours when it goes.' },
  { id: 'mixed', name: 'Mixed column', brief: '', counter: '' },
];
const MIXED = LINEUPS[LINEUPS.length - 1];

export const isSetPiece = (wave) => wave > 0 && wave % SET_PIECE_EVERY === 0;

/** What kind of wave this is: `{ id, name, brief, counter }`. */
export function waveTheme(wave) {
  if (isSetPiece(wave)) return SET_PIECES[(wave / SET_PIECE_EVERY - 1) % SET_PIECES.length];
  if (wave < VARIED_FROM) return MIXED;
  // count ordinary waves only, so a set piece never skips a line-up
  const passed = Math.floor((wave - 1) / SET_PIECE_EVERY) - Math.floor((VARIED_FROM - 1) / SET_PIECE_EVERY);
  return LINEUPS[(wave - VARIED_FROM - passed) % LINEUPS.length];
}

/** The next set piece strictly after `wave`. */
export const nextSetPiece = (wave) => (Math.floor(wave / SET_PIECE_EVERY) + 1) * SET_PIECE_EVERY;

const RAID_COUNT = 0.5, RAID_SPEED = 1.3;
const WEDGE_FRONT = 0.28;
const LINEUP_KIND = { plated: 'armored', lattice: 'hardened', shields: 'shielded' };
/** Body health against an ordinary column of the same wave. The raid is short
 *  because its time is. */
const THEME_HEALTH = { wedge: 0.9, raid: 0.45, twin: 0.9, blackout: 0.85 };

/** Everything that decides a wave's column: craft in order, the body's health
 *  multiplier, pace, and where a second command ship starts (0 for none). */
export function waveColumn(wave) {
  const theme = waveTheme(wave);
  const full = waveCount(wave);
  const base = Array.from({ length: full }, (_, i) => kindForIndex(i, full, wave));
  let kinds = base.slice(), speed = 1, second = 0;

  if (theme.id === 'wedge') {
    const front = Math.round(full * WEDGE_FRONT);
    kinds = base.map((k, i) => i === 0 || k === 'splitter' ? k
      : i <= front ? 'armored'
      : k === 'armored' || k === 'hardened' ? 'std' : k);
  } else if (theme.id === 'raid') {
    const n = Math.round(full * RAID_COUNT);
    kinds = Array.from({ length: n }, (_, i) => kindForIndex(i, n, wave));
    speed = RAID_SPEED;
  } else if (theme.id === 'twin') {
    second = Math.floor(full / 2);
    kinds[second] = 'head';
  } else if (theme.id === 'powder') {
    kinds = base.map((k, i) => k === 'head' || k === 'splitter' || k === 'carrier' ? k
      : i % 3 === 0 ? 'volatile' : 'std');
  } else if (LINEUP_KIND[theme.id]) {
    // carriers and splitters keep their places: drops and splits are the
    // game's own rhythm, not part of what a line-up is asking
    kinds = base.map((k, i) => k === 'head' || k === 'splitter' || k === 'carrier' ? k
      : i % 3 ? LINEUP_KIND[theme.id] : 'std');
  }

  const body = (list) => list.reduce((a, k) => a + (k === 'head' ? 0 : KIND[k].hp), 0);
  const mul = theme === MIXED ? 1
    : (THEME_HEALTH[theme.id] ?? 1) * body(base) / body(kinds);
  return { theme, kinds, mul, speed, second };
}

/** What the shop can say about a wave before it comes: its theme, how many of
 *  each craft, and the escort. */
export function scoutWave(wave) {
  const { theme, kinds } = waveColumn(wave);
  const craft = {};
  for (const k of kinds) craft[k] = (craft[k] || 0) + 1;
  return { wave, theme, setPiece: isSetPiece(wave), total: kinds.length, craft, escort: escortCount(wave) };
}

/** Scrap for clearing a set piece, on top of what its craft pay. */
export const setPieceBonus = (wave) => isSetPiece(wave) ? 40 + wave * 4 : 0;

/** All the scrap a wave holds, if every craft in it is destroyed. */
export function waveScrap(wave) {
  return waveColumn(wave).kinds.reduce((a, k) => a + KIND[k].scrap, 0) + setPieceBonus(wave);
}

export function segPos(path, pathLen, ch, i) {
  return atS(path, pathLen, ch.s - i * ch.spacing);
}

/** Direction a segment is travelling, as a unit vector. Sampled from the path
 *  just behind and ahead so it stays correct through corners. */
export function segHeading(path, pathLen, ch, i) {
  const s = ch.s - i * ch.spacing;
  const a = atS(path, pathLen, Math.max(0.01, s - 4));
  const b = atS(path, pathLen, Math.min(pathLen - 0.01, s + 4));
  const dx = b.x - a.x, dy = b.y - a.y;
  const m = Math.hypot(dx, dy) || 1;
  return { x: dx / m, y: dy / m };
}

/** True if an incoming shot glances off a shielded segment's leading face.
 *  `vx,vy` is the shot's velocity; the plate faces the direction of travel. */
export function isDeflected(seg, heading, vx, vy) {
  if (seg.shorted > 0) return false;
  if (!KIND[seg.kind].shield) return false;
  const m = Math.hypot(vx, vy) || 1;
  // shot direction vs the segment's facing: a head-on hit means the shot
  // travels opposite to the heading
  const dot = (-vx / m) * heading.x + (-vy / m) * heading.y;
  return dot > Math.cos(SHIELD_ARC);
}

/* ---------- recoil ---------- */

/** Time bought by cutting at index `headSide` in a chain that has
 *  `remaining` segments left afterward. Cuts nearer the head pay more.
 *
 *  Softened twice now — (0.5 + ratio*2.2) → (0.35 + ratio*1.3) → this. The
 *  recoil is nominally a *reward*: the column is shoved backwards, which buys
 *  time. It kept getting reported as a penalty anyway, and the reason is that
 *  the shove also drags every target out from under an aim that was already
 *  laid on them. Past a certain size it stops reading as "I bought time" and
 *  starts reading as "the game moved my shot". Smaller is better here even
 *  though it is strictly less generous. */
export const BASE_SHOT_R = 3.0;      // Calibre tier 0, the round everyone starts with
export const KNOCK_BASE = 0.3;       // how much of the old shove an unupgraded round gives
export const KNOCK_POW = 3;          // how sharply Calibre buys it back

/** How hard a round of radius `shotR` shoves the column. Splash has no radius
 *  to speak of and takes the baseline.
 *
 *  Knockback is Calibre's, and it is derived from `shotR` rather than added to
 *  the branch as a second tier value — so Calibre stays a one-stat branch and
 *  the invariant the tree is tested against still holds. A fatter round hits
 *  harder because it *is* fatter, which is also the only version of this that
 *  needs no explanation in the shop.
 *
 *  Cubed, because a 1.53x radius over the whole branch is not a satisfying
 *  spread on its own: an unupgraded round now shoves about a third as hard as
 *  every round used to, and a maxed one about 8% harder than the old flat
 *  value. That is the "default is little or no knock-back" the branch needs in
 *  order to have something to sell. */
export function knockScale(shotR) {
  if (!shotR) return KNOCK_BASE;
  return KNOCK_BASE * Math.pow(shotR / BASE_SHOT_R, KNOCK_POW);
}

export function recoilGain(spacing, headSide, remaining, shotR) {
  if (headSide <= 0 || remaining <= 0) return 0;
  return spacing * (0.12 + (headSide / remaining) * 0.5) * knockScale(shotR);
}

/** How fast a chain pays its recoil back, as a multiple of its forward speed.
 *  Lowered alongside `recoilGain`: the distance travelled matters, but so does
 *  the speed of the lurch, and at 2.4x the column snapped backwards fast enough
 *  to look like a glitch rather than a shove. */
export const RECOIL_RATE = 1.3;

/* ---------- overdrive ---------- */

export const OD_TIERS = [
  { name: '—',        rate: 0.30, dmg: 1,   pierce: 0, col: '#3fae8f' },
  { name: 'Warm',     rate: 0.23, dmg: 1,   pierce: 0, col: '#8dbf4a' },
  { name: 'Hot',      rate: 0.17, dmg: 1.5, pierce: 0, col: '#c9a227' },
  { name: 'Critical', rate: 0.12, dmg: 2,   pierce: 1, col: '#e0503c' },
];
export const OD_NEED = [3, 7, 12];

export function tierForStreak(streak) {
  let t = 0;
  for (let i = 0; i < OD_NEED.length; i++) if (streak >= OD_NEED[i]) t = i + 1;
  return t;
}

export const AIM_MIN = -Math.PI + 0.28;
export const AIM_MAX = -0.28;
export const clampAim = (a) => clamp(a, AIM_MIN, AIM_MAX);

/* ---------- touch aiming ---------- */

/** Radians per CSS pixel of horizontal drag at the slow end of the curve.
 *  Raised from 0.0052 after real-device testing: the aim arc is ~2.58 rad, so
 *  the old value needed nearly 500px of drag — more than a phone is wide — to
 *  cross it, and small corrections felt like hard work. At this gain a
 *  comfortable ~100px thumb drag covers about 40% of the arc. */
export const AIM_FINE = 0.0105;
/** Multiplier applied at full speed, so a fast swipe crosses the arc. */
export const AIM_COARSE_MULT = 3.4;
/** Drag speed (px/s) at which the curve reaches full coarse gain. Lower means
 *  acceleration arrives sooner, which reads as a more responsive stick. */
export const AIM_RAMP = 420;

/** Pointer-accel curve: responsive from the first pixel, then accelerating.
 *  A purely quadratic ramp feels dead at low speed because the curve is flat
 *  near zero, so this blends a linear term in. */
export function aimGain(speedPxPerSec) {
  const t = clamp(Math.abs(speedPxPerSec) / AIM_RAMP, 0, 1);
  const shaped = 0.45 * t + 0.55 * t * t;
  return AIM_FINE * (1 + (AIM_COARSE_MULT - 1) * shaped);
}

/* ---------- input-dependent aim: assist and traverse ----------

   Device testing found opposite problems on the two inputs: too hard on a
   phone (level 1 unclearable), too easy with a mouse. That is not one badly
   tuned curve, it is two inputs with different ceilings — a cursor aims
   absolutely and instantly, a thumb aims relatively and always lags. So the
   two are corrected separately, and the shell picks which applies.

   TOUCH gets a wider effective hit radius: forgiveness where the input is
   imprecise, without touching the aim curve the drag already uses.

   MOUSE gets a traverse cap: the battery is a turret, and a turret swings at
   a finite rate. Sweeping the whole arc takes real time instead of being a
   free teleport, which is what made mouse play trivial. Touch is unaffected
   in practice — a thumb drag rarely commands more than this anyway.

   Both are single constants on purpose: these are the two dials to turn after
   a device playtest. */

/** Extra pixels of hit radius granted when aim assist is on (touch). */
export const AIM_ASSIST_R = 9;
/** Fastest the battery can swing, in radians per second. The aim arc is about
 *  2.58 rad, so this crosses it in a bit under half a second. */
export const TRAVERSE_MAX = 5.6;

/** Move `from` toward `to` by at most the traverse rate, and clamp to the arc.
 *  Pure — the shell owns where `to` came from. */
export function slewAim(from, to, dt) {
  const max = TRAVERSE_MAX * dt;
  const d = clamp(to - from, -max, max);
  return clampAim(from + d);
}

/** Convert a drag delta into an angle delta. `dt` guards against a huge
 *  jump when the browser coalesces events after a stall. */
export function aimDelta(dx, dt) {
  const speed = dt > 0 ? dx / dt : 0;
  return dx * aimGain(speed);
}

/** Held-button trim: ramps from fine to coarse the longer it is held, so the
 *  same control does both nudging and sweeping. */
export const TRIM_MIN = 0.55;
export const TRIM_MAX = 2.6;
export const TRIM_RAMP = 0.6;
export function trimRate(heldSeconds) {
  const t = clamp(heldSeconds / TRIM_RAMP, 0, 1);
  return TRIM_MIN + (TRIM_MAX - TRIM_MIN) * t * t;
}

/** A tap shorter than this always yields one shot, so quick taps never
 *  land inside a cooldown and feel dropped. */
export const TAP_MAX = 0.2;

export const HEAT_PER_SHOT = 0.09;
export const HEAT_COOL = 0.22;
export const HEAT_COOL_LOCKED = 0.8;
export const LOCK_TIME = 1.5;

/* ---------- upgrades ---------- */

/** Four branches, five tiers each. Costs escalate steeply enough that a run
 *  affords roughly 60% of the tree, so you commit to a build rather than
 *  maxing everything. */
/* Eight branches, five tiers each, and **each one moves exactly one stat**.

   They used to be four branches carrying two or three stats apiece — Barrel was
   damage *and* round size, Chamber was heat *and* cooling *and* lockout, Optics
   was shot speed *and* marker lead. That made every purchase a bundle: you
   bought three numbers to get the one you wanted, and no card could tell you
   what it was actually selling. Splitting them means more, smaller decisions
   and a card whose title is the whole description.

   The prices divide rather than multiply: the branches a given old branch split
   into sum to what that old branch cost. Barrel's 945 became Damage 518 plus
   Calibre 427; Chamber's 882 became Cooling, Breech and Interlock. So the tree
   is the same investment cut into more, smaller decisions — a first pass simply
   repricing each new branch had inflated the total by 45%, which is a
   difficulty change smuggled in under a UI one.

   `convergence` is new, and is the answer to guns firing at a fixed point while
   the column moves: see `aimPoint`. */
/* There is no Damage branch, and that is the design (v45).
 *
 *  It was the obvious first purchase on every gun, every run, at every tier —
 *  a row that says "more damage" against seven rows that say something
 *  conditional will always win, so the tree's interesting choices were being
 *  made after the boring one had already been paid for. Damage is a *result*
 *  now: it comes out of what the round is made of, which is Calibre (how much
 *  of it there is) and Velocity (how fast it arrives). See `roundDamage`.
 *
 *  The shop shows DPS rather than damage-per-round for the same reason — what
 *  a gun is worth is what it puts downrange over time, and a player comparing
 *  two mounts wants one number that already has the reload in it. */
export const UPGRADES = {
  calibre: {
    name: 'Calibre', stat: 'shotR',
    /* Round size is a real stat — a fatter round forgives a near miss — but its
       top end stays pulled in: the shell draws a filled arc at `r` plus glow at
       `r` and `r/2`, so the bloom is about twice the number, and a maxed round
       used to be a blob big enough to hide what it was about to hit. */
    blurb: 'A bigger round: more damage, and a near miss still connects',
    costs: [19, 41, 73, 117, 177],
    tiers: [{ shotR: 3.0 }, { shotR: 3.2 }, { shotR: 3.5 }, { shotR: 3.8 }, { shotR: 4.2 }, { shotR: 4.6 }],
  },
  velocity: {
    name: 'Velocity', stat: 'shotSpeed',
    blurb: 'Faster rounds, and a faster round hits harder',
    costs: [25, 54, 95, 153, 232],
    tiers: [{ shotSpeed: 520 }, { shotSpeed: 585 }, { shotSpeed: 650 },
            { shotSpeed: 720 }, { shotSpeed: 800 }, { shotSpeed: 890 }],
  },
  cooling: {
    name: 'Cooling', stat: 'cool',
    blurb: 'Heat bleeds off faster',
    costs: [13, 29, 51, 82, 124],
    tiers: [{ cool: 1.0 }, { cool: 1.18 }, { cool: 1.38 }, { cool: 1.6 }, { cool: 1.82 }, { cool: 2.05 }],
  },
  breech: {
    name: 'Breech', stat: 'heatPerShot',
    blurb: 'Less heat per shot',
    costs: [13, 29, 51, 82, 124],
    tiers: [{ heatPerShot: 1.0 }, { heatPerShot: 0.9 }, { heatPerShot: 0.81 },
            { heatPerShot: 0.72 }, { heatPerShot: 0.64 }, { heatPerShot: 0.56 }],
  },
  interlock: {
    name: 'Interlock', stat: 'lock',
    blurb: 'Shorter overheat lockout',
    costs: [13, 27, 48, 77, 117],
    tiers: [{ lock: 1.0 }, { lock: 0.92 }, { lock: 0.84 }, { lock: 0.76 }, { lock: 0.68 }, { lock: 0.6 }],
  },
  /* Optics used to buy `predict` — how many seconds ahead the shell's aim
     marker led its target — and nothing else. No simulation code read it. It
     was the only branch in the tree that bought no combat effect at all, at
     prices comparable to Calibre, which is exactly why it drew the question
     "what does Optics do?". The marker lead is now free to everyone at a fixed
     `AIM_LEAD`, and the branch buys effective range instead: rounds lose
     damage past a point, and Optics pushes that point outward until, maxed, it
     is past the far edge of the board and the falloff is gone entirely.

     Fire control is the one thing on a gun that plausibly governs how well it
     shoots at distance, so the branch keeps its name and its identity — and it
     is the only branch that answers "the column is still far away". */
  optics: {
    name: 'Optics', stat: 'reach',
    blurb: 'Rounds keep their punch further out',
    costs: [19, 41, 72, 116, 175],
    tiers: [{ reach: 1.0 }, { reach: 1.18 }, { reach: 1.36 },
            { reach: 1.54 }, { reach: 1.70 }, { reach: 1.85 }],
  },
  munitions: {
    name: 'Munitions', stat: 'pierce',
    blurb: 'Rounds go through more craft, and hit the first one harder',
    costs: [47, 102, 181, 291, 440],
    tiers: [{ pierce: 0, bounces: 2 }, { pierce: 0, bounces: 3 }, { pierce: 1, bounces: 3 },
            { pierce: 1, bounces: 4 }, { pierce: 2, bounces: 5 }, { pierce: 2, bounces: 6 }],
  },
};

export const BRANCHES = Object.keys(UPGRADES);
export const MAX_TIER = 5;

/* Damage per round, derived from the round itself rather than bought.
 *
 *  Mass times speed, near enough: a round's damage is how big it is (Calibre)
 *  against how fast it arrives (Velocity), each relative to the opening tier.
 *  The exponents are chosen so a fully-upgraded gun lands within a few percent
 *  of the ×3.1 the old Damage branch topped out at — this is a change to *what
 *  you buy*, deliberately not a change to how hard a maxed gun hits.
 *
 *  Both inputs stay worth buying on their own terms (a fat round forgives a
 *  near miss, a fast one reaches the column sooner), so neither collapses into
 *  being "the damage branch under another name". */
export const DMG_CAL_EXP = 1.2;
export const DMG_VEL_EXP = 1.2;
/* `BASE_SHOT_R` is already declared above, next to the knockback curve that
   also measures against it — one opening round, read by both. */
const BASE_SHOT_SPEED = UPGRADES.velocity.tiers[0].shotSpeed;

export function roundDamage(shotR, shotSpeed) {
  return Math.pow(shotR / BASE_SHOT_R, DMG_CAL_EXP)
       * Math.pow(shotSpeed / BASE_SHOT_SPEED, DMG_VEL_EXP);
}

/* Which wave each branch first appears in the shop.

   Nine branches is not too many; nine *at once, on the first shop screen* is.
   A new player used to meet the whole tree two minutes in, at 1 mount and 0
   scrap, and the three cheapest rows (Cooling, Breech, Interlock at 13 each)
   all moved the same heat gauge — so the most tempting first purchase was also
   the one whose effect was least visible, which teaches that the shop does
   nothing. The tree is unchanged; only the order it is met in is.

   **Gated on experience, not on the current wave.** `experience(w)` is the
   best wave ever reached, so this is a first-play-through ramp like
   shared/unlocks.js — a veteran restarting has the whole tree in the first
   shop, and does not re-earn it every run. Waves 1/3/5/7/9/11 are reachable
   inside a couple of runs even on a bad one.

   Order is roughly "how much does this ask you to already understand": damage
   and round size are visible immediately, heat once you have held the trigger
   down, and Convergence — which engages by range and rewards reading the
   column — is last. */
/* Still three at the opening, which is the point of the ramp — but with Damage
   gone the opening three are Calibre, Velocity and Cooling. Two of the three
   raise damage (see `roundDamage`), so a first-time player still has an obvious
   "make the gun hurt more" purchase; it is simply one that also buys something
   else, which is the whole reason the Damage branch was removed. Velocity moves
   from wave 5 to the opening for exactly that reason, and everything below it
   shifts up two waves to keep the ramp evenly spaced. */
export const BRANCH_UNLOCK = {
  calibre: 1, velocity: 1, cooling: 1,
  breech: 3, interlock: 3,
  optics: 5,
  munitions: 7,
};

/** Best wave ever reached, which is what the branch ramp is measured against.
 *  Falls back to the run in progress, so a world built without research (every
 *  engine test that does not opt in) behaves as it always did. */
export function experience(w) {
  return Math.max(w.wave || 1, w.research?.best ?? 1);
}

/* ---------- the research ramp ----------

   Research is the progression that outlives a run, and until v44 all of it was
   open from the first shop: a player who banked points could research the ion
   cannon before meeting anything that needed one, and a new player was shown a
   screen of eight branch-depth cards and five guns before wave 2.

   It is a ladder now, measured in the same currency as the branch ramp —
   `experience(w)`, the best wave *ever* reached, carried in `research.best`.
   Field stores at wave 5, small and cheap, so a short first run has something
   to buy; then **a gun every ten waves from 10**, and the boosts on the fives
   between them. Until v70 the boosts had half the tens and the last gun was at
   wave 70, so a player could hold points for thirty waves with nothing new to
   spend them on. A gun changes what a run can do and is what a player looks
   forward to; a boost only changes by how much.

   The gate is on the best wave, not the current one, so a veteran starting a
   new run has everything they have earned in the first shop and never re-earns
   it. `RESEARCH_UNLOCK` keys are gun types plus the other categories
   (`stores`, `converge`, `depth`). */
export const RESEARCH_UNLOCK = {
  stores: 5,
  auto: 10,
  standard: 15,
  rail: 20,
  converge: 25,
  mortar: 30,
  depth: 35,
  ion: 40,
};

/** The wave the whole research screen opens on — the earliest rung. */
export const RESEARCH_WAVE = Math.min(...Object.values(RESEARCH_UNLOCK));

/** Is any research available at all yet? */
export function researchOpen(w) {
  return experience(w) >= RESEARCH_WAVE;
}

/** Is this research category open? Unknown keys are open, so a category added
 *  and not put in the table is visible rather than silently unreachable. */
export function researchUnlocked(w, key) {
  return experience(w) >= (RESEARCH_UNLOCK[key] ?? 0);
}

/** The next category to open and the wave it opens on, or null once every rung
 *  has been climbed. What the shop tells a player they are working toward. */
export function nextResearchUnlock(w) {
  const at = experience(w);
  let best = null;
  for (const [key, wave] of Object.entries(RESEARCH_UNLOCK)) {
    if (wave <= at) continue;
    if (!best || wave < best.wave) best = { key, wave };
  }
  return best;
}

/** Is this branch open to be bought at all yet? */
export function branchUnlocked(w, branch) {
  return experience(w) >= (BRANCH_UNLOCK[branch] ?? 1);
}

/** The branches this world can currently buy, in table order. */
export function openBranches(w) {
  return BRANCHES.filter(b => branchUnlocked(w, b));
}

/** Branches that open exactly on arriving at `wave`, for the shop to announce.
 *  Empty for a player already past that point — a veteran is told nothing. */
export function branchesOpenedAt(w, wave) {
  if ((w.research?.best ?? 1) >= wave) return [];
  return BRANCHES.filter(b => BRANCH_UNLOCK[b] === wave);
}

export function newUpgrades() {
  const u = {};
  for (const b of BRANCHES) u[b] = 0;
  return u;
}

/* Upgrades are **per emplacement**, not battery-wide.

   They used to be one shared set, which meant a second mount arrived already
   carrying every tier the first had bought — so more mounts was strictly more
   gun, and the only question was how fast you could afford them. Now each
   emplacement owns its tiers and starts from nothing, so a fifth mount competes
   directly against deepening the four you have. That is the intended balance
   and the reason the prices were left alone: the bill for a fully-kitted
   five-mount battery is five times the tree, and it should be.

   The trade this creates is the point — a wide battery of shallow guns covers
   the board, a narrow one of deep guns punches through armor, and no run
   affords both. */

/** Cost of the next tier in a branch for one gun, or null if it cannot be
 *  bought — either the branch is maxed, or the next tier is past what research
 *  has opened up.
 *
 *  `cap` is optional so the many callers that only care about the price still
 *  work; anything enforcing the research gate passes `tierCap(w, branch)`.
 *  Returning null for a locked tier means the shop's existing "maxed" path
 *  renders it with no new state to thread through. */
export function upgradeCost(upgrades, branch, cap = MAX_TIER) {
  const t = upgrades[branch];
  if (t >= Math.min(MAX_TIER, cap)) return null;
  return UPGRADES[branch].costs[t];
}

export function gunAt(w, mountIndex) {
  return w.battery.guns[mountIndex] || null;
}

export function canAfford(w, mountIndex, branch) {
  const g = gunAt(w, mountIndex);
  if (!g) return false;
  if (!branchUnlocked(w, branch)) return false;
  const c = upgradeCost(g.upgrades, branch, tierCap(w, branch));
  return c !== null && w.scrap >= c;
}

/** Buy one tier for one emplacement. Returns true if it went through. */
export function buyUpgrade(w, mountIndex, branch) {
  if (!BRANCHES.includes(branch)) return false;
  if (!branchUnlocked(w, branch)) return false;
  const g = gunAt(w, mountIndex);
  if (!g) return false;
  const cost = upgradeCost(g.upgrades, branch, tierCap(w, branch));
  if (cost === null || w.scrap < cost) return false;
  w.scrap -= cost;
  g.upgrades[branch]++;
  return true;
}

/** Resolved stats for one gun's tiers. Read this rather than the tables.
 *  Every caller has to say *which* gun — there is no battery-wide answer any
 *  more, and a default would quietly hand back the wrong numbers. */
export function stats(w, gun) {
  const u = (gun && gun.upgrades) || newUpgrades();
  const out = {};
  /* Folded over BRANCHES rather than listed by hand. With four branches a list
     was fine; with nine, a branch added and not spread here would resolve to
     `undefined` at every call site and be very hard to trace back. */
  for (const b of BRANCHES) {
    const tiers = UPGRADES[b].tiers;
    Object.assign(out, tiers[Math.min(u[b] || 0, tiers.length - 1)]);
  }
  /* `dmg` is the one stat no branch sets — it falls out of the two that do.
     Injected here rather than at the call sites so everything that reads a
     gun's damage (shots, previews, the stat block) reads the same number. */
  out.dmg = roundDamage(out.shotR, out.shotSpeed);
  return out;
}

/** Scrap to max every branch on **one** emplacement. */
export function fullTreeCost() {
  return BRANCHES.reduce((sum, b) => sum + UPGRADES[b].costs.reduce((a, c) => a + c, 0), 0);
}

/** Scrap to max every branch on every mount a battery could ever have, plus
 *  the mounts themselves. The number a run must not be able to reach. */
export function fullBatteryCost() {
  return fullTreeCost() * MAX_MOUNTS + MOUNT_COST.reduce((a, c) => a + c, 0);
}

/* ---------- world ---------- */


export function createWorld(opts = {}) {
  const L = { ...LAYOUT, ...(opts.layout || {}) };
  const { path, pathLen } = buildPath(L);
  const w = {
    L, path, pathLen,
    chains: [], shots: [], bits: [], floaters: [],
    swarm: [],                      // the escort, from SWARM_WAVE on
    wave: 1, score: 0, scrap: 0,
    startWave: 1,                   // where this run began (see `deployWaves`)
    /* What this run may fit. Derived from `research.guns` below rather than
       owned: research is permanent, this is the run's view of it. */
    gunUnlocks: { auto: false, rail: false, mortar: false, ion: false },
    /* Permanent progression. Lives on the world so the engine stays the only
       thing that resolves what is buyable, but the *shell* loads and saves it —
       the engine touches no storage, same rule as every other engine here. */
    research: sanitizeResearch(opts.research),
    researchPaid: false,
    pickups: [], effects: {}, shieldCharges: 0, dropSeed: 987654321,
    /* Whether carriers drop power-ups at all. Off by default: the owner
       wanted to see how the game plays without them, and that is a question
       about the *base* game, so the base game is the thing without them.
       Kept as a switch rather than deleting the machinery — the whole
       pickup/effect system is intact behind it, and the shell exposes it in
       the settings menu so it can be A/B'd on a phone without a redeploy. */
    drops: opts.drops ?? true,
    shake: 0, hitStop: 0, hitStopCool: 0,
    // extra hit radius, set by the shell from the input device (see
    // AIM_ASSIST_R). Zero for mouse and keyboard, which aim precisely.
    assistR: opts.assist ? AIM_ASSIST_R : 0,
    shopOpen: false,
    running: false, over: false,
    waveClear: false, clearTimer: 0,
    breaches: 0,
    fx: opts.fx || { burst() {}, push() {}, shot() {} },
    battery: makeBattery(L, 1),
  };
  // `cannon` remains as an alias to the battery for shared aim/streak/od, so
  // existing call sites keep working; per-gun state lives in battery.guns
  w.cannon = w.battery;
  w.cannon.x = L.W / 2;
  syncGunUnlocks(w);
  return w;
}

/** Push permanent research down into the run's `gunUnlocks`. Called anywhere a
 *  run starts or restarts, so a researched gun is fittable from wave 1 without
 *  every call site having to know research exists. */
export function syncGunUnlocks(w) {
  for (const t of Object.keys(w.gunUnlocks)) {
    if (w.research?.guns?.[t]) w.gunUnlocks[t] = true;
  }
  return w;
}

/* ---------- the swarm shield ----------

   From wave 50 the column arrives with an escort: a cloud of small squares
   flying figure-eights over the top of it. They are not part of the chain and
   they cannot breach — a mote never touches the floor line and killing every
   one of them does not clear a wave. What they do is *be in the way*: a round
   that meets one is spent on it, so the column behind is shielded by however
   much traffic the escort can put between you and it.

   Two dials, and they move one after the other rather than together. Density
   climbs from `SWARM_WAVE` to `SWARM_FULL` — the escort thickens, which is a
   problem of *volume of fire* and is answered by barrels, rate and splash.
   Only once it is at full density do the motes start gaining health, which is
   a problem of *damage per round* and is answered by a different half of the
   shop. Escalating both at once would have made the two upgrades' answers
   indistinguishable, and wave 50 is far too late in a run to start blurring
   what an upgrade is for.

   The motion is a lemniscate — sin(t) across the lane against sin(2t) along
   it — anchored to a point that trails the leading column by a fixed arc
   length. So a mote weaves across the lane while riding forward with the wave,
   which is what makes the escort readable as *escort* rather than as loose
   debris, and what makes a gap through it a thing you can time rather than
   only hope for. */

/** The first wave with an escort. Was 50 at v43 and moved to 30 at v44: at 50
 *  most runs ended before ever meeting one, so the whole mechanic was
 *  theoretical for all but the deepest players. */
export const SWARM_WAVE = 30;
/** The wave at which the escort is as dense as it will get — from here on it
 *  is the motes' health that grows instead. Thirty waves after the escort
 *  first appears, which is the ramp length the pacing was written against;
 *  moving the start moves this with it rather than compressing the ramp. */
export const SWARM_FULL = SWARM_WAVE + 30;
/* Quadrupled at v45 — it was 6 rising to 26, which on a board already carrying
   forty craft read as a handful of stray specks rather than as an escort. Four
   times as many is what makes it a *cloud* you have to shoot a hole in, which
   is the thing it was always meant to be. The per-wave increase quadruples with
   it, since the ramp is derived from these two numbers rather than stated
   separately. */
export const SWARM_MIN = 24;
export const SWARM_MAX = 104;
/** Health, in the same damage units a segment's is. Two rounds at the opening
 *  gun, which is chaff — the threat is the count, until the count stops. */
export const SWARM_HP_BASE = 2;
/** Waves per extra point of mote health, once density has topped out. */
export const SWARM_HP_EVERY = 5;
export const SWARM_R = 5;             // much smaller than any segment (13-15)
export const SWARM_SPAN = 52;         // half-width of the eight, across the lane
export const SWARM_LEN = 34;          // half-length of it, along the lane
export const SWARM_RATE = 1.6;        // radians per second around the figure
/* Tightened from 24 at v45, when the count quadrupled. Density is the point of
   an escort — spread over the old lag, 104 motes would have been a 2500px
   queue trailing most of the column rather than a cloud you have to shoot a
   hole in. At 14 a full escort covers the leading ~1400px of a 3276px column,
   about two motes per segment gap. */
export const SWARM_LAG = 14;          // arc length between one mote's anchor and the next
export const SWARM_SCORE = 15;

/** How many motes escort wave `n`. Zero before `SWARM_WAVE`. */
export function swarmCount(wave) {
  if (wave < SWARM_WAVE) return 0;
  const t = Math.min(1, (wave - SWARM_WAVE) / (SWARM_FULL - SWARM_WAVE));
  return Math.round(SWARM_MIN + (SWARM_MAX - SWARM_MIN) * t);
}

/** What one mote is worth in health on wave `n` — flat until the escort is at
 *  full density, climbing after. */
export function swarmHp(wave) {
  if (wave < SWARM_WAVE) return 0;
  if (wave <= SWARM_FULL) return SWARM_HP_BASE;
  return SWARM_HP_BASE + Math.floor((wave - SWARM_FULL) / SWARM_HP_EVERY);
}

/* The golden angle, so successive motes are spread around the figure instead
   of marching in step. Nothing random is involved — wave N's escort flies the
   same pattern every run, which is what makes it something to learn. */
const SWARM_PHASE_STEP = Math.PI * (3 - Math.sqrt(5));

/** The escort a wave really flies: none on a raid, which outruns it. */
export const escortCount = (wave) => waveTheme(wave).id === 'raid' ? 0 : swarmCount(wave);

export function makeSwarm(wave) {
  const n = escortCount(wave);
  const hp = swarmHp(wave);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push({
      lag: i * SWARM_LAG, phase: (i * SWARM_PHASE_STEP) % (Math.PI * 2),
      t: 0, hp, maxhp: hp, s: 0, x: 0, y: 0, off: true, flash: 0,
    });
  }
  return out;
}

/** Where a mote is right now: its anchor on the path, plus the figure-eight
 *  offset resolved in the lane's own frame (across it, then along it). */
export function swarmPos(w, m) {
  const s = m.s;
  if (s <= 0 || s >= w.pathLen) {
    const e = atS(w.path, w.pathLen, s);
    return { x: e.x, y: e.y, off: true };
  }
  const base = atS(w.path, w.pathLen, s);
  const a = atS(w.path, w.pathLen, Math.max(0.01, s - 4));
  const b = atS(w.path, w.pathLen, Math.min(w.pathLen - 0.01, s + 4));
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const hx = dx / len, hy = dy / len;         // along the lane
  const nx = -hy, ny = hx;                    // across it
  const th = m.phase + m.t * SWARM_RATE;
  const across = Math.sin(th) * SWARM_SPAN;
  const along = Math.sin(2 * th) * SWARM_LEN; // twice the frequency: a figure eight
  return { x: base.x + nx * across + hx * along, y: base.y + ny * across + hy * along, off: false };
}

/** Advance the escort. Anchored to the *leading* column, so it stays over the
 *  head of the wave however the chain behind it is cut about — and so it can
 *  never be left hovering over an empty board: with no column left there is
 *  nothing to shield, and the escort goes with it. */
export function stepSwarm(w, dt) {
  if (!w.swarm.length) return;
  if (!w.chains.length) { w.swarm.length = 0; return; }
  let lead = -Infinity;
  for (const ch of w.chains) if (ch.s > lead) lead = ch.s;
  for (const m of w.swarm) {
    m.t += dt;
    if (m.flash > 0) m.flash = Math.max(0, m.flash - dt);
    m.s = lead - m.lag;
    const p = swarmPos(w, m);
    m.x = p.x; m.y = p.y; m.off = p.off;
  }
}

/** Take `dmg` off a mote, and clear it if that finishes it. Scored, and it
 *  keeps the streak alive (see `registerHit` at the call site) — shooting the
 *  escort is doing the work, not missing. Deliberately worth **no scrap**: the
 *  escort must not become a late-wave income stream, or the answer to it would
 *  be to farm it rather than to get through it. */
function damageSwarm(w, idx, dmg) {
  const m = w.swarm[idx];
  m.hp -= dmg;
  m.flash = 0.12;
  if (m.hp <= 0) {
    w.score += SWARM_SCORE;
    w.fx.burst(m.x, m.y, SWARM_COL, 5);
    w.swarm.splice(idx, 1);
    return true;
  }
  return false;
}

/** One colour for the whole escort, and not one a segment kind uses: on a board
 *  this busy the escort has to be tellable from the column at a glance. */
export const SWARM_COL = '#d8d0ff';

export function spawnWave(w) {
  // One column, bar a set piece's twin command ships (see `waveColumn`).
  // Splitters still make more of them mid-wave.
  const col = waveColumn(w.wave);
  const speed = waveSpeed(w.wave, w.pathLen) * col.speed;
  const chain = (from, to) => makeChain(to - from, speed, -30 - from * SEGMENT_SPACING,
    SEGMENT_SPACING, w.wave, { kinds: col.kinds.slice(from, to), mul: col.mul });
  const n = col.kinds.length;
  w.chains = col.second ? [chain(0, col.second), chain(col.second, n)] : [chain(0, n)];
  w.shots = []; w.bits = []; w.floaters = [];
  w.pickups = [];
  w.swarm = makeSwarm(w.wave);
  w.waveClear = false;
}

/* ---------- saving a run in progress ---------- */

/** A JSON-safe picture of a run. `L`, `path`, `pathLen` and `fx` are injected
 *  or derived and so are rebuilt on the way back in; `assistR` is deliberately
 *  left out because it describes the *device* (touch vs mouse), not the run —
 *  restoring a phone save on a desktop must not carry the touch aim assist over.
 *  `drops` is excluded for the same reason: it is a setting the player chose,
 *  so a resumed run should honor the setting that is live now, not the one
 *  that happened to be set when the save was written.
 *
 *  `bits` and `floaters` are dropped too: they are decorative particles with a
 *  lifetime measured in tenths of a second, and nobody resumes a game to find
 *  their sparks intact. */
export function snapshot(w) {
  const b = w.battery;
  return {
    wave: w.wave, score: w.score, scrap: w.scrap,
    breaches: w.breaches, startWave: w.startWave,
    over: w.over, waveClear: w.waveClear, clearTimer: w.clearTimer,
    shopOpen: w.shopOpen,
    /* `gunUnlocks` is deliberately NOT stored. It stopped being run state in
       v28: it is a projection of permanent research, which the shell reads from
       storage. Storing it would let a save carry a gun the current research has
       not bought — and, worse, would pin a resumed run to whatever was learned
       at save time even after more has been researched since. */
    effects: { ...w.effects },
    shieldCharges: w.shieldCharges,
    dropSeed: w.dropSeed,
    /* The escort is stored: it is a live part of the wave, and coming back to
       a wave 90 board with a fresh full-health cloud in front of it would be a
       gift rather than a resume. */
    swarm: w.swarm.map(m => ({ lag: m.lag, phase: m.phase, t: m.t, hp: m.hp, maxhp: m.maxhp })),
    chains: w.chains.map(ch => ({
      s: ch.s, speed: ch.speed, spacing: ch.spacing, recoil: ch.recoil, split: ch.split,
      segs: ch.segs.map(s => ({ id: s.id, kind: s.kind, hp: s.hp, maxhp: s.maxhp, r: s.r })),
    })),
    pickups: w.pickups.map(p => ({ ...p })),
    battery: {
      ang: b.ang, streak: b.streak, od: b.od, clock: b.clock,
      lastHitAt: { ...b.lastHitAt },
      // upgrades ride with the gun now, not the world — a mount is defined by
      // what has been sunk into it, so restoring the two separately would let
      // them drift apart
      guns: b.guns.map(g => ({
        x: g.x, type: g.type, heat: g.heat, cool: g.cool, locked: g.locked,
        barrels: barrelsOf(g), kit: g.kit,
        upgrades: { ...g.upgrades },
      })),
    },
  };
}

/** Restore a snapshot onto an existing world, in place. Returns false and
 *  changes nothing if the snapshot is unusable, so a corrupt save degrades to
 *  "start a new run" rather than to a broken one. */
export function hydrate(w, snap) {
  if (!snap || typeof snap !== 'object') return false;
  if (!Array.isArray(snap.chains) || !snap.battery || !Array.isArray(snap.battery.guns)) return false;
  if (typeof snap.wave !== 'number') return false;
  // a kind or gun type this build no longer has would break every lookup
  if (snap.chains.some(ch => !Array.isArray(ch.segs) || ch.segs.some(s => !KIND[s.kind]))) return false;
  if (snap.battery.guns.some(g => !GUN_TYPES[g.type])) return false;
  if (snap.chains.length > MAX_CHAINS) return false;

  w.wave = snap.wave; w.score = snap.score ?? 0; w.scrap = snap.scrap ?? 0;
  w.breaches = snap.breaches ?? 0;
  w.startWave = snap.startWave ?? 1;
  w.over = !!snap.over;
  w.waveClear = !!snap.waveClear; w.clearTimer = snap.clearTimer ?? 0;
  w.shopOpen = !!snap.shopOpen;
  // re-derived from research below, not read from the save — see `snapshot`
  w.gunUnlocks = { auto: false, rail: false, mortar: false, ion: false };
  w.effects = { ...(snap.effects || {}) };
  w.shieldCharges = snap.shieldCharges ?? 0;
  w.dropSeed = snap.dropSeed ?? 987654321;

  w.chains = snap.chains.map(ch => ({
    s: ch.s, speed: ch.speed, spacing: ch.spacing ?? SEGMENT_SPACING,
    recoil: ch.recoil ?? 0, split: !!ch.split,
    segs: ch.segs.map(s => ({ ...s, flash: 0, deflect: 0 })),
  }));
  // ids came from a previous session where the counter has since restarted
  for (const ch of w.chains) for (const s of ch.segs) reserveSegIds(s.id);

  /* A save from before the escort existed simply has none — and rebuilding it
     from the wave number would drop a full-strength cloud onto a wave already
     half fought. An older save resumes without one; the next wave brings it. */
  w.swarm = (snap.swarm || []).map(m => ({
    lag: m.lag ?? 0, phase: m.phase ?? 0, t: m.t ?? 0,
    hp: m.hp ?? SWARM_HP_BASE, maxhp: m.maxhp ?? m.hp ?? SWARM_HP_BASE,
    s: 0, x: 0, y: 0, off: true, flash: 0,
  }));
  w.pickups = (snap.pickups || []).map(p => ({ ...p }));
  // in-flight shots and decorative particles do not survive; they mean nothing
  // once the run has been away, and shots would resume mid-trajectory
  w.shots = []; w.bits = []; w.floaters = [];
  w.shake = 0; w.hitStop = 0; w.hitStopCool = 0;

  const sb = snap.battery;
  const b = makeBattery(w.L, 1);
  b.ang = clampAim(sb.ang ?? b.ang);
  b.streak = sb.streak ?? 0;
  b.od = sb.od ?? 0;
  b.clock = sb.clock ?? 0;
  b.lastHitAt = { ...(sb.lastHitAt || {}) };
  // mounts are positioned from the *current* layout, not the saved one, so a
  // run saved in one orientation restores correctly in another
  b.guns = sb.guns.slice(0, MAX_MOUNTS).map((g, i) => ({
    kit: Object.hasOwn(KITS[g.type], g.kit ?? '') ? g.kit : undefined,
    x: 0, type: g.type, heat: g.heat ?? 0, cool: g.cool ?? 0, locked: g.locked ?? 0,
    /* Per-gun tiers, falling back to the pre-v27 battery-wide set. A run saved
       on the old build had one shared tree, and the fair reading of it is that
       every mount had those tiers — dropping them instead would silently strip
       a resumed player of everything they had bought. */
    upgrades: { ...newUpgrades(), ...(snap.upgrades || {}), ...(g.upgrades || {}) },
    /* Same fallback for barrels, which were battery-wide until v28: a run saved
       on the old build stored one top-level count, and the fair reading is that
       every mount had it — that is exactly what the old build did. Reading only
       the per-gun field would resume a three-barrel battery as a one-barrel
       one, silently deleting the most expensive thing the player had bought. */
    barrels: clamp(Math.floor(g.barrels ?? snap.barrels ?? 1), 1, MAX_BARRELS),
  }));
  // positions come from the count, so they are assigned once the guns are all in
  spreadMounts(b, w.L.W);
  w.battery = b;
  w.cannon = b;              // the alias every call site uses
  w.cannon.x = w.L.W / 2;
  /* Research is *not* in the snapshot — it is not run state, and the shell
     reads the current one from storage. But a resumed run still has to be able
     to fit what has been researched since, so the unlocks are re-derived. */
  syncGunUnlocks(w);
  return true;
}

/* ---------- deploying forward ----------

   A veteran's first ten waves are a formality. A run may start at any set piece
   already beaten, with the scrap those waves pay, and it opens in the shop so
   there is a battery to build before anything arrives. Less scrap was tried in
   simulation and made a start at 10 much worse than playing there. What it
   costs is the score and the research those waves would have earned.

   Research is paid only for waves actually played (`researchEarned`), or
   starting at 30 and losing at once would be the best-paid thing in the game. */
/** Waves this player may start at, always including 1. */
export function deployWaves(w) {
  const best = w.research?.best ?? 1;
  const out = [1];
  for (let n = SET_PIECE_EVERY; n < best; n += SET_PIECE_EVERY) out.push(n);
  return out;
}

/** Scrap in hand on starting at `from`. */
export function startScrap(w, from = 1) {
  let sum = 0;
  for (let n = 1; n < from; n++) sum += waveScrap(n);
  return sum + storesLevel(w) * STORES_SCRAP;
}

/** Start again, at wave 1 or at any wave `deployWaves` offers. */
export function resetRun(w, from = 1) {
  if (!deployWaves(w).includes(from)) from = 1;
  w.wave = 1; w.score = 0; w.scrap = startScrap(w, from);
  w.startWave = from;
  w.over = false; w.breaches = 0;
  // upgrades live on the guns, and makeBattery below builds fresh ones
  w.pickups = []; w.effects = {}; w.shieldCharges = 0; w.dropSeed = 987654321;
  w.shake = 0; w.hitStop = 0; w.hitStopCool = 0;
  w.shopOpen = false;
  w.gunUnlocks = { auto: false, rail: false, mortar: false, ion: false };
  // research deliberately survives: it is the thing that carries between runs.
  // Its unlocks come straight back, so a researched gun is fittable from wave 1.
  w.researchPaid = false;
  syncGunUnlocks(w);
  w.battery = makeBattery(w.L, 1);
  w.cannon = w.battery;
  w.cannon.x = w.L.W / 2;
  spawnWave(w);
  if (from > 1) {
    // as if the wave before had just been cleared: `nextWave` brings on `from`
    w.wave = from - 1;
    w.chains = []; w.swarm = [];
    w.shopOpen = true;
  }
}

/** Add a mount if there is room and scrap. New mounts start as standard guns. */
export function buyMount(w) {
  const n = w.battery.guns.length;
  if (n >= MAX_MOUNTS) return false;
  const cost = MOUNT_COST[n];
  if (w.scrap < cost) return false;
  w.scrap -= cost;
  w.battery.guns.push(makeGun(0, 'standard'));
  // every mount's position depends on how many there are, so the whole line
  // re-spaces rather than the new gun simply appearing at a free slot
  spreadMounts(w.battery, w.L.W);
  return true;
}

export function mountCost(w) {
  const n = w.battery.guns.length;
  return n >= MAX_MOUNTS ? null : MOUNT_COST[n];
}

/** A top-tier upgrade: a mount fires this many barrels per volley instead of
 *  one, all sharing that mount's own heat and cooldown.
 *
 *  **Per emplacement**, reversing the 2026-08-02 call that made it
 *  battery-wide. The reasoning then was that one dial matched how mount *count*
 *  works and avoided introducing the repo's first per-gun-instance upgrade —
 *  and v27 then moved the entire four-branch tree onto the gun, which made
 *  per-gun-instance upgrades the norm and left the barrel count the one thing
 *  that was not. Reversing it is what makes the shop consistent: everything on
 *  a mount's tab now belongs to that mount.
 *
 *  Nothing about the balancing had to change: heat is already per-gun and
 *  already scales with barrel count, so three barrels still costs three times
 *  the heat of one. */
export const MAX_BARRELS = 3;
/** Cost of a mount's 2nd and 3rd barrel.
 *
 *  Cut from [260, 460]: that was priced as a single battery-wide purchase, and
 *  the same numbers bought five times over would have been a bill no run could
 *  reach. At these, kitting all five mounts out costs roughly double what the
 *  one battery-wide purchase used to — expensive, but a real ambition. */
export const BARREL_COST = [140, 250];

/** Barrels on a mount, tolerating a gun from before they were per-mount. */
export const barrelsOf = (gun) => clamp(Math.floor(gun?.barrels ?? 1), 1, MAX_BARRELS);

export function barrelCost(w, mountIndex) {
  const g = gunAt(w, mountIndex);
  if (!g) return null;
  const n = barrelsOf(g);
  return n >= MAX_BARRELS ? null : BARREL_COST[n - 1];
}

export function buyBarrel(w, mountIndex) {
  const g = gunAt(w, mountIndex);
  const cost = barrelCost(w, mountIndex);
  if (!g || cost === null || w.scrap < cost) return false;
  w.scrap -= cost;
  g.barrels = barrelsOf(g) + 1;
  return true;
}

/* ---------- research: the progression that outlives a run ----------

   Two currencies, kept strictly apart.

   **Scrap** is the run's economy: earned from kills, spent on tiers, barrels,
   mounts and retrofits, and gone when the run ends. **Research points** are
   what a whole run was worth, awarded once at the end of it and never lost.

   They are separate on purpose. Gun types used to be unlocked with scrap, which
   meant researching the railgun, dying, and researching it again from scratch —
   the same discovery bought over and over, out of the same pocket that was
   supposed to be buying guns. Now knowing how to build a railgun is permanent
   and *fitting* one still costs scrap every run, so the in-run decision survives
   while the busywork does not.

   The engine holds research on the world and touches no storage, exactly as
   Choke Point's armory does; the shell loads and saves it. `resetRun` leaves
   it alone — carrying over is the entire point. */

/** Research points a finished run is worth. Superlinear in the wave reached.
 *
 *  Paying at the end of a run was supposed to stop a good opening being farmed
 *  by restarting, and it did not: the old payout was *linear* (`(wave-1)` plus
 *  2 every fifth wave), so four runs to wave 5 paid 24 against 27 for one run
 *  to wave 20 — the same points for a fraction of the effort, and quicker.
 *  Restarting was the efficient strategy, which is the opposite of the intent.
 *
 *  The `n^1.5` term is what inverts that: one run to wave 20 now pays 31
 *  against 16 for four runs to wave 5, and one run to 40 pays 84 against 62 for
 *  two runs to 20. Every wave is worth more than the one before it, so there is
 *  never a point where stopping and restarting is the better trade.
 *
 *  The linear term is deliberate too. A pure power curve paid 2 at wave 5, and
 *  with a breach now ending the run outright the early waves are where most
 *  runs *end* — a new player would have ground several runs for a single point.
 *  Together they keep wave 5 near what it used to pay while wave 40 pays half
 *  as much again. Waves 1 and 2 pay literally nothing, so an instant restart is
 *  worth exactly zero. */
export const RP_LINEAR = 0.55;
export const RP_CURVE = 0.26;

export function researchEarned(w) {
  const worth = (n) => Math.floor(RP_LINEAR * n + RP_CURVE * Math.pow(n, 1.5));
  const cleared = Math.max(0, (w.wave || 1) - 1);
  return Math.max(0, worth(cleared) - worth((w.startWave || 1) - 1));
}

/* ---------- field stores: the first thing research can buy ----------

   Points start arriving around wave 3 and there was nothing to spend them on
   before wave 10. A few scrap in hand at the start of a run is small on purpose:
   it is the first upgrade, one wave sooner. */
export const STORES_RP = [2, 4, 6];
export const STORES_SCRAP = 15;

export const storesLevel = (w) => clamp(Math.floor(w.research?.stores ?? 0), 0, STORES_RP.length);

/** RP for the next level, or null when full. */
export function storesCost(w) {
  return STORES_RP[storesLevel(w)] ?? null;
}

export function researchStores(w) {
  if (!researchUnlocked(w, 'stores')) return false;
  const cost = storesCost(w);
  if (cost === null || w.research.points < cost) return false;
  w.research.points -= cost;
  w.research.stores = storesLevel(w) + 1;
  return true;
}

/** Branch tiers available without research. Tiers 1-3 of every branch are free
 *  to anyone; 4 and 5 are what research buys, per branch. */
export const FREE_TIER = 3;
/** Research points for the 4th and then the 5th tier of a branch. */
export const DEPTH_RP = [3, 6];
/** Research points to learn a gun type permanently. Deliberately steeper than
 *  the depth unlocks: a new gun changes what a run can do, where a deeper tier
 *  only changes by how much. */
export const GUN_RP = { auto: 4, rail: 6, mortar: 7, ion: 9 };

/* ---------- gun marks: research that improves a type, not just unlocks it ----

   Learning a gun type was a one-off: pay the points, own it forever, and the
   type's numbers never moved again. So a gun you liked had nothing further to
   spend on, and research past the last unlock had nowhere to go at all.

   A **mark** is a permanent upgrade to a type's base line, applied to every
   mount carrying it, in every future run. Marks multiply into `GUN_TYPES`
   through `gunStats`, which is now the only place a gun type's numbers come
   from — read that, never the table.

   Deliberately small per mark and steeply priced: this is the long tail of
   progression, not a shortcut past the in-run tree. Five marks take a gun to
   about +28% damage and -17% cooldown, which is a real gun without being a
   different one. */
export const MAX_MARK = 5;
/** Per-mark growth. `rate` is a cooldown multiplier, so it divides. */
export const MARK_GAIN = { dmg: 0.05, rate: 0.035 };
/** Research points for the Nth mark, steepening so the last one is a project. */
export const MARK_RP = [3, 5, 8, 12, 17];

/** RP for the next mark on a type, or null if maxed or the type is unknown. */
export function markCost(w, type) {
  if (!GUN_TYPES[type]) return null;
  const have = w.research?.marks?.[type] ?? 0;
  return have >= MAX_MARK ? null : MARK_RP[have];
}

/** Buy one mark. `standard` is included on purpose — the cannon every run
 *  starts with should not be the one gun that can never improve. */
export function researchMark(w, type) {
  if (!researchUnlocked(w, type)) return false;
  const cost = markCost(w, type);
  if (cost === null || w.research.points < cost) return false;
  // a type has to be known before it can be improved; standard always is
  if (type !== 'standard' && !w.research.guns[type]) return false;
  w.research.points -= cost;
  w.research.marks[type] = (w.research.marks[type] || 0) + 1;
  return true;
}

/* ---------- kits: what one emplacement is for ----------

   Every other upgrade makes a number bigger. A kit changes what a gun does, and
   each gun has two that pull different ways, so an emplacement can hold one.
   Bought in scrap, per emplacement, gone with the run. Fitting the other one
   costs the same again, and swapping the gun leaves the kit behind.

   `mul` goes through `gunStats`, so a gun's numbers still have one source. The
   rest are rules, read where they act:
     rounds/spread  this many rounds a shot, fanned by this angle
     spin           the reload runs from the first of these to the second as the
                    trigger is held (`SPIN_UP`). Heat per shot scales with it,
                    or the speed would only be a faster way to lock up
     burns          hits set a craft alight (`BURN_*`)
     through        passes through every craft once
     stops          no piercing, whatever the shop has added
     blast/splash   the mortar's burst: how wide, and what share it deals
     bomblets       smaller bursts further along the column
     arcs           jumps to this many craft nearby (`ARC_*`)
     shorts         shuts a craft's plates and repairs down (`SHORT_*`) */
export const KIT_WAVE = 8;
export const KIT_COST = 120;
export const KITS = {
  standard: {
    heavy: { name: 'Heavy shells', blurb: 'Fewer, bigger rounds that throw the column further back.', mul: { dmg: 1.9, rate: 1.6, r: 1.45 } },
    scatter: { name: 'Scatter', blurb: 'Three small rounds in a fan with every shot.', mul: { dmg: 0.46, r: 0.75 }, rounds: 3, spread: 0.1 },
  },
  auto: {
    spin: { name: 'Spin-up', blurb: 'Slow to start, then faster the longer you hold the trigger.', spin: [1.2, 0.5] },
    fire: { name: 'Incendiary', blurb: 'Hits set craft burning. Lighter rounds.', mul: { dmg: 0.9 }, burns: true },
  },
  rail: {
    lance: { name: 'Lance', blurb: 'Goes through every craft in its line. Slow to reload.', mul: { dmg: 3.4, rate: 1.2 }, through: true },
    slug: { name: 'Stopper slug', blurb: 'Goes through nothing. The first craft takes all of it.', mul: { dmg: 6 }, stops: true },
  },
  mortar: {
    wide: { name: 'Big bomb', blurb: 'A much wider burst. Slow to reload.', mul: { dmg: 1.25, rate: 1.45, r: 1.2 }, blast: 1.6, splash: 0.75 },
    cluster: { name: 'Cluster', blurb: 'Throws bomblets further along the column.', mul: { dmg: 0.85 }, blast: 0.7, bomblets: [-6, -3, 3, 6] },
  },
  ion: {
    arc: { name: 'Arc', blurb: 'Jumps from the craft it hits to two more nearby.', arcs: 2 },
    short: { name: 'Short circuit', blurb: 'Shuts down plates and repairs, and the craft takes more from every gun.', shorts: true },
  },
};
export const SPIN_UP = 2;                 // seconds of trigger to full speed
export const BURN_TIME = 2;
export const BURN_SHARE = 0.8;           // of the hit, each second
export const BOMBLET_SHARE = 0.6;
export const ARC_RADIUS = 120;
export const ARC_SHARE = 0.35;
export const SHORT_TIME = 3;
export const SHORT_BRITTLE = 1.35;

/** The kit a gun is carrying, or null. */
export const kitOf = (gun) => KITS[gun?.type]?.[gun.kit] || null;

/** Are kits for sale yet? Measured in the best wave ever, like the branches. */
export const kitsOpen = (w) => experience(w) >= KIT_WAVE;

/** Scrap for a kit on this mount, or null if it is not for sale here. */
export function kitCost(w, mount, kit) {
  const g = w.battery.guns[mount];
  if (!g || !kitsOpen(w) || !Object.hasOwn(KITS[g.type], kit) || g.kit === kit) return null;
  return KIT_COST;
}

export function buyKit(w, mount, kit) {
  const cost = kitCost(w, mount, kit);
  if (cost === null || w.scrap < cost) return false;
  w.scrap -= cost;
  const g = w.battery.guns[mount];
  g.kit = kit; g.spin = 0;
  return true;
}

/** A gun type's numbers, after its marks and its kit. The one place they come
 *  from. */
export function gunStats(w, type, kit) {
  const G = GUN_TYPES[type];
  if (!G) return null;
  const m = Math.min(MAX_MARK, w?.research?.marks?.[type] ?? 0);
  const K = KITS[type]?.[kit], mul = K?.mul || {};
  return {
    ...G,
    dmg: G.dmg * (1 + MARK_GAIN.dmg * m) * (mul.dmg || 1),
    rate: G.rate / (1 + MARK_GAIN.rate * m) * (mul.rate || 1),
    r: mul.r || 1,
    rounds: K?.rounds || 1,
  };
}

export function newResearch() {
  const depth = {};
  for (const b of BRANCHES) depth[b] = 0;      // extra tiers unlocked past FREE_TIER
  const marks = {};
  for (const t of GUN_KEYS) marks[t] = 0;      // permanent upgrades per gun type
  return {
    points: 0, best: 1, converge: 0, stores: 0, depth, marks,
    guns: { auto: false, rail: false, mortar: false, ion: false },
  };
}

/** Defensive read of a stored research object — a value past the caps would
 *  quietly hand out tiers no shop could sell. Same guard shape as the armory. */
export function sanitizeResearch(raw) {
  const r = newResearch();
  if (!raw || typeof raw !== 'object') return r;
  r.points = Math.max(0, Math.floor(Number(raw.points) || 0));
  r.best = Math.max(1, Math.floor(Number(raw.best) || 1));
  r.converge = clamp(Math.floor(Number(raw.converge) || 0), 0, CONV_MAX);
  r.stores = clamp(Math.floor(Number(raw.stores) || 0), 0, STORES_RP.length);
  for (const b of BRANCHES) {
    r.depth[b] = clamp(Math.floor(Number(raw.depth?.[b]) || 0), 0, MAX_TIER - FREE_TIER);
  }
  for (const t of Object.keys(r.guns)) r.guns[t] = !!raw.guns?.[t];
  for (const t of GUN_KEYS) {
    r.marks[t] = clamp(Math.floor(Number(raw.marks?.[t]) || 0), 0, MAX_MARK);
  }
  return r;
}

/** The deepest tier a branch may currently be bought to. */
export function tierCap(w, branch) {
  return FREE_TIER + (w.research?.depth?.[branch] ?? 0);
}

/** RP for the next depth unlock on a branch, or null if fully researched. */
export function depthCost(w, branch) {
  const have = w.research?.depth?.[branch] ?? 0;
  return have >= DEPTH_RP.length ? null : DEPTH_RP[have];
}

export function researchDepth(w, branch) {
  if (!BRANCHES.includes(branch)) return false;
  if (!researchUnlocked(w, 'depth')) return false;
  const cost = depthCost(w, branch);
  if (cost === null || w.research.points < cost) return false;
  w.research.points -= cost;
  w.research.depth[branch]++;
  return true;
}

/* ---------- convergence: fire control, bought once for the whole battery ----

   Every gun fires toward one shared point (`aimPointFor`). Where that point
   sits is the battery's fire control, and it was a per-emplacement scrap branch
   until v36 — which never made sense: five mounts cannot converge on five
   different points, so the engine read the *best* convergence on the battery
   and the other four purchases did nothing. Paying five times for one effect is
   the kind of thing a player only discovers by feeling cheated.

   It is one permanent research track now. What a level buys is **how far in
   the focal point may follow the command ship**:

   - With nothing researched the point sits at `focusDefault(L)` — five rungs of
     the serpentine out from the centre emplacement — and never moves. Far out
     that fan is an asset: several mounts aiming at one distant point sweep a
     dense column and hit many craft at once.
   - As the command ship closes past that mark, the focal point contracts to
     follow it, down to the floor the researched level allows. Close in the fan
     is the whole problem — the guns converge *past* the target and their rounds
     pass either side of it, which is why a command ship in the last stretch
     used to be very nearly unkillable.
   - It never travels outward. Above the default there is nothing to gain: the
     fan already covers a distant column better than a point does.

   So level 0 is the old flat fan, and the last level lets the battery commit
   all the way to `MIN_FOCUS`. */

/** How many levels of convergence there are to research. */
export const CONV_MAX = 5;
/** RP for each successive level. Steeper than gun marks: this is battery-wide
 *  fire control, and the top level is what makes a decapitation land. */
export const CONV_RP = [3, 5, 8, 12, 17];

/** RP for the next level of convergence, or null when fully researched. */
export function convergeCost(w) {
  const have = convergeLevel(w);
  return have >= CONV_MAX ? null : CONV_RP[have];
}

/** Levels of convergence this battery has. Defaults to 0 for a world built
 *  without research, which is every engine test that does not opt in. */
export function convergeLevel(w) {
  return clamp(Math.floor(w.research?.converge ?? 0), 0, CONV_MAX);
}

export function researchConverge(w) {
  if (!researchUnlocked(w, 'converge')) return false;
  const cost = convergeCost(w);
  if (cost === null || w.research.points < cost) return false;
  w.research.points -= cost;
  w.research.converge = convergeLevel(w) + 1;
  return true;
}

/** RP to learn a gun type, or null if it is standard or already known. */
export function gunResearchCost(w, type) {
  if (!GUN_TYPES[type] || type === 'standard') return null;
  return w.research?.guns?.[type] ? null : GUN_RP[type];
}

/** Learn a gun type, permanently. Unlike the old scrap unlock, this survives
 *  the run — see the note above. */
export function researchGun(w, type) {
  if (!researchUnlocked(w, type)) return false;
  const cost = gunResearchCost(w, type);
  if (cost === null || w.research.points < cost) return false;
  w.research.points -= cost;
  w.research.guns[type] = true;
  w.gunUnlocks[type] = true;         // the run's view of what it may fit
  return true;
}

/** Whether this run may fit `type` at all: standard always, anything else only
 *  once researched. `gunUnlocks` is the run-scoped mirror of `research.guns`,
 *  kept so every existing call site reads the same field it always did. */
export function gunAvailable(w, type) {
  return type === 'standard' || !!w.gunUnlocks[type];
}

/** Award a finished run's research and return what it paid, so the shell can
 *  say so on the banner. Idempotent per run: `paid` stops a second call (a
 *  re-render, a resumed game-over screen) paying twice. */
export function awardResearch(w) {
  if (w.researchPaid) return 0;
  const earned = researchEarned(w);
  w.researchPaid = true;
  w.research.points += earned;
  /* The run's high-water mark rides along with the payout, because this is the
     one call that already happens exactly once per run, at the end. It drives
     the branch ramp (see BRANCH_UNLOCK) and never goes backwards. */
  w.research.best = Math.max(w.research.best ?? 1, w.wave);
  return earned;
}

/** Distance a lobbed round travels before it can hit anything — roughly two
 *  craft-spacings, so a mortar clears the leading rank and lands among the
 *  ones behind it. The whole reason to own one. */
export const MORTAR_ARM = 96;

/* How far ahead the aim marker leads, in seconds. A flat value for everyone
   now: it used to be what the Optics branch bought, which made the one branch
   with no combat effect also the one you had to buy to aim comfortably. */
export const AIM_LEAD = 2.4;

/* Damage falloff with distance, expressed as *fractions of the board* rather
   than pixels. It was written that way when there were two boards of different
   sizes (~506px battery-to-top in landscape, ~1020px in portrait); it stays a
   fraction so the board's size can change without silently retuning falloff.

   `FALLOFF_FROM` is where the decay starts, as a fraction of the battery-to-top
   distance, scaled by the gun's `reach`. At reach 1.0 the near half of the
   board is untouched and only the far half bites; at the maxed 1.85 the start
   is past the top of the board, so there is no falloff anywhere. */
export const FALLOFF_FROM = 0.55;
export const FALLOFF_FLOOR = 0.62;   // damage multiplier at the very top of the board

/** How far the battery is from the far row — the distance falloff is scaled by. */
export function boardDepth(L) {
  return Math.max(1, L.CANNON_Y - L.ROW_TOP);
}

/** Damage multiplier for a round that has flown `travelled` px, given the reach
 *  its gun was firing with and the board it was fired on. */
export function falloff(travelled, reach, depth) {
  const start = FALLOFF_FROM * (reach || 1) * depth;
  if (travelled <= start || start >= depth) return 1;
  const t = clamp((travelled - start) / (depth - start), 0, 1);
  return 1 - (1 - FALLOFF_FLOOR) * t;
}

/** Blast radius of a mortar round on impact, and the fraction of its damage the
 *  splash carries. The gun's whole selling point is reaching over the front
 *  rank; landing there and killing exactly one craft made it a slower cannon
 *  with extra rules. Smaller than a bomb's radius — it is a shell, not a
 *  power-up. */
export const MORTAR_SPLASH_R = 62;
export const MORTAR_SPLASH_DMG = 0.55;

/** Most shields a player may hold at once. */
export const MAX_SHIELDS = 3;

/** Refitting a mount to a different type, in scrap, on top of the one-time
 *  research that made the type available at all.
 *
 *  A flat fraction of the type's `refitBase`: learning the gun is the expensive
 *  part and it is now paid once, forever, in research points — but *fitting*
 *  one still costs scrap every run, so which mounts get which gun stays a real
 *  decision rather than a free dial you flick every wave. */
export const RETROFIT_FRACTION = 0.45;

export function retrofitCost(w, mountIndex, type) {
  const g = w.battery.guns[mountIndex];
  const G = GUN_TYPES[type];
  if (!g || !G) return null;
  if (g.type === type) return null;                 // already this
  if (type !== 'standard' && !w.gunUnlocks[type]) return null;   // not researched
  return Math.round(G.refitBase * RETROFIT_FRACTION);
}

/** Assign an unlocked type to a mount, charging the retrofit.
 *  `free` is for building a mount rather than converting one — a fresh
 *  emplacement arrives as `standard` and nobody should be billed for that. */
export function setGunType(w, mountIndex, type, free = false) {
  const g = w.battery.guns[mountIndex];
  if (!g || !GUN_TYPES[type]) return false;
  if (type !== 'standard' && !w.gunUnlocks[type]) return false;
  if (!free && g.type !== type) {
    const cost = retrofitCost(w, mountIndex, type);
    if (cost === null || w.scrap < cost) return false;
    w.scrap -= cost;
  }
  // a kit is made for one gun, so it goes when the gun does
  if (g.type !== type) { g.kit = undefined; g.spin = 0; }
  g.type = type;
  return true;
}

/** Where the battery's fire crosses when nothing is pulling it in: **five rungs
 *  of the serpentine** out from the centre emplacement.
 *
 *  Derived from the layout's row spacing rather than written as a pixel count,
 *  for the same reason Hull Breach derives its ball speed — the portrait board
 *  has much taller rungs (104px against 62px), and a flat number would put the
 *  focus five rungs up on one board and two on the other. It was a flat 620px
 *  until v36, which is past the top of the board on either layout: the "fixed
 *  focal point" was effectively at infinity, and the guns fired parallel. */
export const FOCUS_RUNGS = 5;
export const focusDefault = (L) => FOCUS_RUNGS * L.ROW_GAP;

/** Kept as the name every caller already used for "the default focal range",
 *  now resolved per layout. */
export const FOCUS_RANGE = focusDefault(LAYOUT);
/** The focal point never comes closer than this, however hard convergence
 *  pulls it in: at very short focal ranges the outer mounts have to angle
 *  almost sideways, and their rounds cross the column at a glance. */
export const MIN_FOCUS = 120;
/** How near a target must be before convergence commits, at the first tier and
 *  at the last. Beyond it the battery keeps its fan — see `aimPointFor`. */
export const ENGAGE_MIN = 170;
export const ENGAGE_MAX = 480;
/** Width of the ease either side of that threshold, so it does not snap. */
export const ENGAGE_BLEND = 90;
/** How far apart convergence sets successive mounts, **as a fraction of the
 *  focal range**. Proportional rather than absolute on purpose: a fixed ±120px
 *  spread is modest at 500px and larger than the target distance itself at
 *  137px, which put two mounts on the floor clamp and two well past the ship
 *  they were supposed to be converging on. Scaled, the battery tightens as the
 *  target closes — which is the entire point of the branch. */
export const FOCUS_STAGGER = 0.16;

/** How far away the **leading command ship** is, or null if there is none on
 *  the board. Measured as a distance from the battery, because that is what a
 *  focal range is.
 *
 *  It used to be "the nearest craft within a corridor of the aim line", which
 *  made the focal point jump between whatever happened to be in front of the
 *  guns — including escort craft the player was not trying to kill. The head of
 *  the leading chain is a single, stable, nameable thing: the focus sits on the
 *  ship you are actually trying to bring down, and stays there as it advances.
 *
 *  The *leading* chain is the one furthest along the path, since that is the one
 *  about to breach. A splitter can make several chains mid-wave, and picking the
 *  wrong one would point the battery at the back of the board. */
function targetRange(w) {
  const b = w.battery;
  const ox = w.L.W / 2, oy = b.y;
  let lead = null, leadS = -Infinity;
  for (const ch of w.chains) {
    if (!ch.segs.length) continue;
    const p = segPos(w.path, w.pathLen, ch, 0);       // index 0 is the head
    if (p.off) continue;
    if (ch.s > leadS) { leadS = ch.s; lead = p; }
  }
  if (!lead) return null;
  const d = Math.hypot(lead.x - ox, lead.y - oy);
  return d > 40 ? d : null;                           // on top of us: nothing to focus
}

/** The point the battery is aiming at. Every gun fires toward it, so it is
 *  where their fire converges.
 *
 *  It used to be a flat `FOCUS_RANGE` out along the aim vector, which is
 *  invisible with one mount and the whole problem with five: the guns converge
 *  at a fixed distance while the column advances past it, so a battery that was
 *  focused a moment ago is firing either side of its target by the time it
 *  arrives. The `convergence` upgrade buys the focal point the freedom to
 *  follow the nearest craft on the line — at tier 0 nothing moves, at the cap
 *  it sits on the target.
 *
 *  Read from the *best* convergence on the battery: it describes the fire
 *  control the battery is shooting under, and a shared aim point cannot
 *  sensibly resolve to five different distances at once. */
/** Where one gun focuses.
 *
 *  Without convergence every mount aims at the same fixed `FOCUS_RANGE`, which
 *  is invisible with one gun and the whole problem with five: the battery
 *  converges at a set distance while the column advances past it.
 *
 *  Convergence does two things together, and both are needed. It lets the focal
 *  range **track** the column, so the battery is focused where the craft
 *  actually are; and it **staggers** the mounts, so each one focuses a little
 *  deeper than the last. The stagger is not a detail — tracking alone was
 *  measurably *worse* than the fixed point it replaced, because five guns
 *  converging on one craft is four wasted rounds. Staggered, the battery rakes
 *  a stretch of the column instead of drilling one hole in it. */
/** The closest the focal point may be pulled, at this level of research.
 *  Level 0 cannot move it at all — the floor *is* the default — and the last
 *  level lets it come all the way in to `MIN_FOCUS`. */
export function focusFloor(w) {
  const def = focusDefault(w.L);
  const k = convergeLevel(w) / CONV_MAX;
  return def + (MIN_FOCUS - def) * k;
}

export function aimPointFor(w, gun) {
  const b = w.battery;
  const def = focusDefault(w.L);
  const floor = focusFloor(w);
  let range = def;
  {
    const t = targetRange(w);
    /* Contract to follow the command ship, never extend past the default.
       Above the default there is nothing to gain — a distant column is better
       served by the fan than by a point — so the focus simply parks. */
    if (t !== null && t < def) {
      /* What the tiers buy is **how far out the focus engages**, not how
         partial it is — and that distinction is the whole design.

         Interpolating the *degree* of convergence was tried first and made the
         middle tiers worse than the low ones: a battery focused halfway to its
         target has neither the fan (which sweeps a column) nor the point (which
         kills what is in front of it), and the in-between is worse than either
         end. Buying "engages sooner" instead is monotonic — every tier is the
         previous one plus more of the board where the guns will commit.

         Inside the engagement range the focus goes fully onto the target, which
         is what makes a close command ship killable at all. Outside it the fan
         is untouched, because far out the spread is an asset. */
      range = Math.max(t, floor);
      /* Staggered, so the battery does not collapse to a single point. Total
         convergence kills whatever you aimed at and lets the rest of the column
         walk past. A few craft of spread around the focus keeps fire on the
         column while still putting enough of it on the near threat.

         Scaled by how far the point has actually come in: at the default there
         is no stagger to apply (every mount is on the same fan), and it grows
         as the focus commits. */
      const pulled = def > floor ? clamp((def - range) / (def - floor), 0, 1) : 0;
      const n = b.guns.length;
      const rank = b.guns.indexOf(gun);
      if (n > 1 && rank >= 0 && pulled > 0) {
        range = Math.max(MIN_FOCUS, range * (1 + (rank - (n - 1) / 2) * FOCUS_STAGGER * pulled));
      }
    }
  }
  /* `range` rides along with the point: it is what the mechanic is actually
     about, the shell draws its aim line to it, and a test that wants to pin
     "the focus contracted" should not have to re-derive it from x and y. */
  return {
    x: w.L.W / 2 + Math.cos(b.ang) * range,
    y: b.y + Math.sin(b.ang) * range,
    range,
  };
}

/** The battery's nominal focal point — mount 1's. What the shell draws the aim
 *  line through, and what anything that just wants "where is the battery
 *  looking" should read. */
export function aimPoint(w) {
  return aimPointFor(w, w.battery.guns[0]);
}

/** Fire one gun toward the aim point. Returns the primary shot or null if the
 *  gun could not fire (cooling or locked). */
function fireGun(w, gun) {
  if (gun.locked > 0 || gun.cool > 0) return null;
  const b = w.battery;
  const T = OD_TIERS[b.od];
  const S = stats(w, gun);
  // through gunStats, so the type's permanent marks apply — never the raw table
  const G = gunStats(w, gun.type, gun.kit), kit = kitOf(gun);
  const mount = b.guns.indexOf(gun);

  const muzzleX = gun.x, muzzleY = b.y;
  const tp = aimPointFor(w, gun);
  const a0 = Math.atan2(tp.y - muzzleY, tp.x - muzzleX);

  // A multi-barrel mount fires all its barrels in one volley, at a small
  // angular fan, sharing this one heat/cooldown pool — the natural balancing
  // lever for barrel count is that 3 barrels costs 3x the heat of 1, with no
  // new per-barrel state needed.
  const spin = kit?.spin ? kit.spin[0] + (kit.spin[1] - kit.spin[0]) * (gun.spin || 0) : 1;
  gun.cool = T.rate * G.rate * spin * (hasEffect(w, 'rapid') ? 0.55 : 1);
  gun.heat = clamp(gun.heat + HEAT_PER_SHOT * S.heatPerShot * barrelsOf(gun) * spin, 0, 1);
  if (gun.heat >= 1) {
    gun.locked = LOCK_TIME * S.lock; gun.heat = 1; gun.spin = 0;
    // overheating one gun drops the shared streak, but not all the way — the
    // battery keeps firing on its other mounts
    b.streak = Math.max(0, b.streak - 4);
    b.od = tierForStreak(b.streak);
    w.fx.push('OVERHEAT', muzzleX, muzzleY - 60, '#e0503c');
  }

  const spd = S.shotSpeed * G.spd;
  /* `off` is a *lateral* displacement now, not an angular one, and `sub` marks
     a round from one of the flanking barrels.

     The barrels used to fan: same muzzle, slightly different headings. That is
     not what extra barrels look like — they sit either side of the main one and
     fire alongside it. So the offset moves the muzzle perpendicular to the aim
     and every round keeps the identical heading, which means they stay parallel
     for their whole flight instead of diverging. The flanking rounds are
     smaller and weaker, so a third barrel is a real increase without being
     three whole cannons. */
  const makeShot = (off, sub) => ({
    x: muzzleX + Math.cos(a0) * b.len - Math.sin(a0) * off,
    y: muzzleY + Math.sin(a0) * b.len + Math.cos(a0) * off,
    vx: Math.cos(a0) * spd,
    vy: Math.sin(a0) * spd,
    dmg: T.dmg * S.dmg * G.dmg * (sub ? SUB_BARREL_DMG : 1),
    pierce: kit?.stops ? 0 : T.pierce + S.pierce + G.pierce + (hasEffect(w, 'pierce') ? 2 : 0),
    bounces: S.bounces + (hasEffect(w, 'ricochet') ? 4 : 0),
    r: S.shotR * G.r * (sub ? SUB_BARREL_R : 1),
    // a lobbed round: `travelled` counts up in stepShots and nothing can be hit
    // until it passes MORTAR_ARM, which is what carries it over the front rank
    arc: G.arc ? true : false,
    travelled: 0,
    // baked at fire time like `dmg` and `col`: what this round can reach is a
    // property of the gun that fired it, not of whatever is fitted later
    reach: S.reach,
    depth: boardDepth(w.L),
    sub: !!sub,
    kit: gun.kit,
    // who a round that goes through everything has already been through
    through: !!kit?.through,
    gun: gun.type,      // which mount fired this — damageSeg/isDeflected check this
    // The color to draw this shot, baked in at fire time rather than read
    // live off the battery every frame — a shot fired while cool must stay
    // the color it was fired at, not flip to red mid-flight the instant the
    // battery's streak climbs into Critical after it launched. The ion
    // cannon keeps its own color regardless of tier, same as it always has.
    col: gun.type === 'ion' ? G.col : T.col,
  });

  // the main barrel first, so it is the shot returned to the caller
  const offsets = BARREL_OFFSETS[barrelsOf(gun)] ?? BARREL_OFFSETS[1];
  const shot = makeShot(0, false);
  shot.mount = mount;          // so a pickup this round claims goes to this gun
  w.shots.push(shot);
  for (const off of offsets) w.shots.push(makeShot(off, true));
  // a kit's fan leaves every barrel, either side of the round just fired
  for (let n = 1; n < G.rounds; n++) {
    const da = kit.spread * Math.ceil(n / 2) * (n % 2 ? 1 : -1);
    for (const [off, sub] of [[0, false], ...offsets.map(o => [o, true])]) {
      const s = makeShot(off, sub);
      s.vx = Math.cos(a0 + da) * spd; s.vy = Math.sin(a0 + da) * spd;
      w.shots.push(s);
    }
  }

  // Spread stays an angular fan: it is a power-up that widens your cone, which
  // is a different idea from a barrel that sits alongside the main one.
  if (gunHasEffect(gun, 'spread')) {
    for (const da of [-0.16, 0.16]) {
      const s = makeShot(0, true);
      s.vx = Math.cos(a0 + da) * spd; s.vy = Math.sin(a0 + da) * spd;
      w.shots.push(s);
    }
  }
  return shot;
}

/** Lateral offsets, in pixels, for a mount's *flanking* barrels — the main one
 *  always sits at 0 and is never listed, so the count here is one less than
 *  `w.barrels`. Perpendicular to the aim, so the rounds fly parallel rather
 *  than diverging. Two barrels puts the extra on one side; three brackets the
 *  main barrel with one either way, which is the shape that was asked for. */
export const BARREL_OFFSETS = { 1: [], 2: [11], 3: [-13, 13] };
/** Flanking rounds are smaller and hit softer than the main barrel's. */
export const SUB_BARREL_DMG = 0.5;
export const SUB_BARREL_R = 0.7;

/** Fire the whole battery. Every ready gun looses a shot toward the shared
 *  aim point. Returns the number of guns that fired. */
export function fire(w) {
  let fired = 0;
  for (const gun of w.battery.guns) {
    if (fireGun(w, gun)) fired++;
  }
  // one hook per volley, so the shell can sound a single blip regardless of how
  // many barrels loosed. Optional, like every fx call — silence is the default.
  if (fired) w.fx.shot?.(fired);
  return fired;
}

export function registerHit(w) {
  const c = w.cannon;
  c.streak++;
  const t = tierForStreak(c.streak);
  if (t > c.od) {
    c.od = t;
    w.fx.push(OD_TIERS[t].name.toUpperCase(), c.x, c.y - 60, OD_TIERS[t].col);
  }
}

export function registerMiss(w) {
  const c = w.cannon;
  c.streak = 0;
  if (c.od > 0) c.od--;
}

/* ---------- battery ---------- */

/** Gun types you can assign to a mount once researched. `refitBase` is the
 *  price scale a retrofit is derived from — it was the scrap cost of unlocking
 *  the type until v28 moved that to research points, and it survives as the
 *  "how serious a gun is this" number the refit fee reads. `standard` is the
 *  starting gun; the others trade fire rate for a special property, so the
 *  four upgrade branches map onto guns you can physically see. */
/* `blurb` lives here rather than in the shell. It was a `switch` in
   flak-battery.html, which was fine while the shop was the only thing that
   said what a gun is for — with the field guide (v44, then `wiki/`) there are two readers,
   and two copies of a sentence about behaviour is how a gun ends up advertised
   for something it has not done since v24. That has happened here once
   already: ion and rail were both described by their v24 designs for two
   builds after the behaviour moved. */
export const GUN_TYPES = {
  standard: { name: 'Cannon',     rate: 1.0,  dmg: 1.0, pierce: 0, spd: 1.0,  col: '#c9a227', refitBase: 0,
              blurb: 'The all-rounder every run starts with.' },
  auto:     { name: 'Autocannon', rate: 0.5,  dmg: 0.6, pierce: 0, spd: 1.0,  col: '#8dbf4a', refitBase: 120,
              blurb: 'Fast and light. For crowded rows.' },
  rail:     { name: 'Railgun',    rate: 1.9,  dmg: 2.4, pierce: 2, spd: 1.7,  col: '#6fb7e8', refitBase: 160,
              blurb: 'Slow, pierces, best against lattice hulls.' },
  mortar:   { name: 'Mortar',     rate: 1.6,  dmg: 1.8, pierce: 0, spd: 0.75, col: '#e0503c', refitBase: 200, arc: true,
              blurb: 'Arms late, so it reaches over the front rank.' },
  // The one gun `shielded` can't deflect — the collision loop checks the
  // shot's `gun` field for the literal string 'ion' before ever calling
  // isDeflected, not a stat on this table.
  ion:      { name: 'Ion Cannon', rate: 1.3,  dmg: 1.1, pierce: 0, spd: 1.3,  col: '#a56cff', refitBase: 260,
              blurb: 'Ignores shield plating.' },
};
export const GUN_KEYS = Object.keys(GUN_TYPES);

export const MAX_MOUNTS = 6;
export const MOUNT_COST = [0, 130, 247, 416, 624, 880];   // cost of the Nth mount

/* Mount x-positions across the battery, as fractions of width, indexed by how
   many mounts the battery has. Index 0 is always dead centre.

   **Six mounts cannot be both symmetric and centred, and centred wins.** The
   obvious layout for a sixth gun is to re-space the line evenly, which is
   symmetric at any count and looks deliberate. Measured, it is a trap: with an
   even number of guns nothing sits on the centre line, and the centre gun is
   the one with a straight shot at something directly overhead. A close command
   ship at wave 14 went from 15.2s to kill with five mounts to **over three
   minutes** with six evenly-spaced ones, and even with convergence maxed the
   sixth mount made things *worse* (5.4s against 3.5s). An upgrade that makes
   you worse is the one outcome worth rejecting a layout over.

   Keeping centre and hanging the sixth off a flank measures as a strict
   improvement on both counts (11.0s bare, 3.2s converged). Positions for one to
   five mounts are exactly what they have always been, so nothing an existing
   run owns moves. A tight symmetric straddle (0.48/0.52) was also tried and
   splits the difference badly: it fixes the bare case and still leaves the
   converged one slower than five guns. */
const MOUNT_LINE = [
  [0.5],
  [0.5, 0.32],
  [0.5, 0.32, 0.68],
  [0.5, 0.32, 0.68, 0.18],
  [0.5, 0.32, 0.68, 0.18, 0.82],
  [0.5, 0.32, 0.68, 0.18, 0.82, 0.06],
];

/** X position of mount `i` in a battery of `count`, as a fraction of width. */
export function mountFrac(i, count) {
  const n = clamp(Math.floor(count), 1, MAX_MOUNTS);
  return MOUNT_LINE[n - 1][clamp(Math.floor(i), 0, n - 1)];
}

/** Put every gun where a battery of this size says it belongs. Called whenever
 *  the count changes, since each mount's position depends on how many there are. */
export function spreadMounts(b, W) {
  for (let i = 0; i < b.guns.length; i++) b.guns[i].x = W * mountFrac(i, b.guns.length);
}

/** How close two hits must land in time to count as convergence. */
export const CONVERGE_WINDOW = 0.12;
export const CONVERGE_BONUS = 0.6;                  // extra damage fraction

export function makeGun(x, type = 'standard') {
  // its own upgrade tiers: a new mount arrives bare, however deep the others are
  // its own barrel count too, for the same reason: everything on a mount's
  // shop tab should belong to that mount
  return { x, type, heat: 0, cool: 0, locked: 0, barrels: 1, upgrades: newUpgrades() };
}

/** Build the battery for a given mount count. The shared aim, streak and
 *  overdrive live on the battery; heat and cooldown live per gun. */
export function makeBattery(L, mounts = 1, types = null) {
  const guns = [];
  for (let i = 0; i < mounts; i++) {
    guns.push(makeGun(L.W * mountFrac(i, mounts), types ? types[i] : 'standard'));
  }
  return {
    y: L.CANNON_Y, ang: -Math.PI / 2, len: 34,
    streak: 0, od: 0, queued: false,
    guns,
    // convergence bookkeeping: segment id -> last hit time
    lastHitAt: {}, clock: 0,
  };
}

/** Pickups fall from destroyed Carriers. You either shoot them or let them
 *  land in the catch zone above the cannon — both work, which makes the
 *  decision "is this worth breaking my aim for?" rather than a reflex. */
export const POWERUPS = {
  spread:  { name: 'Spread',  dur: 9,  col: '#5fc9a4', blurb: 'Three-shot fan' },
  rapid:   { name: 'Rapid',   dur: 8,  col: '#8dbf4a', blurb: 'Shorter cooldown' },
  pierce:  { name: 'Pierce',  dur: 10, col: '#c9a227', blurb: 'Shots punch through' },
  freeze:  { name: 'Freeze',  dur: 2.5, col: '#6fb7e8', blurb: 'The column halts' },
  bomb:    { name: 'Bomb',    dur: 0,  col: '#e0503c', blurb: 'Radial blast on pickup' },
  ricochet:{ name: 'Ricochet',dur: 9,  col: '#b98de0', blurb: 'Extra wall bounces' },
  shield:  { name: 'Shield',  dur: 0,  col: '#e6e9e2', blurb: 'Absorbs one breach' },
};
export const POWERUP_KEYS = Object.keys(POWERUPS);

/** Deliberately not uniform: freeze and shield are the strong ones, so they
 *  come up less often than the situational effects. */
export const DROP_TABLE = [
  'spread', 'spread', 'rapid', 'rapid', 'pierce', 'pierce',
  'ricochet', 'bomb', 'bomb', 'freeze', 'shield',
];

export const PICKUP_FALL = 95;      // px/sec
/* How big a power-up is *drawn*. Bigger since v42: one has to be seen falling
   through a board full of craft, rounds and glow, and a drop you did not notice
   is a drop that did not happen. */
export const PICKUP_R = 16;
/** How big it is to *catch* — deliberately not the same number.
 *
 *  Collection tested `CATCH_BAND + p.r`, so drawing a power-up larger also made
 *  it easier to obtain. That is backwards: the reason to enlarge one is that it
 *  is hard to see, and the reason to leave the catch alone is that how easily it
 *  is earned is a balance question, not a legibility one. The regression test
 *  about bombs wiping splitters off the board is what caught it — a wider catch
 *  meant more bombs collected, and splitters stopped surviving long enough to
 *  split. */
export const PICKUP_CATCH_R = 11;
/** How many rounds it takes to claim a power-up out of the air.
 *
 *  A shot has always been able to claim one mid-flight; it just took a single
 *  hit, so a drop was effectively free the moment you noticed it. Several hits
 *  makes it a decision — rounds spent on a falling crate are rounds not spent
 *  on the column — and it is what pays for drawing them bigger. Size is what
 *  makes one *hittable*; this is what makes one *earned*.
 *
 *  Letting it fall into the catch band still claims it outright. That route
 *  costs position rather than ammunition, and having two prices for the same
 *  thing is what makes it a choice. */
export const PICKUP_HITS = 3;
export const BOMB_RADIUS = 110;
export const BOMB_DMG = 4;
/** Band above the cannon where a falling pickup is caught automatically. */
export const CATCH_BAND = 46;

/** How often a destroyed Carrier actually yields something.
 *
 *  It used to be *every* carrier, and `kindForIndex` makes one segment in six a
 *  carrier — so a wave-10 column of 54 craft rained about nine power-ups. At
 *  that rate an effect was almost always running, which makes the effects
 *  wallpaper rather than events: nothing about picking one up is a decision if
 *  the next is ten seconds away. Roughly one carrier in four now, so a deep
 *  wave yields two or three. */
export const DROP_CHANCE = 0.26;

/** Deterministic drop choice, seeded off the world's drop counter so runs are
 *  reproducible in tests but varied in play. Returns null when this carrier
 *  yields nothing — the same LCG decides both, so one call is one advance and
 *  a seeded run stays exactly reproducible. */
export function rollDrop(w) {
  const n = (w.dropSeed = (Math.imul(w.dropSeed, 1103515245) + 12345) & 0x7fffffff);
  // top bits for the yes/no, low bits for the kind: an LCG's low bits are the
  // least random part of it, so the coarser decision gets the better ones
  if ((n >>> 8) % 1000 >= DROP_CHANCE * 1000) return null;
  return DROP_TABLE[n % DROP_TABLE.length];
}

export function spawnPickup(w, x, y, kind) {
  w.pickups.push({ x, y, kind, vy: PICKUP_FALL, r: PICKUP_R, life: 14, hits: PICKUP_HITS });
}

/** Apply a power-up. Timed effects stack duration rather than refreshing, so
 *  collecting two of the same is meaningfully better than one. */
export function applyPowerup(w, kind, mount = null) {
  const P = POWERUPS[kind];
  if (!P) return false;

  if (kind === 'bomb') {
    // blast centerd on the pickup's own position, not the cannon, so it
    // clears what was actually in front of you
    const bx = w.bombAt ? w.bombAt.x : w.cannon.x;
    const by = w.bombAt ? w.bombAt.y : w.cannon.y;
    let killed = 0;
    for (let ci = w.chains.length - 1; ci >= 0; ci--) {
      const ch = w.chains[ci];
      if (!ch) continue;
      for (let i = ch.segs.length - 1; i >= 0; i--) {
        const p = segPos(w.path, w.pathLen, ch, i);
        if (p.off) continue;
        if (Math.hypot(p.x - bx, p.y - by) < BOMB_RADIUS) {
          if (damageSeg(w, ci, i, BOMB_DMG)) killed++;
        }
      }
    }
    w.fx.burst(bx, by, P.col, 40);
    w.fx.push('BOMB', bx, by, P.col);
    w.shake = Math.max(w.shake, 0.5);
    return true;
  }

  if (kind === 'shield') {
    /* Capped. Shields absorb a breach outright, so a stack of them is a stack
       of free mistakes — and with drops on by default they accumulate faster
       than they are spent. Three is a cushion; six was an insurance policy. */
    if (w.shieldCharges >= MAX_SHIELDS) return false;
    w.shieldCharges++;
    w.fx.push('SHIELD', w.cannon.x, w.cannon.y - 70, P.col);
    return true;
  }

  /* Spread lands on the mount whose round claimed it, not on the battery.
     A fan is a property of a *gun*, and giving all five the same fan turned one
     pickup into a wall of rounds that made the aim decision irrelevant for nine
     seconds. Earned by the gun that shot it, spent by the gun that shot it.

     Caught in the band rather than shot down, there is no such gun — the
     nearest mount to where it landed takes it, which is the one the player
     steered under it. */
  if (kind === 'spread') {
    const g = w.battery.guns[mountFor(w, mount)];
    if (g) {
      g.effects = g.effects || {};
      g.effects.spread = (g.effects.spread || 0) + P.dur;
      w.fx.push(P.name.toUpperCase(), g.x, w.cannon.y - 70, P.col);
      return true;
    }
  }

  w.effects[kind] = (w.effects[kind] || 0) + P.dur;
  w.fx.push(P.name.toUpperCase(), w.cannon.x, w.cannon.y - 70, P.col);
  return true;
}

/** Which mount a power-up belongs to: the one that shot it if we know, else
 *  whichever sits nearest to where it was picked up. */
function mountFor(w, mount) {
  if (Number.isInteger(mount) && w.battery.guns[mount]) return mount;
  const x = w.bombAt ? w.bombAt.x : w.cannon.x;
  let best = 0, bd = Infinity;
  w.battery.guns.forEach((g, i) => {
    const d = Math.abs(g.x - x);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

export const hasEffect = (w, kind) => (w.effects[kind] || 0) > 0;
/** As above, but for an effect a single mount owns. Spread is the only one. */
export const gunHasEffect = (gun, kind) => (gun?.effects?.[kind] || 0) > 0;

export function stepPickups(w, dt) {
  const c = w.cannon;
  for (let i = w.pickups.length - 1; i >= 0; i--) {
    const p = w.pickups[i];
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);

    // caught in the band above the cannon
    const near = Math.hypot(p.x - c.x, p.y - c.y);
    if (near < CATCH_BAND + PICKUP_CATCH_R) {
      w.bombAt = { x: p.x, y: p.y };
      applyPowerup(w, p.kind);
      w.bombAt = null;
      w.pickups.splice(i, 1);
      continue;
    }
    if (p.y > w.L.H + 30 || p.life <= 0) w.pickups.splice(i, 1);
  }

  // timed effects tick down
  for (const k of Object.keys(w.effects)) {
    if (w.effects[k] > 0) {
      w.effects[k] = Math.max(0, w.effects[k] - dt);
      if (w.effects[k] === 0) delete w.effects[k];
    }
  }
  // and the effects a single mount owns — spread, since v30
  for (const g of w.battery.guns) {
    if (!g.effects) continue;
    for (const k of Object.keys(g.effects)) {
      g.effects[k] = Math.max(0, g.effects[k] - dt);
      if (g.effects[k] === 0) delete g.effects[k];
    }
  }
}

/** A mortar round's blast. Everything within `MORTAR_SPLASH_R` of the impact
 *  takes a fraction of the round's damage, the craft actually struck excepted —
 *  it already took the full hit.
 *
 *  Iterated backwards over both chains and segments because `damageSeg` can
 *  splice, and indices behind the cursor are the ones already visited. The
 *  direct target is identified by chain *and* index rather than by position: two
 *  craft can share a pixel while a chain is recoiling. */
function mortarBurst(w, x, y, dmg, hitChain, hitIndex, kit) {
  const splash = dmg * (kit?.splash || MORTAR_SPLASH_DMG), wide = MORTAR_SPLASH_R * (kit?.blast || 1);
  if (!(splash > 0)) return;
  for (let ci = w.chains.length - 1; ci >= 0; ci--) {
    const ch = w.chains[ci];
    if (!ch) continue;
    for (let i = ch.segs.length - 1; i >= 0; i--) {
      if (ci === hitChain && i === hitIndex) continue;
      const p = segPos(w.path, w.pathLen, ch, i);
      if (p.off) continue;
      if (Math.hypot(p.x - x, p.y - y) <= wide) damageSeg(w, ci, i, splash);
    }
  }
  w.fx.burst(x, y, GUN_TYPES.mortar.col, 10);
}

/** Split a chain at index `i`, which has just been removed. The head-side
 *  portion carries on; the tail-side portion grows its own head and becomes an
 *  independent snake. Returns true if the split happened. */
export function splitChain(w, ci, i) {
  const ch = w.chains[ci];
  if (!ch) return false;
  if (w.chains.length >= MAX_CHAINS) return false;
  if (ch.split) return false;                       // one split per chain
  const tail = ch.segs.slice(i);
  const front = ch.segs.slice(0, i);
  if (front.length < 2 || tail.length < 2) return false;

  // the tail's leading segment becomes a head, at head stats for this wave
  const H = KIND.head;
  const hhp = Math.max(1, Math.round(H.hp * hpScale(w.wave)));
  tail[0] = { id: nextSegId(), kind: 'head', hp: hhp, maxhp: hhp, r: H.r, flash: 0, deflect: 0 };

  ch.segs = front;
  ch.split = true;

  // the new chain starts where the tail already was, so nothing teleports
  w.chains.splice(ci + 1, 0, {
    segs: tail,
    s: ch.s - i * ch.spacing,
    speed: ch.speed,
    spacing: ch.spacing,
    recoil: 0,
    split: true,
  });
  return true;
}

/* ---------- the head ----------

   The head sits at index 0, which is the *leading* segment: the first thing to
   reach the floor and the closest target to the battery. So making a head kill
   destroy the whole chain, on its own, would have made the easiest shot on the
   board an instant win and left recoil, mid-chain cutting, splitters and
   shielded flanking pointless.

   Instead the body armors the head, so stripping the chain is what opens the
   head up — but a committed battery can attempt an early decapitation for a
   large payoff. That makes the head a risk/reward decision rather than a
   shortcut, and killing it does end the whole snake.

   **The divisor is sublinear, and that is the whole point.** It was a flat
   `1/(1+bodyLeft)` until v36, so the penalty scaled with chain length — and
   late waves are long. Measured against the time a column actually gives you
   before it breaches, decapitation stopped being reachable around wave 18 for
   anything but a maxed battery and was gone entirely by wave 45. The mechanic
   died exactly where a command ship reaching the floor hurts most.

   At `^0.7` the ladder is (standard guns, full chain, vs the breach window):

     build              w10    w18    w30    w45
     2 mounts, tier 2   13s ✓  22s ✗  29s ✗  39s ✗    never, past the opening
     3 mounts, tier 3    7s ✓  13s ✓  17s ✓  23s ✗    the committed build
     4 mounts, tier 4    6s ✓  11s ✓  13s ✓  17s ✓    reliably
     6 mounts, tier 5    3s ✓   9s ✓   8s ✓  19s ✗

   **What gates decapitation is feasibility, not efficiency**, and that was
   already true before this change. Measured in real play, aiming at the head
   killed the chain *faster* than fighting it whenever it was possible at all —
   13s against 14s at wave 10 under the old linear divisor. Clearing the body
   was never the efficient route; it was the only available one. Decapitation
   also pays out every segment still attached, so the price of the attempt is
   the battery it takes to land it inside the window, and nothing else. If that
   ever needs a real counterweight, cut the payout rather than the damage — a
   fast kill that forfeits the column's scrap is a trade; a slow one nobody can
   land is just a dead mechanic.

   Two things measured along the way, worth not re-learning: **convergence is
   what makes a decapitation possible at all** (8.2s with it, 57.5s without, at
   wave 18), and **the railgun is the wrong tool** despite what this comment
   used to claim — its slow rate and wasted pierce make it worse on a single
   target than the plain cannon (25.9s against 8.2s). Rail's edge is
   `railBonus` against hardened hulls, which is a different job. */

/** Tuned by measuring decapitation time against the breach window at several
 *  waves and build depths — see the table above. Toward 1 the mechanic dies
 *  late; toward 0.5 a two-mount opening battery decapitates at wave 30, which
 *  makes the body pointless. */
export const HEAD_ARMOR_EXP = 0.7;

/** Fraction of normal damage the head takes with `bodyLeft` segments behind it.
 *  1 at full exposure, falling away steeply — but sublinearly, so a long chain
 *  protects more than a short one without ever making the head immune. */
export function headDamageFactor(bodyLeft) {
  return 1 / (1 + Math.pow(Math.max(0, bodyLeft), HEAD_ARMOR_EXP));
}

/* ---------- hit-stop ----------

   Freezing the world for a few frames on a kill is good juice on *one* kill and
   ruinous on twenty. `step` returns early while `hitStop` is live, so every
   grant is ~3 frames at 60Hz in which nothing moves while `draw` keeps running.
   Each kill used to re-arm it, and sustained fire into a dense column kills
   several times a second — measured at **19.2% of all frames frozen** over a
   25s wave-20 engagement, arriving as a stall/run stutter. That is the reported
   "choppy when squares are destroyed in mass", and note that merely *firing*
   never sets it at all, which is exactly what the report said too.

   So a grant now has a refractory period: a volley that kills eight craft gets
   one freeze, not eight. A major stop (a command ship) ignores the refractory,
   because that is the one kill in the game worth interrupting for. */
export const HITSTOP_SMALL = 0.028;
export const HITSTOP_BIG = 0.055;
export const HITSTOP_MAJOR = 0.12;
export const HITSTOP_REFRACTORY = 0.45;

/** Ask for a freeze. Minor requests are dropped while one is still cooling. */
export function requestHitStop(w, dur) {
  if (dur < HITSTOP_MAJOR && w.hitStopCool > 0) return false;
  w.hitStop = Math.max(w.hitStop, dur);
  w.hitStopCool = HITSTOP_REFRACTORY + dur;
  return true;
}

/** Destroy a whole chain at once, paying out every segment still on it. Used
 *  when the head dies: the body dies with it, and it all scores. */
function decapitate(w, ci) {
  const ch = w.chains[ci];
  if (!ch) return false;
  let score = 0, scrap = 0;
  /* One burst per *surviving segment* at 10 bits each meant a full 78-craft
     chain threw ~780 particles from a single kill, in one synchronous loop.
     None of that reads as detail at 3px a bit — it reads as one big flash
     either way — so the chain bursts thinly and the head gets the fat one. */
  for (let j = 0; j < ch.segs.length; j++) {
    const s = ch.segs[j];
    const K = KIND[s.kind];
    score += K.score; scrap += K.scrap;
    const p = segPos(w.path, w.pathLen, ch, j);
    if (!p.off) w.fx.burst(p.x, p.y, K.col, 3);
  }
  const hp = segPos(w.path, w.pathLen, ch, 0);
  if (!hp.off) w.fx.burst(hp.x, hp.y, KIND.head.col, 26);
  w.score += score;
  w.scrap += scrap;
  w.fx.push('COMMAND SHIP DOWN +' + score, hp.x, hp.y, KIND.head.col);
  requestHitStop(w, HITSTOP_MAJOR);
  w.shake = Math.max(w.shake, 0.6);
  w.chains.splice(ci, 1);
  return true;
}

/** Apply damage. Returns true if the segment died. `shot` is optional (the
 *  bomb call site has none) — only used to check `railBonus` against the
 *  gun that fired, everything else about damage is unaffected by it. */
export function damageSeg(w, ci, i, dmg, shot) {
  const ch = w.chains[ci];
  if (!ch) return false;
  const seg = ch.segs[i];
  if (!seg) return false;

  // the railgun is simply the efficient tool against a hardened hull — a
  // damage bonus, not a resistance any other gun lacks. Independent of the
  // head-shielding logic below and of `shielded`'s frontal deflection, which
  // the ion cannon bypasses entirely at the collision-loop call site instead.
  const K0 = KIND[seg.kind];
  if (K0.railBonus && shot?.gun === 'rail') dmg *= K0.railBonus;
  if (seg.shorted > 0) dmg *= SHORT_BRITTLE;

  /* Range falloff, applied at impact rather than at fire time — `shot.dmg` is
     fixed when the round leaves the barrel, and how far it then flew is only
     known here. Splash (bomb, mortar burst) passes no shot and is unaffected:
     it detonates where it lands, so distance from the battery is not a property
     it has. This is what the Optics branch buys back. */
  if (shot && shot.depth) dmg *= falloff(shot.travelled || 0, shot.reach, shot.depth);

  // the head is shielded by whatever body is still behind it
  if (seg.kind === 'head') {
    const bodyLeft = ch.segs.length - 1;
    if (bodyLeft > 0) {
      dmg *= headDamageFactor(bodyLeft);
      // reuse the shielded plates' flash field so the shell can show the hit
      // being absorbed — otherwise a shot on a protected head looks like a bug
      seg.deflect = 0.12;
    }
  }

  seg.hp -= dmg;
  seg.flash = 0.12;
  if (seg.hp > 0) return false;

  // a downed head takes the whole snake with it, body and all
  if (seg.kind === 'head') return decapitate(w, ci);

  const K = KIND[seg.kind];
  const pos = segPos(w.path, w.pathLen, ch, i);
  w.score += K.score;
  w.scrap += K.scrap;
  w.fx.burst(pos.x, pos.y, K.col, 14);
  w.fx.push('+' + K.score, pos.x, pos.y, K.col);

  // juice: bigger targets stop the world for longer
  requestHitStop(w, seg.maxhp >= 6 ? HITSTOP_BIG : HITSTOP_SMALL);
  w.shake = Math.max(w.shake, seg.maxhp >= 6 ? 0.32 : 0.16);

  if (seg.kind === 'volatile') {
    // splash scales with the wave alongside segment hp, or the chain reaction
    // would quietly stop mattering once segments carry 4x the health
    const splash = 3 * hpScale(w.wave);
    for (const j of [i - 1, i + 1]) {
      if (ch.segs[j]) { ch.segs[j].hp -= splash; ch.segs[j].flash = 0.12; }
    }
    w.fx.burst(pos.x, pos.y, '#e0503c', 26);
  }

  // `drops` off is an experiment — see createWorld. Everything downstream
  // (stepPickups, the catch band, the pickup rendering) is already gated on
  // `pickups.length`, so this one line is the whole switch.
  if (K.carries && w.drops) {
    // most carriers come up empty now — see DROP_CHANCE
    const kind = rollDrop(w);
    if (kind) spawnPickup(w, pos.x, pos.y, kind);
  }

  ch.segs.splice(i, 1);
  /* Stale after the splice — stepShots rebuilds it lazily.

     Do not "optimise" this into `ch._pos.splice(i, 1)`. It looks equivalent and
     is not: a segment's position is derived from its *index* (`s - i*spacing`),
     so removing a middle segment shifts every segment behind it forward by one
     spacing. Measured on a 47-segment chain, splicing the cache left 19 of the
     46 survivors at the wrong position. That closing-up is real motion — it is
     what `recoilGain` below is compensating for — so the rebuild is doing work,
     not wasting it. */
  ch._pos = null;

  /* A splitter pays no recoil — instead the chain comes apart and the tail
     grows its own head. That is the trade: you lose the time a normal cut
     would have bought, and gain a second snake. */
  if (K.splits && splitChain(w, ci, i)) {
    w.fx.push('SPLIT', pos.x, pos.y, K.col);
    w.fx.burst(pos.x, pos.y, K.col, 22);
  } else {
    ch.recoil += recoilGain(ch.spacing, i, ch.segs.length, shot?.r);
  }

  if (ch.segs.length === 0) w.chains.splice(ci, 1);
  return true;
}

/* ---------- simulation step ---------- */

export function stepChains(w, dt) {
  const frozen = hasEffect(w, 'freeze');
  for (const ch of w.chains) {
    if (frozen) {
      for (const s of ch.segs) {
        s.flash = Math.max(0, s.flash - dt);
        if (s.shorted > 0) s.shorted = Math.max(0, s.shorted - dt);
        const K = KIND[s.kind];
        if (K.regen && !(s.shorted > 0) && s.hp < s.maxhp) s.hp = Math.min(s.maxhp, s.hp + K.regen * dt);
      }
      continue;
    }
    /* Recoil stops at the top of the board. A chain still further back than
       that (a second command ship, a split tail) stays where it is: clamping it
       to the edge would pull it forward onto the craft ahead. */
    const back = Math.min(ch.s, -40);
    if (ch.recoil > 0) {
      const pay = Math.min(ch.recoil, ch.speed * RECOIL_RATE * dt);
      ch.recoil -= pay;
      ch.s -= pay;
    } else {
      ch.s += ch.speed * dt;
    }
    ch.s = Math.max(ch.s, back);
    for (const s of ch.segs) {
      s.flash = Math.max(0, s.flash - dt);
      if (s.deflect > 0) s.deflect = Math.max(0, s.deflect - dt);
      if (s.shorted > 0) s.shorted = Math.max(0, s.shorted - dt);
      const K = KIND[s.kind];
      // regenerators claw back damage, but never past their cap
      if (K.regen && !(s.shorted > 0) && s.hp < s.maxhp) s.hp = Math.min(s.maxhp, s.hp + K.regen * dt);
    }
  }
}

/** Craft an incendiary round has set alight. Walked backwards: a craft that
 *  burns out leaves the column, and a command ship takes all of it. */
export function stepBurn(w, dt) {
  for (let ci = w.chains.length - 1; ci >= 0; ci--) {
    const segs = w.chains[ci].segs;
    for (let i = segs.length - 1; i >= 0; i--) {
      const s = segs[i];
      if (!s || !(s.burn > 0)) continue;
      s.burn = Math.max(0, s.burn - dt);
      const { flash, deflect } = s;
      const died = damageSeg(w, ci, i, s.burnDps * dt);
      s.flash = flash; s.deflect = deflect;      // a burn is not a hit: no blink
      if (died && w.chains[ci]?.segs !== segs) break;
    }
  }
}

/** Do something to craft picked by id, since each death moves the others. */
function hurtById(w, ids, dmg) {
  for (const id of ids) {
    for (let ci = w.chains.length - 1; ci >= 0; ci--) {
      const i = w.chains[ci].segs.findIndex(s => s.id === id);
      if (i >= 0) { damageSeg(w, ci, i, dmg); break; }
    }
  }
}

/** What a kit adds when a round lands. `ids` were read before the hit, because
 *  the craft it hit may be gone by now. */
function kitLanded(w, kit, seg, at, dmg, near) {
  if (kit.burns && seg.hp > 0) {
    // the hotter of the two fires, never both: rapid hits keep it lit, not stacked
    seg.burnDps = Math.max(seg.burn > 0 ? seg.burnDps : 0, dmg * BURN_SHARE);
    seg.burn = BURN_TIME;
  }
  if (kit.shorts && seg.hp > 0) seg.shorted = SHORT_TIME;
  if (kit.arcs) {
    for (const n of near) w.fx.arc?.(at.x, at.y, n.x, n.y);
    hurtById(w, near.map(n => n.id), dmg * ARC_SHARE);
  }
  if (kit.bomblets) {
    for (const n of near) w.fx.burst(n.x, n.y, GUN_TYPES.mortar.col, 6);
    hurtById(w, near.map(n => n.id), dmg * BOMBLET_SHARE);
  }
}

/** The craft a kit will reach besides the one hit. */
function kitReach(w, kit, ci, i, at) {
  const ch = w.chains[ci];
  if (kit.bomblets) {
    return kit.bomblets.map(d => i + d).filter(j => ch.segs[j])
      .map(j => ({ id: ch.segs[j].id, ...segPos(w.path, w.pathLen, ch, j) })).filter(p => !p.off);
  }
  if (!kit.arcs) return [];
  const near = [];
  w.chains.forEach((c, k) => c.segs.forEach((s, j) => {
    if (k === ci && j === i) return;
    const p = c._pos?.[j] || segPos(w.path, w.pathLen, c, j);
    const d = Math.hypot(p.x - at.x, p.y - at.y);
    if (!p.off && d <= ARC_RADIUS) near.push({ id: s.id, x: p.x, y: p.y, d });
  }));
  return near.sort((a, b) => a.d - b.d).slice(0, kit.arcs);
}

/** Request fire. Any ready gun shoots now; the request is remembered so guns
 *  still cooling loose the moment they clear. A tap never feels dropped. */
export function queueShot(w) {
  const b = w.battery;
  const anyReady = b.guns.some(g => g.locked <= 0 && g.cool <= 0);
  if (anyReady) { fire(w); b.queued = true; return true; }
  // nothing ready right now, but remember the intent
  b.queued = b.guns.some(g => g.locked <= 0);
  return false;
}

export function stepCannon(w, dt, firing) {
  const b = w.battery;
  for (const g of b.guns) {
    g.cool = Math.max(0, g.cool - dt);
    g.locked = Math.max(0, g.locked - dt);
    if (kitOf(g)?.spin) g.spin = clamp((g.spin || 0) + (firing && !g.locked ? dt / SPIN_UP : -dt), 0, 1);
    // each mount cools at its own Chamber tier — a gun you have invested in
    // recovers faster than the one beside it, which is the whole point
    const rate = (g.locked > 0 ? HEAT_COOL_LOCKED : HEAT_COOL) * stats(w, g).cool;
    g.heat = clamp(g.heat - rate * dt, 0, 1);
  }
  b.clock += dt;
  // expire stale convergence records
  for (const id of Object.keys(b.lastHitAt)) {
    if (b.clock - b.lastHitAt[id] > CONVERGE_WINDOW) delete b.lastHitAt[id];
  }

  if (firing) fire(w);
  else if (b.queued) {
    // drain the queue onto any gun that has come ready
    if (b.guns.some(g => g.locked <= 0 && g.cool <= 0)) fire(w);
    if (b.guns.every(g => g.cool > 0 || g.locked > 0)) b.queued = false;
  }
}

/* A round with pierce left in it hits harder, by this much of its damage for
   each craft it could still go through, and loses that as it goes. So pierce is
   worth something against the craft in front of you as well as the ones behind.
   Tuned so a battery clears waves as fast as it did when a piercing round hit
   one craft several times over, which the whole health curve was built on. */
export const PIERCE_WEIGHT = 0.4;
const roundHit = (p) => p.dmg * (p.through ? 1 : 1 + PIERCE_WEIGHT * (p.pierce || 0));

/** A round left the board. That is a miss only if it never hit anything: one
 *  that went through a craft first has done its job, and must not cost the
 *  streak that a round stopping in the same craft would have kept. */
const leftBoard = (w, p) => { if (!p.seen) registerMiss(w); };

/** A round has hit `what`: does it carry on? One that does remembers it, so its
 *  pierce is spent on the *next* craft. Without that a round was still inside
 *  the craft it had hit on the following frame, and hit it again. */
function pierceOn(p, what) {
  if (!p.through && !(p.pierce > 0)) return false;
  if (!p.through) p.pierce--;
  (p.seen ??= new Set()).add(what);
  return true;
}

export function stepShots(w, dt) {
  const { W, H } = w.L;
  // Chains move every frame (stepChains runs before this), so last frame's
  // cached positions are stale even without a splice — every chain's cache
  // has to start the frame invalidated. Splices mid-frame (a death, or a
  // splitter's split) invalidate again below, since a chain can be hit more
  // than once in the same frame.
  for (const ch of w.chains) ch._pos = null;
  for (let k = w.shots.length - 1; k >= 0; k--) {
    const p = w.shots[k];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.travelled = (p.travelled || 0) + Math.hypot(p.vx, p.vy) * dt;
    // walls reflect, but only for as many bounces as Munitions allows
    const maxB = p.bounces ?? 2;
    if (p.x < 6) {
      if ((p.bounced || 0) >= maxB) { w.shots.splice(k, 1); leftBoard(w, p); continue; }
      p.x = 6; p.vx *= -1; p.bounced = (p.bounced || 0) + 1;
    }
    if (p.x > W - 6) {
      if ((p.bounced || 0) >= maxB) { w.shots.splice(k, 1); leftBoard(w, p); continue; }
      p.x = W - 6; p.vx *= -1; p.bounced = (p.bounced || 0) + 1;
    }
    if (p.y < -20 || p.y > H + 20) { w.shots.splice(k, 1); leftBoard(w, p); continue; }

    // a shot can claim a pickup mid-air
    let claimed = false;
    for (let q = w.pickups.length - 1; q >= 0; q--) {
      const pu = w.pickups[q];
      if (Math.hypot(p.x - pu.x, p.y - pu.y) < pu.r + p.r) {
        /* A hit knocks a crate open a little further; the round that lands the
           last one claims it, and says which mount earned it. The shot is spent
           either way — that is the cost of prising one open. */
        pu.hits = (pu.hits ?? 1) - 1;
        pu.flash = 0.12;
        w.shots.splice(k, 1);
        claimed = true;
        if (pu.hits <= 0) {
          w.bombAt = { x: pu.x, y: pu.y };
          applyPowerup(w, pu.kind, p.mount);
          w.bombAt = null;
          w.pickups.splice(q, 1);
        }
        break;
      }
    }
    if (claimed) continue;

    /* A lobbed round is *over* the column for the first stretch of its flight,
       so nothing can be hit until it comes back down. That is what "reaches
       over the front rank" means, and until now it meant nothing at all: the
       mortar set `arc: true` on its shots and no code anywhere read it, so a
       mortar round behaved exactly like a cannon round with a slow, heavy
       description attached.
       Implemented as an arming distance rather than a real parabola because
       the board is top-down — there is no third axis to arc through, and
       "cannot hit anything for the first N pixels" is the same rule a lob
       actually gives you. The shell draws the height that isn't in the model. */
    if (p.arc && p.travelled < MORTAR_ARM) continue;

    /* The escort intercepts before the column does — that is the whole of what
       it is for. A mote is small, so getting a round past one is a matter of
       aim and of timing the figure-eight rather than of luck, but a round that
       does meet one is spent on it exactly as if it had met a segment: pierce
       carries through, everything else stops here. */
    let ate = false;
    for (let q = w.swarm.length - 1; q >= 0; q--) {
      const m = w.swarm[q];
      if (m.off || p.seen?.has(m)) continue;
      if (Math.hypot(p.x - m.x, p.y - m.y) < SWARM_R + p.r + w.assistR) {
        registerHit(w);
        damageSwarm(w, q, roundHit(p));
        if (!pierceOn(p, m)) { w.shots.splice(k, 1); ate = true; }
        break;
      }
    }
    if (ate) continue;

    let hit = false;
    outer:
    for (let ci = w.chains.length - 1; ci >= 0; ci--) {
      const ch = w.chains[ci];
      // Every shot checks every segment, and segPos does an O(log n) path
      // lookup — with 5 guns + spread stacking shots, that product was the
      // choppiness at high wave counts. Positions are cached per chain and
      // reused across shots within the frame; damageSeg invalidates the
      // cache whenever it splices ch.segs (a death, or a splitter's split),
      // so a stale index never survives past the mutation that caused it.
      if (!ch._pos) ch._pos = ch.segs.map((_, si) => segPos(w.path, w.pathLen, ch, si));
      for (let i = ch.segs.length - 1; i >= 0; i--) {
        const seg = ch.segs[i];
        const sp = ch._pos[i];
        if (sp.off || p.seen?.has(seg.id)) continue;
        if (Math.hypot(p.x - sp.x, p.y - sp.y) < seg.r + p.r + w.assistR) {
          const heading = segHeading(w.path, w.pathLen, ch, i);
          // the ion cannon bypasses shielded's frontal-arc deflection outright —
          // it hits from any angle, which is what makes it the answer for
          // shielded rather than just another gun a player has to flank with
          if (p.gun !== 'ion' && isDeflected(seg, heading, p.vx, p.vy)) {
            // glances off the plate: the shot bounces away and the streak
            // survives, since the player did make contact
            seg.deflect = 0.15;
            const m = Math.hypot(p.vx, p.vy) || 1;
            const nx = -heading.x, ny = -heading.y;
            const d = (p.vx * nx + p.vy * ny) / m;
            p.vx -= 2 * d * nx * m; p.vy -= 2 * d * ny * m;
            p.x = sp.x + nx * (seg.r + p.r + 1);
            p.y = sp.y + ny * (seg.r + p.r + 1);
            w.fx.burst(sp.x, sp.y, KIND.shielded.ring, 6);
            break outer;
          }
          registerHit(w);
          /* Convergence: if another shot struck this same segment within the
             window, both count as focused fire and hit harder. The bonus is
             silent now — it used to push a "FOCUS" floater, which with five
             guns firing fired on most kills and became noise rather than
             information. The bonus itself is unchanged. */
          const b = w.battery;
          let dmg = roundHit(p);
          if (b.lastHitAt[seg.id] !== undefined &&
              b.clock - b.lastHitAt[seg.id] <= CONVERGE_WINDOW) {
            dmg *= 1 + CONVERGE_BONUS;
          }
          b.lastHitAt[seg.id] = b.clock;
          const kit = kitOf({ type: p.gun, kit: p.kit });
          const near = kit ? kitReach(w, kit, ci, i, sp) : null;
          damageSeg(w, ci, i, dmg, p);
          // a mortar round bursts, so the rank it reached over takes some too
          if (p.gun === 'mortar') mortarBurst(w, sp.x, sp.y, dmg, ci, i, kit);
          if (kit) kitLanded(w, kit, seg, sp, dmg, near);
          if (!pierceOn(p, seg.id)) { w.shots.splice(k, 1); hit = true; }
          break outer;
        }
      }
    }
    if (hit) continue;
  }
}

export function checkBreach(w) {
  for (const ch of w.chains) {
    for (let i = 0; i < ch.segs.length; i++) {
      const sp = segPos(w.path, w.pathLen, ch, i);
      if (!sp.off && sp.y >= w.L.FLOOR) return true;
    }
    // head ran off the end of the path entirely
    if (ch.segs.length && ch.s >= w.pathLen) return true;
  }
  return false;
}

export function breach(w) {
  // a shield charge eats the breach entirely
  if (w.shieldCharges > 0) {
    w.shieldCharges--;
    w.fx.push('SHIELD HELD', w.cannon.x, w.cannon.y - 70, '#e6e9e2');
    w.shake = Math.max(w.shake, 0.4);
    w.battery.streak = 0; w.battery.od = 0; w.battery.queued = false;
    spawnWave(w);
    return;
  }
  /* One breach ends the run. There are no lives any more: what a run is worth
     is banked as research and you start again, which makes this a roguelike
     loop rather than a three-strikes one.

     This reverses 2026-08-05 ("a breach opens the shop, and the same wave comes
     back") and takes the `retry` flag with it. That decision existed to solve
     "scrap earned off the column that broke through has nowhere to go" — which
     stops being a problem when the breach ends the run, since the scrap dies
     with it and what carries forward is research instead.

     Shield charges still eat a breach above, and that is now the only thing
     that can: they are the run-saver, which is most of why they are worth
     catching and why they cap at three. */
  w.shake = Math.max(w.shake, 0.7);
  w.breaches++;
  w.battery.streak = 0; w.battery.od = 0; w.battery.queued = false;
  for (const g of w.battery.guns) g.heat = 0;
  w.running = false;
  w.over = true;
}

export function step(w, dt, firing = false) {
  /* Nothing happens behind the shop. A run resumed there arrives marked
     running, and stepping it would clear the empty wave again and pay its
     bonus on every reload. */
  if (w.shopOpen) { w.running = false; return; }
  /* The refractory timer runs on wall time, frozen frames included — otherwise
     a freeze would hold its own cooldown open and the next kill would always
     be granted, which is the behaviour this exists to stop. */
  if (w.hitStopCool > 0) w.hitStopCool = Math.max(0, w.hitStopCool - dt);
  // hit-stop: freeze the world briefly on a kill for impact
  if (w.hitStop > 0) {
    w.hitStop = Math.max(0, w.hitStop - dt);
    if (w.shake > 0) w.shake = Math.max(0, w.shake - dt * 2);
    return;
  }
  if (w.shake > 0) w.shake = Math.max(0, w.shake - dt * 2);

  stepCannon(w, dt, firing);
  stepPickups(w, dt);
  stepChains(w, dt);
  stepBurn(w, dt);
  stepSwarm(w, dt);
  stepShots(w, dt);

  for (let i = w.bits.length - 1; i >= 0; i--) {
    const b = w.bits[i];
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 260 * dt;
    if (b.life <= 0) w.bits.splice(i, 1);
  }
  for (let i = w.floaters.length - 1; i >= 0; i--) {
    const f = w.floaters[i];
    f.life -= dt; f.y -= 26 * dt;
    if (f.life <= 0) w.floaters.splice(i, 1);
  }

  if (checkBreach(w)) { breach(w); return; }

  if (w.chains.length === 0 && !w.waveClear) {
    w.waveClear = true; w.clearTimer = 1.1;
    // clearing without losing a life is worth a bonus, scaled by wave
    w.score += 200 + w.wave * 50;
    const bonus = setPieceBonus(w.wave);
    if (bonus) {
      w.scrap += bonus;
      w.fx.push(`${waveTheme(w.wave).name.toUpperCase()} BROKEN  +${bonus} SCRAP`, w.L.W / 2, w.L.H * 0.4, '#ffd9a8');
    }
  }
  if (w.waveClear) {
    w.clearTimer -= dt;
    if (w.clearTimer <= 0) {
      // hand control back to the player to spend scrap before the next wave
      w.waveClear = false;
      w.shopOpen = true;
      w.running = false;
    }
  }
}

/** Leave the shop and put the next wave on the board. Always an advance now —
 *  the shop can only be reached by clearing, since a breach ends the run. */
export function nextWave(w) {
  w.shopOpen = false;
  w.wave++;
  spawnWave(w);
  w.running = true;
}
