import { PriceEstimateService } from '../src/price-estimate/price-estimate.service';
import { createTestContext, TestContext } from './helpers';

const ESTIMATE = `query($i: PriceEstimateInput!) {
  priceEstimate(input: $i) { status sampleSize currency median low high verdict }
}`;

describe('Market price estimate (e2e)', () => {
  let ctx: TestContext;
  let token: string;
  let targetId: string;

  const listCar = async (opts: { model?: string; price: number; currency?: string; year?: number; publish?: boolean }) => {
    const listing = await ctx.gql(
      `mutation { createListing(input: { title: "Car", description: "d", price: ${opts.price} }) { id } }`,
      {},
      token,
    );
    const listingId = listing.data!.createListing.id as string;
    const vehicle = await ctx.gql(
      `mutation($l: String!, $m: String!, $p: Float!, $c: String!, $y: Int!) {
        createVehicle(listingId: $l, input: {
          brand: "Hyundai", model: $m, year: $y, mileage: 80000, fuel: "Petrol",
          transmission: "Automatic", engineVolume: 2.0, power: 150, price: $p, currency: $c
        }) { id }
      }`,
      { l: listingId, m: opts.model ?? 'Elantra', p: opts.price, c: opts.currency ?? 'AZN', y: opts.year ?? 2018 },
      token,
    );
    const vehicleId = vehicle.data!.createVehicle.id as string;
    if (opts.publish !== false) {
      await ctx.gql(`mutation($id: String!) { publishListing(id: $id) { status } }`, { id: listingId }, token);
    }
    return vehicleId;
  };

  beforeAll(async () => {
    ctx = await createTestContext();
    token = await ctx.registerSeller('Price Seller');
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('says there is not enough data with fewer than five similar cars', async () => {
    for (const price of [20_000, 22_000, 24_000, 26_000]) await listCar({ price });
    const res = await ctx.gql(ESTIMATE, { i: { brand: 'hyundai', model: 'ELANTRA', year: 2018, price: 21_000 } });
    expect(res.data.priceEstimate).toEqual({
      status: 'NOT_ENOUGH_DATA', sampleSize: 4, currency: 'AZN', median: null, low: null, high: null, verdict: null,
    });
  });

  it('estimates in AZN from published similar cars, converting USD', async () => {
    // 17 000 USD = 28 900 AZN at the pegged rate.
    await listCar({ price: 17_000, currency: 'USD' });
    // Ignored: a draft, another model, too old.
    await listCar({ price: 90_000, publish: false });
    await listCar({ price: 90_000, model: 'Tucson' });
    await listCar({ price: 90_000, year: 2010 });

    const res = await ctx.gql(ESTIMATE, { i: { brand: 'Hyundai', model: 'Elantra', year: 2019, price: 30_000, currency: 'AZN' } });
    expect(res.data.priceEstimate).toEqual({
      status: 'OK', sampleSize: 5, currency: 'AZN', median: 24_000, low: 22_000, high: 26_000, verdict: 'ABOVE',
    });
  });

  it('estimates a listed car against the others and logs it once a day', async () => {
    targetId = await listCar({ price: 18_000 });
    const query = `query($v: String!) { vehiclePriceEstimate(vehicleId: $v) { status sampleSize median verdict } }`;
    const first = await ctx.gql(query, { v: targetId });
    expect(first.data.vehiclePriceEstimate).toEqual({ status: 'OK', sampleSize: 5, median: 24_000, verdict: 'BELOW' });
    await ctx.gql(query, { v: targetId });

    await new Promise((resolve) => setTimeout(resolve, 200));
    const logs = await ctx.prisma.priceEstimateLog.findMany({ where: { vehicleId: targetId } });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ status: 'OK', askingAzn: 18_000, verdict: 'BELOW', median: 24_000, sampleSize: 5 });
  });

  it('has no estimate for rentals', async () => {
    const { vehicleId } = await ctx.createRentalListing(token);
    const res = await ctx.gql(`query($v: String!) { vehiclePriceEstimate(vehicleId: $v) { status } }`, { v: vehicleId });
    expect(res.data.vehiclePriceEstimate).toBeNull();
  });

  it('rejects a broken car and reports the AI explanation as unavailable when AI is off', async () => {
    const bad = await ctx.gql(ESTIMATE, { i: { brand: ' ', model: 'X', year: 2018 } });
    expect(bad.errors?.[0].message).toBe('Invalid car');

    const explain = await ctx.gql(
      `mutation($i: ExplainPriceInput!) { explainPriceEstimate(input: $i) }`,
      { i: { vehicleId: targetId, language: 'RU' } },
    );
    expect(explain.errors?.[0].message).toBe('UNAVAILABLE');
  });

  it('stores verdicts for the catalogue and filters cars below market', async () => {
    const prices = ctx.app.get(PriceEstimateService);
    const changed = await prices.refreshVerdicts();
    expect(changed).toBeGreaterThan(0);
    // A second run with nothing new changes nothing.
    await expect(prices.refreshVerdicts()).resolves.toBe(0);

    const res = await ctx.gql(`query { vehicles(filter: { belowMarket: true, limit: 50 }) { items { id marketVerdict } total } }`);
    const items = res.data.vehicles.items as Array<{ id: string; marketVerdict: string }>;
    expect(items.map((item) => item.id)).toContain(targetId);
    expect(items.every((item) => item.marketVerdict === 'BELOW')).toBe(true);
    // The USD car (28 900 AZN) is the dearest Elantra: above market, so not in the list.
    const dear = await ctx.prisma.vehicle.findFirstOrThrow({ where: { currency: 'USD' } });
    expect(dear.marketVerdict).toBe('ABOVE');
    expect(items.map((item) => item.id)).not.toContain(dear.id);

    const detail = await ctx.gql(`query($id: String!) { vehicleById(id: $id) { marketVerdict } }`, { id: targetId });
    expect(detail.data.vehicleById.marketVerdict).toBe('BELOW');
  });

  it('logs the final price when the listing is marked sold', async () => {
    const vehicle = await ctx.prisma.vehicle.findUniqueOrThrow({ where: { id: targetId } });
    const closed = await ctx.gql(`mutation($id: String!) { closeListing(id: $id) { status } }`, { id: vehicle.listingId }, token);
    expect(closed.data.closeListing.status).toBe('SOLD');
    await new Promise((resolve) => setTimeout(resolve, 200));
    const sold = await ctx.prisma.priceEstimateLog.findMany({ where: { vehicleId: targetId, status: 'SOLD' } });
    expect(sold).toEqual([expect.objectContaining({ askingAzn: 18_000, verdict: 'BELOW' })]);
  });
});
