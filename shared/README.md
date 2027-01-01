# shared/

Cross-game code, extracted from the game shells once they had genuinely
duplicated it (not designed up front — see [docs/DECISIONS.md](../docs/DECISIONS.md)).

- **[cabinet.css](cabinet.css)** — the two cabinet pages, and `cards/` the scenes on
  their cards (`tools/shoot-cards.mjs`).
- **[theme.css](theme.css)** — the cabinet look: palette, page reset, header,
  `#stage`, `#banner`, buttons, footer, media queries. Every shell links it and
  then adds only its own rules. Per-game variation goes through the custom
  properties (`--accent`, `--accent-hot`, `--accent-ink`, `--board-max`) rather
  than redeclaring rules. Also declares the `@font-face` rules.
- **[fonts/](fonts/)** — self-hosted WOFF2 files, so the games render offline.
  See [fonts/README.md](fonts/README.md) for provenance and OFL licensing.
- **[fit.js](fit.js)** — `makeFit({ canvas, stage, board, extra })` sizes a
  fixed-ratio board into the space left on screen, and wires the
  resize/orientation listeners. `board` is read on every fit. `extra` reserves
  room for furniture outside `#shell`.
- **[audio.js](audio.js)** — `makeAudio()` synthesizes all sound effects with
  WebAudio (no files). Guarded against no-AudioContext environments and
  remembers mute in localStorage; the mute *button* now lives in `menu.js`.
- **[scores.js](scores.js)** — `best()` / `submit()` for local personal bests, and
  `resultHtml()`, which words every game's end screen.
- **[menu.js](menu.js)** — `makeMenu({ stage, audio, title, rows, notes, lore, onLevels, extra, effects })`,
  the single corner button + panel every game uses for pause, mute, and
  instructions. Replaced three separate always-visible buttons (`pause.js`,
  `help.js`, and `audio.js`'s old `mountAudioToggle`) that overlapped tappable
  board area. Opening the panel pauses the run — shells still gate their frame
  loop on the returned `{ paused, pause(), resume(), toggle() }`, unchanged
  from the old `pause.js` contract. `onLevels` is optional; only Hull Breach
  passes it, to add a "Levels" entry.
- **[backdrop.js](backdrop.js)** — `makeBackdrop(ctx, W, H)` returns `(key, paint)`: static scenery painted once to its own canvas and repainted only when `key` changes. Also `seeded` (painters must not use `Math.random`) and `fadeSides`.
- **[backdrop.js](backdrop.js) `makeSprites(ctx, scale)`** returns `blit(key, half, x, y, paint, k)`: a machine painted once per key, then stamped. Draws live where there is no second canvas.
- **[machines.js](machines.js)** — the parts Flak Battery's and Choke Point's machines are built from: plates, bolts, vents, tubes, and the two bodies, `hull` (invaders) and `orb` (defenders).
- **[fx.js](fx.js)** — `makeFx({ reduce, gravity })` gives particles, score floaters (`text`, gated by the caller on `prefs.numbers`) and a
  screen-flash value. Used by every game but Flak Battery. **Flak Battery does not
  use it**: its bits and floaters live on the world object and are stepped
  inside its engine, which predates this module and wasn't worth churning.
- **[version.js](version.js)** — one app-wide `BUILD` string, shown in every
  help panel and on the cabinet. Kept in lockstep with `sw.js`'s
  `CACHE_VERSION` by [version.test.js](version.test.js).
- **[resume.js](resume.js)** — storage for mid-run saves. The *engines* own what
  a snapshot is (`snapshot`/`hydrate`); this only handles keys, build-stamping
  and the fact that localStorage may throw. Used by Flak Battery, Hull Breach,
  Choke Point, Airburst and Shield Wall; **not** Feedline or Bulkhead, which are one-life.
- **[glow.js](glow.js)** — the vector/CRT art primitives: `glowStroke` (the
  multi-pass emissive stroke everything else is built on), `glowDot`, `inkDot`,
  `extrude`/`extrudeDisc`/`extrudeRect`, `fadeFrame` and `scanlines`. Piloted on
  Feedline and Choke Point. Five things to know before using it:
  - **Static content accumulates** under `fadeFrame`, settling at roughly
    `1/fade` times the alpha you wrote — a grid drawn at 0.5 ends up looking
    like 1.5. Write static alphas about a third of what you want.
  - **Extrusion suits discrete objects on a dark board**, not the tip of an
    already-glowing form: it fills a dark body before rimming it, which on the
    end of a glowing tube punches a visible hole — which is what happened to
    Feedline's head when it was still a disc.
  - **`glowDot`'s `r` is the solid core**, with the halo spreading outside it.
    An earlier version put the only full-alpha pass at `r * 0.5`, so callers got
    a dot half the size they asked for wrapped in haze — legible on a desktop,
    genuinely hard to spot on a phone. If a glowing object needs to be *found*
    rather than just seen, give it a near-white inner dot as well; Feedline's
    food does.
  - **Additive compositing cannot darken.** `glowStroke` and `glowDot` are
    additive, so a dark color passed to either *brightens* what is underneath.
    Anything meant to be darker than its surroundings — a recessed channel, a
    shadow, a pupil — must be painted with the normal composite (`inkDot`, or a
    plain stroke/fill). Choke Point's path glowed like a lit ribbon until
    this was understood, and Feedline's pupils are `inkDot` for the same reason.
  - **Invaders are cubes, defenders are spheres**, absolutely and everywhere —
    `cube()` draws the former. Shape alone tells you which side something is on,
    which is what keeps a busy board readable, so there is no "sort of rounded"
    middle ground. The exception that proves it: Hull Breach's bricks stay
    rectangular *plates* rather than becoming squares, because they are hull
    armor rather than craft.

Deliberately *not* shared: the banner show/hide logic. It looked like a
duplicate, but Flak Battery's variant hides a legend and two hint
paragraphs, so sharing it would mean a config-heavy wrapper around about six
lines per game.

Also not shared: the engines' `step()` signatures. Those differ per game on
purpose — see [CLAUDE.md](../CLAUDE.md).
