'use client';

import { useEffect, useId, useState } from 'react';
import Image from 'next/image';
import { Modal } from 'antd';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { DndContext, MouseSensor, TouchSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { ChevronLeft, ChevronRight, Clapperboard, Copy, Facebook, Film, ImageIcon, Instagram, Plus, RefreshCw, Type } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { useConfirmDelivery, usePostOutcomes, useSocialCalendar } from '@/hooks/api';
import { villaTimeZone } from '@/lib/date-utils';
import type { SavedSocialDraft, ScheduledPost, SocialPlatform, SocialPost, SocialPosts, SocialPostStatus } from '@/types';
import { StoryHandoff } from './StoryHandoff';
import { BookingLink, PostCaptions } from './PostCaptions';
import { captionSummary } from './socialText';
import { CarouselPreview } from './GalleryPhotos';
import { CampaignTag, matchesCampaign, PostCampaign, useCampaigns } from './SocialCampaigns';
import { publishingDialog, ScheduleDialog, ScheduledPosts, villaInput, villaTime } from './PublishingSchedule';
import type { ScheduleEdit } from './PublishingSchedule';
import type { useDraftEditor } from './SocialDrafts';
import styles from './ContentCalendar.module.css';

dayjs.extend(utc);
dayjs.extend(timezone);

type Item = SocialPost | SavedSocialDraft;
type Props = {
  villaid: string;
  history: boolean;
  initialDate?: string;
  target?: { id: string; time: number };
  accounts: SocialPosts;
  refreshPosts: () => void;
  drafts: ReturnType<typeof useDraftEditor>;
  onCreate: (date: string) => void;
  onEdit: (draft: SavedSocialDraft) => void;
  onDuplicate: (item: Item) => void;
  onChangePost: (post: SocialPost, action: 'EDIT' | SocialPlatform) => void;
};

const dateFormat = 'YYYY-MM-DD';
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const labels: Record<SocialPostStatus, string> = {
  SENDING: 'Sending', PROCESSING: 'Processing', PUBLISHED: 'Published', FAILED: 'Failed', UNKNOWN: 'Unconfirmed',
};

function pending(item: Item): item is ScheduledPost {
  return 'approvedat' in item && item.approvedat != null && item.scheduledat != null &&
    item.startedat == null && item.cancelledat == null && item.version != null;
}

function status(item: Item) {
  if ('imageids' in item) return item.postchange ? (item.postchange.platform ? 'Retry draft' : 'Edit draft') : 'Draft';
  if (item.replacedby) return 'Replaced';
  if (item.cancelledat != null) return 'Cancelled';
  if (pending(item)) return item.instagramassisted ? 'Story reminder' : 'Scheduled';
  if (item.instagramresolution === 'READY') {
    if (!item.facebookresolution && item.facebookstatus === 'FAILED') return 'Finish Story · Facebook failed';
    if (!item.facebookresolution && item.facebookstatus === 'UNKNOWN') return 'Finish Story · Facebook unconfirmed';
    return 'Finish Story';
  }
  const results = [item.instagramresolution ? null : item.instagramstatus, item.facebookresolution ? null : item.facebookstatus];
  if (results.includes('UNKNOWN')) return 'Unconfirmed';
  if (results.includes('FAILED')) return results.includes('PUBLISHED') || item.instagramresolution === 'CONFIRMED' || item.facebookresolution === 'CONFIRMED' ? 'Partial' : 'Failed';
  if (results.includes('SENDING') || results.includes('PROCESSING')) return 'Processing';
  if (item.instagramresolution === 'SKIPPED' || item.instagramresolution === 'EXPIRED') {
    if (results.includes('PUBLISHED')) return 'Facebook only';
    return item.instagramresolution === 'SKIPPED' ? 'Dismissed' : 'Expired';
  }
  const resolutions = [item.facebookresolution, item.instagramresolution].filter(Boolean);
  if (resolutions.length) return resolutions.every(value => value === 'CONFIRMED') ? 'Owner verified' : 'Retried';
  return results.includes('PUBLISHED') ? 'Published' : 'Approved';
}

function localTime(item: Item) {
  return 'imageids' in item ? item.publishlocal ?? '' : villaInput(item.scheduledat ?? item.approvedat!);
}

function format(item: Item) {
  const count = 'imageids' in item ? item.imageids.length : item.photos?.length;
  return item.type === 'PHOTO' && count && count > 1 ? count + ' photos' : { PHOTO: 'Photo', REEL: 'Reel', STORY: 'Story', VIDEO: 'Video', TEXT: 'Text' }[item.type];
}

function Channels({ item }: { item: Item }) {
  return <span className={styles.channels}>
    {item.instagramid && <Instagram size={13} aria-label="Instagram" />}
    {item.facebookid && <Facebook size={13} aria-label="Facebook" />}
  </span>;
}

function Thumbnail({ item, cover }: { item: Item; cover?: string }) {
  const Icon = { PHOTO: ImageIcon, REEL: Clapperboard, STORY: Film, VIDEO: Film, TEXT: Type }[item.type];
  const url = 'imageids' in item ? cover : item.photos?.[0]?.imageurl ?? item.imageurl;
  const src = url || item.videothumbnail;
  return <span className={styles.thumbnail}>
    {src ? <Image unoptimized src={src} width={64} height={64} alt="" /> : <Icon size={16} />}
  </span>;
}

type Recovery = {
  busy: boolean;
  retry: (platform: SocialPlatform) => void;
  confirm: (platform: SocialPlatform) => void;
};

function Delivery({ post, recovery }: { post: SocialPost; recovery?: Recovery }) {
  const waiting = [post.instagramstatus, post.facebookstatus].some(s => s === 'PROCESSING' || s === 'SENDING');
  return <div className={styles.results}>
    {(['instagram', 'facebook'] as const).map(channel => {
      const id = post[`${channel}id`];
      const result = post[`${channel}status`];
      const link = channel === 'instagram' ? post.instagramlink : post.facebooklink;
      const reference = post[`${channel}ref`];
      const resolution = post[`${channel}resolution`];
      const platform = channel === 'instagram' ? 'INSTAGRAM' : 'FACEBOOK';
      const name = channel === 'instagram' ? 'Instagram' : 'Facebook';
      return id && <div key={channel}>
        {name} · {id}
        {result && <> · <strong data-state={labels[result]}>{labels[result]}</strong></>}
        {result === 'PUBLISHED' && reference && <small>ID {reference}</small>}
        {link && (result === 'PUBLISHED' || resolution === 'CONFIRMED') && <BookingLink key={link} name={name} link={link} />}
        {resolution ? <small>{resolution === 'CONFIRMED' ? 'Owner verified the post is live.' :
          resolution === 'READY' ? 'Waiting for you to share in Instagram.' :
          resolution === 'SKIPPED' ? 'Reminder dismissed.' : resolution === 'EXPIRED' ? 'Story download expired.' :
          'Retried · See the new attempt in History.'}</small>
          : (result === 'UNKNOWN' || result === 'FAILED') && <>
            <small>{waiting ? 'Wait for both channels to finish.' : result === 'UNKNOWN' ?
              'Check the destination before retrying. The post may already be live.' : 'Check permissions and media before retrying.'}</small>
            {recovery && !waiting && post.version != null && <div className={styles.recovery}>
              {result === 'UNKNOWN' && <Button size="sm" variant="outline" disabled={recovery.busy}
                onClick={() => recovery.confirm(platform)}>I found the post</Button>}
              <Button size="sm" disabled={recovery.busy} onClick={() => recovery.retry(platform)}>Review retry · {name}</Button>
            </div>}
          </>}
      </div>;
    })}
    {post.postchange && <small>{post.postchange.platform ? 'Retry' : 'Replacement'} for {villaTime(post.postchange.originaltime)}</small>}
    {post.scheduleerror && <p className={styles.error}>{post.scheduleerror}</p>}
  </div>;
}

type EntryProps = { item: Item; cover?: string; onOpen: (item: Item) => void; busy: boolean };

function Entry({ item, cover, onOpen, busy }: EntryProps) {
  const movable = pending(item) && !busy;
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: item.id, disabled: !movable, data: { item },
  });
  const state = status(item);
  return <button type="button" ref={setNodeRef} disabled={busy}
    {...(movable ? attributes : {})} {...listeners} className={styles.entry} data-state={state}
    data-movable={movable} data-dragging={isDragging} style={{ transform: CSS.Translate.toString(transform) }}
    onClick={() => onOpen(item)} title={captionSummary(item) || format(item)}>
    <span className={styles.when}>{localTime(item).slice(11)} <Channels item={item} /></span>
    <span className={styles.content}><Thumbnail item={item} cover={cover} />
      <span dir="auto">{captionSummary(item).trim() || ('imageids' in item && item.plannote?.split('\n')[0]) || format(item)}</span></span>
    <span className={styles.state}>{state}</span>
    <CampaignTag id={item.campaignid} />
  </button>;
}

function Day({ date, today, outside, busy, create, selected, children }: {
  selected?: boolean; date: string; today: string; outside: boolean; busy: boolean; create: (date: string) => void; children: React.ReactNode;
}) {
  const past = date < today;
  const { setNodeRef, isOver } = useDroppable({ id: date, disabled: past || busy });
  const label = dayjs.utc(date).format('dddd, D MMMM YYYY');
  return <section aria-label={label} ref={setNodeRef} className={styles.day} data-outside={outside}
    data-selected={selected} data-today={date === today} data-over={isOver}>
    <button type="button" className={styles.date} disabled={busy || past} onClick={() => create(date)}
      aria-pressed={selected} aria-label={past ? label : (selected == null ? 'Create post for ' : 'Plan post for ') + label}>
      <time dateTime={date}>{Number(date.slice(-2))}<span> {dayjs.utc(date).format('ddd, MMM')}</span></time>
      {!past && <Plus size={13} />}
    </button>
    {children}
  </section>;
}

function PublishedOutcomes({ post, villaid }: { post: SocialPost; villaid: string }) {
  const outcomes = usePostOutcomes(villaid);
  const channels = (['INSTAGRAM', 'FACEBOOK'] as const).filter(platform =>
    (platform === 'INSTAGRAM' ? post.instagramstatus : post.facebookstatus) === 'PUBLISHED');
  return <section className={styles.outcomes} aria-label="Lifetime post outcomes">
    <strong>Lifetime post outcomes</strong>
    {outcomes.isError && <p role="alert">Could not refresh outcomes. <button type="button" onClick={() => void outcomes.refetch()}>Retry</button></p>}
    {outcomes.isPending && <small role="status">Loading outcomes…</small>}
    {outcomes.data && <table><thead><tr><th scope="col">Channel</th><th scope="col">Inquiries</th><th scope="col">Quoted</th><th scope="col">Bookings</th></tr></thead>
      <tbody>{channels.map(platform => {
        const row = outcomes.data.posts.get(platform + '/' + post.id);
        return <tr key={platform}><th scope="row">{platform === 'INSTAGRAM' ? 'Instagram' : 'Facebook'}</th>
          <td>{row?.inquiries ?? 0}</td><td>{row?.quoted ?? 0}</td><td>{row?.bookings ?? 0}</td></tr>;
      })}</tbody></table>}
  </section>;
}

export function ContentCalendar({ villaid, history, initialDate, target, accounts, refreshPosts, drafts, onCreate, onEdit, onDuplicate, onChangePost }: Props) {
  const { list: campaigns, filter, assign } = useCampaigns();
  const confirmation = useConfirmDelivery(villaid);
  const [modal, context] = Modal.useModal();
  const [now, setNow] = useState(() => Date.now());
  const today = villaInput(now).slice(0, 10);
  const [anchor, setAnchor] = useState(() => {
    if (target) return villaInput(target.time).slice(0, 10);
    if (initialDate) return initialDate;
    const campaign = campaigns.data?.find(item => item.id === filter);
    if (campaign?.startdate && campaign.startdate > today) return campaign.startdate;
    if (campaign?.enddate && campaign.enddate < today) return campaign.enddate;
    return today;
  });
  const [weekly, setWeekly] = useState(true);
  const [slot, setSlot] = useState('');
  const [customTime, setCustomTime] = useState(false);
  const [selection, setSelected] = useState(target?.id);
  const [edit, setEdit] = useState<ScheduleEdit>();
  const [notice, setNotice] = useState('');
  const contextId = useId();
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 6 } }));
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Calendar arithmetic uses date-only values. Only the API boundaries and proposed times are instants.
  const week = !history && weekly;
  const current = dayjs.utc(anchor);
  const first = week ? current : current.startOf('month');
  const start = history ? first : first.subtract((first.day() + 6) % 7, 'day');
  const length = history ? first.daysInMonth() : week ? 7 : Math.ceil((first.diff(start, 'day') + first.daysInMonth()) / 7) * 7;
  const end = start.add(length, 'day');
  const from = dayjs.tz(start.format(dateFormat), villaTimeZone).valueOf();
  const until = dayjs.tz(end.format(dateFormat), villaTimeZone).valueOf();
  const last = end.subtract(1, 'day');
  const startLabel = start.format(start.isSame(last, 'month') ? 'D' : start.isSame(last, 'year') ? 'D MMM' : 'D MMM YYYY');
  const title = week ? startLabel + ' – ' + last.format('D MMM YYYY') : first.format('MMMM YYYY');
  const slotDate = slot.slice(0, 10);
  const planning = week && slotDate >= start.format(dateFormat) && slotDate < end.format(dateFormat);
  const future = slot.length === 16 && slot > villaInput(now);
  const calendar = useSocialCalendar(villaid, from, until);
  const fallback = [...accounts.posts, ...(accounts.scheduled ?? [])].filter(post => {
    const time = post.scheduledat ?? post.approvedat!;
    return time >= from && time < until;
  });
  const posts = (calendar.data ?? fallback).filter(item => matchesCampaign(item, filter));
  const selectedPost = selection ? posts.find(post => post.id === selection) : undefined;
  const pastPosts = posts.filter(post => !pending(post)).sort((a, b) =>
    (b.scheduledat ?? b.approvedat!) - (a.scheduledat ?? a.approvedat!));
  const saved = (drafts.list.data ?? []).filter(item => matchesCampaign(item, filter));
  const undated = saved.filter(item => !item.publishlocal);
  const gallery = new Map(drafts.galleries?.flatMap(group => group.images).map(photo => [photo.id, photo]));
  const byDay = new Map<string, Item[]>();
  for (const item of [...posts, ...saved.filter(draft => draft.publishlocal)]) {
    const date = localTime(item).slice(0, 10);
    if (!byDay.has(date)) byDay.set(date, []);
    byDay.get(date)!.push(item);
  }
  function move(delta: number) {
    setSelected(undefined);
    setAnchor(current.add(delta, week ? 'week' : 'month').format(dateFormat));
  }
  function create(date: string) {
    const next = villaInput(Math.ceil((Date.now() + 3600000) / 900000) * 900000);
    const value = date === today ? (next.startsWith(date) ? next : date + 'T23:59') : date + 'T10:00';
    if (week) setSlot(customTime ? date + slot.slice(10) : value);
    else onCreate(value);
  }
  function drop({ active, over }: DragEndEvent) {
    const item = active.data.current?.item as Item | undefined;
    if (!over || !item || !pending(item) || drafts.busy) return;
    const date = String(over.id);
    const source = localTime(item);
    if (date < today || date === source.slice(0, 10)) return;
    const proposed = dayjs.tz(date + source.slice(10), villaTimeZone).valueOf();
    setNotice('');
    setEdit({ post: item, action: 'reschedule', proposed });
  }
  function open(item: Item) {
    drafts.clearError();
    assign.reset();
    confirmation.reset();
    if ('imageids' in item) onEdit(item);
    else setSelected(item.id);
  }
  function confirmDelivery(post: SocialPost, platform: SocialPlatform) {
    const version = post.version;
    if (version == null) return;
    const destination = platform === 'FACEBOOK' ? 'Facebook Page ' + post.facebookid : 'Instagram ' + post.instagramid;
    modal.confirm({
      zIndex: 1200, title: 'Confirm the post is live?',
      content: 'You found this post on ' + destination + '. This clears the alert and closes the retry option. Nothing will be sent.',
      okText: 'Confirm delivery', cancelText: 'Go back',
      onOk: () => confirmation.mutate({ id: post.id, version, platform }, {
        onSuccess: () => { setSelected(undefined); setNotice('Delivery verified by you. Nothing was sent.'); },
      }),
    });
  }
  function entry(item: Item) {
    const photo = 'imageids' in item && item.type === 'PHOTO' ? gallery.get(item.imageids[0]) : undefined;
    return <Entry key={item.id} item={item} cover={photo?.previewfile?.url || photo?.resizedlargefile?.url}
      busy={drafts.busy} onOpen={open} />;
  }
  return <>
    {context}
    <Card>
      <CardContent className={styles.panel}>
        <div className={styles.toolbar}>
          <div>
            <CardTitle>{history ? 'Post history' : week ? 'Week planner' : 'Content calendar'}</CardTitle>
            <small>Istanbul time · {history ? 'Scheduled posts are filed by planned date' : 'Select a date to compose. Drag a scheduled post to change its date.'}</small>
          </div>
          <div className={styles.actions}>
            {!history && <div className={styles.switch}>
              <button type="button" aria-pressed={!week} onClick={() => setWeekly(false)}>Month</button>
              <button type="button" aria-pressed={week} onClick={() => setWeekly(true)}>Week planner</button>
            </div>}
            <Button size="sm" variant="outline" disabled={calendar.isFetching || drafts.busy}
              onClick={() => { drafts.clearError(); refreshPosts(); void calendar.refetch(); void drafts.list.refetch(); }}>
              <RefreshCw size={14} /> Refresh
            </Button>
          </div>
        </div>
        <div className={styles.navigation}>
          <Button size="sm" variant="outline" aria-label={week ? 'Previous week' : 'Previous month'}
            disabled={from <= 0} onClick={() => move(-1)}><ChevronLeft size={16} /></Button>
          <strong aria-live="polite">{title}</strong>
          <Button size="sm" variant="outline" aria-label={week ? 'Next week' : 'Next month'} onClick={() => move(1)}><ChevronRight size={16} /></Button>
          <Button size="sm" variant="outline" onClick={() => setAnchor(today)}>Today</Button>
        </div>
        {selection && !selectedPost && calendar.isSuccess &&
          <small role="status">This post is no longer in the selected period. Check whether it was rescheduled.</small>}
        {calendar.isLoading && <small role="status">Loading posts…</small>}
        {calendar.isError && <p role="alert" className={styles.error}>
          {calendar.data ? 'Could not refresh this period. Showing the last loaded posts.' : 'Could not load the full period. Only recent posts and known schedules are available.'}
        </p>}
        {drafts.error && <p role="alert" className={styles.error}>{drafts.error}</p>}
        {drafts.busy && <p role="status">Preparing draft…</p>}
        {notice && <p role="status">{notice}</p>}
        {history ? <>
          {!pastPosts.length && calendar.isSuccess && <p>No delivery history for this month.</p>}
          {pastPosts.map(post => <article className={styles.historyRow} key={post.id}>
            <Thumbnail item={post} />
            <div>
              <strong>{format(post)} · {status(post)}</strong>
              <CampaignTag id={post.campaignid} />
              <small>{villaTime(post.scheduledat ?? post.approvedat!)}</small>
              <PostCaptions captions={post} instagram={!!post.instagramid} facebook={!!post.facebookid} />
              {post.cancelledat != null && <small>{post.replacedby ? 'Replaced' : 'Cancelled'} {villaTime(post.cancelledat)}</small>}
              {post.startedat != null && <small>Started {villaTime(post.startedat)}</small>}
            </div>
            <Delivery post={post} />
            <div className={styles.actions}>
              <Button size="sm" variant="outline" disabled={drafts.busy} onClick={() => open(post)}>
                {post.instagramresolution === 'READY' ? 'Finish Story' : ['Unconfirmed', 'Partial', 'Failed'].includes(status(post)) ? 'Review delivery' : 'View'}
              </Button>
              <Button size="sm" variant="outline" disabled={drafts.busy || post.version == null} onClick={() => onDuplicate(post)}>
                <Copy size={14} /> Duplicate
              </Button>
            </div>
          </article>)}
        </> : <DndContext id={contextId} sensors={sensors} collisionDetection={pointerWithin} onDragEnd={drop}>
          {planning && <div className={styles.slot}>
            <strong>{dayjs.utc(slotDate).format('dddd, D MMMM')}</strong>
            <label>Istanbul time <input type="time" value={slot.slice(11)}
              onChange={event => {
                setCustomTime(true);
                setSlot(slotDate + 'T' + event.target.value);
              }} /></label>
            {!future && <small role="alert">Choose a future time.</small>}
            <Button size="sm" disabled={drafts.busy || !future} onClick={() => {
              if (slot > villaInput(Date.now())) onCreate(slot);
              else setNow(Date.now());
            }}><Plus size={15} /> Create post</Button>
          </div>}
          <div className={styles.layout} data-week={week}>
            <div className={styles.grid}>
              {weekdays.map(name => <div key={name} className={styles.weekday}>{name}</div>)}
              {Array.from({ length }, (_, index) => {
                const day = start.add(index, 'day');
                const date = day.format(dateFormat);
                return <Day key={date} date={date} today={today} outside={!week && day.month() !== current.month()}
                  selected={week ? slotDate === date : undefined} create={create} busy={drafts.busy}>
                  {byDay.get(date)?.sort((a, b) => localTime(a).localeCompare(localTime(b))).map(entry)}
                </Day>;
              })}
            </div>
            <aside className={styles.sidebar}>
              <strong>Undated drafts ({undated.length})</strong>
              <small>Open a draft to choose a date. Approval is still required.</small>
              {drafts.list.isError ? <p role="alert" className={styles.error}>Could not load drafts. Try refreshing.</p>
                : drafts.list.isLoading ? <small>Loading drafts…</small>
                : !undated.length && <small>No undated drafts.</small>}
              {undated.map(entry)}
            </aside>
          </div>
        </DndContext>}
      </CardContent>
    </Card>
    {!history && <ScheduledPosts villaid={villaid} posts={(accounts.scheduled ?? []).filter(item => matchesCampaign(item, filter))}
      busy={drafts.busy} onDuplicate={onDuplicate} onEditPost={post => onChangePost(post, 'EDIT')} />}
    {selectedPost && <Modal open {...publishingDialog} title={format(selectedPost) + ' · ' + status(selectedPost)}
      onCancel={() => setSelected(undefined)} closable={!drafts.busy && !assign.isPending && !confirmation.isPending}
      keyboard={!drafts.busy && !assign.isPending && !confirmation.isPending} maskClosable={!drafts.busy && !assign.isPending && !confirmation.isPending}
      footer={<div className={styles.actions}>
        {pending(selectedPost) && <>
          <Button disabled={drafts.busy || assign.isPending} onClick={() => onChangePost(selectedPost, 'EDIT')}>Edit post</Button>
          <Button variant="outline" disabled={drafts.busy || assign.isPending} onClick={() => {
            setEdit({ post: selectedPost, action: 'cancel' }); setSelected(undefined);
          }}>Cancel post</Button>
          <Button variant="outline" disabled={drafts.busy || assign.isPending} onClick={() => {
            setEdit({ post: selectedPost, action: 'reschedule' }); setSelected(undefined);
          }}>Reschedule</Button>
        </>}
        <Button variant="outline" disabled={drafts.busy || assign.isPending || confirmation.isPending || selectedPost.version == null} onClick={() => onDuplicate(selectedPost)}>
          <Copy size={15} /> {drafts.busy ? 'Copying…' : 'Duplicate as draft'}
        </Button>
      </div>}>
      <div className={styles.detail}>
        <strong>{villaTime(selectedPost.scheduledat ?? selectedPost.approvedat!)}</strong>
        {selectedPost.instagramresolution === 'READY' && <StoryHandoff key={selectedPost.id} villaid={villaid} post={selectedPost} />}
        {pending(selectedPost) && selectedPost.instagramassisted && <small>Instagram reminder only. Finish the Story in Instagram.
          {selectedPost.facebookid && ' Facebook publishes automatically.'}</small>}
        <Delivery post={selectedPost} recovery={{
          busy: drafts.busy || assign.isPending || confirmation.isPending,
          retry: platform => onChangePost(selectedPost, platform),
          confirm: platform => confirmDelivery(selectedPost, platform),
        }} />
        {confirmation.isError && <p role="alert" className={styles.error}>Could not confirm delivery. Close and refresh History before trying again.</p>}
        {(selectedPost.instagramstatus === 'PUBLISHED' || selectedPost.facebookstatus === 'PUBLISHED') &&
          <PublishedOutcomes villaid={villaid} post={selectedPost} />}
        <PostCampaign post={selectedPost} close={() => { setSelected(undefined); setNotice('Campaign updated.'); }} />
        {selectedPost.photos?.length ? <CarouselPreview urls={selectedPost.photos.map(photo => photo.imageurl)} />
          : (selectedPost.imageurl || selectedPost.videothumbnail) && <Image unoptimized alt="Post preview"
            src={selectedPost.imageurl || selectedPost.videothumbnail!} width={480} height={320} />}
        <PostCaptions captions={selectedPost} instagram={!!selectedPost.instagramid} facebook={!!selectedPost.facebookid} />
        <small>{pending(selectedPost) ? 'Duplicating leaves the original schedule in place.' :
          selectedPost.instagramresolution === 'READY' ? 'Duplicating copies the private video and keeps this reminder.' :
          selectedPost.type === 'REEL' || selectedPost.type === 'STORY' || selectedPost.type === 'VIDEO'
            ? 'The original video is no longer stored. Attach a video to the copy before reviewing.'
            : 'A copy starts as a new draft without a publishing date.'}</small>
        {drafts.error && <p role="alert" className={styles.error}>{drafts.error}</p>}
      </div>
    </Modal>}
    {edit && <ScheduleDialog villaid={villaid} edit={edit} close={message => { setEdit(undefined); setNotice(message ?? ''); }} />}
  </>;
}
