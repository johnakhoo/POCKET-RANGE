import { Button } from './Button.js';

const CLOSE_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';
let openSheet = null;

/**
 * BottomSheet — modal dialog anchored to the thumb zone. Focus trapped, Escape and scrim close,
 * focus returns to the trigger. One sheet open at a time.
 * @param {{id:string, title:string, content:Node, mount?:Element, onOpenChange?:(open:boolean)=>void}} opts
 */
export function BottomSheet({ id, title, content, mount = document.body, onOpenChange } = {}) {
  const root = document.createElement('div');
  root.className = 'sheet';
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

  const grip = document.createElement('span');
  grip.className = 'sheet__grip';
  grip.setAttribute('aria-hidden', 'true');
  const head = document.createElement('div');
  head.className = 'sheet__head';
  const h = document.createElement('h2');
  h.className = 'sheet__title';
  h.id = `${id}-title`;
  h.textContent = title;
  const close = Button({ label: `Close ${title}`, iconOnly: true, icon: CLOSE_ICON, variant: 'ghost', onClick: () => api.close() });
  head.append(h, close);
  const body = document.createElement('div');
  body.className = 'sheet__body';
  body.append(content);
  panel.append(grip, head, body);
  root.append(scrim, panel);
  mount.append(root);

  let returnFocus = null;
  let hideTimer = 0;
  scrim.addEventListener('click', () => api.close());
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); api.close(); return; }
    if (e.key !== 'Tab') return;
    const items = [...panel.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // drag-down to dismiss on the grip/header
  let startY = null;
  head.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; startY = e.clientY; });
  window.addEventListener('pointerup', (e) => {
    if (startY !== null && e.clientY - startY > 60) api.close();
    startY = null;
  });

  const durMs = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-slow')) || 0;

  const api = {
    el: root,
    get isOpen() { return root.classList.contains('is-open'); },
    open(trigger) {
      if (api.isOpen) return;
      if (openSheet && openSheet !== api) openSheet.close(false);
      openSheet = api;
      returnFocus = trigger || document.activeElement;
      clearTimeout(hideTimer);
      root.hidden = false;
      requestAnimationFrame(() => {
        root.classList.add('is-open');
        panel.focus({ preventScroll: true });
      });
      onOpenChange && onOpenChange(true);
    },
    close(restore = true) {
      if (!api.isOpen) return;
      root.classList.remove('is-open');
      if (openSheet === api) openSheet = null;
      hideTimer = setTimeout(() => { root.hidden = true; }, durMs());
      if (restore && returnFocus && returnFocus.focus) returnFocus.focus({ preventScroll: true });
      onOpenChange && onOpenChange(false);
    },
    toggle(trigger) { api.isOpen ? api.close() : api.open(trigger); },
  };
  return api;
}
