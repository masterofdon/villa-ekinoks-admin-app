export type InventoryBaseline = {
  room: string;
  name: string;
  quantity: number;
  displayorder: number;
  instructions: string;
  conditionnotes: string;
  verifiedat: number | null;
  verifiedby: string | null;
};

export type InventoryItem = { id: string; version: number; baseline: InventoryBaseline };
export type InventoryInput = Omit<InventoryBaseline, 'verifiedat' | 'verifiedby'> & {
  verifycondition: boolean;
  version?: number;
};

export type InspectionSnapshot = {
  id: string;
  capturedat: number;
  latebaseline: boolean;
  items: { id: string; baseline: InventoryBaseline }[];
};
