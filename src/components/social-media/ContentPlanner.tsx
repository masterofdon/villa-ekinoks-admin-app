'use client';

import { useEffect, useRef, useState } from 'react';
import { Modal } from 'antd';
import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import Image from 'next/image';
import { CalendarDays, Check, KeyRound, Save, Sparkles } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { useCaptionKey, useContentPlanner } from '@/hooks/api';
import type { PlanFormat, PlannerSuggestion, PropertyImage, SavedSocialDraft, SaveSocialPlan, SocialCaptionKey,
  SocialPlanIdea, SocialPlanRequest, SocialPosts, SocialStay } from '@/types';
import { CaptionKeyEditor } from './CaptionKeyEditor';
import { GalleryPhotos } from './GalleryPhotos';
import { StayPicker, stayLabel } from './StayPicker';
import { villaInput } from './PublishingSchedule';
import { CampaignField, useCampaigns } from './SocialCampaigns';
import { appendText, captionLimit, textLength } from './socialText';
import styles from './ContentPlanner.module.css';

dayjs.extend(utc);

const formats: Record<PlanFormat, string> = {
  PHOTO: 'Photo', REEL: 'Reel', CAROUSEL: 'Carousel', STORY: 'Story', VIDEO: 'Video', TEXT: 'Text',
};
const languages = ['English', 'Turkish', 'German', 'Dutch', 'French', 'Spanish', 'Italian', 'Russian', 'Arabic'];
const tones = ['Warm', 'Elegant', 'Playful', 'Informative', 'Romantic'];
const formatKeys = Object.keys(formats) as PlanFormat[];
const dateFormat = 'YYYY-MM-DD';

type Row = { idea: SocialPlanIdea; selected: boolean; savedId?: string };
type Plan = Omit<SaveSocialPlan, 'ideas'> & {
  rows: Row[];
  photos: PropertyImage[];
  campaign?: string;
  language: string;
};
type Props = {
  villaid: string;
  accounts: SocialPosts;
  active: boolean;
  suggestion?: PlannerSuggestion;
  clearSuggestion: () => void;
  drafts?: SavedSocialDraft[];
  onEdit: (draft: SavedSocialDraft) => void;
  opening: boolean;
  openError: string;
};

function errorMessage(error: unknown, fallback: string) {
  if (isAxiosError(error) && [400, 422, 429, 502, 504].includes(error.response?.status ?? 0)
      && typeof error.response?.data?.message === 'string') return error.response.data.message;
  return fallback;
}

function availability(startdate: string, period: SocialPlanRequest['period'], time: string, now: string,
  busy: Set<string>, from?: string | null, until?: string | null) {
  const start = dayjs.utc(startdate);
  if (!startdate || !time || !start.isValid()) return [];
  const length = period === 'WEEK' ? 7 : start.add(1, 'month').diff(start, 'day');
  return Array.from({ length }, (_, i) => start.add(i, 'day').format(dateFormat))
    .filter(day => !busy.has(day) && day + 'T' + time > now && (!from || day >= from) && (!until || day <= until));
}

function problem(idea: SocialPlanIdea, selected: Row[], now: string, busy: Set<string>, stay?: SocialStay | null) {
  const day = idea.publishlocal.slice(0, 10);
  if (!idea.publishlocal || idea.publishlocal <= now) return 'Choose a future time in Istanbul.';
  if (stay && day.replace(/-/g, '') > stay.startdate) return 'Choose a time on or before check-in.';
  if (busy.has(day) || selected.some(row => row.idea !== idea && row.idea.publishlocal.startsWith(day))) {
    return 'This day already has a post or draft. Choose another day.';
  }
  if (!idea.title.trim() || !idea.direction.trim()) return 'Add a title and production notes.';
  if (idea.format !== 'STORY' && (!idea.caption.trim() || textLength(idea.caption) > captionLimit)) {
    return 'Enter a caption of up to 2,200 characters.';
  }
}

export function ContentPlanner({ villaid, accounts, active, drafts, onEdit, opening, openError, suggestion, clearSuggestion }: Props) {
  const key = useCaptionKey(villaid);
  const { generate, save } = useContentPlanner(villaid);
  const campaigns = useCampaigns();
  const [modal, context] = Modal.useModal();
  const [editingKey, setEditingKey] = useState<SocialCaptionKey>();
  const [now, setNow] = useState(() => villaInput(Date.now()));
  const [startdate, setStart] = useState(() => dayjs.utc(now.slice(0, 10)).add(1, 'day').format(dateFormat));
  const [period, setPeriod] = useState<SocialPlanRequest['period']>('WEEK');
  const [count, setCount] = useState(3);
  const [time, setTime] = useState('18:30');
  const [campaignid, setCampaign] = useState('');
  const [brief, setBrief] = useState('');
  const [stay, setStay] = useState<SocialStay | null>(null);
  const [language, setLanguage] = useState('English');
  const [tone, setTone] = useState<SocialPlanRequest['tone']>('Warm');
  const [hashtags, setHashtags] = useState(false);
  const [instagram, setInstagram] = useState(!!accounts.instagramid);
  const [facebook, setFacebook] = useState(!!accounts.facebookid);
  const [mix, setMix] = useState<PlanFormat[]>(['PHOTO', 'REEL', 'CAROUSEL']);
  const [visual, setVisual] = useState(false);
  const [photos, setPhotos] = useState<PropertyImage[]>([]);
  const [plan, setPlan] = useState<Plan>();
  const request = useRef<AbortController | null>(null);
  const results = useRef<HTMLDivElement>(null);
  const today = now.slice(0, 10);
  const campaign = campaigns.list.data?.find(item => item.id === campaignid);
  const ig = instagram && !!accounts.instagramid;
  const fb = facebook && !!accounts.facebookid;
  const rotation = mix.filter(format => format !== 'TEXT' || !ig).slice(0, count);
  const busy = generate.isPending || save.isPending || opening || !!editingKey;
  const occupied = new Set((accounts.scheduled ?? []).map(post => villaInput(post.scheduledat).slice(0, 10)));
  for (const draft of drafts ?? []) if (draft.publishlocal) occupied.add(draft.publishlocal.slice(0, 10));
  const free = availability(startdate, period, time, now, occupied, campaign?.startdate, campaign?.enddate)
    .filter(day => !stay || day.replace(/-/g, '') <= stay.startdate);
  const suggestedBrief = suggestion ? appendText(brief, suggestion.brief) : '';
  const instructions = brief.trim() || (stay ? 'Invite guests to book the selected stay with varied, specific calls to action.' : '');
  const preview = free.length >= count ? Array.from({ length: count }, (_, i) =>
    free[count === 1 ? 0 : Math.round(i * (free.length - 1) / (count - 1))]) : [];
  const valid = key.data?.configured && !key.isError && instructions && textLength(brief) <= 3000 && startdate >= today &&
    (ig || fb) && rotation.length > 0 && preview.length && (!visual || photos.length > 0) &&
    (!campaignid || (campaign && !campaign.archived));
  const selected = plan?.rows.filter(row => row.selected && !row.savedId) ?? [];
  const unsaved = plan?.rows.filter(row => !row.savedId) ?? [];
  const canSave = selected.length > 0 && selected.every(row => !problem(row.idea, selected, now, occupied, plan?.stay));

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setNow(villaInput(Date.now())), 15000);
    return () => window.clearInterval(timer);
  }, [active]);

  function run() {
    if (!valid || busy) return;
    const controller = new AbortController();
    request.current = controller;
    const chosen = visual ? photos : [];
    const settings = { stay, campaignid: campaignid || null, instagramid: ig ? accounts.instagramid : null,
      facebookid: fb ? accounts.facebookid : null, language, photos: chosen, campaign: campaign?.name };
    save.reset();
    generate.mutate({
      request: { stay, period, startdate, count, time, formats: rotation, brief: instructions, language, tone,
        hashtags, instagram: ig, facebook: fb, campaignid: settings.campaignid, imageids: chosen.map(photo => photo.id) },
      signal: controller.signal,
    }, { onSuccess: ideas => {
      setPlan({ ...settings, rows: ideas.map(idea => ({ idea, selected: false })) });
      requestAnimationFrame(() => results.current?.scrollIntoView({ block: 'start' }));
    } });
  }

  function generatePlan() {
    if (!unsaved.length) return run();
    modal.confirm({ title: 'Replace the current suggestions?',
      content: 'A new plan will replace unsaved ideas and edits if generation succeeds. Saved drafts stay in the calendar.',
      okText: 'Generate new plan', cancelText: 'Keep ideas', onOk: run });
  }

  function update(transform: (row: Row, index: number) => Row) {
    save.reset();
    setPlan(current => current && ({ ...current, rows: current.rows.map(transform) }));
  }

  function saveIdeas() {
    if (!plan || !canSave || busy) return;
    const { campaignid, instagramid, facebookid } = plan;
    save.mutate({ stay: plan.stay, campaignid, instagramid, facebookid, ideas: selected.map(row => row.idea) }, {
      onSuccess: saved => {
        const ids = new Map(saved.map(draft => [draft.publishlocal, draft.id]));
        setPlan(current => current && ({ ...current, rows: current.rows.map(row => row.selected ?
          { ...row, savedId: ids.get(row.idea.publishlocal), selected: false } : row) }));
      },
    });
  }

  return <div className={styles.layout}>
    {context}
    <Card>
      <CardContent className={styles.panel}>
        <div className={styles.bar}>
          <CardTitle>AI content planner</CardTitle>
          {key.data && !key.isError && <Button variant="outline" size="sm" disabled={busy} onClick={() => setEditingKey(key.data)}>
            <KeyRound size={14} /> {key.data.configured ? 'API key' : 'Add OpenAI key'}
          </Button>}
        </div>
        {key.isError && <p role="alert">Could not load AI settings. <button onClick={() => void key.refetch()}>Retry</button></p>}
        {key.data && !key.data.configured && <small>Add an OpenAI key for this villa to generate a plan.</small>}
        {editingKey && <CaptionKeyEditor villaid={villaid} current={editingKey} onClose={() => setEditingKey(undefined)} />}
        <fieldset className={styles.form} disabled={busy}>
          {suggestion && <section className={styles.idea} aria-label="Performance recommendation">
            <div className={styles.bar}>
              <strong>{suggestion.platform === 'INSTAGRAM' ? 'Instagram' : 'Facebook'} · {formats[suggestion.format]}</strong>
              <Button type="button" size="sm" variant="outline" onClick={clearSuggestion}>Dismiss</Button>
            </div>
            <b>{suggestion.title}</b>
            <p>{suggestion.brief}</p>
            <div className={styles.bar}>
              <Button type="button" size="sm" disabled={textLength(suggestedBrief) > 3000} onClick={() => {
                setBrief(suggestedBrief);
                clearSuggestion();
              }}>{brief.trim() ? 'Append to brief' : 'Use this brief'}</Button>
              <small>{textLength(suggestedBrief) > 3000 ? 'Shorten the brief to fit 3,000 characters.' :
                'Review the channels and formats below. Your current selections stay the same.'}</small>
            </div>
          </section>}
          <StayPicker villaid={villaid} stay={stay} onChange={next => {
            setStay(next);
            if (!next) return;
            const checkIn = dayjs.utc(next.startdate).format(dateFormat);
            const first = startdate > checkIn ? today : startdate;
            if (first !== startdate) setStart(first);
            const slots = availability(first, period, time, now, occupied, campaign?.startdate, campaign?.enddate)
              .filter(day => day <= checkIn);
            if (slots.length && slots.length < count) setCount(slots.length);
          }} />
          {stay && <small>The planner will promote these dates and the accommodation total. Posts must run by check-in.
            Facebook drafts include a booking link by default. Change it in the editor before approval.</small>}
          <div className={styles.period} role="group" aria-label="Planning period">
            {(['WEEK', 'MONTH'] as const).map(value => <button key={value} type="button" aria-pressed={period === value}
              onClick={() => { setPeriod(value); if (value === 'WEEK') setCount(Math.min(count, 7)); }}>
              {value === 'WEEK' ? 'One week' : 'One month'}
            </button>)}
          </div>
          <div className={styles.fields}>
            <label>Start date<input type="date" min={today} value={startdate} onChange={e => setStart(e.target.value)} /></label>
            <label>Posts<select value={count} onChange={e => setCount(Number(e.target.value))}>
              {Array.from({ length: period === 'WEEK' ? 7 : 12 }, (_, i) => <option key={i}>{i + 1}</option>)}
            </select></label>
            <label>Time · Istanbul<input type="time" value={time} onChange={e => setTime(e.target.value)} /></label>
          </div>
          <CampaignField value={campaignid} onChange={setCampaign} />
          {campaign?.goal && <small dir="auto">Campaign goal · {campaign.goal}</small>}
          <label className={styles.field}>What should this series cover?{stay && ' (optional)'}
            <textarea rows={4} dir="auto" value={brief} onChange={e => setBrief(e.target.value)}
              placeholder="A quiet week at the villa. Show morning coffee, the garden and sunset. Invite guests to ask about dates." />
            <small>{textLength(brief).toLocaleString()} / 3,000 · Include only verified facts and offers.</small>
          </label>
          <div className={styles.fields}>
            <label>Language<select value={language} onChange={e => setLanguage(e.target.value)}>
              {languages.map(value => <option key={value}>{value}</option>)}</select></label>
            <label>Tone<select value={tone} onChange={e => setTone(e.target.value as SocialPlanRequest['tone'])}>
              {tones.map(value => <option key={value}>{value}</option>)}</select></label>
          </div>
          <div className={styles.options}>
            <label><input type="checkbox" checked={ig} disabled={!accounts.instagramid}
              onChange={e => setInstagram(e.target.checked)} />Instagram</label>
            <label><input type="checkbox" checked={fb} disabled={!accounts.facebookid}
              onChange={e => setFacebook(e.target.checked)} />Facebook</label>
            <label><input type="checkbox" checked={hashtags} onChange={e => setHashtags(e.target.checked)} />Hashtags</label>
          </div>
          {!ig && !fb && <small>Select a connected channel. Manage accounts in Create post.</small>}
          <div className={styles.field}>
            <strong>Post formats</strong>
            <div className={styles.options}>
              {formatKeys.map(format => <button key={format} type="button" disabled={format === 'TEXT' && ig}
                aria-pressed={rotation.includes(format)} onClick={() => setMix(rotation.includes(format)
                  ? mix.filter(value => value !== format) : [format, ...mix.filter(value => value !== format)])}>
                {formats[format]}</button>)}
            </div>
            <small>{rotation.length ? 'Repeats in order · ' + rotation.map(format => formats[format]).join(' → ') :
              'Choose a format.'} {ig && 'Text is Facebook only.'}</small>
          </div>
          <label className={styles.check}><input type="checkbox" checked={visual} onChange={e => setVisual(e.target.checked)} />
            Use selected gallery photos</label>
          {visual && <GalleryPhotos planning villaid={villaid} photos={photos} onChange={setPhotos} disabled={busy} />}
        </fieldset>
        <small>Generate sends your brief, villa name, proposed dates, settings{stay && ', stay dates and total price'}{campaign && ', campaign name and goal'}
          {visual && ' and ' + photos.length + ' resized photo links'} to OpenAI. Leave out guest details. API charges may apply.</small>
        {(free.length < count || startdate < today) && <p className={styles.error} role="alert">
          {startdate < today ? 'Choose today or a later date.' :
            'Only ' + free.length + ' days available. Check the stay, campaign dates, time or number of posts.'}
        </p>}
        {generate.isError && <p role="alert" className={styles.error}>{errorMessage(generate.error, 'Could not generate the plan. Try again later.')}</p>}
        <Button disabled={busy || !valid} onClick={generatePlan}>
          <Sparkles size={16} /> {generate.isPending ? 'Planning…' : plan ? 'Generate new plan' : 'Generate plan'}
        </Button>
      </CardContent>
    </Card>
    <div ref={results} className={styles.results}>
      <Card>
        <CardContent className={styles.panel}>
          {!plan ? <>
            <CardTitle>Proposed dates</CardTitle>
            <small>Dates skip existing schedules and dated drafts. The API checks availability again before saving.</small>
            <div className={styles.timeline}>
              {preview.map((day, i) => <div key={day}>
                <span><CalendarDays size={16} />{dayjs.utc(day).format('ddd, D MMM YYYY')}</span>
                <span>{rotation.length ? formats[rotation[i % rotation.length]] : 'Choose format'}</span>
                <time>{time}</time>
              </div>)}
            </div>
            <small>Generate ideas, review the captions and save your choices as private drafts. Each post needs your separate approval.</small>
          </> : <>
            <div className={styles.bar}>
              <CardTitle>Review ideas</CardTitle>
              <strong>{plan.rows.length - unsaved.length} of {plan.rows.length} saved</strong>
            </div>
            <small>{[plan.campaign, plan.language, plan.instagramid && 'Instagram', plan.facebookid && 'Facebook'].filter(Boolean).join(' · ')}</small>
            {plan.stay && <strong>Promoted stay · {stayLabel(plan.stay)}</strong>}
            <small>Check facts and edit the suggestions. Unsaved ideas stay here while you switch tabs on this page. Refreshing clears them.</small>
            {unsaved.length > 0 && <div className={styles.bar}>
              <label className={styles.check}><input type="checkbox" disabled={busy} checked={selected.length === unsaved.length}
                onChange={e => { const checked = e.target.checked; update(row => row.savedId ? row : { ...row, selected: checked }); }} />
                Select all unsaved</label>
              <Button size="sm" disabled={busy || !canSave} onClick={saveIdeas}><Save size={15} />
                {save.isPending ? 'Saving…' : 'Save drafts (' + selected.length + ')'}</Button>
            </div>}
            {save.isSuccess && <p role="status" className={styles.success}>Saved to Drafts and Calendar. Nothing was scheduled or published.</p>}
            {save.isError && <p role="alert" className={styles.error}>{errorMessage(save.error, 'Could not confirm the save. Check Drafts before trying again.')}</p>}
            {openError && <p role="alert" className={styles.error}>{openError}</p>}
            {plan.rows.map((row, i) => {
              const idea = row.idea;
              const saved = drafts?.find(draft => draft.id === row.savedId);
              const issue = row.selected && problem(idea, selected, now, occupied, plan.stay);
              function patch(fields: Partial<SocialPlanIdea>) {
                update((item, index) => i === index ? { ...item, idea: { ...item.idea, ...fields } } : item);
              }
              return <article className={styles.idea} key={i} data-selected={row.selected}>
                <div className={styles.bar}>
                  {row.savedId ? <strong><Check size={15} /> Saved · {formats[idea.format]}</strong> :
                    <label className={styles.check}><input type="checkbox" checked={row.selected} disabled={busy}
                      onChange={e => { const checked = e.target.checked; update((item, index) => index === i ? { ...item, selected: checked } : item); }} />
                      {i + 1} · {formats[idea.format]}</label>}
                  {row.savedId && saved && <Button size="sm" variant="outline" disabled={busy} onClick={() => onEdit(saved)}>Open draft</Button>}
                  {!row.savedId && <input type="datetime-local" disabled={busy} aria-label={'Idea ' + (i + 1) + ' date and time in Istanbul'}
                    value={idea.publishlocal} min={now} onChange={e => patch({ publishlocal: e.target.value })} />}
                </div>
                {row.savedId ? <small dir="auto">{idea.title} · {idea.publishlocal.replace('T', ' ')} Istanbul</small> : <>
                  <fieldset disabled={busy} className={styles.form}>
                    <label className={styles.field}>Title · private<input dir="auto" maxLength={160} value={idea.title}
                      onChange={e => patch({ title: e.target.value })} /></label>
                    <label className={styles.field}>Production notes · private<textarea dir="auto" rows={2} maxLength={900}
                      value={idea.direction} onChange={e => patch({ direction: e.target.value })} /></label>
                    {idea.format !== 'STORY' && <label className={styles.field}>Caption<textarea rows={4} dir="auto" value={idea.caption}
                      onChange={e => patch({ caption: e.target.value })} /></label>}
                  </fieldset>
                  {!!idea.imageids.length && <div className={styles.strip}>
                    {idea.imageids.map(id => {
                      const photo = plan.photos.find(item => item.id === id);
                      return photo && <Image key={id} width={78} height={60} alt={photo.name || 'Suggested photo'}
                        unoptimized src={photo.previewfile?.url || photo.resizedlargefile.url} />;
                    })}
                  </div>}
                  {!idea.imageids.length && idea.format !== 'TEXT' && <small>{idea.format === 'PHOTO' || idea.format === 'CAROUSEL'
                    ? 'Choose ' + (idea.format === 'CAROUSEL' ? 'photos' : 'a photo') + ' in the draft editor.'
                    : 'Create or attach a video in the draft editor.'}</small>}
                  {issue && <small className={styles.error} role="alert">{issue}</small>}
                </>}
              </article>;
            })}
            {unsaved.length > 0 && <Button disabled={busy || !canSave} onClick={saveIdeas}>
              <Save size={15} /> {save.isPending ? 'Saving…' : 'Save selected as drafts (' + selected.length + ')'}
            </Button>}
          </>}
        </CardContent>
      </Card>
    </div>
  </div>;
}
