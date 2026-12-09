import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class PhoneCodeSentObject {
  /** The number the code went to, in E.164. */
  @Field()
  phone: string;

  @Field(() => Int)
  expiresInSec: number;

  /** Seconds until another code may be requested for this number. */
  @Field(() => Int)
  resendInSec: number;

  /** Development only (mock gateway, not production): the code, so you can log in without SMS. */
  @Field(() => String, { nullable: true })
  devCode: string | null;
}
