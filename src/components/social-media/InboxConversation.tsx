'use client';

import { useEffect, useState } from 'react';
import { Modal } from 'antd';
import { ArrowLeft, CalendarRange, Send, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useCaptionKey, useInboxReply } from '@/hooks/api';
import type { GuestInquiry, InboxReply } from '@/types';
import { inboxError, inboxStatus, type InboxRow } from './inboxHelpers';
import { InquiryEditor, inquiryDate, stages } from './GuestInquiries';
import { villaInput, villaTime } from './PublishingSchedule';
import { stayLabel } from './StayPicker';
import { textLength } from './socialText';
import styles from './SocialInbox.module.css';

type Props = { villaid: string; row: InboxRow; inquiry?: GuestInquiry; recordsReady: boolean; onClose: (sent: boolean) => void };

export function InboxConversation({ villaid, row, inquiry, recordsReady, onClose }: Props) {
  const { thread, source } = row;
  const { quote, suggest, reply } = useInboxReply(villaid);
  const key = useCaptionKey(villaid);
  const [message, setMessage] = useState('');
  const [quoteChanged, setQuoteChanged] = useState(false);
  const [start, setStart] = useState(inquiryDate(inquiry?.startdate));
  const [end, setEnd] = useState(inquiryDate(inquiry?.enddate));
  const [review, setReview] = useState<Omit<InboxReply, 'approved'>>();
  const [today] = useState(() => villaInput(Date.now()).slice(0, 10));
  const pending = quote.isPending || suggest.isPending || reply.isPending;
  const isPublic = !!source.postid;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!thread.expiresat || thread.expiresat <= now) return;
    const timer = window.setTimeout(() => setNow(Date.now()), thread.expiresat - now + 50);
    return () => window.clearTimeout(timer);
  }, [thread.expiresat, now]);
  const status = inboxStatus(thread, now);
  const latest = thread.lines[thread.lines.length - 1];
  const request = { ...source, revision: thread.revision, stay: quote.data?.stay };
  const full = message.trim() + (quote.data ? '\n\n' + quote.data.url : '');
  const bytes = !isPublic && source.platform === 'INSTAGRAM';
  const used = bytes ? new TextEncoder().encode(full).length : textLength(full);
  const error = reply.error || suggest.error || quote.error;

  function clearQuote() {
    if (quote.data && message.trim()) setQuoteChanged(true);
    quote.reset();
    suggest.reset();
    reply.reset();
  }

  return <Modal open title={isPublic ? 'Public comment' : 'Private conversation'} footer={null} width={650}
    closable={!pending} keyboard={!pending} maskClosable={false} onCancel={() => onClose(false)}>
    <div className={styles.conversation}>
      <strong>{row.context}</strong>
      <div className={styles.history} ref={element => { if (element) element.scrollTop = element.scrollHeight; }}>
        {thread.lines.map((line, index) => <div key={index} data-own={line.own}>
          <small><bdi>{line.author}</bdi> · {line.sentat ? villaTime(line.sentat) : 'Time unavailable'}</small>
          <p dir="auto">{line.text || 'Attachment or unsupported message. View in Meta.'}</p>
        </div>)}
      </div>
      {!isPublic && thread.expiresat && status === 'OPEN' && <small>
        Private replies close at {villaTime(thread.expiresat)} · Istanbul
      </small>}
      <details className={styles.dates} hidden={!!review}>
        <summary>{inquiry ? 'Guest inquiry · ' + stages[inquiry.stage] : 'Track guest inquiry'}</summary>
        {recordsReady ? <InquiryEditor villaid={villaid} item={inquiry} row={row} stay={quote.data?.stay} /> :
          <small>Inquiry records are unavailable. Refresh the inbox to try again.</small>}
      </details>
      {status !== 'OPEN' ? <div className={styles.notice}>
        {status === 'EXPIRED' ? 'The 24-hour reply window is closed.' :
          status === 'ANSWERED' ? 'This conversation has been answered.' :
          status === 'UNCONFIRMED' ? 'Delivery is unconfirmed. Check Meta before replying again.' :
          'Open Meta to review the full conversation or respond.'}
      </div> : review ? <>
        <div className={styles.warning}>
          <b>{isPublic ? 'Everyone who can see this post can see your reply.' : 'Private reply to ' + latest.author}</b>
          {isPublic && <p>Remove personal details and check that any quoted price can be shared publicly.</p>}
        </div>
        <p dir="auto" className={styles.final}>{review.message}</p>
        {review.stay && <small>Will be rechecked before sending · {stayLabel(review.stay)}</small>}
        <div className={styles.bar}>
          <Button type="button" variant="outline" disabled={pending} onClick={() => { setReview(undefined); reply.reset(); }}>
            <ArrowLeft size={14} /> Edit
          </Button>
          <Button type="button" disabled={pending || reply.isError} onClick={() => {
            reply.mutate({ ...review, approved: true }, { onSuccess: () => onClose(true) });
          }}><Send size={14} />{reply.isPending ? 'Sending…' : isPublic ? 'Approve & reply publicly' : 'Approve & send privately'}</Button>
        </div>
      </> : <>
        <details className={styles.dates}>
          <summary><CalendarRange size={15} /> Check dates and add a booking link</summary>
          <div className={styles.actions}>
            <label>Check-in<input type="date" min={today} value={start} disabled={pending}
              onChange={e => { setStart(e.target.value); clearQuote(); }} /></label>
            <label>Check-out<input type="date" min={start || today} value={end} disabled={pending}
              onChange={e => { setEnd(e.target.value); clearQuote(); }} /></label>
            <Button type="button" size="sm" variant="outline" disabled={pending || !start || start < today || end <= start}
              onClick={() => {
                if (quote.data && message.trim()) setQuoteChanged(true);
                suggest.reset();
                quote.mutate({ start: start.replace(/-/g, ''), end: end.replace(/-/g, '') });
              }}>{quote.isPending ? 'Checking…' : 'Check & attach'}</Button>
          </div>
          <small>Use the dates requested by the guest. Checking does not reserve the stay.</small>
        </details>
        {quote.data && <div className={styles.notice}>
          <b>Available · {stayLabel(quote.data.stay)}</b>
          <p>Accommodation total. This link will be included in the reply.</p>
          <a target="_blank" rel="noopener noreferrer" href={quote.data.url}>{quote.data.url}</a>
          <div className={styles.actions}>
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() =>
              setMessage(message + (message ? '\n' : '') + stayLabel(quote.data!.stay))}>Insert dates and total</Button>
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={clearQuote}>Remove link</Button>
          </div>
        </div>}
        <div className={styles.assistant}>
          <div className={styles.bar}><b>AI reply assistant</b>
            <Button type="button" variant="outline" size="sm"
              disabled={pending || !key.data?.configured || key.isError || !latest.text.trim()}
              onClick={() => suggest.mutate(request)}><Sparkles size={14} />
              {suggest.isPending ? 'Drafting…' : suggest.data ? 'Suggest another' : 'Suggest reply'}
            </Button>
          </div>
          <small>{key.isError ? 'Could not load AI settings.' : key.data && !key.data.configured ?
            'Add a villa OpenAI key in AI planner to get suggestions.' :
            'This sends the latest guest text, public villa details and any checked stay to OpenAI. Skip AI for sensitive messages. Usage charges may apply.'}</small>
          {suggest.data && <>
            <p dir="auto">{suggest.data}</p>
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => {
              setMessage(suggest.data);
              setQuoteChanged(false);
              suggest.reset();
            }}>{message.trim() ? 'Replace my draft' : 'Use suggestion'}</Button>
          </>}
        </div>
        <label>{isPublic ? 'Your public reply' : 'Your private reply'}
          <textarea dir="auto" rows={4} value={message} disabled={pending}
            placeholder="Write a reply or use a suggestion" onChange={e => { setMessage(e.target.value); if (!e.target.value.trim()) setQuoteChanged(false); }} />
        </label>
        {quoteChanged && message.trim() && <div className={styles.warning}>
          <p>The stay changed. Check any dates and prices still in your draft.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => setQuoteChanged(false)}>I checked the draft</Button>
        </div>}
        <small>Verify dates, rates and guest details after any edits. Only attached stays are checked again.</small>
        <div className={styles.bar}>
          <span>{used} / 1,000 {bytes ? 'bytes' : 'characters'} including link</span>
          <Button type="button" disabled={pending || !message.trim() || quoteChanged || used > 1000}
            onClick={() => { suggest.reset(); setReview({ ...request, message: full }); }}>Review reply</Button>
        </div>
      </>}
      {error && <div role="alert" className={styles.warning}>{inboxError(error, reply.isError ?
        'Delivery could not be confirmed. Check Meta before trying again.' : 'Could not complete the request. Please try again.')}</div>}
    </div>
  </Modal>;
}
