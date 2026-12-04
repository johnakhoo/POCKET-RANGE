import { Button } from './Button.js';
import { isolateModal } from './modalEnvironment.js';

const CLOSE_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const UP_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>';
const DOWN_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';
const SNAPS = ['peek', 'half', 'full'];
const FLICK = 0.45; // px per ms
let openSheet = null;

const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 16);
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * BottomSheet — modal dialog anchored to the thumb zone. Focus trapped, Escape and scrim close,
 * focus returns to the trigger. One sheet open at a time.
 * Opt-in `snapPoints:true` adds peek / half / full positions with a draggable handle,
 * Expand/Collapse buttons and ArrowUp/ArrowDown/Home/End on the handle.
 * In peek, `.session-details` inside the body is hidden (display:none) so it cannot take focus.
 * @param {{id:string, title:string, content:Node, mount?:Element, onOpenChange?:(open:boolean)=>void,
 *   snapPoints?:boolean, defaultSnap?:'peek'|'half'|'full', onSnapChange?:(snap:string)=>void}} opts
 */
export function BottomSheet({ id, title, content, mount = document.body, onOpenChange,
  snapPoints = false, defaultSnap = 'half', onSnapChange } = {}) {
  const root = document.createElement('div');
  root.className = `sheet${snapPoints ? ' sheet--snap' : ''}`;
  root.id = id;
  root.hidden = true;
  const scrim = document.createElement('div');
  scrim.className = 'sheet__scrim';
  const panel = document.createElement('div');
  panel.className = 'sheet__panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', `${id}-title`);
  panel.tabIndex = -1;

  const head = document.createElement('div');
  head.className = 'sheet__head';
  const h = document.createElement('h2');
  h.className = 'sheet__title';
  h.id = `${id}-title`;
  h.textContent = title;
  const close = Button({ label: `Close ${title}`, iconOnly: true, icon: CLOSE_ICON, variant: 'ghost', onClick: () => api.close() });
  const body = document.createElement('div');
  body.className = 'sheet__body';
  body.id = `${id}-body`;
  body.append(content);

  let grip;
  let expandBtn = null, collapseBtn = null;
  if (snapPoints) {
    grip = document.createElement('div');
    grip.className = 'sheet__handle';
    grip.tabIndex = 0;
    grip.setAttribute('role', 'slider');
    grip.setAttribute('aria-label', `${title} sheet height`);
    grip.setAttribute('aria-orientation', 'vertical');
    grip.setAttribute('aria-valuemin', '0');
    grip.setAttribute('aria-valuemax', '2');
    grip.setAttribute('aria-controls', body.id);
    const bar = document.createElement('span');
    bar.className = 'sheet__grip';
    bar.setAttribute('aria-hidden', 'true');
    grip.append(bar);
    expandBtn = Button({ label: 'Expand', iconOnly: true, icon: UP_ICON, variant: 'ghost', controls: body.id, onClick: () => api.setSnapPoint(step(1)) });
    collapseBtn = Button({ label: 'Collapse', iconOnly: true, icon: DOWN_ICON, variant: 'ghost', controls: body.id, onClick: () => api.setSnapPoint(step(-1)) });
    const tools = document.createElement('div');
    tools.className = 'sheet__tools';
    tools.append(collapseBtn, expandBtn, close);
    head.append(h, tools);
  } else {
    grip = document.createElement('span');
    grip.className = 'sheet__grip';
    grip.setAttribute('aria-hidden', 'true');
    head.append(h, close);
  }
  panel.append(grip, head, body);
  root.append(scrim, panel);
  mount.append(root);

  let returnFocus = null;
  let hideTimer = 0;
  let restoreEnvironment = null;
  scrim.addEventListener('click', () => api.close());
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); api.close(); return; }
    if (e.key !== 'Tab') return;
    const items = [...panel.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    if (!items.length) { e.preventDefault(); panel.focus(); return; }
    const first = items[0], last = items[items.length - 1];
    if (!panel.contains(document.activeElement) || document.activeElement === panel) {
      e.preventDefault(); (e.shiftKey ? last : first).focus(); return;
    }
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  if (!snapPoints) {
    // legacy: drag-down to dismiss on the grip/header
    let startY = null;
    head.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; startY = e.clientY; });
    head.addEventListener('pointercancel', () => { startY = null; });
    window.addEventListener('pointerup', (e) => {
      if (startY !== null && e.clientY - startY > 60) api.close();
      startY = null;
    });
  }

  const durMs = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-slow')) || 0;

  /* ---------- snap engine ---------- */
  let snap = defaultSnap;
  function step(dir) { return SNAPS[Math.max(0, Math.min(2, SNAPS.indexOf(snap) + dir))]; }
  function offsets() {
    const ph = panel.offsetHeight || window.innerHeight;
    const vh = window.innerHeight || ph;
    const summary = body.querySelector('.session-summary');
    const bodyTop = body.offsetTop;
    const peekH = Math.min(ph, bodyTop + (summary ? summary.offsetHeight : 0) + 24);
    const halfH = Math.min(ph, Math.max(peekH + 80, Math.min(ph, vh * 0.56)));
    return { peek: Math.max(0, ph - peekH), half: Math.max(0, ph - halfH), full: 0 };
  }
  function applySnap(name, instant) {
    if (!snapPoints) return;
    const prev = snap;
    snap = name;
    root.dataset.snap = name;
    root.classList.toggle('is-peek', name === 'peek');
    const off = offsets()[name];
    if (instant || reducedMotion()) panel.style.transition = 'none';
    panel.style.setProperty('--sheet-offset', `${off}px`);
    if (instant || reducedMotion()) raf(() => { panel.style.transition = ''; });
    const idx = SNAPS.indexOf(name);
    grip.setAttribute('aria-valuenow', String(idx));
    grip.setAttribute('aria-valuetext', name === 'peek' ? 'Peek, summary only' : name === 'half' ? 'Half height' : 'Full height');
    expandBtn.disabled = idx === 2;
    collapseBtn.disabled = idx === 0;
    if (panel.contains(document.activeElement) && document.activeElement.disabled) grip.focus();
    if (name === 'peek' && document.activeElement && body.querySelector('.session-details')?.contains(document.activeElement)) grip.focus();
    if (prev !== name && onSnapChange) onSnapChange(name);
  }

  if (snapPoints) {
    const canCapture = typeof grip.setPointerCapture === 'function';
    let drag = null;
    grip.addEventListener('keydown', (e) => {
      const map = { ArrowUp: step(1), ArrowDown: step(-1), Home: 'full', End: 'peek', PageUp: 'full', PageDown: 'peek' };
      if (!(e.key in map)) return;
      e.preventDefault();
      api.setSnapPoint(map[e.key]);
    });
    const onDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      const offs = offsets();
      drag = { id: e.pointerId, y0: e.clientY, base: offs[snap], prev: snap, max: offs.peek, lastY: e.clientY, lastT: e.timeStamp || Date.now(), v: 0 };
      if (canCapture && e.pointerId !== undefined) { try { grip.setPointerCapture(e.pointerId); } catch { /* ignore */ } }
      panel.style.transition = 'none';
      root.classList.add('is-dragging');
    };
    const onMove = (e) => {
      if (!drag || (drag.id !== undefined && e.pointerId !== drag.id)) return;
      const t = e.timeStamp || Date.now();
      const dt = Math.max(1, t - drag.lastT);
      drag.v = 0.7 * ((e.clientY - drag.lastY) / dt) + 0.3 * drag.v;
      drag.lastY = e.clientY; drag.lastT = t;
      let off = drag.base + (e.clientY - drag.y0);
      if (off < 0) off = off / 3;
      if (off > drag.max) off = drag.max + (off - drag.max) / 3;
      panel.style.setProperty('--sheet-offset', `${off}px`);
    };
    const finish = (e, cancelled) => {
      if (!drag || (drag.id !== undefined && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
      const d = drag; drag = null;
      root.classList.remove('is-dragging');
      panel.style.transition = '';
      if (canCapture && d.id !== undefined) { try { if (grip.hasPointerCapture?.(d.id)) grip.releasePointerCapture(d.id); } catch { /* ignore */ } }
      if (cancelled) { applySnap(d.prev); return; }
      const offs = offsets();
      const cur = d.base + (e.clientY - d.y0);
      let target;
      if (Math.abs(e.clientY - d.y0) < 6) target = d.prev; // tap: no change (use buttons / keys)
      else if (d.v < -FLICK) target = SNAPS[Math.min(2, SNAPS.indexOf(d.prev) + 1)];
      else if (d.v > FLICK) target = SNAPS[Math.max(0, SNAPS.indexOf(d.prev) - 1)];
      else target = SNAPS.reduce((a, b) => (Math.abs(offs[b] - cur) < Math.abs(offs[a] - cur) ? b : a), 'half');
      applySnap(target);
    };
    if (typeof window.PointerEvent === 'function') {
      grip.addEventListener('pointerdown', onDown);
      grip.addEventListener('pointermove', onMove);
      grip.addEventListener('pointerup', (e) => finish(e, false));
      grip.addEventListener('pointercancel', (e) => finish(e, true));
      grip.addEventListener('lostpointercapture', (e) => { if (drag) finish(e, true); });
    } else {
      // touch fallback
      const pt = (e) => ({ clientY: e.changedTouches[0].clientY, timeStamp: e.timeStamp, button: 0 });
      grip.addEventListener('touchstart', (e) => onDown(pt(e)), { passive: true });
      grip.addEventListener('touchmove', (e) => { e.preventDefault(); onMove(pt(e)); }, { passive: false });
      grip.addEventListener('touchend', (e) => finish(pt(e), false));
      grip.addEventListener('touchcancel', (e) => finish(pt(e), true));
    }
    window.addEventListener('resize', () => { if (api.isOpen) applySnap(snap, true); });
    document.addEventListener('pocket-range:theme-change', () => { if (api.isOpen) applySnap(snap, true); });
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => {
      if (api.isOpen && !root.classList.contains('is-dragging')) applySnap(snap, true);
    }).observe(panel);
  }

  const api = {
    el: root,
    get isOpen() { return root.classList.contains('is-open'); },
    get snapPoint() { return snapPoints ? snap : null; },
    setSnapPoint(name) {
      if (!snapPoints || !SNAPS.includes(name)) return;
      applySnap(name);
    },
    open(trigger) {
      if (api.isOpen) return;
      if (openSheet && openSheet !== api) openSheet.close(false);
      openSheet = api;
      returnFocus = trigger || document.activeElement;
      clearTimeout(hideTimer);
      root.hidden = false;
      root.removeAttribute('inert');
      root.removeAttribute('aria-hidden');
      if (snapPoints) {
        root.classList.remove('is-peek');
        applySnap(defaultSnap, true);
      }
      // Resolve the closed transform before opening, and make open state immediate
      // so rapid keyboard/click toggles cannot queue duplicate modal environments.
      void panel.offsetHeight;
      root.classList.add('is-open');
      panel.focus({ preventScroll: true });
      restoreEnvironment = isolateModal(root, panel);
      raf(() => { if (api.isOpen && snapPoints) applySnap(snap, true); });
      onOpenChange && onOpenChange(true);
    },
    close(restore = true) {
      if (!api.isOpen) return;
      root.classList.remove('is-open');
      if (openSheet === api) openSheet = null;
      restoreEnvironment?.();
      restoreEnvironment = null;
      if (restore && returnFocus && returnFocus.focus) returnFocus.focus({ preventScroll: true });
      else if (panel.contains(document.activeElement)) document.activeElement.blur();
      root.setAttribute('inert', '');
      root.setAttribute('aria-hidden', 'true');
      if (reducedMotion() || !durMs()) root.hidden = true;
      else hideTimer = setTimeout(() => { root.hidden = true; }, durMs());
      onOpenChange && onOpenChange(false);
    },
    toggle(trigger) { api.isOpen ? api.close() : api.open(trigger); },
  };
  return api;
}
