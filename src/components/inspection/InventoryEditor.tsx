'use client';

import { useState } from 'react';
import { Alert, Checkbox, Form, Input, InputNumber, Popconfirm, Spin } from 'antd';
import { Archive, ClipboardCheck, ClipboardList, Filter, Package, Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FormDrawer } from '@/components/ui/FormDrawer';
import { SearchToolbar } from '@/components/ui/SearchToolbar';
import styles from './InventoryEditor.module.css';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { inspectionApi } from '@/lib/inspection';
import type { InventoryInput, InventoryItem } from '@/types/inspection';

export function InventoryEditor({ villaid }: { villaid: string }) {
  const client = useQueryClient();
  const key = ['inspection-inventory', villaid];
  const inventory = useQuery({ queryKey: key, queryFn: () => inspectionApi.inventory(villaid), retry: false });
  const [editor, setEditor] = useState<InventoryItem | 'new' | null>(null);
  const [query, setQuery] = useState('');
  const [room, setRoom] = useState('');
  const [verification, setVerification] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const save = useMutation({
    mutationFn: (input: InventoryInput) => {
      const item = editor && editor !== 'new' ? editor : undefined;
      return inspectionApi.save(villaid, { ...input, version: item?.version }, item?.id);
    },
    onSuccess: async () => { setEditor(null); await refresh(); },
    onError: refresh,
  });
  const archive = useMutation({
    mutationFn: (item: InventoryItem) => inspectionApi.archive(villaid, item),
    onSettled: refresh,
  });

  function open(item: InventoryItem | 'new') {
    save.reset();
    setEditor(item);
  }

  if (inventory.isPending) return <Spin aria-label="Loading inventory" />;
  if (inventory.isError) {
    if (isAxiosError(inventory.error) && inventory.error.response?.status === 403)
      return <p>Only the villa owner can manage inspection inventory.</p>;
    return <Alert type="error" message="Could not load inventory" action={<Button onClick={() => inventory.refetch()}>Retry</Button>} />;
  }

  const rooms = Array.from(new Set(inventory.data.map(item => item.baseline.room))).sort((a, b) => a.localeCompare(b));
  const term = query.trim().toLocaleLowerCase();
  const activeFilters = Number(!!room) + Number(!!verification);
  const items = inventory.data.filter(({ baseline }) =>
    (!room || baseline.room === room)
    && (!verification || (baseline.verifiedat != null) === (verification === 'verified'))
    && [baseline.name, baseline.room, baseline.conditionnotes, baseline.instructions]
      .some(value => value.toLocaleLowerCase().includes(term)));

  function clearFilters() {
    setRoom('');
    setVerification('');
  }

  return <section aria-label="Inspection inventory">
    <SearchToolbar itemsLabel="inventory" placeholder="Search items, rooms or notes…" query={query} onQueryChange={setQuery}
      filters={filtersOpen && <div className={styles.filters} id="inventory-filters">
        <div><label htmlFor="inventory-room">Room</label><select id="inventory-room" value={room} onChange={event => setRoom(event.target.value)}>
          <option value="">All rooms</option>
          {room && !rooms.includes(room) && <option>{room}</option>}
          {rooms.map(name => <option key={name}>{name}</option>)}
        </select></div>
        <div><label htmlFor="inventory-verification">Verification</label><select id="inventory-verification" value={verification} onChange={event => setVerification(event.target.value)}>
          <option value="">All items</option><option value="verified">Verified</option><option value="unverified">Unverified</option>
        </select></div>
        <Button variant="outline" onClick={clearFilters} disabled={!activeFilters}>Clear filters</Button>
      </div>}>
      <Button variant={filtersOpen ? 'secondary' : 'outline'} aria-expanded={filtersOpen} aria-controls="inventory-filters"
        onClick={() => setFiltersOpen(value => !value)}><Filter size={16} />Filters{activeFilters > 0 && ` (${activeFilters})`}</Button>
      <Button onClick={() => open('new')}><Plus size={16} />Add item</Button>
    </SearchToolbar>
    {archive.isError && <Alert type="error" message="Could not archive this item. Check the latest inventory and retry." />}
    <div className={styles.list}>
      {!items.length && <div className={styles.empty}>
        {inventory.data.length ? <><p>No items match this search and filter combination.</p>
          <Button variant="outline" onClick={() => { setQuery(''); clearFilters(); }}>Reset search and filters</Button></>
          : <p>Add the items employees should check when a guest leaves.</p>}
      </div>}
      {items.map((item, index) => {
        const { baseline } = item;
        return <div key={item.id}>
          {(index === 0 || items[index - 1].baseline.room !== baseline.room) && <h2 className={styles.room}>{baseline.room}</h2>}
          <article className={styles.row}>
            <div className={styles.details}>
              <h3>{baseline.name}</h3>
              <p>Expected quantity · {baseline.quantity}</p>
              <p>{baseline.conditionnotes || 'Condition unknown'} · {baseline.verifiedat
                ? `Verified ${new Date(baseline.verifiedat).toLocaleDateString()}` : 'Unverified'}</p>
              {baseline.instructions && <p>{baseline.instructions}</p>}
            </div>
            <div className={styles.actions}>
              <Button variant="outline" size="sm" onClick={() => open(item)}><Pencil size={14} />Edit</Button>
              <Popconfirm title="Archive this item for future stays?" onConfirm={() => archive.mutate(item)}>
                <button className={styles.archive} disabled={archive.isPending} aria-label={`Archive ${baseline.name}`} title="Archive item"><Archive size={16} /></button>
              </Popconfirm>
            </div>
          </article>
        </div>;
      })}
    </div>
    {editor && <FormDrawer open width={560} formId="inventory-item-form" icon={<ClipboardList size={20} />}
      title={editor === 'new' ? 'Add inventory item' : 'Edit inventory item'} submitLabel={editor === 'new' ? 'Add item' : 'Save changes'}
      pendingLabel="Saving…" pending={save.isPending} onClose={() => { if (!save.isPending) setEditor(null); }}>
      <Form<InventoryInput> id="inventory-item-form" className={styles.itemForm} layout="vertical" size="large" disabled={save.isPending}
        initialValues={editor === 'new' ? { quantity: 1, displayorder: 0, verifycondition: false }
          : { ...editor.baseline, verifycondition: false }} onFinish={input => save.mutate(input)}>
        <fieldset className={styles.formSection}>
          <legend><Package size={17} aria-hidden />Item details</legend>
          <div className={styles.fieldGrid}>
            <Form.Item name="name" label="Item name" className={styles.fullField} rules={[{ required: true, whitespace: true, message: 'Enter an item name.' }]}>
              <Input placeholder="e.g. Wine glasses" maxLength={160} />
            </Form.Item>
            <Form.Item name="room" label="Room" className={styles.fullField} rules={[{ required: true, whitespace: true, message: 'Enter a room.' }]}>
              <Input placeholder="e.g. Kitchen" list="inventory-room-names" maxLength={100} />
            </Form.Item>
            <Form.Item name="quantity" label="Expected quantity" rules={[{ required: true }]}>
              <InputNumber min={1} precision={0} inputMode="numeric" />
            </Form.Item>
            <Form.Item name="displayorder" label="Walking order" rules={[{ required: true }]}>
              <InputNumber min={0} precision={0} inputMode="numeric" />
            </Form.Item>
          </div>
          <datalist id="inventory-room-names">{rooms.map(name => <option key={name} value={name} />)}</datalist>
        </fieldset>
        <fieldset className={styles.formSection}>
          <legend><ClipboardCheck size={17} aria-hidden />Checkout inspection</legend>
          <div className={styles.fieldGrid}>
            <Form.Item name="instructions" label="How to check" className={styles.fullField}>
              <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} placeholder="e.g. Count the glasses and check the rims for chips." maxLength={1000} />
            </Form.Item>
            <Form.Item name="conditionnotes" label="Known condition" className={styles.fullField}>
              <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} placeholder="e.g. One glass has a small scratch near the base." maxLength={1000} />
            </Form.Item>
            <Form.Item name="verifycondition" valuePropName="checked" className={styles.verifyField}>
              <Checkbox>I verified this condition today</Checkbox>
            </Form.Item>
          </div>
        </fieldset>
      </Form>
      {save.isError && <Alert type="error" message={isAxiosError(save.error) && save.error.response?.status === 409
        ? 'Inventory changed. Close this form and reopen the latest item.'
        : (isAxiosError(save.error) && save.error.response?.data?.message) || 'Could not save this item.'} />}
    </FormDrawer>}
  </section>;
}
