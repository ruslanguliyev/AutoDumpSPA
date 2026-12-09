import { UseGuards } from '@nestjs/common';
import { Args, Context, Mutation, Query, Resolver } from '@nestjs/graphql';

import { OptionalGqlAuthGuard } from '../common/guards/optional-gql-auth.guard';
import { ExplainPriceInput, PriceEstimate, PriceEstimateInput } from './price-estimate.types';
import { PriceEstimateService } from './price-estimate.service';

type Ctx = { req: { ip?: string; user?: { id: string } } };

@Resolver()
export class PriceEstimateResolver {
  constructor(private readonly prices: PriceEstimateService) {}

  /** Market price for a car in the add-listing wizard. */
  @Query(() => PriceEstimate)
  priceEstimate(@Args('input') input: PriceEstimateInput): Promise<PriceEstimate> {
    return this.prices.estimateDraft(input);
  }

  /** Market price for a listed car for sale; null for rentals. Public, like the listing itself. */
  @Query(() => PriceEstimate, { nullable: true })
  vehiclePriceEstimate(@Args('vehicleId') vehicleId: string): Promise<PriceEstimate | null> {
    return this.prices.estimateVehicle(vehicleId);
  }

  /** A short AI explanation of the estimate; signed-in users pay from their own allowance. */
  @Mutation(() => String)
  @UseGuards(OptionalGqlAuthGuard)
  explainPriceEstimate(@Args('input') input: ExplainPriceInput, @Context() context: Ctx): Promise<string> {
    const caller = context.req?.user?.id ? `user:${context.req.user.id}` : context.req?.ip || 'unknown';
    return this.prices.explain(caller, input, input.language);
  }
}
