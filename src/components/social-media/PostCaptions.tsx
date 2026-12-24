'use client';

import { useState } from 'react';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { SocialCaptions, SocialPost } from '@/types';
import { captionFor } from './socialText';
import styles from './PlatformCaptions.module.css';

export function BookingLink({ link, name }: { link: string; name: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setState('copied');
    } catch {
      setState('manual');
    }
  }
  return <div className={styles.hint}>
    <Button size="sm" type="button" variant="outline" aria-label={'Copy ' + name + ' booking link'} onClick={copy}>
      <Copy size={14} />{state === 'copied' ? 'Link copied' : 'Copy ' + name + ' link'}
    </Button>
    {state === 'manual' && <input readOnly aria-label={name + ' booking link'} value={link} onFocus={e => e.target.select()} />}
  </div>;
}

type Props = {
  captions: SocialCaptions & Partial<Pick<SocialPost, 'type' | 'approvedat' | 'scheduledat' | 'startedat' | 'cancelledat'>>;
  instagram: boolean;
  facebook: boolean;
};

export function PostCaptions({ captions, instagram, facebook }: Props) {
  const manual = instagram && !!captions.stay?.staycampaignid && !captions.cancelledat &&
    (!captions.approvedat || (!!captions.scheduledat && !captions.startedat));
  const links = <>
    {facebook && captions.facebooklinkpreview && captions.facebooklink && <div>
      <a className={styles.cardLink} href={captions.facebooklink} target="_blank" rel="noopener noreferrer">
        Facebook · Open stay campaign ↗
      </a>
      {captions.type === 'PHOTO' && <small>Facebook may use a single campaign cover if custom images are unavailable.</small>}
    </div>}
    {manual && captions.instagramlink && <div>
      <BookingLink key={captions.instagramlink} link={captions.instagramlink} name="Instagram" />
      {captions.instagramassisted
        ? <small>After approval, paste this link into the Instagram Link sticker when you share the Story.</small>
        : captions.type === 'STORY'
        ? <small>Use this link in your profile or add it manually to a separate Story.</small>
        : <small>When this post goes live, use its link in your profile or a new Story sticker.
          If Instagram offers Add link, you can use it there too.</small>}
    </div>}
  </>;
  if (captions.type === 'STORY') return links;
  const ig = captionFor(captions, 'INSTAGRAM');
  const fb = captionFor(captions, 'FACEBOOK');
  if (instagram && facebook && ig !== fb) {
    return <><div className={styles.comparison}>
      <div><strong>Instagram</strong><p dir="auto">{ig || 'No caption'}</p></div>
      <div><strong>Facebook</strong><p dir="auto">{fb || 'No caption'}</p></div>
    </div>{links}</>;
  }
  const text = instagram ? ig : facebook ? fb : captions.caption;
  return <><p className={styles.text} dir="auto">{text || 'No caption'}</p>{links}</>;
}
