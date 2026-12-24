'use client';

import { useId, useState } from 'react';
import { Input, Modal } from 'antd';
import { isAxiosError } from 'axios';
import { BookOpen, Check, Hash, Languages, Pencil, Plus, RefreshCw, Save, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { socialLanguages } from '@/lib/guest-languages';
import { useSocialTemplates } from '@/hooks/api';
import type { SocialTextTemplate, SocialTextType } from '@/types';
import { appendText, captionLimit, captionTags, missingTags, parseGroup, textKey, textLength } from './socialText';
import styles from './CaptionLibrary.module.css';

type Props = { target?: string; villaid: string; caption: string; disabled: boolean; onChange: (value: string) => void };
type Fields = { title: string; language: string; content: string };
type Editing = { original?: SocialTextTemplate; translation?: SocialTextTemplate; initial: Fields };

function errorText(error: unknown) {
  if (isAxiosError(error)) {
    if (error.response?.status === 404) return 'Entry unavailable. Refresh the library before trying again.';
    if (error.response?.status === 400 && error.response.data?.message) return String(error.response.data.message);
  }
  return 'Could not confirm the change. Check the library before trying again.';
}

function LibraryEntry({ entry, caption, busy, edit, translate, remove, insert }: {
  entry: SocialTextTemplate; caption: string; busy: boolean;
  edit: () => void; translate: () => void; remove: () => void;
  insert: (text: string, replace?: boolean) => void;
}) {
  const group = entry.type === 'HASHTAGS';
  const tags = group ? entry.content.split(' ') : [];
  const available = group ? missingTags(tags, caption) : [];
  const [excluded, setExcluded] = useState<string[]>([]);
  const selected = available.filter(tag => !excluded.includes(tag));
  const addition = group ? selected.join(' ') : entry.content;
  const next = appendText(caption, addition);
  const over = textLength(next) - captionLimit;
  const alreadyUsed = group ? !available.length : caption === entry.content;
  const action = group ? 'Add hashtags (' + selected.length + ')' : caption ? 'Append' : 'Use caption';

  return <article className={styles.entry}>
    <div className={styles.heading}>
      <strong dir="auto">{entry.title}</strong>
      {entry.language && <span className={styles.language}>{entry.language}</span>}
      <div className={styles.tools}>
        {!group && <button type="button" disabled={busy} onClick={translate} aria-label={'Add translation for ' + entry.title}>
          <Languages size={15} /> Add translation
        </button>}
        <button type="button" disabled={busy} onClick={edit} aria-label={'Edit ' + entry.title}><Pencil size={14} /> Edit</button>
        <button type="button" disabled={busy} onClick={remove} aria-label={'Delete ' + entry.title}><Trash2 size={14} /> Delete</button>
      </div>
    </div>
    {group ? <div className={styles.tags}>
      {tags.map(tag => {
        const used = !available.includes(tag);
        const included = selected.includes(tag);
        return <button type="button" key={tag} disabled={busy || used} aria-pressed={included}
          title={used ? 'Already in your post' : included ? 'Exclude from this insertion' : 'Include in this insertion'}
          onClick={() => setExcluded(current => included ? [...current, tag] : current.filter(value => value !== tag))}>
          {(included || used) && <Check size={13} />} {tag}
        </button>;
      })}
    </div> : <p className={styles.caption} dir="auto">{entry.content}</p>}
    <div className={styles.footer}>
      <small className={over > 0 && !alreadyUsed ? styles.error : undefined}>
        {alreadyUsed ? 'Already in your post' : !addition ? 'Select tags to add'
          : over > 0 ? 'Adding this would exceed the limit by ' + over + ' characters.'
          : textLength(next).toLocaleString() + ' / 2,200 after adding'}
      </small>
      <div className={styles.actions}>
        {!group && caption && !alreadyUsed && <Button type="button" size="sm" variant="outline" disabled={busy}
          onClick={() => insert(entry.content, true)}>Replace text</Button>}
        <Button type="button" size="sm" disabled={busy || alreadyUsed || !addition || over > 0}
          onClick={() => insert(next)}>{action}</Button>
      </div>
    </div>
  </article>;
}

function LibraryDialog({ target, villaid, caption, disabled, onChange, initialType, close }: Props & {
  initialType: SocialTextType; close: () => void;
}) {
  const languageList = useId();
  const [modal, context] = Modal.useModal();
  const [type, setType] = useState(initialType);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Editing>();
  const [fields, setFields] = useState<Fields>({ title: '', language: '', content: '' });
  const [notice, setNotice] = useState('');
  const { list, save, remove } = useSocialTemplates(villaid);
  const busy = disabled || save.isPending || remove.isPending;
  const group = type === 'HASHTAGS';
  const name = group ? 'hashtag group' : 'caption';
  const current = group ? captionTags(caption).join(' ') : caption;
  const query = textKey(search.trim());
  const entries = (list.data ?? []).filter(item => item.type === type &&
    [item.title, item.language, item.content].some(value => value && textKey(value).includes(query)));
  const parsed = group ? parseGroup(fields.content) : undefined;
  const content = parsed ? parsed.tags.join(' ') : fields.content;
  const tooLong = Math.max(textLength(fields.content), textLength(content)) > captionLimit;
  const original = editing?.original;
  const stale = original && list.isSuccess && !list.data.some(item => item.id === original.id && item.version === original.version);
  const valid = fields.title.trim() && textLength(fields.title.trim()) <= 100 && textLength(fields.language.trim()) <= 40
    && (!editing?.translation || fields.language.trim()) && content.trim() && !tooLong && !parsed?.error;

  function clearMessages() {
    save.reset();
    remove.reset();
    setNotice('');
  }

  function start({ original, translation, fromPost }: { original?: SocialTextTemplate; translation?: SocialTextTemplate; fromPost?: boolean } = {}) {
    clearMessages();
    const initial = { title: original?.title ?? translation?.title ?? '', language: original?.language ?? '',
      content: original?.content ?? (fromPost ? current : '') };
    setEditing({ original, translation, initial });
    setFields(initial);
  }

  async function leave(exit: boolean) {
    if (busy) return;
    if (editing && (fields.title !== editing.initial.title || fields.language !== editing.initial.language ||
        fields.content !== editing.initial.content)) {
      const confirmed = await modal.confirm({ title: 'Discard library edits?', content: 'The text in your post will stay as it is.',
        okText: 'Discard edits', cancelText: 'Keep editing', okButtonProps: { danger: true } });
      if (!confirmed) return;
    }
    clearMessages();
    setEditing(undefined);
    if (exit) close();
  }

  async function insert(text: string, replace = false) {
    if (busy || textLength(text) > captionLimit) return;
    if (replace && !await modal.confirm({ title: 'Replace your current text?',
      content: 'This replaces all text and hashtags in the editor. Your saved drafts will stay unchanged.',
      okText: 'Replace text', cancelText: 'Keep current text' })) return;
    onChange(text);
    close();
  }

  function submit() {
    if (!valid || busy) return;
    const identity = original && !stale ? { id: original.id, version: original.version } : {};
    save.mutate({ ...identity, type, title: fields.title.trim(), language: fields.language.trim() || null, content }, {
      onSuccess: saved => {
        setEditing(undefined);
        setSearch('');
        setNotice('Saved “' + saved.title + '” to your library. Your post is unchanged.');
      },
    });
  }

  async function confirmDelete(entry: SocialTextTemplate) {
    const confirmed = await modal.confirm({ title: 'Delete “' + entry.title + '”?',
      content: 'This removes the library entry. Posts and drafts that use its text will stay unchanged.',
      okText: 'Delete', cancelText: 'Keep entry', okButtonProps: { danger: true } });
    if (!confirmed) return;
    clearMessages();
    remove.mutate(entry, { onSuccess: () => setNotice('Deleted “' + entry.title + '” from your library.') });
  }

  return <Modal open title={editing ? editing.translation ? 'Add a translation' : (original ? 'Edit ' : 'New ') + name
    : 'Caption & hashtag library' + (target ? ' · ' + target : '')} width={680} footer={null} onCancel={() => leave(true)}
    maskClosable={false} keyboard={!busy} closable={!busy}>
    {context}
    <div className={styles.body}>
      {editing ? <>
        <div className={styles.fields}>
          <label>Title
            <Input dir="auto" placeholder={group ? 'Local favourites' : 'Summer at the villa'} value={fields.title} disabled={busy}
              onChange={e => setFields({ ...fields, title: e.target.value })} />
          </label>
          <label>Language{!editing.translation && ' (optional)'}
            <Input list={languageList} dir="auto" placeholder="English, Türkçe…" value={fields.language} disabled={busy}
              onChange={e => setFields({ ...fields, language: e.target.value })} />
            <datalist id={languageList}>
              {socialLanguages.map(language => <option key={language} value={language} />)}
            </datalist>
          </label>
        </div>
        {textLength(fields.title.trim()) > 100 && <p role="alert" className={styles.error}>Use up to 100 characters for the title.</p>}
        {textLength(fields.language.trim()) > 40 && <p role="alert" className={styles.error}>Use up to 40 characters for the language.</p>}
        {editing.translation && <div className={styles.reference}>
          <small>Original{editing.translation.language && ' · ' + editing.translation.language}</small>
          <p dir="auto" className={styles.caption}>{editing.translation.content}</p>
        </div>}
        <label>{group ? 'Hashtags' : editing.translation ? 'Your translation' : 'Caption'}
          <Input.TextArea value={fields.content} rows={group ? 4 : 7} dir="auto" disabled={busy}
            placeholder={group ? '#VillaEkinoks, Kaş, summer' : 'Write the exact text you want to reuse'}
            onChange={e => setFields({ ...fields, content: e.target.value })} />
        </label>
        {group && <small>Separate tags with spaces, commas or new lines. The # is optional. Repeated tags are saved once.</small>}
        {parsed && fields.content && (parsed.error ? <p role="alert" className={styles.error}>{parsed.error}</p>
          : <div className={styles.tags}>{parsed.tags.map(tag => <span key={tag}>{tag}</span>)}</div>)}
        <small className={tooLong ? styles.error : undefined}>
          {tooLong ? 'Shorten the text and formatted result to 2,200 characters.' :
            (parsed ? parsed.tags.length + ' tags · ' : '') + textLength(content).toLocaleString() + ' / 2,200 characters'}
        </small>
        {stale && <p role="alert" className={styles.error}>This entry changed elsewhere. Save your edits as a new entry or go back to the latest version.</p>}
        {save.isError && <p role="alert" className={styles.error}>{errorText(save.error)}</p>}
        <div className={styles.footer}>
          <Button type="button" variant="outline" disabled={busy} onClick={() => leave(false)}>Back to library</Button>
          <Button type="button" disabled={!valid || busy} onClick={submit}><Save size={15} />
            {save.isPending ? 'Saving…' : stale ? 'Save as new entry' : original ? 'Save changes' : 'Save to library'}
          </Button>
        </div>
      </> : <>
        <div className={styles.tabs} role="group" aria-label="Library category">
          {(['CAPTION', 'HASHTAGS'] as const).map(key => <button type="button" key={key} disabled={busy}
            aria-pressed={type === key} onClick={() => { clearMessages(); setType(key); setSearch(''); }}>
            {key === 'CAPTION' ? <><BookOpen size={16} /> Captions</> : <><Hash size={16} /> Hashtag groups</>}
          </button>)}
        </div>
        <div className={styles.actions}>
          <Input allowClear prefix={<Search size={15} />} aria-label="Search library" placeholder="Search title, language or text"
            value={search} onChange={e => setSearch(e.target.value)} />
          <Button type="button" variant="outline" size="sm" aria-label="Refresh library" disabled={busy || list.isFetching}
            onClick={() => { clearMessages(); void list.refetch(); }}><RefreshCw size={15} /></Button>
        </div>
        <div className={styles.actions}>
          <Button type="button" size="sm" disabled={busy} onClick={() => start()}><Plus size={15} /> New {name}</Button>
          <Button type="button" variant="outline" size="sm" disabled={busy || !current.trim()} onClick={() => start({ fromPost: true })}>
            <Save size={15} /> Save current {group ? 'hashtags' : 'caption'}
          </Button>
        </div>
        <small>{group ? 'Choose the tags to include. Tags already in the post are skipped.' :
          'Append a caption below your text or replace it. Your post stays editable.'}</small>
        {notice && <p role="status" className={styles.notice}>{notice}</p>}
        {remove.isError && <p role="alert" className={styles.error}>{errorText(remove.error)}</p>}
        {list.isError ? <p role="alert" className={styles.error}>Could not load the library. Try refreshing.</p>
          : list.isLoading ? <p role="status">Loading library…</p>
          : !entries.length ? <p className={styles.empty}>{query ? 'No entries match this search.' : 'Your saved ' + (group ? 'hashtag groups' : 'captions') + ' will appear here.'}</p>
          : <div className={styles.list}>{entries.map(item =>
            <LibraryEntry key={item.id + ':' + item.version} entry={item} caption={caption} busy={busy}
              edit={() => start({ original: item })} translate={() => start({ translation: item })} remove={() => confirmDelete(item)} insert={insert} />
          )}</div>}
      </>}
    </div>
  </Modal>;
}

export function CaptionLibrary({ children, ...props }: Props & { children?: React.ReactNode }) {
  const [type, setType] = useState<SocialTextType>();
  return <div className={styles.launcher}>
    {children}
    <Button type="button" size="sm" variant="outline" disabled={props.disabled} onClick={() => setType('CAPTION')}>
      <BookOpen size={15} /> Captions
    </Button>
    <Button type="button" size="sm" variant="outline" disabled={props.disabled} onClick={() => setType('HASHTAGS')}>
      <Hash size={15} /> Hashtags
    </Button>
    {type && <LibraryDialog {...props} initialType={type} close={() => setType(undefined)} />}
  </div>;
}
