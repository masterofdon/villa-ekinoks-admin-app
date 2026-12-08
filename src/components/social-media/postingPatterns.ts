import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { villaTimeZone } from '@/lib/date-utils';
import type { SocialPostingSample } from '@/types';
import { engagement } from './analyticsMetrics';

dayjs.extend(utc);
dayjs.extend(timezone);

export const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const clockHour = (hour: number) => String(hour).padStart(2, '0') + ':00';
export const rateLabel = (rate: number) => new Intl.NumberFormat('en', {
  style: 'percent', maximumFractionDigits: 2,
}).format(rate);

export function sampleRate(samples: SocialPostingSample[]) {
  return engagement(samples.map(metrics => ({ metrics }))).value;
}

export function postingPattern(samples: SocialPostingSample[]) {
  const buckets = new Map<number, { dates: Set<string>; posts: SocialPostingSample[] }>();
  for (const sample of samples) {
    if (!(sample.reach > 0) || sample.reactions == null || sample.comments == null) continue;
    const time = dayjs(sample.sentat).tz(villaTimeZone);
    const index = ((time.day() + 6) % 7) * 24 + time.hour();
    const bucket = buckets.get(index) ?? { dates: new Set<string>(), posts: [] as SocialPostingSample[] };
    bucket.posts.push(sample);
    // The weekday is fixed in a bucket, so distinct local dates mean distinct weeks.
    bucket.dates.add(time.format('YYYY-MM-DD'));
    buckets.set(index, bucket);
  }

  const slots = Array.from(buckets, ([index, { dates, posts }]) => ({
    index, weekday: Math.floor(index / 24), hour: index % 24,
    count: posts.length, weeks: dates.size, rate: sampleRate(posts)!,
  })).sort((a, b) => b.rate - a.rate || b.weeks - a.weeks || a.index - b.index);
  const qualified = slots.filter(slot => slot.weeks >= 3);
  const best = qualified.length >= 2 && rateLabel(qualified[0].rate) !== rateLabel(qualified[1].rate)
    ? qualified[0] : undefined;
  return { slots: new Map(slots.map(slot => [slot.index, slot])), best, max: slots[0]?.rate ?? 0 };
}

// Work with the same Istanbul wall time string as the schedule form.
// Preserve the selected date as the earliest requested day, even for a future campaign.
export function nextSlot(slot: { weekday: number; hour: number }, min: string, selected: string) {
  const date = (selected > min ? selected : min).slice(0, 10);
  const base = dayjs.utc(date);
  const offset = (slot.weekday - (base.day() + 6) % 7 + 7) % 7;
  const at = (days: number) => base.add(days, 'day').format('YYYY-MM-DD') + 'T' + clockHour(slot.hour);
  return at(offset) >= min ? at(offset) : at(offset + 7);
}
