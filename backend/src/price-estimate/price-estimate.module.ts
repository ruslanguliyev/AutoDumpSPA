import { Module } from '@nestjs/common';

import { AiModule } from '../ai/ai.module';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PriceEstimateResolver } from './price-estimate.resolver';
import { PriceEstimateScheduler } from './price-estimate.scheduler';
import { PriceEstimateService } from './price-estimate.service';

@Module({
  imports: [PrismaModule, AuthModule, AiModule],
  providers: [PriceEstimateService, PriceEstimateResolver, PriceEstimateScheduler],
  exports: [PriceEstimateService],
})
export class PriceEstimateModule {}
