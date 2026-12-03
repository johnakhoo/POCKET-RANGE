import test from 'node:test';
import assert from 'node:assert/strict';
import { interpretPath } from '../src/input/SwipeGesture.js';
import { sampleAt } from '../src/shot/ShotPlayer.js';
import { simulateShot } from '../src/simulation/shot.js';

test('short and downward gestures never launch a shot', () => {
  assert.equal(interpretPath([], 600), null);
  for (const y of [590, 570, 610]) {
    assert.equal(interpretPath([{ x: 190, y: 600 }, { x: 190, y }], 600).valid, false);
  }
});

test('straight swipe has no accidental aim or shape, and longer swipes gain power', () => {
  const short = interpretPath([{ x: 190, y: 600 }, { x: 190, y: 500 }], 600);
  const long = interpretPath([{ x: 190, y: 600 }, { x: 190, y: 200 }], 600);
  assert.ok(short.valid && long.valid);
  assert.equal(short.aimDeg, 0);
  assert.equal(short.shape, 0);
  assert.ok(long.power > short.power);
  assert.equal(long.power, 100);
});

test('direction changes aim; bow changes shot shape independently', () => {
  const left = interpretPath([{ x: 190, y: 600 }, { x: 80, y: 300 }], 600);
  const right = interpretPath([{ x: 190, y: 600 }, { x: 300, y: 300 }], 600);
  assert.ok(left.aimDeg < 0 && right.aimDeg > 0);
  for (const sign of [-1, 1]) {
    const curve = interpretPath([{ x: 190, y: 600 }, { x: 190 + sign * 50, y: 450 }, { x: 190, y: 300 }], 600);
    assert.equal(curve.aimDeg, 0);
    assert.equal(Math.sign(curve.shape), sign);
  }
});

test('path values clamp to valid shot inputs even outside canvas bounds', () => {
  const extreme = interpretPath([{ x: 190, y: 600 }, { x: 2000, y: -100 }, { x: 900, y: -800 }], 600);
  assert.equal(extreme.power, 100);
  assert.ok(Math.abs(extreme.aimDeg) <= 20);
  assert.ok(Math.abs(extreme.shape) <= 1);
});

test('renderer sampling preserves exact replay landing and interpolates between fixed ticks', () => {
  const shot = simulateShot({ power: 85, aimDeg: -6, shape: 0.6, club: 'driver' });
  const landing = sampleAt(shot.frames, shot.duration + 10);
  assert.equal(landing.x, shot.offline);
  assert.equal(landing.y, shot.carry);
  assert.equal(landing.z, 0);
  const a = shot.frames[10], b = shot.frames[11];
  const middle = sampleAt(shot.frames, (a.t + b.t) / 2);
  assert.ok(Math.abs(middle.y - (a.y + b.y) / 2) < 1e-10);
});
