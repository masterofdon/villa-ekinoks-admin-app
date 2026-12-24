'use client';

import { useId, useState } from 'react';
import { App, Form, Input, InputNumber, Select } from 'antd';
import { isAxiosError } from 'axios';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { FormDrawer } from '@/components/ui/FormDrawer';
import { ManagementPanel } from '@/components/ui/ManagementPanel';
import { useCreateGuestbookEntry, useGuestbookEntries } from '@/hooks/api';
import { authApi } from '@/lib/services';
import { languageName } from '@/lib/guest-languages';
import { villaTimeZone } from '@/lib/date-utils';
import type { GuestbookEntry } from '@/types';
import { Button } from '@/components/ui/Button';
import { ReviewEditor, reviewTopics } from './ReviewEditor';
import styles from './GuestbookManagementPage.module.css';

const regionNames = new Intl.DisplayNames('en', { type: 'region' });
const countryOptions = `AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ
CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR
GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP
KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ
NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW
SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ
UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW`
  .split(/\s+/)
  .map(value => ({ value, label: regionNames.of(value) ?? value }))
  .sort((a, b) => a.label.localeCompare(b.label, 'en'));

const displayDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
type EntryFields = Omit<GuestbookEntry, 'id' | 'content'>;

function NewEntryDrawer({ villaid, today, open, onClose }: {
  villaid: string;
  today: string;
  open: boolean;
  onClose: () => void;
}) {
  const formId = useId();
  const { message } = App.useApp();
  const create = useCreateGuestbookEntry(villaid);
  const [form] = Form.useForm<EntryFields>();
  const publishdate = Form.useWatch('publishdate', form);
  const scheduled = publishdate > today;

  function save(values: EntryFields) {
    if (create.isPending) return;
    create.mutate(values, {
      onSuccess: () => {
        message.success(scheduled ? 'Guestbook entry scheduled.' : 'Guestbook entry published.');
        onClose();
      },
    });
  }

  return (
    <FormDrawer
      open={open}
      onClose={() => { create.reset(); onClose(); }}
      title="Add guestbook entry"
      width={600}
      formId={formId}
      submitLabel={scheduled ? 'Schedule entry' : 'Publish entry'}
      pendingLabel={scheduled ? 'Scheduling…' : 'Publishing…'}
      pending={create.isPending}
    >
      <Form id={formId} form={form} layout="vertical" onFinish={save} initialValues={{ publishdate: today }}
        preserve={false} scrollToFirstError disabled={create.isPending} requiredMark="optional">
        <div className={styles.fields}>
          <Form.Item name="name" label="Guest name" rules={[{ required: true, whitespace: true }]}>
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item name="countrycode" label="Country">
            <Select allowClear showSearch optionFilterProp="label" options={countryOptions} placeholder="Select country" />
          </Form.Item>
        </div>
        <Form.Item name="title" label="Title" rules={[{ required: true, whitespace: true }]}>
          <Input dir="auto" maxLength={200} />
        </Form.Item>
        <Form.Item name="review" label="Review" rules={[{ required: true, whitespace: true }]}>
          <Input.TextArea dir="auto" rows={5} maxLength={4000} showCount />
        </Form.Item>
        <div className={styles.fields}>
          <Form.Item name="rating" label="Rating out of 10" rules={[{ required: true, type: 'number', min: 1, max: 10 }]}>
            <InputNumber min={1} max={10} step={0.1} precision={1} className={styles.rating} />
          </Form.Item>
          <Form.Item name="publishdate" label="Publication date" rules={[{ required: true }]}>
            <Input type="date" min="1000-01-01" max="9999-12-31" />
          </Form.Item>
        </div>
        <p className={styles.meta}>Guests see this date on the review. Future entries appear at midnight in Türkiye.</p>
        {create.isError && (
          <p role="alert" className={styles.error}>
            {isAxiosError(create.error) && create.error.response?.data?.message || 'Could not save the entry. Try again.'}
          </p>
        )}
      </Form>
    </FormDrawer>
  );
}

export function GuestbookManagementPage() {
  const villaid = authApi.getCurrentVillaAdminUser()?.villa.id ?? '';
  const { data, isLoading, error, refetch } = useGuestbookEntries(villaid);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<{ villaid: string; entry: GuestbookEntry }>();
  const [adding, setAdding] = useState(false);
  if (!villaid) return <p>Sign in as a villa admin to manage the guestbook.</p>;

  const today = data?.today ?? new Intl.DateTimeFormat('sv-SE', { timeZone: villaTimeZone }).format(new Date());
  const search = query.trim().toLowerCase();
  const entries = data?.entries.filter(entry =>
    [entry.name, entry.title, entry.review, ...Object.values(entry.content?.versions ?? {})
      .flatMap(version => [version.title, version.review])].some(text => text?.toLowerCase().includes(search)),
  );

  return (
    <>
      <ManagementPanel itemsLabel="guestbook entries" placeholder="Search by guest, title or review"
        query={query} onQueryChange={setQuery} createLabel="Add entry" onCreate={() => setAdding(true)}
        isLoading={isLoading} error={error} onRetry={refetch}>
        {entries?.length ? entries.map(entry => {
          const scheduled = entry.publishdate > today;
          return (
            <Card key={entry.id}>
              <CardContent className={styles.entry}>
                <div className={styles.heading}>
                  <CardTitle><bdi lang={entry.content?.language}>{entry.title}</bdi></CardTitle>
                  <strong>{entry.rating}/10</strong>
                </div>
                <p className={styles.review} lang={entry.content?.language} dir="auto">{entry.review}</p>
                <div className={styles.footer}>
                  <span>{entry.name}{entry.countrycode && ` · ${regionNames.of(entry.countrycode)}`}</span>
                  <span className={scheduled ? styles.scheduled : styles.published}>
                    {scheduled ? 'Scheduled for' : 'Published'} {displayDate.format(new Date(entry.publishdate))}
                  </span>
                </div>
                <div className={styles.footer}>
                  <Button size="sm" variant="outline" onClick={() => setEditing({ villaid, entry })}>
                    Translations &amp; excerpts
                  </Button>
                  {entry.content && <span>Original · {languageName(entry.content.language)}</span>}
                </div>
                {Object.entries(entry.content?.versions ?? {}).map(([code, version]) => (
                  <div key={code} className={styles.meta}>
                    <strong>{languageName(code)} {version.review ? 'translation' : 'excerpts'}</strong>
                    {reviewTopics.map(([topic, label]) => {
                      if (!version.excerpts[topic]) return null;
                      const active = data?.activeExcerpts?.[code]?.[topic];
                      const status = scheduled ? 'Scheduled' : active === entry.id ? 'Live' : active ? 'Superseded' : 'Saved';
                      return <div key={topic}>{label} · {status}</div>;
                    })}
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        }) : <p className={styles.empty}>{search ? 'No matching entries.' : 'No guestbook entries yet.'}</p>}
      </ManagementPanel>
      {editing?.villaid === villaid && (
        <ReviewEditor entry={editing.entry} villaid={villaid} scheduled={editing.entry.publishdate > today}
          onClose={() => setEditing(undefined)} />
      )}
      <NewEntryDrawer open={adding} key={villaid} villaid={villaid} today={today}
        onClose={() => setAdding(false)} />
    </>
  );
}
