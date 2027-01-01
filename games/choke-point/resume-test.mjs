/* The resume flow end to end, in a real DOM with a real localStorage: play a
   bit, background the app, reload, and check the run comes back.

   The engine suite covers snapshot/hydrate as pure functions. This covers the
   part that can only go wrong in the shell — that the save is actually written
   on the right beat, that the banner offers it, and that pressing Continue
   restores rather than starting fresh.

   Needs `npm install --no-save jsdom canvas`.
   Run: node --test games/choke-point/resume-test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { bootAndStart, wait, bootGame } from '../../tools/render-harness.mjs';

const SHELL = fileURLToPath(new URL('./choke-point.html', import.meta.url));

/** Play far enough in that there is something worth saving. */
async function playAWhile(g, frames = 260) {
  const { world, E } = g;
  world.charge = 99999;
  let built = 0;
  outer:
  for (let r = 0; r < world.L.ROWS; r++)
    for (let c = 0; c < world.L.COLS; c++) {
      if (E.buildTower(world, c, r, E.TOWER_KEYS[built % 3])) built++;
      if (built >= 8) break outer;
    }
  let t = 1000;
  for (let i = 0; i < frames; i++) {
    if (world.betweenWaves && !world.over) E.startWave(world);
    t += 16.7;
    g.frame(t);
  }
  return built;
}

test('backgrounding the app writes a save, and it survives a reload', async () => {
  const first = await bootAndStart(SHELL, { layers: true });
  assert.deepEqual(first.errors, [], 'boot threw');
  await playAWhile(first);
  const before = {
    wave: first.world.wave, score: first.world.score,
    integrity: first.world.integrity, towers: first.world.towers.length,
  };
  assert.ok(before.wave > 0, 'setup: a wave is under way');

  // background the app, the way a phone does
  const doc = first.window.document;
  Object.defineProperty(doc, 'hidden', { value: true, configurable: true });
  doc.dispatchEvent(new first.window.Event('visibilitychange', { bubbles: true }));

  const stored = first.window.localStorage.getItem('arcade:run:choke-point');
  assert.ok(stored, 'a save was written');
  const parsed = JSON.parse(stored);
  assert.ok(parsed.label.includes('Wave'), `label reads "${parsed.label}"`);

  // a fresh boot with that storage carried over is what a reload looks like
  const second = await bootAndStart(SHELL, { layers: true, storage: { 'arcade:run:choke-point': stored } });
  assert.deepEqual(second.errors, [], 'second boot threw');
  assert.equal(second.world.wave, before.wave, 'wave came back');
  assert.equal(second.world.score, before.score, 'score came back');
  assert.equal(second.world.integrity, before.integrity, 'integrity came back');
  assert.equal(second.world.towers.length, before.towers, 'towers came back');
});

test('a finished run leaves nothing to resume', async () => {
  const g = await bootAndStart(SHELL, { layers: true });
  await playAWhile(g, 60);
  g.world.integrity = 0;
  g.world.over = true;
  g.frame(99999);
  const doc = g.window.document;
  Object.defineProperty(doc, 'hidden', { value: true, configurable: true });
  doc.dispatchEvent(new g.window.Event('visibilitychange', { bubbles: true }));
  assert.equal(g.window.localStorage.getItem('arcade:run:choke-point'), null,
    'a game over is not something to come back to');
});

test('a save from another build is discarded rather than restored', async () => {
  const stale = JSON.stringify({
    build: 'v0-ancient', at: Date.now(), label: 'Wave 9 · 5000',
    snap: { routeIndex: 0, towers: [], enemies: [], wave: 9, score: 5000 },
  });
  const g = await bootAndStart(SHELL, { layers: true, storage: { 'arcade:run:choke-point': stale } });
  assert.deepEqual(g.errors, [], 'boot threw on a stale save');
  assert.equal(g.world.wave, 0, 'started fresh instead of restoring across builds');
  assert.equal(g.window.localStorage.getItem('arcade:run:choke-point'), null, 'and cleared it');
});

test('a corrupt save does not stop the game loading', async () => {
  const g = await bootAndStart(SHELL, { layers: true, storage: { 'arcade:run:choke-point': '{ not json' } });
  assert.deepEqual(g.errors, [], 'boot threw on a corrupt save');
  assert.ok(g.world, 'the game still came up');
  assert.equal(g.world.wave, 0, 'as a fresh run');
});

/* The v45 report, which is the nastiest kind of save bug: looking at your run
   destroyed it. Start a run, back out, come back — the banner offers Continue —
   then back out again without taking it, and the save was gone. `saveNow` fired
   on the way out and read "nothing started in this page" as "nothing worth
   keeping", so leaving the page deleted what leaving the page was meant to
   protect. */
test('backing out of the resume banner does not destroy the saved run', async () => {
  const background = (g) => {
    const doc = g.window.document;
    Object.defineProperty(doc, 'hidden', { value: true, configurable: true });
    doc.dispatchEvent(new g.window.Event('visibilitychange', { bubbles: true }));
  };
  const first = await bootAndStart(SHELL, { layers: true });
  await playAWhile(first);
  background(first);
  const stored = first.window.localStorage.getItem('arcade:run:choke-point');
  assert.ok(stored, 'there is a run to come back to');

  // open the game again and *do not* press Continue — just leave
  const second = bootGame(SHELL, { layers: true, storage: { ['arcade:run:choke-point']: stored } });
  await wait(300);
  assert.deepEqual(second.errors, [], 'the second visit threw');
  background(second);

  assert.equal(second.window.localStorage.getItem('arcade:run:choke-point'), stored,
    'the save survived being looked at and walked away from');

  // and it is still resumable on the third visit, which is the actual complaint
  const third = await bootAndStart(SHELL, { layers: true, storage: { ['arcade:run:choke-point']: stored } });
  assert.deepEqual(third.errors, [], 'the third visit threw');
  assert.ok(third.world.wave >= 1);
});

test('picking a circuit withdraws the resume offer', async () => {
  const first = await bootAndStart(SHELL, { layers: true });
  await playAWhile(first, 60);
  first.world.score = 7777;
  first.window.dispatchEvent(new first.window.Event('pagehide'));
  const KEY = 'arcade:run:choke-point';
  const g = bootGame(SHELL, { layers: true, storage: {
    [KEY]: first.window.localStorage.getItem(KEY),
    'arcade:choke-point:progress': JSON.stringify({ wins: { easy: [0] }, best: 20, runs: 5 }),
  } });
  await wait(300);
  const doc = g.window.document;
  doc.getElementById('pickOpen').click();
  doc.querySelector('#pick button:not([disabled]):not(#pickClose)').click();
  assert.equal(g.window.localStorage.getItem(KEY), null, 'the old save is gone');
  assert.equal(doc.getElementById('freshStart'), null);
  g.world.over = true;
  doc.getElementById('go').click();
  assert.equal(g.world.score, 0, '"Play again" did not restore the old run');
  assert.deepEqual(g.errors, []);
});

test('Space does not start waves behind the menu', async () => {
  const g = await bootAndStart(SHELL, { layers: true });
  const press = () => g.window.dispatchEvent(new g.window.KeyboardEvent('keydown', { code: 'Space' }));
  g.window.document.getElementById('menuBtn').click();
  press();
  assert.equal(g.world.wave, 0);
  g.window.document.getElementById('menuResume').click();
  press();
  assert.equal(g.world.wave, 1);
});

/** Put `n` nodes on the first cells that will take one. */
function place({ world, E }, n) {
  for (let i = 0; world.towers.length < n && i < world.L.ROWS * world.L.COLS; i++) {
    E.buildTower(world, i % world.L.COLS, Math.floor(i / world.L.COLS), 'node');
  }
  assert.equal(world.towers.length, n, 'setup: towers placed');
}

/** Leave the page, and boot again with what it stored. */
async function leaveAndReturn(g) {
  g.window.dispatchEvent(new g.window.Event('pagehide'));
  const stored = g.window.localStorage.getItem('arcade:run:choke-point');
  return { stored, next: await bootGame(SHELL, { storage: stored ? { 'arcade:run:choke-point': stored } : null }) };
}

test('a run played on past its win comes back, and the win still leads to a fresh one', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E } = g;
  let t = 1000;
  // win for real, through the frame loop
  world.wave = E.winWave(world.difficulty);
  world.justWon = world.won = true;
  g.frame(t += 16);
  assert.match(g.window.document.querySelector('#banner h2').textContent, /Circuit Held/);
  // keep going
  [...g.window.document.querySelectorAll('#banner button')].find(b => /keep|continue/i.test(b.textContent)).click();
  world.wave += 3; world.score = 900;
  place(g, 1);
  const wave = world.wave;
  const { next } = await leaveAndReturn(g);
  next.window.document.getElementById('go').click();
  assert.equal(next.world.wave, wave, 'Continue brings it back');
  assert.equal(next.world.score, 900);
  assert.equal(next.world.towers.length, 1);
  assert.ok(next.window.localStorage.getItem('arcade:run:choke-point'), 'and the save is still there');

  // whereas the main button on the victory banner starts again
  next.world.justWon = true;
  next.frame(5000);
  next.window.document.getElementById('go').click();
  assert.equal(next.world.wave, 0);
  assert.equal(next.world.won, false);
});

test('towers placed before the first wave are kept, and an empty board is not', async () => {
  const empty = await leaveAndReturn(await bootAndStart(SHELL));
  assert.equal(empty.stored, null, 'nothing to come back to');

  const g = await bootAndStart(SHELL);
  const { world, E } = g;
  place(g, 2);
  const left = world.components;
  const { next } = await leaveAndReturn(g);
  assert.match(next.window.document.getElementById('hint').textContent, /You left off at the start, towers placed\./);
  next.window.document.getElementById('go').click();
  assert.equal(next.world.towers.length, 2);
  assert.equal(next.world.components, left);
  assert.equal(next.world.wave, 0);
  next.E.startWave(next.world);
  next.frame(1000); next.frame(1016);
  assert.equal(next.world.wave, 1, 'and the first wave starts as usual');
  assert.deepEqual(next.errors, []);
});
