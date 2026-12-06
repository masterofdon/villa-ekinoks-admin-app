'use client';

import { useState, useSyncExternalStore, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { AuthSplitLayout } from '@/components/auth/AuthSplitLayout';
import { Input, Label } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { useLogout } from '@/hooks/api';
import { authApi, villaAdminsApi } from '@/lib/services';
import type { GenericApiResponse } from '@/types';
import styles from './page.module.css';

function subscribeToLink(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function readToken() {
  return new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
}

export default function SetPasswordPage() {
  const token = useSyncExternalStore(subscribeToLink, readToken, () => null);
  const logout = useLogout();
  const router = useRouter();
  const [complete, setComplete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [invalidToken, setInvalidToken] = useState<string>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || saving) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password'));
    const confirmation = String(data.get('confirmation'));
    if (!password.trim() || Array.from(password).length < 12 || new TextEncoder().encode(password).length > 72) {
      setError('Use at least 12 characters and at most 72 UTF-8 bytes.');
      return;
    }
    if (password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await villaAdminsApi.setFirstPassword({
        passwordsetrequestid: token, newpassword: password, confirmpassword: confirmation,
      });
      window.history.replaceState(null, '', window.location.pathname);
      setComplete(true);
    } catch (error) {
      if (isAxiosError<GenericApiResponse<null>>(error) && error.response?.status === 400) {
        if (error.response.data.responsecode === '400#8404') setInvalidToken(token);
        else setError(error.response.data.message || 'Please check your password.');
      } else {
        setError('Could not save your password. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthSplitLayout>
      {complete ? (
        <>
          <h1>Your password is set</h1>
          <p role="status" className={styles.message}>Sign in with the email address that received the invitation and your new password.</p>
          {authApi.isAuthenticated() ? (
            <Button onClick={() => logout.mutate(undefined, { onSuccess: () => router.replace('/login') })}>
              Sign out and switch accounts
            </Button>
          ) : <Link href="/login">Sign in to Admin</Link>}
        </>
      ) : token === null ? (
        <p role="status">Opening invitation…</p>
      ) : !/^[0-9a-f]{64}$/.test(token) || token === invalidToken ? (
        <>
          <h1>Invitation unavailable</h1>
          <p role="alert" className={styles.message}>
            This link is incomplete, expired or already used. Open the most recent invitation or ask a villa admin to send a new one.
          </p>
          <Link href="/login">Back to sign in</Link>
        </>
      ) : (
        <>
          <h1>Set your password</h1>
          <p className={styles.message}>Choose a password for your villa admin account.</p>
          <form onSubmit={submit}>
            <div>
              <Label htmlFor="password">New password</Label>
              <Input id="password" name="password" type="password" autoComplete="new-password"
                aria-describedby="password-hint" minLength={12} required />
              <p id="password-hint" className={styles.hint}>Use at least 12 characters.</p>
            </div>
            <div>
              <Label htmlFor="confirmation">Confirm password</Label>
              <Input id="confirmation" name="confirmation" type="password" autoComplete="new-password" required />
            </div>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Set password'}</Button>
          </form>
        </>
      )}
    </AuthSplitLayout>
  );
}
