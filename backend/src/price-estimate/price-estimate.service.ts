import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ListingPurpose, ListingStatus, Prisma } from '@prisma/client';
import { GraphQLError } from 'graphql';

import { AiService } from '../ai/ai.service';
import type { AiLanguageCode } from '../ai/description/description-result';
import { PrismaService } from '../prisma/prisma.service';
import {
  CarFacts,
  Comparable,
  DEFAULT_RATES,
  estimateMarketPrice,
  MarketEstimate,
  MIN_COMPARABLES,
  Rates,
  toAzn,
  YEAR_SPREAD,
} from './market-price';
import { PriceEstimate, PriceEstimateInput, PriceEstimateStatus, PriceVerdict } from './price-estimate.types';

/** Listings older than this no longer say much about today's market. */
const LOOKBACK_MS = 365 * 24 * 60 * 60 * 1000;
/** Upper bound on rows read for one estimate. */
const POOL_LIMIT = 500;
/** Upper bound for the whole-catalogue refresh. */
const POOL_LIMIT_ALL = 50_000;
/** One log row per car and asking price per day is enough to measure accuracy later. */
const LOG_EVERY_MS = 24 * 60 * 60 * 1000;

const positive = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

type Target = CarFacts & { askingAzn: number | null; vehicleId: string | null };
type PoolRow = Comparable & { id: string };

const modelKey = (brand: string, model: string) => `${brand.trim().toLowerCase()}|${model.trim().toLowerCase()}`;

@Injectable()
export class PriceEstimateService {
  private readonly logger = new Logger(PriceEstimateService.name);
  /** Log writes in progress, so two quick page views do not both write a row. */
  private readonly logging = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly ai: AiService,
  ) {}

  private rates(): Rates {
    return {
      ...DEFAULT_RATES,
      USD: positive(this.config.get('PRICE_RATE_USD'), DEFAULT_RATES.USD),
      EUR: positive(this.config.get('PRICE_RATE_EUR'), DEFAULT_RATES.EUR),
    };
  }

  private minComparables(): number {
    return Math.round(positive(this.config.get('PRICE_ESTIMATE_MIN_COMPARABLES'), MIN_COMPARABLES));
  }

  /** Estimate for a car in the wizard. Not logged: the listing is logged once it is live. */
  async estimateDraft(input: PriceEstimateInput): Promise<PriceEstimate> {
    const target = this.draftTarget(input);
    const estimate = await this.estimate(target);
    return this.present(estimate);
  }

  /** Estimate for a listed car for sale; null for rentals and unknown cars. */
  async estimateVehicle(vehicleId: string): Promise<PriceEstimate | null> {
    const target = await this.vehicleTarget(vehicleId);
    if (!target) return null;
    const estimate = await this.estimate(target);
    void Promise.all([this.log(target, estimate), this.storeVerdict(vehicleId, estimate)]).catch((error: unknown) =>
      this.logger.warn(`price estimate log failed: ${error instanceof Error ? error.message : String(error)}`),
    );
    return this.present(estimate);
  }

  /**
   * Recomputes the stored verdict of every car for sale, so the catalogue can filter and badge
   * by it without estimating each card. One read of the pool, estimates in memory.
   * Returns how many cars changed.
   */
  async refreshVerdicts(now = Date.now()): Promise<number> {
    const pool = await this.loadPool({}, now);
    const targets = await this.prisma.vehicle.findMany({
      where: { listing: { purpose: ListingPurpose.SALE, status: ListingStatus.ACTIVE } },
      select: {
        id: true, brand: true, model: true, year: true, mileage: true, fuel: true, transmission: true,
        engineVolume: true, price: true, currency: true, marketVerdict: true, listing: { select: { price: true } },
      },
    });
    const byModel = new Map<string, PoolRow[]>();
    for (const row of pool) {
      const key = modelKey(row.brand, row.model);
      byModel.set(key, [...(byModel.get(key) ?? []), row]);
    }
    const min = this.minComparables();
    const rates = this.rates();
    let changed = 0;
    for (const target of targets) {
      const candidates = (byModel.get(modelKey(target.brand, target.model)) ?? []).filter((row) => row.id !== target.id);
      const askingAzn = toAzn(Number(target.price ?? target.listing.price), target.currency, rates);
      const estimate = estimateMarketPrice(target, candidates, askingAzn, min);
      const verdict = estimate.status === 'OK' ? estimate.verdict : null;
      if (verdict === target.marketVerdict) continue;
      await this.prisma.vehicle.update({
        where: { id: target.id },
        data: { marketVerdict: verdict, marketCheckedAt: new Date(now) },
      });
      changed += 1;
    }
    return changed;
  }

  /** Records the final asking price when a listing is marked sold, to measure accuracy later. */
  async logSold(listingId: string): Promise<void> {
    const vehicles = await this.prisma.vehicle.findMany({
      where: { listingId, listing: { purpose: ListingPurpose.SALE } },
      include: { listing: { select: { price: true } } },
    });
    for (const row of vehicles) {
      const askingAzn = toAzn(Number(row.price ?? row.listing.price), row.currency, this.rates());
      await this.prisma.priceEstimateLog.create({
        data: {
          vehicleId: row.id,
          brand: row.brand,
          model: row.model,
          year: row.year,
          mileage: row.mileage,
          status: 'SOLD',
          sampleSize: 0,
          askingAzn: askingAzn == null ? null : Math.round(askingAzn),
          verdict: row.marketVerdict,
        },
      });
    }
  }

  /** A short AI explanation of the estimate. Throws NOT_ENOUGH_DATA when there is nothing to explain. */
  async explain(
    caller: string,
    source: { vehicleId?: string | null; car?: PriceEstimateInput | null },
    language: AiLanguageCode,
  ): Promise<string> {
    const target = source.vehicleId
      ? await this.vehicleTarget(source.vehicleId)
      : source.car
        ? this.draftTarget(source.car)
        : null;
    if (!target) throw new GraphQLError('Car not found', { extensions: { code: 'NOT_FOUND' } });
    const estimate = await this.estimate(target);
    if (estimate.status !== 'OK') {
      throw new GraphQLError('NOT_ENOUGH_DATA', { extensions: { code: 'NOT_ENOUGH_DATA' } });
    }
    return this.ai.explainPrice(
      caller,
      {
        brand: target.brand,
        model: target.model,
        year: target.year,
        mileage: target.mileage ?? null,
        fuel: target.fuel ?? null,
        transmission: target.transmission ?? null,
        engineVolume: target.engineVolume ?? null,
        askingAzn: estimate.askingAzn == null ? null : Math.round(estimate.askingAzn),
        verdict: estimate.verdict,
        median: estimate.median,
        low: estimate.low,
        high: estimate.high,
        sampleSize: estimate.sampleSize,
        medianYear: estimate.medianYear,
        medianMileage: estimate.medianMileage,
      },
      language,
    );
  }

  private draftTarget(input: PriceEstimateInput): Target {
    const brand = input.brand?.trim();
    const model = input.model?.trim();
    if (!brand || !model || !Number.isInteger(input.year) || input.year < 1900 || input.year > 2100) {
      throw new GraphQLError('Invalid car', { extensions: { code: 'BAD_USER_INPUT' } });
    }
    return {
      vehicleId: null,
      brand,
      model,
      year: input.year,
      mileage: input.mileage ?? null,
      fuel: input.fuel ?? null,
      transmission: input.transmission ?? null,
      engineVolume: input.engineVolume ?? null,
      askingAzn: input.price != null ? toAzn(input.price, input.currency, this.rates()) : null,
    };
  }

  private async vehicleTarget(vehicleId: string): Promise<Target | null> {
    const row = await this.prisma.vehicle.findUnique({
      where: { id: vehicleId },
      include: { listing: { select: { price: true, purpose: true } } },
    });
    if (!row || row.listing.purpose !== ListingPurpose.SALE) return null;
    const price = Number(row.price ?? row.listing.price);
    return {
      vehicleId: row.id,
      brand: row.brand,
      model: row.model,
      year: row.year,
      mileage: row.mileage,
      fuel: row.fuel,
      transmission: row.transmission,
      engineVolume: row.engineVolume,
      askingAzn: toAzn(price, row.currency, this.rates()),
    };
  }

  private async estimate(target: Target): Promise<MarketEstimate> {
    const pool = await this.loadPool(
      {
        brand: { equals: target.brand, mode: 'insensitive' },
        model: { equals: target.model, mode: 'insensitive' },
        year: { gte: target.year - YEAR_SPREAD, lte: target.year + YEAR_SPREAD },
        ...(target.vehicleId ? { id: { not: target.vehicleId } } : {}),
      },
      Date.now(),
    );
    return estimateMarketPrice(target, pool, target.askingAzn, this.minComparables());
  }

  /** Cars for sale (live or sold within the last year) with prices in AZN. */
  private async loadPool(where: Prisma.VehicleWhereInput, now: number): Promise<PoolRow[]> {
    const rows = await this.prisma.vehicle.findMany({
      where: {
        ...where,
        listing: {
          purpose: ListingPurpose.SALE,
          status: { in: [ListingStatus.ACTIVE, ListingStatus.SOLD] },
          updatedAt: { gte: new Date(now - LOOKBACK_MS) },
        },
      },
      select: {
        id: true,
        brand: true,
        model: true,
        year: true,
        mileage: true,
        fuel: true,
        transmission: true,
        engineVolume: true,
        price: true,
        currency: true,
        listing: { select: { price: true } },
      },
      orderBy: { listing: { updatedAt: 'desc' } },
      take: where.brand ? POOL_LIMIT : POOL_LIMIT_ALL,
    });
    const rates = this.rates();
    const pool: PoolRow[] = [];
    for (const row of rows) {
      const priceAzn = toAzn(Number(row.price ?? row.listing.price), row.currency, rates);
      if (priceAzn == null) continue;
      pool.push({
        id: row.id,
        brand: row.brand,
        model: row.model,
        year: row.year,
        mileage: row.mileage,
        fuel: row.fuel,
        transmission: row.transmission,
        engineVolume: row.engineVolume,
        priceAzn,
      });
    }
    return pool;
  }

  private async storeVerdict(vehicleId: string, estimate: MarketEstimate): Promise<void> {
    const verdict = estimate.status === 'OK' ? estimate.verdict : null;
    await this.prisma.vehicle.update({
      where: { id: vehicleId },
      data: { marketVerdict: verdict, marketCheckedAt: new Date() },
    });
  }

  private present(estimate: MarketEstimate): PriceEstimate {
    if (estimate.status !== 'OK') {
      return {
        status: PriceEstimateStatus.NOT_ENOUGH_DATA,
        sampleSize: estimate.sampleSize,
        currency: 'AZN',
        median: null,
        low: null,
        high: null,
        verdict: null,
      };
    }
    return {
      status: PriceEstimateStatus.OK,
      sampleSize: estimate.sampleSize,
      currency: 'AZN',
      median: estimate.median,
      low: estimate.low,
      high: estimate.high,
      verdict: estimate.verdict ? PriceVerdict[estimate.verdict] : null,
    };
  }

  private async log(target: Target, estimate: MarketEstimate): Promise<void> {
    const askingAzn = target.askingAzn == null ? null : Math.round(target.askingAzn);
    const key = `${target.vehicleId}:${askingAzn}`;
    if (this.logging.has(key)) return;
    this.logging.add(key);
    try {
      await this.writeLog(target, estimate, askingAzn);
    } finally {
      this.logging.delete(key);
    }
  }

  private async writeLog(target: Target, estimate: MarketEstimate, askingAzn: number | null): Promise<void> {
    const recent = await this.prisma.priceEstimateLog.findFirst({
      where: { vehicleId: target.vehicleId, askingAzn, createdAt: { gte: new Date(Date.now() - LOG_EVERY_MS) } },
      select: { id: true },
    });
    if (recent) return;
    const ok = estimate.status === 'OK' ? estimate : null;
    await this.prisma.priceEstimateLog.create({
      data: {
        vehicleId: target.vehicleId,
        brand: target.brand,
        model: target.model,
        year: target.year,
        mileage: target.mileage ?? null,
        status: estimate.status,
        sampleSize: estimate.sampleSize,
        median: ok?.median ?? null,
        low: ok?.low ?? null,
        high: ok?.high ?? null,
        askingAzn,
        verdict: ok?.verdict ?? null,
      },
    });
  }
}
