'use client';

import { useId, useState } from 'react';
import { App, Form, Input, Popconfirm } from 'antd';
import { isAxiosError } from 'axios';
import { Facebook, Instagram, KeyRound, Pencil, Plus } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { FormDrawer } from '@/components/ui/FormDrawer';
import { useCaptionKey, useManageSocialAccounts, useSocialAccounts, useSocialHealth } from '@/hooks/api';
import type { SocialAccount, SocialCaptionKey, SocialPlatform } from '@/types';
import { HealthCheck, HealthDetails } from './SocialHealth';
import { CaptionKeyEditor } from './CaptionKeyEditor';
import styles from './SocialMediaPage.module.css';

const platforms = {
  INSTAGRAM: {
    name: 'Instagram', icon: Instagram, idLabel: 'Instagram professional account ID',
    tokenLabel: 'Facebook Login user access token',
    help: 'Use the numeric ID of the professional account linked to your Facebook Page. For analytics, include instagram_manage_insights and pages_read_engagement.',
  },
  FACEBOOK: {
    name: 'Facebook Page', icon: Facebook, idLabel: 'Facebook Page ID',
    tokenLabel: 'Page access token',
    help: 'Use the numeric Page ID and a Page token with permission to publish posts. For analytics, include read_insights and pages_read_engagement. Reaction and comment totals also require pages_read_user_content.',
  },
};

type Editor = { platform: SocialPlatform; account?: SocialAccount };
type Fields = { accountid: string; accesstoken?: string };

function AccountEditor({ villaid, platform, account, onClose }: Editor & { villaid: string; onClose: () => void }) {
  const { message } = App.useApp();
  const formId = useId();
  const [form] = Form.useForm<Fields>();
  const { save, disconnect } = useManageSocialAccounts(villaid);
  const [error, setError] = useState('');
  const { name, icon: Icon, idLabel, tokenLabel, help } = platforms[platform];
  const pending = save.isPending || disconnect.isPending;
  const accountid = Form.useWatch('accountid', form);
  const needsToken = !account || accountid?.trim() !== account.accountid;

  function handleError(failure: unknown) {
    const response = isAxiosError(failure) ? failure.response : undefined;
    setError(response?.status === 400 && response.data?.message
      ? String(response.data.message) : 'Could not update this account. Close the form and refresh the account list.');
    save.reset();
  }

  function submit(fields: Fields) {
    if (pending) return;
    setError('');
    save.mutate({
      id: account?.id, version: account?.version, platform,
      accountid: fields.accountid.trim(), accesstoken: fields.accesstoken?.trim() || undefined,
    }, {
      onSuccess: () => {
        message.success(`${name} account saved.`);
        onClose();
      },
      onError: handleError,
    });
  }

  function remove() {
    if (!account || pending) return;
    setError('');
    disconnect.mutate(account, {
      onSuccess: () => {
        message.success(`${name} disconnected.`);
        onClose();
      },
      onError: handleError,
    });
  }

  return (
    <FormDrawer open onClose={onClose} icon={<Icon size={20} />} title={`${account ? 'Edit' : 'Add'} ${name}`}
      formId={formId} pending={pending} pendingLabel={disconnect.isPending ? 'Disconnecting…' : 'Saving…'}
      submitLabel="Save account">
      <Form id={formId} form={form} layout="vertical" autoComplete="off" disabled={pending} preserve={false}
        initialValues={{ accountid: account?.accountid ?? '' }} onFinish={submit}>
        <Form.Item name="accountid" label={idLabel} extra={help} rules={[
          { required: true, pattern: /^[1-9][0-9]{0,31}$/, message: 'Enter the numeric account ID.' },
        ]}>
          <Input inputMode="numeric" maxLength={32} autoComplete="off" spellCheck={false} />
        </Form.Item>
        <Form.Item name="accesstoken" label={tokenLabel} dependencies={['accountid']}
          extra={needsToken ? 'The token will be encrypted when saved.' : 'Leave blank to keep the saved token. Enter a new token to replace it.'}
          rules={[({ getFieldValue }) => ({
            validator: (_, value?: string) => {
              const token = value?.trim();
              if (!token && (!account || getFieldValue('accountid')?.trim() !== account.accountid)) {
                return Promise.reject(new Error('Enter an access token for this account ID.'));
              }
              return token && !/^[!-~]{1,8192}$/.test(token)
                ? Promise.reject(new Error('Enter a valid token without spaces or line breaks.')) : Promise.resolve();
            },
          })]}>
          <Input.Password autoComplete="new-password" spellCheck={false} placeholder={needsToken ? 'Paste access token' : 'Saved token hidden'} />
        </Form.Item>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {account && <div className={styles.disconnect}>
          <p>Changing credentials or disconnecting invalidates open reviews and can interrupt pending posts.</p>
          <Popconfirm title={`Disconnect ${name}?`} description="This removes the saved credentials and growth history for direct posts on this account. Published posts remain online."
            okText="Disconnect" cancelText="Cancel" okButtonProps={{ danger: true }} onConfirm={remove}>
            <button disabled={pending} type="button">Disconnect account</button>
          </Popconfirm>
        </div>}
      </Form>
    </FormDrawer>
  );
}

function OpenAiAccount({ villaid }: { villaid: string }) {
  const status = useCaptionKey(villaid);
  const [editing, setEditing] = useState<SocialCaptionKey>();
  const current = status.data;
  return <div className={styles.account}>
    <KeyRound aria-hidden size={20} />
    <span>OpenAI<small>{status.isError ? 'Settings unavailable' : !current ? 'Checking key…'
      : current.configured ? 'AI captions · Key saved' : 'AI captions · No key added'}</small></span>
    {status.isError ? <Button variant="outline" size="sm" disabled={status.isFetching}
      onClick={() => void status.refetch()}>Retry</Button>
      : current && <Button variant="outline" size="sm" aria-label={current.configured ? 'Edit OpenAI key' : 'Add OpenAI key'}
        onClick={() => setEditing(current)}>
        {current.configured ? <><Pencil size={14} /> Edit</> : <><Plus size={14} /> Add</>}
      </Button>}
    {editing && <CaptionKeyEditor villaid={villaid} current={editing} onClose={() => setEditing(undefined)} />}
  </div>;
}

export function SocialAccountsPanel({ villaid }: { villaid: string }) {
  const { data, isLoading, isError, refetch } = useSocialAccounts(villaid);
  const [editor, setEditor] = useState<Editor>();
  const { summary } = useSocialHealth(villaid);

  return (
    <Card>
      <CardContent className={styles.editor}>
        <CardTitle><span id="social-accounts">Social accounts</span></CardTitle>
        <div className={styles.accounts}>
          {isLoading ? <p role="status">Loading accounts…</p> : isError || !data
            ? <Button variant="outline" onClick={() => refetch()}>Retry loading accounts</Button>
            : (Object.keys(platforms) as SocialPlatform[]).map(platform => {
              const { icon: Icon, name } = platforms[platform];
              const account = data.find(item => item.platform === platform);
              const health = summary.data?.accounts.find(row => row.id === account?.id && row.version === account?.version);
              const alert = summary.data?.alerts.find(row => !row.postid && row.platform === platform);
              return (
                <div className={styles.account} key={platform}>
                  <Icon aria-hidden size={20} />
                  <span>{name}<small>{account ? `ID ${account.accountid}` : 'No account added'}</small>
                    {account && (summary.data ? <HealthDetails account={health} alert={alert} />
                      : <small>{summary.isError ? 'Health unavailable' : 'Loading health…'}</small>)}
                  </span>
                  <Button variant="outline" size="sm" aria-label={`${account ? 'Edit' : 'Add'} ${name}`}
                    onClick={() => setEditor({ platform, account })}>
                    {account ? <><Pencil size={14} /> Edit</> : <><Plus size={14} /> Add</>}
                  </Button>
                </div>
              );
            })}
          <OpenAiAccount key={villaid} villaid={villaid} />
        </div>
        {!!data?.length && <HealthCheck villaid={villaid} />}
      </CardContent>
      {editor && <AccountEditor {...editor} villaid={villaid} onClose={() => setEditor(undefined)} />}
    </Card>
  );
}
