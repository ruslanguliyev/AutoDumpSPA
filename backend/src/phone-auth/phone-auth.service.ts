import { Inject, Injectable, Logger } from '@nestjs/common';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { PhoneOtp, User, UserRole } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { AuthResult, AuthService } from '../auth/auth.service';
import { normalizeFullName } from '../auth/credentials';
import { bakuDay } from '../ai/ai-budget.service';
import { maskPhone, normalizeAzPhone } from './phone';
import { phoneAuthError } from './phone-auth.errors';
import { loadPhoneAuthConfig, PhoneAuthConfig } from './phone-auth.config';
import { SMS_SENDER, SmsSender } from './sms/sms-sender';

export type OtpPurpose = 'LOGIN' | 'LINK';
export type SmsLocale = 'az' | 'ru' | 'en';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const SMS_TEXT: Record<SmsLocale, (code: string, minutes: number) => string> = {
  az: (code, m) => `azavto.az təsdiq kodu: ${code}. Kod ${m} dəqiqə etibarlıdır. Kodu heç kimə deməyin.`,
  ru: (code, m) => `Код подтверждения azavto.az: ${code}. Действует ${m} мин. Никому не сообщайте код.`,
  en: (code, m) => `azavto.az verification code: ${code}. Valid for ${m} min. Do not share it.`,
};

export interface PhoneCodeSent {
  phone: string;
  expiresInSec: number;
  resendInSec: number;
  /** Only with the mock gateway outside production: the code itself, so dev and QA can log in. */
  devCode: string | null;
}

/** True when the seller's shown phone is the owner's SMS-confirmed number. */
export function isSellerPhoneVerified(
  sellerPhone: string | null | undefined,
  user: Pick<User, 'phone' | 'phoneVerifiedAt'> | null | undefined,
): boolean {
  if (!user?.phone || !user.phoneVerifiedAt) return false;
  return normalizeAzPhone(sellerPhone) === user.phone;
}

@Injectable()
export class PhoneAuthService {
  private readonly logger = new Logger(PhoneAuthService.name);
  private readonly config: PhoneAuthConfig = loadPhoneAuthConfig();

  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    @Inject(SMS_SENDER) private readonly sms: SmsSender,
  ) {}

  /** Sends a code for signing in / signing up. */
  requestLoginCode(rawPhone: string, ip: string, locale?: string): Promise<PhoneCodeSent> {
    return this.sendCode(rawPhone, 'LOGIN', ip, null, locale);
  }

  /** Sends a code to attach this number to the signed-in account. */
  async requestLinkCode(userId: string, rawPhone: string, ip: string, locale?: string): Promise<PhoneCodeSent> {
    const phone = this.parsePhone(rawPhone);
    await this.assertPhoneFree(phone, userId);
    return this.sendCode(phone, 'LINK', ip, userId, locale);
  }

  /**
   * Checks the code and signs in. An unknown number creates a new account, which needs a
   * name: without one the call fails with NAME_REQUIRED and the code stays usable.
   */
  async loginWithCode(rawPhone: string, code: string, rawFullName?: string | null): Promise<AuthResult> {
    const phone = this.parsePhone(rawPhone);
    const otp = await this.checkCode(phone, 'LOGIN', null, code);

    let user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user && !(rawFullName ?? '').trim()) {
      throw phoneAuthError('NAME_REQUIRED');
    }
    const fullName = user ? null : normalizeFullName(rawFullName);

    await this.consume(otp);
    if (!user) {
      user = await this.prisma.user.create({
        data: { phone, phoneVerifiedAt: new Date(), fullName, role: UserRole.USER },
      });
    }
    return this.authService.issueAuthResult(user);
  }

  /** Checks the code and attaches the number to the account (one account per number). */
  async confirmLink(userId: string, rawPhone: string, code: string) {
    const phone = this.parsePhone(rawPhone);
    const otp = await this.checkCode(phone, 'LINK', userId, code);
    await this.assertPhoneFree(phone, userId);
    await this.consume(otp);

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { phone, phoneVerifiedAt: new Date() },
    });
    await this.syncSellerBadge(user);
    const { passwordHash: _, ...safe } = user;
    return safe;
  }

  /** Recomputes the "number confirmed" badge on the user's seller profile. */
  async syncSellerBadge(user: Pick<User, 'id' | 'phone' | 'phoneVerifiedAt'>): Promise<void> {
    const seller = await this.prisma.seller.findUnique({ where: { userId: user.id } });
    if (!seller) return;
    const verified = isSellerPhoneVerified(seller.phone, user);
    if (seller.phoneVerified !== verified) {
      await this.prisma.seller.update({ where: { id: seller.id }, data: { phoneVerified: verified } });
    }
  }

  // ---------------------------------------------------------------------------

  private parsePhone(raw: string): string {
    const phone = normalizeAzPhone(raw);
    if (!phone) throw phoneAuthError('PHONE_INVALID');
    return phone;
  }

  private async assertPhoneFree(phone: string, userId: string): Promise<void> {
    const owner = await this.prisma.user.findUnique({ where: { phone }, select: { id: true } });
    if (owner && owner.id !== userId) throw phoneAuthError('PHONE_TAKEN');
  }

  private hash(phone: string, code: string): string {
    const secret = process.env.JWT_SECRET ?? '';
    return createHmac('sha256', secret).update(`${phone}:${code}`).digest('hex');
  }

  private async sendCode(
    rawPhone: string,
    purpose: OtpPurpose,
    ip: string,
    userId: string | null,
    locale?: string,
  ): Promise<PhoneCodeSent> {
    const phone = this.parsePhone(rawPhone);
    const cfg = this.config;
    const now = Date.now();

    if (!this.sms.delivers && process.env.NODE_ENV === 'production') {
      this.logger.error('SMS_PROVIDER is "mock" in production: phone login is switched off.');
      throw phoneAuthError('SMS_UNAVAILABLE');
    }

    const last = await this.prisma.phoneOtp.findFirst({
      where: { phone },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    if (last && now - last.createdAt.getTime() < cfg.resendCooldownMs) {
      const retryInSec = Math.ceil((cfg.resendCooldownMs - (now - last.createdAt.getTime())) / 1000);
      throw phoneAuthError('SMS_COOLDOWN', { retryInSec });
    }

    const since = (ms: number) => new Date(now - ms);
    const [phoneHour, phoneDay, ipHour, ipDay] = await Promise.all([
      this.prisma.phoneOtp.count({ where: { phone, createdAt: { gte: since(HOUR_MS) } } }),
      this.prisma.phoneOtp.count({ where: { phone, createdAt: { gte: since(DAY_MS) } } }),
      this.prisma.phoneOtp.count({ where: { ip, createdAt: { gte: since(HOUR_MS) } } }),
      this.prisma.phoneOtp.count({ where: { ip, createdAt: { gte: since(DAY_MS) } } }),
    ]);
    if (
      phoneHour >= cfg.perPhoneHour ||
      phoneDay >= cfg.perPhoneDay ||
      ipHour >= cfg.perIpHour ||
      ipDay >= cfg.perIpDay
    ) {
      throw phoneAuthError('SMS_RATE_LIMITED');
    }

    if (!(await this.takeDailySlot(now))) {
      this.logger.warn(`Daily SMS cap (${cfg.dailyLimit}) reached; sending paused until midnight Baku.`);
      throw phoneAuthError('SMS_PAUSED');
    }

    const code = String(randomInt(0, 10 ** cfg.codeLength)).padStart(cfg.codeLength, '0');

    // Only the newest code for a number and purpose is valid.
    await this.prisma.phoneOtp.updateMany({
      where: { phone, purpose, consumedAt: null },
      data: { consumedAt: new Date(now) },
    });
    const otp = await this.prisma.phoneOtp.create({
      data: {
        phone,
        purpose,
        userId,
        ip,
        codeHash: this.hash(phone, code),
        expiresAt: new Date(now + cfg.codeTtlMs),
      },
    });

    const lang: SmsLocale = locale === 'ru' || locale === 'en' ? locale : 'az';
    try {
      await this.sms.send(phone, SMS_TEXT[lang](code, Math.round(cfg.codeTtlMs / 60000)));
    } catch (error) {
      this.logger.error(`SMS to ${maskPhone(phone)} failed via ${this.sms.name}: ${String(error)}`);
      await this.prisma.phoneOtp.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
      throw phoneAuthError('SMS_UNAVAILABLE');
    }

    return {
      phone,
      expiresInSec: Math.round(cfg.codeTtlMs / 1000),
      resendInSec: Math.round(cfg.resendCooldownMs / 1000),
      devCode: this.sms.delivers ? null : code,
    };
  }

  /** Atomically counts one SMS against today's site-wide cap; false when the cap is reached. */
  private async takeDailySlot(now: number): Promise<boolean> {
    const limit = this.config.dailyLimit;
    if (limit <= 0) return false;
    const rows = await this.prisma.$queryRaw<Array<{ sent: number }>>`
      INSERT INTO "SmsUsageDay" ("day", "sent", "updatedAt")
      VALUES (${bakuDay(now)}, 1, NOW())
      ON CONFLICT ("day") DO UPDATE
        SET "sent" = "SmsUsageDay"."sent" + 1, "updatedAt" = NOW()
        WHERE "SmsUsageDay"."sent" < ${limit}
      RETURNING "sent"`;
    return rows.length > 0;
  }

  /** Finds the live code and checks it; wrong guesses count against the code. */
  private async checkCode(
    phone: string,
    purpose: OtpPurpose,
    userId: string | null,
    rawCode: string,
  ): Promise<PhoneOtp> {
    const otp = await this.prisma.phoneOtp.findFirst({
      where: {
        phone,
        purpose,
        consumedAt: null,
        expiresAt: { gt: new Date() },
        ...(userId ? { userId } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp) throw phoneAuthError('CODE_EXPIRED');
    if (otp.attempts >= this.config.maxAttempts) throw phoneAuthError('CODE_ATTEMPTS');

    const code = (rawCode ?? '').replace(/\s/g, '');
    const expected = Buffer.from(otp.codeHash, 'hex');
    const actual = Buffer.from(this.hash(phone, code), 'hex');
    if (/^\d{4,6}$/.test(code) && timingSafeEqual(expected, actual)) return otp;

    const bumped = await this.prisma.phoneOtp.update({
      where: { id: otp.id },
      data: { attempts: { increment: 1 } },
    });
    const left = this.config.maxAttempts - bumped.attempts;
    if (left <= 0) throw phoneAuthError('CODE_ATTEMPTS');
    throw phoneAuthError('CODE_INVALID', { attemptsLeft: left });
  }

  /** Marks the code used; a second concurrent use of the same code fails. */
  private async consume(otp: PhoneOtp): Promise<void> {
    const { count } = await this.prisma.phoneOtp.updateMany({
      where: { id: otp.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (count !== 1) throw phoneAuthError('CODE_EXPIRED');
  }
}
