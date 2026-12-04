import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrastRatio, readableSurfaceAccent } from '../src/kit/color.js';
import { createShotPlayer } from '../src/shot/ShotPlayer.js';
import { changedTokens } from '../src/kit/ThemeController.js';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const vars = (part) => Object.fromEntries([...part.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const light = vars(css.split('@media')[0]);
const dark = { ...light, ...vars(css.split('@media (prefers-color-scheme: dark)')[1].split('@media')[0]) };

test('default text, muted labels, and accent text reach AA on every UI surface in both themes', () => {
  for (const theme of [light, dark]) {
    for (const fg of ['--c-ink', '--c-ink-soft', '--c-ink-faint', '--c-forest', '--c-accent-ink', '--c-danger']) {
      for (const bg of ['--c-paper', '--c-paper-raised', '--c-paper-sunk']) {
        assert.ok(contrastRatio(theme[fg], theme[bg]) >= 4.5, `${fg} on ${bg} failed: ${contrastRatio(theme[fg], theme[bg])}`);
      }
    }
    assert.ok(contrastRatio(theme['--c-on-forest'], theme['--c-forest']) >= 4.5);
    assert.ok(contrastRatio(theme['--c-on-accent'], theme['--c-accent']) >= 4.5);
    assert.ok(contrastRatio(theme['--c-line-strong'], theme['--c-paper']) >= 3);
    assert.ok(contrastRatio(theme['--range-label'], theme['--range-label-bg']) >= 4.5);
  }
});

test('custom accents keep small text readable without changing the chosen decorative color', () => {
  for (const theme of [light, dark]) {
    const surfaces = ['--c-paper', '--c-paper-raised', '--c-paper-sunk'].map((key) => theme[key]);
    for (const accent of ['#ffffff', '#000000', '#ffff00', '#336699', '#808080', '#ff00ff']) {
      const ink = readableSurfaceAccent(accent, surfaces);
      assert.ok(surfaces.every((bg) => contrastRatio(ink, bg) >= 4.5), `${accent} -> ${ink}`);
      const changes = changedTokens(theme, { accent });
      assert.equal(changes.find((c) => c.token === '--c-accent')?.to ?? theme['--c-accent'], accent);
      assert.ok(changes.every((c) => c.from !== undefined));
    }
  }
});

test('reduced motion tokens disable movement even with a custom motion speed', () => {
  const reduced = { ...light, ...vars(css.split('@media (prefers-reduced-motion: reduce)')[1]) };
  for (const key of ['--dur-base', '--dur-fast', '--dur-slow', '--dur-pulse', '--dur-hint', '--dur-impact']) {
    assert.equal(reduced[key], '0ms');
    assert.ok(!changedTokens(reduced, { motion: 0.5 }).some((c) => c.token === key));
  }
});

const shot = { duration: 2, frames: [{ t: 0, x: 0, y: 0, z: 0 }, { t: 2, x: 3, y: 100, z: 0 }] };
test('reduced-motion playback shows only the deterministic final state', () => {
  const seen = []; let done = 0;
  const player = createShotPlayer({ reducedMotion: () => true, onFrame: (...frame) => seen.push(frame), onDone: () => done++ });
  assert.equal(player.play(shot), true);
  assert.deepEqual(seen, [[shot, 2, true]]);
  assert.equal(done, 1); assert.equal(player.playing, false);
});

test('turning on reduced motion mid-flight finishes once on the next frame', { timeout: 1000 }, async () => {
  let reduced = false; const seen = [];
  let finish;
  const finished = new Promise((resolve) => { finish = resolve; });
  const player = createShotPlayer({ reducedMotion: () => reduced,
    onFrame: (_shot, t, end) => seen.push([t, end]), onDone: finish });
  player.play(shot); reduced = true;
  await finished;
  assert.deepEqual(seen, [[2, true]]);
  assert.equal(player.playing, false);
});
