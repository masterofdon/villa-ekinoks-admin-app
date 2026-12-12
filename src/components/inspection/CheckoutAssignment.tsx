'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Select } from 'antd';
import { checkoutApi } from '@/lib/inspection';
import type { InspectionSnapshot } from '@/types/inspection';

export function CheckoutAssignment({ villaid, bookingid, inspection }: {
  villaid: string; bookingid: string; inspection: InspectionSnapshot;
}) {
  const client = useQueryClient();
  const key = ['booking-inventory', villaid, bookingid];
  const staff = useQuery({ queryKey: ['inspection-employees', villaid], queryFn: () => checkoutApi.employees(villaid) });
  const assign = useMutation({
    mutationFn: (id: string) => checkoutApi.assign(villaid, inspection.id, id, inspection.revision),
    onSuccess: data => client.setQueryData(key, data),
    onError: () => client.invalidateQueries({ queryKey: key }),
  });
  return <section>
    <p><strong>Assigned employee</strong></p>
    <Select aria-label="Assigned employee" style={{ width: '100%', maxWidth: 360 }} size="large"
      value={inspection.assigneeid || undefined} placeholder="Choose an employee"
      options={staff.data?.map(person => ({ value: person.id, label: person.label }))}
      loading={staff.isPending || assign.isPending} disabled={!staff.data?.length || assign.isPending}
      onChange={id => assign.mutate(id)} />
    {staff.isError && <p role="alert">Could not load employees. <button onClick={() => staff.refetch()}>Retry</button></p>}
    {staff.data?.length === 0 && <p>No active employees are assigned to this villa.</p>}
    {assign.isError && <Alert type="error" message="Assignment failed. Check the latest checklist and try again." />}
  </section>;
}
