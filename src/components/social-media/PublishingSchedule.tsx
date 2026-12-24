import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Modal } from 'antd';
import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { CalendarClock, Clapperboard, Facebook, Film, Instagram, Type } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { useChangeSocialSchedule } from '@/hooks/api';
import { villaTimeZone } from '@/lib/date-utils';
import type { ScheduledPost } from '@/types';
import { stayLabel } from './StayPicker';
import { PostCaptions } from './PostCaptions';
import { TimeSuggestions } from './PostingTimes';
import { CampaignTag } from './SocialCampaigns';
import styles from './PublishingSchedule.module.css';

dayjs.extend(utc);
dayjs.extend(timezone);

const inputFormat = 'YYYY-MM-DDTHH:mm';
export const villaInput = (instant: number) => dayjs(instant).tz(villaTimeZone).format(inputFormat);

export function villaTime(instant: number) {
  return dayjs(instant).tz(villaTimeZone).format('ddd, D MMM YYYY · HH:mm [Istanbul]');
}

function parseInput(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return undefined;
  const instant = dayjs.tz(value, villaTimeZone).valueOf();
  return Number.isFinite(instant) && villaInput(instant) === value ? instant : undefined;
}

// null means publish now. An empty or incomplete date must never fall back to immediate publishing.
export function usePublishingTime(initial?: number) {
  const [value, setValue] = useState<string | null>(() => initial == null ? null : villaInput(initial));
  const [now, setNow] = useState(() => Date.now());
  const later = value !== null;
  useEffect(() => {
    if (!later) return;
    const timer = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => window.clearInterval(timer);
  }, [later]);

  const instant = later ? parseInput(value) : undefined;
  const valid = !later || (instant != null && instant > now);
  function validate() {
    const current = Date.now();
    setNow(current);
    return !later || (instant != null && instant > current);
  }
  function change(next: string | null) {
    setNow(Date.now());
    setValue(next);
  }
  return { value, later, instant, valid, validate, change, min: villaInput(now + 60_000) };
}

type Timing = ReturnType<typeof usePublishingTime>;

// Let long reviews scroll while keeping both decisions reachable on small screens.
export const publishingDialog = {
  centered: true,
  style: { paddingBottom: 0 },
  styles: {
    content: { display: 'flex', flexDirection: 'column', maxHeight: 'calc(100dvh - 16px)' },
    body: { overflowY: 'auto', minHeight: 0 },
    header: { paddingRight: 28 },
  },
} as const;

export function ScheduleTime({ instant }: { instant: number }) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return <div className={styles.time}>
    <time dateTime={new Date(instant).toISOString()}>{villaTime(instant)}</time>
    {zone !== villaTimeZone && <small>{dayjs(instant).format('ddd, D MMM · HH:mm')} on this device ({zone})</small>}
  </div>;
}

type TimingProps = { timing: Timing; villaid: string; instagram: boolean; facebook: boolean };

function DateField({ timing, villaid, instagram, facebook }: TimingProps) {
  return <div className={styles.field}>
    <label>Publish date and time · Istanbul
      <input type="datetime-local" min={timing.min} value={timing.value ?? ''}
        onChange={e => timing.change(e.target.value)} />
    </label>
    {timing.valid && timing.instant != null ? <ScheduleTime instant={timing.instant} />
      : <p role="alert" className={styles.error}>Choose a future date and time in Istanbul.</p>}
    {(instagram || facebook) && <TimeSuggestions villaid={villaid} instagram={instagram} facebook={facebook}
      min={timing.min} selected={timing.valid ? timing.value ?? '' : ''} change={timing.change} />}
  </div>;
}

export function PublishingTime({ timing, replacement, assisted, ...destinations }: TimingProps & { replacement?: boolean; assisted?: boolean }) {
  return <fieldset className={styles.picker}>
    <legend>{assisted ? 'When to prepare the Story' : 'When to publish'}</legend>
    {!replacement && <div className={styles.choices}>
      <label><input type="radio" name="publishTiming" checked={!timing.later}
        onChange={() => timing.change(null)} /> {assisted ? 'Prepare now' : 'Publish now'}</label>
      <label><input type="radio" name="publishTiming" checked={timing.later}
        onChange={() => timing.change(villaInput(Math.ceil((Date.now() + 3600000) / 900000) * 900000))} />
        Schedule for later</label>
    </div>}
    {timing.later && <DateField timing={timing} {...destinations} />}
  </fieldset>;
}

function Summary({ post }: { post: ScheduledPost }) {
  const thumbnail = post.photos?.[0]?.imageurl ?? post.imageurl ?? post.videothumbnail;
  const Icon = post.type === 'REEL' ? Clapperboard : post.type === 'VIDEO' || post.type === 'STORY' ? Film : Type;
  const format = post.photos?.length ? `${post.photos.length} photos`
    : { REEL: 'Reel', STORY: 'Story', VIDEO: 'Video', PHOTO: 'Photo', TEXT: 'Text' }[post.type];
  return <div className={styles.summary}>
    <div className={styles.thumbnail}>
      {thumbnail ? <Image src={thumbnail} alt="" width={60} height={60} unoptimized /> : <Icon size={20} />}
    </div>
    <div>
      <ScheduleTime instant={post.scheduledat} />
      {post.type === 'STORY' && post.instagramid && <div>
        {post.instagramassisted
          ? 'Instagram reminder only · Add the Link sticker and share in Instagram.'
          : 'Instagram publishes automatically without a Link sticker.'}
        {post.facebookid && ' Facebook publishes automatically.'}
      </div>}
      <CampaignTag id={post.campaignid} />
      {post.stay && <small>Promoted stay · {stayLabel(post.stay)}</small>}
      <div className={styles.channels}>
        {format}
        {post.instagramid && <span><Instagram size={14} /> Instagram · {post.instagramid}</span>}
        {post.facebookid && <span><Facebook size={14} /> Facebook · {post.facebookid}</span>}
      </div>
      <PostCaptions captions={post} instagram={!!post.instagramid} facebook={!!post.facebookid} />
    </div>
  </div>;
}

export type ScheduleEdit = { post: ScheduledPost; action: 'cancel' | 'reschedule'; proposed?: number };

export function ScheduleDialog({ villaid, edit, close }: { villaid: string; edit: ScheduleEdit; close: (message?: string) => void }) {
  const { post, action } = edit;
  const timing = usePublishingTime(edit.proposed ?? post.scheduledat);
  const mutation = useChangeSocialSchedule(villaid);
  const cancel = action === 'cancel';
  const changeAllowed = cancel || (timing.valid && timing.instant !== post.scheduledat);
  function confirm() {
    if (mutation.isPending || !changeAllowed) return;
    const { id, version } = post;
    if (cancel) {
      mutation.mutate({ id, version, action: 'cancel' }, { onSuccess: () => close('Scheduled post cancelled.') });
    } else if (timing.instant != null && timing.validate()) {
      mutation.mutate({ id, version, action: 'reschedule', scheduledat: timing.instant }, {
        onSuccess: updated => close(`Rescheduled for ${villaTime(updated.scheduledat!)}.`),
      });
    }
  }
  return <Modal open {...publishingDialog} title={cancel ? 'Cancel this scheduled post?' : 'Change publishing time'}
    onCancel={() => close()} maskClosable={false} closable={!mutation.isPending} keyboard={!mutation.isPending}
    footer={<div className={styles.actions}>
      <Button variant="outline" disabled={mutation.isPending} onClick={() => close()}>Keep schedule</Button>
      <Button variant={cancel ? 'destructive' : 'primary'} disabled={mutation.isPending || !changeAllowed || mutation.isError}
        onClick={confirm}>{mutation.isPending ? 'Saving…' : cancel ? 'Cancel post' : 'Approve new time'}</Button>
    </div>}>
    <div className={styles.dialog}>
      <Summary post={post} />
      {cancel ? <p>This stops delivery to all selected channels. Any stored video will be removed.</p>
        : <><p>The approved content and accounts will stay the same.</p>
          <fieldset disabled={mutation.isPending}><DateField timing={timing} villaid={villaid}
            instagram={!!post.instagramid} facebook={!!post.facebookid} /></fieldset></>}
      {mutation.isError && <p className={styles.error} role="alert">
        {isAxiosError(mutation.error) && mutation.error.response?.status === 400
          ? mutation.error.response.data?.message : 'Could not confirm this change. Close and refresh the post list.'}
      </p>}
    </div>
  </Modal>;
}

export function ScheduledPosts({ villaid, posts, onDuplicate, onEditPost, busy }: {
  onEditPost: (post: ScheduledPost) => void;
  villaid: string; posts: ScheduledPost[]; onDuplicate: (post: ScheduledPost) => void; busy: boolean;
}) {
  const [edit, setEdit] = useState<ScheduleEdit>();
  const [notice, setNotice] = useState('');
  function open(next: ScheduleEdit) {
    setNotice('');
    setEdit(next);
  }
  return <Card>
    <CardContent>
      <CardTitle><span className={styles.title}><CalendarClock size={18} /> Scheduled posts ({posts.length})</span></CardTitle>
      {notice && <p role="status" className={styles.notice}>{notice}</p>}
      {!posts.length && <p className={styles.empty}>Choose “Schedule for later” when creating a post to see it here.</p>}
      {posts.map(post => <article key={post.id} className={styles.row}>
        <Summary post={post} />
        <div className={styles.actions}>
          <Button size="sm" disabled={busy} onClick={() => onEditPost(post)}>Edit post</Button>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => onDuplicate(post)}>Duplicate</Button>
          <Button variant="outline" size="sm" onClick={() => open({ action: 'reschedule', post })}>Reschedule</Button>
          <button type="button" className={styles.cancel} onClick={() => open({ action: 'cancel', post })}>Cancel post</button>
        </div>
      </article>)}
      {edit && <ScheduleDialog villaid={villaid} edit={edit} close={message => {
        setEdit(undefined);
        if (message) setNotice(message);
      }} />}
    </CardContent>
  </Card>;
}
