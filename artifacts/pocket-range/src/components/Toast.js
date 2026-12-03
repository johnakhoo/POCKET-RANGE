/**
 * Toast — polite live-region notices, stacked above the thumb zone.
 * @param {{mount?:Element}} opts
 * @returns {{show:(message:string, opts?:{tone?:'neutral'|'accent', duration?:number})=>void}}
 */
export function Toast({ mount = document.body } = {}) {
  const region = document.createElement('div');
  region.className = 'toasts';
  region.setAttribute('role', 'status');
  region.setAttribute('aria-live', 'polite');
  mount.append(region);
  const tokenMs = (name) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;

  function show(message, { tone = 'neutral', duration } = {}) {
    // keep at most two on screen
    while (region.children.length >= 2) region.firstElementChild.remove();
    const t = document.createElement('div');
    t.className = `toast toast--${tone}`;
    t.textContent = message;
    region.append(t);
    requestAnimationFrame(() => t.classList.add('is-in'));
    const life = duration ?? tokenMs('--dur-toast');
    setTimeout(() => {
      t.classList.remove('is-in');
      setTimeout(() => t.remove(), tokenMs('--dur-base') + 20);
    }, life);
  }
  return { show };
}
