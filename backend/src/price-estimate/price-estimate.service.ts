import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ListingPurpose, ListingStatus } from '@prisma/client';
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
/** One log row per car and asking price per day is enough to measure accuracy later. */
const LOG_EVERY_MS = 24 * 60 * 60 * 1000;

const positive = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

type Target = CarFacts & { askingAzn: number | null; vehicleId: string | null };

@Injectable()
export class PriceEstimateService {
  private readonly logger = new Logger(PriceEstimateService.name);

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
    void this.log(target, estimate).catch((error: unknown) =>
      this.logger.warn(`price estimate log failed: ${error instanceof Error ? error.message : String(error)}`),
    );
    return this.present(estimate);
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
    const rows = await this.prisma.vehicle.findMany({
      where: {
        brand: { equals: target.brand, mode: 'insensitive' },
        model: { equals: target.model, mode: 'insensitive' },
        year: { gte: target.year - YEAR_SPREAD, lte: target.year + YEAR_SPREAD },
        ...(target.vehicleId ? { id: { not: target.vehicleId } } : {}),
        listing: {
          purpose: ListingPurpose.SALE,
          status: { in: [ListingStatus.ACTIVE, ListingStatus.SOLD] },
          updatedAt: { gte: new Date(Date.now() - LOOKBACK_MS) },
        },
      },
      select: {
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
      take: POOL_LIMIT,
    });
    const rates = this.rates();
    const pool: Comparable[] = [];
    for (const row of rows) {
      const priceAzn = toAzn(Number(row.price ?? row.listing.price), row.currency, rates);
      if (priceAzn == null) continue;
      pool.push({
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
    return estimateMarketPrice(target, pool, target.askingAzn, this.minComparables());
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
