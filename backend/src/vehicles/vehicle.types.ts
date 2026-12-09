import { Field, Float, InputType, Int, ObjectType } from '@nestjs/graphql';
import { ListingPurpose } from '@prisma/client';
import GraphQLJSON from 'graphql-type-json';
import { PromotionTier } from '../promotions/promotion.types';

@ObjectType()
export class VehicleSellerObject {
  @Field()
  id: string;

  @Field()
  name: string;

  @Field()
  type: string;

  @Field()
  hasPublicPage: boolean;

  @Field()
  verified: boolean;

  /** The shown phone is the seller's SMS-confirmed number. */
  @Field()
  phoneVerified: boolean;

  @Field(() => Float)
  rating: number;

  @Field()
  city: string;

  /** Null unless the seller chose to show the phone number publicly. */
  @Field({ nullable: true })
  phone?: string | null;

  @Field({ nullable: true })
  logo: string | null;
}

@ObjectType()
export class RentalTermsObject {
  @Field(() => Float, { nullable: true })
  deposit?: number | null;

  @Field(() => Int)
  minDays: number;

  @Field(() => Int, { nullable: true })
  maxDays?: number | null;

  /** Included kilometres per day; null means unlimited. */
  @Field(() => Int, { nullable: true })
  kmPerDay?: number | null;

  @Field(() => Int, { nullable: true })
  minDriverAge?: number | null;
}

@ObjectType()
export class VehicleObject {
  @Field()
  id: string;

  @Field()
  listingId: string;

  @Field()
  brand: string;

  @Field()
  model: string;

  @Field({ nullable: true })
  generation: string | null;

  @Field({ nullable: true })
  version: string | null;

  @Field(() => Int)
  year: number;

  @Field(() => Int)
  mileage: number;

  /** Full value for the listing owner, last four characters for everyone else. */
  @Field({ nullable: true })
  vin?: string | null;

  @Field()
  fuel: string;

  @Field()
  transmission: string;

  @Field({ nullable: true })
  displacement: string | null;

  @Field({ nullable: true })
  horsepower: string | null;

  @Field(() => Float)
  engineVolume: number;

  @Field(() => Int)
  power: number;

  @Field({ nullable: true })
  drive: string | null;

  @Field()
  condition: string;

  @Field({ nullable: true })
  color: string | null;

  @Field()
  vehicleType: string;

  @Field(() => ListingPurpose)
  purpose: ListingPurpose;

  /** Rental conditions; only set for rental listings. */
  @Field(() => RentalTermsObject, { nullable: true })
  rental?: RentalTermsObject | null;

  /** Body style: sedan, suv, coupe ... (null for older listings). */
  @Field({ nullable: true })
  bodyType?: string | null;

  @Field(() => Float, { nullable: true })
  price: number | null;

  @Field()
  currency: string;

  @Field({ nullable: true })
  location: string | null;

  @Field({ nullable: true })
  description: string | null;

  /**
   * Seller text in az/ru/en: { source, hash, edited, az?, ru?, en? }, each language
   * { [field]: text }. Null until translated, or while the original was edited since.
   */
  @Field(() => GraphQLJSON, { nullable: true })
  translations: unknown;

  @Field(() => [String])
  imageUrls: string[];

  @Field()
  isHot: boolean;

  @Field()
  isCreditAvailable: boolean;

  @Field()
  isBarterAvailable: boolean;

  /** What the seller would take in exchange. Null without barter. */
  @Field(() => String, { nullable: true })
  barterWish: string | null;

  /** none, seller, buyer or either: who adds money in a barter. Null without barter. */
  @Field(() => String, { nullable: true })
  barterSurcharge: string | null;

  /** "Urgent sale" mark is on right now. It does not change the order in catalogues. */
  @Field()
  isUrgent: boolean;

  /** When the urgent mark runs out; null when it is off. */
  @Field(() => Date, { nullable: true })
  urgentUntil: Date | null;

  @Field()
  hasDamage: boolean;

  @Field()
  isRepainted: boolean;

  @Field()
  wasInAccident: boolean;

  @Field(() => Int)
  ownersCount: number;

  @Field(() => Int, { nullable: true })
  seatsCount: number | null;

  @Field({ nullable: true })
  marketRegion: string | null;

  /** BELOW, FAIR or ABOVE against similar cars for sale; null for rentals and with too little data. */
  @Field({ nullable: true })
  marketVerdict: string | null;

  @Field(() => VehicleSellerObject, { nullable: true })
  seller: VehicleSellerObject | null;

  /** VIP or PREMIUM while the listing holds paid placement, otherwise null. */
  @Field(() => PromotionTier, { nullable: true })
  promotionTier: PromotionTier | null;

  /** How many times the detail page was opened. */
  @Field(() => Int)
  viewsCount: number;

  /** Last time the listing was bumped. Catalogue cards show this as "today 00:27". */
  @Field(() => Date)
  bumpedAt: Date;
}

@ObjectType()
export class PaginatedVehicles {
  @Field(() => [VehicleObject])
  items: VehicleObject[];

  @Field(() => Int)
  total: number;
}

@InputType()
export class VehiclesFilterInput {
  /** SALE (default for search) or RENT. */
  @Field(() => ListingPurpose, { nullable: true })
  purpose?: ListingPurpose;

  /** Rental search: only cars free for the whole period (YYYY-MM-DD). */
  @Field({ nullable: true })
  availableFrom?: string;

  @Field({ nullable: true })
  availableTo?: string;

  /** Only vehicles of this seller. */
  @Field({ nullable: true })
  sellerId?: string;

  @Field({ nullable: true })
  brand?: string;

  @Field({ nullable: true })
  model?: string;

  @Field(() => Int, { nullable: true })
  yearFrom?: number;

  @Field(() => Int, { nullable: true })
  yearTo?: number;

  @Field(() => Float, { nullable: true })
  priceFrom?: number;

  @Field(() => Float, { nullable: true })
  priceTo?: number;

  @Field({ nullable: true })
  condition?: string;

  @Field({ nullable: true })
  fuel?: string;

  @Field({ nullable: true })
  transmission?: string;

  @Field({ nullable: true })
  vehicleType?: string;

  @Field({ nullable: true })
  location?: string;

  /** Only cars whose seller is ready to swap. */
  @Field({ nullable: true })
  isBarter?: boolean;

  /** Only cars with a running "urgent sale" mark. */
  @Field({ nullable: true })
  isUrgent?: boolean;
  /** Only cars priced below similar listings. */
  @Field({ nullable: true })
  belowMarket?: boolean;

  @Field(() => Int, { nullable: true })
  limit?: number;

  @Field(() => Int, { nullable: true })
  offset?: number;
}

@InputType()
export class CreateVehicleInput {
  @Field()
  brand: string;

  @Field()
  model: string;

  @Field({ nullable: true })
  generation?: string;

  @Field(() => Int)
  year: number;

  @Field(() => Int)
  mileage: number;

  @Field({ nullable: true })
  vin?: string;

  @Field()
  fuel: string;

  @Field()
  transmission: string;

  @Field({ nullable: true })
  displacement?: string;

  @Field({ nullable: true })
  horsepower?: string;

  @Field(() => Float)
  engineVolume: number;

  @Field(() => Int)
  power: number;

  @Field({ nullable: true })
  version?: string;

  @Field({ nullable: true })
  drive?: string;

  @Field({ nullable: true })
  condition?: string;

  @Field({ nullable: true })
  color?: string;

  @Field({ nullable: true })
  vehicleType?: string;

  @Field({ nullable: true })
  bodyType?: string;

  @Field(() => Float, { nullable: true })
  price?: number;

  @Field({ nullable: true })
  currency?: string;

  @Field({ nullable: true })
  location?: string;

  @Field({ nullable: true })
  description?: string;

  @Field(() => [String], { nullable: true })
  imageUrls?: string[];

  @Field({ nullable: true })
  isHot?: boolean;

  @Field({ nullable: true })
  isCreditAvailable?: boolean;

  @Field({ nullable: true })
  isBarterAvailable?: boolean;

  @Field({ nullable: true })
  barterWish?: string;

  @Field({ nullable: true })
  barterSurcharge?: string;

  /** Tick to start the 14-day "urgent sale" mark, untick to remove it. */
  @Field({ nullable: true })
  isUrgent?: boolean;

  @Field({ nullable: true })
  hasDamage?: boolean;

  @Field({ nullable: true })
  isRepainted?: boolean;

  @Field({ nullable: true })
  wasInAccident?: boolean;

  @Field(() => Int, { nullable: true })
  ownersCount?: number;

  @Field(() => Int, { nullable: true })
  seatsCount?: number;

  @Field({ nullable: true })
  marketRegion?: string;
}

@InputType()
export class UpdateVehicleInput {
  @Field({ nullable: true })
  brand?: string;

  @Field({ nullable: true })
  model?: string;

  @Field({ nullable: true })
  generation?: string;

  @Field(() => Int, { nullable: true })
  year?: number;

  @Field(() => Int, { nullable: true })
  mileage?: number;

  @Field({ nullable: true })
  vin?: string;

  @Field({ nullable: true })
  fuel?: string;

  @Field({ nullable: true })
  transmission?: string;

  @Field({ nullable: true })
  displacement?: string;

  @Field({ nullable: true })
  horsepower?: string;

  @Field(() => Float, { nullable: true })
  engineVolume?: number;

  @Field(() => Int, { nullable: true })
  power?: number;

  @Field({ nullable: true })
  version?: string;

  @Field({ nullable: true })
  drive?: string;

  @Field({ nullable: true })
  condition?: string;

  @Field({ nullable: true })
  color?: string;

  @Field({ nullable: true })
  vehicleType?: string;

  @Field({ nullable: true })
  bodyType?: string;

  @Field(() => Float, { nullable: true })
  price?: number;

  @Field({ nullable: true })
  currency?: string;

  @Field({ nullable: true })
  location?: string;

  @Field({ nullable: true })
  description?: string;

  @Field(() => [String], { nullable: true })
  imageUrls?: string[];

  @Field({ nullable: true })
  isHot?: boolean;

  @Field({ nullable: true })
  isCreditAvailable?: boolean;

  @Field({ nullable: true })
  isBarterAvailable?: boolean;

  @Field({ nullable: true })
  barterWish?: string;

  @Field({ nullable: true })
  barterSurcharge?: string;

  /** Tick to start the 14-day "urgent sale" mark, untick to remove it. */
  @Field({ nullable: true })
  isUrgent?: boolean;

  @Field({ nullable: true })
  hasDamage?: boolean;

  @Field({ nullable: true })
  isRepainted?: boolean;

  @Field({ nullable: true })
  wasInAccident?: boolean;

  @Field(() => Int, { nullable: true })
  ownersCount?: number;

  @Field(() => Int, { nullable: true })
  seatsCount?: number;

  @Field({ nullable: true })
  marketRegion?: string;
}
