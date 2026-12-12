import { UseGuards } from '@nestjs/common';
import { Args, Context, Mutation, Resolver } from '@nestjs/graphql';
import type { Request } from 'express';

import { AuthPayload, AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../common/guards/gql-auth.guard';
import { clientIp } from '../common/views/client-ip';
import { PhoneAuthService } from './phone-auth.service';
import { PhoneCodeSentObject } from './phone-auth.types';

type GqlCtx = { req?: Request };

@Resolver()
export class PhoneAuthResolver {
  constructor(private readonly phoneAuth: PhoneAuthService) {}

  /** Step 1 of phone login / sign-up: sends a code by SMS. */
  @Mutation(() => PhoneCodeSentObject)
  requestPhoneCode(
    @Args('phone') phone: string,
    @Args('locale', { nullable: true }) locale: string | null,
    @Context() ctx: GqlCtx,
  ) {
    return this.phoneAuth.requestLoginCode(phone, clientIp(ctx?.req), locale ?? undefined);
  }

  /**
   * Step 2: checks the code and signs in. A number seen for the first time creates an
   * account and needs `fullName` (NAME_REQUIRED otherwise; the code stays valid).
   */
  @Mutation(() => AuthPayload)
  loginWithPhone(
    @Args('phone') phone: string,
    @Args('code') code: string,
    @Args('fullName', { nullable: true }) fullName: string | null,
  ) {
    return this.phoneAuth.loginWithCode(phone, code, fullName);
  }

  /** Signed in with email: sends a code to attach a phone to this account. */
  @UseGuards(GqlAuthGuard)
  @Mutation(() => PhoneCodeSentObject)
  requestPhoneLinkCode(
    @CurrentUser() user: AuthUser,
    @Args('phone') phone: string,
    @Args('locale', { nullable: true }) locale: string | null,
    @Context() ctx: GqlCtx,
  ) {
    return this.phoneAuth.requestLinkCode(user.id, phone, clientIp(ctx?.req), locale ?? undefined);
  }

  @UseGuards(GqlAuthGuard)
  @Mutation(() => AuthUser)
  confirmPhoneLink(
    @CurrentUser() user: AuthUser,
    @Args('phone') phone: string,
    @Args('code') code: string,
  ) {
    return this.phoneAuth.confirmLink(user.id, phone, code);
  }
}
