import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { DestinationResponse } from '@tt/shared';
import { mockApi } from '@/test/mockApi';
import { renderAt, TEST_USER } from '@/test/render';

// Leaflet needs a real browser; the map itself is not what these tests check
vi.mock('@/features/map/lazy', () => ({
  LazyMapView: () => <div data-testid="map" />,
  LazyWorldMap: () => <div data-testid="map" />,
}));

const KYOTO: DestinationResponse = {
  place: {
    id: 'kyoto',
    name: 'Kyoto',
    region: 'Kansai',
    country: 'Japan',
    countryCode: 'JP',
    lat: 35.0116,
    lng: 135.7681,
    timezone: 'Asia/Tokyo',
    population: null,
  },
  summary: {
    title: 'Kyoto',
    extract: 'Kyoto was the capital of Japan for over a thousand years.',
    url: 'https://en.wikivoyage.org/wiki/Kyoto',
    source: 'wikivoyage',
    image: null,
  },
  sights: [
    {
      id: 'wp:1',
      title: 'Kinkaku-ji',
      description: 'Zen temple',
      extract: 'The Golden Pavilion.',
      lat: 35.0394,
      lng: 135.7292,
      image: null,
      url: 'https://en.wikipedia.org/wiki/Kinkaku-ji',
      distance: 4700,
    },
  ],
};

const TEA_HOUSE = { id: 'n1', name: 'Tea House', type: 'Café', lat: 35.01, lng: 135.76, distance: 250, address: '', cuisine: 'tea', openingHours: '', website: '' };

/** Each tab asks for its own group (?group=food). */
const EXPERIENCES = (url: string) => {
  const group = new URL(url, 'http://x').searchParams.get('group');
  return { body: { group, places: group === 'food' ? [TEA_HOUSE] : [] } };
};

describe('destination page', () => {
  it('shows the guide, its source and nearby sights', async () => {
    mockApi({ '/places/kyoto': { body: KYOTO } });
    renderAt('/places/kyoto');

    expect(await screen.findByRole('heading', { level: 1, name: 'Kyoto' })).toBeInTheDocument();
    expect(screen.getByText(/capital of Japan/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /full guide on wikivoyage/i })).toHaveAttribute('href', KYOTO.summary!.url);
    expect(screen.getByRole('heading', { name: 'Kinkaku-ji' })).toBeInTheDocument();
    expect(screen.getByText(/Zen temple · 4\.7 km/)).toBeInTheDocument();
    expect(screen.getByText(/local time/)).toBeInTheDocument();
  });

  it('lists local experiences by group', async () => {
    mockApi({ '/places/kyoto': { body: KYOTO }, '/places/kyoto/experiences': EXPERIENCES });
    renderAt('/places/kyoto?tab=local');

    expect(await screen.findByText('Tea House')).toBeInTheDocument();
    expect(screen.getByText('Café · tea · 250 m')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /culture/i }));
    expect(await screen.findByText(/nothing listed here yet/i)).toBeInTheDocument();
  });

  it('offers to add a sight to a trip', async () => {
    mockApi({
      '/auth/me': { body: { user: TEST_USER } },
      '/places/kyoto': { body: KYOTO },
      '/trips': { body: { trips: [] } },
      '/saved': { body: { places: [] } },
    });
    renderAt('/places/kyoto');

    fireEvent.click(await screen.findByRole('button', { name: /add to trip/i }));
    expect(await screen.findByRole('dialog', { name: /add to a trip/i })).toBeInTheDocument();
    // No trips yet, so it suggests planning one
    expect(await screen.findByText('No trips yet')).toBeInTheDocument();
  });

  it('says so when a place does not exist', async () => {
    mockApi({ '/places/atlantis': { status: 404, body: { error: { message: 'Place not found', code: 'NOT_FOUND' } } } });
    renderAt('/places/atlantis');
    expect(await screen.findByText(/could not find that place/i)).toBeInTheDocument();
  });
});
