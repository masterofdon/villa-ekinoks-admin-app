'use client';

import { useId, useState } from 'react';
import { App, Form, Input, Select } from 'antd';
import { isAxiosError } from 'axios';
import { FormDrawer } from '@/components/ui/FormDrawer';
import { Button } from '@/components/ui/Button';
import { guestLanguages as languages, languageName } from '@/lib/guest-languages';
import { useSaveGuestbookContent } from '@/hooks/api';
import type { GuestbookEntry, GuestbookContent, ReviewTopic, ReviewVersion } from '@/types';
import styles from './GuestbookManagementPage.module.css';

const options = (codes: string[]) => codes.map(value => ({ value, label: languageName(value) }));
export const reviewTopics: [ReviewTopic, string][] = [
  ['space', 'Family holidays · space and cleanliness'],
  ['rooms', 'Villa · bedrooms and comfort'],
  ['location', 'Kalkan · location and transport'],
];

function validate(entry: GuestbookEntry, draft: GuestbookContent): GuestbookContent {
  if (!draft.language || !draft.versions || typeof draft.versions !== 'object' || Array.isArray(draft.versions))
    throw Error('Select the original language.');
  const versions: GuestbookContent['versions'] = {};
  for (const [code, version] of Object.entries(draft.versions)) {
    if (!languages.includes(code) || !version || !version.excerpts || typeof version.excerpts !== 'object')
      throw Error('Unsupported language or invalid excerpt data.');
    const original = code === draft.language;
    const review = version.review?.trim();
    const title = version.title?.trim();
    const excerpts: ReviewVersion['excerpts'] = {};
    if (original && (review || title)) throw Error('Remove the translation before selecting it as the original language.');
    for (const [topic, value] of Object.entries(version.excerpts)) {
      if (!reviewTopics.some(([key]) => key === topic)) throw Error('Unknown excerpt placement.');
      const text = value?.trim();
      if (!text) continue;
      if (text.length > 600 || !(original ? entry.review : review)?.includes(text))
        throw Error(languageName(code) + ' · ' + topic + ' must be an exact passage of up to 600 characters.');
      excerpts[topic as ReviewTopic] = text;
    }
    if (!review && !title && !Object.keys(excerpts).length) continue;
    if (!original && (!review || review.length > 4000 || (title?.length ?? 0) > 200))
      throw Error('Check the full translation and title in ' + languageName(code) + '.');
    versions[code] = original ? { excerpts } : { title, review, excerpts };
  }
  return { language: draft.language, versions, revision: entry.content?.revision ?? null };
}

export function ReviewEditor({ entry, villaid, scheduled, onClose }: {
  entry: GuestbookEntry; villaid: string; scheduled: boolean; onClose: () => void;
}) {
  const id = useId();
  const { message } = App.useApp();
  const save = useSaveGuestbookContent(villaid);
  const [draft, setDraft] = useState<GuestbookContent>(entry.content ?? { language: '', versions: {}, revision: null });
  const [code, setCode] = useState(languages.includes(draft.language) ? draft.language : 'en');
  const [error, setError] = useState('');
  const original = code === draft.language;
  const version = draft.versions[code] ?? { excerpts: {} };
  const source = original ? entry.review : version.review ?? '';
  const sourceLanguages = [...new Set([...languages, 'uz', 'ur', 'tk', 'zh', 'da', 'he', 'el', 'cs', draft.language].filter(Boolean))];

  function change(patch: Partial<ReviewVersion>) {
    setError('');
    setDraft({ ...draft, versions: { ...draft.versions, [code]: { ...version, ...patch } } });
  }

  async function load(file: File) {
    try {
      if (file.size > 500000) throw Error();
      const data = JSON.parse(await file.text());
      if (data.original !== entry.review || data.name !== entry.name || data.publishdate !== entry.publishdate ||
        !sourceLanguages.includes(data.language)) throw Error();
      const imported = validate(entry, data);
      setDraft(imported);
      setCode(languages.includes(imported.language) ? imported.language : 'en');
      setError('');
      message.info('Draft loaded. Review the languages before saving.');
    } catch {
      setError('Choose a valid draft matching this guest, date and original review.');
    }
  }

  function submit() {
    if (save.isPending) return;
    try {
      const content = validate(entry, draft);
      save.mutate({ id: entry.id, content }, {
        onSuccess: () => { message.success('Guestbook content saved.'); onClose(); },
        onError: err => setError((isAxiosError(err) && err.response?.data?.message) || 'Unable to save. Reopen the entry and try again.'),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check the review content.');
    }
  }

  return (
    <FormDrawer open formId={id} title="Translations and excerpts" width={700} onClose={onClose}
      pending={save.isPending} pendingLabel="Saving…" submitDisabled={!draft.language}
      submitLabel={scheduled ? 'Save for publication' : 'Publish changes'}>
      <Form id={id} layout="vertical" disabled={save.isPending} onFinish={submit}>
        <strong>{entry.name} · {entry.publishdate}</strong>
        <h3 lang={draft.language || undefined} dir="auto">{entry.title}</h3>
        <p lang={draft.language || undefined} dir="auto" className={styles.review}>{entry.review}</p>
        <p className={styles.meta}>{scheduled ? 'Changes go live with this scheduled review.' :
          'Saving updates the public website after its next refresh.'} Only publish approved wording.</p>
        {!entry.content && !draft.language && (
          <label className={styles.import}>Load matching draft (optional)
            <input type="file" accept=".json" disabled={save.isPending} onChange={event => {
              const file = event.target.files?.[0];
              if (file) void load(file);
              event.target.value = '';
            }} />
          </label>
        )}
        <Form.Item label="Original review language" required>
          <Select aria-label="Original review language" showSearch optionFilterProp="label" placeholder="Choose language"
            options={options(sourceLanguages)} value={draft.language || undefined}
            onChange={language => {
              if (draft.versions[language]?.review || draft.versions[language]?.title || draft.versions[draft.language]?.excerpts &&
                Object.values(draft.versions[draft.language].excerpts).some(Boolean)) {
                setError('Clear the affected translation or original excerpts before changing the source language.');
                return;
              }
              setDraft({ ...draft, language });
              setCode(languages.includes(language) ? language : 'en');
              setError('');
            }} />
        </Form.Item>
        {draft.language && <>
          <Form.Item label="Website language" extra="English covers both UK and US pages. You can switch languages before saving.">
            <Select aria-label="Website language" showSearch optionFilterProp="label" value={code} onChange={setCode} options={options(languages).map(item => ({
              ...item, label: item.label + (item.value === draft.language ? ' · original' : draft.versions[item.value]?.review ? ' · translated' : ''),
            }))} />
          </Form.Item>
          {!original && <>
            <Form.Item label="Translated title (optional)">
              <Input aria-label="Translated title" lang={code} dir="auto" value={version.title ?? ''} maxLength={200}
                onChange={event => change({ title: event.target.value })} />
            </Form.Item>
            <Form.Item label="Full translation">
              <Input.TextArea aria-label="Full translation" lang={code} dir="auto" rows={6} maxLength={4000} showCount
                value={source} onChange={event => change({ review: event.target.value })} />
            </Form.Item>
          </>}
          <h3>Website excerpts</h3>
          <p className={styles.meta}>Paste exact passages from {original ? 'the original' : 'this translation'}. Leave blank to remove.
            The latest published review with a passage for that page and language is shown.</p>
          {reviewTopics.map(([topic, label]) => (
            <Form.Item label={label} key={topic}>
              <Input.TextArea aria-label={label} lang={code} dir="auto" rows={2} maxLength={600} showCount
                value={version.excerpts[topic] ?? ''} onChange={event => change({ excerpts: { ...version.excerpts, [topic]: event.target.value } })} />
            </Form.Item>
          ))}
          <Button type="button" variant="outline" disabled={save.isPending}
            onClick={() => change({ review: '', title: '', excerpts: {} })}>
            {original ? 'Clear original excerpts' : 'Clear this translation and excerpts'}
          </Button>
        </>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </Form>
    </FormDrawer>
  );
}
