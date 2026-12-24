'use client';

import { useState } from 'react';
import { Badge, Drawer } from 'antd';
import { Bell, Check, CircleAlert, CircleCheck, RefreshCw } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { useSocialHealth } from '@/hooks/api';
import { villaTimeZone } from '@/lib/date-utils';
import type { SocialAlert, SocialHealthAccount } from '@/types';
import styles from './SocialHealth.module.css';

const names = { FACEBOOK: 'Facebook Page', INSTAGRAM: 'Instagram' };
const descriptions: Record<SocialAlert['reason'], [string, string]> = {
  UNREADABLE: ['Cannot unlock token', 'Check the server’s original social-keys volume and permissions before replacing any credentials.'],
  INVALID: ['Token rejected', 'Reconnect with a valid token for this account.'],
  EXPIRED: ['Access expired', 'Renew access and check pending schedules before posting again.'],
  MISMATCH: ['Account mismatch', 'Check that the token belongs to the saved destination.'],
  DENIED: ['Account inaccessible', 'Check the account ID, Page access and app permissions.'],
  MISSING_PERMISSIONS: ['Missing publishing permissions', 'Grant the missing permissions and reconnect the account.'],
  LIMITED: ['Meta rate limit', 'The server will try again in 30 minutes.'],
  UNAVAILABLE: ['Check inconclusive', 'Meta could not be reached or verified. The server will retry.'],
  EXPIRING: ['Access expires soon', 'Renew access and review pending schedules.'],
  STALE: ['Check overdue', 'Run a new check and verify that the API scheduler is running.'],
  FAILED: ['Publishing failed', 'Review the delivery details and verify the other channel before posting again.'],
  STORY_READY: ['Finish your Story in Instagram', 'Download the video, copy the booking link and add a Link sticker in Instagram.'],
  UNKNOWN: ['Delivery unconfirmed', 'Check the destination directly. Open the post to confirm delivery or review a retry.'],
  ACCOUNT_CHANGED: ['Schedule needs new approval', 'The saved account changed or was removed. Choose Edit post, check the destinations and approve the replacement.'],
  SCHEDULE_STAY: ['Promoted stay changed', 'The dates, price or campaign are no longer available as approved. Check the post and update or cancel it before delivery.'],
  SCHEDULE_ACCESS: ['Schedule at risk', 'Check the account warning before delivery. Replacing a token requires a fresh review and approval.'],
  SCHEDULE_EXPIRY: ['Access ends before delivery', 'Renew access, then choose Edit post and approve the replacement.'],
};

const date = new Intl.DateTimeFormat('en-GB', {
  timeZone: villaTimeZone, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export function HealthDetails({ account, alert }: { account?: SocialHealthAccount; alert?: SocialAlert }) {
  const reading = account?.reading;
  if (!reading || !account.checkedat) return <small>Awaiting first check</small>;
  const reason = alert?.reason ?? (reading.status === 'CONNECTED' ? null : reading.status);
  const Icon = reason ? CircleAlert : CircleCheck;
  return <span className={styles.health}>
    <strong data-warning={!!reason}><Icon size={14} />{reason ? descriptions[reason][0] : 'Connected'}</strong>
    <small>Checked {date.format(account.checkedat)} TRT</small>
    {reason && <small>{descriptions[reason][1]}</small>}
    {!!reading.missing.length && <small>Missing {reading.missing.join(', ')}</small>}
    {reading.status === 'CONNECTED' && <small>{reading.permissionschecked ? 'Publishing grants verified' : 'Publishing grants unverified'}</small>}
    {reading.expiresat ? <small>Access ends {date.format(reading.expiresat)} TRT</small>
      : reading.status === 'CONNECTED' && <small>{reading.expiresat === 0 ? 'No expiry reported' : 'Expiry unavailable'}</small>}
  </span>;
}

export function HealthCheck({ villaid }: { villaid: string }) {
  const { summary, check } = useSocialHealth(villaid);
  return <div className={styles.check}>
    <div>
      <small>Meta account checks run every six hours. Manual checks reuse results for one minute.</small>
      {summary.data?.accounts.some(account => account.reading?.status === 'CONNECTED' &&
        (account.reading.expiresat == null || !account.reading.permissionschecked)) &&
        <small>Meta may restrict token details to developers of the same app. A connection check cannot guarantee delivery.</small>}
      {summary.isError || check.isError ? <small role="alert">Could not refresh account health. Any results shown are from the last check.</small>
        : check.isSuccess && <small role="status">Latest available checks shown.</small>}
    </div>
    <Button type="button" size="sm" variant="outline" disabled={check.isPending}
      onClick={() => check.mutate()}><RefreshCw size={14} />{check.isPending ? 'Checking…' : 'Check now'}</Button>
  </div>;
}

export function SocialNotifications({ villaid, className }: { villaid: string; className: string }) {
  const [open, setOpen] = useState(false);
  const { summary, read } = useSocialHealth(villaid, true);
  const router = useRouter();
  const pathname = usePathname();
  const alerts = summary.data?.alerts ?? [];
  const followups = summary.data?.followups ?? [];
  const unread = alerts.filter(alert => !alert.read);
  const unreadIds = [...unread, ...followups.filter(item => !item.read)].map(item => item.id);
  function visit(item: SocialAlert) {
    const section = item.reason === 'FAILED' || item.reason === 'UNKNOWN' || item.reason === 'STORY_READY' ? 'history' : 'calendar';
    const target = item.postid ? '#social-' + section + '-' + item.time + '-' + item.postid : '#social-accounts';
    navigate(target);
  }
  function navigate(target: string) {
    setOpen(false);
    if (pathname !== '/social-media') router.push('/social-media' + target);
    else if (window.location.hash === target) window.dispatchEvent(new Event('hashchange'));
    else window.location.hash = target;
  }
  return <>
    <button type="button" className={className} title="Social notifications"
      aria-label={'Social notifications, ' + unreadIds.length + ' unread'} onClick={() => setOpen(true)}>
      <Badge count={unreadIds.length} size="small" color="var(--danger)"><Bell size={20} /></Badge>
    </button>
    <Drawer open={open} onClose={() => setOpen(false)} title="Social notifications" width={430}>
      <div className={styles.inbox}>
        <div className={styles.row}>
          <strong>{unreadIds.length} unread</strong>
          {unreadIds.length > 0 && <Button size="sm" variant="outline" disabled={read.isPending}
            onClick={() => read.mutate(unreadIds.slice(0, 500))}>
            <Check size={14} />{unreadIds.length > 500 ? 'Mark first 500 read' : 'Mark all read'}
          </Button>}
        </div>
        <small>All times are in Istanbul.</small>
        {summary.isError ? <div role="alert">Could not refresh notifications. <button type="button" onClick={() => void summary.refetch()}>Retry</button></div>
          : summary.isPending ? <p role="status">Loading notifications…</p> : !alerts.length && !followups.length && <p>No current alerts.</p>}
        {read.isError && <p role="alert">Could not mark notifications read. Try again.</p>}
        {followups.map(item => <article key={item.id} data-unread={!item.read}>
          <div className={styles.row}><strong>{names[item.platform]} · Guest inquiry</strong>
            {!item.read && <button type="button" disabled={read.isPending} onClick={() => read.mutate([item.id])}>Mark read</button>}
          </div>
          <b>{item.stage === 'QUOTED' ? 'Outstanding quote' : 'Unanswered inquiry'} · <bdi>{item.guest}</bdi></b>
          <small>Due {date.format(item.time)}</small>
          <button type="button" onClick={() => navigate('#social-inquiry-' + item.threadkey)}>View follow-up</button>
        </article>)}
        {[...unread, ...alerts.filter(item => item.read)].map(item => <article key={item.id} data-unread={!item.read}>
          <div className={styles.row}><strong>{item.reason === 'SCHEDULE_STAY' ? 'Stay promotion' : names[item.platform]}{item.type && ' · ' + item.type.toLowerCase()}</strong>
            {!item.read && <button type="button" disabled={read.isPending} onClick={() => read.mutate([item.id])}>Mark read</button>}
          </div>
          <b>{descriptions[item.reason][0]}</b>
          <small>{item.postid ? 'Post date' : item.reason === 'EXPIRING' ? 'Expires' : 'Since'} · {date.format(item.time)}</small>
          <p>{descriptions[item.reason][1]}</p>
          <button type="button" onClick={() => visit(item)}>{item.reason === 'STORY_READY' ? 'Finish Story' : item.postid ? 'View post' : 'View accounts'}</button>
        </article>)}
      </div>
    </Drawer>
  </>;
}
