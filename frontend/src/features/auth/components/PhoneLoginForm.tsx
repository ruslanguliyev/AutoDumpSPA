import { useMemo, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';

import Button from '@/shared/ui/button';
import { Input } from '@/shared/ui/Input';
import { loginWithPhone, requestPhoneCode, type PhoneCodeSent } from '@/features/auth/api/auth.storage';
import { useCurrentUser } from '@/features/auth/api/useCurrentUser';
import { useAuthStore } from '@/features/auth/store/useAuthStore';
import { CodeField, PhoneField } from '@/features/auth/components/PhoneFields';
import { useCountdown } from '@/features/auth/hooks/useCountdown';
import { formatAzPhone, toAzE164 } from '@/features/auth/utils/phone';
import { phoneErrorCode, phoneErrorKey } from '@/features/auth/utils/phoneErrors';

type Step = 'phone' | 'code' | 'name';

/**
 * Sign in or sign up with an Azerbaijani mobile number:
 * number -> SMS code -> (first time only) name.
 */
const PhoneLoginForm = () => {
  const { t, i18n } = useTranslation('auth');
  const navigate = useNavigate();
  const location = useLocation();
  const setUser = useAuthStore((s) => s.setUser);
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const currentUserQuery = useCurrentUser({ enabled: false });
  const countdown = useCountdown();

  const [step, setStep] = useState<Step>('phone');
  const [digits, setDigits] = useState('');
  const [code, setCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [sent, setSent] = useState<PhoneCodeSent | null>(null);
  const [phoneTouched, setPhoneTouched] = useState(false);

  const e164 = toAzE164(digits);

  const redirectTo = useMemo(() => {
    const from = location.state?.from;
    return from?.pathname ? `${from.pathname}${from.search ?? ''}` : '/';
  }, [location.state]);

  const send = useMutation({
    mutationFn: (phone: string) => requestPhoneCode({ phone, locale: i18n.language }),
    onSuccess: (result) => {
      setSent(result);
      setCode('');
      setStep((s) => (s === 'name' ? 'name' : 'code'));
      countdown.start(result.resendInSec);
    },
  });

  const verify = useMutation({
    mutationFn: (vars: { withName: boolean }) =>
      loginWithPhone({
        phone: sent?.phone ?? e164 ?? '',
        code,
        fullName: vars.withName ? fullName.trim() : undefined,
      }),
    onSuccess: async (result) => {
      setAccessToken(result.accessToken);
      setUser(result.user);
      await currentUserQuery.refetch();
      navigate(redirectTo, { replace: true });
    },
    onError: (error) => {
      const errorCode = phoneErrorCode(error);
      if (errorCode === 'NAME_REQUIRED') {
        verify.reset();
        setStep('name');
      }
      if (errorCode === 'CODE_EXPIRED' || errorCode === 'CODE_ATTEMPTS') setCode('');
    },
  });

  const sendErrorKey = phoneErrorKey(send.error);
  const verifyErrorKey = phoneErrorKey(verify.error);
  const busy = send.isPending || verify.isPending || currentUserQuery.isFetching;

  const onSubmitPhone = (event: FormEvent) => {
    event.preventDefault();
    setPhoneTouched(true);
    if (e164 && !busy) send.mutate(e164);
  };

  const onSubmitCode = (event: FormEvent) => {
    event.preventDefault();
    if (code.length >= 4 && !busy) verify.mutate({ withName: false });
  };

  const onSubmitName = (event: FormEvent) => {
    event.preventDefault();
    if (fullName.trim() && !busy) verify.mutate({ withName: true });
  };

  const resend = () => {
    if (sent && countdown.left === 0 && !busy) {
      verify.reset();
      send.mutate(sent.phone);
    }
  };

  const changeNumber = () => {
    send.reset();
    verify.reset();
    setCode('');
    setSent(null);
    setStep('phone');
  };

  const alert = (key: string | null) =>
    key ? (
      <p role="alert" className="rounded-[var(--radius)] border border-destructive/30 bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
        {t(key)}
      </p>
    ) : null;

  const devHint = sent?.devCode ? (
    <p className="rounded-[var(--radius)] border border-dashed border-border px-3 py-2 text-[13px] text-muted-foreground">
      {t('phone.devCode', { code: sent.devCode })}
    </p>
  ) : null;

  if (step === 'phone') {
    const phoneError = phoneTouched && digits.length > 0 && !e164 ? t('phone.errors.PHONE_INVALID') : null;
    return (
      <form className="space-y-4" onSubmit={onSubmitPhone} noValidate>
        <PhoneField
          value={digits}
          onChange={(value) => {
            setDigits(value);
            send.reset();
          }}
          error={phoneError}
          disabled={busy}
          autoFocus
        />
        {alert(sendErrorKey)}
        <Button type="submit" className="w-full" disabled={!e164 || busy}>
          {send.isPending ? t('phone.sending') : t('phone.getCode')}
        </Button>
        <p className="text-center text-[13px] text-muted-foreground">{t('phone.newAccountNote')}</p>
      </form>
    );
  }

  if (step === 'code') {
    return (
      <form className="space-y-4" onSubmit={onSubmitCode} noValidate>
        <p className="text-[15px] text-foreground">
          {t('phone.codeSentTo', { phone: formatAzPhone(sent?.phone ?? '') })}{' '}
          <button type="button" onClick={changeNumber} className="min-h-11 font-semibold text-primary-text hover:underline">
            {t('phone.changeNumber')}
          </button>
        </p>
        {devHint}
        <CodeField
          value={code}
          onChange={(value) => {
            setCode(value);
            verify.reset();
          }}
          length={sent?.devCode?.length ?? 6}
          disabled={busy}
        />
        {alert(verifyErrorKey ?? sendErrorKey)}
        <Button type="submit" className="w-full" disabled={code.length < 4 || busy}>
          {verify.isPending ? t('phone.checking') : t('phone.confirm')}
        </Button>
        <div className="text-center">
          {countdown.left > 0 ? (
            <p className="text-[13px] text-muted-foreground">{t('phone.resendIn', { seconds: countdown.left })}</p>
          ) : (
            <Button type="button" variant="ghost" size="sm" onClick={resend} disabled={busy}>
              {t('phone.resend')}
            </Button>
          )}
        </div>
      </form>
    );
  }

  return (
    <form className="space-y-4" onSubmit={onSubmitName} noValidate>
      <p className="text-[15px] text-foreground">{t('phone.welcomeNew')}</p>
      <Input
        label={t('register.fullName')}
        placeholder={t('register.fullNamePlaceholder')}
        autoComplete="name"
        autoFocus
        maxLength={100}
        value={fullName}
        onChange={(event) => {
          setFullName(event.target.value);
          verify.reset();
        }}
        disabled={busy}
      />
      {alert(verifyErrorKey)}
      <Button type="submit" className="w-full" disabled={!fullName.trim() || busy}>
        {verify.isPending ? t('register.submitLoading') : t('register.submit')}
      </Button>
    </form>
  );
};

export default PhoneLoginForm;
