/**
 * Azerbaijani mobile numbers only: +994 followed by a 2-digit operator code and 7 digits.
 * Stored and compared in E.164 (+994501234567).
 */
export const AZ_MOBILE_PREFIXES = ['10', '50', '51', '55', '60', '70', '77', '99'] as const;

/**
 * Accepts the usual ways people type a number (spaces, dashes, brackets, a leading 0,
 * 994 without the plus, or the bare 9 digits) and returns E.164, or null when the input
 * is not an Azerbaijani mobile number.
 */
export function normalizeAzPhone(raw: string | null | undefined): string | null {
  const input = (raw ?? '').trim();
  if (!input || input.length > 32) return null;
  if (/[^\d\s\-()+.]/.test(input)) return null;
  let digits = input.replace(/\D/g, '');
  if (input.startsWith('+') && !digits.startsWith('994')) return null;
  if (digits.startsWith('00994')) digits = digits.slice(2);
  if (digits.startsWith('994')) digits = digits.slice(3);
  else if (digits.length === 10 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length !== 9) return null;
  if (!(AZ_MOBILE_PREFIXES as readonly string[]).includes(digits.slice(0, 2))) return null;
  return `+994${digits}`;
}

/** +994501234567 -> +994 50 *** ** 67, for logs. */
export function maskPhone(e164: string): string {
  if (!/^\+994\d{9}$/.test(e164)) return '***';
  return `+994 ${e164.slice(4, 6)} *** ** ${e164.slice(11)}`;
}
