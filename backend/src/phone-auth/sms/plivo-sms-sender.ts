import { maskPhone } from '../phone';
import type { SmsSender } from './sms-sender';

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export interface PlivoConfig {
  authId: string;
  authToken: string;
  /** Alphanumeric sender shown on the phone, e.g. "azavto" (max 11 chars). */
  senderId: string;
  baseUrl?: string;
  timeoutMs?: number;
}

/**
 * Plivo (https://www.plivo.com/docs/messaging/api/message/send-a-message):
 * POST /v1/Account/{auth_id}/Message/ with Basic auth; 202 = queued.
 * Only Azerbaijani numbers reach this point (PhoneAuthService validates +994).
 */
export class PlivoSmsSender implements SmsSender {
  readonly name = 'plivo';
  readonly delivers = true;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(
    private readonly config: PlivoConfig,
    private readonly fetchImpl: FetchLike = (url, init) => fetch(url, init),
  ) {
    if (!config.authId || !config.authToken) {
      throw new Error('SMS_PROVIDER=plivo needs PLIVO_AUTH_ID and PLIVO_AUTH_TOKEN.');
    }
    if (!/^[A-Za-z0-9 ]{1,11}$/.test(config.senderId) || !/[A-Za-z]/.test(config.senderId)) {
      throw new Error('SMS_SENDER_ID must be 1–11 Latin letters/digits with at least one letter.');
    }
    this.baseUrl = (config.baseUrl ?? 'https://api.plivo.com').replace(/\/+$/, '');
    this.timeoutMs = config.timeoutMs ?? 10_000;
  }

  async send(phoneE164: string, text: string): Promise<void> {
    if (!phoneE164.startsWith('+994')) {
      throw new Error(`Refusing to send outside Azerbaijan (${maskPhone(phoneE164)}).`);
    }
    const auth = Buffer.from(`${this.config.authId}:${this.config.authToken}`).toString('base64');
    const url = `${this.baseUrl}/v1/Account/${encodeURIComponent(this.config.authId)}/Message/`;
    const res = await this.fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ src: this.config.senderId, dst: phoneE164.slice(1), text }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (res.status !== 202 && res.status !== 200) {
      // The body holds Plivo's reason; it never contains the code we sent.
      const reason = (await res.text().catch(() => '')).slice(0, 200);
      throw new Error(`Plivo answered ${res.status}: ${reason}`);
    }
  }
}

export function plivoFromEnv(env: NodeJS.ProcessEnv = process.env): PlivoSmsSender {
  return new PlivoSmsSender({
    authId: env.PLIVO_AUTH_ID ?? '',
    authToken: env.PLIVO_AUTH_TOKEN ?? '',
    senderId: env.SMS_SENDER_ID ?? 'azavto',
    baseUrl: env.PLIVO_BASE_URL,
  });
}
