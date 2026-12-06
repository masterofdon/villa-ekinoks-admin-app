import { useId, useMemo, useState, type ReactNode } from 'react';
import { Popover } from 'antd';
import {
  ArrowDownRight, ArrowUpRight, CalendarCheck2, ChevronDown, CircleHelp, Moon,
  PieChart, RefreshCw, Wallet,
} from 'lucide-react';
import { MONTH_NAMES } from '@/lib/calendar-utils';
import type { VillaBookingSummaryView as Stay } from '@/types';
import { annualOverview, money, paymentCurrency, type Metric } from './overview';
import ui from './Dashboard.module.css';
import styles from './Performance.module.css';

const metrics = {
  revenue: { title: 'Revenue', icon: Wallet },
  bookings: { title: 'Bookings', icon: CalendarCheck2 },
  occupancy: { title: 'Occupancy', icon: PieChart },
  nights: { title: 'Booked nights', icon: Moon },
};

function format(metric: Metric, value: number, currency: string, compact = false) {
  if (metric === 'revenue') return money(value, currency, compact);
  return value.toLocaleString('en-GB', { maximumFractionDigits: 1 }) + (metric === 'occupancy' ? '%' : '');
}

function Change({ value, previous, year }: { value: number; previous: number; year: number }) {
  if (!previous && value) return <span className={styles.change}>From 0 in {year}</span>;
  const difference = previous ? (value - previous) * 100 / previous : 0;
  const Arrow = difference >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={styles.change}>
      {Math.abs(difference) < .05 ? 'Unchanged' : (
        <b className={difference > 0 ? styles.up : styles.down}>
          <Arrow size={13} aria-hidden />{difference < 0 ? '−' : '+'}{Math.abs(difference).toLocaleString('en-GB', { maximumFractionDigits: 1 })}%
        </b>
      )} vs {year}
    </span>
  );
}

// Horizontal Bézier handles keep the curve within adjacent monthly values.
function curve(series: number[], max: number) {
  return series.map((value, index) => {
    const x = index * 100;
    const y = 200 - value * 200 / max;
    if (!index) return `M0,${y}`;
    const lastY = 200 - series[index - 1] * 200 / max;
    return `C${x - 60},${lastY} ${x - 40},${y} ${x},${y}`;
  }).join(' ');
}

function Trend({ values, previous, max }: { values: number[]; previous?: number[]; max: number }) {
  const id = useId();
  const path = curve(values, max);
  return (
    <svg viewBox="0 0 1100 200" preserveAspectRatio="none" aria-hidden className={styles.trend}>
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".24" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
        </linearGradient>
      </defs>
      <path d={`${path} L1100,200 H0 Z`} fill={`url(#${id})`} />
      {previous && <path d={curve(previous, max)} fill="none" stroke="#a4aa9d" strokeDasharray="5 5" strokeWidth="1.75" vectorEffect="non-scaling-stroke" />}
      <path d={path} stroke="currentColor" strokeWidth={previous ? 2.6 : 1.8} fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

interface ChartProps {
  metric: Metric;
  year: number;
  currency: string;
  values: number[];
  previous: number[];
}

function MonthlyChart({ metric, year, currency, values, previous }: ChartProps) {
  const [comparison, setComparison] = useState(true);
  const [active, setActive] = useState<number | null>(null);
  const peak = Math.max(...values, ...(comparison ? previous : []));
  const magnitude = Math.max(1, 10 ** Math.floor(Math.log10((peak || 4) / 4)));
  const step = Math.max(1, Math.ceil(peak / 4 / magnitude) * magnitude);
  const max = metric === 'occupancy' ? 100 : step * 4;
  const label = (value: number) => format(metric, value, currency);
  const Icon = metrics[metric].icon;

  return (
    <section className={`${ui.panel} ${styles.chart} ${styles[metric]}`} aria-label="Monthly comparison">
      <div className={styles.chartHeader}>
        <h3 className={ui.heading}>
          {metrics[metric].title} by {metric === 'revenue' || metric === 'bookings' ? 'check-in month' : 'month'} · {year}
        </h3>
        <div className={styles.legend}>
          <span>{year}</span>
          <button type="button" aria-pressed={comparison} onClick={() => setComparison(!comparison)}
            title={`${comparison ? 'Hide' : 'Show'} ${year - 1}`}>{year - 1}</button>
        </div>
      </div>
      {!peak ? (
        <div className={styles.empty}>
          <Icon size={25} />
          <strong>No {metrics[metric].title.toLowerCase()} for this period</strong>
          <p>{metric === 'revenue'
            ? `Completed ${currency} payments appear in the month guests check in.`
            : 'This chart includes confirmed and completed stays.'}</p>
        </div>
      ) : (
        <div className={styles.plot} onMouseLeave={() => setActive(null)} onBlur={() => setActive(null)}>
          {[4, 3, 2, 1, 0].map(tick => (
            <div className={styles.tick} key={tick} style={{ bottom: `${tick * 25}%` }}>
              <span>{format(metric, max * tick / 4, currency, true)}</span>
            </div>
          ))}
          <Trend values={values} max={max} previous={comparison ? previous : undefined} />
          {MONTH_NAMES.map((month, i) => (
            <button key={month} type="button" className={styles.month} style={{ left: `${i / 11 * 100}%` }}
              aria-label={`${month} ${year}, ${label(values[i])}${comparison ? `, ${year - 1}, ${label(previous[i])}` : ''}`}
              onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)}
              onKeyDown={event => { if (event.key === 'Escape') setActive(null); }}>
              <span className={styles.point} style={{ bottom: `${values[i] / max * 100}%` }} />
              <span className={styles.monthLabel}>{month.slice(0, 3)}</span>
              {active === i && (
                <span className={styles.tooltip} data-align={i < 3 ? 'left' : i > 8 ? 'right' : 'center'}>
                  <strong>{month}</strong>
                  <span>{year} <b>{label(values[i])}</b></span>
                  {comparison && <span>{year - 1} <b>{label(previous[i])}</b></span>}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

interface PerformanceProps {
  stays: Stay[];
  today: string;
  refreshing: boolean;
  onRefresh: () => void;
  children: ReactNode;
}

export function Performance({ stays, today, refreshing, onRefresh, children }: PerformanceProps) {
  const [selectedYear, setYear] = useState<number>();
  const currentYear = Number(today.slice(0, 4));
  const [selectedCurrency, setCurrency] = useState<string>();
  const [metric, setMetric] = useState<Metric>('revenue');
  const currencies = useMemo(() =>
    [...new Set(stays.map(paymentCurrency).filter((code): code is string => !!code))].sort(), [stays]);
  const currency = selectedCurrency && currencies.includes(selectedCurrency) ? selectedCurrency :
    currencies.includes('EUR') ? 'EUR' : currencies[0] || 'EUR';
  const years = new Set([currentYear + 1, currentYear, currentYear - 1]);
  let nextStayYear: number | undefined;
  for (const stay of stays) {
    const checkInYear = Number(stay.startdate.slice(0, 4));
    years.add(checkInYear);
    years.add(Number(stay.enddate.slice(0, 4)));
    if (stay.status === 'CONFIRMED' && stay.enddate > today) {
      // Keep the current year for an in-house stay that began last December.
      const stayYear = Math.max(currentYear, checkInYear);
      nextStayYear = Math.min(nextStayYear ?? stayYear, stayYear);
    }
  }
  const year = selectedYear ?? nextStayYear ?? currentYear;
  years.add(year);
  const current = useMemo(() => annualOverview(stays, year, currency), [stays, year, currency]);
  const prior = useMemo(() => annualOverview(stays, year - 1, currency), [stays, year, currency]);

  return (
    <div className={styles.performance}>
      <div className={styles.toolbar}>
        <h2 className={ui.heading}>Performance</h2>
        <Popover trigger={['click', 'hover']} title="How the figures are calculated" content={
          <div className={styles.help}>
            The dashboard opens on the year of the current or next confirmed stay.
            Confirmed and completed stays count in their check-in month. Revenue includes completed booking
            payments in the selected currency only. Occupancy counts each booked night once, excluding
            check-out, divided by all calendar nights. Changes compare full years, including future stays.
          </div>
        }>
          <button className={ui.iconButton} aria-label="How the figures are calculated"><CircleHelp size={15} /></button>
        </Popover>
        <button className={ui.iconButton} disabled={refreshing} onClick={onRefresh} title="Refresh bookings" aria-label="Refresh bookings">
          <RefreshCw size={15} className={refreshing ? ui.spinning : undefined} />
        </button>
        {currencies.length > 1 && (
          <label className={styles.select}>
            <select aria-label="Revenue currency" value={currency} onChange={event => setCurrency(event.target.value)}>
              {currencies.map(code => <option key={code}>{code}</option>)}
            </select>
            <ChevronDown size={14} />
          </label>
        )}
        {nextStayYear !== undefined && year !== nextStayYear && (
          <button type="button" className={styles.nextStay} onClick={() => setYear(undefined)}>Show {nextStayYear} stays</button>
        )}
        <label className={styles.select}>
          <select aria-label="Performance year" value={year} onChange={event => setYear(Number(event.target.value))}>
            {[...years].sort((a, b) => b - a).map(option => <option key={option}>{option}</option>)}
          </select>
          <ChevronDown size={14} />
        </label>
      </div>
      <div className={styles.cards}>
        {(Object.keys(metrics) as Metric[]).map(key => {
          const { title, icon: Icon } = metrics[key];
          const values = current.months.map(month => month[key]);
          const value = current.totals[key];
          return (
            <button key={key} className={`${ui.panel} ${styles.stat} ${styles[key]}`}
              aria-pressed={metric === key} onClick={() => setMetric(key)} title={`Show ${title.toLowerCase()} by month`}>
              <span className={styles.label}><span><Icon size={17} /></span>{title}</span>
              <span className={styles.statBody}>
                <strong title={format(key, value, currency)}>
                  {key === 'revenue' && value >= 100000
                    ? money(value, currency, true)
                    : format(key, value, currency)}
                </strong>
                {value > 0 && <span className={styles.spark}><Trend values={values} max={Math.max(1, ...values)} /></span>}
              </span>
              <Change value={value} previous={prior.totals[key]} year={year - 1} />
            </button>
          );
        })}
      </div>
      <div className={styles.details}>
        <MonthlyChart metric={metric} year={year} currency={currency}
          values={current.months.map(month => month[metric])} previous={prior.months.map(month => month[metric])} />
        {children}
      </div>
    </div>
  );
}
