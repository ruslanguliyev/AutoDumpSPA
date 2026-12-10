import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import '@fontsource-variable/inter';
import '@/site/index.css';

export const metadata: Metadata = {
  title: 'AutoBaz',
  description: 'AutoBaz: cars for sale and rent, parts, mechanics and auto services',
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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="az" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
