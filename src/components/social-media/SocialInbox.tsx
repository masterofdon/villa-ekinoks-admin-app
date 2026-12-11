'use client';

import { useState } from 'react';
import { Globe2, LockKeyhole, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { useInboxRecords, useSocialInbox } from '@/hooks/api';
import type { InboxPost, InboxSource, InboxThread, SocialPlatform, SocialPosts } from '@/types';
import { inboxError, inboxStatus, states, type InboxRow } from './inboxHelpers';
import { GuestInquiries, stages } from './GuestInquiries';
import { InboxConversation } from './InboxConversation';
import { villaTime } from './PublishingSchedule';
import { captionFor } from './socialText';
import styles from './SocialInbox.module.css';

const platforms = ['INSTAGRAM', 'FACEBOOK'] as const;
const channel = { INSTAGRAM: 'Instagram', FACEBOOK: 'Facebook' };

function last(thread: InboxThread) {
  return thread.lines[thread.lines.length - 1];
}

export function SocialInbox({ villaid, accounts, initialInquiry }: { villaid: string; accounts: SocialPosts; initialInquiry?: string }) {
  const { posts, inquiries } = useInboxRecords(villaid);
  const [tracking, setTracking] = useState(!!initialInquiry);
  const [origin, setOrigin] = useState('');
  const [platform, setPlatform] = useState<SocialPlatform | ''>('');
  const [kind, setKind] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(2);
  const [more, setMore] = useState<InboxSource[]>([]);
  const [active, setActive] = useState<InboxRow>();
  const [notice, setNotice] = useState('');
  // Keep the recent panel feed available if the synchronized source list fails to load.
  const publications: InboxPost[] = posts.data ?? (posts.isError ? accounts.posts.flatMap(post =>
    platforms.flatMap(p => {
      const publishedat = post.startedat ?? post.approvedat;
      const connectedPost = p === 'INSTAGRAM'
        ? post.instagramstatus === 'PUBLISHED' && post.instagramid === accounts.instagramid && post.instagramref
        : post.facebookstatus === 'PUBLISHED' && post.facebookid === accounts.facebookid && post.facebookref;
      return publishedat && !post.cancelledat && post.type !== 'STORY' && connectedPost
        ? [{ platform: p, postid: post.id, type: post.type, publishedat, direct: false }] : [];
    })) : []);
  const sources: InboxSource[] = [];
  let older = false;
  const connected = platforms.filter(p => p === 'INSTAGRAM' ? accounts.instagramid : accounts.facebookid);
  for (const p of connected) {
    if (platform && platform !== p) continue;
    if (kind !== 'comments') sources.push({ platform: p });
    if (kind === 'messages') continue;
    const eligible = publications.filter(post => post.platform === p &&
      (!origin || post.direct === (origin === 'direct')));
    if (eligible.length > limit) older = true;
    for (const post of eligible.slice(0, limit)) sources.push({ platform: p, postid: post.postid });
  }
  for (const page of more) {
    if (sources.some(s => s.platform === page.platform && s.postid === page.postid)) sources.push(page);
  }
  const queries = useSocialInbox(villaid, sources);
  const loading = posts.isFetching || queries.some(query => query.isFetching);
  const records = new Map((inquiries.data ?? []).map(item => [item.threadkey, item]));

  function context(source: InboxSource) {
    const name = channel[source.platform];
    if (!source.postid) return name + ' · Private message';
    const publication = publications.find(post => post.platform === source.platform && post.postid === source.postid);
    const post = accounts.posts.find(p => p.id === source.postid);
    const caption = post && captionFor(post, source.platform);
    return name + ' · Public comment · ' + (publication?.direct ? 'Direct post' : 'Admin panel') +
      (publication ? ' · ' + villaTime(publication.publishedat) : '') +
      (caption ? ' · ' + caption.slice(0, 110) : ' · ' + (publication?.type ?? 'Post'));
  }

  const errors = new Set<string>();
  const rows = new Map<string, InboxRow>();
  const next: InboxSource[] = [];
  queries.forEach((query, i) => {
    const source = sources[i];
    if (query.isError) {
      errors.add(channel[source.platform] + (source.postid ? ' comments' : ' messages') + ' · ' +
        inboxError(query.error, 'Could not load this source. Refresh to try again.'));
      return;
    }
    for (const thread of query.data?.threads ?? []) {
      const key = thread.threadkey ?? thread.revision;
      const previous = rows.get(key);
      if (!previous || last(thread).sentat > last(previous.thread).sentat) {
        rows.set(key, { source, thread, context: context(source) });
      }
    }
    const after = query.data?.after;
    if (after && !sources.some(s => s.platform === source.platform && s.postid === source.postid && s.after === after)) {
      next.push({ ...source, after });
    }
  });
  const sorted = [...rows.values()].sort((a, b) => last(b.thread).sentat - last(a.thread).sentat);
  const pending = sorted.filter(row => inboxStatus(row.thread) === 'OPEN');
  const visible = (openOnly ? pending : sorted).filter(row => !search.trim() ||
    [row.context, ...row.thread.lines.flatMap(line => [line.author, line.text])].join(' ').toLowerCase().includes(search.trim().toLowerCase()));

  function refresh() {
    void inquiries.refetch();
    if (tracking) return;
    void posts.refetch();
    setMore([]);
    setNotice('');
    for (const [index, query] of queries.entries()) if (!sources[index].after) void query.refetch();
  }

  return <Card><CardContent className={styles.inbox}>
    <div className={styles.bar}>
      <div><CardTitle>Social inbox</CardTitle>
        <small>{tracking ? 'Saved inquiries stay available independently of the loaded conversations.' :
          sorted.length + ' conversations · ' + pending.length + ' need a reply'}</small></div>
      <Button type="button" size="sm" variant="outline" disabled={inquiries.isFetching || (!tracking && loading)} onClick={refresh}>
        <RefreshCw size={14} /> Refresh
      </Button>
    </div>
    <div role="group" aria-label="Inbox view" className={styles.views}>
      <button type="button" aria-pressed={!tracking} onClick={() => setTracking(false)}>Conversations</button>
      <button type="button" aria-pressed={tracking} onClick={() => setTracking(true)}>
        Guest inquiries{inquiries.data && ' · ' + inquiries.data.length}
      </button>
    </div>
    {inquiries.isError && <div role="alert" className={styles.warning}>Could not refresh guest inquiries. Refresh to try again.</div>}
    {notice && <div role="status" className={styles.notice}>{notice}</div>}
    {tracking && inquiries.isPending && <small role="status">Loading inquiries…</small>}
    {tracking && inquiries.data && <GuestInquiries initialInquiry={initialInquiry} villaid={villaid} items={inquiries.data} rows={sorted} open={setActive} />}
    {!tracking && <>
      <div className={styles.filters}>
        <select aria-label="Inbox channel" value={platform} onChange={e => setPlatform(e.target.value as SocialPlatform | '')}>
          <option value="">All channels</option>
          {connected.map(p => <option key={p} value={p}>{channel[p]}</option>)}
        </select>
        <select aria-label="Conversation type" value={kind} onChange={e => setKind(e.target.value)}>
          <option value="">All conversations</option><option value="comments">Public comments</option>
          <option value="messages">Private messages</option>
        </select>
        {kind !== 'messages' && <select aria-label="Comment source" value={origin} onChange={event => setOrigin(event.target.value)}>
          <option value="">All posts</option><option value="direct">Direct posts</option><option value="panel">Admin panel posts</option>
        </select>}
        <input type="search" aria-label="Search loaded conversations" placeholder="Search name or text" value={search}
          onChange={e => setSearch(e.target.value)} />
        <label><input type="checkbox" checked={openOnly} onChange={e => setOpenOnly(e.target.checked)} /> Needs reply</label>
      </div>
      <small>Refresh to check Meta for new activity. {kind !== 'messages' &&
        <>Comments cover up to {limit} recent posts per channel from the last 90 days. Direct posts appear after synchronization. </>}
        {kind !== 'comments' && 'Private messages use the connected Facebook Page, including for linked Instagram.'}</small>
      {posts.isError && kind !== 'messages' && <div role="alert" className={styles.warning}>
        Could not refresh the published posts. Comment results may be incomplete.
      </div>}
      {errors.size > 0 && <div className={styles.warning} role="alert">
        <b>Could not load every inbox source</b>
        {[...errors].map(error => <p key={error}>{error}</p>)}
      </div>}
      {loading && <small role="status">Checking Meta…</small>}
      {!loading && !visible.length && <div className={styles.empty}>
        {!connected.length ? 'Connect a social account in Create post to get started.' :
          !sources.length ? 'No eligible posts for these filters.' :
          queries.every(query => query.isError) ? 'No sources loaded. Check the API connection and the access shown above.' :
          'No conversations match the current filters and loaded posts.'}
      </div>}
      <div className={styles.list}>
        {visible.map(row => {
          const line = last(row.thread);
          const author = row.thread.lines.find(item => !item.own)?.author ?? line.author;
          const status = states[inboxStatus(row.thread)];
          const inquiry = records.get(row.thread.threadkey ?? '');
          const Icon = row.source.postid ? Globe2 : LockKeyhole;
          return <button type="button" key={row.thread.revision} className={styles.row} onClick={() => setActive(row)}>
            <span className={styles.icon}><Icon size={18} /></span>
            <span className={styles.preview}>
              <small>{row.context}</small>
              <b dir="auto">{author}</b>
              <span dir="auto">{line.own && 'You · '}{line.text || 'Attachment or unsupported message'}</span>
            </span>
            <span className={styles.meta}><small>{line.sentat ? villaTime(line.sentat) : 'Time unavailable'}</small>
              <span data-open={status === states.OPEN}>{status}</span>
              {inquiry && <span>Inquiry · {stages[inquiry.stage]}</span>}
            </span>
          </button>;
        })}
      </div>
      <div className={styles.actions}>
        {older && <Button variant="outline" size="sm" disabled={loading} onClick={() => setLimit(limit + 2)}>Check older posts</Button>}
        {next.length > 0 && <Button variant="outline" size="sm" disabled={loading} onClick={() => setMore([...more, ...next])}>
          Load more conversations
        </Button>}
      </div>
    </>}
    {active && <InboxConversation villaid={villaid} row={active} recordsReady={!!inquiries.data}
      inquiry={records.get(active.thread.threadkey ?? '')} onClose={sent => {
      setActive(undefined);
      if (sent) {
        setNotice('Meta accepted your ' + (active.source.postid ? 'public reply.' : 'private reply.'));
        const index = sources.findIndex(s => s.platform === active.source.platform &&
          s.postid === active.source.postid && s.after === active.source.after);
        if (index >= 0) void queries[index].refetch();
      }
    }} />}
  </CardContent></Card>;
}
