import { ChannelCalendars } from '@/components/calendar/ChannelCalendars';

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ review?: string }> }) {
  const { review } = await searchParams;
  return <ChannelCalendars review={review === '1'} />;
}
