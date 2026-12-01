import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { CheckIn, ProgressResponse } from '@tt/shared';
import { mockApi } from '@/test/mockApi';
import { renderAt, TEST_USER } from '@/test/render';

vi.mock('@/features/map/lazy', () => ({
  LazyMapView: () => <div data-testid="map" />,
  LazyWorldMap: () => <div data-testid="map" />,
}));

const CHECK_IN: CheckIn = {
  id: 'c1',
  tripId: null,
  placeName: 'Lalbagh Fort',
  city: 'Dhaka',
  countryCode: 'BD',
  lat: 23.7188,
  lng: 90.3882,
  note: 'Beautiful at sunset',
  mode: 'rickshaw',
  distanceKm: 3.2,
  co2Kg: 0.1,
  localDate: '2026-10-14',
  localTime: '17:40',
  photos: [],
  createdAt: '2026-10-14T11:40:00.000Z',
};

const STATS = {
  countries: 1, cities: 1, continents: 1, km: 3, daysAbroad: 0, checkIns: 1, photos: 0, greenArrivals: 1,
  co2Kg: 0, tripsPlanned: 0, tripsFinished: 0, tripsUnderBudget: 0, nightCheckIns: 0, earlyCheckIns: 0,
  journalBestStreak: 0, practiceDays: 0,
};

const PROGRESS: ProgressResponse = {
  stats: STATS,
  passport: [{ countryCode: 'BD', firstVisit: '2026-10-14', checkIns: 1, cities: 1 }],
  badges: [{ id: 'first-checkin', earnedAt: '2026-10-14T11:40:00.000Z' }],
  week: { start: '2026-10-12', challenges: [{ id: 'checkin-3', progress: 1, goal: 3, done: false }] },
  streaks: { journal: 2, practice: 0 },
  rewards: { xp: 0, newCountry: null, newCity: null, badges: [], challenges: [], levelUp: false },
  user: TEST_USER,
};

afterEach(() => {
  Object.defineProperty(navigator, 'geolocation', { value: undefined, configurable: true });
});

describe('journeys', () => {
  it('shows the numbers and the timeline', async () => {
    mockApi({
      '/auth/me': { body: { user: TEST_USER } },
      '/checkins': { body: { checkIns: [CHECK_IN] } },
      '/progress': { body: PROGRESS },
      '/trips': { body: { trips: [] } },
    });
    renderAt('/journeys');

    expect(await screen.findByText(/Lalbagh Fort/)).toBeInTheDocument();
    expect(screen.getByText('Beautiful at sunset')).toBeInTheDocument();
    expect(screen.getByText(/3\.2 km by rickshaw/)).toBeInTheDocument();
    expect(screen.getByText('km travelled')).toBeInTheDocument();
  });

  it('checks in where you are', async () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (ok: PositionCallback) =>
          ok({ coords: { latitude: 23.7188, longitude: 90.3882 } } as GeolocationPosition),
      },
    });
    const fetchMock = mockApi({
      '/auth/me': { body: { user: TEST_USER } },
      '/checkins': { body: { checkIns: [] } },
      '/progress': { body: PROGRESS },
      '/trips': { body: { trips: [] } },
      '/checkins/locate': { body: { placeName: 'Lalbagh Fort', city: 'Dhaka', countryCode: 'BD' } },
      'POST /checkins': {
        status: 201,
        body: {
          checkIn: CHECK_IN,
          user: TEST_USER,
          rewards: { xp: 10, newCountry: null, newCity: null, badges: [], challenges: [], levelUp: false },
        },
      },
    });
    renderAt('/journeys');
    
    await screen.findAllByText(/Ayesha/);
    fireEvent.click((await screen.findAllByRole('button', { name: /check in/i }))[0]!);
        expect(await screen.findByDisplayValue('Lalbagh Fort', {}, { timeout: 5000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /rickshaw/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /^check in$/i }).at(-1)!);

    await waitFor(() => {
      const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/checkins') && init?.method === 'POST');
      expect(post).toBeDefined();
      expect(JSON.parse(String(post![1]!.body))).toMatchObject({
        placeName: 'Lalbagh Fort',
        city: 'Dhaka',
        countryCode: 'BD',
        mode: 'rickshaw',
        lat: 23.7188,
      });
    });
  }, 15000);

  it('shows passport stamps, badges and challenges on the Me page', async () => {
    mockApi({
      '/auth/me': { body: { user: TEST_USER } },
      '/progress': { body: PROGRESS },
      '/journal': { body: { entries: [] } },
    });
    renderAt('/me');

    expect(await screen.findByRole('img', { name: /entry, bangladesh/i })).toBeInTheDocument();
    expect(screen.getByText(/Badges/)).toHaveTextContent('(1 of');
    expect(screen.getByText('Out and about')).toBeInTheDocument();
    expect(screen.getByText('1/3')).toBeInTheDocument();
  });
});
