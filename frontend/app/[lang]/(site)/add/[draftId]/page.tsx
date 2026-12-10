'use client';

import ProtectedRoute from '@/features/auth/components/ProtectedRoute';
import Page from '@/features/addItem/pages/AddWizardPage';

export default function ProtectedPage() {
  return (
    <ProtectedRoute>
      <Page />
    </ProtectedRoute>
  );
}
