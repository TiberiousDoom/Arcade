# Decisions

Append-only log of choices worth remembering, and *why*. Newest at the bottom. Keep entries short — a sentence or two of reasoning is enough for future us to avoid re-litigating this cold. See [STATUS.md](../STATUS.md) for current state and [CLAUDE.md](../CLAUDE.md) for architecture.

> **Note on names.** The games have been renamed three times. Entries always
> use the name that was current when they were written, and are never
> rewritten — this is an append-only log of what was decided *at the time*,
> and back-dating names would make past entries claim things that were not
> true when written.
>
> **2026-07-22:** Breakout → Angle Iron, Snake → Live Wire.
>
> **2026-07-30:** all four renamed to fit the shared setting.
>
> **2026-08-02:** Drift Net → Feedline.
>
> | originally | then | then | now |
> |---|---|---|---|
> | Snake | Live Wire | Drift Net | **Feedline** |
> | — | Serpent Battery | — | **Flak Battery** |
> | — | Circuit Breaker | — | **Choke Point** |
> | Breakout | Angle Iron | — | **Hull Breach** |

## 2026-07-22 — Phone app path: PWA first, native later

Stretch goal is a phone app. Decided to target a PWA (manifest + service worker on top of the existing canvas games) rather than starting with React Native or a game engine, since the games are already touch-first and plain JS/canvas ports to a PWA with no rewrite. Revisit native wrapping (e.g. Capacitor) only if app-store distribution becomes a real requirement — Capacitor can wrap the same HTML/JS later without redoing the games.

## 2026-07-22 — Per-game engine/shell split, not one big file

New games follow Serpent Battery's pattern: a pure-logic `engine.js` (no DOM/canvas/timers) plus a thin rendering/input shell. Rejected `arcade_games.html`'s monolithic per-game-class-in-one-file approach — it's faster to prototype but isn't unit-testable the way Serpent Battery's engine is, and it already accumulated broken references (missing `shared/` files) that nothing caught because nothing tested it.

## 2026-07-22 — Real `shared/` directory, populated from actual games

Cross-game code (input handling, canvas fit-to-screen, theme, cabinet/menu shell) lives in `shared/`, but it starts empty and gets filled in as patterns emerge from real games — not designed speculatively up front. `arcade_games.html` referenced a `shared/` folder that was never built; that's the failure mode this is meant to avoid.

## 2026-07-22 — Serpent Battery migrated into `games/` first

Migrated Serpent Battery's five files into `games/serpent-battery/` as-is (no renaming) before starting any new game, so the `games/<name>/` pattern has one real, working example to point to rather than being purely aspirational. `arcade_games.html` was left at the root for now — migrating it means deciding its fate first (fix vs. rebuild vs. scrap), which is still open.

## 2026-07-22 — Documentation for long gaps between sessions

This is a solo + AI side project with potentially weeks or months between sessions. Adopted three docs: `STATUS.md` (current state, always kept fresh, read first each session), `docs/DECISIONS.md` (this file — why, not what), and `CLAUDE.md` kept to stable architecture facts only so it doesn't need touching often. No `CONTRIBUTING.md` — that convention is for external-contributor PR guidelines, which don't apply here; the "keep these docs current" rule lives in `CLAUDE.md` instead, since that file is already read every session.

## 2026-07-22 — Scrapped `arcade_games.html`, will rebuild its games fresh

Deleted the monolithic five-game cabinet rather than fixing it in place. On closer inspection it wasn't just missing a few helper files: it was carved out of a larger personal site (nav links to `index.html`/`tracker.html`, a shared `theme.css`) and its high-score feature posted to a live backend via a secret `SCRIPT_URL`/`API_TOKEN` we don't have and can't reconstruct. Resurrecting all that to keep a structure we'd already rejected (one big file, not unit-testable) wasn't worth it. The five game concepts (Breakout, Missile Command, Snake, Tetris, Space Invaders) will be rebuilt from scratch under `games/<name>/` on the engine/shell pattern if/when we want them. High-score persistence is dropped for now; revisit with a fresh backend choice later if wanted.

## 2026-07-22 — Breakout: paddle-angle steering, and input stays in the shell

Built Breakout fresh under `games/breakout/`. Two choices worth recording:

The paddle sets the ball's *angle* from where it lands (center → straight up, edges → ~60° out), and ball speed is constant for the ball's whole life. That mapping is the entire control scheme — a plain reflection would look more "physical" but leaves the player no way to aim, which is what makes Breakout a game rather than a waiting room.

Unlike Serpent Battery's `step(w, dt, firing)`, Breakout's `step(w, dt)` takes no input at all: the shell moves the paddle via `setPaddle`/`nudgePaddle` and serves via `launch()`. Pointer and keyboard controls differ enough that folding them into the engine would drag input concerns into the pure layer. The engine/shell split is the constant; the exact seam is per-game.

Deferred deliberately: no powerups (though `w.balls` is an array so multiball won't need a rewrite), no touch controls, no standalone build, and no render smoke test. All logged as open items in STATUS.md.

## 2026-07-22 — Serve over http, not file://

The game shells import `engine.js` as an ES module, which browsers block over `file://`. Added `.claude/launch.json` (an "arcade-static" preview config running `python -m http.server 8123`) and documented the plain command in CLAUDE.md, so a future session doesn't lose ten minutes to a blank page and a CORS error. Committed rather than gitignored, since it's genuinely how the games get run. `.claude/settings.local.json` stays ignored — that one is machine-local.

## 2026-07-22 — Snake: the engine owns the tick clock, and the seam is per-game

Built Snake under `games/snake/`. Its engine owns the tick accumulator (`step` fires as many ticks as have come due, `tick` is exported for tests) because in Snake the *pace is the difficulty curve* — the board speeds up with every meal — which makes it a game rule, not a rendering concern. Breakout made the opposite call: its `step(w, dt)` takes no input at all and the shell drives the paddle.

The general lesson, worth not re-litigating: **the engine/shell seam is legitimately different per game.** Serpent Battery's `step(w, dt, firing)` takes input, Breakout's takes none, Snake's owns its own clock. What all three share is the principle — pure logic, no DOM/canvas/timers, deterministic — not a common signature. Don't try to unify them into one interface during the `shared/` extraction.

Two rules inside Snake that look like bugs but aren't, and are covered by tests: the cell a tail is vacating is legal to enter (chasing your own tail must not kill you), *except* when the snake is mid-growth and the tail stays put; and `turn()` validates against the last *queued* direction rather than the current one, so a fast up-then-left jink inside a single tick isn't wrongly rejected as a reversal.

Snake also got swipe controls — the first touch input in the repo — because a grid game makes the gesture unambiguous and Snake is simply unplayable on a phone without it.

## 2026-07-22 — Headless browser rAF throttling makes visual checks unreliable

Measured `requestAnimationFrame` running at ~0.1fps in the background/headless preview browser. Games therefore appear frozen or in extreme slow motion there, and any conclusion drawn about pacing from a screenshot is wrong. The workaround (documented in CLAUDE.md): temporarily expose `window.__world`/`window.__frame` from the shell, drive frames with hand-advanced timestamps or call engine functions directly, assert on state, then strip the hook. Worth knowing that banners fire on a false→true edge inside the frame loop, so bypassing it with direct `tick()` calls skips them. The durable fix is a jsdom render test like Serpent Battery's, which is why that's still an open item for the newer games.

## 2026-07-22 — Every game is portrait-capable, following Serpent Battery

Reviewed whether the current structure actually serves the multi-game phone-app goal. Verdict: the foundation (plain JS/canvas, no framework, pure-logic engines) is right and doesn't need revisiting — it ports to a PWA with no rewrite, and deterministic engines are exactly what you want when on-device debugging is painful.

Decided each game supports **both** orientations rather than locking landscape or going portrait-only. Serpent Battery already set this precedent deliberately: `LAYOUT_TALL` adds a thumb-rest band so the player's hand never covers the play area, and wave speed is derived from path length so pacing is identical on either board. Locking landscape would have made that work dead code and put a rotate-your-phone prompt in front of a casual pick-up-and-play app; portrait-only would have meant retuning Serpent, which plays best in landscape.

Retrofit cost is low because the layouts are already parameterized: Snake's board is `COLS × ROWS × CELL` with per-cell tick pacing, so a portrait grid is nearly a constant change; Breakout derives brick width from its column count, and its one real problem — ball speed being absolute px/s rather than relative to board height — has a proven fix in Serpent's derive-speed-from-length approach.

## 2026-07-22 — Phone-readiness gaps, and the order to close them

Three things block a shippable phone app, recorded so they aren't rediscovered later:

1. **Portrait layouts** are missing from Breakout and Snake (Serpent has them). Per the decision above.
2. **All four shells load fonts from the Google Fonts CDN**, which defeats offline PWA operation — the service worker's whole purpose. Needs self-hosted or system fonts.
3. **There is no cabinet** — three unrelated pages, no menu or shared identity, so there's no "app" yet.

Agreed order: extract `shared/` first (already overdue), fold self-hosted fonts into it, then portrait layouts for Breakout and Snake, then the cabinet, then the PWA manifest and service worker. The extraction goes first specifically so portrait gets fixed once in shared CSS instead of three times in three divergent copies.

## 2026-07-22 — `shared/` extracted: theme, fit, fx — and what was left out

With three games duplicating the same shell code, extracted `shared/theme.css` (palette, reset, header, stage, banner, buttons, footer, media queries), `shared/fit.js` (`makeFit`), and `shared/fx.js` (`makeFx` — particles plus a screen-flash value). Per-game visual variation goes through CSS custom properties (`--accent`, `--board-max`, …) so shells never redeclare shared rules.

Two things were deliberately *not* extracted despite looking like duplication:

**Banner show/hide.** Serpent Battery's variant hides a legend and two separate hint paragraphs and reuses the first `<p>`; the other two just set `innerHTML` on `#hint`. Sharing it would have meant a config-heavy wrapper around roughly six lines per game — more indirection than duplication.

**Serpent Battery's particles.** Its bits and floaters live on the world object and are stepped inside its engine, predating `shared/fx.js`. Rewiring it would have touched engine semantics for purely cosmetic gain, so it keeps its own. `shared/fx.js` documents this so the inconsistency reads as a decision rather than an oversight.

## 2026-07-22 — `build.mjs` written; the standalone is generated, not hand-synced

The extraction forced this. `serpent-battery-standalone.html` must inline everything it uses, which now includes the shared stylesheet and `shared/fit.js` — and `render-test.mjs` boots the *standalone*, so leaving it hand-synced meant the render test would silently validate stale code. Wrote the `build.mjs` that had been referenced-but-missing since the first commit.

It inlines each ES module as an IIFE returning **all** top-level names, not just exported ones, because the shell reaches for a few internals (`fireGun`, `_segId`) that were never formally exported — matching what the original generator evidently did. It throws if a JS `import` survives; that guard matches `^\s*import\s` rather than a plain substring, because CSS's legitimate `@import url(...)` tripped the naive version on the first run.

Also fixed a latent Windows bug in `render-test.mjs`: it derived its path from `new URL(...).pathname`, which on Windows produces `/C:/Users/Thulsa%20Doom/...` — a leading slash and percent-encoded spaces that `fs` rejects. The render test had apparently never been run on this machine. It passes now, which is what made it possible to verify the regenerated standalone properly.

## 2026-07-22 — Fonts self-hosted from `shared/fonts/`

Replaced the Google Fonts CDN `@import` with local `@font-face` rules and two WOFF2 files. The CDN dependency meant the games could not render correctly offline, which would have made a service worker pointless.

Choices worth recording:

**Latin subset only.** That is exactly what the CDN was already serving for this content, so nothing regressed — characters outside it (`←` `→` `◀` `▶` `✸` `◈`) fell back to a system font before and still do. Shipping the other subsets would have added weight for glyphs no game uses.

**Chivo Mono as a variable font.** One 26 KB file covers all four weights the shells ask for (300/400/600/700) instead of four static files. Archivo Black is only used at 400, so it stays static. ~45 KB total.

**Base64-embedded in the standalone build.** The inlined stylesheet lands in `games/serpent-battery/`, where a relative `./fonts/...` path resolves to nothing. Rather than rewrite the paths — which would have quietly made the "standalone" file depend on the repo around it — `build.mjs` embeds them as data URIs. The standalone now loads with **zero** subresource requests, which is the first time it has genuinely lived up to its name. It costs ~63 KB (72 KB → 136 KB), a fair trade for actual portability.

Both families are SIL Open Font License 1.1, which expressly permits self-hosting; the full license text ships alongside the files as the OFL requires, and provenance is documented in `shared/fonts/README.md`.

## 2026-07-22 — Portrait layouts for Breakout and Snake

Both games gained a `LAYOUT_TALL` alongside their landscape `LAYOUT`, selected once at load with `matchMedia('(max-aspect-ratio: 4/5)')` — the same mechanism Serpent Battery already used. Selection happens at load rather than on rotation because rebuilding the board mid-run would yank it out from under the player.

**Breakout needed a floor/canvas split.** A `THUMB` band was added below the paddle, so `FLOOR = H - THUMB` is now the line a ball dies past, rather than the bottom of the canvas. The band is a thumb rest: the paddle tracks only the *horizontal* position of a finger, so resting one below the floor steers perfectly well without a hand covering the court. Verified by dragging in the band and watching the paddle follow. In landscape `THUMB` is 0, so `FLOOR === H` and nothing about the original board moved — there's a regression test pinning `PADDLE_Y` at 554.

**Ball speed is now scaled by playable height** (`levelSpeed(level, L)` multiplies by `L.FLOOR / REF_FLOOR`). Absolute px/s would have made the taller portrait board play noticeably slower and easier — the exact problem Serpent Battery solved by deriving wave speed from path length. A test asserts traversal time is identical on both layouts.

**Snake needed neither.** Its tick rate is seconds *per cell*, so reaction time per move — the whole difficulty curve — is already board-independent; a test asserts both layouts tick at the same rate. It gets no thumb band either, because steering is a flick rather than a hold, so a finger is never parked over the board.

**Aspect ratios are deliberate compromises**, not matched to a specific handset: Breakout is 1:2 and Snake ~0.53, against a modern phone's ~0.46. Matching 19.5:9 exactly would letterbox badly on a tablet or an older 16:9 device. At a 375×812 viewport these use 88% and 83% of the height respectively. The first attempt (600×900, 0.67) wasted about 230px of vertical space, which is what prompted the retune.

Safe-area insets (`env(safe-area-inset-*)`) were added to `shared/theme.css`, since neither newer game had any and the losing edge of a board should not sit under a home indicator.

**Caveat worth remembering:** all of this was tuned arithmetically and checked in an emulated viewport. Whether the boards feel right in an actual hand is untested.

## 2026-07-22 — The cabinet is plain links, not a router

`index.html` at the repo root lists the three games as cards. Deliberately a set of ordinary `<a href>` links to separate pages rather than a single-page app that swaps games in and out of one canvas.

Reasons: each game already owns its own board size, layout selection, and input wiring, so hosting them in one page would mean tearing all of that apart and rebuilding it as a lifecycle. Separate pages also mean a crash in one game cannot take the cabinet down with it, and the browser's own back button does the navigation work for free. The old scrapped `arcade_games.html` was the single-page version of this idea, and its `startGame(type)` switch is exactly the shape we moved away from.

Each game header gained a `← Arcade` link. `build.mjs` strips it when generating the standalone, because that file is meant to travel on its own where `../../index.html` resolves to nothing.

The cards carry no scores or "continue" state — that needs score persistence, which does not exist yet.

## 2026-07-22 — Targeting both app stores, which makes Apple's 4.2 bar a design constraint

Decided to aim for the App Store *and* Google Play eventually, not just a PWA. Consequences worth writing down, because they change what "finished" means:

Neither store accepts a PWA directly — both want a native binary (a signed `.ipa`, an `.aab`). So a wrapper is required eventually: Bubblewrap/TWA or Capacitor for Play, Capacitor for Apple. Costs are $99/year plus a Mac for Apple, $25 once for Google.

**Apple Guideline 4.2 (minimum functionality) is the real risk.** Apple rejects apps it considers thin or not offering a lasting experience, and simple arcade games are squarely in that zone. This reframes several items previously filed as "polish" — score persistence, audio, more games, progression — as *entry requirements* rather than nice-to-haves. Google Play is much more permissive here; if Apple were dropped, most of that pressure would go with it.

What the project already gets right, and should keep: no tracking, no ads, no accounts, no network calls at all. That makes Apple's privacy nutrition label "Data Not Collected" and Play's Data Safety form nearly empty, which is where most submission pain usually lives. No third-party SDKs to disclose. Keep it that way — adding an analytics or ads SDK later would import a whole compliance surface we currently don't have.

## 2026-07-22 — Renamed Breakout → Angle Iron, Snake → Live Wire

Renamed both games everywhere — directories, files, titles, and the `w.snake` data structure (now `w.wire`) — rather than keeping internal names that differ from published ones.

The reason is trademark exposure on store listings: "Breakout" is an Atari mark and "Snake" carries Nokia history. Gameplay itself isn't copyrightable and these are original implementations, but a *store listing name* is exactly where a complaint would land. Doing it now, with three games and no listing, costs an afternoon; doing it after publishing means migrating a live listing.

The new names follow Serpent Battery's industrial/electrical register. **Angle Iron** is a real structural steel section and names the actual mechanic — the paddle sets the ball's angle. **Live Wire** fits the electrical theme and describes what the game is: a lengthening wire that kills you.

Serpent Battery's own use of "snake" was left alone throughout — its enemies genuinely are serpents crawling a path, which is its own theme rather than a reference to the other game.

## 2026-07-22 — PWA: cache-first, with a manual version bump as the known cost

The service worker precaches the entire app and serves **cache-first**, never revalidating. The alternative — stale-while-revalidate — would remove the need to bump `CACHE_VERSION` by hand, but it serves one stale run after every update. For a game that is a worse trade than a documented manual step, so cache-first won and the footgun is called out loudly in `sw.js`, `CLAUDE.md`, and here: **change a cached file, bump the version, and add new files to `PRECACHE`.**

`skipWaiting()` + `clients.claim()` are on, so an update lands on the next reload rather than whenever every tab closes. Safe here because assets are read at page load and each page is self-contained.

Everything is path-relative — `start_url`/`scope` of `./`, precache entries of `./…`, and a worker URL resolved from `import.meta.url` rather than a hardcoded `/sw.js`. That keeps the app working when served from a subpath such as a GitHub Pages project site, which an absolute path would break.

The standalone build is deliberately excluded from the cache (it carries its own inlined copy of everything, so caching it would add ~136 KB for a file the app never navigates to), and `build.mjs` now strips the manifest link, icons, and worker registration from it, since a registration failure would log a warning on every load of a file meant to travel alone.

Icons are generated by `tools/make-icons.mjs` using node-canvas — the same dependency the render test already needs. A script rather than hand-drawn files keeps the mark consistent across five sizes and makes a new size a one-line change. The maskable variant uses a smaller scale so the art survives launcher cropping.

The PWA head tags are duplicated across four HTML files rather than injected by JS: iOS reads them at parse time and JS injection is unreliable, and there is no build step to template them. Explicit duplication beat a clever fix.

## 2026-07-22 — Rotation hands the game over instead of restarting it

Real-device testing found the layout was chosen once at load and never re-picked, so turning the phone kept the portrait board and shrank it to 19% of the screen width. The obvious fix — rebuild the board on rotation — costs the player their progress, so each engine grew a `relayout(w, L2)` that migrates state instead. How faithful that can be is a property of each game, and the difference is worth knowing:

**Angle Iron is lossless**, but only because both layouts were changed to share one brick grid (8 rows by 9 columns, differing only in pixel geometry). Damage then maps index-for-index. That is a small design constraint accepted deliberately to buy lossless rotation.

**Serpent Battery is essentially lossless**: chains are positioned by arc-length along a path, so scaling `s` by the ratio of path lengths puts every segment at the same fraction of its journey. Only in-flight shots and falling pickups are dropped.

**Live Wire cannot be lossless, and the code says so.** The grid genuinely changes shape (32x24 versus 18x34), so a wire spanning thirty columns has nowhere to exist on an eighteen-wide board. Score, meals and *length* survive; the wire is re-laid at that length, wrapping across rows if need be. Pretending otherwise would have meant either a fake mapping or blocking rotation.

No confirmation prompt was needed in the end: because progress survives, rotation can simply happen.

## 2026-07-22 — Instructions moved behind a "?" button, in touch language

Instructions lived in the opening banner, where on a phone they ran off the bottom of the screen — the player never saw them — and they were written for mouse and keyboard on what is meant to be a phone app. They now sit behind a `?` in the corner of the board (`shared/help.js`), which means they can be longer and more useful while costing no space until asked for. Serpent Battery's segment legend moved in there too, for the same reason.

The banner is now one short line: "Slide to steer, tap to serve."

## 2026-07-22 — The service worker makes local iteration confusing

Worth writing down because it cost time twice in one session: with cache-first and `skipWaiting`, a served page keeps coming back stale while you edit, and the symptom looks like "my change did nothing". While iterating locally, clear it:

    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister()));
    caches.keys().then(ks => ks.forEach(k => caches.delete(k)));

Then reload. This is the cost of the cache-first decision, not a defect, but it is worth knowing before debugging a change that has in fact already landed.


## 2026-07-22 — Live Wire's grids are exact transposes, so rotation is lossless

The first attempt at rotation rebuilt the wire from its length alone, because the two grids were arbitrary sizes (32x24 and 18x34) and no honest cell mapping existed. On a real phone that read as losing your place, which it was.

The fix was to change the shape of the problem rather than the mapping: the grids are now exact transposes (32x18 and 18x32), so rotating maps every cell (x, y) to (y, x). The wire keeps its precise shape, direction, food and bonus. It is also the least surprising behavior available — the player physically turned the board, and the board turned.

Worth remembering as a general move: when a migration between two states is lossy, check whether the two states can be made mirror images instead of writing a cleverer migration. The same trick had already fixed Angle Iron (shared brick grid) and then fixed Serpent Battery's reversing map (matched row counts).

## 2026-07-22 — Serpent Battery's row count must match across layouts

Real-device report: "its map reverses on rotate". Cause: portrait had ten rows to landscape's seven. The path serpentines — even rows run left-to-right, odd rows right-to-left — so with different row counts, a segment at the same fraction of the path lands in a row running the opposite way, and the board visibly flips. Row counts now match; portrait spends its extra height on wider row spacing instead. There is a test asserting a segment sits the same way round at matching fractions of either path.

## 2026-07-22 — Rotation pauses the game

Even with progress preserved, being dropped straight back into a live game on a board that just changed shape is disorienting. All three games now pause on rotate and show a "Turned / Resume" banner. Serpent Battery needed a `paused` flag for this: its Begin handler resets the run whenever `!running`, which would have wiped the very progress rotation was preserving.

## 2026-07-22 — The service worker was precaching stale files

Found while chasing what looked like a caching annoyance and turned out to be a genuine defect: `cache.addAll(PRECACHE)` fetches through the browser's **HTTP cache**, so a stale copy sitting there gets faithfully precached and then served forever. Bumping `CACHE_VERSION` would have re-cached the *old* build — quietly defeating the one mechanism the whole update story depends on. Fixed with `new Request(url, { cache: 'reload' })`, which forces a network fetch.

Also added a `?nosw` escape hatch to `shared/pwa.js`: loading any page with it unregisters the worker and drops its caches. Cache-first intercepts even a forced reload, so without this, editing a file and reloading keeps showing the old page and the symptom looks like "my change did nothing".


## 2026-07-22 — Scores are local-only, on purpose

`shared/scores.js` keeps one personal best per game in localStorage under `arcade:best:<game>`. No account, no server, no device identifier, nothing to sync.

That is a store decision as much as a technical one. The current privacy posture — no tracking, no ads, no accounts, no network calls — is what keeps Apple's label at "Data Not Collected" and Play's Data Safety form empty, which is where most submission pain lives. A real leaderboard means a backend, an identifier, a privacy policy and a compliance surface, and would trade away the one thing this project has for free. If a leaderboard is ever wanted, read this entry first and price it properly.

Two details worth keeping: every storage access is wrapped, because localStorage genuinely throws in Safari private browsing and under storage policies, and a high score is not worth crashing a game over — it falls back to memory for the tab. And `best()` validates what it reads rather than trusting it, since anything could be sitting under that key (another tab, an older build, devtools). Both are covered by hand-testing against corrupted values.

The key is namespaced because GitHub Pages puts every project site on one origin, where an unprefixed key like `best` would be a genuine collision risk.


## 2026-07-22 — Audio is synthesized, not sampled

`shared/audio.js` makes every sound effect from oscillators and short noise bursts through WebAudio. No `.wav`/`.mp3` files ship. This is the same reasoning as self-hosting the fonts: the app stays a fixed, small set of self-contained files that work offline, and the precache doesn't grow by hundreds of KB of samples. The trade is that the sounds are simple 8-bit-ish blips rather than rich effects — which suits these games, and can be tuned by editing numbers rather than re-recording.

Three realities the module has to handle, all in code:
- A browser won't let an AudioContext play until the user has interacted, so the context is created lazily and resumed on the first pointer/key event.
- iOS plays WebAudio through the ringer switch even in silent mode, so a visible mute toggle is not optional. It's a speaker button mirroring the "?" help button, and the choice is remembered in localStorage (`arcade:muted`).
- No AudioContext at all (old browsers, jsdom) must be a silent no-op, not a crash — every access is guarded. The render smoke test, which boots the standalone in jsdom, exercises this path.

Serpent Battery needed one small, in-pattern engine addition: `fire()` now calls `w.fx.shot?.(count)` once per volley, so the shell can sound a single blip however many barrels loosed. Optional-chained like every fx call, so worlds built without a `shot` hook (every test, older callers) are unaffected — there's a test for both the hook firing and its absence being safe. Breaches have no fx hook; the shell watches `world.lives` across the step instead.

## 2026-07-22 — Circuit Breaker: a tower-defense built by reusing two existing patterns

Added a fourth game to answer the last item on the Apple-4.2 checklist ("more depth"). Chose tower-defense specifically because it's a *different genre* from the other three — placement and economy with auto-firing towers, not reflex/aim. Decided with the user: name Circuit Breaker; classic auto-firing towers (most distinct from Serpent Battery's manual aim, and all-taps for a phone); endless escalating waves (fits `scores.js`'s personal-best model).

The build is almost entirely reuse, which is the point worth recording:

- **Enemy movement is Serpent Battery's arc-length path** (`buildPath` + `atS`): an enemy is a `dist` along a polyline, positioned by binary search on cumulative length. No new movement code, just a different route (a fixed circuit instead of a serpentine).
- **Rotation is Live Wire's transpose.** The portrait layout is the exact transpose of landscape; because cells are square the two paths have an *identical length*, so `relayout` maps towers `(c,r)→(r,c)` and every enemy's `dist` carries over untouched — lossless. This is the third game to solve rotation by making the two states mirror images rather than writing a migration (shared brick grid for Angle Iron, transposed grid for Live Wire, transposed path here). It also means no pace rescaling: a flat px/s enemy speed is already layout-independent.
- **Towers are hitscan, not projectiles.** Instant damage on the furthest-along enemy in range, with the "beam" drawn by the shell from an `fx.shot` hook. Simplest, fully deterministic, and reads as an electrical zap. Projectiles are deferred — a feel/visual upgrade, not a mechanics one.
- The shell is the fullest example of the shared-module wiring, and reuses `makeFit`'s `extra` hook (built originally for Serpent Battery's touch pad) to reserve the tower-palette controls strip.

No standalone build or render test, matching Angle Iron and Live Wire — only Serpent Battery has those.

## 2026-07-27 — Portrait-only, as a flag rather than a deletion

Device testing said landscape "doesn't look or feel quite right." The scoped plan was to cut it outright: delete `LAYOUT`, `relayout`, `pickLayout`, the rotation handover and their tests across four engines and four shells — 105 references across 13 files, including a real chunk of every `engine.test.js`.

Done instead as `const PORTRAIT_ONLY = true` beside each shell's `pickLayout()`, with everything else left intact and inert. Three reasons:

- The signal is soft. "Doesn't feel quite right" is the least specific piece of feedback in the round, and the rotation work it reverses shipped **five days earlier** (lossless transpose rotation, pause-on-turn) after its own device pass. Reversing that permanently on a vibe, in the same month, is a bad trade when the reversible version costs one line per game.
- It is not enforceable where it matters most. `manifest.webmanifest` `"orientation": "portrait"` only binds once installed as a PWA; a browser tab cannot be orientation-locked. So on the Pages URL — the way it actually gets shown to people — a sideways phone gets a letterboxed portrait board either way. Deleting the landscape layout makes that case *worse*, not better, because there's no wide board to fall back to if we ever want one.
- Deleting the tests deletes the invariants. Circuit Breaker's transpose test and Live Wire's are the things that keep the two layouts honest; they're cheap to keep and expensive to reconstruct.

The deletion stays on the table. The trigger is device time, not another opinion: play portrait-only for a stretch, and if nobody misses landscape, delete it then.

## 2026-07-27 — Serpent Battery aim: two inputs, two corrections

Reported as too hard on a phone (level 1 unclearable) and too easy with a mouse. The instinct is to retune the aim gain curve, which had already been raised once on device feedback and still wasn't right. That instinct is wrong, because one curve cannot fix two opposite problems.

The asymmetry is structural, not tuning. A mouse aims **absolutely and instantly**: the cannon snapped to `atan2` of the cursor every pointermove, so acquiring any target was free and the game reduced to clicking. A thumb aims **relatively**, through a drag, and always lags. Same difficulty curve, two very different effective skill ceilings.

So each input gets its own correction, and neither touches the drag gain:

- **Touch — `AIM_ASSIST_R` (9px).** Extra hit radius on the shot/segment test, applied only when the shell built the world with `assist: true` (set from `pointer:coarse`). Forgiveness placed where the imprecision actually is, rather than making the aim faster, which is what the previous two attempts did.
- **Mouse — `TRAVERSE_MAX` (5.6 rad/s).** The cursor now sets a *desired* angle and the frame loop swings the battery toward it at a finite rate (`slewAim`), crossing the full 2.58-rad arc in about 0.46s. This is a genuine game rule, not a nerf: a turret has traverse speed. It costs the mouse its teleport without touching touch, where a drag rarely commands more than that anyway.

Both are single exported constants specifically so the next device session has two dials to turn and nothing else. Neither was validated by play — that's the open item.

Also fixed here, unrelated to feel: Circuit Breaker towers acquired a target only inside the `cool <= 0` branch, so `tower.aim` stayed pointed at whatever they last shot for the whole cooldown. The shell guards against drawing at a dead enemy, so the visible symptom was barrels vanishing. Acquisition now runs every frame; firing is still gated on cooldown.

## 2026-07-27 — CELL is resolution, COLS/ROWS is size

Recorded because the scoped plan got this wrong and the mistake is easy to repeat. "Circuit Breaker's grid squares are too small" was filed as "raise `CELL` (currently 52)."

`CELL` cannot fix it. `makeFit` scales the whole canvas to the stage, so `CELL` only sets how many backing-buffer pixels a cell is drawn with; a cell's **physical** size on a phone is `screen width / COLS`, and raising `CELL` just makes a bigger canvas that gets scaled right back down to the same size. The only lever on apparent cell size is the column count.

So the grid went 15x10 → 12x8, with `CELL` raised to 64 alongside purely to keep the backing buffer sharp. On a 375px phone that's ~36px → ~45px cells — a real tap target. The route was redrawn inside the smaller grid, and the transpose invariant (and its tests) still hold.

This has a difficulty side effect that must not be confused with tuning: the path is now 31 cells of travel instead of 41, and there are fewer buildable cells, so towers get less time per surge and less room. Circuit Breaker was reported as "too easy," and the economy constants were deliberately left alone so the next playtest can judge the grid change on its own.

## 2026-07-27 — Angle Iron powerups: deterministic drops, and no laser

The first depth work on an existing game rather than feel work. Four drops, chosen because each one reuses machinery already present: `multi` (the `w.balls` array was built as an array for exactly this), `wide` (`paddle.w` was already separate from `L.PADDLE_W`), `slow`, and `life`.

**The drop map is pure arithmetic on `(level, row, col)`, not random.** This engine's defining constraint is that it has *no randomness at all* — level layouts come from arithmetic so level N is byte-identical every run and in every test. A random drop would have been the first seeded LCG in the file and would have broken that property for no gain. `dropFor(level, row, col)` hashes the three into a sparse, weighted table instead. The payoff is more than testability: a level's drops sit in the same places every time, so they become something a player learns rather than something that happens to them. Same reasoning as `brickPresent`.

Weighting lives in the table's repeats (`['multi','wide','slow','wide','multi','slow','wide','life']`) rather than in a branch, so changing the mix is editing data. `life` is one entry in eight of that table, and only about one brick in seven drops at all.

**`slow` bends a documented invariant, deliberately.** The engine's comment says a ball keeps its speed for its whole life, so difficulty is set entirely by `levelSpeed` rather than drifting as the ball rattles around. `slow` scales it. The property actually worth keeping is the *second* half of that sentence — speed comes from one authority and never drifts through collisions — so speed now resolves through `effectiveSpeed(w)` (`levelSpeed` × an explicit, timed, visible modifier) and bounces still preserve whatever it currently is. A test pins that `slow` changes magnitude only, never heading.

**Lifecycle decisions worth recording:** timed effects clear on life loss, `nextLevel` and `resetGame` — losing the board loses what was running on it. But they **survive a relayout**, because they were earned and a board change isn't a failure; the paddle is re-widened against the new layout's base width. Capsules in flight do *not* survive a relayout, for the same reason the ball doesn't: their position means nothing on a board of another shape.

**No laser**, though it's the fourth item in the classic set. Multiball, wide and slow are all modifiers on things that already exist. A laser is a new verb: a projectile system, a fire input, and its own collision pass against the brick field. That's a feature, not a powerup, and it would have doubled the size of this change.

The shell draws capsules as pills with a one-letter glyph (letters, not icons — they stay legible at ~22px on a phone), tints the paddle while `wide` is up so the effect is visible on the thing it changed, and puts the effect timers bottom-left just inside the floor line. Top-left was the obvious spot and was wrong: the audio toggle and help button already own both top corners, which a screenshot caught immediately.

## 2026-07-27 — Serpent Battery difficulty: what was actually missing, and why the head is armored

The ask was "make it harder": longer serpents, more hp per segment, killing the head kills the snake, and harder segment types unlocked over time. Three of those were straightforwardly right, and the code showed why they were needed rather than merely wanted.

**Segment hp never scaled with the wave.** `KIND` hp were fixed constants and nothing multiplied them, so a wave 20 segment had exactly the health of a wave 1 segment — late waves were only longer and faster. Added `hpScale(wave)`, deliberately the same shape as Circuit Breaker's so the two games' difficulty maths read alike. Capped at ×4 so a deep run can't produce a wave whose total health simply cannot be cleared in the time it takes to cross. Two knock-on scalings that would otherwise have rotted: volatile's neighbor splash (a flat 3 against 4×-health neighbors is nothing) and the head a splitter grows.

**Wave 1 was already throwing everything at once.** `kindForIndex(i, count)` had no wave parameter, so its modular placement rules fired from the first wave — wave 1 contained armored, volatile, shielded, regen, carrier *and* a splitter. That, more than the aim curve, is why "couldn't clear level 1" was the report. `KIND_UNLOCK` now introduces one kind at a time, ordered by how much new thinking each demands rather than by raw toughness: carrier (a bonus) → armored (just tougher) → volatile (chain reactions) → shielded (forces flanking) → regen (punishes chip damage) → splitter (changes the board). Note this makes the early game *easier*, which is the correct direction for an opening.

**Killing the head kills the snake — but the body armors the head.** Taken literally the request would have made the game much easier, and it's worth recording why. The head is index 0, the **leading** segment: the closest target to the battery and the first thing to breach. So an instant-kill head would have been simultaneously the easiest shot available and a win button, collapsing every other mechanic — recoil, mid-chain cutting, splitters, shielded flanking — into irrelevance.

The fix keeps the requested payoff and inverts the incentive: `headDamageFactor(bodyLeft) = 1/(1 + bodyLeft)`, so a full-length chain leaves the head taking ~3% of normal damage. Clearing the body first is the efficient route; a rail shot or overdrive burst can still buy an early decapitation, which pays out every segment still attached. That turns the head from a shortcut into a risk/reward decision, and a decapitation now genuinely feels like a finisher.

This *had* to be made visible or it would read as a bug — shots landing on the head and doing nothing, with no stated reason. The shell draws a ring around the head whose weight tracks the protection and which flashes white when a hit is absorbed, reusing the `deflect` field the shielded plates already use. The help panel says it in one line.

A test asserts a maxed battery with perfect aim still reaches wave 20 without a breach, which is the guard against the hp cap quietly becoming a wall. (Unbounded, that same bot clears wave 46.)

Also in this pass: the shared `.meta` HUD gave every item identical weight, so mid-run the numbers were no easier to find than their labels — the value now carries the weight and the label is small and dim, for a 4px header cost. Serpent Battery's shop controls were sized for a cursor (`.buy` computed to ~28px tall, `.chip` 26px square); both are now proper thumb targets, and "can't afford" is visually distinct from "maxed" and names the shortfall instead of leaving the player to subtract.

## 2026-07-27 — One app-wide build version, not one per game

Asked whether each game should show a version number next to its name. Declined the per-game form and built the app-wide one instead.

Per-game semver would mean four numbers maintained by hand with no release process behind them; they would drift within weeks, and a player does not care that Live Wire is at 1.3.0. But the question came from a real problem, hit twice in one session: `sw.js` serves cache-first without revalidating, so a phone can keep running a stale build after a deploy with no way to tell by looking. (It bit the local verification loop repeatedly too.)

So `shared/version.js` exports one `BUILD`, surfaced in every help panel and the cabinet footer — quiet, diagnostic, and enough to answer "did my phone pick up the deploy?" in two taps. It is placed away from the game titles on purpose: it's a diagnostic, not decoration.

The one hazard is a displayed version that disagrees with the cache actually being served, which would be worse than showing nothing — a build string that confidently lies. `shared/version.test.js` reads `sw.js` and fails if `BUILD` and `CACHE_VERSION` drift, which turns a convention into a guarantee. This also adds a second test location, so the documented command is now `node --test games/*/engine.test.js shared/*.test.js`.

## 2026-07-27 — Circuit Breaker depth: routes, enemy traits, and Coil as support

Took three of the five depth ideas — the ones that add *decisions* rather than content.

**Three circuits instead of one.** A single fixed route meant every run was the same board: the game was one puzzle, solved once, and replaying only repeated it faster. `ROUTES` now holds three, and a run picks one from its seed so a seed still replays exactly (the route is part of what a seed means). `resetGame` advances to the next, so Play again is genuinely a different defense problem.

Per *run*, not per wave. Swapping the path mid-run would strand every tower off the route and invalidate the whole board a player had just built — variety is not worth that.

The invariants are more delicate than they look, so they are all pinned by test: legs must be axis-aligned because `pathCells` walks a cell at a time between waypoints and a diagonal would silently skip cells; each route must fit both grids; each must transpose cell-for-cell and come out the *same length* in portrait, which is what keeps rotation lossless; and each must leave enough buildable cells to be playable. `relayout` was rebuilding at route 0, which would have swapped the board underneath a rotating player — caught while threading the index through, and now a regression test.

The HUD names the circuit (A/B/C). Without a label, a changed board on replay reads as a bug rather than as a feature.

**Enemy traits, because "more of the best tower" was always the right answer.** Enemies differed only in hp, speed and bounty, which is a difficulty dial, not a decision. Four traits now make specific towers the *wrong* tool:

- `armor` — flat reduction per hit, so many weak shots (Node) are wasted and few heavy ones (Breaker) are right.
- `splashResist` — the mirror case, where Breaker's area damage is the wrong pick.
- `slowImmune` — Coil cannot set it up, so the synergy below is unavailable.
- `heals` — repairs neighbors, so *which* enemy you shoot starts to matter, not just total damage.

Shell's armor is 3 and not higher on purpose. At 6 it exceeded Node's base damage outright, which made Node permanently useless against Shell rather than something worth *upgrading* to make viable — the difference between "wrong tool" and "dead option". A test now pins that a maxed Node gets meaningfully through.

Patches heal other enemies only, never themselves, and one per wave — two would mend each other and stall a wave indefinitely. Healing is applied before towers fire, so a player sees their shot land and *then* sees it undone, which is legible; the reverse order would look like the shot never registered.

**Coil is now support rather than a weak gun.** Anything slowed takes ×1.4 damage from everything. The ordering carries the whole design: the bonus is read from the slow *already* on the target, so a Coil's own shot never benefits from the slow it is applying. That makes Coil a setup piece whose value is what it enables, which is a role it did not previously have — it was simply the worst damage-per-charge option.

**Deliberately not done:** projectiles and the between-waves choice. Projectiles are worth more *after* this is played, because travel time makes leading targets and placement angles matter — it multiplies traits and routes rather than standing on its own.

Readability was not optional here. When a tower stops working the player must read "wrong tool", not "broken game", so each trait gets a silhouette cue (heavy ring, dashed shell, chevron, cross) rather than color alone, since color is already busy naming the type. One collision was caught only by taking a screenshot: the old `slow` rendering *replaced* the fill with a blue almost identical to Shell's own color, making "held up" and "plated" indistinguishable when the two call for opposite responses. `slow` is now a translucent frost laid over the type color.

## 2026-07-27 — The service worker ignores query strings, which defeats cache-busting

Recorded because it cost real time and will again. `sw.js`'s fetch handler uses `caches.match(req, { ignoreSearch: true })`, so a precached path matches *regardless of query string*. Every `?v=`/`?bust=` cache-buster — on a page URL or on a module import — is silently answered from the old cache.

That is defensible for this app (nothing uses query-versioned assets, and ignoring search means a stray `?utm_source=` still hits the cache offline) but it has two consequences worth knowing:

- **Query-string versioning can never work here.** The only lever that refreshes anything is bumping `CACHE_VERSION`, which is exactly what `install` is built around with its `cache: 'reload'` fetches.
- **Local iteration needs the version bump too**, or two reloads with the worker unregistered. Unregistering alone is not enough, because `shared/pwa.js` re-registers on the next load and `activate` calls `clients.claim()`, so the fresh worker takes over and serves its cache to the page that just loaded.

Practical loop when changing a file and verifying in a browser: bump `CACHE_VERSION` and `BUILD`, then reload twice — once to install the new worker, once for the page to read from the new cache.

## 2026-07-29 — Render tests for every game, via a shared inliner

Only Serpent Battery had a draw-path test, because only it had a standalone build for jsdom to boot. The other three were verified by eye in a browser, which is unreliable: headless rAF is throttled to ~0.1fps, so "is it moving" cannot be answered honestly, and two real bugs this month were caught only because a screenshot happened to be taken.

Rather than give every game a standalone (four more checked-in artifacts to keep in sync, for games that are never distributed as single files), the inlining moved into `tools/inline.mjs` and the render tests inline **in memory**. Serpent Battery keeps its standalone because it is genuinely meant to travel alone; the others get the same safety net with nothing to go stale.

**Building this immediately paid for itself.** The old inliner listed each import by hand and deleted any it did not recognise. When `shared/help.js` gained an import of its own (`version.js`, three days earlier), that nested import was silently dropped, `BUILD_LABEL` became a free variable, and the standalone threw at boot — shipped broken in v9 and v10, with the render test failing the whole time because it had not been re-run. The new inliner resolves the import graph recursively, so a shared module gaining a dependency is no longer a trap.

Two things the harness has to fake, both worth knowing:

- **`getBoundingClientRect` returns zeros in jsdom.** Every shell converts pointer positions to board coordinates by scaling with that rect, so a zero width yields `Infinity` and every click lands nowhere. Reporting the canvas's own pixel size makes client coordinates map 1:1 onto board coordinates, which is what makes input testable at all — the Circuit Breaker popup test depends on it.
- **jsdom's default `about:blank` origin makes `localStorage` throw.** The games survive it (every access is wrapped) but scores and saved runs become untestable, so the harness boots on a real origin.

## 2026-07-29 — Mid-run saves, and the three games that should have them

"Continue where you left off" is not a feature every game should get. Live Wire is one-life score-attack: resuming a run makes its ladder meaningless, and the genre convention exists for a reason. Circuit Breaker and Serpent Battery have long runs where losing progress genuinely stings, and Angle Iron is level-based, so those three get it. Circuit Breaker is done; the other two follow the same pattern.

The split follows the house rule: **engines own what a snapshot is** (`snapshot(w)` / `hydrate(w, snap)`, pure and unit-tested), `shared/resume.js` owns only storage. That keeps the interesting logic out of the DOM.

Decisions inside that worth recording:

- **Snapshots are stamped with `BUILD` and refused on mismatch.** A snapshot is a picture of engine internals, and this project changes those constantly — `routeIndex` did not exist a day ago. Restoring across a build boundary would produce a subtly corrupt run, which is far worse than losing the save. Discarding is the safe default.
- **`hydrate` validates and refuses rather than half-applying.** A tower whose type this build no longer has would break every lookup downstream. On any bad input it changes nothing and returns false, so a corrupt save degrades to "start a new run" rather than to a broken one — the same posture `scores.js` takes toward whatever it finds under its key.
- **`tower.aim` is not stored.** It holds a live enemy *object*, and JSON cannot carry identity; a naive round-trip would produce a tower aiming at a copy that is not in `world.enemies`. It is dropped and rebuilt, which is only safe because `step` re-acquires every frame — a property that exists because of the barrel-freeze fix earlier this week. Derived state (`path`, `pathLen`, `blocked`) is likewise rebuilt from `routeIndex` rather than stored.
- **Saves are written on quiet beats**, not every frame: when a wave ends, and on `visibilitychange`. That last one is the event that actually fires when a phone backgrounds an app — `beforeunload` is unreliable on mobile. Serialising the whole board 60 times a second would buy nothing.
- **The resume prompt offers both paths.** "Continue" and "New run" are two buttons, rather than resuming silently or hiding the fresh start behind a gesture — a stale save you cannot escape is worse than no save.

## 2026-07-29 — Mid-run saves finished: Serpent Battery and Angle Iron

The pattern set by Circuit Breaker carried over unchanged — engines own `snapshot`/`hydrate`, `shared/resume.js` owns storage — but each game had one non-obvious trap.

**The `started` flag, in all three.** `saveNow` originally refused to write unless `world.running`. That is exactly backwards: the states most worth saving are the paused ones — Serpent Battery's shop is open between waves, Angle Iron sets `running = false` the moment a level clears — so the guard deleted the save at precisely the moments it should have written one. Shells now track a `started` boolean set when the player first presses Begin, and save on `!over && started`.

**Serpent Battery: segment ids outlive the counter.** `battery.lastHitAt` is keyed by segment id, and `_segId` restarts at 1 every page load. Restoring a run brings back segments carrying ids from a previous session, so a freshly spawned segment could reuse one and inherit a stranger's convergence timing — a bug that would have shown up as occasional unearned FOCUS bonuses and been almost impossible to trace. `reserveSegIds` pushes the counter past anything restored.

**Serpent Battery: `assistR` is not part of a run.** It records whether the *device* aims by touch or mouse. Storing it would let a phone save carry its 9px aim assist onto a desktop, quietly making the game easier there. Excluded from the snapshot; the live world keeps whatever its own device decided.

Also dropped: in-flight shots and decorative particles. A shot resumed mid-trajectory is meaningless, and nobody comes back to a saved game hoping their sparks survived.

**Angle Iron: saves are layout-agnostic.** Bricks are stored as damage keyed by `(row, col)` and the paddle as a fraction of board width, rather than as rectangles and pixels — the same trick `relayout` uses. A run saved on one board shape therefore restores correctly onto the other, which matters because the layout is picked at load from the device.

Live Wire remains deliberately excluded. It is one-life score-attack; a resumable run makes its ladder meaningless.

## 2026-07-29 — The vector/CRT art direction, and piloting it on Live Wire

Decided the games move to an emissive vector look — the Asteroids/Tempest idiom — rather than to hand-drawn sprites. Sprites would need an artist, an asset pipeline and a lot of files, all of which fight a project whose architecture is "no build step, works offline, self-contained". The games already have an identity (electrical theming, mono type, a distinct accent each); this cashes it in as code, adds zero asset bytes, and unifies all four at once.

`docs/crt-demo.html` (viewable on Pages) compares four techniques side by side and is what the choice was made against.

**The 3D question resolved into two answers.** A true vector display can only do wireframe — perspective projection with no surfaces to shade — which Canvas 2D does perfectly well but which is a different *game*, not a skin. What was actually wanted was volume: `extrude` draws a dark opaque body, a glowing rim, and a second face offset behind with the silhouette edges connecting them. Objects read as solid and dimensional without pretending to be rendered models.

**Canvas 2D, not WebGL**, and not for nostalgia. WebGL would make real bloom cheap, but the render tests boot every shell against node-canvas, which is 2D only — moving to WebGL would throw away the draw-path safety net across all four games, immediately after building it. Multi-pass strokes get the look anyway.

**Not `shadowBlur`**, which is the obvious API for glow and is brutally slow on a phone. Drawing the same path four times at decreasing width and increasing alpha under `globalCompositeOperation = 'lighter'` is faster and gives control over the falloff.

Piloted on **Live Wire** rather than everywhere: smallest shell, best genre fit, lowest readability risk — and, practically, the one game not on the device-test checklist, so changing it could not disturb a playtest in progress. Circuit Breaker will get the most conservative treatment when its turn comes, because its enemy trait cues depend on crisp silhouettes and bloom actively fights them.

Three things only became apparent once frames were actually rendered:

- **Static content accumulates under a phosphor fade.** Anything redrawn every frame onto a surface that is faded rather than cleared settles at about `1/fade` times its written alpha — the grid at 0.55 was arriving on screen at roughly full strength. Static alphas now compensate; the alternative (a separate un-faded layer) needs a second canvas and would have collided with the render harness, which hands every canvas element the same context.
- **A stroked circle is an annulus.** `glowDot` originally stroked a circle, so anything smaller than about twice the line width rendered as a visible donut — the food pellet had a hole in it. It now strokes a zero-length round-capped segment.
- **Extrusion is wrong on the tip of a glowing form.** It fills a dark body before rimming, which on the end of Live Wire's tube punched a hole where the head should be brightest. Extrusion is for discrete objects sitting on a dark board; the head is now a bright `glowDot`. Similarly, detail *inside* an emissive shape (the head's pupils) cannot be additive, since additive cannot darken — hence `inkDot`.

Added `tools/screenshot.mjs` alongside, which renders a real frame to a PNG via the render harness. Art work is impossible to judge otherwise from a headless environment: a background browser throttles `requestAnimationFrame` until it stops compositing entirely, so screenshots come back blank and every one of the findings above would have been invisible.

## 2026-07-30 — Glow made Live Wire's food hard to find

Device feedback on the art pilot: the wire looked right, but the food was effectively invisible — collected only by accident.

The first diagnosis was wrong and worth recording as a wrong turn. `glowDot` drew a zero-length round-capped segment, which is a known-dodgy primitive (some renderers discard degenerate segments), and Cairo — what the render tests use — draws it happily. That looked like a clean explanation for "passes every test, invisible on device". Measuring it in an actual browser disproved it: Chrome renders the degenerate segment identically to a filled arc. The primitive was swapped for stacked filled discs anyway, since that behaves the same everywhere and costs nothing, but it was not the bug.

The real cause was the falloff table. `glowDot`'s passes ran `[1.9, 1.35, 0.9, 0.5]` — the only full-alpha pass was at **half** the requested radius. A caller asking for a 7px pellet got a 3px opaque core inside a soft smudge, where the flat art it replaced had been a solid 7.5px disc. It rendered correctly and simply read as haze rather than as an object, which on a phone, next to a very bright wire, meant it disappeared.

`r` now means the solid core, with the glow spreading outside it, so a dot is at least as substantial as the flat shape it replaces and merely gains a halo. Live Wire's food additionally gets a near-white inner dot: a hot center is what makes a small emissive object read as *present*, and it is the one thing on that board a player is actively hunting for.

The general lesson for the rest of the art pass: **glow is a poor substitute for mass.** Adding a halo while shrinking the solid core makes something prettier and harder to see, and readability regressions of this kind survive every automated check — the pixels are all there, correctly, in the wrong proportions.

## 2026-07-30 — Circuit Breaker's art pass, and the no-trails decision

Third game onto the vector look, and the one flagged from the start as needing the most conservative treatment.

**No phosphor trails here, unlike Live Wire.** A tower-defense puts many small moving objects on screen whose exact position and type have to be read at a glance; smearing them would work directly against the enemy trait cues, which exist precisely so a player can tell why a tower is underperforming. Circuit Breaker clears every frame. A useful side effect is that static alphas are literal, with none of the accumulation Live Wire has to compensate for.

**Enemies keep their solid bodies and gain a halo outside them** — the rule learned from Live Wire's food, applied pre-emptively. These are smaller than the food, there are far more of them, and they must be told apart, so the opaque disc stays exactly the size it was. The trait cues (heavy ring, dashed shell, chevron, cross) are deliberately drawn hard-edged and *unglowed*: a halo on a 3px chevron is a smudge, and distinguishing Shell from Phase from Patch is the most load-bearing readability job on that board.

**Towers are what `extrude` was built for** — discrete objects on a dark board — in contrast to Live Wire's head, where the same call punched a hole in a glowing tube. One adjustment was needed: the default body color is near-black, which against this board made towers read as hollow rings rather than solid installations. Their body is lifted well above the board color.

**The mistake worth recording: additive compositing cannot darken.** The path was meant to be a recessed channel with lit edges, so it was drawn as a wide additive band with a dark inner stroke laid over it — also additively. Additive of a dark color still *adds*, so the "dark" inner brightened the channel and the path came out as a glowing ribbon dominating the board, exactly the opposite of the intent. The inner stroke is now painted with the normal composite, which leaves the additive band showing only as a fringe. This is the same trap as Live Wire's pupils, and is now called out in `shared/README.md`: anything meant to be *darker* than its surroundings cannot go through `glowStroke`.

Beams get the biggest payoff, unsurprisingly — a hitscan zap is literally a line of light. Tower color with a white-hot core, plus a flare where it lands so a hit registers even when the target survives.

Also fixed `tools/screenshot.mjs`, which had been quietly lying: most shells clear to transparent and let the page background show through, so a raw capture carries an alpha channel that renders as white and makes a dark game look like a blown-out negative. It now paints the board color underneath with `destination-over` — which also avoids `drawImage` rejecting a canvas from a different copy of the node-canvas module.

## 2026-07-30 — The four games are one story, and were renamed to match

The games were four unrelated toys that happened to share a look. They are now one arc: **you play the invasion first, then defend against it twice, then answer it.**

| # | now | was | you are |
|---|---|---|---|
| 1 | Drift Net | Live Wire | the invader — a connected body that grows by taking worlds |
| 2 | Flak Battery | Serpent Battery | planetary anti-air as the fleet descends |
| 3 | Choke Point | Circuit Breaker | ground defense once they have landed |
| 4 | Hull Breach | Angle Iron | the counter-attack against their hull |

**The fiction was fitted to mechanics that already existed, not the reverse**, which is the whole reason it works. Drift Net already grows and wins by covering the board. Flak Battery already faces a single descending chain. Choke Point already funnels a column along a fixed route toward a core you defend. Hull Breach was already a sphere against rectangular plates. Nothing had to be built to make the story true.

Two mechanics gained a meaning for free: killing Flak Battery's head ending the whole formation is now a command ship (and the body-armors-the-head rule reads as escorts screening it), and Choke Point's Patch healing its neighbors is a repair drone.

**Names keep the existing convention** — real compound terms that mean two things at once, as Live Wire, Angle Iron, Circuit Breaker and a *battery* of guns all did. Flak Battery is an anti-aircraft emplacement. A drift net is a long connected thing that sweeps up everything it touches. A choke point is where a small force holds a larger one. A hull breach is both the act and the result.

**The invaders are never named.** Colder, and it keeps the collection from sounding like it wants to be a franchise. The shapes carry the identity instead.

**Told in one line per game**, on the cabinet card and at the top of the help panel (`makeHelp({ lore })`). No cutscenes and no text screens: the games stay pick-up-and-play and anyone who doesn't care never reads a word of it. The cabinet also orders the cards by the story rather than by build date, and numbers them.

**Game IDs and directories were renamed too.** This was raised as a cost — `shared/scores.js` and `shared/resume.js` key off the game id, and the cabinet derives it from a CSS class, so renaming silently discards every personal best and every saved run. The owner accepted that knowingly: one player, and he did not mind. Recorded because the *next* rename may not be so cheap, and would want a migration with a fallback read of the old key.

One thing the rename nearly got wrong: each game's `<h1>` is split across a span — `<h1>Live <span>Wire</span></h1>` — so a bulk replacement of the literal string missed all four titles while changing everything else. Every page still said its old name in the largest text on screen, and every test passed. Caught by loading the games and reading the DOM rather than by trusting the replacement count.

**Deliberately deferred:** the visual half — spheres for defenders, cubes for invaders. Changing every enemy from a disc to a cube at the same moment as finding out whether the v17 trait cues read on a device would make both answers unreadable.

## 2026-07-31 — Spheres and cubes, made absolute

With the Choke Point trait cues confirmed readable on a device, the visual half of the setting landed: **invaders are cubes, defenders are spheres, everywhere, without exception.** `cube()` in `shared/glow.js` draws the former — a square face, a second face offset behind, and the silhouette corners joined, which reads as solid without needing a projection matrix.

The rule is absolute on purpose. Shape alone telling you which side something is on is what keeps a busy board readable at a glance; a "sort of rounded" middle ground would throw that away for nothing. Per game:

- **Drift Net** — you are the invader, so the body became a chain of cubes. The continuous glowing tube stays underneath, thinner, now reading as the tether that holds them into one body: without it a row of separate squares stops looking connected, which is the one thing that shape has to communicate. Body cubes are drawn cheaply (a fill plus a two-pass rim) rather than via the full `cube()` helper, for the same reason the body was a single polyline to begin with — eight stroke passes across sixty cells is several hundred draws a frame on a phone.
- **Flak Battery** — segments were elongated plates, which read as one armored body. Square now, and only slightly long so direction of travel still reads, because the fiction is a column of individual craft.
- **Choke Point** — the risky one, since its trait cues had just been confirmed working. The cue *language* was preserved exactly (heavy = plated, dashed = insulated, chevron = unslowable, cross = repairs) and only refitted from circles to squares; the towers stay round, so the defender/invader read is immediate.
- **Hull Breach** — deliberately unchanged. Its ball was already a sphere and its bricks are hull *plating*, not craft; forcing them square would have confused armor with units. The exception that proves the rule.

Still outstanding: the glow pass for Flak Battery and Hull Breach. Both now have the right shapes but are still on flat fills, so they look out of step with the two games that have been converted.

## 2026-07-31 — Glow pass finished: Hull Breach and Flak Battery

The last two games onto the vector look, which completes the art direction across all four.

**Neither game gets phosphor trails.** Hull Breach's board is mostly static plating and Flak Battery's is a fixed path — anything static accumulates under a fade until it washes out, which Drift Net has to compensate for with deliberately-thin alphas. Hull Breach instead gives *the ball alone* a trail, tracked as recent positions in the shell, so exactly one thing smears and the plating stays crisp. That is a better pattern than a full-frame fade wherever most of the screen is stationary.

**Hull Breach's plates are not extruded**, even though they are rectangles on a dark board, which is normally exactly the `extrudeRect` case. Tiled edge to edge at this size the offset back faces overlap their neighbors and the whole field turns to mush. Extrusion needs empty space around an object to read as depth; a dense grid does not have any.

**Damage now dims the rim rather than fading the body**, in both games. A half-broken plate should look like its lights are going out, not like it is becoming transparent — and on an emissive style, fading toward the background is indistinguishable from being destroyed.

**The trap this pass sprang, again in a new form: contrast inversion.** Flak Battery's segment bodies used to be bright gradient plates, so the hp numbers, the damage cracks, the head's eye sockets and the shielded plate's rivets were all drawn *dark on top*. Making the body dark inverted every one of those, and they vanished — the numbers most visibly, since they are load-bearing information rather than decoration. Nothing failed; no test could have caught it; the pixels were all drawn exactly as instructed, in a color now identical to what was underneath.

That is the third distinct version of the same underlying mistake this week (glow instead of mass; additive cannot darken; now dark-on-dark after a body flip). The general rule, worth stating once: **converting to an emissive style inverts the background, so every foreground color chosen against the old background has to be re-checked.** It is not enough to convert the shapes.

## 2026-08-01 — Hull Breach's paddle upgrades are cached, not live, on purpose (by inheritance)

Adding a salvage currency and a paddle/steer/catch upgrade tree to Hull Breach (the three features deferred from the v22 pass) surfaced a property inherited from the existing `wide` powerup rather than introduced fresh: `w.paddle.w` is a field recomputed at specific transition points (`clearEffects`, the `wide` pickup, its expiry, `relayout`, `hydrate`) — never read live from `stats(w)` every frame the way Flak Battery's `fireGun` reads its own `stats(w)` fresh on every shot.

That means buying a paddle-width tier in the shop doesn't visibly widen the paddle until the next trigger point. In practice this is invisible: the shop only opens between levels, and its own "Next Level" button calls `nextLevel()` immediately after, which recomputes `paddle.w` as part of the same click. A test initially written to check the width immediately after `buyUpgrade` failed for exactly this reason, and was corrected to assert through a `nextLevel()` call — a good reminder that a passing assumption about "when does an engine field update" needs to be checked against the actual call sites, not the mental model of a *different* game's engine.

## 2026-08-01 — Ion cannon: a second axis of resistance, deliberately independent of `shielded`

Flak Battery already had one "this gun doesn't work here" mechanic (`shielded`'s frontal-arc deflection, beaten by flanking). The ask was for a second one specifically tied to a gun *type* rather than shot *angle* — a hardened hull only the ion cannon meaningfully hurts.

Built as a wholly separate code path rather than extending `shielded`: `KIND.hardened` carries `ionResist` (a flat damage multiplier), checked in `damageSeg` against a new `shot.gun` field threaded from `fireGun`. No `shield` flag, so `isDeflected` never fires for it — flanking buys nothing, which is the point. A test pins this independence explicitly (`isDeflected({kind:'hardened'}, ...)` is always false) so the two mechanics can't accidentally merge later.

**Heavily resistant, not immune** — non-ion shots still do a small fraction (12%) of normal damage. Full immunity was the more literal reading of the original note, but it produces a gun that can *literally do nothing*, which no other kind in the game does (even `armored` is just high hp, always choppable). Consistent with the project's existing damage-shaping precedent (`headDamageFactor`, `splashResist`) of "much worse, not impossible."

Shot color is otherwise driven entirely by the shared overdrive tier (`OD_TIERS`), not by gun type — every existing gun's bolts already share one color regardless of `auto`/`rail`/`mortar`. Rather than restructure that for all four gun types (out of scope, and risk for no requested benefit), only the ion cannon's shots get a type-specific override, leaving the other three untouched.

## 2026-08-01 — Hull Breach and Flak Battery: no new precache files beyond the obvious

`shared/levels.js` (Hull Breach's level-select persistence) is a new file and went into `sw.js`'s `PRECACHE` list alongside the version bump, same discipline as `shared/pause.js` the pass before. The ion cannon and hardened-kind work touched only existing files (`engine.js`, `flak-battery.html`), so no further precache changes were needed for it — worth noting explicitly since it's easy to assume "a new feature always means a new file."

## 2026-07-31 — v22 device checklist: a per-chain position cache, not a per-frame one

Flak Battery's wave-15+ chop traced to `stepShots`: every shot tested every segment of every chain, and each test called `segPos` — an O(log n) binary search over the path — fresh. With 5 guns and the spread upgrade stacking shots, that's shots × segments × log(path-length) per frame.

The first fix cached each chain's segment positions **once per `stepShots` call, shared across all shots that frame** — correct-looking, and wrong: it broke 7 tests. The bug was assuming a chain's positions are stable *within* a frame just because nothing had hit it yet. They aren't — `stepChains` moves every chain forward before `stepShots` runs, so a cache that survives from the *previous* frame (built lazily, on first access, and never invalidated except by a splice) is stale from frame two onward regardless of combat. The fix needed two invalidation triggers, not one: every chain's cache is nulled at the top of *every* `stepShots` call (movement invalidates it), and `damageSeg` nulls it again after `ch.segs.splice(...)` (a death or a splitter's split invalidates it *again*, mid-frame, since a chain can be hit more than once in one frame). Lazy rebuild-on-next-access handles both.

Worth remembering as a general shape: a cache invalidated by "the thing that obviously changes it" (a splice) can still be stale from "the thing that changes it every single frame regardless" (movement). Test on frame *two*, not frame one, when caching something that moves.

## 2026-07-31 — v22 device checklist: Choke Point upgrades specialize instead of scaling everything

Choke Point's three tower types differed at tier 0 but converged in effect as they upgraded — all three tiers scaled range, rate and damage together, so upgrading was a flat power increase regardless of type rather than a choice about what to specialize in. Feedback asked for the opposite: Coil should gain splash on upgrade, Breaker should gain reach, Node should gain fire rate. Implemented as literal per-tier table entries (`TOWER_TYPES[type].tiers[n]`) rather than a formula, since the whole point is that each type's tiers grow a *different* stat — a shared multiplier would have defeated it.

Bounties were also cut ~35% and mount-equivalent costs (Choke Point has no mount cost, but Flak Battery's `MOUNT_COST` got the same treatment) raised, because a run could afford everything the economy offered well before the difficulty curve gave it a reason to. Same root cause in both games: kill income was tuned once, early, and never re-checked after later tuning passes made waves longer (more kills) without the economy side being revisited.

## 2026-07-31 — v22 device checklist: level 1 was the one shape with no gaps

Hull Breach's level rotation (`brickPresent`, `(level-1) % 4`) put the solid-wall pattern first. That's not an arbitrary difficulty spike — a solid wall is the only one of the four shapes with zero empty cells, meaning no gap for the ball to get behind the front row or bounce somewhere forgiving. It was, mechanically, the hardest pattern in the rotation, and it was also a new player's very first level. Feedback called level 1 "too hard" and levels 2-3 "fun" — which lines up exactly with solid-wall-first vs. everything-else.

Fix was reordering the cycle (checkerboard → pyramid → hollow frame → solid wall) rather than softening any one pattern, since the patterns themselves were fine — checkerboard and pyramid are legitimately easier because gaps let the ball recover. Two tests hardcoded "level 1 is a solid wall"; updated to assert the wall at level 4 (where `(4-1)%4===3` now lands it) instead of deleting the invariant.

## 2026-07-31 — v22 device checklist: multiball capped at 4, not 6

`MAX_BALLS` was 6, and the device checklist explicitly wanted to see six trailing interceptors on screen (a visual/perf check, not a fun check) — it passed. The separate fun-vs-chaos question got the opposite answer: six independently-bouncing balls to track was reported as chaos. Lowered the cap to 4 rather than compensating with a wider paddle tied to ball count, since paddle width already has an exact-value test (`w.paddle.w === L.PADDLE_W * WIDE_MULT` after a `multi` + `wide` combo) that a ball-count-dependent formula would have broken, and a simpler dial was available anyway.

## 2026-08-02 — One settings menu, not three corner buttons

Feedback: the mute, pause, and help buttons "sit on top of the game board and make some areas difficult to tap on." All three were independent modules (`shared/pause.js`, `shared/help.js`, `shared/audio.js`'s `mountAudioToggle`), each mounting its own always-visible circle in a corner — three overlapping hit targets on top of tappable board area, not one.

Replaced with a single `shared/menu.js` (`makeMenu`) behind one corner button. Opening it pauses the run — deliberately kept the exact contract `pause.js` used to expose (`{ paused, pause(), resume(), toggle() }`), since every shell's `frame()` loop already gates on `pause.paused` and rewiring four call sites for a renamed return shape would have been pure churn. The panel folds in `help.js`'s old rows/notes/lore content and `audio.js`'s mute toggle (which keeps its own `makeAudio()` sound engine — only the button-mounting function was superseded). An optional `onLevels` callback adds a "Levels" entry; only Hull Breach passes it.

`pause.js` and `help.js` are deleted outright rather than left as dead code — nothing imports them any more, and keeping unreferenced modules around invites a future session wondering whether they're still load-bearing.

## 2026-08-02 — Header safe-area was never actually complete

A prior fix (the `visualViewport` scroll listener in `shared/fit.js`) addressed the header *drifting* over a long session, but feedback said it was "still partially off screen... doesn't take into account the rounded corners or the camera/speaker cutout." Checking `shared/theme.css` found the real gap: `body`'s padding used `env(safe-area-inset-*)` for bottom/left/right at every breakpoint, but never `top`. The header was never inset-aware at all — it just happened to clear the notch on phones where the header was short enough (Feedline's 3-item HUD, versus 5-6 for the other three), which read as "Feedline is fine, the others aren't" when the actual cause was header height, not a per-game difference in the fix.

## 2026-08-02 — Choke Point: startWave now overlaps waves instead of refusing

"Start the next wave early" was previously read as "let the player begin the between-waves countdown sooner" — but the actual ask was to let wave N+1's enemies arrive *while* wave N is still on the board, a genuine mid-wave overlap. This meant changing `startWave`'s contract, not just its UI exposure: it used to hard-refuse (`if (w.waveActive) return false`), with a test (`'cannot start a wave mid-wave'`) pinning exactly that. Rewritten to append the new wave's spawn groups onto the existing queue (timed from the current clock) when already active, instead of resetting it — both waves' enemies now coexist. The old test was rewritten to assert the new overlap rather than kept as a regression guard for behavior that was, on reflection, the thing being complained about.

Rush Wave got a matching correction: it used to dump every remaining spawn onto the same tick (`s.at = min(s.at, clock)`), which is instant, not "fast-forward." Now each call compresses the remaining gap by a fixed fraction (`RUSH_COMPRESSION`), so repeated taps ramp the pace up rather than releasing the whole rest of the wave in one frame.

## 2026-08-02 — Ion cannon moved from a resistance stat to a deflection bypass

The original ion-cannon design (v24) gave `hardened` an `ionResist` field — a flat damage multiplier for every gun but the ion cannon. Feedback pointed out this picked the wrong kind: `shielded`'s frontal-arc deflection (bypassable today only by flanking) was the mechanic that actually wanted a gun-specific counter, and `hardened` — a kind with no directional weakness at all — didn't need one on top of just being tough.

The fix swapped which kind gets the special case rather than layering a second one on top: `isDeflected`'s call site in `stepShots` now skips the check outright when `shot.gun === 'ion'`, so the ion cannon penetrates `shielded` from any angle. `hardened` lost `ionResist` and is now hp-only, like `armored`; the railgun gets a `railBonus` multiplier against it instead — the same shape the resistance check used, just attached to a different gun/kind pair. Keeping the two mechanics (angle-based deflection vs. gun-specific bonus/resistance) structurally separate, rather than merging them, is what let this be a clean swap instead of a rewrite: a test asserts `isDeflected` itself is completely unaware `hardened` or the ion cannon exist.

## 2026-08-02 — Multi-barrel: battery-wide, not per-gun, and no new heat state

Feedback wanted a top-tier upgrade letting emplacements fire multiple barrels. Two shapes were possible: a per-mount stat (each gun independently upgradeable to more barrels) or one battery-wide dial affecting every mount at once. Went with battery-wide, matching how mount *count* already works (`MAX_MOUNTS`/`MOUNT_COST` — one number, not per-slot), rather than introducing the repo's first per-gun-instance upgrade path.

Barrels share the mount's existing single heat/cooldown pool rather than getting their own: firing 3 barrels costs 3x the heat per volley (`gun.heat += HEAT_PER_SHOT * S.heatPerShot * w.barrels`), which is the entire balancing mechanism and needed no new per-gun state. The angular fan for multiple barrels (`BARREL_OFFSETS`) reuses the same pattern the `spread` power-up already established for firing several shots off one aim angle.

## 2026-08-02 — A shot's color is baked in at fire time, not read live

Reported as a bug: "projectiles fired from a cool barrel will turn red when the barrel later heats up." The shell's draw loop computed every shot's color fresh each frame from `world.cannon.od` (the battery's *current* overdrive tier) — so a shot's displayed color reflected the state of the battery *now*, regardless of what tier was active when it was actually fired. `fireGun` already baked `dmg`/`pierce` onto the shot object at fire time (so a shot's damage doesn't change after launch); color just hadn't gotten the same treatment. Fixed by adding `shot.col` at creation (`gun.type === 'ion' ? G.col : T.col`, preserving the ion cannon's own fixed color) and having the shell read `p.col` instead of recomputing. Worth remembering as a category: anything about to be baked onto an object at creation time should get *all* of its presentation state baked in together, not just the fields a test happened to check.

## 2026-08-02 — Drift Net → Feedline

Renamed for the third time (see the name-history note at the top of this file). Followed the same playbook as the 2026-07-30 all-four rename: full rename (directory, file names, internal game id, manifest entry, cabinet card, docs), accepting the loss of personal-bests keyed under the old id — there is one player, and it was already accepted once.

Caught in the process: the cabinet card's lore paragraph on `index.html` still had the "you are the thing that arrived" framing that the in-game help panel's lore line had already dropped a session earlier — the two copies had drifted because the fix only touched the file it was reported against. Worth a general note: when a copy fix is requested against one surface, grep for the same string elsewhere before assuming it's the only copy.

## 2026-08-02 — Flak Battery's standalone build is being retired (not yet done)

Noted here rather than acted on: the owner confirmed `flak-battery-standalone.html`/`build.mjs` — an early single-file distribution experiment predating the other three games — no longer needs to be maintained. Next session: delete the standalone file and `build.mjs`, remove its precache-exclusion comment from `sw.js`, and repoint `games/flak-battery/render-test.mjs`/`resume-test.mjs` at `flak-battery.html` directly (in-memory inlining via `tools/inline.mjs`, matching how the other three games' render tests already work without a checked-in standalone artifact).

## 2026-08-04 — The standalone build is gone

Done, as flagged above. `flak-battery-standalone.html` and `build.mjs` deleted; `render-test.mjs` now boots `flak-battery.html` through the shared harness like the other three games, and picked up a "the shell boots without throwing" test it never had (the standalone version asserted only on individual draw paths).

Worth stating the general lesson, because the artifact survived three sessions of "remember to regenerate it": **a generated file checked into the repo needs a reason to exist that outweighs being a standing staleness trap.** This one's reason evaporated the moment `tools/inline.mjs` could inline in memory — every regeneration after that was maintenance paid for nothing, and the one time it *was* forgotten, the render test silently validated old code for two builds.

## 2026-08-04 — "Header too high" was a flexbox overflow trap, not padding

Two rounds of feedback said the header sat wrong, and the first fix (adding `env(safe-area-inset-top)`, v25) was correct but incomplete. The actual clipping came from `body { display:flex; align-items:center; overflow:hidden }`: **a centerd flex item taller than its container overflows equally in both directions**, and with `overflow:hidden` the top half becomes unreachable — there is no scroll position that can reveal it. On a short phone with the shell at full height, that ate the header.

`align-items:flex-start` fixes it permanently; content can only ever overflow downward, which `overflow:hidden` handles gracefully. Worth knowing generally: centring is safe only when the item is guaranteed smaller than the container, and `overflow:hidden` turns "slightly too tall" into "silently unreachable" rather than "scrollable".

Related, found in the same pass: `fit.js`'s `GAP_AND_PADDING = 34` was a hardcoded stand-in for furniture that varies — the ≤560px media query drops body padding from 16px to 8px, and safe-area insets are unknowable at author time. It now measures the body padding, every `#shell` child that isn't the board, and the flex gaps. **A consequence worth remembering: Choke Point had to stop passing `extra`.** Its controls strip is a shell child, so measuring counted it and `extra` counted it again — the board shrank by the strip's height twice. `extra` is now documented as being only for furniture that lives *outside* `#shell`.

## 2026-08-04 — Choke Point's dead space was the button layout, not the grid

Reported as "make the game board bigger — there is dead space on the left and right". The instinct is to change the grid, and the plan called for exactly that — which would have meant redrawing all three hand-authored routes and re-validating the transpose invariants.

Measuring first showed the board was **height**-constrained, not width-constrained: `makeFit` takes `min(availableHeight, stageWidth / ratio)`, and the controls strip was 225px — three wave buttons at `flex: 1 1 100%`, each forced onto its own row, eating 28% of an 812px screen. Putting them in one row cut the strip to 165px, and the board went from 318×478 to 357×536 — the full 359px stage bar a 2px rounding gutter, with the grid and routes untouched.

The general shape: **when something looks too small, measure which constraint is actually binding before changing the thing that looks wrong.** The grid was never the problem, and changing it would have been a large, risky edit that also raised difficulty as a side effect.

## 2026-08-04 — Fast-forward steps more times; it does not step bigger

Choke Point's fast-forward runs `E.step(world, dt)` N times per frame rather than `E.step(world, dt * N)`. The engine is a pure function of `dt`, so the second looks equivalent and is not: at 4× a frame becomes ~133ms, far past the intervals the tower cooldowns and spawn release assume, and enemies would jump between positions instead of moving through them. Repeating a normal-sized step keeps every interval the engine sees identical to 1× — there are simply more of them, which is what "faster" should mean.

This is also why the multiplier lives entirely in the shell: nothing in the engine needs to know it exists.

## 2026-08-04 — Health as brightness, and why `dim()` had to be shared

Both Flak Battery (hp numbers on tough craft) and Choke Point (hp bars above every enemy) dropped their numeric readouts in favor of the thing simply going dark as it takes damage. On boards carrying 78 craft and 30+ enemies respectively, per-object numbers were competing with the thing the player is actually tracking.

The implementation forced a shared helper. `glowStroke` takes an `intensity` argument, but `extrude`/`extrudeRect`/`cube` do not — they issue several strokes *and* opaque fills internally, so one alpha could not describe "dimmer" for all of them, and a caller-side `globalAlpha` is explicitly documented as not working (each pass sets its own). So `dim(col, k)` scales the channels instead: for additive glow that is equivalent to lowering intensity, and it correctly darkens the opaque body fills too. Both games needed the identical maths, which is what made it `glow.js`'s problem rather than each caller's.

## 2026-08-04 — The "3D" cue was the joining edges, and the body fill

"Make the squares look more 3D" turned out to have two concrete causes, both already solved elsewhere in the repo and neither obvious from the phrasing.

First: `cube()` in `glow.js` strokes the four edges linking the front face to the offset back one, and its own comment already says these are "what say 'solid', not 'two squares'". Choke Point's enemies were using `extrudeRect`, which does not draw them; Flak Battery's segments were hand-rolled and omitted them. Adding them is most of the effect.

Second: both had near-black body fills, so the shape read as an outline on a dark board. The fix was already recorded verbatim for Choke Point's *towers* — at the default near-black the fill vanished into the background and the tower read as a hollow ring rather than as a solid object. The same lesson had to be learned twice because it was written as a comment on one call site instead of as a property of the technique.

## 2026-08-04 — Bigger craft need bigger spacing, and spacing caps chain length

Flak Battery's craft were drawn at `long = r * 2.8` (~36px) against a `spacing` of 30. Wider than the gap between them, so a chain fused into one continuous fence — the individual craft were not merely small, they were *invisible as objects*. Enlarging them without touching spacing would have made that strictly worse. Only rendering a real frame to PNG caught it; every test still passed.

So `SEGMENT_SPACING` became a named export at 42, with square craft at `r * 2.7`. That trade has a hard ceiling worth recording: the portrait path is ~4374px, so the 78-craft cap spans ~3276px, about 75% of the run. Push spacing or the cap much further and the tail is still entering while the head is at the floor, which makes recoil meaningless and eventually laps the chain onto itself. **Future difficulty should come from `hpScale`, which has no geometric ceiling** — a note now sits in the code beside `waveCount`.

A test failure caught something related and worth keeping: raising hp far enough meant a blindly-sweeping test bot could no longer chew deep enough to reach a splitter, so `'splits happen during real play'` started failing. The mechanic was fine; the bot was under-equipped for the wave it was testing. It now buys the upgrades and mounts a real player would have by then — a reminder that a test simulating "real play" has to keep simulating a *plausible* player as the balance moves.

## 2026-08-04 — Game gating is cabinet-only, deliberately

First-play-through unlocks (Flak Battery after a Feedline run, Choke Point at Flak Battery wave 10, Hull Breach at Choke Point wave 10) are enforced on the cabinet only. Direct URLs, bookmarks and the installed PWA's four shortcuts all still open any game, and `manifest.webmanifest` is untouched.

That was an explicit call rather than an oversight. Enforcing it inside each shell means four redirect paths, a way to strand somebody who deep-linked, and a real risk of locking out a player whose progress failed to persist — all to protect single-player progression that only one person can "cheat", and who chose the gate. Locking the front door is the entire intent.

One implementation note: progress is recorded by the games directly (`recordProgress` in each shell) and **not** inferred from `scores.js`. `submit()` only writes when a score improves, so a short run after a good one records nothing — reaching wave 10 once and then playing badly would have left the gate shut.

## 2026-08-05 — The side gutters were the safe-area insets, and v26's fix never touched them

v26 "fixed" Choke Point's dead space by shrinking the controls strip, measured a 2px gutter at 375×812, and shipped. The next round of feedback said the dead space was still there.

It was, and the measurement was the problem. At 375×812 the board cleared the stage width by **three pixels** — on a desktop browser, where `env(safe-area-inset-*)` evaluates to 0. A real iPhone spends 44–59px on the notch or Dynamic Island and ~34px on the home indicator. Feeding those back through the same arithmetic (extra body padding standing in for the insets) produced a **63px gutter on each side**, which is the reported dead space almost exactly.

Two things worth keeping from this:

- **A layout measurement taken without simulated insets is not a measurement of a phone.** It is a measurement of a desktop that happens to run the same CSS. Any future check of "does the board fill the width" has to add the insets explicitly, and the browser pass in CLAUDE.md now says so.
- **`min(availableHeight, stageWidth / ratio)` pays every height shortfall out of the width.** That is right when the whole board must be visible without scrolling, and wrong when the board is the thing you are aiming taps at. `makeFit` gained an opt-in `fillWidth` that spends the full width and lets the page scroll instead, paired with a `body.scrolls` class because the default `overflow:hidden` would otherwise make the pushed-down furniture unreachable. Gutter is now 2px at every inset level tested, and the board on a notched 375px phone went 296px → 357px wide.

The grid, `CELL` and all three routes were left untouched. The plan had called for changing them; the measurement said not to.

## 2026-08-05 — Choke Point: towers level themselves, money buys the class

The manual three-tier upgrade is gone. It always lost the same argument: an upgrade competed for scrap with another tower, and another tower nearly always won, so the tiers were something you bought when you had run out of places to build.

Splitting the two solves it. Towers earn their own levels by fighting — XP for damage dealt, up to level 10 — and money buys a **per-class armory** that persists between runs. Placement earns, purchase compounds, and neither is spending the other's currency.

Three details that are not obvious and are load-bearing:

- **XP is capped at the target's remaining health.** Credit the full swing and a Breaker parked over the spawn levels fastest of anything on the board, on damage that killed nothing. Overkill pays what it killed.
- **Each class buys its speciality cheap and its opposite dear** (Node rate/splash, Breaker splash/rate, Coil range/damage). Without that the four tracks are the same four tracks for everyone and the three classes converge on whichever build is strongest. The discount is what keeps a Node a Node however much goes into it.
- **The engine holds `classUpgrades` but never touches storage.** `stats(w, tower)` has to be the only place numbers come from, so the armory lives on the world; the shell loads and saves it. Same split as every other engine here, and the reason `resetGame` deliberately leaves it alone.

Because the armory only ever grows, every run after the first would otherwise be easier than the last. **Difficulty (easy/medium/hard) is the counterweight** — the player's dial rather than automatic scaling, and it rides along with the score so a Hard wave 14 is never filed against an Easy one.

## 2026-08-05 — Fast-forward and rush are different controls, and deleting one was a mistake

v26 removed `rushWave` on the reasoning that the new fast-forward covered it. It does not, and the distinction is worth stating because it was got wrong once already:

- **Fast-forward speeds up time.** Towers fire proportionally faster, so the wave is exactly as hard and merely shorter. It is a convenience.
- **Rush speeds up the enemy.** Towers keep reloading at their normal rate while the wave arrives sooner. It is a gamble taken for the bounty.

Restored, alongside fast-forward and auto-advance, which are three answers to three different wants. This supersedes the v26 entry claiming the engine "got smaller" by dropping it — it got smaller by dropping something that was doing a job.

## 2026-08-05 — Flak Battery: upgrades per emplacement, with the prices left alone

The four branches moved off the world and onto each gun; `stats(w)` became `stats(w, gun)` and every caller now has to name a mount. The mechanical part was a wide but shallow refactor. The design decision was **not rebalancing afterwards**.

Under the old shared tree a new mount arrived already carrying every tier the first had bought, so more mounts was strictly more gun and the only question was how fast you could afford them. Now a mount arrives bare and the full tree costs five times as much, which is the entire point: a fifth gun competes directly against deepening the four you have. Wide-and-shallow covers the board; narrow-and-deep punches through armor; no run affords both.

Worth flagging for whoever tunes this next: the five-fold bill is deliberate, not an oversight, and `fullBatteryCost()` exists to make the ceiling checkable.

## 2026-08-05 — The mortar's `arc` flag had never been read by anything

`fireGun` set `arc: G.arc` on every mortar round and **nothing anywhere consumed it**. The gun's entire selling point — "reaches over the front rank" — described behavior that did not exist, and had not since the mortar shipped. The tuning was fine; the feature was absent.

Rounds now carry a `travelled` distance and cannot collide inside `MORTAR_ARM`. Implemented as an arming distance rather than a real parabola because the board is top-down: there is no third axis to arc through, and "cannot hit anything for the first N pixels" is the same rule a lob actually gives you. The shell draws the height that is not in the model.

The general lesson is about flags rather than mortars: **a field set at one end and read at neither is invisible to every test that does not assert on behavior.** The unit tests all passed, the render tests all passed, and the gun was inert for months. The new tests assert that a lobbed round *misses* something a plain round hits at the same range — a behavioral claim, not a field check.

## 2026-08-05 — Extra barrels are lateral, not angular

`BARREL_OFFSETS` used to be an angular fan: same muzzle, slightly different headings. That is not what extra barrels look like — they sit either side of the main one and fire alongside it, and a fan diverges more the further the rounds travel.

Now the offset displaces the muzzle perpendicular to the aim and every round keeps the identical heading, so they stay parallel for their whole flight. Flanking rounds are smaller and weaker (`SUB_BARREL_DMG`/`SUB_BARREL_R`), which is what keeps a third barrel from being a third whole cannon.

Both the mount art and the shop portrait **read the offsets from the engine** rather than eyeballing a matching drawing. The picture and the geometry cannot drift apart, which they otherwise would the first time either was tuned alone.

## 2026-08-05 — The wave-7 cliff, and why more columns was the wrong answer

Reported as "after wave seven the difficulty drops too fast". The cause is exact: `waveCount` is `min(20 + wave*9, 78)`, which reaches its ceiling at wave 6.4. From wave 7 the column stops growing, and length is the escalation a player can actually *see* — speed keeps climbing to wave 12 and `hpScale` to 18, but neither reads as "more" the way a longer column does.

A second and third column looks like the obvious fix, and it is recorded here as rejected so it is not retried on the same reasoning. **Splitting a wave's craft across two chains is not the neutral rearrangement it appears to be.** Each chain grows its own head; a head is both the toughest kind and body-armored while anything trails it. Two columns of 39 therefore carry ~21% more health than one of 78, and much more of it sits behind armor. Measured against the balance guard, that step put a *perfectly played, fully maxed* battery into its first breach the moment the second column appeared — at every threshold tried, waves 13 through 16. The board got harder in a jump rather than on a curve.

The climb comes from `hpScale` instead, which is what the note on `waveCount` had recommended all along: a `past7` term on top of the existing rate, 26% steeper at wave 14 than v26 and still rising where v26 flatlined at its cap.

Method note, because it is the reusable part: every number above came from running the balance guard's own bot headless and printing the wave at first breach. Three tuning attempts were rejected on measurements, not on how they read.

## 2026-08-05 — A breach opens the shop, and the same wave comes back

Losing a life used to respawn the wave instantly. That meant the only chance to spend scrap was a clean clear — precisely the run you had not just had — so the scrap earned off the column that broke through had nowhere to go.

`breach` now sets `shopOpen` and a `retry` flag; `nextWave` reads `retry` to know this is the same wave again rather than an advance. The shop titles itself "Regroup" instead of "Refit" and its button says which wave it is putting you back into, because landing in a shop headed "Next Wave" after losing one reads as the game having skipped it.

## 2026-08-05 — Touch aiming splits on the breach line

Relative dragging exists so a thumb can rest low and never cover the board. That reasoning holds *below* the floor line, where the battery and thumb band are. It does not hold above it: if you have already reached into the play area then your hand is over the board regardless, and at that point relative dragging is strictly worse than pointing at what you want to hit.

So the rule is now positional. Below `FLOOR`, the drag as before. Above it, the guns point where the finger is — routed through the existing `aimTarget`/`slewAim` path, so the traverse cap still applies and tapping across the screen swings the turret rather than teleporting it. Crossing the line mid-gesture switches modes, which is what a rule stated as "above the line" should do.

`FLOOR` was chosen over an invented band because it is the line a craft breaches at: the player can already see it.

## 2026-08-05 — Audio was resumed on a one-shot listener

Reported as "sound doesn't work". Instrumenting the live page showed the context created, `state: "running"`, and oscillators produced on cue — so the wiring was fine and the bug was elsewhere.

`menu.js` resumed the AudioContext on `pointerdown` with `{ once: true }`, on the reasonable-sounding theory that a context needs waking exactly once. It does, until something suspends it again, and on iOS plenty does: backgrounding the tab, an incoming call, locking the phone, re-entering the installed PWA. After any of those the context returns suspended and, with the listener already spent, nothing was left to wake it. The game played on in silence for the rest of the session.

Resuming is a no-op on a running context, so the fix is simply to stop being clever: wake on every gesture, plus on `visibilitychange` — which is the exact moment an interruption ends and before the player has touched anything.

Separately, `fire()` was the quietest entry in the library at `gain: 0.12` against 0.2–0.3 everywhere else, and at 50ms through a phone speaker it was not really there. Raised to 0.2, still under the impact sounds it causes.

## 2026-08-05 — Test helpers that assume the map

Reordering Choke Point's routes by difficulty broke a dozen tests at once — tests about armor, splash resistance, slow immunity and target re-acquisition, none of which have anything to do with route order.

The cause was two helpers that took `firstBuildable(w)` (the first non-path cell, scanning from the top-left) and then looked for a path point within range of it. That only ever worked because route 0 happened to start in the top-left corner and run along the second row. The helpers now search for a cell that genuinely overlooks a stretch of route, with a `span` argument for tests that need two enemies near each other.

The pattern is worth naming: **a fixture that depends on incidental map geometry fails far from its cause.** Nothing in "armor blunts small hits" hints that it is coupled to where route A starts. Searching for what the test actually needs is barely more code and does not care what shape the board is.

A second instance of the same class, in Hull Breach: a new pierce test set up a ball and a brick but left `w.running` false, so `step` returned immediately and the ball never moved. The assertion was on the velocity the ball *started* with — so it passed, for entirely the wrong reason. Assertions about "did this change" want a before-and-after, not a state that a no-op also satisfies.

## 2026-08-06 — Two flicker fixes are needed, not one

Choke Point's towers "cycled between ready and unready when squares are right on their periphery". The shell drove the barrel animation straight off `towerReady`, a bare distance test — so an enemy sitting on that circle flipped the answer every frame, and `BARREL_SPEED` (full extension in ~0.19s) made the pump fast enough to read as a strobe.

The fix is two mechanisms, because either alone leaves a real case open. **`READY_SLEEP_MARGIN`** makes waking and sleeping happen at different distances, which covers a single target loitering exactly on the threshold — jitter in *space*. A **hold timer in the shell** keeps a tower deployed for 1.2s after the last frame that had something in reach, which covers a stream of enemies passing with gaps between them — jitter in *time*. Hysteresis alone still pumps on the second case; a timer alone still pumps on the first, just more slowly.

The margin lives in the engine (it is a number about the simulation's geometry) and the timer lives in the shell (it is about how long a picture holds). `towerReady` kept its signature and gained an optional margin, so nothing else had to change.

## 2026-08-06 — A discounted upgrade that does nothing is worse than no discount

"Coil's cheap upgrade is splash" turned out not to be a one-line swap. Coil's base splash was **0**, and `stats` grows splash multiplicatively — so the splash track changed nothing on a Coil at any price. Making it the discounted track would have been advertising a bargain on an upgrade that does not exist.

Worse, the same bug was already live on **Node**, where splash is the `weak` track: the armory charged a *surcharge* for an upgrade that did nothing whatsoever. A dear option is a judgement call the player gets to make; a dear option that does nothing is a trap.

Both classes got a real base splash — Coil 24px (about a third of a cell, so it chills a small cluster, which is what `SLOW_BRITTLE` wants since setting up three targets is worth three times setting up one) and Node a token 12px that stays under half a cell even maxed, so a Node never becomes a cut-price Breaker. Coil's `weak` moved to range in exchange, making it short-reach area support rather than a long-reach single-target debuff.

There is now a test asserting **every track moves a stat on every class**. The general shape is worth remembering: a multiplicative growth on a zero base is a silent no-op, and no test that only checks "the number went up" will ever see it.

## 2026-08-06 — Cutting XP tenfold, not a hundredfold

The feedback said reduce the XP bounty by 100x, then corrected to 10x. Worth recording *why* the number mattered, because the two are not the same feature.

At 100x, the full 1→10 climb costs about 60,000 damage from a single tower, against a wave-14 board of roughly 4,600 total hp — a tower would need the damage of a dozen deep waves to max out, so level 10 would simply not be reachable inside a run and levelling would become a background drift with no visible pay-off. At 10x it is about 6,000 damage, so a well-sited tower maxes out somewhere in the low-to-mid teens: still a real climb, still an achievement, but one that happens.

Implemented as a named `XP_PER_DAMAGE` beside `XP_KILL_BONUS` rather than by scaling `xpForNext`, so the curve's shape — and the two tested Breaker-reach requirements that hang off levels — are untouched, and there is exactly one number to turn next time.

Knock-on worth noting: the popup printed `Math.floor(t.xp)`, which at a tenth the rate sat on 0 through the first dozen kills and read as levelling being broken. It is a progress bar now. **A display that rounds is a display that has an assumption about scale baked into it.**

## 2026-08-06 — Moving a tower costs exactly what selling and rebuilding would

Choke Point gained a move verb. The design question was the fee, and there are only really three answers: free, full price, or the sell-and-rebuild cost.

**Free** makes placement weightless — the right play becomes dragging the whole defense along behind every wave, which is busywork, not a decision. **Full price** leaves the sell-and-rebuild workaround strictly cheaper, so the button would be a trap. `sellValue` (half the build cost) is exactly the money the workaround burns: moving is never a worse deal than what players would do anyway, and never free either.

Level and XP survive the move. They were earned by fighting rather than bought, and a veteran tower you can never re-site is the exact situation the verb exists for. The cooldown resets on arrival so a move cannot double as a free reload, and moving is allowed mid-wave — the fee is the brake, and the moment you learn a placement is wrong is the moment it is being tested.

The gesture change is the part that needed care: a press on a tower is **ambiguous** until it either travels or lets go. Opening the popup on `pointerdown` (as it did) made the popup flash open at the start of every drag, so the popup moved to `pointerup` behind a small travel threshold. And the board draws every legal destination while a move is pending, because a tap that silently does nothing reads as a broken feature rather than as an illegal cell.

## 2026-08-06 — Multi-barrel goes per-emplacement, reversing 2026-08-02

The 2026-08-02 entry chose battery-wide barrels over per-gun, on two grounds: it matched how mount *count* already worked, and it avoided introducing the repo's first per-gun-instance upgrade path.

**The second reason no longer exists.** v27 moved the entire four-branch tree onto the gun, so per-gun-instance upgrades became the norm — and that left the barrel count as the one thing about an emplacement that was not bought on that emplacement's tab. Reversing the decision is what makes the shop consistent, so this is a follow-on from v27 rather than a change of mind about the original trade-off.

Nothing about the balancing needed rework, which is the tell that the original heat design was right: heat is per-gun and already scales with barrel count, so three barrels still costs three times the heat. Only the price moved — `[260, 460]` was priced as a single battery-wide purchase and would have been an unreachable bill paid five times, so it came down to `[140, 250]`.

`hydrate` reads the old top-level `w.barrels` as a fallback and applies it to every mount, which is exactly what the old build did. Same move as v27 reading both `charge` and `components` in Choke Point. **When a field moves from the world onto its parts, the old shape is not junk — it is a statement about all of the parts.**

## 2026-08-06 — Research: a second currency, because the first one kept buying the same thing twice

Gun types were unlocked with scrap, per run. So researching the railgun, dying, and researching it again was the same discovery bought over and over — out of the same pocket that was supposed to be buying guns, which made every unlock a question of "or I could just upgrade what I have". That is the identical failure Choke Point's manual tower upgrades had, and it gets the identical answer: **separate what a run earns from what a player keeps.**

Scrap stays the run economy. Research points are what a whole run was *worth*, and they buy two things: gun types, learned once and forever, and the last two tiers of each branch. Fitting a gun still costs scrap every run, so the in-run decision survives and only the repetition goes.

Points are paid **at the end of a run, from the wave reached**. End-of-run so a strong opening cannot be farmed by restarting; from the wave reached so the thing that earns progression is the thing the player is already trying to do. `awardResearch` is idempotent, because a game-over screen can re-render.

Shape copied wholesale from the armory: the engine holds it on the world so `upgradeCost`/`canAfford` stay the only things that decide what is buyable, and the *shell* does the storage. The key stayed local to the shell rather than going into `shared/` — same call as `ARMORY_KEY`, since one game having a feature is not yet a shared abstraction.

Two consequences that were not obvious going in:

- **`gunUnlocks` had to leave the snapshot.** It is a projection of permanent research now, not run state. Storing it would let a save carry a gun the current research has not bought, and — the case that actually matters — would pin a resumed run to whatever was known at save time, even after more had been researched since. It is re-derived on `hydrate` instead.
- **A locked tier must not read as "Maxed".** Both are disabled buttons, but one is the end of the road and the other is a signpost to the Research tab. Same pixel, opposite meanings; it says "Needs research" and is tinted toward the research color.

The counterweight problem is **open, deliberately**. Persistent progression makes each run easier than the last, and the current difficulty was explicitly praised ("I like the difficulty. The ramp up after level seven is challenging"). Choke Point answered this with `DIFFICULTIES`; Flak Battery has no such dial and is not getting one this round, because it should be tuned against evidence of how soft the curve actually goes rather than pre-emptively. `researchEarned`'s constants and the RP prices are first drafts.

## 2026-08-06 — Hull Breach's easier opening had to pay for itself

Levels 1-2 are single-hit plating now and level 3 caps at two hits, because level 1 shipped three-hit bricks in its back rows — repeat hits on one cell, asked of a player who does not yet have the paddle-angle control to aim them.

The catch: salvage is `brickSalvage(maxhp)` per brick, so softening the opening also roughly halved what it pays — and the **shop opens on the first clear**, so an easier opener would have bought a slower one. `softClearBonus(level)` pays back exactly the difference, computed from the same `brickPresent`/`brickHp` the field is built from so it cannot drift, and returning zero from `ARMOR_FROM` on where nothing was taken away.

The alternative — raising `brickSalvage` — was rejected because it would decouple pay from armor on *every* level to fix three, and pay-scales-with-armor is the property that makes digging out a back row worth doing.

Worth generalising: **changing a difficulty knob that also feeds an economy changes the economy.** Nothing in "make the early levels easier" says "and halve the opening income", but that is what it did.

## 2026-08-07 — Losing was a promotion

`resetGame` advanced `routeIndex` on every call, so every loss moved you to the next circuit. The routes are ordered by difficulty, longest and most forgiving first — which means **failing route 1 handed you route 2**. A player who cannot beat the easiest board was given a harder one, and the only way back to the board they were actually working on was to lose twice more and wrap around.

It was written as "play again is a different board", which is a good instinct badly aimed: variety on a *replay* is worth having, progression on a *failure* is not. Circuits are earned now. `resetGame` takes the route it is told and nothing else; the shell picks it, and it picks the furthest one the player has unlocked at the current difficulty.

## 2026-08-07 — A tower defense with no finish line is a game you can only lose

Choke Point was endless, so the best possible run ended exactly like the worst: the core breached. There was no way to express *taking* a circuit, which made every unlock condition impossible to phrase.

Each difficulty now has a win wave — 50 / 100 / 150 — and higher difficulties ask for longer runs as well as harder ones, so the three are not interchangeable ways to play the same length of game. Winning banks the circuit and opens the next, and opens the difficulty above on the first win.

**The banner offers both doors**, at the owner's call: "Next circuit" and "Keep going". The unlock is banked either way. Somebody who has just built a defense that survives 50 waves has a reasonable question about how far it actually goes, and there is no reason to make them trade the reward for the answer.

`won` is in the snapshot and `justWon` is not, and the split matters: `won` is a fact about the run (so a resumed one is not congratulated twice), while `justWon` is a one-frame edge for the shell, and restoring it would fire the victory banner again on the first frame back.

## 2026-08-07 — Only easy is open, and the gate is not one localStorage edit deep

Medium unlocks on any Easy win, Hard on any Medium win. **One win, not a clean sweep** — requiring every circuit at a difficulty before the next appeared would put three full runs of gate between a player and the thing they are ready for.

Two consequences worth writing down. `DEFAULT_DIFFICULTY` moved from `medium` to `easy`, because the default has to be something a new player actually has; that in turn meant `START_COMPONENTS`/`START_INTEGRITY` had to stop hardcoding `DIFFICULTIES.medium` and derive from the default instead, or a constant would name one difficulty while `createWorld` used another. And `readDifficulty` re-checks the gate on the way out: a stored difficulty from before it was earned must not be honored, or the whole thing is one edited storage key deep.

## 2026-08-07 — "Continuous" was waiting for the board to empty

The Auto toggle started the next wave on the wave-*clear* edge — everything spawned and everything dead. So there was still a lull at the end of every wave while the last stragglers were chased down, which is exactly the pause the toggle exists to remove.

It now opens the next wave as soon as the current one has finished *spawning*. `startWave` has overlapped since v25, so this is not new machinery — it is letting existing machinery do what it was built for. Verified in a browser: waves genuinely overlap, with enemies on the board and a queue still draining.

## 2026-08-07 — The turret pointed at the ceiling, and it was the v28 hold timer's fault

Reported as "sometimes the turret doesn't point at the target". `t.aim` is only set for an enemy inside *firing* range, but the barrel deploys on the looser ready reach — and v28 added a 1.2s hold on top of that to stop it strobing. That opened a real window where a tower is visibly deployed and tracking nothing, and the draw code's fallback for "no target" was `-Math.PI / 2`: straight up. The nearest surge is right there and the gun is facing the sky.

Aim is presentation state now, kept in the shell beside the barrel extension — the engine has an opinion about what a tower *shoots*, not about which way a drawing faces between shots. It tracks the closest enemy within the reach that woke it, holds its last bearing if even that is gone, and eases at a traverse rate rather than snapping between targets.

The general note: **a fix that extends how long a state is visible will expose whatever that state's fallback rendering is.** The hold timer was correct; it just made a pre-existing hole in the draw path last long enough to see.

## 2026-08-07 — The armory became a table because the pricing is a comparison

Three stacked per-class cards meant comparing what a track costs *across* classes needed scrolling between boxes — and that comparison is the entire point of `SPEC_DISCOUNT`/`WEAK_PENALTY`. Side by side in a grid, "cheap here, dear there" is just the row you are looking at.

Each cell is the buy button and carries both things a player wants to know about a track: the next price on top, five pips underneath. That also retired the `cheap`/`dear` word tags — the cell's own border tint says it, in the place the decision is made.

## 2026-08-07 — Every carrier dropped, and that made power-ups wallpaper

`kindForIndex` makes one segment in six a carrier and every one of them yielded a pickup, so a wave-10 column of 54 craft rained about nine. An effect was almost always running, which is the opposite of what a power-up is for: nothing about grabbing one is a decision if the next is ten seconds away.

`DROP_CHANCE` is 0.26, so a deep wave yields two or three. Implemented inside `rollDrop` rather than at the call site, so **one carrier is still one LCG advance** whether or not it drops — putting the coin flip outside would have made the drop *sequence* depend on how many carriers died, and a seeded run would no longer replay. The yes/no reads the top bits and the kind reads the low ones, since an LCG's low bits are its least random part and the coarser decision deserves the better ones.

## 2026-08-07 — #fxbar had no CSS at all

The active-power-up strip was a bare `<div>` inside `#stage` with not one rule anywhere. So it sat in normal flow below the canvas, added unmeasured height to the stage, and pushed the absolutely-positioned heat gauge (anchored to the stage's bottom) down on top of it. Its entries were undelimited spans, so two effects read as one string. Both halves of "power-up timers overlap with the UI and each other", from a single missing selector.

Anchored bottom-right now, out of flow, opposite the heat gauge and stacking upward. The countdown also went from tenths to whole seconds: a tenths readout on a 9-second timer changes 60 times a second and cannot be read at that size.

Worth generalising: **an element with no CSS is not neutral, it is in flow** — and inside a container whose other children are absolutely positioned, that is a layout bug waiting for someone to add content.

## 2026-08-07 — Cutting the text back

The instruction was to remove descriptions wherever possible and shorten the rest, and the useful principle turned out to be: **delete anything the interface already says.**

The cabinet's cards carried a lore line *and* a rules paragraph, above a `.how` line naming the control — the paragraph restated what the card obviously was, so it went and the lore stands alone. The armory's note explained spec/weak pricing that the table's own tinting now shows. Choke Point's help lost its whole enemy-roster paragraph: color and size carry that, and a player meets one new type at a time anyway. Flak Battery's Refit card explained where research is bought, on a screen with a Research tab in the tab strip.

What stayed: the one-line lore per game (a deliberate call from the naming pass), the keyboard lines, and anything naming a rule that is genuinely invisible — a Coil making slowed targets take more damage from *other* towers cannot be inferred from watching.

## 2026-08-08 — The Choke Point win was unreachable, and it was v29's fault

Reported as "no win scenario after level 50 completion on easy". It reproduces: with Auto on, a run reached wave 61, sailed past the win wave, and never won.

Two v29 changes conspired. Waves overlap — `startWave` works mid-wave and bumps `w.wave` — so the wave *number* runs ahead of the fighting. And v29 made Auto open the next wave the moment the current one stopped *spawning*, precisely so there was no lull. Together the board almost never empties, and the win hung off the wave-**clear** edge, which therefore almost never fired.

The win is a **state** check now — "am I at the wave, and is the board clear?" — asked every frame. A state cannot be missed by being on the wrong frame; an edge can. It still requires the board genuinely cleared, so it cannot be had by spamming Start Wave, and Auto stops auto-starting once the win wave is reached so the run is always allowed to resolve.

`wavesCleared` is now tracked separately from `wave`. Once waves overlap these are different numbers and only one of them is honest about what the player actually finished.

The general lesson, and it is not the first time in this project: **an edge is a claim that you will be looking at the exact moment something changes.** Every feature that made waves flow more smoothly made that claim less true.

## 2026-08-08 — Convergence, take two: the tiers buy *reach*, not *degree*

Superseded the entry below, on a report that stands on its own: at higher waves a command ship that got in close was nearly impossible to destroy. That is true, it is measurable, and the first version of convergence made it worse rather than better.

The measurement that mattered was the one I had not taken. My first pass optimised for *total column damage* — perfect aim on a dense 78-craft column — and concluded focusing was a downgrade. The actual pain point is the opposite case: one hard target, close in. With five mounts converging at a fixed 620px and a command ship at 137px, the rounds pass either side of it. Time to kill, escort thinned to 12: **9.9s**.

Worse, `MIN_FOCUS = 500` — a floor I added to stop the outer mounts angling sideways — clamped the focal point to 500px while the target sat at 137. So convergence pulled the guns to a distance that was wrong for everything. It measured *worse than the fixed point* at close range, and I read that as "focusing does not work" rather than "the floor is in the wrong place". The floor is 120 now.

Two design corrections, both from measurement:

**The focus engages by range, not always.** Far out the fan is an asset — five mounts on one distant point sweep a column and hit many craft at once. Close in it is the whole problem. So convergence commits only inside an engagement range.

**The tiers buy how far out it engages, not how completely it converges.** Interpolating the *degree* produced a non-monotonic curve where tier 2 was worse than tier 1 at close range: a battery focused halfway to its target has neither the fan (which sweeps) nor the point (which kills), and the middle is worse than either end. Buying "engages sooner" is monotonic by construction — every tier is the last plus more board where the guns commit.

The result, measured across tiers:

| | close (137px) | mid (238px) | long-column run |
|---|---|---|---|
| none | 9.9s | 11.3s | wave 20, 0 breaches |
| tier 1 | **3.5s** | **3.9s** | wave 20, 0 breaches |
| tier 5 | 3.5s | 3.9s | wave 16, 7 breaches |

**Tier 1 is a pure win** — it solves the reported problem with no measured cost, because it only engages right on top of the battery where the fan was never helping. The higher tiers reach further out and genuinely trade sweep for reach, which is a choice worth offering but must not be forced at the first purchase. Both properties have tests.

The lesson is about benchmarks, not turrets: **a synthetic measurement encodes a playstyle, and mine encoded the one the feature was not for.** "Focusing is a downgrade" was a true statement about sweeping a dense column and a false statement about the game.

## 2026-08-08 — [superseded] Focusing the guns is a downgrade, and the fixed focal point was load-bearing

The request was an upgrade making the battery's focus point flexible so the guns could focus fire as the column advances. Built, measured, and it made the battery *worse* at every tier — wave 20 with no breaches unupgraded, wave 9 with twelve breaches at maximum convergence.

The reason is worth writing down because it looks like a bug and is not. Five mounts spread laterally, all aiming at one distant point, throw a **fan** across the column and hit many craft at once. Focusing them concentrates that damage onto fewer craft: more damage where you pointed, less everywhere else, and against a dense 78-craft column that is a bad trade. The flat 620px focal range was not a limitation nobody had got round to fixing. It was doing work.

Three variants were measured before accepting that: tracking alone, tracking with a floor on how close the focal point may come, and tracking plus a stagger so each mount focuses a little deeper and the battery rakes a stretch of the column rather than drilling one hole. All three traded breaches for score.

So it ships as what it actually is — **a trade, and the blurb says so**: "harder hits, thinner cover". Roughly +20% score and more leaks. That is a legitimate upgrade, and it is what focus fire costs in every game that has it. What it is not is a straight improvement, and selling it as one would have been the v28 lesson repeated: a dear option that quietly makes you worse is worse than no option.

The test that caught it now excludes convergence from its "fully maxed" build, with a note, because that test asks whether the hp curve can be out-*damaged* and convergence redistributes damage rather than adding it.

## 2026-08-08 — Splitting the upgrade tree had to divide the cost, not multiply it

Four branches carrying two or three stats each became nine carrying one. Barrel was damage *and* round size; Chamber was heat *and* cooling *and* lockout. Every purchase was a bundle, and no card could honestly say what it sold.

The first pass repriced each new branch on its own merits and pushed the full tree from 3,873 scrap to 5,606 — a 45% difficulty increase smuggled in under a UI change. The branches a given old branch split into now **sum to what that old branch cost**: Barrel's 945 is Damage 518 plus Calibre 427. The tree is the same investment cut into more, smaller decisions, and convergence is the only genuinely new line of spend.

There is a test asserting each split sums back, and another asserting every branch moves exactly one stat — with one documented exception, Munitions, which carries `bounces` alongside `pierce` because both describe what a round does after its first contact and neither is worth its own card.

## 2026-08-08 — Research had nowhere to go once everything was unlocked

Learning a gun type was a one-off: pay the points, own it forever, numbers never move again. So a player who liked a gun had nothing further to spend on it, and research past the last unlock had nowhere to go at all.

**Marks** are permanent upgrades to a type's base line — applied to every mount carrying it, in every future run. `gunStats(w, type)` is now the only place a gun type's numbers come from; the raw `GUN_TYPES` table is no longer read directly by anything that fires.

The starting cannon can be marked even though it can never be *learned*. It is the gun every run begins with, and being the one type that could never improve would have made it strictly a thing to replace.

## 2026-08-08 — Spread belonged to the battery, and a fan is a property of a gun

One caught pickup gave all five mounts a three-shot fan, which turned a single catch into a wall of rounds and made aiming irrelevant for nine seconds. Rounds now carry the mount that fired them, so a pickup shot down goes to the gun that shot it. Caught in the band instead — where no gun earned it — it goes to the mount nearest where it landed, which is the one the player steered under it.

## 2026-08-08 — The shop should not remember where you were

Reopening on the last tab sounds helpful and is not. The tab you were on three waves ago is rarely the one you want now, and worse, it is *invisible*: you tap Refit and arrive somewhere you did not choose, on a screen whose entire job is telling you which gun you are spending on.

It opens on a new **emplacement overview** — a card per mount showing its gun, barrels and how deep its tree is — because the first question between waves is "which of these needs the money", and the tabs made you pick a mount before you could see it. After losing all lives it opens on **Research** instead, since research is the only thing a finished run leaves you. Deliberately not on the first Begin of a session: a player who has never played has nothing to spend.

## 2026-08-08 — Feedline's win, calculated, and why it needed checkpoints

576 cells; a wire starting at 4 and growing 2 a meal; 286 meals to fill the board; about 4½ minutes of flawless play.

The length was never the problem. The tick rate bottoms out by meal 60, so **226 of those 286 meals happen at 16.7 cells a second** with a wire hundreds of cells long threading through itself — and one mistake in minute four costs all of it. That is what made the win read as theoretical rather than merely hard.

Checkpoints at the quarters, banked the moment they are crossed — waiting until the end of a run would only ever record runs that did not need the help. Restored as `{eaten, score}` rather than a board: the exact coils at the moment of a checkpoint are usually the shape that just killed you, and `eaten` carries both the length and the speed since both derive from it.

Laying that wire out found a real bug. The serpentine ends flush against a wall whenever the length is a whole number of rows, and 144 cells on the 18-wide portrait board is exactly eight. Continuing "the way the fold was running" put the head in the corner facing off the edge, dead on the first tick. The heading is searched now, and every checkpoint on both grids is asserted survivable — the bug depended on length versus row width, so the test has to walk both.

## 2026-08-08 — Feedline's sensitivity slider was backwards

Labelled "Swipe sensitivity", it stored a raw pixel threshold on a 4-40 scale — so sliding right made swipes *less* sensitive, and the default sat at 10px, 17% along its own travel, with most of the range too dead to play with.

It is a real 0-100 sensitivity now, higher meaning more sensitive throughout, mapped onto a 4-18px range. Taking "80% on the old scale" as the target gives 11px, which is exactly the midpoint of the new range — so the default sits at 50% with equal usable room either side, as asked. A new storage key, because the old and new values are indistinguishable by inspection and misreading one as the other would silently recalibrate a player's swipe.

## 2026-08-08 — Perspective: what reads depth, and what must not

The board is a column descending toward you — the top of the screen is far, the breach line is at your feet — and nothing in the art said so. A craft at the top was drawn exactly like one about to breach, so the descent read as sliding rather than approaching.

Everything standing on the **ground plane** now reads depth from one function: craft, the road, the tether. Shots and the battery deliberately do not. They are near-field and yours, and scaling a round by range would make an upgraded shot look weaker at distance, which is a lie about a stat.

Kept gentle — 22% total falloff — because `seg.r` is untouched and must stay so. A craft drawn 12% smaller at the top still has to be hit by a round passing through the same pixels; anything stronger and the drawing stops matching the hitbox in a way players feel as unfairness.

The road took three attempts, and the failures are the interesting part. One stroke per leg leaves a visible step at every corner where two widths meet. Subdividing into short overlapping strokes fixes the step and introduces something worse: translucent round caps **accumulate alpha** where they overlap, and the road comes out beaded like a string of pearls. It is a single filled ribbon now — offsets computed either side of the path and filled once — because one fill blends once.

## 2026-08-13 — Feedline's checkpoints shipped, worked, and were unreachable

The report was "the checkpoint system didn't get implemented". It was: `CHECKPOINTS`, `checkpointReached`, `resumeFromCheckpoint` and `layoutWire` were all in the engine, tested, and browser-verified.

The first checkpoint sat at 25% of the board — 70 meals, length 144, roughly 80 seconds of clean play. Almost no run gets there, so no player had ever seen one fire, and the honest conclusion from the outside is that the feature is missing. The design failed on its own terms: the point of banking was *mini wins*, and the first mini win was further away than most runs reach.

The ladder now starts at 5% and spaces out — `[0.05, 0.09, 0.14, 0.20, 0.28, 0.38, 0.50, 0.64, 0.80]` — so the first bank is about 13 meals in and an ordinary run sees two or three. The HUD gained a bank bar showing progress toward the next one, because a system whose only evidence appears on the death screen is a system nobody knows they have.

Making the ladder denser re-broke the serpentine wall bug from the last round in a new place: the 5% checkpoint lays out a wire with only two cells of run ahead of the head, and the direction search — which took the first legal heading — picked a wall two ticks away. It picks by **run length** now, longest clear line wins, and the test bar is `RESUME_RUN = 5` because the deepest checkpoint genuinely only has six cells of room.

## 2026-08-13 — Flak Battery stopped getting harder at wave 17

"Too easy once you have three guns around 15/45, about wave 30." The cause is arithmetic, not balance feel: `hpScale` was `Math.min(HP_SCALE_MAX, …)` and reached its 6.5 ceiling at wave 17, while `waveCount` capped at 78 craft by wave 7. **Every wave past 17 was identical.** The player kept upgrading; the game did not.

Two changes, chosen together over "more chains" (rejected in 2026-08-05, and for the reason recorded there):

Health keeps climbing past the knee on a gentler endless slope (`HP_PER_WAVE_ENDLESS`) rather than going flat — wave 50 now scales 10.5 against the old 6.5. The old ceiling still shapes the early game, so nothing before wave 17 moved.

The **mix** escalates too. `kindForIndex` promotes plain craft to hardened/shielded/armored as waves deepen, deterministically by slot so a seeded run still replays. At wave 30 the plain `std` count falls from 37 to 10. This matters more than the health curve: raw hp asks only for more damage, which is the stat you were already buying, whereas a column of shielded and armored craft asks for the *right gun*. `KIND_UNLOCK` already staged introductions; this extends the same idea to proportions.

The cap test was rewritten to assert the opposite of what it used to — that hp never stops climbing, that the late slope is gentler than the early one, and that it is monotonic for 200 waves.

## 2026-08-13 — The Flak Battery choppiness was the shot glow, and batching it was the wrong fix

Measured at five mounts, 28 tiers, max barrels: **peak 82 rounds on screen**, each drawn as a plain fill plus two `glowDot` calls, and `glowDot` is a four-pass loop carrying its own `save`/`restore` and composite change. About 650 individual arc fills a frame for the shots alone, before craft, road or effects. Mean frame: **16.36 ms** — over budget on its own.

The obvious fix is to accumulate every arc into one path per pass, one fill per pass: O(passes) draw calls instead of O(dots × passes). It was implemented, and it is **not the same picture**. A single fill covers overlapping arcs once, while separate fills blend twice under `lighter`, so clustered fire came out dimmer — measured at 1772 of 160000 pixels differing, max channel delta 162. Exactly the alpha-accumulation property that beaded the road in the perspective work, met from the other side.

It also turned out not to matter. Keeping the per-dot fills and hoisting only the `save`/`restore` and the composite change out of the loop measured **8.19 ms**; the batched version measured 8.31 ms. The entire win was in the state changes, not the draw calls. `glowDots` therefore ships as per-dot fills with hoisted state — same pixels, twice the speed — and `glowDot` gained a `passes` argument (matching `glowStroke`, which already had one) so hot loops can opt into a cheaper falloff.

## 2026-08-13 — Pausing the Armory broke the Armory refreshing

Two reports from the same round: the game should pause while the Armory is open, and the Armory doesn't always update when you can suddenly afford something.

Fixing the first caused the second. The frame loop gated its whole body — `sync()` included — on the shop being closed, and `sync()` is what repaints affordability. So the Armory froze the instant it opened: a row you could now afford stayed grey until some other purchase forced a re-render. The fix that made the pause work is the fix that would have caused the refresh bug, and only one of the two symptoms had been reported before.

`sync()` now sits outside the simulation gate. It is DOM writes over engine state and idempotent, so running it while paused costs nothing. The regression test asserts **both properties in one test**, on purpose: either one alone passes on the broken build, and it was passing separately that let this ship.

## 2026-08-14 — The project has been playtested on a phone the whole time

STATUS.md carried "still no device play" for four rounds. It was never true. The feedback rounds *are* the playtesting, and they come from a phone. Every root cause in v31 — the unreachable checkpoints, the wave-17 difficulty plateau, the shot-glow choppiness, the frozen Armory — was found by someone playing on a device I had recorded as never having been used.

The cost was not the sentence. It was the inversion behind it: I treated touch, portrait and safe-area as unexercised risk, and treated my own desktop measurements as the real evidence. It is the other way round. Every "feels choppy", "too easy by wave 30", "didn't get implemented" in this history is a device report, and the only thing that has *never* been verified on the target is the numbers I have been most confident about.

Where it bites is performance. The v31 glow work is measured at 16.36 ms → 8.19 ms — through node-canvas on desktop-class hardware, spot-checked in desktop Chromium. That workload is fill-rate bound (many overlapping translucent arcs under `lighter`), it scales with device pixels, and a phone at DPR 3 pushes several times what the 460×820 backing canvas I benchmarked does. The choppiness was reported from the phone and has so far only been answered on the desktop. Halving the frame time is real and directionally right; "fixed" is not something this evidence can say.

Two things follow, and both are standing rules rather than one-off corrections:

**A performance number is about the device it was measured on.** Numbers from this container are for comparing two implementations against each other, which is exactly what they were good for here — batched versus hoisted, 8.31 against 8.19. They are not a budget check.

**Do not record an absence of testing without checking who is testing.** The claim survived four rounds because it was only ever copied forward from the previous round's list. A line in the open-questions block is a claim like any other, and this one was refuted by the very messages that prompted each rewrite.

## 2026-08-15 — The choppiness was hit-stop, not a frame budget

"Still a little choppy, but only when squares are being destroyed in mass. Just firing five guns doesn't slow it down." That second sentence is the whole diagnosis, and it points away from rendering entirely: **firing never sets `hitStop`; killing does.**

`damageSeg` froze the world for 0.028-0.055s on every kill and `step` returns early for the duration — about three frames at 60Hz in which nothing moves while `draw` keeps running. Sustained fire into a dense column kills several times a second, so each freeze was re-armed before the last had been forgotten. Measured over a 25-second wave-20 engagement with five upgraded mounts: **19.2% of all frames were frozen**. That is not a game dropping frames, it is a game deliberately not simulating one frame in five, and no amount of draw-path optimisation would have touched it. Last round's glow work was aimed at the wrong thing — correct on its own terms, and not the reported bug.

A grant now takes a refractory period (0.45s): a volley that kills eight craft gets one freeze rather than eight, and the frozen share falls to **4.8%**. A major stop — a command ship — ignores the refractory, because that is the one kill worth interrupting for. The cooldown deliberately ticks during the freeze it created; if it only ran on unfrozen frames, a freeze would hold its own window open and the next kill would always be granted.

Three real costs sat in the same path and were worth fixing regardless. `fx.burst` called `audio.hit()` **before** its reduced-motion early-return, and that call builds five Web Audio nodes — decapitating a 40-segment chain constructed 200 of them in one frame, for a sound that is one thud either way; it is coalesced to one per frame now. `decapitate` burst ten particles *per surviving segment*, so a full 78-craft chain threw ~780 debris bits from one kill; the chain bursts thinly and the head gets the fat one. And `bits` had no cap anywhere, which it does now.

**One thing that looked like a fourth fix and was not.** Every kill nulls `ch._pos`, the per-frame position cache, so `stepShots` rebuilds it — K kills on an n-chain costs K rebuilds of n `segPos` calls, each an O(log n) path search. Splicing the dead index out of the cache instead looks exactly equivalent. It is not: a segment's position is derived from its *index* (`s - i*spacing`), so removing a middle segment shifts every segment behind it forward by one spacing. Measured on a 47-segment chain, the splice left 19 of the 46 survivors at the wrong position. That closing-up is real motion — it is what `recoilGain` exists to compensate for — so the rebuild is doing work rather than wasting it. The comment now says so, because the optimisation is inviting and wrong.

## 2026-08-15 — Optics bought nothing, so it became range

"What does Optics do?" is a fair question with an embarrassing answer: nothing that fires. Its `predict` stat was read in exactly one place — how many seconds ahead the shell's aim marker led its target — and no simulation code touched it. It was the only branch in a nine-branch tree with no combat effect at all, priced alongside Calibre.

Worse than useless, it was a tax: aiming comfort is not a fair thing to sell, and it was the one branch you had to buy to see what you were doing. The marker lead is a flat `AIM_LEAD` for everyone now.

The branch buys **effective range**. Rounds lose damage with distance flown, and Optics pushes the onset outward until, maxed, it is past the far edge of the board and there is no falloff anywhere. Fire control is the one thing on a gun that plausibly governs how well it shoots at distance, so the branch keeps its name, and it is the only branch that answers "they are still far away" — every other one answers "they are close".

The falloff is expressed as a **fraction of the board, never in pixels**. The two layouts are not the same size: the battery is ~506px from the top row in landscape and ~1020px in portrait, so an absolute distance would have made the phone board play twice as harsh as the desktop one. Same principle as Hull Breach deriving ball speed from `FLOOR`, and there is a test asserting both boards agree at every fraction of their depth.

## 2026-08-15 — Six mounts can be symmetric or centred, and centred wins

A sixth emplacement needs a position, and the obvious answer — re-space the line evenly, so any battery size is symmetric — was chosen deliberately and then measured, which is the only reason it did not ship.

With an even number of guns, **nothing sits on the centre line**, and the centre gun is the one with a straight shot at something directly overhead. A close command ship at wave 14 took 15.2s to kill with five mounts and **over three minutes** with six evenly-spaced ones. Even with convergence maxed the sixth mount made things worse: 5.4s against 3.5s. Buying an upgrade made you strictly worse at the exact scenario convergence was rebuilt over two rounds to fix.

Keeping a gun at dead centre and hanging the sixth off a flank measures as a strict improvement on both counts — 11.1s bare, 3.2s converged. It is visibly lopsided and that is the price. A tight symmetric straddle (0.48/0.52) was tried as a compromise and splits the difference badly: it fixes the bare case and still leaves the converged one slower than five guns.

Positions for one to five mounts are exactly what they have always been, so nothing an existing run owns moves. There is now a test asserting every battery size keeps a gun at 0.5, which is the property that was silently load-bearing all along.

## 2026-08-15 — No more lives, and research had to stop paying for restarts

Three lives became none: one breach ends the run, banks its research, and starts you over. This reverses 2026-08-05 ("a breach opens the shop, and the same wave comes back"), whose reasoning was that scrap earned off the column that broke through had nowhere to go — which stops being true when the run is over, since the scrap dies with it and research is what carries forward. Shield charges still eat a breach and are now the *only* thing that can, which is most of why they are worth catching.

That change made a latent bug in the research payout urgent. RP was linear in the wave reached — `(wave-1)` plus 2 every fifth wave — and the payout was end-of-run specifically so a good opening could not be farmed by restarting. It did not work: four runs to wave 5 paid **24**, one run to wave 20 paid **27**. Nearly the same points for a fraction of the effort and far less time, so restarting was the efficient strategy, which is the exact opposite of the intent. Nobody noticed because the mechanism (pay at the end) looked like it obviously implied the property (deep runs pay better).

The curve is superlinear now — a linear term plus `n^1.5`. One run to 20 pays 31 against 16 for four runs to 5; one run to 40 pays 84 against 62 for two runs to 20. The linear term is deliberate: a pure power curve paid 2 at wave 5, and with a breach ending the run outright the early waves are where most runs *end*, so a new player would have ground several runs for a single point. Waves 1 and 2 pay literally zero, so an instant restart is worth exactly nothing.

The test now asserts the *property* — deeper beats shallower, at several depths — rather than only that the function increases, which the old one did while the game was farmable.

## 2026-08-16 — Effect toggles are shared and shallow, and reduced-motion still wins

An external UI review recommended a settings pane with per-effect switches. Most of that review described work already shipped — hit-stop, particles, floaters, synthesized audio, safe-area insets, reduced-motion — because it was written without access to the code. Five items survived checking, and this is the one with a design decision in it.

`prefers-reduced-motion` was the only motion control, and it is all-or-nothing: a player who wants the game to move and just doesn't want the screen thrown around had no way to say so. **shared/prefs.js** adds three values (shake multiplier, damage numbers, haptics) with the same guarded-localStorage shape as scores/levels, and `makeMenu` renders the block for every game rather than each shell passing it through `extra` — the settings mean the same thing in all four, and four copies would be four chances to drift.

**The preferences narrow; they never widen.** Reduced-motion still zeroes shake outright and the multiplier applies on top, so a player cannot turn back on something the OS asked to be suppressed. Nothing is load-bearing either: floaters still exist on the world with the toggle off, they are simply not drawn, and the engine never learns the preference exists.

Haptics lives in the same module rather than its own, because `navigator.vibrate` *is* one line — the part worth writing down is the gate in front of it. The row is hidden entirely where the device has no motor (all of iOS Safari), since a switch that cannot do anything is worse than no switch.

## 2026-08-16 — The shake needed rotation, and the shop needed to say what a tier buys

Two smaller items from the same review, both real.

Flak Battery's screen shake was pure translation, which reads as a glitch rather than as force; a few tenths of a degree of rotation about the board's centre fixes it. Rotating about the origin instead would swing the corners far more than the middle and look like a slide.

The shop's buy rows showed a name, a pip strip and a price. The pips say how *deep* a branch is; nothing said what the next tier was worth, so choosing between nine branches meant buying one to find out. Rows now show `current → next` read straight off `UPGRADES[b].tiers` — the same numbers `stats()` folds, so the promise cannot drift from the purchase, and every key in the tier object is printed, which is what covers Munitions moving two. Measured at 360px the row grows from 44px to 58px, which is the price of the answer.

Explicitly **not** taken from the review: rarity-coded shop cards. The rows were cards until v30 and were deliberately flattened (nine cards is a wall of text between waves), and a rarity colour ladder is a loot-game convention — these are nine parallel tracks of five tiers, where depth is what a player needs to see and the pips already carry it.

## 2026-08-19 — Two cabinets: the defense games and the classics

Hull Breach and Feedline are finished, tested, and played on a phone every
round. They are also the two games that do not fit. Flak Battery and Choke
Point are both defense games with a persistent meta-currency — enemies traverse
a path, you build and upgrade shooters, something carries between runs (Choke
Point literally reuses Flak Battery's arc-length movement model). Hull Breach
is Breakout and Feedline is Snake: one-sitting classics with no meta at all.
Four games in one cabinet asked a player to switch genre *and* switch what
progress means, on a front page that gave no warning which they were getting.

**They are separated, not deleted.** Deleting a finished game to tidy a menu
throws away the only thing that is genuinely scarce here — working code that
has survived ten rounds of device feedback. A second cabinet costs almost
nothing: the games are self-contained under `games/<name>/`, and only
`index.html` and `shared/unlocks.js` know the roster. It also gives the
rebuilt Missile Command and Invaders somewhere to land that is not "a fifth
tile next to a tower-defense."

**The argument for keeping Feedline in the main cabinet was the unlock chain,
and it was wrong.** Feedline was the only ungated game, so it was structurally
the front door, and removing it makes Flak Battery the opener. That looked like
a reason to keep it. It is not: a run of Feedline teaches nothing about heat,
scrap, or nine upgrade branches, so FB was always met cold — Feedline was
merely *first*, not an on-ramp. Keeping a game as a buffer in front of a
game that is hard to start is treating the symptom. The onboarding work in the
same version treats the cause.

The gate chain collapses to Flak Battery → Choke Point in the main cabinet,
with the classics cabinet opening on Feedline. The cabinet-only enforcement
from 2026-08-04 is unchanged: direct URLs still open anything.

## 2026-08-19 — Flak Battery opens with three branches, and the ramp is measured on experience

The overwhelm was specific, and reading the code named it. Run 1 starts at 1
mount and 0 scrap, so the first shop was nine branch rows for one gun plus a
Research tab. Worse, the three cheapest rows — Cooling, Breech and Interlock at
13 each — all move the same heat gauge, in near-identical language, and they
undercut Damage (23) and Calibre (19), the two branches that visibly do
something. The most tempting first purchase was the one whose effect was least
visible. A player who buys it, sees nothing, and concludes the shop is
decorative has learned the wrong lesson in the first ninety seconds.

`BRANCH_UNLOCK` opens three branches at wave 1 and earns the rest at 3/5/7/9/11,
ordered by how much each asks you to already understand — damage and round size
are legible immediately, heat once you have held the trigger down, convergence
(which engages by range and rewards reading the column) last. **No depth is
lost**; by wave 11 it is the same tree, met one idea at a time.

**The gate is on experience, not on the current wave, and that is the whole
design.** `experience(w)` is the best wave ever reached, banked in
`research.best` by `awardResearch` — the one call that already happens exactly
once per run. Gating on `w.wave` would have been simpler and wrong: it would
make a returning player re-earn the shop on every run, turning a
first-play-through ramp into a permanent tax on the people who like the game
most. This is the same shape as shared/unlocks.js, and for the same reason.

`canAfford` and `buyUpgrade` both refuse a locked branch. The ramp is
presentational in intent, but a purchase the shop should not offer must not go
through if a shell bug offers it anyway — the alternative is the engine
trusting the UI, which is backwards.

**The thermal three are grouped in the shop and left alone in the engine.**
Merging them for real was the obvious move and is wrong: `stats()` folds over
`BRANCHES` and a test pins one-stat-per-branch, so a merge would spend real
structure to fix a presentation problem. One card with three rows says "heat is
one system with three knobs" without the engine learning anything.

**The Research tab now waits for research to exist**, which means `best > 1` —
a run has ended — rather than a non-zero points balance. The balance was the
first cut and it had a bug in it: points hit zero every time they are spent, so
the tab would have vanished the moment a player used it. A render test that
wanted the tab visible with nothing to spend is what surfaced that.

Nine engine tests cover the ramp. Seven existing tests failed on the first run
of the suite, all of them buying late branches at wave 1 — they were never about
onboarding, and they now say which player they mean via a `veteran(w)` helper.
That several tests were silently relying on the opening shop being wide is
itself the argument for stating it.

## 2026-08-19 — The command ship is killable again, and the green bar was heat

Two round-11 items on Flak Battery's emplacement cards and its head armour.

**The bar under each emplacement card was live gun heat.** That is a real
number about a gun that is not currently firing: it sat at whatever the heat
happened to be when the shop opened, so it read as a progress bar that moved at
random and told you nothing. It now shows tiers bought over tiers available,
which is what the card is about and what it was being mistaken for anyway.
Counted over *open* branches, so it agrees with the `n/m tiers` text beside it
and does not show a new player a ceiling the ramp has not given them yet.

**Head armour went from `1/(1+bodyLeft)` to `1/(1+bodyLeft^0.7)`.** The linear
divisor scaled the penalty with chain length, and late waves are long, so
decapitation stopped being reachable inside the breach window around wave 18
for anything but a maxed battery and was gone by wave 45 — the mechanic died
exactly where a command ship reaching the floor hurts most. At `^0.7` a
two-mount opening battery still never gets it, three mounts at tier 3 gets it
to wave 30, and four mounts at tier 4 gets it throughout.

**The measurement that changed the framing:** decapitation was already the
*faster* route whenever it was feasible, under the old divisor — 13s against
14s for clearing the column at wave 10 — and it pays out every segment still
attached, so it is not poorer either. Clearing the body was never the efficient
route; it was the only available one. What gates decapitation is feasibility,
not efficiency, and that is what the exponent tunes.

Two engine tests asserted the old shape and were rewritten rather than nudged.
One claimed a full chain makes the head "near-immune" (`< 0.05`); it now pins
the band that keeps it both protected and reachable. The other asserted
head-first costs more raw damage than body-first, which is no longer true — its
methodology spent one oversized shot per body segment, and the property it
stood in for ("decapitation is not the default route") was never true on time
in the first place. It now pins the load-bearing claim: a protected head costs
many times a bare one, so the attempt is a burst-damage gamble.

If decapitation ever needs a real counterweight, **cut the payout, not the
damage** — a fast kill that forfeits the column's scrap is a trade a player can
weigh; a slow one nobody can land is just a dead mechanic.

Also corrected: the comment above this code claimed the railgun was the tool
for an early decapitation. Measured, it is the worst of them — slow rate, and
its pierce is wasted on a single target (25.9s against the plain cannon's
8.2s at wave 18). Rail's edge is `railBonus` against hardened hulls. And
convergence turns out to be what makes a decapitation possible at all: 8.2s
with it, 57.5s without.

## 2026-08-19 — Convergence is fire control, and fire control is not per-gun

Convergence was one of the nine per-emplacement scrap branches, and it was
quietly incoherent. Every gun fires toward one shared focal point, so five
mounts cannot converge on five different points — `aimPointFor` read the
*best* convergence on the battery and the other four purchases did nothing at
all. The shop charged five times for one effect, which is the kind of thing a
player only finds out by feeling cheated.

It is one permanent research track now (`CONV_MAX`, `convergeLevel`,
`researchConverge`), bought with RP, applying to the whole battery including
mounts built later. The tree drops to eight scrap branches.

**What a level buys changed too, and the new shape is simpler.** It used to buy
how far *out* the focus would commit — a threshold distance, with a blend either
side. Now the focal point sits at `focusDefault(L)` and **contracts inward** to
follow the leading command ship as it closes, down to the floor the level
allows. Level 0 cannot move it at all; the last level commits to `MIN_FOCUS`.
It never travels outward, because above the default there is nothing to gain:
several mounts aiming at one distant point sweep a dense column better than a
point does. The 2026-08-08 finding still holds and is not re-litigated —
interpolating the *degree* of convergence made the middle tiers worse than the
low ones, and nothing here does that.

**The default is five rungs of the serpentine, not a pixel count.**
`focusDefault(L) = 5 * L.ROW_GAP`, so it is five rungs on the landscape board
(310px) and five on the portrait one (520px). It was a flat 620px, which is past
the top of the board on either layout — the "fixed focal point" was effectively
at infinity and the guns fired parallel. Same reasoning as Hull Breach deriving
ball speed from board height.

Measured after the change, with the v36 head armour: the decapitation ladder
holds and improves at the top — a maxed battery now takes a full chain's head at
wave 45 in 8s, where before it could not at all. A two-mount opening battery
still never gets it.

Two engine tests were rewritten rather than adjusted, since they asserted the
old mechanism directly (tiers buying engagement reach). The replacements pin
the new one as behaviour: the point never extends past the default, it
contracts monotonically as the ship closes, and it never passes the floor its
level allows.

## 2026-08-19 — The shop is three groups, one gun card, and prices without arithmetic

Round 11's shop items, which were mostly one problem wearing several hats.

**Buttons were covering words.** The buy button sized itself to its own text,
and its widest state was the shortfall label — "142 · −80". So the longest
price in a list set the column width for every row, and the branch names beside
them were ellipsised to fit. Both reported items ("only show cost" and "buttons
are covering up words") are the same fix: the button shows the price alone and
has a *fixed* width rather than a minimum. The scrap you hold is already on
screen permanently, and "can't afford" is carried by the disabled styling.
Applied to the research tab's buttons too, which had the same label.

**Eight rows became three groups.** Ammunition (damage, calibre, velocity,
munitions) is what the round is and does; Thermal (cooling, breech, interlock)
is the heat gauge, whose branches are otherwise the most confusable rows in the
shop. Optics is deliberately left ungrouped — it is the only branch about range,
and a group of one is a heading with nothing to organize.

**The portrait and the stats table became one card.** They were stacked, which
put a picture between the player and the only thing on screen that answers "is
this mount any good". Side by side the drawing labels the numbers and the
numbers explain the drawing, in about the height the portrait alone used. This
is what required raising the barrel to ~70°: flat-on, the gun needs a wide
letterbox, and a wide letterbox is why the two blocks had to be stacked.

**"Refit" named two things** — the panel, and the gun-type swap inside it. The
panel is "Upgrade" now; Refit is where you change which gun it is.

A note on verifying the raised barrel: two attempts to assert the elevation in
the render test both passed with the gun still lying flat. Nearly every pixel
of that canvas carries some alpha (dark body fills, wide glow falloff), so "is
there ink up here" answers yes wherever it is pointed, and the luminance that
would separate the two is exactly what a node-canvas harness renders
unreliably. The vacuous assertion was removed rather than kept: the test now
pins what a machine can honestly judge (the canvas has the headroom a raised
barrel needs, and the art is not blank) and the elevation is a device check.

## 2026-08-19 — The cannon is artillery now, and the mount is what did most of it

The basic cannon read as a length of pipe on a wedge. Working from a reference
photograph of a towed heavy AA gun, four things were missing, and only one of
them was the barrel:

**The mount.** It was a splayed trapezoid, which is a mortar baseplate — a
wedge with a tube coming out of it. Real towed artillery sits on a cross of
outriggers levelled on screw jacks, with the traversing body on a pedestal
above them. That outline is most of what separates "gun" from "launcher", and
it is shared by every type, so all five got it at once: four tapered arms (the
fore-and-aft pair foreshortened so it reads as a cross seen from the side),
jack pads drawn as flat ellipses, a pedestal, and a traversing race.

**The breech, behind the trunnion.** A gun does not pivot at the back of its
own barrel. The breech and its counterweight swing *down* as the muzzle comes
up, which is the clearest single cue that the thing is elevating rather than
merely pointing — and it fills the wedge under the raised tube that used to be
conspicuously empty.

**The cradle**, with its recoil cylinder slung under it, kept to a third of the
tube so the barrel stays obviously the longest thing on the gun.

**A tapered tube.** `bore2` gives the bore at the muzzle where it differs from
the breech; the old parallel-sided `fillRect` was most of the pipe impression.
A reinforced muzzle band replaces the plain end cap, and the three evenly
spaced reinforcing bands drop to one, where the taper starts — evenly spaced
bands read as a ladder, which is what made the old cannon look like a mortar.

**The elevation came back down from 70° to 60°.** Past about 65° the
equilibrator, cradle and breech all fold in behind the tube and the gun loses
the triangle of linkage that says artillery. Real guns do tuck up like that at
high elevation; it is honest and it is unreadable, which is the wrong trade for
a portrait whose whole job is to be identified at a glance. Still inside the
60–80° the raised layout needs.

**A note on method, since this is the second art round to hit it.** The render
harness cannot judge this art: it is dark body fills plus additive glow, and
node-canvas renders the glow far dimmer than a GPU, so a faithful capture is
unreadable and an "is there ink here" assertion answers yes wherever it is
pointed. What worked was a throwaway inspector that composites the portrait
over the board background and then lifts the gamma hard — deliberately *not*
faithful, and useful precisely because silhouette is the only thing it shows.
Paired with `window.__drawGun`, the temporary hook CLAUDE.md already recommends
for this situation, it made each change checkable in one render. Both were
removed afterwards.

## 2026-08-19 — Art is drawn on a bench before it reaches the repo

Two rounds of art work hit the same wall, and the second one is what settled
the method.

**The render harness cannot judge this art.** It is dark body fills under
additive glow; node-canvas renders the glow far dimmer than a real GPU, so a
faithful capture is unreadable. Worse, nearly every pixel of a portrait canvas
carries *some* alpha, which means an "is there ink here" assertion answers yes
wherever it is pointed. Two separate attempts to pin the cannon's barrel
elevation both passed with the gun still lying flat. The vacuous assertions
were deleted rather than kept: the render test now pins what a machine can
honestly judge — the canvas has the headroom a raised barrel needs, the art is
not blank — and the elevation is reviewed by eye.

So there is a bench: **docs/art/gun-bench.html**, the five guns drawn live with
elevation, barrel-count and exposure controls. Two things make it work.

**It is assembled from repo sources by script**, not retyped — `shared/glow.js`,
the engine's `GUN_TYPES`/`BARREL_OFFSETS`, and the shell's
`drawCannonPortrait` — so a bench built from a clean tree cannot drift from the
game.

**It has two exposures.** "As it renders" is true brightness on the board's own
ground. "Silhouette" lifts the gamma hard — deliberately unfaithful, and useful
precisely because shape is the only thing it shows. Neither alone is honest: the
first is what a player sees, the second is the only way shape is checkable at
all.

The rule that follows: **draw art on the bench, review it, then port it.** The
cannon redesign went the other way — applied, pushed, and only then reviewed —
and it shipped a 70° elevation that had to come back to 60 once it could
actually be looked at.

## 2026-08-19 — What a gun stands on is its identity (decided, not yet applied)

Recorded now because the code is not in the repo yet — it is in the bench
snapshot, awaiting a port.

`drawCannonPortrait` shared one mount across all five guns, on the reasoning
that "mount and carriage are shared; everything above the trunnion is per
type". Two reference images broke that: a railgun is an emplacement bolted to a
deck plate, and an autocannon in a bunker is a casemate. Neither is a towed
field piece, and the mount is the **widest thing on the card** — it is read
before the barrel is. So there are three mount kinds now (`towed`, `deck`,
`bunker`), and the trunnion height is per mount: a towed gun pivots on top of
its carriage, a turret pivots high above its armour.

Three findings from drawing them, each of which cost a revision:

**Naming hid a missing part.** What sat below the trunnion was called "the
housing", so a request to make the housing more prominent enlarged *that* — and
the real housing, the one that elevates with the gun between barrel and
counterweight, was simply absent. Five parts, named apart, is what fixed it:
base plate, mount, housing, counterweight, barrel.

**A depth cue only works if every part agrees on it.** The rails were drawn in
three-quarter view with an offset pointing back and up; the housing used
`extrudeRect`'s generic offset, which points down and right. Two halves of one
rigid body appeared to be seen from opposite sides.

**Show what can be seen, not what is there.** Six barrels on a rotary drum
project onto a vertical line when viewed side-on, and merged into one fat tube.
Four are drawn as tubes with staggered tips and their own bores. A filled muzzle
disc read as a cap stuck on the end, and an arc behind it read as a handle; both
were removed, because the staggered tips already describe the circle.

## 2026-08-19 — The mount taxonomy is applied, and the bench is generated

Both halves of the previous two entries landed in v39.

**Four mounts, not one** (`towed` / `deck` / `bunker` / `mound`), with a
per-mount trunnion height. The taxonomy started as a boolean when the railgun
needed a deck plate, and did not survive the autocannon; naming the kinds is
what made the fourth one cheap to add. The ion cannon's earthwork brought one
new mechanism with it: a **`foreground` hook**, called at the very end of
`drawCannonPortrait`, for anything that must occlude the gun rather than sit
behind it. The mound's near parapet uses it, and that painter's order is the
whole difference between a gun standing *in* an emplacement and one perched on
a hill.

**The bench is generated now** — `node tools/gun-bench.mjs` assembles
`docs/art/gun-bench.html` from `shared/glow.js`, the engine and the shell at
build time. The first bench was a hand-kept copy committed to survive a session,
which is exactly the staleness trap the standalone build was retired for in v26.
Generating it removes the trap and keeps the value: a bench built from a clean
tree cannot disagree with the game. Proof it was in sync at the port: the
generated page renders pixel-for-pixel identical to the reviewed one.

The mortar was deliberately left alone. It reads as itself beside the other
four, and redesigning it to complete the set would have been change for
symmetry's sake — the only reason to touch it now would be that it looks wrong
next to the new work, which it does not.

## 2026-08-19 — The board art follows the portraits, at a tenth the size

The battery drew one mount for all five guns — a trapezoid housing under a dome
— with the barrel varying only in length. Now that the portraits give each gun
a distinct emplacement, the board says the same thing at ~40px.

**The mount is the whole identity at this size.** Nobody reads a breech or a
coil ladder on a 40px sprite, but splayed legs, a flat slab, a sloped block and
a round hump are four different shapes at a glance — and they are the same four
the portraits establish, so the shop teaches the board. The barrel then gets one
or two strokes: twin rails with three ticks, a staggered three-tube cluster, a
thin rod in two arcs, a tapering tube. Everything else from the portraits is
dropped, including the housing and the counterweight.

Three things the draft got wrong, each caught by drawing a *mixed* row of six
rather than one gun at a time:

**The towed mount was linework beside three filled bodies**, so in a row it read
as the unfinished one — and it is the mount the Cannon and the Mortar share,
which makes it the first thing a new player sees. It has a filled trunk under
the dome now. Still the airiest of the four, because seeing through it is what
says "towed" against a casemate you cannot.

**Trunnion heights were ragged.** Each mount wants its own, but at four
different heights a row of six read as a broken line rather than a battery.
Kept within 4px now.

**The railgun's mount box was a grey blob at 1x.** Dropped; the rails sit
straight on the drum, which needed the drum raised to meet them.

Two things accepted rather than solved. The **sphere/cube rule** — invaders are
cubes, defenders are spheres — is no longer absolute: only the towed mount keeps
a dome. That was a deliberate call by the owner after it was raised, on the
grounds that mount variety is worth more than the shape cue here. And **cannon
and mortar are separated only by their barrel**, which is marginal at 1x; they
are both towed field pieces, and it only reads as a flaw if the board is
required to identify guns, which is the shop's job.

Cost measured before shipping: **0.27 → 0.62 ms/frame** for six mounts, against
a 16.7ms budget. Affordable, and noted here because this codebase has twice been
bitten by a "small" per-frame addition. The number is node-canvas on a desktop;
a phone at DPR 3 pushes several times the pixels. If it bites, drop the per-type
mounts and keep the per-type barrels — most of the read for a third of the cost.

## 2026-08-19 — Choke Point: waves get names, and difficulty is earned per board

Round 12. Two of the nine items were structural; the rest followed from them.

**Waves are tagged, so "wave 50 is beaten" can be asked.** The win was a state
asked every frame — the win wave reached *and the board clear* — which was
already a fix for an earlier bug where it was an edge that never fired. It had
the same shape of problem one level up: waves overlap and the shell auto-starts
the next, so a board clear of everything may simply never occur, and the win
waited for something that was not coming. Every spawn and every enemy now
carries the wave it belongs to, and `waveBeaten(w, n)` asks only about wave *n*:
nothing of it left queued, nothing of it left alive. Wave 51 on the board no
longer holds back the wave-50 win.

An untagged spawn or enemy counts as wave 1 and therefore blocks. That covers a
run resumed from a pre-v41 save, and it is the safe direction to be wrong in — a
win that arrives late is a nuisance, a win awarded over a board that is not
beaten is a bug the player can see. The existing test that the win "cannot be
had by starting waves you never clear" is what caught the first version, which
had the fallback the other way round.

**Difficulty is earned per circuit**, which turned three feedback items into
one. It was one win anywhere, so holding circuit 1 on Easy opened Hard's entry
on circuits never played — the two axes leaked into each other. `difficultyUnlocked`
takes an optional `routeIndex`; passing none answers the older global question,
which is what a menu listing difficulties *before* a circuit is chosen needs.

That made "let the player pick difficulty when picking a circuit" and "add a
level select" the same panel rather than two: a grid of circuits down and
difficulties across, locked cells disabled, held ones ticked. A circuit shows as
open if *any* difficulty has opened it — asking per difficulty would hide a board
already played, which reads as progress being taken away.

**The armory was solving the game.** Measured against kill income, a full
armory cost 1.9x what an entire Easy run to wave 50 pays, so two runs bought
everything and every later circuit and difficulty started already solved. It is
~5.7x now, with a steeper per-level step so the top of a track is a real
decision. The test pins the *ratio*, not a total, so a later retune has to stay
honest about what it costs rather than quietly drifting back.

**Coil shared a colour with an enemy.** Reported as "Coil and Node are too
similar", which is true — but `#5fc9a4` was also the exact value the Patch
enemy uses, so the healer you most want to pick out of a crowd looked like one
of your own towers. It is electric lime now, which the name was always asking
for; Patch keeps the teal, because green reads as healing. A test forbids any
tower sharing a colour with another tower or with an enemy.

Two smaller calls worth recording. **Surge waves scale the existing plan rather
than replacing it**, so every enemy the wave would normally contain is still in
it — a surge is the same wave arriving harder, and nothing a player has learned
stops applying at the moment it matters most. And **`+5` is five calls to
`startWave`**, not a new engine verb: waves already overlap by design, so "five
at once" is something the engine can already express and did not need to be
taught.

## 2026-08-19 — Choke Point's frame cost was towers, not waves

Reported as "I released waves 25 through 50 at once and rushed them, and
performance suffers drastically". Reproduced: 2,452 enemies on the board, and a
frame at **55ms** against a 16.7ms budget. But measuring where it went found
something else.

**The board with 24 towers and zero enemies already cost 16.3ms.** Each tower
was ~0.62ms per frame — linear in tower count, nothing to do with waves. The
wave dump made a pre-existing cost visible rather than causing it: by wave 50
you have a full board of towers whatever you do with the wave button.

A tower's ring never changes — same type, same size, same extrusion, every
frame — and it was six glow passes each. Cached to an offscreen canvas and
blitted it is one `drawImage`: **10.19ms → 0.14ms for 24 rings, 71x**. Measured
standalone, because the render harness hands every canvas element the *same*
context, so offscreen sprites are unavailable there and would draw onto the
board. The shell asks once whether sprites work and falls back to drawing live,
which is also what keeps the render tests exercising a real drawing path.

The enemies were the other half. A cube is eight glow passes and two fills, and
`dim` re-parses its colour string on every call — three per enemy per frame.
Past `CROWD_LIMIT` enemies now draw flat: a filled square, one outline, and the
two things that carry meaning kept (the type's colour, and health as
brightness). `dim` results are cached against a quantised brightness. And the
frame resolves every enemy position once into a shared array — each tower's draw
used to run its own scan over every enemy to find its bearing, so a frame cost
O(towers x enemies) position solves on top of the engine's own targeting.

Together: **55.25ms → 24.5ms** in the harness with sprites off, so a browser
with them on is faster again.

## 2026-08-19 — Power-ups: size is legibility, hits are price

"Make the power-ups larger and require more hits to obtain them" turned out to
be two requests that fight each other in the code, which is worth recording.

**Size was the catch radius.** Collection tested `CATCH_BAND + p.r`, so drawing
a crate bigger also made it easier to obtain — the exact opposite of the second
half of the request. `PICKUP_R` is now what one is drawn at and
`PICKUP_CATCH_R` what it is caught at.

**Carrier HP is the wrong dial for "more hits".** The obvious reading was to
toughen the carrier that drops them. Measured, that backfires: carrier hp is
multiplied by `hpScale`, so 3hp is already 10 rounds from a bare gun at wave 8
and 19 at wave 14. Doubling it would make drops unobtainable exactly when they
matter. The claim in an earlier draft of this note — that 3hp "fell to a single
round" — was simply wrong, and measuring is what caught it.

The right dial was already there: **a shot has always been able to claim a
pickup mid-air**, it just took one hit. It takes `PICKUP_HITS` now, and every
one is consumed, so rounds spent prising a crate open are rounds not spent on
the column. Letting one fall into the catch band still claims it outright —
two prices for the same thing, one paid in ammunition and one in position.

That change has a real cost, and a test found it: the regression test that
splitters still split began failing, because a single unupgraded mount now
spends its whole output on falling crates. The test now builds the battery a
player would plausibly have by that wave, which is what it should always have
been simulating.


## 2026-08-23 — Rush is a state, not a tap

Rush compressed the queued spawns by a factor on every press. That made
"hurry this wave along" a thing you did by tapping a button repeatedly, and —
more to the point — made it a thing the button could never *show*: the gamble
was invisible while it was being taken, and pressing it four times and pressing
it once looked identical.

It latches now. `setRush(w, on)` sets a flag, and the spawn clock runs
`RUSH_RATE` times faster while it is set. The bargain is unchanged and so is
the distinction the v26 deletion got wrong — **fast-forward speeds up time,
rush speeds up the enemy** — but it is now a state with a lit button, one you
can take back mid-wave.

It releases itself when the spawn queue empties. A latch sitting lit over a
wave that has already finished arriving is a control that is lying about what
it is doing, and starting the next wave is a decision worth taking again rather
than one left switched on from last time.

## 2026-08-23 — The Breaker's round is real

Choke Point's towers were all hitscan, with the shell drawing a slug crossing
the gap while the engine had already applied the damage at the trigger pull.
Reported as "the target takes damage before the round arrives", which is
exactly what was happening: the animation was racing a hit that had already
been resolved.

Breaker — and only Breaker — throws a real projectile now (`w.slugs`,
`stepSlugs`, `SLUG_SPEED`). Node and Coil stay hitscan on purpose: they throw
light down a line, and a bolt of light that arrives late reads as broken rather
than as heavy.

Three details worth keeping:

- **The round homes.** The aim point is refreshed to the target's live position
  every frame, so travel time costs the shot nothing in accuracy and the class
  keeps the balance it was tuned at, with a delay in front of it.
- **The stat line is captured at the muzzle.** A shot is worth what the tower
  was when it fired, not what it is when the round lands.
- **A target that dies mid-flight releases the round rather than deleting it.**
  It flies on and bursts where it was aimed, so killing the aimed-at enemy is
  not a way to cancel splash that has already been paid for.

Rounds in flight are not saved and do not survive a rotation: they point at
enemy objects that JSON cannot carry, and they are measured in pixels on a
board that a transpose has just changed.

## 2026-08-23 — Towers get dearer as the board fills

A flat build price meant the only late-run question was how fast money arrived,
because the board could simply be filled. Every tower placed now raises the
price of the next, and raises it faster the more of them are standing:
`1 + 0.06n + 0.006n²`, applied to every class through `buildCost(w, type)`.

Quadratic rather than geometric, deliberately: geometric growth priced the far
end of a 24-tower board out of reach entirely, where this reaches about 5.9x —
dear enough that a further tower is a decision against deepening the armory,
not so dear that the board has a hard cap nobody told the player about.

**The premium is not refunded.** `sellValue` stays half the *list* price, which
is what keeps `moveCost` cheap on a crowded board — so the answer to a badly
sited veteran is still "move it", never "sell it and pay the premium again".

## 2026-08-23 — Crowd mode fades instead of flipping

Reported at v42: "mid wave the cubes render as simple squares without any glow,
then it reverts". They did. `CROWD_LIMIT` was a single threshold on the enemy
count, so a wave hovering around 90 flipped the entire board's art between two
looks once per enemy killed — which STATUS had already flagged as an open
question, and a phone answered it.

Two thresholds now (90 up, 70 down) plus a ~0.3s `crowdMix` crossfade, and the
cheap flat body is drawn *underneath* the cube rather than instead of it, so
the expensive half fades out over it. The frame budget is unchanged: at rest
the board is still either all cubes or all flat, and only the crossing pays for
both.

The general lesson, since this is the second performance switch to be reported
as a bug: a quality drop that is invisible is a saving, and one that is visible
is a defect, whatever it saves.

## 2026-08-23 — The swarm escort, and why density comes before health

Flak Battery's deep waves (50+) arrive inside a cloud of small squares flying
figure-eights over the column. They are not part of the chain: they cannot
breach, they hold no wave open, and they pay score but **no scrap** — an escort
that funded the run would be answered by farming it rather than by getting
through it.

The two dials move one after the other, and that order is the design. Density
climbs from wave 50 to wave 80, which is a problem of *volume of fire*.
Only once density has topped out do motes start gaining health, which is a
problem of *damage per round*. Escalating both at once would have made the two
halves of the shop indistinguishable as answers to the same threat, and wave 50
is far too late in a run to start blurring what an upgrade is for.

The motion is a lemniscate — sin(t) across the lane against sin(2t) along it —
anchored to a point trailing the leading column by a fixed arc length, with
motes spread around the figure by the golden angle. Nothing random: wave N's
escort flies the same pattern every run, so a gap through it is something to
time rather than to wait for.

## 2026-08-23 — Difficulty is asked once, on the picker

Difficulty was selectable in two places: the circuit picker and the pause menu.
Only one of them could ask the question properly. Difficulty is earned *per
circuit*, so "Hard" means nothing until you say which board — and the pause
menu could only ask the older, global version, which is how a Hard entry showed
up for boards it was not unlocked on.

The pause menu now states what the run is and what winning it takes, and points
at the picker. It is the picker's question, and it is asked once.


## 2026-08-25 — One place a shop stat comes from

"The upgrade preview doesn't match after researching cannon." It didn't. The
Stats block resolved the gun — `stats × gunStats × marks` — while each branch
row printed the raw numbers straight out of `UPGRADES[b].tiers`. On an unmarked
standard cannon those agree exactly, which is why it survived so long; research
a Railgun and the block says Damage 2.4 while the row under it offers 1.0 → 1.3.

Both now go through one `statDisplay(gun, key, upgrades)`, and a preview is
that function called twice: once with the tree as it is, once with the branch
one tier deeper. The lesson is the general one — two renderings of the same
number will diverge, and the only question is how long it takes.

## 2026-08-25 — Research is a ladder, ten waves a rung

All of research was open from the first shop: eight branch-depth cards, five
guns and convergence, offered to a player at wave 2 who had never earned a
point. It is a rung every ten waves now (`RESEARCH_UNLOCK`), gated on
`experience(w)` — the best wave ever reached — exactly like the branch ramp.

**The first rung is the standard cannon**, at wave 10, and that choice is the
whole design of the opening: research opens with marks on the gun you already
own and already understand, rather than with four guns you have never seen. The
ladder is what the screen is ordered by, too — everything above where you are
is spendable, everything below is a card naming the wave that opens it, because
a locked rung is what tells a player what the next fifty waves are for.

The gate is the best wave, never the current one, so a veteran starting again
has everything they earned in the first shop.

## 2026-08-25 — Research left the tab strip

The shop's tabs pick which *gun* you are spending scrap on. Research was a tab
beside them, buying different things with a different currency — and it took
the header's whole second line while the header itself was restating the scrap
the HUD already showed.

Research is now a verb on the title line beside Next Wave, and it toggles: the
button that took you in is the one that takes you back out. The scrap readout
is gone. Between them the shop's header dropped from three bands to one.

The upgrade side also stopped being a grid. It shared `repeat(auto-fit,
minmax(148px,1fr))` with the research side, so the grouped sections spanned the
full width while everything ungrouped — Optics, barrels, refit — dropped into
half-width cells beside each other. Reported as "optics and barrel are side by
side and squished". The upgrade screen is a column of sections; research keeps
its grid, where cards genuinely do compare well side by side.

## 2026-08-25 — A briefing page, generated from the engine

"What are the different power-ups? How do the cannon types differ?" — both
answerable from the tables in `engine.js`, and neither answered anywhere a
player could look. There is a `briefing.html` beside the shell now, linked from
the pause menu.

Every number on it is read from the engine at load. That is the entire design
of the page: a hand-maintained reference sheet is wrong by the third build, and
this game has already shipped two guns *described by a design they had not had
for two versions*. The gun one-liners moved from a `switch` in the shell onto
`GUN_TYPES[t].blurb` for the same reason — with two readers, one sentence.

What stays hand-written is the tactical prose (how to play each gun, what each
power-up is actually for), because that is a claim about play that no table
knows. The split is: the engine owns what a thing *is*, the page owns what to
*do* with it.

## 2026-08-25 — The escort moves to wave 30

`SWARM_WAVE` 50 → 30. At 50 most runs ended before ever meeting the escort, so
a whole mechanic was theoretical for all but the deepest players. `SWARM_FULL`
follows it (`SWARM_WAVE + 30`) rather than staying pinned at 80: the thirty-wave
ramp from first appearance to full density is the pacing the design was written
against, and moving the start without moving the end would have compressed it.

## 2026-08-25 — Circuit, not route

The HUD said "Route 1/3" while the picker, the victory banner and the help all
said circuit, for the same thing. One word on screen now: **circuit**. The
engine keeps `routeIndex`, `ROUTES` and `routeAt` — nobody plays the source, and
renaming them would be a large diff for no player-visible gain.

The HUD also gained the difficulty. With an armory that grows between runs,
"wave 14" means something different on Easy than on Hard, and after difficulty
left the pause menu (v43) there was nowhere on screen that said which one you
were playing.


## 2026-08-27 — Looking at a saved run destroyed it

The worst kind of save bug, reported at v45: start a run, back out, come back to
a banner offering Continue, back out again without taking it — and the run was
gone. All three games with saves had it.

`saveNow` ran on the way out of the page and asked one question where there
were two:

```js
if (!started || world.over) { clearRun(GAME_ID); return; }
```

"No run has started in this page instance" was being read as "there is nothing
worth keeping". A page that has not started a run knows nothing about what is
stored and must leave it alone; only a run that is genuinely *over* is one to
clear. The two are separate branches now, and each game's resume suite has a
regression test that fails on the old code — verified by putting the old line
back rather than by assuming.

## 2026-08-27 — Damage is a result, not a purchase

Flak Battery's Damage branch was the obvious first buy on every gun, every run,
at every tier: a row that says "more damage" against seven rows that say
something conditional wins every time, so the tree's interesting choices were
all being made *after* the boring one had been paid for.

It is gone. Damage now falls out of what the round is made of — Calibre (how
much of it there is) and Velocity (how fast it arrives), as
`roundDamage(shotR, shotSpeed)`, exponents chosen so a fully upgraded gun lands
within 3% of the ×3.1 the branch used to top out at. Removing a branch must be a
change to *what you buy*, never a quiet change to how hard a maxed gun hits, and
a test pins that.

The shop shows **DPS** rather than damage per round, with the reload and the
barrels already folded in — what a mount is worth is what it puts downrange over
time. Heat is deliberately excluded from it: how long you can keep firing is
what the three thermal rows are for, and one number answering two questions
answers both badly.

Two consequences worth knowing: the opening three branches are now Calibre,
Velocity and Cooling (Velocity moved to wave 1 precisely because it is a damage
lever), and the one-stat-per-branch invariant gained a second documented
exception — Calibre and Velocity each move `dmg` as a consequence.

## 2026-08-27 — One lead marker per round speed

The intercept marker marched the *fastest* gun's round, so a battery holding a
Railgun (×1.7) and a Mortar (×0.75) was shown a single crosshair that only one
mount would ever honour. Reported as confusing; it was simply wrong for most of
the guns.

It reports one intercept per distinct round speed now, and draws the spread —
the commonest speed keeps the full crosshair, the others get smaller rings in
their gun's colour, joined by a dashed line. A uniform battery looks exactly as
it always did.

Two details that were bugs waiting to happen: the per-gun speed has to include
`gunStats().spd` (reading only `stats()` made every gun report 520 and collapse
back into one group — the bug wearing the fix's clothes), and an arcing gun's
marker skips everything inside `MORTAR_ARM`, since that band is precisely what
a mortar cannot hit and the reason to own one.

Marched by *distance* rather than by time, which is what makes several speeds
affordable: every round flies the same ray, so the geometry is walked once and
each speed reaches a given point at its own `d / speed`.

## 2026-08-27 — The escort is a cloud, and cheap to draw

`SWARM_MIN`/`SWARM_MAX` quadrupled (24 rising to 104) and `SWARM_LAG` tightened
from 24 to 14 — spread over the old lag, 104 motes would have been a 2500px
queue trailing most of the column rather than a cloud you have to shoot a hole
in.

Drawing them as full `cube()`s cost **10.9ms a frame** in the harness, more than
the entire rest of the board. A mote is five pixels across; the extrusion and
the joining edges it was paying for are invisible at that size. One dark fill
plus one cheap two-pass glow costs 2.2ms for the same 86 motes — same trade
Choke Point's crowd mode makes, and the third time this project has learned that
a quality drop nobody can see is a saving.

## 2026-08-27 — What a harder circuit is for

Built from [choke-point-replay-plan.md](choke-point-replay-plan.md), now
deleted. Winning on Medium or Hard used to buy nothing but the next circuit at
that difficulty — which a player had usually already opened on Easy.

- **Sever** (a fourth tower class, earned on Medium) marks a target: it cannot
  be healed, and takes `MARK_BRITTLE` more from everything else. It is the one
  verb that answers both Patch (no need to out-damage the heal — stop it) and
  Phase (`slowImmune`, so Coil's brittle bonus has never applied to it; a mark
  is not a slow). At 3 damage a second it kills nothing on its own, which is
  the right shape for a reward earned *after* learning the board.
- **Chain** (an armory track, earned on Hard) forks every Nth shot to a second
  target. Deterministic on a per-tower counter rather than a percentage,
  because nothing else in this simulation calls `rand` — a per-shot roll would
  make a run irreproducible against any change in how many shots get fired, and
  a sub-percent proc is unattributable anyway. A counter is also fairer: a
  percentage would hand Node three times the value of the same purchase simply
  because it fires three times as often.
- **Veterancy** (earned on a clean sweep) multiplies XP. It needs no new base
  stat on any class, and it raises how fast you reach the ceiling rather than
  the ceiling itself.
- **Circuits 4 and 5**, earned by holding one circuit on all three
  difficulties, continue the shortest-is-hardest ordering: a straight dash, and
  one entering from the top edge so half the board is behind the spawn.

Two rules held throughout, both learned from the v44 research ladder. The first
reward is gated on **Medium, not Hard**, so most players discover the feature
exists. And **everything locked is shown with its requirement on it** — a
dimmed palette slot reading "Hold a circuit on Medium", dimmed armory rows
naming what opens them. A reward nobody knows about incentivises nobody.

The sweep gate is **additive**: circuits 1-3 keep the per-difficulty ladder
exactly as it was. Requiring all three difficulties on the existing circuits
would have stranded an Easy-only player on circuit 1 forever, taking
progression away from the players who have the least of it.


## 2026-09-11 — A panel is bounded by the screen, not by the board

Reported with a screenshot: the Choke Point armory was cut off at the bottom,
its buy buttons were various sizes, and the two locked rows shoved the whole
grid to the right. Three causes, and two of them were mine from v45.

**Cut off.** A full-board panel was `inset:0` — exactly the stage — and the
stage is only what is left after the header and the controls strip. v45 added
two armory rows *and* a fourth palette button; the button wrapped the strip to a
second row, which came straight off the board's height, so the panel got shorter
at the same moment its contents got taller. `overflow-y:auto` then hid the
difference behind a scrollbar nobody could see.

Panels are now `bottom:auto` with `min-height:100%`: at least the stage, and as
much more as they need, growing over the controls strip — which is faded and
inert while a panel is open. They are capped by `--panel-max`, measured in JS
from the stage's real position to the bottom of the visual viewport, because
`body` is `overflow:hidden` here (Choke Point deliberately declines
`body.scrolls`) and below the fold is *unreachable*, not scrollable. Measured
rather than guessed: the stage's top depends on how many lines the HUD wrapped
to. Added up against an iPhone 15, the armory needs 418px and the stage is 477
— it now fits without growing at all.

**Various sizes.** `grid-template-columns: auto repeat(n, 1fr)`. `1fr` is
`minmax(auto, 1fr)`, so a cell whose price and pips measured wider than its
share simply took it and the others shrank to pay. `minmax(0, 1fr)` makes every
column an exact quarter, and the cells carry a fixed `height` rather than a
`min-height` so a four-digit price cannot make one row taller than the rest.

**Shoved right.** The locked rows put their requirement in the row head — a
column sized to its content, so a sentence in there was the widest thing in the
table. The requirement moved into a single cell spanning the row, where there
was nothing but four identical "—" anyway. The label column is a fixed 56px and
carries a label. A test now asserts a row head is a label and not a sentence,
which is the shape of the bug rather than its symptom.

The palette also went back to one row: the rule meant to lay four buttons out
two-by-two was written *above* `.pick` in the file and lost the cascade to it,
so four 92px buttons plus gaps came to 392px against a 393px phone and wrapped
3+1. Four across at `min-width:0`, with the name and price clipping rather than
wrapping below 430px — furniture height is paid for out of the board.


## 2026-09-11 — A press you slide off is a cancel

Reported: tap a button, drag your finger off it, let go — and the action still
happened.

This is not a bug in any one shell, and the reason it survived this long is
worth writing down: **a touch pointer gets implicit pointer capture** on the
element it went down on, so every `pointermove` and `pointerup` is retargeted
back to that element however far the finger has travelled, and the synthesized
`click` lands on it too. A mouse does the right thing unaided — a mousedown on
a button and a mouseup outside fire `click` on their *common ancestor*, not on
the button — so at a desk everything looks correct. Another entry in the same
column as the `:hover` one and the safe-area one: touch is not a mouse with a
fatter cursor, and a desk check cannot see the difference.

[shared/tap.js](../shared/tap.js) installs one capture-phase guard per shell.
It remembers which control a press began on, asks `elementFromPoint` where the
finger actually is on move and release, and swallows the click if the release
was somewhere else. Two limits are deliberate:

- **It only cancels what it is sure of.** `elementFromPoint` returns null
  outside the viewport (and in jsdom, which lays nothing out); when it cannot
  answer, the tap is allowed through. A guard that eats real taps when it is
  confused is worse than the bug.
- **It only governs `click`.** Anything that must answer on *press* — a
  gameplay canvas, Feedline's d-pad, Flak Battery's trigger — is untouched,
  because there the press *is* the action.

That second limit left one hole, which was the actual offender in Choke Point:
its palette committed the selection in a `pointerdown` handler, so the guard
never saw a click to stop. The press now only arms the drag-to-build gesture;
the selection is committed by the button's own `click`. **A control that acts on
press cannot be guarded — so a control that does not need to should not.**

The press styling had to let go as well: under implicit capture `:active` stays
lit while the finger is elsewhere, telling the player the tap is still live at
the exact moment it has been cancelled. The guard marks the control `.tapOff`
and the theme neutralises the pressed look.

Tested through a real shell rather than in isolation, by stubbing
`elementFromPoint` to supply the geometry jsdom has not got — and checked the
honest way, by switching `guardTaps()` off and watching the new test fail.


## 2026-09-11 — Earning a class is what opens its upgrades

Sever's armory column was buyable before Sever was. `buyClassUpgrade` checked
the *track* gate added with Chain and Veterancy, and never the *class* one — so
a player could pour components into four tracks for a tower they could not
place, on the one economy in this game that never resets. The armory is
permanent by design, which makes a wasted purchase there permanent too.

Both gates are checked now, and the shell stopped offering the buttons at all:
an unearned class draws a dashed placeholder in each of its cells rather than a
price. Offering a button the engine will refuse is a lie with a price on it.

What earns the column is said **once, under the table** — a column heading is a
quarter of the table's width and cannot carry a sentence. That is the same
mistake the v45 locked rows made in the row *heads*, where it dragged the whole
grid sideways; the fix is the same shape, one rung out.


## 2026-09-25 — The guns were designed on a canvas, then ported

All five guns were redrawn, portrait and board, and this time the art was
designed away from the code: a design canvas with three directions for the
cannon, three variants for each of the others, a board-scale sheet at 1× and
3×, and a barrels sheet at 1, 2 and 3. The picks were ported coordinate for
coordinate into `PORTRAIT_ART` and the board's `drawBoardBarrel`. That extends
2026-08-19's "draw it on the bench, then port it": a canvas can hold the
alternatives side by side, which the bench, drawing only what the code draws,
cannot.

What was decided along the way:

- **Mounts stay as they were** (towed, bunker, deck, mound). Every variant that
  kept its gun's mount read as that gun; the one that did not (a baseplate
  mortar) needed a fifth mount type and was not picked.
- **The ion lost its back berm.** A ball behind a low lip still reads as dug in;
  the full mound read as a hill with a gun on it. It moved from cyan to purple
  (`#a56cff`), and its emitter is an insulator stack with a sphere terminal:
  the gun with a different principle gets a silhouette with no tube in it.
- **No drawn trajectory on the mortar.** A dashed arc was tried and read as a
  shot in flight, not as part of the gun. Steepness says "lob" on its own.
- **Every gun pivots on a sphere.** It is the defender rule applied to the one
  part every gun has.
- **The portrait's second barrel goes above the main one.** The engine offset
  is positive (below), but there it runs through the cannon's recoil cylinder
  and the mortar's screw jack, and a side view offers no side to check. The
  board, where rounds actually leave, draws the real offsets, and no longer
  squeezes them to 55%.
- **Board barrels scale with `b.len`**, as before: the designs were drawn at
  `b.len = 34` and every length along the barrel is multiplied by `b.len / 34`.

## 2026-10-13 — The v28 plan file was retired, eleven builds late

`docs/v28-plan.md` shipped in v28 and v31 but was never deleted, while CLAUDE.md says a plan file that exists is live work — so the next session would have read thirteen finished items as open. Its reasoning was already in the 2026-08-06 entries above, and its three open questions were all settled since (Coil got a non-zero base splash, a move costs exactly `sellValue`, and Flak Battery shipped without a difficulty dial). Deleted; STATUS now points here, and the full text is `git show b0f4f89:docs/v28-plan.md`.

## 2026-10-13 — Per-game design notes live beside the game, not in CLAUDE.md

CLAUDE.md had grown to ~100 lines of per-game detail (balance ratios, decapitation timings, the snapshot rules) that loaded on every session, including ones that only touched Feedline. Each game now has a `games/<name>/NOTES.md` with that text moved verbatim, and CLAUDE.md keeps a short paragraph per game: what breaks things if you miss it (where numbers come from, what is never snapshotted, the step seam), plus the link. The split rule for future additions: if missing it breaks something in a session that never opens the notes, it belongs in CLAUDE.md; if it explains why, it belongs in NOTES.md.

## 2026-10-13 — The per-game notes are named CLAUDE.md, not NOTES.md

Same day as the split above. A `NOTES.md` is only read when a session thinks to open it; a `CLAUDE.md` in a subdirectory is loaded by Claude Code whenever it works there, which is exactly the trigger the split wanted. The cost is a less obvious name for a human reader, so the root CLAUDE.md and `games/README.md` both say what the files hold.

## 2026-10-13 — Asset Links need the host root, so the Play plan needs a hosting call first

STATUS had said since 2026-07-27 that the Pages domain "satisfies the Digital Asset Links requirement, subpath included". It doesn't: a TWA verifies its site by fetching `/.well-known/assetlinks.json` from the root of the host, and a project site at `tiberiousdoom.github.io/Arcade/` cannot put a file there. The options are a separate `tiberiousdoom.github.io` repo serving just that file, or a custom domain; that choice is the owner's and is listed in STATUS. Recorded here because the wrong version had stood as settled for eleven weeks and would have surfaced only at the end of a Bubblewrap build, as an address bar across the app.

Same pass: TESTING.md was still the v22 checklist 27 builds on. Rather than tick through items nobody could say were answered, it was rewritten from the v49 phone checks and the still-open phone questions in STATUS, and the old one survives in git.

## 2026-10-14 — The owner's answers to the open decisions

Ten calls had collected across nineteen rounds of "still open" lists; they were gathered into one list in STATUS and answered in one sitting.

- **Hold off on shipping.** The store path waits on the pre-release plan: delete landscape, Choke Point's gradual unlock, and three new classics (Missile Command, Invaders, Tetris) — all before release. `docs/pre-release-plan.md` was the plan; it finished in v61.
- **Delete landscape**, closing the portrait-only question opened on 2026-07-27. It goes first in the plan, because every later item would otherwise be built for two layouts.
- **Choke Point builds on release.** A tap that slides off is a cancel, as every button has been since v47. The worry in round 18 was the handler shared with tap-to-popup and drag-to-move; in practice it was small, because a press on an existing tower already resolved at release. Only the empty-cell branch (and landing a pending move) changed.
- **Flak Battery's Refit block hides locked guns.** The research screen still draws locked rungs, deliberately — that is where progression is advertised. The shop is where you spend, and a chip you cannot press is noise there.
- **Choke Point unlocks gradually**, on Flak Battery's model (best wave ever, never per run). The wave numbers are proposed in the plan, not yet agreed.
- **Left as they are for now**: no Flak Battery difficulty selector; Apple deferred. **Undecided**: Asset Links hosting (not needed until shipping), and the armory's size (the test pins a floor of 8 Easy runs and no ceiling; it measures ~24).

## 2026-10-14 — The armory gets a ceiling; new-game saves settled

- **Choke Point's full-armory test now has a ceiling as well as a floor**: more than 8 and fewer than 30 Easy runs of kill income (it measures ~24.4). With only a floor, prices could rise without limit and the test would stay green; the owner kept the current size and asked for it to be fenced. Raising the ceiling is a balance call to make on purpose.
- **Saves for the three new games follow the genre**, as with Feedline: the two wave games (Missile Command, Invaders) get mid-run saves through `shared/resume.js`; the falling-block game is one-life score-attack and gets none.
- Names, the falling-block game's art direction (single-outline plates in one colour, colour for state only, an 11×22 well — chosen to differ from Tetris's protected look on every point), and an unlock chain are **proposals** in the pre-release plan, not decisions yet.

## 2026-10-14 — The three new classics: names, cabinet, unlock chain, Bulkhead's look

- **Names**: Airburst (Missile Command), Shield Wall (Invaders), Bulkhead (the falling-block game). Two plain words named for what the player does, like the existing four; each is a common phrase, so it still wants a store search before a listing.
- **All three go in the classics cabinet.** Airburst and Shield Wall would have fitted the invasion story as chapters; keeping them with the classics keeps that cabinet the plain-rules one and the invasion cabinet the deep one. Their cards carry no lore line.
- **One chain, extended**: Feedline → Hull Breach (a Feedline run finished) → Airburst (Hull Breach level 3) → Shield Wall (Airburst wave 5) → Bulkhead (Shield Wall wave 5). Each gate is a moment reached in a sitting or two and teaches something the next game uses. "N runs anywhere" was rejected because a gate you can pass by losing quickly proves nothing. Hull Breach starts recording progress for this.
- **Bulkhead's look is chosen to differ from Tetris's protected trade dress on every point**: one glowing outline per piece with no inner cell lines (a hull plate), one colour for every piece with colour reserved for state, an 11×22 well, rows that clear with a welding seam, and pieces called plates.

## 2026-10-14 — Landscape deleted; Choke Point's classes arrive a wave early

- **Landscape is gone, not flagged** (v51), closing 2026-07-27's "portrait-only, as a flag rather than a deletion". Each engine keeps one `LAYOUT` — the portrait board it already had, unchanged — and `LAYOUT_TALL`, `relayout`, the transpose code, the shells' rotation handlers and their tests are deleted. The 2026-07-27 entry set the trigger as device time ("play portrait-only for a stretch, and if nobody misses landscape, delete it"); after eleven weeks of portrait-only play the owner chose deletion.
- **Where a number had been tuned on the landscape board, it stayed a number** rather than being re-derived from the portrait one: Hull Breach's `REF_FLOOR` is the literal 600, so ball pace is unchanged, and a test pins the crossing time. Choke Point's circuits are stored already transposed, with a test pinning their lengths. The rule: deleting a layout must not quietly retune the game.
- **Three tests turned out to have only ever exercised the landscape board.** Each failed on the portrait board, where the game has been played since July, for reasons in the test rather than the game (STATUS v51 lists them). They were fixed to test what their names say, not loosened.
- **A sideways browser tab still letterboxes** the portrait board, and the landscape rule in `shared/theme.css` stays to keep that usable. No "rotate your phone" overlay: it would block play for no gain.
- **Choke Point's gradual unlock times each class a wave before the enemy it answers**: Breaker at best wave 3 (Swarm arrives at 4), Coil at best wave 8 (Phase at 9). The owner's call, over the proposal of arriving *with* the enemy, so the answering tower is already in hand when its enemy first turns up.

## 2026-10-14 — Choke Point's opening ramp, and how veterans skip it

- **Gated on experience, on Flak Battery's model** (v52): `progress.best` (the best wave ever reached, any circuit or difficulty) and `progress.runs` (runs started), both stored on the progress object the shell already keeps, projected by `syncUnlocks`, never snapshotted. Node and Damage/Rate from the start; Breaker at best wave 3, Coil at 8; Range and Splash from the second run. One table (`CLASS_UNLOCK`/`TRACK_UNLOCK`) holds both these and the win gates, with the requirement shape saying which kind it is.
- **Unlocks land mid-run, not between runs.** A class whose wave arrives during the run is buildable straight away, with a passing notice instead of a banner. Holding it back to the next run would make "a wave before the enemy it answers" a run late for every first-time player.
- **Veterans are seeded, not migrated by guesswork.** The cabinet's unlock gate has recorded Choke Point's best wave since v26, so a pre-v52 player's `best` comes from there; anyone with a wave on record and no runs counted is treated as past the second run. The alternative — reading old armory purchases as evidence — was rejected as indirect: the best wave is the thing the gate is about.
- **Range and Splash wait for the second run, not for a wave.** The point is that the first run's armory is two rows to read rather than four. A wave threshold would open them mid-first-run, which is the moment that choice was meant to be kept short.

## 2026-10-14 — Airburst: how the first new classic plays

- **Tap where the burst should be; the game picks the battery.** The nearest battery still standing with ammunition fires. The classic gave each battery its own button, which on a phone is three more controls over the board for a choice that is nearly always "the nearest one". Aiming is the skill; gun selection was bookkeeping.
- **Fires on press**, like every gameplay canvas here. A beat of latency is a miss.
- **No chain reactions.** A destroyed warhead does not burst in turn. Chains make a crowded sky easier the more crowded it gets, which inverts the difficulty curve exactly where it should be steepest.
- **Batteries are rebuilt every wave; cities are not**, with one city back per 10,000 points. Ammunition is the per-wave budget and cities are the run's lives — the classic's split, and it keeps both decisions alive: spend ammo freely this wave, but every city lost is permanent unless earned back.
- **Losing the last city ends the run at once**, not at the end of the wave — there is nothing left to defend, and a wave played out over rubble is waiting rather than playing.
- **The split roll is taken for every warhead, split or not**, the same principle as Flak Battery's `rollDrop`: the number of LCG advances must not depend on the outcome, or a seeded run stops replaying.
- **Difficulty was set by a simulated player, then left for the phone.** A bot that leads by the interceptor's real flight time holds about 8-9 waves; one that aims a fixed distance ahead loses on wave 2. The test pins five waves, the wave that will open Shield Wall, so that gate stays reachable by someone who has learned to lead.
- **Hull Breach now records levels cleared**, for Airburst's gate, and seeds that record from its level-select history so a returning player is credited with what they already did — the same move as Choke Point's ramp seeding from the cabinet's wave record.

## 2026-10-14 — Airburst's polish pass: aim above the finger, and what the first pass missed

- **Touch aims at a crosshair 64px above the fingertip and fires on release**, reversing v53's "fires on press" for touch. Firing at the point under the finger meant covering the warhead being aimed at — Missile Command's central problem on a phone, which v53 left as a checklist question. Release adds a beat of latency on a quick tap; in exchange the player can see the target and line up a slow shot, and sliding off the board cancels, as every button does. A mouse is a point, not a fingertip, so it still fires on press with no lift.
- **The first pass was reviewed only through tests and one node-canvas capture**, and the owner asked whether it was the best work. It was not, and the second pass found three real faults that green tests had hidden: a frame cost over budget on a desktop (21.5ms on a crowded sky), a seeded-replay bug in splitting (children's targets drawn at the split, so shooting early changed every later warhead), and a card icon with a trail running through its burst. Lesson kept for the next two classics: measure a heavy frame, replace hand-staged tests with played-through ones where the property is about play, and look at every piece of art in a browser before calling it done.
- **Trails are the recent 240px, not the whole line.** The full line back to the top is the classic look and was the most expensive thing on screen. The recent tail still says which way a warhead is going, which is what the aim needs; the cost of the full line was not buying anything the player uses.
- **Airburst gets an art bench like the guns'**, generated from a marked section of the shell, rather than relying on screenshots. Same rule: generated, never hand-edited.

## 2026-10-15 — Airburst's aim, settled on a phone

Round 20 played v54 on glass and found the crosshair offset (64px), firing on release and the split warning all good, and wave 5 a fair reach. All three were desk guesses made in the polish pass; they now stand as tuned, and so does Shield Wall's gate at Airburst wave 5. Don't retune them without a report that disagrees.

## 2026-10-15 — Sounds are judged by what a phone speaker can play

Round 20 heard only Airburst's city-lost impact; the launch, burst and catch were inaudible on a phone. The burst was a 170→70Hz sine — a pure tone below a phone speaker's range — and the others were soft and short. This is the second time the library has needed this fix (Flak Battery's fire sound was the first), so it is now a test rather than a memory: `shared/audio.test.js` records what each Airburst sound asks of the speaker through a fake audio context, and fails a sine or triangle below 300Hz or a sound quieter than the fire sound. New games' sounds should be added to it.

## 2026-10-15 — Shield Wall: how the second new classic plays

- **One finger moves and fires.** Holding anywhere puts the gun under the finger's x and fires whenever its one shot is free; lifting stops firing. The classic needs move-left, move-right and fire, which on a phone means either buttons over the board or a second hand. Auto-fire while held costs one thing — you can't move without firing — and that is exactly the classic's real choice anyway: stand under cover and hold, or come out and shoot. Letting go is taking cover.
- **Only x is read**, so a thumb in the band under the ground steers without covering play: Hull Breach's thumb band, for the same reason.
- **Some bombs are aimed**, from wave 1 at 10% and rising to half. Tuning with a simulated player showed that with purely random columns a player who never moved cleared every wave, and the bunkers — the game's name — were scenery. Aimed fire makes dodging necessary, which makes shelter matter. The bot model (a reaction time and a noticing distance) holds ten waves at 0.2s/150px and dies by wave 4 if it never dodges; the test pins five, the Bulkhead gate.
- **Randomness is on timers, never on events.** The bomb tick takes three rolls whether or not a bomb can drop; the saucer tick takes three whether or not one is already crossing; bunker bites are a fixed pattern and take none. The same rule as Airburst's split rolls and Flak Battery's `rollDrop`: the number of LCG advances must depend only on time, or a seeded run stops replaying once the player does anything different. A played-through test pins it.
- **Hit tests are swept.** A shot covers 37px in a 30fps step and an invader is 34px tall. The point tests the first draft used passed every engine test (all stepped at 60fps) and failed the first time a shell test stepped at the frame-time clamp. Anything fast enough to cover its target's size in one clamped step must test the stretch it covered, not where it ended.
- **Bunkers erode from both sides**, the classic's rule: your own shots bite them too. It is what makes "shoot from cover" a cost rather than free, and what makes the bunkers wear out over a wave.
- **One art-bench generator for every classic.** `tools/art-bench.mjs <game>` replaced `tools/airburst-bench.mjs`; what differed between games (the staged scene, the live driver) is the per-game template, and the lifting (glow, fx, engine, the shell's marked art section) is shared. Same rule as the gun bench: generated, never hand-edited.

## 2026-10-16 — Shield Wall: a stick and a fire button, not one finger

- **Reverses 2026-10-15's "one finger moves and fires"**, before anyone had played it. A review simulated that control as a player would use it (firing the whole time the finger was down) rather than as the test suite's player did (firing only when lined up). The player's own shots wore the bunkers down faster than the invaders' bombs, 90-145 bites a run against 40-70, because moving always meant firing. The bunkers are the game's name.
- **The owner's fix: a virtual stick in one corner and a fire button in the adjacent corner**, both in the thumb band under the ground. Stick bottom left, fire bottom right. Each half of the band belongs to one control and each tracks its own pointer, so two thumbs work at once. The board above the ground is no longer a control, so a stray touch there costs nothing. Considered and not taken: suppressing auto-fire under a bunker, which cut self-damage about fivefold in the simulation but would have taken away shooting a slit through your own cover on purpose.
- **The stick is analogue and capped at `GUN_SPEED`**, the keyboard's speed and the speed the test player was tuned at. So the difficulty numbers measured for v56 now describe the real control, where before they described one the game did not have (v56 jumped the gun to the finger instantly).
- **Fire keeps firing while held.** With firing on its own thumb, holding it is a choice the player makes, not a side effect of moving. Whether players would rather tap per shot is on the phone checklist.
- **No left-handed swap yet.** Add one to the menu if the stick's side turns out wrong for someone; the controls' geometry is two objects in the art section.

## 2026-12-27 — Scenery is painted once, and Choke Point is ground

- **Choke Point is a battlefield, not a circuit board** (the owner's call). The dark etched channel with lit blue edges became a dirt road on broken earth. "Circuit" is still the player-facing word for a board; renaming it was not asked for.
- **Backdrops are painted once into an offscreen canvas** (`shared/backdrop.js`), so detail costs one blit a frame. Painters use a seeded source, never `Math.random`: where there is no second canvas they run every frame.
- **No squares in the scenery.** A square means an invader, so rocks and rubble are ragged polygons.
- **Warp-in is drawing only.** `fx.arrived()` offsets what the shell draws; engine positions are final from the first frame, so no rule or replay changes.
- **Flak Battery uses `fx.js` for shockwaves only.** Its particles stay on the world, as before.

## 2026-12-27 — Bulkhead: the last classic, and what makes it its own game

The falling-block mechanic is free to use; Tetris's look is protected trade dress (Tetris Holding v. Xio, 2012, turned on the 10x20 well, a bright colour per piece and bevelled square tiles). Not legal advice. Settled with the owner on 2026-10-14 and built that way:

- **One outline per plate, colour for state and not for shape, an 11x22 well, and rows that weld rather than flash.** The pieces are "plates", never tetrominoes or tetriminos (the second is a trademark).
- **One life, no save**, like Feedline. The chain of gates ends here: Feedline, Hull Breach level 3, Airburst wave 5, Shield Wall wave 5, Bulkhead. Each gate is a moment a new player reaches in a sitting or two, and never crosses cabinets.

Added while building, and open to the owner's say:

- **The sea.** Plates that weld nothing raise it; welds pump it down; full, it pushes a flooded row in from below. It gives the hull story a rule of its own and makes stacking for a big weld a risk rather than simply the best play.
- **Plates of 3 to 5 cells**, the awkward ones held back until deeper, rather than the usual seven four-cell ones.
- **Tap turns, drag slides, flick drops**, told apart by speed at release rather than by zones or buttons. A gesture is tied to the plate it began on, or one flick too many would place two.
- **No hold slot and no ghost toggle.** Neither has been asked for.

`docs/pre-release-plan.md` is deleted: everything in it has shipped (v51-v61). Names there still need a Play store search before a listing goes up.

## 2026-12-27 — Flicks are judged by the whole stroke, and quick taps never zoom

- **Bulkhead's first phone report said flicks sometimes misread.** v61's tests used evenly paced strokes. Strokes shaped like a thumb's (slow, fast, slow, angled, sampled at 60Hz) showed about 31% of flicks read as lowering, because the check looked at the last 90ms, where the thumb is already slowing. It now judges the last downward stroke as a whole. **An unwanted drop is worse than a missed one**, so the thresholds lean that way. The numbers come from simulated strokes; the phone decides.
- **Double-tap zoom is off in every game**, in two places: `touch-action` in `shared/theme.css`, and `shared/tap.js` cancelling a touch's default action on the board, since iOS ignores `user-scalable=no` and has not always honoured `touch-action`. Pinch zoom and scrolling still work outside the board.

## 2026-12-27 — Choke Point is shorter, and late waves get tougher instead of longer

Measured with a simulated player before changing anything: with Breaker in the mix, Easy's circuit 1 was held from wave 20 to 50 with no core lost and 15,000+ components unspent, and those 30 waves took about 65 of the run's 76 minutes. Wave 50 sent 973 enemies.

- **Wins at 30 / 45 / 60, and wave size capped at 18.** Length was standing in for difficulty. Health past wave 15 now carries the climb (`late`, one dial per difficulty; smaller on the longer ones).
- **Prices follow run length.** An Easy win now pays about a quarter of what it did, so the armory's base prices halved and its step eased from 2.75 to 2.35. The 8-to-30-run rule is unchanged.
- **Short roads get their own purse and climb.** Circuit 2 to 3 was a cliff: the same numbers, a third of the road.
- **Coil was left alone, Sever was not.** Under the new curve, Medium defences with Coil won and those without lost around wave 40. Sever changed nothing until its range, splash and price moved.
- **Hard still opens poorer than Medium.** Raising Hard alone broke the ladder test, which was right; Medium rose too.
- **The preview lives in the Start button.** A row of its own would come out of the board.

## 2026-12-27 — Choke Point's machines are drawn once, at twice the resolution

- **Real equipment, on the same two shapes.** The owner asked for ships and guns that look like real equipment while staying cubes and spheres. Vehicles are cubes with treads, hatches and plates; emplacements are spheres on a bolted pad.
- **The art is its own module** (`games/choke-point/art.js`). It is over 300 lines of pure drawing, and the shell was already the longest file here.
- **Everything is a cached sprite.** The glowing outlines were expensive enough that a crowd switched to flat squares. A sprite is one blit, so there is nothing to switch and the art no longer changes mid-wave.
- **Two backing pixels per board unit.** At one, a Surge is 23 pixels wide and its detail smears when a phone stretches it.
- **Side by side is drawing only.** Enemies still move along one line in the engine, so aim, range and splash are unchanged; the picture is at most a fifth of a cell from the truth.

## 2026-12-27 — Flak Battery's waves differ by who comes, not by more health

From wave 28 every column was the same 78 craft in the same order, so nothing about the next wave could change a purchase.

- **Set pieces bend one rule each** (order, pace, two command ships, sight). They are budgeted at or under an ordinary wave's body health, so the test is the rule and not the number.
- **Line-ups keep the health and move it.** The body's health is normalised against the ordinary column of that wave, which also means the health curve still has one owner, `hpScale`.
- **Twin command ships break "a wave is one column" on purpose.** That rule was about general escalation; here the jump is the event.
- **The blackout is drawn, not simulated.** The engine flies an ordinary column. The last stretch before the breach line always stays lit.
- **A forward start pays full scrap and no research for the skipped waves.** Three quarters of the scrap was tried in simulation and left a start at 10 far worse off than playing there. Paying research for skipped waves would have made losing at once the best-paid thing in the game.
- **Repair tenders got no line-up.** They heal a flat amount, which is nothing against deep-wave health, so a column of them would be a name and not a problem. Scaling the healing would be the way in.
- **Field stores is scrap, not power.** It brings the first upgrade forward a wave and is worth nothing by wave 10, so it cannot distort a long run.

## 2026-12-27 — Flak Battery's guns are drawn once, for the board and the shop

- **One drawing per gun.** The shop portraits and the board mounts were two sets of art that a comment asked nobody to let drift. The board's gun is now detailed enough to be the portrait, so about a thousand lines and the separate gun bench went.
- **An extra barrel is a weapon, not a tube.** The owner asked how extra barrels get their ammunition. Each is a smaller copy at the engine's lateral offset with its own feed: a clip of small shells, a drum, a slug magazine, a cable. Mortars load at the muzzle, so theirs is two small bombs on the plate.
- **Round shape names the gun, round colour stays the heat tier.** Giving each gun its own colour would have cost the overdrive reading, which the engine bakes into every shot.
- **The searchlight is the aim line, not an extra.** It keeps the wall bounce the dashes had. In a blackout it is the same beam that cuts the dark.
- **The kinds' colours moved in the engine's table**, since the scout report, debris and floaters all read it. Drones went from green to grey-blue: they are most of the column and should be the quietest thing in it.
- **Machine parts moved to `shared/machines.js`** once a second game needed them, per the rule on `shared/`.

## 2026-12-27 — The wiki is one page of photographs, with the numbers left in the engines

- **Photographs of the 3D models, not the models.** three.js alone is about 600 KB, and a phone would build each model before showing it. A picture is about 18 KB and works offline.
- **The models live in `tools/models/`.** They were only in an artifact. A picture nobody can take again goes stale the first time a machine changes.
- **One page for both games.** The two share a look and a story. A page per game would have been two copies of the same layout.
- **`briefing.html` was absorbed, not kept beside it.** Its rule came along: numbers are read from the engine at load. Its prose moved to `wiki/entries.js`.
- **Nothing is hidden until met.** Each entry says which wave a machine first appears on, the same way locked towers and guns show what opens them.

## 2026-12-27 — Choke Point's later enemies change the question, not the weight

- **They take places in a wave.** v63 set the length and weight of late waves on purpose. Adding enemies on top would have undone that, so a Brick replaces a Load and a Dash replaces Sparks and Phases.
- **Brick is Shell's mirror.** Shell punishes small hits, so late boards leaned on Breakers. Bricks count hits, not damage, which gives Nodes a late job.
- **Jam does not stack.** Several at once would switch a corner of the board off, and nothing the player had built would matter.
- **Siege costs 5 core, not the run.** An instant loss to one enemy would make every other mistake in the run irrelevant.
- **The early bonus is paid on beating the wave, not on calling it.** The armory outlives the run, so paying at the button could be farmed by calling waves, shopping and losing.
- **Only enemies still to arrive count towards it.** Auto calls the next wave as the last enemy arrives, so counting stragglers would have paid everyone on Auto for nothing.

## 2026-12-27 — The interface is a machine: raised can be pressed, sunk only shows

- **One rule instead of a style per panel.** Boxes and buttons used to share an outline, so nothing but position said which was which. Depth now says it, everywhere.
- **The page is the plate, not the header.** A plate round the header would have cost every board height. Letting the whole page be the steel costs none, and boards were measured before and after.
- **Shading is in `box-shadow`, never `background`.** Dozens of local rules set a background colour, and each would have wiped out a gradient.
- **Cards are photographs of the games**, taken by a tool, so they can be retaken when the art changes. A drawing of the old look was the first thing a player saw. The price is that they no longer move.
- **The classics keep their own art.** The makeover is the frame. Redrawing five games is a separate decision.

## 2026-12-27 — A new gun every ten waves

- **Guns take the tens, boosts take the fives.** The last gun was at wave 70 and half the rungs were +5% boosts, so points piled up with nothing new to buy.
- **The Autocannon comes before the standard cannon's marks.** v44 opened on the gun the player already had, to explain what research is. Field stores do that job now, and a new gun is the better first reward.

## 2026-12-27 — Kits change what a gun does, and each comes with a cost

- **Two per gun, one at a time.** A third would mostly be a worse version of one of the two. What the choice costs is the other kit.
- **Each game pays in its own way.** Choke Point's towers already grow by fighting, so the kit is earned at level 5, free and permanent. Flak Battery's guns grow by buying, so it is scrap, and it can be switched.
- **Choke Point's enemies got tougher to match, but not fully.** The kits are free there, so the game would simply have become easier. The climb gives back part of it, so taking kits is still a gain. Flak Battery needed nothing: the price is the balance.
- **A kit is a different gun to look at.** Changing only the numbers would have hidden which one a tower has.
- **Deep freeze has a gap.** An enemy cannot be frozen again for a while, or two Coils would hold a road for ever.
- **Lance remembers what it has hit.** Ordinary piercing rounds often spend their pierce on the same craft in the next frame. That is older than kits and was left alone, because every piercing gun is balanced around it.

## 2026-12-27 — A round pierces each craft once, and hits the first one hardest

- **The old behaviour was a bug the balance had grown round.** A round spent its pierce on the craft it was already inside. That also set off the focused-fire bonus against itself.
- **Fixing it alone made the game much harder**, because damage on the nearest craft is what holds a column back. So pierce left in a round adds to its hit, and fades as it goes.
- **The strength was set by beginners' runs as well as clear times.** The first value matched the clear times but cut a new player's run short.
- **That exposed a second bug:** a round that hit and then left the board counted as a miss and reset the streak.

## 2027-01-01 — A menu only offers what works, and shops share their words

- **Each game names its own effects.** One block for every game was meant to stop drift, but it offered switches four games ignored. A test now compares the list with what the source reads.
- **Price buttons always read "Buy · price"**, affordable or not, and a finished one says "Complete". The armory's cells keep the bare price: it is a table for comparing twenty-odd prices, and the word in each would drown them.
- **Hull Breach's shop is "Upgrade", not "Refit".** Flak Battery uses Refit for changing which gun a mount is.
