import '../styles/kit.css';
import { Button } from '../components/Button.js';
import { SegmentedControl } from '../components/SegmentedControl.js';
import { Slider } from '../components/Slider.js';
import { MetricCard } from '../components/MetricCard.js';
import { Chip } from '../components/Chip.js';
import { BottomSheet } from '../components/BottomSheet.js';
import { Toast } from '../components/Toast.js';

const h = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

const COLOR_TOKENS = ['--c-paper', '--c-paper-raised', '--c-paper-sunk', '--c-ink', '--c-ink-soft', '--c-ink-faint',
  '--c-forest', '--c-forest-soft', '--c-on-forest', '--c-accent', '--c-accent-ink', '--c-on-accent', '--c-focus', '--c-line', '--c-line-strong', '--c-danger',
  '--range-sky', '--range-turf', '--range-turf-alt', '--range-rough', '--range-green', '--range-label', '--range-flag', '--range-tracer', '--range-landing'];
const SPACE_TOKENS = ['--sp-1', '--sp-2', '--sp-3', '--sp-4', '--sp-5', '--sp-6', '--sp-8', '--sp-10'];
const TYPE_TOKENS = ['--font-sans', '--font-mono', '--fs-2xs', '--fs-xs', '--fs-sm', '--fs-md', '--fs-lg', '--fs-xl', '--fs-canvas-label',
  '--fw-regular', '--fw-medium', '--fw-bold'];
const RADIUS_TOKENS = ['--r-xs', '--r-sm', '--r-md', '--r-lg', '--r-xl', '--r-pill'];
const MOTION_TOKENS = ['--dur-fast', '--dur-base', '--dur-slow', '--dur-toast', '--dur-pulse', '--dur-hint', '--ease-out', '--ease-in-out', '--ease-spring'];

const readVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '—';

function section(id, title, lede) {
  const s = h('section', 'kit-section');
  s.id = id;
  s.setAttribute('aria-labelledby', `${id}-h`);
  const head = h('header', 'kit-section__head');
  const t = h('h2', 'kit-section__title', title);
  t.id = `${id}-h`;
  head.append(t);
  if (lede) head.append(h('p', 'kit-section__lede', lede));
  s.append(head);
  return s;
}

function specimen(name, use, note) {
  const card = h('article', 'kit-spec');
  const head = h('div', 'kit-spec__head');
  head.append(h('h3', 'kit-spec__name', name), h('p', 'kit-spec__use', use));
  card.append(head);
  if (note) card.append(h('p', 'kit-spec__note', note));
  const grid = h('div', 'kit-states');
  card.append(grid);
  return { card, grid };
}

function stateCell(label, node, hint) {
  const c = h('div', 'kit-state');
  const tag = h('span', 'kit-state__label', label);
  const stage = h('div', 'kit-state__stage');
  stage.append(node);
  c.append(tag, stage);
  if (hint) c.append(h('span', 'kit-state__hint', hint));
  return c;
}

export async function mountKit({ root, theme, inspect }) {
  root.textContent = '';
  root.classList.add('kit-root');
  const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
  const cleanups = [];

  /* ---------- header ---------- */
  const header = h('header', 'kit-head');
  const back = h('a', 'kit-head__back', 'Range');
  back.href = base;
  back.setAttribute('aria-label', 'Back to Range');
  const brand = h('div', 'kit-head__brand');
  const self = h('a', 'kit-head__title', 'Kit');
  self.href = `${base}kit`;
  self.setAttribute('aria-current', 'page');
  brand.append(h('span', 'kit-head__eyebrow', 'Pocket Range'), self);
  const inspectBtn = Button({
    label: 'Inspect', variant: 'quiet', pressed: !!inspect?.enabled,
    onClick: () => { inspect?.toggle(); syncInspect(); },
  });
  function syncInspect() { inspectBtn.setAttribute('aria-pressed', String(!!inspect?.enabled)); }
  document.addEventListener('pocket-range:inspect-change', syncInspect);
  cleanups.push(() => document.removeEventListener('pocket-range:inspect-change', syncInspect));
  header.append(back, brand, inspectBtn);

  const main = h('main', 'kit-main');
  main.id = 'kit-main';
  const intro = h('div', 'kit-intro');
  intro.append(
    h('p', 'kit-intro__kicker', 'Instrument kit · live tokens'),
    h('h1', 'kit-intro__title', 'Every part of the range, laid flat.'),
    h('p', 'kit-intro__body', 'These are the same modules the Range screen imports. Tweak the theme below and every specimen, token and readout updates in place. Metric numbers here are demo data.'),
  );
  const nav = h('nav', 'kit-toc');
  nav.setAttribute('aria-label', 'Kit sections');
  [['kit-tweak', 'Tweaks'], ['kit-tokens', 'Tokens'], ['kit-components', 'Components']].forEach(([id, l]) => {
    const a = h('a', 'kit-toc__link', l); a.href = `#${id}`;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      const target = document.getElementById(id);
      if (target?.scrollIntoView) target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });
    nav.append(a);
  });
  intro.append(nav);
  main.append(intro);

  /* ---------- tweak panel ---------- */
  const tweak = section('kit-tweak', 'Tweak', 'Live theme edits. Reset touches the theme only — your practice session is never cleared from here.');
  const panel = h('div', 'kit-panel');
  const storageMsg = h('p', 'kit-notice');
  storageMsg.setAttribute('role', 'status');

  const accentRow = h('div', 'kit-accent');
  const accentLab = h('label', 'field-label', 'Accent color');
  accentLab.htmlFor = 'kit-accent-color';
  const accentInputs = h('div', 'kit-accent__inputs');
  const color = document.createElement('input');
  color.type = 'color'; color.id = 'kit-accent-color'; color.className = 'kit-color';
  const hexLab = h('label', 'visually-hidden', 'Accent hex value');
  hexLab.htmlFor = 'kit-accent-hex';
  const hex = document.createElement('input');
  hex.type = 'text'; hex.id = 'kit-accent-hex'; hex.className = 'kit-hex';
  hex.inputMode = 'text'; hex.autocomplete = 'off'; hex.spellcheck = false; hex.maxLength = 7;
  hex.setAttribute('aria-describedby', 'kit-accent-hint');
  const accentHint = h('span', 'kit-accent__hint');
  accentHint.id = 'kit-accent-hint';
  accentInputs.append(color, hexLab, hex);
  accentRow.append(accentLab, accentInputs, accentHint);
  color.addEventListener('input', () => { hex.value = color.value; theme.setSetting('accent', color.value); });
  hex.addEventListener('input', () => {
    let v = hex.value.trim(); if (v && v[0] !== '#') v = `#${v}`;
    if (/^#[0-9a-fA-F]{6}$/.test(v)) { hex.removeAttribute('aria-invalid'); theme.setSetting('accent', v.toLowerCase()); }
    else hex.setAttribute('aria-invalid', 'true');
  });
  hex.addEventListener('blur', () => { hex.removeAttribute('aria-invalid'); syncControls(); });

  const radius = Slider({ label: 'Radius (md)', min: 0, max: 24, step: 1, value: 12, format: (v) => `${v}px`, onInput: (v) => theme.setSetting('radius', v) });
  const spacing = Slider({ label: 'Spacing scale', min: 0.8, max: 1.4, step: 0.05, value: 1, format: (v) => `×${v.toFixed(2)}`, onInput: (v) => theme.setSetting('spacing', v) });
  const motion = Slider({ label: 'Motion speed', min: 0.5, max: 2, step: 0.25, value: 1, format: (v) => `×${v.toFixed(2)}${v > 1 ? ' faster' : v < 1 ? ' slower' : ''}`, onInput: (v) => theme.setSetting('motion', v) });

  const actions = h('div', 'kit-actions');
  const resetBtn = Button({ label: 'Reset theme to defaults', variant: 'quiet', onClick: () => { theme.reset(); setStatus('Theme reset to defaults. Session untouched.'); } });
  const copyBtn = Button({ label: 'Copy changes', variant: 'primary', onClick: copyChanges });
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const shareBtn = canShare ? Button({ label: 'Share changes', variant: 'quiet', onClick: shareChanges }) : null;
  actions.append(copyBtn);
  if (shareBtn) actions.append(shareBtn);
  actions.append(resetBtn);

  const changesWrap = h('div', 'kit-changes');
  const changesLab = h('span', 'field-label', 'Changed tokens');
  const changesPre = h('pre', 'kit-changes__text');
  changesPre.id = 'kit-changes-text';
  changesPre.tabIndex = 0;
  changesPre.setAttribute('aria-label', 'Changed tokens, plain text');
  const status = h('p', 'kit-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const fallback = h('div', 'kit-fallback');
  fallback.hidden = true;
  const fbLab = h('label', 'field-label', 'Select and copy manually');
  fbLab.htmlFor = 'kit-fallback-text';
  const fbText = document.createElement('textarea');
  fbText.id = 'kit-fallback-text'; fbText.className = 'kit-fallback__text'; fbText.readOnly = true; fbText.rows = 5;
  fallback.append(fbLab, fbText);
  changesWrap.append(changesLab, changesPre, status, fallback);

  const controls = h('div', 'kit-panel__controls');
  controls.append(accentRow, radius.el, spacing.el, motion.el);
  panel.append(storageMsg, controls, changesWrap, actions);
  tweak.append(panel);
  main.append(tweak);

  function setStatus(msg, tone = '') { status.textContent = msg; status.dataset.tone = tone; }
  function hasChanges() { return (theme.getChanges() || []).length > 0; }

  async function copyChanges() {
    if (!hasChanges()) { fallback.hidden = true; setStatus('No token changes — nothing to copy.'); return; }
    const text = theme.getChangesText();
    let ok = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try { await navigator.clipboard.writeText(text); ok = true; } catch { ok = false; }
    }
    if (ok) { fallback.hidden = true; setStatus('Copied changed tokens to clipboard.', 'ok'); toast.show('Token changes copied', { tone: 'accent' }); }
    else {
      fbText.value = text; fallback.hidden = false;
      setStatus('Clipboard unavailable — nothing was copied. Select the text below instead.', 'warn');
      fbText.focus(); fbText.select();
    }
  }
  async function shareChanges() {
    if (!hasChanges()) { setStatus('No token changes — nothing to share.'); return; }
    try { await navigator.share({ title: 'Pocket Range token changes', text: theme.getChangesText() }); setStatus('Shared.', 'ok'); }
    catch (e) { setStatus(e && e.name === 'AbortError' ? 'Share cancelled. Nothing was sent.' : 'Share failed. Nothing was sent.', 'warn'); }
  }

  function syncControls() {
    const s = theme.getSettings();
    const acc = s.accent || rgbToHex(readVar('--c-accent'));
    if (document.activeElement !== hex) hex.value = acc;
    if (/^#[0-9a-f]{6}$/i.test(acc)) color.value = acc;
    accentHint.textContent = `${s.accent ? 'Custom accent' : 'Following system theme'}. Small accent text is adjusted for contrast; focus keeps a contrasting outer ring.`;
    if (document.activeElement !== radius.el.querySelector('input')) radius.set(s.radius ?? 12);
    if (document.activeElement !== spacing.el.querySelector('input')) spacing.set(s.spacing ?? 1);
    if (document.activeElement !== motion.el.querySelector('input')) motion.set(s.motion ?? 1);
    const changed = hasChanges();
    changesPre.textContent = changed ? theme.getChangesText() : 'No token changes.';
    changesPre.classList.toggle('is-empty', !changed);
    copyBtn.disabled = false;
    const sm = theme.getStorageMessage ? theme.getStorageMessage() : '';
    storageMsg.textContent = sm || '';
    storageMsg.hidden = !sm;
  }

  /* ---------- tokens ---------- */
  const tokens = section('kit-tokens', 'Tokens', 'Computed values read from the live document. They follow tweaks and light/dark changes.');
  const tokenBody = h('div', 'kit-tokens');
  tokens.append(tokenBody);
  main.append(tokens);

  function tokenGroup(title) {
    const g = h('div', 'kit-tgroup');
    g.append(h('h3', 'kit-tgroup__title', title));
    const list = h('ul', 'kit-tlist');
    g.append(list);
    tokenBody.append(g);
    return list;
  }
  const lists = {
    color: tokenGroup('Color'), spacing: tokenGroup('Spacing'), type: tokenGroup('Type'),
    radius: tokenGroup('Radius'), motion: tokenGroup('Motion'),
  };
  lists.color.classList.add('kit-tlist--color');

  function row(list, name, visual) {
    const li = h('li', 'kit-token');
    const meta = h('div', 'kit-token__meta');
    meta.append(h('code', 'kit-token__name', name), h('span', 'kit-token__val', readVar(name)));
    li.append(visual, meta);
    list.append(li);
  }
  const motionDemos = [];
  function renderTokens() {
    Object.values(lists).forEach((l) => { l.textContent = ''; });
    motionDemos.length = 0;
    COLOR_TOKENS.forEach((t) => {
      const sw = h('span', 'kit-swatch');
      sw.style.background = `var(${t})`;
      if (t === '--c-accent') { sw.textContent = 'Aa'; sw.style.color = 'var(--c-on-accent)'; }
      row(lists.color, t, sw);
    });
    SPACE_TOKENS.forEach((t) => { const b = h('span', 'kit-space'); b.style.width = `var(${t})`; row(lists.spacing, t, b); });
    TYPE_TOKENS.forEach((t) => {
      const s = h('span', 'kit-type', 'Carry 152');
      if (t.startsWith('--font-')) s.style.fontFamily = `var(${t})`;
      else if (t.startsWith('--fw-')) s.style.fontWeight = `var(${t})`;
      else s.style.fontSize = `var(${t})`;
      row(lists.type, t, s);
    });
    RADIUS_TOKENS.forEach((t) => { const s = h('span', 'kit-radius'); s.style.borderRadius = `var(${t})`; row(lists.radius, t, s); });
    MOTION_TOKENS.forEach((t) => {
      const track = h('span', 'kit-motion');
      const dot = h('span', 'kit-motion__dot');
      if (t.startsWith('--dur')) dot.style.transitionDuration = `var(${t})`;
      else { dot.style.transitionTimingFunction = `var(${t})`; dot.style.transitionDuration = 'var(--dur-slow)'; }
      track.append(dot); motionDemos.push(track);
      row(lists.motion, t, track);
    });
  }
  const playMotion = Button({ label: 'Play motion', variant: 'quiet', onClick: () => motionDemos.forEach((m) => m.classList.toggle('is-on')) });
  const motionWrap = h('div', 'kit-tgroup__tools'); motionWrap.append(playMotion);
  lists.motion.parentElement.append(motionWrap);

  /* ---------- components ---------- */
  const comps = section('kit-components', 'Components', 'Real shared modules. Forced states use data-preview-state; every specimen still takes real focus and clicks.');
  const compList = h('div', 'kit-comps');
  comps.append(compList);
  main.append(comps);

  const toastMount = h('div', 'kit-toast-mount');
  toastMount.setAttribute('data-live-region-host', '');
  const toast = Toast({ mount: toastMount });

  // Button
  {
    const { card, grid } = specimen('Button', 'Use for a single direct action — primary once per view, quiet for secondary, ghost inside dense chrome.');
    const mk = (o, st) => { const b = Button({ onClick: () => toast.show(`${o.label} pressed (demo)`), ...o }); if (st) b.dataset.previewState = st; return b; };
    grid.append(
      stateCell('Default', mk({ label: 'Hit shot', variant: 'primary' })),
      stateCell('Pressed', mk({ label: 'Hit shot', variant: 'primary' }, 'pressed'), 'Forced :active'),
      stateCell('Focus', mk({ label: 'Club', variant: 'quiet' }, 'focus'), 'Forced focus ring'),
      stateCell('Disabled', mk({ label: 'Replay', variant: 'quiet', disabled: true }), 'Native disabled'),
      stateCell('Toggle on', mk({ label: 'Wind', variant: 'quiet', pressed: true }), 'aria-pressed'),
      stateCell('Ghost', mk({ label: 'Details', variant: 'ghost' })),
      stateCell('Icon only', mk({ label: 'Help', iconOnly: true, icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="8"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 2v1"/></svg>' }), 'No visible label; Help is still announced'),
    );
    compList.append(card);
  }
  // SegmentedControl
  {
    const { card, grid } = specimen('SegmentedControl', 'Use to pick one of 2–4 mutually exclusive modes, like club or view. Arrow keys move the choice.');
    const opts = [{ value: 'w', label: 'Wedge' }, { value: 'i', label: '7 iron' }, { value: 'd', label: 'Driver' }];
    const a = SegmentedControl({ label: 'Club (default)', options: opts, value: 'i' });
    const b = SegmentedControl({ label: 'Club (focus)', options: opts, value: 'w' });
    b.el.dataset.previewState = 'focus';
    const c = SegmentedControl({ label: 'Club (pressed)', options: opts, value: 'd' });
    c.el.dataset.previewState = 'pressed';
    const d = SegmentedControl({ label: 'Club (disabled)', options: opts, value: 'i', disabled: true });
    const empty = SegmentedControl({ label: 'Club (no selection)', options: opts, value: null });
    grid.classList.add('kit-states--wide');
    grid.append(stateCell('Default / populated', a.el), stateCell('Focus', b.el, 'Forced ring on checked option'), stateCell('Pressed', c.el, 'Forced :active on checked option'),
      stateCell('Disabled', d.el, 'Native disabled on every option'), stateCell('Empty selection', empty.el, 'Arrow keys or a tap make the first choice'));
    compList.append(card);
  }
  // Slider
  {
    const { card, grid } = specimen('Slider', 'Use for continuous values where feel matters more than precision — aim, power, theme tweaks.');
    const a = Slider({ label: 'Power', min: 0, max: 100, value: 72, format: (v) => `${v}%` });
    const b = Slider({ label: 'Aim', min: -15, max: 15, value: -3, format: (v) => `${v > 0 ? 'R' : v < 0 ? 'L' : ''}${Math.abs(v)}°` });
    b.el.dataset.previewState = 'focus';
    const c = Slider({ label: 'Loft', min: 8, max: 60, value: 34, format: (v) => `${v}°` });
    c.el.querySelector('input').disabled = true;
    c.el.classList.add('is-disabled');
    const pressed = Slider({ label: 'Power (pressed)', min: 0, max: 100, value: 72, format: (v) => `${v}%` });
    pressed.el.dataset.previewState = 'pressed';
    const baseline = Slider({ label: 'Power (minimum)', min: 0, max: 100, value: 0, format: (v) => `${v}%` });
    grid.classList.add('kit-states--wide');
    grid.append(stateCell('Default / populated', a.el), stateCell('Pressed', pressed.el, 'Forced thumb contact'), stateCell('Focus', b.el, 'Forced thumb ring'), stateCell('Disabled', c.el, 'Native disabled'),
      stateCell('Minimum', baseline.el, 'Native ranges always have a value; minimum is not missing data'));
    compList.append(card);
  }
  // MetricCard
  {
    const { card, grid } = specimen('MetricCard', 'Use to report one measured number with its unit. Read-only.',
      'Interaction states (pressed, focus, disabled) do not apply — it is not interactive. Empty shows an em dash, never a fake zero.');
    const empty = MetricCard({ label: 'Carry', unit: 'yd', note: 'No shots yet' });
    const full = MetricCard({ label: 'Carry', value: '148.6', unit: 'yd', note: 'Demo data · simulated' });
    const comp = MetricCard({ label: 'Side', value: 'L 4.2', unit: 'yd', compact: true });
    grid.append(stateCell('Empty', empty.el), stateCell('Populated', full.el, 'Demo data'), stateCell('Compact', comp.el, 'Demo data'));
    compList.append(card);
  }
  // Chip
  {
    const { card, grid } = specimen('Chip', 'Use for short status labels beside content — never as a button.',
      'Read-only: no pressed, focus or disabled states. Shown with and without status dot.');
    const empty = h('span', 'kit-empty', 'No tags');
    grid.append(
      stateCell('Neutral', Chip({ label: 'Practice' }).el),
      stateCell('Forest', Chip({ label: 'Saved', tone: 'forest', dot: true }).el),
      stateCell('Accent', Chip({ label: 'Simulated', tone: 'accent', dot: true }).el),
      stateCell('Empty', empty, 'Nothing rendered'),
    );
    compList.append(card);
  }
  // BottomSheet
  {
    const { card, grid } = specimen('BottomSheet', 'Use for secondary detail anchored to the thumb — session summary, settings. One open at a time.',
      'Real shared module with snap points. Drag the handle, use Expand/Collapse, or ArrowUp/Down on the handle. Escape or the scrim closes it.');
    const content = h('div', 'kit-sheet-content');
    const sum = h('div', 'session-summary kit-sheet-sum');
    sum.append(MetricCard({ label: 'Shots', value: 23, note: 'Demo' }).el, MetricCard({ label: 'Avg carry', value: '141.3', unit: 'yd', note: 'Demo' }).el);
    const det = h('div', 'session-details kit-sheet-det');
    det.append(h('p', 'kit-spec__use', 'Details appear at half and full height. This sheet is a kit demo; it never touches your real session.'),
      Button({ label: 'Show demo toast', variant: 'quiet', onClick: () => toast.show('From inside the sheet') }));
    content.append(sum, det);
    const snapOut = h('output', 'kit-snap', 'Closed');
    const sheet = BottomSheet({
      id: 'kit-demo-sheet', title: 'Demo session', content, snapPoints: true, defaultSnap: 'half',
      onSnapChange: (s) => { snapOut.textContent = `Open · ${s}`; },
      onOpenChange: (o) => { snapOut.textContent = o ? `Open · ${sheet.snapPoint}` : 'Closed'; openBtn.setAttribute('aria-expanded', String(o)); },
    });
    const openBtn = Button({ label: 'Open sheet', variant: 'primary', controls: 'kit-demo-sheet', expanded: false, onClick: (e) => sheet.open(e.currentTarget) });
    const peekBtn = Button({ label: 'Open at peek', variant: 'quiet', onClick: (e) => { sheet.open(e.currentTarget); requestAnimationFrame(() => requestAnimationFrame(() => sheet.setSnapPoint('peek'))); } });
    const row2 = h('div', 'kit-row'); row2.append(openBtn, peekBtn);
    const emptyBtn = Button({ label: 'Open empty sheet', variant: 'quiet', onClick: (e) => {
      content.hidden = true;
      emptyContent.hidden = false;
      sheet.open(e.currentTarget);
    } });
    const emptyContent = h('p', 'prose', 'No session yet. This is the empty BottomSheet state.');
    emptyContent.hidden = true;
    content.after(emptyContent);
    const showPopulated = () => { content.hidden = false; emptyContent.hidden = true; };
    openBtn.addEventListener('click', showPopulated);
    peekBtn.addEventListener('click', showPopulated);
    row2.append(emptyBtn);
    const previews = h('div', 'kit-row');
    const pressedOpen = Button({ label: 'Open sheet', onClick: (e) => { showPopulated(); sheet.open(e.currentTarget); } });
    pressedOpen.dataset.previewState = 'pressed';
    const focusOpen = Button({ label: 'Open sheet', onClick: (e) => { showPopulated(); sheet.open(e.currentTarget); } });
    focusOpen.dataset.previewState = 'focus';
    const disabledOpen = Button({ label: 'Open sheet', disabled: true });
    previews.append(pressedOpen, focusOpen, disabledOpen);
    grid.classList.add('kit-states--wide');
    grid.append(stateCell('Default / empty / populated', row2), stateCell('Pressed / focus / disabled triggers', previews),
      stateCell('State', snapOut));
    cleanups.push(() => { sheet.close(false); sheet.el.remove(); });
    compList.append(card);
  }
  // Toast
  {
    const { card, grid } = specimen('Toast', 'Use for brief, non-blocking confirmations. Polite live region; never for errors that need action.',
      'Toasts are not focusable — interaction states do not apply.');
    const r = h('div', 'kit-row');
    r.append(
      Button({ label: 'Neutral toast', variant: 'quiet', onClick: () => toast.show('Shot saved (demo)') }),
      Button({ label: 'Accent toast', variant: 'quiet', onClick: () => toast.show('New longest carry (demo)', { tone: 'accent' }) }),
    );
    grid.classList.add('kit-states--wide');
    grid.append(stateCell('Populated', r, 'Tap to show a real shared Toast'), stateCell('Empty', h('span', 'kit-empty', 'No active notice'), 'No message is announced'));
    compList.append(card);
  }

  const foot = h('footer', 'kit-foot');
  const backFoot = h('a', 'kit-foot__link', 'Back to the Range');
  backFoot.href = base;
  foot.append(backFoot);
  main.append(foot);

  root.append(header, main);
  document.body.append(toastMount);
  cleanups.push(() => toastMount.remove());

  function refresh() { renderTokens(); syncControls(); inspect?.refresh?.(); }
  refresh();
  const unsub = theme.subscribe(() => refresh());
  cleanups.push(unsub);

  return { destroy() { cleanups.forEach((f) => { try { f && f(); } catch { /* ignore */ } }); root.classList.remove('kit-root'); } };
}

function rgbToHex(v) {
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(v)) return `#${v.slice(1).split('').map((c) => c + c).join('')}`.toLowerCase();
  const m = v.match(/rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/);
  if (!m) return '#d0782c';
  return `#${m.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
}
