/**
 * Market price estimate from our own catalogue: similar cars for sale in Azerbaijan,
 * all prices brought to AZN, median and the middle half (25th-75th percentile) as the range.
 * Pure functions, so the maths is tested without a database.
 */

/** Fewer similar listings than this and we say "not enough data" instead of guessing. */
export const MIN_COMPARABLES = 5;
/** Cars this many model years apart still count as similar. */
export const YEAR_SPREAD = 2;
/** Mileage band for the strict match: the other car's mileage within this share of ours (or 30 000 km). */
export const MILEAGE_SHARE = 0.5;
export const MILEAGE_FLOOR_KM = 30_000;

export type Verdict = 'BELOW' | 'FAIR' | 'ABOVE';

/** AZN for one unit of each currency. AZN is pegged to USD at 1.70; EUR is a rough rate, set it by env. */
export type Rates = Record<string, number>;

export const DEFAULT_RATES: Rates = { AZN: 1, USD: 1.7, EUR: 1.95 };

export function toAzn(amount: number, currency: string | null | undefined, rates: Rates = DEFAULT_RATES): number | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const rate = rates[(currency || 'AZN').trim().toUpperCase()];
  if (!rate) return null;
  return amount * rate;
}

export type CarFacts = {
  brand: string;
  model: string;
  year: number;
  mileage?: number | null;
  fuel?: string | null;
  transmission?: string | null;
  engineVolume?: number | null;
};

export type Comparable = CarFacts & { priceAzn: number };

const same = (a?: string | null, b?: string | null) =>
  (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

const closeMileage = (target?: number | null, other?: number | null) => {
  if (target == null || other == null) return true;
  return Math.abs(target - other) <= Math.max(target * MILEAGE_SHARE, MILEAGE_FLOOR_KM);
};

const closeEngine = (target?: number | null, other?: number | null) => {
  if (!target || !other) return true;
  return Math.abs(target - other) <= 0.3;
};

/**
 * The narrowest set of similar cars that still has enough of them:
 * first same fuel, gearbox, engine and mileage band; then same fuel and gearbox; then any.
 * Brand, model and year ±2 always have to match.
 */
export function pickComparables(target: CarFacts, pool: Comparable[], min = MIN_COMPARABLES): {
  rows: Comparable[];
  match: 'STRICT' | 'GEARBOX' | 'MODEL';
} {
  const base = pool.filter(
    (row) => same(row.brand, target.brand) && same(row.model, target.model) && Math.abs(row.year - target.year) <= YEAR_SPREAD,
  );
  const gearbox = base.filter(
    (row) =>
      (!target.fuel || same(row.fuel, target.fuel)) && (!target.transmission || same(row.transmission, target.transmission)),
  );
  const strict = gearbox.filter(
    (row) => closeMileage(target.mileage, row.mileage) && closeEngine(target.engineVolume, row.engineVolume),
  );
  if (strict.length >= min) return { rows: strict, match: 'STRICT' };
  if (gearbox.length >= min) return { rows: gearbox, match: 'GEARBOX' };
  return { rows: base, match: 'MODEL' };
}

/** Linear-interpolated quantile of sorted numbers (q from 0 to 1). */
export function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return NaN;
  const pos = (sorted.length - 1) * q;
  const lower = Math.floor(pos);
  const upper = Math.ceil(pos);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (pos - lower);
}

const median = (values: number[]) => quantile([...values].sort((a, b) => a - b), 0.5);

/** Round to a price people actually write: to 100 AZN. */
const roundPrice = (value: number) => Math.round(value / 100) * 100;

export type MarketEstimate =
  | { status: 'NOT_ENOUGH_DATA'; sampleSize: number }
  | {
      status: 'OK';
      sampleSize: number;
      match: 'STRICT' | 'GEARBOX' | 'MODEL';
      median: number;
      low: number;
      high: number;
      /** Typical year and mileage of the similar cars, for the explanation. */
      medianYear: number;
      medianMileage: number | null;
      askingAzn: number | null;
      verdict: Verdict | null;
    };

export function verdictFor(askingAzn: number, low: number, high: number): Verdict {
  if (askingAzn < low) return 'BELOW';
  if (askingAzn > high) return 'ABOVE';
  return 'FAIR';
}

export function estimateMarketPrice(
  target: CarFacts,
  pool: Comparable[],
  askingAzn: number | null,
  min = MIN_COMPARABLES,
): MarketEstimate {
  const { rows, match } = pickComparables(target, pool, min);
  if (rows.length < min) return { status: 'NOT_ENOUGH_DATA', sampleSize: rows.length };
  const prices = rows.map((row) => row.priceAzn).sort((a, b) => a - b);
  const low = roundPrice(quantile(prices, 0.25));
  const high = roundPrice(quantile(prices, 0.75));
  const mileages = rows.map((row) => row.mileage).filter((value): value is number => value != null);
  const asking = askingAzn != null && askingAzn > 0 ? askingAzn : null;
  return {
    status: 'OK',
    sampleSize: rows.length,
    match,
    median: roundPrice(quantile(prices, 0.5)),
    low,
    high,
    medianYear: Math.round(median(rows.map((row) => row.year))),
    medianMileage: mileages.length ? Math.round(median(mileages)) : null,
    askingAzn: asking,
    verdict: asking == null ? null : verdictFor(asking, low, high),
  };
}
