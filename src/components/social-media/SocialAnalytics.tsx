'use client';

import { useState } from 'react';
import Image from 'next/image';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { BarChart3, Clapperboard, Facebook, Film, ImageIcon, Instagram, RefreshCw, Type } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { useDirectSocialPosts, useInquiryComparison, usePostOutcomes, usePostingTimes, useSocialAnalytics, useSocialConversions, useSocialInsights } from '@/hooks/api';
import { villaTimeZone } from '@/lib/date-utils';
import type { PlannerSuggestion, SocialInsightIssue, SocialPosts } from '@/types';
import { directRows, engagement, formats, publications, ranked, sortLabels, total } from './analyticsMetrics';
import type { PerformanceRow, Sort } from './analyticsMetrics';
import { captionFor } from './socialText';
import { PerformanceRecommendations, type RecommendationReport } from './PerformanceRecommendations';
import { SocialConversions } from './SocialConversions';
import { PerformanceHistory } from './PerformanceHistory';
import { BestTimes } from './PostingTimes';
import { CampaignTag, matchesCampaign, useCampaigns } from './SocialCampaigns';
import { villaInput, villaTime } from './PublishingSchedule';
import styles from './SocialAnalytics.module.css';

dayjs.extend(utc);
dayjs.extend(timezone);

const villaToday = () => villaInput(Date.now()).slice(0, 10);
const channels = { INSTAGRAM: 'Instagram', FACEBOOK: 'Facebook' };
const issues: Record<SocialInsightIssue, string> = {
  ACCOUNT: 'Original account disconnected',
  KEY: 'Cannot unlock the saved token',
  TOKEN: 'Token expired or invalid',
  PERMISSION: 'Insights permission needed',
  RATE_LIMIT: 'Request limit reached',
  UNAVAILABLE: 'Metrics unavailable',
  PARTIAL: 'Some metrics unavailable',
};
const number = new Intl.NumberFormat('en');
const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });
const display = (value?: number | null, formatter = number) => value == null ? '—' : formatter.format(value);

function Summary({ rows }: { rows: PerformanceRow[] }) {
  const views = total(rows, 'views');
  const reach = total(rows, 'reach');
  const rate = engagement(rows);
  const posts = new Set(rows.map(row => row.id)).size;
  const metrics = [
    { name: 'Views / plays', result: views, formatter: number },
    { name: 'Summed reach', result: reach, formatter: number },
    { name: 'Engagement rate', result: rate, formatter: percent },
  ];
  return <>
    <dl className={styles.metrics}>
      <div><dt>Published posts</dt><dd>{display(posts)}</dd>
        <small>{rows.length} channel {rows.length === 1 ? 'publication' : 'publications'}</small></div>
      {metrics.map(({ name, result, formatter }) => <div key={name}>
        <dt>{name}</dt><dd>{display(result.value, formatter)}</dd>
        <small>{result.count} of {rows.length} reporting</small>
      </div>)}
    </dl>
    <small>Each channel counts separately. Views include plays and vary by format. Reach can count a person across multiple posts.
      Engagement rate divides total likes or reactions and comments by total reach, using only rows with all three counts and positive reach.</small>
  </>;
}

function InquiryComparison({ query, channel }: { query: ReturnType<typeof useInquiryComparison>; channel: string }) {
  const rows = query.data?.filter(row => !channel || row.platform === channel);
  return <Card><CardContent className={styles.panel}>
    <CardTitle>Inquiry-to-booking comparison</CardTitle>
    <small>Includes guest inquiries first tracked in the selected period and channel, across all campaigns, post formats and private messages.</small>
    {query.isError && <p role="alert">Could not refresh inquiry totals. <button className={styles.growth} onClick={() => void query.refetch()}>Retry</button></p>}
    {query.isPending && <p role="status">Loading inquiry totals…</p>}
    {rows && <div className={styles.scroll} role="region" aria-label="Inquiry outcomes by channel" tabIndex={0}>
      <table><thead><tr>{['Channel', 'Inquiries', 'Quoted', 'Linked reservations', 'Booking rate'].map(label =>
        <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.platform}><th scope="row">{channels[row.platform]}</th>
          <td data-label="Inquiries">{number.format(row.inquiries)}</td><td data-label="Quoted">{number.format(row.quoted)}</td>
          <td data-label="Linked reservations">{number.format(row.reservations)}</td>
          <td data-label="Booking rate">{row.inquiries ? percent.format(row.reservations / row.inquiries) : '—'}</td>
        </tr>)}</tbody></table>
    </div>}
    <small>Booking rate is linked reservations divided by inquiries. Each confirmed or completed stay counts once, under its earliest linked inquiry.
      Quotes remain counted after an inquiry changes stage. Earlier quote history may be incomplete.</small>
  </CardContent></Card>;
}

function ReachComparison({ rows, by }: { rows: PerformanceRow[]; by: 'channel' | 'format' }) {
  const labels = by === 'format' ? formats : Object.values(channels);
  const results = labels.flatMap(label => {
    const group = rows.filter(row => (by === 'format' ? row.format : channels[row.platform]) === label);
    const reach = total(group, 'reach');
    return reach.value == null ? [] : [{ label, average: reach.value / reach.count, count: reach.count, size: group.length }];
  }).sort((a, b) => b.average - a.average);
  if (results.length < 2) return null;
  return <div className={styles.chart}>
    <strong>Average reach by {by}</strong>
    {results.map(({ label, average, count, size }) => <div key={label}>
      <span>{label}</span>
      <span className={styles.track}><span style={{ width: (results[0].average ? average / results[0].average * 100 : 0) + '%' }} /></span>
      <b>{display(Math.round(average))}</b><small>{count} of {size} reporting</small>
    </div>)}
  </div>;
}

function CampaignComparison({ rows }: { rows: PerformanceRow[] }) {
  const { list, filter, setFilter } = useCampaigns();
  if (filter || !list.data?.length) return null;
  const groups = new Map<string, PerformanceRow[]>();
  for (const row of rows) {
    const key = row.post.campaignid ?? 'none';
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  if (groups.size < 2) return null;
  return <div className={styles.comparison}>
    <strong>Compare campaigns</strong>
    <small>Choose a campaign to see its posts. Each rate uses the channel results with complete engagement data.</small>
    {[...groups].map(([id, group]) => {
      const name = id === 'none' ? 'No campaign' : list.data.find(item => item.id === id)?.name;
      const count = new Set(group.map(row => row.id)).size;
      const rate = engagement(group);
      return name && <button key={id} type="button" onClick={() => setFilter(id)}>
        <span>{name}</span><small>{count} {count === 1 ? 'post' : 'posts'}</small>
        <b>{display(rate.value, percent)}</b><small>{rate.count} of {group.length} reporting</small>
      </button>;
    })}
  </div>;
}

function Notices({ rows }: { rows: PerformanceRow[] }) {
  const flags = new Set(rows.map(row => row.metrics?.issue));
  const permissions = [...new Set(rows.filter(row => row.metrics?.issue === 'PERMISSION')
    .map(row => row.platform === 'INSTAGRAM' ? 'instagram_manage_insights' : 'read_insights and pages_read_user_content'))];
  const notices = [
    permissions.length > 0 && 'Check ' + permissions.join(' and ') + ' plus pages_read_engagement in the affected account permissions. Review scheduled posts before replacing a token.',
    flags.has('TOKEN') && 'Reconnect the affected account under Create post. Check scheduled posts before replacing a token.',
    flags.has('KEY') && 'Check the API’s social account key volume before reconnecting.',
    flags.has('ACCOUNT') && 'Historical results need the same account ID that published the post.',
    flags.has('RATE_LIMIT') && 'The request limit was reached. Wait a few minutes before refreshing.',
    rows.some(row => row.failed) && 'Some results could not be refreshed. Any earlier values are still shown.',
  ].filter(Boolean);
  return notices.length ? <div className={styles.notice} role="status">{notices.map(line => <p key={String(line)}>{line}</p>)}</div> : null;
}

function PostCell({ row, open }: { row: PerformanceRow; open: () => void }) {
  const { post, platform, metrics, time, format } = row;
  const Icon = { PHOTO: ImageIcon, REEL: Clapperboard, STORY: Film, VIDEO: Film, TEXT: Type }[post.type];
  const caption = captionFor(post, platform);
  const Channel = platform === 'INSTAGRAM' ? Instagram : Facebook;
  const src = post.photos?.[0]?.imageurl || post.imageurl || post.videothumbnail;
  const status = row.failed ? 'Refresh failed' : metrics?.issue ? issues[metrics.issue] : row.loading ? 'Checking…' : '';
  return <div className={styles.post}>
    <span className={styles.thumb}>
      {src ? <Image unoptimized src={src} width={48} height={48} alt="" /> : <Icon size={17} />}
    </span>
    <div>
      <strong title={caption}>{caption || 'No caption'}</strong>
      <span><Channel size={13} /> {channels[platform]} · {format} · {row.direct ? 'Direct' : 'Admin panel'}</span>
      <small>{villaTime(time)}</small>
      <CampaignTag id={post.campaignid} />
      {status && <span className={styles.issue}>{status}</span>}
      <button type="button" className={styles.growth} onClick={open}><BarChart3 size={13} /> Growth</button>
      {row.direct && row.permalink && <a className={styles.growth} href={row.permalink} target="_blank" rel="noopener noreferrer">
        View on {channels[platform]} ↗
      </a>}
    </div>
  </div>;
}

const columns = {
  reach: 'Reach', views: 'Views / plays', reactions: 'Likes / reactions',
  comments: 'Comments', shares: 'Shares', saves: 'Saves',
};
const fields = Object.keys(columns) as Array<keyof typeof columns>;

function Breakdown({ rows, villaid, outcomes }: {
  rows: PerformanceRow[]; villaid: string; outcomes: ReturnType<typeof usePostOutcomes>;
}) {
  const [sort, setSort] = useState<Sort>('reach');
  const [selected, setSelected] = useState<string>();
  const active = rows.find(row => row.id + row.platform === selected);
  return <Card><CardContent className={styles.panel}>
    <div className={styles.heading}>
      <CardTitle>Post performance</CardTitle>
      <label>Sort by <select value={sort} onChange={event => setSort(event.target.value as Sort)}>
        {Object.entries(sortLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
    </div>
    <div className={styles.scroll} role="region" aria-label="Post metrics" tabIndex={0}>
      <table>
        <thead><tr>{['Post & channel', ...Object.values(columns), 'Engagement rate', 'Inquiries', 'Quoted', 'Bookings']
          .map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
        <tbody>{ranked(rows, sort, outcomes.data?.posts).map(row => {
          const outcome = outcomes.data?.posts.get(row.platform + '/' + row.id);
          return <tr key={row.id + row.platform}>
            <th scope="row"><PostCell row={row} open={() => setSelected(row.id + row.platform)} /></th>
            {fields.map(field => <td key={field} data-label={columns[field]}>{display(row.metrics?.[field])}</td>)}
            <td data-label="Engagement rate">{display(engagement([row]).value, percent)}</td>
            <td data-label="Inquiries">{outcomes.data ? display(outcome?.inquiries ?? 0) : '—'}</td>
            <td data-label="Quoted">{outcomes.data ? display(outcome?.quoted ?? 0) : '—'}</td>
            <td data-label="Bookings">{outcomes.data ? display(outcome?.bookings ?? 0) : '—'}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {outcomes.isError && <p role="alert">Could not refresh post outcomes. <button className={styles.growth} onClick={() => void outcomes.refetch()}>Retry</button></p>}
    <small>Inquiries and quotes are lifetime totals from tracked conversations on each post. Each confirmed or completed stay counts once,
      under the earliest linked inquiry if it has a source post, otherwise under its qualifying paid website visit.</small>
    <small>“—” means the metric is unavailable or still loading. Saves are available for Instagram only. Shares and saves are excluded from the engagement rate.</small>
    {active && <PerformanceHistory villaid={villaid} row={active} close={() => setSelected(undefined)} />}
  </CardContent></Card>;
}

export function SocialAnalytics({ villaid, accounts, onPlan, report, onReport }: {
  report?: RecommendationReport; onReport: (report: RecommendationReport) => void;
  villaid: string; accounts: SocialPosts; onPlan: (idea: PlannerSuggestion) => void;
}) {
  const { filter } = useCampaigns();
  const last = report?.campaignid === filter ? report : undefined;
  const [days, setDays] = useState(last?.days ?? (filter ? 90 : 30));
  const [channel, setChannel] = useState(last?.channel ?? '');
  const [format, setFormat] = useState(last?.format ?? '');
  const [today, setToday] = useState(villaToday);
  const start = dayjs.tz(today, villaTimeZone).subtract(days - 1, 'day');
  const end = dayjs.tz(today, villaTimeZone).add(1, 'day');
  const from = start.valueOf();
  const until = end.valueOf();
  const [source, setSource] = useState('');
  const panelOnly = !!filter && filter !== 'none';
  const origin = panelOnly || format === 'Story' ? 'panel' : source;
  const includePanel = origin !== 'direct';
  const showIg = origin !== 'panel' && !!accounts.instagramid && (!channel || channel === 'INSTAGRAM');
  const showFb = origin !== 'panel' && !!accounts.facebookid && (!channel || channel === 'FACEBOOK');
  const instagram = useDirectSocialPosts(villaid, 'INSTAGRAM', accounts.instagramid, from, until, showIg);
  const facebook = useDirectSocialPosts(villaid, 'FACEBOOK', accounts.facebookid, from, until, showFb);
  const feeds = [
    { platform: 'INSTAGRAM' as const, query: instagram, visible: showIg },
    { platform: 'FACEBOOK' as const, query: facebook, visible: showFb },
  ].filter(feed => feed.visible);
  const loadingDirect = feeds.some(({ query }) => query.isFetching);
  const posts = useSocialAnalytics(villaid, from, until);
  const times = usePostingTimes(villaid);
  const outcomes = usePostOutcomes(villaid);
  const comparison = useInquiryComparison(villaid, from, until);
  const conversions = useSocialConversions(villaid, from, until);
  const fallback = includePanel && !posts.data && posts.isError;
  const scoped = (posts.data ?? (fallback ? accounts.posts : [])).filter(post => matchesCampaign(post, filter));
  const selected = publications(includePanel ? scoped : [], from, until)
    .filter(row => (!channel || row.platform === channel) && (!format || row.format === format));
  const queries = useSocialInsights(villaid, posts.data ? selected : []);
  const panelRows = selected.map((item, index) => ({
    ...item, metrics: queries[index]?.data, loading: !!queries[index]?.isFetching, failed: !!queries[index]?.isError,
  }));
  const rows: PerformanceRow[] = [...panelRows, ...feeds.flatMap(({ platform, query }) =>
    directRows(query.data?.pages.flatMap(page => page.posts) ?? [], platform, format))];
  const waiting = (includePanel && posts.isPending) || loadingDirect;
  const incomplete = feeds.some(({ query }) => query.hasNextPage || query.isError || query.data?.pages.some(page => page.issue));
  const emptyMessage = fallback ? 'No matching posts in recent history.' : incomplete ? 'No matching posts loaded yet.'
    : origin === 'direct' && !feeds.length ? 'Connect the selected social account to see direct posts.'
    : 'No published posts match these filters.';
  const pending = queries.filter(query => query.isFetching).length;
  const lastCheck = rows.reduce((latest, row) => Math.max(latest, row.metrics?.checkedat ?? 0), 0);

  function refresh() {
    setToday(villaToday());
    for (const { query } of feeds) void query.refetch();
    void posts.refetch();
    void times.refetch();
    void conversions.refetch();
    void comparison.refetch();
    void outcomes.refetch();
    for (const query of queries) void query.refetch();
  }

  return <section className={styles.dashboard} aria-label="Performance analytics">
    <Card><CardContent className={styles.panel}>
      <div className={styles.heading}>
        <div><CardTitle>Performance analytics</CardTitle>
          <small>{start.format('D MMM YYYY')} – {end.subtract(1, 'day').format('D MMM YYYY')} · Istanbul</small></div>
        <Button type="button" variant="outline" size="sm" onClick={refresh} disabled={loadingDirect || posts.isFetching || conversions.isFetching || comparison.isFetching || pending > 0}>
          <RefreshCw size={14} /> Refresh
        </Button>
      </div>
      <small>Open a published Story in History to see its inquiry and booking outcomes.</small>
      <div className={styles.filters}>
        <div className={styles.period} role="group" aria-label="Publishing period">
          {[7, 30, 90].map(period => <button type="button" key={period} aria-pressed={period === days}
            onClick={() => setDays(period)}>{period} days</button>)}
        </div>
        <select aria-label="Post source" value={origin} disabled={panelOnly || format === 'Story'}
          onChange={event => setSource(event.target.value)}>
          <option value="">All sources</option>
          <option value="panel">Admin panel</option>
          <option value="direct">Direct posts</option>
        </select>
        <select aria-label="Channel" value={channel} onChange={event => setChannel(event.target.value)}>
          <option value="">All channels</option>
          {Object.entries(channels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
        <select aria-label="Format" value={format} onChange={event => setFormat(event.target.value)}>
          <option value="">All formats</option>
          {formats.map(name => <option key={name}>{name}</option>)}
          <option value="Story">Story</option>
        </select>
      </div>
      <small>{panelOnly ? 'Campaigns include panel posts only.' :
        'Direct posts sync automatically from the connected accounts. Growth tracks daily readings for the first 90 days after publication.'} Each post shows lifetime results.</small>
      {feeds.map(({ platform, query }) => {
        const issue = query.data?.pages.find(page => page.issue)?.issue;
        const name = channels[platform];
        return <div key={platform} className={styles.source} role="status">
          {query.isFetching ? <small>Loading {name} posts…</small> :
            query.isError || issue ? <span className={styles.notice}>
              {name} · {issue === 'PARTIAL' ? 'Some posts could not be read' : issue ? issues[issue] : 'Could not load direct posts'}. Totals may be incomplete.
              {' '}<button type="button" className={styles.growth} onClick={() => void query.refetch()}>Retry</button>
            </span> : null}
          {query.hasNextPage && !query.isFetching && <>
            <small>Totals include loaded posts. More {name} posts are available.</small>
            <Button type="button" size="sm" variant="outline" onClick={() => void query.fetchNextPage()}>Load more {name} posts</Button>
          </>}
        </div>;
      })}
      {includePanel && posts.isError && <div className={styles.notice} role="alert">
        {fallback ? 'Panel analytics are unavailable. Showing recent panel posts without metrics.' : 'Could not refresh the post list. Showing the last available results.'}
      </div>}
      {format === 'Story' ? null : waiting && !rows.length ? <p role="status">Loading published posts…</p> : !rows.length ?
        <div className={styles.empty}><BarChart3 size={24} />{emptyMessage}</div>
        : <>
          <Summary rows={rows} />
          <Notices rows={rows} />
          <CampaignComparison rows={panelRows} />
          <ReachComparison rows={rows} by="channel" />
          <ReachComparison rows={rows} by="format" />
          {(pending > 0 || lastCheck > 0) && <small role="status">{pending ? `Checking results · ${queries.length - pending} of ${queries.length} complete` :
            'Last checked ' + villaTime(lastCheck) + ' · Results may be cached for one minute.'}</small>}
        </>}
    </CardContent></Card>
    <InquiryComparison query={comparison} channel={channel} />
    {includePanel && <>
      {origin === '' && <small>AI recommendations and booking conversions use admin panel posts only.</small>}
      <PerformanceRecommendations key={JSON.stringify([villaid, from, until, channel, format, filter])}
        report={report} onReport={onReport} days={days}
        villaid={villaid} from={from} until={until} channel={channel} format={format} campaignid={filter} onPlan={onPlan} />
      <SocialConversions query={conversions} channel={channel} format={format} />
    </>}
    {format !== 'Story' && <BestTimes query={times} source={origin} channel={channel} format={format} from={from} until={until} />}
    {rows.length > 0 && <Breakdown rows={rows} villaid={villaid} outcomes={outcomes} />}
  </section>;
}
