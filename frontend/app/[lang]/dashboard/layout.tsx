import type { ReactNode } from 'react';

import { privateMetadata } from '@/ssr/seo';

import DashboardShell from './shell';

// The account area is personal: never indexed.
export const metadata = privateMetadata();

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>;
}
