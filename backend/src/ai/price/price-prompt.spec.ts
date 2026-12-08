import { buildPriceExplanation, PRICE_EXPLAIN_MAX, priceExplainUserPrompt } from './price-prompt';

describe('price explanation', () => {
  it('keeps a clean short text', () => {
    expect(buildPriceExplanation({ text: '  Cheaper than usual:\n higher mileage. ' })).toBe('Cheaper than usual: higher mileage.');
  });

  it('drops empty, link and odd answers', () => {
    expect(buildPriceExplanation({ text: '' })).toBeNull();
    expect(buildPriceExplanation({ text: 'See https://example.com for more' })).toBeNull();
    expect(buildPriceExplanation(null)).toBeNull();
    expect(buildPriceExplanation({ text: 42 })).toBeNull();
  });

  it('cuts long text at a sentence end', () => {
    const long = `${'A'.repeat(100)}. ${'B'.repeat(400)}`;
    const result = buildPriceExplanation({ text: long })!;
    expect(result.length).toBeLessThanOrEqual(PRICE_EXPLAIN_MAX);
    expect(result.endsWith('.')).toBe(true);
  });

  it('asks for the requested language', () => {
    const prompt = priceExplainUserPrompt(
      {
        brand: 'Kia', model: 'Rio', year: 2019, mileage: 50_000, fuel: null, transmission: null, engineVolume: null,
        askingAzn: 20_000, verdict: 'FAIR', median: 20_000, low: 19_000, high: 21_000, sampleSize: 6, medianYear: 2019,
        medianMileage: 60_000,
      },
      'AZ',
    );
    expect(prompt).toContain('Azerbaijani');
    expect(prompt).toContain('"median":20000');
  });
});
