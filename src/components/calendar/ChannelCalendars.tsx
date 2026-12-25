'use client';

import { useState } from 'react';
import { App, Drawer, Modal, Popconfirm } from 'antd';
import { isAxiosError } from 'axios';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { CreateManualBookingDrawer } from '@/components/bookings/CreateManualBookingDrawer';
import { useChannelFeeds } from '@/hooks/api';
import { authApi, channelFeedsApi } from '@/lib/services';
import type { CalendarFocus } from '@/lib/calendar-utils';
import type { ChannelBookingSource } from '@/types';
import { CalendarManagementPage } from './CalendarManagementPage';
import styles from './ChannelCalendars.module.css';

const channels = ['Booking.com', 'Airbnb', 'Vrbo'];
export function ChannelCalendars({ review }: { review: boolean }) {
  const villaid = authApi.getCurrentVillaAdminUser()?.villa.id ?? '';
  return <VillaCalendars key={villaid} villaid={villaid} review={review} />;
}

function VillaCalendars({ villaid, review }: { villaid: string; review: boolean }) {
  const { notification } = App.useApp();
  const router = useRouter();
  const client = useQueryClient();
  const query = useChannelFeeds(villaid);
  const feeds = query.data ?? [];
  const [selected, select] = useState('');
  const [manage, setManage] = useState(false);
  const [channel, setChannel] = useState(channels[0]);
  const [url, setUrl] = useState('');
  const [source, setSource] = useState<ChannelBookingSource>();
  const [focus, setFocus] = useState<CalendarFocus>();
  const feed = feeds.find(item => item.id === selected);
  const pending = feeds.flatMap(item => Object.entries(item.blocks)
    .filter(([, block]) => !block.reviewed)
    .map(([blockkey, block]) => ({ feedid: item.id, blockkey, channel: item.channel, ...block })))
    .sort((a, b) => a.arrival.localeCompare(b.arrival));
  const refresh = () => client.invalidateQueries({ queryKey: ['channel-feeds', villaid] });
  const action = useMutation({
    mutationFn: (operation: () => Promise<unknown>) => operation(),
    onSuccess: refresh,
    onError: (error) => notification.error({ message: isAxiosError(error)
      ? error.response?.data?.message || 'Calendar update failed. Please try again.' : 'Calendar update failed.' }),
  });
  const available = channels.filter(name => !feeds.some(item => item.channel === name));
  const nextChannel = available.includes(channel) ? channel : available[0];
  return <div className={styles.page}>
    <div className={styles.row}>
      <label>Calendar <select value={feed?.id ?? ''} onChange={event => select(event.target.value)}>
        <option value="">Ekinoks</option>
        {feeds.map(item => <option key={item.id} value={item.id}>{item.channel}</option>)}
      </select></label>
      <Button variant="outline" onClick={() => setManage(true)} disabled={!villaid}>Manage feeds</Button>
      <Button variant="outline" onClick={() => router.push('/calendar?review=1')}>Review blocks ({pending.length})</Button>
    </div>
    {query.isError && <p role="alert">Couldn’t load channel calendars. <button onClick={() => query.refetch()}>Retry</button></p>}
    <CalendarManagementPage key={feed?.id ?? 'ekinoks'} feed={feed} initialMonth={focus} onMonthChange={setFocus} />
    <Modal open={manage} title="Calendar feeds" footer={null} onCancel={() => { setManage(false); setUrl(''); }}>
      <div className={styles.stack}>
        {query.isLoading && <p role="status">Loading connected calendars…</p>}
        {query.isError && <div role="alert">
          <p>Couldn’t load connected calendars from the Ekinoks API.</p>
          <Button type="button" size="sm" variant="outline" disabled={query.isFetching}
            onClick={() => void query.refetch()}>{query.isFetching ? 'Retrying…' : 'Retry'}</Button>
        </div>}
        {feeds.map(item => <div key={item.id} className={styles.row}>
          <strong>{item.channel}</strong>
          <span>{item.failed ? 'Refresh failed' : 'Connected'}</span>
          <Popconfirm title={'Disconnect ' + item.channel + '?'} description="Removes this feed and its alerts. Existing Ekinoks bookings stay in your calendar."
            onConfirm={() => action.mutate(() => channelFeedsApi.disconnect(villaid, item.id))}>
            <Button size="sm" variant="outline" disabled={action.isPending}>Disconnect</Button>
          </Popconfirm>
        </div>)}
        {nextChannel && <form className={styles.stack} onSubmit={event => {
          event.preventDefault();
          action.mutate(() => channelFeedsApi.connect(villaid, nextChannel, url.trim()), { onSuccess: () => setUrl('') });
        }}>
          <label>Channel <select value={nextChannel} onChange={event => setChannel(event.target.value)}>
            {available.map(name => <option key={name}>{name}</option>)}
          </select></label>
          <label>Private calendar export URL
            <Input required type="url" autoComplete="off" value={url} onChange={event => setUrl(event.target.value)} />
          </label>
          <Button type="submit" disabled={query.isLoading || query.isError || action.isPending}>Connect feed</Button>
        </form>}
      </div>
    </Modal>
    <Drawer open={review && !source} title="Review blocked dates" width={500} onClose={() => router.replace('/calendar')}>
      {query.isLoading ? <p>Loading blocks…</p> : query.isError ? <p>Couldn’t load blocked dates.</p> :
        !pending.length && <p>No blocked dates awaiting review.</p>}
      {pending.map(item => <section key={item.feedid + item.blockkey} className={styles.review}>
        <strong>{item.channel}</strong>
        <p>{item.arrival} to {item.departure} (checkout)</p>
        <div className={styles.row}>
          <Button size="sm" onClick={() => setSource(item)}>Add manual booking</Button>
          <Button size="sm" variant="outline" disabled={action.isPending}
            onClick={() => action.mutate(() => channelFeedsApi.dismiss(villaid, item.feedid, item.blockkey))}>Dismiss</Button>
        </div>
      </section>)}
    </Drawer>
    {source && <CreateManualBookingDrawer isOpen source={source} onClose={() => setSource(undefined)}
      onSuccess={() => { setSource(undefined); void refresh(); notification.success({ message: 'Booking added to Ekinoks' }); }} />}
  </div>;
}
