import { describe, expect, it } from 'vitest';
import { formatDistance, formatDuration } from '@/lib/format';
import { describeWeather, weatherTip } from './weatherCodes';

describe('weather words', () => {
  it('describes WMO codes', () => {
    expect(describeWeather(0).label).toBe('Clear sky');
    expect(describeWeather(63).label).toBe('Rain');
    expect(describeWeather(65).label).toBe('Heavy rain');
    expect(describeWeather(95).label).toBe('Thunderstorm');
  });

  it('gives a packing hint', () => {
    expect(weatherTip([{ max: 30, min: 22, rainChance: 80, code: 61 }])).toMatch(/umbrella/);
    expect(weatherTip([{ max: 35, min: 26, rainChance: 0, code: 0 }])).toMatch(/hot/i);
    expect(weatherTip([{ max: 8, min: 2, rainChance: 0, code: 0 }])).toMatch(/warm layer/);
  });
});

describe('distances and times', () => {
  it('formats them for people', () => {
    expect(formatDistance(347)).toBe('350 m');
    expect(formatDistance(4730)).toBe('4.7 km');
    expect(formatDuration(30)).toBe('1 min');
    expect(formatDuration(1500)).toBe('25 min');
    expect(formatDuration(7800)).toBe('2 h 10 min');
    expect(formatDuration(7200)).toBe('2 h');
  });
});
