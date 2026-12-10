'use client';

import { useState } from 'react';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { Modal } from 'antd';
import { Button } from '@/components/ui/Button';
import { useSocialHistory } from '@/hooks/api';
import { villaTimeZone } from '@/lib/date-utils';
import type { SocialInsights } from '@/types';
import { engagement } from './analyticsMetrics';
import type { PerformanceRow } from './analyticsMetrics';
import { captionFor } from './socialText';
import { rateLabel } from './postingPatterns';
import { villaTime } from './PublishingSchedule';
import styles from './PerformanceHistory.module.css';

dayjs.extend(utc);
dayjs.extend(timezone);

const hour = 3_600_000;
const axisDate = (instant: number) => dayjs(instant).tz(villaTimeZone).format('D MMM · HH:mm');
const names = {
  reach: 'Reach', views: 'Views / plays', reactions: 'Likes / reactions',
  comments: 'Comments', shares: 'Shares', saves: 'Saves', rate: 'Engagement rate',
};
type Metric = keyof typeof names;
const keys = Object.keys(names) as Metric[];

function metricValue(metrics: SocialInsights, key: Metric) {
  return key === 'rate' ? engagement([{ metrics }]).value : metrics[key];
}

function label(value: number | null, key: Metric) {
  if (value == null) return '—';
  return key === 'rate' ? rateLabel(value) : value.toLocaleString('en');
}

function GrowthChart({ data, sent, metric }: { data: SocialInsights[]; sent: number; metric: Metric }) {
  const [position, setPosition] = useState<number>();
  const readings = data.flatMap(item => {
    const value = metricValue(item, metric);
    return value == null ? [] : [{ value, age: (item.checkedat - sent) / hour, checkedat: item.checkedat }];
  });
  if (!readings.length) return <p>No recorded values for this metric yet.</p>;
  const first = readings[0];
  const index = Math.min(position ?? readings.length - 1, readings.length - 1);
  const current = readings[index];
  const max = Math.max(...readings.map(item => item.value));
  const last = readings[readings.length - 1];
  const delta = current.value - first.value;
  const x = (age: number) => 10 + 540 * (age - first.age) / (last.age - first.age || 1);
  const y = (value: number) => 148 - 136 * value / (max || 1);
  return <div className={styles.chart}>
    <div className={styles.reading} aria-live="polite">
      <div><b>{label(current.value, metric)}</b>
        {index > 0 && <span>{delta > 0 ? '+' : ''}{metric === 'rate' ? (delta * 100).toFixed(2) + ' percentage points' :
          label(delta, metric)} since first reading</span>}</div>
      <small>{villaTime(current.checkedat)}</small>
    </div>
    {readings.length === 1 ? <small>One reading so far. The chart starts with the next daily reading.</small> : <>
      <div className={styles.plot}>
        <div><small>{max ? label(max, metric) : ''}</small><small>0</small></div>
        <svg viewBox="0 0 560 160" role="img" aria-label={names[metric] + ' from ' + label(first.value, metric) + ' to ' + label(last.value, metric)}>
          {[12, 80, 148].map(line => <line key={line} x1="10" x2="550" y1={line} y2={line} stroke="var(--line)" />)}
          {readings.map((item, i) => {
            const prev = readings[i - 1];
            const consecutive = prev && Math.floor(item.age / 24) === Math.floor(prev.age / 24) + 1;
            return <g key={item.checkedat}>
              {consecutive && <line x1={x(prev.age)} y1={y(prev.value)} x2={x(item.age)} y2={y(item.value)}
                stroke="var(--olive)" strokeWidth={2.5} />}
              <circle cx={x(item.age)} cy={y(item.value)} r={3} fill="var(--olive)" />
            </g>;
          })}
          <circle cx={x(current.age)} cy={y(current.value)} r={6} stroke="white" strokeWidth={2} fill="var(--olive-dark)" />
          {readings.map((item, i) => <circle key={item.checkedat} cx={x(item.age)} cy={y(item.value)} r={9}
            fill="transparent" onClick={() => setPosition(i)}><title>{villaTime(item.checkedat)} · {label(item.value, metric)}</title></circle>)}
        </svg>
        <div className={styles.dates}><small>{axisDate(first.checkedat)}</small><small>{axisDate(last.checkedat)}</small></div>
      </div>
      <label className={styles.scrub}>Reading {index + 1} of {readings.length}
        <input type="range" min={0} max={readings.length - 1} step={1} value={index}
          aria-valuetext={villaTime(current.checkedat) + ' · ' + label(current.value, metric)}
          onChange={event => setPosition(Number(event.target.value))} />
      </label>
      <small>Move the slider to inspect readings. Gaps indicate missing days.</small>
    </>}
  </div>;
}

function Timeline({ data, row }: { data: SocialInsights[]; row: PerformanceRow }) {
  const fields = keys.filter(key => key !== 'saves' || row.platform === 'INSTAGRAM');
  const [metric, setMetric] = useState<Metric>(() => fields.find(key => data.some(item => metricValue(item, key) != null)) ?? 'reach');
  const milestones = [1, 3, 7].map(day => {
    const target = row.time + day * 24 * hour;
    return data.find(item => item.checkedat >= target && item.checkedat <= target + 2 * hour);
  });
  return <>
    <label className={styles.select}>Daily performance
      <select value={metric} onChange={event => setMetric(event.target.value as Metric)}>
        {fields.map(key => <option key={key} value={key}>{names[key]}</option>)}
      </select>
    </label>
    <GrowthChart key={metric} data={data} sent={row.time} metric={metric} />
    <table>
      <thead><tr><th scope="col">Milestones</th>{['24 hours', '3 days', '7 days'].map((name, i) =>
        <th key={name} scope="col" title={milestones[i] ? villaTime(milestones[i].checkedat) : undefined}>{name}</th>)}</tr></thead>
      <tbody>{fields.map(key => <tr key={key}><th scope="row">{names[key]}</th>
        {milestones.map((item, i) => <td key={i}>{item ? label(metricValue(item, key), key) : '—'}</td>)}
      </tr>)}</tbody>
    </table>
    <small>Milestones use readings taken within two hours after each mark. A dash means the reading or metric is unavailable.</small>
  </>;
}

export function PerformanceHistory({ villaid, row, close }: { villaid: string; row: PerformanceRow; close: () => void }) {
  const history = useSocialHistory(villaid, row.id, row.platform);
  return <Modal open title="Performance history" width={680} onCancel={close} footer={null}>
    <div className={styles.body}>
      <div>
        <strong>{row.platform === 'INSTAGRAM' ? 'Instagram' : 'Facebook'} · {row.format}</strong>
        <small>Published {villaTime(row.time)}</small>
        {row.direct && <small>Daily history starts when this post was first synced. Earlier readings are unavailable.</small>}
        <p dir="auto">{captionFor(row.post, row.platform) || 'No caption'}</p>
      </div>
      {history.isPending ? <p role="status">Loading readings…</p> :
        history.isError ? <div role="alert">Could not load performance history.{' '}
          <Button type="button" size="sm" variant="outline" onClick={() => void history.refetch()}>Retry</Button></div> :
        history.data?.length ? <Timeline data={history.data} row={row} /> :
          <p>No saved readings yet. Collection runs daily for the first 90 days while this account is connected and metrics are available. Earlier days cannot be reconstructed.</p>}
    </div>
  </Modal>;
}
