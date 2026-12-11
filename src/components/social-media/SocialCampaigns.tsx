'use client';

import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { Modal } from 'antd';
import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import { Archive, ArchiveRestore, CalendarDays, Megaphone, Pencil, Plus, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { usePostOutcomes, useSocialCampaigns } from '@/hooks/api';
import type { SocialCampaign, SocialPost } from '@/types';
import styles from './SocialCampaigns.module.css';

type CampaignState = ReturnType<typeof useSocialCampaigns> & {
  filter: string;
  setFilter: (value: string) => void;
};
const CampaignContext = createContext<CampaignState | null>(null);

export function CampaignProvider({ villaid, children }: { villaid: string; children: ReactNode }) {
  const campaigns = useSocialCampaigns(villaid);
  const [filter, setFilter] = useState('');
  return <CampaignContext.Provider value={{ ...campaigns, filter, setFilter }}>{children}</CampaignContext.Provider>;
}

export function useCampaigns() {
  const value = useContext(CampaignContext);
  if (!value) throw new Error('Campaigns require the social publishing workspace.');
  return value;
}

export function matchesCampaign(item: { campaignid?: string | null }, filter: string) {
  return !filter || (item.campaignid ?? 'none') === filter;
}

function dates(campaign: SocialCampaign) {
  const start = campaign.startdate && dayjs(campaign.startdate).format('D MMM YYYY');
  const end = campaign.enddate && dayjs(campaign.enddate).format('D MMM YYYY');
  return start && end ? start + ' – ' + end : start ? 'From ' + start : end ? 'Until ' + end : 'Open dates';
}

function errorText(error: unknown) {
  return isAxiosError(error) && error.response?.status === 400 && error.response.data?.message
    ? String(error.response.data.message) : 'Could not confirm this change. Refresh campaigns and try again.';
}

export function CampaignTag({ id }: { id?: string | null }) {
  const { list } = useCampaigns();
  const campaign = list.data?.find(c => c.id === id);
  return campaign ? <span className={styles.tag} title={campaign.name}>
    <Megaphone size={12} /> {campaign.name}{campaign.archived && ' · Archived'}
  </span> : null;
}

type PickerProps = { value: string; onChange: (id: string) => void; filter?: boolean; disabled?: boolean };

function Picker({ value, onChange, filter, disabled }: PickerProps) {
  const { list } = useCampaigns();
  const options = (list.data ?? []).filter(item => filter || !item.archived || item.id === value);
  return <select className={styles.select} aria-label={filter ? 'Filter by campaign' : 'Campaign'}
    disabled={disabled || !list.data} value={value} onChange={event => onChange(event.target.value)}>
    <option value="">{filter ? 'All campaigns' : 'No campaign'}</option>
    {filter && <option value="none">No campaign</option>}
    {value && value !== 'none' && !options.some(item => item.id === value) &&
      <option value={value} disabled>{list.isPending ? 'Loading campaign…' : 'Campaign unavailable'}</option>}
    {options.map(item => <option key={item.id} value={item.id} disabled={!filter && item.archived}>
      {item.name}{item.archived && ' · Archived'}
    </option>)}
  </select>;
}

export function CampaignFilter() {
  const { filter, setFilter, list } = useCampaigns();
  if (!list.data?.length && !filter) return null;
  return <div className={styles.filter}>
    <Megaphone size={16} /> Campaign
    <Picker filter value={filter} onChange={setFilter} />
    {filter && <button type="button" onClick={() => setFilter('')}>Clear filter</button>}
  </div>;
}

type EditorProps = { campaign?: SocialCampaign; close: (saved?: SocialCampaign) => void };

function CampaignEditor({ campaign, close }: EditorProps) {
  const { save } = useCampaigns();
  const [name, setName] = useState(campaign?.name ?? '');
  const [goal, setGoal] = useState(campaign?.goal ?? '');
  const [start, setStart] = useState(campaign?.startdate ?? '');
  const [end, setEnd] = useState(campaign?.enddate ?? '');
  const reversed = !!(start && end && end < start);
  const submit = () => {
    if (!name.trim() || reversed || save.isPending) return;
    save.mutate({ id: campaign?.id, version: campaign?.version, name: name.trim(), goal: goal.trim() || null,
      startdate: start || null, enddate: end || null, archived: campaign?.archived ?? false }, { onSuccess: result => close(result) });
  };
  return <Modal open title={campaign ? 'Edit campaign' : 'New campaign'} maskClosable={false} keyboard={!save.isPending}
    closable={!save.isPending} onCancel={() => close()} footer={null}>
    <form className={styles.form} onSubmit={event => { event.preventDefault(); submit(); }}>
      <label>Campaign name<input autoFocus required maxLength={100} value={name} disabled={save.isPending}
        placeholder="Summer 2027" onChange={event => setName(event.target.value)} /></label>
      <label>Goal (optional)<textarea rows={3} maxLength={500} disabled={save.isPending} value={goal}
        placeholder="Encourage early bookings for June and July" onChange={event => setGoal(event.target.value)} /></label>
      <div className={styles.dates}>
        <label>Start date<input type="date" value={start} disabled={save.isPending}
          onInput={event => setStart(event.currentTarget.value)} onChange={event => setStart(event.target.value)} /></label>
        <label>End date<input type="date" min={start || undefined} value={end} disabled={save.isPending}
          onInput={event => setEnd(event.currentTarget.value)} onChange={event => setEnd(event.target.value)} /></label>
      </div>
      <small>Dates are optional and help you plan. They never schedule posts. Campaign details stay private.</small>
      {reversed && <p role="alert" className={styles.error}>Choose an end date on or after the start date.</p>}
      {save.isError && <p role="alert" className={styles.error}>{errorText(save.error)}</p>}
      <div className={styles.actions}>
        <Button type="button" variant="outline" disabled={save.isPending} onClick={() => close()}>Cancel</Button>
        <Button type="submit" disabled={save.isPending || !name.trim() || reversed}>
          {save.isPending ? 'Saving…' : campaign ? 'Save changes' : 'Create campaign'}
        </Button>
      </div>
    </form>
  </Modal>;
}

export function CampaignField({ value, onChange, date }: PickerProps & { date?: string }) {
  const { list, save } = useCampaigns();
  const [creating, setCreating] = useState(false);
  const campaign = list.data?.find(item => item.id === value);
  const outside = date && ((campaign?.startdate && date < campaign.startdate) || (campaign?.enddate && date > campaign.enddate));
  return <div className={styles.field}>
    <strong>Campaign (optional)</strong>
    <div className={styles.row}>
      <Picker value={value} onChange={onChange} />
      <Button type="button" variant="outline" size="sm" aria-label="New campaign" disabled={!list.data} onClick={() => { save.reset(); setCreating(true); }}>
        <Plus size={14} /> New
      </Button>
    </div>
    {list.isError && <small>Campaigns unavailable. <button type="button" onClick={() => void list.refetch()}>Retry</button></small>}
    {campaign && <small>{dates(campaign)}{outside && ' · Your selected time is outside the planned dates.'}</small>}
    {campaign?.archived && <small>Restore this campaign or change the selection before review.</small>}
    {creating && <CampaignEditor close={saved => {
      setCreating(false);
      save.reset();
      if (saved) onChange(saved.id);
    }} />}
  </div>;
}

export function PostCampaign({ post, close }: { post: SocialPost; close: () => void }) {
  const { list, assign } = useCampaigns();
  const [value, setValue] = useState(post.campaignid ?? '');
  if (!list.data?.length && !post.campaignid) return null;
  return <div className={styles.field}>
    <strong>Campaign</strong>
    <div className={styles.row}>
      <Picker value={value} onChange={setValue} disabled={assign.isPending} />
      <Button type="button" size="sm" variant="outline" disabled={assign.isPending || value === (post.campaignid ?? '')}
        onClick={() => assign.mutate({ post, campaignid: value || null }, { onSuccess: close })}>
        {assign.isPending ? 'Saving…' : 'Save campaign'}
      </Button>
    </div>
    <small>Changing the campaign keeps the content, delivery and approval unchanged.</small>
    {assign.isError && <p role="alert" className={styles.error}>{errorText(assign.error)}</p>}
  </div>;
}

type ManagerProps = {
  villaid: string;
  create: (id: string) => void;
  open: (section: 'Calendar' | 'History' | 'Analytics', campaign: SocialCampaign) => void;
};

export function CampaignManager({ villaid, create, open }: ManagerProps) {
  const outcomes = usePostOutcomes(villaid);
  const { list, save } = useCampaigns();
  const [editing, setEditing] = useState<SocialCampaign | 'new'>();
  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState('');
  const campaigns = list.data ?? [];
  const visible = campaigns.filter(item => item.archived === archived &&
    [item.name, item.goal].some(text => text?.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())));
  function toggle(item: SocialCampaign) {
    const { id, version, name, goal, startdate, enddate } = item;
    save.mutate({ id, version, name, goal, startdate, enddate, archived: !item.archived });
  }
  return <Card><CardContent className={styles.panel}>
    <div className={styles.header}>
      <div><CardTitle>Content campaigns</CardTitle>
        <small>Counts cover all dates. Inquiries, quotes and bookings follow each post’s current campaign. Each reservation counts once.</small></div>
      <div className={styles.actions}>
        <Button size="sm" variant="outline" aria-label="Refresh campaigns" disabled={list.isFetching || outcomes.isFetching || save.isPending}
          onClick={() => { save.reset(); void list.refetch(); void outcomes.refetch(); }}><RefreshCw size={14} /></Button>
        <Button size="sm" disabled={save.isPending} onClick={() => { save.reset(); setEditing('new'); }}>
          <Plus size={14} /> New campaign
        </Button>
      </div>
    </div>
    <div className={styles.header}>
      <div className={styles.tabs}>{[false, true].map(flag => <button key={String(flag)} type="button"
        aria-pressed={flag === archived} onClick={() => setArchived(flag)}>
        {flag ? 'Archived' : 'Active'}{list.data && ' (' + campaigns.filter(c => c.archived === flag).length + ')'}
      </button>)}</div>
      <input type="search" aria-label="Search campaigns" placeholder="Search name or goal" value={search}
        onChange={event => setSearch(event.target.value)} />
    </div>
    {list.isError && <p className={styles.error} role="alert">Campaigns could not be loaded. Try refreshing.</p>}
    {save.isSuccess && !editing && <small role="status">{save.data.name} {save.data.archived ? 'archived' : 'restored'}.</small>}
    {save.isError && !editing && <p role="alert" className={styles.error}>{errorText(save.error)}</p>}
    {list.isPending ? <p role="status">Loading campaigns…</p> : !visible.length && !list.isError &&
      <div className={styles.empty}><Megaphone size={24} />
        {search.trim() ? 'No matching campaigns.' : archived ? 'No archived campaigns.' : 'Create a campaign to group drafts, scheduled posts and results.'}
      </div>}
    {outcomes.isError && <p role="alert" className={styles.error}>Could not refresh campaign outcomes. Use Refresh campaigns to retry.</p>}
    <div className={styles.grid}>
      {visible.map(campaign => <article key={campaign.id} className={styles.card}>
        <div>
          <h3>{campaign.name}</h3>
          <small><CalendarDays size={13} /> {dates(campaign)}</small>
        </div>
        {campaign.goal && <p dir="auto">{campaign.goal}</p>}
        <dl>{(['drafts', 'scheduled', 'published'] as const).map(key =>
          <div key={key}><dt>{key}</dt><dd>{campaign[key]}</dd></div>)}</dl>
        <dl aria-label={'Lifetime outcomes for ' + campaign.name}>{(['inquiries', 'quoted', 'bookings'] as const).map(key =>
          <div key={key}><dt>{key}</dt><dd>{outcomes.data ? outcomes.data.campaigns.get(campaign.id)?.[key] ?? 0 : '—'}</dd></div>)}</dl>
        <div className={styles.links}>
          {!archived && <Button size="sm" onClick={() => create(campaign.id)}><Plus size={14} /> Create post</Button>}
          {(['Calendar', 'History', 'Analytics'] as const).map(section =>
            <Button key={section} variant="outline" size="sm" onClick={() => open(section, campaign)}>{section}</Button>)}
        </div>
        <div className={styles.tools}>
          <button disabled={save.isPending} onClick={() => { save.reset(); setEditing(campaign); }}><Pencil size={14} /> Edit</button>
          <button disabled={save.isPending} onClick={() => toggle(campaign)}>
            {archived ? <><ArchiveRestore size={14} /> Restore</> : <><Archive size={14} /> Archive</>}
          </button>
        </div>
      </article>)}
    </div>
    <small>Archiving hides a campaign from new posts. Existing posts, schedules and results stay linked.</small>
    {editing && <CampaignEditor campaign={editing === 'new' ? undefined : editing} close={saved => {
      setEditing(undefined);
      if (saved) { setArchived(saved.archived); setSearch(''); }
      save.reset();
    }} />}
  </CardContent></Card>;
}
