'use client';

import { useId, useRef } from 'react';
import { App, Popconfirm } from 'antd';
import { KeyRound } from 'lucide-react';
import { FormDrawer } from '@/components/ui/FormDrawer';
import { useManageCaptionKey } from '@/hooks/api';
import type { SocialCaptionKey } from '@/types';
import styles from './SocialMediaPage.module.css';

type Props = {
  villaid: string;
  current: SocialCaptionKey;
  onClose: () => void;
  onChanged?: () => void;
};

export function CaptionKeyEditor({ villaid, current, onClose, onChanged }: Props) {
  const formId = useId();
  const input = useRef<HTMLInputElement>(null);
  const { message } = App.useApp();
  const { save, remove } = useManageCaptionKey(villaid, () => input.current?.value.trim() ?? '');
  const pending = save.isPending || remove.isPending;

  function done(text: string) {
    message.success(text);
    onChanged?.();
    onClose();
  }

  function submit() {
    if (pending || !input.current?.reportValidity()) return;
    remove.reset();
    save.mutate(current, {
      onSuccess: () => done('OpenAI key saved for this villa.'),
      onSettled: () => { if (input.current) input.current.value = ''; },
    });
  }

  function disconnect() {
    if (pending || !current.configured) return;
    save.reset();
    remove.mutate(current, { onSuccess: () => done('OpenAI disconnected for this villa.') });
  }

  return <FormDrawer open formId={formId} onClose={onClose} icon={<KeyRound size={20} />}
    title={current.configured ? 'Edit OpenAI key' : 'Add OpenAI key'} pending={pending}
    pendingLabel={remove.isPending ? 'Disconnecting…' : 'Saving…'}
    submitLabel={current.configured ? 'Replace key' : 'Save key'}>
    <form id={formId} className={styles.keyForm} autoComplete="off" onSubmit={event => { event.preventDefault(); submit(); }}>
      <p>Use a dedicated <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">OpenAI API key</a> for this villa’s AI captions, planner, recommendations and replies.
        All villa admins can replace or disconnect it. The saved key stays encrypted and hidden.</p>
      <label>{current.configured ? 'Replacement API key' : 'OpenAI API key'}
        <input ref={input} type="password" required pattern="sk-[!-~]{16,2045}" maxLength={2048}
          placeholder={current.configured ? 'Saved key hidden' : 'sk-…'} autoComplete="new-password"
          spellCheck={false} disabled={pending} />
      </label>
      <small>OpenAI checks access on the first generation. API usage may incur charges.</small>
      {save.isError && <p className={styles.error} role="alert">{save.error.message}</p>}
      {remove.isError && <p className={styles.error} role="alert">Could not confirm removal. Close and refresh OpenAI settings.</p>}
      {current.configured && <div className={styles.disconnect}>
        <p>Disconnecting turns off AI assistance for the villa. It leaves existing posts and the key at OpenAI unchanged.</p>
        <Popconfirm title="Disconnect OpenAI for this villa?" okText="Disconnect" cancelText="Cancel"
          okButtonProps={{ danger: true }} onConfirm={disconnect}>
          <button disabled={pending} type="button">Disconnect OpenAI</button>
        </Popconfirm>
      </div>}
    </form>
  </FormDrawer>;
}
