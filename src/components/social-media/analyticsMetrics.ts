import type { OutcomeCounts, DirectSocialPost, SocialCaptions, SocialInsights, SocialPlatform, SocialPost, SocialPostType } from '@/types';

export const formats = ['Photo', 'Carousel', 'Reel', 'Video', 'Text'] as const;
type Format = typeof formats[number];
type AnalyticsPost = SocialCaptions & Pick<SocialPost, 'type' | 'imageurl' | 'photos' | 'videothumbnail' | 'campaignid'>;
type Publication = {
  id: string; post: AnalyticsPost; platform: SocialPlatform; format: Format; time: number;
  direct?: boolean; permalink?: string | null;
};
export type PerformanceRow = Publication & { metrics?: SocialInsights; loading: boolean; failed: boolean };

export function publicationFormat(type: SocialPostType, platform: SocialPlatform, carousel: boolean): Format | 'Story' {
  if (type === 'STORY') return 'Story';
  if (carousel) return 'Carousel';
  if (type === 'VIDEO') return platform === 'INSTAGRAM' ? 'Reel' : 'Video';
  return { PHOTO: 'Photo', REEL: 'Reel', TEXT: 'Text' }[type] as Format;
}

export function publications(posts: SocialPost[], from: number, until: number) {
  const result: Publication[] = [];
  for (const post of posts) {
    if (post.approvedat == null || post.cancelledat != null || (post.scheduledat != null && post.startedat == null)) continue;
    const time = post.startedat ?? post.approvedat;
    if (time < from || time >= until) continue;
    for (const platform of ['INSTAGRAM', 'FACEBOOK'] as const) {
      const status = platform === 'INSTAGRAM' ? post.instagramstatus : post.facebookstatus;
      const format = publicationFormat(post.type, platform, (post.photos?.length ?? 0) > 1);
      if (status === 'PUBLISHED' && format !== 'Story') result.push({ id: post.id, post, platform, format, time });
    }
  }
  return result;
}

export function directRows(posts: DirectSocialPost[], platform: SocialPlatform, format: string): PerformanceRow[] {
  const seen = new Set<string>();
  const rows: PerformanceRow[] = [];
  for (const post of posts) {
    if (seen.has(post.id)) continue;
    seen.add(post.id);
    const kind = publicationFormat(post.type, platform, post.carousel);
    if (kind === 'Story' || (format && format !== kind)) continue;
    rows.push({ id: post.id, post, platform, format: kind, time: post.publishedat, direct: true,
      permalink: post.permalink, metrics: post.metrics, failed: false, loading: false });
  }
  return rows;
}

export function total(rows: PerformanceRow[], field: 'views' | 'reach') {
  const available = rows.flatMap(row => row.metrics?.[field] ?? []);
  const value = available.length ? available.reduce((sum, n) => sum + n, 0) : null;
  return { value, count: available.length };
}

// Restrict numerator and denominator to the same set of comparable posts.
export function engagement(rows: { metrics?: Pick<SocialInsights, 'reactions' | 'comments' | 'reach'> }[]) {
  let actions = 0;
  let reach = 0;
  let count = 0;
  for (const { metrics } of rows) {
    if (metrics?.reactions == null || metrics.comments == null || !metrics.reach) continue;
    actions += metrics.reactions + metrics.comments;
    reach += metrics.reach;
    count++;
  }
  return { value: reach ? actions / reach : null, count };
}

export const sortLabels = { time: 'Most recent', reach: 'Highest reach', views: 'Most views', rate: 'Highest engagement rate',
  inquiries: 'Most inquiries', bookings: 'Most bookings' };
export type Sort = keyof typeof sortLabels;

export function ranked(rows: PerformanceRow[], sort: Sort, outcomes?: Map<string, OutcomeCounts>) {
  const score = (row: PerformanceRow) => {
    if (sort === 'time') return row.time;
    if (sort === 'inquiries' || sort === 'bookings') return outcomes?.get(row.platform + '/' + row.id)?.[sort] ?? 0;
    return (sort === 'rate' ? engagement([row]).value : row.metrics?.[sort]) ?? -1;
  };
  return [...rows].sort((a, b) => score(b) - score(a) || b.time - a.time);
}
