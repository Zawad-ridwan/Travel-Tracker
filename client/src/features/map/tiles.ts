import type { Theme } from '@/lib/theme';

/**
 * Map tiles from CARTO (free for non-commercial use, with attribution), drawn from
 * OpenStreetMap data. A light and a dark style to match the app's theme.
 */
export function tileLayer(theme: Theme) {
  return {
    url:
      theme === 'dark'
        ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
        : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 19,
  };
}
