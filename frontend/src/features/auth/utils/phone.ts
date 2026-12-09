/**
 * Azerbaijani mobile numbers: +994 XX XXX XX XX, operators 10, 50, 51, 55, 60, 70, 77, 99.
 * Mirrors backend/src/phone-auth/phone.ts; the server has the final say.
 */
export const AZ_MOBILE_PREFIXES = ['10', '50', '51', '55', '60', '70', '77', '99'];

/** The 9 national digits the user typed (after +994), at most 9. */
export const nationalDigits = (raw: string): string => {
  let digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('00994')) digits = digits.slice(5);
  else if (digits.startsWith('994')) digits = digits.slice(3);
  else if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 9);
};

/** "501234567" -> "50 123 45 67" (partial input is grouped as far as it goes). */
export const formatNational = (digits: string): string => {
  const d = digits.slice(0, 9);
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return parts.join(' ');
};

/** E.164 (+994501234567) or null when it is not a complete Azerbaijani mobile number. */
export const toAzE164 = (raw: string): string | null => {
  const d = nationalDigits(raw);
  if (d.length !== 9 || !AZ_MOBILE_PREFIXES.includes(d.slice(0, 2))) return null;
  return `+994${d}`;
};

/** +994501234567 -> +994 50 123 45 67 */
export const formatAzPhone = (e164: string): string => `+994 ${formatNational(nationalDigits(e164))}`;
