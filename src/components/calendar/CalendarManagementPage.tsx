'use client';

import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui';
import { CalendarHeader } from '@/components/calendar/CalendarHeader';
import { CalendarListView } from '@/components/calendar/CalendarListView';
import { CalendarMonthsView } from '@/components/calendar/CalendarMonthsView';
import { CalendarYearView } from '@/components/calendar/CalendarYearView';
import type { CalendarScrollTarget } from '@/components/calendar/calendarViewTypes';
import {
  addMonths,
  buildCalendarIndex,
  buildChannelCalendarIndex,
  CalendarFocus,
  clampSelectionEnd,
  isDateSelectable,
  isRangeSelectable,
  CalendarViewMode,
  MONTH_NAMES
} from '@/lib/calendar-utils';
import type { ChannelFeed, VillaAdminUser, VillaPricingWithVillaBooking } from '@/types';
import { useAllVillaBookings, useCurrentVillaPricing, useAuthState, useUpdateMinimumNights } from '@/hooks/api';
import { App } from 'antd';
import Link from 'next/link';
import { ArrowUpRight, BookOpen, Calculator, CalendarRange } from 'lucide-react';
import { api } from '@/lib/api';
import styles from './CalendarManagementPage.module.css';

// Types for pricing operations
type UpdatePricingRangeAction = "ADD" | "DELETE";

type Price = {
  amount: string;
  currency: string;
};

type Update_PricingRange_WC_MLS_XAction = {
  action: UpdatePricingRangeAction;
  startperiod: string; // YYYYMMDD
  endperiod: string; // YYYYMMDD
  pricepernight: Price;
};

type PriceCheck =
  | { ok: true }
  | { ok: false; level: 'error' | 'warning' | 'info'; message: string; reformat?: string };

const checkPriceAmount = (amount: string, currency: string): PriceCheck => {
  if (!amount || !currency) {
    return { ok: false, level: 'warning', message: 'Please enter price amount and currency' };
  }

  const priceNumber = Number.parseFloat(amount);
  if (Number.isNaN(priceNumber) || priceNumber <= 0) {
    return { ok: false, level: 'error', message: 'Price amount must be a valid positive number' };
  }

  const decimalPart = amount.includes('.') ? amount.split('.')[1] : '';
  if (decimalPart.length > 2) {
    return {
      ok: false,
      level: 'warning',
      message: 'Price amount should have at most 2 decimal places (e.g., 150.99)'
    };
  }

  const formattedPrice = priceNumber.toFixed(2);
  if (amount !== formattedPrice && amount !== priceNumber.toString()) {
    return {
      ok: false,
      level: 'info',
      message: 'Price amount has been formatted to 2 decimal places',
      reformat: formattedPrice
    };
  }

  return { ok: true };
};

const VIEW_MODE_STORAGE_KEY = 'calendar-view-mode';
const DEFAULT_VIEW_MODE: CalendarViewMode = 'month';
// Year view opens on the row holding the last three months of the current year
const YEAR_VIEW_OPEN_MONTH = 9;

const readSavedViewMode = (): CalendarViewMode => {
  if (typeof window === 'undefined') return DEFAULT_VIEW_MODE;
  const saved = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
  return saved === 'list' || saved === 'month' || saved === 'year' ? saved : DEFAULT_VIEW_MODE;
};

type MinimumPeriod = { startperiod: string; endperiod: string };

function MinimumNightsForm({ villaId, saved, period, hasOverrides, fallback }: {
  villaId: string;
  saved?: number;
  period?: MinimumPeriod;
  hasOverrides: boolean;
  fallback: number;
}) {
  const { notification } = App.useApp();
  const [value, setValue] = useState(saved === undefined ? '' : String(saved));
  const update = useUpdateMinimumNights(villaId);
  const nights = Number(value);
  const valid = Number.isInteger(nights) && nights >= 1 && nights <= 365;

  const unchanged = nights === saved && !period;
  const save = async (reset: boolean) => {
    if (update.isPending || (!reset && (!valid || unchanged))) return;
    try {
      await update.mutateAsync(reset && period ? { ...period, reset: true } : { ...period, minimumnights: nights });
      notification.success({ message: reset ? 'Default restored' : 'Minimum stay updated' });
    } catch {
      notification.error({ message: 'Could not save the minimum stay. Please try again.' });
    }
  };

  return (
    <form className={styles.minimumStay} onSubmit={(event) => {
      event.preventDefault();
      void save(false);
    }}>
      <Label htmlFor="minimum-nights">{period ? 'Minimum nights for selected dates' : 'Default minimum nights'}</Label>
      <div>
        <Input
          id="minimum-nights"
          placeholder={saved === undefined ? 'Mixed' : undefined}
          type="number"
          min={1}
          max={365}
          required
          value={value}
          disabled={update.isPending}
          onChange={(event) => setValue(event.target.value)}
          aria-describedby="minimum-nights-hint"
        />
        <Button type="submit" size="sm" disabled={!valid || unchanged || update.isPending}>
          {update.isPending ? 'Saving…' : 'Save'}
        </Button>
      </div>
      <p className={styles.hint} id="minimum-nights-hint">
        {period
          ? `${period.startperiod === period.endperiod ? 'Applies to this night.' : 'Includes both dates.'} Villa default is ${fallback}. The highest minimum across the nights stayed applies.`
          : 'Applies to nights without an override. Select dates to set a different minimum.'}
      </p>
      {period && hasOverrides && (
        <Button type="button" size="sm" disabled={update.isPending} onClick={() => void save(true)}>
          Restore villa default
        </Button>
      )}
    </form>
  );
}

interface CalendarManagementPageProps {
  initialPricing?: VillaPricingWithVillaBooking;
  feed?: ChannelFeed;
  initialMonth?: CalendarFocus;
  onMonthChange?: (focus: CalendarFocus) => void;
}

export const CalendarManagementPage: React.FC<CalendarManagementPageProps> = ({
  initialPricing, initialMonth, onMonthChange, feed
}) => {
  const { notification } = App.useApp();
  // The calendar always opens on the current date; only the view mode is remembered
  const [viewMode, setViewMode] = useState<CalendarViewMode>(readSavedViewMode);
  const [focus, setFocus] = useState<CalendarFocus>(() => {
    const today = new Date();
    return initialMonth ?? { year: today.getFullYear(), month: today.getMonth() };
  });
  // Changing this object makes the active view scroll to that month/year
  const [scrollTarget, setScrollTarget] = useState<CalendarScrollTarget>(() => {
    const today = new Date();
    return initialMonth ?? {
      year: today.getFullYear(),
      month: viewMode === 'year' ? YEAR_VIEW_OPEN_MONTH : today.getMonth()
    };
  });
  const [yearRange, setYearRange] = useState(() => {
    const todayYear = new Date().getFullYear();
    return { start: Math.min(todayYear, focus.year) - 1, end: Math.max(todayYear, focus.year) + 2 };
  });
  useEffect(() => { onMonthChange?.(focus); }, [focus, onMonthChange]);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // Selection state
  const [selectedStartDate, setSelectedStartDate] = useState<Date | null>(null);
  const [selectedEndDate, setSelectedEndDate] = useState<Date | null>(null);
  const [adjustmentMode, setAdjustmentMode] = useState<'start' | 'end' | null>(null);

  // Drag selection state
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartDate, setDragStartDate] = useState<Date | null>(null);

  // Pricing operations state
  const [selectedAction, setSelectedAction] = useState<UpdatePricingRangeAction>('ADD');
  const [priceAmount, setPriceAmount] = useState('');
  const [priceCurrency, setPriceCurrency] = useState('USD');
  const [isSaving, setIsSaving] = useState(false);

  // Fetch pricing data from API
  const { data: pricingData, isLoading, error } = useCurrentVillaPricing();

  const { user } = useAuthState();
  const villaId = (user as VillaAdminUser | null)?.villa?.id;
  const { data: bookings } = useAllVillaBookings(villaId);

  const queryClient = useQueryClient();
  const pricing = initialPricing || pricingData;
  const calendarIndex = useMemo(
    () => feed ? buildChannelCalendarIndex(feed) : pricing ? buildCalendarIndex(pricing, bookings) : null,
    [pricing, bookings, feed]
  );

  const setOrderedRange = (a: Date, b: Date) => {
    const [start, end] = a <= b ? [a, b] : [b, a];
    setSelectedStartDate(start);
    setSelectedEndDate(end);
  };

  const handleDateSelect = (date: Date) => {
    if (!calendarIndex || !isDateSelectable(calendarIndex, date)) return;

    if (adjustmentMode) {
      // The opposite boundary stays fixed; swap automatically if the dates cross
      const fixedDate = adjustmentMode === 'start' ? selectedEndDate : selectedStartDate;
      if (fixedDate) {
        // Keep adjusting when the new range would cross a booked day
        if (!isRangeSelectable(calendarIndex, date, fixedDate)) return;
        setOrderedRange(date, fixedDate);
      } else if (adjustmentMode === 'start') {
        setSelectedStartDate(date);
      } else {
        setSelectedEndDate(date);
      }
      setAdjustmentMode(null);
      return;
    }

    const isCompletingSelection =
      selectedStartDate &&
      !selectedEndDate &&
      date >= selectedStartDate &&
      isRangeSelectable(calendarIndex, selectedStartDate, date);
    if (isCompletingSelection) {
      setSelectedEndDate(date);
      return;
    }

    // Start a new selection
    setSelectedStartDate(date);
    setSelectedEndDate(null);
  };

  // Clear selection
  const clearSelection = () => {
    setSelectedStartDate(null);
    setSelectedEndDate(null);
    setAdjustmentMode(null);
  };

  // Helper function to format date to YYYYMMDD
  const formatDateToYYYYMMDD = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}${month}${day}`;
  };

  // Reset the editable price only when the selection or its pricing changes.
  const [priceSource, setPriceSource] = useState({ selectedStartDate, selectedEndDate, pricing, feed });
  if (
    priceSource.selectedStartDate !== selectedStartDate ||
    priceSource.selectedEndDate !== selectedEndDate ||
    priceSource.pricing !== pricing ||
    priceSource.feed !== feed
  ) {
    setPriceSource({ selectedStartDate, selectedEndDate, pricing, feed });
    if (!feed && selectedStartDate) {
      const endDate = selectedEndDate || selectedStartDate;
      const pricingRanges = pricing?.pricing?.pricingranges ?? [];

      const priceKeys = new Set<string>();
      let lastPrice: { amount: string; currency: string } | null = null;

      const current = new Date(selectedStartDate);
      const end = new Date(endDate);
      while (current <= end) {
        const dateStr = formatDateToYYYYMMDD(current);
        const range = pricingRanges.find(
          r => r.startperiod <= dateStr && r.endperiod >= dateStr
        );
        if (range) {
          priceKeys.add(`${range.pricepernight.amount}:${range.pricepernight.currency}`);
          lastPrice = range.pricepernight;
        }
        current.setDate(current.getDate() + 1);
      }

      if (priceKeys.size === 1 && lastPrice) {
        setPriceAmount(lastPrice.amount.replace(',', '.'));
        setPriceCurrency(lastPrice.currency);
      } else {
        setPriceAmount('');
      }
    }
  }

  const showPriceCheck = (check: Extract<PriceCheck, { ok: false }>) => {
    if (check.reformat) {
      // Update the input field to show the correct format
      setPriceAmount(check.reformat);
    }
    notification[check.level]({ message: check.message });
  };

  // Handle pricing range update
  const handleSavePricingRange = async () => {
    if (feed) return;
    if (!selectedStartDate || !selectedEndDate) {
      notification.warning({ message: 'Please select a date range first' });
      return;
    }

    const priceCheck: PriceCheck =
      selectedAction === 'ADD' ? checkPriceAmount(priceAmount, priceCurrency) : { ok: true };
    if (!priceCheck.ok) {
      showPriceCheck(priceCheck);
      return;
    }

    if (!user) {
      notification.error({ message: 'User not authenticated' });
      return;
    }

    if (!villaId) {
      notification.error({ message: 'No villa associated with this user' });
      return;
    }

    setIsSaving(true);

    try {
      const payload: Update_PricingRange_WC_MLS_XAction = {
        action: selectedAction,
        startperiod: formatDateToYYYYMMDD(selectedStartDate),
        endperiod: formatDateToYYYYMMDD(selectedEndDate),
        pricepernight: {
          amount: selectedAction === 'ADD' ? Number.parseFloat(priceAmount).toFixed(2) : priceAmount,
          currency: priceCurrency
        }
      };

      await api.put(`/villas/${villaId}/pricing-schema/pricing-ranges`, payload);

      // Invalidate pricing query to refetch updated data
      await queryClient.invalidateQueries({ queryKey: ['current-villa-pricing'] });

      notification.success({ message: 'Pricing range updated successfully!' });
      clearSelection();
      setPriceAmount('');

    } catch (error) {
      console.error('Error updating pricing range:', error);
      notification.error({ message: 'Failed to update pricing range. Please try again.' });
    } finally {
      setIsSaving(false);
    }
  };

  // Handle start date adjustment
  const handleStartDateAdjust = (currentDate: Date) => {
    setAdjustmentMode('start');
  };

  // Handle end date adjustment
  const handleEndDateAdjust = (currentDate: Date) => {
    setAdjustmentMode('end');
  };

  // Drag selection handlers
  const handleMouseDown = (date: Date) => {
    if (!calendarIndex || !isDateSelectable(calendarIndex, date)) return;
    setIsDragging(true);
    setDragStartDate(date);
    setSelectedStartDate(date);
    setSelectedEndDate(null);
    setAdjustmentMode(null);
  };

  const handleMouseEnter = (date: Date) => {
    if (isDragging && dragStartDate && calendarIndex) {
      // Stop extending at the first booked day instead of selecting across it
      setOrderedRange(dragStartDate, clampSelectionEnd(calendarIndex, dragStartDate, date));
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDragStartDate(null);
  };

  // Global mouse up event listener to handle drag ending outside calendar
  // This ensures drag selection works across both calendar months
  useEffect(() => {
    const handleGlobalMouseUp = () => {
      if (isDragging) {
        handleMouseUp();
      }
    };

    document.addEventListener('mouseup', handleGlobalMouseUp);
    document.addEventListener('mouseleave', handleGlobalMouseUp);

    return () => {
      document.removeEventListener('mouseup', handleGlobalMouseUp);
      document.removeEventListener('mouseleave', handleGlobalMouseUp);
    };
  }, [isDragging]);

  useEffect(() => {
    localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
  }, [viewMode]);

  // Navigation
  const navigateTo = useCallback((target: CalendarFocus) => {
    setYearRange(range => ({
      start: Math.min(range.start, target.year),
      end: Math.max(range.end, target.year + 1)
    }));
    setFocus(target);
    setScrollTarget({ ...target });
  }, []);

  const stepPeriod = (direction: -1 | 1) => {
    navigateTo(viewMode === 'year'
      ? { year: focus.year + direction, month: focus.month }
      : addMonths(focus, direction));
  };

  const changeViewMode = (mode: CalendarViewMode) => {
    setViewMode(mode);
    setScrollTarget({ ...focus });
  };

  const handleFocusChange = useCallback(
    (year: number, month: number) => {
      setFocus(prev => {
        if (viewMode === 'year') return prev.year === year ? prev : { year, month: 0 };
        return prev.year === year && prev.month === month ? prev : { year, month };
      });
    },
    [viewMode]
  );

  const handleNearEnd = useCallback(() => {
    setYearRange(range => ({ ...range, end: range.end + 1 }));
  }, []);

  const handleMonthOpen = useCallback(
    (year: number, month: number) => {
      setViewMode('month');
      navigateTo({ year, month });
    },
    [navigateTo]
  );

  // Month cells are memoized, so the selection callbacks handed to the views must keep a
  // stable identity while always running the latest handler
  const latestHandlers = useRef({
    handleDateSelect,
    handleMouseDown,
    handleMouseEnter,
    handleMouseUp,
    handleStartDateAdjust,
    handleEndDateAdjust
  });
  useLayoutEffect(() => {
    latestHandlers.current = {
      handleDateSelect,
      handleMouseDown,
      handleMouseEnter,
      handleMouseUp,
      handleStartDateAdjust,
      handleEndDateAdjust
    };
  });
  const stableHandlers = useMemo(
    () => ({
      onDateSelect: (date: Date) => latestHandlers.current.handleDateSelect(date),
      onMouseDown: (date: Date) => latestHandlers.current.handleMouseDown(date),
      onMouseEnter: (date: Date) => latestHandlers.current.handleMouseEnter(date),
      onMouseUp: () => latestHandlers.current.handleMouseUp(),
      onStartDateAdjust: (date: Date) => latestHandlers.current.handleStartDateAdjust(date),
      onEndDateAdjust: (date: Date) => latestHandlers.current.handleEndDateAdjust(date)
    }),
    []
  );

  // Keyboard shortcuts
  const keyHandlerRef = useRef<(event: KeyboardEvent) => void>(() => {});
  useLayoutEffect(() => {
    keyHandlerRef.current = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || shortcutsOpen) return;
      const target = event.target as HTMLElement | null;
      const isTextEntry =
        target?.isContentEditable ||
        ['TEXTAREA', 'SELECT'].includes(target?.tagName ?? '') ||
        (target instanceof HTMLInputElement && !['radio', 'checkbox', 'button'].includes(target.type));
      if (isTextEntry) return;

      const today = new Date();
      switch (event.key) {
        case 'l':
        case 'L':
          changeViewMode('list');
          break;
        case 'm':
        case 'M':
          changeViewMode('month');
          break;
        case 'y':
        case 'Y':
          changeViewMode('year');
          break;
        case 't':
        case 'T':
          navigateTo({ year: today.getFullYear(), month: today.getMonth() });
          break;
        case '[':
          stepPeriod(-1);
          break;
        case ']':
          stepPeriod(1);
          break;
        case 'Escape':
          clearSelection();
          break;
        case '?':
          setShortcutsOpen(true);
          break;
        default:
          return;
      }
      event.preventDefault();
    };
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyHandlerRef.current(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  // Loading state
  if (!feed && isLoading) {
    return (
      <div className={styles.div}>
        <div className={styles.div2}>
          <div role="status">Loading calendar data...</div>
        </div>
      </div>
    );
  }

  // Error state
  if (!feed && error && !initialPricing) {
    return (
      <div className={styles.div}>
        <div className={styles.div2}>
          <div className={styles.div4}>
            Error: {error?.message || 'Failed to load pricing data'}
          </div>
        </div>
      </div>
    );
  }

  if ((!feed && !pricing) || !calendarIndex) {
    return (
      <div className={styles.div}>
        <div className={styles.div2}>
          <div role="status">No pricing data available</div>
        </div>
      </div>
    );
  }

  const fallback = pricing?.pricing.minimumnights ?? 1;
  const period = selectedStartDate ? {
    startperiod: formatDateToYYYYMMDD(selectedStartDate),
    endperiod: formatDateToYYYYMMDD(selectedEndDate ?? selectedStartDate),
  } : undefined;
  const values = new Set<number>();
  let selectedDays = 0;
  let hasOverrides = false;
  if (selectedStartDate) {
    const day = new Date(selectedStartDate);
    while (day <= (selectedEndDate ?? selectedStartDate)) {
      selectedDays++;
      if (selectedDays > 366) break;
      const override = pricing?.pricing.minimumnightsbydate?.[formatDateToYYYYMMDD(day)];
      if (override !== undefined) hasOverrides = true;
      values.add(override ?? fallback);
      day.setDate(day.getDate() + 1);
    }
  }
  const saved = period ? (values.size === 1 ? [...values][0] : undefined) : fallback;

  const headerTitle =
    viewMode === 'year' ? `${focus.year}` : `${MONTH_NAMES[focus.month]} ${focus.year}`;
  const ActiveView =
    viewMode === 'list' ? CalendarListView : viewMode === 'year' ? CalendarYearView : CalendarMonthsView;

  return (
    <div className={styles.page}>
      <div className={styles.layout}>
        {/* Left side - Calendar header and scrollable calendar */}
        <div className={styles.calendarPane}>
          <CalendarHeader
            title={headerTitle}
            onStep={stepPeriod}
            viewMode={viewMode}
            onViewModeChange={changeViewMode}
            onToday={() => navigateTo({ year: new Date().getFullYear(), month: new Date().getMonth() })}
            shortcutsOpen={shortcutsOpen}
            onShortcutsOpenChange={setShortcutsOpen}
          />
          <ActiveView
            index={calendarIndex}
            startYear={yearRange.start}
            endYear={yearRange.end}
            scrollTarget={scrollTarget}
            onFocusChange={handleFocusChange}
            onNearEnd={handleNearEnd}
            selectedStartDate={selectedStartDate}
            selectedEndDate={selectedEndDate}
            isDragging={isDragging}
            onMonthOpen={handleMonthOpen}
            {...stableHandlers}
          />
        </div>

        <div className={styles.div11}>
          <div className={styles.div12}>
            <h3 className={styles.h33}><CalendarRange size={18} /> Rates &amp; availability</h3>
            {feed && <p role="status" className={styles.hint}>{feed.channel} · {feed.failed ? 'Refresh failed. Last successful refresh: ' : 'Last refreshed '}{new Date(feed.refreshed).toLocaleString()}</p>}
            {feed && <div className={styles.minimumStay}>
              <h4>{feed.channel} settings</h4>
              <dl className={styles.channelSettings}>
                <dt>Nightly price</dt><dd>Unavailable</dd>
                <dt>Minimum stay</dt><dd>Unavailable</dd>
              </dl>
              <p className={styles.hint}>The connected calendar supplies blocked dates. Prices and stay rules require a rates connection for this listing.</p>
            </div>}
            {!feed && !selectedStartDate && !isDragging && (
              <p className={styles.hint}>Select a date range to set a nightly price or close dates to new bookings.</p>
            )}

            {/* Selection Info */}
            {(selectedStartDate || selectedEndDate || isDragging) && (
              <div className={styles.div13}>
                <h4 className={styles.h4}>Selected Period</h4>
                {isDragging && (
                  <div className={styles.div14}>
                    Dragging to select range...
                  </div>
                )}
                {adjustmentMode && !isDragging && (
                  <div className={styles.div15}>
                    Adjusting {adjustmentMode} date - click a new date
                  </div>
                )}
                <div className={styles.div16}>
                  <div>Start: {selectedStartDate?.toLocaleDateString() || 'Not selected'}</div>
                  <div>End: {selectedEndDate?.toLocaleDateString() || 'Not selected'}</div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className={styles.button2}
                  onClick={clearSelection}
                  disabled={isDragging}
                >
                  Clear Selection
                </Button>
              </div>
            )}

            {/* Pricing Operations */}
            {!feed && selectedStartDate && selectedEndDate && !isDragging && !adjustmentMode && (
              <div className={styles.div17}>
                <h4 className={styles.h42}>Pricing Operations</h4>

                {/* Action Selection */}
                <div className={styles.div18}>
                  <div id="pricing-action-label" className={styles.label}>Action</div>
                  <div className={styles.div19} role="radiogroup" aria-labelledby="pricing-action-label">
                    <label className={styles.label2}>
                      <input
                        type="radio"
                        name="action"
                        value="ADD"
                        checked={selectedAction === 'ADD'}
                        onChange={(e) => setSelectedAction(e.target.value as UpdatePricingRangeAction)}
                        className={styles.input}
                      />
                      <span>Open</span>
                    </label>
                    <label className={styles.label2}>
                      <input
                        type="radio"
                        name="action"
                        value="DELETE"
                        checked={selectedAction === 'DELETE'}
                        onChange={(e) => setSelectedAction(e.target.value as UpdatePricingRangeAction)}
                        className={styles.input}
                      />
                      <span>Close</span>
                    </label>
                  </div>
                </div>

                {/* Price Input (only for ADD action) */}
                {selectedAction === 'ADD' && (
                  <div className={styles.div20}>
                    <div>
                      <label htmlFor="pricing-amount" className={styles.label3}>Amount</label>
                      <input
                        id="pricing-amount"
                        type="text"
                        inputMode="decimal"
                        value={priceAmount}
                        onChange={(e) => setPriceAmount(e.target.value)}
                        placeholder="150.00"
                        className={styles.input2}
                      />
                      <div className={styles.div21}>Format: 150.00</div>
                    </div>
                    <div>
                      <label htmlFor="pricing-currency" className={styles.label3}>Currency</label>
                      <select
                        id="pricing-currency"
                        value={priceCurrency}
                        onChange={(e) => setPriceCurrency(e.target.value)}
                        className={styles.input2}
                      >
                        <option value="USD">USD</option>
                        <option value="EUR">EUR</option>
                        <option value="TRY">TRY</option>
                        <option value="GBP">GBP</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Save Button */}
                <Button
                  size="sm"
                  className={styles.button3}
                  onClick={handleSavePricingRange}
                  disabled={isSaving || (selectedAction === 'ADD' && (!priceAmount || !priceCurrency))}
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            )}

            <div className={styles.key} aria-label="Calendar legend">
              <span>{feed ? 'No block reported' : 'Available'}</span><span hidden={!!feed}>Booked</span><span>{feed ? 'Blocked' : 'Closed'}</span><span>Selected</span>
              {!feed && <div className={styles.minimumKey}>3n = minimum stay of 3 nights</div>}
            </div>
            {!feed && villaId && !isDragging && !adjustmentMode && (
              selectedDays > 366 ? (
                <p className={styles.hint}>Select up to 366 dates to edit minimum nights.</p>
              ) : (
                <MinimumNightsForm
                  key={`${villaId}-${period?.startperiod}-${period?.endperiod}-${saved}-${hasOverrides}`}
                  villaId={villaId}
                  saved={saved}
                  period={period}
                  fallback={fallback}
                  hasOverrides={hasOverrides}
                />
              )
            )}
            <div className={styles.links}>
              <Link href="/bookings"><BookOpen size={16} /> View bookings <ArrowUpRight size={15} /></Link>
              <Link href="/villa-rate-plans"><Calculator size={16} /> Villa rate plans <ArrowUpRight size={15} /></Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
