'use client';

import { useState } from 'react';
import { Globe2, LockKeyhole, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { useSocialInbox } from '@/hooks/api';
import type { InboxSource, InboxThread, SocialPlatform, SocialPosts } from '@/types';
import { inboxError, inboxStatus, states, type InboxRow } from './inboxHelpers';
import { InboxConversation } from './InboxConversation';
import { villaTime } from './PublishingSchedule';
import { captionFor } from './socialText';
import styles from './SocialInbox.module.css';

const platforms = ['INSTAGRAM', 'FACEBOOK'] as const;
const channel = { INSTAGRAM: 'Instagram', FACEBOOK: 'Facebook' };

function last(thread: InboxThread) {
  return thread.lines[thread.lines.length - 1];
}

export function SocialInbox({ villaid, accounts }: { villaid: string; accounts: SocialPosts }) {
  const [platform, setPlatform] = useState<SocialPlatform | ''>('');
  const [kind, setKind] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(2);
  const [more, setMore] = useState<InboxSource[]>([]);
  const [active, setActive] = useState<InboxRow>();
  const [notice, setNotice] = useState('');
  const sources: InboxSource[] = [];
  let older = false;
  const connected = platforms.filter(p => p === 'INSTAGRAM' ? accounts.instagramid : accounts.facebookid);
  for (const p of connected) {
    if (platform && platform !== p) continue;
    if (kind !== 'comments') sources.push({ platform: p });
    if (kind === 'messages') continue;
    const posts = accounts.posts.filter(post => post.type !== 'STORY' && !post.cancelledat && (p === 'INSTAGRAM'
      ? post.instagramstatus === 'PUBLISHED' && post.instagramid === accounts.instagramid && post.instagramref
      : post.facebookstatus === 'PUBLISHED' && post.facebookid === accounts.facebookid && post.facebookref));
    if (posts.length > limit) older = true;
    for (const post of posts.slice(0, limit)) sources.push({ platform: p, postid: post.id });
  }
  for (const page of more) {
    if (sources.some(s => s.platform === page.platform && s.postid === page.postid)) sources.push(page);
  }
  const queries = useSocialInbox(villaid, sources);
  const loading = queries.some(query => query.isFetching);

  function context(source: InboxSource) {
    const name = channel[source.platform];
    const post = accounts.posts.find(p => p.id === source.postid);
    if (!post) return name + ' · Private message';
    const caption = captionFor(post, source.platform);
    return name + ' · Public comment · ' + villaTime(post.startedat ?? post.approvedat!) + ' · ' +
      (caption ? caption.slice(0, 110) : post.type);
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
      rows.set(thread.revision, { source, thread, context: context(source) });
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
    setMore([]);
    setNotice('');
    for (const [index, query] of queries.entries()) if (!sources[index].after) void query.refetch();
  }

  return <Card><CardContent className={styles.inbox}>
    <div className={styles.bar}>
      <div><CardTitle>Social inbox</CardTitle>
        <small>{sorted.length} conversations · {pending.length} need a reply</small></div>
      <Button type="button" size="sm" variant="outline" disabled={loading || !sources.length} onClick={refresh}>
        <RefreshCw size={14} /> Refresh
      </Button>
    </div>
    <div className={styles.filters}>
      <select aria-label="Inbox channel" value={platform} onChange={e => setPlatform(e.target.value as SocialPlatform | '')}>
        <option value="">All channels</option>
        {connected.map(p => <option key={p} value={p}>{channel[p]}</option>)}
      </select>
      <select aria-label="Conversation type" value={kind} onChange={e => setKind(e.target.value)}>
        <option value="">All conversations</option><option value="comments">Public comments</option>
        <option value="messages">Private messages</option>
      </select>
      <input type="search" aria-label="Search loaded conversations" placeholder="Search name or text" value={search}
        onChange={e => setSearch(e.target.value)} />
      <label><input type="checkbox" checked={openOnly} onChange={e => setOpenOnly(e.target.checked)} /> Needs reply</label>
    </div>
    <small>Refresh to check Meta for new activity. Comments cover up to {limit} published posts per channel from the latest 20 panel posts.
      Private messages use the connected Facebook Page, including for its linked Instagram account.</small>
    {notice && <div role="status" className={styles.notice}>{notice}</div>}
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
    {active && <InboxConversation villaid={villaid} row={active} onClose={sent => {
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
