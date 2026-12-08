import { estimateMarketPrice, pickComparables, quantile, toAzn, verdictFor, Comparable } from './market-price';

const car = (over: Partial<Comparable> = {}): Comparable => ({
  brand: 'Toyota',
  model: 'Camry',
  year: 2018,
  mileage: 100_000,
  fuel: 'Petrol',
  transmission: 'Automatic',
  engineVolume: 2.5,
  priceAzn: 30_000,
  ...over,
});

describe('market price', () => {
  it('converts USD and EUR to AZN and rejects unknown currencies', () => {
    expect(toAzn(10_000, 'USD')).toBe(17_000);
    expect(toAzn(100, 'azn')).toBe(100);
    expect(toAzn(100, null)).toBe(100);
    expect(toAzn(100, 'RUB')).toBeNull();
    expect(toAzn(0, 'AZN')).toBeNull();
  });

  it('interpolates quantiles', () => {
    expect(quantile([10, 20, 30, 40], 0.5)).toBe(25);
    expect(quantile([10, 20, 30, 40, 50], 0.25)).toBe(20);
  });

  it('says there is not enough data below five similar cars', () => {
    const pool = [car(), car(), car(), car({ model: 'Corolla' }), car({ year: 2010 })];
    expect(estimateMarketPrice(car(), pool, 30_000)).toEqual({ status: 'NOT_ENOUGH_DATA', sampleSize: 3 });
  });

  it('gives median, middle-half range and a verdict', () => {
    const pool = [26_000, 28_000, 30_000, 32_000, 34_000].map((priceAzn) => car({ priceAzn }));
    const result = estimateMarketPrice(car(), pool, 25_000);
    expect(result).toMatchObject({ status: 'OK', sampleSize: 5, median: 30_000, low: 28_000, high: 32_000, verdict: 'BELOW' });
    expect(estimateMarketPrice(car(), pool, 30_000)).toMatchObject({ verdict: 'FAIR' });
    expect(estimateMarketPrice(car(), pool, 40_000)).toMatchObject({ verdict: 'ABOVE' });
    expect(estimateMarketPrice(car(), pool, null)).toMatchObject({ verdict: null, askingAzn: null });
  });

  it('prefers the strict match and widens only when it has too few cars', () => {
    const strict = Array.from({ length: 5 }, () => car());
    const manual = Array.from({ length: 5 }, () => car({ transmission: 'Manual' }));
    expect(pickComparables(car(), [...strict, ...manual]).match).toBe('STRICT');
    const farMileage = Array.from({ length: 5 }, () => car({ mileage: 300_000 }));
    const gearbox = pickComparables(car(), [...farMileage, ...manual]);
    expect(gearbox).toMatchObject({ match: 'GEARBOX' });
    expect(gearbox.rows).toHaveLength(5);
    expect(pickComparables(car(), manual)).toMatchObject({ match: 'MODEL' });
  });

  it('matches brand and model case-insensitively and only within two model years', () => {
    const pool = [car({ brand: 'TOYOTA', model: 'camry' }), car({ year: 2020 }), car({ year: 2021 })];
    expect(pickComparables(car(), pool, 1).rows).toHaveLength(2);
  });

  it('verdict edges are inclusive of the range', () => {
    expect(verdictFor(100, 100, 200)).toBe('FAIR');
    expect(verdictFor(200, 100, 200)).toBe('FAIR');
  });
});
