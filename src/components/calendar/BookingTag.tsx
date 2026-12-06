import { Mail, Phone } from 'lucide-react';
import { getGuestName } from '@/lib/calendar-utils';
import type { SimpleVillaBooking } from '@/types';
import styles from './BookingTag.module.css';

const contactIcons = new Map([
  ['phone', <Phone key="phone" size={13} aria-hidden="true" />],
  ['email', <Mail key="email" size={13} aria-hidden="true" />],
]);

const brands = new Map([
  ['booking', { name: 'Booking.com', icon: 'bookingdotcom' }],
  ['airbnb', { name: 'Airbnb', icon: 'airbnb' }],
  ['expedia', { name: 'Expedia', icon: 'expedia' }],
  ['hotels', { name: 'Hotels.com', icon: 'hotelsdotcom' }],
  ['tripadvisor', { name: 'Tripadvisor', icon: 'tripadvisor' }],
  ['whatsapp', { name: 'WhatsApp', icon: 'whatsapp' }],
  ['instagram', { name: 'Instagram', icon: 'instagram' }],
]);

function getBrand(origin: string) {
  const host = origin.toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, '').split(/[/?#]/)[0];
  const key = host.replace(/\.com$/, '').replace(/[ _-]/g, '');
  return brands.get(key === 'bookingcom' ? 'booking' : key);
}

export function BookingTag({ booking, compact = false }: {
  booking: SimpleVillaBooking;
  compact?: boolean;
}) {
  const origin = booking.origin?.trim();
  const brand = origin ? getBrand(origin) : undefined;
  const contactIcon = origin ? contactIcons.get(origin.toLowerCase()) : undefined;
  const name = getGuestName(booking);
  const words = name.split(/\s+/);
  const initials = [words[0], words.length > 1 ? words[words.length - 1] : '']
    .map(word => Array.from(word)[0]).join('').toUpperCase();

  return (
    <span className={compact ? styles.compact : styles.tag}>
      {origin && (
        <span className={styles.origin} data-brand={brand?.icon ?? (contactIcon ? 'contact' : undefined)}>
          {brand && (
            <svg width="14" height="14" fill="currentColor" aria-hidden="true">
              <use href={`/booking-origins.svg#${brand.icon}`} />
            </svg>
          )}
          {contactIcon}
          <span className={styles.source}>{brand?.name ?? origin}</span>
        </span>
      )}
      <span className={styles.name}>{name}</span>
      <span className={styles.initials} aria-hidden="true">{initials}</span>
    </span>
  );
}
