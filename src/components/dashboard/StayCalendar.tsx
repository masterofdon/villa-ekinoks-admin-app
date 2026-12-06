import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Tooltip } from 'antd';
import { BookingTag } from '@/components/calendar/BookingTag';
import { addMonths, getBookingLabel, getDaysInMonth, getFirstWeekdayOffset, MONTH_NAMES, WEEKDAY_NAMES } from '@/lib/calendar-utils';
import { formatToYYYYMMDD } from '@/lib/date-utils';
import type { VillaBookingSummaryView as Stay } from '@/types';
import { displayDate, isBooked, staysByNight } from './overview';
import ui from './Dashboard.module.css';
import styles from './StayCalendar.module.css';

export function StayCalendar({ stays, today }: { stays: Stay[]; today: string }) {
  const [offset, setOffset] = useState(0);
  const { year, month } = addMonths({ year: Number(today.slice(0, 4)), month: Number(today.slice(4, 6)) - 1 }, offset);
  const nights = staysByNight(stays, year, month);
  const start = getFirstWeekdayOffset(year, month);
  const count = getDaysInMonth(year, month);

  return (
    <section className={`${ui.panel} ${styles.calendar}`} aria-label="Booking calendar">
      <div className={styles.header}>
        <h3 className={ui.heading} aria-live="polite">{MONTH_NAMES[month]} {year}</h3>
        {offset !== 0 && <button onClick={() => setOffset(0)} className={styles.todayButton}>Today</button>}
        <button className={ui.iconButton} aria-label="Previous month" onClick={() => setOffset(offset - 1)}><ChevronLeft size={18} /></button>
        <button className={ui.iconButton} aria-label="Next month" onClick={() => setOffset(offset + 1)}><ChevronRight size={18} /></button>
      </div>
      <div className={styles.grid}>
        {WEEKDAY_NAMES.map(day => <span key={day} className={styles.weekday}>{day}</span>)}
        {Array.from({ length: count }, (_, i) => {
          const day = i + 1;
          const key = formatToYYYYMMDD(new Date(year, month, day));
          const stay = nights.get(key);
          const label = stay && `${getBookingLabel(stay)} · ${isBooked(stay) ? 'Booked' : 'Pending'}`;
          return (
            <div key={key} style={i === 0 ? { gridColumnStart: start + 1 } : undefined} className={styles.day}
              data-state={stay && (isBooked(stay) ? 'booked' : 'pending')} aria-current={key === today ? 'date' : undefined}>
              {stay ? (
                <Tooltip title={label}>
                  <Link href={`/bookings/${stay.id}`} aria-label={`${displayDate(key)}, ${label}`}>
                    {day}
                    <BookingTag booking={stay} compact />
                  </Link>
                </Tooltip>
              ) : <span>{day}</span>}
            </div>
          );
        })}
      </div>
      <div className={styles.key}>
        <span>Booked</span><span>Pending</span><span>Today</span>
      </div>
    </section>
  );
}
