/**
 * Button — token-styled native <button>.
 * @param {{label:string, variant?:'primary'|'quiet'|'ghost', icon?:string, iconOnly?:boolean,
 *   onClick?:(e:Event)=>void, pressed?:boolean, controls?:string, expanded?:boolean,
 *   disabled?:boolean, className?:string}} opts
 */
export function Button({ label, variant = 'quiet', icon, iconOnly = false, onClick, pressed,
  controls, expanded, disabled = false, className = '' } = {}) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `btn btn--${variant}${iconOnly ? ' btn--icon' : ''} ${className}`.trim();
  if (icon) {
    const i = document.createElement('span');
    i.className = 'btn__icon';
    i.setAttribute('aria-hidden', 'true');
    i.innerHTML = icon;
    el.append(i);
  }
  const text = document.createElement('span');
  text.className = iconOnly ? 'visually-hidden' : 'btn__label';
  text.textContent = label;
  el.append(text);
  if (typeof pressed === 'boolean') el.setAttribute('aria-pressed', String(pressed));
  if (controls) el.setAttribute('aria-controls', controls);
  if (typeof expanded === 'boolean') el.setAttribute('aria-expanded', String(expanded));
  el.disabled = disabled;
  if (onClick) el.addEventListener('click', onClick);
  return el;
}
