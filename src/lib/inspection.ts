import { api } from './api';
import type { GenericApiResponse } from '@/types';
import type { AssignedCheckout, InspectionEmployee, Observation, InspectionSnapshot, InventoryInput, InventoryItem } from '@/types/inspection';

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

const checkoutPath = (villaid: string) => `/villas/${villaid}/checkout-inspections`;

export const checkoutApi = {
  async employees(villaid: string) {
    return (await api.get<GenericApiResponse<InspectionEmployee[]>>(`${checkoutPath(villaid)}/employees`)).data.object;
  },
  async assign(villaid: string, id: string, employeeid: string, revision: number) {
    return (await api.put<GenericApiResponse<InspectionSnapshot>>(`${checkoutPath(villaid)}/${id}/assignment`,
      { employeeid, revision })).data.object;
  },
  async list(villaid: string) {
    return (await api.get<GenericApiResponse<AssignedCheckout[]>>(checkoutPath(villaid))).data.object;
  },
  async detail(villaid: string, id: string) {
    return (await api.get<GenericApiResponse<InspectionSnapshot>>(`${checkoutPath(villaid)}/${id}`)).data.object;
  },
  async record(villaid: string, id: string, lineid: string, revision: number, observation: Observation) {
    return (await api.put<GenericApiResponse<InspectionSnapshot>>(`${checkoutPath(villaid)}/${id}/items/${lineid}`,
      { revision, ...observation })).data.object;
  },
  async submit(villaid: string, id: string, revision: number) {
    return (await api.post<GenericApiResponse<InspectionSnapshot>>(`${checkoutPath(villaid)}/${id}/submit`,
      { revision })).data.object;
  },
};
