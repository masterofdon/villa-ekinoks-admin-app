'use client';

import { useState } from 'react';
import { Input, Popconfirm } from 'antd';
import { Facebook, Instagram, Link2 } from 'lucide-react';
import type { PropertyImage, SocialCaptions, SocialPlatform, SocialPostType } from '@/types';
import { CaptionAssistant } from './CaptionAssistant';
import { CaptionLibrary } from './CaptionLibrary';
import { publicationFormat } from './analyticsMetrics';
import { textLength } from './socialText';
import styles from './PlatformCaptions.module.css';

type Props = {
  villaid: string;
  type: SocialPostType;
  photos: PropertyImage[];
  captions: SocialCaptions;
  onChange: (value: SocialCaptions) => void;
  instagram: boolean;
  facebook: boolean;
  goal?: string | null;
  stayBrief?: string;
  disabled: boolean;
  onPreview: (platform: SocialPlatform) => void;
};

const tabs = [
  { field: 'caption', label: 'Shared', icon: Link2 },
  { field: 'instagramcaption', label: 'Instagram', icon: Instagram },
  { field: 'facebookcaption', label: 'Facebook', icon: Facebook },
] as const;

export function PlatformCaptionEditor({ villaid, type, photos, captions, onChange, instagram, facebook, goal, stayBrief, disabled, onPreview }: Props) {
  const [selected, setSelected] = useState<keyof SocialCaptions>('caption');
  const showTabs = (instagram && facebook) || captions.instagramcaption != null || captions.facebookcaption != null;
  const available = tabs.filter(({ field }) => field === 'caption' ||
    (field === 'instagramcaption' ? instagram : facebook) || captions[field] != null);
  const { field, label } = (showTabs && available.find(tab => tab.field === selected)) || tabs[0];
  const shared = field === 'caption';
  const custom = !shared && captions[field] != null;
  const text = captions[field] ?? captions.caption;
  const forInstagram = shared ? instagram && captions.instagramcaption == null : field === 'instagramcaption';
  const forFacebook = shared ? facebook && captions.facebookcaption == null : field === 'facebookcaption';
  const inactive = !shared && (forInstagram ? !instagram : !facebook);
  const linked = [forInstagram && 'Instagram', forFacebook && 'Facebook'].filter(Boolean);
  const update = (value: string) => onChange({ ...captions, [field]: value });
  const reset = () => onChange({ ...captions, [field]: null });

  const format = publicationFormat(type, forInstagram && !forFacebook ? 'INSTAGRAM' : 'FACEBOOK', type === 'PHOTO' && photos.length > 1);
  if (format === 'Story') return null;
  return <div className={styles.editor}>
    {showTabs && <>
      <div className={styles.tabs} role="group" aria-label="Caption to edit">
        {available.map(tab => <button type="button" key={tab.field} aria-pressed={field === tab.field}
          onClick={() => {
            setSelected(tab.field);
            if (tab.field !== 'caption') onPreview(tab.field === 'instagramcaption' ? 'INSTAGRAM' : 'FACEBOOK');
            else if (instagram && captions.instagramcaption == null) onPreview('INSTAGRAM');
            else if (facebook && captions.facebookcaption == null) onPreview('FACEBOOK');
          }}>
          <tab.icon size={14} />{tab.label}
          {tab.field !== 'caption' && captions[tab.field] != null && <span aria-label="Custom caption">•</span>}
        </button>)}
      </div>
      <div className={styles.hint}>
        <small>{shared ? (linked.length ? 'Shared by ' + linked.join(' and ') + '. Edit a platform tab to customize it.'
          : 'No selected platform uses the shared text. Switch tabs to edit a custom caption.')
          : inactive ? label + ' is unselected. This version will only be saved in drafts.'
          : custom ? 'Changes here only affect ' + label + '.'
          : 'Using shared text. Editing here creates a separate ' + label + ' caption.'}</small>
        {custom && <Popconfirm title={'Use shared text on ' + label + '?'}
          description="This replaces the custom version and links future edits to the shared caption."
          okText="Use shared" cancelText="Keep custom" onConfirm={reset}>
          <button type="button">Use shared caption</button>
        </Popconfirm>}
      </div>
    </>}
    <label>
      <span className={styles.label}>{showTabs && label + ' '}{type === 'TEXT' && shared ? 'Message' : 'Caption'}
        <small>{textLength(text).toLocaleString()} / 2,200</small>
      </span>
      <Input.TextArea dir="auto" value={text} rows={5} disabled={disabled}
        placeholder="Enter the exact text to publish" onChange={e => update(e.target.value)} />
    </label>
    <CaptionLibrary target={showTabs ? label : undefined} key={field} villaid={villaid} caption={text} disabled={disabled} onChange={update}>
      <CaptionAssistant photos={photos} villaid={villaid} caption={text} disabled={disabled} onChange={update}
        instagram={forInstagram} facebook={forFacebook} goal={goal} stayBrief={stayBrief}
        format={format} />
    </CaptionLibrary>
  </div>;
}
