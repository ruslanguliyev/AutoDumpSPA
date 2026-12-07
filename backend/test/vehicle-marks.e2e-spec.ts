import { createTestContext, TestContext } from './helpers';

describe('vehicles: barter and urgent sale', () => {
  let ctx: TestContext;
  let owner: string;

  beforeAll(async () => {
    ctx = await createTestContext();
    owner = await ctx.registerSeller('Marks owner');
  });
  afterAll(() => ctx.close());

  const UPDATE = `mutation($id: String!, $input: UpdateVehicleInput!) {
    updateVehicle(id: $id, input: $input) {
      isBarterAvailable barterWish barterSurcharge isUrgent urgentUntil
    }
  }`;
  const SEARCH = `query($f: VehiclesFilterInput) { vehicles(filter: $f) { total items { brand } } }`;

  const update = (id: string, input: Record<string, unknown>) =>
    ctx.gql(UPDATE, { id, input }, owner);

  it('stores barter details and clears them when barter is switched off', async () => {
    const { vehicleId } = await ctx.createVehicleListing(owner, { brand: 'SwapCar', publish: true });

    const on = await update(vehicleId, {
      isBarterAvailable: true,
      barterWish: '  Toyota   Prius ',
      barterSurcharge: 'buyer',
    });
    expect(on.data.updateVehicle).toMatchObject({
      isBarterAvailable: true,
      barterWish: 'Toyota Prius',
      barterSurcharge: 'buyer',
    });

    expect((await update(vehicleId, { barterSurcharge: 'maybe' })).errors?.[0].message).toMatch(
      /invalid barter surcharge/i,
    );

    const off = await update(vehicleId, { isBarterAvailable: false });
    expect(off.data.updateVehicle).toMatchObject({
      isBarterAvailable: false,
      barterWish: null,
      barterSurcharge: null,
    });
    const row = await ctx.prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
    expect(row.barterWish).toBeNull();
  });

  it('runs the urgent mark for 14 days without extending it on re-save', async () => {
    const { vehicleId } = await ctx.createVehicleListing(owner, { brand: 'UrgentCar', publish: true });

    const first = await update(vehicleId, { isUrgent: true });
    expect(first.data.updateVehicle.isUrgent).toBe(true);
    const until = new Date(first.data.updateVehicle.urgentUntil).getTime();
    const days = (until - Date.now()) / (24 * 60 * 60 * 1000);
    expect(days).toBeGreaterThan(13.9);
    expect(days).toBeLessThanOrEqual(14);

    const again = await update(vehicleId, { isUrgent: true });
    expect(new Date(again.data.updateVehicle.urgentUntil).getTime()).toBe(until);

    // Once it ran out the listing is no longer urgent, and the seller may tick it again.
    await ctx.prisma.vehicle.update({
      where: { id: vehicleId },
      data: { urgentUntil: new Date(Date.now() - 1000) },
    });
    const expired = await ctx.gql(
      `query($id: String!) { vehicleById(id: $id) { isUrgent urgentUntil } }`,
      { id: vehicleId },
    );
    expect(expired.data.vehicleById).toEqual({ isUrgent: false, urgentUntil: null });
    expect((await update(vehicleId, { isUrgent: true })).data.updateVehicle.isUrgent).toBe(true);

    const off = await update(vehicleId, { isUrgent: false });
    expect(off.data.updateVehicle).toMatchObject({ isUrgent: false, urgentUntil: null });
  });

  it('filters the catalogue by barter and by a running urgent mark', async () => {
    const swap = await ctx.createVehicleListing(owner, { brand: 'MarkFilterSwap', publish: true });
    const hurry = await ctx.createVehicleListing(owner, { brand: 'MarkFilterHurry', publish: true });
    const stale = await ctx.createVehicleListing(owner, { brand: 'MarkFilterStale', publish: true });
    await ctx.createVehicleListing(owner, { brand: 'MarkFilterPlain', publish: true });

    await update(swap.vehicleId, { isBarterAvailable: true });
    await update(hurry.vehicleId, { isUrgent: true });
    await ctx.prisma.vehicle.update({
      where: { id: stale.vehicleId },
      data: { urgentUntil: new Date(Date.now() - 1000) },
    });

    const brands = async (f: Record<string, unknown>) => {
      const res = await ctx.gql(SEARCH, { f: { brand: 'MarkFilter', ...f } });
      return res.data.vehicles.items.map((v: { brand: string }) => v.brand).sort();
    };

    expect(await brands({ isBarter: true })).toEqual(['MarkFilterSwap']);
    expect(await brands({ isUrgent: true })).toEqual(['MarkFilterHurry']);
    expect(await brands({})).toHaveLength(4);
  });
});
