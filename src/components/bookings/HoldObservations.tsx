'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ScanEye } from 'lucide-react';
import { useHoldObservations } from '@/hooks/api';
import { formatDateTime, formatDisplayDate } from '@/lib/date-utils';
import type { HoldReview } from '@/types';
import { Button } from '@/components/ui/Button';
import styles from './HoldObservations.module.css';

function breakdown(row: HoldReview) {
  const { networkpoints, browserpoints, expiredpoints, overlappoints, nightpoints, paidpoints } = row.points;
  const reasons: string[] = [];
  function add(points: number, label: string) {
    if (points) reasons.push(`${points > 0 ? '+' : ''}${points} · ${label}`);
  }
  add(networkpoints, `${row.networkaccounts} emails on one IP in 24 hours`);
  add(browserpoints, `${row.browseraccounts} emails in one browser in 24 hours`);
  add(expiredpoints, `${row.expiredholds} expired holds in this browser in 7 days`);
  add(overlappoints, 'Overlapping dates held under another email in this browser in 7 days');
  add(nightpoints, `${row.linkednights} distinct nights held across emails in this browser in 7 days`);
  add(paidpoints, 'Previous paid booking at this villa');
  return reasons;
}

function Observation({ row }: { row: HoldReview }) {
  const reasons = breakdown(row);
  return (
    <li className={styles.row}>
      <div className={styles.identity}>
        <strong className={row.score >= 40 ? styles.high : styles.score}>Risk {row.score}</strong>
        <Link href={`/bookings/${row.bookingid}`}>{row.bookingcode}</Link>
        <span>{row.status.toLowerCase()}</span>
      </div>
      <div>
        {formatDisplayDate(row.startdate)} – {formatDisplayDate(row.enddate)}
        <p>Observed {formatDateTime(row.observedat)}</p>
      </div>
      <div>
        {reasons.length ? reasons.map(reason => <div key={reason}>{reason}</div>) : 'No scoring signals matched'}
        <p>IP {row.networkaccounts ? 'available' : 'unavailable'} · Browser {row.browseraccounts ? 'available' : 'unavailable'}</p>
      </div>
    </li>
  );
}

export function HoldObservations() {
  const { data, isLoading, isError, refetch, isFetching } = useHoldObservations();
  const [minimum, setMinimum] = useState(0);
  const [limit, setLimit] = useState(10);
  const rows = data?.items ?? [];
  const flagged = rows.filter(row => row.score >= 20).length;
  const visible = rows.filter(row => row.score >= minimum);
  return (
    <details className={styles.panel}>
      <summary>
        <ScanEye size={19} aria-hidden />
        <strong>Hold risk</strong>
        <span className={styles.mode}>Observation only</span>
        <span className={styles.summary}>
          {isError ? 'Refresh failed' : isLoading ? 'Loading…' : `${flagged} flagged · ${rows.length} observed · 30 days`}
        </span>
        <ChevronDown size={18} aria-hidden />
      </summary>
      <div className={styles.body}>
        <p>Scores reflect signals when each hold was created at this villa. A score of 20 or more is flagged for review only. Scores never restrict checkout. Shared devices can link unrelated guests.</p>
        {!!rows.length && <p>Signal coverage · IP {rows.filter(row => row.networkaccounts).length}/{rows.length} · Browser {rows.filter(row => row.browseraccounts).length}/{rows.length}</p>}
        {data && !data.persistentKey && <p role="status">Temporary matching key. Matches may be missed after restarts or across servers.</p>}
        {isError && <p role="alert">Could not refresh observations. Booking management is still available.</p>}
        <div className={styles.controls}>
          <label>Minimum score
            <select value={minimum} onChange={event => { setMinimum(Number(event.target.value)); setLimit(10); }}>
              <option value="0">All holds</option>
              <option value="20">20+ flagged</option>
              <option value="40">40+</option>
              <option value="60">60+</option>
            </select>
          </label>
          <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>Refresh</Button>
        </div>
        {data && !visible.length && <p>{rows.length ? 'No holds match this score.' : 'No holds observed in the last 30 days.'}</p>}
        <ul>{visible.slice(0, limit).map(row => <Observation key={row.bookingid} row={row} />)}</ul>
        {visible.length > limit && <Button variant="outline" onClick={() => setLimit(limit + 10)}>Show more ({visible.length - limit} remaining)</Button>}
      </div>
    </details>
  );
}
