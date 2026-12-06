'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, MessageCircle, Send } from 'lucide-react';
import { Input } from '@/components/ui';
import { useChatConversation, useChatInbox, useChatThread } from '@/hooks/api';
import { chatConversationId, liveChatPath } from '@/lib/chat-links';
import { authApi } from '@/lib/services';
import type { ChatConversation } from '@/types';
import styles from './LiveChatPage.module.css';

function timestamp(value: number) {
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

function Thread({ villaid, conversation, back }: {
  villaid: string; conversation: ChatConversation; back: () => void;
}) {
  const { history, reply, read } = useChatThread(villaid, conversation.id);
  const [draft, setDraft] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const messages = history.data?.pages.flat().reverse() ?? [];
  const latest = messages.at(-1);
  const markRead = read.mutate;
  const lastRead = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [latest?.id]);

  useEffect(() => {
    if (!conversation.unread || !latest || latest.creationdate < conversation.lastmessagedate) return;
    function acknowledge() {
      if (document.hidden || !latest || lastRead.current === latest.id) return;
      lastRead.current = latest.id;
      markRead();
    }
    acknowledge();
    document.addEventListener('visibilitychange', acknowledge);
    return () => document.removeEventListener('visibilitychange', acknowledge);
  }, [conversation.unread, conversation.lastmessagedate, latest, markRead]);

  return (
    <section className={styles.thread} aria-label="Conversation">
      <div className={styles.heading}>
        <button className={styles.back} onClick={back} aria-label="Back to conversations"><ArrowLeft size={20} /></button>
        <strong>{conversation.email ?? 'Guest'}</strong>
      </div>
      <div className={styles.log} ref={log} role="log" aria-label="Chat history">
        {history.hasNextPage && (
          <button className={styles.more} disabled={history.isFetchingNextPage}
            onClick={() => void history.fetchNextPage()}>Earlier messages</button>
        )}
        {history.isPending && <p>Loading messages…</p>}
        {history.isError && <button className={styles.more} onClick={() => void history.refetch()}>Couldn’t load messages. Retry</button>}
        {messages.map(message => (
          <div key={message.id} className={message.fromguest ? styles.guest : styles.team}>
            <div dir="auto">{message.text}</div>
            <time dateTime={new Date(message.creationdate).toISOString()}>
              {message.fromguest ? 'Guest' : 'Villa team'} · {timestamp(message.creationdate)}
            </time>
          </div>
        ))}
      </div>
      {read.isError && <button className={styles.more} onClick={() => markRead()}>Couldn’t mark as read. Retry</button>}
      {reply.isError && <p role="alert">Couldn’t send your reply. Please try again.</p>}
      <form className={styles.composer} onSubmit={event => {
        event.preventDefault();
        if (draft.trim() && !reply.isPending) reply.mutate(draft.trim(), { onSuccess: () => setDraft('') });
      }}>
        <Input placeholder="Reply as the villa team…" aria-label="Reply" maxLength={2000}
          readOnly={reply.isPending} value={draft} onChange={e => setDraft(e.target.value)} />
        <button disabled={!draft.trim() || reply.isPending} aria-label="Send reply"><Send size={18} /></button>
      </form>
    </section>
  );
}

export function LiveChatPage() {
  const villaid = authApi.getCurrentVillaAdminUser()?.villa.id ?? '';
  const selected = chatConversationId(useSearchParams());
  const inbox = useChatInbox(villaid);
  const threads = inbox.data?.pages.flat() ?? [];
  const listed = threads.find(item => item.id === selected);
  const linked = useChatConversation(villaid, listed || inbox.isPending ? '' : selected);
  const current = listed ?? linked.data;
  const visibleThreads = current && !listed ? [current, ...threads] : threads;

  function select(id?: string) {
    window.history.replaceState(null, '', liveChatPath(id));
  }

  if (!villaid) return <p className={styles.empty}>Sign in as a villa admin to view guest conversations.</p>;

  return (
    <div className={styles.layout} data-selected={!!selected}>
      <section className={styles.inbox} aria-label="Guest conversations">
        <div className={styles.heading}><h2>Guest conversations</h2></div>
        <div className={styles.list}>
          {inbox.isPending && <p className={styles.empty}>Loading conversations…</p>}
          {inbox.isError && <button className={styles.more} onClick={() => void inbox.refetch()}>Couldn’t load chats. Retry</button>}
          {inbox.isSuccess && !visibleThreads.length && <p className={styles.empty}>New guest messages will appear here.</p>}
          {visibleThreads.map(item => (
            <button key={item.id} className={styles.row} aria-pressed={item.id === selected} onClick={() => select(item.id)}>
              <strong>{item.email ?? 'Guest'}</strong>
              <time>{timestamp(item.lastmessagedate)}</time>
              <span>{!item.fromguest && 'Team · '}{item.lastmessage}</span>
              {item.unread > 0 && <b aria-label={`${item.unread} unread`}>{item.unread}</b>}
            </button>
          ))}
          {inbox.hasNextPage && <button className={styles.more} disabled={inbox.isFetchingNextPage}
            onClick={() => void inbox.fetchNextPage()}>More conversations</button>}
        </div>
      </section>
      {current && <Thread key={current.id} villaid={villaid} conversation={current} back={() => select()} />}
      {selected && !current && (
        <section className={styles.thread} aria-label="Conversation">
          <div className={styles.heading}>
            <button className={styles.back} onClick={() => select()} aria-label="Back to conversations"><ArrowLeft size={20} /></button>
            <strong>{linked.isError ? 'Conversation unavailable' : 'Loading conversation…'}</strong>
          </div>
          {linked.isError && <button className={styles.more} onClick={() => void linked.refetch()}>Try again</button>}
        </section>
      )}
      {!selected && <div className={styles.placeholder}><MessageCircle size={36} strokeWidth={1.4} />Select a conversation to reply</div>}
    </div>
  );
}
