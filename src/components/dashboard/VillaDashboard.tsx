'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { App } from 'antd';
import { CalendarDays, MapPin, Plus, RefreshCw, TriangleAlert } from 'lucide-react';
import { CreateManualBookingDrawer } from '@/components/bookings/CreateManualBookingDrawer';
import { Button } from '@/components/ui/Button';
import { useCurrentUser, useAllVillaBookings } from '@/hooks/api';
import type { VillaAdminUser, VillaBookingSummaryView as Stay } from '@/types';
import villaPhoto from '../../../assets/animation/home-login.jpg';
import { villaTimeZone, villaToday } from '@/lib/date-utils';
import { displayDate } from './overview';
import { Performance } from './Performance';
import { StayCalendar } from './StayCalendar';
import { BookingList } from './BookingList';
import styles from './Dashboard.module.css';

function dailySummary(stays: Stay[], today: string) {
  const confirmed = stays.filter(stay => stay.status === 'CONFIRMED');
  const arrival = confirmed.filter(stay => stay.startdate >= today)
    .sort((a, b) => a.startdate.localeCompare(b.startdate))[0];
  const departure = confirmed.find(stay => stay.enddate === today);
  if (departure && arrival?.startdate === today) return 'Turnover today · Check-out and check-in scheduled';
  if (departure) return 'Check-out today · No arrivals scheduled today';
  if (arrival?.startdate === today) return `Check-in today · ${partySize(arrival)}`;
  const current = confirmed.find(stay => stay.startdate < today && stay.enddate > today);
  if (current) return `${partySize(current)} in residence · Check-out on ${displayDate(current.enddate)}`;
  if (arrival) return `Next check-in on ${displayDate(arrival.startdate)} · ${partySize(arrival)}`;
  return 'No upcoming check-ins confirmed.';
}

function partySize(stay: Stay) {
  return `${stay.numberofguests} ${stay.numberofguests === 1 ? 'guest' : 'guests'}`;
}

export function VillaDashboard() {
  const { data: user } = useCurrentUser();
  const villa = (user as VillaAdminUser | undefined)?.villa;
  const { data, isFetching, isError, refetch } = useAllVillaBookings(villa?.id);
  const { message } = App.useApp();
  const [creating, setCreating] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const today = villaToday(now);
  const hour = Number(now.toLocaleTimeString('en-GB', { hour: '2-digit', timeZone: villaTimeZone }));
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const name = user?.personalinfo.firstname;
  const location = villa?.publicinfo?.location || 'Kalkan, Türkiye';

  return (
    <div className={styles.dashboard}>
      <section className={styles.hero}>
        <Image src={villaPhoto} alt="" fill sizes="(max-width: 1000px) 100vw, 85vw"
          loading="eager" placeholder="blur" className={styles.photo} />
        <div className={styles.welcome}>
          <div className={styles.location}>
            <MapPin size={14} /> {villa?.publicinfo?.name || 'Villa Ekinoks'} <span>·</span> <span lang="tr">{location}</span>
          </div>
          <h2>{greeting}{name && `, ${name}`}</h2>
          <p>{data ? dailySummary(data, today) : 'Your villa at a glance'}</p>
          <div className={styles.actions}>
            <Button disabled={!villa?.id} onClick={() => setCreating(true)} className={styles.create}>
              <Plus size={17} /> New booking
            </Button>
            {villa && <Link href="/my-checkouts">My checkouts</Link>}
            {villa && <Link href="/inspection-inventory">Inspection inventory</Link>}
            <Link href="/calendar"><CalendarDays size={16} /> View calendar</Link>
          </div>
        </div>
      </section>

      {(isError || (user && !villa?.id)) && (
        <div className={styles.alert} role="alert">
          <TriangleAlert size={18} />
          {!villa?.id ? 'No villa is linked to this account.' : data
            ? 'Refresh failed. Showing the last available bookings.' : 'Could not load bookings.'}
          {villa?.id && <button onClick={() => refetch()} disabled={isFetching}>Try again</button>}
        </div>
      )}
      {!data && !isError && (!user || villa?.id) && (
        <div className={styles.loading} role="status"><RefreshCw size={18} /> Loading villa overview…</div>
      )}
      {data && (
        <>
          <Performance key={villa?.id} stays={data} today={today}
            refreshing={isFetching} onRefresh={() => refetch()}>
            <StayCalendar today={today} stays={data} />
          </Performance>
          <BookingList stays={data} today={today} />
        </>
      )}
      <CreateManualBookingDrawer isOpen={creating} onClose={() => setCreating(false)} onSuccess={() => {
        setCreating(false);
        message.success('Booking created');
      }} />
    </div>
  );
}
