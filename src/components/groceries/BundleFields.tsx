import { Form, Input, InputNumber, Select } from 'antd';
import { Button } from '@/components/ui/Button';
import type { Bundle, BundleGroup, Catalog } from '@/types/groceries';
import styles from './catalog.module.css';

const required = [{ required: true, message: 'Required' }];
const newOption = () => ({ minimum: 0, maximum: 1 });

function fixedPrice(groups: BundleGroup[]) {
  // The service accepts allocations to four decimal places. Sum integer amounts before conversion.
  return groups.flatMap(group => group?.options ?? []).reduce((total, option) =>
    total + Math.round((option?.unitprice ?? 0) * 10000) * (option?.maximum ?? 0), 0) / 10000;
}

export function bundleInput(fields: Bundle, catalog: Catalog) {
  const fixed = fields.kind === 'FIXED';
  const variants = new Set<string>();
  const published = new Set(catalog.products.filter(p => p.status === 'PUBLISHED')
    .flatMap(p => p.variants.filter(v => v.active).map(v => v.id)));
  const groups = fields.groups.map(group => {
    let lower = 0;
    let upper = 0;
    const options = group.options.map(option => {
      if (variants.has(option.variantid)) throw new Error('Each variant can appear only once in a bundle.');
      variants.add(option.variantid);
      if (fields.status === 'PUBLISHED' && !published.has(option.variantid)) {
        throw new Error('Publishing requires active variants of published products.');
      }
      const minimum = fixed ? option.maximum : option.minimum;
      if (minimum > option.maximum || (!fixed && option.maximum > group.maximum)) {
        throw new Error('Check the option quantities in ' + group.name + '.');
      }
      lower += minimum;
      upper += option.maximum;
      return { variantid: option.variantid, minimum, maximum: option.maximum,
        unitprice: fixed ? option.unitprice : undefined };
    });
    if (!fixed && (group.minimum > group.maximum || lower > group.maximum || upper < group.minimum)) {
      throw new Error('The option quantities cannot satisfy the limits in ' + group.name + '.');
    }
    return { name: group.name.trim(), minimum: fixed ? lower : group.minimum,
      maximum: fixed ? upper : group.maximum, options };
  });
  if (variants.size > 100) throw new Error('Use up to 100 variants per bundle.');
  const price = fixed ? fixedPrice(groups) : undefined;
  if (fixed && fields.currency) {
    const digits = new Intl.NumberFormat('en', { style: 'currency', currency: fields.currency })
      .resolvedOptions().maximumFractionDigits ?? 2;
    if (groups.some(group => group.options.some(o => o.unitprice !== Number(o.unitprice?.toFixed(digits))))) {
      throw new Error(`Use at most ${digits} decimal places for ${fields.currency} allocations.`);
    }
  }
  return { kind: fields.kind, status: fields.status, groups, price, currency: fixed ? fields.currency : undefined };
}

export function BundleFields({ catalog }: { catalog: Catalog }) {
  const form = Form.useFormInstance<Bundle>();
  const fixed = Form.useWatch('kind', form) === 'FIXED';
  const groups = Form.useWatch('groups', form);
  const currency = Form.useWatch('currency', form);
  const variants = catalog.products.flatMap(p => p.variants.map(v => ({
    label: [p.name, v.name, v.sku, p.status !== 'PUBLISHED' || !v.active ? '(unpublished)' : ''].join(' '),
    value: v.id,
  })));
  return <>
    <Form.Item label="Pricing" name="kind" rules={required}>
      <Select options={[{ value: 'FIXED', label: 'Fixed contents and price' },
        { value: 'CUSTOMIZABLE', label: 'Guest selection at retail prices' }]} />
    </Form.Item>
    {fixed && <div className={styles.grid}>
      <Form.Item name="currency" label="Currency" rules={[...required, { pattern: /^[A-Z]{3}$/, message: 'Use a three-letter currency code.' }]}>
        <Input maxLength={3} />
      </Form.Item>
      <div className={styles.total}>Bundle price<strong>{fixedPrice(groups ?? [])} {currency}</strong></div>
    </div>}
    <Form.List name="groups">
      {(sections, { add, remove }) => <>
        {sections.map(section => <section key={section.key} className={styles.block}>
          <div className={styles.row}>
            <strong>Selection group</strong>
            {sections.length > 1 && <Button type="button" size="sm" variant="outline" onClick={() => remove(section.name)}>Remove group</Button>}
          </div>
          <Form.Item name={[section.name, 'name']} label="Group name" rules={[{ required: true, whitespace: true }]}>
            <Input maxLength={200} />
          </Form.Item>
          {!fixed && <div className={styles.grid}>
            <Form.Item label="Group minimum" name={[section.name, 'minimum']} rules={required}><InputNumber min={0} precision={0} /></Form.Item>
            <Form.Item label="Group maximum" name={[section.name, 'maximum']} rules={required}><InputNumber min={1} precision={0} /></Form.Item>
          </div>}
          <Form.List name={[section.name, 'options']}>
            {(options, actions) => <>
              {options.map(option => <div key={option.key} className={styles.option}>
                <Form.Item name={[option.name, 'variantid']} label="Product variant" rules={required}>
                  <Select showSearch optionFilterProp="label" options={variants} placeholder="Search products or SKUs" />
                </Form.Item>
                <div className={styles.grid}>
                  {!fixed && <Form.Item name={[option.name, 'minimum']} label="Minimum" rules={required}>
                    <InputNumber min={0} precision={0} />
                  </Form.Item>}
                  <Form.Item name={[option.name, 'maximum']} label={fixed ? 'Quantity' : 'Maximum'} rules={required}>
                    <InputNumber min={1} precision={0} />
                  </Form.Item>
                  {fixed && <Form.Item name={[option.name, 'unitprice']} label="Allocated unit price" rules={required}>
                    <InputNumber min={0.0001} precision={4} />
                  </Form.Item>}
                </div>
                {options.length > 1 && <Button type="button" variant="outline" size="sm" onClick={() => actions.remove(option.name)}>Remove option</Button>}
              </div>)}
              <Button type="button" variant="outline" onClick={() => actions.add(newOption())}>Add option</Button>
            </>}
          </Form.List>
        </section>)}
        <Button type="button" variant="outline" onClick={() => add({ minimum: 1, maximum: 1, options: [newOption()] })}>Add group</Button>
      </>}
    </Form.List>
  </>;
}
