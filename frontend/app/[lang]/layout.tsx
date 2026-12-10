import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { SUPPORTED_LANGUAGES } from '@/i18n/languages';
import Providers from './providers';

export function generateStaticParams() {
  return SUPPORTED_LANGUAGES.map((lang) => ({ lang }));
}

export default async function LanguageLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!SUPPORTED_LANGUAGES.includes(lang)) notFound();
  return <Providers lang={lang}>{children}</Providers>;
}
