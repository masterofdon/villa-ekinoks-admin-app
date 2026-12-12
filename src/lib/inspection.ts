import { api } from './api';
import type { GenericApiResponse } from '@/types';
import type { InspectionSnapshot, InventoryInput, InventoryItem } from '@/types/inspection';

const inventoryPath = (villaid: string) => `/villas/${villaid}/inspection-inventory`;

export const inspectionApi = {
  async inventory(villaid: string) {
    return (await api.get<GenericApiResponse<InventoryItem[]>>(inventoryPath(villaid))).data.object;
  },
  async save(villaid: string, input: InventoryInput, id?: string) {
    if (id) await api.put(`${inventoryPath(villaid)}/${id}`, input);
    else await api.post(inventoryPath(villaid), input);
  },
  async archive(villaid: string, item: InventoryItem) {
    await api.delete(`${inventoryPath(villaid)}/${item.id}`, { params: { version: item.version } });
  },
  async snapshot(villaid: string, bookingid: string) {
    return (await api.get<GenericApiResponse<InspectionSnapshot | null>>(
      `${inventoryPath(villaid)}/bookings/${bookingid}`)).data.object;
  },
  async capture(villaid: string, bookingid: string) {
    return (await api.post<GenericApiResponse<InspectionSnapshot>>(
      `${inventoryPath(villaid)}/bookings/${bookingid}`)).data.object;
  },
};
