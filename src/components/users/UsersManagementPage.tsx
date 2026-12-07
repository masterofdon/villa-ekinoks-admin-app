'use client';

import { useId, useState, type FormEvent } from 'react';
import { App } from 'antd';
import { isAxiosError } from 'axios';
import { Mail, UserRound } from 'lucide-react';
import { Card, CardHeader, CardTitle, Input, Label } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { FormDrawer } from '@/components/ui/FormDrawer';
import { ManagementPanel } from '@/components/ui/ManagementPanel';
import { useAdminInvitation, useManageVillaAdmin, useVillaAdmins } from '@/hooks/api';
import { authApi } from '@/lib/services';
import type { GenericApiResponse, VillaAdminAction, VillaAdminSummary } from '@/types';
import styles from './UsersManagementPage.module.css';

const labels = { ACTIVE: 'Active', INACTIVE: 'Inactive', PENDING: 'Invited', EXPIRED: 'Expired' };

const actionDetails = {
  deactivate: {
    label: 'Deactivate',
    description: 'They will lose access and need to sign in again if reactivated. Their profile and password will be kept.',
    success: 'Admin deactivated',
  },
  reactivate: {
    label: 'Reactivate',
    description: 'They will be able to sign in again with their existing password and manage this villa.',
    success: 'Admin reactivated',
  },
  'cancel-invitation': {
    label: 'Cancel invitation',
    description: 'The setup link will stop working. You can invite this email address again later.',
    success: 'Invitation canceled',
  },
};

function availableAction(user: VillaAdminSummary): VillaAdminAction | null {
  if (user.canreactivate) return 'reactivate';
  if (user.owner !== false) return null;
  if (user.status === 'ACTIVE') return 'deactivate';
  if (user.status === 'PENDING' || user.status === 'EXPIRED') return 'cancel-invitation';
  return null;
}

function adminError(error: unknown, fallback = 'Could not send the invitation. Please try again.') {
  if (isAxiosError<GenericApiResponse<null>>(error) && [400, 404, 502].includes(error.response?.status ?? 0)) {
    const message = error.response?.data.message;
    if (message) return message;
  }
  return fallback;
}

export function UsersManagementPage() {
  const admin = authApi.getCurrentVillaAdminUser();
  const villaid = admin?.villa.id ?? '';
  const { data: users = [], isLoading, error, refetch } = useVillaAdmins(villaid);
  const invitation = useAdminInvitation(villaid);
  const manage = useManageVillaAdmin(villaid);
  const busy = invitation.isPending || manage.isPending;
  const { message, modal } = App.useApp();
  const [query, setQuery] = useState('');
  const formId = useId();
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
      setFormError(adminError(error));
    }
  }

  async function resend(user: VillaAdminSummary) {
    try {
      await invitation.mutateAsync({ id: user.id });
      message.success(`New link sent to ${user.email}. The previous link has expired.`);
    } catch (error) {
      message.error(adminError(error));
      void refetch();
    }
  }

  function confirmAction(user: VillaAdminSummary, action: VillaAdminAction) {
    const details = actionDetails[action];
    const cancelInvite = action === 'cancel-invitation';
    modal.confirm({
      title: cancelInvite ? 'Cancel invitation?' : `${details.label} admin?`,
      content: (
        <div className={styles.confirmation}>
          <strong>{user.email}</strong>
          <p>{details.description}</p>
        </div>
      ),
      okText: details.label,
      okButtonProps: { danger: action !== 'reactivate' },
      cancelText: cancelInvite ? 'Keep invitation' : 'Cancel',
      onOk: async () => {
        try {
          await manage.mutateAsync({ id: user.id, action });
          message.success(`${details.success} · ${user.email}`);
        } catch (error) {
          message.error(adminError(error, 'Could not update this user. Please try again.'));
        }
      },
    });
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
                const action = availableAction(user);
                const sending = invitation.isPending && 'id' in invitation.variables && invitation.variables.id === user.id;
                return (
                  <li key={user.id} className={styles.row}>
                    <span className={styles.avatar} aria-hidden>{invited ? <Mail size={18} /> : <UserRound size={18} />}</span>
                    <div className={styles.identity}>
                      <span>{user.email}</span>{user.id === admin?.id && <small> (you)</small>}
                      {user.owner && <p className={styles.description}>Villa owner</p>}
                      {user.expirationdate && (
                        <p className={styles.description}>
                          Link {user.status === 'EXPIRED' ? 'expired' : 'expires'}{' '}
                          {new Date(user.expirationdate).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                        </p>
                      )}
                    </div>
                    <span className={`${styles.badge} ${styles[user.status]}`}>{labels[user.status]}</span>
                    {user.id !== admin?.id && action && (
                      <div className={styles.rowActions}>
                        {invited && (
                          <Button variant="outline" size="sm" disabled={busy}
                            aria-label={`Resend invitation to ${user.email}`} onClick={() => void resend(user)}>
                            {sending ? 'Sending…' : 'Resend'}
                          </Button>
                        )}
                        <Button variant="outline" size="sm" disabled={busy}
                          aria-label={`${actionDetails[action].label} ${user.email}`}
                          onClick={() => confirmAction(user, action)}>
                          {actionDetails[action].label}
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </ManagementPanel>
      <FormDrawer
        open={open}
        onClose={() => setOpen(false)}
        title="Invite a villa admin"
        formId={formId}
        submitLabel="Send invitation"
        pendingLabel="Sending…"
        pending={invitation.isPending}
        maskClosable
      >
        <form id={formId} onSubmit={invite} className={styles.form}>
          <p>We’ll email a link to set a password. It expires in 24 hours.</p>
          <div>
            <Label htmlFor="invite-email">Email address</Label>
            <Input id="invite-email" name="email" type="email" autoComplete="off" placeholder="name@example.com"
              required maxLength={254} disabled={invitation.isPending} />
          </div>
          {formError && <p role="alert" className={styles.error}>{formError}</p>}
        </form>
      </FormDrawer>
    </>
  );
}
