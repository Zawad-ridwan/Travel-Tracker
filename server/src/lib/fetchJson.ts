import { APP_NAME } from '@tt/shared';
import { env } from '../config/env';
import { HttpError } from '../middleware/errors';

/**
 * Free services ask apps to say who they are and how to reach them (Wikimedia and OpenStreetMap
 * may refuse requests that don't), so the sender email is added when there is one.
 */
export const USER_AGENT = `${APP_NAME.replace(/\s/g, '')}/0.5 (+${env.APP_URL}${env.EMAIL_FROM_ADDRESS ? `; ${env.EMAIL_FROM_ADDRESS}` : ''})`;

interface FetchOptions {
  /** Shown to the user if the service fails, e.g. "The weather service". */
  service: string;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  /** Answer null instead of failing on 404 (e.g. "no such article"). */
  allow404?: boolean;
}

/** Calls an outside JSON API. Any failure becomes a friendly 502 error. */
export async function fetchJson(url: string, options: FetchOptions): Promise<unknown> {
  const { service, method = 'GET', headers = {}, body, timeoutMs = 10_000, allow404 = false } = options;
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      body,
      headers: { 'user-agent': USER_AGENT, accept: 'application/json', ...headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (!env.isTest) console.error(`${service} unreachable:`, err instanceof Error ? err.message : err);
    throw unavailable(service);
  }

  if (res.status === 404 && allow404) return null;
  if (!res.ok) {
    if (!env.isTest) console.error(`${service} answered ${res.status} for ${url}`);
    throw unavailable(service);
  }
  try {
    return await res.json();
  } catch {
    throw unavailable(service);
  }
}

export function unavailable(service: string) {
  return new HttpError(502, `${service} is not answering right now. Try again in a minute.`, 'UPSTREAM_ERROR');
}
