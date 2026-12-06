import { useEffect, type ReactNode } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { cn } from '@/lib/cn';
import { pinIcon, youAreHereIcon, type PinTone } from './pins';
import { TILE_LAYER, WORLD_BOUNDS } from './tiles';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  tone?: PinTone;
  /** Short text inside the pin, e.g. "1" or "☕". */
  label?: string;
  /** Read by screen readers and shown on hover. */
  title: string;
  popup?: ReactNode;
}

export interface MapViewProps {
  markers?: MapMarker[];
  /** A route to draw, as [lat, lng] pairs. */
  line?: [number, number][];
  /** Dashed line = an estimate (straight lines). */
  dashed?: boolean;
  /** More lines, e.g. one journey per trip. */
  lines?: { id: string; points: [number, number][]; dashed?: boolean; tone?: 'primary' | 'accent' }[];
  /** Where to look when there is nothing to fit. */
  center?: [number, number];
  zoom?: number;
  you?: { lat: number; lng: number } | null;
  className?: string;
  /** Extra layers (e.g. the scratch map). */
  children?: ReactNode;
}

/** Zooms the map so every marker and the route are in view. */
function FitToContent({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((p) => p.join(',')).join(';');
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0]!, Math.max(map.getZoom(), 13));
      return;
    }
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 15 });
    // Only refit when the set of points changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

/** A Leaflet map in the app's style, with pins and an optional route. Loaded on demand. */
export default function MapView({
  markers = [],
  line,
  dashed = false,
  lines = [],
  center = [20, 0],
  zoom = 2,
  you,
  className,
  children,
}: MapViewProps) {
  const points: [number, number][] = [
    ...markers.map((m) => [m.lat, m.lng] as [number, number]),
    ...(line ?? []),
    ...lines.flatMap((l) => l.points),
    ...(you ? [[you.lat, you.lng] as [number, number]] : []),
  ];

  return (
    <div className={cn('relative isolate overflow-hidden rounded-3xl border border-line', className)}>
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom
        className="size-full"
        worldCopyJump
        // Zoomed out no further than one world, and kept from drifting off the top or bottom
        minZoom={2}
        maxBounds={WORLD_BOUNDS}
        maxBoundsViscosity={1}
      >
        <TileLayer
          url={TILE_LAYER.url}
          attribution={TILE_LAYER.attribution}
          maxZoom={TILE_LAYER.maxZoom}
          className={TILE_LAYER.className}
        />
        {children}
        {line && line.length > 1 && (
          <Polyline
            positions={line}
            // The colour comes from CSS (.tt-route) so it follows the theme
            pathOptions={{ className: 'tt-route', color: '#c8492f', weight: 5, opacity: 0.85, dashArray: dashed ? '8 10' : undefined }}
          />
        )}
        {lines.map(
          (l) =>
            l.points.length > 1 && (
              <Polyline
                key={l.id}
                positions={l.points}
                pathOptions={{
                  className: l.tone === 'accent' ? 'tt-route tt-route--accent' : 'tt-route',
                  color: '#c8492f',
                  weight: 4,
                  opacity: 0.8,
                  dashArray: l.dashed ? '6 8' : undefined,
                }}
              />
            ),
        )}
        {markers.map((m) => (
          <Marker key={m.id} position={[m.lat, m.lng]} icon={pinIcon(m.tone ?? 'primary', m.label)} title={m.title} alt={m.title}>
            {m.popup && <Popup>{m.popup}</Popup>}
          </Marker>
        ))}
        {you && <Marker position={[you.lat, you.lng]} icon={youAreHereIcon} title="You are here" alt="You are here" />}
        <FitToContent points={points} />
      </MapContainer>
    </div>
  );
}
