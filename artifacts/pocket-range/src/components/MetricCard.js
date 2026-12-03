/**
 * MetricCard — label / value / unit. Empty values render as an em dash, never fake data.
 * @param {{label:string, value?:string|number|null, unit?:string, note?:string, compact?:boolean}} opts
 */
export function MetricCard({ label, value = null, unit = '', note = '', compact = false } = {}) {
  const el = document.createElement('div');
  el.className = `metric${compact ? ' metric--compact' : ''}`;
  const l = document.createElement('span');
  l.className = 'metric__label';
  l.textContent = label;
  const v = document.createElement('span');
  v.className = 'metric__value';
  const n = document.createElement('span');
  n.className = 'metric__note';
  el.append(l, v);
  if (note) el.append(n);

  function update(next = {}) {
    const val = next.value ?? null;
    const empty = val === null || val === undefined || val === '';
    v.textContent = '';
    const num = document.createElement('span');
    num.className = 'metric__num';
    num.textContent = empty ? '\u2014' : String(val);
    v.append(num);
    if (!empty && (next.unit ?? unit)) {
      const u = document.createElement('span');
      u.className = 'metric__unit';
      u.textContent = next.unit ?? unit;
      v.append(u);
    }
    el.classList.toggle('is-empty', empty);
    el.setAttribute('aria-label', `${label}: ${empty ? 'no data yet' : `${val} ${next.unit ?? unit}`.trim()}`);
    if (next.note ?? note) n.textContent = next.note ?? note;
  }
  update({ value, unit, note });
  return { el, update };
}
