import { readableAccent, readableSurfaceAccent } from './color.js';

export const THEME_KEY = 'pocket-range.theme.v1';
export const DEFAULT_SETTINGS = Object.freeze({ accent: null, radius: null, spacing: 1, motion: 1 });
export const SPACING_TOKENS = ['--sp-1', '--sp-2', '--sp-3', '--sp-4', '--sp-5', '--sp-6', '--sp-8', '--sp-10'];
export const RADIUS_TOKENS = ['--r-xs', '--r-sm', '--r-md', '--r-lg', '--r-xl'];
export const MOTION_TOKENS = ['--dur-fast', '--dur-base', '--dur-slow', '--dur-toast', '--dur-pulse', '--dur-hint'];
const ACCENT_TOKENS = ['--c-accent', '--c-focus', '--range-flag', '--range-landing', '--c-on-accent', '--c-accent-ink'];
const OWNED = [...ACCENT_TOKENS, ...SPACING_TOKENS, ...RADIUS_TOKENS, ...MOTION_TOKENS];

export function sanitizeSettings(raw = {}) {
  const settings = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return settings;
  if (typeof raw.accent === 'string' && /^#[\da-f]{6}$/i.test(raw.accent)) settings.accent = raw.accent.toLowerCase();
  if (Number.isFinite(raw.radius)) settings.radius = Math.min(24, Math.max(0, raw.radius));
  if (Number.isFinite(raw.spacing)) settings.spacing = Math.min(1.4, Math.max(0.8, raw.spacing));
  if (Number.isFinite(raw.motion)) settings.motion = Math.min(2, Math.max(0.5, raw.motion));
  return settings;
}

const round = (n) => Number(n.toFixed(3));

/** Pure transform, also used by unit tests. Defaults are the current system theme. */
export function changedTokens(defaults, raw) {
  const settings = sanitizeSettings(raw);
  const proposed = {};
  if (settings.accent !== null) {
    for (const key of ACCENT_TOKENS) {
      if (key === '--c-accent-ink') {
        if (defaults[key]) proposed[key] = settings.accent === defaults['--c-accent'] ? defaults[key]
          : readableSurfaceAccent(settings.accent, ['--c-paper', '--c-paper-raised', '--c-paper-sunk'].map((name) => defaults[name]));
      } else proposed[key] = key === '--c-on-accent' ? readableAccent(settings.accent) : settings.accent;
    }
  }
  if (settings.radius !== null) {
    const delta = settings.radius - parseFloat(defaults['--r-md']);
    for (const key of RADIUS_TOKENS) proposed[key] = `${round(Math.max(0, parseFloat(defaults[key]) + delta))}px`;
  }
  if (settings.spacing !== 1) {
    for (const key of SPACING_TOKENS) proposed[key] = `${round(parseFloat(defaults[key]) * settings.spacing)}px`;
  }
  if (settings.motion !== 1) {
    for (const key of MOTION_TOKENS) {
      // Defaults use ms. Reduced-motion media rules produce zero, never restored
      // to nonzero by a speed setting.
      const rawDuration = defaults[key] ?? '0ms';
      const ms = parseFloat(rawDuration) * (rawDuration.trim().endsWith('ms') ? 1 : 1000);
      proposed[key] = `${round(ms / settings.motion)}ms`;
    }
  }
  return Object.entries(proposed)
    .filter(([token, to]) => defaults[token]?.trim().toLowerCase() !== to.toLowerCase())
    .map(([token, to]) => ({ token, from: defaults[token], to }));
}

export function changesText(changes) {
  return changes.length
    ? changes.map(({ token, from, to }) => `Change ${token} from ${from} to ${to}.`).join('\n')
    : 'No token changes from defaults.';
}

export function createThemeController() {
  const root = document.documentElement;
  const listeners = new Set();
  let storage = null;
  let settings = { ...DEFAULT_SETTINGS };
  let defaults = {};
  let storageMessage = '';
  try {
    storage = window.localStorage;
    const raw = storage.getItem(THEME_KEY);
    if (raw !== null) settings = sanitizeSettings(JSON.parse(raw));
  } catch (_) {
    storageMessage = 'Theme preferences could not be loaded. Changes still work in this page.';
  }

  function apply() {
    // Remove just our overrides, never unrelated layout styles such as --dock-h.
    OWNED.forEach((key) => root.style.removeProperty(key));
    const computed = getComputedStyle(root);
    defaults = Object.fromEntries([...OWNED, '--c-paper', '--c-paper-raised', '--c-paper-sunk']
      .map((key) => [key, computed.getPropertyValue(key).trim()]));
    for (const { token, to } of changedTokens(defaults, settings)) root.style.setProperty(token, to);
    document.dispatchEvent(new CustomEvent('pocket-range:theme-change'));
    listeners.forEach((fn) => fn());
  }

  function save() {
    try {
      if (!storage) throw new Error('Storage unavailable');
      storage.setItem(THEME_KEY, JSON.stringify(settings));
      storageMessage = '';
    } catch (_) {
      storageMessage = 'Theme changes work now, but could not be saved. They may reset when you leave this page.';
    }
  }

  const api = {
    getSettings: () => ({ ...settings }),
    getChanges: () => changedTokens(defaults, settings),
    getChangesText: () => changesText(changedTokens(defaults, settings)),
    getStorageMessage: () => storageMessage,
    setSetting(key, value) {
      if (!Object.hasOwn(DEFAULT_SETTINGS, key)) return false;
      if (key === 'accent' && value !== null && !/^#[\da-f]{6}$/i.test(value)) return false;
      if (key !== 'accent' && value !== null && !Number.isFinite(value)) return false;
      settings = sanitizeSettings({ ...settings, [key]: value });
      save();
      apply();
      return true;
    },
    reset() { settings = { ...DEFAULT_SETTINGS }; save(); apply(); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };

  for (const query of ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)']) {
    if (typeof window.matchMedia !== 'function') continue;
    const mq = window.matchMedia(query);
    if (mq.addEventListener) mq.addEventListener('change', apply);
    else if (mq.addListener) mq.addListener(apply);
  }
  window.addEventListener('storage', (event) => {
    if (event.key !== THEME_KEY) return;
    try {
      settings = event.newValue === null ? { ...DEFAULT_SETTINGS } : sanitizeSettings(JSON.parse(event.newValue));
      apply();
    } catch (_) { /* Leave working theme intact when another tab writes invalid data. */ }
  });
  apply();
  return api;
}
