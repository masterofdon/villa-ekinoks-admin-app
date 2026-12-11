'use client';

import { useState } from 'react';
import Image from 'next/image';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useInquirySourcePost, useInquirySourcePosts } from '@/hooks/api';
import { villaTimeZone } from '@/lib/date-utils';
import type { InquirySourcePost, SocialPlatform } from '@/types';
import { CampaignTag } from './SocialCampaigns';
import { villaTime } from './PublishingSchedule';
import styles from './SocialInbox.module.css';

dayjs.extend(utc);
dayjs.extend(timezone);

const formats = { PHOTO: 'Photo', VIDEO: 'Video', REEL: 'Reel', TEXT: 'Text post', STORY: 'Story' };

function PostPreview({ post }: { post: InquirySourcePost }) {
  return <span className={styles.sourcePreview}>
    {post.thumbnail ? <Image unoptimized src={post.thumbnail} width={48} height={48} alt="" /> : <ImageIcon size={20} aria-hidden />}
    <span><strong dir="auto">{post.caption?.trim() || formats[post.type]}</strong>
      <small>{formats[post.type]} · {villaTime(post.publishedat)} · {post.id.startsWith('direct-') ? 'Direct post' : 'Admin panel'}</small>
      {post.campaignid ? <CampaignTag id={post.campaignid} /> : <small>No campaign</small>}
    </span>
  </span>;
}

type Props = {
  villaid: string; platform: SocialPlatform; commentPost: string | null;
  value: string | null; onChange: (id: string | null) => void;
};

export function InquirySourcePicker({ villaid, platform, commentPost, value, onChange }: Props) {
  const id = commentPost ?? value;
  const [open, setOpen] = useState(false);
  const [direct, setDirect] = useState(!!id?.startsWith('direct-'));
  const [month, setMonth] = useState(() => dayjs().tz(villaTimeZone).format('YYYY-MM'));
  const [picked, setPicked] = useState<InquirySourcePost>();
  const first = dayjs.tz(month + '-01', villaTimeZone);
  const page = useInquirySourcePosts(villaid, platform, direct, first.valueOf(), first.add(1, 'month').valueOf(), open);
  const detail = useInquirySourcePost(villaid, platform, id);
  const selected = detail.data ?? (picked?.id === id ? picked : undefined);
  const pages = page.data?.pages ?? [];
  const posts = [...new Map(pages.flatMap(p => p.posts).map(p => [p.id, p])).values()];
  const issue = pages.find(p => p.issue)?.issue;
  const channel = platform === 'INSTAGRAM' ? 'Instagram' : 'Facebook';

  return <section className={styles.sourcePicker} aria-label="Inquiry source post">
    <strong>Source post{!commentPost && ' (optional)'}</strong>
    {id && <>
      <small>{commentPost ? 'Linked by Meta · Public comment' : 'Linked by owner · Private message'}</small>
      {selected ? <PostPreview post={selected} /> : detail.isPending ? <small role="status">Loading linked post…</small> :
        <small>Post {id} · Preview unavailable. <button type="button" onClick={() => void detail.refetch()}>Retry</button></small>}
    </>}
    {!commentPost && <div className={styles.actions}>
      <Button type="button" size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Close picker' : id ? 'Change source post' : 'Choose source post'}
      </Button>
      {id && <Button type="button" size="sm" variant="outline" onClick={() => { onChange(null); setOpen(false); }}>Clear link</Button>}
    </div>}
    {open && <><div className={styles.fields}>
      <label>Published on<select value={direct ? 'direct' : 'panel'} onChange={event => setDirect(event.target.value === 'direct')}>
        <option value="panel">Admin panel · {channel}</option><option value="direct">Directly on {channel}</option>
      </select></label>
      <label>Publication month<input type="month" value={month} onChange={event => {
        if (/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(event.target.value)) setMonth(event.target.value);
      }} /></label>
    </div>
    {page.isPending && <small role="status">Loading {channel} posts…</small>}
    {(page.isError || issue) && <small role="alert">{issue === 'ACCOUNT' ? 'Connect this channel to browse its posts.' :
      issue === 'PARTIAL' ? 'Some posts could not be loaded.' : 'Could not load all posts for this period.'}
      {' '}<button type="button" onClick={() => void page.refetch()}>Retry</button></small>}
    {page.isSuccess && !posts.length && !issue && !page.hasNextPage && <small>No published posts for this month.</small>}
    <div className={styles.sourceChoices}>{posts.map(post => <button key={post.id} type="button" aria-pressed={post.id === id}
      onClick={() => { setPicked(post); onChange(post.id); setOpen(false); }}>
      <PostPreview post={post} />
    </button>)}</div>
    {page.hasNextPage && <Button type="button" size="sm" variant="outline" disabled={page.isFetchingNextPage}
      onClick={() => void page.fetchNextPage()}>Load more posts</Button>}
    </>}
  </section>;
}
