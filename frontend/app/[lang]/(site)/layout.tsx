'use client';

import type { ReactNode } from 'react';

import { OutletProvider } from '@/lib/router';
import MainLayout from '@/shared/layout/MainLayout';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <OutletProvider outlet={children}>
      <MainLayout />
    </OutletProvider>
  );
}
