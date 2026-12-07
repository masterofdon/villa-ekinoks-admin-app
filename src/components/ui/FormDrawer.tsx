'use client';

import type { ReactNode } from 'react';
import { Drawer } from 'antd';
import { Button } from './Button';
import styles from './FormDrawer.module.css';

interface FormDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: ReactNode;
  width?: number;
  formId: string;
  submitLabel: string;
  pendingLabel?: string;
  pending: boolean;
  submitDisabled?: boolean;
  maskClosable?: boolean;
  destroyOnHidden?: boolean;
  children: ReactNode;
}

export function FormDrawer({
  open, onClose, title, icon, width = 512, formId, submitLabel,
  pendingLabel = 'Creating…', pending, submitDisabled, maskClosable = false,
  destroyOnHidden = true, children,
}: FormDrawerProps) {
  return (
    <Drawer
      open={open}
      placement="right"
      width={`min(100%, ${width}px)`}
      title={<h2 className={styles.title}>{icon}{title}</h2>}
      onClose={onClose}
      closable={pending ? false : { placement: 'end' }}
      keyboard={!pending}
      maskClosable={maskClosable && !pending}
      destroyOnHidden={destroyOnHidden}
      styles={{
        mask: { background: 'rgb(23 29 18 / .48)' },
        header: { padding: '20px var(--panel-padding)' },
        body: { padding: 'var(--panel-padding)', overscrollBehavior: 'contain' },
        footer: { padding: '16px var(--panel-padding) max(16px, env(safe-area-inset-bottom))' },
      }}
      footer={
        <div className={styles.actions}>
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={pending || submitDisabled}>
            {pending ? pendingLabel : submitLabel}
          </Button>
        </div>
      }
    >
      {children}
    </Drawer>
  );
}
