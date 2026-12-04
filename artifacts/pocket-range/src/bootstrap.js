import { createThemeController } from './kit/ThemeController.js';
import { createInspector } from './kit/Inspect.js';
import './styles/inspect.css';
import './styles/responsive.css';
import { registerOffline } from './pwa/register.js';

const theme = createThemeController();
const inspect = createInspector();
const base = import.meta.env.BASE_URL;
const route = window.location.pathname.slice(base.replace(/\/$/, '').length).replace(/\/+$/, '') || '/';

if (route === '/kit') {
  document.title = 'Design kit · POCKET RANGE';
  document.querySelector('meta[name="description"]').content = 'Inspect and tune the shared POCKET RANGE design tokens and vanilla JavaScript components on your phone.';
  document.body.classList.add('is-kit');
  document.getElementById('app').classList.remove('app');
  const skip = document.querySelector('.skip-link');
  skip.href = '#kit-main';
  skip.textContent = 'Skip to design kit';
  const { mountKit } = await import('./kit/KitPage.js');
  await mountKit({ root: document.getElementById('app'), theme, inspect });
} else {
  await import('./main.js');
  const meta = document.getElementById('header-meta');
  const { Button } = await import('./components/Button.js');
  const inspectBtn = Button({ label: 'Inspect', variant: 'ghost', pressed: inspect.enabled, onClick: () => inspect.toggle() });
  inspectBtn.classList.add('header-inspect');
  const kit = document.createElement('a');
  kit.className = 'btn btn--ghost header-kit';
  kit.href = `${base}kit`;
  kit.textContent = 'Kit';
  kit.setAttribute('aria-label', 'Open design kit');
  const chip = meta.firstElementChild;
  if (chip) {
    chip.classList.add('header-shot-chip');
    document.querySelector('.dock')?.setAttribute('aria-label', 'Simulated session and actions');
  }
  meta.append(inspectBtn, kit);
  document.addEventListener('pocket-range:inspect-change', () => inspectBtn.setAttribute('aria-pressed', String(inspect.enabled)));
}
// Move focus as well as the viewport; the destination remains outside Tab order.
document.querySelector('.skip-link')?.addEventListener('click', (event) => {
  const target = document.querySelector(event.currentTarget.hash);
  if (!target) return;
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView?.({ block: 'start', behavior: 'auto' });
});
if (import.meta.env.PROD) void registerOffline({ base });
document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
document.querySelector('meta[property="og:description"]')?.setAttribute('content', document.querySelector('meta[name="description"]').content);
inspect.refresh();
