import test from 'node:test';
import assert from 'node:assert/strict';
import { contrastRatio, parseColor, readableAccent } from '../src/kit/color.js';
import { changedTokens, changesText, sanitizeSettings, DEFAULT_SETTINGS } from '../src/kit/ThemeController.js';

const defaults = {
  '--c-accent': '#d0782c', '--c-focus': '#d0782c', '--range-flag': '#d0782c',
  '--range-landing': '#d0782c', '--c-on-accent': '#121614',
  '--r-xs': '4px', '--r-sm': '8px', '--r-md': '12px', '--r-lg': '18px', '--r-xl': '26px',
  '--sp-1': '4px', '--sp-2': '8px', '--sp-3': '12px', '--sp-4': '16px',
  '--sp-5': '20px', '--sp-6': '24px', '--sp-8': '32px', '--sp-10': '40px',
  '--dur-fast': '120ms', '--dur-base': '220ms', '--dur-slow': '380ms',
  '--dur-toast': '2800ms', '--dur-pulse': '420ms', '--dur-hint': '1800ms',
};

test('default theme produces no changes or misleading copy instructions', () => {
  assert.deepEqual(changedTokens(defaults, DEFAULT_SETTINGS), []);
  assert.equal(changesText([]), 'No token changes from defaults.');
  assert.deepEqual(changedTokens(defaults, { radius: 12, accent: '#d0782c' }), []);
});

test('radius changes update only radius tokens with correct before/after values', () => {
  const changes = changedTokens(defaults, { radius: 16 });
  assert.equal(changes.length, 5);
  assert.deepEqual(changes.find((c) => c.token === '--r-md'), { token: '--r-md', from: '12px', to: '16px' });
  assert.match(changesText(changes), /Change --r-md from 12px to 16px\./);
  assert.ok(changes.every((c) => c.token.startsWith('--r-')));
});

test('spacing and speed derive from defaults, without compounding previous tweaks', () => {
  assert.deepEqual(changedTokens(defaults, { spacing: 1.2 }).find((c) => c.token === '--sp-4'),
    { token: '--sp-4', from: '16px', to: '19.2px' });
  assert.equal(changedTokens(defaults, { motion: 2 }).find((c) => c.token === '--dur-base').to, '110ms');
  assert.equal(changedTokens(defaults, { spacing: 1 }).length, 0);
});

test('motion speed never overrides zero reduced-motion defaults', () => {
  const reduced = { ...defaults, '--dur-fast': '0ms', '--dur-base': '0ms', '--dur-slow': '0ms' };
  const changes = changedTokens(reduced, { motion: 0.5 });
  assert.ok(!changes.some((c) => ['--dur-fast', '--dur-base', '--dur-slow'].includes(c.token)));
});

test('persisted theme values are sanitized and bounded', () => {
  assert.deepEqual(sanitizeSettings({ accent: 'url(https://example.com)', spacing: 99, motion: 0, radius: -10 }),
    { accent: null, spacing: 1.4, motion: 0.5, radius: 0 });
  assert.deepEqual(sanitizeSettings(null), DEFAULT_SETTINGS);
  assert.equal(sanitizeSettings({ accent: '#AABBCC' }).accent, '#aabbcc');
});

test('WCAG contrast matches black/white and transparent text composites', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(contrastRatio('#fff', '#fff'), 1);
  assert.deepEqual(parseColor('rgb(255 0 0 / 50%)'), [255, 0, 0, 0.5]);
  assert.equal(contrastRatio('invalid', '#ffffff'), null);
  assert.ok(contrastRatio('rgba(0,0,0,0.5)', '#ffffff') > 3.9);
});

test('accent changes update canvas accents and choose a readable foreground', () => {
  assert.equal(readableAccent('#000000'), '#faf8f3');
  assert.equal(readableAccent('#ffffff'), '#121614');
  const changes = changedTokens(defaults, { accent: '#123456' });
  assert.equal(changes.find((c) => c.token === '--range-flag').to, '#123456');
  assert.ok(contrastRatio(readableAccent('#123456'), '#123456') >= 4.5);
});
