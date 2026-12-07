import { BadRequestException } from '@nestjs/common';

/** How long the "urgent sale" mark stays on a listing. */
export const URGENT_DAYS = 14;
const URGENT_MS = URGENT_DAYS * 24 * 60 * 60 * 1000;

/** Who adds money in a barter. */
export const BARTER_SURCHARGES = ['none', 'seller', 'buyer', 'either'] as const;
export type BarterSurcharge = (typeof BARTER_SURCHARGES)[number];

export const BARTER_WISH_MAX = 120;

export function isUrgentNow(urgentUntil: Date | null | undefined, now = new Date()): boolean {
  return Boolean(urgentUntil && urgentUntil.getTime() > now.getTime());
}

/**
 * New value of `urgentUntil` when the seller ticks or unticks "urgent sale".
 *
 * Ticking starts a fresh 14-day period only when the mark is not already running, so
 * re-saving the form cannot keep a listing "urgent" forever. Once it runs out the seller
 * can tick it again. Unticking removes it at once. `undefined` leaves the stored value.
 */
export function nextUrgentUntil(
  wanted: boolean | null | undefined,
  current: Date | null | undefined,
  now = new Date(),
): Date | null | undefined {
  if (wanted === undefined || wanted === null) return undefined;
  if (!wanted) return null;
  if (isUrgentNow(current, now)) return current;
  return new Date(now.getTime() + URGENT_MS);
}

/** Free text of what the seller would take in exchange; empty means "not set". */
export function normalizeBarterWish(value: string | null | undefined): string | null {
  const wish = (value ?? '').replace(/\s+/g, ' ').trim();
  if (!wish) return null;
  if (wish.length > BARTER_WISH_MAX) {
    throw new BadRequestException(`Barter wish must be at most ${BARTER_WISH_MAX} characters`);
  }
  return wish;
}

export function normalizeBarterSurcharge(value: string | null | undefined): BarterSurcharge | null {
  const surcharge = (value ?? '').trim().toLowerCase();
  if (!surcharge) return null;
  if (!(BARTER_SURCHARGES as readonly string[]).includes(surcharge)) {
    throw new BadRequestException('Invalid barter surcharge');
  }
  return surcharge as BarterSurcharge;
}
