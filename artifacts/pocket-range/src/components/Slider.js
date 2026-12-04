let uid = 0;
/**
 * Slider — native range input with token styling and live value readout.
 * @param {{label:string, min:number, max:number, step?:number, value?:number,
 *   format?:(v:number)=>string, onInput?:(v:number)=>void}} opts
 */
export function Slider({ label, min, max, step = 1, value = min, format = String, onInput } = {}) {
  const id = `slider-${++uid}`;
  const root = document.createElement('div');
  root.className = 'slider';
  const head = document.createElement('div');
  head.className = 'slider__head';
  const lab = document.createElement('label');
  lab.className = 'field-label';
  lab.htmlFor = id;
  lab.textContent = label;
  const out = document.createElement('output');
  out.className = 'slider__value';
  out.htmlFor = id;
  out.setAttribute('aria-live', 'off'); // Input aria-valuetext already speaks the same value.
  head.append(lab, out);
  const input = document.createElement('input');
  input.type = 'range';
  input.id = id;
  input.className = 'slider__input';
  Object.assign(input, { min: String(min), max: String(max), step: String(step), value: String(value) });

  function sync() {
    const v = Number(input.value);
    const pct = ((v - min) / (max - min)) * 100;
    input.style.setProperty('--fill', `${pct}%`);
    out.textContent = format(v);
    input.setAttribute('aria-valuetext', format(v));
    return v;
  }
  input.addEventListener('input', () => { const v = sync(); onInput && onInput(v); });
  sync();
  root.append(head, input);
  return {
    el: root,
    get value() { return Number(input.value); },
    set(v) { input.value = String(v); sync(); },
  };
}
