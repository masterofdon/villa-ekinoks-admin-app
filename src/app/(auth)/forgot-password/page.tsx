'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useResetPassword } from '@/hooks/api';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui';
import { AuthSplitLayout } from '@/components/auth/AuthSplitLayout';
import styles from './page.module.css';

export default function ForgotPasswordPage() {
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [submitted, setSubmitted] = useState(false);

  const resetPasswordMutation = useResetPassword();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrors({});

    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;

    if (!email || email.trim() === '') {
      setErrors({ email: 'Email is required' });
      return;
    }

    try {
      await resetPasswordMutation.mutateAsync({ email: email.trim() });
      setSubmitted(true);
    } catch (error) {
      console.error('Reset password failed:', error);
      setErrors({ general: 'Failed to send reset request. Please try again.' });
    }
  };

  return (
    <AuthSplitLayout>
      <h1>Reset password</h1>
      {submitted ? (
        <p className={styles.message} role="status">
          If an account exists for this email, you will receive password reset instructions shortly.
        </p>
      ) : (
        <form onSubmit={handleSubmit}>
          <div>
            <Label htmlFor="email">Email address</Label>
            <Input name="email" id="email" type="email" autoComplete="email"
              placeholder="Enter your email address" />
            {errors.email && <p className={styles.error} role="alert">{errors.email}</p>}
          </div>
          <Button type="submit" disabled={resetPasswordMutation.isPending}>
            {resetPasswordMutation.isPending ? 'Sending...' : 'Send reset link'}
          </Button>
          {errors.general && <p className={styles.error} role="alert">{errors.general}</p>}
        </form>
      )}
      <div className={styles.back}><Link href="/login">Back to sign in</Link></div>
    </AuthSplitLayout>
  );
}
