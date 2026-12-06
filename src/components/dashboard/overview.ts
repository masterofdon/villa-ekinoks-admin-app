import { getDaysInMonth } from '@/lib/calendar-utils';
import { formatToYYYYMMDD, parseYYYYMMDD, villaTimeZone } from '@/lib/date-utils';
import type { VillaBookingSummaryView as Stay } from '@/types';

export function villaToday(now: Date) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: villaTimeZone }).format(now).replace(/-/g, '');
}

export function displayDate(value: string) {
  return parseYYYYMMDD(value).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export function guestName(stay: Stay) {
  const person = stay.inquiror?.personalinfo;
  return [person?.firstname, person?.lastname].filter(Boolean).join(' ') || stay.bookingcode || 'Guest';
}

export function money(value: number, currency: string, compact = false) {
  return value.toLocaleString('en-GB', {
    style: 'currency', currency, notation: compact ? 'compact' : 'standard',
    minimumFractionDigits: 0, maximumFractionDigits: compact ? 1 : 2,
  });
}

export function isBooked(stay: Stay) {
  return stay.status === 'CONFIRMED' || stay.status === 'COMPLETED';
}

export function paymentCurrency(stay: Stay) {
  const payment = stay.bookingpayment;
  if (isBooked(stay) && payment?.status === 'COMPLETED' && payment.amount?.trim() &&
    Number.isFinite(Number(payment.amount)) && /^[A-Z]{3}$/.test(payment.currency)) {
    return payment.currency;
  }
}

export function staysByNight(stays: Stay[], year: number, month: number) {
  const result = new Map<string, Stay>();
  const start = formatToYYYYMMDD(new Date(year, month, 1));
  const end = formatToYYYYMMDD(new Date(year, month + 1, 1));
  for (const stay of stays) {
    if (!isBooked(stay) && stay.status !== 'PENDING') continue;
    if (stay.enddate <= start || stay.startdate >= end) continue;
    const day = parseYYYYMMDD(stay.startdate < start ? start : stay.startdate);
    for (let key = formatToYYYYMMDD(day); key < end && key < stay.enddate; key = formatToYYYYMMDD(day)) {
      if (isBooked(stay) || !result.has(key)) result.set(key, stay);
      day.setDate(day.getDate() + 1);
    }
  }
  return result;
}

export type Metric = 'revenue' | 'bookings' | 'occupancy' | 'nights';

export function annualOverview(stays: Stay[], year: number, currency: string) {
  const confirmed = stays.filter(isBooked);
  const months = Array.from({ length: 12 }, (_, month) => {
    const key = formatToYYYYMMDD(new Date(year, month, 1)).slice(0, 6);
    const arrivals = confirmed.filter(stay => stay.startdate.startsWith(key));
    // Compare the full payment for each stay in its check-in month, in one currency.
    const cents = arrivals.reduce((sum, stay) => paymentCurrency(stay) === currency
      ? sum + Math.round(Number(stay.bookingpayment?.amount) * 100) : sum, 0);
    const days = getDaysInMonth(year, month);
    const nights = staysByNight(confirmed, year, month).size;
    return { revenue: cents / 100, bookings: arrivals.length, nights, days, occupancy: nights / days * 100 };
  });
  const sum = (key: Metric | 'days') => months.reduce((total, month) => total + month[key], 0);
  const nights = sum('nights');
  return {
    months,
    totals: { revenue: sum('revenue'), bookings: sum('bookings'), nights, occupancy: nights / sum('days') * 100 },
  };
}
