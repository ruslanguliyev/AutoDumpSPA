import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PhoneAuthResolver } from './phone-auth.resolver';
import { PhoneAuthService } from './phone-auth.service';
import { createSmsSender, SMS_SENDER } from './sms/sms-sender';

@Module({
  imports: [PrismaModule, AuthModule],
  providers: [
    PhoneAuthService,
    PhoneAuthResolver,
    { provide: SMS_SENDER, useFactory: () => createSmsSender() },
  ],
  exports: [PhoneAuthService, SMS_SENDER],
})
export class PhoneAuthModule {}
