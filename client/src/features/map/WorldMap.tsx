import { useState } from 'react';
import { Popup } from 'react-leaflet';
import { Check, Heart, X } from 'lucide-react';
import type { CountryStatus } from '@tt/shared';
import { countryFlag } from '@/lib/format';
import MapView, { type MapViewProps } from './MapView';
import { ScratchLayer, type CountryPick } from './ScratchLayer';

export interface WorldMapProps extends MapViewProps {
  /** Show the scratch-map countries. */
  scratch?: {
    visited: Set<string>;
    wishlist: Set<string>;
    /** Leave out for visitors: tapping a country then does nothing. */
    onMark?: (code: string, status: CountryStatus) => void;
  };
}

/** The Map tab's map: pins plus the scratch map of countries. */
export default function WorldMap({ scratch, ...props }: WorldMapProps) {
  const [picked, setPicked] = useState<CountryPick | null>(null);

  const mark = (status: CountryStatus) => {
    if (picked && scratch?.onMark) scratch.onMark(picked.code, status);
    setPicked(null);
  };

  const status: CountryStatus | null = picked
    ? scratch?.visited.has(picked.code)
      ? 'visited'
      : scratch?.wishlist.has(picked.code)
        ? 'wishlist'
        : 'none'
    : null;

  return (
    <MapView {...props}>
      {scratch && (
        <ScratchLayer
          visited={scratch.visited}
          wishlist={scratch.wishlist}
          onPick={(c) => scratch.onMark && setPicked(c)}
        />
      )}
      {picked && (
        <Popup position={[picked.lat, picked.lng]} eventHandlers={{ remove: () => setPicked(null) }}>
          <div className="flex min-w-48 flex-col gap-2 font-sans">
            <p className="text-base font-semibold text-ink">
              {countryFlag(picked.code)} {picked.name}
            </p>
            <div className="flex flex-col gap-1.5">
              <button type="button" className="tt-popup-btn" aria-pressed={status === 'visited'} onClick={() => mark('visited')}>
                <Check className="size-4" /> I&apos;ve been here
              </button>
              <button type="button" className="tt-popup-btn" aria-pressed={status === 'wishlist'} onClick={() => mark('wishlist')}>
                <Heart className="size-4" /> I want to go
              </button>
              {status !== 'none' && (
                <button type="button" className="tt-popup-btn" onClick={() => mark('none')}>
                  <X className="size-4" /> Clear
                </button>
              )}
            </div>
          </div>
        </Popup>
      )}
    </MapView>
  );
}
