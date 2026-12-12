'use client';

import { useCurrentUser } from '@/hooks/api';
import type { VillaAdminUser } from '@/types';
import { MyCheckouts } from '@/components/inspection/MyCheckouts';

export default function MyCheckoutsPage() {
  const user = useCurrentUser();
  const villaid = (user.data as VillaAdminUser | undefined)?.villa?.id;
  if (user.isPending) return <p>Loading villa…</p>;
  if (!villaid || !user.data) return <p>No active villa available.</p>;
  return <MyCheckouts key={user.data.id + villaid} employee={user.data.id} villaid={villaid} />;
}
