'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useBookingOrigins, useVillaBookings } from '@/hooks/api';
import { VillaBookingsFilter, VillaBookingStatus, VillaBookingSummaryView } from '@/types';
import { formatDisplayDate, formatDateTime, htmlDateToYYYYMMDD, yyyymmddToHtmlDate } from '@/lib/date-utils';
import { getBookingStatusColor, formatCurrency, calculateBookingNights } from '@/lib/booking-utils';
import { Card, CardContent, Input, Label } from '@/components/ui';
import { ChevronRight, Calendar, Users, CreditCard, Clock, Filter, Moon, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SearchToolbar } from '@/components/ui/SearchToolbar';
import { HoldObservations } from './HoldObservations';
import { BookingDetailsPage } from './BookingDetailsPage';
import { BookingPeriodFilter, bookingYearRange } from './BookingPeriodFilter';
import { CreateManualBookingDrawer } from './CreateManualBookingDrawer';
import styles from './BookingsManagementPage.module.css';

function BookingCard({ booking, onClick }: {
  booking: VillaBookingSummaryView;
  onClick: (booking: VillaBookingSummaryView) => void;
}) {
  const person = booking.inquiror?.personalinfo;
  const name = [person?.firstname, person?.lastname].filter(Boolean).join(' ') || booking.bookingcode || 'Guest';
  const payment = booking.bookingpayment;
  const details = [
    { icon: Calendar, label: 'Check-in', value: formatDisplayDate(booking.startdate) },
    { icon: Calendar, label: 'Check-out', value: formatDisplayDate(booking.enddate) },
    { icon: Moon, label: 'Nights', value: calculateBookingNights(booking.startdate, booking.enddate) },
    { icon: Users, label: 'Guests', value: booking.numberofguests },
    { icon: CreditCard, label: 'Total', value: payment ? formatCurrency(payment.amount, payment.currency) : '—' },
  ];

  return (
    <Card className={styles.record}>
      <div className={styles.guest}>
        <span className={styles.avatar} aria-hidden>{person?.firstname?.[0]}{person?.lastname?.[0]}</span>
        <div className={styles.contact}>
          <h2>
            <button onClick={() => onClick(booking)} aria-label={`Open booking for ${name}, ${formatDisplayDate(booking.startdate)}`}>
              {name}
            </button>
          </h2>
          <p>{[person?.email, person?.phonenumber].filter(Boolean).join(' · ')}</p>
        </div>
        <span className={`${styles.status} ${getBookingStatusColor(booking.status)}`}>
          {booking.status.toLowerCase()}
        </span>
        <ChevronRight size={17} aria-hidden />
      </div>
      <dl className={styles.facts}>
        {details.map(({ icon: Icon, label, value }) => (
          <div key={label}>
            <dt><Icon size={14} />{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {!!booking.services?.length && (
        <div className={styles.services}>
          <h3>Additional services</h3>
          {booking.services.map((service, index) => (
            <p key={index}>
              <span>{service.item.name === 'special_discount' ? 'Stay campaign discount' : `${service.item.name} × ${service.quantity}`}</span>
              <span>{service.payment
                ? formatCurrency((Number(service.item.price.amount) * service.quantity).toString(), service.item.price.currency)
                : '—'}</span>
            </p>
          ))}
        </div>
      )}
      <div className={styles.metadata}>
        <span><Clock size={13} />Created {formatDateTime(booking.timestamps.creationdate)}</span>
        {booking.origin && <span>Origin {booking.origin}</span>}
        <span>Booking ID {booking.id}</span>
      </div>
    </Card>
  );
}

const bookingStatuses: VillaBookingStatus[] = ['CONFIRMED', 'PENDING', 'CANCELLED', 'REJECTED', 'COMPLETED'];

type BookingsFilterState = Omit<VillaBookingsFilter, 'villaid'>;

function useDebouncedTextFilter(value?: string) {
  const text = value?.trim() || undefined;
  const [applied, setApplied] = useState(text);

  useEffect(() => {
    if (text === applied) return;
    const timer = setTimeout(() => setApplied(text), 300);
    return () => clearTimeout(timer);
  }, [text, applied]);

  // Clear immediately so resetting dates and text sends one unfiltered request.
  return text ? applied : undefined;
}

function BookingOriginFilter({ value, onChange }: {
  value?: string;
  onChange: (value: string) => void;
}) {
  const { data: origins = [], isLoading, isError, refetch } = useBookingOrigins();
  const selected = origins.find(origin => origin.toLowerCase() === value?.toLowerCase());

  return (
    <div className={styles.originFilter}>
      <Label htmlFor="booking-origin-filter">Booking origin</Label>
      <select id="booking-origin-filter" value={selected ?? value ?? ''}
        disabled={!value && !origins.length} onChange={event => onChange(event.target.value)}>
        <option value="">{isLoading ? 'Loading origins…' : 'All origins'}</option>
        {value && !selected && <option disabled value={value}>{value}</option>}
        {origins.map(origin => <option key={origin} value={origin}>{origin}</option>)}
      </select>
      {isError && (
        <p role="alert">Couldn’t load origins. <button type="button" onClick={() => refetch()}>Retry</button></p>
      )}
    </div>
  );
}

const BookingsToolbar: React.FC<{
  filter: BookingsFilterState;
  onFilterChange: React.Dispatch<React.SetStateAction<BookingsFilterState>>;
  onNewBooking: () => void;
}> = ({ filter, onFilterChange, onNewBooking }) => {
  const activeFilters = [filter.startdate || filter.enddate, filter.origin, filter.status].filter(Boolean).length;
  const [filtersOpen, setFiltersOpen] = useState(activeFilters > 0);

  const changeFilter = (key: 'startdate' | 'enddate' | 'origin' | 'query', value: string) => {
    onFilterChange(prev => ({ ...prev, [key]: value || undefined, page: 0 }));
  };

  const clearFilters = () => {
    onFilterChange(prev => ({ ...prev, startdate: undefined, enddate: undefined, origin: undefined, status: undefined, page: 0 }));
  };

  return (
    <SearchToolbar itemsLabel="bookings" placeholder="Search by guest, email or booking ID…"
      query={filter.query ?? ''} onQueryChange={value => changeFilter('query', value)}
      filters={filtersOpen && (
        <div className={styles.filters}>
          <BookingPeriodFilter startdate={filter.startdate} enddate={filter.enddate}
            onChange={(startdate, enddate) => onFilterChange(prev => ({ ...prev, startdate, enddate, page: 0 }))} />
          <div>
            <Label htmlFor="startdate">Start date</Label>
            <Input id="startdate" type="date" value={yyyymmddToHtmlDate(filter.startdate || '')}
              onChange={event => changeFilter('startdate', htmlDateToYYYYMMDD(event.target.value))} />
          </div>
          <div>
            <Label htmlFor="enddate">End date</Label>
            <Input id="enddate" type="date" value={yyyymmddToHtmlDate(filter.enddate || '')}
              onChange={event => changeFilter('enddate', htmlDateToYYYYMMDD(event.target.value))} />
          </div>
          <div>
            <Label htmlFor="booking-status-filter">Booking status</Label>
            <select id="booking-status-filter" value={filter.status ?? ''}
              onChange={event => {
                const status = bookingStatuses.find(value => value === event.target.value);
                onFilterChange(prev => ({ ...prev, status, page: 0 }));
              }}>
              <option value="">All statuses</option>
              {bookingStatuses.map(status => (
                <option key={status} value={status}>{status[0] + status.slice(1).toLowerCase()}</option>
              ))}
            </select>
          </div>
          <BookingOriginFilter value={filter.origin} onChange={value => changeFilter('origin', value)} />
          <Button variant="outline" onClick={clearFilters} disabled={!activeFilters}>
            Clear filters
          </Button>
        </div>
      )}>
      <Button variant={filtersOpen ? 'secondary' : 'outline'} onClick={() => setFiltersOpen(open => !open)}
        aria-expanded={filtersOpen}>
        <Filter size={16} /> Filters {activeFilters > 0 && <span>({activeFilters})</span>}
      </Button>
      <Button onClick={onNewBooking}><Plus size={16} /> New Booking</Button>
    </SearchToolbar>
  );
};

export const BookingsManagementPage: React.FC<{
  mode?: 'modal' | 'navigation';
}> = ({ mode = 'navigation' }) => {
  const router = useRouter();
  const [filter, setFilter] = useState<BookingsFilterState>(() => ({
    ...bookingYearRange(),
    status: 'CONFIRMED',
    page: 0,
    size: 10000,
  }));

  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);

  const query = useDebouncedTextFilter(filter.query);
  const { data: bookingsData, isLoading, error } = useVillaBookings({ ...filter, query });
  const bookings = bookingsData?.content ?? [];
  const selectedBooking = selectedBookingId && bookings.find(booking => booking.id === selectedBookingId);

  const handleBookingClick = (booking: VillaBookingSummaryView) => {
    if (mode === 'navigation') {
      router.push(`/bookings/${booking.id}`);
    } else {
      setSelectedBookingId(booking.id);
    }
  };

  const handleBackToList = () => {
    setSelectedBookingId(null);
  };

  // If a booking is selected and we're in modal mode, show the details page
  if (selectedBooking && mode === 'modal') {
    return (
      <BookingDetailsPage
        booking={selectedBooking}
        onCancelled={handleBackToList}
      />
    );
  }

  const hasFilters = filter.status || query || filter.origin || filter.startdate || filter.enddate;
  return (
    <>
      <HoldObservations />
      <BookingsToolbar filter={filter} onFilterChange={setFilter} onNewBooking={() => setIsCreateDrawerOpen(true)} />
      {error ? (
        <Card><CardContent className={styles.empty}>
          <h2 role="alert">Could not load bookings</h2>
          <p>{error.message}</p>
        </CardContent></Card>
      ) : isLoading ? (
        <Card><CardContent className={styles.empty}><p role="status">Loading bookings…</p></CardContent></Card>
      ) : bookings.length ? (
        <div className={styles.list}>
          {bookings.map(booking => (
            <BookingCard key={booking.id} booking={booking} onClick={handleBookingClick} />
          ))}
        </div>
      ) : (
        <Card><CardContent className={styles.empty}>
          <Calendar size={30} />
          <h2>No bookings found</h2>
          <p>{hasFilters ? 'No bookings match your filters.' : 'There are no bookings for your villa yet.'}</p>
          {hasFilters && <Button variant="outline" onClick={() => setFilter({ page: 0, size: filter.size })}>Clear filters</Button>}
        </CardContent></Card>
      )}
      <CreateManualBookingDrawer isOpen={isCreateDrawerOpen} preserveDraft
        onClose={() => setIsCreateDrawerOpen(false)} onSuccess={() => setIsCreateDrawerOpen(false)} />
    </>
  );
};
