// Each game's menu offers only the effect switches that do something there.
// Until v75 every game got all three, and four of them ignored some.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resultHtml } from './scores.js';

const games = readdirSync(new URL('../games/', import.meta.url), { withFileTypes: true })
  .filter(d => d.isDirectory()).map(d => d.name);
const USES = { shake: /prefs\.shake\b/, numbers: /prefs\.numbers\b/, haptics: /\bbuzz\(/ };

for (const id of games) {
  test(`${id}: the menu's effect switches are the ones the game reads`, () => {
    const src = readFileSync(new URL(`../games/${id}/${id}.html`, import.meta.url), 'utf8');
    const list = src.match(/^ {2}effects: \[(.*)\],$/m);
    assert.ok(list, 'the shell says which effects it has');
    const offered = [...list[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
    const used = Object.keys(USES).filter(k => USES[k].test(src));
    assert.deepEqual(offered, used);
  });

  test(`${id}: the end screen is worded by the shared line`, () => {
    const src = readFileSync(new URL(`../games/${id}/${id}.html`, import.meta.url), 'utf8');
    assert.match(src, /resultHtml\(r, world\.score, `\w+ \$\{[^}]+\}`.*'Play again'\)/);
  });
}

test('the end screen gives score, distance and how it compares', () => {
  const words = (...a) => resultHtml(...a).replace(/<br>/g, ' | ').replace(/<[^>]+>/g, '');
  assert.equal(words({ record: true, best: 90 }, 90, 'wave 6'), 'Score 90 · wave 6 | New best');
  assert.equal(words({ record: false, best: 90 }, 40, 'wave 3', '+2 research'),
    'Score 40 · wave 3 | Best 90 · +2 research');
});
