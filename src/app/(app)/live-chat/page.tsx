import { Suspense } from 'react';
import { LiveChatPage } from '@/components/live-chat/LiveChatPage';

export default function Page() {
  return (
    <Suspense fallback={<p>Loading conversations…</p>}>
      <LiveChatPage />
    </Suspense>
  );
}
