import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFx } from './fx.js';

/** A context that records the radius of every ring stroked. */
function recorder() {
  const arcs = [], lines = [];
  const ctx = {
    save() {}, restore() {}, beginPath() {}, stroke() {}, fill() {}, fillRect() {}, fillText() {},
    moveTo() {}, lineTo(x, y) { lines.push([x, y]); },
    arc(x, y, r) { arcs.push(r); },
  };
  return { ctx, arcs, lines };
}
const drawn = (fx) => { const r = recorder(); fx.draw(r.ctx); return r; };

test('a ring opens outward and is gone when its life ends', () => {
  const fx = makeFx();
  fx.ring(0, 0, '#fff', 40, 0.3);
  const before = drawn(fx).arcs;
  fx.step(0.15);
  const after = drawn(fx).arcs;
  assert.equal(before.length, 1);
  assert.ok(after[0] > before[0], 'it grew');
  fx.step(0.2);
  assert.equal(drawn(fx).arcs.length, 0);
});

test('a burst throws a ring, a chip does not', () => {
  const fx = makeFx();
  fx.burst(0, 0, '#fff', 5);
  assert.equal(drawn(fx).arcs.length, 0);
  fx.burst(0, 0, '#fff', 12);
  assert.equal(drawn(fx).arcs.length, 1);
});

test('rings are capped, so a crowd of kills cannot pile up work', () => {
  const fx = makeFx();
  for (let i = 0; i < 200; i++) fx.ring(0, 0, '#fff');
  assert.equal(drawn(fx).arcs.length, 24);
});

test('a wave arrives first items first, and everything is home by the end', () => {
  const fx = makeFx();
  assert.equal(fx.arrived(9, 10), 1, 'nothing is arriving until asked');
  fx.arrive();
  assert.equal(fx.arrived(0, 10), 0);
  fx.step(0.3);
  assert.ok(fx.arrived(0, 10) > fx.arrived(9, 10), 'the first leads the last');
  fx.step(1);
  for (let i = 0; i < 10; i++) assert.equal(fx.arrived(i, 10), 1);
});

test('reduced motion: no rings, no debris, no warp-in', () => {
  const fx = makeFx({ reduce: true });
  fx.ring(0, 0, '#fff');
  fx.burst(0, 0, '#fff', 30);
  fx.arrive();
  const r = drawn(fx);
  assert.equal(r.arcs.length + r.lines.length, 0);
  assert.equal(fx.arrived(0, 10), 1);
});

test('clear() leaves nothing behind for the next run', () => {
  const fx = makeFx();
  fx.burst(0, 0, '#fff', 20);
  fx.hit(1);
  fx.arrive();
  fx.clear();
  const r = drawn(fx);
  assert.equal(r.arcs.length + r.lines.length, 0);
  assert.equal(fx.flash, 0);
  assert.equal(fx.arrived(0, 10), 1);
});
