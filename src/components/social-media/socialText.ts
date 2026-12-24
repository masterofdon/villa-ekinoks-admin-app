import type { SocialCaptions, SocialPlatform } from '@/types';

export const captionLimit = 2200;
export const textLength = (text: string) => Array.from(text).length;

// Match the API's treatment of Turkish dotted uppercase İ.
export const textKey = (value: string) => value.normalize('NFC').replace(/İ/g, 'i').toLowerCase();

function distinct(tags: string[]) {
  const seen = new Set<string>();
  return tags.filter(tag => {
    const key = textKey(tag);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Keep only actual hashtags when saving from prose. Leave URL fragments and embedded # signs alone.
export function captionTags(caption: string) {
  const matches = caption.matchAll(/(?:^|[^\p{L}\p{N}\p{M}_/#])(#(?:[\p{L}\p{N}_][\p{L}\p{N}\p{M}_]*))/gu);
  return distinct(Array.from(matches, match => match[1]));
}

export function parseGroup(input: string) {
  const words = input.normalize('NFC').split(/[\s,]+/u).filter(Boolean);
  if (!words.length) return { error: 'Enter at least one hashtag.', tags: [] };
  if (words.some(word => !/^#?[\p{L}\p{N}_][\p{L}\p{N}\p{M}_]*$/u.test(word))) {
    return { error: 'Use letters, numbers and underscores. Separate hashtags with spaces or commas.', tags: [] };
  }
  const tags = distinct(words.map(word => word.startsWith('#') ? word : '#' + word));
  return { error: '', tags };
}

export function missingTags(tags: string[], caption: string) {
  const existing = new Set(captionTags(caption).map(textKey));
  return tags.filter(tag => !existing.has(textKey(tag)));
}

export function appendText(caption: string, text: string) {
  if (!caption || !text) return caption + text;
  const separator = caption.endsWith('\n\n') ? '' : caption.endsWith('\n') ? '\n' : '\n\n';
  return caption + separator + text;
}

export function captionFor(captions: SocialCaptions, platform: SocialPlatform) {
  const ig = platform === 'INSTAGRAM';
  const text = (ig ? captions.instagramcaption : captions.facebookcaption) ?? captions.caption;
  if (!ig && captions.facebooklinkpreview) return text;
  const link = ig ? captions.instagramtracking && captions.instagramlink : captions.facebooktracking && captions.facebooklink;
  return link ? (text ? text + '\n\n' + link : link) : text;
}

export function captionSummary(item: SocialCaptions & { instagramid: string | null; facebookid: string | null }) {
  const ig = captionFor(item, 'INSTAGRAM');
  const fb = captionFor(item, 'FACEBOOK');
  if (item.instagramid && item.facebookid && ig !== fb) {
    return 'Instagram · ' + (ig || 'No caption') + '  /  Facebook · ' + (fb || 'No caption');
  }
  return item.instagramid ? ig : item.facebookid ? fb : item.caption;
}
