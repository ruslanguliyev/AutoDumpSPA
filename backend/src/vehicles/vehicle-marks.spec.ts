import {
  isUrgentNow,
  nextUrgentUntil,
  normalizeBarterSurcharge,
  normalizeBarterWish,
  URGENT_DAYS,
} from './vehicle-marks';

const DAY = 24 * 60 * 60 * 1000;
const now = new Date('2026-12-07T10:00:00.000Z');

describe('urgent sale mark', () => {
  it('starts a 14-day period when ticked', () => {
    const until = nextUrgentUntil(true, null, now);
    expect(until?.getTime()).toBe(now.getTime() + URGENT_DAYS * DAY);
  });

  it('keeps the running period instead of extending it', () => {
    const running = new Date(now.getTime() + 3 * DAY);
    expect(nextUrgentUntil(true, running, now)).toBe(running);
  });

  it('can be ticked again once it ran out', () => {
    const expired = new Date(now.getTime() - DAY);
    expect(nextUrgentUntil(true, expired, now)?.getTime()).toBe(now.getTime() + URGENT_DAYS * DAY);
  });

  it('is removed when unticked and left alone when not sent', () => {
    const running = new Date(now.getTime() + DAY);
    expect(nextUrgentUntil(false, running, now)).toBeNull();
    expect(nextUrgentUntil(undefined, running, now)).toBeUndefined();
  });

  it('is only urgent before the end of the period', () => {
    expect(isUrgentNow(new Date(now.getTime() + 1), now)).toBe(true);
    expect(isUrgentNow(now, now)).toBe(false);
    expect(isUrgentNow(null, now)).toBe(false);
  });
});

describe('barter details', () => {
  it('trims the wish and treats empty as not set', () => {
    expect(normalizeBarterWish('  Toyota   Prius ')).toBe('Toyota Prius');
    expect(normalizeBarterWish('   ')).toBeNull();
    expect(() => normalizeBarterWish('x'.repeat(121))).toThrow();
  });

  it('accepts only the known surcharge values', () => {
    expect(normalizeBarterSurcharge('Buyer')).toBe('buyer');
    expect(normalizeBarterSurcharge('')).toBeNull();
    expect(() => normalizeBarterSurcharge('maybe')).toThrow();
  });
});
