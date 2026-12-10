'use client';

import { useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { Sparkles } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { useCaptionKey, usePerformanceRecommendations } from '@/hooks/api';
import type { PerformanceEvidence, PlanFormat, PlannerSuggestion, RecommendationGoal, SocialCaptionKey,
  SocialPlatform, SocialRecommendations } from '@/types';
import { CaptionKeyEditor } from './CaptionKeyEditor';
import { villaTime } from './PublishingSchedule';
import styles from './SocialAnalytics.module.css';

export type RecommendationReport = {
  from: number;
  until: number;
  days: number;
  channel: string;
  format: string;
  campaignid: string;
  goal: RecommendationGoal;
  data: SocialRecommendations;
};

type Props = Pick<RecommendationReport, 'from' | 'until' | 'days' | 'channel' | 'format' | 'campaignid'> & {
  report?: RecommendationReport;
  onReport: (report: RecommendationReport) => void;
  villaid: string;
  onPlan: (idea: PlannerSuggestion) => void;
};

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

function label(row: PerformanceEvidence) {
  return (row.platform === 'INSTAGRAM' ? 'Instagram' : 'Facebook') + ' · ' + row.format[0] + row.format.slice(1).toLowerCase();
}

function score(row: PerformanceEvidence, goal: RecommendationGoal) {
  const value = number.format(row.score);
  if (goal === 'REACH') return value + ' average reach per post';
  if (goal === 'ENGAGEMENT') return value + '% engagement by reach';
  return value + '% of visits led to a paid booking';
}

function Evidence({ rows, goal }: { rows: PerformanceEvidence[]; goal: RecommendationGoal }) {
  const bookings = goal === 'BOOKINGS';
  const columns = bookings ? ['Posts', 'Visits', 'Searches', 'Inquiries', 'Checkouts started', 'Converted visits', 'Paid bookings'] :
    ['Posts', 'Summed reach', 'Reactions + comments'];
  return <details className={styles.evidence}>
    <summary>View all data used</summary>
    <div className={styles.scroll}>
      <table>
        <thead><tr><th>Channel &amp; format</th>{columns.map(column => <th key={column}>{column}</th>)}</tr></thead>
        <tbody>{rows.map(row => {
          const values = bookings ? [row.posts, row.visits, row.searches, row.inquiries, row.checkouts, row.converted, row.bookings] :
            [row.posts, row.reach, row.interactions];
          return <tr key={label(row)}><th scope="row">{label(row)}<br /><small>{score(row, goal)}</small></th>
            {values.map((value, i) => <td key={columns[i]} data-label={columns[i]}>{value == null ? '—' : number.format(value)}</td>)}
          </tr>;
        })}</tbody>
      </table>
    </div>
  </details>;
}

export function PerformanceRecommendations({ villaid, from, until, days, channel, format, campaignid, onPlan, report, onReport }: Props) {
  const previous = report?.from === from && report.until === until && report.channel === channel &&
    report.format === format && report.campaignid === campaignid ? report : undefined;
  const stories = format === 'Story';
  const [goal, setGoal] = useState<RecommendationGoal>(previous?.goal ?? (stories ? 'BOOKINGS' : 'ENGAGEMENT'));
  const [editingKey, setEditingKey] = useState<SocialCaptionKey>();
  const key = useCaptionKey(villaid);
  const generate = usePerformanceRecommendations(villaid);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const { error, isPending } = generate;
  const data = previous?.goal === goal ? previous.data : undefined;
  const bookings = goal === 'BOOKINGS';

  function run() {
    if (isPending) return;
    controller.current = new AbortController();
    generate.mutate({ signal: controller.current.signal, request: {
      from, until, goal, campaignid: campaignid || undefined,
      platform: channel ? channel as SocialPlatform : undefined,
      format: format ? format.toUpperCase() as PlanFormat : undefined,
    } }, { onSuccess: result => onReport({ from, until, days, channel, format, campaignid, goal, data: result }) });
  }

  return <Card><CardContent className={styles.panel}>
    <div className={styles.heading}>
      <CardTitle>AI performance recommendations</CardTitle>
      <label>Goal
        <select value={goal} disabled={stories || isPending} onChange={event => {
          generate.reset();
          setGoal(event.target.value as RecommendationGoal);
        }}>
          <option value="ENGAGEMENT">First-day engagement</option>
          <option value="REACH">First-day reach</option>
          <option value="BOOKINGS">Paid bookings</option>
        </select>
      </label>
    </div>
    <div>
      Get up to three experiments for posts matching the filters above. {bookings ?
        'Uses lifetime results from consented visits through tracked links. Older posts have had longer to convert.' :
        'Uses complete readings saved 24–26 hours after publishing, with positive reach. Stories are excluded.'}
      {goal === 'ENGAGEMENT' && ' Engagement is reactions and comments divided by total reach.'}
    </div>
    <div className={styles.heading}>
      <small>Only the goal and grouped metrics go to OpenAI. Usage charges may apply. Nothing is published or scheduled.</small>
      {key.isError ? <Button type="button" size="sm" variant="outline" onClick={() => void key.refetch()}>Retry AI settings</Button> :
        key.data && !key.data.configured ?
          <Button type="button" size="sm" variant="outline" onClick={() => setEditingKey(key.data)}>Add OpenAI key</Button> :
          <Button type="button" size="sm" onClick={run} disabled={!key.data?.configured || isPending}>
            <Sparkles size={15} />{isPending ? 'Analyzing…' : data?.ideas.length ? 'Regenerate' : 'Get recommendations'}
          </Button>}
    </div>
    {editingKey && <CaptionKeyEditor villaid={villaid} current={editingKey} onClose={() => setEditingKey(undefined)} />}
    {error && <div role="alert" className={styles.notice}>
      {isAxiosError(error) && [400, 422, 429, 502, 504].includes(error.response?.status ?? 0)
        && typeof error.response?.data?.message === 'string' ? error.response.data.message :
        'Could not get recommendations. Check the connection and try again.'}
    </div>}
    {data && !data.evidence.length && <div role="status" className={styles.notice}>
      {bookings ? 'No tracked visits match. Try a wider period or include a tracked stay link in your next post.' :
        'No qualifying first-day readings match. Widen the filters or wait for a new post to reach 24 hours.'}
      {' '}No request was sent to OpenAI.
    </div>}
    {data && data.evidence.length > 0 && <>
      <small role="status">Generated {villaTime(data.generatedat)} · Review these ideas before using them.</small>
      <div className={styles.recommendations}>
        {data.ideas.map(idea => {
          const row = data.evidence[idea.source];
          return <article key={idea.title}>
            <small>{label(row)} · {row.posts} {row.posts === 1 ? 'post' : 'posts'}
              {bookings && ' · ' + row.visits + (row.visits === 1 ? ' tracked visit' : ' tracked visits')}</small>
            <strong>{score(row, goal)}</strong>
            {(row.posts < 3 || (bookings && (row.visits ?? 0) < 20)) && <small>Small sample. Treat this as a starting point.</small>}
            <h4>{idea.title}</h4>
            <p>{idea.rationale}</p>
            <p><b>What to test</b> · {idea.experiment}</p>
            <details className={styles.evidence}><summary>Preview creative brief</summary><p>{idea.brief}</p></details>
            <Button type="button" size="sm" variant="outline" disabled={isPending} onClick={() => onPlan({
              title: idea.title, brief: idea.brief, platform: row.platform, format: row.format,
            })}>Review in AI planner</Button>
          </article>;
        })}
      </div>
      <Evidence rows={data.evidence} goal={goal} />
    </>}
  </CardContent></Card>;
}
