import { MetricCard } from '../components/MetricCard.js';
import { Chip } from '../components/Chip.js';

/** ResultCard — last-shot summary pinned to the top of the range, clear of the ball. */
export function ResultCard({ mount }) {
  const el = document.createElement('section');
  el.className = 'result';
  el.setAttribute('aria-label', 'Last shot result');
  el.hidden = true;
  const announcement = document.createElement('p');
  announcement.className = 'visually-hidden';
  announcement.setAttribute('role', 'status');
  announcement.setAttribute('aria-atomic', 'true');
  (document.getElementById('toasts') || mount).append(announcement);
  const head = document.createElement('div');
  head.className = 'result__head';
  const title = document.createElement('span');
  title.className = 'result__title';
  const chip = Chip({ label: 'Simulated', tone: 'accent' });
  head.append(title, chip.el);
  const grid = document.createElement('div');
  grid.className = 'result__grid';
  const carry = MetricCard({ label: 'Carry', unit: 'yd', compact: true });
  const offline = MetricCard({ label: 'Offline', compact: true });
  const points = MetricCard({ label: 'Points', compact: true });
  grid.append(carry.el, offline.el, points.el);
  el.append(head, grid);
  mount.append(el);

  return {
    el,
    show(shot, { replay = false } = {}) {
      const off = Math.abs(shot.offline);
      title.textContent = shot.targetYards != null
        ? `${replay ? 'Replay' : 'Shot'} \u00B7 on the ${shot.targetYards} yd green`
        : `${replay ? 'Replay' : 'Shot'} \u00B7 missed the greens`;
      carry.update({ value: shot.carry.toFixed(1) });
      offline.update({ value: off < 0.05 ? '0.0' : off.toFixed(1), unit: off < 0.05 ? 'yd' : `yd ${shot.offline < 0 ? 'L' : 'R'}` });
      points.update({ value: String(shot.points) });
      el.hidden = false;
      el.classList.remove('is-in');
      void el.offsetWidth;
      el.classList.add('is-in');
      announcement.textContent = `${replay ? 'Replay' : 'Shot'} complete. Simulated carry ${shot.carry.toFixed(1)} yards. ${
        off < 0.05 ? 'On the centre line' : `${off.toFixed(1)} yards ${shot.offline < 0 ? 'left' : 'right'}`
      }. ${shot.points} points. ${shot.targetYards == null ? 'Missed the greens.' : `On the ${shot.targetYards} yard green.`}`;
    },
    hide() { el.hidden = true; el.classList.remove('is-in'); announcement.textContent = ''; },
  };
}
