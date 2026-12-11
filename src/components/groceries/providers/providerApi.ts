import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import api from '@/lib/api';

export const providers = '/fmcg/providers';
export const geography = '/fmcg/geography';
export interface Branch {
  id: string; code: string; name: string; address: string; longitude: number; latitude: number;
  timezone: string; maximumadvancedays: number; acceptancemode: string; status: string;
}
export interface Summary { id: string; code: string; legalname: string; type: string; status: string }
export interface Provider extends Summary { branches: Branch[] }
export interface Assignment { branchid: string; role: string; overrides: Record<string, string>; privileges?: string[] }
export interface Member { userid: string; role: string; active: boolean; version: number; branches: Assignment[] }
export interface Geometry { type: 'MultiPolygon'; coordinates: number[][][][] }
export interface Area { id: string; name: string; active: boolean; version: number; geometry: Geometry }
export interface Preview { geometry: Geometry; conflicts: string[]; overlaps: string[] }

export function useProviderData<T>(admin: string, url: string) {
  return useQuery({
    queryKey: ['provider-admin', admin, url],
    queryFn: async ({ signal }) => (await api.get<{ object: T }>(url, { signal })).data.object,
  });
}
export function problem(error: unknown) {
  if (isAxiosError(error)) return error.response?.data?.message || error.message;
  return error instanceof Error ? error.message : 'Request failed';
}
export const label = (value: string) => value.toLowerCase().replace(/_/g, ' ');
export const options = (values: string[]) => values.map(value => ({ value, label: label(value) }));
