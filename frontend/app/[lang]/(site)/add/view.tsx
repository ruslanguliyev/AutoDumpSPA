'use client';

import ProtectedRoute from '@/features/auth/components/ProtectedRoute';
import Page from '@/features/addItem/pages/AddEntryPage';

export default function ProtectedView() {
  return (
    <ProtectedRoute>
      <Page />
    </ProtectedRoute>
  );
}
