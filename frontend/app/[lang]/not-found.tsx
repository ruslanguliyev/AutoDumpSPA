'use client';

import { OutletProvider } from '@/lib/router';
import NotFound from '@/site/pages/notFound/NotFound';
import MainLayout from '@/shared/layout/MainLayout';

export default function LanguageNotFound() {
  return (
    <OutletProvider outlet={<NotFound />}>
      <MainLayout />
    </OutletProvider>
  );
}
