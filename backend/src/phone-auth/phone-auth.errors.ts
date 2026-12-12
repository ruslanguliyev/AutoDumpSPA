import { GraphQLError } from 'graphql';

export type PhoneAuthErrorCode =
  /** Not an Azerbaijani mobile number (+994 10/50/51/55/60/70/77/99). */
  | 'PHONE_INVALID'
  /** A code was sent moments ago; `retryInSec` says when another may be requested. */
  | 'SMS_COOLDOWN'
  /** Too many codes for this number or this visitor in the last hour / day. */
  | 'SMS_RATE_LIMITED'
  /** The site-wide daily SMS cap is reached; sending resumes at midnight Baku time. */
  | 'SMS_PAUSED'
  /** The gateway is not configured or failed to send. */
  | 'SMS_UNAVAILABLE'
  | 'CODE_INVALID'
  /** No live code for this number: it expired, was used, or was never requested. */
  | 'CODE_EXPIRED'
  /** Too many wrong entries; a new code is needed. */
  | 'CODE_ATTEMPTS'
  /** New account: the code is right, now send the name too. The code stays valid. */
  | 'NAME_REQUIRED'
  /** The number already belongs to another account. */
  | 'PHONE_TAKEN';

export function phoneAuthError(
  code: PhoneAuthErrorCode,
  extra: Record<string, unknown> = {},
): GraphQLError {
  return new GraphQLError(code, { extensions: { code, ...extra } });
}
