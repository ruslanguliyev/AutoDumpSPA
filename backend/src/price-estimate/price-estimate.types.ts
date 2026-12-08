import { Field, Float, InputType, Int, ObjectType, registerEnumType } from '@nestjs/graphql';

import { AiLanguage } from '../ai/ai.types';

export enum PriceEstimateStatus {
  OK = 'OK',
  NOT_ENOUGH_DATA = 'NOT_ENOUGH_DATA',
}

export enum PriceVerdict {
  BELOW = 'BELOW',
  FAIR = 'FAIR',
  ABOVE = 'ABOVE',
}

registerEnumType(PriceEstimateStatus, { name: 'PriceEstimateStatus' });
registerEnumType(PriceVerdict, { name: 'PriceVerdict' });

/** A car that is not listed yet (the add-listing wizard). */
@InputType()
export class PriceEstimateInput {
  @Field()
  brand: string;

  @Field()
  model: string;

  @Field(() => Int)
  year: number;

  @Field(() => Int, { nullable: true })
  mileage?: number | null;

  @Field({ nullable: true })
  fuel?: string | null;

  @Field({ nullable: true })
  transmission?: string | null;

  @Field(() => Float, { nullable: true })
  engineVolume?: number | null;

  /** The seller's asking price, to say whether it is below, within or above the market. */
  @Field(() => Float, { nullable: true })
  price?: number | null;

  @Field({ nullable: true, defaultValue: 'AZN' })
  currency?: string | null;
}

@InputType()
export class ExplainPriceInput {
  /** A listed car; its own facts and price are used. */
  @Field({ nullable: true })
  vehicleId?: string | null;

  /** A car in the wizard, when there is no vehicleId. */
  @Field(() => PriceEstimateInput, { nullable: true })
  car?: PriceEstimateInput | null;

  @Field(() => AiLanguage)
  language: AiLanguage;
}

/** Market price from similar cars in our catalogue, in AZN. */
@ObjectType()
export class PriceEstimate {
  @Field(() => PriceEstimateStatus)
  status: PriceEstimateStatus;

  /** How many similar listings the estimate is based on. */
  @Field(() => Int)
  sampleSize: number;

  @Field()
  currency: string;

  @Field(() => Int, { nullable: true })
  median: number | null;

  /** The middle half of similar prices (25th to 75th percentile). */
  @Field(() => Int, { nullable: true })
  low: number | null;

  @Field(() => Int, { nullable: true })
  high: number | null;

  /** Only when an asking price is known. */
  @Field(() => PriceVerdict, { nullable: true })
  verdict: PriceVerdict | null;
}
