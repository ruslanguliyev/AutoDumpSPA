import { Field, InputType, ObjectType } from '@nestjs/graphql';
import { UserRole } from '@prisma/client';

@ObjectType()
export class UserObject {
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

@InputType()
export class UpdateProfileInput {
  @Field({ nullable: true })
  fullName?: string;
}

@InputType()
export class ChangePasswordInput {
  @Field()
  currentPassword: string;

  @Field()
  newPassword: string;
}
