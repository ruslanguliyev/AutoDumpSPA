import { ObjectType, Field, registerEnumType } from '@nestjs/graphql';
import { SellerType, UserRole } from '@prisma/client';

registerEnumType(UserRole, {
  name: 'UserRole',
  description: 'User role enum',
});

registerEnumType(SellerType, {
  name: 'SellerType',
  description: 'Seller type enum',
});

@ObjectType()
export class AuthUser {
  @Field()
  id: string;

  /** Null for accounts created by phone only. */
  @Field(() => String, { nullable: true })
  email: string | null;

  /** SMS-confirmed phone in E.164, or null. */
  @Field(() => String, { nullable: true })
  phone?: string | null;

  @Field(() => Date, { nullable: true })
  phoneVerifiedAt?: Date | null;

  @Field()
  fullName: string;

  @Field(() => UserRole)
  role: UserRole;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}

@ObjectType()
export class AuthPayload {
  @Field()
  accessToken: string;

  @Field(() => AuthUser)
  user: AuthUser;
}
