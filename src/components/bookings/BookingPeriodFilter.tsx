import { Label } from '@/components/ui';
import { getDaysInMonth } from '@/lib/calendar-utils';
import { formatToYYYYMMDD, parseYYYYMMDD, villaToday } from '@/lib/date-utils';

export function bookingYearRange(year = Number(villaToday(new Date()).slice(0, 4))) {
  return { startdate: `${year}0101`, enddate: `${year}1231` };
}

function bookingPeriods(today: string) {
  const date = parseYYYYMMDD(today);
  const year = date.getFullYear();
  const month = date.getMonth();

  function shiftMonths(offset: number) {
    // Clamp to the last day so August 31 plus six months stays in February.
    const day = Math.min(date.getDate(), getDaysInMonth(year, month + offset));
    return formatToYYYYMMDD(new Date(year, month + offset, day));
  }

  return {
    'Rolling periods': [
      ...[3, 6, 12].map(n => ({ label: `Past ${n} months`, startdate: shiftMonths(-n), enddate: today })),
      ...[3, 6, 12].map(n => ({ label: `Next ${n} months`, startdate: today, enddate: shiftMonths(n) })),
    ],
    'Calendar months': ['Last month', 'This month', 'Next month'].map((label, index) => ({
      label,
      startdate: formatToYYYYMMDD(new Date(year, month + index - 1, 1)),
      enddate: formatToYYYYMMDD(new Date(year, month + index, 0)),
    })),
    'Calendar years': Array.from({ length: 8 }, (_, index) => {
      const y = year + 2 - index;
      return { label: y === year ? `${y} (this year)` : String(y), ...bookingYearRange(y) };
    }),
  };
}

interface BookingPeriodFilterProps {
  startdate?: string;
  enddate?: string;
  onChange: (startdate?: string, enddate?: string) => void;
}

export function BookingPeriodFilter({ startdate, enddate, onChange }: BookingPeriodFilterProps) {
  const groups = bookingPeriods(villaToday(new Date()));
  const periods = Object.values(groups).flat();
  const match = periods.find(period => period.startdate === startdate && period.enddate === enddate);
  const value = match?.label ?? (startdate || enddate ? 'custom' : '');

  return (
    <div>
      <Label htmlFor="booking-period">Period</Label>
      <select id="booking-period" value={value} onChange={event => {
        const period = periods.find(option => option.label === event.target.value);
        onChange(period?.startdate, period?.enddate);
      }}>
        <option value="">All dates</option>
        {value === 'custom' && <option value="custom" disabled>Custom range</option>}
        {Object.entries(groups).map(([group, options]) => (
          <optgroup key={group} label={group}>
            {options.map(({ label }) => <option key={label} value={label}>{label}</option>)}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
