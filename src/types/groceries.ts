export type CatalogStatus = 'DRAFT' | 'PUBLISHED' | 'SUSPENDED';
export type AttributeValues = Record<string, string | boolean | number>;

export interface CatalogRecord {
  id: string;
  name: string;
  version: number;
}

export interface Category extends CatalogRecord {
  parentid: string | null;
  requiredattributes: string[];
}

export interface Attribute extends CatalogRecord {
  code: string;
  type: 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'CHOICE';
  options: string[];
}

export interface Variant {
  id: string;
  sku?: string;
  name: string;
  quantity: number;
  unit: 'G' | 'KG' | 'ML' | 'L' | 'PIECE';
  active: boolean;
  barcodes: string[];
  attributes: AttributeValues;
}

export interface Product extends CatalogRecord {
  categoryid: string;
  collectionids: string[];
  status: CatalogStatus;
  attributes: AttributeValues;
  variants: Variant[];
}

export interface BundleOption {
  variantid: string;
  minimum: number;
  maximum: number;
  unitprice?: number;
}

export interface BundleGroup {
  name: string;
  minimum: number;
  maximum: number;
  options: BundleOption[];
}

export interface Bundle extends CatalogRecord {
  status: CatalogStatus;
  kind: 'FIXED' | 'CUSTOMIZABLE';
  currency?: string;
  price?: number;
  groups: BundleGroup[];
}

export interface Catalog {
  products: Product[];
  categories: Category[];
  collections: CatalogRecord[];
  attributes: Attribute[];
  bundles: Bundle[];
}

export type Resource = keyof Catalog;
export interface CatalogRevision {
  version: number;
  changedat: number;
  changedby: string;
  reason?: string;
  snapshot: CatalogRecord;
}

export interface CatalogChange {
  resource: Resource;
  id: string;
  input: { name: string; version?: number; reason?: string } & Record<string, unknown>;
}
