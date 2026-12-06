import { describe, expect, it } from 'vitest';
import { formatClock, formatLength, formatTimeRange, minutesBetween, shiftTime, toMinutes } from './timeRange';

describe('time helpers', () => {
  it('reads and moves times within one day', () => {
    expect(toMinutes('09:30')).toBe(570);
    expect(toMinutes('24:10')).toBeNull();
    expect(toMinutes('')).toBeNull();
    expect(shiftTime('09:30', 15)).toBe('09:45');
    expect(shiftTime('00:10', -15)).toBe('00:00');
    expect(shiftTime('23:50', 30)).toBe('23:59');
  });

  it('measures how long a plan takes', () => {
    expect(minutesBetween('09:00', '10:30')).toBe(90);
    expect(minutesBetween('10:00', '09:00')).toBeNull();
    expect(minutesBetween('', '09:00')).toBeNull();
    expect(formatLength(45)).toBe('45 min');
    expect(formatLength(60)).toBe('1 h');
    expect(formatLength(150)).toBe('2 h 30 min');
  });

  it('shows times in the reader’s clock style', () => {
    expect(formatClock('14:05', 'en-US')).toBe('2:05 PM');
    expect(formatClock('14:05', 'en-GB')).toBe('14:05');
    expect(formatTimeRange('09:00', '11:30', 'en-US')).toBe('9:00 AM – 11:30 AM');
    expect(formatTimeRange('09:00', null, 'en-GB')).toMatch(/^0?9:00$/);
    expect(formatTimeRange(null, null)).toBe('');
  });
});
