'use client';

import { useState } from 'react';
import { Drawer, Modal, Popconfirm, notification } from 'antd';
import { isAxiosError } from 'axios';
import dayjs, { type Dayjs } from 'dayjs';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { CreateManualBookingDrawer } from '@/components/bookings/CreateManualBookingDrawer';
import { useChannelFeeds } from '@/hooks/api';
import { authApi, channelFeedsApi } from '@/lib/services';
import type { CalendarFocus } from '@/lib/calendar-utils';
import type { ChannelBookingSource, ChannelFeed } from '@/types';
import { CalendarManagementPage } from './CalendarManagementPage';
import styles from './ChannelCalendars.module.css';

const channels = ['Booking.com', 'Airbnb', 'Vrbo'];
const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function FeedMonth({ feed, month, changeMonth }: { feed: ChannelFeed; month: Dayjs; changeMonth: (month: Dayjs) => void }) {
  const start = month.startOf('month');
  const offset = (start.day() + 6) % 7;
  const blocks = Object.values(feed.blocks);
  return <section className={styles.month} aria-label={feed.channel + ' calendar'}>
    <div className={styles.row}>
      <Button variant="outline" aria-label="Previous month" onClick={() => changeMonth(month.subtract(1, 'month'))}>‹</Button>
      <h2>{month.format('MMMM YYYY')}</h2>
      <Button variant="outline" aria-label="Next month" onClick={() => changeMonth(month.add(1, 'month'))}>›</Button>
      <Button variant="outline" onClick={() => changeMonth(dayjs())}>Today</Button>
    </div>
    <p role="status">{feed.failed && 'Refresh failed. Showing the saved calendar. '}Last refreshed {new Date(feed.refreshed).toLocaleString()}.</p>
    <div className={styles.grid}>
      {week.map(day => <strong key={day}>{day}</strong>)}
      {Array.from({ length: offset }, (_, i) => <span key={'blank' + i} />)}
      {Array.from({ length: start.daysInMonth() }, (_, i) => {
        const date = start.date(i + 1).format('YYYY-MM-DD');
        const blocked = blocks.some(block => block.arrival <= date && date < block.departure);
        return <div key={date} className={blocked ? styles.blocked : styles.day}>
          <time dateTime={date}>{i + 1}</time>{blocked && <small>Blocked</small>}
        </div>;
      })}
    </div>
  </section>;
}

export function ChannelCalendars({ review }: { review: boolean }) {
  const villaid = authApi.getCurrentVillaAdminUser()?.villa.id ?? '';
  return <VillaCalendars key={villaid} villaid={villaid} review={review} />;
}

function VillaCalendars({ villaid, review }: { villaid: string; review: boolean }) {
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
  const month = focus ? dayjs().date(1).year(focus.year).month(focus.month) : dayjs();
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
    {feed ? <FeedMonth feed={feed} month={month} changeMonth={date => setFocus({ year: date.year(), month: date.month() })} />
      : <CalendarManagementPage initialMonth={focus} onMonthChange={setFocus} />}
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
