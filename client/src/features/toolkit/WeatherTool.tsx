import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui';
import { PlaceSearch } from '@/features/places/PlaceSearch';
import { WeatherCard } from '@/features/places/WeatherCard';
import { useNextTripSpot } from './useDefaultCountry';

type Spot = { name: string; lat: number; lng: number };

/** The forecast for any city, your location, or your next trip. */
export function WeatherTool() {
  const nextTrip = useNextTripSpot();
  const [spot, setSpot] = useState<Spot | null>(null);
  const [locating, setLocating] = useState(false);
  const shown = spot ?? nextTrip;

  const useMyLocation = () => {
    if (!('geolocation' in navigator)) return toast.error('This browser cannot share your location');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSpot({ name: 'Your location', lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast.error('Could not get your location');
      },
      { timeout: 15_000, maximumAge: 10 * 60_000 },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <PlaceSearch
        label="City"
        onSelect={(p) => setSpot({ name: `${p.name}${p.country ? `, ${p.country}` : ''}`, lat: p.lat, lng: p.lng })}
      />
      <Button variant="ghost" size="sm" className="-mt-2 self-start" loading={locating} onClick={useMyLocation}>
        {!locating && <LocateFixed />} Use my location
      </Button>
      {shown ? (
        <>
          <p className="font-semibold">
            {shown.name}
            {!spot && nextTrip && <span className="font-normal text-muted"> · your next trip</span>}
          </p>
          <WeatherCard lat={shown.lat} lng={shown.lng} compact />
        </>
      ) : (
        <p className="text-muted">Search a city to see its 7-day forecast.</p>
      )}
    </div>
  );
}
