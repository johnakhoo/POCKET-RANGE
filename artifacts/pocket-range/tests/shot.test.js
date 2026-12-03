import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateShot, normalizeInputs, scoreLanding, TARGETS, TIMESTEP } from '../src/simulation/shot.js';

test('identical stored inputs reproduce every tick and landing exactly', () => {
  for (const club of ['wedge', 'iron', 'driver']) {
    for (const power of [0, 12, 45, 75, 100]) {
      for (const shape of [-1, 0, 1]) {
        const shot = simulateShot({ power, aimDeg: 7.3, shape, club });
        assert.deepEqual(simulateShot(shot.inputs), shot);
      }
    }
  }
});

test('simulation has 1/60-second samples and starts/finishes on the ground', () => {
  const shot = simulateShot({ power: 78, aimDeg: -8, shape: 0.5, club: 'driver' });
  assert.deepEqual(shot.frames[0], { t: 0, x: 0, y: 0, z: 0 });
  shot.frames.forEach((frame, tick) => {
    assert.equal(frame.t, tick * TIMESTEP);
    assert.ok(frame.z >= 0);
    if (tick) assert.ok(frame.y >= shot.frames[tick - 1].y);
  });
  assert.deepEqual(shot.frames.at(-1), { t: shot.duration, x: shot.offline, y: shot.carry, z: 0 });
});

test('power controls carry; aim and shape control signed lateral movement', () => {
  assert.equal(simulateShot({ club: 'driver', power: 100 }).carry, 270);
  assert.equal(simulateShot({ club: 'iron', power: 50 }).carry, 85);
  const neutral = simulateShot({ power: 80, aimDeg: 0, shape: 0 });
  assert.equal(neutral.offline, 0);
  assert.ok(simulateShot({ power: 80, aimDeg: -10 }).offline < 0);
  assert.ok(simulateShot({ power: 80, aimDeg: 10 }).offline > 0);
  assert.ok(simulateShot({ power: 80, shape: -1 }).offline < 0);
  assert.ok(simulateShot({ power: 80, shape: 1 }).offline > 0);
});

test('input bounds, non-finite inputs and unknown clubs are normalized', () => {
  assert.deepEqual(normalizeInputs({ power: 200, aimDeg: -99, shape: 9, club: 'invalid' }),
    { power: 100, aimDeg: -20, shape: 1, club: 'iron' });
  assert.deepEqual(normalizeInputs({ power: NaN, aimDeg: Infinity, shape: -Infinity }),
    { power: 60, aimDeg: 0, shape: 0, club: 'iron' });
  assert.equal(normalizeInputs({ power: -20 }).power, 0);
});

test('each green awards points by distance; misses have zero points', () => {
  for (const target of TARGETS) {
    assert.deepEqual(scoreLanding(target.yards, target.lateral),
      { points: 100, targetYards: target.yards });
    assert.ok(scoreLanding(target.yards, target.lateral + target.radius * 0.9).points > 0);
  }
  assert.deepEqual(scoreLanding(20, 80), { points: 0, targetYards: null });
});

test('a shot can deterministically hit each target using the accessible inputs', () => {
  for (const target of TARGETS) {
    const shot = simulateShot({
      club: 'driver',
      power: target.yards / 270 * 100,
      aimDeg: Math.atan2(target.lateral, target.yards) * 180 / Math.PI,
      shape: 0,
    });
    assert.ok(Math.abs(shot.carry - target.yards) < 1e-10);
    assert.ok(Math.abs(shot.offline - target.lateral) < 1e-10);
    assert.equal(shot.points, 100);
  }
});
