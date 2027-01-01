/* Draw-path smoke test: boots the real shell against a real canvas and pushes
   every visual state through it. The engine suite proves the *rules*; this
   proves the game can be looked at.

   Needs `npm install --no-save jsdom canvas`.
   Run: node --test games/hull-breach/render-test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { bootAndStart } from '../../tools/render-harness.mjs';

const SHELL = fileURLToPath(new URL('./hull-breach.html', import.meta.url));

test('the shell boots without throwing', async () => {
  const g = await bootAndStart(SHELL);
  assert.deepEqual(g.errors, [], 'boot threw');
  assert.ok(g.world, 'the world exists, so the module ran to completion');
});

test('every powerup capsule renders, and so do both timed effects', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E } = g;
  // one capsule of each kind mid-flight, both effect bars running, and a
  // widened paddle — the states added with powerups, all on screen at once
  world.drops = E.POWERUP_KEYS.map((kind, i) => ({
    kind, x: 60 + i * 90, y: 300 + i * 40, vy: E.DROP_SPEED,
  }));
  world.effects = { wide: E.EFFECT_SECONDS * 0.6, slow: E.EFFECT_SECONDS * 0.3 };
  world.paddle.w = world.L.PADDLE_W * E.WIDE_MULT;
  g.frame(1000);
  assert.equal(world.drops.length, E.POWERUP_KEYS.length, 'all four kinds staged');
  assert.deepEqual(g.errors, [], 'drawing capsules and effect bars threw');
});

test('an empty board with no capsules or effects still draws', async () => {
  // the other half of the branch: the effect-bar loop and capsule loop must
  // both cope with nothing to draw
  const g = await bootAndStart(SHELL);
  g.world.drops = [];
  g.world.effects = { wide: 0, slow: 0 };
  g.frame(1000);
  assert.deepEqual(g.errors, [], 'drawing a bare board threw');
});

test('multiball and damaged bricks render', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E } = g;
  E.launch(world);
  E.applyPowerup(world, 'multi');
  E.applyPowerup(world, 'multi');
  // chew the field up so the damage shading and flash paths both run
  world.bricks.forEach((b, i) => {
    if (i % 3 === 0) b.alive = false;
    else if (i % 3 === 1) { b.hp = 1; b.flash = 0.1; }
  });
  g.frame(1000);
  assert.ok(world.balls.length > 1, 'multiball is live');
  assert.deepEqual(g.errors, [], 'drawing a chewed board threw');
});

test('a rally across several levels never throws while drawing', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E } = g;
  E.launch(world);
  let t = 1000;
  for (let i = 0; i < 600; i++) {
    // keep the ball alive by tracking it, so play continues rather than
    // ending on the first miss
    const ball = world.balls[0];
    if (ball) E.setPaddle(world, ball.x);
    if (world.held) E.launch(world);
    if (world.levelClear) E.nextLevel(world);
    t += 16.7;
    g.frame(t);
    if (g.errors.length) break;
  }
  assert.deepEqual(g.errors, [], 'a live rally threw while drawing');
});

test('the game-over banner renders', async () => {
  const g = await bootAndStart(SHELL);
  g.world.lives = 0;
  g.world.over = true;
  g.frame(1000);
  assert.deepEqual(g.errors, [], 'drawing a finished game threw');
});

/* The classics chain (v53): clearing level 3 here opens Airburst. */
test('clearing a level records it for the cabinet', async () => {
  const g = await bootAndStart(SHELL);
  const { world } = g;
  world.level = 3;
  world.levelClear = true;
  g.frame(1000);
  assert.equal(g.window.localStorage.getItem('arcade:progress:hull-breach'), '3');
  assert.deepEqual(g.errors, []);
});

test('a player from before v53 is credited with the levels they already cleared', async () => {
  // the level select has stored the highest level reached all along
  const g = await bootAndStart(SHELL, { storage: { 'arcade:maxlevel:hull-breach': '9' } });
  assert.equal(g.window.localStorage.getItem('arcade:progress:hull-breach'), '8',
    'reaching level 9 means eight were cleared');
  assert.deepEqual(g.errors, []);
});

test('a press inside the menu is left to the menu', async () => {
  const g = await bootAndStart(SHELL);
  const doc = g.window.document;
  doc.getElementById('menuBtn').click();
  const press = new g.window.MouseEvent('pointerdown', { bubbles: true, cancelable: true });
  doc.getElementById('menuMute').dispatchEvent(press);
  assert.equal(press.defaultPrevented, false);
});

test('the level picker shows what is still locked, and only opens what is not', async () => {
  for (const [top, shown] of [[1, 20], [7, 20], [20, 25], [23, 25]]) {
    const g = await bootAndStart(SHELL, { storage: { 'arcade:maxlevel:hull-breach': String(top) } });
    const doc = g.window.document;
    doc.getElementById('levelsBtn').click();
    const tiles = [...doc.querySelectorAll('.levelTile')];
    assert.equal(tiles.length, shown, `at level ${top}`);
    assert.equal(tiles.filter(b => !b.disabled).length, top);
    assert.ok(tiles.at(-1).disabled, 'there is always a next one to reach');
    tiles.at(-1).click();
    assert.equal(g.world.level, 1, 'a locked tile does nothing');
    tiles[top - 1].click();
    assert.equal(g.world.level, top);
    assert.deepEqual(g.errors, []);
  }
});

test('shop cards word a price and a finished upgrade like every other shop', async () => {
  const g = await bootAndStart(SHELL);
  const { world, E } = g, doc = g.window.document;
  const [first] = E.BRANCHES;
  world.upgrades[first] = E.maxTier(first);
  world.salvage = 0; world.levelClear = true;
  g.frame(1000); g.frame(1016);
  const words = [...doc.querySelectorAll('#branches .buy')].map(b => b.textContent);
  assert.equal(words[0], 'Complete');
  for (const w of words.slice(1)) assert.match(w, /^Buy · \d+$/);
});
