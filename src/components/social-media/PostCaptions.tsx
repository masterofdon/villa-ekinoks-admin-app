import type { SocialCaptions } from '@/types';
import { captionFor } from './socialText';
import styles from './PlatformCaptions.module.css';

type Props = { captions: SocialCaptions & { type?: string }; instagram: boolean; facebook: boolean };

export function PostCaptions({ captions, instagram, facebook }: Props) {
  if (captions.type === 'STORY') return null;
  const ig = captionFor(captions, 'INSTAGRAM');
  const fb = captionFor(captions, 'FACEBOOK');
  if (instagram && facebook && ig !== fb) {
    return <div className={styles.comparison}>
      <div><strong>Instagram</strong><p dir="auto">{ig || 'No caption'}</p></div>
      <div><strong>Facebook</strong><p dir="auto">{fb || 'No caption'}</p></div>
    </div>;
  }
  const text = instagram ? ig : facebook ? fb : captions.caption;
  return <p className={styles.text} dir="auto">{text || 'No caption'}</p>;
}
