import { countryName, type RecapResponse } from '@tt/shared';
import { COVER_COLORS } from '@/features/trips/covers';
import { formatDateRange } from '@/lib/format';

/**
 * The shareable recap card, drawn as an SVG (1080 × 1350, the size social apps like).
 * Pure text in, pure text out, so it can be shown on the page and turned into a PNG.
 */

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

function escape(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Fits the route into a box, keeping its shape (simple equirectangular projection). */
export function projectRoute(points: { lat: number; lng: number }[], box: { x: number; y: number; w: number; h: number }) {
  if (points.length === 0) return [];
  const xs = points.map((p) => p.lng * Math.cos((points[0]!.lat * Math.PI) / 180));
  const ys = points.map((p) => -p.lat);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const scale = Math.min(box.w / spanX, box.h / spanY);
  const offsetX = box.x + (box.w - spanX * scale) / 2;
  const offsetY = box.y + (box.h - spanY * scale) / 2;
  return xs.map((x, i) => ({
    x: Math.round(offsetX + (x - minX) * scale),
    y: Math.round(offsetY + (ys[i]! - minY) * scale),
  }));
}

export function recapSvg(recap: RecapResponse) {
  const [from, via, to] = COVER_COLORS[recap.trip.cover];
  const route = projectRoute(
    recap.checkIns.map((c) => ({ lat: c.lat, lng: c.lng })),
    { x: 120, y: 420, w: 840, h: 420 },
  );
  const line = route.map((p) => `${p.x},${p.y}`).join(' ');
  const stats: [string, string][] = [
    [String(recap.days), recap.days === 1 ? 'day' : 'days'],
    [recap.km >= 100 ? Math.round(recap.km).toLocaleString('en') : String(recap.km), 'km'],
    [String(recap.checkIns.length), recap.checkIns.length === 1 ? 'check-in' : 'check-ins'],
    [String(recap.countries.length), recap.countries.length === 1 ? 'country' : 'countries'],
    [String(recap.cities), recap.cities === 1 ? 'city' : 'cities'],
    [recap.ecoScore === null ? '—' : String(recap.ecoScore), 'eco score'],
  ];
  const statCells = stats
    .map(([value, label], i) => {
      const x = 90 + (i % 3) * 300;
      const y = 960 + Math.floor(i / 3) * 150;
      return `<g transform="translate(${x} ${y})">
        <rect width="270" height="125" rx="28" fill="white" fill-opacity="0.16"/>
        <text x="30" y="68" font-size="56" font-weight="800" fill="white" font-family="Georgia, serif">${escape(value)}</text>
        <text x="30" y="104" font-size="26" fill="white" fill-opacity="0.85" font-family="system-ui, sans-serif">${escape(label)}</text>
      </g>`;
    })
    .join('');
  const countries = recap.countries.map((c) => countryName(c) ?? c).join(' · ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${from}"/><stop offset="0.55" stop-color="${via}"/><stop offset="1" stop-color="${to}"/>
    </linearGradient>
    <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="2" fill="white" fill-opacity="0.12"/></pattern>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <rect width="100%" height="100%" fill="url(#dots)"/>
  <text x="90" y="120" font-size="28" letter-spacing="6" fill="white" fill-opacity="0.85" font-family="system-ui, sans-serif" font-weight="700">TRIP RECAP</text>
  <text x="90" y="210" font-size="64" font-weight="800" fill="white" font-family="Georgia, serif">${escape(recap.trip.title.slice(0, 24))}</text>
  <text x="90" y="270" font-size="32" fill="white" fill-opacity="0.9" font-family="system-ui, sans-serif">${escape(formatDateRange(recap.trip.startDate, recap.trip.endDate))}</text>
  <text x="90" y="320" font-size="28" fill="white" fill-opacity="0.85" font-family="system-ui, sans-serif">${escape(countries.slice(0, 60))}</text>
  <rect x="90" y="380" width="900" height="500" rx="40" fill="black" fill-opacity="0.12"/>
  ${
    route.length > 1
      ? `<polyline points="${line}" fill="none" stroke="white" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2 18"/>`
      : ''
  }
  ${route.map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="${i === 0 || i === route.length - 1 ? 16 : 10}" fill="white"/>`).join('')}
  ${route.length === 0 ? `<text x="540" y="640" text-anchor="middle" font-size="34" fill="white" fill-opacity="0.85" font-family="system-ui, sans-serif">No check-ins on this trip</text>` : ''}
  ${statCells}
  <text x="90" y="1300" font-size="28" fill="white" fill-opacity="0.85" font-family="system-ui, sans-serif">Travel Tracker · Plan it. Live it. Stamp it.</text>
</svg>`;
}

/** Turns the SVG into a PNG file (for downloading or sharing). */
export async function recapPng(svg: string): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.width = CARD_WIDTH;
    image.height = CARD_HEIGHT;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Could not draw the card'));
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    canvas.getContext('2d')!.drawImage(image, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not draw the card');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
