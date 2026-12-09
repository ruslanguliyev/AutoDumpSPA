import { GraphQLRequestError } from '@/lib/graphql';

const KNOWN = new Set([
  'PHONE_INVALID',
  'SMS_COOLDOWN',
  'SMS_RATE_LIMITED',
  'SMS_PAUSED',
  'SMS_UNAVAILABLE',
  'CODE_INVALID',
  'CODE_EXPIRED',
  'CODE_ATTEMPTS',
  'NAME_REQUIRED',
  'PHONE_TAKEN',
]);

/** The server's phone-login error code, or null for anything else. */
export const phoneErrorCode = (error: unknown): string | null => {
  if (!(error instanceof Error)) return null;
  const code = error instanceof GraphQLRequestError && error.code ? error.code : error.message;
  return KNOWN.has(code) ? code : null;
};

/** i18n key in the `auth` namespace for a phone-login error. */
export const phoneErrorKey = (error: unknown): string | null => {
  if (!error) return null;
  const code = phoneErrorCode(error);
  return code ? `phone.errors.${code}` : 'errors.generic';
};
