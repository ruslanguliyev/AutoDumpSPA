import { useEffect } from 'react';
import { useLocation } from '@/lib/router';
import { useTranslation } from 'react-i18next';

import { SUPPORTED_LANGUAGES } from '@/i18n/config';
import { formatTitle } from '@/shared/hooks/useDocumentTitle';


const stripLanguage = (pathname) => {
  const [, first, ...rest] = pathname.split('/');
  const without = SUPPORTED_LANGUAGES.includes(first) ? `/${rest.join('/')}` : pathname;
  return without.replace(/\/+$/, '') || '/';
};

/**
 * Keeps the <html lang> attribute in sync, and titles the account area.
 */
const RouteTitle = () => {
  const { pathname } = useLocation();
  const { t, i18n } = useTranslation('common');

  useEffect(() => {
    document.documentElement.lang = i18n.language;

    // Public pages get their title from the server (generateMetadata); the
    // account area renders in the browser only and is titled here.
    const path = stripLanguage(pathname);
    if (path === '/dashboard' || path.startsWith('/dashboard/')) {
      document.title = formatTitle(t('nav.dashboard', { defaultValue: 'Dashboard' }));
    }
  }, [pathname, t, i18n.language]);

  return null;
};

export default RouteTitle;
