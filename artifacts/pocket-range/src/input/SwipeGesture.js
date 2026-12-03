/**
 * SwipeGesture — reads a one-thumb swipe that starts on the ball and turns it into
 * normalized shot inputs {power, aimDeg, shape}. Pure input: no physics, no drawing.
 */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const GESTURE = {
  hitRadius: 40,     // px around the ball centre (>= 44px target diameter, generous)
  minLength: 36,     // px of upward travel before a swipe counts
  fullLength: 0.62,  // fraction of stage height for 100% power
  aimDeadzone: 2.5,  // degrees
  aimGain: 0.7,      // screen angle -> aim degrees
  shapeDeadzone: 0.05,
  shapeGain: 5,      // bow / chord -> shape
};

/** Interpret a list of points [{x,y}] (CSS px, screen coords). Returns null for no-shot. */
export function interpretPath(points, stageH) {
  if (!points || points.length < 2) return null;
  const s = points[0], e = points[points.length - 1];
  const dx = e.x - s.x, dy = s.y - e.y; // dy > 0 means upward
  const len = Math.hypot(dx, dy);
  if (dy < GESTURE.minLength || len < GESTURE.minLength) return { valid: false, len };
  const power = clamp(Math.round(((len - GESTURE.minLength * 0.5) / (stageH * GESTURE.fullLength)) * 100), 5, 100);
  let ang = (Math.atan2(dx, dy) * 180) / Math.PI * GESTURE.aimGain;
  ang = Math.abs(ang) < GESTURE.aimDeadzone ? 0 : ang - Math.sign(ang) * GESTURE.aimDeadzone;
  const aimDeg = clamp(Math.round(ang * 2) / 2, -20, 20);
  // curvature: signed max deviation from the chord, right-positive
  const ux = dx / len, uy = -dy / len; // chord direction in screen coords
  const nx = -uy, ny = ux;            // right-hand normal
  let bow = 0;
  for (const p of points) {
    const d = (p.x - s.x) * nx + (p.y - s.y) * ny;
    if (Math.abs(d) > Math.abs(bow)) bow = d;
  }
  let shape = (bow / len) * GESTURE.shapeGain;
  shape = Math.abs(shape) < GESTURE.shapeDeadzone ? 0 : shape;
  shape = clamp(Math.round(shape * 20) / 20, -1, 1);
  return { valid: true, power, aimDeg, shape, len };
}

/**
 * attachSwipe(el, {getBall, canStart, onStart, onMove, onEnd, onCancel})
 * getBall() -> {x,y,r} in element-relative CSS px.
 */
export function attachSwipe(el, { getBall, canStart, onStart, onMove, onEnd, onCancel }) {
  const hasPointer = 'PointerEvent' in window;
  let active = null;

  const rel = (cx, cy) => { const r = el.getBoundingClientRect(); return { x: cx - r.left, y: cy - r.top, h: r.height }; };

  function begin(id, cx, cy) {
    if (active || (canStart && !canStart())) return false;
    const p = rel(cx, cy);
    const b = getBall && getBall();
    if (!b) return false;
    const reach = Math.max(GESTURE.hitRadius, b.r * 3);
    if (Math.hypot(p.x - b.x, p.y - b.y) > reach) return false;
    active = { id, points: [{ x: p.x, y: p.y }], h: p.h };
    onStart && onStart({ x: p.x, y: p.y });
    return true;
  }
  function move(id, cx, cy) {
    if (!active || active.id !== id) return;
    const p = rel(cx, cy);
    const last = active.points[active.points.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) < 2) return;
    active.points.push({ x: p.x, y: p.y });
    onMove && onMove(active.points, interpretPath(active.points, active.h));
  }
  function end(id) {
    if (!active || active.id !== id) return;
    const a = active; active = null;
    const res = interpretPath(a.points, a.h);
    if (res && res.valid) onEnd && onEnd(res);
    else onCancel && onCancel('short');
  }
  function cancel(id) {
    if (!active || (id !== undefined && active.id !== id)) return;
    active = null;
    onCancel && onCancel('cancel');
  }

  if (hasPointer) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button > 0) return;
      if (!begin(e.pointerId, e.clientX, e.clientY)) return;
      e.preventDefault();
      if (el.setPointerCapture) { try { el.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ } }
    });
    el.addEventListener('pointermove', (e) => move(e.pointerId, e.clientX, e.clientY));
    const release = (e) => {
      if (el.hasPointerCapture && el.releasePointerCapture) {
        try { if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      }
    };
    el.addEventListener('pointerup', (e) => { move(e.pointerId, e.clientX, e.clientY); end(e.pointerId); release(e); });
    el.addEventListener('pointercancel', (e) => { cancel(e.pointerId); release(e); });
    el.addEventListener('lostpointercapture', (e) => { if (active && active.id === e.pointerId) cancel(e.pointerId); });
  } else {
    el.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; if (begin(t.identifier, t.clientX, t.clientY)) e.preventDefault(); }, { passive: false });
    el.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) move(t.identifier, t.clientX, t.clientY); if (active) e.preventDefault(); }, { passive: false });
    el.addEventListener('touchend', (e) => { for (const t of e.changedTouches) end(t.identifier); });
    el.addEventListener('touchcancel', () => cancel());
    el.addEventListener('mousedown', (e) => {
      if (!begin('mouse', e.clientX, e.clientY)) return;
      const mm = (ev) => move('mouse', ev.clientX, ev.clientY);
      const mu = () => { end('mouse'); window.removeEventListener('mousemove', mm); window.removeEventListener('mouseup', mu); };
      window.addEventListener('mousemove', mm); window.addEventListener('mouseup', mu);
    });
  }
  window.addEventListener('blur', () => cancel());
  return { get active() { return !!active; }, cancel: () => cancel() };
}
