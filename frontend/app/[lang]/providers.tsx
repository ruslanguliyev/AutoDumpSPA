'use client';

import '@/shared/utils/theme-init';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import ScrollToTop from 'react-scroll-to-top';

import AuthInitializer from '@/features/auth/components/AuthInitializer';
import { changeLanguage, i18nReady } from '@/i18n/config';
import RouteTitle from '@/routes/RouteTitle';
import { useLanguageSync } from '@/shared/hooks/useLanguageSync';
import ScrollToTopOnRouteChange from '@/shared/hooks/ScrollToTopOnRouteChange';

const LanguageSync = () => {
  useLanguageSync();
  return null;
};

/**
 * Client-side app shell: query cache, i18next, auth, theme.
 *
 * Pages still render in the browser only (as in the old SPA): auth, theme and
 * favourites live in localStorage, which the server cannot read. Public pages
 * move to server rendering one by one.
 */
export default function Providers({ lang, children }: { lang: string; children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
      }),
  );
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    i18nReady
      .then(() => changeLanguage(lang))
      .catch((error) => console.error('Failed to load translations:', error))
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    // Lets the server send a language-less link ("/cars") to the visitor's language.
    document.cookie = `lang=${lang}; path=/; max-age=31536000; samesite=lax`;
  }, [lang]);

  return (
    <QueryClientProvider client={queryClient}>
      {ready ? (
        <>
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
        </>
      ) : (
        // Translations are not loaded yet, so this placeholder has no text: the
        // server and the first browser render must match.
        <div className="min-h-screen bg-background" aria-busy="true" />
      )}
    </QueryClientProvider>
  );
}
