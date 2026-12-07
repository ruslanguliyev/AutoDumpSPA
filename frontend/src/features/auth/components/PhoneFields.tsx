import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { controlClass } from '@/shared/ui/controlClass';
import { FieldError, FieldHint, FieldLabel } from '@/shared/ui/field';
import { formatNational, nationalDigits } from '@/features/auth/utils/phone';

type PhoneFieldProps = {
  /** The 9 national digits (after +994). */
  value: string;
  onChange: (digits: string) => void;
  error?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
};

/** +994 XX XXX XX XX. Accepts pasted numbers in any common spelling. */
export function PhoneField({ value, onChange, error, disabled, autoFocus }: PhoneFieldProps) {
  const { t } = useTranslation('auth');
  const id = useId();
  return (
    <div>
      <FieldLabel htmlFor={id}>{t('phone.label')}</FieldLabel>
      <div className="relative">
        <span
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-muted-foreground"
          aria-hidden="true"
        >
          +994
        </span>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          autoFocus={autoFocus}
          disabled={disabled}
          placeholder="50 123 45 67"
          className={`${controlClass('md', Boolean(error))} pl-14 tracking-wide`}
          value={formatNational(value)}
          onChange={(event) => onChange(nationalDigits(event.target.value))}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : `${id}-hint`}
        />
      </div>
      {error ? (
        <FieldError id={`${id}-error`}>{error}</FieldError>
      ) : (
        <FieldHint id={`${id}-hint`}>{t('phone.hint')}</FieldHint>
      )}
    </div>
  );
}

type CodeFieldProps = {
  value: string;
  onChange: (code: string) => void;
  length?: number;
  error?: string | null;
  disabled?: boolean;
};

/** One-time code box; browsers on phones offer the code from the SMS. */
export function CodeField({ value, onChange, length = 6, error, disabled }: CodeFieldProps) {
  const { t } = useTranslation('auth');
  const id = useId();
  return (
    <div>
      <FieldLabel htmlFor={id}>{t('phone.codeLabel')}</FieldLabel>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        disabled={disabled}
        maxLength={length}
        placeholder={'•'.repeat(length)}
        className={`${controlClass('md', Boolean(error))} text-center text-lg tracking-[0.5em]`}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, length))}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </div>
  );
}
