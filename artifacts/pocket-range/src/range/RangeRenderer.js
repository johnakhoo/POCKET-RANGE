/**
 * RangeRenderer — pure Canvas 2D scene. No DOM UI here; it only reads palette tokens
 * from CSS custom properties and draws. Phase 2: scene, aim line, live
 * path preview, progressive flight + tracer, landing spot and impact pulse.
 */
import { TARGETS } from '../simulation/shot.js';
import { sampleAt } from '../shot/ShotPlayer.js';
export { TARGETS };

const PALETTE_KEYS = ['sky', 'haze', 'turf', 'turf-alt', 'rough', 'green', 'green-edge', 'line', 'label', 'label-bg', 'ball-shadow', 'ball-shade', 'flight-shadow', 'mat', 'ball', 'flag', 'aim', 'tracer', 'preview', 'landing'];
const DEPTH = 70; // yards at which apparent size halves
const FAR = 300;

export function createRangeRenderer(canvas) {
  const ctx = canvas.getContext && canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;

  let palette = {};
  let fontFamily = 'sans-serif';
  let labelSize = 11;
  let labelWeight = 700, labelPadX = 4, labelPadY = 2;
  let w = 0, h = 0, dpr = 1;
  let state = { aimDeg: 0, focusYards: null, preview: null, drag: null, flight: null, landed: null, pulse: 0 };
  let frame = 0;

  function readTokens() {
    const cs = getComputedStyle(document.documentElement);
    palette = {};
    for (const k of PALETTE_KEYS) palette[k] = cs.getPropertyValue(`--range-${k}`).trim() || '#777';
    fontFamily = cs.getPropertyValue('--font-mono').trim() || 'monospace';
    labelSize = parseFloat(cs.getPropertyValue('--fs-canvas-label')) || 11;
    labelWeight = parseFloat(cs.getPropertyValue('--fw-bold')) || 700;
    labelPadX = parseFloat(cs.getPropertyValue('--range-label-pad-x')) || 0;
    labelPadY = parseFloat(cs.getPropertyValue('--range-label-pad-y')) || 0;
  }

  function resize(cssW, cssH) {
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    w = Math.max(1, Math.round(cssW));
    h = Math.max(1, Math.round(cssH));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    schedule();
  }

  // projection: yards downrange -> screen
  const geo = () => {
    const horizon = h * 0.2;
    const tee = h * 0.86;
    const halfW = w * 0.62; // half-width of fairway (in px) at the tee for 40 yards
    return { horizon, tee, halfW, cx: w / 2 };
  };
  const scaleAt = (yd) => 1 / (1 + yd / DEPTH);
  function project(yd, lat) {
    const g = geo();
    const s = scaleAt(yd);
    const sFar = scaleAt(FAR);
    const t = (s - sFar) / (1 - sFar);
    return { x: g.cx + (lat / 40) * g.halfW * s, y: g.horizon + (g.tee - g.horizon) * t, s };
  }

  function draw() {
    frame = 0;
    if (!w || !h) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = geo();

    // sky + haze band
    ctx.fillStyle = palette.sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = palette.haze;
    ctx.fillRect(0, g.horizon - h * 0.035, w, h * 0.035);
    // distant tree line: soft irregular silhouette, deterministic
    ctx.fillStyle = palette.rough;
    ctx.beginPath();
    ctx.moveTo(0, g.horizon);
    for (let x = 0; x <= w; x += 6) {
      const n = Math.sin(x * 0.045) * 2.2 + Math.sin(x * 0.13 + 1.7) * 1.4 + Math.sin(x * 0.021) * 3;
      ctx.lineTo(x, g.horizon - 6 - n);
    }
    ctx.lineTo(w, g.horizon);
    ctx.closePath();
    ctx.fill();

    // rough ground
    ctx.fillStyle = palette.rough;
    ctx.fillRect(0, g.horizon, w, h - g.horizon);

    // mowed fairway with stripes, bounded by +/-60 yards
    const stripe = 10;
    for (let yd = 0; yd < FAR; yd += stripe) {
      const a = project(yd, -60), b = project(yd, 60);
      const c = project(yd + stripe, 60), d = project(yd + stripe, -60);
      ctx.fillStyle = (yd / stripe) % 2 ? palette['turf-alt'] : palette.turf;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
    }
    // also below tee to canvas bottom
    const t0l = project(0, -60), t0r = project(0, 60);
    ctx.fillStyle = palette.turf;
    ctx.beginPath();
    ctx.moveTo(t0l.x, t0l.y); ctx.lineTo(t0r.x, t0r.y);
    ctx.lineTo(t0r.x + (t0r.x - g.cx) * 0.4, h); ctx.lineTo(t0l.x - (g.cx - t0l.x) * 0.4, h);
    ctx.closePath(); ctx.fill();

    // centre line + distance arcs
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 6]);
    ctx.beginPath();
    const c0 = project(0, 0), c1 = project(FAR, 0);
    ctx.moveTo(c0.x, c0.y); ctx.lineTo(c1.x, c1.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = `${labelWeight} ${labelSize}px ${fontFamily}`;
    ctx.textBaseline = 'middle';
    for (const t of TARGETS) {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = palette.line;
      ctx.beginPath();
      for (let lat = -60; lat <= 60; lat += 4) {
        const p = project(t.yards, lat);
        lat === -60 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // greens, far to near
    for (const t of [...TARGETS].reverse()) drawGreen(t);

    // aim line (hidden while a live preview or flight owns the view)
    if (!state.preview && !state.flight) drawAim();
    if (state.landed) drawLanding(state.landed);
    if (state.preview) drawPath(state.preview, null, palette.preview, [4, 5]);

    // tee mat + ball
    const tee = project(0, 0);
    const matW = Math.min(w * 0.34, 150), matH = matW * 0.36;
    ctx.fillStyle = palette.mat;
    roundRect(tee.x - matW / 2, tee.y - matH * 0.15, matW, matH, 6);
    ctx.fill();
    ctx.strokeStyle = palette.line;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(tee.x - matW * 0.38, tee.y + matH * 0.35); ctx.lineTo(tee.x + matW * 0.38, tee.y + matH * 0.35);
    ctx.stroke();
    ctx.globalAlpha = 1;
    const br = ballR();
    if (state.flight) {
      drawFlight();
      if (state.pulse > 0) drawPulse(tee, br, state.pulse);
      return;
    }
    if (state.drag) drawDrag(tee, br);
    ctx.fillStyle = palette['ball-shadow'];
    ctx.beginPath(); ctx.ellipse(tee.x + br * 0.3, tee.y + br * 0.75, br * 1.05, br * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = palette.ball;
    ctx.beginPath(); ctx.arc(tee.x, tee.y, br, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = palette['ball-shade'];
    ctx.beginPath(); ctx.arc(tee.x + br * 0.25, tee.y + br * 0.25, br * 0.7, 0, Math.PI * 2); ctx.fill();
  }

  function drawGreen(t) {
    const p = project(t.yards, t.lateral);
    const focused = state.focusYards === t.yards;
    const rx = (t.radius / 40) * geo().halfW * p.s;
    const ry = rx * (0.22 + 0.3 * p.s);
    ctx.fillStyle = palette.green;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = palette['green-edge'];
    ctx.lineWidth = focused ? 2 : 1;
    ctx.globalAlpha = focused ? 1 : 0.55;
    ctx.stroke();
    // inner ring
    ctx.globalAlpha = focused ? 0.7 : 0.3;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * 0.5, ry * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    // pin
    const pinH = Math.max(10, 46 * p.s);
    ctx.strokeStyle = palette.label;
    ctx.lineWidth = Math.max(1, 1.6 * p.s + 0.4);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - pinH); ctx.stroke();
    ctx.fillStyle = palette.flag;
    const fw = Math.max(5, 14 * p.s), fh = fw * 0.65;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - pinH); ctx.lineTo(p.x + fw, p.y - pinH + fh / 2); ctx.lineTo(p.x, p.y - pinH + fh); ctx.closePath(); ctx.fill();
    // label
    const label = String(t.yards);
    const side = t.lateral < 0 ? -1 : 1;
    const lx = p.x + side * (rx + 8);
    ctx.textAlign = side < 0 ? 'right' : 'left';
    const labelW = ctx.measureText(label).width;
    ctx.fillStyle = palette['label-bg'];
    ctx.fillRect((side < 0 ? lx - labelW : lx) - labelPadX, p.y - labelSize / 2 - labelPadY,
      labelW + 2 * labelPadX, labelSize + 2 * labelPadY);
    ctx.fillStyle = palette.label;
    ctx.fillText(label, lx, p.y);
    ctx.globalAlpha = 1;
  }

  function drawAim() {
    const rad = (state.aimDeg * Math.PI) / 180;
    const reach = state.focusYards ?? 150;
    ctx.strokeStyle = palette.aim;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    for (let yd = 4; yd <= reach; yd += 4) {
      const p = project(yd, Math.tan(rad) * yd);
      yd === 4 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    const end = project(reach, Math.tan(rad) * reach);
    ctx.strokeStyle = palette.flag;
    ctx.lineWidth = 1.5;
    const r = 5;
    ctx.beginPath();
    ctx.moveTo(end.x - r, end.y); ctx.lineTo(end.x + r, end.y);
    ctx.moveTo(end.x, end.y - r); ctx.lineTo(end.x, end.y + r);
    ctx.stroke();
  }

  const ballR = () => Math.max(6, Math.min(w, h) * 0.018);
  const toScreen = (f) => { const p = project(Math.max(0, f.y), f.x); return { x: p.x, y: p.y - f.z * (geo().halfW / 40) * p.s, gy: p.y, s: p.s }; };

  function drawPath(frames, upto, color, dash) {
    const n = upto ? upto.i + 1 : frames.length;
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash(dash || []);
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const p = toScreen(frames[i]); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
    if (upto) { const p = toScreen(upto); ctx.lineTo(p.x, p.y); }
    ctx.stroke();
    ctx.setLineDash([]);
    // ground shadow track
    ctx.globalAlpha = 0.25; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < n; i += 3) { const p = toScreen(frames[i]); i ? ctx.lineTo(p.x, p.gy) : ctx.moveTo(p.x, p.gy); }
    ctx.stroke(); ctx.globalAlpha = 1;
    if (!upto) { const e = toScreen(frames[frames.length - 1]); ring(e.x, e.y, 4, color); }
  }

  function ring(x, y, r, color) { ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); }

  function drawFlight() {
    const { frames, t, tracer } = state.flight;
    const at = sampleAt(frames, t);
    if (!at) return;
    if (tracer !== false) drawPath(frames, at, palette.tracer);
    const p = toScreen(at);
    const r = Math.max(2.5, ballR() * (0.35 + 0.65 * p.s));
    ctx.fillStyle = palette['flight-shadow'];
    ctx.beginPath(); ctx.ellipse(p.x, p.gy, r, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = palette.ball;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }

  function drawLanding(l) {
    if (l.frames && !state.flight) drawPath(l.frames, l.frames[l.frames.length - 1] && { ...l.frames[l.frames.length - 1], i: l.frames.length - 1 }, palette.tracer);
    const p = project(Math.max(0, l.carry), l.offline);
    const r = Math.max(4, 12 * p.s + 3);
    ctx.fillStyle = palette.landing;
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.6, r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = palette.landing; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.6, r * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
    if (!state.flight) {
      const br = Math.max(2.5, ballR() * (0.35 + 0.65 * p.s));
      ctx.fillStyle = palette.ball;
      ctx.beginPath(); ctx.arc(p.x, p.y - br * 0.5, br, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawDrag(tee, br) {
    const d = state.drag;
    if (!d || d.length < 2) return;
    ctx.strokeStyle = palette.flag; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    d.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke(); ctx.globalAlpha = 1;
    ring(tee.x, tee.y, br * 2.4, palette.flag);
    const e = d[d.length - 1];
    ctx.fillStyle = palette.flag;
    ctx.beginPath(); ctx.arc(e.x, e.y, 5, 0, Math.PI * 2); ctx.fill();
  }

  function drawPulse(tee, br, k) {
    ctx.globalAlpha = Math.max(0, k);
    ring(tee.x, tee.y, br * (1.4 + (1 - k) * 3), palette.flag);
    ctx.globalAlpha = 1;
  }

  function roundRect(x, y, rw, rh, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, rw, rh, r); return; }
    ctx.rect(x, y, rw, rh);
  }

  function schedule() {
    if (frame) return;
    frame = (window.requestAnimationFrame || ((f) => setTimeout(f, 16)))(draw);
  }

  readTokens();
  return {
    resize,
    /** Ball on the tee in CSS px, relative to the canvas. */
    getBall() { if (!w || !h) return null; const p = project(0, 0); return { x: p.x, y: p.y, r: ballR() }; },
    setState(next) { state = { ...state, ...next }; schedule(); },
    refreshPalette() { readTokens(); schedule(); },
  };
}
