'use client';

import { useEffect, useState } from 'react';
import { Modal } from 'antd';
import { isAxiosError } from 'axios';
import { FilePenLine, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { usePropertyGalleries, useSocialDrafts } from '@/hooks/api';
import { beforeMaintenanceRedirect } from '@/lib/api';
import { socialDraftsApi } from '@/lib/services';
import type { PropertyImage, SavedSocialDraft, SocialDraftFields, SocialPlatform, SocialPost } from '@/types';
import { sameStay } from './StayPicker';
import { captionSummary } from './socialText';
import { villaTime } from './PublishingSchedule';
import { CampaignTag } from './SocialCampaigns';
import styles from './SocialMediaPage.module.css';

type Restore = (draft?: SavedSocialDraft, photos?: PropertyImage[], file?: File) => void;

function changed(fields: SocialDraftFields, saved?: SavedSocialDraft) {
  if (!saved) return !!fields.stay || fields.type !== 'PHOTO' || !!fields.caption || fields.instagramcaption != null || fields.facebookcaption != null || !!fields.imageids.length ||
    !!fields.instagramid || !!fields.facebookid || !!fields.campaignid || fields.publishlocal !== null;
  return !sameStay(fields.stay, saved.stay) || fields.type !== saved.type || fields.caption !== saved.caption ||
    !!fields.instagramassisted !== !!(saved.instagramassisted ?? (saved.type === 'STORY' && saved.instagramid && saved.stay?.staycampaignid)) ||
    !!fields.instagramtracking !== !!saved.instagramtracking || !!fields.facebooktracking !== !!saved.facebooktracking ||
    !!fields.facebooklinkpreview !== !!saved.facebooklinkpreview ||
    (fields.instagramcaption ?? null) !== (saved.instagramcaption ?? null) ||
    (fields.facebookcaption ?? null) !== (saved.facebookcaption ?? null) ||
    (fields.campaignid ?? null) !== (saved.campaignid ?? null) ||
    fields.instagramid !== saved.instagramid || fields.facebookid !== saved.facebookid ||
    fields.instagramframing !== (saved.instagramframing ?? (saved.type === 'PHOTO' ? 'FIT' : null)) ||
    fields.publishlocal !== saved.publishlocal ||
    fields.imageids.length !== saved.imageids.length || fields.imageids.some((id, i) => id !== saved.imageids[i]);
}

export function useDraftEditor(villaid: string, fields: SocialDraftFields, video: File | undefined, restore: Restore) {
  const { list, save, remove, duplicate } = useSocialDrafts(villaid);
  const galleries = usePropertyGalleries();
  const [editing, setEditing] = useState<{ draft: SavedSocialDraft; file?: File }>();
  const [opening, setOpening] = useState<string>();
  const [error, setError] = useState('');
  const active = editing?.draft;
  const dirty = video !== editing?.file || changed(fields, active);
  const busy = !!opening || save.isPending || remove.isPending || duplicate.isPending;
  const stale = !!active && list.isSuccess && !list.data.some(d => d.id === active.id && d.version === active.version);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    const keepEditor = (event: Event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    window.addEventListener(beforeMaintenanceRedirect, keepEditor);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener(beforeMaintenanceRedirect, keepEditor);
    };
  }, [dirty]);

  function reset() {
    setEditing(undefined);
    setError('');
    save.reset();
    restore();
  }

  function saveDraft() {
    if (busy || (!dirty && !stale)) return;
    const target = stale ? undefined : active;
    const keepvideo = !!target && !!video && video === editing?.file;
    save.mutate({ ...fields, id: target?.id, version: target?.version, keepvideo, video: keepvideo ? undefined : video }, {
      onSuccess: draft => {
        setEditing({ draft, file: video });
        // Release the mutation's reference to the upload after it has been stored.
        save.reset();
      },
    });
  }

  async function open(draft: SavedSocialDraft) {
    setOpening(draft.id);
    setError('');
    try {
      let photos: PropertyImage[] = [];
      if (draft.imageids.length) {
        const result = await galleries.refetch({ throwOnError: true });
        const available = new Map(result.data?.galleries.flatMap(gallery => gallery.images)
          .filter(image => image.resizedlargefile?.url).map(image => [image.id, image]));
        photos = draft.imageids.flatMap(id => available.get(id) ?? []);
      }
      const file = await socialDraftsApi.video(villaid, draft);
      // Keep the current composition intact until all private media is available.
      restore(draft, photos, file);
      setEditing({ draft, file });
      save.reset();
      return true;
    } catch {
      setError('Could not load this draft’s media. Refresh the list and try again. Your current post is unchanged.');
      return false;
    } finally {
      setOpening(undefined);
    }
  }

  async function copy(item: SocialPost | SavedSocialDraft, action?: 'EDIT' | SocialPlatform) {
    if (busy || item.version == null) return false;
    setError('');
    try {
      const source = { id: item.id, version: item.version };
      const draft = await duplicate.mutateAsync(action && action !== 'EDIT'
        ? { ...source, source: 'RETRY', platform: action }
        : { ...source, source: action ?? ('imageids' in item ? 'DRAFT' : 'POST') });
      if (action && (draft.postchange?.sourceid !== item.id || draft.postchange.sourceversion !== item.version ||
          draft.postchange.platform !== (action === 'EDIT' ? null : action))) {
        setError('The server could not confirm the original post. Refresh before continuing.');
        return false;
      }
      if (await open(draft)) return true;
      setError('Copy saved in Drafts. Its media could not be opened. Your current post is unchanged.');
    } catch (failure) {
      setError(isAxiosError(failure) && failure.response?.status === 400
        ? failure.response.data.message : 'Could not confirm the copy. Refresh Drafts before trying again.');
    }
    return false;
  }

  async function discard(draft: SavedSocialDraft) {
    setError('');
    try {
      await remove.mutateAsync(draft);
      if (active?.id === draft.id) reset();
    } catch {
      setError('Could not delete this version. Refresh the list and check whether the draft changed.');
    }
  }

  const saveError = save.error && (isAxiosError(save.error) && save.error.response?.status === 400
    ? save.error.response.data?.message : undefined);
  return { list, active, dirty, stale, busy, opening, error, reset, open, copy, discard, saveDraft,
    galleries: galleries.data?.galleries,
    clearError: () => setError(''), saving: save.isPending,
    saveError: save.isError ? String(saveError || 'Could not save. Your edits are still here. Check Drafts before retrying.') : '' };
}

export function DraftControls({ editor, disabled, onDuplicate }: {
  editor: ReturnType<typeof useDraftEditor>; disabled: boolean; onDuplicate: (draft: SavedSocialDraft) => Promise<boolean>;
}) {
  const [visible, setVisible] = useState(false);
  const [modal, context] = Modal.useModal();
  const { active, dirty, list, error, busy, opening } = editor;

  function switchTo(draft?: SavedSocialDraft) {
    async function change() {
      if (draft) {
        if (await editor.open(draft)) setVisible(false);
      } else {
        editor.reset();
      }
    }
    if (!dirty) return void change();
    modal.confirm({
      title: 'Discard unsaved changes?',
      content: 'Your last saved draft will stay in Drafts. Changes in the editor will be lost.',
      okText: 'Discard changes', cancelText: 'Keep editing', okButtonProps: { danger: true }, onOk: change,
    });
  }

  function confirmDelete(draft: SavedSocialDraft) {
    modal.confirm({
      title: 'Delete this draft?',
      content: active?.id === draft.id && dirty
        ? 'This will also discard the unsaved changes in your editor.'
        : 'This permanently removes the draft and its private video. Gallery photos are unaffected.',
      okText: 'Delete draft', cancelText: 'Keep draft', okButtonProps: { danger: true },
      onOk: () => editor.discard(draft),
    });
  }

  return <>
    {context}
    <div className={styles.actions}>
      {(active || dirty) && <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => switchTo()}>
        {active ? <><Plus size={15} /> New post</> : 'Clear'}
      </Button>}
      <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => {
        editor.clearError();
        setVisible(true);
        void list.refetch();
      }}>
        <FilePenLine size={15} /> Drafts{list.data ? ' (' + list.data.length + ')' : ''}
      </Button>
    </div>
    <Modal open={visible} title="Drafts" width={680} footer={null} onCancel={() => setVisible(false)}
      closable={!busy} maskClosable={!busy} keyboard={!busy}>
      <div className={styles.drafts}>
        <div className={styles.heading}>
          <span>Only you can see these drafts. Saved dates need approval.</span>
          <Button size="sm" variant="outline" disabled={list.isFetching || busy}
            onClick={() => { editor.clearError(); void list.refetch(); }}><RefreshCw size={14} /> Refresh</Button>
        </div>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {list.isError ? <p role="alert" className={styles.error}>Could not load drafts. Try refreshing.</p>
          : list.isLoading ? <p role="status">Loading drafts…</p>
          : !list.data?.length ? <p className={styles.empty}>Choose Save draft in the editor to continue a post later.</p>
          : list.data.map(draft => {
            const destinations = [draft.instagramid && 'Instagram', draft.facebookid && 'Facebook'].filter(Boolean);
            const format = draft.type === 'PHOTO' && draft.imageids.length > 1 ? draft.imageids.length + ' photos'
              : { PHOTO: 'Photo', REEL: 'Reel', STORY: 'Story', VIDEO: 'Video', TEXT: 'Text' }[draft.type];
            const current = active?.id === draft.id && active.version === draft.version;
            return <article key={draft.id} className={styles.draftRow}>
              <div>
                <strong>{format}{draft.instagramassisted && ' · Assisted'} · {destinations.join(' + ') || 'No destination'}{current && ' · Editing'}</strong>
                {draft.plannote && <small dir="auto">{draft.plannote.split('\n')[0]}</small>}
                {draft.postchange && <small>{draft.postchange.platform ? 'Retry · ' +
                  (draft.postchange.platform === 'FACEBOOK' ? 'Facebook' : 'Instagram') : 'Schedule edit'} · Original {villaTime(draft.postchange.originaltime)}</small>}
                <CampaignTag id={draft.campaignid} />
                <p dir="auto">{captionSummary(draft).trim() || draft.videoname || (draft.type === 'STORY' ? 'No video yet' : 'No caption')}</p>
                <small>Saved {villaTime(draft.updatedat)}</small>
                {draft.publishlocal && <small>Proposed time · {draft.publishlocal.replace('T', ' ')} Istanbul</small>}
              </div>
              <div className={styles.actions}>
                <Button size="sm" variant="outline" disabled={busy || list.isFetching}
                  onClick={() => current && !dirty ? setVisible(false) : switchTo(draft)}>
                  {opening === draft.id ? 'Opening…' : current ? (dirty ? 'Reload' : 'Resume') : 'Edit'}
                </Button>
                <Button size="sm" variant="outline" disabled={busy || list.isFetching}
                  onClick={async () => { if (await onDuplicate(draft)) setVisible(false); }}>Duplicate</Button>
                <Button size="sm" variant="outline" disabled={busy || list.isFetching}
                  onClick={() => confirmDelete(draft)}><Trash2 size={14} /> Delete</Button>
              </div>
            </article>;
          })}
      </div>
    </Modal>
  </>;
}
