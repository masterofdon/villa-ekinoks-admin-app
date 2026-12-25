'use client';

import { useId, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { App, Form, Input, Modal, Select, Switch } from 'antd';
import { isAxiosError } from 'axios';
import { CalendarRange, Copy, ExternalLink, Pencil } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { FormDrawer } from '@/components/ui/FormDrawer';
import { ManagementPanel } from '@/components/ui/ManagementPanel';
import { usePropertyGalleries, useSaveSpecialDiscount, useSpecialDiscounts } from '@/hooks/api';
import { formatDisplayDate, htmlDateToYYYYMMDD, villaTimeZone, yyyymmddToHtmlDate } from '@/lib/date-utils';
import { guestLocaleOptions } from '@/lib/guest-languages';
import { authApi } from '@/lib/services';
import type { CampaignText, Save_SpecialDiscount_WC_MLS_XAction, SpecialDiscount } from '@/types';
import styles from './SpecialDiscountsManagementPage.module.css';

const guestSite = process.env.NEXT_PUBLIC_GUEST_SITE_URL || 'https://www.villaekinoks.com';

type Fields = Omit<Save_SpecialDiscount_WC_MLS_XAction, 'villaid'>;

function characterCount(max: number) {
  return {
    show: true, max,
    strategy: (text: string) => Array.from(text).length,
    exceedFormatter: (text: string) => Array.from(text).slice(0, max).join(''),
  };
}

function CampaignTranslations({ id, value = {}, onChange }: {
  id?: string;
  value?: Record<string, CampaignText>;
  onChange?: (translations: Record<string, CampaignText>) => void;
}) {
  const [locale, setLocale] = useState<string>();
  // Some older campaigns stored Persian as IR_IR. Migrate only on edit.
  const textFor = (key: string) => value[key] ?? (key === 'FA_IR' ? value.IR_IR : undefined);
  const text = locale ? textFor(locale) : undefined;
  const lang = guestLocaleOptions.find(option => option.apiCode === locale)?.locale.replace('_', '-');
  function change(fields: CampaignText) {
    if (!locale) return;
    const updated = { ...value, [locale]: { ...text, ...fields } };
    if (locale === 'FA_IR') delete updated.IR_IR;
    onChange?.(updated);
  }
  const options = guestLocaleOptions.map(({ apiCode: key, label: language }) => {
    const entry = textFor(key);
    const hasText = entry?.name?.trim() || entry?.description?.trim();
    return { value: key, label: hasText ? language + ' ✓' : language };
  });
  return (
    <div className={styles.translations}>
      <Select id={id} aria-label="Translation language" showSearch optionFilterProp="label" allowClear placeholder="Add or edit a translation"
        value={locale} onChange={setLocale} options={options} />
      {locale && <>
        <Input aria-label="Translated name" lang={lang} dir="auto" placeholder="Translated campaign name"
          value={text?.name ?? ''} count={characterCount(255)} onChange={e => change({ name: e.target.value })} />
        <Input.TextArea aria-label="Translated description" lang={lang} dir="auto" placeholder="Translated description"
          value={text?.description ?? ''} count={characterCount(512)} rows={3}
          onChange={e => change({ description: e.target.value })} />
        <small>Switch languages to add more translations. Blank fields use the default text.</small>
      </>}
    </div>
  );
}

function CampaignCover({ id, value, onChange, currentUrl }: {
  id?: string;
  value?: string;
  onChange?: (id: string) => void;
  currentUrl?: string | null;
}) {
  const [choosing, setChoosing] = useState(false);
  const { data, isLoading, error, refetch } = usePropertyGalleries();
  const galleries = data?.galleries ?? [];
  const selected = galleries.flatMap(gallery => gallery.images).find(photo => photo.id === value);
  const cover = value && (selected?.resizedlargefile?.url || currentUrl);
  return (
    <div className={styles.cover}>
      {cover && <Image unoptimized src={cover} alt="Campaign cover" width={480} height={250} />}
      <div className={styles.actions}>
        <button id={id} type="button" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>
          {choosing ? 'Close gallery' : value ? 'Change photo' : 'Choose gallery photo'}
        </button>
        {value && <button type="button" onClick={() => { onChange?.(''); setChoosing(false); }}>Use default photo</button>}
      </div>
      {choosing && <div className={styles.picker}>
        {isLoading ? <p role="status">Loading photos…</p> : error ? (
          <button type="button" onClick={() => refetch()}>Could not load photos. Try again</button>
        ) : galleries.map(gallery => {
          const photos = gallery.images.filter(photo => photo.resizedlargefile?.url);
          if (!photos.length) return null;
          return (
            <fieldset key={gallery.id}>
              <legend>{gallery.name}</legend>
              <div className={styles.photos}>
                {photos.map((photo, index) => (
                  <button key={photo.id} type="button" aria-pressed={photo.id === value}
                    onClick={() => { onChange?.(photo.id); setChoosing(false); }}>
                    <Image unoptimized src={photo.previewfile?.url || photo.resizedlargefile.url}
                      width={96} height={72} alt={photo.description || photo.name || `${gallery.name} photo ${index + 1}`} />
                  </button>
                ))}
              </div>
            </fieldset>
          );
        })}
        <Link href="/property-galleries" target="_blank" rel="noopener noreferrer">Add photos in Property Galleries ↗</Link>
      </div>}
    </div>
  );
}

export function DiscountEditor({ villaid, discount, open, onClose, dates, onCreated }: {
  dates?: { startdate: string; enddate: string };
  onCreated?: (id: string) => void;
  open: boolean;
  villaid: string;
  discount?: SpecialDiscount;
  onClose: () => void;
}) {
  const { message } = App.useApp();
  const formId = useId();
  const [form] = Form.useForm<Fields>();
  const save = useSaveSpecialDiscount(villaid);
  const fixed = Form.useWatch('type', form) === 'FIXED_AMOUNT';
  const start = Form.useWatch('startperiod', form);
  const initialValues: Fields = {
    coverimageid: discount?.coverimageid ?? '',
    name: discount?.name ?? '',
    description: discount?.description ?? '',
    translations: discount?.translations ?? {},
    startperiod: yyyymmddToHtmlDate(discount?.startperiod ?? dates?.startdate ?? ''),
    endperiod: yyyymmddToHtmlDate(discount?.endperiod ?? dates?.enddate ?? ''),
    type: discount?.discounttype ?? 'PERCENTAGE',
    value: discount?.value ?? '',
    active: discount?.active ?? true,
  };

  function submit(fields: Fields) {
    if (save.isPending) return;
    save.mutate({
      ...fields,
      id: discount?.id,
      startperiod: htmlDateToYYYYMMDD(fields.startperiod),
      endperiod: htmlDateToYYYYMMDD(fields.endperiod),
    }, {
      onSuccess: result => {
        if (!discount) onCreated?.(result.id);
        message.success(discount ? 'Campaign updated.' : 'Campaign created.');
        onClose();
      },
    });
  }

  const fields = (
    <Form id={formId} form={form} layout="vertical" initialValues={initialValues} onFinish={submit}
      preserve={false} scrollToFirstError disabled={save.isPending}>
      <Form.Item name="name" label="Campaign name" rules={[{
        required: !discount || !!discount.name, whitespace: true, message: 'Enter a campaign name.',
      }]}>
        <Input dir="auto" count={characterCount(255)} placeholder="A week in Kalkan" />
      </Form.Item>
      <Form.Item name="description" label="Description">
        <Input.TextArea dir="auto" count={characterCount(512)} rows={3} placeholder="What makes this stay special?" />
      </Form.Item>
      <Form.Item name="translations" label="Translations" extra="Guests see the campaign name and description above when a translation is missing.">
        <CampaignTranslations />
      </Form.Item>
      <Form.Item name="coverimageid" label="Cover photo" extra="Shown on Offers, the booking page and social link previews. Choose a landscape photo for the best fit.">
        <CampaignCover currentUrl={discount?.coverimageurl} />
      </Form.Item>
      <p className={styles.help}>Guests must book these exact check-in and check-out dates to get the discount.</p>
      <div className={styles.fields}>
        <Form.Item label="Check-in" name="startperiod" rules={[{ required: true, message: 'Select check-in.' }]}>
          <Input type="date" min="1000-01-01" max="9999-12-31" />
        </Form.Item>
        <Form.Item label="Check-out" name="endperiod" dependencies={['startperiod']} rules={[
          { required: true, message: 'Select check-out.' },
          ({ getFieldValue }) => ({
            validator: (_, end) => end && end <= getFieldValue('startperiod')
              ? Promise.reject(new Error('Check-out must be after check-in.')) : Promise.resolve(),
          }),
        ]}>
          <Input type="date" min={start || '1000-01-01'} max="9999-12-31" />
        </Form.Item>
        <Form.Item label="Discount type" name="type" rules={[{ required: true }]}>
          <Select options={[
            { value: 'PERCENTAGE', label: 'Percentage' },
            { value: 'FIXED_AMOUNT', label: 'Fixed amount' },
          ]} />
        </Form.Item>
        <Form.Item label={fixed ? 'Amount off the stay' : 'Percentage off'} name="value" dependencies={['type']}
          rules={[
            { required: true, message: 'Enter a discount.' },
            ({ getFieldValue }) => ({
              validator: (_, value) => {
                if (!value) return Promise.resolve();
                if (!/^\d{1,12}(\.\d{1,2})?$/.test(value) || Number(value) <= 0) {
                  return Promise.reject(new Error('Enter a positive number with up to two decimal places.'));
                }
                if (getFieldValue('type') === 'PERCENTAGE' && Number(value) > 100) {
                  return Promise.reject(new Error('Enter a percentage up to 100.'));
                }
                return Promise.resolve();
              },
            }),
          ]}>
          <Input type="number" min="0.01" step="0.01" max={fixed ? undefined : 100} suffix={fixed ? undefined : '%'} />
        </Form.Item>
      </div>
      <p className={styles.help}>
        {fixed ? 'The amount is deducted once in the accommodation currency. ' : ''}
        Only accommodation is discounted. For identical dates, the largest saving applies.
        Discount codes apply afterwards.
      </p>
      <Form.Item label="Enabled for new bookings" name="active" valuePropName="checked">
        <Switch />
      </Form.Item>
      {save.isError && <p role="alert" className={styles.error}>
        {isAxiosError(save.error) && save.error.response?.data?.message || 'Could not save the campaign. Try again.'}
      </p>}
    </Form>
  );

  if (discount) {
    return (
      <Modal open width={600} title="Edit stay campaign"
        onOk={() => form.submit()} okText="Save changes"
        confirmLoading={save.isPending} onCancel={onClose} maskClosable={false}
        keyboard={!save.isPending} closable={!save.isPending} cancelButtonProps={{ disabled: save.isPending }}>
        {fields}
      </Modal>
    );
  }

  return (
    <FormDrawer
      open={open}
      onClose={() => { save.reset(); onClose(); }}
      title="Create campaign"
      width={600}
      formId={formId}
      submitLabel="Create campaign"
      pending={save.isPending}
    >
      {fields}
    </FormDrawer>
  );
}

export function SpecialDiscountsManagementPage() {
  const { message, modal } = App.useApp();
  const villaid = authApi.getCurrentVillaAdminUser()?.villa.id ?? '';
  const { data = [], isLoading, error, refetch } = useSpecialDiscounts(villaid);
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<SpecialDiscount | 'new' | null>(null);
  if (!villaid) return <p>Sign in as a villa admin to manage discounts.</p>;

  const editing = editor && editor !== 'new' ? editor : undefined;
  const today = htmlDateToYYYYMMDD(new Intl.DateTimeFormat('sv-SE', { timeZone: villaTimeZone }).format(new Date()));
  const search = query.trim().toLowerCase();
  const rows = data.map(discount => {
    const { startperiod, endperiod, value, active, discounttype } = discount;
    const status = !active ? 'Disabled' : startperiod < today ? 'Ended' : 'Active';
    const dates = `${formatDisplayDate(startperiod)} – ${formatDisplayDate(endperiod)}`;
    const fixed = discounttype === 'FIXED_AMOUNT';
    const label = fixed ? `${value} off the stay` : `${value}% off the stay`;
    const type = fixed ? 'Fixed amount in the accommodation currency' : 'Percentage of accommodation';
    return { discount, status, dates, label, type };
  }).filter(({ discount, status, dates, label, type }) => {
    const content = [discount, ...Object.values(discount.translations ?? {})];
    return [status, dates, label, type, ...content.flatMap(text => [text.name, text.description])]
      .some(text => text?.toLowerCase().includes(search));
  });

  async function copyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      message.success('Campaign link copied.');
    } catch {
      modal.info({ title: 'Copy campaign link', content: <Input readOnly value={link} onFocus={e => e.target.select()} /> });
    }
  }

  return (
    <>
      <ManagementPanel itemsLabel="stay campaigns" placeholder="Search campaigns, dates or status"
        query={query} onQueryChange={setQuery} createLabel="Create campaign" onCreate={() => setEditor('new')}
        isLoading={isLoading} error={error} onRetry={refetch}>
        {rows.length ? rows.map(({ discount, status, dates, label, type }) => {
          const link = new URL(`/campaigns/${discount.id}`, guestSite).href;
          return (
            <Card key={discount.id}>
              <CardContent className={styles.row}>
                <div className={styles.details}>
                  {discount.coverimageurl && <Image unoptimized className={styles.thumbnail} src={discount.coverimageurl} width={88} height={60} alt="" />}
                  <CardTitle><bdi>{discount.name || label}</bdi></CardTitle>
                  <span>{discount.name ? label : type}</span>
                  {discount.description && <p dir="auto" className={styles.description}>{discount.description}</p>}
                </div>
                <span className={styles.dates}><CalendarRange size={16} aria-hidden />{dates}</span>
                <span className={styles.status} data-status={status}>{status}</span>
                <div className={styles.actions}>
                  {status === 'Active' && (
                    <>
                      <a href={link} target="_blank" rel="noopener noreferrer" aria-label={`Preview campaign for ${dates}`}>
                        <ExternalLink size={14} aria-hidden />Preview
                      </a>
                      <Button size="sm" onClick={() => copyLink(link)} aria-label={`Copy campaign link for ${dates}`}>
                        <Copy size={14} aria-hidden />Copy link
                      </Button>
                    </>
                  )}
                  <Button size="sm" variant="outline" onClick={() => setEditor(discount)} aria-label={`Edit ${label} for ${dates}`}>
                    <Pencil size={14} aria-hidden />Edit
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        }) : <p>{search ? 'No matching campaigns.' : 'Create a campaign to offer a discount for an exact stay and get a link to share.'}</p>}
      </ManagementPanel>
      <DiscountEditor key={`${villaid}-${editing?.id ?? 'new'}`}
        open={editor !== null} villaid={villaid} discount={editing}
        onClose={() => setEditor(null)} />
    </>
  );
}
