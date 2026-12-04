/**
 * ShotPlayer — plays precomputed 1/60 s simulation frames against the wall clock.
 * One flight at a time. Reduced motion jumps straight to the landed state.
 */
const raf = (typeof window !== 'undefined' && window.requestAnimationFrame)
  ? (f) => window.requestAnimationFrame(f)
  : (f) => setTimeout(() => f(now()), 16);
const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

export function createShotPlayer({ onFrame, onDone, reducedMotion }) {
  let playing = false;
  function play(shot) {
    if (playing) return false;
    const frames = shot.frames;
    const duration = shot.duration || (frames.length - 1) / 60;
    if (reducedMotion() || frames.length < 2) {
      onFrame(shot, duration, true);
      onDone(shot);
      return true;
    }
    playing = true;
    const start = now();
    const step = () => {
      // Honor a preference switched on during a flight, not only at launch.
      const t = reducedMotion() ? duration : Math.min(duration, (now() - start) / 1000);
      onFrame(shot, t, t >= duration);
      if (t >= duration) { playing = false; onDone(shot); return; }
      raf(step);
    };
    raf(step);
    return true;
  }
  return { play, get playing() { return playing; } };
}

/** Interpolate the frame position at time t (seconds). */
export function sampleAt(frames, t) {
  if (!frames.length) return null;
  const last = frames[frames.length - 1];
  if (t >= last.t) return { ...last, i: frames.length - 1 };
  if (t <= frames[0].t) return { ...frames[0], i: 0 };
  const dt = frames[1].t - frames[0].t || 1 / 60;
  let i = Math.min(frames.length - 2, Math.floor((t - frames[0].t) / dt));
  while (i > 0 && frames[i].t > t) i--;
  while (i < frames.length - 2 && frames[i + 1].t < t) i++;
  const a = frames[i], b = frames[i + 1];
  const k = (t - a.t) / ((b.t - a.t) || dt);
  return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, i };
}
