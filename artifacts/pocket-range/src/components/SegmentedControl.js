let uid = 0;
/**
 * SegmentedControl — radiogroup with roving tabindex and arrow-key support.
 * @param {{label:string, options:{value:string,label:string}[], value?:string,
 *   onChange?:(value:string)=>void}} opts
 */
export function SegmentedControl({ label, options, value, onChange, disabled = false } = {}) {
  const id = `seg-${++uid}`;
  const root = document.createElement('div');
  root.className = 'seg';
  const lab = document.createElement('span');
  lab.className = 'field-label';
  lab.id = `${id}-label`;
  lab.textContent = label;
  const group = document.createElement('div');
  group.className = 'seg__group';
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-labelledby', lab.id);
  group.setAttribute('aria-disabled', String(disabled));
  group.style.setProperty('--seg-count', String(options.length));
  const thumb = document.createElement('span');
  thumb.className = 'seg__thumb';
  thumb.setAttribute('aria-hidden', 'true');
  group.append(thumb);

  let current = value === null ? null : value ?? options[0]?.value;
  const buttons = options.map((opt) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seg__opt';
    b.setAttribute('role', 'radio');
    b.dataset.value = opt.value;
    b.textContent = opt.label;
    b.disabled = disabled;
    b.addEventListener('click', () => set(opt.value, true));
    group.append(b);
    return b;
  });

  group.addEventListener('keydown', (e) => {
    if (disabled || !options.length) return;
    const idx = options.findIndex((o) => o.value === current);
    let next = idx;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % options.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (Math.max(0, idx) - 1 + options.length) % options.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = options.length - 1;
    else return;
    e.preventDefault();
    set(options[next].value, true);
    buttons[next].focus();
  });

  function set(v, emit) {
    current = v;
    thumb.hidden = !options.some((o) => o.value === v);
    buttons.forEach((b, i) => {
      const on = b.dataset.value === v;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = !disabled && (on || (v === null && i === 0)) ? 0 : -1;
      if (on) thumb.style.transform = `translateX(${i * 100}%)`;
    });
    if (emit && onChange) onChange(v);
  }
  set(current, false);
  root.append(lab, group);
  return { el: root, get value() { return current; }, set: (v) => set(v, false) };
}
