import { Button } from './components/Button.js';
import { SegmentedControl } from './components/SegmentedControl.js';
import { Slider } from './components/Slider.js';
import { MetricCard } from './components/MetricCard.js';
import { Chip } from './components/Chip.js';
import { BottomSheet } from './components/BottomSheet.js';
import { Toast } from './components/Toast.js';
import { createRangeRenderer } from './range/RangeRenderer.js';

const $ = (id) => document.getElementById(id);
const h = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};
const ICON = {
  help: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6"/><circle cx="12" cy="17" r="0.6" fill="currentColor"/></svg>',
  controls: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  session: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19V11M12 19V5M19 19v-6"/></svg>',
  chevron: '<svg class="disclosure__chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
};

const CLUBS = [
  { value: 'wedge', label: 'Wedge', carry: 100 },
  { value: 'iron', label: '7 Iron', carry: 150 },
  { value: 'driver', label: 'Driver', carry: 250 },
];

// Phase 1 session: honest, empty, in-memory only.
const session = { shots: 0, startedAt: new Date() };
const preview = { club: 'iron', aimDeg: 0 };

const toast = Toast({ mount: $('toasts') });
const sheetsMount = $('sheets');

/* ---------- Canvas ---------- */
const canvas = $('range-canvas');
const stage = $('stage');
const renderer = createRangeRenderer(canvas);
if (!renderer) {
  canvas.hidden = true;
  $('range-fallback').hidden = false;
  $('hint').hidden = true;
} else {
  const fit = () => { const r = stage.getBoundingClientRect(); renderer.resize(r.width, r.height); };
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(stage);
  else window.addEventListener('resize', fit);
  fit();
  renderer.setState({ focusYards: 150, aimDeg: 0 });
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onScheme = () => renderer.refreshPalette();
    mq.addEventListener ? mq.addEventListener('change', onScheme) : mq.addListener && mq.addListener(onScheme);
  }
}

// Swipe detection only (no physics in Phase 1).
let swipe = null;
stage.addEventListener('pointerdown', (e) => { swipe = { y: e.clientY, x: e.clientX, t: performance.now() }; });
stage.addEventListener('pointerup', (e) => {
  if (!swipe) return;
  const dy = swipe.y - e.clientY, dx = Math.abs(e.clientX - swipe.x);
  swipe = null;
  if (dy > 40 && dy > dx) toast.show('Swipe read. Ball flight arrives in Phase 2, so nothing was recorded.', { tone: 'accent' });
  else if (dy < 40 && dx < 10) toast.show('Swipe upward from the ball to hit. Shots unlock in Phase 2.');
});
stage.addEventListener('pointercancel', () => { swipe = null; });

/* ---------- Header ---------- */
const sessionChip = Chip({ label: '0 shots', tone: 'neutral', dot: true });
$('header-meta').append(sessionChip.el);

/* ---------- Dock metrics (honest zero state) ---------- */
const dockShots = MetricCard({ label: 'Shots', value: 0, compact: true });
const dockBest = MetricCard({ label: 'Best carry', compact: true });
const dockAvg = MetricCard({ label: 'Avg carry', compact: true });
const sessionBtn = Button({ label: 'Open session details', iconOnly: true, icon: ICON.chevron, variant: 'ghost', controls: 'sheet-session', expanded: false });
sessionBtn.querySelector('svg').style.transform = 'rotate(180deg)';
$('dock-metrics').append(dockShots.el, dockBest.el, dockAvg.el, sessionBtn);

/* ---------- Help sheet ---------- */
const helpBody = h('div', 'sheet__body');
const helpBadge = h('div', 'row row--between');
helpBadge.append(h('p', 'prose', 'A quiet range for a short break.'), Chip({ label: 'Phase 1', tone: 'accent' }).el);
const steps = h('ol', 'steps');
[
  'Hold the phone in one hand. Everything you need sits under your thumb.',
  'Pick a club and aim in Controls. The dashed line previews your line to the target.',
  'Swipe up from the ball to hit. In this phase the swipe is read, but no shot is simulated.',
].forEach((s) => steps.append(h('li', '', s)));
const helpNotice = h('div', 'notice');
helpNotice.append(
  h('strong', '', 'What works today'),
  h('span', '', 'Range view, club and aim preview, empty session. Ball flight, replays, saved sessions, the kit page and offline play come in later phases.'),
);
helpBody.append(helpBadge, steps, helpNotice);
const helpSheet = BottomSheet({ id: 'sheet-help', title: 'How the range works', content: helpBody, mount: sheetsMount, onOpenChange: (o) => helpBtn.setAttribute('aria-expanded', String(o)) });

/* ---------- Controls sheet ---------- */
const ctrlBody = h('div', 'sheet__body');
const clubSeg = SegmentedControl({
  label: 'Club', options: CLUBS, value: preview.club,
  onChange: (v) => {
    preview.club = v;
    const c = CLUBS.find((x) => x.value === v);
    renderer && renderer.setState({ focusYards: c.carry });
    toast.show(`${c.label} selected. Aim line now runs to the ${c.carry} yard green.`);
  },
});
const aim = Slider({
  label: 'Aim', min: -12, max: 12, step: 1, value: 0,
  format: (v) => (v === 0 ? 'Centre' : `${Math.abs(v)}\u00B0 ${v < 0 ? 'left' : 'right'}`),
  onInput: (v) => { preview.aimDeg = v; renderer && renderer.setState({ aimDeg: v }); },
});
const resetRow = h('div', 'row');
resetRow.append(Button({
  label: 'Reset aim', variant: 'quiet',
  onClick: () => { aim.set(0); preview.aimDeg = 0; renderer && renderer.setState({ aimDeg: 0 }); toast.show('Aim reset to centre.'); },
}));

// Collapsible advanced preview
const disc = h('div', 'disclosure');
const discPanel = h('div', 'disclosure__panel');
discPanel.id = 'ctrl-advanced';
discPanel.hidden = true;
const discBtn = Button({ label: 'Shot shaping', variant: 'ghost', icon: ICON.chevron, controls: 'ctrl-advanced', expanded: false, className: 'disclosure__toggle' });
discBtn.append(discBtn.querySelector('.btn__icon')); // chevron on the right
discBtn.addEventListener('click', () => {
  const open = discPanel.hidden;
  discPanel.hidden = !open;
  discBtn.setAttribute('aria-expanded', String(open));
});
const shapeNote = h('div', 'notice');
shapeNote.append(h('strong', '', 'Not available until Phase 2'), h('span', '', 'Tempo and shape settings need ball flight to mean anything, so they stay off for now.'));
const tempo = Slider({ label: 'Tempo', min: 1, max: 5, value: 3, format: (v) => `${v} / 5` });
tempo.el.querySelector('input').disabled = true;
discPanel.append(shapeNote, tempo.el);
disc.append(discBtn, discPanel);

ctrlBody.append(clubSeg.el, aim.el, resetRow, disc);
const controlsSheet = BottomSheet({ id: 'sheet-controls', title: 'Controls', content: ctrlBody, mount: sheetsMount, onOpenChange: (o) => ctrlBtn.setAttribute('aria-expanded', String(o)) });

/* ---------- Session sheet ---------- */
const sesBody = h('div', 'sheet__body');
const sesGrid = h('div', 'metric-grid');
const started = session.startedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
[
  MetricCard({ label: 'Shots', value: 0 }),
  MetricCard({ label: 'Best carry', unit: 'yd' }),
  MetricCard({ label: 'Avg carry', unit: 'yd' }),
  MetricCard({ label: 'On green', unit: '%' }),
].forEach((m) => sesGrid.append(m.el));
const sesNote = h('div', 'notice');
sesNote.append(h('strong', '', `Session opened ${started}`), h('span', '', 'No shots yet. Dashes mean no data, not zero. This session lives only in this tab and is not saved.'));
sesBody.append(sesGrid, sesNote);
const sessionSheet = BottomSheet({
  id: 'sheet-session', title: 'This session', content: sesBody, mount: sheetsMount,
  onOpenChange: (o) => { sesBtn.setAttribute('aria-expanded', String(o)); sessionBtn.setAttribute('aria-expanded', String(o)); },
});

/* ---------- Action bar (thumb zone) ---------- */
const helpBtn = Button({ label: 'Help', icon: ICON.help, controls: 'sheet-help', expanded: false, onClick: (e) => helpSheet.toggle(e.currentTarget) });
const ctrlBtn = Button({ label: 'Controls', icon: ICON.controls, controls: 'sheet-controls', expanded: false, onClick: (e) => controlsSheet.toggle(e.currentTarget) });
const sesBtn = Button({ label: 'Session', icon: ICON.session, controls: 'sheet-session', expanded: false, onClick: (e) => sessionSheet.toggle(e.currentTarget) });
sessionBtn.addEventListener('click', (e) => sessionSheet.toggle(e.currentTarget));
$('actions').append(helpBtn, ctrlBtn, sesBtn);

// expose dock height for toast placement
const dock = document.querySelector('.dock');
const setDockH = () => document.documentElement.style.setProperty('--dock-h', `${dock.offsetHeight}px`);
setDockH();
if ('ResizeObserver' in window) new ResizeObserver(setDockH).observe(dock);
else window.addEventListener('resize', setDockH);
