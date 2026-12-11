import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { SUPPORTED_LANGUAGES } from '@/i18n/languages';
import { loadLanguageResources } from '@/i18n/resources';
import { JsonLd } from '@/ssr/JsonLd';
import { APP_NAME, SITE_URL, siteLd } from '@/ssr/seo';

import '@fontsource-variable/inter';
import '@/site/index.css';

import Providers from './providers';

// The root layout: every page lives under /az, /ru or /en (proxy.ts sends the
// rest there), so <html lang> is right in the first HTML.
// Pages read the query string (filters, sorting), so they render per request.

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: APP_NAME,
  applicationName: APP_NAME,
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icons/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: { url: '/icons/apple-touch-icon.png', sizes: '180x180' },
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

// Applies the saved (or system) theme before the first paint, so the page never
// flashes the wrong theme. Mirrors src/shared/utils/theme-init.ts.
const themeScript = `(function(){try{var k='autodump-theme',t=null,s=localStorage.getItem(k);
if(s==='light'||s==='dark'){t=s}else if(s){var p=JSON.parse(s);t=p&&p.state&&p.state.theme}
if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}
document.documentElement.setAttribute('data-theme',t)}catch(e){}})();`;

export default async function RootLayout({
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
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Providers lang={lang} resources={resources}>
          <JsonLd data={siteLd(lang)} />
          {children}
        </Providers>
      </body>
    </html>
  );
}
