import { describe, expect, it } from 'vitest';
import { User } from '../models/User';
import { readIdToken } from '../services/google';
import { CLIENT_HEADER, newAgent, signUp, stubFetch, VALID_USER } from '../test/helpers';

const CLIENT_ID = 'test-client.apps.googleusercontent.com';

/** A Google ID token as the token endpoint returns it (the signature part is not read). */
function idToken(claims: Record<string, unknown>) {
  const part = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
  return `${part({ alg: 'RS256' })}.${part({
    iss: 'https://accounts.google.com',
    aud: CLIENT_ID,
    sub: 'google-123',
    exp: Math.floor(Date.now() / 1000) + 3600,
    email: 'nadia@gmail.com',
    email_verified: true,
    name: 'Nadia Karim',
    picture: 'https://lh3.googleusercontent.com/a/nadia',
    ...claims,
  })}.signature`;
}

/** Starts a Google login on the agent and returns the state Google would send back. */
async function startGoogle(agent = newAgent(), next = '/trips') {
  const res = await agent.get(`/api/auth/google?next=${encodeURIComponent(next)}`).expect(302);
  const url = new URL(res.headers.location as string);
  expect(url.host).toBe('accounts.google.com');
  expect(url.searchParams.get('client_id')).toBe(CLIENT_ID);
  expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:5173/api/auth/google/callback');
  return { agent, state: url.searchParams.get('state')! };
}

describe('Google ID tokens', () => {
  it('reads a valid token and rejects one made for another app or expired', () => {
    expect(readIdToken(idToken({}), CLIENT_ID)).toMatchObject({ googleId: 'google-123', email: 'nadia@gmail.com', emailVerified: true });
    expect(() => readIdToken(idToken({ aud: 'someone-else' }), CLIENT_ID)).toThrow(/another app/);
    expect(() => readIdToken(idToken({ exp: 1000 }), CLIENT_ID)).toThrow(/expired/);
    expect(() => readIdToken(idToken({ iss: 'https://evil.example' }), CLIENT_ID)).toThrow(/issuer/);
  });
});

describe('Continue with Google', () => {
  it('says Google is switched on', async () => {
    const res = await newAgent().get('/api/auth/providers').expect(200);
    expect(res.body).toEqual({ google: true });
  });

  it('creates a verified account for a new traveller and sends them to onboarding', async () => {
    const fetchMock = stubFetch([['oauth2.googleapis.com/token', { id_token: idToken({}) }]]);
    const { agent, state } = await startGoogle();

    const res = await agent.get(`/api/auth/google/callback?code=abc&state=${state}`).expect(302);
    expect(res.headers.location).toBe('http://localhost:5173/onboarding');
    // The code was swapped with our secret
    expect(String(fetchMock.mock.calls[0]![1]?.body)).toContain('client_secret=test-google-secret');

    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user).toMatchObject({
      email: 'nadia@gmail.com',
      name: 'Nadia Karim',
      emailVerified: true,
      hasPassword: false,
      googleLinked: true,
      avatarUrl: 'https://lh3.googleusercontent.com/a/nadia',
    });
  });

  it('links Google to an existing account with the same email and returns to the page they came from', async () => {
    await signUp();
    stubFetch([['oauth2.googleapis.com/token', { id_token: idToken({ email: VALID_USER.email }) }]]);
    const { agent, state } = await startGoogle(newAgent(), '/trips');

    const res = await agent.get(`/api/auth/google/callback?code=abc&state=${state}`).expect(302);
    expect(res.headers.location).toBe('http://localhost:5173/trips');
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user).toMatchObject({ email: VALID_USER.email, googleLinked: true, hasPassword: true, emailVerified: true });
    expect(await User.countDocuments()).toBe(1);
  });

  it('refuses a callback that this browser did not start', async () => {
    stubFetch([['oauth2.googleapis.com/token', { id_token: idToken({}) }]]);
    const res = await newAgent().get('/api/auth/google/callback?code=abc&state=forged').expect(302);
    expect(res.headers.location).toBe('http://localhost:5173/login?google=expired');
    expect(await User.countDocuments()).toBe(0);
  });

  it('never redirects to another site', async () => {
    stubFetch([['oauth2.googleapis.com/token', { id_token: idToken({}) }]]);
    await signUp(newAgent(), { ...VALID_USER, email: 'nadia@gmail.com' });
    const { agent, state } = await startGoogle(newAgent(), '//evil.example/steal');
    const res = await agent.get(`/api/auth/google/callback?code=abc&state=${state}`).expect(302);
    expect(res.headers.location).toBe('http://localhost:5173/');
  });

  it('turns away unverified Google emails and cancelled sign-ins', async () => {
    stubFetch([['oauth2.googleapis.com/token', { id_token: idToken({ email_verified: false }) }]]);
    const { agent, state } = await startGoogle();
    const res = await agent.get(`/api/auth/google/callback?code=abc&state=${state}`).expect(302);
    expect(res.headers.location).toContain('google=unverified');

    const cancelled = await startGoogle();
    const back = await cancelled.agent.get(`/api/auth/google/callback?error=access_denied&state=${cancelled.state}`).expect(302);
    expect(back.headers.location).toContain('google=cancelled');
  });

  it('lets a Google-only account set a password, then log in with it', async () => {
    stubFetch([['oauth2.googleapis.com/token', { id_token: idToken({}) }]]);
    const { agent, state } = await startGoogle();
    await agent.get(`/api/auth/google/callback?code=abc&state=${state}`).expect(302);

    // No password yet: email login explains what to do
    const before = await newAgent().post('/api/auth/login').set(CLIENT_HEADER, 't').send({ email: 'nadia@gmail.com', password: 'whatever1' });
    expect(before.status).toBe(401);
    expect(before.body.error.code).toBe('GOOGLE_ACCOUNT');

    await agent
      .post('/api/users/me/password')
      .set(CLIENT_HEADER, 't')
      .send({ currentPassword: '', newPassword: 'newpass123' })
      .expect(200);
    await newAgent().post('/api/auth/login').set(CLIENT_HEADER, 't').send({ email: 'nadia@gmail.com', password: 'newpass123' }).expect(200);
  });

  it('deletes a Google-only account when the email is typed to confirm', async () => {
    stubFetch([['oauth2.googleapis.com/token', { id_token: idToken({}) }]]);
    const { agent, state } = await startGoogle();
    await agent.get(`/api/auth/google/callback?code=abc&state=${state}`).expect(302);

    const wrong = await agent.delete('/api/users/me').set(CLIENT_HEADER, 't').send({ password: '', confirmEmail: 'nope@gmail.com' });
    expect(wrong.status).toBe(400);
    await agent.delete('/api/users/me').set(CLIENT_HEADER, 't').send({ password: '', confirmEmail: 'Nadia@Gmail.com' }).expect(200);
    expect(await User.countDocuments()).toBe(0);
  });
});
