/* Draw-path smoke test: boots the real shell against a real canvas and pushes
   every visual state through it. The engine suite proves the *rules*; this
   proves the game can be looked at.

   Boots `flak-battery.html` directly via the shared harness, which inlines the
   import graph in memory — the same way the other three games' render tests
   work. This used to boot a checked-in `flak-battery-standalone.html`, an early
   single-file distribution experiment that has since been retired; a generated
   artifact that had to be regenerated after every change was a standing trap
   (a stale one meant this test was silently checking old code).

   Needs `npm install --no-save jsdom canvas`.
   Run: node --test games/flak-battery/render-test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { bootAndStart, bootGame, wait } from '../../tools/render-harness.mjs';

// fileURLToPath, not .pathname — on Windows the latter yields a leading slash
// and percent-encoded spaces, which fs rejects.
const SHELL = fileURLToPath(new URL('./flak-battery.html', import.meta.url));

/** Open the research screen through the header verb it now lives on. */
function openResearch(doc, w) {
  const btn = doc.getElementById('shopResearch');
  assert.notEqual(btn.style.display, 'none', 'the Research verb is offered');
  if (!/battery/i.test(btn.textContent)) btn.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
}

/** Open mount `i`'s detail view. The shop opens on the emplacement overview,
 *  whose cards are the gun picker — the per-gun tabs only exist once you are
 *  already looking at a gun. */
function openMount(doc, w, i) {
  const card = doc.querySelectorAll('.empCard')[i];
  if (card) { card.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); return; }
  // already in a detail view: tab 0 is "All", so mount i is tab i+1
  doc.querySelectorAll('#shopTabs .tab')[i + 1]
    ?.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
}

test('the shell boots without throwing', async () => {
  const g = await bootAndStart(SHELL);
  assert.deepEqual(g.errors, [], 'boot threw');
  assert.ok(g.world, 'the world exists, so the module ran to completion');
});

test('every segment type renders on a real canvas without throwing', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E } = g;
  // late enough that every kind is unlocked. Was hardcoded to 6, which after
  // KIND_UNLOCK landed exactly on the >= 6 threshold by luck — one more unlock
  // moving and it would have started failing for no real reason.
  world.wave = Math.max(...Object.values(E.KIND_UNLOCK));
  E.spawnWave(world);
  world.chains[0].s = 1400;
  const kinds = new Set(world.chains[0].segs.map(s => s.kind));
  g.frame(1000);
  const expected = Object.keys(E.KIND_UNLOCK).length + 1;   // + the head
  assert.equal(kinds.size, expected, `expected every segment type, got ${[...kinds]}`);
  assert.deepEqual(g.errors, [], 'render threw');
});

test('the swarm escort draws, at both densities and with damage on it', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E } = g;

  // a late wave, so the escort is at full density and its motes have health
  world.wave = E.SWARM_FULL + E.SWARM_HP_EVERY * 6;
  E.spawnWave(world);
  world.chains[0].s = 500;
  E.stepSwarm(world, 1 / 60);
  assert.equal(world.swarm.length, E.SWARM_MAX, 'a full escort is on the board');
  assert.ok(world.swarm.some(m => !m.off), 'and some of it has reached the board');
  // half of it damaged and one just hit, so the brightness ramp and the hit
  // flash both draw
  world.swarm.forEach((m, i) => { if (i % 2) m.hp = 1; });
  world.swarm[0].flash = 0.1;
  g.frame(1000);
  assert.deepEqual(g.errors, [], 'drawing a full escort threw');

  // and the thin opening escort, which is a different count and 1hp motes
  world.wave = E.SWARM_WAVE;
  E.spawnWave(world);
  world.chains[0].s = 500;
  E.stepSwarm(world, 1 / 60);
  g.frame(1050);
  assert.deepEqual(g.errors, [], 'drawing the opening escort threw');
});

test('the full battery with gun types renders without throwing', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E } = g;
  world.scrap = 1e6;
  world.battery.guns.push(E.makeGun(world.L.W * 0.32));
  world.battery.guns.push(E.makeGun(world.L.W * 0.68));
  world.gunUnlocks.rail = true;
  world.gunUnlocks.ion = true;
  E.setGunType(world, 1, 'rail');
  E.setGunType(world, 2, 'ion');
  world.battery.guns[0].heat = 0.7;
  E.spawnPickup(world, 440, 380, 'spread');
  world.shake = 0.5;
  g.frame(1000);
  assert.deepEqual(g.errors, [], 'render threw with guns, pickup, shake');
});

test('every barrel count draws, including the flanking pair', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E } = g;
  let t = 1000;
  for (let n = 1; n <= E.MAX_BARRELS; n++) {
    // per-emplacement since v28 — setting a world-level count would silently
    // draw nothing different
    world.battery.guns[0].barrels = n;
    world.battery.guns[0].locked = n === E.MAX_BARRELS ? 0.5 : 0;   // locked art too
    g.frame(t += 20);
  }
  assert.deepEqual(g.errors, [], 'drawing multi-barrel mounts threw');
});

/* The five cannon portraits are the largest piece of new art in the shop and
   the least likely to be looked at during a normal test run — a broken one
   would sit there for a version. Each is driven at least once here, at every
   barrel count, and the canvas is checked to have actually been marked. */
test('every cannon portrait draws something', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  // gun types cost research points now, not scrap
  world.research.points = 1e6;
  for (const type of E.GUN_KEYS) if (type !== 'standard') E.researchGun(world, type);
  // a mount per type, so every tab exists at once
  while (world.battery.guns.length < E.GUN_KEYS.length && E.buyMount(world));
  E.GUN_KEYS.forEach((type, i) => {
    if (world.battery.guns[i]) E.setGunType(world, i, type, true);
  });

  // the frame loop is what opens the shop when the engine asks for it
  world.shopOpen = true;
  g.frame(1000);
  assert.ok(doc.getElementById('shop').classList.contains('on'), 'the shop opened');

  const lit = (canvas) => {
    const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let n = 0;
    for (let p = 3; p < d.length; p += 4) if (d[p] > 8) n++;
    return n;
  };

  /* The overview's cards carry the same portraits. Their canvases must be the
     drawing's own 420x190 — they were 260x110, which drew the art at full size
     into a smaller bitmap and showed only the top-left corner of each gun. */
  const cards = doc.querySelectorAll('.empCard canvas');
  assert.equal(cards.length, world.battery.guns.length, 'a card per emplacement');
  for (const [i, cv] of [...cards].entries()) {
    /* The canvas must be the drawing's own coordinate space. It was 260x110,
       which drew 420x190 art at full size into a smaller bitmap and showed the
       top-left corner of each gun. Since v36 the barrel is raised to ~70°, so
       the canvas is taller than the 190 carriage box: the muzzle of the longest
       gun reaches far above the trunnion and a short canvas would cut it off —
       which is the same class of bug as the original crop. */
    assert.equal(cv.width, 420, `card ${i} canvas is the portrait's own width`);
    assert.ok(cv.height > 300, `card ${i} canvas has headroom for a raised barrel`);
    assert.ok(lit(cv) > 400, `card ${i} portrait is blank (${lit(cv)} px)`);

    /* No assertion here about the barrel's *angle*, deliberately. Two attempts
       at one both passed with the gun lying flat: nearly every pixel of this
       canvas carries some alpha (dark body fills and wide glow falloff), so an
       "is there ink up here" test says yes wherever you point it, and the
       luminance that would separate them is exactly what this harness renders
       unreliably. The elevation is a *look*, and looks are checked on a device.
       What is pinned here is the part a machine can honestly judge: the canvas
       has the headroom a raised barrel needs, and the art is not blank. */
  }

  for (let barrels = 1; barrels <= E.MAX_BARRELS; barrels++) {
    for (const g2 of world.battery.guns) g2.barrels = barrels;
    for (let i = 0; i < world.battery.guns.length; i++) {
      // in a detail view the strip is: All, one per mount, +, Research
      openMount(doc, w, i);
      const canvas = doc.querySelector('#branches .portrait canvas');
      assert.ok(canvas, `mount ${i} rendered no portrait`);
      assert.ok(lit(canvas) > 400,
        `portrait for mount ${i} at ${barrels} barrels is blank (${lit(canvas)} px)`);
    }
    // back to the overview for the next pass
    doc.querySelector('#shopTabs .tab').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  }
  assert.deepEqual(g.errors, [], 'drawing the portraits threw');
});

/* The two-mode aiming split. Below the breach line a touch drags relatively;
   above it the guns point where the finger is. Driven through real pointer
   events on the canvas, because the whole rule lives in those handlers. */
test('the lead marker reports one intercept per round speed, not just the fastest', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E, window: w } = g;
  world.scrap = 1e6;
  world.research.points = 1e6;
  world.research.best = 99;

  // a uniform battery is unchanged: one speed, one marker
  world.wave = 6;
  E.spawnWave(world);
  world.chains[0].s = 900;
  world.cannon.ang = -Math.PI / 2;
  g.frame(1000);
  assert.equal(w.eval('aimGroups().length'), 1, 'one gun type, one group');

  /* Now a mixed battery — Railgun x1.7, Mortar x0.75 — which is the v45
     report: one marker was marched at the *fastest* speed, so it was wrong for
     every other mount on the board. */
  E.researchGun(world, 'rail');
  E.researchGun(world, 'mortar');
  E.buyMount(world); E.buyMount(world);
  E.setGunType(world, 1, 'rail', true);
  E.setGunType(world, 2, 'mortar', true);
  g.frame(1050);

  const groups = JSON.parse(w.eval('JSON.stringify(aimGroups())'));
  assert.equal(groups.length, 3, 'three speeds on the battery, three groups');
  assert.ok(groups[0].speed > groups[2].speed, 'and they really do differ');
  /* The gun type's own multiplier has to be in there. Without it every mount
     reported the branch speed (520) and collapsed back into one group — the
     bug wearing the fix's clothes. */
  assert.ok(groups.some(x => x.type === 'mortar' && x.speed < 520), 'the mortar is slower');
  assert.ok(groups.some(x => x.type === 'rail' && x.speed > 520), 'the railgun is faster');

  const hits = JSON.parse(w.eval('JSON.stringify(predictHits())'));
  assert.ok(hits.length > 1, 'a mixed battery is shown more than one intercept');
  // the slower round meets the column further along, since it arrives later
  const xs = hits.map(h => Math.round(h.x) + ':' + Math.round(h.y));
  assert.ok(new Set(xs).size > 1, `the intercepts are in different places (${xs})`);
  assert.deepEqual(g.errors, [], 'the lead marker threw');
});

test('a touch above the breach line aims at the finger, below it drags', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E, window: w } = g;
  const cv = w.document.getElementById('cv');
  const rect = cv.getBoundingClientRect();
  const toClient = (x, y) => ({
    clientX: rect.left + (x / world.L.W) * rect.width,
    clientY: rect.top + (y / world.L.H) * rect.height,
  });
  const touch = (x, y, type = 'pointerdown') => {
    const p = toClient(x, y);
    cv.dispatchEvent(new w.PointerEvent(type, {
      ...p, bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 1, isPrimary: true,
    }));
  };

  // well above the floor, off to the left — the battery should swing that way
  world.cannon.ang = E.AIM_MAX;                 // start hard over to the right
  touch(60, world.L.FLOOR - 300);
  for (let i = 0; i < 40; i++) g.frame(1000 + i * 16);
  const aimedLeft = world.cannon.ang;
  assert.ok(aimedLeft < E.AIM_MAX - 0.2,
    `pointing at the top-left should swing the battery left (ang ${aimedLeft})`);

  touch(60, world.L.FLOOR - 300, 'pointerup');

  // now below the floor: a press there must not jump the aim to that point
  const before = world.cannon.ang;
  touch(world.L.W - 40, world.L.FLOOR + 60);
  g.frame(2000);
  assert.ok(Math.abs(world.cannon.ang - before) < 0.05,
    'a press in the thumb band did not teleport the aim');
  touch(world.L.W - 40, world.L.FLOOR + 60, 'pointerup');

  assert.deepEqual(g.errors, [], 'aiming threw');
});

/* A world belonging to someone who has finished a run before: past the branch
   ramp, and with research to their name. Tests about the shop's *contents* are
   not tests about the opening ramp, so they say which player they mean —
   the ramp and the hidden Research tab have their own tests below. */
function experienced(g, { points = 1e6 } = {}) {
  g.world.research.best = 99;
  g.world.research.points = points;
  return g;
}

test('the emplacement bar shows how built-out the gun is, not its heat', async () => {
  const g = experienced(await bootAndStart(SHELL));
  const { world, E, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.shopOpen = true;

  // heat high, nothing bought: a heat bar would be near full, a depth bar empty
  world.battery.guns[0].heat = 0.9;
  g.frame(1000);
  const bar = () => doc.querySelector('.empCard .empMeta .xpline i')?.style.width;
  assert.equal(bar(), '0%', 'an unbuilt gun reads empty however hot it is');

  // buy into it and the bar has to move
  for (let i = 0; i < E.MAX_TIER; i++) E.buyUpgrade(world, 0, 'calibre');
  // the shop rebuilds on interaction, not on a frame — go into the mount and
  // back out to the overview so the card is redrawn
  openMount(doc, w, 0);
  doc.querySelectorAll('#shopTabs .tab')[0].dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const after = parseInt(bar(), 10);
  assert.ok(after > 0, `the bar tracks tiers bought (read ${bar()})`);
  assert.deepEqual(g.errors, [], 'the emplacement card threw');
});

test('a first-run shop opens with three rows, grouped, and no Research tab', async () => {
  const g = await bootAndStart(SHELL);
  const { world, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.shopOpen = true;
  g.frame(1000);
  openMount(doc, w, 0);

  const names = [...doc.querySelectorAll('#branches .buyRow h3')].map(el => el.textContent);
  assert.deepEqual(names, ['Calibre', 'Velocity', 'Cooling'],
    'a new player meets three branches, not nine');

  /* Two cards on the opening shop: Ammunition holding what has opened of it,
     and Thermal holding Cooling alone until Breech and Interlock arrive. */
  const cards = [...doc.querySelectorAll('#branches .branchGroup')];
  const named = Object.fromEntries(cards.map(c =>
    [c.querySelector('.groupName').textContent,
     [...c.querySelectorAll('.buyRow h3')].map(el => el.textContent)]));
  assert.deepEqual(named, { Ammunition: ['Calibre', 'Velocity'], Thermal: ['Cooling'] });

  // no second currency on screen before the first one is understood
  assert.equal(doc.getElementById('shopResearch').style.display, 'none',
    'the Research verb stays hidden on run 1');

  // and the two rules the economy hangs on are stated
  assert.notEqual(doc.getElementById('shopRule').style.display, 'none');
  assert.match(doc.getElementById('shopRule').textContent, /breach ends it/i);
  assert.deepEqual(g.errors, [], 'the opening shop threw');
});

test('the branch groups gather their rows once the ramp opens them', async () => {
  const g = experienced(await bootAndStart(SHELL));
  const { world, E, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.shopOpen = true;
  g.frame(1000);
  openMount(doc, w, 0);

  const cards = [...doc.querySelectorAll('#branches .branchGroup')];
  const named = Object.fromEntries(cards.map(c =>
    [c.querySelector('.groupName').textContent,
     [...c.querySelectorAll('.buyRow h3')].map(el => el.textContent)]));
  assert.deepEqual(named.Thermal, ['Cooling', 'Breech', 'Interlock'], 'one card, three knobs');
  assert.deepEqual(named.Ammunition, ['Calibre', 'Velocity', 'Munitions']);
  assert.deepEqual(named.Refit, ['Optics'], 'Optics is the branch inside Refit');

  // one card per group — a group must not be rebuilt per branch
  assert.equal(cards.length, 3, 'Ammunition, Thermal and Refit, and no more');

  /* Refit is where a mount's identity is bought: how far it reaches, how many
     barrels it has, and which gun it is. The last two are built by their own
     renderers rather than from `UPGRADES`, so this checks they really landed
     inside the card rather than trailing after the tree as loose blocks. */
  const refitCard = cards.find(c => c.querySelector('.groupName').textContent === 'Refit');
  assert.ok(refitCard.querySelector('.barrels'), 'barrels sit in the Refit card');
  // with only the standard cannon known there is nothing to swap to, so no block
  assert.equal(refitCard.querySelector('.retro'), null, 'no type swap with nothing to swap to');
  assert.doesNotMatch(refitCard.textContent, /locked/i, 'and no locked guns advertised here');

  world.research.guns.auto = true;
  E.syncGunUnlocks(world);
  world.shopOpen = true;
  g.frame(1100);
  openMount(doc, w, 0);
  const refitAgain = [...doc.querySelectorAll('#branches .branchGroup')]
    .find(c => c.querySelector('.groupName').textContent === 'Refit');
  const retro = refitAgain.querySelector('.retro');
  assert.ok(retro, 'the type swap joins the Refit card once a second type is researched');
  assert.deepEqual([...retro.querySelectorAll('.chip')].map(c => c.textContent.split(' ·')[0]),
    [E.GUN_TYPES.standard.name, E.GUN_TYPES.auto.name], 'listing researched types only');
  assert.equal(doc.querySelectorAll('#branches > .barrels, #branches > .retro').length, 0,
    'and neither is left loose at the end of the tree');

  // nothing ungrouped is left in the tree at all now
  const loose = [...doc.querySelectorAll('#branches > .buyRow h3')].map(el => el.textContent);
  assert.deepEqual(loose, [], 'every branch is in a card');
  // and the veteran is not told about a ramp they are past
  assert.equal(doc.querySelector('#branches .openingSoon'), null);
  assert.equal(doc.getElementById('shopRule').style.display, 'none',
    'the opening rule is for a first run only');
});

test('the shop names what the next wave opens', async () => {
  const g = await bootAndStart(SHELL);
  const { world, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.shopOpen = true;
  g.frame(1000);
  openMount(doc, w, 0);
  const note = doc.querySelector('#branches .openingSoon');
  assert.ok(note, 'a new player is told what is coming');
  assert.match(note.textContent, /Breech and Interlock open at wave 3/);
});

test('a locked branch cannot be bought through the shop', async () => {
  /* The engine refuses it, but the shop must not offer it either — a row that
     renders and then does nothing on tap is worse than no row. */
  const g = await bootAndStart(SHELL);
  const { world, E, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.shopOpen = true;
  g.frame(1000);
  openMount(doc, w, 0);
  const names = [...doc.querySelectorAll('#branches .buyRow h3')].map(el => el.textContent);
  assert.ok(!names.includes('Convergence'), 'Convergence is not on the opening shop');
  assert.equal(E.buyUpgrade(world, 0, 'convergence'), false);
});

test('Research sits on the title line with Next Wave, and toggles', async () => {
  const g = experienced(await bootAndStart(SHELL));
  const { world, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.shopOpen = true;
  g.frame(1000);

  const head = doc.getElementById('shopHead');
  const research = doc.getElementById('shopResearch');
  assert.equal(research.parentElement, head, 'Research is a verb on the header');
  assert.equal(doc.getElementById('shopGo').parentElement, head, 'and so is Next Wave');
  assert.equal(doc.getElementById('shopScrap'), null,
    'the scrap readout is gone — the HUD already states it');

  /* On the overview there are no tabs at all now: the gun buttons were a second
     copy of the cards below them, and Research left the strip for the header. */
  assert.equal(doc.querySelectorAll('#shopTabs .tab').length, 0);

  research.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  assert.ok(doc.querySelectorAll('#battery .branch').length > 0, 'it opened the research screen');
  assert.match(research.textContent, /battery/i, 'and the same button is the way back');
  research.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  assert.match(research.textContent, /research/i, 'which returns to the battery');

  // in a mount's detail view the gun tabs are back: All, a tab per mount, +
  openMount(doc, w, 0);
  assert.equal(doc.querySelectorAll('#shopTabs .tab').length, world.battery.guns.length + 2,
    'All, a tab per mount, and the add slot');
  assert.deepEqual(g.errors, [], 'the shop header threw');
});

test('the upgrade screen is one column of sections, not a two-up grid', async () => {
  const g = experienced(await bootAndStart(SHELL));
  const { world, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.shopOpen = true;
  g.frame(1000);
  openMount(doc, w, 0);

  /* Reported at v43: "optics and barrel are side by side and squished". They
     were — the grouped sections span the full width while everything ungrouped
     dropped into half-width grid cells beside whatever followed it. */
  const branches = doc.getElementById('branches');
  const style = w.getComputedStyle(branches);
  assert.equal(style.display, 'flex', 'the upgrade side is a column');
  assert.equal(style.flexDirection, 'column');
  // the research side keeps its grid — cards there compare well side by side
  openResearch(doc, w);
  assert.equal(w.getComputedStyle(doc.getElementById('battery')).display, 'grid');
  assert.deepEqual(g.errors, [], 'the upgrade column threw');
});

test('the research screen is a ladder: what is open, then what opens when', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.research.points = 1e6;

  /* Out and back in, so the screen is rebuilt against the world as it is now —
     the research view does not repaint itself while it is open, and this test
     changes the best wave under it between checks. */
  const showLadder = () => {
    world.shopOpen = true;
    g.frame(1000 + Math.random());
    const btn = doc.getElementById('shopResearch');
    if (/battery/i.test(btn.textContent)) btn.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    openResearch(doc, w);
  };

  // before the first rung: nothing to buy, and it says what it is waiting for
  world.research.best = E.RESEARCH_WAVE - 1;
  showLadder();
  assert.equal(doc.querySelectorAll('#battery .buy:not(:disabled)').length, 0,
    'nothing is purchasable before wave ' + E.RESEARCH_WAVE);
  assert.match(doc.getElementById('battery').textContent,
    new RegExp(`opens at wave ${E.RESEARCH_WAVE}`, 'i'));

  // on the first rung: the standard cannon, and everything above it named and dated
  world.research.best = E.RESEARCH_WAVE;
  showLadder();
  const text = doc.getElementById('battery').textContent;
  assert.match(text, /Field stores/, 'the early extra is the first rung');
  assert.ok(doc.querySelectorAll('#battery .buy:not(:disabled)').length > 0,
    'and something is finally buyable');
  for (const [key, wave] of Object.entries(E.RESEARCH_UNLOCK)) {
    if (wave <= E.RESEARCH_WAVE) continue;
    assert.match(text, new RegExp(`Opens at wave ${wave}`, 'i'),
      `${key} is shown as a locked rung at wave ${wave}`);
  }
  assert.equal(doc.querySelectorAll('#battery .branch.locked').length,
    Object.keys(E.RESEARCH_UNLOCK).length - 1, 'one locked card per rung above this one');

  // and at the top of the ladder nothing is locked and there is nothing to promise
  world.research.best = Math.max(...Object.values(E.RESEARCH_UNLOCK));
  showLadder();
  assert.equal(doc.querySelectorAll('#battery .branch.locked').length, 0, 'every rung is open');
  assert.deepEqual(g.errors, [], 'the research ladder threw');
});

test('research is bought on the research tab and gates the deep tiers', async () => {
  const g = experienced(await bootAndStart(SHELL));
  const { world, E, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.shopOpen = true;
  g.frame(1000);

  /* Tier 4 must read as "go and research this", not as "maxed" — those are a
     signpost and a dead end, and the whole feature fails if they look alike. */
  const renderTab = (i) => openMount(doc, w, i);

  for (let i = 0; i < E.FREE_TIER; i++) E.buyUpgrade(world, 0, 'calibre');
  renderTab(0);
  const branch = [...doc.querySelectorAll('#branches .branch')]
    .find(el => /^Calibre$/.test(el.querySelector('h3')?.textContent || ''));
  assert.ok(branch, 'the mount tab shows the Calibre branch');
  assert.match(branch.querySelector('button').textContent, /research/i,
    'a gated tier says so rather than claiming to be maxed');

  // now buy the depth on the research tab, through the real button
  world.research.points = 1e6;
  openResearch(doc, w);
  const depthCard = [...doc.querySelectorAll('#battery .branch')]
    .find(el => /Calibre depth/.test(el.querySelector('h3')?.textContent || ''));
  assert.ok(depthCard, 'the research tab offers branch depth');
  const before = world.research.points;
  depthCard.querySelector('button').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  assert.ok(world.research.points < before, 'it spent research points');
  assert.equal(E.tierCap(world, 'calibre'), E.FREE_TIER + 1);

  // and the mount's tab now sells the tier it refused a moment ago
  renderTab(0);
  const again = [...doc.querySelectorAll('#branches .branch')]
    .find(el => /^Calibre$/.test(el.querySelector('h3')?.textContent || ''));
  // no longer "Research", tappable, and worded like every other shop
  const buyBtn = again.querySelector('button');
  assert.doesNotMatch(buyBtn.textContent, /research/i, 'no longer gated behind research');
  assert.equal(buyBtn.disabled, false, 'tier 4 is for sale now');
  assert.match(buyBtn.textContent, /^Buy · \d+$/, 'and it says what it costs');
  assert.deepEqual(g.errors, [], 'the research tab threw');
});

test('a gun type is learned with research points, not scrap', async () => {
  // experienced enough for the tab to exist, but with nothing banked to spend
  const g = experienced(await bootAndStart(SHELL), { points: 0 });
  const { world, E, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.shopOpen = true;
  g.frame(1000);

  openResearch(doc, w);
  const card = [...doc.querySelectorAll('#battery .branch')]
    .find(el => /Railgun/.test(el.querySelector('h3')?.textContent || ''));
  assert.ok(card, 'the research tab lists the railgun');
  // a pile of scrap must not be enough
  assert.equal(card.querySelector('button').disabled, true, 'scrap does not buy research');

  world.research.points = E.GUN_RP.rail;
  g.frame(1100);
  const live = [...doc.querySelectorAll('#battery .branch')]
    .find(el => /Railgun/.test(el.querySelector('h3')?.textContent || ''));
  live.querySelector('button').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  assert.equal(world.research.guns.rail, true, 'learned');
  assert.equal(world.scrap, 1e6, 'and no scrap was spent');
  assert.deepEqual(g.errors, [], 'researching a gun threw');
});

test('the + tab builds an emplacement and lands you on it', async () => {
  const g = await bootAndStart(SHELL);
  const { world, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.shopOpen = true;
  g.frame(1000);
  const before = world.battery.guns.length;

  // the add slot lives in a mount's detail view; the overview offers a card
  openMount(doc, w, 0);
  const add = doc.querySelector('#shopTabs .tab.add');
  assert.ok(add, 'the add slot exists');
  assert.equal(add.disabled, false, 'and is live when it is affordable');
  add.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

  assert.equal(world.battery.guns.length, before + 1, 'a mount was built');
  // the new mount's own tab is the one showing, and it arrived bare
  const on = doc.querySelector('#shopTabs .tab.on');
  assert.equal(on.querySelector('b').textContent, String(before + 1),
    'the shop landed on the gun just bought');
  assert.equal(world.battery.guns[before].barrels, 1, 'and it has one barrel of its own');
  assert.deepEqual(g.errors, [], 'buying a mount threw');
});

test('barrels are bought on the mount they belong to', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  E.buyMount(world);
  world.shopOpen = true;
  g.frame(1000);

  openMount(doc, w, 0);       // the shop opens on the overview; its cards go in
  const card = [...doc.querySelectorAll('#branches .branch')]
    .find(el => /Barrels/.test(el.querySelector('h3')?.textContent || ''));
  assert.ok(card, 'the mount tab carries a Barrels card');
  card.querySelector('button').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

  assert.equal(world.battery.guns[0].barrels, 2, 'this mount gained a barrel');
  assert.equal(world.battery.guns[1].barrels, 1, 'the other did not');
  assert.deepEqual(g.errors, [], 'buying a barrel threw');
});

test('leaving the shop does not require scrolling past the tree', async () => {
  /* The button used to be the last child of the scrolling panel, below nine
     branch rows — so "Next Wave" was the one control you always want and the
     one you had to go looking for. It shares the tabs' sticky bar now. */
  const g = await bootAndStart(SHELL);
  const { world, window: w } = g;
  const doc = w.document;
  world.shopOpen = true;
  g.frame(1000);

  const go = doc.getElementById('shopGo');
  const bar = doc.getElementById('shopBar');
  assert.ok(bar, 'the shop has a sticky bar');
  assert.ok(bar.contains(go), 'and Next Wave lives in it');
  assert.ok(bar.contains(doc.getElementById('shopTabs')), 'alongside the tabs');
  // one sticky element, not two competing for the same top edge
  assert.equal(w.getComputedStyle(bar).position, 'sticky');
  assert.notEqual(w.getComputedStyle(doc.getElementById('shopTabs')).position, 'sticky');
  assert.deepEqual(g.errors, [], 'the shop bar threw');
});

test('a mount shows its resolved stats in two columns', async () => {
  const g = await bootAndStart(SHELL);
  const { world, window: w } = g;
  const doc = w.document;
  world.shopOpen = true;
  g.frame(1000);
  openMount(doc, w, 0);

  const dl = doc.querySelector('#branches .statBlock dl');
  assert.ok(dl, 'the mount tab carries a stat block');
  assert.equal(w.getComputedStyle(dl).gridTemplateColumns, '1fr 1fr', 'exactly two columns');
  const stats = [...dl.querySelectorAll('.stat')];
  assert.ok(stats.length >= 9, 'and the stats are in it');
  // every pair is one cell, so a label can never land in a different column
  // from its own number
  for (const s of stats) {
    assert.ok(s.querySelector('dt') && s.querySelector('dd'), 'label and value travel together');
  }
  assert.deepEqual(g.errors, [], 'the stat block threw');
});

test('buying an upgrade flashes the stat it moved', async () => {
  /* Nine numbers in a block and one of them ticking over is invisible. The
     subtree is fully rebuilt on a purchase, so this also pins that the flash
     lands on the *new* node rather than one that no longer exists. */
  const g = await bootAndStart(SHELL);
  const { world, E, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.shopOpen = true;
  g.frame(1000);
  openMount(doc, w, 0);

  const row = [...doc.querySelectorAll('#branches .branch')]
    .find(el => /^Calibre$/.test(el.querySelector('h3')?.textContent || ''));
  assert.ok(row, 'the Calibre row is there');
  row.querySelector('button').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  assert.equal(world.battery.guns[0].upgrades.calibre, 1, 'the tier was bought');

  /* Three rows light, not one, and that is the point of the v45 change: Calibre
     moves round size *and* — because damage is derived from it — DPS and
     damage per round. A purchase that silently improved two numbers it never
     named is the thing this flash exists to prevent. */
  const lit = [...doc.querySelectorAll('#branches .statBlock .stat.bought')];
  assert.equal(lit.length, 3, 'every stat the purchase moved is highlighted');
  const labels = lit.map(el => el.querySelector('dt').textContent);
  assert.deepEqual(labels, ['DPS', 'Damage/round', 'Round size']);
  assert.deepEqual(g.errors, [], 'the buy flash threw');
});

test('every branch in the tree points at a stat the block shows', async () => {
  // a branch whose data-stat matches nothing would flash nothing on purchase,
  // silently, which is exactly the failure this whole feature exists to fix
  const g = await bootAndStart(SHELL);
  const { world, window: w } = g;
  const doc = w.document;
  world.shopOpen = true;
  g.frame(1000);
  openMount(doc, w, 0);

  const shown = new Set([...doc.querySelectorAll('#branches .statBlock .stat')]
    .flatMap(el => (el.dataset.stat || '').split(/\s+/)).filter(Boolean));
  for (const b of g.E.BRANCHES) {
    assert.ok(shown.has(b), `${b} moves a stat the block displays`);
  }
});

test('a buy row previews what the next tier is worth, and stops at the top', async () => {
  const g = experienced(await bootAndStart(SHELL));
  const { world, E, window: w } = g;
  const doc = w.document;
  world.scrap = 1e6;
  world.shopOpen = true;
  g.frame(1000);
  openMount(doc, w, 0);

  const rowFor = (name) => [...doc.querySelectorAll('#branches .branch')]
    .find(el => el.querySelector('h3')?.textContent === name);

  /* A preview must read as the same number the Stats block above it reads, or
     it is answering a different question than the one being asked. Reported at
     v43 as "the upgrade preview doesn't match after researching cannon": the
     preview printed raw tier multipliers while the block printed the resolved
     gun, and the two agree only on an unmarked standard cannon.

     So the assertion is the *relationship*, checked on a gun where the two
     used to diverge — a researched Railgun, whose type multiplies damage. */
  const statOf = (name) => [...doc.querySelectorAll('.statBlock .stat')]
    .find(el => el.querySelector('dt').textContent === name)
    .querySelector('dd').textContent.trim();
  const previewOf = (branch, stat) => {
    const el = rowFor(branch);
    assert.ok(el, `there is a ${branch} row (saw ${[...doc.querySelectorAll('#branches .branch h3')].map(h => h.textContent)})`);
    const text = el.querySelector('.preview').textContent.replace(/\s+/g, ' ');
    const m = text.match(new RegExp(`${stat} ([^ ]+) → ([^ ]+)`));
    assert.ok(m, `${branch} previews ${stat} (got "${text}")`);
    return m;
  };

  /* Calibre rather than Damage, since v45: there is no Damage branch, and the
     row that carries damage is the one that buys the round it comes out of.
     Its preview leads with DPS for exactly that reason — a row offering "3.8 →
     4.2 round size" for 117 scrap never mentions the reason anyone would pay. */
  const [, dmgNow, dmgNext] = previewOf('Calibre', 'DPS');
  assert.equal(dmgNow, statOf('DPS'), 'the preview starts from what the gun actually does');
  assert.ok(parseFloat(dmgNext) > parseFloat(dmgNow), 'and the next tier is an improvement');

  // now the case that was broken: a gun type whose own multiplier is not 1
  world.research.points = 1e6;
  E.researchGun(world, 'rail');
  E.setGunType(world, 0, 'rail', { free: true });
  openMount(doc, w, 0);
  const [, railNow, railNext] = previewOf('Calibre', 'DPS');
  assert.equal(railNow, statOf('DPS'),
    'the preview follows the gun through a refit rather than quoting the branch table');
  assert.ok(parseFloat(railNow) > parseFloat(dmgNow),
    'and a Railgun really does hit harder, so this is not the same number twice');
  assert.ok(parseFloat(railNext) > parseFloat(railNow));

  // Munitions moves two stats — the documented exception — and must show both
  const munitions = rowFor('Munitions').querySelector('.preview').textContent;
  assert.match(munitions, /Pierce/, 'Munitions previews pierce');
  assert.match(munitions, /Bounces/, 'Munitions previews bounces');

  // at the top of a branch there is no next tier, so there is nothing to promise
  for (let i = 0; i < E.MAX_TIER; i++) E.buyUpgrade(world, 0, 'calibre');
  openMount(doc, w, 0);
  assert.equal(rowFor('Calibre').querySelector('.preview'), null,
    'a maxed branch previews nothing rather than repeating its last tier');
  assert.deepEqual(g.errors, [], 'the buy-row preview threw');
});

/* ---------- set pieces, the scout report and deploying forward ---------- */

const press = (g, el) => el.dispatchEvent(new g.window.MouseEvent('click', { bubbles: true }));

test('the shop reports the next wave above the guns', async () => {
  const g = await bootAndStart(SHELL);
  const doc = g.window.document;
  g.world.wave = 29; g.world.shopOpen = true;
  g.frame(1000);
  const card = doc.querySelector('#branches .scout');
  assert.ok(card, 'there is a report');
  assert.equal(doc.getElementById('branches').firstElementChild, card, 'and it comes first');
  assert.match(card.textContent, /Wave 30/);
  assert.match(card.textContent, /Twin command ships/);
  assert.match(card.textContent, /2 Command ships/);
  assert.match(card.textContent, new RegExp(`${g.E.swarmCount(30)} escort`));
  assert.deepEqual(g.errors, []);
});

test('every set piece and line-up draws, announcement and all', async () => {
  const g = await bootAndStart(SHELL);
  const doc = g.window.document;
  let t = 1000;
  for (const wave of [10, 20, 30, 40, 29, 31, 32, 33, 34]) {
    g.world.over = false; g.world.wave = wave - 1; g.world.shopOpen = true;
    g.frame(t += 16);
    press(g, doc.getElementById('shopGo'));
    assert.equal(g.world.wave, wave);
    for (const ch of g.world.chains) ch.s += 2200;
    g.world.chains[0].segs[3].flash = 0.1;      // a craft just hit, drawn over the dark
    for (let i = 0; i < 4; i++) g.frame(t += 16);
    assert.deepEqual(g.errors, [], `wave ${wave} threw`);
  }
});

test('a veteran picks where to start, builds first, then meets that set piece', async () => {
  const g = await bootGame(SHELL, { storage: {
    'arcade:flak-battery:research': JSON.stringify({ points: 20, best: 23 }) } });
  await wait(300);
  const doc = g.window.document, { world, E } = g;
  press(g, doc.getElementById('go'));
  const picks = [...doc.querySelectorAll('.starts .chip')];
  assert.deepEqual(picks.map(b => b.textContent), ['1', '10', '20']);
  assert.equal(doc.querySelectorAll('#shopTabs .tab').length, 0, 'no guns to pick before a run');
  assert.equal(doc.getElementById('shopResearch').style.display, 'none');

  // stores bought on this screen are in hand on the run it starts
  const stores = [...doc.querySelectorAll('#battery .branch')].find(b => /Field stores/.test(b.textContent));
  press(g, stores.querySelector('.buy'));
  press(g, [...doc.querySelectorAll('.starts .chip')][1]);
  press(g, doc.getElementById('shopGo'));
  assert.equal(world.startWave, 10);
  assert.equal(world.scrap, E.startScrap(world, 10));
  assert.ok(world.scrap > E.STORES_SCRAP);
  assert.ok(doc.getElementById('shop').classList.contains('on'), 'the shop is open to build in');
  assert.match(doc.querySelector('.scout').textContent, /Armoured wedge/);
  assert.ok(g.window.localStorage.getItem('arcade:run:flak-battery'), 'and the run is saved from here');

  press(g, doc.getElementById('shopGo'));
  g.frame(1000); g.frame(1016);
  assert.equal(world.wave, 10);
  assert.ok(world.running);
  assert.deepEqual(g.errors, []);
});

test('a first-time player still goes straight to the guns', async () => {
  const g = await bootAndStart(SHELL);
  assert.equal(g.window.document.getElementById('shop').classList.contains('on'), false);
  assert.equal(g.world.wave, 1);
  assert.ok(g.world.running);
});

/* ---------- the art ---------- */

test('craft are drawn in the colours the scout report and debris use', async () => {
  const [Art, E] = [await import('./art.js'), await import('./engine.js')];
  for (const k of Object.keys(E.KIND)) assert.equal(Art.craftColour(k), E.KIND[k].col, k);
});

test('every hour of the siege draws, and the sky turns every ten waves', async () => {
  const Art = await import('./art.js');
  assert.deepEqual([1, 9, 10, 19, 20, 29, 30].map(Art.hourFor), [0, 0, 1, 1, 2, 2, 0]);
  const g = await bootAndStart(SHELL);
  let t = 1000;
  for (const wave of [5, 15, 25]) { g.world.wave = wave; for (let i = 0; i < 3; i++) g.frame(t += 17); }
  assert.deepEqual(g.errors, []);
});

test('an extra barrel is drawn where its rounds leave, whichever way the gun leans', async () => {
  const [Art, E] = [await import('./art.js'), await import('./engine.js')];
  const { createCanvas } = await import('canvas');
  const r = 15;
  for (const type of E.GUN_KEYS) for (const n of [2, 3]) for (const a of [-1.1, -2.0]) {
    let mine;
    const g = createCanvas(4, 4).getContext('2d'), up = Math.cos(a) < 0 ? -1 : 1;
    Art.drawGun(g, type, r, a, E.BARREL_OFFSETS[n], { put: (name) => { if (name.startsWith('arm:')) mine = name.slice(4).split(',').map(Number); } });
    // the arm is flipped to keep its light on top, so the offsets must flip back
    assert.deepEqual(mine.map(o => o * up), E.BARREL_OFFSETS[n], `${type} x${n}`);
  }
});

test('a gun kicks when it fires, heat sits under it, and the corner shows only the streak', async () => {
  const g = await bootAndStart(SHELL);
  const doc = g.window.document;
  assert.equal(doc.getElementById('heat'), null);
  g.world.battery.od = 2; g.world.battery.streak = 14;
  g.world.battery.guns[0].cool = .3; g.world.battery.guns[0].locked = .5;
  let t = 1000; for (let i = 0; i < 3; i++) g.frame(t += 17);
  assert.match(doc.getElementById('streak').textContent, /×14/);
  assert.deepEqual(g.errors, []);
});

test('the shop sells both kits once they open, and the numbers follow the one fitted', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E, window: w } = g;
  const doc = w.document;
  world.scrap = 1000; world.wave = 3; world.shopOpen = true;
  world.research.best = E.KIT_WAVE - 1;
  g.frame(1000); openMount(doc, w, 0);
  assert.equal(doc.querySelector('.kits'), null, 'not before the wave that opens them');
  world.research.best = E.KIT_WAVE;
  openMount(doc, w, 0);
  const buttons = () => [...doc.querySelectorAll('.kits button')];
  assert.deepEqual(buttons().map(b => b.dataset.kit), Object.keys(E.KITS.standard));
  const stats = () => doc.getElementById('shop').textContent.match(/×3/) !== null;
  assert.equal(stats(), false);
  buttons()[1].dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  assert.equal(world.battery.guns[0].kit, 'scatter');
  assert.equal(world.scrap, 1000 - E.KIT_COST);
  assert.equal(stats(), true, 'three rounds a shot');
  assert.ok(buttons()[1].disabled && /Fitted/.test(buttons()[1].textContent));
  world.scrap = 0; openMount(doc, w, 0);
  assert.ok(buttons()[0].disabled, 'and the other cannot be had on credit');
  assert.deepEqual(g.errors, []);
});

/* A cancelled touch never becomes a click. jsdom does not make that link, so
   this asks the question directly: is the touch left alone on a control? */
test('a touch on a picture inside a button is not cancelled; one on the board is', async () => {
  const g = await bootAndStart(SHELL);
  const { world, window: w } = g, doc = w.document;
  const kept = (el) => el.dispatchEvent(new w.Event('touchend', { bubbles: true, cancelable: true }));
  assert.equal(kept(doc.getElementById('cv')), false, 'the board: quick taps must not zoom');
  world.shopOpen = true; g.frame(1000);
  const picture = doc.querySelector('.empCard canvas');
  assert.ok(picture);
  assert.equal(kept(picture), true, 'the gun on its card opens the gun');
});

test('every kit has its own drawing, and fires on a real board', async () => {
  const Art = await import('./art.js');
  const g = await bootAndStart(SHELL, { layers: true });
  const { world, E } = g;
  assert.deepEqual(Art.KIT_ART, Object.fromEntries(Object.entries(E.KITS).map(([t, k]) => [t, Object.keys(k)])));
  world.research.best = 99;
  for (const t of E.GUN_KEYS) world.research.guns[t] = true;
  E.syncGunUnlocks(world);
  let now = 1000;
  const seen = {};
  for (const pick of [0, 1]) {
    world.wave = 26; E.spawnWave(world); world.chains[0].s = 2200;
    world.battery.guns = E.GUN_KEYS.map(t => ({ ...E.makeGun(0, t), kit: Object.keys(E.KITS[t])[pick], barrels: 3 }));
    E.spreadMounts(world.battery, E.LAYOUT.W);
    for (const s of world.chains[0].segs) s.hp = s.maxhp *= 20;
    for (let i = 0; i < 240; i++) {
      for (const gun of world.battery.guns) gun.heat = 0;
      E.step(world, 1 / 60, true);
      g.frame(now += 16);
      for (const s of world.chains.flatMap(c => c.segs)) for (const k of ['burn', 'shorted']) if (s[k] > 0) seen[k] = true;
      if (!world.running) break;
    }
  }
  assert.deepEqual(Object.keys(seen).sort(), ['burn', 'shorted']);
  assert.deepEqual(g.errors, []);
});

test('every research card has the same parts in the same order, at every stage', async () => {
  const g = experienced(await bootAndStart(SHELL), { points: 5 });
  const { world, E, window: w } = g, doc = w.document;
  world.shopOpen = true; g.frame(1000);
  const look = () => {
    const btn = doc.getElementById('shopResearch');
    if (/battery/i.test(btn.textContent)) btn.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    openResearch(doc, w);
    return [...doc.querySelectorAll('#battery .branch')];
  };
  const stages = {
    early: () => { world.research.best = 15; },
    open: () => { world.research.best = 99; },
    done: () => { world.research.points = 1e6; for (const t of E.GUN_KEYS) { E.researchGun(world, t); while (E.researchMark(world, t)); } while (E.researchStores(world)); while (E.researchConverge(world)); for (const b of E.BRANCHES) while (E.researchDepth(world, b)); },
  };
  for (const [stage, set] of Object.entries(stages)) {
    set();
    const cards = look();
    assert.ok(cards.length >= 8, stage);
    for (const c of cards) {
      const name = `${stage}: ${c.querySelector('h3').textContent}`;
      assert.deepEqual([...c.children].map(el => el.tagName + '.' + el.className.split(' ')[0]), ['H3.', 'P.', 'DIV.level', 'BUTTON.buy'], name);
      assert.ok(c.querySelectorAll('.pips i').length >= 3, name);
      assert.match(c.querySelector('button').textContent, /^(Opens at wave \d+|Complete|(Research|Level \d|Mark \d|Tier \d) · \d+ RP)$/, name);
      assert.doesNotMatch(c.textContent, /undefined|NaN|null/, name);
    }
    if (stage === 'done') assert.ok(cards.every(c => c.querySelector('button').disabled && c.querySelectorAll('.pips i:not(.on)').length === 0), 'all complete');
  }
  assert.deepEqual(g.errors, []);
});

test('the end of the lane is dark until a column reaches the bottom row, then reddens', async () => {
  // the dots are near the bottom of a board bigger than the harness's default
  const g = await bootAndStart(SHELL, { width: 1200, height: 2400 });
  const { world, E } = g;
  const col = world.chains[0], { path, pathLen, L } = world;
  const cv = g.window.document.getElementById('cv'), k = cv.width / L.W;
  const spot = E.atS(path, pathLen, Math.ceil((pathLen - 190) / 21) * 21 + 105.01);
  let t = 1000;
  const red = (s, chains = [col]) => {          // red over blue at one of the last beacons
    world.chains = chains; col.s = s;
    g.frame(t += 1);
    const [r, , b] = g.surface.getContext('2d').getImageData(Math.round(spot.x * k), Math.round(spot.y * k), 1, 1).data;
    return r - b;
  };
  const row = path.at(-3).s;                    // where the bottom row begins
  const dark = red(600);
  assert.equal(red(row - 60), dark, 'a column one row up changes nothing');
  assert.ok(red(row + 40) > dark + 20, 'turning on to the bottom row lights it');
  assert.ok(red(row + 480) > dark + 80, 'and it is bright by the time the column is there');
  assert.equal(red(600), dark, 'a column knocked back puts it out');

  // the furthest column decides, whichever order they are in
  const far = { ...col, segs: [...col.segs], s: row + 480 };
  assert.ok(red(600, [col, far]) > dark + 80);
  assert.deepEqual(g.errors, []);
});

test('every barrel is gripped by a solid socket on the ball', async () => {
  const g = await bootAndStart(SHELL);
  const { E } = g;
  const Art = await import('./art.js');
  const ctx = g.surface.getContext('2d');
  for (const type of E.GUN_KEYS) {
    for (const kit of [undefined, ...Object.keys(E.KITS[type])]) {
      const order = [];
      Art.drawGun(ctx, type, 20, -1, [], { kit, put: (name) => order.push(name.split(':')[0]) });
      assert.deepEqual(order, ['mount', 'arm', 'ball', 'socket'], `${type} ${kit}`);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 600, 600); ctx.translate(200, 300);
      Art.drawGun(ctx, type, 100, 0, [], { kit });
      ctx.restore();
      // along the barrel from the flange to the lip: bare steel, with no hole
      // and none of the ball's colour (the joins are thin dark lines)
      let dark = 0;
      for (let x = 34; x <= 104; x++) {
        const [r, gr, b] = ctx.getImageData(200 + x, 300, 1, 1).data;
        if (r + gr + b < 120) dark++;
        else assert.ok(Math.max(r, gr, b) - Math.min(r, gr, b) < 40, `${type} ${kit} shows through at ${x}`);
      }
      assert.ok(dark <= 8, `${type} ${kit} has a dark gap ${dark} wide`);
    }
  }
});

test('power-up badges get their own row in the shop, and the corner on the board', async () => {
  const g = await bootAndStart(SHELL);
  const { world } = g, doc = g.window.document;
  const words = (id) => doc.getElementById(id).textContent;
  world.shieldCharges = 3;
  g.frame(1000);
  assert.equal(words('fxbar'), 'Shield ×3');
  assert.equal(words('shopFx'), '');
  world.shopOpen = true;
  g.frame(1016); g.frame(1032);
  assert.equal(words('fxbar'), '', 'nothing floats over the cards');
  assert.equal(words('shopFx'), 'Shield ×3');
});
