import { z } from 'zod';
import { API_PREFIX } from '@tt/shared';
import { env } from '../config/env';
import { fetchJson } from '../lib/fetchJson';

/**
 * "Continue with Google" (OpenID Connect, free). The browser goes to Google, the person picks
 * an account, and Google sends them back to our callback with a one-time code. The server swaps
 * the code for the person's verified profile directly with Google, so nothing in the browser
 * can fake it.
 */

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

/** Where Google sends people back. Add exactly this address in Google Cloud (SETUP.md step 6). */
export function googleRedirectUri() {
  return `${env.APP_URL.replace(/\/$/, '')}${API_PREFIX}/auth/google/callback`;
}

export function googleAuthUrl(state: string) {
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID ?? '',
    redirect_uri: googleRedirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    // Let people choose which Google account to use
    prompt: 'select_account',
  });
  return `${AUTH_URL}?${params}`;
}

const tokenSchema = z.object({ id_token: z.string() });

const claimsSchema = z.object({
  iss: z.string(),
  aud: z.string(),
  sub: z.string().min(1),
  exp: z.number(),
  email: z.email(),
  email_verified: z.union([z.boolean(), z.literal('true'), z.literal('false')]).transform((v) => v === true || v === 'true'),
  name: z.string().optional(),
  given_name: z.string().optional(),
  picture: z.string().optional(),
});

export interface GoogleProfile {
  googleId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
}

/** Reads the profile inside Google's ID token and checks it was made for this app and is still valid. */
export function readIdToken(idToken: string, clientId = env.GOOGLE_CLIENT_ID, now = Date.now()): GoogleProfile {
  const payload = idToken.split('.')[1];
  if (!payload) throw new Error('Malformed ID token');
  const claims = claimsSchema.parse(JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')));
  if (!ISSUERS.has(claims.iss)) throw new Error('ID token from the wrong issuer');
  if (!clientId || claims.aud !== clientId) throw new Error('ID token for another app');
  if (claims.exp * 1000 < now - 60_000) throw new Error('ID token expired');
  return {
    googleId: claims.sub,
    email: claims.email.toLowerCase(),
    emailVerified: claims.email_verified,
    name: (claims.name || claims.given_name || claims.email.split('@')[0] || 'Traveller').slice(0, 60),
    picture: claims.picture ?? null,
  };
}

/**
 * Swaps the code from the callback for the person's profile. The token comes straight from
 * Google over HTTPS, which OpenID Connect accepts in place of checking its signature.
 */
export async function exchangeGoogleCode(code: string): Promise<GoogleProfile> {
  const json = await fetchJson(TOKEN_URL, {
    service: 'Google sign-in',
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID ?? '',
      client_secret: env.GOOGLE_CLIENT_SECRET ?? '',
      redirect_uri: googleRedirectUri(),
      grant_type: 'authorization_code',
    }).toString(),
  });
  return readIdToken(tokenSchema.parse(json).id_token);
}
