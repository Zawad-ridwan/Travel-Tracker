import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { CountryStatus, ExperienceGroup, NearbyCategory, SavePlaceInput, SavedPlace } from '@tt/shared';
import { useAuth, useSetUser } from '@/features/auth/useAuth';
import { api } from '@/lib/api';

/** A value that only updates after the user stops typing for `ms`. */
export function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

export function usePlaceSearch(query: string) {
  const q = useDebounced(query.trim());
  return useQuery({
    queryKey: ['places', 'search', q.toLowerCase()],
    queryFn: async () => (await api.places.search(q)).results,
    enabled: q.length >= 2,
    staleTime: 60 * 60_000,
    placeholderData: keepPreviousData,
  });
}

export function useDestination(id: string) {
  return useQuery({
    queryKey: ['places', 'detail', id],
    queryFn: () => api.places.get(id),
    staleTime: 60 * 60_000,
  });
}

/** One kind of local experience; each tab loads only when it is opened. */
export function useExperiences(id: string, group: ExperienceGroup) {
  return useQuery({
    queryKey: ['places', 'experiences', id, group],
    queryFn: () => api.places.experiences(id, group),
    staleTime: 60 * 60_000,
    // The server already tries several map servers; one more go is enough
    retry: 1,
  });
}

/** Weather for a spot (rounded so nearby requests share the cache). */
export function useWeather(coords: { lat: number; lng: number } | null | undefined) {
  const lat = coords ? Number(coords.lat.toFixed(2)) : null;
  const lng = coords ? Number(coords.lng.toFixed(2)) : null;
  return useQuery({
    queryKey: ['places', 'weather', lat, lng],
    queryFn: () => api.places.weather(lat!, lng!),
    enabled: lat !== null && lng !== null,
    staleTime: 15 * 60_000,
  });
}

export function useNearby(coords: { lat: number; lng: number } | null, category: NearbyCategory) {
  return useQuery({
    queryKey: ['places', 'nearby', category, coords?.lat.toFixed(3), coords?.lng.toFixed(3)],
    queryFn: async () => (await api.places.nearby(coords!.lat, coords!.lng, category)).places,
    enabled: coords !== null,
    staleTime: 5 * 60_000,
  });
}

export function useFeed() {
  const { user, isLoading } = useAuth();
  return useQuery({
    // A different feed for each person (and one for visitors)
    queryKey: ['places', 'feed', user?.id ?? 'visitor', user?.travelStyles.join(',') ?? ''],
    queryFn: api.places.feed,
    enabled: !isLoading,
    staleTime: 30 * 60_000,
    // Photos the server was still fetching arrive a few seconds later: ask again (at most twice)
    refetchInterval: (query) =>
      query.state.data?.items.some((item) => !item.image) && query.state.dataUpdateCount < 3 ? 6000 : false,
  });
}

/* ---------------- Wishlist ---------------- */

export const SAVED_KEY = ['saved'] as const;
export const MAP_KEY = ['map', 'layers'] as const;

export function useSavedPlaces() {
  const { isLoggedIn } = useAuth();
  return useQuery({
    queryKey: SAVED_KEY,
    queryFn: async () => (await api.saved.list()).places,
    enabled: isLoggedIn,
  });
}

/** Adds or removes a wishlist entry, keeping the list and the map up to date. */
export function useToggleSaved() {
  const queryClient = useQueryClient();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: SAVED_KEY });
    void queryClient.invalidateQueries({ queryKey: MAP_KEY });
  };

  const add = useMutation({
    mutationFn: (input: SavePlaceInput) => api.saved.add(input),
    onSuccess: ({ place }) => {
      queryClient.setQueryData<SavedPlace[]>(SAVED_KEY, (list) =>
        list && !list.some((p) => p.id === place.id) ? [place, ...list] : list,
      );
      refresh();
      toast.success(`Saved ${place.name} to your wishlist`);
    },
    onError: (err) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (place: SavedPlace) => api.saved.remove(place.id),
    onSuccess: (_data, place) => {
      queryClient.setQueryData<SavedPlace[]>(SAVED_KEY, (list) => list?.filter((p) => p.id !== place.id));
      refresh();
      toast(`Removed ${place.name} from your wishlist`);
    },
    onError: (err) => toast.error(err.message),
  });

  return { add, remove };
}

/** Marks a country on the scratch map. */
export function useSetCountry() {
  const queryClient = useQueryClient();
  const setUser = useSetUser();
  return useMutation({
    mutationFn: ({ code, status }: { code: string; status: CountryStatus }) => api.users.setCountry(code, status),
    onSuccess: ({ user }) => {
      setUser(user);
      void queryClient.invalidateQueries({ queryKey: MAP_KEY });
    },
    onError: (err) => toast.error(err.message),
  });
}

export function useMapLayers() {
  const { isLoggedIn } = useAuth();
  return useQuery({ queryKey: MAP_KEY, queryFn: api.map.layers, enabled: isLoggedIn });
}
