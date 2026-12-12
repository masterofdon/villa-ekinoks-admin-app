import type { VillaAdminUser, Villa } from '@/types';

export type AccessibleVilla = Pick<Villa, 'id' | 'publicinfo' | 'privateinfo'> & {
  organizationid: string | null;
  organizationname: string | null;
};

let workspace: { accountId: string; villa: AccessibleVilla } | undefined;

export function activateVilla(accountId: string, villa: AccessibleVilla) {
  workspace = { accountId, villa };
  sessionStorage.setItem('villa-selection-' + accountId, villa.id);
}

export function clearActiveVilla() {
  workspace = undefined;
}

export function selectedVillaId() {
  return workspace?.villa.id;
}

export function withActiveVilla(user: VillaAdminUser): VillaAdminUser {
  if (workspace?.accountId !== user.id) return user;
  return { ...user, villa: workspace.villa };
}
