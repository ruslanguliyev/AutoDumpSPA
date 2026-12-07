function num(name: string, fallback: number, min = 0): number {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw >= min ? Math.floor(raw) : fallback;
}

export interface PhoneAuthConfig {
  codeLength: number;
  codeTtlMs: number;
  maxAttempts: number;
  resendCooldownMs: number;
  perPhoneHour: number;
  perPhoneDay: number;
  perIpHour: number;
  perIpDay: number;
  /** Site-wide SMS per Baku day; once reached, sending pauses until midnight in Baku. */
  dailyLimit: number;
}

export function loadPhoneAuthConfig(): PhoneAuthConfig {
  return {
    codeLength: Math.min(6, Math.max(4, num('SMS_CODE_LENGTH', 6))),
    codeTtlMs: num('SMS_CODE_TTL_SEC', 300, 60) * 1000,
    maxAttempts: num('SMS_MAX_ATTEMPTS', 5, 1),
    resendCooldownMs: num('SMS_RESEND_COOLDOWN_SEC', 60) * 1000,
    perPhoneHour: num('SMS_LIMIT_PHONE_HOUR', 3, 1),
    perPhoneDay: num('SMS_LIMIT_PHONE_DAY', 10, 1),
    perIpHour: num('SMS_LIMIT_IP_HOUR', 10, 1),
    perIpDay: num('SMS_LIMIT_IP_DAY', 30, 1),
    dailyLimit: num('SMS_DAILY_LIMIT', 300, 0),
  };
}
