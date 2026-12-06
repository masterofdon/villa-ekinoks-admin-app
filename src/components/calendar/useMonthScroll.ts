import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { monthKey } from '@/lib/calendar-utils';
import type { CalendarScrollTarget } from './calendarViewTypes';

// A section counts as focused once its top passes this offset from the container top
const FOCUS_OFFSET_PX = 120;
const NEAR_END_PX = 1500;

interface UseMonthScrollOptions {
  scrollTarget: CalendarScrollTarget;
  // Year views only have one section per year (keyed as month 0)
  granularity: 'month' | 'year';
  onFocusChange: (year: number, month: number) => void;
  onNearEnd: () => void;
}

/**
 * Scroll container behaviour shared by all calendar views. Sections must carry a
 * `data-month-key` attribute (see monthKey). Reports the section currently in focus
 * while scrolling and scrolls to `scrollTarget` on mount and whenever it changes.
 */
export const useMonthScroll = ({
  scrollTarget,
  granularity,
  onFocusChange,
  onNearEnd
}: UseMonthScrollOptions) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef(0);
  const anchor = useRef<{ section: HTMLElement; offset: number } | null>(null);
  const callbacksRef = useRef({ onFocusChange, onNearEnd });

  useEffect(() => {
    callbacksRef.current = { onFocusChange, onNearEnd };
  });

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // Year views anchor on the row of months (data-scroll-key) containing the target month
    const section =
      (granularity === 'year'
        ? container.querySelector<HTMLElement>(
            `[data-scroll-key="${monthKey(scrollTarget.year, scrollTarget.month)}"]`
          )
        : null) ??
      container.querySelector<HTMLElement>(
        `[data-month-key="${monthKey(scrollTarget.year, granularity === 'year' ? 0 : scrollTarget.month)}"]`
      );
    if (!section) return;
    anchor.current = { section, offset: 0 };
    container.scrollTop +=
      section.getBoundingClientRect().top - container.getBoundingClientRect().top;
  }, [scrollTarget, granularity]);

  // Preserve the visible month as cells resize or the year grid changes column count.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let width = container.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === container.clientWidth) return;
      width = container.clientWidth;
      if (!anchor.current) return;
      const { section, offset } = anchor.current;
      container.scrollTop += section.getBoundingClientRect().top
        - container.getBoundingClientRect().top - offset;
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    };
  }, []);

  const handleScroll = useCallback(() => {
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      const container = containerRef.current;
      if (!container) return;

      const top = container.getBoundingClientRect().top;
      const threshold = top + FOCUS_OFFSET_PX;
      let focusedKey: string | undefined;
      for (const section of container.querySelectorAll<HTMLElement>('[data-month-key]')) {
        const sectionTop = section.getBoundingClientRect().top;
        if (sectionTop > threshold) break;
        focusedKey = section.dataset.monthKey;
        anchor.current = { section, offset: sectionTop - top };
      }
      if (granularity === 'year' && anchor.current) {
        // Anchor to the first month of the visible row within this year.
        for (const tile of anchor.current.section.querySelectorAll<HTMLElement>('[data-scroll-key]')) {
          const offset = tile.getBoundingClientRect().top - top;
          if (offset > FOCUS_OFFSET_PX) break;
          if (offset > anchor.current.offset) anchor.current = { section: tile, offset };
        }
      }
      if (focusedKey) {
        const [year, month] = focusedKey.split('-').map(Number);
        callbacksRef.current.onFocusChange(year, month);
      }

      const remaining = container.scrollHeight - container.scrollTop - container.clientHeight;
      if (remaining < NEAR_END_PX) callbacksRef.current.onNearEnd();
    });
  }, [granularity]);

  return { containerRef, handleScroll };
};
