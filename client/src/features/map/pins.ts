import L from 'leaflet';

export type PinTone = 'primary' | 'accent' | 'sun' | 'ink';

const COLORS: Record<PinTone, string> = {
  primary: 'var(--primary)',
  accent: 'var(--accent)',
  sun: 'var(--sun)',
  ink: 'var(--ink)',
};

const cache = new Map<string, L.DivIcon>();

/** Escapes text placed inside the pin's HTML. */
function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * A round map pin drawn with HTML (no image files to bundle), optionally with a short
 * label inside, such as a day number or an emoji.
 */
export function pinIcon(tone: PinTone, label = '', size = 30) {
  const key = `${tone}|${label}|${size}`;
  let icon = cache.get(key);
  if (!icon) {
    icon = L.divIcon({
      className: 'tt-pin',
      html: `<span style="--pin:${COLORS[tone]};width:${size}px;height:${size}px">${escapeHtml(label)}</span>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      popupAnchor: [0, -size / 2],
    });
    cache.set(key, icon);
  }
  return icon;
}

/** A pulsing dot for "you are here". */
export const youAreHereIcon = L.divIcon({
  className: 'tt-you',
  html: '<span></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});
