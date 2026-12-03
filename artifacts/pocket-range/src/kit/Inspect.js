import { contrastRatio } from './color.js';

const INSPECT_KEY = 'pocket-range.inspect.v1';
const INTERACTIVE = 'button,input,select,textarea,a[href],[role="button"],[role="radio"],[role="slider"],[tabindex]:not([tabindex="-1"]),#range-canvas';

/** Hit-target diagnostics only; not a full accessibility audit. */
export function createInspector() {
  let enabled = false;
  try { enabled = window.sessionStorage.getItem(INSPECT_KEY) === 'true'; } catch (_) { /* optional persistence */ }
  const layer = document.createElement('div');
  layer.className = 'inspect-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.hidden = true;
  const boxes = document.createElement('div');
  boxes.className = 'inspect-boxes';
  const report = document.createElement('div');
  report.className = 'inspect-report';
  for (const side of ['top', 'right', 'bottom', 'left']) {
    const safe = document.createElement('div');
    safe.className = `inspect-safe inspect-safe--${side}`;
    layer.append(safe);
  }
  layer.append(boxes, report);
  document.body.append(layer);
  let pending = false;
  const raf = window.requestAnimationFrame ? (fn) => window.requestAnimationFrame(fn) : (fn) => setTimeout(fn, 16);

  function clippedRect(el) {
    if (el.closest('[hidden],[inert]')) return null;
    const original = el.getBoundingClientRect();
    if (original.width <= 0 || original.height <= 0) return null;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none') return null;
    let left = Math.max(0, original.left), right = Math.min(window.innerWidth, original.right);
    let top = Math.max(0, original.top), bottom = Math.min(window.innerHeight, original.bottom);
    for (let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      const s = getComputedStyle(parent);
      if (s.visibility === 'hidden' || s.display === 'none') return null;
      if (/(auto|scroll|hidden|clip)/.test(s.overflowX + s.overflowY)) {
        const r = parent.getBoundingClientRect();
        if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) { left = Math.max(left, r.left); right = Math.min(right, r.right); }
        if (/(auto|scroll|hidden|clip)/.test(s.overflowY)) { top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom); }
      }
    }
    if (right <= left || bottom <= top) return null;
    return { left, top, width: right - left, height: bottom - top, hitW: original.width, hitH: original.height };
  }

  function measure() {
    pending = false;
    if (!enabled) return;
    const fragment = document.createDocumentFragment();
    let count = 0, small = 0;
    const activeModal = [...document.querySelectorAll('.sheet.is-open .sheet__panel')].at(-1);
    for (const el of document.querySelectorAll(INTERACTIVE)) {
      if (layer.contains(el) || (activeModal && !activeModal.contains(el))) continue;
      const r = clippedRect(el);
      if (!r) continue;
      count++;
      const under = r.hitW < 43.99 || r.hitH < 43.99;
      if (under) small++;
      const box = document.createElement('div');
      box.className = `inspect-hit${under ? ' is-small' : ''}`;
      Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      if (under) {
        const label = document.createElement('span');
        label.textContent = `${Math.round(r.hitW)}×${Math.round(r.hitH)} <44`;
        box.append(label);
      }
      fragment.append(box);
    }
    boxes.replaceChildren(fragment);
    const cs = getComputedStyle(document.documentElement);
    const token = (key) => cs.getPropertyValue(key).trim();
    const surface = contrastRatio(token('--c-ink'), token('--c-paper'));
    const accent = contrastRatio(token('--c-on-accent'), token('--c-accent'));
    const describe = (n) => n === null ? 'unavailable' : `${n.toFixed(2)}:1 ${n >= 4.5 ? 'AA' : 'below AA'}`;
    report.textContent = `Inspect · ${count} visible targets · ${small} under 44px\nText/surface ${describe(surface)} · Text/accent ${describe(accent)}\nShaded edges = safe-area insets`;
  }

  function refresh() {
    if (!enabled || pending) return;
    pending = true;
    raf(measure);
  }

  const api = {
    get enabled() { return enabled; },
    setEnabled(next) {
      enabled = Boolean(next);
      layer.hidden = !enabled;
      document.documentElement.classList.toggle('is-inspecting', enabled);
      try { window.sessionStorage.setItem(INSPECT_KEY, String(enabled)); } catch (_) { /* optional */ }
      document.dispatchEvent(new CustomEvent('pocket-range:inspect-change'));
      if (enabled) refresh();
      else boxes.replaceChildren();
    },
    toggle() { api.setEnabled(!enabled); },
    refresh,
  };
  document.addEventListener('scroll', refresh, true);
  window.addEventListener('resize', refresh);
  document.addEventListener('pointerup', refresh);
  document.addEventListener('transitionend', refresh);
  document.addEventListener('pocket-range:theme-change', refresh);
  if (typeof MutationObserver === 'function') {
    const observer = new MutationObserver((entries) => {
      if (entries.some((entry) => !layer.contains(entry.target) && entry.target !== layer)) refresh();
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true,
      attributeFilter: ['hidden', 'disabled', 'class', 'style', 'aria-expanded'] });
  }
  if (typeof ResizeObserver === 'function') new ResizeObserver(refresh).observe(document.body);
  api.setEnabled(enabled);
  return api;
}
