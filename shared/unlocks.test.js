import test from 'node:test';
import assert from 'node:assert/strict';
import { GATES, isUnlocked, lockLabel, lockProgress, progress, recordProgress } from './unlocks.js';

/* One store for the whole file, so the tests run in the order a player would. */
const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};

const INVASION = ['flak-battery', 'choke-point'];

test('each cabinet has an open first game, and no gate crosses cabinets', () => {
  store.clear();
  assert.ok(isUnlocked('flak-battery') && isUnlocked('feedline'));
  for (const [game, gate] of Object.entries(GATES)) {
    assert.equal(INVASION.includes(game), INVASION.includes(gate.needs), game);
  }
});

test('progress never walks backwards and ignores junk', () => {
  store.clear();
  recordProgress('flak-battery', 7);
  recordProgress('flak-battery', 3);
  for (const junk of [0, -1, NaN, Infinity, '50', undefined]) recordProgress('flak-battery', junk);
  assert.equal(progress('flak-battery'), 7);
});

test('a locked card counts toward its gate, and stops counting once open', () => {
  store.clear();
  assert.deepEqual(lockProgress('choke-point'), { have: 0, at: 10, text: 'wave 0 of 10' });
  recordProgress('flak-battery', 7);
  assert.equal(lockProgress('choke-point').text, 'wave 7 of 10');
  assert.ok(lockLabel('choke-point'));
  recordProgress('flak-battery', 10);
  assert.equal(lockProgress('choke-point'), null);
  assert.equal(lockLabel('choke-point'), null);
});

test('a one-step gate shows no meter', () => {
  store.clear();
  assert.equal(lockProgress('hull-breach'), null);
  assert.ok(lockLabel('hull-breach'), 'but still says what opens it');
});

test('every counted gate names its unit', () => {
  for (const [game, gate] of Object.entries(GATES)) {
    if (gate.at > 1) assert.ok(gate.unit, game);
  }
});
