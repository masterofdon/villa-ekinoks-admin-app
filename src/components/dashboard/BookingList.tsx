import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronRight } from 'lucide-react';
import type { VillaBookingSummaryView as Stay } from '@/types';
import { displayDate, guestName, money } from './overview';
import ui from './Dashboard.module.css';
import styles from './BookingList.module.css';

export function BookingList({ stays, today }: { stays: Stay[]; today: string }) {
  const [filter, setFilter] = useState<'Upcoming' | 'Pending' | 'Recent'>('Upcoming');
  const pending = stays.filter(stay => stay.status === 'PENDING' && stay.enddate > today);
  const rows = filter === 'Recent'
    ? [...stays].sort((a, b) => b.timestamps.creationdate - a.timestamps.creationdate)
    : (filter === 'Pending' ? pending : stays.filter(stay => stay.status === 'CONFIRMED' && stay.enddate >= today))
      .sort((a, b) => a.startdate.localeCompare(b.startdate));
  const [limit, setLimit] = useState(5);
  return (
    <section className={`${ui.panel} ${styles.list}`}>
      <header>
        <h2 className={ui.heading}>Bookings</h2>
        <div className={styles.filters}>
          {(['Upcoming', 'Pending', 'Recent'] as const).map(option => (
            <button key={option} aria-pressed={option === filter} onClick={() => { setFilter(option); setLimit(5); }}>
              {option}{option === 'Pending' && pending.length > 0 && <span>{pending.length}</span>}
            </button>
          ))}
        </div>
        <Link href="/bookings">View all <ArrowRight size={15} /></Link>
      </header>
      {rows.length > 0 ? (
        <>
          <div className={styles.labels}>
            <span>Guest</span><span>Check-in</span><span>Check-out</span><span>Guests</span><span>Payment</span><span>Status</span>
          </div>
          {rows.slice(0, limit).map(stay => {
            const name = guestName(stay);
            const payment = stay.bookingpayment;
            const inHouse = stay.status === 'CONFIRMED' && stay.startdate <= today && stay.enddate > today;
            const paid = payment?.status === 'COMPLETED' && Number.isFinite(Number(payment.amount)) && /^[A-Z]{3}$/.test(payment.currency);
            return (
              <Link href={`/bookings/${stay.id}`} className={styles.row} key={stay.id}>
                <span className={styles.guest}>
                  <span aria-hidden>{name.split(' ').slice(0, 2).map(word => word[0]).join('').toUpperCase()}</span>
                  <strong>{name}</strong>
                </span>
                <span className={styles.dates}>
                  <span>{displayDate(stay.startdate)}</span>
                  <span>{displayDate(stay.enddate)}</span>
                </span>
                <span>{stay.numberofguests}</span>
                <span>{paid ? money(Number(payment.amount), payment.currency) : payment?.status.toLowerCase() || '—'}</span>
                <span className={styles.status} data-status={stay.status}>{inHouse ? 'In house' : stay.status.toLowerCase()}</span>
                <ChevronRight size={16} aria-hidden />
              </Link>
            );
          })}
          {limit < rows.length && <button className={styles.more} onClick={() => setLimit(limit + 5)}>Show more</button>}
        </>
      ) : (
        <p className={styles.empty}>{filter === 'Recent' ? 'No bookings yet.' : `No ${filter.toLowerCase()} stays.`}</p>
      )}
    </section>
  );
}
