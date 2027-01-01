/* The menu in all seven games, booted for real: how to play comes before any
   settings, and no game shows an effect it does not have.

   Needs `npm install --no-save jsdom canvas`.
   Run: node --test shared/menu-test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { bootGame } from '../tools/render-harness.mjs';

const shell = (g) => fileURLToPath(new URL(`../games/${g}/${g}.html`, import.meta.url));

// jsdom has no vibration motor, like an iPhone, so that switch is never here
const EFFECTS = {
  'flak-battery': ['prefShake', 'prefNumbers'], 'choke-point': [], feedline: [], 'hull-breach': [],
  airburst: ['prefShake'], 'shield-wall': ['prefShake', 'prefNumbers'], bulkhead: ['prefShake', 'prefNumbers'],
};

for (const [game, effects] of Object.entries(EFFECTS)) {
  test(`${game}: how to play, then only the settings that work, each under a heading`, async () => {
    const g = await bootGame(shell(game));
    const panel = g.window.document.getElementById('menuPanel');
    const order = [...panel.children];
    const help = order.indexOf(panel.querySelector('dl'));
    const blocks = [...panel.querySelectorAll('.menuSettings')];
    assert.ok(help > 0);
    for (const b of blocks) {
      assert.ok(order.indexOf(b) > help, 'settings come after the instructions');
      assert.ok(b.querySelector('h3'), 'and have a heading');
    }
    assert.deepEqual([...panel.querySelectorAll('[id^=pref]')].map(e => e.id), effects);
    assert.ok(order.at(-1).matches('.build'), 'the build line stays last');
    assert.deepEqual(g.errors, []);
  });
}
