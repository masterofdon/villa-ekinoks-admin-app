'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import Image from 'next/image';
import { Modal } from 'antd';
import { isAxiosError } from 'axios';
import { CalendarClock, CalendarDays, BarChart3, CircleDashed, Clapperboard, Facebook, Film, History, ImageIcon, Instagram, Megaphone, MessagesSquare, PenLine, Save, Send, Sparkles, Type } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { usePublishSocialPost, useReviewSocialPost, useSocialHealth, useSocialPosts } from '@/hooks/api';
import { authApi } from '@/lib/services';
import type { InstagramFraming, PlannerSuggestion, PropertyImage, SavedSocialDraft, SocialCaptions, SocialPlatform, SocialPost, SocialPosts, SocialPostType, SocialStay } from '@/types';
import { PlatformCaptionEditor } from './PlatformCaptionEditor';
import { PostCaptions } from './PostCaptions';
import { ContentCalendar } from './ContentCalendar';
import { ContentPlanner } from './ContentPlanner';
import { CarouselPreview, GalleryPhotos } from './GalleryPhotos';
import { publishingDialog, PublishingTime, ScheduleTime, usePublishingTime, villaTime } from './PublishingSchedule';
import { ReelCreator } from './ReelCreator';
import { SocialAccountsPanel } from './SocialAccountsPanel';
import type { RecommendationReport } from './PerformanceRecommendations';
import { SocialInbox } from './SocialInbox';
import { SocialAnalytics } from './SocialAnalytics';
import { CampaignField, CampaignFilter, CampaignManager, CampaignProvider, CampaignTag, useCampaigns } from './SocialCampaigns';
import { DraftControls, useDraftEditor } from './SocialDrafts';
import { sameStay, StayPicker, stayBrief, stayLabel } from './StayPicker';
import { appendText, captionFor, captionLimit, textLength } from './socialText';
import styles from './SocialMediaPage.module.css';

const formats = {
  PHOTO: { name: 'Photo', icon: ImageIcon },
  VIDEO: { name: 'Video', icon: Film },
  REEL: { name: 'Reel', icon: Clapperboard },
  STORY: { name: 'Story', icon: CircleDashed },
  TEXT: { name: 'Text', icon: Type },
};

const sections = [
  { name: 'Create post', icon: PenLine }, { name: 'AI planner', icon: Sparkles }, { name: 'Calendar', icon: CalendarDays }, { name: 'History', icon: History },
  { name: 'Inbox', icon: MessagesSquare }, { name: 'Analytics', icon: BarChart3 }, { name: 'Campaigns', icon: Megaphone },
] as const;

function matchesStoryLink(post: SocialPost) {
  if (!post.instagramlink) return false;
  try {
    const url = new URL(post.instagramlink);
    if (!['http:', 'https:'].includes(url.protocol) || url.searchParams.get('ve') !== 'ig-' + post.id) return false;
    const stay = post.stay;
    if (stay?.staycampaignid) return url.pathname.endsWith('/campaigns/' + stay.staycampaignid);
    if (!stay) return url.pathname.endsWith('/');
    return url.pathname.endsWith('/check-availability') && url.searchParams.get('startdate') === stay.startdate &&
      url.searchParams.get('enddate') === stay.enddate;
  } catch {
    return false;
  }
}

function validVideoFile(file: File) {
  return file.size > 0 && file.size <= 24 * 1024 * 1024 && /\.(mov|mp4)$/i.test(file.name);
}

function frameFor(ratio: number) {
  return ratio < 0.8 ? '4 / 5' : ratio > 1.91 ? '1.91 / 1' : undefined;
}

function Preview({ image, video, type, instagram, onCheck, onRatio, frame, framing }: {
  image?: string | null; video?: string; type: SocialPostType;
  instagram?: boolean; onCheck?: (error: string) => void;
  onRatio?: (ratio: number) => void; frame?: string; framing?: InstagramFraming;
}) {
  if (type === 'TEXT') return null;
  const Icon = formats[type].icon;
  return (
    <div className={styles.preview}>
      {image ? <Image key={image} unoptimized loading="eager" src={image} alt="Selected gallery photo" width={1024} height={1024}
          style={frame ? { aspectRatio: frame, objectFit: framing === 'CROP' ? 'cover' : 'contain',
            background: 'white', maxWidth: frame === '4 / 5' ? 336 : 802, marginInline: 'auto', maxHeight: 'none' } : undefined}
          onError={() => {
            onRatio?.(0);
            onCheck?.('Could not load the photo for review. Go back and try again.');
          }}
          onLoad={({ currentTarget }) => {
            const ratio = currentTarget.naturalWidth / currentTarget.naturalHeight;
            onRatio?.(ratio);
            onCheck?.(instagram && frameFor(ratio)
              ? 'Instagram framing could not be verified. Go back and review the photo again.' : '');
          }} />
        : video ? <video src={video} controls playsInline preload="metadata"
          onError={() => onCheck?.('This browser cannot preview the video. Choose a playable file.')}
          onLoadedMetadata={({ currentTarget }) => {
            const { duration, videoWidth, videoHeight } = currentTarget;
            if (!videoWidth || !Number.isFinite(duration) || duration <= 0) {
              onCheck?.('Choose a playable video file.');
            } else if (type === 'STORY' && (duration < 3 || duration > 60 || videoWidth < 540
                || videoWidth > 1920 || videoWidth * 16 !== videoHeight * 9)) {
              onCheck?.('Stories need a 9:16 video, 540–1,920 pixels wide and 3–60 seconds long.');
            } else if (instagram && (duration < 3 || duration > 900 || videoWidth > 1920)) {
              onCheck?.('Instagram Reels must be 3 seconds to 15 minutes long and at most 1,920 pixels wide.');
            } else {
              onCheck?.('');
            }
          }} />
        : <div className={styles.placeholder}>
          <Icon size={30} strokeWidth={1.5} />
          {type === 'PHOTO' ? 'Choose a gallery photo' : type === 'STORY' ? 'Create or upload a Story' : 'Select a video to preview'}
        </div>}
    </div>
  );
}

function Destinations({ post }: { post: SocialPost }) {
  return (
    <div className={styles.destinations}>
      {post.instagramid && <span><Instagram size={16} /> Instagram {post.photos?.length ? 'carousel' : post.type === 'PHOTO' ? 'photo' : post.type === 'STORY' ? 'Story' : 'Reel + feed'} · {post.instagramid}</span>}
      {post.facebookid && <span><Facebook size={16} /> Facebook Page · {post.photos?.length ? 'Multi-photo post' : formats[post.type].name} · {post.facebookid}</span>}
    </div>
  );
}

function errorText(error: unknown, fallback: string) {
  return isAxiosError(error) && error.response?.status === 400 && error.response.data?.message
    ? String(error.response.data.message) : fallback;
}

function PublishingWorkspace({ villaid, accounts, refreshPosts }: {
  villaid: string; accounts: SocialPosts; refreshPosts: () => void;
}) {
  const [inquiryTarget, setInquiryTarget] = useState<{ id: string; sequence: number }>();
  const [report, setReport] = useState<RecommendationReport>();
  const [suggestion, setSuggestion] = useState<PlannerSuggestion>();
  const [section, setSection] = useState<typeof sections[number]['name']>('Create post');
  const campaigns = useCampaigns();
  const [calendarDate, setCalendarDate] = useState<{ date: string; filter: string }>();
  const [target, setTarget] = useState<{ id: string; time: number; key: number }>();
  const { summary: health } = useSocialHealth(villaid);
  const [campaignid, setCampaignid] = useState('');
  const [stay, setStay] = useState<SocialStay | null>(null);
  const scheduledStays = accounts.scheduled?.filter(post => post.stay) ?? [];
  const atRisk = scheduledStays.filter(post =>
    health.data?.alerts.some(alert => alert.reason === 'SCHEDULE_STAY' && alert.postid === post.id));
  const currentCampaign = campaigns.list.data?.find(item => item.id === campaignid);
  const [modal, context] = Modal.useModal();
  const navigation = useRef<HTMLElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const accountsPanel = useRef<HTMLDetailsElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const steps = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [previewPlatform, setPreviewPlatform] = useState<SocialPlatform>('INSTAGRAM');
  const [type, setType] = useState<SocialPostType>('PHOTO');
  const [feedCaptions, setCaptions] = useState<SocialCaptions>({ caption: '' });
  const story = type === 'STORY';
  const captions: SocialCaptions = story ? { caption: '' } : feedCaptions;
  const [photos, setPhotos] = useState<PropertyImage[]>([]);
  const [missingPhotos, setMissingPhotos] = useState(0);
  const carousel = photos.length > 1;
  const photo = photos.length === 1 ? photos[0] : undefined;
  const [photoRatio, setPhotoRatio] = useState<number>();
  const [framing, setFraming] = useState<InstagramFraming>('FIT');
  const [video, setVideo] = useState<{ file: File; url: string; sources: PropertyImage[] }>();
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [creatorKey, setCreatorKey] = useState(0);
  const [instagramSelection, setInstagram] = useState<string | null>(null);
  const [facebookSelection, setFacebook] = useState<string | null>(null);
  const instagram = !!accounts.instagramid && instagramSelection === accounts.instagramid;
  const facebook = !!accounts.facebookid && facebookSelection === accounts.facebookid;
  const previewInstagram = instagram && (!facebook || previewPlatform === 'INSTAGRAM');
  const previewFacebook = facebook && !previewInstagram;
  const [linkInstagram, setLinkInstagram] = useState(false);
  const [linkFacebook, setLinkFacebook] = useState(false);
  const [storyMode, setStoryMode] = useState<boolean | null>(null);
  const assisted = story && instagram && (storyMode ?? !!stay?.staycampaignid);
  const [useCard, setUseCard] = useState<boolean | null>(null);
  const cardAvailable = facebook && linkFacebook && !!stay?.staycampaignid &&
    (type === 'TEXT' || (type === 'PHOTO' && photos.length <= 5));
  const tracking = {
    instagramassisted: assisted,
    facebooklinkpreview: cardAvailable && (useCard ?? !carousel),
    instagramtracking: !story && instagram && linkInstagram,
    facebooktracking: !story && facebook && linkFacebook,
  };
  const [notice, setNotice] = useState('');
  const [fileError, setFileError] = useState('');
  const [verifiedAbsent, setVerifiedAbsent] = useState(false);
  const [mediaCheck, setMediaCheck] = useState<string | null>(null);
  const [facebookCheck, setFacebookCheck] = useState<string | null>('');
  const fileInput = useRef<HTMLInputElement>(null);
  const review = useReviewSocialPost(villaid);
  const publish = usePublishSocialPost(villaid);
  const timing = usePublishingTime();
  const requestedTime = review.variables?.scheduledat;
  const risks = (health.data?.accounts ?? []).flatMap(account => {
    const page = account.platform === 'FACEBOOK';
    const reading = account.reading;
    if (!(page ? facebook : instagram && !assisted) || !reading) return [];
    const alert = health.data?.alerts.find(item => !item.postid && item.platform === account.platform);
    if (!alert && !(reading.expiresat && timing.instant && reading.expiresat <= timing.instant)) return [];
    return [page ? 'Facebook Page' : 'Instagram'];
  });
  const snapshot = review.data;
  const gallerySelection = video?.sources ?? photos;
  const drafts = useDraftEditor(villaid, {
    type, ...captions, ...tracking, stay, imageids: gallerySelection.map(item => item.id), instagramframing: type === 'PHOTO' ? framing : null,
    instagramid: instagram ? instagramSelection : null, facebookid: facebook ? facebookSelection : null,
    publishlocal: timing.value, campaignid: campaignid || null,
  }, video?.file, restore);
  const change = drafts.active?.postchange;
  const replacement = !!change && !change.platform;
  const scheduleChanged = replacement && accounts.scheduled != null &&
    !accounts.scheduled.some(post => post.id === change.sourceid && post.version === change.sourceversion);
  const retry = change?.platform;
  const retryName = retry === 'INSTAGRAM' ? 'Instagram' : 'Facebook';
  const original = change && villaTime(change.originaltime);
  const changeTitle = replacement ? 'Edit scheduled post' : retry ? 'Retry on ' + retryName : undefined;
  const wrongChange = snapshot && (snapshot.postchange?.sourceid !== change?.sourceid ||
    snapshot.postchange?.sourceversion !== change?.sourceversion || snapshot.postchange?.platform !== change?.platform ||
    snapshot.postchange?.originaltime !== change?.originaltime || snapshot.postchange?.unconfirmed !== change?.unconfirmed);
  const busy = review.isPending || publish.isPending || drafts.busy;
  const changedAccount = (instagramSelection && !instagram) || (facebookSelection && !facebook);
  const videoFormat = type === 'VIDEO' || type === 'REEL' || story;
  const facebookText = captionFor(captions, 'FACEBOOK');
  const overLimit = [instagram && textLength(captionFor(captions, 'INSTAGRAM')) > captionLimit && 'Instagram',
    facebook && textLength(facebookText) > captionLimit && 'Facebook'].filter(Boolean);
  const draftTooLong = [captions.caption, captions.instagramcaption, captions.facebookcaption]
    .some(text => text != null && textLength(text) > 10000);
  const invalidPhoto = instagram && photos.some(item => item.resizedlargefile.mimetype !== 'image/jpeg');
  const carouselFrame = instagram && carousel;
  const frame = instagram && photo && !invalidPhoto && photoRatio ? frameFor(photoRatio) : undefined;
  const requestedFrame = review.variables?.instagramframing;
  const requestedIds = review.variables?.imageids;
  const slides = snapshot?.photos;
  const missingSlides = requestedIds && (!slides || slides.length !== requestedIds.length ||
    slides.some((slide, index) => slide.imageid !== requestedIds[index] || !slide.imageurl ||
      (snapshot?.instagramid && !slide.instagramimageurl)));
  const missingFrame = requestedFrame && (snapshot?.instagramframing !== requestedFrame || (!requestedIds &&
    (!snapshot.instagramimageurl || snapshot.instagramimageurl === snapshot.imageurl)));
  const wrongTime = (snapshot?.scheduledat ?? undefined) !== requestedTime;
  const wrongCampaign = (snapshot?.campaignid ?? '') !== campaignid;
  const requested = review.variables;
  const wrongStoryLink = snapshot && requested?.instagramassisted && !matchesStoryLink(snapshot);
  const wrongCaptions = snapshot && requested && (
    (requested.instagram && !instagram) || (requested.facebook && !facebook) ||
    (requested.type === 'STORY' && requested.instagram
      ? snapshot.instagramassisted !== requested.instagramassisted
      : !!snapshot.instagramassisted) ||
    snapshot.type !== requested.type || snapshot.caption !== requested.caption ||
    !sameStay(snapshot.stay, requested.stay) ||
    !!snapshot.instagramtracking !== !!requested.instagramtracking ||
    !!snapshot.facebooklinkpreview !== !!requested.facebooklinkpreview ||
    !!snapshot.facebooktracking !== !!requested.facebooktracking ||
    (requested.instagramtracking && !snapshot.instagramlink) || (requested.facebooktracking && !snapshot.facebooklink) ||
    (snapshot.instagramcaption ?? null) !== (requested.instagramcaption ?? null) ||
    (snapshot.facebookcaption ?? null) !== (requested.facebookcaption ?? null) ||
    (snapshot.instagramid ?? null) !== (requested.instagram ? instagramSelection : null) ||
    (snapshot.facebookid ?? null) !== (requested.facebook ? facebookSelection : null));
  const checked = !scheduleChanged && !wrongChange && (!change?.unconfirmed || verifiedAbsent) && timing.valid && !wrongCaptions && !wrongStoryLink && !wrongTime && !wrongCampaign && mediaCheck === '' && facebookCheck === '' && !missingFrame && !missingSlides;
  const lateStay = !!stay && !!timing.value && timing.value.slice(0, 10).replace(/-/g, '') > stay.startdate;
  const canReview = !lateStay && !scheduleChanged && (!replacement || timing.later) && (!retry || (!timing.later && !changedAccount)) &&
    !currentCampaign?.archived && !drafts.stale && !missingPhotos && timing.valid && (instagram || facebook) && (!instagram || accounts.instagramid) && (!facebook || accounts.facebookid)
    && !draftTooLong && !overLimit.length && (type === 'TEXT' ? tracking.facebooklinkpreview || facebookText.trim() : type === 'PHOTO' ? (carousel || (photo && !!photoRatio)) && !invalidPhoto : video && !fileError);

  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);

  const stepNames = ['Media', story ? 'Details' : 'Caption', 'Timing'];
  const mediaIssue = retry && changedAccount ? 'Reconnect the original account' :
    !instagram && !facebook ? 'Choose a destination' :
    missingPhotos || invalidPhoto || photoRatio === 0 ? 'Check your photos' :
    type === 'PHOTO' && !photos.length ? 'Select at least one photo' :
    videoFormat && fileError ? 'Check your video file' :
    videoFormat && !video ? 'Add a video' : '';
  const captionIssue = overLimit.length || draftTooLong ? 'Shorten the caption' :
    type === 'TEXT' && !tracking.facebooklinkpreview && !facebookText.trim() ? 'Add a Facebook message' :
    currentCampaign?.archived ? 'Change the archived campaign' : '';
  const issueStep = mediaIssue ? 0 : captionIssue ? 1 : 2;
  const reviewHint = mediaIssue || captionIssue || (lateStay ? 'Schedule on or before check-in' :
    !timing.valid || (replacement && !timing.later) ? 'Check publishing time' :
    drafts.stale || scheduleChanged ? 'Check the original post or draft' : 'Check post details');

  function goToStep(index: number) {
    setStep(index);
    editor.current?.querySelector('video')?.pause();
    requestAnimationFrame(() => {
      steps.current?.querySelector<HTMLButtonElement>('[aria-current="step"]')?.focus({ preventScroll: true });
      steps.current?.scrollIntoView({ block: 'start' });
    });
  }

  function selectPhotos(next: PropertyImage[]) {
    setPhotos(next);
    setPhotoRatio(undefined);
    if (next.length <= 1 || !carousel) setFraming('FIT');
  }

  function attachVideo(file?: File) {
    if (!file) return;
    if (video && !validVideoFile(file)) {
      if (fileInput.current) fileInput.current.value = '';
      modal.warning({ title: 'Video unchanged', content: 'Choose a non-empty MP4 or MOV file up to 24 MB. Your previous video is still attached.' });
      return;
    }
    selectVideo(file);
  }

  function selectVideo(file?: File, sources: PropertyImage[] = []) {
    setVideo(undefined);
    if (videoFormat) setMissingPhotos(0);
    setFileError('');
    if (!file) {
      if (fileInput.current) fileInput.current.value = '';
      return;
    }
    if (!validVideoFile(file)) {
      setFileError('Choose an MP4 or MOV file up to 24 MB.');
    } else {
      setVideo({ file, url: URL.createObjectURL(file), sources });
    }
  }

  async function changeFormat(next: SocialPostType) {
    if (type === next || busy || snapshot) return;
    const dropsVideo = next === 'PHOTO' || next === 'TEXT' || story || next === 'STORY';
    if (photos.length || (video && dropsVideo)) {
      const confirmed = await modal.confirm({
        title: 'Switch to ' + (next === 'PHOTO' ? 'Photos' : formats[next].name) + '?',
        content: photos.length
          ? 'This clears the selected photos and their order. Your gallery is unchanged.'
          : 'This removes the attached video from the editor. Save a draft first to keep it.',
        okText: 'Switch format', cancelText: 'Keep editing',
      });
      if (!confirmed) return;
    }
    setStoryMode(null);
    setType(next);
    if (next === 'TEXT') setInstagram(null);
    if (next !== 'PHOTO') {
      selectPhotos([]);
      setMissingPhotos(0);
    }
    if (dropsVideo) selectVideo();
  }

  function restore(draft?: SavedSocialDraft, images: PropertyImage[] = [], file?: File) {
    setStep(0);
    setPreviewPlatform('INSTAGRAM');
    review.reset();
    publish.reset();
    setNotice('');
    setType(draft?.type ?? 'PHOTO');
    setCaptions({ caption: draft?.caption ?? '', instagramcaption: draft?.instagramcaption, facebookcaption: draft?.facebookcaption });
    setCampaignid(draft?.campaignid ?? '');
    setStay(draft?.stay ?? null);
    setPhotos(draft?.type === 'PHOTO' ? images : []);
    setPhotoRatio(undefined);
    setFraming(draft?.instagramframing ?? 'FIT');
    setInstagram(draft?.instagramid ?? null);
    setFacebook(draft?.facebookid ?? null);
    setLinkInstagram(!!draft?.instagramtracking);
    setLinkFacebook(!!draft?.facebooktracking);
    setStoryMode(draft?.type === 'STORY' && draft.instagramid ? draft.instagramassisted ?? null : null);
    setUseCard(draft?.stay?.staycampaignid && draft.facebooktracking ? !!draft.facebooklinkpreview : null);
    timing.change(draft?.publishlocal ?? null);
    if (fileInput.current) fileInput.current.value = '';
    selectVideo(file, images);
    setMissingPhotos((draft?.imageids.length ?? 0) - images.length);
    setCreatorOpen(false);
    setCreatorKey(value => value + 1);
  }

  // Opening a notification must leave the unsaved composer mounted.
  const followAlert = useEffectEvent(() => {
    if (busy || snapshot) return;
    const hash = window.location.hash;
    if (hash === '#social-accounts') {
      if (accountsPanel.current) accountsPanel.current.open = true;
      showEditor();
      return;
    }
    const inquiry = /^#social-inquiry-([a-f0-9]{64})$/.exec(hash);
    if (inquiry) {
      setInquiryTarget(previous => ({ id: inquiry[1], sequence: (previous?.sequence ?? 0) + 1 }));
      setSection('Inbox');
      navigation.current?.scrollIntoView({ block: 'start' });
      return;
    }
    const match = /^#social-(calendar|history)-(\d{1,15})-([a-f0-9-]{36})$/i.exec(hash);
    if (!match) return;
    campaigns.setFilter('');
    setTarget(previous => ({ time: Number(match[2]), id: match[3], key: (previous?.key ?? 0) + 1 }));
    setSection(match[1] === 'history' ? 'History' : 'Calendar');
    navigation.current?.scrollIntoView({ block: 'start' });
  });
  useEffect(() => {
    const go = () => followAlert();
    const frame = requestAnimationFrame(go);
    window.addEventListener('hashchange', go);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', go);
    };
  }, []);

  async function canReplace() {
    if (busy || snapshot) return false;
    if (!drafts.dirty) return true;
    return await modal.confirm({
      title: 'Replace the unsaved post?', zIndex: 1200,
      content: 'This will discard your unsaved edits. Any version already saved in Drafts will stay there.',
      okText: 'Discard edits', cancelText: 'Keep editing', okButtonProps: { danger: true },
    });
  }

  function showEditor() {
    setSection('Create post');
    navigation.current?.scrollIntoView({ block: 'start' });
  }

  async function startOn(value: string | null, campaign?: string) {
    if (!await canReplace()) return;
    drafts.reset();
    const selected = campaigns.list.data?.find(item => item.id === (campaign ?? campaigns.filter));
    if (selected && !selected.archived) setCampaignid(selected.id);
    if (campaign) campaigns.setFilter(campaign);
    timing.change(value);
    if (value) setCalendarDate({ date: value.slice(0, 10), filter: campaigns.filter });
    showEditor();
  }

  async function editDraft(draft: SavedSocialDraft) {
    if (draft.id === drafts.active?.id && draft.version === drafts.active.version) {
      showEditor();
      return;
    }
    if (await canReplace() && await drafts.open(draft)) showEditor();
  }

  async function duplicate(item: SocialPost | SavedSocialDraft) {
    if (!await canReplace() || !await drafts.copy(item)) return false;
    showEditor();
    setNotice('Copy saved as a separate draft. Choose a publishing time and review it before approval.');
    return true;
  }

  async function changePost(post: SocialPost, action: 'EDIT' | SocialPlatform) {
    if (!await canReplace() || !await drafts.copy(post, action)) return;
    showEditor();
  }

  function submitReview() {
    if (!canReview || busy || !timing.validate()) return;
    setNotice('');
    setVerifiedAbsent(false);
    setMediaCheck(type === 'TEXT' ? '' : null);
    setFacebookCheck((frame || carouselFrame) && facebook ? null : '');
    publish.reset();
    review.mutate({ type, stay, ...tracking, caption: captions.caption, postchange: change,
      instagramcaption: instagram ? captions.instagramcaption : null,
      facebookcaption: facebook ? captions.facebookcaption : null,
      campaignid: campaignid || null, imageid: photo?.id, video: video?.file, instagram, facebook,
      scheduledat: timing.instant,
      sourceimageids: video?.sources.length ? video.sources.map(item => item.id) : undefined,
      imageids: carousel ? photos.map(item => item.id) : undefined,
      instagramframing: frame || carouselFrame ? framing : undefined });
  }

  function approve() {
    if (!snapshot || busy || !checked || !timing.validate()) return;
    publish.mutate({ id: snapshot.id, video: video?.file, scheduledat: requestedTime, draft: drafts.active, verifiedabsent: verifiedAbsent }, {
      onSuccess: ({ post, draftNotice }) => {
        drafts.reset();
        if (post.instagramassisted && post.instagramresolution === 'READY') {
          campaigns.setFilter('');
          setTarget(previous => ({ time: post.approvedat!, id: post.id, key: (previous?.key ?? 0) + 1 }));
          setSection('History');
          navigation.current?.scrollIntoView({ block: 'start' });
          if (draftNotice) modal.warning({ title: 'Story prepared', content: draftNotice });
          return;
        }
        const confirmation = post.scheduledat != null && !post.startedat
          ? (replacement ? 'Original schedule replaced. ' : '') + (post.instagramassisted
            ? `Instagram reminder set for ${villaTime(post.scheduledat)}. Check the admin bell.${post.facebookid ? ' Facebook is scheduled.' : ''}`
            : `Scheduled for ${villaTime(post.scheduledat)}. You can close the browser.`)
          : retry ? 'Retry approved for ' + retryName + ' only. Check History for the result.'
          : 'Approval recorded. Check History for each channel’s result.';
        setNotice(confirmation + draftNotice);
      },
    });
  }

  return (
    <>
      {context}
      <nav className={styles.tabs} aria-label="Social media" ref={navigation}>
        {sections.map(({ name, icon: Icon }) => <button type="button" key={name}
          aria-current={section === name ? 'page' : undefined} disabled={busy || !!snapshot}
          onClick={() => {
            if (name !== 'Create post') editor.current?.querySelector('video')?.pause();
            if (name === 'Campaigns') void campaigns.list.refetch();
            drafts.clearError();
            setTarget(undefined);
            setInquiryTarget(undefined);
            setSection(name);
          }}>
          <Icon size={16} /> {name}{name === 'Create post' && drafts.dirty && <span aria-label="Unsaved edits">•</span>}
        </button>)}
      </nav>
      {scheduledStays.length > 0 && health.isError && <p className={styles.warning} role="alert">
        Could not check scheduled stays. Availability will be checked again before sending.
      </p>}
      {atRisk.map(post => <div key={post.id} className={styles.warning} role="alert">
        <strong>Scheduled for {villaTime(post.scheduledat)} · {stayLabel(post.stay!)}</strong>
        <p>The dates, price or campaign changed. Delivery will stop if the stay still differs at send time.</p>
        <Button type="button" size="sm" variant="outline" disabled={busy || !!snapshot} onClick={() => {
          campaigns.setFilter('');
          setTarget(previous => ({ time: post.scheduledat, id: post.id, key: (previous?.key ?? 0) + 1 }));
          setSection('Calendar');
        }}>Review in calendar</Button>
      </div>)}
      {section === 'Campaigns' && <CampaignManager villaid={villaid} create={id => startOn(null, id)} open={(target, campaign) => {
        campaigns.setFilter(campaign.id);
        setSection(target);
        navigation.current?.scrollIntoView({ block: 'start' });
      }} />}
      {section !== 'Create post' && section !== 'Campaigns' && section !== 'AI planner' && section !== 'Inbox' && <CampaignFilter />}
      <div hidden={section !== 'AI planner'}>
        <ContentPlanner villaid={villaid} accounts={accounts} active={section === 'AI planner'}
          suggestion={suggestion} clearSuggestion={() => setSuggestion(undefined)}
          drafts={drafts.list.data} onEdit={editDraft} opening={drafts.busy} openError={drafts.error} />
      </div>
      {section === 'Inbox' && <SocialInbox key={JSON.stringify([accounts.instagramid, accounts.facebookid, inquiryTarget])}
        villaid={villaid} accounts={accounts} initialInquiry={inquiryTarget?.id} />}
      {section === 'Analytics' && <SocialAnalytics villaid={villaid} accounts={accounts}
        report={report} onReport={setReport} onPlan={idea => {
          setSuggestion(idea);
          setSection('AI planner');
          navigation.current?.scrollIntoView({ block: 'start' });
        }} />}
      {(section === 'Calendar' || section === 'History') && <ContentCalendar key={target?.key} target={target} villaid={villaid} history={section === 'History'} accounts={accounts}
        initialDate={section === 'Calendar' && calendarDate?.filter === campaigns.filter ? calendarDate.date : undefined}
        drafts={drafts} refreshPosts={refreshPosts} onCreate={startOn} onEdit={editDraft} onDuplicate={duplicate} onChangePost={changePost} />}
      <div ref={editor} hidden={section !== 'Create post'} className={styles.editor}>
        <details ref={accountsPanel} className={styles.settings} open={!accounts.instagramid && !accounts.facebookid}>
          <summary>Account settings · {[accounts.instagramid && 'Instagram', accounts.facebookid && 'Facebook'].filter(Boolean).join(' & ') || 'Connect an account'}</summary>
          <SocialAccountsPanel villaid={villaid} />
        </details>
        {!accounts.instagramid && !accounts.facebookid && <p className={styles.warning}>
          Add a social account above to enable publishing.
        </p>}
        <nav className={styles.steps} ref={steps} aria-label="Create post steps">
          {stepNames.map((name, index) => <button key={index} type="button" disabled={busy || !!snapshot}
            aria-current={index === step ? 'step' : undefined} onClick={() => goToStep(index)}>
            <span>{index + 1}</span>{name}
          </button>)}
        </nav>
        <div className={styles.columns} data-step={step}>
          <Card>
            <CardContent className={styles.editor}>
              <div className={styles.composerHeading}>
                <CardTitle>{changeTitle ?? (drafts.active ? 'Edit draft' : 'New post')}</CardTitle>
                <DraftControls editor={drafts} disabled={busy || !!snapshot} onDuplicate={duplicate} />
              </div>
              {drafts.active?.plannote && <div className={styles.planNote}>
                <strong>Private production notes</strong><p dir="auto">{drafts.active.plannote}</p>
                <small>Review captions, booking links and media before approving.</small>
              </div>}
              {change && <div className={styles.warning}>
                {scheduleChanged ? <>The original schedule changed or sending started. Check Calendar and History before continuing.</> :
                  replacement ? <>The original is scheduled for <strong>{original}</strong>. Saving this draft leaves it active.
                  Approve the replacement before sending starts.</> :
                  <>Only <strong>{retryName}</strong> will receive this retry of the post from {original}.
                    {videoFormat && !video && ' The original video is no longer stored. Attach it again or create a new one.'}
                    {change.unconfirmed && ' Check the account first. The post may already be live.'}</>}
              </div>}
              {!drafts.stale && (drafts.active || drafts.dirty) && <small role="status">
                {drafts.dirty ? 'Unsaved changes' : drafts.active && 'Draft saved · ' + villaTime(drafts.active.updatedat)}
              </small>}
              {drafts.stale && <p role="alert" className={styles.warning}>
                This draft changed or was deleted elsewhere. Open Drafts for the latest version{change ? ' or reopen the original post.' : ', or save your edits as a new draft.'}
              </p>}
              <fieldset disabled={busy || !!snapshot} className={styles.controls}>
                <section className={styles.stage} data-stage="0" aria-label="Media and destinations">
                  <div className={styles.formats} role="group" aria-label="Post format">
                    {(Object.keys(formats) as SocialPostType[]).map(key => {
                      const { icon: Icon, name } = formats[key];
                      return <button key={key} type="button" aria-pressed={type === key} disabled={retry === 'INSTAGRAM' && key === 'TEXT'} onClick={() => changeFormat(key)}>
                        <Icon size={16} /> {key === 'PHOTO' ? 'Photos' : name}
                      </button>;
                    })}
                  </div>
                  <fieldset>
                    <legend>Publish to</legend>
                    <div className={styles.channels}>
                      <label>
                        <input type="checkbox" checked={instagram} disabled={!!retry || type === 'TEXT' || !accounts.instagramid}
                          onChange={e => setInstagram(e.target.checked ? accounts.instagramid : null)} />
                        <Instagram size={18} />
                        <span>Instagram<small>{type === 'TEXT' ? 'Requires media' : accounts.instagramid || 'Not configured'}</small></span>
                      </label>
                      <label>
                        <input type="checkbox" checked={facebook} disabled={!!retry || !accounts.facebookid}
                          onChange={e => setFacebook(e.target.checked ? accounts.facebookid : null)} />
                        <Facebook size={18} />
                        <span>Facebook Page<small>{accounts.facebookid || 'Not configured'}</small></span>
                      </label>
                    </div>
                  </fieldset>
                  {changedAccount && <p role="alert" className={styles.warning}>
                    {retry ? 'Reconnect the original account before retrying.' : 'A saved account is no longer connected. Check the destinations before saving or reviewing.'}
                  </p>}
                  {missingPhotos > 0 && <div role="alert" className={styles.warning}>
                    <p>{missingPhotos === 1 ? 'One saved photo is' : missingPhotos + ' saved photos are'} no longer available. Check the remaining selection.</p>
                    <Button type="button" variant="outline" size="sm" onClick={() => setMissingPhotos(0)}>Remove unavailable photos</Button>
                  </div>}
                  {type === 'PHOTO' && <GalleryPhotos key={creatorKey} villaid={villaid} photos={photos} onChange={selectPhotos} disabled={busy || !!snapshot} />}
                  {invalidPhoto && <p role="alert" className={styles.error}>Instagram requires JPEG photos. Remove any other formats from the selection.</p>}
                  {photo && photoRatio === 0 && <p role="alert" className={styles.error}>Could not load this photo. Choose another one.</p>}
                  {(frame || carouselFrame) && <fieldset className={styles.framing}>
                    <legend>Instagram framing · {carouselFrame ? 'Square carousel' : frame === '4 / 5' ? '4:5 portrait' : '1.91:1 landscape'}</legend>
                    <div className={styles.channels}>
                      <label>
                        <input type="radio" name="framing" checked={framing === 'FIT'} onChange={() => { setFraming('FIT'); setPreviewPlatform('INSTAGRAM'); }} />
                        <span>Fit<small>Keep the whole photo with white borders</small></span>
                      </label>
                      <label>
                        <input type="radio" name="framing" checked={framing === 'CROP'} onChange={() => { setFraming('CROP'); setPreviewPlatform('INSTAGRAM'); }} />
                        <span>Crop<small>Fill the frame from the center</small></span>
                      </label>
                    </div>
                  </fieldset>}
                  {story && <>
                    <Button type="button" variant="outline" onClick={() => setCreatorOpen(true)}>
                      <CircleDashed size={16} /> Create a Story from gallery photos
                    </Button>
                    <small>One vertical video per selected account. Stories disappear after 24 hours and stay off the feed.
                      Instagram requires a Business account. Add text inside the creator.</small>
                  </>}
                  {type === 'REEL' && <Button type="button" variant="outline" onClick={() => setCreatorOpen(true)}>
                    <Clapperboard size={16} /> Create a Reel from gallery photos
                  </Button>}
                  {videoFormat && drafts.active && !video && <p className={styles.warning}>
                    This draft has no video. Add a video before reviewing.
                  </p>}
                  {videoFormat && <label className={styles.upload}>
                    {story ? 'Or upload a finished Story · 9:16, 3–60 seconds' : type === 'REEL' ? 'Or upload a finished Reel' : 'Video file'}
                    <input ref={fileInput} type="file" accept="video/mp4,video/quicktime,.mp4,.mov"
                      onChange={e => attachVideo(e.target.files?.[0])} />
                    <small>MP4 or MOV up to 24 MB. Saving a draft uploads a private copy. A private thumbnail stays with the post.
                      {(story || type === 'REEL') && ' Drafts keep the finished video. Save a project in the creator to edit your timeline later.'}</small>
                    {fileError && <span role="alert" className={styles.error}>{fileError}</span>}
                    {instagram && !story && <small>Instagram publishes videos as Reels and shares them to the feed.</small>}
                  </label>}
                  {videoFormat && (video || fileError) && <div className={styles.heading}>
                    <small>{video?.file.name}{video?.sources.length ? ' · ' + video.sources.length + (video.sources.length === 1 ? ' linked gallery photo' : ' linked gallery photos') : ''}</small>
                    <Button type="button" size="sm" variant="outline" onClick={() => selectVideo()}>Remove video</Button>
                  </div>}
                </section>
                <section className={styles.stage} data-stage="1" aria-label="Caption and campaign">
                  <details key={'campaign-' + creatorKey} className={styles.settings} open={!!campaignid || !!stay || story}>
                    <summary>Campaign & stay{stay ? ' · ' + stayLabel(stay) : currentCampaign ? ' · Selected' : ' · Optional'}</summary>
                    <div className={styles.editor}>
                      <CampaignField value={campaignid} onChange={setCampaignid} date={timing.value?.slice(0, 10)} />
                      <StayPicker villaid={villaid} stay={stay} onChange={next => {
                        if (next?.staycampaignid !== stay?.staycampaignid) {
                          setUseCard(null);
                          if (next?.staycampaignid) setStoryMode(null);
                          else if (assisted) setStoryMode(true);
                        }
                        setStay(next);
                        if (next && !stay && !story) setLinkFacebook(true);
                      }} onInsert={story ? undefined : text => setCaptions(previous => ({
                        ...previous, caption: appendText(previous.caption, text),
                      }))} />
                      {stay && !story && <small>Check the dates and total in your caption. Each destination has its own tracked link.
                        You can copy each channel’s link from History after publishing.</small>}
                    </div>
                  </details>
                  {story && instagram && <fieldset className={styles.storyMode}>
                    <legend>Instagram Story publishing</legend>
                    <div className={styles.channels}>
                      <label>
                        <input type="radio" name="storyMode" checked={assisted} onChange={() => setStoryMode(true)} />
                        <span>Assisted<small>Finish in Instagram with a clickable Link sticker.</small></span>
                      </label>
                      <label>
                        <input type="radio" name="storyMode" checked={!assisted} onChange={() => setStoryMode(false)} />
                        <span>Fully automatic<small>Publish directly without a clickable sticker.</small></span>
                      </label>
                    </div>
                    {assisted && <small>After approval, use History to download the video and copy your tracked
                      {stay?.staycampaignid ? ' campaign' : ' booking'} link. Scheduled reminders appear in the admin notification bell.
                      The private video is available for seven days from the reminder.</small>}
                    {facebook && <small>Facebook publishes automatically in either mode.</small>}
                    {assisted && stay?.staycampaignid && !video && <Button type="button" variant="outline"
                      onClick={() => setCreatorOpen(true)}>Create a Story with “Book this stay”</Button>}
                  </fieldset>}
                  {!story && <PlatformCaptionEditor onPreview={setPreviewPlatform} key={creatorKey} villaid={villaid} type={type} photos={gallerySelection}
                    captions={captions} onChange={setCaptions} disabled={busy || !!snapshot}
                    instagram={instagram} facebook={facebook} goal={currentCampaign?.goal} stayBrief={stay ? stayBrief(stay) : undefined} />}
                  {!story && (instagram || facebook) && <fieldset>
                    <legend>Booking links</legend>
                    <div className={styles.channels}>
                      {instagram && <label>
                        <input type="checkbox" checked={linkInstagram} onChange={e => setLinkInstagram(e.target.checked)} />
                        <Instagram size={18} /><span>Instagram<small>Plain text in caption</small></span>
                      </label>}
                      {facebook && <label>
                        <input type="checkbox" checked={linkFacebook} onChange={e => setLinkFacebook(e.target.checked)} />
                        <Facebook size={18} /><span>Facebook<small>{tracking.facebooklinkpreview ? 'Clickable campaign card' : 'URL in caption'}</small></span>
                      </label>}
                    </div>
                    {cardAvailable && <div className={styles.channels}>
                      <label>
                        <input type="checkbox" checked={tracking.facebooklinkpreview} onChange={e => setUseCard(e.target.checked)} />
                        <span>Use a clickable Facebook card<small>Replaces the caption URL and any Facebook photo upload.</small></span>
                      </label>
                    </div>}
                    {tracking.facebooklinkpreview && type === 'PHOTO' && <small>
                      Facebook uses your selection if the Page can customize previews. Otherwise it shows one card with the campaign cover.
                    </small>}
                    {facebook && linkFacebook && stay?.staycampaignid && photos.length > 5 && type === 'PHOTO' &&
                      <small>Choose up to five photos to enable clickable Facebook cards.</small>}
                    {instagram && <small>Instagram caption URLs are plain text. Copy the tracked link for a Story sticker,
                      profile or the app’s Add link option if available.</small>}
                  </fieldset>}
                  {overLimit.length > 0 && <p role="alert" className={styles.error}>
                    Shorten the text for {overLimit.join(' and ')} to 2,200 characters per platform.
                  </p>}
                  {type === 'TEXT' && facebook && !tracking.facebooklinkpreview && !facebookText.trim() && <small>Facebook text posts need a message.</small>}
                </section>
                <section className={styles.stage} data-stage="2" aria-label="Publishing time">
                  {retry ? <small>{assisted ? 'Prepare the Story after retry approval.' : 'Publish now · Only after you review and approve the retry.'}</small> :
                    <PublishingTime assisted={assisted} timing={timing} villaid={villaid} instagram={instagram} facebook={facebook} replacement={replacement} />}
                  {lateStay && <p role="alert" className={styles.error}>Schedule this post on or before check-in.</p>}
                  {assisted && <small>Instagram waits for you to share the Story{timing.later ? ' after the in-app reminder' : ''}.
                    {facebook && ' Facebook publishes automatically at the selected time.'}</small>}
                  {timing.later && !assisted && <small>Publishing starts at the selected time. Meta may take a few minutes to finish.
                    If the server misses the time by more than an hour, the post will be marked failed.
                    {videoFormat && ' Approval saves a private copy of the video until sending starts or you cancel.'}</small>}
                </section>
              </fieldset>
              {draftTooLong && <p role="alert" className={styles.error}>Drafts allow up to 10,000 characters per caption.</p>}
            </CardContent>
          </Card>
          <div className={styles.live} ref={preview} tabIndex={-1}>
            <Card>
              <CardContent className={styles.editor}>
                <div className={styles.composerHeading}>
                  <CardTitle>Live preview</CardTitle>
                  <Button className={styles.mobile} type="button" size="sm" variant="outline"
                    onClick={() => goToStep(step)}>Back to edit</Button>
                  <div className={styles.previewTabs} role="group" aria-label="Preview destination">
                    {instagram && <button type="button" aria-pressed={previewInstagram} onClick={() => setPreviewPlatform('INSTAGRAM')}>
                      <Instagram size={15} /> Instagram
                    </button>}
                    {facebook && <button type="button" aria-pressed={previewFacebook} onClick={() => setPreviewPlatform('FACEBOOK')}>
                      <Facebook size={15} /> Facebook
                    </button>}
                  </div>
                </div>
                {previewInstagram && story && <small>{assisted ? 'Assisted · Add the Link sticker in Instagram' : 'Automatic · No Link sticker'}</small>}
                {video && <small>{video.file.name} · {(video.file.size / 1048576).toFixed(1)} MB</small>}
                {carousel ? <CarouselPreview key={photos.map(item => item.id).join(',')}
                  urls={photos.map(item => item.resizedlargefile.url)} framing={previewInstagram ? framing : undefined} />
                  : <Preview key={creatorKey + '-' + photo?.id} type={type} image={photo?.resizedlargefile.url} video={video?.url}
                    onRatio={setPhotoRatio} frame={previewInstagram ? frame : undefined} framing={framing} />}
                {previewFacebook && tracking.facebooklinkpreview && <strong>Facebook · Clickable stay campaign</strong>}
                {!story && <PostCaptions captions={captions} instagram={previewInstagram} facebook={previewFacebook} />}
                {carousel && previewFacebook && !tracking.facebooklinkpreview && <small>Facebook uses the original photos in the selected order and chooses the layout.</small>}
                {previewInstagram && carousel && <small>Square carousel · {framing === 'FIT' ? 'Fit' : 'Center crop'}</small>}
                {(previewInstagram ? tracking.instagramtracking : previewFacebook && tracking.facebooktracking && !tracking.facebooklinkpreview) &&
                  <small>The tracked booking URL will appear in review.</small>}
                {frame && <small>The gallery photo stays unchanged.{facebook && !tracking.facebooklinkpreview && ' Facebook will use the full original photo.'}</small>}
                <small>{assisted ? 'You’ll add the sticker and share in Instagram yourself.' :
                  'Only your approval sends this post. Each platform may display it differently.'}</small>
              </CardContent>
            </Card>
          </div>
        </div>
        <div className={styles.dock}>
          <div className={styles.composeActions}>
            <div className={styles.summary}>
              <strong>{timing.later ? timing.instant != null && timing.valid ? villaTime(timing.instant) : 'Choose a future time' : assisted ? 'Prepare after approval' : 'Publish after approval'}</strong>
              <small aria-live="polite">
                {canReview ? 'Drafts stay private until approval.' : reviewHint}
                {!canReview && issueStep !== step && <button type="button" className={styles.fixStep}
                  onClick={() => goToStep(issueStep)}>Go to {stepNames[issueStep]}</button>}
              </small>
            </div>
            <Button className={styles.mobile} type="button" variant="outline" onClick={() => {
              preview.current?.focus({ preventScroll: true });
              preview.current?.scrollIntoView({ block: 'start' });
            }}>Preview</Button>
            <Button type="button" variant="outline" disabled={!!(change && drafts.stale) || !!(retry && changedAccount) || (!drafts.dirty && !drafts.stale) || busy || !!snapshot || !!fileError || !!missingPhotos || draftTooLong}
              onClick={() => { setNotice(''); drafts.saveDraft(); }}>
              <Save size={16} /> {drafts.saving ? 'Saving…' : drafts.stale && !change ? 'Save as new draft' : drafts.active ? 'Update draft' : 'Save draft'}
            </Button>
            {step < 2 && <Button className={styles.mobile} type="button" disabled={busy || !!snapshot}
              onClick={() => goToStep(step + 1)}>Next · {stepNames[step + 1]}</Button>}
            <Button className={step < 2 ? styles.desktop : undefined} type="button" disabled={!canReview || busy || !!snapshot} onClick={submitReview}>
              {review.isPending ? 'Preparing review…' : replacement ? 'Review replacement' : retry ? 'Review retry' : timing.later ? 'Review scheduled post' : 'Review post'}
            </Button>
          </div>
          {(review.error || drafts.saveError || notice) && <div className={styles.feedback}>
            {review.error && <p role="alert" className={styles.error}>{errorText(review.error, 'Could not prepare this review. Nothing was sent.')}</p>}
            {drafts.saveError && <p role="alert" className={styles.error}>{drafts.saveError}</p>}
            {notice && <p role="status">{notice}</p>}
          </div>}
        </div>
      </div>
      {(story || type === 'REEL') && <ReelCreator bookingPrompt={assisted && !!stay?.staycampaignid} story={story} key={type + creatorKey} villaid={villaid} open={creatorOpen}
        close={() => setCreatorOpen(false)} onUse={(file, sources) => {
          if (fileInput.current) fileInput.current.value = '';
          selectVideo(file, sources);
          setCreatorOpen(false);
        }} />}
      {snapshot && <Modal open {...publishingDialog} title={replacement ? 'Review replacement' : retry ? 'Review retry' : requestedTime != null ? 'Review scheduled post' : requested?.instagramassisted ? 'Review assisted Story' : 'Review before publishing'} onCancel={() => review.reset()}
        closable={!publish.isPending} keyboard={!publish.isPending} maskClosable={false}
        footer={<div className={styles.actions}>
          {publish.error && <p role="alert" className={styles.error}>{errorText(publish.error,
            'Submission could not be confirmed. Check Calendar and History before creating another post.')}</p>}
          <Button variant="outline" disabled={publish.isPending} onClick={() => review.reset()}>Back to edit</Button>
          <Button disabled={publish.isPending || publish.isError || !checked} onClick={approve}>
            {requestedTime != null ? <CalendarClock size={15} /> : <Send size={15} />}
            {publish.isPending ? 'Submitting…' : replacement ? 'Approve & replace schedule' : requested?.instagramassisted
              ? requestedTime != null ? (snapshot.facebookid ? 'Schedule Facebook & reminder' : 'Set Story reminder')
                : snapshot.facebookid ? 'Publish Facebook & prepare Story' : 'Prepare Instagram Story'
              : retry ? 'Approve & retry now' : requestedTime != null ? 'Approve & schedule' : 'Approve & publish now'}
          </Button>
        </div>}>
        <div className={styles.review}>
          {wrongChange && <p role="alert" className={styles.error}>The original post was not confirmed. Go back and review again.</p>}
          {scheduleChanged && <p role="alert" className={styles.error}>The schedule has changed. Close this review and check Calendar or History.</p>}
          {replacement && !scheduleChanged && <p className={styles.warning}>Approval replaces the schedule from {original}. Only the updated post below will be queued.</p>}
          {retry && <p>Retry the post from {original} on {retryName} only.</p>}
          {change?.unconfirmed && <label className={styles.verify}>
            <input type="checkbox" checked={verifiedAbsent} disabled={publish.isPending}
              onChange={event => setVerifiedAbsent(event.target.checked)} />
            I checked {retryName} and confirmed the original post is absent. I understand retrying could create a duplicate.
          </label>}
          {requestedTime != null && <ScheduleTime instant={requestedTime} />}
          {snapshot.campaignid && <div>Private campaign · <CampaignTag id={snapshot.campaignid} /></div>}
          {snapshot.stay && <div className={styles.planNote}>
            <strong>Promoted stay · {stayLabel(snapshot.stay)}</strong>
            <small>{snapshot.stay.staycampaignid ? 'Direct stay campaign' : 'Availability for these dates'} ·
              Dates and total will be checked again before publishing.</small>
            {snapshot.type !== 'STORY' && !snapshot.facebooktracking && !snapshot.instagramtracking && <small>No caption URL selected.</small>}
          </div>}
          {wrongCaptions && <p role="alert" className={styles.error}>
            The server did not confirm the format, publishing mode, destinations, stay or captions. Go back and review again.
          </p>}
          {wrongCampaign && <p role="alert" className={styles.error}>The campaign was not confirmed. Go back and review again.</p>}
          {requested?.instagramassisted ? <div className={styles.planNote}>
            <strong>Instagram · Assisted</strong>
            <p>Nothing will be posted automatically to Instagram. {requestedTime != null
              ? 'Check the admin bell at the scheduled time.' : 'After approval, open the prepared video in History.'}
              {' '}Add the Link sticker and share in Instagram. The private download expires in seven days.</p>
            {snapshot.facebookid && <strong>Facebook will publish automatically {requestedTime != null ? 'at the scheduled time' : 'on approval'}.</strong>}
          </div> : <p>{requestedTime != null ? 'At this time, publishing will start on the following accounts.' : 'This will be public on the following accounts.'}</p>}
          <Destinations post={snapshot} />
          {!!risks.length && <p className={styles.warning} role="alert">
            Check account health for {risks.join(' and ')} before approving. Access may be limited or expire before delivery.
          </p>}
          {snapshot.type === 'STORY' && !requested?.instagramassisted && <small>Automatic delivery does not include a Link sticker. One Story per account. Only the text in this video will appear. No feed post will be created.</small>}
          {wrongStoryLink ? <p role="alert" className={styles.error}>
            The Instagram booking link could not be verified. Go back and review the Story again.
          </p> : <PostCaptions captions={snapshot} instagram={!!snapshot.instagramid} facebook={!!snapshot.facebookid} />}
          {wrongTime || !timing.valid ? <p role="alert" className={styles.error}>
            {wrongTime ? 'The server did not confirm the requested publishing time. Approval is blocked.'
              : 'The publishing time has passed. Go back and choose a future time.'}
          </p> : missingSlides ? <p role="alert" className={styles.error}>
            The review did not include every selected photo in order. Go back and review again.
          </p> : missingFrame ? <p role="alert" className={styles.error}>
            The server did not return the selected Instagram framing. Publishing is paused until the framed photo can be reviewed.
          </p> : <>
            {slides?.length ? <>
              {snapshot.instagramid && <>
                <strong>Instagram carousel · {snapshot.instagramframing === 'CROP' ? 'Center crop' : 'Fit'}</strong>
                <CarouselPreview urls={slides.map(item => item.instagramimageurl!)}
                  framing={snapshot.instagramframing ?? 'FIT'} onCheck={setMediaCheck} />
              </>}
              {snapshot.facebookid && <>
                <strong>Facebook · {slides.length} {snapshot.facebooklinkpreview ? 'requested card images' : 'original photos'}</strong>
                <CarouselPreview urls={slides.map(item => item.imageurl)}
                  onCheck={snapshot.instagramid ? setFacebookCheck : setMediaCheck} />
              </>}
            </> : <>
              {requestedFrame && <strong>Instagram · {requestedFrame === 'FIT' ? 'Fit' : 'Center crop'}</strong>}
              <Preview type={snapshot.type} image={snapshot.instagramimageurl ?? snapshot.imageurl}
                video={video?.url} instagram={!!snapshot.instagramid} onCheck={setMediaCheck} />
              {requestedFrame && snapshot.facebookid && <>
                <strong>Facebook · {snapshot.facebooklinkpreview ? 'Requested card image' : 'Original photo'}</strong>
                <Preview type="PHOTO" image={snapshot.imageurl} onCheck={setFacebookCheck} />
              </>}
            </>}
            {(mediaCheck || facebookCheck) ? <p role="alert" className={styles.error}>{mediaCheck || facebookCheck}</p>
              : (mediaCheck === null || facebookCheck === null) && <p role="status">Checking media…</p>}
          </>}
        </div>
      </Modal>}
    </>
  );
}

export function SocialMediaPage() {
  const admin = authApi.getCurrentVillaAdminUser();
  const villaid = admin?.villa?.id ?? '';
  const { data, isLoading, isError, refetch } = useSocialPosts(villaid, admin?.id ?? '');
  if (!villaid || !admin) return <p>Sign in as a villa admin to manage social accounts.</p>;
  return (
    <div className={styles.page}>
      {isError && data && <p className={styles.error} role="alert">Could not refresh publishing details.
        <Button variant="outline" size="sm" onClick={() => refetch()}>Retry</Button></p>}
      {isLoading ? <p role="status">Loading publishing details…</p>
        : !data ? <>
          <SocialAccountsPanel key={villaid + admin.id} villaid={villaid} />
          <Button variant="outline" onClick={() => refetch()}>Retry loading publishing details</Button>
        </>
        : !data.owner ? <>
          <SocialAccountsPanel key={villaid + admin.id} villaid={villaid} />
          <p>Only the villa owner can review and publish social posts.</p>
        </> : <CampaignProvider key={villaid + admin.id} villaid={villaid}>
          <PublishingWorkspace villaid={villaid} accounts={data} refreshPosts={refetch} />
        </CampaignProvider>}
    </div>
  );
}
