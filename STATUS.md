# STATUS

Last updated: 2027-01-01 (v80 — nothing on a Coil looks like a level)

## Read this first

This is the "pick back up" file — check here before touching code. See [CLAUDE.md](CLAUDE.md) for architecture (and for how this file is meant to be maintained), and [docs/DECISIONS.md](docs/DECISIONS.md) for why past choices were made.

**The feedback rounds are the playtesting, and they come from a phone.** Every "V*n* Feedback" list in the history below is someone playing these games on a device — so touch, portrait and the safe-area fit work are the *primary* path, not an untested one, and a report about how something feels is a report about glass. It also sets the performance target: a frame time measured in this container or in a desktop browser is a direction, not a verdict.

## What's playable

Serve the repo first — the shells use ES modules, so `file://` won't work:
`python -m http.server 8123`, then open `http://localhost:8123/`.

- **Two cabinets** — [index.html](index.html) is the invasion (Flak Battery, Choke Point), [classics.html](classics.html) is the classics (Feedline, Hull Breach, Airburst, Shield Wall, Bulkhead). Each links to the other, and each game links back to its own. Split in v34; see DECISIONS.

- **Flak Battery** ([games/flak-battery/flak-battery.html](games/flak-battery/flak-battery.html)) — playable, backed by a tested engine ([engine.js](games/flak-battery/engine.js) / [engine.test.js](games/flak-battery/engine.test.js)). **Six** emplacements, per-emplacement upgrades and barrels, and a **persistent research tree** (RP earned per run — superlinear in the wave reached — buying gun types and the deepest two tiers of each branch). **No lives: one breach ends the run.** No standalone build any more — it was retired in v26 (see below); the render test boots the real shell in memory like every other game.
- **Hull Breach** ([games/hull-breach/hull-breach.html](games/hull-breach/hull-breach.html)) — playable and complete: paddle-angle steering, a **color-means-hits** brick ramp (levels 1-4 all single-hit, 5-8 introduce 2-hit, 9-12 3-hit, 13+ the 4-hit yellow), four rotating level patterns, lives, level-clear bonus.  Verified end to end in a browser (play, ball loss, game over, restart, level advance), and played on a phone each round.
- **Feedline** ([games/feedline/feedline.html](games/feedline/feedline.html)) — playable and complete: buffered turning, deferred growth, expiring gold bonus, speed ramp, board-full win, and a nine-rung **checkpoint ladder** starting at 5% of the board, with a HUD bar showing progress to the next bank. Arrows/WASD plus swipe.  Verified in a browser (steering, reversal blocking, eating, wall death, banner, restart, bonus render), and played on a phone each round — swipe steering is the primary control, not a fallback.
- **Airburst** ([games/airburst/airburst.html](games/airburst/airburst.html)) — new in v53: Missile Command on the engine/shell pattern, with saves, a render test and a resume test. First played on a phone in round 20 (below).
- **Shield Wall** ([games/shield-wall/shield-wall.html](games/shield-wall/shield-wall.html)) — new in v56, corner stick and fire button since v57: Space Invaders on the same pattern, with saves, a render test, a resume test and an art bench. Not yet played on a phone.
- **Bulkhead** ([games/bulkhead/bulkhead.html](games/bulkhead/bulkhead.html)) — new in v61: a falling-plate game with a rising sea. One life, no saves; a render test and an art bench. First played on a phone in round 21 (below).
- **Choke Point** ([games/choke-point/choke-point.html](games/choke-point/choke-point.html)) — playable and complete, and **winnable**: grid tower-defense, four tower classes (node/breaker/coil, plus Sever earned on Medium) that level themselves from combat XP, a persistent per-class armory of six tracks, five circuits and three difficulties all earned by winning, components economy, core integrity, per-tower targeting priority, lossless rotation. Tap or drag to build; tap or drag a built tower to move it.  Verified in a browser (build/economy, wave spawn+clear, kills, leaks→game over, score persistence, transpose rotation + pause, upgrade popup, audio mute), and played on a phone each round — touch build/move and the portrait transpose are the primary path.

**All tests pass** — run them with `node --test games/*/engine.test.js shared/*.test.js` (logic) and `node --test games/*/render-test.mjs games/*/resume-test.mjs shared/*-test.mjs` (shells and cabinets, after `npm install --no-save jsdom canvas`). The counts move every build, so they are in each build's notes rather than here.

## v80 — Nothing on a Coil looks like a level (2027-01-01)

From the phone: the Wide field's six masts looked like extra levels. They ended in round green lights, the level pips' shape and colour, right beside them. They carry curved steel plates now, inside the ring of pips, and the clamps on the other Coils lost their green lights. Drawing only.

## v79 — Choke Point's shots leave the barrels (2027-01-01)

From the phone: shots did not start at the ends of the barrels, and Node should alternate. Node's beam started midway between its two barrels, a Breaker's round started in the middle of its ball, and every gun's drawn bearing eased round behind the shot.

- `art.js` lists the end of every barrel (`muzzles`), and `fireFrom` in the shell picks one: in turn for a single shot, one each for a volley, matched left to right with the targets.
- The gun snaps on to its target as it fires and holds for a tenth of a second.
- A Breaker's round still flies from its tower's middle in the engine, so balance is untouched. It is drawn leaving the barrel, and the offset is gone when it lands.
- A Coil has no barrel. Its arc leaves the outer ring.

The Coil's rings were flattened ovals across the front of the ball, held up by nothing, on a board seen from straight above. They are round windings about the ball now, clamped to the base, like the field guide's model. They stay solid at rest and only the glow fades.

## v78 — The ball is part of the gun (2027-01-01)

From the phone: the spheres looked disconnected, sitting in front of the gun. They were: each gun was a mount, an arm and then a whole ball laid over both. Now a solid steel socket bolted to the ball grips the barrel (`drawSocket`), and the ball sits in a cradle hinged to the mount (`drawCradle`). A first version had the barrel coming out of an opening; the feedback was to close it up and make it a socket, not a hole. A test checks that nothing shows through.

The middle gun's searchlight moved on to the cradle. An overheated gun has a red edge and a red lip on its socket. The railgun's windows moved down, clear of the cradle. Menu card retaken. Drawing only.

From the same screenshot: the power-up badges (Shield, Pierce) covered part of the last gun's card in the shop. They have a row of their own there now, above the cards.

Two ways Choke Point lost a run, found after one was reported lost:

- **Continue on a run played on past its win started over.** The start button read `world.won`, which stays true. It now asks whether the victory banner is up.
- **Towers placed before wave 1 were not saved.**

An update still clears an unfinished run in every game (`loadRun` drops a save from another build). That was probably the run that was lost, and the player is fine with it, so it is unchanged. Releasing costs a run in progress: say so first.

## v77 — The red dots are an alarm (2027-01-01)

Asked from the phone at wave 28: "what's up with those little red dots?" They marked the last stretch before the breach line, but were lit all the time, so they read as a fault. Now they look like the rest of the path until the front of a column turns on to the bottom row. Then they redden and pulse, brighter as it gets closer, and go out if it is knocked back. With reduced motion they redden without pulsing. Drawing only; no rule changed.

## v76 — The last two mismatched panels (2027-01-01)

- Every "Resume run?" panel says "You left off at wave and score", lit in the game's own colour (`resumeHtml` in `shared/resume.js`). Choke Point had shown the wave and score with no sentence, and Flak Battery's were unlit.
- Flak Battery's start hint reads the same after turning a resume down.
- `shared/menu.test.js` checks both in every game with saves.

## v75 — The same words and layout in every game (2027-01-01)

Asked for after v74: look over all seven games for the same kind of mismatch. Menus and wording only; no rule or number changed.

- **Menus show only the effect switches that work in that game** (`effects` on `makeMenu`). Four games had been offering switches that did nothing. On an iPhone, which has no vibration, Choke Point, Hull Breach and Feedline show no Effects box at all.
- **How to play comes before the settings** in every menu.
- **Shops share their words**: "Buy · 40", "Complete" when finished, and "Upgrade" for the shop between rounds. Hull Breach's cards use the research card's order. The armory stays a table, with the price alone in each cell.
- **End screens share one line** (`resultHtml` in `shared/scores.js`): score, how far you got, then "New best" or the best. Every button says "Play again".
- **Hull Breach's level picker** shows locked levels dimmed and has a full-width Back.
- Choke Point's help no longer explains the wave button twice, its settings have a heading, and 4 on a keyboard picks Sever.
- Feedline's Swipe / D-pad choice is two keys.

Two mismatches were seen and left for v76.

New tests: `shared/menu.test.js` (each game's switches against what its source reads, and the end screen words) and `shared/menu-test.mjs` (the real menus).

## v74 — Research cards all match (2027-01-01)

Asked for from the phone. Flak Battery's research screen had six kinds of card, each laid out by hand. They now all come from one function (`researchCard` in the shell): name, what it does, level and bars, one button that says what you get and the price. Every card is the same height.

- Locked guns show their own colour and say when they open once, not twice.
- "Complete" no longer looks like something to buy.
- "Fitted on 1" is gone from this screen. The gun's own page shows it.

## v73 — Pictures inside buttons can be tapped (2026-12-27)

Reported from the phone: tapping the gun in Flak Battery's shop did nothing. v62's guard against zooming on quick taps cancelled the touch on every canvas, and the gun's picture is one. The text under it still worked. Choke Point's picture buttons were checked with real touches and were never affected. The guard now leaves controls alone (`shared/tap.js`).

A desk mouse never shows this. **Check new buttons with a real touch.**

## v72 — Piercing rounds pierce (2026-12-27)

- **A piercing round hits a different craft each time.** It was still inside the first craft on the next frame, so it usually hit that one again.
- **It hits the first craft harder** and loses force as it goes (`PIERCE_WEIGHT`). The repeat hits were a large part of the game's firepower, and removing them alone lost many waves that used to be cleared.
- **A round that hit something and then left the board no longer counts as a miss.** It was resetting the streak, and v71's Lance did that constantly.
- Lance and Stopper slug were retuned to stay level with the plain Railgun, which is a little stronger than it was.

**Balance, simulated:** beginners reach the same waves on average as before (3.2 against 3.1, 36 setups). Four guns clear waves about as fast as before.

## v71 — Kits: a choice that changes what a gun does (2026-12-27)

Nearly every upgrade in both games made a number bigger. Each gun and tower now has two kits that change how it plays, and carries one.

- **Choke Point**: a tower earns its choice at level 5, free and for good. A gold badge marks one that is waiting; tap it. Node: Long gun or Split fire. Breaker: Siege shell or Triple shell. Coil: Deep freeze or Wide field. Sever: Breach mark or Death mark.
- **Flak Battery**: from best wave 8, the shop sells a gun's kit for 120 scrap. Switching costs the same again. Cannon: Heavy shells or Scatter. Autocannon: Spin-up or Incendiary. Railgun: Lance or Stopper slug. Mortar: Big bomb or Cluster. Ion: Arc or Short circuit.
- Every kit has its own gun drawing, with ammunition to match, and the field guide lists both.
- **Choke Point's enemies gain up to 30% health from wave 12 to 32**, because kits are free there. It gives back part of what a full set is worth (about half again).

**Balance, simulated, not played.** No kit is worse than none in either game's clearing test. In Choke Point the two sets came out level overall, but one full run with the second set lost circuit 3 on Easy at wave 29.

## v70 — Flak Battery's guns arrive sooner (2026-12-27)

A new gun at waves 10, 20, 30 and 40 (they were 20, 40, 60 and 70). The boosts fill the fives between: cannon marks 15, convergence 25, branch depth 35. Prices are unchanged, and a first run to wave 10 pays for the Autocannon. Everything already bought is kept.

## v69 — The interface makeover (2026-12-27)

The games had steel, bolts and paint; everything round them was flat outlines.

- **The page is a console and the board is its screen.** Raised things can be pressed, sunk things only show. Buttons are keys that go down, switches slide, the numbers sit in a readout window.
- **The start panel is a small plate**, so the scene shows behind it. It used to be 90% black over the new art.
- **Cabinet cards show a real scene from the game** instead of a line drawing. The drawings moved a little; the pictures do not.
- **Choke Point's tower keys carry a picture of the tower.** Auto and the armory have drawn icons rather than font symbols, which differ per phone.
- **The Wave button pictures the three most dangerous enemies coming**, worst first. It was a coloured square per type, and the player had to ask what they were. From wave 24 most waves send the same mix, so the pictures change little there.
- **Field guide and all shops, menus and pickers** match. Small grey text is lighter everywhere.
- **No board got smaller**, measured at 390x844, 375x667, 360x800 and 320x568 with notch space. Choke Point's grew up to 5%.

The five classics' own art is unchanged: only what surrounds it is new.

**Open:** readable in daylight? Does the pressed-in look make it clear which Choke Point toggles are on?

## v68 — Choke Point: later enemies, and a bonus for calling early (2026-12-27)

Nothing new used to arrive after wave 10, and an Easy win takes 30.

- **Brick** (wave 14): eight bricks, each stops one hit whole. Quick shots strip it.
- **Jam** (19): towers near it take 1.8x as long to reload. A Breaker outranges it.
- **Dash** (24): runs at twice the speed below half health. Finish it, or hold it with a Coil.
- **Siege** (35, then every fifth wave): slow, very tough, costs the core 5. So Easy never meets it before its win wave.
- **Calling early**: while a wave is still arriving, the Wave button shows what sending the next one would pay, up to 30% of that wave's bounty. It is paid when that wave is beaten. Auto earns none of it.
- All four have models, pictures and pages in the field guide.

**Balance, simulated, not played.** A scripted player reached the same wave as in v67 on Medium (41) and Hard (52) circuit 1. Easy's last wave came out a little harder with a weak armory and a little easier with a better one. Calling a wave every 12 seconds, bonus included, lost 3 to 15 waves sooner in all four setups tried, so it is a gamble rather than free money.

**Open:** is Dash fair on the short circuits? Is the Jam's effect on your towers noticeable without reading about it? Is the early bonus big enough to be tempting?

## v67 — The field guide (2026-12-27)

The in-game wiki the owner planned the 3D models for ([wiki/](wiki/index.html)).

- **29 machines**, each with a picture of its 3D model, its numbers, how to fight or use it, and what its parts are. The five guns also show two and three barrels.
- **Below the pictures**: special waves and power-ups for Flak Battery, difficulty and the armory for Choke Point.
- **Opened from** both pause menus and the invasion cabinet. Reading it mid-run costs nothing: leaving the game saves the run.
- **It replaced `briefing.html`**, whose content it holds.
- **The models moved into the repo** (`tools/models/`) with the script that photographs them. Players only download the pictures: 39 files, about 690 KB, all available offline.

**Open:** the pictures are fetched again with every update, like everything else in the offline list. If updates feel slow on a phone, give them a cache of their own.

**Not built:** turning the models in 3D from the guide. It would add about 600 KB of three.js; the pictures were the agreed version.

## v66 — Flak Battery's new look (2026-12-27)

Step 4, the last of the approved overhaul.

- **A night siege.** The column leaves a mothership overhead and comes down on a lit city. Every ten waves the sky moves on: dusk, night, burning dawn.
- **Beacons replace the pipe**, turning red on the last stretch.
- **Craft are real equipment on cubes.** Plain drones are quiet, each special kind has one bold mark, and damage is soot, cracks and dead paint.
- **Bigger guns on spheres**, with recoil and muzzle flash. Each shows its ammunition. **Extra barrels are smaller weapons with their own feed.** The shop draws the same guns, larger, with every barrel shown (it used to stop at two).
- **Every gun fires its own round**: shells, tracers, long rail streaks, bombs, ion bolts.
- **Heat sits under each gun.** The corner now shows only the streak.
- **A searchlight replaces the dashed aim line.**
- Hitboxes, damage, waves and prices are untouched. Craft colours changed in the engine's table so the scout report and debris match the art.
- `shared/machines.js` and `makeSprites` now serve both invasion games. The old gun bench is gone; `docs/art/flak-battery-bench.html` replaces it.

A crowded frame (39 craft, 54 rounds, six triple-barrel guns) takes 0.9ms of script against 2.9ms in v65. The board has four times the pixels to fill, though, so whether it is smooth is a question for the phone.

Next, none of it asked for yet: the in-game wiki from the 3D models, called shots, Choke Point's early-start bonus and late enemies.

## v65 — Flak Battery's special waves (2026-12-27)

Step 3 of the approved overhaul.

- **A set piece every ten waves**: armoured wedge, fast raid, twin command ships, blackout, then round again. Clearing one pays extra scrap.
- **From wave 29 the column changes** from wave to wave: plated, lattice, shield line, fuel convoy, mixed. Same total health, carried by different craft.
- **Scout report** at the top of the shop: what is in the next wave, how many of each, and what helps.
- **Start at any set piece you have beaten**, with the scrap those waves pay. Research is paid only for the waves played.
- **Waves 3-7 are a little softer**, and **Field stores** opens at wave 5: scrap in hand at the start of every run.
- Fixed on the way: a column cut by a coupled pair while its tail was still off the board had that tail pulled forward onto the board.

Balance came from a simulated player, compared wave for wave with v64. Open, and only a phone can say: is the raid fair at 20, is the blackout readable in daylight, and does the scout report change what anyone buys?

## v64 — Choke Point's new look (2026-12-27)

Step 2 of the approved overhaul, from the concept art the owner signed off.

- **Vehicles, towers, lander and town are drawn as real equipment**, still cubes against spheres. Each of the four towers has its own shape.
- **Five places**: grassland, quarry, ruined street, runway, shoreline.
- **Circuit 1 has a bridge** where the road crosses itself, and every road has arrows.
- **Small vehicles walk side by side.** Drawing only; no rule changed.
- **The town's windows go dark** as the core takes damage.
- **The board is drawn at twice the resolution.** Machines are cached, so a crowd costs little and the old flat "crowd mode" is gone.

Open, and only a phone can say: is a late wave still smooth, and are the machines readable at that size? Review bench: [docs/art/choke-point-bench.html](docs/art/choke-point-bench.html).

## v63 — Choke Point's pacing (2026-12-27)

First step of an overhaul of both invasion games the owner approved: (1) this, (2) Choke Point's new look, (3) Flak Battery's special waves, (4) Flak Battery's new look. The art is being reviewed on a concept page first: cubes and spheres, drawn as real equipment.

- **Wins at 30 / 45 / 60**, from 50 / 100 / 150. Wins already earned stay earned.
- **Waves stop growing at 18 and toughen instead.** Simulated defences used to hold Easy from wave 20 to 50 without a scratch.
- **Circuits 3-5 open 60 components richer** and climb more gently; Hard and Medium also open richer.
- **The armory is cheaper**, to match shorter runs: about 26 Easy runs for all of it, close to before.
- **Sever**: 24 instead of 30, longer reach, wider mark.
- **The wave button shows the next wave.**

All numbers come from a simulated player, not a person. It does not rush, retarget or move towers. On Hard it lost circuit 1 with a level-3 armory and just won with level 4.

Open: does it feel right on a phone? Approved but not built: a bonus for starting a wave early, and three late enemies including a boss lander.

## v62 — round 21: Bulkhead on a phone (2026-12-27)

Reported from v61, and what came of it:

- **Gestures sometimes misread** → the flick check was judging the end of the stroke, where a thumb slows. It now judges the whole stroke.
- **Quick taps sometimes zoomed the page** → zoom is blocked on the board and controls in every game. Not reproduced here (this needs an iPhone to confirm).
- **The thumb does not hide the landing outline** → settled.
- **Speed at depth 2 is playable** → fine so far; deeper is still open.
- **The flooded row had not come up yet** → still open.

## v61 — Bulkhead (2026-12-27)

The seventh game and the last classic. Plates fall into an open hull; a full row welds and goes. Every plate that welds nothing raises the sea, and when its gauge fills a flooded row pushes in from below. Design notes in [games/bulkhead/CLAUDE.md](games/bulkhead/CLAUDE.md), reasoning in DECISIONS 2026-12-27.

- Opens at Shield Wall wave 5. The classics cards now count to 5.
- The gestures were checked with real touch events in emulated Chromium, not on glass.

**What only a phone can settle:** whether tap, drag and flick are told apart reliably; whether the speed curve is right (the simulated player ignores reaction time); whether the sea is a pressure or a nuisance. A tidy simulated player lets it in about 2-5 times in 400 plates.

**Next:** play it, then release work. No plan file is open. The seven names need a Play store search before a listing.

## v60 — test gaps closed (2026-12-27)

The engines were already well covered (99% of lines or more). The gaps were around them: the shared modules, the service worker and the cabinets had no direct tests, and no test had ever run the cached-canvas path a phone runs, because the render harness gave every canvas one context (`bootGame(..., { layers: true })` now gives each its own).

Writing them found one bug: resuming a Shield Wall or Hull Breach run saved before anything was destroyed replayed the warp-in. Fixed.

**Still untested:** how anything looks (phone and art benches), sound beyond `audio.test.js`'s Airburst rules, and `?nosw` cache deletion in `shared/pwa.js`.

**Open: one unexplained test failure.** A single full run during v60 reported 1 failure, and the test's name was not captured. It has not come back in about 40 full runs and repeated runs of each file. Ruled out: Feedline's clock-seeded RNG test (19,046 seeds) and a slow boot. The shells seed from the clock, so a rare seed is still possible. If a run fails, save the whole log before rerunning.

## v59 — a visual pass (2026-12-27)

The owner took all of the offered options except circuit-board traces for Choke Point: "It's supposed to be a ground invasion, not a circuit board."

- **Legibility:** Choke Point's locked tower names no longer clip (name over price on a phone); Flak Battery's on-board text is larger and brighter; Airburst's warheads, cities and batteries are bigger; locked cabinet cards dim only their art, not their text.
- **Places:** Choke Point is a battlefield (earth, craters, rocks, a churned dirt road, a breach ring where a column comes in); Airburst has stars and a city skyline; Shield Wall a planet's edge; Hull Breach riveted hull plating. All painted once into a cache ([shared/backdrop.js](shared/backdrop.js)).
- **Impact:** shockwave rings and streaked debris; new waves warp in on Shield Wall and new levels drop in on Hull Breach. All off under reduced motion. Flak's column and Airburst's warheads already enter from off the board, so they got no warp.
- **Shapes:** cubes have lit sides and faces, spheres a soft highlight, bricks are bevelled, Feedline's links are blocks.
- **Cabinets:** open cards' art moves; locked ones show progress ("wave 7 of 10").

**To judge on the phone** (checked here only by screenshot in emulated Chromium): frame rate on a late Choke Point wave, since a live-drawn cube now costs about 40% more (0.096 → 0.134 ms in desktop Chromium; Airburst and Shield Wall stamp cached sprites); whether any backdrop competes with what you're aiming at; whether the cities now read as cities.

## v58 — a code review's fixes (2026-12-27)

Not a full audit: drawing code and much of Flak Battery were skipped.

- **A finished run could come back.** In Choke Point and Hull Breach, starting from the circuit picker or level select left the resume offer armed, so a later "Play again" restored the old save.
- **Choke Point saves now keep** each enemy's wave and a Tank's deploy timer. A resumed Tank used to stop deploying.
- **Flak Battery** paid the wave-clear bonus again on every resume into the shop.
- **Hull Breach** resumes a between-levels save into the shop, and picking a level from the menu now closes the menu and shop.
- **Mouse players could not use** some menu settings in Hull Breach, Feedline and Shield Wall.
- **Choke Point:** Space/Enter no longer starts waves behind the menu or armory, and a cancelled drag is dropped.
- **Updates no longer delete other apps' caches** on the shared origin.

## v57 — Shield Wall: a stick and a fire button, and the review's fixes (2026-10-16)

A review of v56 before anyone played it, with a simulation of the one-finger control rather than the test suite's careful player.

- **New controls, the owner's call.** v56 moved the gun to wherever a finger was held and fired the whole time, so it could not move without firing. Simulated over five seeds, the player's own shots took 90-145 bites out of the bunkers a run against the bombs' 40-70. Now the thumb band holds a **stick in the bottom-left corner** (analogue: push further for faster, a small dead zone in the middle) and a **fire button in the bottom-right** (hold to keep firing). Each tracks its own thumb, so both work at once and lifting one never drops the other. The board above the ground no longer responds to touch. The test suite's player already moved at the gun's top speed and fired only when lined up, so its numbers now describe the game a player has.
- **The march beat no longer buzzes** near the end of a wave: it plays at most every 110ms. With one invader left the formation steps every 25-45ms, and 70ms notes were stacking.
- **The saucer shows its points** where it was hit, unless numbers are switched off in the menu. Score floaters are a new `text()` in `shared/fx.js`.
- **A shot meets a bomb before the invader behind it**, even within one frame (it used to check invaders first).
- **The wave banner no longer promises "the next wave starts lower"** after wave 5, the last wave that does.
- **A corrupt saved saucer is dropped** rather than trusted with a score; the HUD is written only when a number changes.
- Tests: 37 Shield Wall engine (two new: bomb-before-invader, saucer validation), 13 render (the stick, fire, both thumbs, a touch on the board, the floater, the banner text), 7 resume.

## v56 — Shield Wall (2026-10-15)

The second classic in the pre-release plan: Space Invaders, card 4 / 4 in the classics cabinet, opened by holding wave 5 in Airburst. [games/shield-wall/shield-wall.html](games/shield-wall/shield-wall.html).

- **Play:** hold anywhere and the gun slides to your finger and fires; let go to stop, which is how you take cover. A finger in the band under the ground steers without covering anything. Eight columns by five ranks march down, faster as they thin and lower each wave. Four bunkers erode a few cells per hit — from their fire and from yours. A saucer crosses the top now and then for a bonus. Three lives, one extra at 1,500.
- **Their aim improves**: from wave 1 some bombs come from the column over the gun, more each wave up to half. Without that, a bot that stood still and shot cleared everything — the bombs need dodging, which is what the bunkers are for.
- **Saves** on a held wave and when the app is backgrounded, like Airburst.
- **A real bug the render test found before anyone played**: shots were point-tested against invaders, and at 30fps a shot moves further in one frame than an invader is tall, so on a struggling phone shots could pass straight through. All shot hits now test the whole stretch covered. An engine test pins it at 30fps and fails on the old code.
- **Art bench**: [docs/art/shield-wall-bench.html](docs/art/shield-wall-bench.html) (open in a browser). The bombs, shot and gun were enlarged after it showed them as flecks at phone scale.
- **One bench generator for every classic**: `node tools/art-bench.mjs <game>` replaces `tools/airburst-bench.mjs`; each game keeps its own template.
- **Frame cost**: a full board with six bombs draws in ~0.13ms in desktop Chromium (sprites, cached bunkers). A direction, not a verdict — see TESTING.
- Tests: 740 across every suite (35 Shield Wall engine, 7 render, 7 resume).

## Round 20 feedback — Airburst on a phone (v54, 2026-10-15)

The first play of Airburst on glass, after the branch was merged to `main`. "It feels nice."

- **The crosshair 64px above the finger: good.** The distance stands.
- **Firing on release: good.** No complaint of lag on quick taps.
- **The split warning: good.** It reads in time.
- **Reaching wave 5 was "not bad"**, which is where the gate to Shield Wall will sit, so the opening curve and the gate stand. Leading the shot was learnable within that.
- **Slide off to cancel works. Ammunition is clear. The graphics are readable** at real size.
- **Sound: only warheads hitting were audible**, nothing from the defence. Fixed in v55, below.
- Still open (TESTING.md): the re-voiced sounds, where it gets hard past wave 5, and frame rate on a late wave.

## v55 — Airburst's sounds, re-voiced (2026-10-15)

- **The defensive sounds were pitched for a desk, not a phone.** The burst was a pure 170→70Hz tone, below what a phone speaker reproduces; the launch and catch were soft and short, well under the rest of the library. Only the city-lost impact, a loud harmonic-rich buzz, came through. All five are re-voiced in the phone's range and brought up to Flak Battery's fire sound — the same fix that sound needed in an earlier round.
- **`shared/audio.test.js`** now pins it, against a recording fake audio context: no pure tone (sine or triangle) in Airburst below 300Hz, and none of its sounds quieter than the fire sound. It fails on the v54 sounds and passes on these.

## v54 — Airburst polish pass (2026-10-14)

v53 was solid plumbing with the game design given one pass. This build is the second pass, before anyone plays it.

- **A finger aims at a crosshair 64px above itself, and fires on release.** v53 fired at the point under the finger, which covered the warhead being aimed at. Slide off the board to cancel. A mouse still fires on press.
- **A warhead about to split warns**: it runs hot inside a closing ring for the last stretch before it splits, with a chirp as it does.
- **Its own sounds** instead of borrowed ones: launch, burst, catch, split, city lost, battery dry.
- **Frame cost roughly halved.** v53 measured 21.5ms a frame on a crowded late-wave sky on a desktop, over budget before a phone was involved. Cubes are now pre-drawn sprites, and trails show the recent stretch instead of the whole line.
- **A real bug, found by replacing a weak test.** Splitting warheads chose their children's targets at the moment of splitting, so shooting a warhead early changed every warhead released after it. All the rolls are now taken at release. The old test was staged by hand and passed anyway; the new one plays through.
- **An art bench**, [docs/art/airburst-bench.html](docs/art/airburst-bench.html): the game's real drawing code in a browser, with a staged sky showing every element in every state and a live run at a chosen wave. Built from the shell by `node tools/airburst-bench.mjs`.
- The cabinet card's icon had a warhead trail running straight through the burst; it now ends at the burst's edge.

## v53 — Airburst (2026-10-14)

The first of the three classics in the pre-release plan: Missile Command, in the classics cabinet as card 3 / 3. [games/airburst/airburst.html](games/airburst/airburst.html).

- **Play:** tap the sky; the nearest battery with ammunition fires an interceptor that bursts there, and anything falling through the burst is destroyed. Three batteries of 10, rebuilt every wave; six cities, not rebuilt — but one comes back every 10,000 points. Lose them all and it is over.
- **Escalation:** more and faster warheads each wave, and from wave 4 some split in the air (into three from wave 8). Spare ammunition and standing cities pay at the end of each wave.
- **Art:** warheads are red cubes trailing their line of fall; cities, batteries and bursts are round. Ice-blue accent.
- **Saves** on a held wave and when the phone backgrounds the app, like Hull Breach.
- **Unlock:** the cabinet opens it at Hull Breach level 3 cleared. Hull Breach now records levels cleared, and credits a returning player with the levels its level select already remembers, so nobody has to repeat them.
- A simulated player that leads its shots properly holds about 8-9 waves; one that aims a fixed distance ahead loses on wave 2. Whether the human curve matches is the first phone question.
- 47 new tests (32 engine, 6 render, 7 resume, 2 for Hull Breach's new record).

## v52 — Choke Point's opening ramp (2026-10-14)

Item 2 of the pre-release plan, on Flak Battery's model: unlocks gated on the best wave ever reached and on runs started, never per run.

- **A first run opens on Node alone**, with Damage and Rate in the armory. **Breaker opens at wave 3 and Coil at wave 8**, a wave before Swarm and Phase first arrive, and they open *during* the run: the palette changes at once and a line at the top of the board says "Breaker unlocked". **Range and Splash join the armory from the second run.** Sever, Chain and Veterancy keep their win gates.
- Locked classes and tracks stay on screen with what opens them ("Reach wave 3", "From your second run"), as the win-gated ones always have.
- **Nobody who has played already loses anything.** The cabinet has stored Choke Point's best wave since v26, so the shell seeds the new record from it, and a player with any wave on record counts as past their second run.
- The engine refuses locked classes and tracks (`canBuild`, `buyClassUpgrade`), so the shell cannot sell one. 11 new tests (8 engine, 3 render).

## v51 — landscape deleted (2026-10-14)

Item 1 of the pre-release plan. Every game is now portrait only, with one board per engine: `LAYOUT_TALL`, `relayout`, the transpose code, the shells' rotation handlers and the "Turned" banners are gone, along with the 26 tests that covered them.

- **Nothing about play moved.** Each engine's portrait board became its only `LAYOUT`, unchanged. Choke Point's circuits are stored already stood on their end, and a test pins their lengths at what they have been since July. Hull Breach's ball speeds were tuned on the old 600px landscape floor, so that reference stays the number 600 and the crossing time is pinned.
- **Three tests had only ever been checking the landscape board** and failed on the portrait one, where the game has actually been played since July. None was a game bug; each test was fixed to test what it says:
  - *Flak Battery — power-ups take effect in real play.* It counted a crate as caught if it left the screen above the canvas bottom, which on portrait includes crates that fall past the cannon. It now counts what the engine announces, and its simulated player shoots crates open with a three-gun battery. Worth knowing: on the tall board a crate dropped near the top takes about eight seconds to reach the catch band, so a player who never shoots crates will rarely get one.
  - *Choke Point — Chain forks every Nth shot.* Its second enemy sat 18px from the first, inside Node's splash, so it was hit on every shot. Now 40px apart.
  - *Hull Breach — slow power-up.* The ball was placed at x=400, the old board's paddle centre; it now uses the paddle's position.
- A browser tab can still turn sideways (the manifest's lock binds only once installed); the board is letterboxed, as it already was.

## v50 — owner decisions answered (2026-10-14)

The ten open decisions were answered (DECISIONS 2026-10-14). Two shipped in this build; the rest is planned in the pre-release plan (since finished) — delete landscape, Choke Point's gradual unlock, then three new classics.

- **Flak Battery: the Refit block lists researched guns only.** Four "locked" chips on the first shop were first-run noise; the research screen is where locked guns are advertised. With only the standard cannon known, the block is gone.
- **Choke Point: a press on the board builds on release, on the cell pressed.** Slide off and nothing is built, as every button has worked since v47. Landing a pending move works the same way. Parked since round 18; a render test now pins both halves.

## Docs pass — no build change (2026-10-13)

- Per-game design notes moved out of the root CLAUDE.md into `games/<name>/CLAUDE.md`, which Claude Code loads when working in that folder.
- `docs/v28-plan.md` deleted (shipped in v28/v31); its reasoning was already in DECISIONS.
- [docs/TESTING.md](docs/TESTING.md) rewritten for v49 — it was still the v22 checklist, with the old game names.
- **The Play plan had a wrong assumption**: Asset Links must be served from the root of the host, which this project site cannot do. "Immediate next step" now spells out the Play path with that as step 1.
- Stale claims corrected: manifest orientation in CLAUDE.md, the armory ratio (now ~24x an Easy run), the Choke Point roster in "What's playable", and three false open decisions.
- A single list of owner decisions (answered 2026-10-14; see "Owner decisions" below).

## v49 — the five guns, redrawn (2026-09-25)

Flak Battery's gun art, shop portrait and board both, redrawn from a design
canvas and ported coordinate for coordinate (DECISIONS 2026-09-25).

- **Cannon** — the "field piece": tapered tube with a ported muzzle brake,
  recoil cradle and cylinder, breech behind the trunnion, equilibrator.
- **Autocannon** — six-barrel rotary on the sloped casemate, belt-fed.
- **Railgun** — open rails on spacer rings, finned power unit, bolted deck.
- **Mortar** — the cannon's carriage, a short fat tube, a screw jack. The drawn
  trajectory from the design round was dropped: it read as a shot.
- **Ion cannon** — an armoured ball behind a low lip (the back berm is gone),
  an insulator stack ending in a sparking sphere. **Now purple (`#a56cff`)**,
  which recolours its rounds and its shop tab too.
- **Every gun pivots on a sphere**, on the board as in the shop.
- **Board barrels are longer and the bases wider**, and extra barrels sit at the
  engine's real offsets (they were squeezed to 55% before), joined to the pivot
  by a crossbar.
- **The portrait draws its second barrel above the main one**, the side that is
  clear; the board draws the real side.

### Check on the phone

- **The purple.** Near the regen craft's `#8f5fb8` and the Ricochet crate's
  `#b98de0` — different shapes and a different row, but judge it on glass.
- **Three barrels.** At the real offsets the flanking barrels sit wide, most on
  the mortar and the ion. Do they read as one gun?
- **Six mounts in portrait.** The spacing is 84px and the towed legs now span
  ~74px; the leftmost mount's pad reaches the board edge.

## Round 19 feedback — v48 (2026-09-11)

- **Sever's armory column is locked until Sever is.** It was buyable before the
  class was earned: `buyClassUpgrade` checked the track gate and never the class
  one, so components could go permanently into a tower that could not be placed.
  Both gates are checked now, and the shell draws dashed placeholders instead of
  prices — a button the engine will refuse is a lie with a price on it. What
  earns the column is named once under the table, not four times inside it.

## Round 18 feedback — v47 (2026-09-11)

One item, across all four games.

- **A press you slide off is a cancel.** Tapping a button, dragging off it and
  letting go still fired the action. Touch gives a pointer *implicit capture*,
  so the release and the synthesized click are retargeted back to the button
  the finger started on — a mouse fires the click on the common ancestor
  instead, which is why nothing looked wrong at a desk.
  [shared/tap.js](shared/tap.js) is one capture-phase guard, installed by every
  shell: it asks `elementFromPoint` where the finger really is and swallows the
  click if the release was elsewhere. The pressed styling lets go too.
- Choke Point's palette committed its selection on `pointerdown`, where no
  click guard can reach it. The press now only arms the drag-to-build gesture.

### Still open after this round

- **Controls that act on press are unguarded by design**, and that is the rule:
  a gameplay canvas, Feedline's d-pad, Flak Battery's trigger. Choke Point also
  still *builds* on press — tap a cell and slide off and the tower is placed,
  which is the same shape of accident on a board where towers now get dearer
  each time. Left alone deliberately: moving it to release would tangle with
  the tap-to-open-popup and drag-to-move gestures that share that handler, and
  it wants its own round.
- Everything from rounds 16-17 is still open: the armory-total ratio has not
  been re-derived for six tracks, the circuit picker is the panel most likely
  to need its internal scroll, and no replay reward has been played yet.

## Round 17 feedback — v46 (2026-09-11)

One screenshot, three faults in the Choke Point armory — two of them introduced
by v45's own additions.

- **The panel was cut off.** A full-board panel was exactly the stage's height,
  and the stage is what is left after the header and the controls strip. v45
  added two armory rows *and* a fourth palette button that wrapped the strip to
  a second row — so the panel shrank as its contents grew. Panels now grow
  downward over the (faded, inert) controls strip, capped by `--panel-max`
  measured from the stage's real position to the bottom of the viewport.
- **The buy buttons were various sizes.** `1fr` is `minmax(auto,1fr)`, so the
  widest price took more than its share. Every class column is now
  `minmax(0,1fr)` and every cell a fixed 46px tall.
- **The locked rows shoved the grid right.** Their requirement sat in the row
  head, which is a column sized to its content. It moved to one cell spanning
  the row — where four identical "—" were doing nothing — and the label column
  is a fixed 56px.
- The palette is back to one row: the two-by-two rule was written above `.pick`
  in the file and lost the cascade to it, so it never applied.

### Still open after this round

- **The circuit picker is the tight one now.** Five circuits, each row as tall
  as three stacked difficulty buttons, comes to roughly 690px against about
  640px of room on a short phone — so it scrolls inside the panel, with the
  Back button pinned. Not broken, but it is the next thing to outgrow its
  space, and locked circuits being short rows is what currently saves it.
- The fit arithmetic above is desk work against an iPhone 15's numbers
  (`scratchpad/fits.mjs`-style: stage 477, armory 418). The phone is the verdict.
- Everything carried over from round 16 is still open: the armory-total ratio
  has not been re-derived for six tracks, and no replay reward has been played.

## Round 16 feedback — v45 (2026-08-27)

Seven feedback items plus the whole replay-rewards plan, which is why this round
is large. The plan file is deleted; its reasoning is in DECISIONS.

**All games — the save bug**
- **Looking at a saved run destroyed it.** Start a run, back out, return to the
  Continue banner, back out again — gone. `saveNow` read "nothing started in
  this page" as "nothing worth keeping" and cleared the save on the way out.
  Fixed in all three games, with a regression test each that was verified to
  fail on the old code.

**Flak Battery**
- **There is no Damage branch.** Damage falls out of Calibre and Velocity
  (`roundDamage`), and the shop shows **DPS** — reload and barrels folded in.
  A maxed gun hits within 3% of what it did, which a test pins.
- **The lead marker reports one intercept per round speed.** With a mixed
  battery it was marching the fastest gun and lying to every other mount.
- **Optics, Barrels and Refit are one Refit section**; the All view is a 2×3
  grid again; the shop's own screen stays a single column.
- **The escort is four times denser** (24 → 104 motes) and five times cheaper to
  draw. Portraits stop at two barrels; the board art still draws all three.

**Choke Point — the replay rewards**
- **Sever**, a fourth class earned by holding a circuit on Medium: it marks a
  target, which blocks healing and makes everything else hit harder. The answer
  to Patch and to Phase, neither of which the other three classes address.
- **Chain**, an armory track earned on Hard: every Nth shot forks to a second
  target. Deterministic, not a proc — see DECISIONS for why that matters here.
- **Veterancy**, earned by holding one circuit on all three difficulties:
  towers level faster, ceiling untouched.
- **Circuits 4 and 5**, earned by the same sweep. Additive — the existing
  circuits keep their per-difficulty ladder untouched.
- Everything gated is **shown locked with its requirement on it**, on the
  palette and in the armory.

### Still open after this round

- Every number in the replay rewards is measured, not played: `MARK_BRITTLE`,
  `CHAIN_EVERY`, the two new tracks' prices, and whether Sever is worth a slot
  on a crowded board at all.
- The armory-total ratio (~11× an Easy run) has **not** been re-derived for six
  tracks. It was pinned deliberately as a ratio so this could not be fudged, and
  the honest answer is that two more tracks make it dearer and nobody has played
  it yet.
- Circuits 4 and 5 are the first routes whose difficulty comes from *shape*
  rather than only length. Route 5 entering from the top edge is the biggest
  untested guess in this round.
- DPS excludes heat on purpose. Whether players read it as "sustained" is a
  phone question.

## Round 15 feedback — v44 (2026-08-25)

Eleven items and three questions. Two of the questions turned into a page.

**Flak Battery**
- **The upgrade preview was quoting the wrong numbers.** The Stats block
  resolved the gun; the branch rows printed raw tier tables. They agree only on
  an unmarked standard cannon, which is why it took a Railgun to notice. One
  `statDisplay` now feeds both.
- **Research is a ladder**: nothing before wave 10, then a rung every ten waves
  (`RESEARCH_UNLOCK`) — standard cannon, Autocannon, Convergence, Railgun,
  branch depth, Mortar, Ion. Gated on the best wave ever reached, so a veteran
  keeps what they earned. Locked rungs are shown, dated, rather than hidden.
- **The shop header is one line**: title, Research, Next Wave. The scrap
  readout is gone (the HUD has it) and Research left the tab strip.
- **The upgrade screen is a column**, not a two-up grid — the reported "optics
  and barrel side by side and squished".
- **A briefing page** ([briefing.html](games/flak-battery/briefing.html)),
  linked from the pause menu: every gun and every power-up, with numbers read
  from the engine at load rather than typed in.
- **The swarm escort starts at wave 30** (was 50), with the density ramp
  following it to wave 60.

**Choke Point**
- **Circuit everywhere**, never route. The HUD was the only holdout.
- **The difficulty is in the HUD**, which is where it went after leaving the
  pause menu last round.

**Answered**
- *Starting swarm quantity and rate*: 6 motes at wave 30, climbing linearly to
  26 at wave 60 (about two more every three waves), then health from 2 upward,
  +1 every five waves. All on the briefing's own terms: `SWARM_MIN`,
  `SWARM_MAX`, `SWARM_HP_EVERY`.
- *Power-ups and gun differences*: that is the briefing page.

### Still open after this round

- ~~**Incentives to replay a circuit on Medium and Hard**~~ — **built in round
  16**: Sever on Medium, Chain on Hard, Veterancy and two new circuits on a
  clean sweep. The plan file is gone; the reasoning is in DECISIONS.
- The research ladder is a large balance change made without a run behind it:
  Ion at wave 70 is a long way out, and whether the rungs land in the right
  order is a phone question.
- The briefing's tactical prose is hand-written (the numbers are not). It can
  still go stale in a way the numbers cannot.

## Round 14 feedback — v43 (2026-08-23)

Ten items: one app-wide, one Flak Battery, eight Choke Point. Two of them were
bugs wearing a feature request's clothes — the crowd-mode flip and the
Breaker's early damage — and both are in DECISIONS.

**All games**
- **The app icon is Flak Battery now**, not Hull Breach: a cannon on a mount
  with its barrel up, under a row of cubes. `tools/make-icons.mjs` redraws the
  whole set; it is the flagship of the invasion cabinet, so it is the mark the
  app installs under.
- Buttons gained a `--btn-radius` hook in the theme (default 0, so nothing else
  changed) — Choke Point rounds its own.

**Flak Battery**
- **A swarm escort from wave 50** (`SWARM_*`, `stepSwarm`, `swarmPos`): small
  cubes flying figure-eights over the leading column, intercepting rounds. It
  thickens to wave 80, and only *then* do the motes start gaining health — see
  DECISIONS for why that order is the whole design. No scrap, no breach, and it
  goes with the column it escorts.

**Choke Point**
- **The Breaker throws a real round.** It was hitscan with an animation racing
  it, which is what "the target takes damage before the round arrives" was.
- **Tower prices climb as the board fills** (`buildCost`, ~5.9x at 24 towers).
  The refund stays half the list price, so moving beats selling and rebuilding.
- **Rush latches.** It stays down while it is hurrying the wave, can be let go
  early, and releases itself once everything queued is out.
- **Crowd mode fades** across two thresholds instead of flipping at one — the
  reported "cubes turn into plain squares mid-wave and back". This was the open
  question left at the end of round 13, and a phone answered it.
- **The circuit picker is two columns**: the board preview on the left, the
  three difficulties stacked down the right.
- **Difficulty left the pause menu.** It is the picker's question — a
  difficulty means nothing until you say which circuit.
- The gameplay strip fades while the armory or the picker covers the board.

### Still open after this round

- Every number in the swarm escort is measured, not played: `SWARM_MAX`,
  `SWARM_HP_EVERY`, and whether wave 50 is where it should start at all. Nobody
  has reached wave 50 on glass in a session yet.
- The crowding curve on tower prices is likewise untested by a run: 5.9x at a
  full board is a judgement, not a measurement.
- `SLUG_SPEED` is a desktop judgement about how a round *looks* crossing a gap.
  That is exactly the kind of thing the phone overrules.

## Round 13 feedback — v42 (2026-08-19)

Twelve items in, one question answered. Two turned out to be different problems
than reported, both recorded in DECISIONS.

**Flak Battery**
- Power-ups are drawn larger, and take `PICKUP_HITS` rounds to prise open in
  the air. Size and catch radius are now separate constants: drawing one bigger
  must not also make it easier to earn. Carrier HP was the obvious dial for
  "more hits" and is the wrong one — it is multiplied by `hpScale`, so 3hp is
  already 10 rounds at wave 8.
- A third, steeper hp term from wave 20 (`HP_PER_WAVE_LATER`). Everything
  before 20 is untouched, same as the wave-7 term.

**Choke Point**
- **Performance: it was towers, not waves.** The board with 24 towers and no
  enemies already cost 16.3ms. Tower rings are cached sprites now (71x), crowds
  of enemies draw flat past `CROWD_LIMIT`, `dim` is cached, and enemy positions
  resolve once per frame instead of once per tower. 55.25ms → 24.5ms measured
  in the harness with sprites off; a browser is faster again.
- Breaker throws a slug with a shockwave where it lands, rather than a thicker
  beam — the only shot whose damage plainly happens away from the muzzle.
- Armory raised again (~11x an Easy run, was 5.7x) and levelling slowed: a Node
  now maxes around wave 27-30 rather than in the first quarter of a run.
- Circuit picker gained route previews drawn from the engine's own waypoints,
  bigger ticks, and locked difficulties that read as locked.
- Bigger glyphs on the continuous/armory/fast-forward/+5 buttons.

**All games:** hover styles are gated behind `@media (hover: hover)`. A touch
screen leaves the last-tapped element in `:hover` forever, which is why buttons
stayed lit after being pressed.

**Answered:** there is no 75 anywhere in the code, and never has been — Easy is
50, Medium 100, Hard 150, read from one place (`DIFFICULTIES[d].winWave`) by
both the menu and the banner. If a 75 was on screen it was not this build; the
service worker serves cache-first, so a stale install is the likeliest
explanation.

### Still open after this round

- Every balance number this round is measured, not played: the wave-20 hp term,
  `PICKUP_HITS`, the armory curve and the XP curve.
- The tower-sprite path is **not covered by tests** — the harness cannot blit,
  so the tests exercise the live fallback. The 71x figure is a standalone
  measurement, not an in-game one.
- ~~`CROWD_LIMIT` is a threshold, so there is a visible moment where the board
  switches to flat enemies.~~ **Answered in round 14: it read as a glitch, and
  was reported as one.** Two thresholds and a crossfade now.

## Round 12 feedback — Choke Point (v41, 2026-08-19)

Nine items, all in. Several were one design wearing three hats: circuit
select, difficulty select and per-circuit difficulty gating are a single
picker, because a difficulty means nothing until you say which board it is for.

- **The win fires when the win wave is beaten**, not when the board happens to
  be clear. Every spawn and enemy carries the `wave` it belongs to, and
  `waveBeaten(w, n)` asks about that wave alone — waves overlap and the shell
  auto-starts, so a fully clear board may never happen, which is why "Circuit
  held" could go a whole run without appearing.
- **Every tenth wave is a surge**: the same wave arriving harder (`SURGE_COUNT`
  more of everything, tighter gaps, `SURGE_HP` tougher), not a different wave —
  so nothing a player has learned stops applying.
- **Difficulty is earned per circuit.** It was one win anywhere, so beating Easy
  on circuit 1 opened Hard's entry on boards never played.
- **A circuit picker**, shown once a second circuit exists: circuits down, the
  three difficulties across, locked cells disabled and held ones ticked.
  Choosing a cell starts that run.
- **A `+5` button** on the wave row, earned alongside Medium. Five calls to
  `startWave` — waves already overlap, so the engine needed nothing new.
- **The armory was 1.9x an Easy run's bounty**, so two runs bought everything
  and every later circuit started solved. Now ~5.7x, with a steeper per-level
  step (a track runs 171 → 6680 rather than 95 → 1900).
- **Coil was `#5fc9a4`** — a near neighbour of Node's blue *and the exact value
  the Patch enemy uses*, so the healer you most want to find looked like your
  own tower. It is electric lime now, and a test forbids any tower sharing a
  colour with another tower or an enemy.
- **Each class discharges differently**: Node a thin bolt with a white core,
  Breaker a heavy shaft with a shockwave ring, Coil a bowed arc with a chill
  ring. A hitscan zap gives no travel time to read, so the shape of the flash
  is the only chance to say which tower fired.

### Still open after this round

- **Every balance number here is measured, not played.** The surge multipliers,
  the armory curve and the `+5` gate are all first drafts.
- The armory ratio (5.7x an Easy run) counts *raw kill bounty* and ignores what
  is spent on towers, so the real time-to-fill is longer — possibly too long.
  That is the number to check first if the economy feels grindy.
- Choke Point still has the opening-complexity problem Flak Battery had, and
  round 11's ramp work has not been applied to it.

## Round 11 feedback — v34 to v38, and the art round that is still open (2026-08-19)

**Everything reported is in except the artwork**, which is mid-flight and drawn
outside the repo. Read the art section below before picking this up.

### Shipped

- **v34 — two cabinets.** Hull Breach and Feedline moved to `classics.html`;
  the gate chain lost its cross-cabinet link so each cabinet has its own
  ungated opener. **Flak Battery opens with three branches, not nine**
  (`BRANCH_UNLOCK`, gated on best wave ever reached so a veteran keeps the
  tree). Research tab waits until a run has ended.
- **v35 — three bugs, all older than the reports.** The LCG lost its low bits
  above 2^53, so a clock seed collapsed food placement onto 8 of 32 columns
  (`Math.imul` in all three engines); `resetGame` now takes a seed so a retry
  is not a replay; audio checked only for `'suspended'` and missed iOS
  Safari's non-standard `'interrupted'`; button press animation in the theme.
- **v36 — the command ship is killable again.** Head armour `1/(1+bodyLeft)`
  → `1/(1+bodyLeft^0.7)`. The emplacement card's green bar was live gun heat
  and now shows tiers bought.
- **v37 — convergence is research.** Battery-wide RP track; the focal point
  sits five rungs out and contracts inward to follow the command ship. Shop
  pass: Ammunition/Thermal groups, "Upgrade" panel title, price-only buttons at
  a fixed width, portrait and stats merged into one card, brighter aim line.
- **v38 — the cannon is artillery.** Cruciform outriggers on jack pads, breech
  behind the trunnion, recoil cradle, equilibrator, tapered tube, 60° elevation.

### The art round — ported in v39

**All five portraits are redesigned and in the shell.** The bench is no longer
ahead of the game; it is generated from it (`node tools/gun-bench.mjs`).

- **Mounts are per gun type** (`towed` / `deck` / `bunker` / `mound`), and so is
  the trunnion height. What a gun stands on is read before its barrel, so
  outriggers, a bolted deck plate, an armoured casemate and a low earthwork are
  four different weapons at a glance.
- **Cannon** — cruciform outriggers on jack pads, breech behind the trunnion,
  recoil cradle, equilibrator, tapered tube. Shipped in v38.
- **Railgun** — deck plate, turret drum, mount body, an *elevating* housing
  between barrel and counterweight, and an open rail truss in three-quarter
  view: coils along the top channel, near flank closed.
- **Autocannon** — bunker casemate with bolted plates and a ground skirt, a
  squat wide turret with ammunition boxes, and a four-barrel rotary cluster.
- **Ion cannon** — a thin rod inside three arms bent around it, on a low
  earthwork drawn in two halves: the near parapet paints *after* the gun, so it
  stands in the emplacement rather than on it. That is what the `foreground`
  hook in `drawCannonPortrait` exists for.
- **Mortar** — deliberately untouched. It kept the towed mount and its own
  steeper elevation, and it still reads as itself beside the other four.

### The workflow that came out of this round

**Art is drawn on the bench before it is applied to the repo.** The reason is
recorded in DECISIONS: the render harness cannot judge this art, and two
attempts to assert the cannon's barrel elevation both passed with the gun lying
flat. Do not write render assertions about how the art *looks*; pin what a
machine can judge (canvas geometry, not-blank) and review the rest by eye.

### Still open after this round

- **None of v34–v38 has been played on a phone.** The branch ramp, the
  head-armour ladder, the new convergence, and the whole shop layout are all
  hypotheses waiting on a device.
- Every portrait is unverified on glass. They were reviewed on the bench, which
  is a desktop browser at a size the shop card never uses — the cards render
  these at roughly a third of bench scale.
- **The board art now follows the portraits** (v40). The battery draws the same
  four mounts at ~40px — splayed legs, flat slab, sloped block, round hump —
  with the barrel carrying gun type in one or two strokes. `BOARD_MOUNT`
  mirrors the portrait taxonomy and must not drift from it, or a gun would be
  towed in the shop and dug in on the board.
- **Measured cost: 0.27 → 0.62 ms/frame** for six mounts, against a 16.7ms
  budget. Fine in isolation, but measured in node-canvas on a desktop; a phone
  at DPR 3 pushes several times the pixels through those fills. If it bites,
  the cheap simplification is to drop the per-type mounts and keep the barrels.
- **The cannon and mortar share the towed mount**, so only the barrel separates
  them — short and fat against long and thin. That reads at 2x and is marginal
  at 1x. Left as-is deliberately: they are both towed field pieces, and it only
  reads as a flaw if the board is required to identify guns, which is the
  shop's job.
- Ammunition boxes on the autocannon turret are partly hidden behind the rotor
  at rest; they clear at lower elevation. A play call.
- Choke Point's opening has the same shape of problem Flak Battery's had and
  has not been touched.

## v34 — two cabinets, and Flak Battery's opening (2026-08-19)

**Decided this session: Hull Breach and Feedline leave the main cabinet, but
are not deleted.** They are finished games and they are good; they are also
both classics and neither is a defense game, so they never fit alongside Flak
Battery and Choke Point. They move to a second cabinet of their own, which is
where the rebuilt Breakout / Snake / Missile Command / Invaders belong too.
See DECISIONS for the reasoning, including the argument that was rejected.

**The gate chain was the argument for keeping Feedline, and it does not hold.**
Feedline was the one ungated game — the front door — so dropping it makes Flak
Battery the opener. But FB walks a new player in cold either way: a run of
Feedline teaches nothing about heat, scrap or nine upgrade branches. Feedline
was never the on-ramp, it was just what came first. **The answer is to fix FB's
opening, not to keep a game as a buffer.**

### What is overwhelming about Flak Battery, specifically

Read off the code rather than guessed. Run 1 starts at **1 mount, 0 scrap**, so
the first shop is nine branch cards for one gun, plus a Research tab.

- **The three cheapest branches are the three most confusable.** Cooling (13),
  Breech (13) and Interlock (13) all modify the same heat gauge, in near
  identical language, and they undercut Damage (23) and Calibre (19) — the two
  that visibly do something. The cheapest, most tempting first purchase is the
  one whose effect is least visible, which teaches that the shop does nothing.
- **The Research tab is unconditional** (`flak-battery.html`, `renderTabs`). On
  run 1 there are 0 RP and no way to earn any — `awardResearch` pays at game
  over — so a second currency is on screen before the first one is understood.
- **Nine tracks at once, at minute two.** Nine is not too many; nine
  simultaneously, before a single mechanic has landed, is.
- **The first shop has no equivalent of "Drag to aim, hold to fire."** Neither
  rule the economy hangs on (tiers are per-run; a breach ends the run) is
  stated anywhere the player will read them.

### The four changes, in leverage order

1. **Gate branches by wave.** Open with three cards (Damage, Calibre, Cooling)
   and let the rest arrive as waves clear. Same shape as `tierCap`'s research
   gate, one level up. No depth is lost — by wave 8 the tree is the same tree,
   met one idea at a time.
2. **Group the thermal three as one card, in the UI only.** Not merged in the
   engine: `stats()` folds over `BRANCHES` and a test pins one-stat-per-branch.
   Nine competing decisions become seven, and heat reads as one system.
3. **Hide Research until it exists** — when RP is non-zero or something is
   owned. It then appears at the end of run 1 as a reward rather than as a
   fourth thing to parse.
4. **A one-line rule in the first shop only.** "Spend scrap. Tiers last this
   run; a breach ends it."

Items 1 and 2 are structural and expected to land; 3 and 4 are cheap and
near-riskless. **Whether it is still overwhelming is a phone question** — this
is a hypothesis about *what* overwhelms, and the next round tests it.

### What shipped

All four, plus one thing that fell out of them.

- `BRANCH_UNLOCK` opens damage/calibre/cooling at wave 1, breech+interlock at 3,
  velocity 5, optics 7, munitions 9, convergence 11. **Gated on `experience(w)`
  — best wave ever reached, banked in `research.best` by `awardResearch` — not
  on the current wave**, so a veteran restarting gets the whole tree in the
  first shop. `canAfford` and `buyUpgrade` both refuse a locked branch, so no
  shell bug can sell one.
- The thermal three render inside one `.branchGroup` card. **UI only** — the
  engine still has three branches and the one-stat-per-branch test still holds.
- The Research tab appears once `research.best > 1` (a run has ended), *or*
  anything is owned or banked. Checking the points balance alone was wrong: it
  hits zero every time it is spent, and a tab that vanished when you bought
  something with it would be worse than one that showed up early.
- `#shopRule` states the two rules in the first shop only, and the shop names
  what the next wave opens ("Breech and Interlock open at wave 3").
- **Fell out of it:** the emplacement card read `0/45 tiers` for a player whose
  ceiling was 15. It counts over open branches now.

**Test counts: 279 logic in Flak Battery** (up from 270 — nine cover the ramp),
581 across the repo. Engine tests about what a branch *does* now call a
`veteran(w)` helper, which is the honest fix: they were never about the ramp,
and several were silently relying on the opening shop being wide.

### Still open after this round

- **The whole thing is unplayed.** The ramp is a hypothesis about what
  overwhelms; whether meeting three branches then earning six feels like
  pacing or like being drip-fed is a phone question, and the first one to ask.
- The unlock waves (1/3/5/7/9/11) are a first draft. If runs routinely end at
  wave 4, convergence at 11 may as well not exist for a new player — worth
  checking against where runs actually end rather than reasoning about it.
- **The Refit block still lists four locked gun types on the first shop**, which
  is more first-run noise of exactly the kind this round removed. Deliberately
  left: it advertises progression rather than demanding a decision. Next
  candidate if the opening still reads as busy.
- The two cabinets have never been seen on a phone — in particular whether the
  crosslink between them is findable, or reads as a footer nobody taps.
- Nothing was done about Choke Point's opening, which has the same shape of
  problem (three tower types, four armory tracks, three difficulties).

## v33 — an outside UI review, checked against the code (2026-08-16)

A UI/UX review of the collection arrived from another Claude instance. It was
written **without access to the repo** (its fetches were blocked, which it says
twice), so most of its "highest-leverage" recommendations were already shipped:
hit-stop, particles, damage numbers, synthesized WebAudio, reduced-motion,
safe-area insets, a pause/settings panel, combo tiers. One recommendation —
"add 60-80ms hit-stop" — was the v32 *bug*, and following it literally would
have re-introduced the choppiness a round of device feedback was spent finding.

Five items survived checking against the code, and all five are in:

- **Effect toggles** ([shared/prefs.js](shared/prefs.js)) — shake multiplier
  (Full/Reduced/Off), damage numbers on/off, haptics on/off. Rendered by
  `makeMenu` for every game. Reduced-motion still wins; the preferences only
  narrow. See DECISIONS.
- **Haptics** — `buzz()` in the same module, gated on the preference and on the
  device having a motor at all. Wired to Flak Battery purchases, Choke Point
  builds, and Hull Breach's lost ball. Absent on iOS Safari by design.
- **Shake rotation** — Flak Battery's shake was pure translation.
- **Before→after stat preview** on Flak Battery's buy rows, read off
  `UPGRADES[b].tiers` so it cannot drift from what the purchase does.
- **Touch targets to 48px** — the menu button (was 40), menu/settings buttons
  (42), and the shop's buy buttons (42, and 38 in the compact row → 44).

**Rejected:** rarity-coded shop cards (reverts a v30 decision, and imports a
loot-game convention into nine parallel upgrade tracks) and hold-to-confirm
purchases (friction designed for real-money IAP, applied to a soft currency).

**A tooling bug fell out of it.** [tools/inline.mjs](tools/inline.mjs) turned
`import { set as setPref }` into `const { set as setPref } = …`, which is a
SyntaxError — the two spell renaming differently. Every shell using an aliased
import would have died in the render tests, which is exactly where it surfaced.

## Round 10 feedback — the choppiness was never a frame budget (v32, 2026-08-15)

Thirteen Flak Battery items. Two of them turned out to be worth more than the
fix; both are in [docs/DECISIONS.md](docs/DECISIONS.md).

**The choppiness was hit-stop.** The report carried its own diagnosis — "only
when squares are being destroyed in mass, just firing five guns doesn't slow it
down" — and that points away from rendering entirely: firing never sets
`hitStop`, killing does. Every kill froze the whole simulation for ~3 frames
while `draw` kept running, and each new kill re-armed it. Measured over a
25-second wave-20 fight: **19.2% of frames frozen**. Not a game dropping frames
— a game deliberately not simulating one in five. A 0.45s refractory takes it to
**4.8%**, with a command ship still overriding it. Last round's glow work was
correct and aimed at the wrong thing.

Three real costs sat beside it: `audio.hit()` built five Web Audio nodes *per
kill* (200 in one frame on a chain decapitation, now one per frame); a
decapitation threw ~780 debris particles; and `bits` had no cap. All fixed.

**Optics bought nothing.** Its only stat was how far the aim marker led — read
by the shell, by no simulation code at all. The one branch in nine with no
combat effect, priced like Calibre, and a tax on aiming comfort besides. Marker
lead is free to everyone now and the branch buys **effective range**: rounds
lose damage with distance and Optics pushes the onset out until, maxed, there is
none. Expressed as a fraction of the board, never pixels — portrait is twice as
deep as landscape and would otherwise have played twice as harsh.

**Also this round:** lives removed (one breach ends the run, shields are the
only save); RP made superlinear because the old linear payout meant four runs to
wave 5 paid the same as one to wave 20 — restarting was the *efficient* play,
exactly what end-of-run payment was meant to prevent; late-game hp steepened
(wave 30 +22%, wave 50 +38%) with waves 1-7 bit-identical; Calibre now buys
knockback, derived from shot radius so it stays a one-stat branch; a **sixth
emplacement**; Next Wave pinned in the tabs' sticky bar instead of below nine
branch cards; stats in two fixed columns; branch cards collapsed to dense rows;
buying an upgrade flashes the stat it moved; portrait art cropped to its ink
(190px → 150px of card height); and extra barrels drawn with the same extrusion,
collars and muzzle rings as the main one.

### Still open after this round

- **The phone verdict on the choppiness.** 19.2% → 4.8% of frames frozen is
  measured in this container, and the frozen share is layout- and
  hardware-independent arithmetic, so it should carry. Whether it *feels* fixed
  is a device question.
- Removing lives, steeper hp, and range falloff all landed in one build. Any one
  of them is a real difficulty increase and they have not been played together.
- Optics-as-range is the one mechanic this round that was chosen rather than
  asked for. If it does not read as worth buying, it is the thing to revisit.
- The sixth mount is deliberately lopsided (there is no symmetric six that keeps
  a gun on the centre line, and centre is what kills a close command ship). It
  measures right; whether it *looks* right is a play call.
- Knockback and the RP curve are both first drafts at new shapes.

## Round 9 feedback — four reports, four causes that were not the report (v31, 2026-08-13)

Every item this round turned out to be worth investigating rather than
implementing. All four of the interesting ones are written up in
[docs/DECISIONS.md](docs/DECISIONS.md); the short version:

**Feedline's checkpoints were implemented, tested and unreachable.** The report
was "didn't get implemented" — the code shipped in v30 and worked. The first
checkpoint was at 25% of the board: 70 meals, ~80 seconds of clean play, further
than almost any run gets. The ladder starts at **5%** now and spaces out over
nine rungs, so an ordinary run banks two or three, and the HUD shows progress to
the next one instead of the system only ever appearing on the death screen.

**Flak Battery stopped getting harder at wave 17.** `hpScale` hit its ceiling
there and `waveCount` capped at wave 7, so every wave past 17 was *identical*
while the player kept upgrading — which is exactly the "too easy by wave 30"
report. Health now keeps climbing on a gentler endless slope (wave 50: 10.5, was
6.5), and the **mix** escalates too: at wave 30 plain craft drop from 37 to 10 in
favour of hardened/shielded/armored. The mix matters more than the health — raw
hp asks for the damage stat you were already buying; a shielded column asks for
the right gun.

**The choppiness was the shot glow**, measured at 82 rounds on screen and ~650
arc fills a frame: **16.36 ms**. Batching every arc into one path per pass was
implemented and *rejected* — a single fill blends overlapping rounds once and
dimmed clustered fire (1772 pixels differing). Hoisting the `save`/`restore` and
composite change out of the loop gets the same pixels at **8.19 ms**, which is
where the whole win was.

**Pausing the Armory broke the Armory refreshing** — both were reports in this
same round, and the fix for one caused the other. Gating the frame loop on the
shop being closed froze `sync()`, which is what repaints affordability. `sync()`
lives outside the simulation gate now, and the regression test asserts *both*
properties together, because either alone passes on the broken build.

**Also this round:** Flak Battery's card art was drawn at 420x190 into a 260x110
bitmap and cropped to the top-left ~60% — the canvas keeps its coordinate space
and CSS sizes it down; per-gun tabs left the overview (which *is* the gun picker)
and pin above the detail view, which gained a resolved stat block; power-ups
default on; mortar rounds got a blast radius; shields cap at 3; convergence
focuses on the leading command ship's position as asked, and the proportional
stagger that respec needed took close TTK from 11.6s back to **3.5s**. Choke
Point: Breaker's cheap track is **range**, Armory prices and scaling raised, XP
scales with difficulty and Breaker levels slower, scrolling removed, and
**British spelling swept to American throughout** — including the storage key,
which migrates the old one forward so nobody loses purchases.

### Still open after this round

- The checkpoint ladder's nine rungs and their spacing are a play judgement. The
  first bank is now reachable, which was the point; whether banking at 5% feels
  like a reward or a participation trophy is a question for a session.
- Flak Battery's late-game climb is measured, not played. Wave 50 at 10.5 hp
  scale with a hardened mix is a guess at where "still getting harder" stops
  being "unwinnable".
- Mortar splash is new and its radius/damage are untuned by play.
- Choke Point's raised Armory prices move the whole economy; nothing has been
  played end to end at the new numbers.
- **Whether the shot-glow fix actually lands on a phone.** The 16.36 ms → 8.19 ms
  measurement is desktop-class hardware through node-canvas, spot-checked in
  desktop Chromium. The glow is fill-rate bound — many overlapping translucent
  arcs under `lighter` — and a phone at DPR 3 pushes several times the pixels, so
  that number is a direction, not a verdict. Five mounts at deep tiers is the case
  to re-check on the device the report came from.

## Round 8 feedback — the unreachable win, and a tree cut into nine (v30, 2026-08-08)

**The reported "no win scenario after level 50" was my own v29 regression**, and
it reproduced on the first try: Auto on, wave 61, past the win wave, never won.
Waves overlap (so the wave *number* runs ahead of the fighting) and v29 made
Auto refill the board the instant a wave stopped spawning — so the board never
emptied, and the win hung off the wave-**clear edge**. The win is a state check
now ("at the wave, and the board is clear"), Auto stops auto-starting at the win
wave so a run can always resolve, and `wavesCleared` is tracked apart from
`wave` because once waves overlap only one of those is honest.

**Difficulty ladder shifted up a rung** as asked: old Medium is the new Easy,
old Hard the new Medium, and Hard is new above both — and it cuts income as well
as raising health, because past a point more enemy health is waiting rather than
difficulty.

**Flak Battery's tree is nine single-stat branches** instead of four bundles, and
the split *divides* the old cost rather than adding to it (a first pass had
quietly inflated the tree 45%). **Gun types can now be marked** — permanent base-
stat upgrades, so research has somewhere to go once everything is unlocked, and
the starting cannon is markable even though it can never be learned. **Spread
belongs to the mount that shot it.** The shop opens on a new **emplacement
overview** rather than the last tab you left, and on **Research** after a loss.

**Feedline's win, calculated as asked:** 576 cells, 286 meals, ~4½ minutes of
flawless play. The length was never the problem — 226 of those meals happen at
the speed floor with a wire hundreds of cells long, and one mistake in minute
four cost all of it. Quarter-board **checkpoints** now bank progress, plus a
Quit button and a sensitivity slider that is no longer backwards.

**Convergence took two passes, and the second one is the real feature.** My
first attempt measured focusing as a downgrade and shipped it as a trade — but
the benchmark I used optimised for *total column damage*, and the actual problem
(reported next round) is the opposite case: a command ship in close was nearly
unkillable, because five mounts converging at a fixed 620px put their rounds
either side of something at 137px. A `MIN_FOCUS` floor of 500 I had added made
it worse still, clamping the focus to a distance wrong for everything.

Rebuilt: the focus engages **by range**, and the tiers buy how far out it
engages rather than how completely it converges — interpolating the degree gave
a non-monotonic curve where tier 2 was worse than tier 1. Measured, escort
thinned to 12: a close command ship goes **9.9s → 3.5s**, and **tier 1 costs
nothing at range** (long-column run unchanged at wave 20 / 0 breaches) because it
only engages right on top of the battery. Higher tiers reach further and do
trade sweep for reach. Both properties have tests.

### Still open after this round

- **Convergence's higher tiers are a trade and want a play opinion.** Tier 1 is
  free of cost; tiers 2-5 extend the engagement range and measurably thin the
  sweep on a long column. Whether that reads as a real choice or as a trap only
  play will say.
- The win waves (50/100/150) are still untested by play, and the difficulty
  rescale moved the ground under them.
- Feedline's checkpoints are at the quarters by guess. Whether three is the
  right number is a play question.
- Flak Battery's nine branches have not been played as an economy — the costs
  sum correctly to the old tree, which is not the same as being right.
- ~~Still no device play, on this round or the last two.~~ **Wrong** — corrected
  2026-08-14. Every round has been played, on a phone; see DECISIONS.

## Round 7 feedback — a campaign, and less to read (v29, 2026-08-07)

**Choke Point can be won and lost properly now.** It was endless, so the best
run ended exactly like the worst — and `resetGame` advanced the circuit on
every reset, which meant **losing promoted you to a harder board**. Both are
fixed together, because one is the gate the other needed:

- Each difficulty has a **win wave** (Easy 50, Medium 100, Hard 150). Clearing
  it takes the circuit and opens the next; the banner offers **Next circuit**
  *and* **Keep going**, and banks the unlock either way.
- **Circuits are earned**, one at a time, per difficulty. `resetGame` takes the
  route it is given and nothing else.
- **Easy is the only difficulty to start with.** One win opens Medium, one
  Medium win opens Hard. `DEFAULT_DIFFICULTY` moved to easy to match, which
  meant `START_COMPONENTS`/`START_INTEGRITY` had to stop hardcoding medium.
- Progress lives beside the armory in localStorage, with the rules
  (`routeUnlocked`/`difficultyUnlocked`/`recordWin`) as pure engine functions.

**Two real bugs behind the UI reports.** The turret pointing away from its
target was v28's own hold timer widening a window where a tower is deployed but
`t.aim` is null — and the draw path's fallback for that was "straight up". Aim
is shell state now, tracking the nearest enemy in reach and easing rather than
snapping. And Flak Battery's `#fxbar` had **no CSS at all**, so it sat in normal
flow inside `#stage`, pushed the heat gauge onto itself, and ran its entries
together — both halves of "timers overlap with the UI and each other" from one
missing selector.

**Also:** Auto now opens the next wave when the current one stops *spawning*,
not when the board empties (the lull it existed to remove); toggled buttons take
the hot accent with a border and a glow instead of a muted fill; the FF button
reads `1×` rather than a play triangle; the armory is a table with classes
across and tracks down, each cell a buy button carrying its price and five pips;
and carriers drop a power-up about one time in four instead of every time.

**Text cut back everywhere.** The rule used was *delete anything the interface
already says*: the cabinet's rules paragraphs (the `.how` line names the
control), the armory's pricing note (the table's tinting shows it), Choke
Point's enemy-roster paragraph (color and size carry it), Flak Battery's
"research a type on the Research tab" (there is a Research tab on screen). The
one-line lore per game stayed — it was a deliberate call in the naming pass.

### Still open after this round

- **The win waves are untested by play.** 50/100/150 are first drafts, and
  nobody has yet played Easy to wave 50 to find out whether that is twenty
  minutes or an hour. The armory growing between runs cuts both ways here.
- The campaign has three circuits × three difficulties = nine wins available,
  but the armory is shared across all of them, so a Hard run late in the
  campaign starts far stronger than a Hard run early. Whether that wants a
  counterweight is a question for after some play.
- `DROP_CHANCE` (0.26) is a first pass at "an event, not wallpaper".
- ~~Still no device play, on this round or the last.~~ **Wrong** — corrected
  2026-08-14. Every round has been played, on a phone; see DECISIONS.

## Round 6 feedback — research, relocation, and a gentler opener (v28, 2026-08-06)

All thirteen items are done. The reasoning behind them is in the 2026-08-06
entries of [docs/DECISIONS.md](docs/DECISIONS.md); the plan they came from was
retired on 2026-10-13 and survives in git (`git show b0f4f89:docs/v28-plan.md`).

**Three of the items were not what they looked like**, and that's the part worth
carrying forward:

- **"Show lives in the header" — they were already there**, labelled "Cells",
  fourth of six items and so on the wrapped second line on a narrow phone. The
  ask was legibility. Now labelled Lives, first in the row, drawn as pips (spent
  ones stay as dark slots), and flashed on a breach.
- **"Coil's cheap upgrade is splash" — the splash track was inert on a Coil.**
  Base splash was 0 and `stats` grows it multiplicatively, so it did nothing at
  any price. **Node had the same bug and worse**: splash is its *weak* track, so
  the armory charged a surcharge for an upgrade that did nothing. Both have a
  real base now, and a test asserts every track moves a stat on every class.
- **Optics' "longer intercept read" is `predict`**, the aim marker's lookahead —
  and the marker read **mount 1 only**, so since v27 made upgrades
  per-emplacement, Optics bought on mounts 2–5 changed nothing visible. It takes
  the best optics on the battery now. Two gun blurbs were also describing the v24
  design: ion resisted hardened hulls (it bypasses shield plating since v25) and
  the railgun is what actually beats a hardened hull.

**Flak Battery gained a research tree** — the largest item. A second currency
(RP) earned at the end of a run from the wave reached, buying gun types
permanently and the last two tiers of each branch. Scrap stays the run economy;
fitting a gun still costs scrap, so only the repetition went. Shaped exactly like
Choke Point's armory: engine holds it on the world, shell owns the storage.
**The counterweight is deliberately not built** — see the open item below.

**Choke Point**: XP cut tenfold (10×, not the 100× first asked — at 100× level 10
stops being reachable in a run at all); class costs went geometric, since an
armory that never resets must not fill up; towers can be **moved** for exactly
what a sell-and-rebuild would burn, keeping level and XP; the ready animation no
longer strobes; the center hub glows like the rest of the tower; and Purchase
Upgrades moved into the wave row as a glyph, which gives the board a row of
height back under `fillWidth`.

**Hull Breach**: levels 1–2 are single-hit plating and level 3 caps at two. That
also halved what an opener pays, and the shop opens on the first clear, so
`softClearBonus` pays back the difference — computed from the same functions that
build the field so it cannot drift.

**Barrels are per-emplacement**, reversing the 2026-08-02 battery-wide call —
whose stated reason (avoiding the repo's first per-gun-instance upgrade) v27
had already made obsolete. Adding an emplacement is now a dashed **`+` tab** in
the shop's tab strip rather than a card buried on another tab.

### Still open after this round

- **Flak Battery has no difficulty dial, and now has permanent progression.**
  Choke Point answered exactly this with `DIFFICULTIES`. Not built here on
  purpose: the current curve was explicitly praised, and how far research
  actually softens it is unmeasured. Play it first. `researchEarned`'s constants
  (`(wave-1) + floor(wave/5)*2`), `DEPTH_RP`, `GUN_RP` and `FREE_TIER` are all
  first drafts.
- ~~**Nothing in this round has had device play.**~~ **Wrong** — corrected
  2026-08-14; it was played on a phone like every other round. The open part was
  real, though, and the feedback answered it: `DRAG_ARM` at 8px and the
  tap-versus-drag split on a tower do feel different on glass.
- Choke Point's `CLASS_COST_STEP` (1.85) roughly doubles a full track's bill.
  Untuned against the new XP rate, and the two interact.
- Coil is a different class now — short-reach area support rather than long-reach
  single-target. Existing saves carry Coil range levels bought at the old
  discount; harmless, but they will read oddly.

## In progress / just decided

- Built Feedline under `games/feedline/` (originally `games/drift-net/`) — first grid/tick game, and the one that showed the engine/shell *seam* is legitimately per-game (Feedline's engine owns its tick clock; Hull Breach's takes no input at all). The pure-logic principle is what's shared, not the `step` signature.
- Built Hull Breach fresh under `games/hull-breach/` on the engine/shell split — second game in the layout, and confirmation the pattern works for something other than Flak Battery.
- Scrapped the old `arcade_games.html` (monolithic five-game cabinet). It was pulled from a larger personal site — depended on missing nav/theme chrome (`index.html`, `tracker.html`, `shared/theme.css`) and a live high-score backend (secret `SCRIPT_URL`/`API_TOKEN`) we don't have — and used the one-big-file structure we've decided against. See [docs/DECISIONS.md](docs/DECISIONS.md).
- **`shared/` extracted** — `theme.css`, `fit.js`, `fx.js`, with all three shells rewired and verified in a browser. Two things were deliberately left unshared (banner logic, engine `step()` signatures) — see shared/README.md.
- **The PWA layer is in** — `manifest.webmanifest`, `sw.js`, `shared/pwa.js`, and a generated icon set. Verified offline by stopping the server: pages load, fonts render, games play, and an uncached URL falls back to the cabinet.
- **The cabinet exists** — `index.html` ties the three games together, so this is an app rather than three loose pages. Plain links, no router, no framework.
- **Portrait layouts** added to Hull Breach and Feedline, so all three games are phone-shaped. Verified at a 375x812 viewport: Hull Breach uses 88% of viewport height, Feedline 83%, and a drag in Hull Breach's thumb band steers the paddle without covering the court.
- **Fonts are self-hosted** from `shared/fonts/`; nothing loads from the Google Fonts CDN any more, which was the last thing standing between the games and working offline.
- ~~**Flak Battery's missing `build.mjs` now exists**~~ — superseded. The standalone build and its generator were **retired in v26**: the artifact had to be regenerated after every change and a stale one meant the render test was checking old code, for no benefit since nothing distributed the file. All four render tests now inline the real shell in memory via `tools/inline.mjs`.
- Fixed a pre-existing Windows bug in `render-test.mjs` (it used `URL.pathname`, which yields `/C:/...` with percent-encoded spaces). The render test had evidently never run on this machine; it passes now.
- Long-term stretch goal: ship as a phone app. Plan is PWA first (installable, offline, cheap, no rewrite needed); native wrapping (e.g. Capacitor) only if app-store distribution becomes a real need later.

## Immediate next step

**The PWA is finished** (2026-07-27: `shared/`, self-hosted fonts, portrait layouts, the cabinet, manifest + service worker — all done, verified offline). Since then 22 feedback rounds (v28–v49) have gone into the games, and the store path below has not moved. Rewritten 2026-10-13 so the next step is written down rather than implied.

**The pre-release plan this waited on is finished (v61).** The owner decided on 2026-10-14 to hold off shipping until it was done. The Google Play path, for when that changes, in order:

1. **Digital Asset Links — blocked on a hosting choice.** A TWA verifies the site by fetching `https://<host>/.well-known/assetlinks.json` from the **root of the host**. This app lives at `tiberiousdoom.github.io/Arcade/`, and this repo cannot serve the host root. Either create a separate `tiberiousdoom.github.io` user-site repo that serves only that file, or move to a custom domain. Without it the app still runs, but with a browser address bar across the top.
2. **Bubblewrap** — `bubblewrap init --manifest <Pages URL>/manifest.webmanifest`, then build a signed `.aab`. The manifest already has the 512px and maskable icons it wants. **The signing keystore is the one thing that cannot be lost**; enrol in Play App Signing so Google holds the release key.
3. **Play Console** — $25 one-time. Expect to need a privacy-policy URL even for an app that collects nothing (a one-page `privacy.html` in this repo would do), a Data Safety form (everything "not collected"), a 512px icon, a 1024×500 feature graphic and phone screenshots (`tools/screenshot.mjs` can produce real frames).
4. **Testing track** — a new *personal* developer account has had to run a closed test with a minimum number of testers for two weeks before production access. Check the current terms when the account is made; it is the longest single wait on this path.

Do **not** try to unify the engine `step()` signatures — those differ per game on purpose (see DECISIONS.md).

## Owner decisions (collected 2026-10-13, answered 2026-10-14)

1. **Ship or polish** — hold off on shipping until the pre-release plan is done.
2. **Asset Links hosting** — undecided; not needed until shipping. A free `tiberiousdoom.github.io` repo holding one file is the cheap answer; a custom domain changes the app's origin, so installed copies and local saves would not carry over.
3. **Portrait-only** — delete landscape. **Shipped in v51.**
4. **Choke Point builds on press** — cancel on slide-off. **Shipped in v50.**
5. **The armory's size** — keep it, and fence it: the Choke Point test now fails if a full armory costs fewer than 8 or more than 30 Easy runs (measures ~24.4). Done 2026-10-14.
6. **Flak Battery difficulty selector** — leave it for now.
7. **Choke Point's opening** — unlock gradually: Node from the start, Breaker at best wave 3, Coil at best wave 8 (a wave before the enemy each answers), Range and Splash from the second run. **Shipped in v52.**
8. **Flak Battery's locked guns in Refit** — hide them. **Shipped in v50.**
9. **The next game** — all three, before release: **Airburst** (Missile Command), **Shield Wall** (Invaders), **Bulkhead** (the falling-block game), all in the classics cabinet, unlocking in a chain after Hull Breach. Saves, names, chain and Bulkhead's art all settled 2026-10-14; see the plan.
10. **Apple** — deferred.

## Store readiness (decided 2026-07-27: Google Play first, Apple deferred)

Neither store takes a PWA directly — both need a native binary. **Google Play is the real near-term target**: a TWA built with Bubblewrap, $25 one-time, far more permissive review, and no Mac required. ~~The Pages HTTPS domain satisfies the Digital Asset Links requirement, subpath included.~~ **Wrong** — corrected 2026-10-13: Asset Links are read from the root of the host, which a project site at `/Arcade/` cannot serve. See step 1 under Immediate next step.

**Apple is deferred, not cancelled** — $99/yr plus a Mac plus stricter review isn't worth scheduling against yet. The Guideline 4.2 work below already landed and isn't wasted: scores, audio, and depth make the Play listing better too. Treat the 4.2 checklist as done-and-banked rather than as the thing currently driving priorities.

Original 4.2 (minimum functionality) checklist — three simple arcade games with no scores, audio, or progression is the profile Apple rejects; Play would have accepted it from the start:

- [x] Score persistence — `shared/scores.js`, personal bests in localStorage, shown in each game's HUD, on the game-over banner ("New best"), and on the cabinet cards. No backend, no identifier, no privacy surface.
- [x] Audio — `shared/audio.js`, all effects synthesized with WebAudio (no sound files, stays offline). Mute toggle per game, remembered. Wired into all three.
- [x] More depth — added Choke Point, a grid tower-defense (a genuinely different genre: placement + economy, not reflex). Hull Breach powerups / further games remain options but the 4.2 bar is now much better answered.
- [x] Real-device testing — done once, on a phone via GitHub Pages. Findings acted on (see below); worth repeating after every batch of feel changes.

**Guard this:** no tracking, no ads, no accounts, no network calls. That keeps Apple's privacy label "Data Not Collected" and Play's Data Safety form near-empty, which is where most submission pain lives. Adding an analytics or ads SDK imports that whole compliance surface.

## Hosting

Deployed to GitHub Pages at **https://tiberiousdoom.github.io/Arcade/** — from the `main` branch, root directory. Pushing to `main` redeploys; there is no build step.

Pages serves project sites from a **subpath** (`/Arcade/`, not a domain root), which is why every path in the app is relative — `start_url`/`scope` of `./`, relative precache entries, and a worker URL resolved from `import.meta.url`. This was verified by serving a copy under `/Arcade/` locally and confirming the worker registers at the right scope and the app still runs with the server stopped. **An absolute path anywhere would break the deployment**, so keep them relative.

`.nojekyll` is present so Pages serves files verbatim instead of running them through Jekyll.

## Device feedback, round one (acted on)

From a real phone, via the Pages deploy:

- Rotating kept the *portrait* board and shrank it to 19% of screen width — layout was picked once at load and never re-picked. **Fixed**, and rotation now hands the game over to the other board while keeping your progress.
- Hull Breach's portrait thumb rest sat too shallow → deepened (190 → 250).
- In landscape a thumb covered the paddle, with dead space either side → the side gutters are now live control surface (drag there to steer; tap the board to jump the paddle).
- Flak Battery's portrait board was nearly square (880x800) and wasted a third of the screen → now 600x1150 with ten rows.
- Trim buttons ate scarce screen for little gain → removed.
- Feedline's swipe threshold swallowed deliberate flicks (24px → 10px).
- Flak Battery's aim needed ~500px of drag to cross its arc, more than a phone is wide → gain roughly doubled, now ~245px.
- Instructions overflowed the banner and were written for mouse and keyboard → moved behind a `?` button per game, rewritten for tap and swipe.

## Device feedback, round two (acted on)

- Instructions were still too detailed → cut to three short lines plus two notes per game.
- Flak Battery's map appeared to reverse on rotate → its portrait board had ten rows against landscape's seven, and the path serpentines, so the same path fraction landed in a row running the opposite way. Row counts now match (7 both ways); the extra portrait height goes into row spacing.
- Feedline did not feel like it kept your place → the grids are now exact **transposes** (32x18 / 18x32), so rotation transposes every cell and is lossless. Turning the phone turns the board.
- All three games now **pause on rotate** with a "Turned / Resume" banner rather than dropping you back in mid-flight.
- Gutter drag and the new aim gain were both confirmed good on device — left alone.

## Device feedback, round three (acted on 2026-07-27)

- **Landscape is gone — portrait only.** It "didn't look or feel quite right" on a real phone. Done as a **reversible flip**, not a deletion: each shell has `const PORTRAIT_ONLY = true` beside `pickLayout()`, and `LAYOUT`, `relayout`, the rotation handover and all their tests are intact but inert. `manifest.webmanifest` is now `"orientation": "portrait"`. **Caveat worth knowing: the manifest only locks orientation once installed as a PWA** — a plain browser tab cannot be orientation-locked, so a sideways phone on the Pages URL just gets a letterboxed portrait board. Play it for a while; if portrait-only sticks, *then* delete the machinery (see DECISIONS.md).
- **Choke Point's grid went 15x10 → 12x8** (`CELL` 52 → 64). The reported "squares too small" is not a `CELL` problem — `makeFit` scales the canvas to the stage, so `CELL` is only backing-buffer resolution and on-screen cell size is `screen width / COLS`. Fewer columns is the only lever. On a 375px-wide phone cells went ~36px → ~45px. The route was redrawn to fit and the transpose invariant still holds.
- **Choke Point palette buttons enlarged** (min-height 54 → 72px, larger type), popup buttons too. Showing/hiding Start Wave now re-fits the board — the strip's height is reserved by `makeFit`, and it was changing without a re-fit.
- **Towers no longer freeze their barrel between shots.** `step` acquired a target only at the instant a shot was allowed, so `tower.aim` went stale for the whole cooldown and the shell (which correctly refuses to draw at a dead enemy) drew nothing. Targets are now acquired every frame; firing is still gated on cooldown.
- **The upgrade popup stays open on upgrade**, re-rendering tier and cost in place; only an outside tap (or a sell) closes it. Its Upgrade button now also tracks affordability live as kills come in.
- **Flak Battery aim is now corrected per input device**, since the report was opposite on the two: unclearable on a phone, trivial with a mouse. Touch gets `AIM_ASSIST_R` (9px of extra hit radius — forgiveness where the input is imprecise); mouse gets `TRAVERSE_MAX` (5.6 rad/s, so the turret swings rather than teleports to the cursor, ~0.46s for the full arc). The drag gain curve was left alone. **These two constants are the dials for the next playtest.**

## Hull Breach powerups (added 2026-07-27)

The first depth work rather than feel work, and the item `w.balls` was built as an array for. Four capsule drops, each reusing something already in the engine:

- **`multi`** — splits every live ball into three, fanning ±0.42 rad off its heading, capped at `MAX_BALLS` (6) so stacked splits taper instead of filling the board.
- **`wide`** — paddle ×`WIDE_MULT` (1.6) for `EFFECT_SECONDS` (12). Re-clamps on pickup, so grabbing one while hard against a wall pushes the bar back inside it.
- **`slow`** — ball speed ×`SLOW_MULT` (0.72) for 12s. Rescales live balls and the next launch, direction untouched.
- **`life`** — a spare ball, instant.

**Which brick drops what is pure arithmetic on `(level, row, col)`** (`dropFor`), because this engine has no randomness anywhere — so a level's drop map is identical every run and in every test, and is therefore learnable. Same reasoning as `brickPresent`. About one brick in seven drops; the weighting lives in a table's repeats rather than a branch, with `life` one entry in eight.

Timed effects are cleared on life loss, `nextLevel` and `resetGame`, and **survive a relayout** (they were earned) while in-flight capsules do not (their position means nothing on a new board). 16 new engine tests. The shell draws capsules as colored pills with a one-letter glyph, tints the paddle while `wide` is up, and shows remaining time as slim bars just inside the floor line — bottom-left, because the audio and help buttons own the top corners.

Verified in a browser: all four catch correctly through the real `step()`, and the draw path was exercised with every kind on screen plus the empty case.

**Not tuned on a device.** The dials are `EFFECT_SECONDS`, `WIDE_MULT`, `SLOW_MULT`, `MAX_BALLS`, and the one-in-seven drop rate in `dropFor`.

## Flak Battery difficulty rework (2026-07-27)

Device feedback confirmed the aim rework was right, and asked for more difficulty. Three real gaps were found in the code, not just tuning:

- **Segment hp never scaled with the wave at all.** `KIND` hp were fixed constants; only length and speed moved. Added `hpScale(wave)` (+14%/wave, capped ×4), mirroring Choke Point's. Volatile splash and split-grown heads scale with it too, or they'd quietly stop mattering.
- **Wave 1 was already a full variety pack.** `kindForIndex` took no wave, so its modular rules fired from wave 1 — armored, volatile, shielded, regen, carrier *and* a splitter, all at once. That's why it read as a wall. Now `KIND_UNLOCK` introduces kinds one at a time: std 1, carrier 2, armored 3, volatile 4, shielded 5, regen 7, splitter 9. **Wave 1 is deliberately easier than before**; the curve gets harder from wave 3 on.
- **Length flatlined at wave 9.** `waveCount` was +3/wave capped at 40; now +4 capped at 56, which still spans well under half the path.

Measured curve: wave 1 is 18 segments / 65 total hp, wave 10 is 54 / ~640, wave 25 is 56 / ~1024. A fully maxed battery with perfect aim clears wave 46 without a breach, so the cap is not a wall — there's a test pinning that it reaches wave 20 untouched.

**The head.** Killing the head now destroys the whole chain and scores every remaining segment — but the head is *armored by its body*: incoming damage is multiplied by `headDamageFactor(bodyLeft)` = `1/(1+bodyLeft)`. This matters because the head sits at index 0, the **leading** segment: closest to the battery and first to breach. An unprotected instant-kill head would have been the easiest shot on the board and would have made recoil, mid-chain cutting, splitters and flanking all pointless — a large difficulty *decrease*. With the penalty it's a risk/reward call: clear the body, or spend a burst on an early decapitation. Made visible by a ring around the head that thins as the body clears, plus a white flash when a shot is absorbed.

**GUI polish** in the same pass: the `.meta` HUD now gives the value weight and the label none (shared, so all four games benefit) at a 4px header cost; shop tap targets went from ~28px to 42px (`.buy`) and 26px to 34px (`.chip`); and "can't afford" is now visually distinct from "maxed" and states the shortfall ("40 · need 15 more") instead of leaving you to subtract.

**Build version:** `shared/version.js` holds one app-wide `BUILD`, shown in every help panel and the cabinet footer. This exists because cache-first serving means a phone can silently keep an old build — now it's answerable in two taps. `shared/version.test.js` fails if it drifts from `sw.js`'s `CACHE_VERSION`.

## Choke Point depth (2026-07-27)

Three of the five ideas from the depth discussion, chosen as the ones that add decisions rather than content.

- **Three circuits, not one.** `ROUTES` holds three routes; a run picks one from its seed, and `resetGame` advances to the next so **Play again is a different board**. Per run, not per wave — swapping the path mid-run would strand towers. Each route is validated by test: axis-aligned legs (`pathCells` walks a cell at a time and relies on it), inside both grids, transposing cell-for-cell, identical length landscape vs portrait, and leaving 60+ buildable cells. `relayout` now carries `routeIndex`, which it previously would have silently reset to route 0 — that regression is tested. The HUD names the circuit (A/B/C), because otherwise a changed board on replay reads as a glitch.
- **Enemies have abilities, not just bigger numbers.** Previously they differed only in hp/speed/bounty, so more of whichever tower was strongest was always right. Four traits — `armor` (flat reduction, punishes Node's many weak shots), `splashResist` (punishes Breaker's area damage), `slowImmune` (Coil can't set it up), `heals` (target priority starts to matter) — and four new types carrying them: Swarm (many/tiny, what splash is *for*), Shell (plated), Phase (insulated + unslowable), Patch (repairs neighbors). `ENEMY_UNLOCK` introduces one per threshold: swarm 4, shell 7, phase 9, patch 11.
- **Coil is now a setup piece.** Anything slowed takes `SLOW_BRITTLE` (×1.4) extra damage from everything. The ordering is deliberate and tested: the bonus reads the slow *already* on the target, so a Coil's own shot gets nothing and it functions as support rather than a weak gun.

Curve after the change: wave 1 is 8 enemies / 160 hp, wave 7 is 42 / ~1400, wave 14 is 77 / ~4580.

Readability had to keep up, since "my towers aren't working" must read as *wrong tool* rather than *bug*: each trait gets a silhouette cue (heavy ring, dashed shell, chevron, cross), a patch draws its heal radius, and a mend flashes green. One collision was caught only by screenshot — the old slow tint repainted enemies in almost exactly Shell's blue, so `slow` is now a translucent frost *over* the type color rather than a replacement.

**Not done, deliberately:** projectiles (worth more once the above is played — travel time makes leading targets and placement angles matter, multiplying these changes rather than standing alone) and the between-waves choice. Difficulty numbers are still untuned by play.

## Art direction: vector/CRT, piloted on Feedline (2026-07-30)

Decided against sprites and for an emissive vector look built in Canvas 2D — see `docs/crt-demo.html` (live at `/Arcade/docs/crt-demo.html`) for the four techniques compared, and DECISIONS.md for why.

`shared/glow.js` holds the primitives: `glowStroke` (multi-pass emissive stroke — everything else builds on it), `glowDot`, `inkDot`, `extrude`/`extrudeDisc`/`extrudeRect`, `fadeFrame`, `scanlines`. All reduced-motion aware.

**Feedline is the pilot.** Its wire is now one continuous glowing polyline rather than per-cell shapes — truer to the name, and four stroke passes for the whole body instead of eight per cell, which on a long wire is the difference between a handful of draws a frame and several hundred.

`tools/screenshot.mjs` renders a real frame to a PNG through the render harness. Art cannot be judged from a headless browser at all — rAF is throttled until the page stops compositing, so screenshots come back blank.

**Choke Point is done too** (taken out of order, at request). It gets the glow and the extrusion but **no phosphor trails** — a TD needs precise, unsmeared positions, and trails would fight the trait cues. Enemy bodies stay fully solid with halos outside them; the trait cues stay hard-edged and unglowed.

**Remaining:** Flak Battery and Hull Breach. Neither game is yet seen on a real device.

## The setting (decided 2026-07-30)

The four games are one story, and were renamed to match it. **You play the invasion first, then defend against it twice, then answer it.**

| # | game | you are | was |
|---|---|---|---|
| 1 | **Feedline** | the invader — a connected body that grows by taking worlds | Live Wire |
| 2 | **Flak Battery** | planetary anti-air as the fleet descends | Serpent Battery |
| 3 | **Choke Point** | ground defense once they have landed | Circuit Breaker |
| 4 | **Hull Breach** | the counter-attack against their hull | Angle Iron |

The fiction was chosen to fit mechanics that already existed rather than the other way round: Feedline already grows and wins by covering the board, Flak Battery already faces a descending chain, Choke Point already funnels a column toward a core you defend, and Hull Breach was already a sphere against rectangular plates. Two existing mechanics gained a meaning for free — killing Flak Battery's head ending the formation is now a command ship, and Choke Point's Patch is a repair drone.

**The invaders are never named.** Colder, and it avoids the collection sounding like it wants to be a franchise.

**Story is told in one line per game** — on the cabinet card and at the top of the help panel, via `makeHelp({ lore })`. No cutscenes; a player can ignore all of it. The cabinet also orders the cards by the story rather than by build date, and marks each "1 / 4".

**Game IDs and directories were renamed too**, at the owner's request, knowingly discarding all personal bests and saved runs — there is one player and he didn't mind. If that ever changes, note that `shared/scores.js` and `shared/resume.js` both key off the game id, and the cabinet derives that id from a CSS class, so a future rename needs a real migration with a fallback read of the old key.

**The visual half landed in v20**, once the v17 trait cues were confirmed readable on device. Invaders are cubes, defenders are spheres, absolutely — Feedline is a chain of cubes on a tether, Flak Battery a column of square craft, Choke Point square ground units against round emplacements. Hull Breach needed no change: its ball was already a sphere, and its bricks stay rectangular *plates* because they are hull armor rather than craft.

**The art direction is complete across all four games** as of v22. Flak Battery is a column of lit cube craft with glowing spherical ordnance; Hull Breach is lit hull plating with a trailing interceptor. Neither takes phosphor trails — both boards are mostly static, and static content accumulates under a fade; Hull Breach trails only the ball instead, tracked in the shell.

## Device feedback, round four — v22 checklist (acted on 2026-07-31)

46/47 checklist items passed; the free-text notes drove a full pass across all four games plus `shared/`. See [docs/DECISIONS.md](docs/DECISIONS.md) for the reasoning behind the notable calls.

- **A pause button now exists app-wide.** `shared/pause.js`, mounted next to the "?" help button in all four shells, gates each shell's `E.step(...)` call. First player-triggered pause the app has ever had.
- **The header-climb bug is fixed.** `shared/fit.js` only re-fit on `resize`/`orientationchange`/`visualViewport resize` — missing `visualViewport`'s `scroll` event, which is what iOS Safari's collapsing address bar actually fires. Now listened for too.
- **Choke Point rework:** bounties cut ~35%, per-type upgrade specialization (Node → fire rate, Breaker → range, Coil → splash), Patch's heal unlock pulled from wave 11 to 8 with a bigger radius/rate, a range ring now shows on an already-built tower's popup (not just placement preview), drag-and-drop placement alongside tap-to-build, and a new "Rush Wave" button that pulls the active wave's remaining spawns in immediately.
- **Flak Battery:** fixed the wave-15+ chop — `stepShots` was doing an O(shots × segments) scan with an uncached path lookup per pair every frame; segment positions are now cached per chain per frame (invalidated on any mid-frame splice). Also: chain length ramps steeper (cap reached by wave 7, not 11), scrap trimmed ~25-30% and mount costs raised (all 5 emplacements no longer affordable by wave 7), HP text bumped to 11px with an outline, the head's ring replaced with four corner brackets (less "target reticle"), and "DECAPITATED" reworded to "COMMAND SHIP DOWN" to match the command-ship framing.
- **Hull Breach:** brick damage now reads in discrete brightness bands instead of a continuous alpha fade, capsule glyphs bumped to 16px with a stroke outline, `MAX_BALLS` cut from 6 to 4 (six independent balls was chaos, not fun), and level 1 — previously the one layout with *no gaps* (a solid wall) — swapped for the checkerboard pattern so the opener isn't the hardest shape in the rotation.
- **Feedline's lore line** dropped its "you" framing per note: now "Every world it touched became a part of it, and it does not stop."
- **Landscape support was already fully removed** in a prior session (`PORTRAIT_ONLY = true` in all four shells, manifest already `"orientation": "portrait"`) — nothing left to do there beyond the still-open question of deleting the now-dead `LAYOUT` (landscape) objects, which stays deliberately deferred (see DECISIONS.md 2026-07-27).

**Deliberately not built that pass, and now done (v24, 2026-08-01):**

- **Hull Breach: salvage currency + a ball/paddle shop.** `brickSalvage(maxhp)` earns a new `w.salvage` per brick, separate from score — same split Flak Battery uses. Three branches (`paddle`/`steer`/`catch`, 3 tiers each, `UPGRADES`/`upgradeCost`/`canAfford`/`buyUpgrade`/`stats(w)`, identical shape to Flak Battery's tree) widen the paddle, widen the steering cone (`PADDLE_MAX_ANGLE` multiplier), and widen the capsule catch radius — deliberately nothing touches ball speed, which stays `levelSpeed`'s sole authority. A `#shop` panel (copied from Flak Battery's) opens on every level clear instead of the old plain "Level Cleared" banner. **Caveat:** `paddle.w` is a cached field, recomputed only at level/effect transitions (same as the existing `wide` effect) — buying in the shop takes visible effect once `nextLevel` runs right after, not instantaneously.
- **Hull Breach: level-select.** New `shared/levels.js` (`maxLevel`/`recordLevel`, same guarded-localStorage shape as `shared/scores.js`) tracks the highest level ever reached, no fixed cap — the grid just grows, matching `brickPresent`'s actually-infinite generation. A new `#levelSelect` overlay (card-grid CSS borrowed from `index.html`) lists every level 1..max; tapping one calls `clearRun` first (so a stale resumable save can't linger) then jumps straight in. Entry point is a "Levels" button on the banner.
- **Flak Battery: ion cannon vs. a hardened hull.** A 4th `GUN_TYPES.ion` entry, and a new `KIND.hardened` carrying `ionResist: 0.12` — a flat damage multiplier for anything but the ion cannon, checked in `damageSeg` against a new `shot.gun` field (`fireGun` now stamps every shot with which mount fired it). Deliberately **heavily resistant, not immune** (12% damage still gets through), and deliberately independent of `shielded`'s frontal-arc deflection (`isDeflected`) — `hardened` has no `shield` flag, so flanking does nothing for it; only the gun matters, not the angle. Visual cue is an all-around lattice ward (vs. `shielded`'s one-sided plate), and ion shots get their own cyan tint instead of the shared overdrive color every other gun's shots use.

All three followed an existing pattern rather than inventing new architecture (Flak Battery's upgrade-tree shape, `scores.js`'s guarded-localStorage shape, `shielded`'s KIND-flag-plus-damageSeg-branch shape). 34 new engine tests; full suite is now 385 (352 engine/shared + 33 render/resume). Manually verified in-browser: level-select grid grows and jumps correctly, and the real shipped engine (not just the standalone test copy) confirms a standard-cannon hit on a hardened craft is resisted while an ion-cannon hit isn't.

## Round 3 feedback — economy, art, UI consolidation, rename (v25, 2026-08-02)

- **One settings menu, everywhere.** `shared/pause.js`, `shared/help.js`, and `shared/audio.js`'s `mountAudioToggle` — three separate always-visible corner buttons overlapping the board — are gone, replaced by one `shared/menu.js` (`makeMenu`). Opening it pauses the run (same `{paused, pause(), resume(), toggle()}` contract as the old `pause.js`), and the panel holds mute, controls reference, and (Hull Breach only, via `onLevels`) a Levels entry. `pause.js`/`help.js` are deleted; `audio.js` keeps `makeAudio()`, just not the button.
- **Header safe-area was only half-fixed.** `shared/theme.css`'s `body` padding covered bottom/left/right insets but never `top` — added `env(safe-area-inset-top)` at the base rule and both media-query overrides.
- **Choke Point:** Breaker now has its own steeper upgrade-cost curve (separate `upgradeBase`/`upgradeStep` per tower type) so it stops crowding out Node once charge piles up; bounties cut again; `rushWave` is now a gradual fast-forward (compresses remaining gaps, doesn't dump the wave at once); `startWave` now works **mid-wave**, overlapping wave N+1 onto wave N rather than refusing — a real behavior change, the old "cannot start mid-wave" test was rewritten to assert the new overlap instead. Enemy art now uses the same dark-body/lit-rim/offset-back treatment as the towers (`extrudeRect`), dropping the per-trait glyphs (armor border, splash-resist dash, slow-immune chevron, heals cross) — color and size carry the distinction now. Tower tier pips shifted down-left to clear the body. Road art: dropped the dashed centerline, widened and brightened the edge glow, darkened the channel further.
- **Flak Battery:** scrap and upgrade/mount costs cut further; base hp and the wave-length ramp both steepened (a zero-upgrade run was reaching wave 10+ unaided); `recoilGain`'s blowback softened (~40% less at the worst case). **Ion cannon reworked**: it now bypasses `shielded`'s frontal-arc deflection (hits from any angle) instead of resisting `hardened`'s damage; `hardened` is a plain tough kind again, and the railgun gets a damage bonus against it instead. New **multi-barrel** upgrade (`buyBarrel`/`barrelCost`, battery-wide, up to 3) — each mount fires that many rounds per volley off one shared heat pool. Fixed a real bug: shot color used to be read live off the battery's current overdrive tier every frame, so a shot fired while cool would flip red mid-flight the instant the streak climbed — color (and gun-type) is now baked onto the shot at fire time. Segments, the road, and the gun/barrel art all scaled up (draw-size only; collision radii untouched).
- **Drift Net → Feedline.** Full rename (directory, file names, game id, manifest/cabinet/docs), following the existing 2-prior-renames precedent — discards the old personal-best under `drift-net`, same as before. Gained a settings section in its menu: a swipe-sensitivity slider and a swipe/virtual-d-pad input-mode choice, both stored in localStorage; keyboard keeps working regardless of mode.
- **Hull Breach:** fixed the level-select stacking bug (`#levelSelect` now `z-index:8`, so the opening banner can never paint over it) and wired it into the new menu (`onLevels`) so it's reachable mid-run, not just from the opening banner.

**Noted for next time, not acted on:** the Flak Battery standalone build (`flak-battery-standalone.html`, `build.mjs`) was an early single-file test artifact — per the owner, it no longer needs to be maintained and can be retired (delete the file, `build.mjs`, its precache-exclusion note in `sw.js`, and repoint `render-test.mjs`/`resume-test.mjs` at `flak-battery.html` directly, matching the other three games' render-test pattern).

## Round 5 feedback — two economies rebuilt (v27, 2026-08-05)

The largest round so far, and mostly not tuning: **Flak Battery's shop and Choke Point's upgrade system were both replaced**, not adjusted.

**Choke Point — towers level themselves, money buys the class.** The manual three-tier upgrade is gone. Towers carry `xp`/`level` (1–10) and level from damage that actually lands, capped at the target's remaining health plus a small kill bonus — otherwise a Breaker parked over the spawn levels on overkill. What scrap buys is a per-class **armory** (damage / fire rate / range / splash), and it **persists across runs** in localStorage. Each class buys its speciality cheap and its opposite dear (Node rate/splash, Breaker splash/rate, Coil range/damage), which is what stops the three converging on the same build.

Since the armory only grows, **difficulty** (easy/medium/hard) is the counterweight, scaling enemy health and the opening purse in opposite directions, and it rides along with the score so a Hard wave 14 is not filed against an Easy one. `charge` became **components**; the save reads both names so a v26 run in progress resumes with its money.

Two stated requirements are pinned by tests rather than left to drift: a **level-10 Breaker reaches exactly three cells**, and one with the range track maxed reaches exactly **four**.

**The side gutters are gone, and v26's fix never worked.** Measured at 375×812, the board cleared the stage width by *three pixels* — on a desktop browser, where `env(safe-area-inset-*)` reads as 0. A real phone spends 44–59px on the notch and ~34px on the home indicator, and every one of those came off the board's **width**: 63px of gutter per side, measured. `fit.js` gained a `fillWidth` mode (spend the full width, let the page scroll if the furniture no longer fits) plus a compact palette below 560px. Gutter is now 2px at every inset level tested, and the board on a notched 375px phone went 296px → 357px wide. Grid, `CELL` and routes all untouched.

**Rush Wave is back.** v26 deleted it assuming fast-forward covered it. It does not: fast-forward speeds up *time*, so towers fire proportionally faster and the wave is merely shorter; rush speeds up the *enemy* alone. One is a convenience, the other a gamble taken for the bounty.

**Flak Battery — upgrades per emplacement.** `stats(w)` became `stats(w, gun)` and every caller must now say which mount it means. One tab per emplacement in the shop, each with its own four branches, its own retrofit row, and a **large drawing of the gun actually fitted there** — five of them, one per type. Prices deliberately unchanged: a new mount arrives bare, so a fifth gun competes against deepening the four you have.

**The mortar lobs.** `arc: true` had been set on every mortar round since the gun shipped and was read by *nothing*, so the blurb described behavior that did not exist. Rounds now carry a travelled distance and cannot hit anything inside `MORTAR_ARM`.

**Extra barrels fire parallel**, laterally offset rather than angularly fanned, with smaller and weaker flanking rounds. Both the portrait and the mount art read the offsets from the engine so the picture cannot drift from the geometry.

**A breach opens the shop**, retrying the same wave rather than throwing it straight back — you had just earned scrap and no way to spend it. Blowback is about a third of what it was.

**The wave-7 cliff** was `waveCount` hitting its 78-craft ceiling at exactly wave 7. Multi-column waves were tried and rejected (see DECISIONS); the climb comes from `hpScale`, 26% steeper at wave 14 and still rising where v26 flatlined.

**Touch aiming splits on the breach line**: relative drag below it, point-at-your-finger above it, still through `slewAim` so the turret swings rather than teleporting.

**Sound works again.** `menu.js` resumed audio on a `{ once: true }` listener, so the first time iOS suspended the context — a call, a lock, backgrounding the PWA — nothing was left to wake it and the session stayed silent. And `fire()` was the quietest entry in the library by half.

**Hull Breach** gained an expensive single-step **Pierce** branch: the ball carries through a brick it destroys, but still bounces off one that survives.

### Still open after this round

- ~~The armory has had no device play yet.~~ **Wrong** — corrected 2026-08-14; it was played on a phone. The costs (`CLASS_BASE_COST`, `SPEC_DISCOUNT`/`WEAK_PENALTY`) and the XP curve (`xpForNext`) were first drafts, and later rounds did ask for exactly the pass this predicted.
- Flak Battery's per-emplacement economy is untuned on purpose — the five-fold bill *is* the balance, but nobody has yet played a run deep enough to say whether a wide-and-shallow battery is genuinely competitive with a narrow-and-deep one.
- `fillWidth` is Choke Point only. If another game ever wants it, the `body.scrolls` pairing is the part to remember.

## Round 4 feedback — art, difficulty, gating, UI placement (v26, 2026-08-04)

Everything in the two queued lists below was acted on. Notable outcomes:

- **The Flak Battery standalone is retired.** `flak-battery-standalone.html` and `build.mjs` are gone; its render test now boots the real shell in memory via `tools/inline.mjs`, like the other three. It even gained a boot test it never had.
- **Menu button moved into the header**, absolutely positioned rather than as a flex child — as a third child it wrapped onto its own row and added ~50px of header height on every game. `header` gets `position:relative` + `padding-right` to reserve its column.
- **The real "header too high" cause was a flexbox trap**, not padding: `body` was `align-items:center`, and a centerd flex item taller than its container overflows *both* ways, so `overflow:hidden` clipped the top off-screen. Now `flex-start`.
- **`fit.js` stopped guessing.** `GAP_AND_PADDING = 34` didn't track the ≤560px media query or safe-area insets; it now measures body padding, every shell child that isn't the board, and the flex gaps. Choke Point's `extra` was removed as a consequence — its controls strip is a shell child and was being counted twice.
- **Choke Point's "dead space either side" needed no route redraw.** The board was height-constrained because three stacked full-width wave buttons ate 225px (28% of the screen). Putting Start / FF / Auto in one row cut that to 165px and the board now fills the full stage width (gutter 0; canvas 357×535, up from 318×478). The 12×8 grid and all three routes are untouched.
- **Rush Wave became two controls**, per your correction: a **1×/2×/4× fast-forward** (the shell calls `step` N times per frame — a 4× `dt` would overshoot the sub-step sizes the collision and spawn code assume) and an **Auto** toggle that starts the next wave when one clears. `rushWave`/`RUSH_COMPRESSION` are deleted.
- **Health is brightness now, in both games.** Flak Battery's hp numbers and Choke Point's hp bars are gone; a damaged thing dims instead, via a new shared `dim()` in `glow.js` (needed because `cube`/`extrudeRect` take colors but no intensity argument the way `glowStroke` does).
- **The "more 3D" cue was the joining edges.** Choke Point's enemies moved to `cube()`; Flak Battery's oblong craft kept their hand-rolled path but gained the same corner-linking strokes. Both also had their body fill lifted off near-black — the same lesson already recorded for Choke Point's towers, which read as hollow rings until the body was lifted.
- **Flak Battery's spacing had to grow with the craft.** At `long = r*2.8` against spacing 30 the plates were wider than the gap and a chain fused into one continuous fence. `SEGMENT_SPACING` is now 42 with square craft at `r*2.7`. That spacing is also what caps chain length: 78 craft × 42 ≈ 3276px of a 4374px portrait path (~75%), so further difficulty should come from `hpScale`, which has no geometric ceiling.
- **Power-up drops are off by default**, behind `createWorld({ drops })` and a settings-menu toggle. Excluded from snapshots for the same reason `assistR` is — it describes the player's setting, not the run.
- **New Choke Point `tank`**: halts on a timer to deploy Swarm mid-path, and spills half a batch again where it dies. Needed `spawnEnemy` to take a `dist` (it always started at 0).
- **First-play-through gating** via new `shared/unlocks.js` — cabinet-only by your call, so deep links and PWA shortcuts still work and the manifest is untouched.

## The queued lists these came from (2026-08-03 / 2026-08-04)

**Choke Point:**
- Start Wave and Rush Wave side by side (currently stacked full-width) — and Rush Wave should be a continuous fast-forward (e.g. hold-to-compress) rather than a per-tap compression.
- Some tower-palette buttons can be selected even when not actually available (e.g. unaffordable) — check the selection logic, not just the `disabled` styling.
- Make the game board bigger.
- Make the enemy squares look more 3D.
- Drop the hp bar above each enemy; dim the square as its health falls instead.
- New **tank** enemy: periodically stops and deploys Swarm, and deploys half the usual amount again when destroyed.
- After wave 5 the difficulty should ramp sooner.

**Flak Battery:**
- Enlarge the squares and the path (again — v25 scaled them up once).
- Scale the shop cards back down.
- Remove the "FOCUS" floater on a convergence kill.
- Reduce the size of the bigger projectiles.
- Turn power-up drops **off** — an experiment to see how the game plays without them, so keep it a flag rather than a deletion.
- Make the squares look more 3D.
- Drop the hp number on tough segments; dim the square as its health falls instead (same cue as Choke Point above).
- The command ship should read as a command ship, not as a head.
- Longer chains, and more health per square.

**Feedline:**
- Slow the opening speed down — too hard at the start.

**All games:**
- Move the menu button into the header (it currently floats as a corner button over the canvas).
- Header sits too high — revisit after the safe-area-inset-top fix from v25; may need a second look at spacing/positioning rather than just the inset.
- **Gate the games on a first play-through**: Flak Battery unlocks after losing once in Feedline; Choke Point after reaching wave 10 in Flak Battery; Hull Breach after wave 10 in Choke Point. First play-through only — once unlocked, they stay unlocked.

## Open decisions (not yet settled)

- ~~Flak Battery's aim rework is untested on a device~~ — **settled 2026-07-29.** Confirmed good on a real phone. `AIM_ASSIST_R` (9) and `TRAVERSE_MAX` (5.6) stand; treat them as tuned unless something later disagrees.
- ~~**Choke Point difficulty was not tuned**~~ — **superseded 2026-10-13.** It has since been tuned in nearly every round (difficulties, surges, win waves, crowding prices). Original note: `wavePlan`/`hpScale`/`START_CHARGE` are untouched. But the smaller grid shortened the path (41 → 31 cells of travel) and cut the number of build sites, which raises difficulty on its own. Play it before turning any economy dial, or the two changes will be impossible to tell apart.
- Whether portrait-only becomes a real deletion, or the flag stays. Don't delete until it's had device time.
- ~~Choke Point has still never been checked on a real device.~~ **Wrong** — corrected 2026-10-13; it has been played on a phone every round (see DECISIONS 2026-08-14).
- ~~Hull Breach has no powerups~~ — **done 2026-07-27** (see below). Laser is deliberately still out.
- ~~Choke Point towers are **hitscan** (instant zap). Projectiles (travelling shots) were deferred~~ — **partly done.** Breaker fires a homing round (`SLUG_SPEED`, round 14); Node and Coil stay hitscan on purpose, since a bolt of light arriving late reads as broken.
- ~~No render smoke test for Hull Breach, Feedline, or Choke Point~~ — **done 2026-07-29.** All four games now have one, sharing `tools/inline.mjs` (recursive module inlining) and `tools/render-harness.mjs` (jsdom + node-canvas boot). 19 render tests. Building this immediately found a live bug: the standalone build had been throwing at boot since v9, because the old hand-written inliner deleted `help.js`'s new nested import of `version.js`.
- ~~"Continue where you left off"~~ — **done 2026-07-29** for Choke Point, Flak Battery and Hull Breach. `shared/resume.js` (storage, build-stamping, defensive reads) plus engine-side `snapshot()`/`hydrate()` in each. **Feedline is deliberately excluded**: it is one-life score-attack, where resuming a run is contrary to the genre.
  - Saves are guarded on a shell-level `started` flag, **not** `world.running` — the states most worth saving (shop open, level cleared) are exactly the ones where the game is paused, and checking `running` there deleted the save instead of writing it.
  - Flak Battery: `assistR` is deliberately not stored (it describes the *device*, not the run, so a phone save must not carry touch aim-assist onto a desktop), in-flight shots and particles are dropped, and `reserveSegIds` pushes the id counter past restored ids — `battery.lastHitAt` is keyed by segment id, so a reused id would hand a new segment a stranger's convergence timing.
  - Hull Breach: bricks are stored as damage per cell and the paddle as a fraction of board width, so a save restores correctly onto the other board shape.
  - Saves are written when a wave ends and when the page is hidden — `visibilitychange` is the event that actually fires when a phone backgrounds an app; `beforeunload` is unreliable there.
  - A snapshot is stamped with `BUILD` and refused if it doesn't match. A snapshot is a picture of engine internals, so a later build can easily have changed what they mean; restoring across that boundary gives a subtly corrupt run, which is worse than losing the save.
  - `tower.aim` is deliberately *not* stored — it holds a live enemy object and JSON can't carry identity. Safe to drop only because `step` re-acquires every frame (see the barrel fix).

## How to update this file

At the end of a session: update "What's playable," move finished items out of "In progress," update "Immediate next step," and log any real decision in [docs/DECISIONS.md](docs/DECISIONS.md) — a one-line mention here is enough, put the actual reasoning there.
