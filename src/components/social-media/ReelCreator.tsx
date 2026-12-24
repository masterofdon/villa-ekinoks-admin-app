import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from 'antd';
import { Clapperboard, Download, Film, ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { PropertyImage, StudioTimeline } from '@/types';
import { useSocialStudio } from '@/hooks/api';
import { StudioLibrary } from './StudioLibrary';
import { GalleryPhotos } from './GalleryPhotos';
import { ReelMusic } from './ReelMusic';
import { clock, defaultKit, drawFrame, loadPicture, photoAt, renderReel, type StoryOverlay, type ReelScene, type ReelSettings, type Soundtrack } from './reel';
import page from './SocialMediaPage.module.css';
import styles from './ReelCreator.module.css';

function FramePreview({ scene, duration, position, seek }: {
  scene: ReelScene; duration: number; position: number; seek: (seconds: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d', { alpha: false });
    if (ctx) drawFrame(ctx, scene, position);
  }, [scene, position]);
  return <>
    <canvas ref={ref} width={360} height={640} aria-label="Video frame preview" />
    <div className={styles.time}>
      <span>{clock(position)}</span>
      <input aria-label="Scrub through photos" type="range" min={0} max={duration} step={0.1}
        value={position} onChange={e => seek(Number(e.target.value))} />
      <span>{clock(duration)}</span>
    </div>
  </>;
}

const blankOverlay: StoryOverlay = { text: '', position: 'middle', theme: 'brand' };

type CreatorProps = {
  bookingPrompt?: boolean;
  story: boolean;
  villaid: string; open: boolean; close: () => void; onUse: (file: File, photos: PropertyImage[]) => void;
};

export function ReelCreator(props: CreatorProps) {
  const studio = useSocialStudio(props.villaid, props.open);
  // Keep the editor mounted while a failed library request is retried on reopen.
  if (!studio.list.isFetched && studio.list.isPending) return <Modal title="Video studio" open={props.open} footer={null} onCancel={props.close}>
    <p role="status">Loading projects and brand kit…</p>
  </Modal>;
  return <Editor {...props} studio={studio} />;
}

function Editor({ bookingPrompt, villaid, open, close, onUse, story, studio }: CreatorProps & { studio: ReturnType<typeof useSocialStudio> }) {
  const name = story ? 'Story' : 'Reel';
  const [kit, setKit] = useState(studio.list.data?.brand?.kit ?? defaultKit);
  const [studioBusy, setStudioBusy] = useState(false);
  const limit = story ? 60 : 90;
  const [titles, setTitles] = useState<Record<string, StoryOverlay>>({});
  const [photos, setPhotos] = useState<PropertyImage[]>([]);
  const [timing, setTiming] = useState<Record<string, number>>({});
  const [settings, setSettings] = useState<ReelSettings>({
    motion: 'zoom', crossfade: true, logo: kit.showlogo, website: kit.showfooter, fit: false,
  });
  const [track, setTrack] = useState<Soundtrack>();
  const [musicBusy, setMusicBusy] = useState(false);
  const [position, seek] = useState(0);
  const [assets, setAssets] = useState<{
    photos: PropertyImage[]; pictures: HTMLImageElement[]; mark?: HTMLImageElement; logo: string | null; error?: string;
  }>();
  const [result, setResult] = useState<{ file: File; url: string }>();
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState('');
  const operation = useRef<AbortController | null>(null);
  const rendering = progress !== undefined;
  const seconds = useMemo(() => photos.map(item => timing[item.id] ?? 3), [photos, timing]);
  const duration = seconds.reduce((sum, value) => sum + value, 0);
  const invalidTime = duration < 3 || duration > limit;
  const index = photoAt(seconds, position).index;
  const selected = photos[index];
  const overlay = selected && (titles[selected.id] ?? blankOverlay);
  function updateOverlay(change: Partial<StoryOverlay>) {
    edit();
    setTitles(previous => ({ ...previous, [selected.id]: { ...overlay, ...change } }));
  }
  const logo = settings.logo ? kit.logo : null;
  const current = assets?.photos === photos && assets.logo === logo ? assets : undefined;
  const timeline: StudioTimeline = {
    settings, slides: photos.map((photo, i) => ({
      imageid: photo.id, seconds: seconds[i], overlay: titles[photo.id] ?? blankOverlay,
    })),
    music: track?.id ? { id: track.id, start: track.start, end: track.end, volume: track.volume } : null,
  };
  const scene = useMemo(() => current?.pictures.length && (!settings.logo || current.mark)
    ? { pictures: current.pictures, mark: current.mark, settings, seconds, story, kit,
        overlays: photos.map(photo => titles[photo.id] ?? blankOverlay) } : undefined,
  [current, settings, seconds, story, photos, titles, kit]);

  useEffect(() => {
    if (!photos.length) return;
    let stale = false;
    Promise.all([
      Promise.all(photos.map(item => loadPicture(item.resizedlargefile.url))),
      settings.logo ? loadPicture(logo ?? undefined) : undefined,
    ]).then(([pictures, mark]) => {
      if (!stale) setAssets({ photos, pictures, mark, logo });
    }).catch(() => {
      if (!stale) setAssets({ photos, logo, pictures: [], error: 'Could not load the artwork. Check the gallery photos or disable the logo.' });
    });
    return () => { stale = true; };
  }, [photos, settings.logo, logo]);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);
  useEffect(() => () => operation.current?.abort(), []);

  function edit() {
    setResult(undefined);
    setError('');
  }

  function adjust(changes: Partial<ReelSettings>) {
    edit();
    setSettings(previous => ({ ...previous, ...changes }));
  }

  async function render() {
    if (!scene || studioBusy || invalidTime || operation.current || musicBusy || (track && !track.confirmed)) return;
    const controller = new AbortController();
    operation.current = controller;
    edit();
    setProgress(0);
    try {
      const file = await renderReel(scene, track, controller.signal, setProgress);
      if (!controller.signal.aborted) setResult({ file, url: URL.createObjectURL(file) });
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof Error ? failure.message : 'Could not render this video. Try fewer photos or a different track.');
      }
    } finally {
      operation.current = null;
      setProgress(undefined);
    }
  }

  return <Modal open={open} title={'Create a ' + name} width={1040} maskClosable={false}
    closable={!rendering && !studioBusy} keyboard={!rendering && !studioBusy} onCancel={close} footer={null} centered>
    <div className={`${page.page} ${styles.studio}`}>
      <fieldset className={styles.controls} disabled={rendering || studioBusy}>
        <StudioLibrary villaid={villaid} type={story ? 'STORY' : 'REEL'} studio={studio} photos={photos}
          timeline={timeline} track={track} kit={kit} onBusy={setStudioBusy} disabled={musicBusy}
          onKit={(next, defaults) => {
            edit();
            setKit(next);
            setSettings(previous => ({
              ...previous,
              logo: defaults || next.showlogo !== kit.showlogo ? next.showlogo : previous.logo,
              website: defaults || next.showfooter !== kit.showfooter ? next.showfooter : previous.website,
            }));
          }}
          onLoad={(images, saved, audio) => {
            edit();
            setPhotos(images);
            setTiming(Object.fromEntries(images.map((photo, i) => [photo.id, saved.slides[i].seconds])));
            setTitles(Object.fromEntries(images.map((photo, i) => [photo.id, saved.slides[i].overlay])));
            setSettings(saved.settings);
            setTrack(audio);
            seek(0);
          }} />
        {story && <small>Choose photos for one 3–60 second Story. Add text to each photo and scrub through the preview to check it.</small>}
        <GalleryPhotos villaid={villaid} photos={photos} onChange={next => {
          edit();
          if (bookingPrompt && !photos.length && next[0] && !titles[next[0].id]) {
            setTitles(previous => ({ ...previous, [next[0].id]: { ...blankOverlay, text: 'Book this stay' } }));
          }
          setPhotos(next);
          seek(0);
        }} disabled={rendering || studioBusy} timing={{ seconds: timing, change: (id, value) => {
          edit(); setTiming(previous => ({ ...previous, [id]: value }));
        } }} />
        {selected && <div className={styles.section}>
          <div className={styles.line}>
            <strong>{name} text</strong>
            <select aria-label="Photo to edit" value={index} onChange={e => {
              const i = Number(e.target.value);
              seek(seconds.slice(0, i).reduce((sum, value) => sum + value, 0) + seconds[i] / 2);
            }}>
              {photos.map((photo, i) => <option key={photo.id} value={i}>
                Photo {i + 1} · {photo.name}{titles[photo.id]?.text.trim() ? ' · Text added' : ''}
              </option>)}
            </select>
          </div>
          {bookingPrompt && <Button type="button" size="sm" variant="outline" disabled={!!overlay.text.trim()}
            onClick={() => updateOverlay({ text: 'Book this stay' })}>Add “Book this stay” to this photo</Button>}
          <label>Text on photo {index + 1} · {overlay.text.length}/80
            <input type="text" dir="auto" placeholder="A quiet morning at Villa Ekinoks" maxLength={80}
              value={overlay.text} onChange={e => updateOverlay({ text: e.target.value })} />
          </label>
          <div className={styles.pair}>
            <label>Placement
              <select value={overlay.position} onChange={e => updateOverlay({ position: e.target.value as StoryOverlay['position'] })}>
                <option value="top">Top</option><option value="middle">Middle</option><option value="bottom">Lower</option>
              </select>
            </label>
            <label>Text background
              <select value={overlay.theme} onChange={e => updateOverlay({ theme: e.target.value as StoryOverlay['theme'] })}>
                <option value="brand">Brand kit</option><option value="dark">Charcoal</option><option value="light">Cream</option><option value="olive">Olive</option>
              </select>
            </label>
          </div>
          <small>Text stays with its photo when you change the order. Links in the video aren’t clickable.</small>
        </div>}
        <div className={styles.section}>
          <strong>Picture & motion</strong>
          <div className={styles.pair}>
            <label>Framing
              <select value={settings.fit ? 'fit' : 'fill'} onChange={e => adjust({ fit: e.target.value === 'fit' })}>
                <option value="fill">Fill screen</option><option value="fit">Fit photo</option>
              </select>
            </label>
            <label>Motion
              <select value={settings.motion} onChange={e => adjust({ motion: e.target.value as ReelSettings['motion'] })}>
                <option value="zoom">Slow zoom</option><option value="pan">Pan</option><option value="still">Still</option>
              </select>
            </label>
          </div>
          <label className={styles.check}><input type="checkbox" checked={settings.crossfade}
            onChange={e => adjust({ crossfade: e.target.checked })} /> Crossfade between photos</label>
          <div className={styles.line}>
            <label className={styles.check}><input type="checkbox" checked={settings.logo}
              onChange={e => adjust({ logo: e.target.checked })} /> {kit.logo ? 'Custom logo' : 'Villa Ekinoks logo'}</label>
            <label className={styles.check}><input type="checkbox" checked={settings.website}
              onChange={e => adjust({ website: e.target.checked })} /> {kit.footer || 'Footer'}</label>
          </div>
        </div>
        <div className={styles.section}>
          <ReelMusic villaid={villaid} track={track} duration={duration} active={open && !rendering && !result}
            setLoading={setMusicBusy} onChange={next => { edit(); setTrack(next); }} />
        </div>
      </fieldset>
      <div className={styles.monitor}>
        <div className={styles.summary}>
          <strong><Film size={16} /> {result ? 'Finished ' + name : 'Frame preview'}</strong>
          <span>9:16 · {clock(duration)}</span>
        </div>
        {result ? open && <video controls playsInline src={result.url} aria-label={'Finished ' + name}
          onError={() => { setResult(undefined); setError('This browser cannot play the rendered MP4.'); }} />
          : scene ? <FramePreview scene={scene} duration={duration} position={Math.min(position, duration)} seek={seek} />
            : <div className={styles.empty}><ImageIcon size={28} />
              {current?.error || (photos.length ? 'Loading photos…' : 'Choose a photo to begin')}
            </div>}
        {duration > 0 && invalidTime && <p role="alert" className={styles.error}>Adjust the photo times to total 3–{limit} seconds.</p>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {rendering ? <>
          <progress max={100} value={progress} aria-label="Rendering video" />
          <Button type="button" variant="outline" onClick={() => operation.current?.abort()}>Cancel render · {progress}%</Button>
        </> : result ? <>
          <Button type="button" disabled={studioBusy} onClick={() => onUse(result.file, photos)}>Use this {name}</Button>
          <a href={result.url} download={result.file.name}><Download size={14} /> Download MP4 · {(result.file.size / 1048576).toFixed(1)} MB</a>
        </> : <>
          <Button type="button" disabled={!scene || invalidTime || studioBusy || musicBusy || (track && !track.confirmed)}
            onClick={render}><Clapperboard size={16} /> Render {name}</Button>
          <small>{track && !track.confirmed ? 'Confirm your music rights to render.' : '720 × 1280 MP4 · 30 fps · 3–' + limit + ' seconds'}</small>
        </>}
        <small>Rendering stays in this browser. You’ll review the post before publishing.</small>
      </div>
    </div>
  </Modal>;
}
