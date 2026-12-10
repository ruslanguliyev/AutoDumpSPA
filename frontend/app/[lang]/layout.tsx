import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { SUPPORTED_LANGUAGES } from '@/i18n/languages';
import { loadLanguageResources } from '@/i18n/resources';
import Providers from './providers';

// Pages read the query string (filters, sorting), so they render per request.

export default async function LanguageLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!SUPPORTED_LANGUAGES.includes(lang)) notFound();
  const resources = await loadLanguageResources(lang);
  return (
    <Providers lang={lang} resources={resources}>
      {children}
    </Providers>
  );
}
