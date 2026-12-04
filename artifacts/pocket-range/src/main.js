import { Button } from './components/Button.js';
import { SegmentedControl } from './components/SegmentedControl.js';
import { Slider } from './components/Slider.js';
import { MetricCard } from './components/MetricCard.js';
import { Chip } from './components/Chip.js';
import { BottomSheet } from './components/BottomSheet.js';
import { Toast } from './components/Toast.js';
import { createRangeRenderer, TARGETS } from './range/RangeRenderer.js';
import { simulateShot } from './simulation/shot.js';
import { attachSwipe } from './input/SwipeGesture.js';
import { createShotPlayer } from './shot/ShotPlayer.js';
import { ResultCard } from './ui/ResultCard.js';
import { SessionView } from './ui/SessionView.js';
import { createSessionStore } from './session/SessionStore.js';

const $ = (id) => document.getElementById(id);
const h = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};
const ICON = {
  replay: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></svg>',
  hit: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="17" r="3"/><path d="M12 12V4M8 8l4-4 4 4"/></svg>',
  help: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6"/><circle cx="12" cy="17" r="0.6" fill="currentColor"/></svg>',
  controls: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  session: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19V11M12 19V5M19 19v-6"/></svg>',
  chevron: '<svg class="disclosure__chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
};

const CLUBS = [
  { value: 'wedge', label: 'Wedge', max: 110 },
  { value: 'iron', label: '7 Iron', max: 170 },
  { value: 'driver', label: 'Driver', max: 270 },
];
const SHAPES = [
  { value: 'draw', label: 'Draw', shape: -0.6 },
  { value: 'straight', label: 'Straight', shape: 0 },
  { value: 'fade', label: 'Fade', shape: 0.6 },
];
const fmtAim = (v) => (Math.abs(v) < 0.25 ? 'Centre' : `${Math.abs(v)}\u00B0 ${v < 0 ? 'L' : 'R'}`);
const fmtShape = (v) => (Math.abs(v) < 0.05 ? 'Straight' : `${v < 0 ? 'Draw' : 'Fade'} ${Math.round(Math.abs(v) * 100)}`);
const reducedMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const reducedMotion = () => !!(reducedMQ && reducedMQ.matches);

const sessionStore = createSessionStore();
const manual = { club: 'iron', power: 75, aimDeg: 0, shapeKey: 'straight' };
let lastInputs = sessionStore.getSnapshot().shots.at(-1)?.inputs ?? null;

const toast = Toast({ mount: $('toasts') });
const sheetsMount = $('sheets');

/* ---------- Canvas ---------- */
const canvas = $('range-canvas');
const stage = $('stage');
const renderer = createRangeRenderer(canvas);
document.addEventListener('pocket-range:theme-change', () => renderer && renderer.refreshPalette());
const nearestTarget = (yd) => TARGETS.reduce((a, t) => (Math.abs(t.yards - yd) < Math.abs(a.yards - yd) ? t : a)).yards;
const manualInputs = () => ({ power: manual.power, aimDeg: manual.aimDeg, shape: SHAPES.find((s) => s.value === manual.shapeKey).shape, club: manual.club });
const syncAimPreview = () => {
  if (!renderer) return;
  const c = CLUBS.find((x) => x.value === manual.club);
  renderer.setState({ aimDeg: manual.aimDeg, focusYards: nearestTarget((c.max * manual.power) / 100) });
};

if (!renderer) {
  canvas.hidden = true;
  $('range-fallback').hidden = false;
  $('hint').hidden = true;
} else {
  const fit = () => { const r = stage.getBoundingClientRect(); renderer.resize(r.width, r.height); };
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(stage);
  else window.addEventListener('resize', fit);
  fit();
  syncAimPreview();
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onScheme = () => renderer.refreshPalette();
    mq.addEventListener ? mq.addEventListener('change', onScheme) : mq.addListener && mq.addListener(onScheme);
  }
}

/* ---------- Live readout + result card ---------- */
const readout = h('div', 'readout');
readout.hidden = true;
readout.setAttribute('aria-hidden', 'true');
const rv = {};
['Power', 'Aim', 'Shape'].forEach((k) => {
  const item = h('span', 'readout__item');
  rv[k] = h('span', 'readout__v', '\u2014');
  item.append(h('span', 'readout__k', k.toUpperCase()), rv[k]);
  readout.append(item);
});
stage.append(readout);
const result = ResultCard({ mount: stage });

/* ---------- Shot pipeline ---------- */
let pulseUntil = 0;
let impactDuration = 0;
const player = createShotPlayer({
  reducedMotion,
  onFrame: (shot, t, done) => {
    if (!renderer) return;
    const k = reducedMotion() || !impactDuration ? 0 : Math.max(0, 1 - t / impactDuration);
    if (done) renderer.setState({ flight: null, landed: shot, pulse: 0 });
    else renderer.setState({ flight: { frames: shot.frames, t }, pulse: k });
  },
  onDone: (shot) => {
    stage.classList.remove('is-airborne');
    result.show(shot, { replay: shot._replay });
    if (!shot._replay) { sessionStore.record(shot.inputs); updateSession(); }
    setBusy(false);
  },
});

function impact() {
  impactDuration = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-pulse')) || 0) / 1000;
  stage.classList.add('is-impact');
  clearTimeout(pulseUntil);
  const holdMs = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-impact')) || 0;
  pulseUntil = setTimeout(() => stage.classList.remove('is-impact'), reducedMotion() ? 0 : holdMs);
  try { if (navigator.vibrate) navigator.vibrate(12); } catch (_) { /* unsupported */ }
}

function launch(inputs, replay = false) {
  if (player.playing) return;
  let shot;
  try { shot = simulateShot(inputs); } catch (err) { toast.show('That shot could not be simulated. Try again.'); return; }
  shot._replay = replay;
  if (!replay) lastInputs = { ...shot.inputs };
  renderer && renderer.setState({ preview: null, drag: null, landed: null, focusYards: shot.targetYards ?? nearestTarget(shot.carry) });
  result.hide();
  setBusy(true);
  stage.classList.add('is-airborne');
  impact();
  player.play(shot);
}

/* ---------- Gesture ---------- */
if (renderer) {
  const showReadout = (r) => {
    readout.hidden = false;
    readout.classList.toggle('is-invalid', !r || !r.valid);
    if (!r || !r.valid) { rv.Power.textContent = '\u2014'; rv.Aim.textContent = '\u2014'; rv.Shape.textContent = '\u2014'; return; }
    rv.Power.textContent = `${r.power}%`;
    rv.Aim.textContent = fmtAim(r.aimDeg);
    rv.Shape.textContent = fmtShape(r.shape);
  };
  let pending = 0, latest = null;
  const flushPreview = () => {
    pending = 0;
    if (!latest) return;
    const { points, r } = latest;
    let preview = null;
    if (r && r.valid) {
      try { preview = simulateShot({ power: r.power, aimDeg: r.aimDeg, shape: r.shape, club: manual.club }).frames; } catch (_) { preview = null; }
    }
    renderer.setState({ drag: points.slice(), preview });
  };
  const raf = window.requestAnimationFrame ? (f) => window.requestAnimationFrame(f) : (f) => setTimeout(f, 16);
  const endDrag = () => { stage.classList.remove('is-dragging'); readout.hidden = true; latest = null; renderer.setState({ drag: null, preview: null }); };
  attachSwipe(canvas, {
    getBall: () => renderer.getBall(),
    canStart: () => !player.playing,
    onStart: (p) => { stage.classList.add('is-dragging'); renderer.setState({ drag: [p], landed: null }); showReadout(null); },
    onMove: (points, r) => { showReadout(r); latest = { points, r }; if (!pending) pending = raf(flushPreview); },
    onEnd: (r) => { endDrag(); launch({ power: r.power, aimDeg: r.aimDeg, shape: r.shape, club: manual.club }); },
    onCancel: (why) => {
      endDrag();
      syncAimPreview();
      if (why === 'short') toast.show('Too short to count. Drag up from the ball and let go.');
    },
  });
}

/* ---------- Header ---------- */
const sessionChip = Chip({ label: '0 shots', tone: 'neutral', dot: true });
$('header-meta').append(sessionChip.el);

/* ---------- Dock metrics ---------- */
const dockShots = MetricCard({ label: 'Shots', value: 0, compact: true });
const dockBest = MetricCard({ label: 'Best carry', unit: 'yd', compact: true });
const dockAvg = MetricCard({ label: 'Avg carry', unit: 'yd', compact: true });
const sessionBtn = Button({ label: 'Open session details', iconOnly: true, icon: ICON.chevron, variant: 'ghost', controls: 'sheet-session', expanded: false });
sessionBtn.querySelector('svg').style.transform = 'rotate(180deg)';
$('dock-metrics').append(dockShots.el, dockBest.el, dockAvg.el, sessionBtn);

/* ---------- Help sheet ---------- */
const helpBody = h('div', 'sheet__body');
const helpBadge = h('div', 'row row--between');
helpBadge.append(h('p', 'prose', 'A quiet range for a short break.'), Chip({ label: 'Phase 5', tone: 'accent' }).el);
const steps = h('ol', 'steps');
[
  'Put your thumb on the ball and drag upward. Longer drags hit harder.',
  'Lean the drag left or right to aim. Bow it into a curve to draw (bends left) or fade (bends right).',
  'While you drag, the dashed path and POWER / AIM / SHAPE readout show the shot you are about to hit. Drag back down or barely move to cancel.',
  'Prefer buttons? Controls has Power, Aim, Shape and a Hit button that make exactly the same shots. Replay reruns your last shot, unchanged and uncounted.',
].forEach((s) => steps.append(h('li', '', s)));
const helpNotice = h('div', 'notice');
helpNotice.append(
  h('strong', '', 'Simulated, not real golf physics'),
  h('span', '', 'Carry, offline and points use a simple deterministic model, not real golf physics. Session totals cover all shots since Reset; the last 20 shots are saved on this device when browser storage is available. Session shows any saving errors. Drag its handle or use Expand and Collapse to view your dispersion and last 10 shots.'),
);
helpBody.append(helpBadge, steps, helpNotice);
const helpSheet = BottomSheet({ id: 'sheet-help', title: 'How the range works', content: helpBody, mount: sheetsMount, onOpenChange: (o) => helpBtn.setAttribute('aria-expanded', String(o)) });
helpBody.append(h('p', 'prose', import.meta.env.PROD
  ? 'After one online visit, this published build can work offline when your browser allows it. To install, use your browser’s Add to Home Screen or Install option if offered. Clearing site data removes the offline copy and saved shots.'
  : 'Offline caching is enabled in the published build, not this live development preview. Install options depend on your browser. Saved shots stay in this browser; clearing site data removes them.'));

/* ---------- Controls sheet ---------- */
const ctrlBody = h('div', 'sheet__body');
const clubSeg = SegmentedControl({
  label: 'Club', options: CLUBS, value: manual.club,
  onChange: (v) => { manual.club = v; powerSl.set(manual.power); syncAimPreview(); },
});
const powerSl = Slider({
  label: 'Power', min: 5, max: 100, step: 1, value: manual.power,
  format: (v) => `${v}%  \u00B7  ${Math.round((CLUBS.find((c) => c.value === manual.club).max * v) / 100)} yd simulated`,
  onInput: (v) => { manual.power = v; syncAimPreview(); },
});
const aimSl = Slider({
  label: 'Aim', min: -20, max: 20, step: 0.5, value: 0,
  format: (v) => (v === 0 ? 'Centre' : `${Math.abs(v)}\u00B0 ${v < 0 ? 'left' : 'right'}`),
  onInput: (v) => { manual.aimDeg = v; syncAimPreview(); },
});
const shapeSeg = SegmentedControl({ label: 'Shape', options: SHAPES, value: manual.shapeKey, onChange: (v) => { manual.shapeKey = v; } });
const hitBtn = Button({
  label: 'Hit', variant: 'primary', icon: ICON.hit,
  onClick: () => { controlsSheet.close(); launch(manualInputs()); },
});
const ctrlReplay = Button({ label: 'Replay last', icon: ICON.replay, disabled: true, onClick: () => { controlsSheet.close(); replay(); } });
const hitRow = h('div', 'hit-row');
hitRow.append(ctrlReplay, hitBtn);
const ctrlNote = h('p', 'prose', 'These make the same simulated shots as the swipe. Controls close when you hit; the result is announced when the ball lands.');
ctrlBody.append(clubSeg.el, powerSl.el, aimSl.el, shapeSeg.el, hitRow, ctrlNote);
const controlsSheet = BottomSheet({ id: 'sheet-controls', title: 'Controls', content: ctrlBody, mount: sheetsMount, onOpenChange: (o) => ctrlBtn.setAttribute('aria-expanded', String(o)) });

/* ---------- Session sheet ---------- */
const sessionView = SessionView({
  onReset: () => {
    if (player.playing) {
      toast.show('Let the current shot land before resetting the session.');
      return;
    }
    const snapshot = sessionStore.reset();
    lastInputs = null;
    result.hide();
    renderer && renderer.setState({ landed: null, flight: null, preview: null, drag: null });
    updateSession();
    setBusy(false);
    sessionSheet.el.querySelector('.sheet__handle')?.focus();
    toast.show(snapshot.storageMessage.startsWith('Saved')
      ? 'Session reset. Saved shots and totals cleared.'
      : snapshot.storageMessage);
  },
});
const sessionSheet = BottomSheet({
  id: 'sheet-session', title: 'This session', content: sessionView.el, mount: sheetsMount, snapPoints: true,
  onOpenChange: (o) => { sesBtn.setAttribute('aria-expanded', String(o)); sessionBtn.setAttribute('aria-expanded', String(o)); },
});

function updateSession() {
  const snapshot = sessionStore.getSnapshot();
  const n = snapshot.total;
  sessionChip.setLabel(`${n} shot${n === 1 ? '' : 's'}`);
  dockShots.update({ value: n });
  dockBest.update({ value: snapshot.best?.toFixed(1) ?? null });
  dockAvg.update({ value: snapshot.average?.toFixed(1) ?? null });
  sessionView.update(snapshot);
}

/* ---------- Action bar (thumb zone) ---------- */
const helpBtn = Button({ label: 'Help', icon: ICON.help, iconOnly: true, controls: 'sheet-help', expanded: false, onClick: (e) => helpSheet.toggle(e.currentTarget) });
const ctrlBtn = Button({ label: 'Controls', icon: ICON.controls, controls: 'sheet-controls', expanded: false, onClick: (e) => controlsSheet.toggle(e.currentTarget) });
const replayBtn = Button({ label: 'Replay', icon: ICON.replay, disabled: true, onClick: () => replay() });
const sesBtn = Button({ label: 'Session', icon: ICON.session, controls: 'sheet-session', expanded: false, onClick: (e) => sessionSheet.toggle(e.currentTarget) });
sessionBtn.addEventListener('click', (e) => sessionSheet.toggle(e.currentTarget));
$('actions').append(helpBtn, ctrlBtn, replayBtn, sesBtn);

function replay() {
  if (!lastInputs || player.playing) return;
  launch({ ...lastInputs }, true);
}
function setBusy(busy) {
  hitBtn.disabled = busy || !renderer;
  replayBtn.disabled = busy || !lastInputs;
  ctrlReplay.disabled = busy || !lastInputs;
}
if (!renderer) { hitBtn.disabled = true; }
updateSession();
setBusy(false);
if (lastInputs && renderer) {
  const restored = simulateShot(lastInputs);
  renderer.setState({ landed: restored, focusYards: restored.targetYards ?? nearestTarget(restored.carry) });
  result.show(restored);
}

// expose dock height for toast placement
const dock = document.querySelector('.dock');
const setDockH = () => document.documentElement.style.setProperty('--dock-h', `${dock.offsetHeight}px`);
setDockH();
if ('ResizeObserver' in window) new ResizeObserver(setDockH).observe(dock);
else window.addEventListener('resize', setDockH);
