/**
 * Chip — small status label. Non-interactive by default.
 * @param {{label:string, tone?:'neutral'|'forest'|'accent', dot?:boolean}} opts
 */
export function Chip({ label, tone = 'neutral', dot = false } = {}) {
  const el = document.createElement('span');
  el.className = `chip chip--${tone}`;
  if (dot) {
    const d = document.createElement('span');
    d.className = 'chip__dot';
    d.setAttribute('aria-hidden', 'true');
    el.append(d);
  }
  const t = document.createElement('span');
  t.textContent = label;
  el.append(t);
  return { el, setLabel: (s) => { t.textContent = s; } };
}
