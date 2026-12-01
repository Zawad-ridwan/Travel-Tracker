import { describe, expect, it } from 'vitest';
import { addDays, todayIso } from '@tt/shared';
import { CheckIn } from '../models/CheckIn';
import { JournalEntry } from '../models/JournalEntry';
import { Trip } from '../models/Trip';
import { User } from '../models/User';
import { CLIENT_HEADER, newAgent, signUp, stubFetch, VALID_USER } from '../test/helpers';

const H = CLIENT_HEADER;
type Agent = ReturnType<typeof newAgent>;

const today = todayIso();

const DHAKA = { lat: 23.8103, lng: 90.4125, placeName: 'Lalbagh Fort', city: 'Dhaka', countryCode: 'BD' };
const SYLHET = { lat: 24.8949, lng: 91.8687, placeName: 'Ratargul', city: 'Sylhet', countryCode: 'BD' };
const KYOTO = { lat: 35.0116, lng: 135.7681, placeName: 'Gion', city: 'Kyoto', countryCode: 'JP' };

function checkIn(agent: Agent, place: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return agent
    .post('/api/checkins')
    .set(H, 't')
    .send({ ...place, localDate: today, localTime: '14:00', ...extra });
}

async function xpOf(email = VALID_USER.email) {
  return (await User.findOne({ email }))!.xp;
}

describe('locate', () => {
  it('names the place from OpenStreetMap', async () => {
    stubFetch([
      [
        'nominatim.openstreetmap.org/reverse',
        { name: 'Lalbagh Fort', address: { road: 'Lalbagh Road', city: 'Dhaka', country_code: 'bd' } },
      ],
    ]);
    const { agent } = await signUp();
    const res = await agent.get('/api/checkins/locate?lat=23.7188&lng=90.3882');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ placeName: 'Lalbagh Fort', city: 'Dhaka', countryCode: 'BD' });
  });

  it('requires login', async () => {
    expect((await newAgent().get('/api/checkins/locate?lat=1&lng=1')).status).toBe(401);
  });
});

describe('check-ins', () => {
  it('rewards the first check-in, a new country and a new city, and stamps the country', async () => {
    const { agent } = await signUp();
    const res = await checkIn(agent, KYOTO);

    expect(res.status).toBe(201);
    expect(res.body.checkIn).toMatchObject({ placeName: 'Gion', countryCode: 'JP', distanceKm: 0, photos: [] });
    expect(res.body.rewards).toMatchObject({ newCountry: 'JP', newCity: 'Kyoto' });
    expect(res.body.rewards.badges).toContain('first-checkin');
    // 10 check-in + 30 country + 10 city + 25 badge (+ a weekly challenge if this week has one that fits)
    expect(res.body.rewards.xp).toBeGreaterThanOrEqual(75);
    expect(res.body.user.xp).toBe(res.body.rewards.xp);
    expect(res.body.user.visitedCountries).toContain('JP');
  });

  it('measures the distance and emissions from the previous check-in of a trip', async () => {
    const { agent } = await signUp();
    const trip = await agent
      .post('/api/trips')
      .set(H, 't')
      .send({ title: 'Bangladesh', startDate: today, endDate: addDays(today, 3), currency: 'BDT' });
    const tripId = trip.body.trip.id as string;

    await checkIn(agent, DHAKA, { tripId }).expect(201);
    const second = await checkIn(agent, SYLHET, { tripId, mode: 'train' });

    // Dhaka to Sylhet is about 190 km in a straight line
    expect(second.body.checkIn.distanceKm).toBeGreaterThan(180);
    expect(second.body.checkIn.distanceKm).toBeLessThan(200);
    expect(second.body.checkIn.co2Kg).toBeCloseTo(second.body.checkIn.distanceKm * 0.035, 0);
    // Same country again: no new-country reward, but Sylhet is a new city
    expect(second.body.rewards).toMatchObject({ newCountry: null, newCity: 'Sylhet' });
  });

  it('blurs the location when the traveller asks for it', async () => {
    const { agent } = await signUp();
    await agent.patch('/api/users/me').set(H, 't').send({ hideExactLocations: true }).expect(200);
    const res = await checkIn(agent, DHAKA);
    expect(res.body.checkIn).toMatchObject({ lat: 23.81, lng: 90.41 });
  });

  it('gives check-in XP for 10 check-ins a day at most', async () => {
    const { agent } = await signUp();
    for (let i = 0; i < 10; i++) await checkIn(agent, { ...DHAKA, placeName: `Spot ${i}` }).expect(201);
    const before = await xpOf();
    const eleventh = await checkIn(agent, { ...DHAKA, placeName: 'Spot 11' });
    expect(eleventh.status).toBe(201);
    expect((await xpOf()) - before).toBe(eleventh.body.rewards.xp);
    expect(eleventh.body.checkIn.placeName).toBe('Spot 11');
    // Only badges or challenges could add XP now, never the check-in itself
    expect(eleventh.body.rewards.newCity).toBeNull();
  });

  it("refuses someone else's trip", async () => {
    const { agent: owner } = await signUp();
    const trip = await owner
      .post('/api/trips')
      .set(H, 't')
      .send({ title: 'Mine', startDate: today, endDate: today, currency: 'USD' });
    const { agent: other } = await signUp(newAgent(), { name: 'Other', email: 'o@example.com', password: 'travel123' });
    const res = await checkIn(other, DHAKA, { tripId: trip.body.trip.id });
    expect(res.status).toBe(404);
  });

  it('edits a check-in and recalculates emissions for a new transport', async () => {
    const { agent } = await signUp();
    await checkIn(agent, DHAKA).expect(201);
    const second = await checkIn(agent, SYLHET, { mode: 'bus' });
    const res = await agent
      .patch(`/api/checkins/${second.body.checkIn.id}`)
      .set(H, 't')
      .send({ mode: 'plane', note: 'Changed my mind' });
    expect(res.status).toBe(200);
    expect(res.body.checkIn).toMatchObject({ mode: 'plane', note: 'Changed my mind' });
    expect(res.body.checkIn.co2Kg).toBeCloseTo(second.body.checkIn.distanceKm * 0.25, 0);
  });

  it('deletes one check-in and takes back its XP', async () => {
    const { agent } = await signUp();
    const res = await checkIn(agent, DHAKA);
    const before = await xpOf();
    await agent.delete(`/api/checkins/${res.body.checkIn.id}`).set(H, 't').expect(200);
    // 10 + 30 + 10 for the check-in itself; badges are kept
    expect(before - (await xpOf())).toBe(50);
    expect(await CheckIn.countDocuments()).toBe(0);
  });

  it('deletes the whole location history', async () => {
    const { agent } = await signUp();
    await checkIn(agent, DHAKA).expect(201);
    await checkIn(agent, KYOTO).expect(201);
    const res = await agent.delete('/api/checkins').set(H, 't');
    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(2);
    expect(await CheckIn.countDocuments()).toBe(0);
  });

  it('says photo uploads are off when Cloudinary is not set up', async () => {
    const { agent } = await signUp();
    const res = await checkIn(agent, DHAKA);
    const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
    const upload = await agent
      .post(`/api/checkins/${res.body.checkIn.id}/photos`)
      .set(H, 't')
      .attach('photo', png, { filename: 'p.png', contentType: 'image/png' });
    expect(upload.status).toBe(503);
    expect(upload.body.error.code).toBe('UPLOADS_DISABLED');
  });
});

describe('progress', () => {
  it('builds the passport, stats, challenges and streaks', async () => {
    const { agent } = await signUp();
    await checkIn(agent, DHAKA, { localTime: '02:30' }).expect(201);
    await checkIn(agent, KYOTO, { mode: 'plane' }).expect(201);

    const res = await agent.get(`/api/progress?today=${today}`);
    expect(res.status).toBe(200);
    expect(res.body.stats).toMatchObject({ countries: 2, cities: 2, checkIns: 2, continents: 1, nightCheckIns: 1 });
    expect(res.body.passport.map((s: { countryCode: string }) => s.countryCode).sort()).toEqual(['BD', 'JP']);
    expect(res.body.badges.map((b: { id: string }) => b.id)).toEqual(expect.arrayContaining(['first-checkin', 'night-owl']));
    expect(res.body.week.challenges).toHaveLength(3);
    expect(res.body.streaks).toEqual({ journal: 0, practice: 0 });
  });

  it('needs the traveller\'s date', async () => {
    const { agent } = await signUp();
    expect((await agent.get('/api/progress')).status).toBe(400);
  });

  it('counts phrase practice once a day and keeps a streak', async () => {
    const { agent } = await signUp();
    const first = await agent.post('/api/progress/practice').set(H, 't').send({ date: addDays(today, -1) });
    expect(first.body.rewards.xp).toBeGreaterThanOrEqual(5);
    const again = await agent.post('/api/progress/practice').set(H, 't').send({ date: addDays(today, -1) });
    expect(again.body.rewards.xp).toBe(0);
    await agent.post('/api/progress/practice').set(H, 't').send({ date: today });

    const res = await agent.get(`/api/progress?today=${today}`);
    expect(res.body.streaks.practice).toBe(2);
    expect(res.body.stats.practiceDays).toBe(2);
  });
});

describe('journal', () => {
  it('writes, rewrites, lists and deletes a page', async () => {
    const { agent } = await signUp();
    const first = await agent.put(`/api/journal/${today}`).set(H, 't').send({ text: 'Arrived!', mood: '🤩' });
    expect(first.status).toBe(200);
    expect(first.body.entry).toMatchObject({ date: today, text: 'Arrived!', mood: '🤩' });
    expect(first.body.rewards.xp).toBeGreaterThanOrEqual(5);

    const rewrite = await agent.put(`/api/journal/${today}`).set(H, 't').send({ text: 'Arrived, finally.' });
    expect(rewrite.body.rewards.xp).toBe(0);
    expect(await JournalEntry.countDocuments()).toBe(1);

    const list = await agent.get('/api/journal');
    expect(list.body.entries[0].text).toBe('Arrived, finally.');

    await agent.delete(`/api/journal/${today}`).set(H, 't').expect(200);
    expect(await JournalEntry.countDocuments()).toBe(0);
  });

  it('keeps a streak of days in a row', async () => {
    const { agent } = await signUp();
    for (const d of [-2, -1, 0]) {
      await agent.put(`/api/journal/${addDays(today, d)}`).set(H, 't').send({ text: `Day ${d}` }).expect(200);
    }
    const res = await agent.get(`/api/progress?today=${today}`);
    expect(res.body.streaks.journal).toBe(3);
  });

  it('rejects dates that do not exist', async () => {
    const { agent } = await signUp();
    expect((await agent.put('/api/journal/2026-02-30').set(H, 't').send({ text: 'x' })).status).toBe(404);
  });
});

describe('finishing a trip', () => {
  async function tripWithCheckIns(agent: Agent) {
    const trip = await agent
      .post('/api/trips')
      .set(H, 't')
      .send({ title: 'Japan', countryCode: 'JP', startDate: addDays(today, -3), endDate: today, currency: 'JPY', budget: 100000 });
    const tripId = trip.body.trip.id as string;
    await checkIn(agent, KYOTO, { tripId }).expect(201);
    await checkIn(agent, { lat: 34.6937, lng: 135.5023, placeName: 'Dotonbori', city: 'Osaka', countryCode: 'JP' }, { tripId, mode: 'train' }).expect(201);
    return tripId;
  }

  it('makes a recap, awards XP once and stamps the countries', async () => {
    const { agent } = await signUp();
    const tripId = await tripWithCheckIns(agent);

    const res = await agent.post(`/api/trips/${tripId}/finish?today=${today}`).set(H, 't');
    expect(res.status).toBe(200);
    expect(res.body.recap).toMatchObject({ days: 4, countries: ['JP'], cities: 2, newStamps: ['JP'] });
    expect(res.body.recap.km).toBeGreaterThan(30);
    expect(res.body.recap.ecoScore).toBeGreaterThan(70);
    expect(res.body.recap.trip.finishedAt).not.toBeNull();
    expect(res.body.rewards.xp).toBeGreaterThanOrEqual(50);
    expect(res.body.rewards.badges).toEqual(expect.arrayContaining(['finisher', 'under-budget']));
    expect(res.body.user.visitedCountries).toContain('JP');

    const again = await agent.post(`/api/trips/${tripId}/finish?today=${today}`).set(H, 't');
    expect(again.body.rewards.xp).toBe(0);
  });

  it('refuses to finish a trip that has not started', async () => {
    const { agent } = await signUp();
    const trip = await agent
      .post('/api/trips')
      .set(H, 't')
      .send({ title: 'Later', startDate: addDays(today, 10), endDate: addDays(today, 12), currency: 'USD' });
    const res = await agent.post(`/api/trips/${trip.body.trip.id}/finish?today=${today}`).set(H, 't');
    expect(res.status).toBe(400);
  });

  it('keeps check-ins when their trip is deleted', async () => {
    const { agent } = await signUp();
    const tripId = await tripWithCheckIns(agent);
    await agent.delete(`/api/trips/${tripId}`).set(H, 't').expect(200);
    expect(await Trip.countDocuments()).toBe(0);
    expect(await CheckIn.countDocuments({ tripId: null })).toBe(2);
  });

  it('removes check-ins and the journal with the account', async () => {
    const { agent } = await signUp();
    await checkIn(agent, DHAKA).expect(201);
    await agent.put(`/api/journal/${today}`).set(H, 't').send({ text: 'Hi' }).expect(200);
    await agent.delete('/api/users/me').set(H, 't').send({ password: VALID_USER.password }).expect(200);
    expect(await CheckIn.countDocuments()).toBe(0);
    expect(await JournalEntry.countDocuments()).toBe(0);
  });
});
