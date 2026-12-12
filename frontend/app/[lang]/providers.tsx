'use client';

import '@/shared/utils/theme-init';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import ScrollToTop from 'react-scroll-to-top';

import AuthInitializer from '@/features/auth/components/AuthInitializer';
import { useAuthStore } from '@/features/auth/store/useAuthStore';
import i18n, { loadLanguage } from '@/i18n/config';
import type { LanguageResources } from '@/i18n/resources';
import { SearchParamsBridge } from '@/lib/router';
import RouteTitle from '@/routes/RouteTitle';
import { useLanguageSync } from '@/shared/hooks/useLanguageSync';
import ScrollToTopOnRouteChange from '@/shared/hooks/ScrollToTopOnRouteChange';
import { hydrateStores } from '@/shared/store/hydrateStores';

const LanguageSync = () => {
  useLanguageSync();
  return null;
};

const addResources = (lang: string, resources: LanguageResources) => {
  for (const [ns, bundle] of Object.entries(resources)) {
    if (!i18n.hasResourceBundle(lang, ns)) i18n.addResourceBundle(lang, ns, bundle, true, true);
  }
};

/**
 * One i18next instance per language, fixed to it. The server handles several
 * languages at once, and the browser must start from exactly the same state,
 * so both render with a clone; clones share the translations of the main
 * instance, which the rest of the app (language switcher, loaders) drives.
 */
const useI18n = (lang: string, resources: LanguageResources) => {
  const instance = useMemo(() => {
    addResources(lang, resources);
    return i18n.cloneInstance({ lng: lang, initAsync: false });
  }, [lang, resources]);
  useEffect(() => {
    if (i18n.language !== lang) void i18n.changeLanguage(lang);
  }, [lang]);
  return instance;
};

/**
 * App shell: query cache, i18next, auth, theme. Renders on the server too;
 * anything stored in the browser (login, favourites, theme, filters) is read
 * after the first render, so server HTML and the first browser render match.
 */
export default function Providers({
  lang,
  resources,
  children,
}: {
  lang: string;
  resources: LanguageResources;
  children: ReactNode;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 },
        },
      }),
  );
  const instance = useI18n(lang, resources);

  useEffect(() => {
    useAuthStore.getState().hydrate();
    hydrateStores();
  }, []);

  useEffect(() => {
    void loadLanguage(lang);
    document.documentElement.lang = lang;
    // Lets the server send a language-less link ("/cars") to the visitor's language.
    document.cookie = `lang=${lang}; path=/; max-age=31536000; samesite=lax`;
  }, [lang]);

  return (
    <I18nextProvider i18n={instance}>
      <QueryClientProvider client={queryClient}>
        <Suspense fallback={null}>
          <SearchParamsBridge />
        </Suspense>
        <LanguageSync />
        <AuthInitializer />
        <ScrollToTopOnRouteChange />
        <RouteTitle />
        <ScrollToTop
          smooth
          style={{ bottom: 'var(--scroll-top-bottom)' }}
          className="!bg-card !w-11 !h-11 !rounded-full !shadow-[var(--shadow-card)] !border !border-border !flex !items-center !justify-center hover:opacity-90 transition"
          component={<span className="text-foreground text-xl">↑</span>}
        />
        {children}
      </QueryClientProvider>
    </I18nextProvider>
  );
}
