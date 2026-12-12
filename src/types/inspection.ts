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
  revision: number;
  assigneeid: string | null;
  submittedat: number | null;
  items: InspectionLine[];
};

export type ItemOutcome = 'AS_EXPECTED' | 'DISCREPANCY' | 'UNCHECKED';
export type InspectionLine = {
  id: string;
  baseline: InventoryBaseline;
  outcome: ItemOutcome | null;
  damaged: number | null;
  missing: number | null;
  note: string | null;
};

export type Observation = { outcome: ItemOutcome; damaged: number; missing: number; note: string };
export type AssignedCheckout = { id: string; bookingcode: string; enddate: string };
export type InspectionEmployee = { id: string; label: string };
