'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Alert, Drawer, Select, Spin, Table } from 'antd';
import { Boxes, FolderTree, History, Layers, ListFilter, Package, Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SearchToolbar } from '@/components/ui/SearchToolbar';
import { useCatalogAccess, useCatalogHistory, useCatalogList, useCurrentUser } from '@/hooks/api';
import type { Catalog, CatalogRecord, Resource } from '@/types/groceries';
import { ProductRequestReview } from './ProductRequestReview';
import { CatalogEditor } from './CatalogEditor';
import styles from './catalog.module.css';

const sections = [
  { key: 'products', label: 'Products', singular: 'product', icon: Package },
  { key: 'categories', label: 'Categories', singular: 'category', icon: FolderTree },
  { key: 'collections', label: 'Collections', singular: 'collection', icon: Layers },
  { key: 'attributes', label: 'Attributes', singular: 'attribute', icon: ListFilter },
  { key: 'bundles', label: 'Bundles', singular: 'bundle', icon: Boxes },
] as const;

export function GroceryCatalog() {
  const { data: user, isLoading } = useCurrentUser();
  const access = useCatalogAccess();
  if (isLoading || access.isLoading) return <Spin />;
  if (access.isError) return <Alert type="error" message="Could not check catalog access."
    action={<Button onClick={() => access.refetch()}>Retry</Button>} />;
  if (!user || !access.data) {
    return <Alert type="warning" showIcon message="The grocery catalog requires a system administrator account." />;
  }
  return <CatalogWorkspace key={user.id} admin={user.id} />;
}

function CatalogWorkspace({ admin }: { admin: string }) {
  const [active, setActive] = useState<Resource | 'requests'>('products');
  const products = useCatalogList(admin, 'products');
  const categories = useCatalogList(admin, 'categories');
  const collections = useCatalogList(admin, 'collections');
  const attributes = useCatalogList(admin, 'attributes');
  const bundles = useCatalogList(admin, 'bundles');
  const queries = [products, categories, collections, attributes, bundles];
  const failed = queries.filter(query => query.isError);
  const catalog: Catalog = {
    products: products.data ?? [], categories: categories.data ?? [], collections: collections.data ?? [],
    attributes: attributes.data ?? [], bundles: bundles.data ?? [],
  };
  return (
    <section className={styles.page}>
      <header className={styles.heading}><h2>Grocery catalog</h2><p>Shared across all villas</p><Link href="/groceries/providers">Manage grocery providers</Link></header>
      <nav className={styles.tabs} aria-label="Catalog sections">
        {sections.map(({ key, label, icon: Icon }) => (
          <button key={key} aria-current={key === active ? 'page' : undefined} onClick={() => setActive(key)}>
            <Icon size={16} />{label}
          </button>
        ))}
        <button aria-current={active === 'requests' ? 'page' : undefined} onClick={() => setActive('requests')}>Product requests</button>
      </nav>
      {failed.length > 0 && <Alert showIcon type="error" message="Some catalog data could not be refreshed."
        action={<Button size="sm" variant="outline" onClick={() => failed.forEach(query => void query.refetch())}>Retry</Button>} />}
      {active === 'requests' ? <ProductRequestReview admin={admin} products={catalog.products} /> : queries.some(query => !query.data)
        ? !failed.length && <div className={styles.empty} role="status"><Spin /> Loading catalog…</div>
        : <CatalogList key={active} admin={admin} resource={active} catalog={catalog} navigate={setActive} />}
    </section>
  );
}

interface ListProps {
  admin: string;
  resource: Resource;
  catalog: Catalog;
  navigate: (resource: Resource) => void;
}

function CatalogList({ admin, resource, catalog, navigate }: ListProps) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>();
  const [category, setCategory] = useState<string>();
  const [edit, setEdit] = useState<{ id: string; record?: CatalogRecord }>();
  const [history, setHistory] = useState<CatalogRecord>();
  const section = sections.find(item => item.key === resource)!;
  const hasStatus = resource === 'products' || resource === 'bundles';
  const names = new Map(catalog.categories.map(c => [c.id, c.name]));
  const rows = catalog[resource].map(record => {
    let details = '';
    let extra = '';
    const state = 'status' in record ? record.status : undefined;
    if ('variants' in record) {
      details = names.get(record.categoryid) ?? 'Unassigned';
      extra = record.variants.map(v => [v.sku, v.name, ...v.barcodes].join(' ')).join(' ');
    } else if ('groups' in record) {
      details = record.kind === 'FIXED' ? `${record.price} ${record.currency} · Fixed` : 'Customizable';
    } else if ('parentid' in record) {
      details = record.parentid ? names.get(record.parentid) ?? '' : 'Top level';
    } else if ('code' in record) {
      details = `${record.code} · ${record.type.toLowerCase()}`;
    } else {
      const count = catalog.products.filter(p => p.collectionids.includes(record.id)).length;
      details = `${count} product${count === 1 ? '' : 's'}`;
    }
    return { record, state, details, extra };
  }).filter(({ record, details, extra, state }) =>
    (!status || state === status) && (!category || ('categoryid' in record && record.categoryid === category))
    && [record.name, details, extra].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const prerequisite = resource === 'products' && !catalog.categories.length ? 'categories'
    : resource === 'bundles' && !catalog.products.length ? 'products' : undefined;
  const open = (record: CatalogRecord) => setEdit({ id: record.id, record });
  return (
    <div>
      <SearchToolbar itemsLabel={resource} query={search} onQueryChange={setSearch}
        placeholder={resource === 'products' ? 'Search names, SKUs or barcodes' : 'Search ' + resource}>
        {resource === 'products' && <Select allowClear showSearch optionFilterProp="label" aria-label="Category"
          placeholder="All categories" className={styles.filter} value={category}
          options={catalog.categories.map(c => ({ label: c.name, value: c.id }))} onChange={setCategory} />}
        {hasStatus && <Select allowClear aria-label="Status" placeholder="All statuses" className={styles.filter}
          value={status} options={['Draft', 'Published', 'Suspended'].map(label => ({ label, value: label.toUpperCase() }))}
          onChange={setStatus} />}
        <Button onClick={() => setEdit({ id: crypto.randomUUID() })} disabled={!!prerequisite}>
          <Plus size={16} />New {section.singular}
        </Button>
      </SearchToolbar>
      <div className={styles.panel}>
        {prerequisite ? <div className={styles.empty}>
          <section.icon size={30} />
          <h3>{prerequisite === 'categories' ? 'Create a category for your first product' : 'Add products to build a bundle'}</h3>
          <Button variant="outline" onClick={() => navigate(prerequisite)}>Go to {prerequisite}</Button>
        </div> : <Table key={JSON.stringify([search, category, status])} dataSource={rows} rowKey={row => row.record.id}
          scroll={{ x: 620 }} pagination={{ pageSize: 20, hideOnSinglePage: true, showSizeChanger: false }}
          locale={{ emptyText: catalog[resource].length ? 'No matching ' + resource : 'No ' + resource + ' yet' }}
          columns={[
            { title: 'Name', render: (_, { record }) => <>
              <button className={styles.name} onClick={() => open(record)}>{record.name}</button>
              {'variants' in record && <small>{record.variants.map(v => v.sku).join(' · ')}</small>}
            </> },
            { title: resource === 'products' ? 'Category' : 'Details', dataIndex: 'details' },
            { title: 'Status', hidden: !hasStatus, render: (_, { state }) =>
              <span className={styles.status} data-state={state}>{state?.toLowerCase()}</span> },
            { title: 'Revision', width: 95, render: (_, row) => 'v' + row.record.version },
            { title: 'Actions', width: 128, render: (_, { record }) => <div className={styles.actions}>
              <Button size="sm" variant="outline" aria-label={'Edit ' + record.name} onClick={() => open(record)}><Pencil size={15} /></Button>
              <Button size="sm" variant="outline" aria-label={'History for ' + record.name} onClick={() => setHistory(record)}><History size={16} /></Button>
            </div> },
          ]} />}
      </div>
      {edit && <CatalogEditor {...edit} admin={admin} resource={resource} catalog={catalog}
        label={section.singular} onClose={() => setEdit(undefined)} />}
      {history && <RevisionHistory admin={admin} resource={resource} record={history} close={() => setHistory(undefined)} />}
    </div>
  );
}

function RevisionHistory({ admin, resource, record, close }: {
  admin: string; resource: Resource; record: CatalogRecord; close: () => void;
}) {
  const revisions = useCatalogHistory(admin, resource, record.id);
  return (
    <Drawer open onClose={close} title={record.name + ' · Revision history'} width="min(100%, 560px)">
      {revisions.isLoading && <Spin />}
      {revisions.isError && <Alert type="error" message="Could not load revisions."
        action={<Button onClick={() => revisions.refetch()}>Retry</Button>} />}
      {revisions.data?.map(item => <article key={item.version} className={styles.block}>
        <strong>v{item.version} · {new Date(item.changedat).toLocaleString()}</strong>
        <p>By {item.changedby}</p>
        {item.reason && <p>{item.reason}</p>}
        <details><summary>Saved record</summary><pre>{JSON.stringify(item.snapshot, null, 2)}</pre></details>
      </article>)}
    </Drawer>
  );
}
