import React from 'react';
import AuthGuard from '@/components/auth/AuthGuard';
import { VillaWorkspace } from '@/components/layout/VillaWorkspace';
import AppShell from '@/components/layout/AppShell';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <VillaWorkspace><AppShell>{children}</AppShell></VillaWorkspace>
    </AuthGuard>
  );
}
