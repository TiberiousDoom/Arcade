# Bulkhead — architecture notes

Design notes for `games/bulkhead/`, loaded when Claude Code works in this directory. The root [CLAUDE.md](../../CLAUDE.md) keeps the rules that break things; this file has the reasoning and the model. Past decisions are in [docs/DECISIONS.md](../../docs/DECISIONS.md) (2026-12-27 for this game's design).

The classics cabinet's falling-block game: plates drop into an open hull, and a full row welds shut. **It must not look like Tetris** (the look is protected, the mechanic is not); the art rules below are how, so don't relax them for looks.

- **[engine.js](engine.js)** — grid model; the engine owns the clock, as in Feedline, because pace is the difficulty curve.
  - **The seam**: `step(w, dt)` reads no input. The shell calls `move`, `turn`, `lower` and `drop`, and each returns whether it did anything. All four refuse while `w.weld` is running.
  - **The well is 11x22**, plus a side column (`SIDE`) for the next plate and the sea gauge. The well alone runs out of height first on a phone, so the column costs no cell size.
  - **`w.grid` holds plate ids**: 0 empty, positive a placed plate, negative a flooded row. The ids are what let the shell draw one outline per plate. **Bump `w.rev` whenever the grid changes**, or the shell keeps showing its cached picture.
  - **Plates** (`PLATES`) are 3 to 5 cells, each with the depth it is first dealt at (`from`). Dealt from a shuffled bag, one of each open plate. No plate is longer than four, so four rows is the most one can weld (`WELD_SCORE`; a test pins it).
  - **The sea is the twist.** A plate that welds nothing adds one to `w.sea`; a welded row takes off `PUMP`. At `leakAt(depth)` a flooded row with one gap comes up from below. A row takes about three plates to fill, so steady welding holds it level, and stacking up for a big weld is a loan.
  - **Two random streams**: `seed` deals plates, `leakSeed` places gaps. A leak must never change which plates come next (tested).
  - **Locking**: a resting plate locks after `LOCK_DELAY`; moving or turning restarts it at most `MAX_RESETS` times, and only a new lowest row earns a fresh set. Otherwise climbing a step and falling off it again would hold a plate up for ever.
  - The run ends when a new plate has no room, a plate locks above the rim, or a flood pushes the hull over it.
- **[bulkhead.html](bulkhead.html)** — the shell. One life, score-attack, **no mid-run save** (as Feedline). Leaving the app opens the menu, which pauses.
  - **One finger, four gestures**: drag sideways slides a column per column's width; drag down lowers and never places; a flick down drops; a tap turns. A flick is judged at release on the last downward stroke **as a whole**: brisk overall, or fast at any point in it. v61 judged only the end of the stroke, where a thumb is already slowing, and a phone report followed (DECISIONS 2026-12-27). Sliding into line and flicking can be one movement, and a finger that stops first never drops.
  - **A gesture belongs to the plate it began on.** After that plate locks the same finger can still slide the next one, but not lower, turn or drop it. Each finger is its own gesture, so a second thumb can tap to turn.
  - These act on press and movement, so `shared/tap.js` does not cover them.
- **Art**: a plate is **one outline**, never tiles; rivets go only at its ends for the same reason. **Colour is state, never shape**: bright amber falling, dim once placed, sea-blue flooded, white welding, red only for the gauge near the top. The landing outline is dashed and unlit. No cubes or spheres: plates are neither side's craft.
  - The hull and the placed plates are two cached layers (`shared/backdrop.js`); the second repaints only when `w.rev` changes.
  - Everything drawn lives between the `art` markers. `node tools/art-bench.mjs bulkhead` builds **[docs/art/bulkhead-bench.html](../../docs/art/bulkhead-bench.html)**; rebuild it after any art change.
- **Tests**: [engine.test.js](engine.test.js) (board and plates → dealing → moving → falling and locking → welding → the sea → the end → full runs) and [render-test.mjs](render-test.mjs) (every gesture, keys, pausing, every plate drawn, both endings). The full-run player places plates instantly, so it checks that the rules are fair, **not** that the speed is: that needs a phone.
- **Unlock:** opens at Shield Wall wave 5 held. It is the last in the chain, so it records no progress.
