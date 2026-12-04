/** Preserve the selected hue where possible, adjusting lightness for small text. */
export function readableSurfaceAccent(accent, surfaces) {
  const original = parseColor(accent);
  if (!original) return '#24272a';
  const backgrounds = surfaces.filter((value) => parseColor(value));
  if (!backgrounds.length) return accent;
  const passes = (color) => backgrounds.every((bg) => contrastRatio(color, bg) >= 4.5);
  if (passes(accent)) return accent;
  for (let step = 1; step <= 100; step++) {
    for (const end of [0, 255]) {
      const mixed = original.slice(0, 3).map((v) => Math.round(v + (end - v) * step / 100));
      const candidate = `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      if (passes(candidate)) return candidate;
    }
  }
  return readableAccent(backgrounds[0]);
}
/** Small browser-independent sRGB helpers for WCAG contrast checks. */
export function parseColor(value) {
  if (typeof value !== 'string') return null;
  const hex = value.trim().match(/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length < 5) h = [...h].map((c) => c + c).join('');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
      .concat(h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1);
  }
  if (value.trim() === 'transparent') return [0, 0, 0, 0];
  const rgb = value.trim().match(/^rgba?\((.+)\)$/i);
  if (!rgb) return null;
  const parts = rgb[1].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.length > 4) return null;
  const result = parts.slice(0, 3).map((p) => p.endsWith('%') ? parseFloat(p) * 2.55 : Number(p));
  result.push(parts[3] === undefined ? 1 : parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : Number(parts[3]));
  return result.every(Number.isFinite) ? result : null;
}

export function composite(fg, bg) {
  const a = fg[3] ?? 1;
  return [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a)).concat(1);
}

function luminance(color) {
  const linear = color.slice(0, 3).map((n) => {
    const s = Math.min(255, Math.max(0, n)) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

export function contrastRatio(a, b) {
  const left = typeof a === 'string' ? parseColor(a) : a;
  const right = typeof b === 'string' ? parseColor(b) : b;
  if (!left || !right) return null;
  const back = composite(right, [255, 255, 255, 1]);
  const fore = composite(left, back);
  const l1 = luminance(fore), l2 = luminance(back);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function readableAccent(accent) {
  return contrastRatio('#121614', accent) >= contrastRatio('#faf8f3', accent)
    ? '#121614' : '#faf8f3';
}
