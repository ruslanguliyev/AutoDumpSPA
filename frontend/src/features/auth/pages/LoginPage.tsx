import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import AuthLayout from '@/features/auth/components/AuthLayout';
import LoginForm from '@/features/auth/components/LoginForm';
import PhoneLoginForm from '@/features/auth/components/PhoneLoginForm';

type Method = 'phone' | 'email';

const LoginPage = () => {
  const { t } = useTranslation('auth');
  const [params, setParams] = useSearchParams();
  const method: Method = params.get('method') === 'email' ? 'email' : 'phone';

  const tab = (value: Method, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={method === value}
      onClick={() => {
        const next = new URLSearchParams(params);
        next.set('method', value);
        setParams(next, { replace: true });
      }}
      className={`min-h-11 flex-1 rounded-[var(--radius)] text-[15px] font-semibold transition ${
        method === value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      {label}
    </button>
  );

  return (
    <AuthLayout
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      footerNote={t('login.footerNote')}
    >
      <div role="tablist" aria-label={t('phone.methodLabel')} className="mb-5 flex gap-1 rounded-[var(--radius)] bg-muted p-1">
        {tab('phone', t('phone.tabPhone'))}
        {tab('email', t('phone.tabEmail'))}
      </div>
      {method === 'phone' ? <PhoneLoginForm /> : <LoginForm />}
    </AuthLayout>
  );
};

export default LoginPage;
