import type { ChannelFeed, Price, SimpleVillaBooking, VillaPricingWithVillaBooking } from '@/types';
import { formatToYYYYMMDD, parseYYYYMMDD } from '@/lib/date-utils';

export type CalendarViewMode = 'list' | 'month' | 'year';

export type CalendarFocus = { year: number; month: number };

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Identifies a scroll section; year sections use month 0
export const monthKey = (year: number, month: number) => `${year}-${month}`;

export const getDaysInMonth = (year: number, month: number) =>
  new Date(year, month + 1, 0).getDate();

// Monday-first weekday offset of the 1st of the month (Mon = 0)
export const getFirstWeekdayOffset = (year: number, month: number) =>
  (new Date(year, month, 1).getDay() + 6) % 7;

export const addMonths = (focus: CalendarFocus, delta: number): CalendarFocus => {
  const total = focus.year * 12 + focus.month + delta;
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
};

export type DayInfo = {
  channel?: string;
  // Booking occupying the night (check-in inclusive, checkout day exclusive)
  booking?: SimpleVillaBooking;
  // A departure and a new arrival can share the same date.
  checkout?: SimpleVillaBooking;
  price?: Price;
  minimumNights?: number;
  isBooked: boolean;
  isClosed: boolean;
};

export type CalendarIndex = {
  getDayInfo: (date: Date) => DayInfo;
};

const forEachDay = (
  startStr: string,
  endStr: string,
  inclusiveEnd: boolean,
  visit: (key: string) => void
) => {
  const start = parseYYYYMMDD(startStr);
  const end = parseYYYYMMDD(endStr);
  const current = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  while (inclusiveEnd ? current <= last : current < last) {
    visit(formatToYYYYMMDD(current));
    current.setDate(current.getDate() + 1);
  }
};

// Day lookups are indexed once per pricing payload; the first matching booking/range wins
export const buildCalendarIndex = (
  pricing: VillaPricingWithVillaBooking,
  summaries: Pick<SimpleVillaBooking, 'id' | 'origin'>[] = []
): CalendarIndex => {
  // Only the villa's authenticated booking summaries include the origin.
  const origins = new Map(summaries.map(stay => [stay.id, stay.origin]));
  const booked = new Map<string, SimpleVillaBooking>();
  const checkouts = new Map<string, SimpleVillaBooking>();
  const prices = new Map<string, Price>();

  for (const stay of pricing.bookings) {
    const booking = origins.has(stay.id) ? { ...stay, origin: origins.get(stay.id) } : stay;
    forEachDay(booking.startdate, booking.enddate, false, key => {
      if (!booked.has(key)) booked.set(key, booking);
    });
    if (!checkouts.has(booking.enddate)) checkouts.set(booking.enddate, booking);
  }

  for (const range of pricing.pricing.pricingranges) {
    forEachDay(range.startperiod, range.endperiod, true, key => {
      if (!prices.has(key)) prices.set(key, range.pricepernight);
    });
  }

  // Cached so memoized rows/cells receive referentially stable info objects
  const cache = new Map<string, DayInfo>();

  return {
    getDayInfo: (date: Date) => {
      const key = formatToYYYYMMDD(date);
      let info = cache.get(key);
      if (!info) {
        const booking = booked.get(key);
        const price = prices.get(key);
        info = {
          booking,
          checkout: checkouts.get(key),
          price,
          minimumNights: pricing.pricing.minimumnightsbydate?.[key] ?? pricing.pricing.minimumnights ?? 1,
          isBooked: !!booking,
          isClosed: !booking && !price
        };
        cache.set(key, info);
      }
      return info;
    }
  };
};

export const buildChannelCalendarIndex = (feed: ChannelFeed): CalendarIndex => {
  // Merge overlapping blocks and binary-search by checkout so large feeds stay cheap in year view.
  const ranges: { start: string; end: string }[] = [];
  for (const block of Object.values(feed.blocks).sort((a, b) => a.arrival.localeCompare(b.arrival))) {
    const start = block.arrival.replace(/-/g, '');
    const end = block.departure.replace(/-/g, '');
    const last = ranges[ranges.length - 1];
    if (last && start <= last.end) {
      if (end > last.end) last.end = end;
    } else {
      ranges.push({ start, end });
    }
  }
  return {
    getDayInfo(date) {
      const key = formatToYYYYMMDD(date);
      let low = 0;
      let high = ranges.length;
      while (low < high) {
        const mid = Math.floor((low + high) / 2);
        if (ranges[mid].end <= key) low = mid + 1;
        else high = mid;
      }
      return {
        channel: feed.channel,
        isBooked: false,
        isClosed: low < ranges.length && ranges[low].start <= key
      };
    }
  };
};

export const getGuestName = (booking: SimpleVillaBooking) => {
  const person = booking.inquiror?.personalinfo;
  return [person?.firstname?.trim(), person?.lastname?.trim()].filter(Boolean).join(' ') || 'Guest';
};

export const getBookingLabel = (booking: SimpleVillaBooking) =>
  [getGuestName(booking), booking.origin?.trim()].filter(Boolean).join(' · ');

export const getDayTitle = ({ channel, booking, checkout, isClosed, price, minimumNights }: DayInfo) => {
  if (channel) return channel + (isClosed ? ' · Blocked' : ' · No block reported');
  const details = [];
  if (checkout) details.push(`Checkout · ${getBookingLabel(checkout)}`);
  if (booking) details.push(`Booked · ${getBookingLabel(booking)}`);
  else if (isClosed) details.push('Closed');
  else if (price) details.push(`${price.amount} ${price.currency}`);
  if (minimumNights !== undefined) details.push(`Minimum stay · ${minimumNights} ${minimumNights === 1 ? 'night' : 'nights'}`);
  return details.join('\n');
};

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const isSameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime();

export const isDateInSelection = (
  date: Date,
  start?: Date | null,
  end?: Date | null
) => {
  if (!start) return false;
  const day = startOfDay(date).getTime();
  const from = startOfDay(start).getTime();
  const to = end ? startOfDay(end).getTime() : from;
  return day >= from && day <= to;
};

export const isDatePast = (date: Date) => startOfDay(date) < startOfDay(new Date());

// Past days and already booked nights can't be selected (closed days can, to reopen them)
export const isDateSelectable = (index: CalendarIndex, date: Date) =>
  !isDatePast(date) && !index.getDayInfo(date).isBooked;

const stepDay = (date: Date, step: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + step);

/**
 * Walks from `from` towards `to` and returns the furthest date reachable
 * without crossing an unselectable day.
 */
export const clampSelectionEnd = (index: CalendarIndex, from: Date, to: Date) => {
  const step = to >= from ? 1 : -1;
  let last = from;
  for (let day = from; step > 0 ? day <= to : day >= to; day = stepDay(day, step)) {
    if (!isDateSelectable(index, day)) break;
    last = day;
  }
  return last;
};

export const isRangeSelectable = (index: CalendarIndex, a: Date, b: Date) =>
  isSameDay(clampSelectionEnd(index, a, b), b) && isDateSelectable(index, a);

const selectionTouchesMonth = (
  start: Date | null | undefined,
  end: Date | null | undefined,
  year: number,
  month: number
) => {
  if (!start) return false;
  const monthStart = new Date(year, month, 1).getTime();
  const monthEnd = new Date(year, month + 1, 0, 23, 59, 59, 999).getTime();
  return start.getTime() <= monthEnd && (end ?? start).getTime() >= monthStart;
};

const sameTime = (a?: Date | null, b?: Date | null) => (a?.getTime() ?? null) === (b?.getTime() ?? null);

type MonthSelectionProps = {
  selectedStartDate?: Date | null;
  selectedEndDate?: Date | null;
};

/**
 * React.memo comparator: shallow-compares every prop, but ignores selection changes
 * that don't touch the given month so only affected months re-render while dragging.
 * Callback props must therefore be referentially stable.
 */
export const arePropsEqualForMonth = <P extends MonthSelectionProps>(
  prev: P,
  next: P,
  year: number,
  month: number
) => {
  const prevRecord = prev as Record<string, unknown>;
  const nextRecord = next as Record<string, unknown>;
  const keys = new Set([...Object.keys(prevRecord), ...Object.keys(nextRecord)]);
  for (const key of keys) {
    if (key === 'selectedStartDate' || key === 'selectedEndDate') continue;
    if (prevRecord[key] !== nextRecord[key]) return false;
  }

  const touchesMonth =
    selectionTouchesMonth(prev.selectedStartDate, prev.selectedEndDate, year, month) ||
    selectionTouchesMonth(next.selectedStartDate, next.selectedEndDate, year, month);
  if (!touchesMonth) return true;

  return (
    sameTime(prev.selectedStartDate, next.selectedStartDate) &&
    sameTime(prev.selectedEndDate, next.selectedEndDate)
  );
};
