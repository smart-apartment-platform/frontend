import { describe, expect, it } from 'vitest';
import { isCalendarDateInput, isIsoDate, isMonthInput, isPeriodInput, isTimeInput } from './validation';

describe('mobile validation rules', () => {
  it('accepts only real invoice months', () => {
    expect(isMonthInput('01/2026')).toBe(true);
    expect(isMonthInput('12/2026')).toBe(true);
    expect(isMonthInput('00/2026')).toBe(false);
    expect(isMonthInput('13/2026')).toBe(false);
    expect(isMonthInput('1/2026')).toBe(false);
  });

  it('accepts only API periods in YYYY-MM format', () => {
    expect(isPeriodInput('2026-02')).toBe(true);
    expect(isPeriodInput('2026-12')).toBe(true);
    expect(isPeriodInput('2026-00')).toBe(false);
    expect(isPeriodInput('2026-13')).toBe(false);
    expect(isPeriodInput('02/2026')).toBe(false);
  });

  it('rejects impossible calendar dates, including non-leap-year February', () => {
    expect(isCalendarDateInput('2024-02-29')).toBe(true);
    expect(isCalendarDateInput('2026-02-28')).toBe(true);
    expect(isCalendarDateInput('2026-02-29')).toBe(false);
    expect(isCalendarDateInput('2026-02-31')).toBe(false);
    expect(isCalendarDateInput('2026-13-01')).toBe(false);
    expect(isCalendarDateInput('2026-1-01')).toBe(false);
    expect(isIsoDate(' 2026-11-29 ')).toBe(true);
  });

  it('accepts only 24-hour HH:mm values', () => {
    expect(isTimeInput('00:00')).toBe(true);
    expect(isTimeInput('23:59')).toBe(true);
    expect(isTimeInput('24:00')).toBe(false);
    expect(isTimeInput('12:60')).toBe(false);
    expect(isTimeInput('9:00')).toBe(false);
  });
});
