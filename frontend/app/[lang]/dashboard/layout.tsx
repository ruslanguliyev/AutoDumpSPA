'use client';

import type { ReactNode } from 'react';

import ProtectedRoute from '@/features/auth/components/ProtectedRoute';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { OutletProvider } from '@/lib/router';

export default function DashboardRootLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <OutletProvider outlet={children}>
        <DashboardLayout />
      </OutletProvider>
    </ProtectedRoute>
  );
}
