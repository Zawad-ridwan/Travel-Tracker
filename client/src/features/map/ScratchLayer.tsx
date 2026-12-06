import { useEffect, useRef, useState } from 'react';
import { GeoJSON } from 'react-leaflet';
import type { Feature, FeatureCollection } from 'geojson';
import type { Layer, LeafletMouseEvent } from 'leaflet';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { NUMERIC_TO_ALPHA2 } from './countryIds';
import { flatWorldShapes } from './worldShapes';

export interface CountryPick {
  code: string;
  name: string;
  lat: number;
  lng: number;
}

interface ScratchLayerProps {
  visited: Set<string>;
  wishlist: Set<string>;
  onPick: (country: CountryPick) => void;
}

/** Country outlines (Natural Earth, via world-atlas), downloaded only when the map is shown. */
let shapesPromise: Promise<FeatureCollection> | null = null;
function loadShapes() {
  shapesPromise ??= import('world-atlas/countries-110m.json').then((mod) => {
    const topo = (mod.default ?? mod) as unknown as Topology;
    return flatWorldShapes(feature(topo, topo.objects.countries as GeometryCollection) as FeatureCollection);
  });
  return shapesPromise;
}

const codeOf = (f: Feature) => NUMERIC_TO_ALPHA2[String(f.id ?? '')] ?? null;

/**
 * The scratch map: countries you have been to fill with colour, countries you want to visit
 * are outlined. Tap a country to mark it.
 */
export function ScratchLayer({ visited, wishlist, onPick }: ScratchLayerProps) {
  const [shapes, setShapes] = useState<FeatureCollection | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    let alive = true;
    void loadShapes().then((s) => alive && setShapes(s));
    return () => {
      alive = false;
    };
  }, []);

  if (!shapes) return null;

  // Leaflet reads styles once, so a new key redraws the layer when the lists change
  const key = `${[...visited].sort().join()}|${[...wishlist].sort().join()}`;

  return (
    <GeoJSON
      key={key}
      data={shapes}
      style={(f) => {
        const code = f ? codeOf(f) : null;
        const status = code && visited.has(code) ? 'visited' : code && wishlist.has(code) ? 'wishlist' : 'none';
        return { className: `tt-country tt-country--${status}`, weight: 1 };
      }}
      onEachFeature={(f: Feature, layer: Layer) => {
        const code = codeOf(f);
        if (!code) return;
        const name = String((f.properties as { name?: string } | null)?.name ?? code);
        layer.on('click', (e: LeafletMouseEvent) => pick.current({ code, name, lat: e.latlng.lat, lng: e.latlng.lng }));
      }}
    />
  );
}
