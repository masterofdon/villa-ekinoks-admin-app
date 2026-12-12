'use client';

import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { forceLogout } from '@/lib/auth-session';
import { api } from '@/lib/api';
import { authApi } from '@/lib/services';
import { activateVilla, selectedVillaId, type AccessibleVilla } from '@/lib/villa-workspace';
import type { GenericApiResponse } from '@/types';

export function useAccessibleVillas() {
  const accountId = authApi.getCurrentUser()?.id;
  return useQuery({
    queryKey: ['accessible-villas', accountId],
    enabled: !!accountId,
    queryFn: async () => {
      const { data } = await api.get<GenericApiResponse<AccessibleVilla[]>>('/villa-admin-users/me/villas');
      const list = data.object;
      if (accountId) {
        const remembered = sessionStorage.getItem('villa-selection-' + accountId);
        const villa = list.find(item => item.id === remembered) ?? (!remembered && list.length === 1 ? list[0] : undefined);
        if (villa) activateVilla(accountId, villa);
      }
      return list;
    },
  });
}

export function switchVilla(id: string) {
  const user = authApi.getCurrentUser();
  if (!user) return;
  sessionStorage.setItem('villa-selection-' + user.id, id);
  // A full navigation discards the previous villa’s forms, subscriptions and query cache.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign('/dashboard');
}

export function VillaWorkspace({ children }: { children: ReactNode }) {
  const villas = useAccessibleVillas();
  const active = selectedVillaId();
  if (villas.isPending) return <p role="status">Loading your villas…</p>;
  if (villas.isError) return <p role="alert">Couldn’t load your villas. <button onClick={() => void villas.refetch()}>Retry</button></p>;
  if (!villas.data.length) return <p>No villas are assigned to your account. <button onClick={forceLogout}>Sign out</button></p>;
  if (!villas.data.some(villa => villa.id === active)) return (
    <main>
      <h1>Choose a villa</h1>
      {villas.data.map(villa => <button key={villa.id} onClick={() => switchVilla(villa.id)}>
        {villa.publicinfo?.name || villa.id}
      </button>)}
    </main>
  );
  return children;
}
