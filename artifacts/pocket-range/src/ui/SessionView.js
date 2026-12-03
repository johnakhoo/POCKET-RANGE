import { MetricCard } from '../components/MetricCard.js';
import { Button } from '../components/Button.js';
import { Chip } from '../components/Chip.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const W = 320, H = 240;
const PAD = { l: 40, r: 14, t: 14, b: 34 };
let uid = 0;

const fmt = (n, d = 0) => (Number.isFinite(n) ? n.toFixed(d) : null);
const clubName = (key) => ({ wedge: 'Wedge', iron: '7 Iron', driver: 'Driver' }[key] ?? 'Unknown club');
const side = (off) => (Math.abs(off) < 0.5 ? 'center' : off < 0 ? 'left' : 'right');
const sideText = (off) => (side(off) === 'center' ? 'on line' : `${Math.abs(off).toFixed(1)} yd ${side(off)}`);

function svg(tag, attrs = {}, text) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (text !== undefined) n.textContent = text;
  return n;
}
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
function niceStep(range, ticks) {
  const raw = range / ticks;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2.5 : m < 7.5 ? 5 : 10) * p;
}

/**
 * SessionView — session statistics, dispersion of retained landings and recent shot list.
 * Pure view: snapshot in, DOM out. Never touches storage.
 * @param {{onReset?:()=>void}} opts
 * @returns {{el:HTMLElement, update:(snapshot:object)=>void}}
 */
export function SessionView({ onReset } = {}) {
  const id = `session-${++uid}`;
  const root = el('div', 'session');

  /* ---------- summary (peek-visible) ---------- */
  const summary = el('section', 'session-summary');
  summary.setAttribute('aria-label', 'Session summary');
  const mTotal = MetricCard({ label: 'Shots', compact: true });
  const mBest = MetricCard({ label: 'Best carry', unit: 'yd', compact: true });
  const mAvg = MetricCard({ label: 'Avg carry', unit: 'yd', compact: true });
  const metrics = el('div', 'session-summary__metrics');
  metrics.append(mTotal.el, mBest.el, mAvg.el);
  const sumNote = el('p', 'session-summary__note', 'Simulated carry \u00b7 whole session');
  summary.append(metrics, sumNote);

  /* ---------- details ---------- */
  const details = el('div', 'session-details');

  const extra = el('div', 'session-extra');
  const mGreen = MetricCard({ label: 'On green', unit: '%', compact: true });
  const mPoints = MetricCard({ label: 'Points', compact: true });
  const since = Chip({ label: 'No shots yet', tone: 'neutral' });
  extra.append(mGreen.el, mPoints.el);
  const extraRow = el('div', 'session-extra__row');
  extraRow.append(extra, since.el);

  // dispersion
  const disp = el('section', 'session-block');
  const dispTitle = el('h3', 'session-block__title', 'Dispersion');
  dispTitle.id = `${id}-disp`;
  const dispMeta = el('p', 'session-block__meta', 'Landing spots of the last 20 shots');
  const chartWrap = el('figure', 'disp');
  const plot = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'disp__svg', role: 'img', 'aria-labelledby': `${id}-disp ${id}-disp-sum` });
  const chartSum = el('figcaption', 'disp__summary');
  chartSum.id = `${id}-disp-sum`;
  const legend = el('div', 'disp__legend');
  legend.setAttribute('aria-hidden', 'true');
  legend.innerHTML = `<span class="disp__key"><svg viewBox="0 0 12 12" width="12" height="12"><circle cx="6" cy="6" r="4" class="disp__dot"/></svg>Earlier shot</span><span class="disp__key"><svg viewBox="0 0 14 14" width="14" height="14"><path d="M7 1.5 L12.5 7 L7 12.5 L1.5 7 Z" class="disp__latest"/></svg>Latest shot</span>`;
  const dispEmpty = el('div', 'disp__empty');
  dispEmpty.innerHTML = '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="none" stroke="currentColor" stroke-dasharray="3 4"/><path d="M24 10v28" stroke="currentColor" stroke-dasharray="2 3"/><circle cx="24" cy="24" r="2.5" fill="currentColor"/></svg>';
  const dispEmptyText = el('p', 'prose', 'No landings yet. Hit a shot and its landing spot appears here.');
  dispEmpty.append(dispEmptyText);
  chartWrap.append(plot, legend, chartSum);
  disp.append(dispTitle, dispMeta, chartWrap, dispEmpty);

  // shot list
  const list = el('section', 'session-block');
  const listTitle = el('h3', 'session-block__title', 'Recent shots');
  const listMeta = el('p', 'session-block__meta', 'Last 10, newest first');
  const ol = el('ol', 'shots');
  const listEmpty = el('p', 'prose session-empty', 'Your shots will be listed here with carry, direction and points.');
  list.append(listTitle, listMeta, ol, listEmpty);

  // storage + disclosure
  const storage = el('p', 'session-storage');
  storage.setAttribute('role', 'status');
  const disclose = el('p', 'session-disclose', 'Statistics cover the whole session. Dispersion shows the last 20 shots; the list shows the last 10. All distances are simulated.');

  // reset
  const reset = el('section', 'session-reset');
  const resetBtn = Button({ label: 'Reset session', variant: 'quiet', controls: `${id}-confirm`, expanded: false, className: 'session-reset__btn' });
  const confirm = el('div', 'session-confirm');
  confirm.id = `${id}-confirm`;
  confirm.hidden = true;
  confirm.setAttribute('role', 'group');
  confirm.setAttribute('aria-labelledby', `${id}-confirm-msg`);
  const confirmMsg = el('p', 'session-confirm__msg');
  confirmMsg.id = `${id}-confirm-msg`;
  const confirmRow = el('div', 'session-confirm__row');
  const cancelBtn = Button({ label: 'Cancel', variant: 'quiet' });
  const doBtn = Button({ label: 'Delete session', variant: 'primary', className: 'btn--danger' });
  confirmRow.append(cancelBtn, doBtn);
  confirm.append(confirmMsg, confirmRow);
  reset.append(resetBtn, confirm);

  details.append(extraRow, disp, list, storage, disclose, reset);
  root.append(summary, details);

  function setConfirm(open) {
    confirm.hidden = !open;
    resetBtn.hidden = open;
    resetBtn.setAttribute('aria-expanded', String(open));
    if (open) cancelBtn.focus();
  }
  resetBtn.addEventListener('click', () => setConfirm(true));
  cancelBtn.addEventListener('click', () => { setConfirm(false); resetBtn.focus(); });
  doBtn.addEventListener('click', () => {
    setConfirm(false);
    onReset && onReset();
    resetBtn.focus();
  });

  /* ---------- chart ---------- */
  function drawChart(shots) {
    plot.textContent = '';
    const pts = shots.filter((s) => Number.isFinite(s.carry) && Number.isFinite(s.offline));
    const latestNum = pts.length ? pts[pts.length - 1].number : null;
    const maxOff = Math.max(10, ...pts.map((s) => Math.abs(s.offline))) * 1.15;
    const step = niceStep(maxOff, 2);
    const xr = Math.ceil(maxOff / step) * step;
    const cMin = pts.length ? Math.min(...pts.map((s) => s.carry)) : 0;
    const cMax = pts.length ? Math.max(...pts.map((s) => s.carry)) : 200;
    const target = shots.length ? shots[shots.length - 1].targetYards : null;
    let lo = Math.min(cMin, target ?? cMin), hi = Math.max(cMax, target ?? cMax);
    const span = Math.max(20, hi - lo);
    const ys = niceStep(span, 4);
    lo = Math.max(0, Math.floor((lo - span * 0.1) / ys) * ys);
    hi = Math.ceil((hi + span * 0.1) / ys) * ys;
    const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b;
    const X = (o) => PAD.l + ((o + xr) / (2 * xr)) * iw;
    const Y = (c) => PAD.t + ih - ((c - lo) / (hi - lo)) * ih;

    const g = svg('g', { 'aria-hidden': 'true' });
    g.append(svg('rect', { x: PAD.l, y: PAD.t, width: iw, height: ih, class: 'disp__field', rx: 6 }));
    for (let c = lo; c <= hi + 1e-6; c += ys) {
      g.append(svg('line', { x1: PAD.l, x2: PAD.l + iw, y1: Y(c), y2: Y(c), class: 'disp__grid' }));
      g.append(svg('text', { x: PAD.l - 6, y: Y(c) + 3, class: 'disp__tick', 'text-anchor': 'end' }, String(Math.round(c))));
    }
    for (let o = -xr; o <= xr + 1e-6; o += step) {
      if (Math.abs(o) > 1e-6) g.append(svg('line', { x1: X(o), x2: X(o), y1: PAD.t, y2: PAD.t + ih, class: 'disp__grid' }));
      g.append(svg('text', { x: X(o), y: PAD.t + ih + 13, class: 'disp__tick', 'text-anchor': 'middle' }, o === 0 ? '0' : `${Math.abs(Math.round(o))}${o < 0 ? 'L' : 'R'}`));
    }
    g.append(svg('line', { x1: X(0), x2: X(0), y1: PAD.t, y2: PAD.t + ih, class: 'disp__center' }));
    if (Number.isFinite(target) && target >= lo && target <= hi) {
      g.append(svg('line', { x1: PAD.l, x2: PAD.l + iw, y1: Y(target), y2: Y(target), class: 'disp__target' }));
      g.append(svg('text', { x: PAD.l + iw - 4, y: Y(target) - 4, class: 'disp__tick disp__tick--target', 'text-anchor': 'end' }, `target ${Math.round(target)}`));
    }
    g.append(svg('text', { x: PAD.l + iw / 2, y: H - 4, class: 'disp__axis', 'text-anchor': 'middle' }, '\u2190 left \u00b7 offline yd \u00b7 right \u2192'));
    g.append(svg('text', { x: 11, y: PAD.t + ih / 2, class: 'disp__axis', 'text-anchor': 'middle', transform: `rotate(-90 11 ${PAD.t + ih / 2})` }, 'carry yd'));
    for (const s of pts) {
      if (s.number === latestNum) continue;
      g.append(svg('circle', { cx: X(s.offline), cy: Y(s.carry), r: 4.5, class: 'disp__dot' }));
    }
    const last = pts[pts.length - 1];
    if (last) {
      const x = X(last.offline), y = Y(last.carry), r = 7;
      g.append(svg('path', { d: `M${x} ${y - r} L${x + r} ${y} L${x} ${y + r} L${x - r} ${y} Z`, class: 'disp__latest' }));
    }
    plot.append(g);

    // text alternative
    if (!pts.length) { chartSum.textContent = 'No landings recorded yet.'; return; }
    const count = { left: 0, right: 0, center: 0 };
    pts.forEach((s) => { count[side(s.offline)] += 1; });
    chartSum.textContent = `${pts.length} landing${pts.length === 1 ? '' : 's'}: ${count.left} left, ${count.center} on line, ${count.right} right. `
      + `Carry ranges ${fmt(cMin, 1)} to ${fmt(cMax, 1)} simulated yards. `
      + `Latest, shot ${last.number}, carried ${fmt(last.carry, 1)} yd, ${sideText(last.offline)}.`;
  }

  /* ---------- list ---------- */
  function drawList(shots) {
    ol.textContent = '';
    const recent = shots.slice(-10).reverse();
    for (const s of recent) {
      const li = el('li', 'shot');
      const num = el('span', 'shot__num', `#${s.number}`);
      const club = el('span', 'shot__club', clubName(s.inputs?.club));
      const carry = el('span', 'shot__carry');
      carry.append(el('b', '', fmt(s.carry, 1) ?? '\u2014'), el('small', '', ' yd'));
      const off = el('span', `shot__off shot__off--${side(s.offline)}`, Number.isFinite(s.offline) ? sideText(s.offline) : '\u2014');
      const pts = el('span', 'shot__pts', `${s.points ?? 0} pt${s.points === 1 ? '' : 's'}`);
      li.setAttribute('aria-label', `Shot ${s.number}, ${clubName(s.inputs?.club)}, carry ${fmt(s.carry, 1)} yards, ${Number.isFinite(s.offline) ? sideText(s.offline) : 'direction unknown'}, ${s.points ?? 0} points`);
      [num, club, carry, off, pts].forEach((n) => n.setAttribute('aria-hidden', 'true'));
      li.append(num, club, carry, off, pts);
      ol.append(li);
    }
  }

  function update(snap = {}) {
    const shots = Array.isArray(snap.shots) ? snap.shots : [];
    const total = Number(snap.total) || 0;
    const has = total > 0;
    mTotal.update({ value: total });
    mBest.update({ value: has ? fmt(snap.best, 1) : null });
    mAvg.update({ value: has ? fmt(snap.average, 1) : null });
    mGreen.update({ value: has && Number.isFinite(snap.onGreenPercent) ? fmt(snap.onGreenPercent, 0) : null });
    mPoints.update({ value: has ? (snap.points ?? 0) : null });
    sumNote.textContent = has ? `Simulated carry \u00b7 all ${total} session shot${total === 1 ? '' : 's'}` : 'No shots yet \u00b7 swipe on the range to start';
    if (snap.startedAt && has) {
      const d = new Date(snap.startedAt);
      since.setLabel(Number.isNaN(d.getTime()) ? 'Session active' : `Since ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`);
    } else since.setLabel('No shots yet');

    drawChart(shots);
    const hasPts = shots.length > 0;
    chartWrap.hidden = !hasPts;
    dispEmpty.hidden = hasPts;
    dispMeta.textContent = hasPts ? `Landing spots of the last ${Math.min(20, shots.length)} shot${shots.length === 1 ? '' : 's'} (max 20)` : 'Landing spots of the last 20 shots';
    drawList(shots);
    ol.hidden = !hasPts;
    listEmpty.hidden = hasPts;

    const msg = snap.storageMessage || '';
    storage.textContent = msg;
    storage.hidden = !msg;
    storage.classList.toggle('is-warning', /block|fail|unavailable|not saved|cannot|can't|could not|left untouched|lost on reload|error|full/i.test(msg));

    confirmMsg.textContent = `Delete all ${total} shot${total === 1 ? '' : 's'} and the saved session on this device? This cannot be undone.`;
    resetBtn.disabled = !(snap.canReset ?? has);
    if (!has && !confirm.hidden) setConfirm(false);
  }
  update({});
  return { el: root, update };
}
