import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBackdrop, seeded } from './backdrop.js';

test('seeded scenery is the same every time, and stays in [0, 1)', () => {
  const a = seeded(7), b = seeded(7), c = seeded(8);
  const xs = Array.from({ length: 500 }, a);
  assert.deepEqual(xs, Array.from({ length: 500 }, b));
  assert.notDeepEqual(xs, Array.from({ length: 500 }, c));
  assert.ok(xs.every(x => x >= 0 && x < 1));
});

const context = () => ({ drawn: 0, save() {}, restore() {}, clearRect() {}, drawImage() { this.drawn++; } });

test('it paints once, repaints only for a new key, and blits every time', (t) => {
  globalThis.document = { createElement: () => { const g = context(); return { getContext: () => g }; } };
  t.after(() => { delete globalThis.document; });
  const ctx = context();
  const backdrop = makeBackdrop(ctx, 100, 200);
  let paints = 0;
  const paint = () => paints++;
  backdrop('a', paint); backdrop('a', paint); backdrop('a', paint);
  assert.equal(paints, 1);
  backdrop('b', paint);
  assert.equal(paints, 2);
  assert.equal(ctx.drawn, 4);
});

test('with no second canvas it paints straight onto the board', () => {
  const ctx = context();
  const backdrop = makeBackdrop(ctx, 100, 200);
  const targets = [];
  backdrop('a', g => targets.push(g));
  backdrop('a', g => targets.push(g));
  assert.deepEqual(targets, [ctx, ctx]);
});
