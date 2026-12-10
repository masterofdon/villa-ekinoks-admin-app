import { isAxiosError } from 'axios';
import type { InboxSource, InboxThread } from '@/types';

export type InboxRow = { source: InboxSource; thread: InboxThread; context: string };
export const states = {
  OPEN: 'Needs reply', ANSWERED: 'Answered', UNCONFIRMED: 'Check delivery',
  EXPIRED: 'Window closed', VIEW_ONLY: 'View only',
};

export function inboxError(error: unknown, fallback: string) {
  if (isAxiosError(error) && [400, 404, 422, 429, 502, 504].includes(error.response?.status ?? 0)
      && typeof error.response?.data?.message === 'string') return error.response.data.message;
  return fallback;
}

export function inboxStatus(thread: InboxThread, now = Date.now()) {
  return thread.status === 'OPEN' && thread.expiresat && thread.expiresat <= now ? 'EXPIRED' : thread.status;
}
