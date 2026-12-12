'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Popconfirm } from 'antd';
import { isAxiosError } from 'axios';
import type { VillaBookingSummaryView } from '@/types';
import { inspectionApi } from '@/lib/inspection';
import { villaToday } from '@/lib/date-utils';

export function BookingInventory({ villaid, booking }: { villaid: string; booking: VillaBookingSummaryView }) {
  const client = useQueryClient();
  const key = ['booking-inventory', villaid, booking.id];
  const snapshot = useQuery({ queryKey: key, queryFn: () => inspectionApi.snapshot(villaid, booking.id), retry: false });
  const capture = useMutation({
    mutationFn: () => inspectionApi.capture(villaid, booking.id),
    onSuccess: data => client.setQueryData(key, data),
  });
  const today = villaToday(new Date());
  const eligible = booking.status === 'CONFIRMED' && booking.startdate <= today && booking.enddate >= today;
  if (snapshot.isPending || (isAxiosError(snapshot.error) && snapshot.error.response?.status === 403)) return null;
  if (snapshot.isSuccess && !snapshot.data && !eligible) return null;
  return <Card title="Checkout inspection baseline">
    {snapshot.isError ? <Button onClick={() => snapshot.refetch()}>Retry loading baseline</Button>
      : snapshot.data ? <>
        <p>Captured {new Date(snapshot.data.capturedat).toLocaleString()}</p>
        {snapshot.data.latebaseline && <Alert type="warning" message="Captured after arrival. Condition at arrival is unknown." />}
        <ul>{snapshot.data.items.map(({ id, baseline }) => <li key={id}>
          <strong>{baseline.room} · {baseline.name} × {baseline.quantity}</strong>
          <p>{baseline.conditionnotes || 'Condition unknown'} · {baseline.verifiedat
            ? `Verified ${new Date(baseline.verifiedat).toLocaleDateString()}` : 'Unverified'}</p>
          {baseline.instructions && <p>{baseline.instructions}</p>}
        </li>)}</ul>
      </> : <Popconfirm title="Copy the current inventory into this booking?" onConfirm={() => capture.mutate()}>
        <Button loading={capture.isPending}>Capture baseline</Button>
      </Popconfirm>}
    {capture.isError && <Alert type="error" message={(isAxiosError(capture.error) && capture.error.response?.data?.message)
      || 'Could not capture the inventory. Retry after checking the inventory and booking.'} />}
  </Card>;
}
