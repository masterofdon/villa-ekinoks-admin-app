'use client';

import { useState, type FormEvent } from 'react';
import { App, Modal } from 'antd';
import { isAxiosError } from 'axios';
import { Mail, UserRound } from 'lucide-react';
import { Card, CardHeader, CardTitle, Input, Label } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { ManagementPanel } from '@/components/ui/ManagementPanel';
import { useAdminInvitation, useVillaAdmins } from '@/hooks/api';
import { authApi } from '@/lib/services';
import type { GenericApiResponse, VillaAdminSummary } from '@/types';
import styles from './UsersManagementPage.module.css';

const labels = { ACTIVE: 'Active', INACTIVE: 'Inactive', PENDING: 'Invited', EXPIRED: 'Expired' };

function invitationError(error: unknown) {
  if (isAxiosError<GenericApiResponse<null>>(error) && [400, 404, 502].includes(error.response?.status ?? 0)) {
    const message = error.response?.data.message;
    if (message) return message;
  }
  return 'Could not send the invitation. Please try again.';
}

export function UsersManagementPage() {
  const admin = authApi.getCurrentVillaAdminUser();
  const villaid = admin?.villa.id ?? '';
  const { data: users = [], isLoading, error, refetch } = useVillaAdmins(villaid);
  const invitation = useAdminInvitation(villaid);
  const { message } = App.useApp();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const visible = users.filter(user => user.email.toLowerCase().includes(query.trim().toLowerCase()));

  if (!villaid) return <p role="alert">Sign in as a villa admin to manage users.</p>;

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email')).trim();
    setFormError('');
    try {
      const user = await invitation.mutateAsync({ email });
      setOpen(false);
      setQuery('');
      message.success(`Invitation sent to ${user.email}.`);
    } catch (error) {
      setFormError(invitationError(error));
    }
  }

  async function resend(user: VillaAdminSummary) {
    try {
      await invitation.mutateAsync({ id: user.id });
      message.success(`New link sent to ${user.email}. The previous link has expired.`);
    } catch (error) {
      message.error(invitationError(error));
      void refetch();
    }
  }

  return (
    <>
      <ManagementPanel itemsLabel="villa admins" placeholder="Search by email" query={query}
        onQueryChange={setQuery} createLabel="Invite admin" onCreate={() => { setFormError(''); setOpen(true); }}
        isLoading={isLoading} error={error} onRetry={() => void refetch()}>
        <Card>
          <CardHeader>
            <CardTitle>Villa admins</CardTitle>
            <p className={styles.description}>Admins can manage {admin?.villa.publicinfo?.name || 'this villa'} and invite other admins.</p>
          </CardHeader>
          {visible.length === 0 ? (
            <p className={styles.empty}>{query ? 'No admins match your search.' : 'No admins found.'}</p>
          ) : (
            <ul className={styles.list}>
              {visible.map(user => {
                const invited = user.status === 'PENDING' || user.status === 'EXPIRED';
                const sending = invitation.isPending && 'id' in invitation.variables && invitation.variables.id === user.id;
                return (
                  <li key={user.id} className={styles.row}>
                    <span className={styles.avatar} aria-hidden>{invited ? <Mail size={18} /> : <UserRound size={18} />}</span>
                    <div className={styles.identity}>
                      <span>{user.email}</span>{user.id === admin?.id && <small> (you)</small>}
                      {user.expirationdate && (
                        <p className={styles.description}>
                          Link {user.status === 'EXPIRED' ? 'expired' : 'expires'}{' '}
                          {new Date(user.expirationdate).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                        </p>
                      )}
                    </div>
                    <span className={`${styles.badge} ${styles[user.status]}`}>{labels[user.status]}</span>
                    {invited && (
                      <Button className={styles.resend} variant="outline" size="sm" disabled={invitation.isPending}
                        aria-label={`Resend invitation to ${user.email}`} onClick={() => void resend(user)}>
                        {sending ? 'Sending…' : 'Resend invitation'}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </ManagementPanel>
      <Modal title="Invite a villa admin" open={open} onCancel={() => setOpen(false)} footer={null}
        closable={!invitation.isPending} maskClosable={!invitation.isPending} keyboard={!invitation.isPending}
        destroyOnHidden width={460}>
        <form onSubmit={invite} className={styles.form}>
          <p>We’ll email a link to set a password. It expires in 24 hours.</p>
          <div>
            <Label htmlFor="invite-email">Email address</Label>
            <Input id="invite-email" name="email" type="email" autoComplete="off" placeholder="name@example.com"
              required maxLength={254} disabled={invitation.isPending} />
          </div>
          {formError && <p role="alert" className={styles.error}>{formError}</p>}
          <div className={styles.actions}>
            <Button type="button" variant="outline" disabled={invitation.isPending} onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={invitation.isPending}>{invitation.isPending ? 'Sending…' : 'Send invitation'}</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
