# Device test checklist — build v80

For a real phone, via **https://tiberiousdoom.github.io/Arcade/**. These are the
questions a desk cannot answer — thumb reach, legibility at real size, frame
rate, and whether the balance numbers are any good. Every item here was
reviewed only at a desk, through node-canvas or a desktop browser.

Rewritten 2026-10-13 for v49, updated for v80. The v22 checklist it replaces had sat for 27
builds; the items it asked about have since been answered in feedback rounds,
superseded by later builds, or carried forward below. When a section is
settled, record the outcome in STATUS.md and delete the section.

---

## 0. First: confirm you're on v80

The service worker serves cache-first, so a phone keeps running an old build
until the new worker takes over, and every observation below would then be
about the wrong code.

- [ ] Open any game's menu and check the bottom line reads **Arcade v80**.
- [ ] If it doesn't: fully close the app, reopen, and reload once more. The
      first load installs the new worker, the second reads from it.

---

## 0a00000. Choke Point's shots (v79)

- [ ] Do shots come out of the barrels on every tower, and can you see Node swap between its two?
- [ ] Can you read a Wide field Coil's level at a glance (v80)?

## 0a0000. The guns (v78)

- [ ] Flak Battery: does the ball look like part of each gun now, in the shop and on the board?
- [ ] Is an overheated gun still easy to spot?

## 0a000. The red dots (v77)

- [ ] Flak Battery: do the last dots turning red give you time to react, and do you notice them?

## 0a00. Piercing (v72)

- [ ] Flak Battery: do you see rounds pass through to the craft behind?
- [ ] Is the Railgun worth its slow reload now?
- [ ] Do the first few waves feel the same as before?

---

## 0a0. Kits (v71)

- [ ] Choke Point: do you notice the gold badge at level 5, and is the popup easy to use mid-wave?
- [ ] Do the two kits of a tower feel different enough to be a real choice?
- [ ] Any kit you would never take, or always take?
- [ ] Flak Battery: is 120 scrap the right price, and is wave 8 the right time?
- [ ] Can you tell which kit a gun has by looking at it?
- [ ] Choke Point past wave 12: harder, easier or about the same as before?

---

## 0a1. The interface makeover (v69)

- [ ] Do the buttons feel like buttons, and is it clear when Auto, Rush and speed are on?
- [ ] Is the small text readable, indoors and in daylight?
- [ ] Choke Point: can you tell the four towers apart by picture?
- [ ] Does the start panel hide anything you want to see?
- [ ] Is anything cut off near the notch or the bottom bar?

---

## 0a2. Choke Point — later enemies and calling early (v68)

- [ ] **Brick (14)**: can you see the bricks going?
- [ ] **Jam (19)**: is it clear which towers are jammed, and why?
- [ ] **Dash (24)**: fair, or does it always get through?
- [ ] **Siege (35, Medium and Hard)**: enough time to kill it?
- [ ] **Early bonus**: do you notice the number on the Wave button, and is it worth the risk?

---

## 0a. The field guide (v67)

- [ ] Open it from the pause menu **mid-run**, read a page, go back: is Continue offered?
- [ ] Does it open in airplane mode, pictures included?
- [ ] Are the pictures sharp enough, and is the text comfortable to read?
- [ ] Is anything in the "how to fight it" advice wrong, from your own play?

---

## 0b. The v59 visual pass

- [ ] Airburst, Shield Wall, Hull Breach: does the scenery ever hide a warhead, bomb or ball?
- [ ] Airburst: do the cities read as cities worth defending?
- [ ] Cabinets: are locked cards readable?

---

## 0c. Flak Battery — the v65 special waves

- [ ] **Wave 10, armoured wedge**: a fair test on a first long run, or a wall?
- [ ] **Wave 20, fast raid**: is there time to react?
- [ ] **Wave 40, blackout**: can you see enough, indoors and in daylight?
- [ ] **Scout report**: do you read it, and does it ever change what you buy?
- [ ] **Starting at 10 or later**: is the scrap enough to build something that survives?
- [ ] **Waves 3-7**: easier, but still tense?

---

## 1. Flak Battery — the v66 new look

- [ ] **Smoothness**: six guns with extra barrels, wave 50 or later. Any stutter?
- [ ] **Dawn (waves 20-29)**: are red rounds and the breach line clear against the red sky?
- [ ] **The searchlight**: as easy to aim with as the dashed line was?
- [ ] **Craft**: can you tell the special kinds apart at a glance? Is a damaged one obvious?
- [ ] **Heat under each gun**: do you notice one about to lock?
- [ ] **Six guns with three barrels**: crowded, or fine?
- [ ] **Extra barrels in the shop**: does each read as its own small weapon with its own ammunition?

---

## 2. Flak Battery — the deep game

Nobody has reported from these waves on glass.

- [ ] **The swarm escort** starts at wave 30 and is at full density at 60
      (`SWARM_WAVE`, `SWARM_MAX`, `SWARM_HP_EVERY`). Is 30 the right start?
- [ ] **The research ladder**, a new gun at 10, 20, 30 and 40 since v70. Do
      they arrive often enough, and does each feel worth its points?
- [ ] **The shop's DPS figure** leaves heat out on purpose. Does it read as
      "sustained", or as a promise the gun doesn't keep?
- [ ] **Frame rate with five or six mounts at deep tiers** — the shot glow is
      fill-rate bound and DPR 3 pushes several times the pixels a desk does.

## 3. Choke Point — the replay rewards and the late board

- [ ] **The Chain and Veterancy tracks**, and `MARK_BRITTLE`/`CHAIN_EVERY` —
      all measured, none played.
- [ ] **Circuits 4 and 5** get their difficulty from *shape*, not just length.
      Circuit 5 entering from the side is the biggest untested guess.
- [ ] **The circuit picker** comes to about 690px against ~640px on a short
      phone, so it scrolls inside its panel with Back pinned. Usable?
- [ ] **Breaker's round** (`SLUG_SPEED`) — does it look heavy, or slow?
- [ ] **Tower prices climb** with every tower standing (~5.9x at 24). Felt as a
      decision, or as a wall?
- [ ] **Build on release (v50)**: tap a cell and a tower appears when you let
      go. Press a cell, slide off, let go — nothing should be built. Does the
      wait for the release ever feel laggy?
- [ ] **The armory** now costs ~24 Easy runs of kill income to fill (~15 for the
      four tracks anyone can buy). Does progress feel steady or grindy?

## 3a. Airburst — still open after round 20

Round 20 settled the crosshair, firing on release, slide-off cancel, the split
warning, the wave-5 curve, the ammunition display and legibility (outcomes in
STATUS). Still to judge:

- [ ] **Sound (v55, re-voiced).** In v54 only a city being hit was audible.
      Now: launch, burst, catch, split and an empty battery should all come
      through a phone speaker. Do they, and is the burst too frequent to be
      pleasant?
- [ ] **Past wave 5.** Roughly where does it start to get hard?
- [ ] **Frame rate** on a late wave with many trails and bursts.

## 3c. Shield Wall — first play (v57: stick and fire button)

Opens at Airburst wave 5 held (direct link works regardless). Everything here
was judged at a desk and on the art bench only.

- [ ] **The stick (bottom left).** Is the gun's top speed right — enough to
      dodge, slow enough to line up a shot? Is the dead zone in the middle the
      right size, and does pushing part way for a slower move feel useful?
- [ ] **The fire button (bottom right).** Reachable without looking? Does
      holding it to keep firing feel right, or would you rather tap per shot?
- [ ] **Both thumbs at once.** Any dropped presses when moving and firing
      together? Is the stick on the left right for you, or should the sides swap?
- [ ] **The bunkers.** Do they now last a wave, worn mostly by their fire
      rather than yours?
- [ ] **Bombs.** Can you see them coming in time to dodge at real size? Are the
      aimed ones (straight down the column you're under) fair or cheap?
- [ ] **Wave 5** — the gate to Bulkhead. A fair reach, as Airburst's was?
- [ ] **The last-invader sprint.** Does the final one or two get fast enough
      to be exciting without being unhittable?
- [ ] **Sound**: the march beat, your shot, kills, the saucer. All audible on
      the speaker? Is the march beat tiresome — and with one invader left, is
      it a beat rather than a buzz (capped in v57)?
- [ ] **The saucer's points** show where it was hit. Readable, and gone when
      numbers are switched off in the menu?
- [ ] **Frame rate** on a full wave-1 board with bombs falling.
- [ ] **Resume**: background it mid-wave, reopen, Continue — same invaders,
      same bunker damage?

## 3d. Bulkhead — first play (v61, updated for v64)

Opens at Shield Wall wave 5 held (the direct link works regardless).

- [ ] **Flicks (changed in v62).** Does a flick down now drop every time? Does
      a small pull down ever drop when you only meant to lower?
- [ ] **Quick taps (changed in v62).** Tap fast, on the board and beside it, in
      any game: the page should never zoom.
- [ ] **Speed.** Fine at depth 2. Where does it get away from you?
- [ ] **The sea.** Did you notice the gauge? When a flooded row came up, was it
      clear why? Does it push you to weld, or just annoy?
- [ ] **The plates.** Is each one shape, and are falling and placed plain at a glance?
- [ ] **Sound**: sliding, turning, landing, welding, flooding. All audible, and is
      the slide tick tiresome?

---

## 3b. Choke Point — the opening ramp (v52)

Best judged as a new player: clear the site data for the Pages URL first
(this also clears your armory and wins), or ask someone who has never played.

- [ ] A first run offers **Node only**; Breaker and Coil are on the palette,
      dimmed, saying "Reach wave 3" / "Reach wave 8".
- [ ] At **wave 3** Breaker opens mid-run with "Breaker unlocked" at the top of
      the board. Is the notice noticeable without being in the way?
- [ ] Does Breaker arriving a wave before Swarm feel like being handed the
      answer in time, or like too little time to learn it?
- [ ] On the **second run**, Range and Splash are in the armory.
- [ ] On your own phone without clearing anything: nothing you had is locked.

## 3c. Choke Point: the new look (v64)

- [ ] A late wave with many towers: still smooth? Does the phone get warm?
- [ ] Can you tell the four towers apart at a glance? And the eight vehicles?
- [ ] Does a badly damaged vehicle still say what it is?
- [ ] Circuit 1's bridge: is it clear who goes under and who goes over?
- [ ] On each of the five circuits, is it plain where you may build?

## 4. Choke Point: the new pacing (v63)

- [ ] Easy is now won at wave 30, Medium 45, Hard 60. About how long does a win
      take you, and did you use the 2x and 4x buttons?
- [ ] After wave 20, does it feel dangerous, unfair, or still too easy?
- [ ] Circuits 3 to 5 start with 60 more components. Is the opening still a wall?
- [ ] The wave button pictures the three most dangerous enemies coming, or "New:" and a
      name. Can you tell which they are? Does anything spill off it once +5 is there?
- [ ] Sever costs less, reaches further and marks a wider area. Do you buy it?

## 5. The whole app

- [ ] **Portrait only (v51).** Nothing should look or play differently from
      v50 in any game. Turn the phone sideways in a browser tab: the board
      stays upright and letterboxed, and no "Turned" banner appears.
- [ ] **The two cabinets.** Is the crosslink between them findable, or does it
      read as a footer nobody taps?
- [ ] **Slide-off cancels** (v47): press a button, drag off, let go — nothing
      should happen, in every game.

---

## Notes to bring back

Free text is more useful than ticks here.

- Which single change most improved a game?
- Which felt worse than before?
- Anything that looked like a bug (it may be an unexplained mechanic).
- Any moment you didn't know what to do next.
- Anything that stuttered, and roughly when.
