'use client';

import React from 'react';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { StaffLayout } from '@/components/StaffLayout';

export default function StaffGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute allowedRoles={['admin', 'pharmacist', 'warehouse', 'cashier']}>
      <StaffLayout>{children}</StaffLayout>
    </ProtectedRoute>
  );
}
