/**
 * Hide only the dialog's siblings/ancestor siblings, never its own container.
 * Native inert blocks background input; aria-hidden + a focus guard support older
 * browsers. Live-only toast hosts remain available to announce modal actions.
 */
export function isolateModal(root, panel) {
  const previous = [];
  let branch = root;
  while (branch.parentElement) {
    const parent = branch.parentElement;
    for (const sibling of parent.children) {
      if (sibling === branch || /^(SCRIPT|STYLE|LINK)$/.test(sibling.tagName)
        || sibling.id === 'toasts' || sibling.matches('[data-live-region-host]')) continue;
      previous.push({ node: sibling, inert: sibling.getAttribute('inert'), hidden: sibling.getAttribute('aria-hidden') });
      sibling.setAttribute('inert', '');
      sibling.setAttribute('aria-hidden', 'true');
    }
    if (parent === document.body) break;
    branch = parent;
  }
  const overflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  const guard = (event) => { if (!panel.contains(event.target)) panel.focus({ preventScroll: true }); };
  document.addEventListener('focusin', guard);
  return () => {
    document.removeEventListener('focusin', guard);
    document.body.style.overflow = overflow;
    for (const { node, inert, hidden } of previous) {
      if (inert === null) node.removeAttribute('inert'); else node.setAttribute('inert', inert);
      if (hidden === null) node.removeAttribute('aria-hidden'); else node.setAttribute('aria-hidden', hidden);
    }
  };
}
