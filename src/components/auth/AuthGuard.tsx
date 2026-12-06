'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthState } from '@/hooks/api';
import { ensureValidSession, loginPath } from '@/lib/auth-session';
import styles from './AuthGuard.module.css';

interface AuthGuardProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function AuthGuard({ children, fallback }: AuthGuardProps) {
  const router = useRouter();
  const { isAuthenticated } = useAuthState();
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    // Small delay to prevent hydration mismatches
    const checkAuth = async () => {
      if (!isAuthenticated) {
        router.replace(loginPath());
        return;
      }
      // Skips the mirror call while the access token is valid; forces logout if renewal fails
      const valid = await ensureValidSession();
      if (!cancelled && valid) {
        setIsChecking(false);
      }
    };

    // Check authentication after component mounts
    const timer = setTimeout(checkAuth, 100);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isAuthenticated, router]);

  // Show consistent loading state during SSR and initial client render
  if (isChecking || !isAuthenticated) {
    return fallback || (
      <div className={styles.div}>
        <div className={styles.div2}>
          <div className={styles.div3}></div>
          <div className={styles.div4}>Loading...</div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export default AuthGuard;
