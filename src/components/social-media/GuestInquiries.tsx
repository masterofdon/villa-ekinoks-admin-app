'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Modal } from 'antd';
import { ChevronRight, Globe2, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useInquiryFollowup, useInquiryReservations, useSaveInquiry } from '@/hooks/api';
import type { GuestInquiry, InquiryReservation, InquiryStage, SocialStay } from '@/types';
import { InquirySourcePicker } from './InquirySourcePicker';
import { inboxError, type InboxRow } from './inboxHelpers';
import { villaTime } from './PublishingSchedule';
import styles from './SocialInbox.module.css';

export const stages: Record<InquiryStage, string> = {
  NEW: 'New', CONTACTED: 'Contacted', QUOTED: 'Quoted', BOOKED: 'Booked', LOST: 'Lost',
};
const stageKeys = Object.keys(stages) as InquiryStage[];

export function inquiryDate(date?: string | null) {
  return date ? date.slice(0, 4) + '-' + date.slice(4, 6) + '-' + date.slice(6) : '';
}

function origin(item: GuestInquiry) {
  const name = item.platform === 'INSTAGRAM' ? 'Instagram' : 'Facebook';
  return name + (item.postid ? item.postid.startsWith('direct-') ? ' · Direct post comment' : ' · Panel post comment' : ' · Private message');
}

type ReservationLink = { id?: string | null; bookingcode: string; guest?: string; startdate?: string; enddate?: string };

function ReservationPicker({ villaid, value, onChange }: {
  villaid: string; value?: ReservationLink; onChange: (value?: InquiryReservation) => void;
}) {
  const [query, setQuery] = useState('');
  const [term, setTerm] = useState('');
  const search = useInquiryReservations(villaid, term);
  const input = query.trim();
  const matches = term && term === input;
  function choose(reservation?: InquiryReservation) {
    onChange(reservation);
    setQuery('');
    setTerm('');
  }
  return <div className={styles.reservation}>
    {value ? <>
      <div><strong>Selected reservation · {value.bookingcode}</strong>
        {value.startdate && <small>{value.guest || 'Guest name unavailable'} · {inquiryDate(value.startdate)} → {inquiryDate(value.enddate)}</small>}
      </div>
      <div className={styles.actions}>
        {value.id && <Link href={'/bookings/' + encodeURIComponent(value.id)} target="_blank" rel="noopener noreferrer">View reservation</Link>}
        <Button type="button" size="sm" variant="outline" onClick={() => choose()}>Remove selection</Button>
      </div>
    </> : <>
      <label>Find a reservation (optional)
        <input type="search" maxLength={100} value={query} placeholder="Guest name or booking code"
          onChange={event => setQuery(event.target.value)} onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); if (input.length >= 2) setTerm(input); }
          }} />
      </label>
      <Button type="button" size="sm" variant="outline" disabled={input.length < 2}
        onClick={() => setTerm(input)}>Search reservations</Button>
      {matches && (search.isError ? <small role="alert">Could not load reservations. <button type="button" onClick={() => void search.refetch()}>Retry</button></small>
        : search.isPending ? <small role="status">Searching reservations…</small>
        : !search.data?.length ? <small role="status">No confirmed or completed reservation matches this search.</small>
        : <><div className={styles.reservationResults} aria-label="Matching reservations">
          {search.data.map(row => <button type="button" key={row.id} onClick={() => choose(row)}>
            <strong>{row.guest || 'Guest name unavailable'} · {row.bookingcode}</strong>
            <small>{inquiryDate(row.startdate)} → {inquiryDate(row.enddate)}</small>
          </button>)}
        </div>{search.data.length === 20 && <small>Showing 20 matches. Refine the name or booking code to narrow the results.</small>}</>)}
    </>}
  </div>;
}

type EditorProps = {
  villaid: string;
  item?: GuestInquiry;
  row?: InboxRow;
  stay?: SocialStay;
  onSaved?: () => void;
};

export function InquiryEditor({ villaid, item, row, stay, onSaved }: EditorProps) {
  const save = useSaveInquiry(villaid);
  // Keep the version the owner started editing, even if a background refresh changes the list.
  const [original, setOriginal] = useState(item);
  const [guest, setGuest] = useState(item?.guest ?? row?.thread.lines.find(line => !line.own)?.author.slice(0, 120) ?? '');
  const [stage, setStage] = useState<InquiryStage>(item?.stage ?? 'NEW');
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [start, setStart] = useState(inquiryDate(item?.startdate));
  const [end, setEnd] = useState(inquiryDate(item?.enddate));
  const [sourceId, setSourceId] = useState(item?.manualpostid ?? null);
  const [reservation, setReservation] = useState<ReservationLink | undefined>(
    item?.bookingcode ? { id: item.bookingid, bookingcode: item.bookingcode } : undefined);
  const [saved, setSaved] = useState(false);
  const stale = item != null && item.version !== original?.version && !save.isPending;
  const invalid = !!start !== !!end || (!!start && end <= start);
  const platform = original?.platform ?? row?.source.platform;
  const commentPost = original?.postid ?? row?.source.postid ?? null;
  const threadkey = original?.threadkey ?? row?.thread.threadkey;
  if (!platform || !threadkey) return <small>Tracking requires a conversation ID from Meta.</small>;

  return <fieldset className={styles.editor} disabled={save.isPending} onChange={() => setSaved(false)}>
    <div className={styles.fields}>
      <label>Guest name<input dir="auto" maxLength={120} value={guest} onChange={event => setGuest(event.target.value)} /></label>
      <label>Inquiry stage<select value={stage} onChange={event => setStage(event.target.value as InquiryStage)}>
        {stageKeys.map(key => <option key={key} value={key}>{stages[key]}</option>)}
      </select></label>
      <label>Requested check-in<input type="date" value={start} onChange={event => setStart(event.target.value)} /></label>
      <label>Requested check-out<input type="date" min={start || undefined} value={end} onChange={event => setEnd(event.target.value)} /></label>
    </div>
    <InquirySourcePicker villaid={villaid} platform={platform} commentPost={commentPost} value={sourceId}
      onChange={id => { setSourceId(id); setSaved(false); }} />
    {invalid && <small role="alert">Choose both dates with check-out after check-in, or clear both.</small>}
    {stay && <Button type="button" size="sm" variant="outline" onClick={() => {
      setStart(inquiryDate(stay.startdate));
      setEnd(inquiryDate(stay.enddate));
      setSaved(false);
    }}>Use dates from checked stay</Button>}
    {stage === 'BOOKED' ? <ReservationPicker villaid={villaid} value={reservation} onChange={choice => {
      setReservation(choice); setSaved(false);
    }} /> : original?.bookingcode && <small>Saving this stage removes the link to {original.bookingcode}. The reservation stays unchanged.</small>}
    <label>Private notes<textarea rows={3} maxLength={2000} dir="auto" value={notes} placeholder="Guest preferences or next steps"
      onChange={event => setNotes(event.target.value)} /></label>
    <small>Visible only to the villa owner. Saving won’t send a message or reserve dates.</small>
    {stale && <div role="alert" className={styles.warning}>This inquiry changed. Reopen it to get the latest details.</div>}
    {!stale && save.isError && <div role="alert" className={styles.warning}>
      {inboxError(save.error, 'Could not save this inquiry. Refresh and check the list before trying again.')}
    </div>}
    <div className={styles.bar}>
      <Button type="button" size="sm" disabled={save.isPending || stale || !guest.trim() || invalid} onClick={() => {
        setSaved(false);
        save.mutate({
          threadkey, platform, postid: original?.postid ?? row?.source.postid, version: original?.version,
          after: original ? undefined : row?.source.after, revision: original ? undefined : row?.thread.revision,
          sourcechange: !commentPost && sourceId !== (original?.manualpostid ?? null) ? { postid: sourceId } : undefined,
          guest: guest.trim(), stage, notes: notes.trim(), bookingcode: stage === 'BOOKED' ? reservation?.bookingcode : null,
          bookingid: stage === 'BOOKED' ? reservation?.id : null,
          startdate: start.replace(/-/g, '') || null, enddate: end.replace(/-/g, '') || null,
        }, { onSuccess: record => {
          setOriginal(record);
          setSourceId(record.manualpostid ?? null);
          setReservation(record.bookingcode ? { ...reservation, bookingcode: record.bookingcode, id: record.bookingid } : undefined);
          setSaved(true);
          onSaved?.();
        } });
      }}>{save.isPending ? 'Saving…' : original ? 'Save changes' : 'Save inquiry'}</Button>
      {saved && <small role="status">Inquiry saved</small>}
    </div>
  </fieldset>;
}

type ListProps = {
  initialInquiry?: string;
  villaid: string;
  items: GuestInquiry[];
  rows: InboxRow[];
  open: (row: InboxRow) => void;
};

export function GuestInquiries({ villaid, items, rows, open, initialInquiry }: ListProps) {
  const followup = useInquiryFollowup(villaid);
  const [focused, setFocused] = useState(initialInquiry);
  const [dueOnly, setDueOnly] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const [stage, setStage] = useState<InquiryStage | ''>('');
  const [channel, setChannel] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<GuestInquiry>();
  const [notice, setNotice] = useState('');
  const matching = items.filter(item => (!channel || item.platform === channel) &&
    [item.guest, item.notes, item.bookingcode].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const due = (item: GuestInquiry) => item.followupat != null && item.followupat <= now;
  const scoped = matching.filter(item => (!stage || stage === item.stage) && (!focused || item.threadkey === focused));
  const dueCount = scoped.filter(due).length;
  const visible = dueOnly ? scoped.filter(due).sort((a, b) => a.followupat! - b.followupat!) : scoped;
  const linked = editing && rows.find(row => row.thread.threadkey === editing.threadkey);
  return <>
    {focused && <div className={styles.bar}><strong>Selected inquiry</strong>
      <Button type="button" size="sm" variant="outline" onClick={() => setFocused(undefined)}>Show all inquiries</Button>
    </div>}
    <div className={styles.filters}>
      <select aria-label="Inquiry channel" value={channel} onChange={event => setChannel(event.target.value)}>
        <option value="">All channels</option><option value="INSTAGRAM">Instagram</option><option value="FACEBOOK">Facebook</option>
      </select>
      <input type="search" aria-label="Search inquiries" placeholder="Search guest, notes or booking code"
        value={search} onChange={event => setSearch(event.target.value)} />
      <label><input type="checkbox" checked={dueOnly} onChange={event => setDueOnly(event.target.checked)} />
        Follow-ups due ({dueCount})</label>
    </div>
    <div className={styles.stages} role="group" aria-label="Filter by inquiry stage">
      <button type="button" aria-pressed={!stage} onClick={() => setStage('')}>All <b>{matching.length}</b></button>
      {stageKeys.map(key => <button key={key} type="button" aria-pressed={stage === key} onClick={() => setStage(key)}>
        {stages[key]} <b>{matching.filter(item => item.stage === key).length}</b>
      </button>)}
    </div>
    {notice && <small role="status">{notice}</small>}
    {followup.isError && <p role="alert" className={styles.warning}>
      {inboxError(followup.error, 'Could not change the follow-up. Refresh and try again.')}
    </p>}
    {!visible.length && <div className={styles.empty}>{items.length ? 'No inquiries match these filters.' :
      'Open a conversation and choose Track guest inquiry to save your first inquiry.'}</div>}
    <div className={styles.list}>{visible.map(item => {
      const Icon = item.postid ? Globe2 : LockKeyhole;
      const timing = due(item) ? 'Due' : 'Scheduled';
      return <div key={item.threadkey}><button type="button" className={styles.row} onClick={() => { setEditing(item); setNotice(''); }}>
        <span className={styles.icon}><Icon size={18} /></span>
        <span className={styles.preview}>
          <small>{origin(item)}{item.manualpostid && ' · Source linked by owner'}</small>
          <b dir="auto">{item.guest}</b>
          <span>{item.startdate ? inquiryDate(item.startdate) + ' → ' + inquiryDate(item.enddate) : 'Dates undecided'}
            {item.bookingcode && ' · ' + item.bookingcode}</span>
        </span>
        <span className={styles.meta}><small>Updated {villaTime(item.updatedat)}</small>
          <span data-open={item.stage === 'BOOKED'}>{stages[item.stage]}</span>
        </span>
      </button>
      {item.followupat != null && <div className={styles.followup} data-due={due(item)}>
        <span><b>{item.stage === 'QUOTED' ? 'Quote follow-up' : 'Reply follow-up'}</b>
          <small>{timing} {villaTime(item.followupat)}</small></span>
        {due(item) && <Button type="button" variant="outline" size="sm" disabled={followup.isPending}
          onClick={() => followup.mutate({ item, action: 'SNOOZE' }, { onSuccess: () => setNotice('Follow-up snoozed for 24 hours.') })}>
          Snooze 24 hours
        </Button>}
        <Button type="button" variant="outline" size="sm" disabled={followup.isPending}
          onClick={() => followup.mutate({ item, action: 'COMPLETE' }, { onSuccess: () => setNotice('Follow-up completed.') })}>
          Mark done
        </Button>
      </div>}</div>;
    })}</div>
    {editing && <Modal open title="Guest inquiry" footer={null} width={570} maskClosable={false} onCancel={() => setEditing(undefined)}>
      <div className={styles.conversation}>
        <div className={styles.bar}>
          <strong>{origin(editing)}</strong>
          {linked && <Button type="button" size="sm" variant="outline" onClick={() => {
            setEditing(undefined); open(linked);
          }}>Open conversation <ChevronRight size={14} /></Button>}
        </div>
        {!linked && <small>The original conversation isn’t in the loaded inbox. You can still update the inquiry.</small>}
        <InquiryEditor villaid={villaid} item={editing} onSaved={() => { setEditing(undefined); setNotice('Inquiry updated.'); }} />
      </div>
    </Modal>}
  </>;
}
