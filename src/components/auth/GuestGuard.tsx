'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthState } from '@/hooks/api';
import { afterLoginPath } from '@/lib/auth-session';

interface GuestGuardProps {
  children: React.ReactNode;
}

// Keeps signed-in users away from public-only routes such as login
export function GuestGuard({ children }: GuestGuardProps) {
  const router = useRouter();
  const { isAuthenticated } = useAuthState();

  useEffect(() => {
    if (isAuthenticated) {
      router.replace(afterLoginPath());
    }
  }, [isAuthenticated, router]);

  return <>{children}</>;
}

export default GuestGuard;
