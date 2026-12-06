'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useVillaBookings } from '@/hooks/api';
import { VillaBookingsFilter, VillaBookingSummaryView, VillaBookingStatus } from '@/types';
import { formatDisplayDate, formatDateTime, htmlDateToYYYYMMDD, yyyymmddToHtmlDate } from '@/lib/date-utils';
import { getBookingStatusColor, formatCurrency, calculateBookingNights } from '@/lib/booking-utils';
import { Card, CardContent, Input, Label } from '@/components/ui';
import { ChevronRight, Calendar, Users, CreditCard, Clock, Filter, Moon, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SearchToolbar } from '@/components/ui/SearchToolbar';
import { BookingDetailsPage } from './BookingDetailsPage';
import { CreateManualBookingModal } from './CreateManualBookingModal';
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
              <span>{service.item.name} × {service.quantity}</span>
              <span>{service.payment
                ? formatCurrency((Number(service.item.price.amount) * service.quantity).toString(), service.payment.currency)
                : '—'}</span>
            </p>
          ))}
        </div>
      )}
      <div className={styles.metadata}>
        <span><Clock size={13} />Created {formatDateTime(booking.timestamps.creationdate)}</span>
        <span>Booking ID {booking.id}</span>
      </div>
    </Card>
  );
}

type BookingsFilterState = Omit<VillaBookingsFilter, 'villaid'>;

const BookingsToolbar: React.FC<{
  filter: BookingsFilterState;
  onFilterChange: React.Dispatch<React.SetStateAction<BookingsFilterState>>;
  onNewBooking: () => void;
}> = ({ filter, onFilterChange, onNewBooking }) => {
  const [localQuery, setLocalQuery] = useState(filter.query || '');
  const [filtersOpen, setFiltersOpen] = useState(Boolean(filter.startdate || filter.enddate));

  // Keep the input in sync when the filter is reset from outside (e.g. empty-state button)
  const [prevFilterQuery, setPrevFilterQuery] = useState(filter.query);
  if (filter.query !== prevFilterQuery) {
    setPrevFilterQuery(filter.query);
    if ((filter.query || '') !== localQuery.trim()) setLocalQuery(filter.query || '');
  }

  // Debounce search input before applying it to the filter
  useEffect(() => {
    const trimmed = localQuery.trim();
    if (trimmed === (filter.query || '')) return;
    const timer = setTimeout(() => {
      onFilterChange(prev => ({ ...prev, query: trimmed || undefined, page: 0 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [localQuery, filter.query, onFilterChange]);

  const activeDateFilters = (filter.startdate ? 1 : 0) + (filter.enddate ? 1 : 0);

  const handleDateChange = (key: 'startdate' | 'enddate', value: string) => {
    onFilterChange(prev => ({ ...prev, [key]: htmlDateToYYYYMMDD(value) || undefined, page: 0 }));
  };

  const handleClearDates = () => {
    onFilterChange(prev => ({ ...prev, startdate: undefined, enddate: undefined, page: 0 }));
  };

  return (
    <SearchToolbar itemsLabel="bookings" placeholder="Search by guest, email or booking ID…"
      query={localQuery} onQueryChange={setLocalQuery}
      filters={filtersOpen && (
        <div className={styles.filters}>
          <div>
            <Label htmlFor="startdate">Start date</Label>
            <Input id="startdate" type="date" value={yyyymmddToHtmlDate(filter.startdate || '')}
              onChange={event => handleDateChange('startdate', event.target.value)} />
          </div>
          <div>
            <Label htmlFor="enddate">End date</Label>
            <Input id="enddate" type="date" value={yyyymmddToHtmlDate(filter.enddate || '')}
              onChange={event => handleDateChange('enddate', event.target.value)} />
          </div>
          <Button variant="outline" onClick={handleClearDates} disabled={!activeDateFilters}>
            Clear dates
          </Button>
        </div>
      )}>
      <Button variant={filtersOpen ? 'secondary' : 'outline'} onClick={() => setFiltersOpen(open => !open)}
        aria-expanded={filtersOpen}>
        <Filter size={16} /> Filters {activeDateFilters > 0 && <span>({activeDateFilters})</span>}
      </Button>
      <Button onClick={onNewBooking}><Plus size={16} /> New Booking</Button>
    </SearchToolbar>
  );
};

export const BookingsManagementPage: React.FC<{
  mode?: 'modal' | 'navigation';
}> = ({ mode = 'navigation' }) => {
  const router = useRouter();
  const [filter, setFilter] = useState<Omit<VillaBookingsFilter, 'villaid'>>({
    page: 0,
    size: 10000,
  });

  const [selectedBooking, setSelectedBooking] = useState<VillaBookingSummaryView | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const { data: bookingsData, isLoading, error } = useVillaBookings(filter);

  const handleBookingClick = (booking: VillaBookingSummaryView) => {
    if (mode === 'navigation') {
      router.push(`/bookings/${booking.id}`);
    } else {
      setSelectedBooking(booking);
    }
  };

  const handleBackToList = () => {
    setSelectedBooking(null);
  };

  const handleStatusChange = async (bookingId: string, newStatus: VillaBookingStatus) => {
    // TODO: Implement API call to update booking status
    console.log('Updating booking status:', bookingId, newStatus);

    if (newStatus === 'CANCELLED') {
      setSelectedBooking(null);
      return;
    }

    // Update the selected booking if it's the one being changed
    if (selectedBooking && selectedBooking.id === bookingId) {
      setSelectedBooking({
        ...selectedBooking,
        status: newStatus,
        timestamps: {
          ...selectedBooking.timestamps,
          lastupdate: Date.now()
        }
      });
    }
  };

  const handleEditBooking = (bookingId: string) => {
    // TODO: Implement edit booking functionality
    console.log('Edit booking:', bookingId);
  };

  const handleDeleteBooking = (bookingId: string) => {
    setSelectedBooking(null);
  };

  // If a booking is selected and we're in modal mode, show the details page
  if (selectedBooking && mode === 'modal') {
    return (
      <BookingDetailsPage
        booking={selectedBooking}
        onBack={handleBackToList}
        onStatusChange={handleStatusChange}
        onEdit={handleEditBooking}
        onDelete={handleDeleteBooking}
      />
    );
  }

  const hasFilters = filter.query || filter.startdate || filter.enddate;
  return (
    <>
      <BookingsToolbar filter={filter} onFilterChange={setFilter} onNewBooking={() => setIsCreateModalOpen(true)} />
      {error ? (
        <Card><CardContent className={styles.empty}>
          <h2 role="alert">Could not load bookings</h2>
          <p>{error.message}</p>
        </CardContent></Card>
      ) : isLoading ? (
        <Card><CardContent className={styles.empty}><p role="status">Loading bookings…</p></CardContent></Card>
      ) : bookingsData?.content.length ? (
        <div className={styles.list}>
          {bookingsData.content.map(booking => (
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
      <CreateManualBookingModal isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)} onSuccess={() => setIsCreateModalOpen(false)} />
    </>
  );
};
