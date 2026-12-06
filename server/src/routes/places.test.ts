import { describe, expect, it } from 'vitest';
import { CLIENT_HEADER, newAgent, signUp, stubFetch } from '../test/helpers';

const KYOTO_GEO = {
  id: 1857910,
  name: 'Kyoto',
  latitude: 35.02107,
  longitude: 135.75385,
  country_code: 'JP',
  country: 'Japan',
  admin1: 'Kyoto',
  timezone: 'Asia/Tokyo',
  population: 1459640,
};

const SUMMARY = (title: string, extract: string, lat = 35.01, lon = 135.76) => ({
  type: 'standard',
  title,
  extract,
  coordinates: { lat, lon },
  thumbnail: { source: `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${title}.jpg/320px-${title}.jpg` },
  content_urls: { desktop: { page: `https://en.wikipedia.org/wiki/${title}` } },
});

const GEOSEARCH = {
  query: {
    pages: [
      { pageid: 1, title: 'Kinkaku-ji', description: 'Zen temple in Kyoto, Japan', extract: 'The Golden Pavilion.', fullurl: 'https://en.wikipedia.org/wiki/Kinkaku-ji', coordinates: [{ lat: 35.0394, lon: 135.7292 }], thumbnail: { source: 'https://upload.wikimedia.org/k.jpg' } },
      { pageid: 2, title: 'Kyoto Station', description: 'Railway station in Kyoto, Japan', coordinates: [{ lat: 34.985, lon: 135.758 }] },
      { pageid: 3, title: 'Nishiki Market', description: 'Covered food market', coordinates: [{ lat: 35.005, lon: 135.765 }] },
      { pageid: 4, title: 'No coordinates', description: 'Something' },
    ],
  },
};

describe('place search', () => {
  it('finds places and puts our curated page in place of the same city', async () => {
    stubFetch([['geocoding-api.open-meteo.com/v1/search', { results: [KYOTO_GEO, { ...KYOTO_GEO, id: 99, name: 'Kyōtanabe', latitude: 34.8, longitude: 135.77 }] }]]);
    const res = await newAgent().get('/api/places/search?q=kyo');

    expect(res.status).toBe(200);
    expect(res.body.results[0]).toMatchObject({ id: 'kyoto', name: 'Kyoto', countryCode: 'JP', timezone: 'Asia/Tokyo' });
    expect(res.body.results[1]).toMatchObject({ id: 'g99', country: 'Japan' });
  });

  it('needs at least 2 letters', async () => {
    const res = await newAgent().get('/api/places/search?q=k');
    expect(res.status).toBe(400);
  });

  it('answers 502 when the search service fails', async () => {
    stubFetch([['open-meteo', new Response('boom', { status: 500 })]]);
    const res = await newAgent().get('/api/places/search?q=dhaka');
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_ERROR');
  });
});

describe('destination guide', () => {
  it('combines the place, a summary and sights', async () => {
    stubFetch([
      ['wikivoyage.org/api/rest_v1/page/summary/Kyoto', SUMMARY('Kyoto', 'Kyoto is short.')],
      ['wikipedia.org/api/rest_v1/page/summary/Kyoto', SUMMARY('Kyoto', 'Kyoto is the old capital of Japan, with over a thousand temples and a famous food culture to explore.')],
      ['w/api.php', GEOSEARCH],
    ]);
    const res = await newAgent().get('/api/places/kyoto');

    expect(res.status).toBe(200);
    expect(res.body.place).toMatchObject({ id: 'kyoto', name: 'Kyoto', timezone: 'Asia/Tokyo' });
    // Wikivoyage's intro was too short, so Wikipedia's is used; the photo is made larger
    expect(res.body.summary).toMatchObject({ source: 'wikipedia', title: 'Kyoto' });
    expect(res.body.summary.image).toContain('/1280px-');
    expect(res.body.sights.map((s: { title: string }) => s.title)).toEqual(['Kinkaku-ji', 'Nishiki Market']);
    expect(res.body.sights[0]).toMatchObject({ id: 'wp:1', image: 'https://upload.wikimedia.org/k.jpg' });
  });

  it('looks up searched places by their id', async () => {
    stubFetch([
      ['geocoding-api.open-meteo.com/v1/get?id=1857910', KYOTO_GEO],
      ['summary/', new Response('missing', { status: 404 })],
      ['w/api.php', { query: { pages: [] } }],
    ]);
    const res = await newAgent().get('/api/places/g1857910');
    expect(res.status).toBe(200);
    expect(res.body.place).toMatchObject({ id: 'g1857910', region: 'Kyoto' });
    expect(res.body.summary).toBeNull();
    expect(res.body.sights).toEqual([]);
  });

  it('ignores an article about a namesake far away', async () => {
    stubFetch([
      ['summary/', SUMMARY('Kyoto', 'A Kyoto somewhere else entirely, with a long enough introduction to be used here.', 10, 10)],
      ['w/api.php', { query: { pages: [] } }],
    ]);
    const res = await newAgent().get('/api/places/kyoto');
    expect(res.body.summary).toBeNull();
  });

  it('answers 404 for unknown places', async () => {
    expect((await newAgent().get('/api/places/atlantis')).status).toBe(404);
  });

  it('lists one kind of local experience at a time, with a small query', async () => {
    const fetchMock = stubFetch([
      [
        'interpreter',
        {
          elements: [
            { type: 'node', id: 1, lat: 35.011, lon: 135.768, tags: { amenity: 'cafe', name: 'Tea House', cuisine: 'coffee_shop;tea' } },
            { type: 'way', id: 2, center: { lat: 35.02, lon: 135.77 }, tags: { tourism: 'museum', name: 'Kyoto National Museum' } },
            { type: 'node', id: 3, lat: 35.012, lon: 135.769, tags: { amenity: 'bar', name: 'Bar K' } },
          ],
        },
      ],
    ]);
    const food = await newAgent().get('/api/places/kyoto/experiences?group=food');
    expect(food.status).toBe(200);
    expect(food.body.group).toBe('food');
    // Only places of the asked-for kind
    expect(food.body.places).toEqual([expect.objectContaining({ id: 'n1', name: 'Tea House', type: 'Café', cuisine: 'coffee shop, tea' })]);
    const query = decodeURIComponent(String(fetchMock.mock.calls[0]![1]?.body));
    expect(query).toContain('around:1000');
    expect(query).not.toContain('museum');

    const culture = await newAgent().get('/api/places/kyoto/experiences?group=culture');
    expect(culture.body.places.map((p: { id: string }) => p.id)).toEqual(['w2']);
  });

  it('rejects unknown kinds of experience', async () => {
    expect((await newAgent().get('/api/places/kyoto/experiences?group=casinos')).status).toBe(400);
  });
});

describe('weather and nearby', () => {
  it('turns the forecast into a simple shape', async () => {
    stubFetch([
      [
        'api.open-meteo.com/v1/forecast',
        {
          timezone: 'Asia/Dhaka',
          current: { time: '2026-10-13T12:00', temperature_2m: 31.2, apparent_temperature: 36, relative_humidity_2m: 70, wind_speed_10m: 9, weather_code: 2, is_day: 1 },
          daily: {
            time: ['2026-10-13'],
            weather_code: [61],
            temperature_2m_max: [32],
            temperature_2m_min: [25],
            precipitation_probability_max: [80],
            sunrise: ['2026-10-13T05:52'],
            sunset: ['2026-10-13T17:34'],
          },
        },
      ],
    ]);
    const res = await newAgent().get('/api/places/weather?lat=23.81&lng=90.41');

    expect(res.status).toBe(200);
    expect(res.body.current).toMatchObject({ temperature: 31.2, feelsLike: 36, code: 2, isDay: true });
    expect(res.body.days[0]).toMatchObject({ date: '2026-10-13', code: 61, max: 32, rainChance: 80 });
  });

  it('rejects coordinates that are off the planet', async () => {
    expect((await newAgent().get('/api/places/weather?lat=95&lng=0')).status).toBe(400);
  });

  it('lists essentials nearest first', async () => {
    const fetchMock = stubFetch([
      [
        'overpass-api.de',
        {
          elements: [
            { type: 'node', id: 10, lat: 23.82, lon: 90.42, tags: { amenity: 'atm', operator: 'X' } },
            { type: 'node', id: 11, lat: 23.8105, lon: 90.4127, tags: { amenity: 'bank', name: 'City Bank' } },
          ],
        },
      ],
    ]);
    const res = await newAgent().get('/api/places/nearby?lat=23.8103&lng=90.4125&category=atm');

    expect(res.body.places.map((p: { name: string }) => p.name)).toEqual(['City Bank', 'ATM']);
    // The query is sent as a form to Overpass
    const [, init] = fetchMock.mock.calls[0]!;
    expect(String(init?.body)).toContain(encodeURIComponent('"amenity"~"^(atm|bank|bureau_de_change)$"'));
  });
});

describe('busy map data servers', () => {
  const ATM = { elements: [{ type: 'node', id: 11, lat: 23.8105, lon: 90.4127, tags: { amenity: 'bank', name: 'City Bank' } }] };

  it('moves on to the next server when one answers 504, then keeps using the one that worked', async () => {
    const fetchMock = stubFetch([
      ['private.coffee', new Response('Gateway Timeout', { status: 504 })],
      ['overpass-api.de', ATM],
    ]);
    const first = await newAgent().get('/api/places/nearby?lat=23.8103&lng=90.4125&category=atm');
    expect(first.status).toBe(200);
    expect(first.body.places[0].name).toBe('City Bank');
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      expect.stringContaining('private.coffee'),
      expect.stringContaining('overpass-api.de'),
    ]);

    fetchMock.mockClear();
    await newAgent().get('/api/places/nearby?lat=23.8103&lng=90.4125&category=pharmacy').expect(200);
    expect(fetchMock.mock.calls).toHaveLength(1);
    expect(String(fetchMock.mock.calls[0]![0])).toContain('overpass-api.de');
  });

  it('falls back to Nominatim when every Overpass server is down, then skips Overpass for a while', async () => {
    const fetchMock = stubFetch([
      ['interpreter', new Response('busy', { status: 504 })],
      [
        'nominatim.openstreetmap.org/search',
        (url: string) =>
          url.includes(encodeURIComponent('[museum]'))
            ? [
                { osm_type: 'way', osm_id: 7, lat: '23.7153', lon: '90.4069', category: 'tourism', type: 'museum', name: 'Bangladesh National Museum', address: { road: 'Shahbagh Road', city: 'Dhaka' }, extratags: { opening_hours: 'Sa-Th 10:30-17:30' } },
                { osm_type: 'node', osm_id: 8, lat: '23.72', lon: '90.41', category: 'tourism', type: 'museum', name: '' },
              ]
            : [],
      ],
    ]);
    const res = await newAgent().get('/api/places/dhaka/experiences?group=culture');
    expect(res.status).toBe(200);
    // Unnamed places are left out
    expect(res.body.places).toEqual([
      expect.objectContaining({ id: 'w7', name: 'Bangladesh National Museum', type: 'Museum', address: 'Shahbagh Road, Dhaka', openingHours: 'Sa-Th 10:30-17:30' }),
    ]);
    // The search stays inside a small box round the place
    const search = fetchMock.mock.calls.map(([u]) => String(u)).find((u) => u.includes('/search'))!;
    expect(search).toContain('bounded=1');

    fetchMock.mockClear();
    await newAgent().get('/api/places/dhaka/experiences?group=food').expect(200);
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('interpreter'))).toBe(false);
  });

  it('answers a friendly 502 when every server is down', async () => {
    stubFetch([['interpreter', new Response('busy', { status: 504 })]]);
    const res = await newAgent().get('/api/places/nearby?lat=23.8103&lng=90.4125&category=cafe');
    expect(res.status).toBe(502);
    expect(res.body.error.message).toMatch(/map data service/i);
  });
});

describe('explore feed', () => {
  const noImages: Parameters<typeof stubFetch>[0] = [['summary/', new Response('missing', { status: 404 })]];

  it('shows 12 destinations to visitors', async () => {
    stubFetch(noImages);
    const res = await newAgent().get('/api/places/feed');
    expect(res.status).toBe(200);
    expect(res.body.personalised).toBe(false);
    expect(res.body.items).toHaveLength(12);
    expect(res.body.items[0]).toMatchObject({ image: null });
  });

  it('puts the dream destination and favourite styles first', async () => {
    stubFetch(noImages);
    const { agent } = await signUp();
    await agent
      .post('/api/users/me/onboarding')
      .set(CLIENT_HEADER, 't')
      .send({ travelStyles: ['food'], homeCountry: 'BD', dreamDestination: 'Kyoto' })
      .expect(200);

    const res = await agent.get('/api/places/feed');
    expect(res.body.personalised).toBe(true);
    expect(res.body.items[0]).toMatchObject({ id: 'kyoto', reason: 'Your dream destination' });
    expect(res.body.items[1].reason).toBe('Because you like food & drink');
  });
});
