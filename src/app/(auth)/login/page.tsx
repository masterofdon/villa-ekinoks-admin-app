'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLogin, useVerifyLogin } from '@/hooks/api';
import { afterLoginPath } from '@/lib/auth-session';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui';
import { AuthSplitLayout } from '@/components/auth/AuthSplitLayout';
import { OtpInput } from '@/components/auth/OtpInput';
import styles from './page.module.css';

const CODE_LENGTH = 6;

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<'login' | 'verification'>('login');
  const [requestId, setRequestId] = useState<string>('');
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const loginMutation = useLogin();
  const verifyLoginMutation = useVerifyLogin();

  const handleLoginSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrors({});

    const formData = new FormData(e.currentTarget);
    const login = formData.get('login') as string;
    const password = formData.get('password') as string;

    // Basic validation
    const newErrors: { [key: string]: string } = {};
    if (!login || login.trim() === '') {
      newErrors.login = 'Login/Username is required';
    }
    if (!password || password.trim() === '') {
      newErrors.password = 'Password is required';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      const response = await loginMutation.mutateAsync({
        login: login.trim(),
        password
      });
      console.log('Login response:', response);
      setRequestId(response.requestid);
      setCode('');
      setStep('verification');
    } catch (error) {
      console.error('Login failed:', error);
      setErrors({ general: 'Login failed. Please check your credentials.' });
    }
  };

  const handleVerificationSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrors({});

    if (code.length !== CODE_LENGTH) {
      setErrors({ code: `Enter the ${CODE_LENGTH}-digit verification code` });
      return;
    }

    try {
      await verifyLoginMutation.mutateAsync({
        requestid: requestId,
        code,
      });
      router.replace(afterLoginPath());
    } catch (error) {
      console.error('Verification failed:', error);
      setErrors({ general: 'Verification failed. Please check your code.' });
    }
  };

  if (step === 'login') {
    return (
      <AuthSplitLayout>
        <h1>Sign in to Admin</h1>
        <form onSubmit={handleLoginSubmit}>
          <div>
            <Label htmlFor="login">Email</Label>
            <Input
              name="login"
              id="login"
              type="text"
              autoComplete="username"
              placeholder="Enter your email"
            />
            {errors.login && (
              <p className={styles.error}>{errors.login}</p>
            )}
          </div>

          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              name="password"
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
            />
            {errors.password && (
              <p className={styles.error}>{errors.password}</p>
            )}
          </div>

          <Button
            type="submit"
            disabled={loginMutation.isPending}
          >
            {loginMutation.isPending ? 'Signing in...' : 'Sign in'}
          </Button>

          <div className={styles.center}>
            <Link
              href="/forgot-password"
            >
              Forgot your password?
            </Link>
          </div>

          {errors.general && (
            <div className={styles.error}>
              {errors.general}
            </div>
          )}
        </form>
      </AuthSplitLayout>
    );
  }

  // Verification step
  return (
    <AuthSplitLayout>
      <h1>Enter Verification Code</h1>
      <p className={styles.subtitle}>
        Enter the {CODE_LENGTH}-digit code we sent you.
      </p>
      <form onSubmit={handleVerificationSubmit}>
        <div>
          <OtpInput
            value={code}
            onChange={setCode}
            length={CODE_LENGTH}
            disabled={verifyLoginMutation.isPending}
          />
          {errors.code && (
            <p className={styles.error}>{errors.code}</p>
          )}
        </div>

        <div className={styles.actions}>
          <Button
            type="button"
            variant="outline"
            className={styles.action}
            onClick={() => {
              setErrors({});
              setCode('');
              setStep('login');
            }}
          >
            Back
          </Button>
          <Button
            type="submit"
            className={styles.action}
            disabled={verifyLoginMutation.isPending}
          >
            {verifyLoginMutation.isPending ? 'Verifying...' : 'Verify'}
          </Button>
        </div>

        {errors.general && (
          <div className={styles.error}>
            {errors.general}
          </div>
        )}
      </form>
    </AuthSplitLayout>
  );
}
