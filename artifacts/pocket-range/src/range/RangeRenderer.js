/**
 * RangeRenderer — pure Canvas 2D scene. No DOM UI here; it only reads palette tokens
 * from CSS custom properties and draws. Phase 1: static scene + aim preview line.
 */
export const TARGETS = [
  { yards: 50, lateral: -9, radius: 6 },
  { yards: 100, lateral: 11, radius: 8 },
  { yards: 150, lateral: -13, radius: 10 },
  { yards: 200, lateral: 8, radius: 12 },
  { yards: 250, lateral: -4, radius: 14 },
];

const PALETTE_KEYS = ['sky', 'haze', 'turf', 'turf-alt', 'rough', 'green', 'green-edge', 'line', 'label', 'mat', 'ball', 'flag', 'aim'];
const DEPTH = 70; // yards at which apparent size halves
const FAR = 300;

export function createRangeRenderer(canvas) {
  const ctx = canvas.getContext && canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;

  let palette = {};
  let fontFamily = 'sans-serif';
  let labelSize = 11;
  let w = 0, h = 0, dpr = 1;
  let state = { aimDeg: 0, focusYards: null };
  let frame = 0;

  function readTokens() {
    const cs = getComputedStyle(document.documentElement);
    palette = {};
    for (const k of PALETTE_KEYS) palette[k] = cs.getPropertyValue(`--range-${k}`).trim() || '#777';
    fontFamily = cs.getPropertyValue('--font-mono').trim() || 'monospace';
    labelSize = parseFloat(cs.getPropertyValue('--fs-canvas-label')) || 11;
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

    ctx.font = `600 ${labelSize}px ${fontFamily}`;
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

    // aim preview line
    drawAim();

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
    const br = Math.max(6, Math.min(w, h) * 0.018);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(tee.x + br * 0.3, tee.y + br * 0.75, br * 1.05, br * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = palette.ball;
    ctx.beginPath(); ctx.arc(tee.x, tee.y, br, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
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
    ctx.fillStyle = palette.label;
    ctx.globalAlpha = focused ? 1 : 0.85;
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
    setState(next) { state = { ...state, ...next }; schedule(); },
    refreshPalette() { readTokens(); schedule(); },
  };
}
