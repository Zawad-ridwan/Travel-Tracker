import { z } from 'zod';
import type { WeatherResponse } from '@tt/shared';
import { MINUTE, TtlCache } from '../lib/cache';
import { fetchJson, unavailable } from '../lib/fetchJson';

/** 7-day forecasts from Open-Meteo (free, no key, CC BY 4.0, credited in the app). */

const SERVICE = 'The weather service';

const forecastSchema = z.object({
  timezone: z.string(),
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    apparent_temperature: z.number(),
    relative_humidity_2m: z.number(),
    wind_speed_10m: z.number(),
    weather_code: z.number(),
    is_day: z.number(),
  }),
  daily: z.object({
    time: z.array(z.string()),
    weather_code: z.array(z.number()),
    temperature_2m_max: z.array(z.number()),
    temperature_2m_min: z.array(z.number()),
    precipitation_probability_max: z.array(z.number().nullable()).optional(),
    sunrise: z.array(z.string()),
    sunset: z.array(z.string()),
  }),
});

const cache = new TtlCache<WeatherResponse>(1000);

export function forecast(lat: number, lng: number): Promise<WeatherResponse> {
  // About 1 km precision is plenty for weather, and lets nearby requests share a cache entry
  const la = lat.toFixed(2);
  const lo = lng.toFixed(2);
  return cache.getOrLoad(`${la},${lo}`, 30 * MINUTE, async () => {
    const params = new URLSearchParams({
      latitude: la,
      longitude: lo,
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day',
      daily:
        'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset',
      timezone: 'auto',
      forecast_days: '7',
    });
    const parsed = forecastSchema.safeParse(
      await fetchJson(`https://api.open-meteo.com/v1/forecast?${params}`, { service: SERVICE }),
    );
    if (!parsed.success) throw unavailable(SERVICE);
    const { timezone, current: c, daily: d } = parsed.data;

    return {
      timezone,
      current: {
        time: c.time,
        temperature: c.temperature_2m,
        feelsLike: c.apparent_temperature,
        humidity: c.relative_humidity_2m,
        wind: c.wind_speed_10m,
        code: c.weather_code,
        isDay: c.is_day === 1,
      },
      days: d.time.map((date, i) => ({
        date,
        code: d.weather_code[i] ?? 0,
        max: d.temperature_2m_max[i] ?? 0,
        min: d.temperature_2m_min[i] ?? 0,
        rainChance: d.precipitation_probability_max?.[i] ?? null,
        sunrise: d.sunrise[i] ?? '',
        sunset: d.sunset[i] ?? '',
      })),
    };
  });
}
