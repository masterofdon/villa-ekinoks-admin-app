'use client';

import React from 'react';
import { Tooltip } from 'antd';
import { LogOut } from 'lucide-react';
import {
  arePropsEqualForMonth, CalendarIndex, getBookingLabel, getDayTitle, getDaysInMonth, getFirstWeekdayOffset,
  getGuestName, isDateInSelection, isDatePast, isSameDay, WEEKDAY_NAMES
} from '@/lib/calendar-utils';
import { BookingTag } from './BookingTag';
import styles from './CalendarMonthViewComponent.module.css';

interface CalendarMonthViewComponentProps {
  period: string; // MMYYYY format
  index: CalendarIndex;
  selectedStartDate?: Date | null;
  selectedEndDate?: Date | null;
  onDateSelect?: (date: Date) => void;
  onStartDateAdjust?: (date: Date) => void;
  onEndDateAdjust?: (date: Date) => void;
  onMouseDown?: (date: Date) => void;
  onMouseEnter?: (date: Date) => void;
  onMouseUp?: () => void;
  isDragging?: boolean;
}

const CalendarMonthView: React.FC<CalendarMonthViewComponentProps> = ({
  period,
  index,
  selectedStartDate,
  selectedEndDate,
  onDateSelect,
  onStartDateAdjust,
  onEndDateAdjust,
  onMouseDown,
  onMouseEnter,
  onMouseUp,
  isDragging
}) => {
  // Parse the period (MMYYYY)
  const month = parseInt(period.substring(0, 2)) - 1; // Month is 0-indexed
  const year = parseInt(period.substring(2, 6));

  const today = new Date();
  const offset = getFirstWeekdayOffset(year, month);
  const days = Array.from({ length: getDaysInMonth(year, month) }, (_, i) => {
    const date = new Date(year, month, i + 1);
    const info = index.getDayInfo(date);
    return {
      date,
      info,
      row: Math.floor((offset + i) / 7) + 1,
      column: (offset + i) % 7 + 1,
      isPast: isDatePast(date),
      isSelected: isDateInSelection(date, selectedStartDate, selectedEndDate),
      isSelectStart: selectedStartDate && isSameDay(date, selectedStartDate),
      isSelectEnd: selectedEndDate && isSameDay(date, selectedEndDate)
    };
  });

  return (
    <div className={`${styles.div} ${isDragging ? styles.div2 : ''}`}>
      {/* Days of week header */}
      <div className={styles.div3}>
        {WEEKDAY_NAMES.map(day => (
          <div key={day} className={styles.div4}>
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className={styles.div5}>
        {days.map(({ date, info, row, column, isPast, isSelected, isSelectStart, isSelectEnd }, i) => {
          const { booking, checkout, isBooked, isClosed, price } = info;
          // A single label spans the occupied nights in this row, restarting after a week or month break.
          let span = 0;
          if (booking && (column === 1 || days[i - 1]?.info.booking !== booking)) {
            while (column + span <= 7 && days[i + span]?.info.booking === booking) span++;
          }

          return (
            <React.Fragment key={i}>
              <div
                style={{ gridRow: row, gridColumn: column }}
                className={`${styles.div7} ${isSelected ? styles.selected :
                  isClosed ? styles.div9 : isBooked ? styles.div10 : styles.div11
                } ${styles.div8} ${isBooked || isPast ? styles.unselectable : ''} ${isPast ? styles.past : ''}`}
                aria-current={isSameDay(date, today) ? 'date' : undefined}
                title={getDayTitle(info)}
                onClick={() => !isDragging && onDateSelect?.(date)}
                onMouseDown={() => onMouseDown?.(date)}
                onMouseEnter={() => onMouseEnter?.(date)}
                onMouseUp={() => onMouseUp?.()}
              >
                <div className={`${styles.div12} ${isClosed ? styles.div13 : isBooked ? styles.div14 : styles.div15}`}>
                  {i + 1}
                </div>

                {checkout && !booking && (
                  <div className={styles.checkout}>
                    <LogOut size={13} aria-label="Checkout" />
                    <span>{getGuestName(checkout)}</span>
                  </div>
                )}

                {/* Selection Handlers */}
                {isSelectStart && (
                  <div className={styles.div21}>
                    <div
                      className={styles.div22}
                      title="Click to adjust start date"
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartDateAdjust?.(date);
                      }}
                    >
                      <div className={styles.div23}>
                        <div className={styles.div24}></div>
                      </div>
                    </div>
                  </div>
                )}

                {isSelectEnd && (
                  <div className={styles.div25}>
                    <div
                      className={styles.div26}
                      title="Click to adjust end date"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEndDateAdjust?.(date);
                      }}
                    >
                      <div className={styles.div23}>
                        <div className={styles.div24}></div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Price display */}
                <div className={styles.div27}>
                  {isClosed ? (
                    <div className={styles.div28}>
                      {info.channel ? 'Blocked' : 'Closed'}
                    </div>
                  ) : isBooked ? (
                    <div className={styles.div29}>
                      Booked
                    </div>
                  ) : price ? (
                    <div className={styles.div30}>
                      <div className={styles.div31}>
                        {price.amount} {price.currency}
                      </div>
                    </div>
                  ) : null}
                  {info.minimumNights !== undefined && <span className={styles.minimum} aria-label={`Minimum stay in nights: ${info.minimumNights}`}>
                    Min {info.minimumNights}n
                  </span>}
                </div>
              </div>
              {booking && span > 0 && (
                <Tooltip title={getBookingLabel(booking)} trigger={['hover', 'click']}>
                  <button
                    type="button"
                    aria-label={getBookingLabel(booking)}
                    className={styles.banner}
                    style={{ gridRow: row, gridColumn: `${column} / span ${span}` }}
                  >
                    <BookingTag booking={booking} />
                  </button>
                </Tooltip>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

export const CalendarMonthViewComponent = React.memo(CalendarMonthView, (prev, next) => {
  const month = parseInt(next.period.substring(0, 2)) - 1;
  const year = parseInt(next.period.substring(2, 6));
  return arePropsEqualForMonth(prev, next, year, month);
});
