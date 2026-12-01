import { lazy, Suspense } from 'react';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { MapViewProps } from './MapView';
import type { WorldMapProps } from './WorldMap';

/* Maps are a big download (Leaflet and country shapes), so they load only when shown. */

const MapViewChunk = lazy(() => import('./MapView'));
const WorldMapChunk = lazy(() => import('./WorldMap'));

function MapSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn('rounded-3xl', className)} />;
}

export function LazyMapView(props: MapViewProps) {
  return (
    <Suspense fallback={<MapSkeleton className={props.className} />}>
      <MapViewChunk {...props} />
    </Suspense>
  );
}

export function LazyWorldMap(props: WorldMapProps) {
  return (
    <Suspense fallback={<MapSkeleton className={props.className} />}>
      <WorldMapChunk {...props} />
    </Suspense>
  );
}
