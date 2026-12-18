'use client';

import { useState } from 'react';
import dayjs from 'dayjs';
import { CalendarRange, ChevronDown, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { DiscountEditor } from '@/components/special-discounts/SpecialDiscountsManagementPage';
import { useSocialStays } from '@/hooks/api';
import type { SocialStay, SocialStays } from '@/types';
import styles from './StayPicker.module.css';

type Option = SocialStays['options'][number];
const filters = ['Stay campaigns', 'All', 'Last minute', 'Booking gaps'] as const;
type Filter = typeof filters[number];

export function sameStay(a?: SocialStay | null, b?: SocialStay | null) {
  return a?.staycampaignid === b?.staycampaignid && a?.startdate === b?.startdate && a?.enddate === b?.enddate
    && a?.amount === b?.amount && a?.currency === b?.currency;
}

export function stayLabel(stay: SocialStay) {
  return dayjs(stay.startdate).format('D MMM YYYY') + ' – ' + dayjs(stay.enddate).format('D MMM YYYY') +
    ' · ' + stay.currency + ' ' + stay.amount;
}

export function stayBrief(stay: SocialStay) {
  return 'Promote this available stay at Villa Ekinoks. Check-in ' + dayjs(stay.startdate).format('D MMM YYYY') +
    ', check-out ' + dayjs(stay.enddate).format('D MMM YYYY') + '. Total accommodation price ' +
    stay.currency + ' ' + stay.amount + '. Invite guests to book these dates. Leave out URLs and any other prices.';
}

function suggestion(option: Option) {
  const format = option.gap ? 'Carousel' : option.lastminute ? 'Story' : 'Reel';
  const purpose = option.gap ? 'show the villa and invite guests to fill the gap' :
    option.lastminute ? 'highlight the upcoming dates' : 'give guests a short tour';
  return format + ' · ' + purpose;
}

type Props = {
  villaid: string;
  stay: SocialStay | null;
  onChange: (stay: SocialStay | null) => void;
  onInsert?: (text: string) => void;
};

export function StayPicker({ villaid, stay, onChange, onInsert }: Props) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState<SocialStay>();
  const [filter, setFilter] = useState<Filter>('Stay campaigns');
  const [notice, setNotice] = useState('');
  const query = useSocialStays(villaid, open || !!stay);
  const options = query.data?.options ?? [];
  const selected = options.find(item => sameStay(stay, item.stay));
  const visible = options.filter(item => filter === 'All' || (filter === 'Last minute' ? item.lastminute :
    filter === 'Booking gaps' ? item.gap : !!item.stay.staycampaignid));

  function choose(next: SocialStay | null) {
    onChange(next);
    setOpen(false);
    setNotice('');
  }

  async function created(id: string) {
    const result = await query.refetch();
    const offer = result.data?.options.find(item => item.stay.staycampaignid === id);
    if (offer && !result.isError) {
      choose(offer.stay);
      setNotice('Stay campaign selected. Check any dates and prices already in your text.');
    } else {
      setNotice('Campaign saved but unavailable for promotion. Check dates, rates and enabled status in Stay Campaigns.');
    }
  }

  return <section className={styles.picker} aria-label="Stay promotion">
    <button className={styles.toggle} type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
      <CalendarRange size={17} />{stay ? 'Change promoted stay' : 'Promote an available stay'}
      <ChevronDown size={16} />
    </button>
    {stay && <div className={styles.selected}>
      <strong>{stayLabel(stay)}</strong>
      <small>{stay.staycampaignid ? (selected?.name || 'Stay campaign') + ' · Direct campaign link' :
        'Availability link with these dates'} · Accommodation total</small>
      <div className={styles.actions}>
        {onInsert && <Button type="button" size="sm" variant="outline"
          onClick={() => onInsert('Stay at Villa Ekinoks from ' + dayjs(stay.startdate).format('D MMM YYYY') +
            ' to ' + dayjs(stay.enddate).format('D MMM YYYY') + ' for ' + stay.currency + ' ' + stay.amount +
            '. Get in touch to book these dates.')}>
          Add to shared caption</Button>}
        {!stay.staycampaignid && <Button type="button" size="sm" variant="outline" onClick={() => setCreating(stay)}>
          Create stay campaign</Button>}
        <button type="button" onClick={() => choose(null)}>Remove stay</button>
      </div>
      {!selected && query.data && !query.isError && <small role="alert">
        This selection is no longer listed. Refresh and check dates and prices before reviewing.
      </small>}
    </div>}
    {notice && <small role="status">{notice}</small>}
    {open && <>
      <small>Choose All to see active stay campaigns and open dates for the next 90 nights. Last minute means check-in within 14 days.
        Prices cover the whole stay. Selecting dates leaves your existing text unchanged.</small>
      <div className={styles.actions}>
        <select value={filter} aria-label="Filter available stays" onChange={e => setFilter(e.target.value as Filter)}>
          {filters.map(name => <option key={name}>{name}</option>)}
        </select>
        <Button type="button" variant="outline" size="sm" disabled={query.isFetching} onClick={() => void query.refetch()}>
          <RefreshCw size={13} />Refresh stays
        </Button>
      </div>
      {query.isPending ? <small role="status">Checking availability and prices…</small> : !query.isError && !visible.length ?
        <small>{filter === 'Stay campaigns'
          ? 'No stay campaigns are available. Choose All to see open dates.'
          : 'No bookable stays match this filter. Check the calendar, minimum nights and nightly rates.'}</small> : null}
      {!query.isError && visible.length > 0 && <div className={styles.options}>
        {visible.map(item => <button key={item.stay.staycampaignid ?? item.stay.startdate + '-' + item.stay.enddate} type="button"
          aria-pressed={sameStay(stay, item.stay)} onClick={() => choose(item.stay)}>
          <strong>{stayLabel(item.stay)}</strong>
          <small>{[item.nights + (item.nights === 1 ? ' night' : ' nights'), item.lastminute && 'Last minute',
            item.gap && 'Booking gap', item.stay.staycampaignid && (item.name || 'Stay campaign')].filter(Boolean).join(' · ')}</small>
          <small>{suggestion(item)}</small>
        </button>)}
      </div>}
    </>}
    {(open || stay) && query.isError && <small role="alert">Could not check stays. Refresh stays to try again.</small>}
    {creating && <DiscountEditor open villaid={villaid} dates={creating} onClose={() => setCreating(undefined)} onCreated={created} />}
  </section>;
}
