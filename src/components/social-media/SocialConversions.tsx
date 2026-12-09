'use client';

import { useState } from 'react';
import { Card, CardContent, CardTitle } from '@/components/ui';
import type { useSocialConversions } from '@/hooks/api';
import type { SocialConversion } from '@/types';
import { publicationFormat } from './analyticsMetrics';
import { matchesCampaign, useCampaigns } from './SocialCampaigns';
import { villaTime } from './PublishingSchedule';
import styles from './SocialAnalytics.module.css';

const channels = { INSTAGRAM: 'Instagram', FACEBOOK: 'Facebook' };
const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });
const count = new Intl.NumberFormat('en');
const columns = ['Visits', 'Date searches', 'Inquiries', 'Checkout starts', 'Paid bookings', 'Conversion', 'Revenue'];
const by = { campaign: 'Campaign', platform: 'Channel', post: 'Post & channel' };
type Group = keyof typeof by;

function summarize(rows: SocialConversion[]) {
  const sums = { visits: 0, searches: 0, inquiries: 0, checkouts: 0, bookings: 0, converted: 0 };
  const cents = new Map<string, number>();
  for (const row of rows) {
    for (const key of Object.keys(sums) as (keyof typeof sums)[]) sums[key] += row[key];
    for (const [currency, value] of Object.entries(row.revenue)) {
      cents.set(currency, (cents.get(currency) ?? 0) + Math.round(Number(value) * 100));
    }
  }
  const revenue = [...cents].sort(([a], [b]) => a.localeCompare(b)).map(([currency, value]) =>
    <div key={currency}>{(value / 100).toLocaleString('en', { style: 'currency', currency, currencyDisplay: 'code' })}</div>);
  return { ...sums, rate: sums.visits ? percent.format(sums.converted / sums.visits) : '—',
    revenue: revenue.length ? revenue : '—' };
}

type Props = { query: ReturnType<typeof useSocialConversions>; channel: string; format: string };

export function SocialConversions({ query, channel, format }: Props) {
  const { filter, list } = useCampaigns();
  const [group, setGroup] = useState<Group>('campaign');
  const rows = (query.data ?? []).filter(row => matchesCampaign(row, filter) && (!channel || row.platform === channel)
    && (!format || publicationFormat(row.type, row.platform, row.carousel) === format));
  const totals = summarize(rows);
  const groups = new Map<string, SocialConversion[]>();
  for (const row of rows) {
    const key = group === 'campaign' ? row.campaignid ?? 'none' :
      group === 'platform' ? row.platform : row.postid + row.platform;
    const items = groups.get(key) ?? [];
    items.push(row);
    groups.set(key, items);
  }

  return <Card><CardContent className={styles.panel}>
    <div className={styles.heading}>
      <CardTitle>Booking conversions</CardTitle>
      <label>Group by <select value={group} onChange={event => setGroup(event.target.value as Group)}>
        {Object.entries(by).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
      </select></label>
    </div>
    {query.isError && <p className={styles.notice} role="alert">
      {query.data ? 'Could not refresh booking conversions. Showing the last results.' : 'Booking conversions are unavailable. Try refreshing.'}
    </p>}
    {query.isPending ? <p role="status">Loading booking conversions…</p> : !rows.length ?
      query.data && <p className={styles.notice}>No tracked visits for these posts yet. Add a booking link when creating a post
        or copy one from History to use in your bio or Story.</p> :
      <>
        <dl className={styles.metrics}>
          <div><dt>Website visits</dt><dd>{count.format(totals.visits)}</dd><small>From tracked links</small></div>
          <div><dt>Paid bookings</dt><dd>{count.format(totals.bookings)}</dd><small>Confirmed or completed</small></div>
          <div><dt>Conversion rate</dt><dd>{totals.rate}</dd><small>{count.format(totals.converted)} visits with a paid booking</small></div>
          <div><dt>Revenue</dt><dd className={styles.revenue}>{totals.revenue}</dd><small>By payment currency</small></div>
        </dl>
        <div className={styles.scroll} role="region" aria-label="Booking conversions by source" tabIndex={0}>
          <table>
            <thead><tr>{[by[group], ...columns].map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
            <tbody>{[...groups].map(([key, items]) => {
              const row = items[0];
              const result = summarize(items);
              const campaign = key === 'none' ? 'No campaign' : list.data?.find(item => item.id === key)?.name ?? 'Campaign ' + key.slice(0, 8);
              const values = [result.visits, result.searches, result.inquiries, result.checkouts, result.bookings];
              return <tr key={key}>
                <th scope="row"><div className={styles.source}>{group === 'campaign' ? campaign : group === 'platform' ?
                  channels[row.platform] : <>
                    <strong>{row.caption.trim().slice(0, 70) || publicationFormat(row.type, row.platform, row.carousel)}</strong>
                    <small>{channels[row.platform]} · {villaTime(row.sentat)}</small>
                  </>}</div></th>
                {values.map((value, i) => <td key={columns[i]} data-label={columns[i]}>{count.format(value)}</td>)}
                <td data-label="Conversion">{result.rate}</td>
                <td data-label="Revenue"><div>{result.revenue}</div></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      </>}
    <small>Only visits with analytics consent count. Each visit counts once per action. Conversion is the share of visits
      with a booking created within 30 minutes and paid successfully. A different tracked link starts a new visit.
      Cancelled bookings are excluded. Results follow each post’s current campaign.</small>
  </CardContent></Card>;
}
