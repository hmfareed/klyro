'use client';

import React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AdminPanelView } from '@/components/organizations/AdminPanelView';

export default function OrganizationAdminPage() {
  const params = useParams();
  const router = useRouter();
  const organizationId = typeof params?.organizationId === 'string' ? params.organizationId : '';

  if (!organizationId) {
    return null;
  }

  return (
    <AdminPanelView
      organizationId={organizationId}
      onBack={() => router.push('/workspace')}
    />
  );
}
