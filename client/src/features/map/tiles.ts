/**
 * Map pictures (tiles) from OpenStreetMap's own servers: free, no account and no key,
 * as long as the credit below stays on the map and use stays light
 * (https://operations.osmfoundation.org/policies/tiles/).
 *
 * There is one style. In dark mode the CSS turns it dark (see .tt-tiles in index.css).
 */
export const TILE_LAYER = {
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
  className: 'tt-tiles',
} as const;

/** The world, slightly wider than one copy, so the map cannot be dragged into empty grey space. */
export const WORLD_BOUNDS: [[number, number], [number, number]] = [
  [-85, -240],
  [85, 240],
];
