import { describe, expect, it } from 'vitest';
import { addDays, todayIso } from '@tt/shared';
import { CLIENT_HEADER, newAgent, signUp, VALID_USER } from '../test/helpers';
import { SavedPlace } from '../models/SavedPlace';

const H = CLIENT_HEADER;

const KINKAKUJI = {
  name: 'Kinkaku-ji',
  kind: 'sight',
  lat: 35.0394,
  lng: 135.7292,
  countryCode: 'JP',
  ref: 'wp:1',
};

describe('wishlist', () => {
  it('saves a place once, lists it and removes it', async () => {
    const { agent } = await signUp();
    const first = await agent.post('/api/saved').set(H, 't').send(KINKAKUJI);
    expect(first.status).toBe(201);
    expect(first.body.place).toMatchObject({ name: 'Kinkaku-ji', ref: 'wp:1', link: null });

    const again = await agent.post('/api/saved').set(H, 't').send(KINKAKUJI);
    expect(again.status).toBe(200);
    expect(again.body.place.id).toBe(first.body.place.id);

    const list = await agent.get('/api/saved');
    expect(list.body.places).toHaveLength(1);

    const removed = await agent.delete(`/api/saved/${first.body.place.id}`).set(H, 't');
    expect(removed.status).toBe(200);
    expect(await SavedPlace.countDocuments()).toBe(0);
  });

  it('only accepts links to pages in the app', async () => {
    const { agent } = await signUp();
    const res = await agent
      .post('/api/saved')
      .set(H, 't')
      .send({ ...KINKAKUJI, kind: 'city', link: 'https://evil.example' });
    expect(res.status).toBe(400);
  });

  it("keeps people's wishlists apart", async () => {
    const { agent } = await signUp();
    const saved = await agent.post('/api/saved').set(H, 't').send(KINKAKUJI);
    const { agent: other } = await signUp(newAgent(), { name: 'Other One', email: 'other@example.com', password: 'travel123' });

    expect((await other.get('/api/saved')).body.places).toEqual([]);
    expect((await other.delete(`/api/saved/${saved.body.place.id}`).set(H, 't')).status).toBe(404);
  });

  it('requires login', async () => {
    expect((await newAgent().get('/api/saved')).status).toBe(401);
  });
});

describe('scratch map countries', () => {
  it('marks a country as visited, then as wishlist, then clears it', async () => {
    const { agent } = await signUp();

    const visited = await agent.put('/api/users/me/countries/jp').set(H, 't').send({ status: 'visited' });
    expect(visited.status).toBe(200);
    expect(visited.body.user).toMatchObject({ visitedCountries: ['JP'], wishlistCountries: [] });

    const wish = await agent.put('/api/users/me/countries/JP').set(H, 't').send({ status: 'wishlist' });
    expect(wish.body.user).toMatchObject({ visitedCountries: [], wishlistCountries: ['JP'] });

    const none = await agent.put('/api/users/me/countries/JP').set(H, 't').send({ status: 'none' });
    expect(none.body.user).toMatchObject({ visitedCountries: [], wishlistCountries: [] });
  });

  it('rejects unknown countries and statuses', async () => {
    const { agent } = await signUp();
    expect((await agent.put('/api/users/me/countries/XX').set(H, 't').send({ status: 'visited' })).status).toBe(404);
    expect((await agent.put('/api/users/me/countries/JP').set(H, 't').send({ status: 'maybe' })).status).toBe(400);
  });
});

describe('GET /api/map', () => {
  it('collects trips, located plans, the wishlist and countries', async () => {
    const { agent } = await signUp();
    const today = todayIso();

    const started = await agent
      .post('/api/trips')
      .set(H, 't')
      .send({
        title: 'Kyoto now',
        countryCode: 'JP',
        startDate: addDays(today, -1),
        endDate: addDays(today, 2),
        currency: 'JPY',
        lat: 35.0116,
        lng: 135.7681,
        timezone: 'Asia/Tokyo',
      })
      .expect(201);
    await agent
      .post('/api/trips')
      .set(H, 't')
      .send({ title: 'Later', countryCode: 'NP', startDate: addDays(today, 30), endDate: addDays(today, 32), currency: 'NPR' })
      .expect(201);
    await agent
      .post(`/api/trips/${started.body.trip.id}/items`)
      .set(H, 't')
      .send({ title: 'Kinkaku-ji', lat: 35.0394, lng: 135.7292, date: today })
      .expect(201);
    await agent
      .post(`/api/trips/${started.body.trip.id}/items`)
      .set(H, 't')
      .send({ title: 'Somewhere without a location' })
      .expect(201);
    await agent.post('/api/saved').set(H, 't').send(KINKAKUJI).expect(201);
    await agent.put('/api/users/me/countries/FR').set(H, 't').send({ status: 'visited' }).expect(200);

    const res = await agent.get('/api/map');
    expect(res.status).toBe(200);
    expect(res.body.trips).toHaveLength(1);
    expect(res.body.trips[0]).toMatchObject({ title: 'Kyoto now', lat: 35.0116 });
    expect(res.body.plans).toEqual([
      expect.objectContaining({ title: 'Kinkaku-ji', tripTitle: 'Kyoto now', date: today }),
    ]);
    expect(res.body.saved).toHaveLength(1);
    expect(res.body.countries).toEqual({ visited: ['FR'], wishlist: [], fromTrips: ['JP'] });
  });

  it('refuses a plan with only half a location', async () => {
    const { agent } = await signUp();
    const trip = await agent
      .post('/api/trips')
      .set(H, 't')
      .send({ title: 'T', startDate: '2030-01-01', endDate: '2030-01-02', currency: 'USD' });
    const res = await agent.post(`/api/trips/${trip.body.trip.id}/items`).set(H, 't').send({ title: 'X', lat: 10 });
    expect(res.status).toBe(400);
  });

  it('removes the wishlist when the account is deleted', async () => {
    const { agent } = await signUp();
    await agent.post('/api/saved').set(H, 't').send(KINKAKUJI).expect(201);
    await agent.delete('/api/users/me').set(H, 't').send({ password: VALID_USER.password }).expect(200);
    expect(await SavedPlace.countDocuments()).toBe(0);
  });
});

describe('POST /api/directions', () => {
  const points = [
    { lat: 35.0394, lng: 135.7292 },
    { lat: 35.0116, lng: 135.7681 },
    { lat: 34.9671, lng: 135.7727 },
  ];

  it('estimates a route when no routing key is set', async () => {
    const { agent } = await signUp();
    const res = await agent.post('/api/directions').set(H, 't').send({ profile: 'walk', points });

    expect(res.status).toBe(200);
    expect(res.body.approximate).toBe(true);
    expect(res.body.legs).toHaveLength(2);
    expect(res.body.line).toEqual(points.map((p) => [p.lat, p.lng]));
    // About 9.7 km in straight lines: roughly 12.6 km on foot and over two hours
    expect(res.body.distance).toBeGreaterThan(5000);
    expect(res.body.duration).toBeGreaterThan(3600);
  });

  it('needs at least two stops and a login', async () => {
    const { agent } = await signUp();
    expect((await agent.post('/api/directions').set(H, 't').send({ profile: 'walk', points: [points[0]] })).status).toBe(400);
    expect((await newAgent().post('/api/directions').set(H, 't').send({ profile: 'walk', points })).status).toBe(401);
  });
});
