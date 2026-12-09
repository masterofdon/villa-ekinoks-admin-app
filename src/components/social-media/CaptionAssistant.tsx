'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Modal } from 'antd';
import { isAxiosError } from 'axios';
import { KeyRound, Plus, RefreshCw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useCaptionKey, useGenerateCaptions } from '@/hooks/api';
import { CaptionKeyEditor } from './CaptionKeyEditor';
import type { CaptionRequest, PropertyImage, SocialCaptionKey } from '@/types';
import { appendText, captionLimit, textLength } from './socialText';
import styles from './CaptionAssistant.module.css';

type Props = Pick<CaptionRequest, 'format' | 'instagram' | 'facebook'> & {
  villaid: string;
  photos: PropertyImage[];
  caption: string;
  goal?: string | null;
  stayBrief?: string;
  disabled: boolean;
  onChange: (value: string) => void;
};
const modes = { WRITE: 'Write', REWRITE: 'Rewrite', TRANSLATE: 'Translate' };
const languages = ['English', 'Turkish', 'German', 'Dutch', 'French', 'Spanish', 'Italian', 'Russian', 'Arabic'];
const tones = ['Warm', 'Elegant', 'Playful', 'Informative', 'Romantic'];
const lengths = { Short: 'Short · up to 140', Medium: 'Medium · 150–350', Long: 'Long · 350–700' };

function failure(error: unknown) {
  if (isAxiosError(error) && [400, 422, 429, 502, 504].includes(error.response?.status ?? 0) &&
      typeof error.response?.data?.message === 'string') return error.response.data.message;
  return 'Could not generate captions. Your post is unchanged. Please try again.';
}

function AssistantDialog({ villaid, photos, caption, goal, stayBrief, format, instagram, facebook, disabled, onChange, close }: Props & {
  close: () => void;
}) {
  const [modal, context] = Modal.useModal();
  const request = useRef<AbortController | null>(null);
  const results = useRef<HTMLDivElement>(null);
  const [editingKey, setEditingKey] = useState<SocialCaptionKey>();
  const [mode, setMode] = useState<CaptionRequest['mode']>('WRITE');
  const [brief, setBrief] = useState(stayBrief ?? '');
  const [includePhotos, setIncludePhotos] = useState(false);
  const visual = mode === 'WRITE' && includePhotos && photos.length > 0;
  const [language, setLanguage] = useState('English');
  const [custom, setCustom] = useState('');
  const [tone, setTone] = useState<CaptionRequest['tone']>('Warm');
  const [length, setLength] = useState<CaptionRequest['length']>('Medium');
  const [hashtags, setHashtags] = useState(false);
  const [emojis, setEmojis] = useState(false);
  const [choices, setChoices] = useState<{ texts: string[]; photoCount: number; language: string; mode: CaptionRequest['mode'] }>();
  const status = useCaptionKey(villaid);
  const generate = useGenerateCaptions(villaid);
  const current = status.data;
  const busy = disabled || !!editingKey || generate.isPending;
  const target = language === 'Other' ? custom.trim() : language;
  const count = textLength(brief);
  const valid = !!current?.configured && !status.isError && (visual || !!brief.trim()) && count <= 3000 && !!target;
  const channels = [instagram && 'Instagram', facebook && 'Facebook'].filter(Boolean).join(' + ');

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (choices) results.current?.scrollIntoView({ block: 'start' });
  }, [choices]);

  function run() {
    if (!valid || busy) return;
    const controller = new AbortController();
    request.current = controller;
    generate.mutate({
      request: { mode, brief: brief.trim(), language: target, tone, length, hashtags, emojis, format, instagram, facebook,
        imageids: visual ? photos.map(photo => photo.id) : undefined },
      signal: controller.signal,
    }, { onSuccess: texts => setChoices({ texts, photoCount: visual ? photos.length : 0, language: target, mode }) });
  }

  function insert(text: string, replace: boolean) {
    if (busy) return;
    const value = replace ? text : appendText(caption, text);
    if (textLength(value) > captionLimit) return;
    const apply = () => { onChange(value); close(); };
    if (!replace || !caption) return apply();
    modal.confirm({
      title: 'Replace the current text?', zIndex: 1200, okText: 'Replace text', cancelText: 'Keep editing',
      content: 'The selected caption will replace the text in your editor. Saved drafts and published posts stay unchanged.',
      onOk: apply,
    });
  }

  return <Modal open title={<span className={styles.title}><Sparkles size={17} /> AI caption assistant</span>}
    footer={null} width={720} onCancel={close} maskClosable={false} keyboard={!editingKey} closable={!editingKey}>
    {context}
    <div className={styles.body}>
      <div className={styles.header}>
        <span>{format}{channels && ' · ' + channels}</span>
        {current && !status.isError && <Button type="button" size="sm" variant="outline" disabled={busy}
          onClick={() => setEditingKey(current)}>
          <KeyRound size={14} /> {current.configured ? 'API key' : 'Add OpenAI key'}
        </Button>}
      </div>
      {status.isPending && <small role="status">Checking AI caption settings…</small>}
      {status.isError && <div className={styles.warning} role="alert">
        Could not load AI settings. You can still write your caption manually.{' '}
        <button type="button" disabled={status.isFetching} onClick={() => void status.refetch()}>Retry</button>
      </div>}
      {current && !status.isError && !current.configured && <small>Add an OpenAI key for this villa to generate captions.</small>}
      {editingKey && <CaptionKeyEditor villaid={villaid} current={editingKey} onClose={() => setEditingKey(undefined)}
        onChanged={() => { generate.reset(); setChoices(undefined); }} />}
      <fieldset className={styles.fields} disabled={busy}>
        <div className={styles.modes} role="group" aria-label="Writing mode">
          {(Object.keys(modes) as CaptionRequest['mode'][]).map(key => <button key={key} type="button"
            aria-pressed={mode === key} onClick={() => {
              setMode(key);
              if (key !== 'WRITE') setIncludePhotos(false);
              if (key !== 'WRITE' && (!brief.trim() || brief === stayBrief)) setBrief(caption);
              if (key === 'WRITE' && !brief.trim() && stayBrief) setBrief(stayBrief);
            }}>{modes[key]}</button>)}
        </div>
        {mode === 'WRITE' && photos.length > 0 && <section className={styles.visual}>
          <div className={styles.toggles}>
            <label><input type="checkbox" checked={visual} onChange={event => setIncludePhotos(event.target.checked)} />
              Use {photos.length === 1 ? 'selected photo' : `all ${photos.length} selected photos`} for captions
            </label>
          </div>
          <div className={styles.strip} aria-label="Photos in post order">
            {photos.map((photo, index) => <Image key={photo.id} unoptimized src={photo.resizedlargefile.url}
              alt={`Photo ${index + 1} of ${photos.length}`} width={72} height={54} />)}
          </div>
          <small>{visual ? 'Generating will send resized gallery links to OpenAI in this order. Check for people and private details first.'
            : 'Photos stay out of the request unless you select this option.'}</small>
        </section>}
        <label>
          <span className={styles.header}>
            {visual ? 'Extra instructions (optional)' : mode === 'WRITE' ? 'What should the post say?' : mode === 'REWRITE' ? 'Text to rewrite' : 'Text to translate'}
            <small>{count.toLocaleString()} / 3,000</small>
          </span>
          <textarea dir="auto" rows={4} value={brief} onChange={event => setBrief(event.target.value)}
            placeholder={visual ? 'Add a detail the photos do not show, or leave blank to use the photos alone.' : mode === 'WRITE' ? 'Describe the scene, facts to include and what you want readers to do.' : 'Enter the original caption here.'} />
        </label>
        {(caption || (goal && mode === 'WRITE')) && <div className={styles.sources}>
          {caption && <button type="button" disabled={brief.includes(caption)}
            onClick={() => setBrief(appendText(brief, caption))}><Plus size={13} /> Add current caption</button>}
          {goal && mode === 'WRITE' && <button type="button" disabled={brief.includes(goal)}
            onClick={() => setBrief(appendText(brief, goal))}><Plus size={13} /> Add campaign goal</button>}
        </div>}
        <div className={styles.options}>
          <label>Language<select value={language} onChange={event => setLanguage(event.target.value)}>
            {[...languages, 'Other'].map(name => <option key={name}>{name}</option>)}
          </select></label>
          {mode !== 'TRANSLATE' && <>
            <label>Tone<select value={tone} onChange={event => setTone(event.target.value as CaptionRequest['tone'])}>
              {tones.map(name => <option key={name}>{name}</option>)}
            </select></label>
            <label>Length in characters<select value={length} onChange={event => setLength(event.target.value as CaptionRequest['length'])}>
              {Object.entries(lengths).map(([key, name]) => <option value={key} key={key}>{name}</option>)}
            </select></label>
          </>}
        </div>
        {language === 'Other' && <label>Language name<input value={custom} maxLength={40}
          onChange={event => setCustom(event.target.value)} placeholder="Portuguese (Brazil)" /></label>}
        {mode === 'TRANSLATE' ? <small>Translations aim to keep the original meaning, tone, links, hashtags and emojis.</small> :
          <div className={styles.toggles}>
            <label><input type="checkbox" checked={hashtags} onChange={event => setHashtags(event.target.checked)} /> Include hashtags</label>
            <label><input type="checkbox" checked={emojis} onChange={event => setEmojis(event.target.checked)} /> Include emojis</label>
          </div>}
      </fieldset>
      <small>Generating sends the text in the writing box, public villa name, post format, channels and writing preferences to OpenAI.
        {' '}{visual ? 'Resized photos are included. Videos stay here.' : 'Images and videos stay here.'} Leave out guest details and secrets. API charges may apply.</small>
      {count > 3000 && <p className={styles.error} role="alert">Shorten the source text to 3,000 characters.</p>}
      <div className={styles.actions}>
        <Button type="button" variant="outline" disabled={!!editingKey} onClick={close}>{generate.isPending ? 'Stop waiting' : 'Close'}</Button>
        <Button type="button" disabled={!valid || busy} onClick={run}>
          {choices ? <RefreshCw size={15} /> : <Sparkles size={15} />}
          {generate.isPending ? 'Writing…' : visual ? 'Generate from selected photos' : choices ? 'Generate again' : 'Generate 3 captions'}
        </Button>
      </div>
      {generate.isError && <p className={styles.error} role="alert">{failure(generate.error)}</p>}
      {choices && <div className={styles.results} ref={results}>
        <strong role="status">{modes[choices.mode]} · {choices.language}{choices.photoCount > 0 && ' · ' + choices.photoCount + (choices.photoCount === 1 ? ' photo' : ' photos')} · 3 options</strong>
        <small>Check the details before publishing. Choosing an option only changes your editor.</small>
        {choices.texts.map((text, i) => {
          const appended = appendText(caption, text);
          const excess = textLength(appended) - captionLimit;
          return <article key={i} className={styles.choice}>
            <div className={styles.header}><strong>Option {i + 1}</strong><small>{textLength(text).toLocaleString()} / 2,200</small></div>
            <p dir="auto">{text}</p>
            <div className={styles.actions}>
              {caption && <Button type="button" size="sm" variant="outline" disabled={busy || excess > 0 || caption === text}
                onClick={() => insert(text, false)}>Append</Button>}
              <Button type="button" size="sm" disabled={busy || caption === text} onClick={() => insert(text, true)}>
                {caption === text ? 'Already in editor' : caption ? 'Replace text' : 'Use caption'}
              </Button>
            </div>
            {caption && excess > 0 && <small>Appending would exceed the limit by {excess} characters.</small>}
          </article>;
        })}
      </div>}
    </div>
  </Modal>;
}

export function CaptionAssistant(props: Props) {
  const [open, setOpen] = useState(false);
  return <>
    <Button type="button" size="sm" variant="outline" disabled={props.disabled} onClick={() => setOpen(true)}>
      <Sparkles size={15} /> AI captions
    </Button>
    {open && <AssistantDialog {...props} close={() => setOpen(false)} />}
  </>;
}
