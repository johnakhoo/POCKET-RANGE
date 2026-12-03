/**
 * Deliberately simplified, deterministic golf-like motion, measured in simulated
 * yards. No browser APIs, clocks or randomness: replay is exactly reproducible.
 */
export const TIMESTEP = 1 / 60;
export const TARGETS = Object.freeze([
  { yards: 50, lateral: -9, radius: 6 },
  { yards: 100, lateral: 11, radius: 8 },
  { yards: 150, lateral: -13, radius: 10 },
  { yards: 200, lateral: 8, radius: 12 },
  { yards: 250, lateral: -4, radius: 14 },
].map(Object.freeze));

const MAX_CARRY = Object.freeze({ wedge: 110, iron: 170, driver: 270 });
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const finite = (v, fallback) => Number.isFinite(v) ? v : fallback;

export function normalizeInputs(input = {}) {
  return Object.freeze({
    power: clamp(finite(input.power, 60), 0, 100),
    aimDeg: clamp(finite(input.aimDeg, 0), -20, 20),
    shape: clamp(finite(input.shape, 0), -1, 1),
    club: Object.hasOwn(MAX_CARRY, input.club) ? input.club : 'iron',
  });
}

export function scoreLanding(carry, offline) {
  let best = { points: 0, targetYards: null };
  for (const target of TARGETS) {
    const distance = Math.hypot(carry - target.yards, offline - target.lateral);
    if (distance <= target.radius) {
      const points = Math.max(1, Math.round(100 * (1 - distance / (target.radius * 1.1))));
      if (points > best.points) best = { points, targetYards: target.yards };
    }
  }
  return best;
}

export function simulateShot(input = {}) {
  const inputs = normalizeInputs(input);
  const strength = inputs.power / 100;
  const carry = MAX_CARRY[inputs.club] * strength;
  const aim = inputs.aimDeg * Math.PI / 180;
  const offline = Math.tan(aim) * carry + inputs.shape * carry * 0.12;
  // Integer number of ticks prevents accumulated time drift and guarantees a
  // final ground sample even when the requested duration is not divisible by dt.
  const ticks = Math.max(1, Math.round((1.1 + 1.7 * strength) / TIMESTEP));
  const duration = ticks * TIMESTEP;
  const apex = carry * 0.19;
  const frames = [];
  for (let tick = 0; tick <= ticks; tick += 1) {
    const u = tick / ticks;
    const y = carry * u;
    frames.push({
      t: tick * TIMESTEP,
      x: Math.tan(aim) * y + inputs.shape * carry * 0.12 * u * u,
      y,
      z: tick === ticks ? 0 : 4 * apex * u * (1 - u),
    });
  }
  // Assign exact calculated endpoints, not an integrated approximation.
  Object.assign(frames[frames.length - 1], { x: offline, y: carry, z: 0 });
  return { inputs, frames, duration, carry, offline, ...scoreLanding(carry, offline) };
}
