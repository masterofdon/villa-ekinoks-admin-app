'use client';

import { useId, useState } from 'react';
import { Alert, App, Form, Input, InputNumber, Select, Switch } from 'antd';
import { isAxiosError } from 'axios';
import { Button } from '@/components/ui/Button';
import { FormDrawer } from '@/components/ui/FormDrawer';
import { useSaveCatalogRecord } from '@/hooks/api';
import type { Attribute, AttributeValues, Bundle, Catalog, CatalogChange, CatalogRecord, Product, Resource } from '@/types/groceries';
import { BundleFields, bundleInput } from './BundleFields';
import styles from './catalog.module.css';

interface Props {
  admin: string;
  resource: Resource;
  catalog: Catalog;
  id: string;
  record?: CatalogRecord;
  label: string;
  onClose: () => void;
}

type Fields = Product & Bundle & {
  parentid?: string;
  requiredattributes?: string[];
  code: string;
  type: Attribute['type'];
  options?: string[];
  reason?: string;
};

const required = [{ required: true, message: 'Required' }];
const nameRules = [{ required: true, whitespace: true, message: 'Enter a name' }];
const choices = (values: string[]) => values.map(value => ({ value, label: value }));

function clean(values: AttributeValues = {}) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) =>
    value != null && (typeof value !== 'string' || value.trim() !== '')));
}

function payload(resource: Resource, fields: Fields, catalog: Catalog, record?: CatalogRecord): CatalogChange['input'] {
  const base = { name: fields.name.trim(), version: record?.version, reason: fields.reason?.trim() || undefined };
  switch (resource) {
    case 'collections': return base;
    case 'categories': return { ...base, parentid: fields.parentid ?? null, requiredattributes: fields.requiredattributes ?? [] };
    case 'attributes': {
      const options = fields.type === 'CHOICE' ? (fields.options ?? []).map(option => option.trim()) : [];
      if (new Set(options).size !== options.length || options.some(option => !option)) {
        throw new Error('Use distinct, non-empty choice values.');
      }
      if (record && (record as Attribute).options.some(option => !options.includes(option))) {
        throw new Error('Keep all existing choices. You can add new values.');
      }
      return { ...base, type: fields.type, code: fields.code, options };
    }
    case 'bundles': return { ...base, ...bundleInput(fields, catalog) };
    case 'products': {
      const attributes = clean(fields.attributes);
      const category = catalog.categories.find(c => c.id === fields.categoryid);
      const variants = fields.variants.map(v => ({
        id: v.id, name: v.name.trim(), quantity: v.quantity, unit: v.unit, active: v.active,
        barcodes: v.barcodes ?? [], attributes: clean(v.attributes),
      }));
      const codes = variants.flatMap(v => v.barcodes);
      if (new Set(codes).size !== codes.length || codes.some(code => !/^[0-9]{1,64}$/.test(code))) {
        throw new Error('Use unique barcodes with up to 64 digits each.');
      }
      if (fields.status === 'PUBLISHED') {
        if (!variants.some(v => v.active)) throw new Error('Activate at least one variant before publishing.');
        for (const variant of variants.filter(v => v.active)) {
          const missing = category?.requiredattributes.filter(code => !(code in attributes || code in variant.attributes));
          if (missing?.length) throw new Error(variant.name + ' needs ' + missing.join(', ') + ' before publication.');
        }
      }
      return { ...base, categoryid: fields.categoryid, collectionids: fields.collectionids ?? [],
        status: fields.status, attributes, variants };
    }
  }
}

function attributeControl(attribute: Attribute) {
  switch (attribute.type) {
    case 'BOOLEAN': return <Select allowClear options={[{ value: true, label: 'Yes' }, { value: false, label: 'No' }]} />;
    case 'NUMBER': return <InputNumber />;
    case 'CHOICE': return <Select allowClear options={choices(attribute.options)} />;
    case 'TEXT': return <Input />;
  }
}

function AttributeFields({ catalog, prefix, requiredCodes }: {
  catalog: Catalog; prefix: (string | number)[]; requiredCodes: string[];
}) {
  if (!catalog.attributes.length) return null;
  return <details className={styles.attributes}>
    <summary>{prefix.length ? 'Variant overrides' : 'Product attributes'}</summary>
    <div className={styles.grid}>
      {catalog.attributes.map(attribute => <Form.Item key={attribute.id} name={[...prefix, 'attributes', attribute.code]}
        label={attribute.name + (requiredCodes.includes(attribute.code) ? ' · required to publish' : '')}>
        {attributeControl(attribute)}
      </Form.Item>)}
    </div>
  </details>;
}

const newVariant = () => ({ id: crypto.randomUUID(), active: true, quantity: 1, unit: 'PIECE', barcodes: [], attributes: {} });

function ProductFields({ catalog, categoryid, product }: { catalog: Catalog; categoryid?: string; product?: Product }) {
  const requiredCodes = catalog.categories.find(c => c.id === categoryid)?.requiredattributes ?? [];
  return <>
    <Form.Item name="categoryid" label="Primary category" rules={required}>
      <Select showSearch optionFilterProp="label" options={catalog.categories.map(c => ({ label: c.name, value: c.id }))} />
    </Form.Item>
    <Form.Item name="collectionids" label="Collections">
      <Select mode="multiple" optionFilterProp="label" options={catalog.collections.map(c => ({ label: c.name, value: c.id }))} />
    </Form.Item>
    <AttributeFields catalog={catalog} prefix={[]} requiredCodes={requiredCodes} />
    <h3>Variants</h3>
    <Form.List name="variants">
      {(variants, { add, remove }) => <>
        {variants.map(({ key, name }) => {
          const saved = product?.variants[name];
          return <div key={key} className={styles.block}>
            <div className={styles.row}>
              <strong>{saved?.sku ?? 'New variant'}</strong>
              {!saved && variants.length > 1 && <Button type="button" size="sm" variant="outline" onClick={() => remove(name)}>Remove</Button>}
            </div>
            <Form.Item name={[name, 'id']} hidden><Input /></Form.Item>
            <Form.Item name={[name, 'name']} label="Variant name" rules={nameRules}><Input maxLength={200} /></Form.Item>
            <div className={styles.grid}>
              <Form.Item name={[name, 'quantity']} label="Pack size" rules={required}><InputNumber min={0.0001} precision={4} /></Form.Item>
              <Form.Item name={[name, 'unit']} label="Unit" rules={required}><Select options={choices(['PIECE', 'G', 'KG', 'ML', 'L'])} /></Form.Item>
            </div>
            <Form.Item name={[name, 'barcodes']} label="Manufacturer barcodes">
              <Select mode="tags" tokenSeparators={[',', ' ']} placeholder="Enter a barcode and press Enter" />
            </Form.Item>
            <Form.Item name={[name, 'active']} valuePropName="checked" label="Active"><Switch /></Form.Item>
            <AttributeFields catalog={catalog} prefix={[name]} requiredCodes={requiredCodes} />
          </div>;
        })}
        <Button type="button" variant="outline" onClick={() => add(newVariant())}>Add variant</Button>
      </>}
    </Form.List>
  </>;
}

export function CatalogEditor({ admin, resource, catalog, record, id, label, onClose }: Props) {
  const formId = useId();
  const [form] = Form.useForm<Fields>();
  const [initial] = useState(() => record ?? {
    status: 'DRAFT', type: 'TEXT', variants: [newVariant()], kind: 'FIXED', currency: 'TRY',
    groups: [{ name: 'Contents', minimum: 1, maximum: 1, options: [{ minimum: 1, maximum: 1 }] }],
  });
  const [error, setError] = useState('');
  const type = Form.useWatch('type', form);
  const category = Form.useWatch('categoryid', form);
  const save = useSaveCatalogRecord(admin);
  const { message } = App.useApp();
  const excluded = new Set([id]);
  for (const parent of excluded) {
    catalog.categories.filter(c => c.parentid === parent).forEach(c => excluded.add(c.id));
  }
  async function submit(fields: Fields) {
    setError('');
    try {
      const input = payload(resource, fields, catalog, record);
      await save.mutateAsync({ resource, id, input });
      message.success(input.name + ' saved');
      onClose();
    } catch (failure) {
      if (isAxiosError(failure)) {
        setError(failure.response?.status === 409
          ? 'This revision or identifier conflicts with another record. Check for duplicate codes or reopen the latest revision.'
          : failure.response?.data?.message || 'Could not save this record. Try again.');
      } else {
        setError(failure instanceof Error ? failure.message : 'Could not save this record.');
      }
    }
  }
  return <FormDrawer open formId={formId} title={(record ? 'Edit ' : 'New ') + label} onClose={onClose}
    width={resource === 'products' || resource === 'bundles' ? 680 : 510}
    submitLabel={'Save ' + label} pendingLabel="Saving…" pending={save.isPending}>
    <Form id={formId} layout="vertical" form={form} initialValues={initial} onFinish={submit}
      scrollToFirstError disabled={save.isPending} className={styles.form}>
      <Form.Item label="Name" name="name" rules={nameRules}><Input maxLength={200} /></Form.Item>
      {(resource === 'products' || resource === 'bundles') && <Form.Item label="Status" name="status" rules={required}>
        <Select options={choices(['DRAFT', 'PUBLISHED', 'SUSPENDED'])} />
      </Form.Item>}
      {resource === 'categories' && <>
        <Form.Item label="Parent category" name="parentid">
          <Select allowClear showSearch optionFilterProp="label" placeholder="Top level"
            options={catalog.categories.filter(c => !excluded.has(c.id)).map(c => ({ value: c.id, label: c.name }))} />
        </Form.Item>
        <Form.Item label="Required attributes for publication" name="requiredattributes">
          <Select mode="multiple" optionFilterProp="label" options={catalog.attributes.map(a => ({ label: a.name, value: a.code }))} />
        </Form.Item>
      </>}
      {resource === 'attributes' && <>
        <Form.Item label="Code" name="code" rules={[...required, { pattern: /^[A-Z][A-Z0-9_]{0,63}$/, message: 'Use uppercase letters, digits and underscores, starting with a letter.' }]}>
          <Input disabled={!!record || save.isPending} placeholder="ORGANIC" />
        </Form.Item>
        <Form.Item label="Value type" name="type" rules={required}>
          <Select disabled={!!record || save.isPending} options={choices(['TEXT', 'NUMBER', 'BOOLEAN', 'CHOICE'])} />
        </Form.Item>
        {type === 'CHOICE' && <Form.Item label="Choices" name="options" rules={required}>
          <Select mode="tags" tokenSeparators={[',']} placeholder="Enter each choice and press Enter" />
        </Form.Item>}
      </>}
      {resource === 'products' && <ProductFields catalog={catalog} categoryid={category} product={record as Product | undefined} />}
      {resource === 'bundles' && <BundleFields catalog={catalog} />}
      <Form.Item label="Reason for change" name="reason" className={styles.reason}><Input.TextArea rows={2} maxLength={500} /></Form.Item>
      {error && <Alert showIcon type="error" message={error} />}
    </Form>
  </FormDrawer>;
}
