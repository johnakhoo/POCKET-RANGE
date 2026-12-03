import { simulateShot } from '../simulation/shot.js';

export const SESSION_KEY = 'pocket-range.session.v1';
export const RETAINED_SHOTS = 20;
const VERSION = 1;

const fresh = () => ({
  version: VERSION, startedAt: new Date().toISOString(),
  total: 0, best: 0, carrySum: 0, greenCount: 0, points: 0, shots: [],
});
const nonnegative = (n) => Number.isFinite(n) && n >= 0;
const integer = (n) => Number.isSafeInteger(n) && n >= 0;
const validInputs = (v) => v && nonnegative(v.power) && v.power <= 100
  && Number.isFinite(v.aimDeg) && Math.abs(v.aimDeg) <= 20
  && Number.isFinite(v.shape) && Math.abs(v.shape) <= 1
  && ['wedge', 'iron', 'driver'].includes(v.club);

function decode(raw) {
  const data = JSON.parse(raw);
  if (!data || data.version !== VERSION
    || typeof data.startedAt !== 'string' || !Number.isFinite(Date.parse(data.startedAt))
    || !integer(data.total) || !nonnegative(data.best) || !nonnegative(data.carrySum)
    || !integer(data.greenCount) || data.greenCount > data.total
    || !integer(data.points) || !Array.isArray(data.shots)
    || data.shots.length !== Math.min(data.total, RETAINED_SHOTS)
    || data.best > 270 || data.carrySum > data.total * 270
    || data.points > data.total * 100) throw new Error('Invalid saved session');
  data.shots.forEach((shot, index) => {
    if (!shot || !validInputs(shot.inputs)
      || shot.number !== data.total - data.shots.length + index + 1) {
      throw new Error('Invalid saved shot');
    }
  });
  return data;
}

/**
 * Stores only normalized inputs for the last 20 shots, plus all-session totals.
 * A corrupt/unknown payload is preserved until explicit Reset, not overwritten.
 * Browser storage can throw even when the localStorage property exists.
 */
export function createSessionStore(options = {}) {
  let storage = null;
  let state = fresh();
  let preserveUnreadable = false;
  let storageMessage = 'Saved on this device. Keeps the last 20 shots.';
  try {
    storage = Object.prototype.hasOwnProperty.call(options, 'storage') ? options.storage : window.localStorage;
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
      throw new Error('Storage unavailable');
    }
    const raw = storage.getItem(SESSION_KEY);
    if (raw !== null) {
      try { state = decode(raw); }
      catch (_) {
        preserveUnreadable = true;
        storageMessage = 'Saved session could not be read and was left untouched. New shots stay in this tab until you Reset session.';
      }
    }
  } catch (_) {
    storage = null;
    storageMessage = 'Browser storage is unavailable. Shots stay in this tab and will be lost on reload.';
  }

  function persist(isReset = false) {
    if (preserveUnreadable) return false;
    try {
      if (!storage) throw new Error('Storage unavailable');
      storage.setItem(SESSION_KEY, JSON.stringify(state));
      storageMessage = 'Saved on this device. Keeps the last 20 shots.';
      return true;
    } catch (_) {
      storageMessage = isReset
        ? 'Session reset in this tab, but the browser blocked saving the reset. Previously saved shots may return on reload.'
        : 'Could not save the latest changes. They stay in this tab; previously saved shots may return on reload.';
      return false;
    }
  }

  function getSnapshot() {
    return {
      total: state.total,
      best: state.total ? state.best : null,
      average: state.total ? state.carrySum / state.total : null,
      onGreenPercent: state.total ? state.greenCount / state.total * 100 : null,
      points: state.points,
      startedAt: state.startedAt,
      storageMessage,
      canReset: state.total > 0 || preserveUnreadable,
      // Rebuild lightweight summaries, never expose mutable internal records.
      shots: state.shots.map(({ inputs, number }) => {
        const shot = simulateShot(inputs);
        return { inputs: { ...shot.inputs }, number, carry: shot.carry,
          offline: shot.offline, points: shot.points, targetYards: shot.targetYards };
      }),
    };
  }

  return {
    getSnapshot,
    record(inputs) {
      const shot = simulateShot(inputs);
      state.total += 1;
      state.best = Math.max(state.best, shot.carry);
      state.carrySum += shot.carry;
      state.greenCount += shot.targetYards === null ? 0 : 1;
      state.points += shot.points;
      state.shots.push({ inputs: { ...shot.inputs }, number: state.total });
      state.shots = state.shots.slice(-RETAINED_SHOTS);
      persist();
      return getSnapshot();
    },
    reset() {
      state = fresh();
      preserveUnreadable = false;
      persist(true);
      return getSnapshot();
    },
  };
}
