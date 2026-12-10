'use client';

import { useState } from 'react';
import dayjs from 'dayjs';
import { Facebook, Instagram } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { usePostingTimes } from '@/hooks/api';
import type { SocialPlatform, SocialPostingSample } from '@/types';
import { formats, publicationFormat } from './analyticsMetrics';
import { matchesCampaign, useCampaigns } from './SocialCampaigns';
import { clockHour, nextSlot, postingPattern, rateLabel, sampleRate, weekdays } from './postingPatterns';
import styles from './PostingTimes.module.css';

const channels = { INSTAGRAM: 'Instagram', FACEBOOK: 'Facebook' };
const platforms = Object.keys(channels) as SocialPlatform[];
const hours = Array.from({ length: 24 }, (_, i) => i);
const minimum = 'Compare at least two time slots, each with posts in three different weeks. Tied rates give no suggestion.';

function Heatmap({ samples, platform }: { samples: SocialPostingSample[]; platform: SocialPlatform }) {
  const [index, setIndex] = useState<number>();
  const { slots, best, max } = postingPattern(samples);
  const selected = (index == null ? undefined : slots.get(index)) ?? best ?? slots.values().next().value;
  if (!samples.length) return <p className={styles.empty}>
    No comparable {channels[platform]} posts yet. A first-day reading needs positive reach and reported counts for reactions and comments. Posts first synced after 26 hours cannot qualify.
  </p>;
  return <>
    <div className={styles.callout}>
      {best ? <><strong>{weekdays[best.weekday]} at {clockHour(best.hour)} · {rateLabel(best.rate)} engagement</strong>
        <small>Highest qualifying rate, based on {best.count} posts in {best.weeks} weeks. {minimum}</small></> :
        <><strong>No clear best time yet</strong><small>{minimum}</small></>}
    </div>
    <div className={styles.scroll} tabIndex={0} role="region" aria-label={channels[platform] + ' engagement by weekday and hour'}>
      <div className={styles.grid}>
        <span />{hours.map(hour => <span key={hour}>{String(hour).padStart(2, '0')}</span>)}
        {weekdays.map((day, weekday) => <div key={day} className={styles.week}>
          <span>{day}</span>
          {hours.map(hour => {
            const i = weekday * 24 + hour;
            const slot = slots.get(i);
            if (!slot) return <span key={i} className={styles.blank} />;
            const label = `${day} ${clockHour(hour)} · ${rateLabel(slot.rate)} · ${slot.count} posts`;
            return <button type="button" key={i} aria-label={label} title={label}
              aria-pressed={selected?.index === i} onClick={() => setIndex(i)}
              data-level={slot.rate === 0 ? 0 : Math.ceil(slot.rate / max * 4)} />;
          })}
        </div>)}
      </div>
    </div>
    <div className={styles.legend}>
      <small><i /> No data</small><small>Lower {[0, 1, 2, 3, 4].map(i => <i key={i} data-level={i} />)} Higher</small>
    </div>
    {selected && <div className={styles.detail} aria-live="polite">
      <strong>{weekdays[selected.weekday]} · {clockHour(selected.hour)}</strong>
      <span>{rateLabel(selected.rate)} engagement</span>
      <small>{selected.count} {selected.count === 1 ? 'post' : 'posts'} across {selected.weeks} {selected.weeks === 1 ? 'week' : 'weeks'}</small>
    </div>}
    <strong>First-day engagement by format</strong>
    <div className={styles.formats}>
      {formats.map(format => {
        const group = samples.filter(s => publicationFormat(s.type, platform, s.carousel) === format);
        const rate = sampleRate(group);
        return rate != null && <div key={format}><small>{format}</small><b>{rateLabel(rate)}</b>
          <small>{group.length} {group.length === 1 ? 'post' : 'posts'}</small></div>;
      })}
    </div>
  </>;
}

type MapProps = {
  query: ReturnType<typeof usePostingTimes>;
  source: string;
  channel: string;
  format: string;
  from: number;
  until: number;
};

export function BestTimes({ query, source, channel, format, from, until }: MapProps) {
  const { filter } = useCampaigns();
  const [choice, setChoice] = useState<SocialPlatform>('INSTAGRAM');
  const platform = platforms.find(p => p === channel) ?? choice;
  const samples = (query.data ?? []).filter(s =>
    (!source || (source === 'direct') === !!s.direct) && matchesCampaign(s, filter) &&
    s.platform === platform && s.sentat >= from && s.sentat < until &&
    (!format || publicationFormat(s.type, platform, s.carousel) === format));
  return <Card><CardContent className={styles.panel}>
    <div className={styles.heading}>
      <CardTitle>Best time to post</CardTitle>
      {!channel && <div className={styles.tabs}>{platforms.map(p => {
        const Icon = p === 'INSTAGRAM' ? Instagram : Facebook;
        return <button type="button" key={p} onClick={() => setChoice(p)} aria-pressed={platform === p}>
          <Icon size={14} /> {channels[p]}
        </button>;
      })}</div>}
    </div>
    <small>{channels[platform]} · Istanbul time · Engagement measured 24–26 hours after publication.
      {query.isSuccess && samples.length > 0 && ` ${samples.length} comparable ${samples.length === 1 ? 'post' : 'posts'}. Select a colored cell for details.`}</small>
    {query.isError ? <div className={styles.heading}>Posting history is unavailable.
      <Button variant="outline" size="sm" type="button" onClick={() => void query.refetch()}>Retry</Button></div>
      : query.isPending ? <small>Loading history…</small> :
        <Heatmap key={platform + source + format + from + filter} samples={samples} platform={platform} />}
    {query.isSuccess && until - from < 14 * 86_400_000 &&
      <small>Choose 30 or 90 days above to compare the same weekday across several weeks.</small>}
  </CardContent></Card>;
}

type SuggestionProps = {
  villaid: string;
  instagram: boolean;
  facebook: boolean;
  min: string;
  selected: string;
  change: (value: string) => void;
};

export function TimeSuggestions({ villaid, instagram, facebook, min, selected, change }: SuggestionProps) {
  const query = usePostingTimes(villaid);
  const selectedChannels = platforms.filter(p => p === 'INSTAGRAM' ? instagram : facebook);
  const options = selectedChannels.map(platform => ({
    platform, best: postingPattern((query.data ?? []).filter(sample => sample.platform === platform)).best,
  }));
  return <div className={styles.suggestions}>
    <strong>Suggested times · Istanbul</strong>
    {query.isPending ? <small>Looking up past posts…</small> : query.isError ?
      <small>Posting history is unavailable. You can still choose a time manually.</small> :
      <>
        {options.map(({ platform, best }) => {
          if (!best) return <small key={platform}>{channels[platform]} · No clear best time yet.</small>;
          const value = nextSlot(best, min, selected);
          return <div key={platform} className={styles.heading}>
            <div>{channels[platform]} · {dayjs.utc(value).format('ddd, D MMM YYYY · HH:mm')}
              <small>{rateLabel(best.rate)} first-day engagement across {best.count} posts</small></div>
            <Button type="button" variant="outline" size="sm" disabled={value === selected}
              onClick={() => change(value)}>{value === selected ? 'Selected' : 'Use time'}</Button>
          </div>;
        })}
        <small>Based on 90 days of posts across all formats. {options.some(item => !item.best) && minimum}
          {selectedChannels.length > 1 && ' The chosen time applies to both channels.'}</small>
      </>}
  </div>;
}
