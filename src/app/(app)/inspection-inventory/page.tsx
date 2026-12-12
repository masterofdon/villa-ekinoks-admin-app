'use client';

import { useCurrentUser } from '@/hooks/api';
import type { VillaAdminUser } from '@/types';
import { InventoryEditor } from '@/components/inspection/InventoryEditor';

export default function InspectionInventoryPage() {
  const user = useCurrentUser();
  const villa = (user.data as VillaAdminUser | undefined)?.villa;
  if (user.isPending) return <p>Loading villa…</p>;
  if (!villa) return <p>No active villa available.</p>;
  return <InventoryEditor key={villa.id} villaid={villa.id} />;
}
