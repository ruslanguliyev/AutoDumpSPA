import { Logger } from '@nestjs/common';
import { maskPhone } from '../phone';
import { plivoFromEnv } from './plivo-sms-sender';

/** Injection token for the SMS gateway. */
export const SMS_SENDER = Symbol('SMS_SENDER');

/**
 * One SMS gateway. A real provider (local aggregator, Twilio, Vonage…) implements this and
 * is picked by SMS_PROVIDER; nothing else in the app knows which one is used.
 */
export interface SmsSender {
  /** Name shown in logs and health output. */
  readonly name: string;
  /** False for a sender that does not deliver anything (dev / tests). */
  readonly delivers: boolean;
  send(phoneE164: string, text: string): Promise<void>;
}

/**
 * Development sender: delivers nothing, writes the message to the server log and lets the
 * API return the code to the browser (see PhoneAuthService). Refused in production.
 */
export class MockSmsSender implements SmsSender {
  readonly name = 'mock';
  readonly delivers = false;
  private readonly logger = new Logger('MockSms');
  /** Last message per phone, for tests. */
  readonly outbox = new Map<string, string>();

  async send(phoneE164: string, text: string): Promise<void> {
    this.outbox.set(phoneE164, text);
    if (process.env.NODE_ENV !== 'test') {
      this.logger.log(`SMS to ${maskPhone(phoneE164)}: ${text}`);
    }
  }
}

/** Builds the sender named by SMS_PROVIDER (default: mock). */
export function createSmsSender(provider = process.env.SMS_PROVIDER ?? 'mock'): SmsSender {
  switch (provider.trim().toLowerCase()) {
    case '':
    case 'mock':
      return new MockSmsSender();
    case 'plivo':
      return plivoFromEnv();
    default:
      throw new Error(`Unknown SMS_PROVIDER "${provider}". Use "mock" or "plivo".`);
  }
}
