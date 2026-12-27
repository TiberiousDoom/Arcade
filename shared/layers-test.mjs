/* The path a phone runs: every game with real offscreen canvases, so cached
   backdrops and sprites are actually built and blitted. The per-game render
   tests share one context, which makes every shell fall back to drawing live.

   Needs `npm install --no-save jsdom canvas`.
   Run: node --test shared/layers-test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { bootAndStart, bootGame, wait } from '../tools/render-harness.mjs';

const shell = (g) => fileURLToPath(new URL(`../games/${g}/${g}.html`, import.meta.url));
const boot = (g, opts) => bootAndStart(shell(g), { layers: true, ...opts });

function run(g, frames, t = 1000) {
  for (let i = 0; i < frames; i++) { t += 16.7; g.frame(t); if (g.errors.length) break; }
  return t;
}
/** Blits of sources exactly this size since the last reset. */
const blits = (g, size) => g.stamps[size] || 0;
const reset = (g) => { for (const k in g.stamps) delete g.stamps[k]; };

for (const game of ['airburst', 'choke-point', 'feedline', 'flak-battery', 'hull-breach', 'shield-wall', 'bulkhead']) {
  test(`${game} draws with real offscreen canvases`, async () => {
    const g = await boot(game);
    run(g, 120);
    assert.deepEqual(g.errors, []);
  });
}

/* One backdrop blit per frame (two for Bulkhead, whose placed plates are cached the same way), at the board's size. Zero would mean the shell
   fell back to repainting the scenery live, on a phone, every frame. */
for (const [game, size, layers = 1] of [['airburst', '600x1100'], ['shield-wall', '600x1100'], ['hull-breach', null], ['choke-point', null], ['flak-battery', null], ['bulkhead', null, 2]]) {
  test(`${game} paints its scenery once and blits it each frame`, async () => {
    const g = await boot(game);
    let t = run(g, 5);
    const cv = g.window.document.getElementById('cv');
    const key = size || `${cv.width}x${cv.height}`;
    reset(g);
    run(g, 10, t);
    assert.equal(blits(g, key), 10 * layers, `backdrop blits of ${key}: ${JSON.stringify(g.stamps)}`);
    assert.deepEqual(g.errors, []);
  });
}

test('each Choke Point tower key carries a drawing of its own tower', async () => {
  const g = await boot('choke-point');
  const icons = [...g.window.document.querySelectorAll('.pick canvas')];
  assert.equal(icons.length, g.E.TOWER_KEYS.length);
  const pixels = icons.map(cv => cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data);
  assert.equal(new Set(pixels.map(px => Buffer.from(px).toString('base64'))).size, icons.length, 'all different');
  for (const px of pixels) {
    let ink = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 200) ink++;
    assert.ok(ink > px.length / 4 * .1, 'and none blank');
  }
});

test('the wave button pictures are drawn, and all different', async () => {
  const g = await boot('choke-point');
  const seen = new Map();
  for (const n of [2, 5, 11, 15, 25, 40]) {
    g.world.wave = n; run(g, 1, 1000 + n * 20);
    for (const cv of g.window.document.querySelectorAll('#startWave .nx canvas')) {
      const px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      assert.ok(px.some((v, i) => i % 4 === 3 && v > 200), `${cv.dataset.enemy} is blank`);
      seen.set(cv.dataset.enemy, Buffer.from(px).toString('base64'));
    }
  }
  assert.ok(seen.size >= 5, [...seen.keys()].join());
  assert.equal(new Set(seen.values()).size, seen.size);
  assert.deepEqual(g.errors, []);
});

test('a crowded Choke Point board blits its machines rather than redrawing them', async () => {
  const g = await boot('choke-point');
  const { world, E } = g;
  world.components = 1e6;
  for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) if (world.towers.length < 20) E.buildTower(world, c, r, 'node');
  world.enemies = Array.from({ length: 120 }, (_, i) => ({ type: 'surge', dist: 30 + i * 12, hp: 1e6, maxhp: 1e6, speed: 0, r: 12, slow: 0 }));
  const t = run(g, 5);
  let made = 0;
  const create = g.window.document.createElement.bind(g.window.document);
  g.window.document.createElement = (n) => { if (n === 'canvas') made++; return create(n); };
  reset(g);
  run(g, 1, t);
  const total = Object.values(g.stamps).reduce((a, b) => a + b, 0);
  assert.ok(total >= 120 + 20 * 3, `every machine is a blit (${total})`);
  assert.equal(made, 0, 'and a settled board builds no new sprites');
  assert.deepEqual(g.errors, []);
});

test('a crowded Flak Battery board blits its craft and guns, and settles', async () => {
  const g = await boot('flak-battery');
  const { world, E } = g;
  world.wave = 26;
  world.battery.guns = E.GUN_KEYS.map(t => ({ ...E.makeGun(0, t), barrels: 3 }));
  E.spreadMounts(world.battery, world.L.W);
  world.chains = []; E.spawnWave(world);
  for (const c of world.chains) { c.s += 3300; c.speed = 0; }
  world.running = false;
  const t = run(g, 5);
  let made = 0;
  const create = g.window.document.createElement.bind(g.window.document);
  g.window.document.createElement = (n) => { if (n === 'canvas') made++; return create(n); };
  reset(g);
  run(g, 1, t);
  const total = Object.values(g.stamps).reduce((a, b) => a + b, 0);
  assert.ok(total >= 60 + 5 * 3, `every machine is a blit (${total})`);
  assert.equal(made, 0, 'and a settled board builds no new sprites');
  assert.deepEqual(g.errors, []);
});

/* Invader sprites are 44px square (INV_PAD 22). */
test('a new Shield Wall formation warps in, then all of it is there', async () => {
  const g = await boot('shield-wall');
  reset(g);
  let t = run(g, 1);
  const first = blits(g, '44x44');
  assert.ok(first < 40, `the whole formation was there on the first frame (${first})`);
  t = run(g, 60, t);                       // a second: well past the arrival
  reset(g);
  run(g, 1, t);
  assert.equal(blits(g, '44x44'), g.world.formation.alive.filter(Boolean).length);
  assert.deepEqual(g.errors, []);
});

test('a resumed Shield Wall run is mid-wave and does not warp in again', async () => {
  const first = await boot('shield-wall');
  run(first, 30);
  first.window.dispatchEvent(new first.window.Event('pagehide'));
  const storage = {};
  const ls = first.window.localStorage;
  for (let i = 0; i < ls.length; i++) storage[ls.key(i)] = ls.getItem(ls.key(i));
  assert.ok(Object.keys(storage).some(k => /shield-wall/.test(k)), 'a run was saved');

  const g = bootGame(shell('shield-wall'), { layers: true, storage });
  await wait(300);                          // the opening banner, not yet dismissed
  const cont = g.window.document.getElementById('go');
  assert.match(cont.textContent, /continue/i, 'the resumed run is offered');
  cont.click();
  await wait(60);
  reset(g);
  run(g, 1);
  assert.equal(blits(g, '44x44'), g.world.formation.alive.filter(Boolean).length);
  assert.deepEqual(g.errors, []);
});

/* Hull Breach drops a new level's bricks in by drawing them translated up. */
const raised = (g) => {
  const ctx = g.surface.getContext('2d'), real = ctx.translate.bind(ctx);
  let n = 0;
  ctx.translate = (x, y) => { if (x === 0 && y < 0) n++; real(x, y); };
  return () => n;
};

test('a new Hull Breach level drops in, a resumed one does not', async () => {
  const first = await boot('hull-breach');
  const count = raised(first);
  run(first, 1);
  assert.ok(count() > 0, 'a new level starts raised');
  first.window.dispatchEvent(new first.window.Event('pagehide'));
  const storage = {};
  const ls = first.window.localStorage;
  for (let i = 0; i < ls.length; i++) storage[ls.key(i)] = ls.getItem(ls.key(i));

  const g = bootGame(shell('hull-breach'), { layers: true, storage });
  await wait(300);
  const go = g.window.document.getElementById('go');
  assert.match(go.textContent, /continue/i);
  go.click();
  await wait(60);
  const again = raised(g);
  run(g, 1);
  assert.equal(again(), 0);
  assert.deepEqual(g.errors, []);
});
