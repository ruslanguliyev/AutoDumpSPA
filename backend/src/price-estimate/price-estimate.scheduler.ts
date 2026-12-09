import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { PriceEstimateService } from './price-estimate.service';

const EVERY_MS = 60 * 60 * 1000;
const FIRST_RUN_MS = 30 * 1000;

/**
 * Keeps the stored "below / at / above market" verdicts fresh: new listings and price changes
 * move the market for other cars too. Hourly is plenty for a catalogue filter.
 * Single-process timer, like the promotions clock.
 */
@Injectable()
export class PriceEstimateScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PriceEstimateScheduler.name);
  private timers: NodeJS.Timeout[] = [];
  private running = false;

  constructor(private readonly prices: PriceEstimateService) {}

  onModuleInit(): void {
    // Tests call refreshVerdicts() themselves.
    if (process.env.NODE_ENV === 'test' || process.env.PRICE_ESTIMATE_SCHEDULER === 'off') return;
    const first = setTimeout(() => void this.tick(), FIRST_RUN_MS);
    const every = setInterval(() => void this.tick(), EVERY_MS);
    first.unref();
    every.unref();
    this.timers = [first, every];
  }

  onModuleDestroy(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers = [];
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const changed = await this.prices.refreshVerdicts();
      if (changed) this.logger.log(`Market verdicts updated: ${changed}`);
    } catch (error) {
      this.logger.error('Market verdict refresh failed', error as Error);
    } finally {
      this.running = false;
    }
  }
}
