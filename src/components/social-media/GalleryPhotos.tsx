'use client';

import { useId, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Modal } from 'antd';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronLeft, ChevronRight, GripHorizontal, X } from 'lucide-react';
import { useMediaUsage, usePropertyGalleries } from '@/hooks/api';
import { Button } from '@/components/ui/Button';
import type { InstagramFraming, PropertyImage, SocialMediaUsage } from '@/types';
import { villaTime } from './PublishingSchedule';
import { villaTimeZone } from '@/lib/date-utils';
import styles from './SocialMediaPage.module.css';

const limit = 20;

type Timing = { seconds: Record<string, number>; change: (id: string, seconds: number) => void };

function SelectedPhoto({ photo, index, disabled, remove, timing, makeCover }: {
  photo: PropertyImage; index: number; disabled: boolean; remove: () => void; timing?: Timing; makeCover?: () => void;
}) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } =
    useSortable({ id: photo.id, disabled });
  return (
    <li ref={setNodeRef} className={styles.selectedPhoto} data-dragging={isDragging}
      style={{ transform: CSS.Transform.toString(transform), transition }}>
      <button type="button" className={styles.dragPhoto} ref={setActivatorNodeRef} {...attributes} {...listeners}
        aria-label={`Move photo ${index + 1}, ${photo.name}`}>
        <Image unoptimized draggable={false} src={photo.previewfile?.url || photo.resizedlargefile.url}
          alt="" width={100} height={88} />
        <span className={styles.number}>{index + 1}</span>
        <span className={styles.dragLabel}><GripHorizontal size={15} />{index === 0 && (timing ? 'First' : 'Cover')}</span>
      </button>
      <button type="button" className={styles.removePhoto} aria-label={`Remove photo ${index + 1}, ${photo.name}`}
        onClick={remove}><X size={14} /></button>
      {makeCover && <button type="button" className={styles.coverAction} disabled={disabled}
        aria-label={'Make photo ' + (index + 1) + ' the cover'} onClick={makeCover}>Make cover</button>}
      {timing && <select className={styles.duration} aria-label={`Photo ${index + 1} duration`}
        value={timing.seconds[photo.id] ?? 3} disabled={disabled}
        onChange={e => timing.change(photo.id, Number(e.target.value))}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(value => <option key={value} value={value}>{value} sec</option>)}
      </select>}
    </li>
  );
}

const lastUsed = new Intl.DateTimeFormat('en-GB', { timeZone: villaTimeZone, day: 'numeric', month: 'short' });

function UsageHistory({ photo, posts, close }: {
  photo: PropertyImage; posts: SocialMediaUsage[]; close: () => void;
}) {
  return <Modal open title="Photo usage history" footer={null} onCancel={close} zIndex={1200}>
    <div className={styles.usageDetails}>
      <Image unoptimized src={photo.resizedlargefile.url} alt={photo.name || 'Gallery photo'} width={400} height={200} />
      <strong>{posts.length ? posts.length + (posts.length === 1 ? ' published post' : ' published posts') : 'No recorded use'}</strong>
      <small>Includes posts published through this panel with linked photos. Older Reels and external uploads have no source links. A cross-post counts once.</small>
      {posts.map(post => {
        const format = post.type === 'PHOTO' ? post.imageids.length > 1 ? 'Carousel' : 'Photo'
          : post.type === 'REEL' ? 'Reel' : post.type === 'STORY' ? 'Story' : 'Video';
        const channels = [post.instagram && 'Instagram', post.facebook && 'Facebook'].filter(Boolean);
        return <article key={post.postid}>
          <strong>{channels.join(' + ')}</strong>
          <span>{format}{post.imageids.length > 1 && ' · Photo ' + (post.imageids.indexOf(photo.id) + 1) + ' of ' + post.imageids.length}</span>
          <small>{villaTime(post.sentat)}</small>
        </article>;
      })}
    </div>
  </Modal>;
}

export function GalleryPhotos({ villaid, photos, onChange, disabled, timing, planning }: {
  planning?: boolean;
  villaid: string;
  photos: PropertyImage[]; onChange: (photos: PropertyImage[]) => void; disabled: boolean; timing?: Timing;
}) {
  const { data, isLoading, error, refetch } = usePropertyGalleries();
  const usage = useMediaUsage(villaid);
  const [detail, setDetail] = useState<PropertyImage>();
  const [collapsed, setCollapsed] = useState(photos.length > 0);
  const compact = !planning && !timing;
  const showGallery = !compact || !photos.length || !collapsed;
  const [filter, setFilter] = useState('All photos');
  const byPhoto = useMemo(() => {
    const index = new Map<string, SocialMediaUsage[]>();
    for (const post of usage.data ?? []) {
      for (const id of new Set(post.imageids)) {
        const rows = index.get(id);
        if (rows) rows.push(post);
        else index.set(id, [post]);
      }
    }
    return index;
  }, [usage.data]);
  const activeFilter = usage.isSuccess ? filter : 'All photos';
  const groups = data?.galleries.map(gallery => ({
    id: gallery.id, name: gallery.name,
    available: gallery.images.filter(item => item.resizedlargefile?.url &&
      (activeFilter === 'All photos' || byPhoto.has(item.id) === (activeFilter === 'Published'))),
  }));
  const contextId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = photos.map(photo => photo.id);
  function toggle(photo: PropertyImage) {
    if (disabled) return;
    if (ids.includes(photo.id)) onChange(photos.filter(item => item.id !== photo.id));
    else if (photos.length < limit) onChange([...photos, photo]);
  }
  if (isLoading) return <p role="status">Loading photos…</p>;
  if (error) return <Button variant="outline" onClick={() => refetch()}>Retry loading the gallery</Button>;
  return (
    <section className={styles.picker} aria-label="Gallery photos">
      <div className={styles.heading}>
        <strong>Gallery photos</strong>
        {compact && photos.length > 0 && <Button type="button" size="sm" variant="outline"
          aria-expanded={showGallery} onClick={() => setCollapsed(!collapsed)}>
          {showGallery ? 'Done' : 'Add photos'}
        </Button>}
        <small aria-live="polite">{photos.length} / {limit} selected</small>
      </div>
      {showGallery && <>
        <small>{photos.length === limit ? 'Remove a photo to add another.' : planning
          ? 'Select photos for the planner to consider across the series.' : timing
          ? 'Select photos in the order you want them to play.' : 'Select two or more photos to create a carousel.'}</small>
        {usage.isPending ? <small role="status">Loading photo history…</small>
          : usage.isError ? <small role="status">Photo history unavailable. <button type="button" disabled={usage.isFetching}
            onClick={() => void usage.refetch()}>Retry</button></small>
          : <div className={styles.usageBar}>
            <select aria-label="Filter by photo usage" value={filter} onChange={e => setFilter(e.target.value)}>
              <option>All photos</option><option>No recorded use</option><option>Published</option>
            </select>
            <small>Tap a label for dates and channels</small>
          </div>}
        <div className={styles.gallery}>
          {groups?.every(group => !group.available.length) && <p>No matching photos.</p>}
          {groups?.map(gallery => {
            const { available } = gallery;
            if (!available.length) return null;
            return (
              <fieldset key={gallery.id}>
                <legend>{gallery.name}</legend>
                <div className={styles.photos}>
                  {available.map(item => {
                    const index = ids.indexOf(item.id);
                    const history = byPhoto.get(item.id);
                    const label = history ? history.length + '× · ' + lastUsed.format(history[0].sentat) : 'No record';
                    return <div key={item.id} className={styles.galleryItem}>
                      <button type="button" aria-pressed={index >= 0}
                        disabled={disabled || (index < 0 && photos.length >= limit)} onClick={() => toggle(item)}>
                        <Image unoptimized src={item.previewfile?.url || item.resizedlargefile.url}
                          alt={item.name || item.description || 'Gallery photo'} width={100} height={78} />
                        {index >= 0 && <span className={styles.number} aria-hidden>{index + 1}</span>}
                      </button>
                      {usage.isSuccess && <button type="button" className={styles.usageLabel} data-used={!!history}
                        aria-label={'Usage history for ' + item.name + ', ' + (history ? label : 'no recorded use')}
                        onClick={() => setDetail(item)}>{label}</button>}
                    </div>;
                  })}
                </div>
              </fieldset>
            );
          })}
          <Link href="/property-galleries">Manage gallery photos</Link>
        </div>
      </>}
      {detail && usage.isSuccess && <UsageHistory photo={detail} posts={byPhoto.get(detail.id) ?? []} close={() => setDetail(undefined)} />}
      {photos.length >= (timing || compact ? 1 : 2) && <div className={styles.selection}>
        <div className={styles.heading}>
          <strong>{timing ? 'Order & timing' : 'Photo order'}</strong>
          <button type="button" disabled={disabled} onClick={() => onChange([])}>Clear selection</button>
        </div>
        <small>{timing ? 'Drag to reorder. Set the time below each photo.' : 'Drag to reorder. The first photo is the cover.'}</small>
        <DndContext id={contextId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
          if (disabled || !over || active.id === over.id) return;
          const from = ids.indexOf(String(active.id));
          const to = ids.indexOf(String(over.id));
          if (from >= 0 && to >= 0) onChange(arrayMove(photos, from, to));
        }}>
          <SortableContext items={ids} strategy={rectSortingStrategy}>
            <ol className={styles.photoOrder} aria-label="Photo order">
              {photos.map((photo, index) => <SelectedPhoto key={photo.id} photo={photo} index={index}
                disabled={disabled} remove={() => toggle(photo)} timing={timing}
                makeCover={compact && index > 0 ? () => onChange(arrayMove(photos, index, 0)) : undefined} />)}
            </ol>
          </SortableContext>
        </DndContext>
      </div>}
    </section>
  );
}

export function CarouselPreview({ urls, framing, onCheck }: {
  urls: string[]; framing?: InstagramFraming; onCheck?: (error: string) => void;
}) {
  const [current, setCurrent] = useState(0);
  const loaded = useRef(new Map<number, boolean>());
  function check(index: number, valid: boolean) {
    if (!onCheck) return;
    loaded.current.set(index, valid);
    for (const [position, ok] of loaded.current) {
      if (!ok) {
        onCheck(`Photo ${position + 1} could not be verified. Go back and check your selection.`);
        return;
      }
    }
    if (loaded.current.size === urls.length) onCheck('');
  }
  return (
    <div className={styles.preview} role="group" aria-label="Photo slideshow">
      <div className={styles.slide} data-frame={framing}>
        {urls.map((url, index) => <Image key={index} unoptimized loading="eager" src={url}
          alt={`Photo ${index + 1} of ${urls.length}`} width={1024} height={1024} hidden={index !== current}
          onLoad={({ currentTarget: image }) => check(index, !framing || image.naturalWidth === image.naturalHeight)}
          onError={() => check(index, false)} />)}
        <button type="button" aria-label="Previous photo" onClick={() => setCurrent((current + urls.length - 1) % urls.length)}>
          <ChevronLeft size={19} />
        </button>
        <button type="button" aria-label="Next photo" onClick={() => setCurrent((current + 1) % urls.length)}>
          <ChevronRight size={19} />
        </button>
        <span aria-live="polite">{current + 1} / {urls.length}</span>
      </div>
      <div className={styles.slideNav}>
        {urls.map((url, index) => <button key={index} type="button" aria-label={`Show photo ${index + 1}`}
          aria-current={current === index} onClick={() => setCurrent(index)}>
          <Image unoptimized src={url} alt="" width={42} height={42} />
        </button>)}
      </div>
    </div>
  );
}
