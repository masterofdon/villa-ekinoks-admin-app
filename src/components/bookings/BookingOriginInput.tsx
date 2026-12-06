'use client';

import { useState } from 'react';
import { AutoComplete } from 'antd';
import { ChevronDown } from 'lucide-react';
import { useBookingOrigins } from '@/hooks/api';
import styles from './BookingOriginInput.module.css';

interface BookingOriginInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  disabled?: boolean;
  className?: string;
}

export function BookingOriginInput({ id, value, onChange, autoFocus, disabled, className }: BookingOriginInputProps) {
  const { data: origins = [], isError, refetch } = useBookingOrigins();
  // Opening an existing booking should show every origin until the user starts typing.
  const [search, setSearch] = useState('');
  const options = origins
    .filter(origin => origin.toLowerCase().includes(search))
    .map(origin => ({ value: origin }));

  return (
    <div className={className}>
      <AutoComplete<string>
        id={id}
        className={styles.input}
        size="large"
        autoFocus={autoFocus}
        disabled={disabled}
        allowClear
        maxLength={255}
        placeholder={origins.length ? 'Choose or type an origin' : 'Type an origin, e.g. booking.com'}
        suffixIcon={origins.length ? <ChevronDown size={16} aria-hidden /> : null}
        value={value}
        options={options}
        filterOption={false}
        defaultActiveFirstOption={false}
        onSearch={text => setSearch(text.trim().toLowerCase())}
        onBlur={() => setSearch('')}
        onSelect={() => setSearch('')}
        onChange={next => onChange(next ?? '')}
      />
      {isError && (
        <p role="status" className={styles.message}>
          Couldn’t load saved origins. You can still type one.{' '}
          <button type="button" onClick={() => refetch()}>Retry</button>
        </p>
      )}
    </div>
  );
}
