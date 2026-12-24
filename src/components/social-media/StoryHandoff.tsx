'use client';

import { useState } from 'react';
import { Modal } from 'antd';
import { Download, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useStoryHandoff } from '@/hooks/api';
import type { SocialPost } from '@/types';
import { BookingLink } from './PostCaptions';
import styles from './ContentCalendar.module.css';

export function StoryHandoff({ villaid, post }: { villaid: string; post: SocialPost }) {
  const { video, finish } = useStoryHandoff(villaid, post.id);
  const [modal, context] = Modal.useModal();
  const [shareError, setShareError] = useState(false);
  const waiting = post.facebookstatus === 'PROCESSING' || post.facebookstatus === 'SENDING';

  function download(file: File) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }

  async function share(file: File) {
    setShareError(false);
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setShareError(true);
    }
  }

  async function complete(shared: boolean) {
    const version = post.version;
    if (version == null || waiting || finish.isPending) return;
    if (await modal.confirm({
      title: shared ? 'Already shared on Instagram?' : 'Dismiss this Story reminder?',
      content: 'This removes the private video and reminder. Nothing will be sent to Instagram or changed on Facebook.',
      okText: shared ? 'Yes, I shared it' : 'Dismiss', cancelText: 'Go back', zIndex: 1200,
    })) finish.mutate({ version, shared });
  }

  return <section className={styles.handoff}>
    {context}
    <strong>Finish your Story in Instagram</strong>
    <ol>
      <li>Save the video to your phone. The private download expires after seven days.</li>
      <li>Copy the link. In Instagram, start a Story with this video and choose Stickers → Link.</li>
      <li>Paste the URL, label it “Book this stay” and share on account {post.instagramid}.</li>
    </ol>
    <div className={styles.recovery}>
      <Button size="sm" disabled={video.isPending || finish.isPending} onClick={() => {
        video.mutate(undefined, { onSuccess: download });
      }}><Download size={15} />{video.isPending ? 'Preparing…' : 'Download Story'}</Button>
      {post.instagramlink && <BookingLink link={post.instagramlink} name={post.stay?.staycampaignid ? 'campaign' : 'Instagram'} />}
      {video.data && navigator.canShare?.({ files: [video.data] }) &&
        <Button size="sm" variant="outline" onClick={() => share(video.data)}><Share2 size={15} />Share video</Button>}
    </div>
    {video.isError && <p role="alert">Could not download. Refresh History and check that the stay is still available.</p>}
    {shareError && <p role="alert">Use the downloaded video in Instagram instead.</p>}
    <small>Mark shared only after posting, so campaign visits can be attributed. Instagram will never publish this Story automatically.</small>
    {waiting && <small>Wait for Facebook processing to finish before closing the reminder.</small>}
    <div className={styles.recovery}>
      <Button size="sm" variant="outline" disabled={waiting || finish.isPending || video.isPending}
        onClick={() => complete(true)}>I shared it</Button>
      <Button size="sm" variant="outline" disabled={waiting || finish.isPending || video.isPending}
        onClick={() => complete(false)}>Dismiss reminder</Button>
    </div>
    {finish.isError && <p role="alert">Could not confirm the change. Refresh History before trying again.</p>}
  </section>;
}
