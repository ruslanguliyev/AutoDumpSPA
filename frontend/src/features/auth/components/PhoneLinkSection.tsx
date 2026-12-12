import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PhoneCall } from 'lucide-react';

import Button from '@/shared/ui/button';
import { CardWrapper } from '@/shared/ui/CardWrapper/CardWrapper';
import { confirmPhoneLink, requestPhoneLinkCode, type PhoneCodeSent } from '@/features/auth/api/auth.storage';
import { useAuthStore } from '@/features/auth/store/useAuthStore';
import { CodeField, PhoneField } from '@/features/auth/components/PhoneFields';
import { useCountdown } from '@/features/auth/hooks/useCountdown';
import { formatAzPhone, toAzE164 } from '@/features/auth/utils/phone';
import { phoneErrorKey } from '@/features/auth/utils/phoneErrors';

/**
 * Dashboard settings: confirm a phone by SMS and attach it to the account, so the user can
 * also sign in by phone and the seller profile can show "number confirmed".
 */
export function PhoneLinkSection({ currentPhone }: { currentPhone: string | null | undefined }) {
  const { t, i18n } = useTranslation('auth');
  const queryClient = useQueryClient();
  const countdown = useCountdown();
  const [editing, setEditing] = useState(!currentPhone);
  const [digits, setDigits] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState<PhoneCodeSent | null>(null);
  const e164 = toAzE164(digits);

  const send = useMutation({
    mutationFn: (phone: string) => requestPhoneLinkCode({ phone, locale: i18n.language }),
    onSuccess: (result) => {
      setSent(result);
      setCode('');
      countdown.start(result.resendInSec);
    },
  });

  const confirm = useMutation({
    mutationFn: () => confirmPhoneLink({ phone: sent?.phone ?? '', code }),
    onSuccess: (result) => {
      const user = useAuthStore.getState().user;
      if (user) useAuthStore.getState().setUser({ ...user, phone: result.phone });
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      setSent(null);
      setDigits('');
      setCode('');
      setEditing(false);
    },
  });

  const errorKey = phoneErrorKey(confirm.error) ?? phoneErrorKey(send.error);
  const busy = send.isPending || confirm.isPending;

  const onSend = (event: FormEvent) => {
    event.preventDefault();
    if (e164 && !busy) send.mutate(e164);
  };
  const onConfirm = (event: FormEvent) => {
    event.preventDefault();
    if (code.length >= 4 && !busy) confirm.mutate();
  };

  return (
    <CardWrapper className="p-6">
      <h2 className="text-lg font-semibold text-foreground">{t('phone.settings.title')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t('phone.settings.subtitle')}</p>

      <div className="mt-5 grid max-w-xl gap-4">
        {currentPhone && !editing ? (
          <div className="flex flex-wrap items-center gap-3">
            <PhoneCall size={18} className="text-success" aria-hidden="true" />
            <span className="text-[15px] font-semibold text-foreground">{formatAzPhone(currentPhone)}</span>
            <span className="text-[13px] text-success">{t('phone.settings.confirmed')}</span>
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              {t('phone.settings.change')}
            </Button>
          </div>
        ) : null}

        {editing && !sent ? (
          <form onSubmit={onSend} className="grid gap-4" noValidate>
            <PhoneField value={digits} onChange={(v) => { setDigits(v); send.reset(); }} disabled={busy} />
            {errorKey ? <p role="alert" className="text-sm text-destructive">{t(errorKey)}</p> : null}
            <div>
              <Button type="submit" disabled={!e164 || busy}>
                {send.isPending ? t('phone.sending') : t('phone.getCode')}
              </Button>
            </div>
          </form>
        ) : null}

        {sent ? (
          <form onSubmit={onConfirm} className="grid gap-4" noValidate>
            <p className="text-[15px] text-foreground">{t('phone.codeSentTo', { phone: formatAzPhone(sent.phone) })}</p>
            {sent.devCode ? (
              <p className="rounded-[var(--radius)] border border-dashed border-border px-3 py-2 text-[13px] text-muted-foreground">
                {t('phone.devCode', { code: sent.devCode })}
              </p>
            ) : null}
            <CodeField value={code} onChange={(v) => { setCode(v); confirm.reset(); }} length={sent.devCode?.length ?? 6} disabled={busy} />
            {errorKey ? <p role="alert" className="text-sm text-destructive">{t(errorKey)}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={code.length < 4 || busy}>
                {confirm.isPending ? t('phone.checking') : t('phone.confirm')}
              </Button>
              <Button
                variant="ghost"
                disabled={busy || countdown.left > 0}
                onClick={() => send.mutate(sent.phone)}
              >
                {countdown.left > 0 ? t('phone.resendIn', { seconds: countdown.left }) : t('phone.resend')}
              </Button>
              <Button variant="ghost" onClick={() => { setSent(null); send.reset(); confirm.reset(); }}>
                {t('phone.changeNumber')}
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </CardWrapper>
  );
}

export default PhoneLinkSection;
